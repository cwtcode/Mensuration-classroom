const chapters=['Pre-learning','Height and projection','Pyramid','Circular cone','Sphere','Similar figures','Frustum','Review'];
const miniTitle={height:'A perpendicular drop',pyr:'The three-piece cube',pnet:'Unfold the pyramid',tri:'A triangle inside the cone',cv:'From pyramid to cone',curved:'Unroll the cone',ct:'Close the cone',sv:'A sphere inside a cylinder',sa:'Peel the outer shell',hemi:'Cut a sphere in half',ar:'Count the squares',vr:'Stack the cubes',fv:'Remove the tip',fc:'Measure the curved band',ft:'Cover both ends'};
const isWhy=k=>['why','retell','spiralwhy','card'].includes(k);
const isMemory=k=>['memory','recall','spiral'].includes(k);
const secLabel=s=>s===7?'Chapter review':'Section 10.'+s;
function optionList(){let s=st(),r=route(),bits;if(s.kind==='question')bits=s.q.opts||[];else if(s.kind==='card'||whyCards!==null)bits=r.cards;else if(s.kind==='build'||s.kind==='rebuild'){
 let t=r.tokens[s.slot];if(s.level===1)return [t];bits=s.level===2?[t,...(['+','×','−'].includes(t)?['+','×','−']:r.tokens.concat(r.word?['along the slope']:['²','³']))]:r.tokens;
 bits=[...new Set(bits)];if(bits.length===1)bits.push('×')
 }else return [];return shuffled(bits,s.key+'-'+p.sessions)}
function stepVisual(){let s=st(),r=route();return s.q?.pic||r?.pic||'cube'}
function setPicture(){drawFrame();let el=$('#drawing');if(el&&['cut','oblique'].includes(stepVisual())&&$('#picturecontrol'))el.dataset.drag=stepVisual()}
function controls(pic,why){if(why||!['oblique','cut','many','grid','blocks','hemiswitch'].includes(pic))return '';
 if(pic==='hemiswitch')return '<label class="control"><input id="picturecheck" type="checkbox" '+(uiValue?'checked':'')+'> Include circular base</label>';
 let [label,min,max]=({oblique:['Move the tip',0,108],cut:['Move the cutting plane',78,183],many:['Number of base sides',0,3],grid:['Length scale',1,4],blocks:['Length scale',1,4]})[pic];
 const value=Math.max(min,Number(uiValue)||min);return '<label class="control">'+label+' <input id="picturecontrol" type="range" min="'+min+'" max="'+max+'" value="'+value+'"><output id="controlvalue">'+sliderText(pic,value)+'</output></label>'}
function sliderText(pic,v){return ['grid','blocks'].includes(pic)?'× '+v:pic==='many'?['4','8','16','Many'][v]:pic==='oblique'?(+v?'Oblique':'Right'):''}
function phase(s){if(isRecalling())return 'Session recall';if(s.kind==='question')return s.label||(/which|where|what happens|choose/i.test(s.q.ask)?'Identify':'Explore');return ({why:'Explain the reason',card:'Order the story',build:'Formula builder · L'+s.level,memory:'Formula builder · L4',retell:'Cover and retell',recall:'Write from memory'})[s.kind]||'Practice'}
function ask(s,r){if(s.q)return s.q.ask;if(whyCards!==null||s.kind==='card')return ['Which picture starts the story?','What happens next?','Which picture completes the story?'][whyCards??s.slot];if(isWhy(s.kind))return s.kind==='retell'?'Say it in your own words.':r.reason;if(isMemory(s.kind))return s.kind==='memory'?'Write the complete formula.':s.kind==='spiral'?'What formula do you remember?':'Write the formula again without looking.';return s.level===1?'What does this part mean?':s.level===2?'Which part fills the gap?':'Which part belongs in this slot?'}
function unitLine(r,idx,choice){if(r.id==='pyr'&&idx===4&&choice==='h')return 'cm² × cm = cm³ · volume units match.';let prior=r.tokens.slice(0,idx);if((choice==='+'||choice==='−')&&r.tokens[idx]==='×'){let left=prior.filter(t=>tokenMeta(t)[2].startsWith('cm')).map(t=>tokenMeta(t)[2]).at(-1),right=tokenMeta(r.tokens[idx+1]||'')[2];if(left&&right.startsWith('cm')&&left!==right)return left+' '+choice+' '+right+' does not work. Compare the units.'}let seq=prior;if(choice)seq.push(choice);if(!seq.length)return 'Units will follow the quantities you place.';let dim=0,expect=null,op=null,seen=false;
 for(let t of seq){if(['+','−'].includes(t)){expect=dim;dim=0;seen=false;op=t;continue}if(t==='×'){op=t;continue}let u=tokenMeta(t)[2];if(u.startsWith('cm')){let d=u==='cm'?1:u==='cm²'?2:3;dim+=d;seen=true}else if(u==='1'||u==='ratio')seen=true}
 const unit=n=>['no units','cm','cm²','cm³'][n]||'cm to power '+n;if(expect!==null&&seen&&expect!==dim&&seq.length===r.tokens.length)return unit(expect)+' and '+unit(dim)+' cannot be added or subtracted.';
 if(r.id==='height')return 'Height measures one length in cm.';if(r.id==='ar'||r.id==='vr')return 'Corresponding units cancel in a ratio.';
 return seen?'Units so far · '+unit(dim):expect!==null?'The next term must also measure '+unit(expect)+'.':'Choose a quantity to check its units.'}
function origin(r,t){if(t==='⅓')return 'Class Activity 10.1 · three matching pyramids';if(t==='⁴⁄₃')return 'More to Learn · the ball and its cylinder';if(t==='²'&&r.id==='ar')return 'Class Activity 10.3 · count the rows and columns';if(t==='³'&&r.id==='vr')return 'Class Activity 10.4 · stack the layers';return r.source}
function tokenSource(r,t){if(!t)return '';let i=r.tokens.indexOf(t);return '<div class="part token-note">'+cardPic(r,Math.min(2,Math.max(0,Math.floor(i*3/r.tokens.length))))+'<span><b>'+esc(t)+'</b> · '+esc(tokenMeta(t)[1])+'.<br><small>'+esc(origin(r,t))+'</small></span></div>'}
function meanings(r){return '<details class="parts"><summary>What each part means</summary>'+shuffled([...new Set(r.tokens)],'terms'+r.id).map((t,i)=>'<div class="part">'+cardPic(r,i%3)+'<b>'+esc(t)+'</b><span>'+esc(tokenMeta(t)[1])+'. <small>'+esc(tokenMeta(t)[2])+'</small></span></div>').join('')+'<div class="fine">'+esc(r.source)+'</div></details>'}
function choice(t,i,cls='',extra=''){return btn(esc(t),'choice-'+i,(t===answer?'chosen ':'')+cls,'aria-pressed="'+(t===answer)+'" '+extra)}
function inputs(s,r){
 if(draft.passed)return '';
 if(whyCards!==null||s.kind==='card'){return '<div class="cards">'+optionList().map((t,i)=>btn(cardPic(r,r.cards.indexOf(t))+esc(t),'choice-'+i,t===answer?'chosen':'','aria-pressed="'+(t===answer)+'"')).join('')+'</div>'}
 if(s.kind==='question'&&s.q.opts)return '<div class="choices '+(stepVisual()==='projection'?'points':'')+'">'+optionList().map((t,i)=>choice(t,i)).join('')+'</div>';
 if(isMemory(s.kind)||isWhy(s.kind)||s.kind==='question'){let num=s.kind==='question',text=isWhy(s.kind);let unit=num?(/how many π/i.test(s.q.ask)?'Coefficient of π':/in (cm³|m³|mm³)/.test(s.q.ask)?'Volume':/in (cm²|m²|mm²)/.test(s.q.ask)?'Area':'Your answer'):text?'Your own words':'Measure = expression';
 return '<label><span class="inputlabel">'+unit+'</span>'+(text?'<textarea id="response" maxlength="280" placeholder="Tell the picture’s story…">'+esc(answer)+'</textarea>':'<input id="response" class="field" autocomplete="off" maxlength="150" '+(num?'inputmode="decimal"':'spellcheck="false" autocapitalize="off"')+' placeholder="'+(num?'Enter a number':'Write both sides')+'" value="'+esc(answer)+'">')+'</label>'+
 (text?btn('Use three picture cards instead','usecards','quiet minicap'):num?'':'<span class="fine">Use pi for π, ^2 for ² and ^3 for ³. Use words for named areas.</span>')}
 let tt=r.tokens[s.slot],worked=s.level===1;let slots=r.tokens.map((t,i)=>'<span class="slot '+(i===s.slot?'focus':'')+'" aria-label="Slot '+(i+1)+'">'+(i===s.slot?(worked?esc(t):'□'):s.level===2?esc(t):i<s.slot?'✓':'·')+'</span>').join('');
 return '<div class="minicap">'+esc(r.name)+' · Part '+(s.slot+1)+' of '+r.tokens.length+'</div><div class="slots" aria-label="Formula slots" data-drop="1">'+slots+'</div>'+
 (worked?'<p>'+esc(tokenMeta(tt)[1])+'.</p>':'')+'<div class="pills">'+optionList().map((t,i)=>choice(t,i,'token','draggable="true" title="'+esc(tokenMeta(t)[1]+' · '+origin(r,t))+'"')).join('')+'</div><div id="units" class="fine" aria-live="polite">'+esc(unitLine(r,s.slot,answer))+'</div>'+tokenSource(r,answer)+meanings(r)}
function stepInfo(s,r){
 if(isRecalling())return ['Return to your saved step after recall',retrieval.phase==='why'?2:1,2];
 if(s.quiz)return ['Question '+s.quiz+' of '+sectionQuizzes[s.sec].length,s.quiz,sectionQuizzes[s.sec].length];
 if(s.sec<7&&tutorialPace()==='quick'&&!retry){
  const plan=tutorialSteps(s.sec);
  const position=plan.indexOf(s)+1;
  return ['Quick review · Step '+position+' of '+plan.length,position,plan.length];
 }
 if(s.sec===3){
 let n=r===tri?(s.kind==='question'&&s.seq<=3?1:2):r===cv?2:r===curved?(s.kind==='question'?(s.seq<=3?3:s.seq===4?4:5):['card','why'].includes(s.kind)?6:7):r===ct?(s.kind==='recall'||s.kind==='retell'||s.label?9:8):9;
 return ['Section 10.3, step '+n+' of 9',n,9]}
 if(s.kind==='question'&&!s.label&&r)return [secLabel(s.sec)+', step '+s.seq+' of '+(r.steps.length+1),s.seq,r.steps.length+1];
 if(s.kind==='why'||s.kind==='card')return [secLabel(s.sec)+', step '+(r.steps.length+1)+' of '+(r.steps.length+1),r.steps.length+1,r.steps.length+1];
 if(s.kind==='build'||s.kind==='memory')return [secLabel(s.sec)+' · Formula Builder, L'+s.level+' of 4',s.level,4];
 return [secLabel(s.sec)+', step '+(s.i+1)+' of '+quizStarts[s.sec],s.i+1,quizStarts[s.sec]]}
function confirmation(s,r){if(s.kind==='memory')return '<div class="feedback"><div>You have just written:</div><div class="formula">'+esc(canonical(r))+'</div><div class="fine">Your version · '+esc(answer)+'</div></div>';
 let w=s.q?.why||(isWhy(s.kind)?(s.kind==='card'?'This picture fits the cause chain.':r.after):s.kind==='build'||s.kind==='rebuild'?tokenMeta(r.tokens[s.slot])[1]+'.':'You rebuilt the relation from the picture.');
 return '<div class="feedback" role="status">'+ic('check')+' <b>Why</b> · '+esc(w)+'</div>'}
function exampleDisplay(s){if(!s.q||!draft.passed)return '';let m=s.q.ask.match(/How many π (cm³|cm²|cm|m²|mm²)/i);if(!m)return '';let n=Number(s.q.ans);if(!Number.isFinite(n))return '';
 return '<div class="fine">Measure · '+(db.settings.mode==='pi'?n+'π':(n*Math.PI).toPrecision(3))+' '+m[1]+'</div>'}
function renderLearn(){let s=st(),r=route(),pic=stepVisual(),[strip,idx,total]=stepInfo(s,r),source=r?.source||s.source||'OJM 3B',why=isWhy(s.kind),opts=optionList();
 const title=isRecalling()?'Recall your last formula':sections[s.sec],instruct=pic==='projection'?'Tap a point in the diagram or choose its number.':s.kind==='retell'?r.reason:isMemory(s.kind)?r.name+' · Use the picture to recall the relation.':s.kind==='build'&&s.level===1?'Tap the worked part to confirm its meaning.':s.kind==='build'&&s.level===3?'Tap or drag one piece into the marked slot.':'';
 const diagramCaption=why?'Follow the change in the picture':({projection:'The perpendicular drop',oblique:'The moving foot',cut:'The cutting plane',grid3:'One square unit',blocks3:'One cubic unit',arc:'The curved boundary',sector:'The matching arc'})[pic]||picNames[pic]||'The marked part';
 return '<div class="context"><span class="kicker">OJM 3B &nbsp; / &nbsp; Chapter 10</span><span class="source">'+ic('book')+' '+esc(source)+'</span></div><h1>'+esc(title)+'</h1><div class="progresshead"><strong>'+esc(strip)+'</strong><span>'+esc(r?.name||s.label||'Recall')+'</span></div><div class="segments" aria-hidden="true">'+Array.from({length:Math.min(12,total)},(_,i)=>'<i class="'+(i<Math.ceil(idx/total*Math.min(12,total))-1?'done':i===Math.ceil(idx/total*Math.min(12,total))-1?'current':'')+'"></i>').join('')+'</div>'+
 '<section class="workspace"><div class="diagram '+(draft.hint>=2?'highlight':'')+'"><div class="picturehead"><span>'+ic('cube')+' '+esc(picNames[pic]||'Solid geometry')+'</span></div><div id="drawing"></div>'+controls(pic,why)+
 '<div class="picturefoot"><span><i class="swatch"></i>'+esc(diagramCaption)+'</span>'+(['split','pour','shell','cut','many','fan'].includes(pic)?btn(ic('repeat')+' Replay','replay'):'')+'</div></div><div class="problem"><span class="phase">'+esc(phase(s))+'</span><h2 id="question">'+esc(ask(s,r))+'</h2>'+
 (instruct&&!draft.passed?'<p class="helptext">'+esc(instruct)+'</p>':'')+inputs(s,r)+(draft.notice?'<div class="callout" role="status">'+esc(draft.notice)+'</div>':'')+
 (draft.hint&&!draft.passed?'<div class="hintbox" role="status"><b>Hint '+draft.hint+'</b> · '+esc(taggedHint(s,draft.hint))+'</div>':'')+
 (s.kind==='spiral'&&draft.fail&&!draft.passed?btn('Rebuild with shuffled tokens','spiral-rebuild'):'')+
 (draft.passed?confirmation(s,r)+exampleDisplay(s):'')+
 (draft.reward&&!project&&(draft.passed||s.quiz)?'<div class="earned-reward">'+rewardTile(awardById.get(draft.reward),true)+'</div>':'')+
 '<div class="actions">'+(draft.passed?btn((retry?'Return to progress':isRecalling()&&s.kind==='spiralwhy'?'Resume lesson':s.quiz&&s.quiz===sectionQuizzes[s.sec].length?'Finish quiz':'Next')+' '+ic('next'),'next','main'):btn('Check '+ic('check'),'check','main')+btn(ic('bulb')+' Show me one small hint','hint','hint',draft.hint>=3?'disabled':''))+'</div></div></section>'+
 '<div class="below">'+btn(ic('back')+' I’m lost, go back one step','back')+btn(ic('tools')+' Picture checks','verify')+'</div>'}
function header(){let classAvail=db.settings.classOn&&!project;return '<header class="top"><div class="bar"><div class="brand"><svg class="logo" viewBox="0 0 44 44" aria-hidden="true"><path fill="#b6d1aa" d="M2 32 16 7l7 12-8 13Z"/><path fill="#e5ac72" d="m17 33 12-21 13 21Z"/><path d="m29 12 1 21" fill="none" stroke="#8c6b43"/><path fill="none" stroke="#f4efce" stroke-width="1.4" d="M3 36h38"/></svg>Mensuration <span style="font-style:italic">(III)</span></div><nav aria-label="Workspace">'+btn(ic('path')+' <span class="navtxt">Dashboard</span>','home',tab==='home'?'active':'','aria-label="Dashboard"')+btn(ic('chart')+' <span class="navtxt">My progress</span>','progress',tab==='progress'?'active':'','aria-label="My progress"')+(classAvail?btn(ic('class')+' <span class="navtxt">Class</span>','class',tab==='class'?'active':'','aria-label="Class"'):'')+btn(ic('menu'),'menu','menu','aria-label="Open workbook menu"')+'</nav></div></header>'}
function render(){
 if(connectedEdition&&!connectedStudent){$('#app').innerHTML=studentEntry();return}
 document.body.classList.toggle('projection',project);if(tab==='class'&&!db.settings.classOn)tab='home';
 const page=tab==='sandbox'?sandboxPage():tab==='learn'?renderLearn():tab==='home'?studentDashboard():
   tab==='tutorials'||tab==='quizzes'?practiceTopicPage(tab==='quizzes'):tab==='progress'?progressPage():classPage();
 const deviceStatus=tab==='sandbox'?'Solids stay in this tab while you practise.':ic('save')+(storeOk?'Saved on this device':'Device storage unavailable · this session only');
 $('#app').innerHTML=header()+'<main class="wrap" id="main">'+page+'<footer class="foot"><span class="'+(storeOk?'':'storage')+'">'+deviceStatus+'</span><nav>'+connectionIndicator()+(tab==='home'?'':btn('Chapter map','library'))+btn('Glossary','glossary')+'</nav></footer></main>';
 if(tab==='learn')setPicture();
 if(tab==='sandbox')setupSolidSandbox();
}
function modal(title,html){const d=$('#dialog');d.innerHTML='<div class="dialogtop"><h2 id="dialogtitle">'+esc(title)+'</h2>'+btn(ic('close'),'close','quiet','aria-label="Close dialog"')+'</div><div class="dialogbody">'+html+'</div>';if(!d.open)d.showModal();d.scrollTop=0}
function closeDialog(){if($('#dialog').open)$('#dialog').close()}
function library(){let rows=sections.map((t,i)=>btn('<span><b class="listnum">'+(i===7?'↺':'10.'+i)+'</b>'+esc(t)+'</span><small>'+(i===7?'Summary & Checkpoint':'p. 10.'+pages[i])+'</small>','openchapter-'+i));modal('Chapter map','<div class="listing">'+rows.join('')+'</div>')}
const chapterNotes=[
 ['Heights of solids','Choose a base first. Drop a perpendicular from the opposite vertex to its plane. Test two intersecting lines through the foot.'],
 ['Pyramids','Three matching pyramids fill a cube. Unfold a closed pyramid to count the triangular faces and its base.'],
 ['Circular cones','The axial half-section contains a right angle. The opened skin is a sector. Its curved edge fits the rim, and its radius follows the slope.'],
 ['Spheres','Compare the ball with the cylinder that just holds it. A thin outer coat follows its skin. Cutting the ball exposes a new circular face.'],
 ['Similar figures','Trace one direction for lengths, two for tiled surfaces and three for stacked solids. Compare corresponding measures in the same order.'],
 ['Frustums','A cut parallel to the base removes a similar tip. Compare the two pointed solids. Count both end faces when covering the closed remainder.']
 ];
function sectionQuizLink(sec){
 const total=sectionQuizzes[sec].length;
 const count=completed(p,sec).filter(event=>lessons[sec][event.step]?.quiz).length;
 return btn('Section quiz <small>'+count+' / '+total+' complete</small>','quiz-'+sec);
}
function chapter(s){let rs=inSec(s);if(s===7){if(!routes.every(r=>getFact(r.id).l4)){startAt(7);return}modal('Chapter summary','<p class="fine">Chapter Summary · pp. 10.66–10.67</p>'+chapterNotes.map(([t,n])=>'<details><summary>'+esc(t)+'</summary><p>'+esc(n)+'</p></details>').join('')+'<h3>Retell a derivation</h3><div class="listing">'+routes.map(r=>btn(esc(r.name)+' '+ic('repeat'),'retry-'+r.sec+'-'+lessons[r.sec].find(x=>x.r===r.id&&x.kind==='retell').i)).join('')+'</div>'+btn('Start the ten Checkpoint questions','section-7','main'));return}
 const plan=tutorialSteps(s);
 modal(secLabel(s)+' · '+sections[s],'<p>Choose '+(s===0?'the first recall step':'a part you have reached')+'.</p><div class="listing">'+(rs.length?rs.map(r=>{let i=plan.find(x=>x.r===r.id).i,open=i<=(p.unlock[s]||0);return btn(esc(r.name)+'<small>'+(open?'Open':'Later in this section')+'</small>','jump-'+s+'-'+i,'',open?'':'disabled')}).join(''):'')+sectionQuizLink(s)+'</div>'+btn((p.pos[s]?'Resume':'Start')+' tutorial','section-'+s,'main')+(s===5?'<details><summary>✂ The mathematics of A4 paper</summary><p>Fold A4 in half to make two similar A5 sheets. One A5 has half the area. What is the ratio of their longer sides?</p>'+btn('Check the paper fold','paper')+'</details>':''))}
function menu(){modal('Workbook settings','<div class="listing">'+btn('Chapter map '+ic('book'),'library')+btn('3D solid sandbox '+ic('cube'),'sandbox')+btn('Glossary','glossary')+(connectedStudent?connectionIndicator():btn('Student code <small>'+db.active+'</small>','codes'))+btn('Download progress backup','progress-backup')+btn('Number display <small>'+(db.settings.mode==='pi'?'In terms of π':'3 significant figures')+'</small>','mode')+btn('Class participation <small>'+(p.optout?'Opted out':'Available')+'</small>','privacy')+(project?btn('Export class snapshot','exportjson')+btn('Leave projection mode','project'):btn('Teacher area','teacher'))+'</div>')}
function gloss(){modal('Textbook glossary','<div class="gloss">'+glossary.map(([a,b])=>'<div><span>'+a+'</span><span lang="zh-Hant">'+b+'</span></div>').join('')+'</div>')}
function choose(i){let s=st();if(draft.passed)return;answer=optionList()[i];if(answer===undefined)return;draft.notice='';sync();render();let b=document.querySelector('[data-act="choice-'+i+'"]');b?.focus({preventScroll:true})}
function verify(){modal('Picture checks','<p>Choose a picture to check one idea. Your lesson stays in place.</p><div class="listing">'+verification.map((v,i)=>btn(v[0]+' '+ic('next'),'verify-'+i)).join('')+'</div>')}
let verifyState=null;
function verifier(i,j=0,feedback='',ok=false,h=0){
 verifyState={i,j,h,ok};let [pic,prompt,opts,why]=chains[i][j];let set=shuffled(opts,'verify'+i+j);
 modal(verification[i][0],'<div class="fine">Picture check '+(j+1)+' of '+chains[i].length+'</div><div class="demo">'+artwork(pic,0,false)+'</div><p>'+esc(prompt)+'</p>'+
 (ok?'':'<div class="listing">'+set.map(a=>btn(esc(a),'vanswer-'+i+'-'+opts.indexOf(a))).join('')+'</div>')+
 (feedback?'<div class="feedback" role="status">'+esc(feedback)+'</div>':'')+(h&&!ok?'<div class="hintbox">'+esc([['Follow one boundary.','Trace the marked arc or straight edge.','Combine only the net pieces present.'],['Count one direction at a time.','Trace one row or layer of the picture.','Combine the counts in each direction.'],['Compare the two pointed solids.','Trace around the smaller tip.','Remove the tip from the whole.']][i][h-1])+'</div>':'')+
 '<div class="toolrow">'+(ok?btn(j+1===chains[i].length?'Return to my step':'Next picture check',j+1===chains[i].length?'close':'vnext','main'):btn(ic('bulb')+' Show me one small hint','vhint','',h>=3?'disabled':''))+(j>0?btn('Back one check','vback'):'')+'</div>')}
