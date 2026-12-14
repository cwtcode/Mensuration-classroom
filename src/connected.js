const connectedEdition = document.documentElement.hasAttribute('data-connected');
let connectedStudent = null;
let serverRevision = 0;
let pendingSave = false;
let saveTimer;
let saveRequest = null;
let remoteConflict = null;
let connectionMessage = '';
let connectedLocked = false;
let passwordRequired = false;
let entryState = 'checking';

// A student who still uses a temporary password cannot close the dialog.
function closeDialog(){
  if(passwordRequired) return;
  const dialog=$('#dialog');
  if(dialog.open) dialog.close();
}
$('#dialog').addEventListener('cancel',event=>{if(passwordRequired) event.preventDefault()});

async function classroomApi(path, method='GET', data) {
  const options = {method, credentials:'same-origin', cache:'no-store', signal:AbortSignal.timeout(12000)};
  if(data !== undefined){
    options.headers = {'Content-Type':'application/json','X-Workbook-Request':'1'};
    options.body = JSON.stringify(data);
  }
  const response = await fetch('/api/'+path, options);
  const result = await response.json();
  if(!response.ok){
    const error = new Error(result.error || 'The workbook server did not respond.');
    error.status = response.status;
    error.remote = result.remote;
    throw error;
  }
  return result;
}

function connectionIndicator() {
  if(!connectedEdition) return '';
  const label = connectedStudent
    ? connectedStudent.classLabel+' · '+connectedStudent.code+' · '+connectionMessage
    : 'Sign in to your class';
  return btn(esc(label), 'connection', 'connection-label');
}

function showConnection(message) {
  connectionMessage = message;
  const indicator = $('.connection-label');
  if(indicator && connectedStudent){
    indicator.textContent = connectedStudent.classLabel+' · '+connectedStudent.code+' · '+message;
  }
}

function localConnectedKey(){
  return dbkey+'.connected.'+connectedStudent.id;
}

function readConnectedCache(){
  try { return JSON.parse(localStorage.getItem(localConnectedKey())); }
  catch (_) { return null; }
}

function cacheConnected(){
  try{
    localStorage.setItem(localConnectedKey(), JSON.stringify({
      progress:p, revision:serverRevision, pending:pendingSave
    }));
    storeOk = true;
  } catch (_) { storeOk = false; }
}

function scheduleConnectedSave(){
  if(!connectedStudent) return;
  pendingSave = true;
  cacheConnected();
  if(remoteConflict || connectedLocked) return;
  showConnection('Saving progress…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushConnectedSave, 650);
}

function progressForServer(progress){
  // Only the activity position and learning records travel to the server.
  const state = progress?.state;
  if(state){
    delete state.text;
    delete state.notice;
  }
  return progress;
}

async function flushConnectedSave(){
  if(saveRequest) return saveRequest;
  if(!connectedStudent || !pendingSave || remoteConflict || connectedLocked) return;
  clearTimeout(saveTimer);
  const student = connectedStudent;
  const sent = JSON.stringify(p);
  const progress = progressForServer(JSON.parse(sent));
  saveRequest = (async ()=>{
    try{
      const result = await classroomApi('progress','PUT',{studentId:student.id,revision:serverRevision,progress});
      serverRevision = result.revision;
      pendingSave = JSON.stringify(p) !== sent;
      cacheConnected();
      showConnection(pendingSave ? 'Saving progress…' : 'Saved to class');
      if(pendingSave) saveTimer = setTimeout(flushConnectedSave, 650);
    } catch(error){
      if(error.status === 409 && error.remote){
        remoteConflict = error.remote;
        showConnection('Review two saved copies');
      }else if(error.status === 401 || error.status === 403){
        connectedLocked = true;
        showConnection('Sign in to sync');
      }else if(error.status === 400 || error.status === 413){
        connectedLocked = true;
        showConnection('Server could not save this copy');
      }else{
        showConnection(storeOk?'Saved on device · Sync pending':'Sync pending · Keep this tab open');
      }
    }
  })();
  try { await saveRequest; }
  finally { saveRequest = null; }
}

function replaceConnectedProgress(progress, newSession=false){
  p = {...profile(), ...progress};
  p.assigned = false;
  db = freshDB();
  if(validCode(connectedStudent.code)) db.active = connectedStudent.code;
  db.users = {[db.active]:p};
  retry = retrieval = activeQuiz = null;
  teacher = project = false;
  tab = 'home';
  if(newSession) startSession();
  setDraft(true);
  closeDialog();
  render();
}

function connectStudent(record){
  if(connectedStudent?.id!==record.id)resetSolidSandbox();
  connectedStudent = record;
  connectedLocked = false;
  serverRevision = record.revision;
  const cache = readConnectedCache();
  const useCache = cache?.pending || cache?.revision === record.revision;
  remoteConflict = cache?.pending && cache.revision !== record.revision ? record : null;
  if(remoteConflict) serverRevision = cache.revision;
  replaceConnectedProgress(useCache ? cache.progress : record.progress, true);
  if(remoteConflict) showConnection('Review two saved copies');
}

function connectionPanel(){
  if(remoteConflict){
    modal('Two saved copies', '<p>Another device saved progress while you were working. Download a backup before choosing which copy to continue with.</p>'+
      '<div class="toolrow">'+btn('Download this device’s copy','progress-backup')+
      btn('Use class copy','sync-remote')+btn('Use this device’s copy','sync-local')+'</div>');
    return;
  }
  if(connectedStudent && !connectedLocked){
    modal('Class connection','<p>'+esc(connectedStudent.classLabel+' · '+connectedStudent.code)+'</p><p aria-live="polite">'+
      esc(connectionMessage)+'</p><div class="toolrow">'+btn('Sync now','sync-now','main')+
      btn('Download progress backup','progress-backup')+
      (!p.events.length ? btn('Import progress backup','progress-import') : '')+
      btn('Change password','password-change')+btn('Sign out','student-logout')+'</div>');
    return;
  }
  if(!connectedStudent){render();return}
  modal('Sign in to your class',studentLoginForm());
}

function studentLoginForm(){
  return '<form id="student-login" class="join-form"><label for="student-username">Username</label>'+
    '<input class="field" id="student-username" name="username" type="text" required maxlength="40" autocomplete="username" autocapitalize="none" spellcheck="false">'+
    '<label for="student-password">Password</label>'+
    '<input class="field" id="student-password" name="password" type="password" required maxlength="128" autocomplete="current-password">'+
    '<p role="status" id="join-status"></p><button class="main" type="submit">Sign in</button></form>';
}
function studentEntry(){
  const checking=entryState==='checking';
  const staff=['teacher','admin'].includes(entryState);
  const admin=entryState==='admin';
  const intro=staff?'Sign in with a student account to open the student dashboard.':
    'Use the username and password your teacher gave you.';
  return '<header class="top"><div class="bar"><div class="brand">Mensuration <i>(III)</i></div>'+
    '<nav aria-label="Site">'+(admin?'<a href="/admin">Administrator dashboard</a>':'<a href="/teacher">Teacher dashboard</a>')+'</nav></div></header>'+
    '<main class="wrap entry-wrap" id="main"><section class="entry-panel"><p class="kicker">OJM 3B / Chapter 10</p>'+
    '<h1>Student sign-in</h1>'+
    (checking?'<p role="status">Checking your sign-in…</p>':'<p>'+intro+'</p>'+
    (entryState==='unavailable'?'<p class="callout" role="status">The class server is unavailable. You can retry or use the offline workbook.</p>':'')+
    studentLoginForm()+'<p class="fine">Forgot your password? Ask your teacher to reset it.</p>')+
    '<p class="fine"><a href="/mensuration-iii.html">Download offline workbook</a></p></section></main>';
}

function passwordPanel(force){
  passwordRequired = force;
  modal(force ? 'Create your own password' : 'Change your password',
    '<p>'+(force ? 'Your teacher gave you a temporary password. Choose your own password before you continue.' : 'Enter your current password, then choose a new one.')+'</p>'+
    '<form id="password-form" class="join-form"><label for="current-password">Current password</label>'+
    '<input class="field" id="current-password" type="password" required maxlength="128" autocomplete="current-password">'+
    '<label for="new-password">New password</label>'+
    '<input class="field" id="new-password" type="password" required minlength="8" maxlength="128" autocomplete="new-password">'+
    '<label for="repeat-password">Repeat new password</label>'+
    '<input class="field" id="repeat-password" type="password" required minlength="8" maxlength="128" autocomplete="new-password">'+
    '<p class="fine">Use at least 8 characters, and do not use your name.</p>'+
    '<p role="status" id="password-status"></p>'+
    '<div class="toolrow"><button class="main" type="submit">Save password</button>'+
    btn(force ? 'Sign out instead' : 'Cancel','password-cancel')+'</div></form>');
  if(force) $('#dialog .dialogtop [data-act="close"]')?.remove();
}

async function studentLogin(form){
  const button = form.querySelector('button[type=submit]');
  button.disabled = true;
  try{
    const result = await classroomApi('session','POST',{
      role:'student',
      username:form.querySelector('#student-username').value,
      password:form.querySelector('#student-password').value
    });
    if(result.mustChange){ passwordPanel(true); return; }
    const account = await classroomApi('progress');
    if(connectedStudent && connectedStudent.id !== account.id && pendingSave) cacheConnected();
    connectStudent(account);
  } catch(error){
    form.querySelector('#join-status').textContent = error.status ? error.message : 'The server is unavailable. Try again when connected.';
  } finally { button.disabled = false; }
}

async function changePassword(form){
  const line = form.querySelector('#password-status');
  const current = form.querySelector('#current-password').value;
  const next = form.querySelector('#new-password').value;
  if(next !== form.querySelector('#repeat-password').value){
    line.textContent = 'The two new passwords do not match.';
    return;
  }
  const button = form.querySelector('button[type=submit]');
  button.disabled = true;
  try{
    await classroomApi('password','POST',{currentPassword:current,newPassword:next});
    passwordRequired = false;
    if(!connectedStudent){connectStudent(await classroomApi('progress'));return}
    connectionMessage = 'Password changed';
    connectionPanel();
    return;
  } catch(error){
    line.textContent = error.status ? error.message : 'The server is unavailable. Try again when connected.';
  } finally { button.disabled = false; }
}

async function studentLogout(){
  await flushConnectedSave();
  if(saveRequest) await saveRequest;
  try { await classroomApi('sign-out','POST',{}); }
  catch (_) { showConnection('Reconnect to sign out'); connectionPanel(); return; }
  clearTimeout(saveTimer);
  connectedStudent = null;
  resetSolidSandbox();
  remoteConflict = null;
  connectedLocked = false;
  pendingSave = false;
  retry = retrieval = activeQuiz = null;
  tab = 'home';
  db = freshDB();
  p = db.users[db.active];
  try{
    const guest = JSON.parse(localStorage.getItem(dbkey));
    if(guest?.v === 3 && guest.users?.[guest.active]){
      db = guest;
      p = db.users[db.active];
    }
  } catch (_) {}
  entryState='sign-in';
  closeDialog();
  render();
  $('#student-username')?.focus();
}

async function initializeConnected(){
  if(!connectedEdition)return;
  try{
    const session=await classroomApi('session');
    entryState=['teacher','admin'].includes(session.role)?session.role:'sign-in';
    if(session.role==='student'){
      if(session.mustChange){render();passwordPanel(true);return}
      connectStudent(await classroomApi('progress'));
      return;
    }
  }catch(_){entryState='unavailable'}
  render();
}

function connectedAction(action){
  switch(action){
    case 'connection': connectionPanel(); return true;
    case 'close': return passwordRequired;
    case 'sync-now': flushConnectedSave().then(connectionPanel); return true;
    case 'student-logout': studentLogout(); return true;
    case 'password-change': passwordPanel(false); return true;
    case 'password-cancel': {
      if(!passwordRequired){ connectionPanel(); return true; }
      passwordRequired = false;
      studentLogout();
      return true;
    }
    case 'sync-remote':
    case 'sync-local': {
      if(!remoteConflict) return true;
      const remote = remoteConflict;
      remoteConflict = null;
      serverRevision = remote.revision;
      if(action==='sync-remote') replaceConnectedProgress(remote.progress);
      else { scheduleConnectedSave(); closeDialog(); }
      return true;
    }
    case 'progress-backup':
      download('mensuration-progress.json',JSON.stringify({version:3,progress:p}),'application/json');
      return true;
    case 'progress-import':
      $('#progress-file').value = '';
      $('#progress-file').click();
      return true;
    default: return false;
  }
}

async function importConnectedProgress(file){
  if(!file || !connectedStudent || p.events.length) return;
  try{
    const backup = JSON.parse(await file.text());
    if(backup.version!==3) throw new Error('Choose a progress backup from this workbook.');
    await flushConnectedSave();
    if(p.events.length || remoteConflict) return connectionPanel();
    const result = await classroomApi('progress','PUT',{
      studentId:connectedStudent.id,revision:serverRevision,progress:progressForServer(backup.progress),
      importBackup:true
    });
    serverRevision = result.revision;
    replaceConnectedProgress((await classroomApi('progress')).progress);
    showConnection('Progress backup imported');
  } catch(error){
    if(error.status===409 && error.remote) remoteConflict=error.remote;
    modal('Import progress', '<p role="alert">'+esc(error.message)+'</p>');
  }
}

document.addEventListener('submit',event=>{
  if(event.target.id==='student-login'){
    event.preventDefault();
    studentLogin(event.target);
  }
  if(event.target.id==='password-form'){
    event.preventDefault();
    changePassword(event.target);
  }
});
window.addEventListener('online',flushConnectedSave);
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden') flushConnectedSave();
});
setInterval(()=>{if(pendingSave) flushConnectedSave()},15000);
