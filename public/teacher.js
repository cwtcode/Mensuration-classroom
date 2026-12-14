const el = id => document.getElementById(id);
let activeClass = null;
let issuedKeys = [];
let sections = [];
let rosterRequest = 0;
let updating = false;
let rosterVersion = 0;

async function api(resource, method='GET', data) {
  const options = {method,cache:'no-store'};
  if(data !== undefined){
    options.headers = {'Content-Type':'application/json','X-Workbook-Request':'1'};
    options.body = JSON.stringify(data);
  }
  const response = await fetch('/api/'+resource, options);
  const result = await response.json();
  if(!response.ok) {
    if(response.status===401 && resource!=='session') showSignedOut();
    throw new Error(result.error || 'The server did not respond.');
  }
  return result;
}
function status(text){ el('dashboard-status').textContent = text; }
function showSignedOut(){
  rosterRequest++;
  rosterVersion++;
  activeClass = null;
  clearKeys();
  el('progress-table').replaceChildren();
  el('teacher-content').hidden = true;
  el('teacher-sign-in').hidden = false;
}
function node(tag, text, className){
  const item = document.createElement(tag);
  if(text!==undefined) item.textContent = text;
  if(className) item.className = className;
  return item;
}
function clearKeys(){
  issuedKeys = [];
  el('student-keys').value = '';
  el('keys-panel').hidden = true;
}
async function loadClasses(preferred){
  const data = await api('classes');
  sections = data.sections;
  el('teacher-sign-in').hidden = true;
  el('teacher-content').hidden = false;
  const select = el('class-list');
  select.replaceChildren(...data.classes.map(item=>new Option(item.label,item.id)));
  if(preferred && data.classes.some(item=>item.id===preferred)) select.value = preferred;
  el('pick-class').hidden = !data.classes.length;
  activeClass = Number(select.value) || null;
  el('roster').hidden = !activeClass;
  if(activeClass) await refresh();
  else status('Create a class to get started.');
}
function renderRoster(data){
  el('roster-label').textContent = data.class.label;
  const synced = data.students.filter(student=>student.savedAt).length;
  el('roster-summary').textContent = data.students.length+' students · '+synced+' with saved progress';
  el('roster-empty').hidden = Boolean(data.students.length);
  const table = el('progress-table');
  table.hidden = !data.students.length;
  table.replaceChildren();
  if(table.hidden) return;
  table.append(node('caption','Completed activities by section','table-note'));
  const titles = ['Student','Last saved','Current activity', ...sections];
  const header = node('tr');
  header.append(...titles.map(title=>{
    const cell = node('th',title);
    cell.scope='col';
    return cell;
  }));
  table.createTHead().append(header);
  const body=table.createTBody();
  for(const student of data.students){
    const row=body.insertRow();
    const code=node('th',student.code);
    code.scope='row';
    row.append(code);
    row.append(node('td',student.savedAt?new Date(student.savedAt*1000).toLocaleString():'Awaiting first save'));
    row.append(node('td',student.savedAt?sections[student.section]+' · '+student.activity:'—'));
    for(const part of student.sections){
      const tutorialCount=part.completed-(part.quizCompleted||0);
      const tutorialTotal=part.total-(part.quizTotal||0);
      const suffix=part.quizTotal?' tutorial activities':' activities';
      const cell=node('td',tutorialCount+' / '+tutorialTotal+suffix);
      if(part.formulas) cell.append(node('span',part.remembered+' / '+part.formulas+' formulas','formula-count'));
      if(part.quizTotal) cell.append(node('span',part.quizCompleted+' / '+part.quizTotal+' quiz questions','formula-count'));
      if(part.mastered) cell.append(node('span','Mastered','mastery'));
      row.append(cell);
    }
  }
}
async function refresh(){
  if(!activeClass) return;
  const request = ++rosterRequest;
  const revision = rosterVersion;
  const data = await api('classes/'+activeClass);
  if(request!==rosterRequest || revision!==rosterVersion) return;
  renderRoster(data);
  status('Progress refreshed at '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+'.');
}
async function submit(event, task){
  event.preventDefault();
  const button = event.submitter || event.currentTarget.querySelector('button');
  button.disabled = true;
  updating = true;
  try { await task(new FormData(event.currentTarget)); }
  catch(error){ status(error.message); }
  finally { button.disabled = false; updating = false; }
}
el('teacher-sign-in').addEventListener('submit',event=>submit(event,async form=>{
  await api('session','POST',{role:'teacher',key:form.get('key')});
  el('teacher-sign-in').reset();
  await loadClasses();
}));
el('new-class').addEventListener('submit',event=>submit(event,async form=>{
  const created = await api('classes','POST',{label:form.get('label')});
  el('new-class').reset();
  clearKeys();
  await loadClasses(created.id);
}));
el('new-students').addEventListener('submit',event=>submit(event,async form=>{
  const classId = activeClass;
  const result = await api('classes/'+classId+'/students','POST',{count:Number(form.get('count'))});
  if(classId===activeClass){
    issuedKeys.push(...result.students);
    el('student-keys').value = issuedKeys.map(item=>item.code+'  '+item.key).join('\n');
    el('keys-panel').hidden = false;
    await refresh();
  }
}));
el('class-list').addEventListener('change',async event=>{
  activeClass = Number(event.target.value);
  clearKeys();
  el('progress-table').replaceChildren();
  try { await refresh(); } catch(error){ status(error.message); }
});
el('refresh').addEventListener('click',()=>refresh().catch(error=>status(error.message)));
el('sign-out').addEventListener('click',async ()=>{
  try{ await api('sign-out','POST',{}); showSignedOut(); status('Signed out.'); }
  catch(error){status(error.message);}
});
el('download-keys').addEventListener('click',()=>{
  const csv=['student_code,access_key',...issuedKeys.map(item=>item.code+','+item.key)].join('\n');
  const link=node('a');
  link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  link.download='student-access-keys.csv';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
});
(async ()=>{
  try{
    if((await api('session')).role==='teacher') await loadClasses();
    else { showSignedOut(); status(''); }
  } catch(_){ showSignedOut(); status('The workbook server is unavailable.'); }
})();
setInterval(()=>{
  if(!document.hidden && !updating && activeClass) refresh().catch(()=>status('Could not refresh. Try again when connected.'));
},15000);
