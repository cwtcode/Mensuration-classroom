import {createHash, randomBytes} from 'node:crypto';
import {cleanProgress, integer, RequestError, sections, studentSummary} from './progress.mjs';

const maxBody = 4 * 1024 * 1024;
const sessionSeconds = 14 * 86400;
const sessionName = 'workbook_session';
const now = () => Math.floor(Date.now()/1000);
const digest = value => createHash('sha256').update(value).digest('hex');
const key = bytes => randomBytes(bytes).toString('base64url');

export function teacherCredentials(env) {
  const keys=env.WORKBOOK_TEACHERS ? JSON.parse(env.WORKBOOK_TEACHERS) : {};
  if(!keys || typeof keys!=='object'||Array.isArray(keys)) throw new Error('WORKBOOK_TEACHERS must be a JSON object.');
  const configured=new Map(Object.entries(keys));
  if(env.TEACHER_ACCESS_KEY) configured.set('teacher',env.TEACHER_ACCESS_KEY);
  const result=new Map();
  for(const [name,secret] of configured){
    if(!/^[A-Za-z0-9_-]{1,40}$/.test(name)||typeof secret!=='string'||!(/^[A-Za-z0-9_-]{24,128}$/.test(secret))){
      throw new Error('Invalid teacher account label or key.');
    }
    const hashed=digest(secret);
    if([...result.values()].includes(hashed)) throw new Error('Each teacher needs a distinct access key.');
    result.set(name,hashed);
  }
  if(!result.size) throw new Error('Configure a teacher access key.');
  return result;
}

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

export function createApi(db, teachers) {
  async function session(request,role){
    const token=cookieToken(request);
    let row=token ? (await db.query(
      'SELECT * FROM mensuration_sessions WHERE token=$1 AND expires>$2',[token,now()]
    )).rows[0] : null;
    if(row?.role==='teacher'&&teachers.get(row.teacher)!==row.credential) row=null;
    if(role && row?.role!==role) throw new RequestError(row?403:401,'Sign in with the appropriate account.');
    return row;
  }
  async function signIn(request,data){
    const {role,key:accessKey}=data;
    if(!['student','teacher'].includes(role)||typeof accessKey!=='string'||accessKey.length>128)
      throw new RequestError(401,'Check your access key.');
    const accessDigest=digest(accessKey.trim());
    let teacher=null,student=null;
    if(role==='teacher'){
      teacher=[...teachers].find(([,credential])=>credential===accessDigest)?.[0];
    }else{
      student=(await db.query('SELECT id FROM mensuration_students WHERE secret=$1',[accessDigest])).rows[0]?.id;
    }
    if(!teacher&&!student) throw new RequestError(401,'Check your access key.');
    const old=cookieToken(request), issued=key(32), time=now();
    await db.transaction(async client=>{
      await client.query('DELETE FROM mensuration_sessions WHERE expires<=$1 OR token=$2',[time,old]);
      await client.query(`INSERT INTO mensuration_sessions(token,role,teacher,credential,student,expires)
        VALUES ($1,$2,$3,$4,$5,$6)`,[digest(issued),role,teacher??null,teacher?accessDigest:null,student??null,time+sessionSeconds]);
    });
    return reply({role},200,cookie(issued));
  }
  async function studentRecord(id){
    const {rows:[row]}=await db.query(`SELECT s.id,s.code,s.revision,s.progress,s.saved_at,c.label
      FROM mensuration_students s JOIN mensuration_classes c ON s.classroom=c.id WHERE s.id=$1`,[id]);
    if(!row) throw new RequestError(401,'Student account unavailable.');
    return {id:row.id,code:row.code,classLabel:row.label,revision:row.revision,progress:row.progress,
      savedAt:row.saved_at===null?null:Number(row.saved_at)};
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
      'SELECT id,label FROM mensuration_classes WHERE teacher=$1 AND id=$2',[teacher,classId]
    );
    if(!classroom) throw new RequestError(404,'Class not found.');
    const {rows}=await db.query(
      'SELECT code,progress,saved_at FROM mensuration_students WHERE classroom=$1 ORDER BY id',[classId]
    );
    return reply({class:classroom,students:rows.map(studentSummary)});
  }
  async function createStudents(teacher,classId,count){
    if(!integer(count,1,50)) throw new RequestError(400,'Create 1 to 50 student keys at a time.');
    const students=await db.transaction(async client=>{
      const assigned=await client.query(
        'SELECT id FROM mensuration_classes WHERE id=$1 AND teacher=$2 FOR UPDATE',[classId,teacher]
      );
      if(!assigned.rows.length) throw new RequestError(404,'Class not found.');
      const {rows:[row]}=await client.query('SELECT COUNT(*)::integer AS count FROM mensuration_students WHERE classroom=$1',[classId]);
      if(row.count+count>200) throw new RequestError(400,'This class can have up to 200 student codes.');
      const issued=[];
      for(let n=row.count+1;n<=row.count+count;n++){
        const code='S'+String(n).padStart(2,'0'), secret=key(18);
        await client.query('INSERT INTO mensuration_students(classroom,code,secret) VALUES ($1,$2,$3)',[classId,code,digest(secret)]);
        issued.push({code,key:secret});
      }
      return issued;
    });
    return reply({students},201);
  }
  return async function dispatch(request){
    try{
      const route=new URL(request.url).pathname.replace(/^\/\.netlify\/functions\/workbook-api(?=\/|$)/,'/api');
      const method=request.method;
      const data=['POST','PUT'].includes(method) ? await bodyOf(request) : {};
      if(route==='/api/session'){
        if(method==='POST') return await signIn(request,data);
        if(method==='GET') return reply({role:(await session(request))?.role||null});
      }
      if(route==='/api/sign-out'&&method==='POST'){
        await db.query('DELETE FROM mensuration_sessions WHERE token=$1',[cookieToken(request)]);
        return reply({ok:true},200,cookie('',0));
      }
      if(route==='/api/progress'){
        const account=await session(request,'student');
        if(method==='GET') return reply(await studentRecord(account.student));
        if(method==='PUT') return await saveProgress(account.student,data);
      }
      if(route==='/api/classes'){
        const account=await session(request,'teacher');
        if(method==='GET'){
          const {rows}=await db.query('SELECT id,label FROM mensuration_classes WHERE teacher=$1 ORDER BY id',[account.teacher]);
          return reply({sections,classes:rows});
        }
        if(method==='POST'){
          const label=typeof data.label==='string'?data.label.trim():'';
          if(!label||label.length>60) throw new RequestError(400,'Enter a class label up to 60 characters.');
          const {rows:[row]}=await db.query('INSERT INTO mensuration_classes(teacher,label) VALUES ($1,$2) RETURNING id',[account.teacher,label]);
          return reply(row,201);
        }
      }
      const match=/^\/api\/classes\/(\d{1,10})(\/students)?$/.exec(route);
      if(match && integer(Number(match[1]),1,2147483647)){
        const account=await session(request,'teacher');
        const classId=Number(match[1]);
        if(method==='GET'&&!match[2]) return await roster(account.teacher,classId);
        if(method==='POST'&&match[2]) return await createStudents(account.teacher,classId,data.count);
      }
      throw new RequestError(404,'Page not found.');
    }catch(error){
      if(error instanceof RequestError) return reply({error:error.message},error.status);
      console.error('Workbook database request failed:',error.code||error.name);
      return reply({error:'The workbook server is unavailable. Please try again.'},503);
    }
  };
}
