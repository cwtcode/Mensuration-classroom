const $=s=>document.querySelector(s);
const icons={path:'M4 5h5v5H4z M15 14h5v5h-5z M9 7h4q4 0 4 5',chart:'M4 20h16M6 16v-4m5 4V6m5 10V9',class:'M15 19v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m8-11a3 3 0 1 1-6 0 3 3 0 0 1 6 0m4-2a3 3 0 0 1 0 6m2 2q3 1 3 5',menu:'M4 6h16M4 12h16M4 18h16',book:'M3 4q5-1 9 2 4-3 9-2v14q-5-1-9 2-4-3-9-2zM12 6v14',back:'M19 12H5m6-6-6 6 6 6',next:'M4 12h15m-6-6 6 6-6 6',bulb:'M8 16q0-2-2-5a7 7 0 1 1 12 0q-2 3-2 5zM9 19h6m-5 3h4',cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10',save:'M4 7h16v12H4zM8 7V4h8v3m-8 6 3 3 5-6',check:'m4 12 5 5L20 6',tools:'M3 5h18M3 12h18M3 19h18M8 3v4m8 3v4M9 17v4',close:'m6 6 12 12M18 6 6 18',repeat:'M4 11a8 8 0 1 1 2 8M4 4v7h7',eye:'M2 12q10-14 20 0-10 14-20 0z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'};
const ic=k=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
const btn=(txt,act,cls='',attrs='')=>'<button type="button" data-act="'+act+'" class="'+cls+'" '+attrs+'>'+txt+'</button>';
const tiny=(d=0)=>'<svg class="mini" aria-hidden="true" viewBox="0 0 44 38">'+[path('M5 28l14-20 19 20-17 6Z','#acd3bd')+line([19,8],[21,34]),poly([[5,25],[18,18],[38,22],[23,31]],'#b7d7c2')+path('M5 20l13-7 20 4-15 9Z','#e4b68c'),poly([[5,11],[23,6],[39,11],[21,17]],'#b8d4bd')+line([21,17],[21,30],rose,3)+path('M8 28l13 5 15-6','none',teal,2)][d%3]+'</svg>';
const roman={pyr:'⅓',cv:'⅓',sv:'⁴⁄₃'};
const meta={
 '⅓':['one third','Three equal fills or pieces','1'], '⁴⁄₃':['four thirds','Two cylinder shares and a two-radius height','1'],
 'B':['base area','The area of the chosen base','cm²'],'h':['height','The perpendicular height','cm'],'h²':['height squared','The square on the upright leg','cm²'],
 'r':['radius','Centre to rim of the base','cm'],'r²':['radius squared','A square on the radius','cm²'],'r³':['radius cubed','A cube with the radius as its edge','cm³'],
 'l':['slant height','The straight radius of the opened sector','cm'],'π':['pi','The ratio of a circle’s rim to its diameter','1'],
 '4':['four','The number of matching disc areas','1'],'3':['three','Two disc areas of skin and one cut face','1'],
 '×':['multiply','Scale one quantity by another','operation'],'+':['add','Join like measures','operation'],'−':['subtract','Remove a like measure','operation'],
 '(l₁/l₂)':['length ratio','First corresponding length divided by the second','ratio'],'²':['square','Use two directions','power'],'³':['cube','Use three directions','power'],
 'r₁':['large radius','Centre to rim on the large base','cm'],'r₂':['small radius','Centre to rim on the cut','cm'],'l₁':['large slant height','Original tip to the large rim','cm'],'l₂':['small slant height','Original tip to the cut rim','cm'],
 'perpendicular distance':['perpendicular distance','A line meeting the base at a right angle','cm'],'from the vertex':['from the vertex','Start at the tip','words'],'to the base':['to the base','End on the base plane','words']
};
function tokenMeta(t){return meta[t]||[t,t.includes('volume')?'Space inside this pointed solid':'Area of this part of the surface',t.includes('volume')?'cm³':'cm²']}
function add(sec,r,kind,details={}){let list=lessons[sec];list.push({...details,sec,r:r?.id||'',kind,i:list.length,key:sec+'.'+list.length,level:details.level||0})}
// The first number selects the demonstration in Quick review. Step by step adds
// the second question. Full practice keeps the original activities and reward IDs.
const visualQuestions={
 height:[1,2],pyr:[2,1],pnet:[2,5],tri:[4,6],cv:[4,3],curved:[5,4],ct:[2,6],
 sv:[5,6],sa:[6,1],hemi:[5,6],ar:[5,2],vr:[5,4],fv:[1,3],fc:[6,4],ft:[6,5],
};
prep.forEach((x,i)=>add(0,null,'question',{q:x,label:'Quick Review',seq:i+1}));
for(const r of routes){
 r.steps.forEach((x,i)=>add(r.sec,r,'question',{q:x,seq:i+1}));
 for(let i=0;i<3;i++)add(r.sec,r,'card',{slot:i});
 add(r.sec,r,'why');
 r.tokens.forEach((t,i)=>add(r.sec,r,'build',{level:1,slot:i}));
 add(r.sec,r,'build',{level:2,slot:r.tokens.findIndex(t=>['×','+','−','²','³','from the vertex'].includes(t))});
 r.tokens.forEach((t,i)=>add(r.sec,r,'build',{level:3,slot:i}));
 add(r.sec,r,'memory',{level:4});
 (practice[r.id]||[]).forEach(x=>add(r.sec,r,'question',{q:x,level:3,label:'Transfer practice'}));
 add(r.sec,r,'retell',{level:4});add(r.sec,r,'recall',{level:4});
}
checks.forEach(([pic,text,yes,why],i)=>add(7,null,'question',{q:pick(pic,text,[yes?'Correct':'Incorrect',yes?'Incorrect':'Correct'],why),level:4,label:'Checkpoint '+(i+1)}));
sectionQuizzes.forEach((questions,sec)=>{
 questions.forEach((question,index)=>add(sec,null,'question',{q:question,label:'Section quiz',quiz:index+1}));
});
const quizStarts=lessons.map(steps=>steps.find(step=>step.quiz===1)?.i??steps.length);
const tutorialLast=sec=>quizStarts[sec]-1;
const tutorialPlans=Object.fromEntries(['quick','guided','extended'].map(pace=>[pace,
 lessons.map((steps,sec)=>steps.slice(0,quizStarts[sec]).filter(step=>{
  if(pace==='extended'||sec===7)return true;
  if(sec===0)return (pace==='quick'?[1,3]:[1,2,3]).includes(step.seq);
  if(step.kind==='why'||step.kind==='memory')return true;
  const questions=visualQuestions[step.r];
  return step.seq===questions[0]||(pace==='guided'&&(step.seq===questions[1]||
   sec!==6&&step.kind==='build'&&step.level===2));
 }).map(step=>step.i))
]));
const paceLabels={quick:'Quick review',guided:'Step by step',extended:'Full practice'};
const byId=Object.fromEntries(routes.map(r=>[r.id,r])), inSec=s=>routes.filter(r=>r.sec===s);
function shuffled(a,key){let h=2166136261;for(const x of key)h=Math.imul(h^x.charCodeAt(0),16777619);let b=[...a];for(let i=b.length-1;i>0;i--){h=(Math.imul(h,1664525)+1013904223)>>>0;let j=h%(i+1);[b[i],b[j]]=[b[j],b[i]]}return b}
const dbkey='ojm.mensuration.workbook.3';
const today=()=>new Date().toLocaleDateString('en-CA');
function weekOf(date=new Date()){let d=new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate()));d.setUTCDate(d.getUTCDate()+4-(d.getUTCDay()||7));let y=d.getUTCFullYear(),n=Math.ceil((((d-new Date(Date.UTC(y,0,1)))/86400000)+1)/7);return y+'-W'+String(n).padStart(2,'0')}
function lastWeek(){let d=new Date();d.setDate(d.getDate()-7);return weekOf(d)}
function profile(){return {sec:1,tutorialPace:'guided',pos:{},unlock:{},events:[],hints:[],facts:{},sessions:0,sessionDays:[],state:null,optout:false,overrides:{},lastRoute:'',lastSection:'',assigned:false}}
const freshDB=()=>({v:3,active:'S01',users:{S01:profile()},snap:[],settings:{classOn:false,paused:false,pin:'',errors:false,demo:false,mode:'pi'}});
let db,storeOk=true;try{db=JSON.parse(localStorage.getItem(dbkey))}catch(e){storeOk=false}
if(!db||db.v!==3||!db.users?.[db.active])db=freshDB();
let p=db.users[db.active],tab='home',activeQuiz=null,reviewTutorial=false,teacher=false,project=false,overlay=null,retry=null,retrieval=null,answer='',uiValue=0,draft={},reviewInfo='',pending='',guide='',whyCards=null;
const save=()=>{if(connectedStudent){scheduleConnectedSave();return}try{localStorage.setItem(dbkey,JSON.stringify(db));storeOk=true}catch(e){storeOk=false}};
function getFact(id){return p.facts[id]||(p.facts[id]={why:false,l4:false,retell:false,recall:false})}
function flags(s){let fs=inSec(s).map(r=>getFact(r.id));return {why:fs.length>0&&fs.every(f=>f.why),l4:fs.length>0&&fs.every(f=>f.l4),complete:fs.length>0&&fs.every(f=>f.retell&&f.recall)}}
function startSession(){p.sessions++;p.sessionDays.push(today());let target=p.lastSection||p.lastRoute;if(tutorialPace()==='extended'&&target&&getFact(target).l4)retrieval={r:target,phase:'write',slot:0};else retrieval=null;save()}
function isRecalling(){return Boolean(retrieval&&!activeQuiz)}
function current(){
 if(activeQuiz)return lessons[activeQuiz.sec][activeQuiz.i];
 if(retrieval){
  const {r,phase,slot}=retrieval;
  return {r,sec:byId[r].sec,kind:phase==='write'?'spiral':phase==='why'?'spiralwhy':'rebuild',slot,level:phase==='rebuild'?3:4,key:'session.'+p.sessions+'.'+r+'.'+phase+'.'+slot};
 }
 if(retry)return lessons[retry.sec][retry.i];
 return lessons[p.sec][Math.min(p.pos[p.sec]||0,tutorialLast(p.sec))];
}
function st(){return current()}
function route(){return byId[st().r]}
function setDraft(restore=false){
 const s=st(),old=restore&&p.state?.key===s.key?p.state:null;
 draft=old||{key:s.key,fail:0,hint:0,passed:false,text:'',value:s.q?.pic==='many'?0:s.q?.pic==='cut'?125:s.q?.pic==='grid'||s.q?.pic==='blocks'?2:0};
 answer=draft.text||'';uiValue=draft.value??0;whyCards=draft.whyCards??null;guide='';
 if(!retry&&!retrieval&&!activeQuiz)p.state=draft;
 save();
}
function sync(){
 draft.text=answer;draft.value=uiValue;draft.whyCards=whyCards;
 if(!retry&&!retrieval&&!activeQuiz)p.state=draft;
 save();
}
function openActivity(restore=false){
 tab='learn';
 closeDialog();
 setDraft(restore);
 render();
}
function tutorialPace(){return Object.hasOwn(tutorialPlans,p.tutorialPace)?p.tutorialPace:'guided'}
function tutorialSteps(sec){
 return tutorialPlans[tutorialPace()][sec].map(index=>lessons[sec][index]);
}
function setTutorialPace(pace){
 if(!Object.hasOwn(tutorialPlans,pace)||pace===tutorialPace())return;
 p.tutorialPace=pace;
 if(pace!=='extended')retrieval=null;
 save();
 render();
 document.querySelector('[data-act="pace-'+pace+'"]')?.focus();
}
function startAt(s,i=null,asRetry=false){
 if(i!==null&&lessons[s][i]?.quiz)return startSectionQuiz(s,i,asRetry);
 if(s===7&&!routes.every(r=>getFact(r.id).l4)){
  modal('Chapter review','<p>Write each section’s formulas at L4 to unlock the chapter summary and Checkpoint.</p>');
  return;
 }
 activeQuiz=null;
 const plan=tutorialSteps(s);
 const unlocked=p.unlock[s]||0;
 const correct=new Set(completed(p,s).map(event=>event.key));
 const firstIncomplete=plan.find(step=>!tutorialStepCompleted(step,correct));
 reviewTutorial=i!==null||!firstIncomplete;
 let n=i===null?(firstIncomplete??plan[0]).i:Math.min(i,unlocked,tutorialLast(s));
 const targetStep=lessons[s][n];
 if(['memory','recall'].includes(targetStep.kind)&&!getFact(targetStep.r).why){
  n=lessons[s].findIndex(t=>t.r===targetStep.r&&t.kind==='why');
 }
 if(asRetry)retry={sec:s,i:n};
 else{retry=null;p.sec=s;p.pos[s]=n;p.unlock[s]=Math.max(unlocked,n)}
 openActivity(!asRetry);
}
function tutorialStepCompleted(step,correct){
 return correct.has(step.key)&&(step.kind!=='why'||getFact(step.r).why);
}
function startSectionQuiz(sec,target=null,asRetry=false){
 const questions=lessons[sec]?.slice(quizStarts[sec]);
 if(!questions?.length)return;
 const correct=new Set(p.events.filter(event=>event.ok&&event.sec===sec).map(event=>event.key));
 const nextQuestion=questions.find(step=>!correct.has(step.key));
 const i=target??nextQuestion?.i??questions[0].i;
 retry=asRetry?{sec,i}:null;
 activeQuiz={sec,i};
 openActivity();
}
function endActivity(destination){
 activeQuiz=null;
 retry=null;
 tab=destination;
 render();
}
function next(){
 if(!draft.passed)return;
 const s=st();
 if(activeQuiz){
  if(retry){endActivity('progress');return}
  if(s.i<lessons[s.sec].length-1){activeQuiz.i++;setDraft();render();return}
  endActivity('home');
  modal('Section quiz complete','<p>You finished the quiz for '+esc(sections[s.sec])+'.</p>'+
    btn('Open tutorial','section-'+s.sec,'main')+' '+btn('Back to dashboard','home'));
  return;
 }
 if(retrieval){
  if(retrieval.phase==='rebuild'){
   if(++retrieval.slot>=route().tokens.length){retrieval.phase='write';retrieval.slot=0}
  }else if(retrieval.phase==='write')retrieval.phase='why';
  else retrieval=null;
 }else if(retry){endActivity('progress');return}
 else{
  const correct=new Set(completed(p,s.sec).map(event=>event.key));
  const nextStep=tutorialSteps(s.sec).find(step=>step.i>s.i&&(reviewTutorial||!tutorialStepCompleted(step,correct)));
  if(nextStep){
   p.pos[s.sec]=nextStep.i;
   p.unlock[s.sec]=Math.max(p.unlock[s.sec]||0,nextStep.i);
   setDraft(true);render();return;
  }
  const lastRoute=inSec(s.sec).at(-1);
  if(lastRoute)p.lastSection=lastRoute.id;
  p.finished??={};
  p.finished[s.sec]=true;
  save();
  endActivity('home');
  modal(s.sec===7?'Chapter review complete':'Tutorial complete','<p>You completed '+esc(sections[s.sec])+'.</p>'+
    (s.sec===7?'':btn('Open quiz','quiz-'+s.sec,'main')+' ')+btn('Back to dashboard','home'));
  return;
 }
 setDraft(true);
 render();
}
function previous(){
 if(retry&&!isRecalling()){endActivity('progress');return}
 if(activeQuiz){
  if(activeQuiz.i===quizStarts[activeQuiz.sec]){endActivity('home');return}
  activeQuiz.i--;
 }else if(retrieval){
  if(retrieval.phase==='why')retrieval.phase='write';
  else if(retrieval.phase==='rebuild'&&retrieval.slot)retrieval.slot--;
  else{
   modal('A smaller step','<p>Use the picture and the shuffled pieces to rebuild this formula.</p>'+btn('Rebuild with tokens','spiral-rebuild','main'));
   return;
  }
 }else{
  const previousStep=tutorialSteps(p.sec).findLast(step=>step.i<current().i);
  if(!previousStep){library();return}
  p.pos[p.sec]=previousStep.i;
 }
 setDraft();
 render();
}
function norm(t){return String(t).normalize('NFKC').toLowerCase().replace(/[’']/g,'').replace(/[-–—]/g,' ').replace(/[^a-z0-9/ ]/g,' ').replace(/\s+/g,' ').trim()}
function reasonGood(r,a){let n=' '+norm(a)+' ';return !/\b(not|never|isnt|isn t|dont|doesnt)\s+(equal|similar|perpendicular|two thirds)/.test(n)&&r.concepts.every(group=>group.some(w=>n.includes(' '+norm(w))));}
const aliases={height:['height','h','correspondingheight'],V:['v','volume','pyramidvolume','conevolume','spherevolume','frustumvolume'],'l²':['l^2','slantheight^2'], 'curved area':['curvedarea','csa','a','curvedsurfacearea','lateralarea'],'total area':['totalarea','tsa','a','totalsurfacearea','surfacearea'],'surface area':['surfacearea','sa','a','s'],'A₁/A₂':['a1/a2','arearatio'],'V₁/V₂':['v1/v2','volumeratio']};
function sym(s){return String(s).toLowerCase().replace(/⁴⁄₃/g,'(4/3)').replace(/⅓/g,'(1/3)').replace(/²/g,'^2').replace(/³/g,'^3').replace(/₁/g,'1').replace(/₂/g,'2').replace(/π/g,'pi').replace(/[×·⋅]/g,'*').replace(/[−–]/g,'-').replace(/[÷⁄]/g,'/').replace(/\bpi\b/g,'pi').replace(/\bbase\s*area\b/g,'b').replace(/\bslant\s*height\b/g,'l').replace(/\bheight\b/g,'h').replace(/\bradius\b/g,'r').replace(/\s+[xX]\s+/g,'*').replace(/\s/g,'')}
function expression(raw,vars){
 let s=sym(raw);if(s.length>150||!s)return null;
 let toks=s.match(/pi|[rhl][12]|[rbhlk]|(?:\d+(?:\.\d+)?)|[+*/^()\-]/g)||[];
 if(toks.join('')!==s)return null;let at=0;
 function atom(){let x=toks[at++];if(x==='('){let y=sum();if(toks[at++]!==')')throw 0;return y}if(x in vars)return vars[x];if(/^\d/.test(x))return Number(x);throw 0}
 function power(){let x=atom();if(toks[at]==='^'){at++;let y=atom();if(y!==2&&y!==3)throw 0;x=x**y}return x}
 function product(){let x=power();while(at<toks.length&&!['+','-',')'].includes(toks[at])){let div=toks[at]==='/';if(div||toks[at]==='*')at++;let v=power();x=div?x/v:x*v}return x}
 function sum(){let x=product();while(toks[at]==='+'||toks[at]==='-'){let op=toks[at++],y=product();x=op==='+'?x+y:x-y}return x}
 try{let y=sum();return at===toks.length&&Number.isFinite(y)?y:null}catch(e){return null}
}
function normalWords(s){return s.toLowerCase().replace(/\b(the|of|a|its)\b/g,'').replace(/larger|bigger/g,'large').replace(/smaller/g,'small').replace(/\bminus\b|−/g,'-').replace(/\bplus\b/g,'+').replace(/\s/g,'')}
function written(r,input){let halves=input.trim().split('=');if(halves.length!==2)return false;let lhs=halves[0].toLowerCase().replace(/\s/g,'').replace(/²/g,'^2').replace(/₁/g,'1').replace(/₂/g,'2').replace(/\./g,'');
 if(!aliases[r.lhs]?.includes(lhs))return false;
 let a=halves[1];
 if(r.id==='fc'){
  const method=normalWords(a).replace(/curvedsurfacearea/g,'curvedarea')
   .replace(/original|whole|full|big/g,'large').replace(/tip/g,'small').replace(/cone/g,'')
   .replace(/curvedarea(large|small)/g,'$1curvedarea');
  if(method==='largecurvedarea-smallcurvedarea')return true;
 }
 if(r.word){let t=normalWords(a);if(r.id==='height')return ['perpendiculardistancefromvertextobase','perpendiculardistancefromtipto base','perpendiculardistancefromvertextobaseplane','perpendiculardistancebetweenvertexandbase','perpendiculardistancefromtipto baseplane','perpendiculardistancefromvertextoplanebase','perpendiculardistancebetweenvertexandbaseplane','shortestdistancebetweenvertexandbaseplane','shortestdistancefromvertextobaseplane'].map(normalWords).includes(t);
 let conv=v=>normalWords(v).replace(/totallateralfacearea|totalareaalllateralfaces|areaalllateralfaces|arealateralfaces/g,'lateralarea').replace(/^(?:volume)?large(?:r)?(?:pyramid|cone|solid)?-(?:volume)?small(?:er)?(?:pyramid|cone|solid)?$/,'largevolume-smallvolume').replace(/bigvolume/g,'largevolume').replace(/volume(large|small)(solid|pyramid|cone)?/g,'$1volume').replace(/(large|small)(solid|pyramid|cone)volume/g,'$1volume').replace(/area(upper|lower)base/g,'$1base').replace(/(upper|lower)basearea/g,'$1base').replace(/curved(surface)?area|totallateralarea/g,'lateralarea').replace(/areaofbase|barea/g,'basearea').replace(/areabase/g,'basearea');let correct=conv(r.tokens.join(' ')),v=conv(a);return v.includes('+')?v.split('+').sort().join('|')===correct.split('+').sort().join('|'):v===correct}
 let target=r.tokens.join('');let symbols=new Set((sym(target).match(/pi|[rhl][12]|[rbhlk]/g)||[]));let actual=(sym(a).match(/pi|[rhl][12]|[rbhlk]/g)||[]);if(actual.some(v=>!symbols.has(v)&&!(v==='k'&&['ar','vr'].includes(r.id))))return false;
 return [1,2,3,4].every(n=>{let v={pi:Math.PI,b:5+n*3,h:3+n*.7,r:2+n*n*.33,l:8+n*.41,r1:5+n*.6,r2:1+n*.2,l1:11+n*n*.7,l2:2+n*.33};v.k=v.l1/v.l2;let x=expression(a,v),y=expression(target,v);return x!==null&&y!==null&&Math.abs(x-y)<1e-8*Math.max(1,Math.abs(y))})}
function canonical(r){const eq={pyr:'⅓ × base area × height',cv:'⅓πr²h',sv:'⁴⁄₃πr³',tri:'r² + h²',sa:'4πr²',hemi:'3πr²',curved:'πrl',ct:'πrl + πr²',fc:'large cone curved area − small cone curved area',ar:'(l₁/l₂)²',vr:'(l₁/l₂)³'};return r.lhs+' = '+(eq[r.id]||r.tokens.join(' '))}
const guides={A:['Look for a square corner.','Follow the line from the tip towards the base plane.','Test the angle where the line meets the plane.'],B:['Think about the outside you can cover.','Trace the boundary of the highlighted face.','Count each exposed face once.'],C:['Look at the opened sheet.','Follow a straight side of the sector from its centre.','Match the lengths before comparing areas.'],D:['Count one direction at a time.','Trace an edge, a face, then a layer.','Use one scale factor for each direction.'],E:['Start with the complete pointed solid.','Trace the cut between the tip and the lower piece.','Account for the piece that has been removed.'],F:['Imagine holding the cut fruit.','Trace the rim of the flat cut.','Count the exposed surfaces one at a time.'],G:['Look at one marked length or region.','Trace the highlighted part of the picture.','Check the unit and the operation you need.']};
function errorTag(s,a){let n=String(a).toLowerCase(),r=route();if(p.overrides[s.key])return p.overrides[s.key];if((r?.id==='curved'||r?.id==='fc')&&/\bh\b|height/.test(n))return 'C';if(r?.id==='hemi')return 'F';if(['ar','vr'].includes(r?.id))return 'D';if(['fv','fc'].includes(r?.id))return 'E';if(/slant|slope/.test(n)&&['height','tri','pyr','cv'].includes(r?.id))return 'A';if(/cm[²³]|diameter/.test(n))return 'G';return s.q?.tag||r?.tag||'G'}
function taggedHint(s,h){let g=guides[draft.tag||errorTag(s,'')];if(h===1){if(s.kind==='card'||whyCards!==null)return 'Which picture comes next in the story?';if(s.kind==='build'||s.kind==='rebuild')return 'Look at this slot. Does it need a measure or an operation?';if(['why','retell','spiralwhy'].includes(s.kind))return 'Describe what changes in the picture.';if(s.q?.opts)return 'Compare the choices with the marked part.';if(s.q)return 'Find the given measure. What single value is missing?';return 'Name the measure on the left. Rebuild the right side from the picture.'}return g[h-1]}
function mathTextAnswers(s,a){let x=a.trim();if(!x)return false;if(s.q.opts)return x===s.q.ans;let v=Number(x.replace(/,/g,''));return Number.isFinite(v)&&Math.abs(v-Number(s.q.ans))<1e-7}
function tally(s,ok){
 const reward=s.quiz?newQuizReward(s):ok?newReward(s):'';
 if(reward)draft.reward=reward;
 p.events.push({sec:s.sec,step:s.i??null,key:s.key,r:s.r,kind:s.kind,level:s.level||0,ok,first:ok&&draft.fail===0&&draft.hint===0,hint:draft.hint,session:p.sessions,whyExplained:s.r?getFact(s.r).why:false,tag:ok?'':draft.tag,week:weekOf(),day:today()});
 return reward;
}
function finishAttempt(s,ok){
 const reward=tally(s,ok);
 if(!ok&&draft.fail===2&&!draft.hint)hint();
 else{sync();render()}
 showBadgePopup(reward);
}
function hint(){if(draft.hint<3){draft.hint++;let s=st();p.hints.push({key:s.key,sec:s.sec,week:weekOf(),session:p.sessions,level:draft.hint});sync()}render()}
function check(){if(draft.passed)return;let s=st(),r=route(),a=answer.trim(),ok=false,cardMode=whyCards!==null&&['why','retell','spiralwhy'].includes(s.kind);
 if(!a){draft.notice='Choose or write one answer first.';render();return}
 if(s.kind==='question')ok=mathTextAnswers(s,a);else if(s.kind==='card'||cardMode)ok=a===r.cards[cardMode?whyCards:s.slot];
 else if(['why','retell','spiralwhy'].includes(s.kind))ok=reasonGood(r,a);
 else if(s.kind==='build'||s.kind==='rebuild')ok=a===r.tokens[s.slot];
 else ok=(s.kind==='spiral'||getFact(r.id).why)&&written(r,a);
 if(!ok){if(['retell','spiralwhy'].includes(s.kind)&&!cardMode)getFact(r.id).why=false;draft.fail++;draft.tag=errorTag(s,a);draft.notice='Not yet — try a smaller step';finishAttempt(s,false);return}
 if(cardMode&&whyCards<2){whyCards++;answer='';draft.notice='That card fits. Choose the next picture.';sync();render();return}
 draft.passed=true;draft.notice='';if(['why','retell','spiralwhy'].includes(s.kind))getFact(r.id).why=true;if(s.kind==='memory'){getFact(r.id).l4=true;p.lastRoute=r.id}if(s.kind==='retell')getFact(r.id).retell=true;if(s.kind==='recall')getFact(r.id).recall=true;
 finishAttempt(s,true)}
