import { KEYS } from './constants.js';
import { sha256, sha256V1LegacyCompat } from './utils.js';
import { appStorage, idbReadyPromise } from './storage.js';

let isForcedChange = false;

async function getStoredUsers() {
  try { await idbReadyPromise; } catch {}
  try {
    const raw = globalThis.localStorage?.getItem(KEYS.AUTH_USERS) || appStorage.getItem(KEYS.AUTH_USERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter((u) => !u.isDefault && u.username && u.passwordHash);
    if (valid.length) return valid;
    globalThis.localStorage?.removeItem(KEYS.AUTH_USERS);
    appStorage.removeItem(KEYS.AUTH_USERS, { silent: true });
  } catch {}
  return [];
}

function getActiveUser() {
  return sessionStorage.getItem(KEYS.AUTH_SESSION) || localStorage.getItem(KEYS.AUTH_SESSION);
}

function setActiveUser(username, remember) {
  if (remember) { localStorage.setItem(KEYS.AUTH_SESSION, username); sessionStorage.removeItem(KEYS.AUTH_SESSION); }
  else { sessionStorage.setItem(KEYS.AUTH_SESSION, username); localStorage.removeItem(KEYS.AUTH_SESSION); }
}

function clearActiveUser() {
  localStorage.removeItem(KEYS.AUTH_SESSION);
  sessionStorage.removeItem(KEYS.AUTH_SESSION);
}

async function passwordMatches(plain, storedHash) {
  return (await sha256(plain)) === storedHash || sha256V1LegacyCompat(plain) === storedHash;
}

function showMsg(el, msg) {
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('visible', Boolean(msg));
}

export function showLogin() {
  const ov = document.getElementById('appAuthOverlay');
  if (!ov) return;
  ov.classList.add('active');
  ov.style.display = 'flex';
  const pw = document.getElementById('authPasswordInput');
  if (pw) pw.value = '';
  showMsg(document.getElementById('authErrorMsg'), '');
  setTimeout(() => document.getElementById('authUsernameInput')?.focus(), 100);
}

export function hideLogin() {
  const ov = document.getElementById('appAuthOverlay');
  if (!ov) return;
  ov.classList.remove('active');
  setTimeout(() => { ov.style.display = 'none'; }, 200);
}

export async function openAccountModal(forced = false) {
  isForcedChange = !!forced;
  const users = await getStoredUsers();
  const hasExisting = users.length > 0;
  const currentUser = getActiveUser() || (hasExisting ? users[0].username : '');
  const el = (id) => document.getElementById(id);
  if (el('accUsernameInput')) el('accUsernameInput').value = currentUser;
  ['accCurrentPwInput', 'accNewPwInput', 'accConfirmPwInput'].forEach((id) => { if (el(id)) el(id).value = ''; });
  showMsg(el('accountErrorMsg'), '');
  showMsg(el('accountSuccessMsg'), '');
  if (el('btnAccountDisableLock')) el('btnAccountDisableLock').style.display = (hasExisting && !isForcedChange) ? 'inline-flex' : 'none';
  if (el('accCurrentPwField')) el('accCurrentPwField').style.display = (hasExisting && !isForcedChange) ? 'flex' : 'none';
  const titleSpan = el('accountModalTitle')?.querySelector('span');
  if (titleSpan) titleSpan.textContent = (hasExisting && !isForcedChange) ? 'Change Screen Lock Passcode' : 'Set Device Screen Lock Passcode';
  const ov = el('accountModalOverlay');
  if (ov) {
    ov.classList.add('active');
    setTimeout(() => ((hasExisting && !isForcedChange) ? el('accCurrentPwInput') : el('accUsernameInput'))?.focus(), 120);
  }
}

export function closeAccountModal() {
  if (!isForcedChange) document.getElementById('accountModalOverlay')?.classList.remove('active');
}

export async function initAuth() {
  const loginForm = document.getElementById('authLoginForm');
  const accountForm = document.getElementById('accountForm');
  const el = (id) => document.getElementById(id);

  el('btnAccountModalClose')?.addEventListener('click', closeAccountModal);
  el('btnAccountCancel')?.addEventListener('click', closeAccountModal);

  el('btnAccountDisableLock')?.addEventListener('click', async () => {
    const curPw = el('accCurrentPwInput')?.value || '';
    const errEl = el('accountErrorMsg');
    if (!curPw) { showMsg(errEl, 'Please enter current password to disable screen lock.'); return el('accCurrentPwInput')?.focus(); }
    const users = await getStoredUsers();
    if (!users.length || !(await passwordMatches(curPw, users[0].passwordHash))) {
      return showMsg(errEl, 'Current password is incorrect.');
    }
    if (!confirm('Disable screen lock on this device? The planner will open without requiring credentials.')) return;
    localStorage.removeItem(KEYS.AUTH_USERS);
    appStorage.removeItem(KEYS.AUTH_USERS, { silent: true });
    clearActiveUser();
    closeAccountModal();
    hideLogin();
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const uname = (el('authUsernameInput')?.value || '').trim();
    const pwd = el('authPasswordInput')?.value || '';
    const errEl = el('authErrorMsg');
    if (!uname || !pwd) return showMsg(errEl, 'Please enter both username and password.');
    const users = await getStoredUsers();
    if (!users.length) return hideLogin();
    let matched = null;
    for (const u of users) {
      if (u.username.toLowerCase() === uname.toLowerCase() && (await passwordMatches(pwd, u.passwordHash))) { matched = u; break; }
    }
    if (!matched) return showMsg(errEl, 'Incorrect username or password.');
    setActiveUser(matched.username, el('authRememberMe')?.checked ?? true);
    hideLogin();
  });

  accountForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const newUname = (el('accUsernameInput')?.value || '').trim();
    const curPw = el('accCurrentPwInput')?.value || '';
    const newPw = el('accNewPwInput')?.value || '';
    const confirmPw = el('accConfirmPwInput')?.value || '';
    const errEl = el('accountErrorMsg'), okEl = el('accountSuccessMsg');
    if (!newUname) return showMsg(errEl, 'Username cannot be blank.');
    if (newPw.length < 4) return showMsg(errEl, 'New passcode must be at least 4 characters.');
    if (newPw !== confirmPw) return showMsg(errEl, 'New passcodes do not match.');
    const users = await getStoredUsers();
    if (users.length && !isForcedChange && !(await passwordMatches(curPw, users[0].passwordHash))) {
      return showMsg(errEl, 'Current password is incorrect.');
    }
    const newHash = await sha256(newPw);
    const json = JSON.stringify([{ username: newUname, passwordHash: newHash, isDefault: false }]);
    try { localStorage.setItem(KEYS.AUTH_USERS, json); } catch {}
    appStorage.setItem(KEYS.AUTH_USERS, json, { silent: true });
    setActiveUser(newUname, true);
    showMsg(errEl, '');
    showMsg(okEl, 'Screen lock passcode updated successfully!');
    setTimeout(() => { isForcedChange = false; closeAccountModal(); }, 900);
  });

  el('btnAuthLogout')?.addEventListener('click', async () => {
    const users = await getStoredUsers();
    if (users.length) {
      if (confirm('Lock screen on this device?')) { clearActiveUser(); showLogin(); }
    } else openAccountModal(false);
  });

  const users = await getStoredUsers();
  if (!users.length || getActiveUser()) hideLogin();
  else showLogin();
}
