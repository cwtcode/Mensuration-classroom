import {getConnectionString, getDatabase} from '@netlify/database';
import {createApi, adminCredential} from '../../server/api.mjs';
import {createDatabase, installSchema, wrapDatabasePool} from '../../server/database.mjs';

let ready;
let activeConnection;
const readEnv=name=>globalThis.Netlify?.env?.get(name)??process.env[name];

export default async function workbookApi(request){
  let api;
  let stage='database connection';
  try{
    const external=readEnv('DATABASE_URL');
    const connectionString=external||getConnectionString();
    if(!ready||activeConnection!==connectionString){
      const admin=adminCredential({
        ADMIN_ACCESS_KEY:readEnv('ADMIN_ACCESS_KEY'),
        TEACHER_ACCESS_KEY:readEnv('TEACHER_ACCESS_KEY'),
      });
      stage='database client';
      activeConnection=connectionString;
      if(external){
        const db=createDatabase(connectionString);
        ready=installSchema(db).then(()=>createApi(db,admin));
      }else{
        const db=wrapDatabasePool(getDatabase().pool);
        ready=Promise.resolve(createApi(db,admin));
      }
    }
    stage='database initialization';
    api=await ready;
  }catch(error){
    ready=undefined;
    console.error('Workbook service initialization failed at '+stage+':',error.code||error.name);
    return Response.json({error:'Classroom setup is unavailable. Check the server environment and database permissions.'},{
      status:503,headers:{'Cache-Control':'no-store'}
    });
  }
  return api(request);
}
