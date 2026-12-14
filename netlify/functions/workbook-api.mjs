import {getConnectionString, getDatabase} from '@netlify/database';
import {createApi, teacherCredentials} from '../../server/api.mjs';
import {createDatabase, installSchema, wrapDatabasePool} from '../../server/database.mjs';

let ready;
let activeConnection;
const readEnv=name=>globalThis.Netlify?.env?.get(name)??process.env[name];
const credentialDiagnostics=new Set([
  'WORKBOOK_TEACHERS must be a JSON object.',
  'Invalid teacher account label or key.',
  'Each teacher needs a distinct access key.',
  'Configure a teacher access key.',
]);

export default async function workbookApi(request){
  let api;
  let stage='database connection';
  try{
    const external=readEnv('DATABASE_URL');
    const connectionString=external||getConnectionString();
    if(!ready||activeConnection!==connectionString){
      stage='teacher credentials';
      const teachers=teacherCredentials({
        TEACHER_ACCESS_KEY:readEnv('TEACHER_ACCESS_KEY'),
        WORKBOOK_TEACHERS:readEnv('WORKBOOK_TEACHERS'),
      });
      stage='database client';
      activeConnection=connectionString;
      if(external){
        const db=createDatabase(connectionString);
        ready=installSchema(db).then(()=>createApi(db,teachers));
      }else{
        const db=wrapDatabasePool(getDatabase().pool);
        ready=Promise.resolve(createApi(db,teachers));
      }
    }
    stage='database initialization';
    api=await ready;
  }catch(error){
    ready=undefined;
    const reason=stage==='teacher credentials'&&credentialDiagnostics.has(error.message)
      ? error.message
      : error.code||error.name;
    console.error('Workbook service initialization failed at '+stage+':',reason);
    return Response.json({error:'Classroom setup is unavailable. Check the server environment and database permissions.'},{
      status:503,headers:{'Cache-Control':'no-store'}
    });
  }
  return api(request);
}
