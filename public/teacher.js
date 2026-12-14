const el = id => document.getElementById(id);
let activeClass = null;
let issuedAccounts = [];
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
  clearAccounts();
  el('progress-table').replaceChildren();
  el('teacher-content').hidden = true;
  el('teacher-sign-in').hidden = false;
}
function node(tag, text, className){
  const item = document.createElement(tag);
  if(text !== undefined) item.textContent = text;
  if(className) item.className = className;
  return item;
}
function clearAccounts(){
  issuedAccounts = [];
  el('student-accounts').value = '';
  el('accounts-panel').hidden = true;
}
function showAccounts(){
  el('student-accounts').value = issuedAccounts.map(item=>item.code+'  '+item.username+'  '+item.password).join('\n');
  el('accounts-panel').hidden = false;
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
function accountForm(student){
  const form = document.createElement('form');
  form.className = 'account-form';
  const input = document.createElement('input');
  input.type = 'text';
  input.name = 'username';
  input.value = student.username || '';
  input.maxLength = 40;
  input.placeholder = 'Username';
  input.setAttribute('aria-label','Username for '+student.code);
  const save = node('button','Save username');
  save.type = 'submit';
  save.dataset.mode = 'rename';
  form.append(input, save);
  if(student.username){
    const reset = node('button','Reset password');
    reset.type = 'submit';
    reset.dataset.mode = 'reset';
    form.append(reset);
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const mode = event.submitter?.dataset.mode || 'rename';
    const username = input.value.trim();
    if(mode==='rename' && !username){ status('Enter a username for '+student.code+'.'); input.focus(); return; }
    updateAccount(student.code, mode==='rename' ? {username} : {reset:true}, event.submitter || save);
  });
  return form;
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
  const titles = ['Student','Username','Account','Last saved','Current activity', ...sections];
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
    row.append(node('td',student.username||'—'));
    const account=row.insertCell();
    account.append(node('span',
      !student.username ? 'No account yet' : (student.mustChange ? 'Temporary password in use' : 'Password set by student'),
      'formula-count'));
    account.append(accountForm(student));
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
async function updateAccount(code, body, button){
  const classId = activeClass;
  button.disabled = true;
  updating = true;
  try{
    const result = await api('classes/'+classId+'/students/'+code+'/account','POST',body);
    if(classId!==activeClass) return;
    if(result.password){
      issuedAccounts.push(result);
      showAccounts();
      status('Temporary password issued for '+result.username+'. It is shown once in the list above.');
    } else {
      status('Username saved for '+result.username+'.');
    }
    await refresh();
  } catch(error){
    status(error.message);
  } finally {
    button.disabled = false;
    updating = false;
  }
}
el('teacher-sign-in').addEventListener('submit',event=>submit(event,async form=>{
  await api('session','POST',{role:'teacher',key:form.get('key')});
  el('teacher-sign-in').reset();
  await loadClasses();
}));
el('new-class').addEventListener('submit',event=>submit(event,async form=>{
  const created = await api('classes','POST',{label:form.get('label')});
  el('new-class').reset();
  clearAccounts();
  await loadClasses(created.id);
}));
el('new-students').addEventListener('submit',event=>submit(event,async form=>{
  const classId = activeClass;
  const usernames = String(form.get('usernames')||'').split('\n').map(name=>name.trim()).filter(Boolean);
  const result = await api('classes/'+classId+'/students','POST',{usernames});
  if(classId===activeClass){
    issuedAccounts.push(...result.students);
    showAccounts();
    el('new-students').reset();
    await refresh();
    status('Created '+result.students.length+' student account'+(result.students.length===1?'':'s')+'. Save the passwords now.');
  }
}));
el('class-list').addEventListener('change',async event=>{
  activeClass = Number(event.target.value);
  clearAccounts();
  el('progress-table').replaceChildren();
  try { await refresh(); } catch(error){ status(error.message); }
});
el('refresh').addEventListener('click',()=>refresh().catch(error=>status(error.message)));
el('sign-out').addEventListener('click',async ()=>{
  try{ await api('sign-out','POST',{}); showSignedOut(); status('Signed out.'); }
  catch(error){status(error.message);}
});
el('download-accounts').addEventListener('click',()=>{
  const field = value => /[",\n]/.test(value) ? '"'+value.replace(/"/g,'""')+'"' : value;
  const csv = ['student_code,username,temporary_password',
    ...issuedAccounts.map(item=>[item.code,item.username,item.password].map(field).join(','))].join('\r\n');
  const link = node('a');
  link.href = URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  link.download = 'student-accounts.csv';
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
