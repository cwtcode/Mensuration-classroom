import {getConnectionString, getDatabase} from '@netlify/database';
import {createApi, teacherCredentials} from '../../server/api.mjs';
import {createDatabase, installSchema, wrapDatabasePool} from '../../server/database.mjs';

let ready;
let activeConnection;
export default async function workbookApi(request){
  let api;
  try{
    const external=process.env.DATABASE_URL;
    const connectionString=external||getConnectionString();
    if(!ready||activeConnection!==connectionString){
      const teachers=teacherCredentials(process.env);
      activeConnection=connectionString;
      if(external){
        const db=createDatabase(connectionString);
        ready=installSchema(db).then(()=>createApi(db,teachers));
      }else{
        const db=wrapDatabasePool(getDatabase().pool);
        ready=Promise.resolve(createApi(db,teachers));
      }
    }
    api=await ready;
  }catch(error){
    ready=undefined;
    console.error('Workbook service initialization failed:', error.code||error.name);
    return Response.json({error:'Classroom setup is unavailable. Check the server environment and database permissions.'},{
      status:503,headers:{'Cache-Control':'no-store'}
    });
  }
  return api(request);
}
