import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {PGlite} from '@electric-sql/pglite';
import {createApi, teacherCredentials} from '../server/api.mjs';
import {installSchema} from '../server/database.mjs';
import {lessons} from '../server/progress.mjs';

const teacherOne='test_teacher_key_that_is_long_1';
const teacherTwo='test_teacher_key_that_is_long_2';

test('student sessions, persistent saves and class ownership',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const migration=new URL('../netlify/database/migrations/20261214000000_create_mensuration_tables.sql',import.meta.url);
  await db.exec(await readFile(migration,'utf8'));
  await installSchema(db);
  const teachers=teacherCredentials({TEACHER_ACCESS_KEY:teacherOne,WORKBOOK_TEACHERS:JSON.stringify({second:teacherTwo})});
  const dispatch=createApi(db,teachers);
  const call=async (path,{method='GET',token,body}={})=>{
    const headers={};
    if(token) headers.Cookie=token;
    if(body!==undefined){headers['X-Workbook-Request']='1';headers['Content-Type']='application/json';}
    const response=await dispatch(new Request('https://school.example'+path,{
      method,headers,...(body!==undefined?{body:JSON.stringify(body)}:{}),
    }));
    return {status:response.status,data:await response.json(),cookie:response.headers.get('Set-Cookie')};
  };
  const signIn=async (role,key)=>{
    const response=await call('/api/session',{method:'POST',body:{role,key}});
    assert.equal(response.status,200);
    assert.match(response.cookie,/HttpOnly; SameSite=Strict; Secure/);
    return response.cookie.split(';')[0];
  };
  const teacher=await signIn('teacher',teacherOne);
  const otherTeacher=await signIn('teacher',teacherTwo);
  const created=await call('/.netlify/functions/workbook-api/classes',{method:'POST',token:teacher,body:{label:'Class 3B'}});
  assert.equal(created.status,201);
  const classRoute='/api/classes/'+created.data.id;
  assert.equal((await call(classRoute,{token:otherTeacher})).status,404);
  assert.equal((await call(classRoute+'/students',{method:'POST',token:otherTeacher,body:{count:1}})).status,404);
  assert.deepEqual((await call('/api/classes',{token:otherTeacher})).data.classes,[]);
  const issued=await call(classRoute+'/students',{method:'POST',token:teacher,body:{count:2}});
  assert.equal(issued.status,201);
  assert.deepEqual(issued.data.students.map(s=>s.code),['S01','S02']);
  const access=issued.data.students[0].key;
  const first=await signIn('student',access);
  const second=await signIn('student',access);
  const classmate=await signIn('student',issued.data.students[1].key);
  assert.equal((await call('/api/classes',{token:first})).status,403);
  assert.equal((await call('/api/progress',{token:teacher})).status,403);
  assert.equal((await call('/api/progress')).status,401);
  const {id}= (await call('/api/progress',{token:first})).data;
  const [activity]=lessons[1];
  const baseAttempt={...activity,sec:1,step:0,ok:true,first:true,hint:0,session:1,whyExplained:false,tag:'',week:'2026-W51',day:'2026-12-14'};
  const firstQuiz=lessons[1].find(step=>step.quiz===1);
  const quizAttempt={...baseAttempt,...firstQuiz,step:lessons[1].indexOf(firstQuiz)};
  const progress={
    sec:1,pos:{1:1},unlock:{1:1},sessions:1,sessionDays:['2026-12-14'],
    lastRoute:'',lastSection:'',facts:{},finished:{},hints:[],
    events:[{...baseAttempt,answer:'private first draft'},quizAttempt],
    state:{key:'1.1',fail:0,hint:0,value:0,text:'private second draft'},
  };
  const save=(token,studentId,revision,extra={})=>call('/api/progress',{
    token,method:'PUT',body:{studentId,revision,progress,...extra},
  });
  assert.equal((await save(classmate,id,0)).status,403);
  const writes=await Promise.all([save(first,id,0),save(second,id,0)]);
  assert.deepEqual(writes.map(v=>v.status).sort(),[200,409]);
  const record=(await call('/api/progress',{token:second})).data;
  assert.equal(record.revision,1);
  assert.equal(record.progress.pos[1],1);
  assert.equal(record.progress.state.passed,false);
  assert.doesNotMatch(JSON.stringify(record),/private|answer/);
  assert.equal((await save(second,id,1,{importBackup:true})).status,400);
  const roster=(await call(classRoute,{token:teacher})).data.students;
  assert.equal(roster[0].sections[1].completed,2);
  assert.equal(roster[0].sections[1].quizCompleted,1);
  assert.equal(roster[0].sections[1].quizTotal,4);
  assert.equal(roster[1].savedAt,null);
  assert.doesNotMatch(JSON.stringify(roster),/secret|events|private/);
  await call('/api/sign-out',{method:'POST',body:{},token:first});
  assert.equal((await call('/api/progress',{token:first})).status,401);
  assert.equal((await call('/api/progress',{token:second})).status,200);
  const newDispatch=createApi(db,teacherCredentials({TEACHER_ACCESS_KEY:'teacher_key_rotated_for_preview_test'}));
  const oldResponse=await newDispatch(new Request('https://school.example/api/classes',{headers:{Cookie:teacher}}));
  assert.equal(oldResponse.status,401);
});
