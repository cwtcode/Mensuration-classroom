const solidViewDefault = {yaw:.55,pitch:.32};
let solidSandbox;

function newSandboxSolid(type, id) {
 return {type,id,dimensions:{...solidTypes[type].dimensions},...solidViewDefault,measure:0,answer:'',feedback:'',showWork:false};
}

function resetSolidSandbox() {
 solidSandbox={current:1,next:2,items:[newSandboxSolid('cone',1)]};
}
resetSolidSandbox();

function sandboxSolid() {
 return solidSandbox.items.find(item=>item.id===solidSandbox.current);
}

function sandboxPage() {
 const solid=sandboxSolid();
 const units=solid.measure?'cm²':'cm³';
 return '<div class="context"><h1 id="sandbox-title" tabindex="-1">3D solid sandbox</h1>'+btn(ic('back')+' Back to dashboard','home')+'</div>'+
  '<p class="sandbox-intro">Build your own solids and practise finding their volume or total surface area.</p>'+
  '<div class="sandbox-grid"><section class="sandbox-view" aria-labelledby="solid-preview-label">'+
  '<header><h2 id="solid-preview-label">'+solidTypes[solid.type].name+'</h2><p class="fine">Drag to rotate</p></header>'+
  '<canvas id="solid-canvas" width="840" height="610" role="img" aria-describedby="solid-preview-description"></canvas>'+
  '<p id="solid-preview-description" class="sandbox-sr"></p>'+
  '<div class="sandbox-view-actions" role="group" aria-label="Rotate solid">'+
  '<button type="button" data-rotate="left" aria-label="Rotate left">←</button>'+
  '<button type="button" data-rotate="right" aria-label="Rotate right">→</button>'+
  '<button type="button" data-rotate="up" aria-label="Rotate up">↑</button>'+
  '<button type="button" data-rotate="down" aria-label="Rotate down">↓</button>'+
  '<button type="button" data-rotate="reset">Reset view</button></div></section>'+
  '<div class="sandbox-controls"><section class="panel sandbox-panel" aria-labelledby="solid-builder-label">'+
  '<h2 id="solid-builder-label">Build a solid</h2>'+
  '<div class="sandbox-field"><label for="solid-list">My solids</label><select id="solid-list">'+solidSandbox.items.map(item=>
    '<option value="'+item.id+'"'+(item.id===solid.id?' selected':'')+'>Solid '+item.id+' · '+solidTypes[item.type].name+'</option>').join('')+'</select></div>'+
  '<div class="sandbox-buttons"><button type="button" id="solid-add">Add solid</button>'+
  (solidSandbox.items.length>1?'<button type="button" id="solid-remove">Remove selected solid</button>':'')+'</div>'+
  '<div class="sandbox-field"><label for="solid-type">Shape</label><select id="solid-type">'+Object.entries(solidTypes).map(([type,entry])=>
    '<option value="'+type+'"'+(type===solid.type?' selected':'')+'>'+entry.name+'</option>').join('')+'</select></div>'+
  '<fieldset class="sandbox-dimensions"><legend>Dimensions (cm)</legend><div>'+
  Object.keys(solid.dimensions).map(key=>'<div class="sandbox-field"><label for="solid-'+key+'">'+solidDimensions[key]+'</label>'+
    '<input id="solid-'+key+'" data-dimension="'+key+'" type="number" step="any" inputmode="decimal" value="'+
    (Number.isFinite(solid.dimensions[key])?solid.dimensions[key]:'')+'" aria-describedby="solid-dimension-status"></div>').join('')+
  '</div></fieldset><p class="sandbox-feedback" id="solid-dimension-status" role="status"></p></section>'+
  '<section class="panel sandbox-panel" aria-labelledby="solid-calculate-label"><h2 id="solid-calculate-label">Practise a calculation</h2>'+
  '<form id="solid-form"><div class="sandbox-field"><label for="solid-measure">Find</label>'+
  '<select id="solid-measure"><option value="0"'+(!solid.measure?' selected':'')+'>Volume</option>'+
  '<option value="1"'+(solid.measure?' selected':'')+'>Total surface area</option></select></div>'+
  '<p class="fine" id="solid-area-tip"'+(!solid.measure?' hidden':'')+'>Include every outer face and the base or end faces.</p>'+
  '<div class="sandbox-field"><label for="solid-answer">Your answer (<span id="solid-units">'+units+'</span>)</label>'+
  '<div class="sandbox-answer-line"><input id="solid-answer" type="text" inputmode="decimal" maxlength="64" aria-describedby="solid-answer-tip">'+
  '<button id="solid-insert-pi" type="button" aria-label="Insert pi">π</button></div></div>'+
  '<p class="fine" id="solid-answer-tip">Use 3 significant figures or more, or enter a multiple of π such as 25π.</p>'+
  '<div class="sandbox-buttons"><button id="solid-check" class="main" type="submit">Check answer</button>'+
  '<button id="solid-work-toggle" type="button" aria-controls="solid-work" aria-expanded="false">Show worked solution</button></div>'+
  '<p id="solid-feedback" class="sandbox-feedback" role="status"></p></form>'+
  '<div id="solid-work" class="sandbox-work" hidden></div></section></div></div>';
}

function sandboxDraw(canvas, model, orientation) {
 const ctx=canvas.getContext('2d');
 const {width:w,height:h}=canvas;
 ctx.clearRect(0,0,w,h);
 if(!model)return;
 const {yaw,pitch}=orientation;
 const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
 const scale=Math.min(w,h)*.55;
 const project=point=>{
  const [x,y,z]=point.map(value=>value/model.size);
  const depth=z*cy-x*sy;
  return [w/2+scale*(x*cy+z*sy),h/2-scale*(y*cp-depth*sp),scale*(depth*cp+y*sp)];
 };
 const faces=model.faces.map(face=>{
  const points=face.map(project);
  return {points,depth:points.reduce((sum,p)=>sum+p[2],0)/points.length};
 }).sort((a,b)=>a.depth-b.depth);
 for(const {points} of faces){
  const [a,b,c]=points;
  const ab=b.map((v,i)=>v-a[i]), ac=c.map((v,i)=>v-a[i]);
  const nx=ab[1]*ac[2]-ab[2]*ac[1], ny=ab[2]*ac[0]-ab[0]*ac[2], nz=ab[0]*ac[1]-ab[1]*ac[0];
  const norm=Math.hypot(nx,ny,nz)||1;
  const light=(nz<0?-1:1)*(-.43*nx-.55*ny+.7*nz)/norm;
  const shade=Math.max(0,light)*27+34;
  ctx.fillStyle='hsl(158, 34%, '+shade+'%)';
  ctx.beginPath();
  points.forEach(([x,y],i)=>i===0?ctx.moveTo(x,y):ctx.lineTo(x,y));
  ctx.closePath();
  ctx.fill();
  ctx.lineJoin='round';
  ctx.strokeStyle=model.box?'#204f43':ctx.fillStyle;
  ctx.lineWidth=model.box?2:1.25;
  ctx.stroke();
 }
 ctx.font='600 22px Arial, sans-serif';
 ctx.textAlign='center';
 ctx.textBaseline='middle';
 const labels=[];
 for(const {label,from,to} of model.guides){
  const [ax,ay]=project(from), [bx,by]=project(to);
  ctx.strokeStyle='#794024';
  ctx.lineWidth=2.5;
  ctx.setLineDash([7,5]);
  ctx.beginPath();
  ctx.moveTo(ax,ay);
  ctx.lineTo(bx,by);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle='#794024';
  for(const [x,y] of [[ax,ay],[bx,by]]){
   ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();
  }
  const half=ctx.measureText(label).width/2+10;
  const x=Math.max(half+5,Math.min(w-half-5,(ax+bx)/2));
  let y=Math.min(h-20,Math.max(20,(ay+by)/2+22));
  if(labels.some(other=>Math.abs(other.x-x)<half+other.half&&Math.abs(other.y-y)<33))y=Math.max(20,y-40);
  labels.push({x,y,half});
  ctx.fillStyle='#fffefa';
  ctx.beginPath();
  ctx.roundRect(x-half,y-15,half*2,30,7);
  ctx.fill();
  ctx.fillStyle='#63351c';
  ctx.fillText(label,x,y);
 }
}

function solidSolutionSteps(steps) {
 return '<ol class="solid-solution-steps">'+steps.map(step=>'<li>'+esc(step)+'</li>').join('')+'</ol>';
}

function solidSolutionResult(calculation,units) {
 const {value,piCoefficient}=calculation;
 const shown=solidNumber(value);
 const exact=Number.isSafeInteger(piCoefficient)?piCoefficient+'π '+units+' ':'';
 return '<p><strong>'+exact+(Number(shown)===value?'= ':'≈ ')+shown+' '+units+'</strong></p>';
}

function setupSolidSandbox() {
 const solid=sandboxSolid();
 const canvas=$('#solid-canvas'), fields=[...document.querySelectorAll('[data-dimension]')];
 const form=$('#solid-form'), measure=$('#solid-measure'), answer=$('#solid-answer'), feedback=$('#solid-feedback');
 const piButton=$('#solid-insert-pi');
 const work=$('#solid-work'), toggle=$('#solid-work-toggle'), status=$('#solid-dimension-status');
 let shape=null, calculation=null, drag=null;

 function refreshWork(){
  work.hidden=!solid.showWork||!calculation;
  toggle.setAttribute('aria-expanded',String(!work.hidden));
  toggle.textContent=work.hidden?'Show worked solution':'Hide worked solution';
  if(work.hidden){work.replaceChildren();return}
  const hint=solid.measure?solidSlantHint(solid.type,solid.dimensions):'';
  work.innerHTML='<h3>Worked solution</h3>'+(calculation.steps?solidSolutionSteps(calculation.steps):
    (hint?'<p>'+hint+'</p>':'')+'<p class="sandbox-equation">'+calculation.formula+'</p>'+
    '<p class="sandbox-equation">'+calculation.substitution+'</p>')+
    solidSolutionResult(calculation,solid.measure?'cm²':'cm³');
 }
 function refreshDimensions(){
  const invalid=fields.filter(input=>!solidLength(solid.dimensions[input.dataset.dimension]));
  const frustum=solid.type==='frustum'&&solid.dimensions.upper>=solid.dimensions.lower;
  fields.forEach(input=>input.setAttribute('aria-invalid',String(invalid.includes(input)||(frustum&&input.dataset.dimension==='upper'))));
  const measures=invalid.length||frustum?null:solidMeasures(solid.type,solid.dimensions);
  const message=invalid.length?'Enter a positive number for each dimension.':
    frustum?'The top radius must be smaller than the base radius.':
    measures.some(item=>!solidLength(item.value))?'These dimensions are outside the calculator’s range.':'';
  if(status.textContent!==message)status.textContent=message;
  shape=message?null:solidShape(solid.type,solid.dimensions);
  calculation=message?null:measures[solid.measure];
  form.querySelector('#solid-check').disabled=!calculation;
  toggle.disabled=!calculation;
  answer.disabled=!calculation;
  piButton.disabled=!calculation;
  const lengths=Object.entries(solid.dimensions).map(([key,value])=>solidDimensions[key]+' '+value+' centimetres').join(', ');
  $('#solid-preview-description').textContent=message?'The model appears when all dimensions are valid.':solidTypes[solid.type].name+' with '+lengths+'.';
  canvas.setAttribute('aria-label',solidTypes[solid.type].name+' model');
  sandboxDraw(canvas,shape,solid);
  refreshWork();
 }
 function clearAnswer(){
  feedback.textContent=solid.feedback='';
  answer.value=solid.answer='';
  solid.showWork=false;
 }
 fields.forEach(input=>input.addEventListener('input',()=>{
  solid.dimensions[input.dataset.dimension]=input.valueAsNumber;
  clearAnswer();
  refreshDimensions();
 }));
 measure.addEventListener('change',()=>{
  solid.measure=Number(measure.value);
  $('#solid-units').textContent=solid.measure?'cm²':'cm³';
  $('#solid-area-tip').hidden=!solid.measure;
  clearAnswer();
  refreshDimensions();
 });
 answer.value=solid.answer;
 feedback.textContent=solid.feedback;
 answer.addEventListener('input',()=>{
  solid.answer=answer.value;
  feedback.textContent=solid.feedback='';
 });
 piButton.addEventListener('click',()=>{
  const start=answer.selectionStart, end=answer.selectionEnd;
  if(end-start||answer.value.length<answer.maxLength){
   answer.setRangeText('π',start,end,'end');
   answer.dispatchEvent(new Event('input'));
  }
  answer.focus();
 });
 form.addEventListener('submit',event=>{
  event.preventDefault();
  if(!calculation)return;
  const result=solidAnswer(answer.value);
  feedback.textContent=solid.feedback=!Number.isFinite(result)||result<=0?'Enter a positive number or a multiple of π.':
    solidAnswerMatches(result,calculation.value)?'Correct. Try changing a dimension and calculate again.':'Try again. Check your formula, dimensions and rounding.';
 });
 toggle.addEventListener('click',()=>{
  solid.showWork=!solid.showWork;
  refreshWork();
 });
 function reopen(selector){
  render();
  $(selector).focus({preventScroll:true});
 }
 $('#solid-type').addEventListener('change',event=>{
  Object.assign(solid,newSandboxSolid(event.target.value,solid.id));
  reopen('#solid-type');
 });
 $('#solid-list').addEventListener('change',event=>{
  solidSandbox.current=Number(event.target.value);
  reopen('#solid-list');
 });
 $('#solid-add').addEventListener('click',()=>{
  const id=solidSandbox.next++;
  solidSandbox.items.push(newSandboxSolid(solid.type,id));
  solidSandbox.current=id;
  reopen('#solid-type');
 });
 $('#solid-remove')?.addEventListener('click',()=>{
  const index=solidSandbox.items.indexOf(solid);
  solidSandbox.items.splice(index,1);
  solidSandbox.current=solidSandbox.items[Math.min(index,solidSandbox.items.length-1)].id;
  reopen('#solid-list');
 });

 function rotate(yaw,pitch){
  solid.yaw+=yaw;
  solid.pitch=Math.max(-1.35,Math.min(1.35,solid.pitch+pitch));
  sandboxDraw(canvas,shape,solid);
 }
 for(const button of document.querySelectorAll('[data-rotate]')){
  button.addEventListener('click',()=>{
   const direction=button.dataset.rotate;
   if(direction==='reset')Object.assign(solid,solidViewDefault);
   rotate(direction==='left'?-.25:direction==='right'?.25:0,direction==='up'?.2:direction==='down'?-.2:0);
  });
 }
 canvas.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0)return;
  drag={x:event.clientX,y:event.clientY,id:event.pointerId};
  canvas.setPointerCapture(event.pointerId);
 });
 canvas.addEventListener('pointermove',event=>{
  if(event.pointerId!==drag?.id)return;
  rotate((event.clientX-drag.x)*.012,(event.clientY-drag.y)*.012);
  drag.x=event.clientX;
  drag.y=event.clientY;
 });
 canvas.addEventListener('lostpointercapture',()=>{drag=null});
 refreshDimensions();
}
