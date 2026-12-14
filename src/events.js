async function pinHash(pin){let buffer=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('ojm-local-'+pin));return Array.from(new Uint8Array(buffer),x=>x.toString(16).padStart(2,'0')).join('')}
function exportData(csv=false){if(!(teacher||project))return;let rows=allSnapshot();if(csv)download('class-aggregates.csv',[snapshotFields.join(','),...rows.map(o=>snapshotFields.map(k=>o[k]).join(','))].join('\r\n'),'text/csv');else download('class-snapshot.json',JSON.stringify(rows,null,2),'application/json')}
function action(a){
 if(connectedAction(a))return;
 if(a.startsWith('reward-download-'))return exportReward(a.slice('reward-download-'.length));
 if(a.startsWith('reward-share-'))return exportReward(a.slice('reward-share-'.length),true);
 let parts=a.split('-'),key=parts[0],n=Number(parts[1]),m=Number(parts[2]);
 if(key==='pace')return setTutorialPace(parts[1]);
 if(key==='choice')return choose(n);if(key==='section')return startAt(n);if(key==='openchapter')return chapter(n);if(key==='quiz')return startSectionQuiz(n);if(key==='retry')return startAt(n,m,true);if(key==='jump')return startAt(n,m);
 if(key==='verify'&&parts.length>1)return verifier(n);if(key==='vanswer'&&verifyState){let {j,h}=verifyState;return verifier(n,j,m===0?chains[n][j][3]:'Not yet — try a smaller step',m===0,h)}
 if(key==='vnext'&&verifyState?.ok)return verifier(verifyState.i,verifyState.j+1);if(key==='vback'&&verifyState?.j)return verifier(verifyState.i,verifyState.j-1);if(key==='vhint'&&verifyState)return verifier(verifyState.i,verifyState.j,'',false,Math.min(3,verifyState.h+1));
 if(key==='error')return errorShow(n,m);if(key==='errorcheck')return errorShow(n,m,Number(parts[3])===2?errItems[n][m][4]:'Not yet — try a smaller step');
 switch(a){
 case 'home':closeDialog();endActivity('home');$('#dashboard-title')?.focus();return;
 case 'tutorials':case 'quizzes':closeDialog();endActivity(a);$('#practice-title').focus();return;
 case 'progress':case 'class':closeDialog();endActivity(a);return;
 case 'sandbox':closeDialog();endActivity('sandbox');$('#sandbox-title').focus();return;
 case 'collection':closeDialog();endActivity('progress');$('#my-collection')?.scrollIntoView();return;
 case 'menu':return menu();case 'library':return library();case 'glossary':return gloss();case 'close':return closeDialog();case 'check':return check();case 'hint':return hint();case 'next':return next();case 'back':return previous();case 'replay':return setPicture();case 'verify':return verify();
 case 'usecards':whyCards=0;answer='';draft.notice='';sync();render();return;
 case 'spiral-rebuild':if(!retrieval)return;retrieval.phase='rebuild';retrieval.slot=0;setDraft();closeDialog();render();return;
 case 'privacy':return privacy();case 'opt':p.optout=!p.optout;if(p.optout)db.snap=db.snap.filter(o=>o.code!==db.active);save();closeDialog();render();return;
 case 'codes':return chooseCode();case 'usecode':{let c=$('#studentcode').value;if(!validCode(c))return;if(db.active!==c){resetSolidSandbox();db.active=c;p=db.users[c]??=profile();retry=null;activeQuiz=null;teacher=false;project=false;tab='home';startSession();setDraft(true)}p.assigned=true;save();closeDialog();render();return}
 case 'mode':modal('Number display','<p>Choose how to display calculated measures. Formula writing always uses exact symbols.</p><div class="listing">'+btn('In terms of π','setpi',db.settings.mode==='pi'?'chosen':'')+btn('3 significant figures','set3sf',db.settings.mode==='3sf'?'chosen':'')+'</div>');return;
 case 'set3sf':case 'setpi':db.settings.mode=a==='setpi'?'pi':'3sf';save();closeDialog();render();return;
 case 'teacher':return teacherGate();case 'unlock':{let val=$('#pin').value;if(!/^\d{4,10}$/.test(val)){$('#pinmsg').textContent='Enter 4–10 digits.';return}pinHash(val).then(hash=>{if(db.settings.pin&&db.settings.pin!==hash){$('#pinmsg').textContent='Check the PIN and try again.';return}db.settings.pin=hash;teacher=true;save();teacherPanel()}).catch(()=>{$('#pinmsg').textContent='This browser needs a local file or a secure context for teacher access.'});return}
 case 'lock':teacher=false;closeDialog();return;
 case 'classon':case 'pauseclass':if(!teacher)return;{let k=a==='classon'?'classOn':'paused';db.settings[k]=!db.settings[k];save();render();teacherPanel();return}
 case 'project':if(!project&&!teacher)return;project=!project;teacher=false;startAt(p.sec);return;
 case 'override':if(teacher){let code=$('#teachcode').value,u=db.users[code],id=lessons[u.sec][u.pos[u.sec]||0].key;u.overrides[id]=$('#routepick').value;if(u.state?.key===id)u.state.tag=u.overrides[id]||'';save();teacherPanel()}return;
 case 'print':return worksheet(Number($('#printsec').value));case 'exportjson':return exportData();case 'exportcsv':return exportData(true);
 case 'import':if(!teacher&&(!db.settings.classOn||p.optout||db.settings.paused))return;$('#importfile').value='';$('#importfile').click();return;
 case 'errors':return errorPanel();
 case 'enrich':if(teacher)modal('✂ Formulas are a family','<p class="source">Teacher enrichment · beyond the textbook</p><p>A triangle takes half the area of its matching rectangle. A pyramid takes a third of the volume of its matching prism.</p><p>For a pyramid in d dimensions, the factor is 1/d.</p>');return;
 case 'shelldemo':if(teacher)modal('Thin-shell demonstration','<span class="source">§7.4 · Sphere surface area</span><div id="shellview" class="demo">'+artwork('shell',0,true)+'</div><label>Coat thickness <input id="shellrange" type="range" min="1" max="20" value="10"> <output id="shellval">0.10 cm</output></label><p>Compare the added volume with coat thickness around a ball of radius 3 cm.</p><p id="shellresult"></p>');if($('#shellrange'))updateShell();return;
 case 'paper':modal('✂ A4 and A5 paper','<div class="demo">'+artwork('grid',2,true)+'</div><p>Area of A4 : area of A5 = 2 : 1. Which length ratio fits two similar sheets?</p><div class="listing">'+btn('2 to 1','papertry')+btn('√2 to 1','paperyes')+btn('4 to 1','papertry')+'</div><p id="paperfeedback" role="status"></p>');return;
 case 'papertry':$('#paperfeedback').textContent='Not yet — try a smaller step. Which number gives two when squared?';return;
 case 'paperyes':$('#paperfeedback').textContent='The square root of two is the length scale. Its square gives the area scale.';return;
 }}
function updateShell(){let t=Number($('#shellrange').value)/100;$('#shellval').textContent=t.toFixed(2)+' cm';$('#shellresult').textContent='Added volume ÷ thickness ≈ '+((4/3)*Math.PI*((3+t)**3-27)/t).toPrecision(4)+' cm². Compare with the ball’s surface area, '+(36*Math.PI).toPrecision(4)+' cm².';$('#shellview .peel').style.transform='translate('+t*100+'px,0)';$('#shellview .peel').style.animation='none'}
document.addEventListener('click',e=>{let hotspot=e.target.closest('[data-point]');if(hotspot&&!draft.passed){answer=hotspot.dataset.point;draft.notice='';sync();render();return}let b=e.target.closest('[data-act]');if(b&&!b.disabled)action(b.dataset.act)});
document.addEventListener('input',e=>{if(e.target.id==='response'){answer=e.target.value;sync()}else if(e.target.id==='picturecontrol'||e.target.id==='picturecheck'){draft.valueTouched=true;uiValue=e.target.type==='checkbox'?+e.target.checked:Number(e.target.value);sync();setPicture();if($('#controlvalue'))$('#controlvalue').textContent=sliderText(stepVisual(),uiValue)}else if(e.target.id==='shellrange')updateShell()});
document.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&e.target.hasAttribute('data-point')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}else if(e.key==='Enter'&&e.target.id==='response'&&(e.target.tagName!=='TEXTAREA'||e.ctrlKey)){e.preventDefault();check()}else if(e.key==='Enter'&&e.target.id==='pin')action('unlock')});
document.addEventListener('dragstart',e=>{let el=e.target.closest('.token');if(el)e.dataTransfer.setData('text/plain',el.dataset.act)});
document.addEventListener('dragover',e=>{if(e.target.closest('[data-drop]'))e.preventDefault()});
document.addEventListener('drop',e=>{if(e.target.closest('[data-drop]')){e.preventDefault();let a=e.dataTransfer.getData('text/plain');if(/^choice-\d+$/.test(a))action(a)}});
$('#importfile').addEventListener('change',e=>importFile(e.target.files[0]));
$('#dialog').addEventListener('click',e=>{if(e.target===$('#dialog')){let b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeDialog()}});
$('#progress-file').addEventListener('change',e=>importConnectedProgress(e.target.files[0]));
if(!connectedEdition){startSession();setDraft(true)}
render();initializeConnected();
let dragState=null;
document.addEventListener('pointerdown',e=>{let el=e.target.closest('#drawing[data-drag]'),input=$('#picturecontrol');if(!el||!input)return;dragState={el,input,start:e.clientX,y:e.clientY,value:Number(input.value)};el.setPointerCapture(e.pointerId)});
document.addEventListener('pointermove',e=>{if(!dragState)return;let {el,input,start,y,value}=dragState;let amount=(el.dataset.drag==='cut'?e.clientY-y:e.clientX-start)*460/el.clientWidth;input.value=String(value+amount);input.dispatchEvent(new Event('input',{bubbles:true}))});
document.addEventListener('pointerup',()=>dragState=null);document.addEventListener('pointercancel',()=>dragState=null);
