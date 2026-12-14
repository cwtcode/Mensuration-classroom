const el = id => document.getElementById(id);

async function api(resource, method = 'GET', data) {
  const options = {method, credentials: 'same-origin', cache: 'no-store'};
  if(data !== undefined){
    options.headers = {'Content-Type': 'application/json', 'X-Workbook-Request': '1'};
    options.body = JSON.stringify(data);
  }
  const response = await fetch('/api/' + resource, options);
  const result = await response.json();
  if(!response.ok){
    const error = new Error(result.error || 'The workbook server did not respond.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function status(text, isError = false){
  const line = el('status');
  line.textContent = text;
  line.classList.toggle('error', isError);
}

function passwordStatus(text, isError = false){
  const line = el('password-status');
  line.textContent = text;
  line.classList.toggle('error', isError);
}

function show(view){
  el('sign-in').hidden = view !== 'sign-in';
  el('password-panel').hidden = view !== 'password';
  el('teacher-note').hidden = view !== 'teacher';
  el('account').hidden = view !== 'account';
  const title = view === 'account' ? 'My progress' : 'Student sign-in';
  el('page-title').textContent = title;
  document.title = title + ' · Mensuration (III)';
}

function node(tag, text, className){
  const item = document.createElement(tag);
  if(text !== undefined) item.textContent = text;
  if(className) item.className = className;
  return item;
}

function sectionLabel(index, names){
  const name = names[index] || '';
  if(index === 0) return name;
  if(index === 7) return name;
  return '10.' + index + ' · ' + name;
}

function stat(value, label){
  const card = node('div', undefined, 'stat');
  card.append(node('b', value), node('span', label));
  return card;
}

function renderAccount(me){
  el('account-class').textContent = me.classLabel;
  el('account-name').textContent = me.username || ('Student ' + me.code);
  el('account-saved').textContent = 'Student ' + me.code + ' · ' + (me.savedAt
    ? 'Last saved ' + new Date(me.savedAt * 1000).toLocaleString()
    : 'No saved progress yet');

  const rows = me.sections;
  const total = rows.reduce((sum, part) => sum + part.total, 0);
  const done = rows.reduce((sum, part) => sum + part.completed, 0);
  const formulas = rows.reduce((sum, part) => sum + part.formulas, 0);
  const remembered = rows.reduce((sum, part) => sum + part.remembered, 0);
  const quizTotal = rows.reduce((sum, part) => sum + (part.quizTotal || 0), 0);
  const quizDone = rows.reduce((sum, part) => sum + (part.quizCompleted || 0), 0);
  const mastered = rows.filter((part, index) => index >= 1 && index <= 6 && part.mastered).length;

  el('stats').replaceChildren(
    stat(done + ' / ' + total, 'Steps completed'),
    stat(mastered + ' / 6', 'Sections mastered'),
    stat(remembered + ' / ' + formulas, 'Formulas written from memory'),
    stat(quizDone + ' / ' + quizTotal, 'Quiz questions completed'),
  );

  const table = el('progress-table');
  const head = node('thead');
  const headRow = node('tr');
  headRow.append(...['Section', 'Activities', 'Formulas', 'Quiz', 'Mastery'].map(title => {
    const cell = node('th', title);
    cell.scope = 'col';
    return cell;
  }));
  head.append(headRow);

  const body = node('tbody');
  rows.forEach((part, index) => {
    const row = node('tr');
    const name = node('th', sectionLabel(index, me.sectionNames));
    name.scope = 'row';
    row.append(name);

    const activities = node('td');
    const tutorialDone = part.completed - (part.quizCompleted || 0);
    const tutorialTotal = part.total - (part.quizTotal || 0);
    activities.append(node('span', tutorialDone + ' / ' + tutorialTotal + ' activities', 'count'));
    const bar = document.createElement('progress');
    bar.value = tutorialDone;
    bar.max = tutorialTotal || 1;
    bar.setAttribute('aria-label', 'Activities completed in ' + sectionLabel(index, me.sectionNames));
    activities.append(bar);
    row.append(activities);

    const formulaCell = node('td');
    if(part.formulas){
      formulaCell.append(node('span', part.remembered + ' / ' + part.formulas + ' recalled', 'count'));
    } else {
      formulaCell.append(node('span', '—', 'count'));
    }
    row.append(formulaCell);

    const quizCell = node('td');
    if(part.quizTotal){
      quizCell.append(node('span', part.quizCompleted + ' / ' + part.quizTotal + ' questions', 'count'));
    } else {
      quizCell.append(node('span', '—', 'count'));
    }
    row.append(quizCell);

    const masteryCell = node('td');
    if(part.mastered) masteryCell.append(node('span', 'Mastered', 'mastery'));
    else masteryCell.append(node('span', 'In progress', 'sub'));
    row.append(masteryCell);

    body.append(row);
  });

  table.replaceChildren(table.querySelector('caption'), head, body);
  el('empty-note').hidden = done > 0;
}

async function loadAccount(){
  const me = await api('me');
  renderAccount(me);
  show('account');
  status('Signed in. Your progress is saved to your class account.');
}

function showSignIn(message, isError = false){
  show('sign-in');
  status(message, isError);
  el('username').focus();
}

let forcedPassword = false;
function showPasswordForm(force, message = ''){
  forcedPassword = force;
  el('password-form').reset();
  el('new-password-title').textContent = force ? 'Create your own password' : 'Change your password';
  el('new-password-note').textContent = force
    ? 'Your teacher gave you a temporary password. Choose your own password before you continue.'
    : 'Enter your current password, then choose a new one.';
  el('password-cancel').textContent = force ? 'Sign out instead' : 'Cancel';
  passwordStatus(message, Boolean(message));
  show('password');
  status(force ? 'One more step before you can continue.' : '');
  el('current-password').focus();
}

el('sign-in-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type=submit]');
  button.disabled = true;
  status('Signing in…');
  try{
    const session = await api('session', 'POST', {
      role: 'student',
      username: el('username').value,
      password: el('password').value,
    });
    el('sign-in-form').reset();
    if(session.mustChange){
      showPasswordForm(true);
      return;
    }
    await loadAccount();
  } catch(error){
    showSignIn(error.status ? error.message : 'The workbook server is unavailable. Try again when connected.', true);
  } finally {
    button.disabled = false;
  }
});

el('password-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('button[type=submit]');
  const newPassword = el('new-password').value;
  if(newPassword !== el('repeat-password').value){
    passwordStatus('The two new passwords do not match.', true);
    el('repeat-password').focus();
    return;
  }
  button.disabled = true;
  passwordStatus('Saving your password…');
  const forced = forcedPassword;
  try{
    await api('password', 'POST', {currentPassword: el('current-password').value, newPassword});
    el('password-form').reset();
    await loadAccount();
    status(forced
      ? 'Your new password is saved. Use it next time you sign in.'
      : 'Your password has been changed.');
  } catch(error){
    passwordStatus(error.status ? error.message : 'The workbook server is unavailable. Try again when connected.', true);
  } finally {
    button.disabled = false;
  }
});

el('password-cancel').addEventListener('click', async () => {
  if(!forcedPassword){
    try { await loadAccount(); }
    catch(error){ showSignIn(error.status === 401 ? 'Your session has ended. Sign in again.' : error.message, true); }
    return;
  }
  el('password-cancel').disabled = true;
  try{
    await api('sign-out', 'POST', {});
    showSignIn('Signed out.');
  } catch(error){
    passwordStatus(error.message, true);
  } finally {
    el('password-cancel').disabled = false;
  }
});

el('change-password').addEventListener('click', () => showPasswordForm(false));

el('toggle-password').addEventListener('click', () => {
  const field = el('password');
  const hidden = field.type === 'password';
  field.type = hidden ? 'text' : 'password';
  el('toggle-password').textContent = hidden ? 'Hide' : 'Show';
  el('toggle-password').setAttribute('aria-pressed', String(hidden));
  field.focus();
});

el('refresh').addEventListener('click', async () => {
  el('refresh').disabled = true;
  try { await loadAccount(); }
  catch(error){
    if(error.status === 401) showSignIn('Your session has ended. Sign in again.', true);
    else status(error.message, true);
  } finally { el('refresh').disabled = false; }
});

el('sign-out').addEventListener('click', async () => {
  el('sign-out').disabled = true;
  try{
    await api('sign-out', 'POST', {});
    showSignIn('Signed out.');
  } catch(error){
    status(error.message, true);
  } finally { el('sign-out').disabled = false; }
});

(async () => {
  try{
    const session = await api('session');
    if(session.role === 'student'){
      if(session.mustChange){ showPasswordForm(true); return; }
      await loadAccount();
      return;
    }
    if(session.role === 'teacher' || session.role === 'admin'){
      const admin=session.role==='admin';
      el('staff-note-title').textContent=admin?'You are signed in as an administrator':'You are signed in as a teacher';
      el('staff-dashboard-link').href=admin?'/admin':'/teacher';
      el('staff-dashboard-link').textContent=admin?'Open the administrator dashboard':'Open the teacher dashboard';
      show('teacher'); status(''); return;
    }
    showSignIn('');
  } catch(_){
    showSignIn('The workbook server is unavailable. You can download the offline workbook.', true);
  }
})();
