import catalog from './catalog.json' with {type: 'json'};

export const {sections, lessons} = catalog;
const {tutorialPlans} = catalog;
const routes = new Set(lessons.flatMap(section=>section.map(step=>step.r)));
routes.delete('');
export const integer = (value, min, max) => Number.isSafeInteger(value) && value>=min && value<=max;

export class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function invalid(){
  throw new RequestError(400,'The request contains invalid workbook progress.');
}
function object(value){
  return value !== null && typeof value==='object' && !Array.isArray(value);
}
function fields(data,names){
  if(!object(data)) invalid();
  return Object.fromEntries(names.split(' ').filter(name=>Object.hasOwn(data,name)).map(name=>[name,data[name]]));
}
function sectionMap(data,check){
  if(!object(data) || Object.entries(data).some(([key,value])=>!(/^[0-7]$/.test(key)&&check(Number(key),value)))) invalid();
  return data;
}
const bool = value => typeof value==='boolean';
const short = value => typeof value==='string' && value.length<=24;
const day = value => short(value) && /^[0-9/ .-]+$/.test(value);

function cleanAttempt(raw,sessions,hintOnly=false){
  const keys='key sec week session level';
  const event=fields(raw,hintOnly?keys:keys+' step r kind ok first hint whyExplained tag day');
  const {sec,key,level,week,session}=event;
  if(!integer(sec,0,7)||typeof key!=='string'||!integer(level,0,4)||
     typeof week!=='string'||!/^\d{4}-W\d{2}$/.test(week)||!integer(session,0,sessions)) invalid();
  const ordinary=/^([0-7])\.(\d{1,3})$/.exec(key);
  const spiral=/^session\.\d{1,6}\.([a-z]+)\.(write|why|rebuild)\.\d{1,2}$/.exec(key);
  if(ordinary && Number(ordinary[1])===sec && lessons[sec][Number(ordinary[2])]){
    const expected=lessons[sec][Number(ordinary[2])];
    if(!hintOnly && (event.step!==Number(ordinary[2])||event.r!==expected.r||
       event.kind!==expected.kind||level!==expected.level)) invalid();
  }else{
    const spiralKind={write:'spiral',why:'spiralwhy',rebuild:'rebuild'};
    if(!spiral || !routes.has(spiral[1]) || (!hintOnly && (event.step!==null||
       event.r!==spiral[1]||event.kind!==spiralKind[spiral[2]]))) invalid();
  }
  if(!hintOnly && (!bool(event.ok)||!bool(event.first)||!bool(event.whyExplained)||
     !integer(event.hint,0,3)||(event.tag!==undefined&&!['',null,'A','B','C','D','E','F','G'].includes(event.tag))||
     !day(event.day))) invalid();
  return event;
}

export function cleanProgress(raw){
  const data=fields(raw,'sec pos unlock events hints facts sessions sessionDays state lastRoute lastSection finished tutorialPace');
  if(!integer(data.sec,0,7)) invalid();
  data.tutorialPace??='guided';
  if(typeof data.tutorialPace!=='string'||!Object.hasOwn(tutorialPlans,data.tutorialPace)) invalid();
  for(const key of ['pos','unlock']) sectionMap(data[key],(index,val)=>integer(val,0,lessons[index].length-1));
  if(Object.entries(data.pos).some(([key,index])=>index>(data.unlock[key]||0))) invalid();
  data.finished=sectionMap(data.finished??{},(_,value)=>bool(value));
  if(!integer(data.sessions,0,100000)||!Array.isArray(data.sessionDays)||
     data.sessionDays.length>100000||!data.sessionDays.every(day)) invalid();
  for(const key of ['lastRoute','lastSection']){
    if(data[key]!==''&&!routes.has(data[key])) invalid();
  }
  if(!object(data.facts)) invalid();
  data.facts=Object.fromEntries(Object.entries(data.facts).map(([route,values])=>{
    if(!routes.has(route)) invalid();
    const fact=fields(values,'why l4 retell recall');
    if(!Object.values(fact).every(bool)) invalid();
    return [route,fact];
  }));
  for(const key of ['events','hints']){
    if(!Array.isArray(data[key])||data[key].length>40000) invalid();
    data[key]=data[key].map(event=>cleanAttempt(event,data.sessions,key==='hints'));
  }
  if(data.state!=null){
    let state=fields(data.state,'key fail hint value valueTouched');
    if(state.key!==lessons[data.sec][data.pos[data.sec]||0].key) state=null;
    else if(!integer(state.fail,0,100000)||!integer(state.hint,0,3)||!integer(state.value,0,1000)||
        (state.valueTouched!==undefined&&!bool(state.valueTouched))) invalid();
    if(state) state.passed=false;
    data.state=state;
  }
  return data;
}

export function studentSummary(row){
  const progress=row.progress||{};
  const correct=new Set((progress.events||[]).filter(step=>step.ok).map(step=>step.key));
  const section=progress.sec??1;
  const plan=tutorialPlans[progress.tutorialPace]??tutorialPlans.guided;
  const activity=plan[section].findLastIndex(index=>index<=(progress.pos?.[section]??0))+1;
  return {
    code:row.code,savedAt:row.saved_at===null?null:Number(row.saved_at),
    section,activity:Math.max(1,activity),
    sections:lessons.map((steps,index)=>{
      const memories=steps.filter(step=>step.kind==='memory');
      const quiz=steps.filter(step=>step.quiz);
      const planned=plan[index].map(step=>steps[step]).concat(quiz);
      const remembered=memories.filter(step=>correct.has(step.key)).length;
      return {
        section:index,completed:planned.filter(step=>correct.has(step.key)).length,total:planned.length,
        remembered,formulas:memories.length,
        quizCompleted:quiz.filter(step=>correct.has(step.key)).length,quizTotal:quiz.length,
        mastered:memories.length>0 && remembered===memories.length &&
          memories.every(step=>progress.facts?.[step.r]?.why===true),
      };
    }),
  };
}
