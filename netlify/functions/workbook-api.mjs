import {createApi, teacherCredentials} from '../../server/api.mjs';
import {createDatabase, installSchema} from '../../server/database.mjs';

let ready;
export default async function workbookApi(request){
  let api;
  try{
    if(!ready){
      const teachers=teacherCredentials(process.env);
      const db=createDatabase(process.env.DATABASE_URL);
      ready=installSchema(db).then(()=>createApi(db,teachers));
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
