const connectedEdition = document.documentElement.hasAttribute('data-connected');
let connectedStudent = null;
let serverRevision = 0;
let pendingSave = false;
let saveTimer;
let saveRequest = null;
let remoteConflict = null;
let connectionMessage = '';
let connectedLocked = false;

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
    : 'Connect to a class';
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
      btn('Sign out','student-logout')+'</div>');
    return;
  }
  modal('Connect to your class','<p>Enter the access key from your teacher to save progress across devices. Your teacher can see completed activities and mastery by section.</p>'+
    '<form id="student-login" class="join-form"><label for="student-key">Student access key</label>'+
    '<input class="field" id="student-key" type="password" required maxlength="128" autocomplete="off">'+
    '<p role="status" id="join-status"></p><button class="main" type="submit">Connect</button></form>'+
    '<p class="fine"><a href="/teacher">Teacher dashboard</a> · <a href="/mensuration-iii.html">Download offline workbook</a></p>');
}

async function studentLogin(form){
  const button = form.querySelector('button');
  button.disabled = true;
  try{
    await classroomApi('session','POST',{role:'student',key:form.querySelector('input').value});
    const account = await classroomApi('progress');
    if(connectedStudent && connectedStudent.id !== account.id && pendingSave) cacheConnected();
    connectStudent(account);
  } catch(error){
    form.querySelector('#join-status').textContent = error.status ? error.message : 'The server is unavailable. Try again when connected.';
  } finally { button.disabled = false; }
}

async function studentLogout(){
  await flushConnectedSave();
  if(saveRequest) await saveRequest;
  try { await classroomApi('sign-out','POST',{}); }
  catch (_) { showConnection('Reconnect to sign out'); connectionPanel(); return; }
  clearTimeout(saveTimer);
  connectedStudent = null;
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
  setDraft(true);
  render();
  connectionPanel();
}

async function initializeConnected(){
  if(!connectedEdition) return;
  try{
    const session = await classroomApi('session');
    if(session.role==='student'){ connectStudent(await classroomApi('progress')); return; }
    if(session.role==='teacher'){ closeDialog(); return; }
  } catch (_) {}
  connectionPanel();
}

function connectedAction(action){
  switch(action){
    case 'connection': connectionPanel(); return true;
    case 'sync-now': flushConnectedSave().then(connectionPanel); return true;
    case 'student-logout': studentLogout(); return true;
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
});
window.addEventListener('online',flushConnectedSave);
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden') flushConnectedSave();
});
setInterval(()=>{if(pendingSave) flushConnectedSave()},15000);
