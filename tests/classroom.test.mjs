import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {createApi, adminCredential} from '../server/api.mjs';
import {installSchema} from '../server/database.mjs';
import {lessons} from '../server/progress.mjs';

const adminKey='test_admin_key_that_is_long_1';
const teacherPassword='teacher chooses a longer password';

test('administrator, teacher and student accounts preserve class ownership and progress',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const migrations=['20261214000000_create_mensuration_tables.sql','20261214000001_student_passwords.sql'];
  for(const name of migrations){
    const migration=new URL('../netlify/database/migrations/'+name,import.meta.url);
    await db.exec(await readFile(migration,'utf8'));
  }
  const {rows:[legacy]}=await db.query("INSERT INTO mensuration_classes(teacher,label) VALUES ('teacher','Existing 3A') RETURNING id");
  await db.query("INSERT INTO mensuration_students(classroom,code,username,username_key,revision) VALUES ($1,'S01','Existing Student','existing student',3)",[legacy.id]);
  await db.exec(await readFile(new URL('../netlify/database/migrations/20261214000002_staff_accounts.sql',import.meta.url),'utf8'));
  await installSchema(db);
  const dispatch=createApi(db,adminCredential({TEACHER_ACCESS_KEY:adminKey}));
  const call=async (path,{method='GET',token,body}={})=>{
    const headers={};
    if(token) headers.Cookie=token;
    if(body!==undefined){headers['X-Workbook-Request']='1';headers['Content-Type']='application/json';}
    const response=await dispatch(new Request('https://school.example'+path,{
      method,headers,...(body!==undefined?{body:JSON.stringify(body)}:{}),
    }));
    return {status:response.status,data:await response.json(),cookie:response.headers.get('Set-Cookie')};
  };
  const signInTeacher=(username,password)=>call('/api/session',{method:'POST',body:{role:'teacher',username,password}});
  const tokenFor = response => {
    assert.equal(response.status,200);
    assert.match(response.cookie,/HttpOnly; SameSite=Strict; Secure/);
    return response.cookie.split(';')[0];
  };
  const setPassword=(token,currentPassword,newPassword)=>call('/api/password',{method:'POST',token,body:{currentPassword,newPassword}});
  const signInStudent=(username,password)=>call('/api/session',{method:'POST',body:{role:'student',username,password}});
  const signIn=async (username,password)=>{
    const response=await signInStudent(username,password);
    assert.equal(response.status,200);
    assert.match(response.cookie,/HttpOnly; SameSite=Strict; Secure/);
    return {token:response.cookie.split(';')[0],mustChange:response.data.mustChange};
  };

  assert.equal((await call('/api/session',{method:'POST',body:{role:'teacher',key:adminKey}})).status,401);
  assert.equal((await call('/api/session',{method:'POST',body:{role:'admin',key:'wrong test key'}})).status,401);
  const adminResponse=await call('/api/session',{method:'POST',body:{role:'admin',key:adminKey}});
  assert.deepEqual(adminResponse.data,{role:'admin',mustChange:false});
  const admin=tokenFor(adminResponse);
  assert.equal((await call('/api/teachers')).status,401);
  assert.equal((await call('/api/teachers',{token:admin})).data.legacy[0].owner,'teacher');
  const issuedTeacher=await call('/api/teachers',{method:'POST',token:admin,body:{username:'Ms Chan',legacyOwner:'teacher'}});
  assert.equal(issuedTeacher.status,201);
  assert.match(issuedTeacher.data.password,/^[A-Za-z0-9]{16}$/);
  assert.equal((await call('/api/teachers',{method:'POST',token:admin,body:{username:'Mrs Lee',legacyOwner:'teacher'}})).status,409);
  assert.equal((await call('/api/teachers',{method:'POST',token:admin,body:{username:'MS CHAN'}})).status,409);
  const teacherResponse=await signInTeacher('ms chan',issuedTeacher.data.password);
  assert.deepEqual(teacherResponse.data,{role:'teacher',mustChange:true});
  const teacher=tokenFor(teacherResponse);
  assert.deepEqual((await call('/api/session',{token:teacher})).data,teacherResponse.data);
  assert.equal((await call('/api/classes',{token:teacher})).status,403);
  assert.equal((await call('/api/teachers',{token:teacher})).status,403);
  assert.equal((await setPassword(teacher,'wrong test password',teacherPassword)).status,401);
  assert.equal((await setPassword(teacher,issuedTeacher.data.password,teacherPassword)).status,200);
  assert.equal((await signInTeacher('Ms Chan',issuedTeacher.data.password)).status,401);
  assert.equal((await call('/api/session',{token:teacher})).data.mustChange,false);
  const legacyRoster=await call('/api/classes/'+legacy.id,{token:teacher});
  assert.equal(legacyRoster.data.students[0].username,'Existing Student');
  const list=await call('/api/teachers',{token:admin});
  assert.deepEqual(list.data.teachers,[{owner:'teacher',username:'Ms Chan',mustChange:false}]);
  assert.deepEqual(list.data.legacy,[]);
  const otherIssued=await call('/api/teachers',{method:'POST',token:admin,body:{username:'Mr Lau'}});
  const otherTeacher=tokenFor(await signInTeacher('Mr Lau',otherIssued.data.password));
  assert.equal((await setPassword(otherTeacher,otherIssued.data.password,'second teacher permanent password')).status,200);
  const adminCreated=await call('/api/classes',{method:'POST',token:admin,body:{label:'Class 2A',owner:issuedTeacher.data.owner}});
  assert.equal(adminCreated.status,201);
  assert.equal((await call('/api/classes/'+adminCreated.data.id,{token:teacher})).status,200);
  assert.equal((await call('/api/classes/'+adminCreated.data.id,{token:otherTeacher})).status,404);
  const managed=await call('/api/classes/'+legacy.id+'/students',{method:'POST',token:admin,body:{usernames:['Added by admin']}});
  assert.equal(managed.status,201);
  assert.equal(managed.data.students[0].code,'S02');

  // Teachers can create classes, but cannot assign them to another teacher.
  const created=await call('/.netlify/functions/workbook-api/classes',{method:'POST',token:teacher,body:{label:'Class 3B',owner:otherIssued.data.owner}});
  assert.equal(created.status,201);
  const classRoute='/api/classes/'+created.data.id;
  assert.equal((await call(classRoute,{token:otherTeacher})).status,404);
  assert.equal((await call(classRoute+'/students',{method:'POST',token:otherTeacher,body:{usernames:['Someone Else']}})).status,404);
  assert.deepEqual((await call('/api/classes',{token:otherTeacher})).data.classes,[]);

  // The teacher issues a username and a one-time password for each student.
  const issued=await call(classRoute+'/students',{method:'POST',token:teacher,body:{usernames:['Chan Tai Man','  Lee   Ka Yee ']}});
  assert.equal(issued.status,201);
  assert.deepEqual(issued.data.students.map(s=>s.code),['S01','S02']);
  assert.deepEqual(issued.data.students.map(s=>s.username),['Chan Tai Man','Lee Ka Yee']);
  const [first,second]=issued.data.students;
  assert.match(first.password,/^[A-Za-z0-9]{10}$/);
  assert.notEqual(first.password,second.password);
  assert.equal(issued.data.students[0].key,undefined);
  assert.doesNotMatch(JSON.stringify(issued.data),/scrypt/);
  assert.equal((await call(classRoute+'/students',{method:'POST',token:teacher,body:{count:2}})).status,400);
  assert.equal((await call(classRoute+'/students',{method:'POST',token:teacher,body:{usernames:['Chan Tai Man','chan tai man']}})).status,400);
  assert.equal((await call(classRoute+'/students',{method:'POST',token:teacher,body:{usernames:['CHAN TAI MAN']}})).status,409);
  assert.equal((await call(classRoute+'/students',{method:'POST',token:teacher,body:{usernames:['A']}})).status,400);

  // Access keys no longer sign students in, and a wrong password is refused.
  assert.equal((await call('/api/session',{method:'POST',body:{role:'student',key:first.password}})).status,401);
  assert.equal((await signInStudent('Chan Tai Man','not-the-password')).status,401);
  assert.equal((await signInStudent('Nobody At All',first.password)).status,401);
  assert.equal((await signInStudent('Chan Tai Man','')).status,401);

  // A temporary password works once and asks for a new password before anything is saved.
  const temp=await signIn('chan tai man',first.password);
  assert.equal(temp.mustChange,true);
  const secondDevice=await signIn('Chan Tai Man',first.password);
  assert.equal((await call('/api/session',{token:temp.token})).data.mustChange,true);
  const blocked=await call('/api/progress',{method:'PUT',token:temp.token,body:{studentId:1,revision:0,progress:{}}});
  assert.equal(blocked.status,403);
  assert.equal((await call('/api/password',{method:'POST',token:temp.token,body:{currentPassword:'wrong',newPassword:'a-long-enough-password'}})).status,401);
  assert.equal((await call('/api/password',{method:'POST',token:temp.token,body:{currentPassword:first.password,newPassword:'short'}})).status,400);
  assert.equal((await call('/api/password',{method:'POST',token:temp.token,body:{currentPassword:first.password,newPassword:'chan tai man'}})).status,400);
  assert.equal((await call('/api/password',{method:'POST',token:temp.token,body:{currentPassword:first.password,newPassword:first.password}})).status,400);
  const changed=await call('/api/password',{method:'POST',token:temp.token,body:{currentPassword:first.password,newPassword:'my own password 1'}});
  assert.equal(changed.status,200);
  assert.equal(changed.data.mustChange,false);
  assert.equal((await call('/api/progress',{token:secondDevice.token})).status,401);
  assert.equal((await call('/api/session',{token:temp.token})).data.mustChange,false);
  assert.equal((await signInStudent('Chan Tai Man',first.password)).status,401);

  // The student's own record is the only one they can read.
  const firstSession=await signIn('Chan Tai Man','my own password 1');
  assert.equal(firstSession.mustChange,false);
  const classmate=await signIn('Lee Ka Yee',second.password);
  assert.equal((await call('/api/classes',{token:firstSession.token})).status,403);
  assert.equal((await call('/api/progress',{token:teacher})).status,403);
  assert.equal((await call('/api/progress')).status,401);
  assert.equal((await call('/api/me')).status,401);
  assert.equal((await call('/api/me',{token:teacher})).status,403);
  const {id}= (await call('/api/progress',{token:firstSession.token})).data;
  const overview=(await call('/api/me',{token:firstSession.token})).data;
  assert.equal(overview.code,'S01');
  assert.equal(overview.username,'Chan Tai Man');
  assert.equal(overview.mustChange,false);
  assert.equal(overview.classLabel,'Class 3B');
  assert.equal(overview.sectionNames.length,8);
  assert.doesNotMatch(JSON.stringify(overview),/secret|password|scrypt|events/);
  assert.equal((await call('/api/me',{token:classmate.token})).data.code,'S02');

  // Saving progress keeps the optimistic lock and never returns typed answers.
  const [activity]=lessons[1];
  const baseAttempt={...activity,sec:1,step:0,ok:true,first:true,hint:0,session:1,whyExplained:false,tag:'',week:'2026-W51',day:'2026-12-14'};
  const firstQuiz=lessons[1].find(step=>step.quiz===1);
  const quizAttempt={...baseAttempt,...firstQuiz,step:lessons[1].indexOf(firstQuiz)};
  const progress={
    sec:1,tutorialPace:'quick',pos:{1:1},unlock:{1:1},sessions:1,sessionDays:['2026-12-14'],
    lastRoute:'',lastSection:'',facts:{},finished:{},hints:[],
    events:[{...baseAttempt,answer:'private first draft'},quizAttempt],
    state:{key:'1.1',fail:0,hint:0,value:0,text:'private second draft'},
  };
  const save=(token,studentId,revision,extra={})=>call('/api/progress',{
    token,method:'PUT',body:{studentId,revision,progress,...extra},
  });
  assert.equal((await save(classmate.token,id,0)).status,403);
  const otherDevice=await signIn('Chan Tai Man','my own password 1');
  const writes=await Promise.all([save(firstSession.token,id,0),save(otherDevice.token,id,0)]);
  assert.deepEqual(writes.map(v=>v.status).sort(),[200,409]);
  const record=(await call('/api/progress',{token:otherDevice.token})).data;
  assert.equal(record.revision,1);
  assert.equal(record.progress.pos[1],1);
  assert.equal(record.progress.tutorialPace,'quick');
  assert.equal(record.progress.state.passed,false);
  assert.doesNotMatch(JSON.stringify(record),/private|answer/);
  assert.equal((await save(otherDevice.token,id,1,{importBackup:true})).status,400);

  // The teacher sees usernames and password status, never a hash.
  const roster=(await call(classRoute,{token:teacher})).data.students;
  assert.equal(roster[0].sections[1].completed,2);
  assert.equal(roster[0].sections[1].quizCompleted,1);
  assert.equal(roster[0].sections[1].quizTotal,4);
  assert.equal(roster[0].username,'Chan Tai Man');
  assert.equal(roster[0].mustChange,false);
  assert.equal(roster[1].username,'Lee Ka Yee');
  assert.equal(roster[1].mustChange,true);
  assert.equal(roster[1].savedAt,null);
  assert.doesNotMatch(JSON.stringify(roster),/secret|password|scrypt|events|private/);

  // Repeated wrong passwords pause the account.
  for(let attempt=0;attempt<5;attempt++){
    assert.equal((await signInStudent('Lee Ka Yee','wrong password')).status,401);
  }
  const locked=await signInStudent('Lee Ka Yee',second.password);
  assert.equal(locked.status,429);
  assert.match(locked.data.error,/Too many sign-in attempts/);

  // The teacher resets a password: the old one stops working and old sessions end.
  const reset=await call(classRoute+'/students/S02/account',{method:'POST',token:teacher,body:{reset:true}});
  assert.equal(reset.status,200);
  assert.equal(reset.data.username,'Lee Ka Yee');
  assert.match(reset.data.password,/^[A-Za-z0-9]{10}$/);
  assert.equal((await call('/api/progress',{token:classmate.token})).status,401);
  assert.equal((await signInStudent('Lee Ka Yee',second.password)).status,401);
  assert.equal((await signInStudent('Lee Ka Yee',reset.data.password)).data.mustChange,true);
  assert.equal((await call(classRoute+'/students/S02/account',{method:'POST',token:otherTeacher,body:{reset:true}})).status,404);
  assert.equal((await call(classRoute+'/students/S99/account',{method:'POST',token:teacher,body:{reset:true}})).status,404);

  // A teacher can correct a username without disturbing the student's password.
  const renamed=await call(classRoute+'/students/S01/account',{method:'POST',token:teacher,body:{username:'Chan Tai Man 3B'}});
  assert.equal(renamed.status,200);
  assert.equal(renamed.data.password,null);
  assert.equal((await call(classRoute+'/students/S01/account',{method:'POST',token:teacher,body:{username:'Lee Ka Yee'}})).status,409);
  assert.equal((await signIn('Chan Tai Man 3B','my own password 1')).mustChange,false);
  assert.equal((await signInStudent('Chan Tai Man','my own password 1')).status,401);

  assert.equal((await call('/api/classes',{token:admin})).data.classes.length,3);
  assert.equal((await call('/api/teachers/reset-password',{method:'POST',token:teacher,body:{owner:issuedTeacher.data.owner}})).status,403);
  for(let attempt=0;attempt<5;attempt++){
    assert.equal((await signInTeacher('Mr Lau','incorrect teacher password')).status,401);
  }
  assert.equal((await signInTeacher('Mr Lau','second teacher permanent password')).status,429);
  const resetStaff=await call('/api/teachers/reset-password',{method:'POST',token:admin,body:{owner:otherIssued.data.owner}});
  assert.equal(resetStaff.status,200);
  assert.equal((await call('/api/classes',{token:otherTeacher})).status,401);
  assert.equal((await signInTeacher('Mr Lau',resetStaff.data.password)).data.mustChange,true);
  assert.equal((await signInTeacher('Mr Lau','second teacher permanent password')).status,401);

  // A dedicated admin key takes priority and rotating it revokes existing admin sessions only.
  const newDispatch=createApi(db,adminCredential({ADMIN_ACCESS_KEY:'admin_key_rotated_for_preview_test',TEACHER_ACCESS_KEY:adminKey}));
  assert.equal((await newDispatch(new Request('https://school.example/api/classes',{headers:{Cookie:admin}}))).status,401);
  assert.equal((await newDispatch(new Request('https://school.example/api/classes',{headers:{Cookie:teacher}}))).status,200);
  await call('/api/sign-out',{method:'POST',body:{},token:firstSession.token});
  assert.equal((await call('/api/progress',{token:firstSession.token})).status,401);
  assert.equal((await call('/api/progress',{token:otherDevice.token})).status,200);
});
