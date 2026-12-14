import {createHash, randomBytes, scryptSync, timingSafeEqual} from 'node:crypto';
import {cleanProgress, integer, RequestError, sections, studentSummary} from './progress.mjs';

const maxBody = 4 * 1024 * 1024;
const sessionSeconds = 14 * 86400;
const sessionName = 'workbook_session';
const lockAfter = 5;
const passwordBytes = 32;
const tempAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const now = () => Math.floor(Date.now()/1000);
const digest = value => createHash('sha256').update(value).digest('hex');
const key = bytes => randomBytes(bytes).toString('base64url');

const adminOwner='$admin';
export function adminCredential(env) {
  const secret=env.ADMIN_ACCESS_KEY||env.TEACHER_ACCESS_KEY;
  return typeof secret==='string'&&/^[A-Za-z0-9_-]{24,128}$/.test(secret)?digest(secret):null;
}

// Usernames are names or student numbers typed by the teacher, so they keep their spacing for display
// and use a folded copy for sign-in and for the uniqueness rule.
const cleanUsername = value => typeof value==='string' ? value.normalize('NFKC').replace(/\s+/g,' ').trim() : '';
const usernameKey = value => cleanUsername(value).toLowerCase();
const validUsername = value => {
  const name=cleanUsername(value);
  return name.length>=2 && name.length<=40 && !/[\u0000-\u001f\u007f]/.test(name);
};
const usernameError = 'Each username needs 2 to 40 characters.';

function tempPassword(length=10){
  const limit=256-(256%tempAlphabet.length);
  let out='';
  while(out.length<length){
    for(const byte of randomBytes(length)){
      if(byte<limit && out.length<length) out+=tempAlphabet[byte%tempAlphabet.length];
    }
  }
  return out;
}
function hashPassword(password,salt=randomBytes(16)){
  const derived=scryptSync(password,salt,passwordBytes,{N:16384,r:8,p:1});
  return 'scrypt$16384$8$1$'+salt.toString('base64url')+'$'+derived.toString('base64url');
}
function verifyPassword(password,stored){
  const parts=typeof stored==='string' ? stored.split('$') : [];
  if(parts.length!==6||parts[0]!=='scrypt') return false;
  const [,n,r,p,salt,hash]=parts;
  if(!/^\d{1,7}$/.test(n)||!/^\d{1,3}$/.test(r)||!/^\d{1,3}$/.test(p)) return false;
  const options={N:Number(n),r:Number(r),p:Number(p)};
  if(options.N<1024||options.N>1048576||options.r<1||options.r>32||options.p<1||options.p>16) return false;
  const expected=Buffer.from(hash,'base64url');
  if(!expected.length||expected.length>64) return false;
  const derived=scryptSync(password,Buffer.from(salt,'base64url'),expected.length,options);
  return timingSafeEqual(expected,derived);
}
let placeholderHash=null;
function spendTimeOnUnknownUser(password){
  placeholderHash ??= hashPassword(randomBytes(24).toString('base64url'));
  verifyPassword(password,placeholderHash);
}
function checkNewPassword(password,username){
  if(typeof password!=='string'||password.length<8||password.length>128)
    throw new RequestError(400,'Use a password with 8 to 128 characters.');
  if(password.trim()!==password)
    throw new RequestError(400,'Remove the spaces at the start or end of your password.');
  if(usernameKey(password)===usernameKey(username))
    throw new RequestError(400,'Choose a password that is different from your username.');
}
const lockSeconds = failed => Math.min(60*2**(failed-lockAfter),3600);
const wrongCredentials = 'Check your username and password.';

function reply(body,status=200,headers={}){
  return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
}
function cookie(token='',age=sessionSeconds){
  return {'Set-Cookie':`${sessionName}=${token}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Strict; Secure`};
}
async function bodyOf(request){
  if(request.headers.get('X-Workbook-Request')!=='1' ||
     request.headers.get('Sec-Fetch-Site')==='cross-site' ||
     request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json'){
    throw new RequestError(403,'Send this request from the workbook.');
  }
  if(Number(request.headers.get('Content-Length'))>maxBody) throw new RequestError(413,'This progress record is too large.');
  let data;
  try{
    const raw=await request.text();
    if(Buffer.byteLength(raw)>maxBody) throw new RequestError(413,'This progress record is too large.');
    data=JSON.parse(raw);
  }catch(error){
    if(error instanceof RequestError) throw error;
    throw new RequestError(400,'Send a JSON object.');
  }
  if(!data||typeof data!=='object'||Array.isArray(data)) throw new RequestError(400,'Send a JSON object.');
  return data;
}

function cookieToken(request){
  const value=request.headers.get('Cookie')?.split(';').map(part=>part.trim())
    .find(part=>part.startsWith(sessionName+'='))?.slice(sessionName.length+1);
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? digest(value) : null;
}

export function createApi(db, admin) {
  async function session(request,role){
    const token=cookieToken(request);
    let row=token ? (await db.query(
      'SELECT * FROM mensuration_sessions WHERE token=$1 AND expires>$2',[token,now()]
    )).rows[0] : null;
    if(row?.role==='admin'&&(!admin||row.credential!==admin)) row=null;
    if(row?.role==='teacher'){
      const {rows:[teacher]}=await db.query('SELECT password,must_change FROM mensuration_teachers WHERE owner=$1',[row.teacher]);
      row=teacher&&digest(teacher.password)===row.credential?{...row,mustChange:teacher.must_change}:null;
    }
    if(role && row?.role!==role) throw new RequestError(row?403:401,'Sign in with the appropriate account.');
    return row;
  }
  async function staffSession(request, requiredRole){
    const account=await session(request,requiredRole);
    if(!account) throw new RequestError(401,'Sign in with the appropriate account.');
    if(account.role==='teacher'&&account.mustChange) throw new RequestError(403,'Set a new password before opening the classroom dashboard.');
    if(!['admin','teacher'].includes(account.role)) throw new RequestError(403,'Sign in with the appropriate account.');
    return account;
  }
  async function openSession(request,role,account){
    const old=cookieToken(request), issued=key(32), time=now();
    await db.transaction(async client=>{
      await client.query('DELETE FROM mensuration_sessions WHERE expires<=$1 OR token=$2',[time,old]);
      await client.query(`INSERT INTO mensuration_sessions(token,role,teacher,credential,student,expires)
        VALUES ($1,$2,$3,$4,$5,$6)`,[digest(issued),role,role==='teacher'?account.owner:null,
        account.credential??null,role==='student'?account.id:null,time+sessionSeconds]);
    });
    return cookie(issued);
  }
  async function adminSignIn(request,data){
    if(!admin) throw new RequestError(503,'The administrator key is unavailable. Set ADMIN_ACCESS_KEY in the server environment.');
    const accessKey=data.key;
    if(typeof accessKey!=='string'||accessKey.length>128) throw new RequestError(401,'Check your admin access key.');
    const accessDigest=digest(accessKey.trim());
    if(!timingSafeEqual(Buffer.from(accessDigest,'hex'),Buffer.from(admin,'hex')))
      throw new RequestError(401,'Check your admin access key.');
    return reply({role:'admin',mustChange:false},200,await openSession(request,'admin',{credential:admin}));
  }
  async function teacherSignIn(request,data){
    const username=cleanUsername(data.username), password=data.password;
    if(!validUsername(username)||typeof password!=='string'||!password||password.length>128)
      throw new RequestError(401,wrongCredentials);
    const result=await db.transaction(async client=>{
      const {rows:[teacher]}=await client.query(`
        SELECT owner,password,must_change,failed,locked_until FROM mensuration_teachers WHERE username_key=$1 FOR UPDATE
      `,[usernameKey(username)]);
      if(!teacher){
        spendTimeOnUnknownUser(password);
        return {error:401};
      }
      const time=now();
      if(Number(teacher.locked_until)>time) return {error:429};
      if(!verifyPassword(password,teacher.password)){
        const failed=teacher.failed+1;
        await client.query('UPDATE mensuration_teachers SET failed=$1, locked_until=$2 WHERE owner=$3',
          [failed,failed>=lockAfter?time+lockSeconds(failed):null,teacher.owner]);
        return {error:401};
      }
      await client.query('UPDATE mensuration_teachers SET failed=0, locked_until=NULL WHERE owner=$1',[teacher.owner]);
      return {owner:teacher.owner,credential:digest(teacher.password),mustChange:teacher.must_change};
    });
    if(result.error) throw new RequestError(result.error,result.error===429
      ? 'Too many sign-in attempts. Try again later or ask the administrator to reset your password.' : wrongCredentials);
    return reply({role:'teacher',mustChange:result.mustChange},200,await openSession(request,'teacher',result));
  }
  async function changeTeacherPassword(account,data,token){
    const current=data.currentPassword;
    if(typeof current!=='string'||current.length>128) throw new RequestError(401,'Check your current password.');
    await db.transaction(async client=>{
      const {rows:[teacher]}=await client.query('SELECT username,password FROM mensuration_teachers WHERE owner=$1 FOR UPDATE',[account.teacher]);
      if(!teacher||digest(teacher.password)!==account.credential||!verifyPassword(current,teacher.password))
        throw new RequestError(401,'Check your current password.');
      checkNewPassword(data.newPassword,teacher.username);
      if(verifyPassword(data.newPassword,teacher.password))
        throw new RequestError(400,'Choose a password you have not used before.');
      const password=hashPassword(data.newPassword);
      await client.query('UPDATE mensuration_teachers SET password=$1, must_change=false, failed=0, locked_until=NULL WHERE owner=$2',
        [password,account.teacher]);
      await client.query("DELETE FROM mensuration_sessions WHERE role='teacher' AND teacher=$1 AND token<>$2",[account.teacher,token]);
      await client.query('UPDATE mensuration_sessions SET credential=$1 WHERE token=$2',[digest(password),token]);
    });
    return reply({ok:true,mustChange:false});
  }
  async function teacherAccounts(){
    const {rows:teachers}=await db.query('SELECT owner,username,must_change AS "mustChange" FROM mensuration_teachers ORDER BY username_key');
    const {rows:legacy}=await db.query(`SELECT DISTINCT c.teacher AS owner FROM mensuration_classes c
      LEFT JOIN mensuration_teachers t ON c.teacher=t.owner WHERE c.teacher<>$1 AND t.owner IS NULL ORDER BY owner`,[adminOwner]);
    return reply({teachers,legacy});
  }
  async function createTeacher(data){
    const username=cleanUsername(data.username), legacy=data.legacyOwner;
    if(!validUsername(username)) throw new RequestError(400,usernameError);
    if(legacy!==undefined&&legacy!==''&&typeof legacy!=='string') throw new RequestError(400,'Choose an existing class owner.');
    const owner=legacy||'staff:'+key(18), password=tempPassword(16);
    if(legacy){
      const {rows}=await db.query('SELECT 1 FROM mensuration_classes WHERE teacher=$1 AND teacher<>$2 LIMIT 1',[legacy,adminOwner]);
      if(!rows.length) throw new RequestError(404,'Class owner not found.');
    }
    const {rows}=await db.query(`INSERT INTO mensuration_teachers(owner,username,username_key,password)
      VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING owner`,[owner,username,usernameKey(username),hashPassword(password)]);
    if(!rows.length) throw new RequestError(409,'This username or existing class owner is already assigned.');
    return reply({owner,username,password},201);
  }
  async function resetTeacher(data){
    const password=tempPassword(16);
    const teacher=await db.transaction(async client=>{
      const {rows:[teacher]}=await client.query(`UPDATE mensuration_teachers SET password=$1, must_change=true, failed=0, locked_until=NULL
        WHERE owner=$2 RETURNING owner,username`,[hashPassword(password),typeof data.owner==='string'?data.owner:null]);
      if(!teacher) throw new RequestError(404,'Teacher account not found.');
      await client.query("DELETE FROM mensuration_sessions WHERE role='teacher' AND teacher=$1",[teacher.owner]);
      return teacher;
    });
    return reply({...teacher,password});
  }
  async function studentSignIn(request,data){
    const username=cleanUsername(data.username), password=data.password;
    if(!username||username.length>40||typeof password!=='string'||!password||password.length>128)
      throw new RequestError(401,wrongCredentials);
    const {rows:[student]}=await db.query(
      'SELECT id,password,must_change,failed,locked_until FROM mensuration_students WHERE username_key=$1',[usernameKey(username)]
    );
    if(!student||!student.password){
      spendTimeOnUnknownUser(password);
      throw new RequestError(401,wrongCredentials);
    }
    const time=now(), lockedUntil=student.locked_until===null?0:Number(student.locked_until);
    if(lockedUntil>time){
      const minutes=Math.max(1,Math.ceil((lockedUntil-time)/60));
      throw new RequestError(429,`Too many sign-in attempts. Wait ${minutes} minute${minutes===1?'':'s'}, or ask your teacher to reset your password.`);
    }
    if(!verifyPassword(password,student.password)){
      const failed=student.failed+1;
      await db.query('UPDATE mensuration_students SET failed=$1, locked_until=$2 WHERE id=$3',
        [failed,failed>=lockAfter?time+lockSeconds(failed):null,student.id]);
      throw new RequestError(401,wrongCredentials);
    }
    await db.query('UPDATE mensuration_students SET failed=0, locked_until=NULL WHERE id=$1',[student.id]);
    const headers=await openSession(request,'student',student);
    return reply({role:'student',mustChange:student.must_change===true},200,headers);
  }
  async function signIn(request,data){
    if(data.role==='admin') return await adminSignIn(request,data);
    if(data.role==='teacher') return await teacherSignIn(request,data);
    if(data.role==='student') return await studentSignIn(request,data);
    throw new RequestError(401,wrongCredentials);
  }
  async function studentFlags(id){
    const {rows:[row]}=await db.query('SELECT username,must_change FROM mensuration_students WHERE id=$1',[id]);
    if(!row) throw new RequestError(401,'Student account unavailable.');
    return {username:row.username,mustChange:row.must_change===true};
  }
  async function changePassword(account,data,token){
    const {rows:[student]}=await db.query('SELECT username,password FROM mensuration_students WHERE id=$1',[account.student]);
    if(!student?.password||typeof data.currentPassword!=='string'||!verifyPassword(data.currentPassword,student.password))
      throw new RequestError(401,'Check your current password.');
    checkNewPassword(data.newPassword,student.username);
    if(verifyPassword(data.newPassword,student.password))
      throw new RequestError(400,'Choose a password you have not used before.');
    await db.transaction(async client=>{
      await client.query('UPDATE mensuration_students SET password=$1, must_change=false, failed=0, locked_until=NULL WHERE id=$2',
        [hashPassword(data.newPassword),account.student]);
      await client.query('DELETE FROM mensuration_sessions WHERE student=$1 AND token<>$2',[account.student,token]);
    });
    return reply({ok:true,mustChange:false});
  }
  async function studentRecord(id){
    const {rows:[row]}=await db.query(`SELECT s.id,s.code,s.revision,s.progress,s.saved_at,c.label
      FROM mensuration_students s JOIN mensuration_classes c ON s.classroom=c.id WHERE s.id=$1`,[id]);
    if(!row) throw new RequestError(401,'Student account unavailable.');
    return {id:row.id,code:row.code,classLabel:row.label,revision:row.revision,progress:row.progress,
      savedAt:row.saved_at===null?null:Number(row.saved_at)};
  }
  async function studentOverview(id){
    const {rows:[row]}=await db.query(`SELECT s.code,s.username,s.progress,s.saved_at,s.must_change,c.label
      FROM mensuration_students s JOIN mensuration_classes c ON s.classroom=c.id WHERE s.id=$1`,[id]);
    if(!row) throw new RequestError(401,'Student account unavailable.');
    const summary=studentSummary(row);
    return {code:row.code,username:row.username,mustChange:row.must_change===true,classLabel:row.label,
      savedAt:summary.savedAt,section:summary.section,activity:summary.activity,sectionNames:sections,sections:summary.sections};
  }
  async function saveProgress(student,data){
    if(data.studentId!==student) throw new RequestError(403,'The signed-in student changed. Sign in again to sync.');
    if(!integer(data.revision,0,100000000)) throw new RequestError(400,'Invalid save version.');
    const progress=cleanProgress(data.progress);
    const savedAt=now();
    const updated=await db.query(`UPDATE mensuration_students SET progress=$1::jsonb, revision=revision+1, saved_at=$2
      WHERE id=$3 AND revision=$4 AND
      (NOT $5::boolean OR progress IS NULL OR jsonb_array_length(progress->'events')=0)
      RETURNING revision`,[JSON.stringify(progress),savedAt,student,data.revision,data.importBackup===true]);
    if(updated.rows.length===1) return reply({revision:updated.rows[0].revision,savedAt});
    const remote=await studentRecord(student);
    if(remote.revision===data.revision && data.importBackup===true && remote.progress?.events.length)
      throw new RequestError(400,'Import a backup into an account without recorded attempts.');
    return reply({error:'Another device saved progress.',remote},409);
  }
  async function roster(teacher,classId){
    const {rows:[classroom]}=await db.query(
      'SELECT id,label FROM mensuration_classes WHERE (teacher=$1 OR $1::text IS NULL) AND id=$2',[teacher,classId]
    );
    if(!classroom) throw new RequestError(404,'Class not found.');
    const {rows}=await db.query(
      'SELECT code,username,progress,saved_at,must_change FROM mensuration_students WHERE classroom=$1 ORDER BY id',[classId]
    );
    return reply({class:classroom,students:rows.map(row=>({
      ...studentSummary(row),username:row.username,mustChange:row.must_change===true
    }))});
  }
  async function createStudents(teacher,classId,usernames){
    if(!Array.isArray(usernames)||!usernames.length||usernames.length>50)
      throw new RequestError(400,'Add 1 to 50 usernames at a time.');
    const names=usernames.map(cleanUsername), keys=names.map(usernameKey);
    if(names.some(name=>!validUsername(name))) throw new RequestError(400,usernameError);
    if(new Set(keys).size!==keys.length) throw new RequestError(400,'Each username in the list must be different.');
    const students=await db.transaction(async client=>{
      const assigned=await client.query(
        'SELECT id FROM mensuration_classes WHERE id=$1 AND (teacher=$2 OR $2::text IS NULL) FOR UPDATE',[classId,teacher]
      );
      if(!assigned.rows.length) throw new RequestError(404,'Class not found.');
      const {rows:[row]}=await client.query('SELECT COUNT(*)::integer AS count FROM mensuration_students WHERE classroom=$1',[classId]);
      if(row.count+names.length>200) throw new RequestError(400,'This class can have up to 200 students.');
      const taken=await client.query('SELECT username_key FROM mensuration_students WHERE username_key = ANY($1::text[])',[keys]);
      if(taken.rows.length){
        const clash=names[keys.indexOf(taken.rows[0].username_key)];
        throw new RequestError(409,`The username "${clash}" is already taken. Add a class or number, for example "${clash} 3B".`);
      }
      const issued=[];
      for(let n=0;n<names.length;n++){
        const code='S'+String(row.count+n+1).padStart(2,'0'), password=tempPassword();
        const {rows}=await client.query(`INSERT INTO mensuration_students(classroom,code,username,username_key,password,must_change)
          VALUES ($1,$2,$3,$4,$5,true) ON CONFLICT (username_key) DO NOTHING RETURNING id`,
          [classId,code,names[n],keys[n],hashPassword(password)]);
        if(!rows.length) throw new RequestError(409,`The username "${names[n]}" is already taken.`);
        issued.push({code,username:names[n],password});
      }
      return issued;
    });
    return reply({students},201);
  }
  async function issueAccount(teacher,classId,code,data){
    const renaming=data.username!==undefined&&data.username!==null;
    const name=renaming?cleanUsername(data.username):null;
    if(renaming&&!validUsername(name)) throw new RequestError(400,usernameError);
    const result=await db.transaction(async client=>{
      const {rows:[student]}=await client.query(`SELECT s.id,s.code,s.username,s.password
        FROM mensuration_students s JOIN mensuration_classes c ON s.classroom=c.id
        WHERE c.id=$1 AND (c.teacher=$2 OR $2::text IS NULL) AND s.code=$3 FOR UPDATE OF s`,[classId,teacher,code]);
      if(!student) throw new RequestError(404,'Student not found.');
      const nextName=renaming?name:student.username;
      if(!nextName) throw new RequestError(400,'Enter a username for this student.');
      if(renaming&&usernameKey(name)!==usernameKey(student.username||'')){
        const clash=await client.query('SELECT 1 FROM mensuration_students WHERE username_key=$1 AND id<>$2',[usernameKey(name),student.id]);
        if(clash.rows.length)
          throw new RequestError(409,`The username "${name}" is already taken. Add a class or number, for example "${name} 3B".`);
        await client.query('UPDATE mensuration_students SET username=$1, username_key=$2 WHERE id=$3',[name,usernameKey(name),student.id]);
      }
      let password=null;
      if(data.reset===true||!student.password){
        password=tempPassword();
        await client.query('UPDATE mensuration_students SET password=$1, must_change=true, failed=0, locked_until=NULL WHERE id=$2',
          [hashPassword(password),student.id]);
        await client.query('DELETE FROM mensuration_sessions WHERE student=$1',[student.id]);
      }
      return {code:student.code,username:nextName,password};
    });
    return reply(result);
  }
  return async function dispatch(request){
    try{
      const route=new URL(request.url).pathname.replace(/^\/\.netlify\/functions\/workbook-api(?=\/|$)/,'/api');
      const method=request.method;
      const data=['POST','PUT'].includes(method) ? await bodyOf(request) : {};
      if(route==='/api/session'){
        if(method==='POST') return await signIn(request,data);
        const row=await session(request);
        if(!row) return reply({role:null,mustChange:false});
        const mustChange=row.role==='student' ? (await studentFlags(row.student)).mustChange : row.mustChange===true;
        return reply({role:row.role,mustChange});
      }
      if(route==='/api/sign-out'&&method==='POST'){
        await db.query('DELETE FROM mensuration_sessions WHERE token=$1',[cookieToken(request)]);
        return reply({ok:true},200,cookie('',0));
      }
      if(route==='/api/password'&&method==='POST'){
        const account=await session(request);
        if(account?.role==='teacher') return await changeTeacherPassword(account,data,cookieToken(request));
        if(account?.role==='student') return await changePassword(account,data,cookieToken(request));
        throw new RequestError(account?403:401,'Sign in with the appropriate account.');
      }
      if(route==='/api/progress'){
        const account=await session(request,'student');
        if(method==='GET') return reply(await studentRecord(account.student));
        if(method==='PUT'){
          if((await studentFlags(account.student)).mustChange)
            throw new RequestError(403,'Create a new password before saving progress.');
          return await saveProgress(account.student,data);
        }
      }
      if(route==='/api/me'){
        const account=await session(request,'student');
        if(method==='GET') return reply(await studentOverview(account.student));
      }
      if(route==='/api/teachers'||route==='/api/teachers/reset-password'){
        await staffSession(request,'admin');
        if(route==='/api/teachers'&&method==='GET') return await teacherAccounts();
        if(route==='/api/teachers'&&method==='POST') return await createTeacher(data);
        if(route==='/api/teachers/reset-password'&&method==='POST') return await resetTeacher(data);
      }
      if(route==='/api/classes'){
        const account=await staffSession(request);
        if(method==='GET'){
          const {rows}=account.role==='admin' ? await db.query(`SELECT c.id,c.label,
            COALESCE(t.username,CASE WHEN c.teacher=$1 THEN 'Administrator' ELSE c.teacher END) AS owner
            FROM mensuration_classes c LEFT JOIN mensuration_teachers t ON c.teacher=t.owner ORDER BY c.id`,[adminOwner]) :
            await db.query('SELECT id,label FROM mensuration_classes WHERE teacher=$1 ORDER BY id',[account.teacher]);
          return reply({sections,classes:rows});
        }
        if(method==='POST'){
          const label=typeof data.label==='string'?data.label.trim():'';
          if(!label||label.length>60) throw new RequestError(400,'Enter a class label up to 60 characters.');
          const owner=account.role==='admin'?(data.owner||adminOwner):account.teacher;
          if(account.role==='admin'&&owner!==adminOwner){
            const {rows}=await db.query('SELECT 1 FROM mensuration_teachers WHERE owner=$1',[typeof owner==='string'?owner:null]);
            if(!rows.length) throw new RequestError(404,'Teacher account not found.');
          }
          const {rows:[row]}=await db.query('INSERT INTO mensuration_classes(teacher,label) VALUES ($1,$2) RETURNING id',[owner,label]);
          return reply(row,201);
        }
      }
      const match=/^\/api\/classes\/(\d{1,10})(\/students)?$/.exec(route);
      if(match && integer(Number(match[1]),1,2147483647)){
        const account=await staffSession(request);
        const classId=Number(match[1]);
        if(method==='GET'&&!match[2]) return await roster(account.teacher,classId);
        if(method==='POST'&&match[2]) return await createStudents(account.teacher,classId,data.usernames);
      }
      const accountMatch=/^\/api\/classes\/(\d{1,10})\/students\/([A-Za-z0-9]{1,12})\/account$/.exec(route);
      if(accountMatch && method==='POST' && integer(Number(accountMatch[1]),1,2147483647)){
        const account=await staffSession(request);
        return await issueAccount(account.teacher,Number(accountMatch[1]),accountMatch[2],data);
      }
      throw new RequestError(404,'Page not found.');
    }catch(error){
      if(error instanceof RequestError) return reply({error:error.message},error.status);
      console.error('Workbook database request failed:',error.code||error.name);
      return reply({error:'The workbook server is unavailable. Please try again.'},503);
    }
  };
}
