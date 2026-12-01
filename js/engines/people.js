/** People Journal, Contacts CRM, Encounters, Follow-ups, Deduplication, Search & CSV/Backup Engine. */
import { KEYS, PJ_TAGS, PJ_TAG_META, PJ_RELATION_OPTIONS, PJ_DEMEANOR_OPTIONS, PJ_SEARCH_GROUPS } from '../core/constants.js';
import { getTodayStr, getShortDate, addDaysToDateStr, escapeHtml, renderMarkdown } from '../core/utils.js';
import { state, on, emit } from '../core/store.js';
import { appStorage, getData, saveData, pushUndo, recordLocalDeletedKey, clearLocalDeletedKey } from '../core/storage.js';
import { ModalStack, showToast, copyToClipboard } from '../core/dom.js';
import { openTimeMachineModal, downloadJsonFile } from '../core/backup.js';

const escapeAttr = (s) => escapeHtml(String(s ?? '')).replace(/"/g, '&quot;');
const uniq = (arr) => Array.from(new Set((arr || []).filter(Boolean)));
const listPhones = (obj) => Array.isArray(obj?.phones) ? obj.phones : (obj?.phone ? [obj.phone] : []);
const listEmails = (obj) => Array.isArray(obj?.emails) ? obj.emails : (obj?.email ? [obj.email] : []);
const normPhone = (ph) => { const d = String(ph || '').replace(/\D/g, ''); return d.length >= 7 ? d.slice(-10) : ''; };
const normEmail = (em) => String(em || '').trim().toLowerCase();

export function normalizePjName(n) {
  return String(n || '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export function initialsOfPj(n) {
  const parts = String(n || '?').trim().split(/\s+/).filter(Boolean);
  return parts.length >= 2 ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase() : String(n || '?').slice(0, 2).toUpperCase();
}

function genPjId(prefix) {
  return `${prefix}${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

// --- State & Metadata ---
const DEFAULT_DUP_CRITERIA = { phone: true, email: true, nameExact: true, nameNoPhone: true, similarNoPhone: true, nameSimilar: false, matchMode: 'any' };
const DEFAULT_META = () => ({ customTags: [], profiles: {}, savedViews: [], notContactedDays: 60, backups: [], dupCriteria: { ...DEFAULT_DUP_CRITERIA }, mergedPersonIds: {}, deletedPersonIds: {} });

let pjMeta = DEFAULT_META();
let peopleRegistryCache = null;
let pjFollowUpsDateIndex = null;
let selectedPersonId = null;
let peopleFilter = '';
let peopleViewMode = 'all';
let editingEncounterId = null;
let editingEncounterDay = null;
let pjActiveTab = 'dashboard';
let pjCenterPeopleSort = 'recent';
let pjCenterPeopleFilter = 'all';
let pjCenterPeopleSearch = '';
let pjFuFilter = 'all';
let pjBdayHorizon = 30;
let pjAdvSearchCriteria = { query: '', status: '', hasPhone: false, hasEmail: false, missingPhone: false, hasFu: false, hasBday: false, favOnly: false };
let pjShowFuForm = false;
let pjShowBdayForm = false;
let pjShowSavedViewForm = false;
let pjPrefillFuPersonId = '';
let pjPrefillBdayPersonId = '';
let pjCenterTagFilter = 'all';
let pjCenterTagSearch = '';
let pjCenterTagScope = 'contacts';
let pjGlobalSearchFilter = 'all';
let expandedEncounters = new Set();
let pjMergePreset = null;
let rescheduleCtx = null;
let voiceRec = null;
let activeVoiceTarget = null;

function loadPjMeta() {
  try {
    const p = JSON.parse(appStorage.getItem(KEYS.PEOPLE_META) || 'null');
    pjMeta = (p && typeof p === 'object') ? { ...DEFAULT_META(), ...p, dupCriteria: { ...DEFAULT_DUP_CRITERIA, ...(p.dupCriteria || {}) } } : DEFAULT_META();
    if (!pjMeta.profiles) pjMeta.profiles = {};
    if (!Array.isArray(pjMeta.customTags)) pjMeta.customTags = [];
    if (!Array.isArray(pjMeta.savedViews)) pjMeta.savedViews = [];
    if (!pjMeta.mergedPersonIds) pjMeta.mergedPersonIds = {};
    if (!pjMeta.deletedPersonIds) pjMeta.deletedPersonIds = {};
  } catch { pjMeta = DEFAULT_META(); }
  return pjMeta;
}

export function savePjMeta() {
  try { appStorage.setItem(KEYS.PEOPLE_META, JSON.stringify(pjMeta)); } catch {}
}

export function pjProfile(pid) {
  if (!pjMeta.profiles[pid]) {
    pjMeta.profiles[pid] = { favorite: false, birthday: '', relation: '', nickname: '', nextAction: '', nextActionDue: '', nextActionStatus: 'open', contactFrequencyDays: 60, priority: 'normal', trustLevel: 3, notes: '', tags: [], updatedAt: Date.now() };
  }
  return pjMeta.profiles[pid];
}

export function invalidatePjCache() {
  peopleRegistryCache = null;
  pjFollowUpsDateIndex = null;
}

function pjAllTags() {
  return Array.from(new Set([...PJ_TAGS, ...(pjMeta.customTags || [])]));
}

function pjTagMeta(tag) {
  return PJ_TAG_META[tag] || { label: tag, icon: '\ud83c\udff7', cls: 'other' };
}

function pjCanonicalName(p, pid) {
  const pr = pjMeta.profiles?.[pid];
  return (pr?.displayName?.trim()) || (p?.name?.trim()) || pid || 'Unknown';
}

function pjResolvePid(pid) {
  let cur = pid;
  const seen = new Set();
  while (cur && pjMeta.mergedPersonIds?.[cur]?.targetPid && !seen.has(cur)) {
    seen.add(cur);
    cur = pjMeta.mergedPersonIds[cur].targetPid;
  }
  return cur;
}

// --- Storage Read / Write ---
export function getPjDayData(ds) {
  if (!ds) return null;
  try {
    const raw = appStorage.getItem(`${KEYS.PJ_PREFIX}${ds}`);
    if (!raw) return null;
    const d = JSON.parse(raw);
    return (d && typeof d === 'object') ? d : null;
  } catch { return null; }
}

export function savePjDayData(ds, data) {
  if (!ds) return;
  const key = `${KEYS.PJ_PREFIX}${ds}`;
  const encs = Array.isArray(data?.encounters) ? data.encounters : [];
  if (!encs.length && !data?.dayNotes) {
    appStorage.removeItem(key);
    recordLocalDeletedKey(key, Date.now());
  } else {
    const payload = { encounters: encs };
    if (data?.dayNotes) payload.dayNotes = data.dayNotes;
    appStorage.setItem(key, JSON.stringify(payload));
    const now = Date.now();
    encs.forEach((e) => {
      if (e?.id) {
        clearLocalDeletedKey(`int_${e.id}`);
        appStorage.setItem(`int_${e.id}`, JSON.stringify({ ...e, dateStr: ds, updatedAt: e.updatedAt || now }));
      }
    });
  }
  invalidatePjCache();
}

function listAllPjDays() {
  const days = [];
  for (const k of appStorage.keys()) {
    if (k.startsWith(KEYS.PJ_PREFIX)) {
      const ds = k.slice(KEYS.PJ_PREFIX.length);
      if (/^\d{4}-\d{2}-\d{2}$/.test(ds)) days.push(ds);
    }
  }
  return days.sort().reverse();
}

export function loadPjContacts() {
  try {
    const raw = appStorage.getItem(KEYS.CONTACTS);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

export function savePjContacts(arr) {
  try {
    const clean = Array.isArray(arr) ? arr : [];
    appStorage.setItem(KEYS.CONTACTS, JSON.stringify(clean));
    const now = Date.now();
    clean.forEach((c) => {
      const cid = c?.id || c?.personId;
      if (cid) {
        clearLocalDeletedKey(`ctc_${cid}`);
        appStorage.setItem(`ctc_${cid}`, JSON.stringify({ ...c, id: cid, updatedAt: c.updatedAt || now }));
      }
    });
  } catch {}
  invalidatePjCache();
}

// --- Registry & Health ---
function buildPjPeopleRegistry() {
  const map = new Map();
  const findMergedTarget = (pid, name) => {
    const norm = normalizePjName(name);
    const hit = pjMeta.mergedPersonIds?.[pid] || pjMeta.mergedPersonIds?.[norm];
    return hit ? pjResolvePid(hit.targetPid) : null;
  };
  const ensure = (rawPid, rawName) => {
    const pid = findMergedTarget(rawPid, rawName) || rawPid;
    if (!map.has(pid)) {
      map.set(pid, { personId: pid, name: rawName || pid, nickname: '', phones: [], emails: [], tags: [], encounters: [], isContact: false, lastSeen: '', source: '', profile: {}, organization: '', role: '', notes: '' });
    }
    return map.get(pid);
  };

  for (const c of loadPjContacts()) {
    if (!c || (!c.name && !c.personId)) continue;
    const rawPid = c.personId || normalizePjName(c.name);
    const rawNorm = normalizePjName(c.name);
    if (pjMeta.deletedPersonIds?.[rawPid] || (rawNorm && pjMeta.deletedPersonIds?.[rawNorm])) continue;
    const p = ensure(rawPid, c.name || 'Unnamed');
    p.isContact = true;
    p.phones = uniq([...p.phones, ...listPhones(c)]);
    p.emails = uniq([...p.emails, ...listEmails(c)]);
    p.tags = uniq([...p.tags, ...(Array.isArray(c.tags) ? c.tags : [])]);
    if (c.nickname && !p.nickname) p.nickname = c.nickname;
    if (c.organization && !p.organization) p.organization = c.organization;
    if (c.role && !p.role) p.role = c.role;
    if (c.notes && !p.notes) p.notes = c.notes;
    if (c.source) p.source = c.source;
    p.profile = { ...p.profile, ...c };
  }

  for (const ds of listAllPjDays()) {
    const data = getPjDayData(ds);
    for (const e of (data?.encounters || [])) {
      if (!e || (!e.name && !e.personId)) continue;
      const rawPid = e.personId || normalizePjName(e.name);
      if (pjMeta.deletedPersonIds?.[rawPid]) continue;
      const p = ensure(rawPid, e.name || 'Unnamed');
      p.encounters.push({ ...e, _date: ds });
      if (!p.lastSeen || ds > p.lastSeen) p.lastSeen = ds;
      p.phones = uniq([...p.phones, ...listPhones(e)]);
      p.emails = uniq([...p.emails, ...listEmails(e)]);
      p.tags = uniq([...p.tags, ...(Array.isArray(e.tags) ? e.tags : [])]);
      if (e.nickname && !p.profile.nickname) p.profile.nickname = e.nickname;
      if (e.relation && !p.profile.relation) p.profile.relation = e.relation;
      if (e.birthday && !p.profile.birthday) p.profile.birthday = e.birthday;
    }
  }

  for (const p of map.values()) {
    const pr = pjMeta.profiles?.[p.personId];
    if (pr) {
      if (pr.displayName) p.name = pr.displayName;
      if (pr.tags?.length) p.tags = uniq([...p.tags, ...pr.tags]);
      if (pr.relation) p.profile.relation = pr.relation;
      if (pr.birthday) p.profile.birthday = pr.birthday;
      if (pr.nickname) p.profile.nickname = pr.nickname;
    }
  }
  return Array.from(map.values());
}

export function getPjPeopleRegistry() {
  if (!peopleRegistryCache) peopleRegistryCache = buildPjPeopleRegistry();
  return peopleRegistryCache;
}

function pjDateDiff(d1, d2) {
  if (!d1 || !d2) return 9999;
  const a = new Date(`${d1}T00:00:00`), b = new Date(`${d2}T00:00:00`);
  return Math.round((b - a) / 86400000);
}

function pjStatus(p) {
  const days = p.lastSeen ? pjDateDiff(p.lastSeen, getTodayStr()) : 9999;
  const freq = Number(pjProfile(p.personId).contactFrequencyDays || pjMeta.notContactedDays || 60);
  if (days <= Math.max(14, Math.round(freq * 0.5))) return { label: 'Active', cls: 'good', days };
  if (days <= freq) return { label: 'Cooling', cls: 'warn', days };
  return { label: 'Neglected', cls: 'bad', days };
}

function pjHealth(p) {
  const pr = pjProfile(p.personId);
  const st = pjStatus(p);
  let score = st.label === 'Active' ? 85 : (st.label === 'Cooling' ? 55 : 25);
  score += Math.min(15, (p.encounters?.length || 0) * 3);
  if (pr.favorite) score += 5;
  if (pr.nextAction && pr.nextActionStatus !== 'done' && pr.nextActionDue && pr.nextActionDue < getTodayStr()) score -= 15;
  return Math.max(5, Math.min(100, score));
}

function pjAllPeople() {
  return getPjPeopleRegistry().map((p) => {
    const _profile = pjProfile(p.personId);
    const _status = pjStatus(p);
    const _health = pjHealth(p);
    return { ...p, name: pjCanonicalName(p, p.personId), _profile, _status, _health };
  });
}

function findKnownPerson(nameOrPid) {
  const norm = normalizePjName(nameOrPid);
  if (!norm) return null;
  return getPjPeopleRegistry().find((p) => p.personId === nameOrPid || normalizePjName(p.name) === norm) || null;
}

// --- Follow-ups & Calendar Cell Helpers ---
export function getPjFollowUpsForDate(ds) {
  if (!ds) return [];
  if (!pjFollowUpsDateIndex) {
    const idx = new Map();
    const reg = getPjPeopleRegistry();
    const pushFu = (date, item) => {
      if (!date) return;
      if (!idx.has(date)) idx.set(date, []);
      idx.get(date).push(item);
    };
    reg.forEach((p) => {
      const cName = pjCanonicalName(p, p.personId);
      const pr = pjMeta.profiles?.[p.personId];
      if (pr && pr.nextActionDue && pr.nextActionStatus !== 'done') {
        pushFu(pr.nextActionDue, { personId: p.personId, name: cName, action: pr.nextAction || 'Follow-up', source: 'profile', status: 'open', due: pr.nextActionDue });
      }
      (p.encounters || []).forEach((e) => {
        if (e.followUp && !e.followUpDone) {
          pushFu(e.followUp, { personId: p.personId, name: cName, action: e.followUpAction || 'Follow up', source: 'encounter', status: 'open', due: e.followUp, encounterId: e.id, encounterDate: e._date });
        }
      });
    });
    pjFollowUpsDateIndex = idx;
  }
  return pjFollowUpsDateIndex.get(ds) || [];
}

export function buildCellPeopleHTML(encounters) {
  if (!encounters?.length) return '';
  const seen = new Set(), people = [];
  encounters.forEach((e) => {
    const pid = e.personId || normalizePjName(e.name);
    if (!pid || seen.has(pid)) return;
    seen.add(pid);
    const tag = (Array.isArray(e.tags) ? e.tags : []).find((t) => PJ_TAGS.includes(t)) || '';
    people.push({ name: e.name || '?', tag, personId: pid });
  });
  let html = people.slice(0, 2).map((p) => `<div class="cell-person-name" data-pid="${escapeAttr(p.personId)}" data-tag="${escapeAttr(p.tag)}" title="${escapeAttr(p.name)}">&#128101; ${escapeHtml(p.name)}</div>`).join('');
  if (people.length > 2) html += `<div style="font-size:0.5rem;color:var(--text-secondary);padding-left:3px;">+ ${people.length - 2} more</div>`;
  return html;
}

export function buildCellFollowUpHTML(followUps) {
  if (!followUps?.length) return '';
  const seen = new Set(), items = [];
  followUps.forEach((fu) => { if (fu.personId && !seen.has(fu.personId)) { seen.add(fu.personId); items.push(fu); } });
  let html = items.slice(0, 2).map((f) => `<div class="cell-person-name cell-followup-name" data-pid="${escapeAttr(f.personId)}" title="Follow-up: ${escapeAttr(f.name)}${f.action ? ' - ' + escapeAttr(f.action) : ''}">&#9200; ${escapeHtml(f.name)}</div>`).join('');
  if (items.length > 2) html += `<div style="font-size:0.5rem;color:var(--warning);padding-left:3px;">+ ${items.length - 2} more follow-up(s)</div>`;
  return html;
}

function pjNotifyMutated(dates = []) {
  invalidatePjCache();
  emit('calendar:render');
  dates.filter(Boolean).forEach((ds) => emit('cell:update', { dateStr: ds, pop: true }));
  if (state.selectedDateStr) renderPjDailySection(state.selectedDateStr);
  if (document.getElementById('pjCenterOverlay')?.classList.contains('active')) renderPjCenter();
  if (document.getElementById('pjPeopleOverlay')?.classList.contains('active')) renderPjDirectory();
}

export function markPjFollowUpDone(pid, encId, encDate, status = 'done') {
  const isDone = status === 'done';
  if (!encId && pid) {
    pjProfile(pid).nextActionStatus = isDone ? 'done' : 'open';
    savePjMeta();
  } else if (encId) {
    const days = encDate ? [encDate] : listAllPjDays();
    for (const ds of days) {
      const d = getPjDayData(ds);
      const enc = d?.encounters?.find((x) => x.id === encId);
      if (enc) { enc.followUpDone = isDone; savePjDayData(ds, d); break; }
    }
  }
  pjNotifyMutated([encDate, state.selectedDateStr]);
  showToast(isDone ? 'Follow-up marked completed' : 'Follow-up reopened');
}

function clearPjFollowUp(pid, source, encId, encDate) {
  if (source === 'profile' && pid) {
    const pr = pjProfile(pid);
    pr.nextAction = ''; pr.nextActionDue = ''; pr.nextActionStatus = 'open';
    savePjMeta();
  } else if (source === 'encounter' && encId && encDate) {
    const d = getPjDayData(encDate);
    const enc = d?.encounters?.find((x) => x.id === encId);
    if (enc) { enc.followUp = ''; savePjDayData(encDate, d); }
  }
  pjNotifyMutated([encDate, state.selectedDateStr]);
  showToast('Follow-up cleared');
}

// --- Reschedule Modal ---
export function openPjRescheduleModal(ctx) {
  rescheduleCtx = ctx;
  const ov = document.getElementById('pjRescheduleModalOverlay');
  if (!ov) return;
  const nameEl = document.getElementById('pjRescheduleTargetName');
  const dueEl = document.getElementById('pjRescheduleCurrentDue');
  const inp = document.getElementById('pjRescheduleDateInput');
  if (nameEl) nameEl.textContent = ctx.name || 'Contact';
  if (dueEl) dueEl.textContent = `Currently due: ${ctx.due || 'Not set'}`;
  if (inp) inp.value = addDaysToDateStr(getTodayStr(), 1);
  ModalStack.open('pjRescheduleModalOverlay', closePjRescheduleModal);
}

export function closePjRescheduleModal() {
  rescheduleCtx = null;
  ModalStack.close('pjRescheduleModalOverlay');
}

export function executePjReschedule(newDueDate) {
  if (!rescheduleCtx || !newDueDate) return;
  const { source, pid, encId, encDate, due } = rescheduleCtx;
  if (source === 'profile' && pid) {
    const pr = pjProfile(pid);
    pr.nextActionDue = newDueDate;
    pr.nextActionStatus = 'open';
    savePjMeta();
  } else if (source === 'encounter') {
    const searchDays = encDate ? [encDate, ...listAllPjDays().filter((x) => x !== encDate)] : listAllPjDays();
    for (const dayKey of searchDays) {
      const dayObj = getPjDayData(dayKey);
      const found = dayObj?.encounters?.find((x) => (encId && x.id === encId) || (x.personId === pid && x.followUp === due));
      if (found) {
        found.followUp = newDueDate;
        found.followUpDone = false;
        savePjDayData(dayKey, dayObj);
        break;
      }
    }
  }
  closePjRescheduleModal();
  pjNotifyMutated([due, newDueDate, encDate, state.selectedDateStr]);
  showToast(`Follow-up rescheduled to ${getShortDate(newDueDate)}`);
}

// --- Shared Multi-Input & Tag Picker Helpers ---
function renderMultiInputList(items, cls, placeholder, kind) {
  const rows = items?.length ? items : [''];
  return rows.map((v) => `<div class="pj-multi-item"><input type="${kind === 'email' ? 'email' : 'tel'}" class="${cls}" placeholder="${placeholder}" value="${escapeAttr(v)}" autocomplete="off"><button type="button" class="pj-multi-remove" data-remove="${kind}">&times;</button></div>`).join('');
}

function renderTagPickerHtml(selectedSet, customInputId, addBtnId) {
  return pjAllTags().map((t) => {
    const m = pjTagMeta(t), checked = selectedSet.has(t);
    return `<label class="pj-tag-check ${checked ? 'checked' : ''}" data-tag="${escapeAttr(t)}"><input type="checkbox" value="${escapeAttr(t)}" ${checked ? 'checked' : ''}><span>${m.icon} ${escapeHtml(m.label)}</span></label>`;
  }).join('') + `<div class="pj-tag-add-inline"><input type="text" id="${customInputId}" placeholder="+ Custom tag" maxlength="24"><button type="button" id="${addBtnId}" title="Add tag">+</button></div>`;
}

function bindMultiAndTagEvents(container, { pickerId, customInputId, addBtnId, phoneListId, addPhoneBtnId, phoneCls, emailListId, addEmailBtnId, emailCls }) {
  const addRow = (listEl, type, cls, ph) => {
    const row = document.createElement('div');
    row.className = 'pj-multi-item';
    row.innerHTML = `<input type="${type}" class="${cls}" placeholder="${ph}" autocomplete="off"><button type="button" class="pj-multi-remove">&times;</button>`;
    listEl?.appendChild(row);
    row.querySelector('input')?.focus();
  };
  document.getElementById(addPhoneBtnId)?.addEventListener('click', () => addRow(document.getElementById(phoneListId), 'tel', phoneCls, '+1 555 1234'));
  document.getElementById(addEmailBtnId)?.addEventListener('click', () => addRow(document.getElementById(emailListId), 'email', emailCls, 'name@example.com'));

  const customInp = document.getElementById(customInputId);
  const addCustomTag = () => {
    const raw = (customInp?.value || '').trim().toLowerCase().replace(/[^a-z0-9_\-\s]/g, '');
    if (!raw) return;
    const tagKey = raw.replace(/\s+/g, '-');
    if (!pjMeta.customTags.includes(tagKey) && !PJ_TAGS.includes(tagKey)) { pjMeta.customTags.push(tagKey); savePjMeta(); }
    const picker = document.getElementById(pickerId);
    const addWrap = picker?.querySelector('.pj-tag-add-inline');
    if (picker && addWrap && !picker.querySelector(`[data-tag="${CSS.escape(tagKey)}"]`)) {
      const m = pjTagMeta(tagKey), label = document.createElement('label');
      label.className = 'pj-tag-check checked';
      label.dataset.tag = tagKey;
      label.innerHTML = `<input type="checkbox" value="${escapeAttr(tagKey)}" checked><span>${m.icon} ${escapeHtml(raw.replace(/\b\w/g, (c) => c.toUpperCase()))}</span>`;
      picker.insertBefore(label, addWrap);
    }
    if (customInp) customInp.value = '';
  };
  document.getElementById(addBtnId)?.addEventListener('click', addCustomTag);
  customInp?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addCustomTag(); } });

  container?.addEventListener('change', (e) => {
    const chk = e.target.closest('.pj-tag-check input');
    if (chk) chk.closest('.pj-tag-check')?.classList.toggle('checked', !!chk.checked);
  });
  container?.addEventListener('click', (e) => {
    const rm = e.target.closest('.pj-multi-remove');
    if (rm) { rm.closest('.pj-multi-item')?.remove(); return; }
    const vb = e.target.closest('.pj-voice-btn');
    if (vb?.dataset.voiceTarget) { togglePjVoice(vb.dataset.voiceTarget); return; }
    const tag = e.target.closest('.pj-tag-check');
    if (tag) { const cb = tag.querySelector('input'); if (cb) setTimeout(() => tag.classList.toggle('checked', !!cb.checked), 0); }
  });
}

// --- Voice Dictation ---
function stopPjVoice() {
  if (voiceRec) { try { voiceRec.stop(); } catch {} voiceRec = null; }
  activeVoiceTarget = null;
  document.querySelectorAll('.pj-voice-btn').forEach((b) => b.classList.remove('recording'));
}

function togglePjVoice(targetId) {
  if (activeVoiceTarget === targetId) return stopPjVoice();
  stopPjVoice();
  const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (!SR) return showToast('Voice dictation requires Chrome/Edge speech recognition');
  const el = document.getElementById(targetId);
  if (!el) return;
  try {
    voiceRec = new SR();
    voiceRec.continuous = true;
    voiceRec.interimResults = false;
    voiceRec.lang = 'en-US';
    voiceRec.onresult = (ev) => {
      let tx = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) tx += ev.results[i][0].transcript + ' ';
      if (tx.trim()) { el.value = (el.value ? `${el.value.trim()} ` : '') + tx.trim(); el.dispatchEvent(new Event('input', { bubbles: true })); }
    };
    voiceRec.onerror = () => stopPjVoice();
    voiceRec.onend = () => stopPjVoice();
    voiceRec.start();
    activeVoiceTarget = targetId;
    document.querySelectorAll(`.pj-voice-btn[data-voice-target="${CSS.escape(targetId)}"]`).forEach((b) => b.classList.add('recording'));
  } catch { showToast('Could not start voice input'); stopPjVoice(); }
}

// --- Daily Panel Section ---
export function renderPjDailySection(ds) {
  const sec = document.getElementById('pjDailySection');
  if (!sec || !ds) return;
  const pjDay = getPjDayData(ds) || { encounters: [] };
  const encs = Array.isArray(pjDay.encounters) ? pjDay.encounters : [];
  const dayFus = getPjFollowUpsForDate(ds);
  if (!state.textCalendarMode && dayFus.length === 0 && encs.length === 0) {
    sec.innerHTML = '';
    return;
  }

  const reg = getPjPeopleRegistry();
  const firstSeenMap = new Map();
  reg.forEach((p) => {
    let minD = '';
    (p.encounters || []).forEach((e) => { if (e._date && (!minD || e._date < minD)) minD = e._date; });
    if (minD) firstSeenMap.set(p.personId, minD);
  });
  const newFaces = encs.filter((e) => {
    const pid = e.personId || normalizePjName(e.name);
    return pid && firstSeenMap.get(pid) === ds;
  }).length;
  const savedContacts = encs.filter((e) => listPhones(e).length > 0 || listEmails(e).length > 0).length;
  const todayStr = getTodayStr();
  const followUpsDue = dayFus.filter((f) => f.status !== 'done').length;

  const followUpsCardHtml = dayFus.length ? `
    <div class="pj-day-followups-card">
      <div class="pj-day-followups-header">
        <span class="pj-day-followups-title">&#9200; Follow-ups Scheduled for this Date (${dayFus.length})</span>
      </div>
      <div class="pj-day-followups-list">
        ${dayFus.map((fu) => {
          const isOverdue = ds < todayStr && fu.status !== 'done';
          return `
            <div class="pj-day-followup-row ${isOverdue ? 'overdue' : ''} ${fu.status === 'done' ? 'done' : ''}">
              <div class="pj-encounter-avatar pj-avatar-clickable" data-pid="${escapeAttr(fu.personId)}" title="Open ${escapeAttr(fu.name)}'s profile">${escapeHtml(initialsOfPj(fu.name))}</div>
              <div class="pj-day-followup-info">
                <div class="pj-day-followup-name-line">
                  <button type="button" class="pj-person-name-btn" data-pid="${escapeAttr(fu.personId)}" title="Open profile">${escapeHtml(fu.name)}</button>
                  <span class="pj-badge ${fu.source === 'profile' ? 'purple' : 'accent'}">${fu.source === 'profile' ? 'Profile action' : 'Encounter'}</span>
                  ${isOverdue ? '<span class="pj-badge danger">Overdue</span>' : ''}
                  ${fu.status === 'done' ? '<span class="pj-badge success">Done</span>' : ''}
                </div>
                <div class="pj-day-followup-text">&#128172; ${escapeHtml(fu.action)}</div>
              </div>
              <div class="pj-day-followup-actions">
                ${fu.status !== 'done' ? `
                  <button type="button" class="pj-btn-done" data-action="complete-followup" data-source="${escapeAttr(fu.source)}" data-pid="${escapeAttr(fu.personId)}" ${fu.encounterId ? `data-enc-id="${escapeAttr(fu.encounterId)}" data-enc-date="${escapeAttr(fu.encounterDate || ds)}"` : ''} title="Mark follow-up done">&#10003; Done</button>
                  <button type="button" class="pj-btn-reschedule" data-action="reschedule-followup" data-source="${escapeAttr(fu.source)}" data-pid="${escapeAttr(fu.personId)}" ${fu.encounterId ? `data-enc-id="${escapeAttr(fu.encounterId)}" data-enc-date="${escapeAttr(fu.encounterDate || ds)}"` : ''} data-due="${escapeAttr(fu.due || ds)}" data-name="${escapeAttr(fu.name)}" title="Reschedule follow-up">&#128197; Reschedule</button>
                ` : ''}
                <button type="button" class="pj-action-btn" data-pid="${escapeAttr(fu.personId)}" title="Open Profile">&#128100;</button>
              </div>
            </div>`;
        }).join('')}
      </div>
    </div>` : '';

  let listBodyHtml = '';
  if (!encs.length) {
    listBodyHtml = !dayFus.length
      ? '<div class="pj-encounter-empty">No people recorded for this date.<br>Click "Add Person Met" above to log who you interacted with.</div>'
      : '<div style="font-size:var(--fs-xs);color:var(--text-secondary);padding:6px 4px;">No interactions logged on this date yet.</div>';
  } else {
    listBodyHtml = encs.map((e) => {
      const known = findKnownPerson(e.personId || e.name);
      const isContact = !!(known && known.isContact);
      const pid = e.personId || known?.personId || normalizePjName(e.name);
      const tagsHtml = (Array.isArray(e.tags) ? e.tags : []).map((t) => {
        const m = pjTagMeta(t);
        return `<span class="pj-tag ${escapeAttr(t)}">${m.icon} ${escapeHtml(m.label)}</span>`;
      }).join('');

      const ePhones = listPhones(e);
      const phones = ePhones.length ? ePhones : (known?.phones || []);
      const eEmails = listEmails(e);
      const emails = eEmails.length ? eEmails : (known?.emails || []);
      const contactPills = [
        ...phones.map((p) => `<span class="pj-contact-pill">&#128222; <a href="tel:${escapeAttr(p)}">${escapeHtml(p)}</a><button type="button" class="pj-contact-copy" data-copy="${escapeAttr(p)}" title="Copy">&#128203;</button></span>`),
        ...emails.map((em) => `<span class="pj-contact-pill">&#9993; <a href="mailto:${escapeAttr(em)}">${escapeHtml(em)}</a><button type="button" class="pj-contact-copy" data-copy="${escapeAttr(em)}" title="Copy">&#128203;</button></span>`)
      ].join('');

      const detailRows = [];
      if (e.context) detailRows.push({ label: '&#128205; Context', val: e.context });
      if (e.venue) detailRows.push({ label: '&#127963; Venue', val: e.venue });
      if (e.city) detailRows.push({ label: '&#127750; City', val: e.city });
      if (e.timeOfDay) detailRows.push({ label: '&#128336; Time', val: e.timeOfDay });
      if (e.gifts) detailRows.push({ label: '&#127873; Gifts', val: e.gifts });
      if (e.followUpAction) detailRows.push({ label: '&#128204; Follow-up action', val: e.followUpAction });
      const rowsHtml = detailRows.map((r) => `<div class="pj-detail-row"><span class="pj-detail-label">${r.label}:</span><span class="pj-detail-value">${escapeHtml(r.val)}</span></div>`).join('');
      const topicsHtml = e.topics ? `<div><div class="pj-md-label">&#128172; Topics</div><div class="pj-md-content">${renderMarkdown(e.topics)}</div></div>` : '';
      const summaryHtml = e.summary ? `<div><div class="pj-md-label">&#128221; Summary</div><div class="pj-md-content">${renderMarkdown(e.summary)}</div></div>` : '';
      const notesHtml = e.notes ? `<div><div class="pj-md-label">&#128466; Notes</div><div class="pj-md-content">${renderMarkdown(e.notes)}</div></div>` : '';
      const isOverdue = e.followUp && e.followUp < todayStr;
      const fuHtml = e.followUp ? `<button type="button" class="pj-followup-badge-btn ${isOverdue ? 'overdue' : ''}" data-jump-followup="${escapeAttr(e.followUp)}">&#9200; Follow-up: ${getShortDate(e.followUp)}</button>` : '';
      const isCollapsed = !expandedEncounters.has(e.id);

      return `
        <div class="pj-encounter-card ${isCollapsed ? 'collapsed' : ''}" data-encounter-id="${escapeAttr(e.id)}" data-enc-date="${escapeAttr(ds)}">
          <div class="pj-encounter-header">
            <div class="pj-encounter-avatar ${isContact ? 'contact-marker' : ''} pj-avatar-clickable" data-pid="${escapeAttr(pid)}" title="Open profile for ${escapeAttr(e.name)}">${escapeHtml(initialsOfPj(e.name))}</div>
            <div class="pj-encounter-info">
              <div class="pj-encounter-name-row">
                <button type="button" class="pj-encounter-name-link" data-pid="${escapeAttr(pid)}" title="Open profile for ${escapeAttr(e.name)}">${escapeHtml(e.name || '(No name)')}</button>
                ${e.relation ? `<span class="pj-encounter-relation">${escapeHtml(e.relation)}</span>` : ''}
              </div>
              ${contactPills ? `<div class="pj-contact-pills">${contactPills}</div>` : ''}
              ${tagsHtml ? `<div class="pj-tags-row">${tagsHtml}</div>` : ''}
            </div>
            <div class="pj-encounter-actions">
              <button type="button" class="pj-action-btn" data-pid="${escapeAttr(pid)}" title="Open Profile">&#128100;</button>
              <button type="button" class="pj-action-btn pj-collapse-btn" data-action="toggle" title="Expand/Collapse">&#9662;</button>
              <button type="button" class="pj-action-btn" data-action="edit" title="Edit">&#9998;</button>
              <button type="button" class="pj-action-btn delete" data-action="delete" title="Delete">&times;</button>
            </div>
          </div>
          <div class="pj-encounter-details">
            ${rowsHtml}${topicsHtml}${summaryHtml}${notesHtml}${fuHtml}
          </div>
        </div>`;
    }).join('');
  }

  sec.innerHTML = `
    <div class="pj-day-summary">
      <div class="pj-day-summary-row"><span class="pj-day-summary-label">&#128101; People met</span><span class="pj-day-summary-value accent">${encs.length}</span></div>
      <div class="pj-day-summary-row"><span class="pj-day-summary-label">&#10024; New faces</span><span class="pj-day-summary-value success">${newFaces}</span></div>
      <div class="pj-day-summary-row"><span class="pj-day-summary-label">&#128199; Contacts saved</span><span class="pj-day-summary-value">${savedContacts}</span></div>
      <div class="pj-day-summary-row"><span class="pj-day-summary-label">&#9200; Follow-ups due</span><span class="pj-day-summary-value warning">${followUpsDue}</span></div>
    </div>
    ${followUpsCardHtml}
    <div class="pj-encounter-list">${listBodyHtml}</div>`;
}

function handlePjDailySectionClick(e) {
  const copyBtn = e.target.closest('.pj-contact-copy');
  if (copyBtn) { e.preventDefault(); copyToClipboard(copyBtn.dataset.copy || '', 'Copied to clipboard'); return; }
  const fuBtn = e.target.closest('[data-jump-followup]');
  if (fuBtn) {
    e.preventDefault();
    const target = fuBtn.dataset.jumpFollowup;
    if (target) { emit('calendar:select-date', { dateStr: target, animate: true }); showToast(`Follow-up: ${getShortDate(target)}`); }
    return;
  }
  const rs = e.target.closest('[data-action="reschedule-followup"],[data-reschedule-fu]');
  if (rs) {
    e.preventDefault();
    openPjRescheduleModal({ pid: rs.dataset.pid || rs.dataset.rescheduleFu, source: rs.dataset.source, name: rs.dataset.name, due: rs.dataset.due, encId: rs.dataset.encId, encDate: rs.dataset.encDate });
    return;
  }
  const md = e.target.closest('[data-action="complete-followup"],[data-mark-fu-done]');
  if (md) { e.preventDefault(); markPjFollowUpDone(md.dataset.pid || md.dataset.markFuDone, md.dataset.encId, md.dataset.encDate); return; }
  const collapseBtn = e.target.closest('.pj-collapse-btn');
  if (collapseBtn) {
    const card = collapseBtn.closest('.pj-encounter-card');
    if (card) {
      const id = card.dataset.encounterId;
      if (expandedEncounters.has(id)) expandedEncounters.delete(id); else expandedEncounters.add(id);
      card.classList.toggle('collapsed', !expandedEncounters.has(id));
    }
    return;
  }
  const actionBtn = e.target.closest('.pj-action-btn');
  if (actionBtn) {
    const card = actionBtn.closest('.pj-encounter-card');
    if (actionBtn.dataset.action === 'edit' && card) return openAddPjEncounter(card.dataset.encDate || state.selectedDateStr, card.dataset.encounterId);
    if (actionBtn.dataset.action === 'delete' && card) return deletePjEncounter(card.dataset.encounterId, card.dataset.encDate);
    if (actionBtn.dataset.pid) return openPjProfile(actionBtn.dataset.pid, 'details');
  }
  const personClick = e.target.closest('[data-pid],[data-open-profile]');
  if (personClick && !e.target.closest('.pj-action-btn[data-action]') && !e.target.closest('.pj-collapse-btn')) {
    e.preventDefault();
    openPjProfile(personClick.dataset.pid || personClick.dataset.openProfile, 'details');
  }
}

// --- Encounter Add / Edit Modal ---
export function closePjEncounterModal() {
  stopPjVoice();
  ModalStack.close('pjEncounterModalOverlay');
  editingEncounterId = null;
  editingEncounterDay = null;
}

export function openAddPjEncounter(presetPersonOrDate = null, encIdOrDate = null) {
  // Supports both (dateStr, encId) and (personIdOrObj, dateStr) call patterns cleanly.
  let presetPerson = null, dateStr = state.selectedDateStr || getTodayStr(), editId = null;
  if (typeof presetPersonOrDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(presetPersonOrDate)) {
    dateStr = presetPersonOrDate;
    editId = typeof encIdOrDate === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(encIdOrDate) ? encIdOrDate : null;
  } else if (presetPersonOrDate) {
    presetPerson = presetPersonOrDate;
    if (typeof encIdOrDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(encIdOrDate)) dateStr = encIdOrDate;
  }
  if (encIdOrDate && typeof encIdOrDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(encIdOrDate) && typeof presetPersonOrDate === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(presetPersonOrDate)) {
    // Check if openEditPjEncounter(encId, encDate) style was intended
    const hit = getPjDayData(encIdOrDate)?.encounters?.find((x) => x.id === presetPersonOrDate);
    if (hit) { editId = hit.id; dateStr = encIdOrDate; presetPerson = null; }
  }

  editingEncounterId = editId;
  editingEncounterDay = dateStr;
  const e = (editId ? getPjDayData(dateStr)?.encounters?.find((x) => x.id === editId) : null) || {};
  const titleEl = document.getElementById('pjEncounterModalTitle');
  if (titleEl) titleEl.textContent = editId ? '\u270e Edit Person / Interaction' : '\ud83d\udc64 Log Person / Interaction';

  const allPeople = getPjPeopleRegistry().slice().sort((a, b) => pjCanonicalName(a, a.personId).localeCompare(pjCanonicalName(b, b.personId)));
  let prefillPid = e.personId || '', prefillName = e.name || '';
  if (!prefillPid && presetPerson) {
    if (typeof presetPerson === 'object') { prefillPid = presetPerson.personId || ''; prefillName = presetPerson.name || ''; }
    else {
      prefillPid = presetPerson;
      prefillName = allPeople.find((x) => x.personId === presetPerson || normalizePjName(x.name) === normalizePjName(presetPerson))?.name || '';
    }
  }

  const body = document.getElementById('pjEncounterModalBody');
  if (!body) return;
  const knownNames = allPeople.map((p) => p.name).filter(Boolean);
  body.innerHTML = `
    <div class="pj-quick-grid">
      <div class="pj-form-group">
        <label>&#128100; Select Person or Type Name *</label>
        <select id="pjEncPersonSelect" style="width:100%;padding:7px 10px;border-radius:var(--r-md);border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:var(--fs-xs);margin-bottom:6px;">
          <option value="">-- Choose Existing Contact (or type below) --</option>
          ${allPeople.map((p) => {
            const sel = (prefillPid && p.personId === prefillPid) || (!prefillPid && prefillName && normalizePjName(p.name) === normalizePjName(prefillName));
            return `<option value="${escapeAttr(p.personId)}" ${sel ? 'selected' : ''}>${escapeHtml(pjCanonicalName(p, p.personId))}</option>`;
          }).join('')}
        </select>
        <div class="pj-voice-field"><input type="text" id="pjEncQuickName" list="pjKnownNamesList" placeholder="Full name or clue" value="${escapeAttr(prefillName)}" maxlength="80" autocomplete="off"><button type="button" class="pj-voice-btn" data-voice-target="pjEncQuickName" title="Dictate">&#127908;</button></div>
        <div style="font-size:var(--fs-2xs);color:var(--accent);font-weight:600;margin-top:4px;" id="pjKnownHint"></div>
        <label style="display:inline-flex;align-items:center;gap:6px;margin-top:6px;font-size:var(--fs-xs);cursor:pointer;"><input type="checkbox" id="pjEncSaveAsContact" ${!e.id ? 'checked' : ''}><span>Save or update contact card in Directory</span></label>
      </div>
      <div class="pj-form-group">
        <label>&#128197; Interaction Date *</label>
        <div style="display:flex;gap:6px;"><input type="date" id="pjEncDate" value="${escapeAttr(dateStr)}" style="flex:1;"><button type="button" class="btn-secondary" id="btnEncSetToday" style="padding:4px 10px;font-size:var(--fs-xs);">Today</button></div>
      </div>
      <div class="pj-form-group pj-quick-memory">
        <label>&#129504; Quick memory <span style="font-weight:500;color:var(--text-secondary);">(optional)</span></label>
        <div class="pj-voice-field"><textarea id="pjEncQuickMemory" placeholder="Topics, places, appearance or what you want to recall..." maxlength="1000">${escapeHtml(e.summary || e.notes || '')}</textarea><button type="button" class="pj-voice-btn" data-voice-target="pjEncQuickMemory" title="Dictate">&#127908;</button></div>
      </div>
    </div>
    <datalist id="pjKnownNamesList">${knownNames.map((n) => `<option value="${escapeAttr(n)}"></option>`).join('')}</datalist>
    <datalist id="pjRelationsList">${PJ_RELATION_OPTIONS.map((r) => `<option value="${escapeAttr(r)}"></option>`).join('')}</datalist>
    <datalist id="pjDemeanorsList">${PJ_DEMEANOR_OPTIONS.map((dm) => `<option value="${escapeAttr(dm)}"></option>`).join('')}</datalist>
    <details class="form-section"><summary class="form-section-header">&#128100; Contact & Tags</summary><div class="form-section-body" style="padding:12px;display:flex;flex-direction:column;gap:8px;">
      <div class="pj-form-group"><label>Phone numbers</label><div class="pj-multi-list" id="pjPhonesList">${renderMultiInputList(listPhones(e), 'pj-phone-input', '+1 555 1234', 'phone')}</div><button type="button" class="pj-multi-add" id="btnAddPjPhone">+ Add phone</button></div>
      <div class="pj-form-group"><label>Email addresses</label><div class="pj-multi-list" id="pjEmailsList">${renderMultiInputList(listEmails(e), 'pj-email-input', 'name@example.com', 'email')}</div><button type="button" class="pj-multi-add" id="btnAddPjEmail">+ Add email</button></div>
      <div class="pj-form-group"><label>Tags</label><div class="pj-tag-picker" id="pjTagPicker">${renderTagPickerHtml(new Set(Array.isArray(e.tags) ? e.tags : []), 'pjNewCustomTagInput', 'btnAddNewCustomTag')}</div></div>
    </div></details>
    <details class="form-section"><summary class="form-section-header">&#128106; Personal Details (optional)</summary><div class="form-section-body" style="padding:12px;display:flex;flex-direction:column;gap:8px;">
      <div class="pj-form-row"><div class="pj-form-group"><label>Nickname</label><input type="text" id="pjEncNickname" value="${escapeAttr(e.nickname || '')}"></div><div class="pj-form-group"><label>Relation</label><input type="text" id="pjEncRelation" list="pjRelationsList" value="${escapeAttr(e.relation || '')}"></div></div>
      <div class="pj-form-row"><div class="pj-form-group"><label>Birthday</label><input type="text" id="pjEncBirthday" placeholder="e.g. 12 Mar or 1995-03-12" value="${escapeAttr(e.birthday || '')}"></div><div class="pj-form-group"><label>Native Place</label><input type="text" id="pjEncNativePlace" value="${escapeAttr(e.nativePlace || '')}"></div></div>
      <div class="pj-form-group"><label>Home Address</label><input type="text" id="pjEncHomeAddress" value="${escapeAttr(e.homeAddress || '')}"></div>
    </div></details>
    <details class="form-section"><summary class="form-section-header">&#128173; Impression & Interaction Details</summary><div class="form-section-body" style="padding:12px;display:flex;flex-direction:column;gap:8px;">
      <div class="pj-form-row"><div class="pj-form-group"><label>Demeanor</label><input type="text" id="pjEncDemeanor" list="pjDemeanorsList" value="${escapeAttr(e.demeanor || '')}"></div><div class="pj-form-group"><label>Time of day</label><input type="text" id="pjEncTimeOfDay" value="${escapeAttr(e.timeOfDay || '')}"></div></div>
      <div class="pj-form-row"><div class="pj-form-group"><label>Venue</label><input type="text" id="pjEncVenue" value="${escapeAttr(e.venue || '')}"></div><div class="pj-form-group"><label>City / Area</label><input type="text" id="pjEncCity" value="${escapeAttr(e.city || '')}"></div></div>
      <div class="pj-form-group"><label>Topics Discussed</label><div class="pj-voice-field"><textarea id="pjEncTopics">${escapeHtml(e.topics || '')}</textarea><button type="button" class="pj-voice-btn" data-voice-target="pjEncTopics" title="Dictate">&#127908;</button></div></div>
      <div class="pj-form-group"><label>Gifts / Items exchanged</label><input type="text" id="pjEncGifts" value="${escapeAttr(e.gifts || '')}"></div>
    </div></details>
    <details class="form-section"><summary class="form-section-header">&#9200; Follow-up & Extra Notes</summary><div class="form-section-body" style="padding:12px;display:flex;flex-direction:column;gap:8px;">
      <div class="pj-form-row"><div class="pj-form-group"><label>Follow-up Date</label><input type="date" id="pjEncFollowUp" value="${escapeAttr(e.followUp || '')}"></div><div class="pj-form-group"><label>Follow-up Action</label><input type="text" id="pjEncFollowUpAction" value="${escapeAttr(e.followUpAction || '')}"></div></div>
      <div class="pj-form-group"><label>Additional Notes</label><div class="pj-voice-field"><textarea id="pjEncNotes">${escapeHtml(e.notes || '')}</textarea><button type="button" class="pj-voice-btn" data-voice-target="pjEncNotes" title="Dictate">&#127908;</button></div></div>
    </div></details>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;">
      <button type="button" class="btn-secondary" id="btnCancelPjEncounter">Cancel</button>
      <button type="button" class="btn-primary" id="btnSavePjEncounter">${editId ? 'Update Encounter' : 'Save Encounter'}</button>
    </div>`;

  ModalStack.open('pjEncounterModalOverlay', closePjEncounterModal);
  document.getElementById('btnCancelPjEncounter')?.addEventListener('click', closePjEncounterModal);
  document.getElementById('btnSavePjEncounter')?.addEventListener('click', savePjEncounter);
  document.getElementById('btnEncSetToday')?.addEventListener('click', () => { const d = document.getElementById('pjEncDate'); if (d) d.value = getTodayStr(); });

  bindMultiAndTagEvents(body, { pickerId: 'pjTagPicker', customInputId: 'pjNewCustomTagInput', addBtnId: 'btnAddNewCustomTag', phoneListId: 'pjPhonesList', addPhoneBtnId: 'btnAddPjPhone', phoneCls: 'pj-phone-input', emailListId: 'pjEmailsList', addEmailBtnId: 'btnAddPjEmail', emailCls: 'pj-email-input' });

  document.getElementById('pjEncPersonSelect')?.addEventListener('change', (ev) => {
    const p = getPjPeopleRegistry().find((x) => x.personId === ev.target.value);
    if (!p) return;
    const nInp = document.getElementById('pjEncQuickName'); if (nInp) nInp.value = pjCanonicalName(p, p.personId);
    const hint = document.getElementById('pjKnownHint'); if (hint) hint.textContent = `\u2713 Selected contact (${pjCanonicalName(p, p.personId)})`;
    const setIf = (id, v) => { const f = document.getElementById(id); if (f && !f.value && v) f.value = v; };
    setIf('pjEncNickname', p.profile?.nickname);
    setIf('pjEncRelation', p.profile?.relation);
    setIf('pjEncBirthday', p.profile?.birthday);
    if (p.phones?.length) { const l = document.getElementById('pjPhonesList'); if (l && !Array.from(l.querySelectorAll('.pj-phone-input')).some((i) => i.value.trim())) l.innerHTML = renderMultiInputList(p.phones, 'pj-phone-input', '+1 555 1234', 'phone'); }
    if (p.emails?.length) { const l = document.getElementById('pjEmailsList'); if (l && !Array.from(l.querySelectorAll('.pj-email-input')).some((i) => i.value.trim())) l.innerHTML = renderMultiInputList(p.emails, 'pj-email-input', 'name@example.com', 'email'); }
  });
  document.getElementById('pjEncQuickName')?.addEventListener('input', (ev) => {
    const k = findKnownPerson(ev.target.value.trim());
    const hint = document.getElementById('pjKnownHint');
    if (hint) hint.textContent = k ? `\u2713 Known contact (${pjCanonicalName(k, k.personId)})` : '';
    const sel = document.getElementById('pjEncPersonSelect');
    if (k && sel && sel.value !== k.personId) sel.value = k.personId;
  });
  setTimeout(() => document.getElementById('pjEncQuickName')?.focus(), 50);
}

function savePjEncounter() {
  const val = (id) => (document.getElementById(id)?.value || '').trim();
  const name = val('pjEncQuickName');
  if (!name) return alert('Please enter a person name.');
  const targetDay = val('pjEncDate') || editingEncounterDay || getTodayStr();
  const selPid = val('pjEncPersonSelect');
  const existing = (selPid ? getPjPeopleRegistry().find((x) => x.personId === selPid) : null) || findKnownPerson(name);
  const personId = existing?.personId || normalizePjName(name) || genPjId('p_');
  const phones = uniq(Array.from(document.querySelectorAll('#pjPhonesList .pj-phone-input')).map((i) => i.value.trim()));
  const emails = uniq(Array.from(document.querySelectorAll('#pjEmailsList .pj-email-input')).map((i) => i.value.trim()));
  const tags = Array.from(document.querySelectorAll('#pjTagPicker input:checked')).map((i) => i.value);
  const saveAsContact = !!document.getElementById('pjEncSaveAsContact')?.checked;

  pushUndo(editingEncounterId ? `Edit encounter ${name}` : `Log encounter ${name}`);
  const payload = {
    personId, name, phones, emails, tags,
    summary: val('pjEncQuickMemory'), notes: val('pjEncNotes') || val('pjEncQuickMemory'),
    nickname: val('pjEncNickname'), relation: val('pjEncRelation'), birthday: val('pjEncBirthday'),
    nativePlace: val('pjEncNativePlace'), homeAddress: val('pjEncHomeAddress'), demeanor: val('pjEncDemeanor'),
    timeOfDay: val('pjEncTimeOfDay'), venue: val('pjEncVenue'), city: val('pjEncCity'),
    topics: val('pjEncTopics'), gifts: val('pjEncGifts'),
    followUp: val('pjEncFollowUp'), followUpAction: val('pjEncFollowUpAction'),
    updatedAt: Date.now()
  };

  if (saveAsContact) {
    const contacts = loadPjContacts();
    let c = contacts.find((x) => x.personId === personId);
    if (!c) { contacts.push({ personId, name, phones, emails, tags, relation: payload.relation, birthday: payload.birthday, nickname: payload.nickname, isContact: true, source: 'encounter' }); }
    else { c.name = name; c.phones = uniq([...listPhones(c), ...phones]); c.emails = uniq([...listEmails(c), ...emails]); c.tags = uniq([...(c.tags || []), ...tags]); }
    savePjContacts(contacts);
  }

  const origDay = editingEncounterDay;
  if (editingEncounterId && origDay && origDay !== targetDay) {
    const oldData = getPjDayData(origDay);
    if (oldData?.encounters) {
      oldData.encounters = oldData.encounters.filter((x) => x.id !== editingEncounterId);
      savePjDayData(origDay, oldData);
    }
  }
  const dayData = getPjDayData(targetDay) || { encounters: [] };
  if (!Array.isArray(dayData.encounters)) dayData.encounters = [];
  if (editingEncounterId) {
    const idx = dayData.encounters.findIndex((x) => x.id === editingEncounterId);
    if (idx !== -1) dayData.encounters[idx] = { ...dayData.encounters[idx], ...payload };
    else dayData.encounters.push({ id: editingEncounterId, createdAt: Date.now(), ...payload });
  } else {
    dayData.encounters.push({ id: genPjId('e_'), createdAt: Date.now(), ...payload });
  }
  savePjDayData(targetDay, dayData);
  const wasEdit = !!editingEncounterId;
  closePjEncounterModal();
  pjNotifyMutated([targetDay, origDay, payload.followUp]);
  showToast(wasEdit ? 'Encounter updated' : 'Encounter logged');
}

function deletePjEncounter(encId, dateStr) {
  const ds = dateStr || state.selectedDateStr || getTodayStr();
  const data = getPjDayData(ds);
  const enc = data?.encounters?.find((e) => e.id === encId);
  if (!enc || !confirm(`Delete encounter for "${enc.name || 'this person'}"?`)) return;
  pushUndo('Delete encounter');
  data.encounters = data.encounters.filter((e) => e.id !== encId);
  savePjDayData(ds, data);
  appStorage.removeItem(`int_${encId}`);
  recordLocalDeletedKey(`int_${encId}`, Date.now());
  expandedEncounters.delete(encId);
  pjNotifyMutated([ds, enc.followUp]);
  if (document.getElementById('pjProfileModal')?.classList.contains('active')) openPjProfile(enc.personId || normalizePjName(enc.name), 'history');
  showToast('Encounter deleted');
}

// --- Add Contact Modal ---
export function closePjContactModal() {
  ModalStack.close('pjContactModalOverlay');
}

export function openAddPjContact(prefill = null) {
  const body = document.getElementById('pjContactModalBody');
  if (!body) return;
  const initTags = new Set(Array.isArray(prefill?.tags) ? prefill.tags : []);
  body.innerHTML = `
    <div class="pj-form-grid">
      <div class="pj-form-field full"><label>Full Name *</label><input type="text" id="pjcName" placeholder="e.g. Ravi Kumar" value="${escapeAttr(prefill?.name || '')}" autocomplete="off"><div id="pjcNameError" style="display:none;color:var(--danger);font-size:var(--fs-2xs);margin-top:3px;">Please enter a name.</div></div>
      <div class="pj-form-field"><label>Nickname</label><input type="text" id="pjcNickname"></div>
      <div class="pj-form-field"><label>Relation</label><input type="text" id="pjcRelation" list="pjRelationsList" placeholder="Friend, Colleague..."></div>
      <div class="pj-form-field"><label>Birthday</label><input type="date" id="pjcBirthday"></div>
      <div class="pj-form-field"><label>Keep-in-Touch (Days)</label><input type="number" id="pjcFreq" min="0" max="365" value="60"></div>
      <div class="pj-form-field"><label>Organization</label><input type="text" id="pjcOrg"></div>
      <div class="pj-form-field"><label>Role</label><input type="text" id="pjcRole"></div>
      <div class="pj-form-field"><label>Priority</label><select id="pjcPriority"><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></select></div>
      <div class="pj-form-field" style="justify-content:flex-end;"><label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="pjcFavorite"><span>&#9733; Favorite</span></label></div>
      <div class="pj-form-field full"><label>Phone Numbers</label><div id="pjcPhonesList" class="pj-multi-list">${renderMultiInputList([], 'pjc-phone-input', '+1 555 1234', 'phone')}</div><button type="button" class="pj-multi-add" id="btnAddPjcPhone">+ Add Phone</button></div>
      <div class="pj-form-field full"><label>Email Addresses</label><div id="pjcEmailsList" class="pj-multi-list">${renderMultiInputList([], 'pjc-email-input', 'name@example.com', 'email')}</div><button type="button" class="pj-multi-add" id="btnAddPjcEmail">+ Add Email</button></div>
      <div class="pj-form-field full"><label>Tags</label><div class="pj-tag-picker" id="pjcTagPicker">${renderTagPickerHtml(initTags, 'pjcNewCustomTagInput', 'btnAddNewCustomTagPjc')}</div></div>
      <div class="pj-form-field full"><label>Private Notes</label><textarea id="pjcNotes" rows="2"></textarea></div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;"><button type="button" class="btn-secondary" id="btnCancelPjc">Cancel</button><button type="button" class="btn-primary" id="btnSavePjc">&#128190; Save Contact</button></div>`;
  ModalStack.open('pjContactModalOverlay', closePjContactModal);
  document.getElementById('btnCancelPjc')?.addEventListener('click', closePjContactModal);
  document.getElementById('btnSavePjc')?.addEventListener('click', savePjContact);
  bindMultiAndTagEvents(body, { pickerId: 'pjcTagPicker', customInputId: 'pjcNewCustomTagInput', addBtnId: 'btnAddNewCustomTagPjc', phoneListId: 'pjcPhonesList', addPhoneBtnId: 'btnAddPjcPhone', phoneCls: 'pjc-phone-input', emailListId: 'pjcEmailsList', addEmailBtnId: 'btnAddPjcEmail', emailCls: 'pjc-email-input' });
  setTimeout(() => document.getElementById('pjcName')?.focus(), 50);
}

function savePjContact() {
  const g = (id) => (document.getElementById(id)?.value || '').trim();
  const name = g('pjcName');
  const err = document.getElementById('pjcNameError');
  if (!name) { if (err) err.style.display = 'block'; document.getElementById('pjcName')?.focus(); return; }
  if (err) err.style.display = 'none';
  const pid = genPjId('c_');
  const phones = uniq(Array.from(document.querySelectorAll('#pjcPhonesList .pjc-phone-input')).map((i) => i.value.trim()));
  const emails = uniq(Array.from(document.querySelectorAll('#pjcEmailsList .pjc-email-input')).map((i) => i.value.trim()));
  const tags = Array.from(document.querySelectorAll('#pjcTagPicker input:checked')).map((i) => i.value);
  pushUndo(`Add contact ${name}`);
  const contacts = loadPjContacts();
  contacts.push({ personId: pid, id: pid, name, nickname: g('pjcNickname'), phones, emails, relation: g('pjcRelation'), tags, birthday: g('pjcBirthday'), organization: g('pjcOrg'), role: g('pjcRole'), notes: g('pjcNotes'), isContact: true, source: 'manual' });
  savePjContacts(contacts);
  Object.assign(pjProfile(pid), { displayName: name, nickname: g('pjcNickname'), relation: g('pjcRelation'), birthday: g('pjcBirthday'), contactFrequencyDays: Math.max(0, parseInt(g('pjcFreq'), 10) || 60), priority: g('pjcPriority') || 'normal', favorite: !!document.getElementById('pjcFavorite')?.checked, notes: g('pjcNotes'), tags });
  savePjMeta();
  closePjContactModal();
  pjNotifyMutated();
  showToast('Contact saved');
}

function deletePjContact(pid, { removeContactOnly = false, deleteHistory = false, skipConfirm = false } = {}) {
  const reg = getPjPeopleRegistry().find((p) => p.personId === pid);
  const label = reg?.name || pid;
  if (!skipConfirm && !confirm(removeContactOnly ? `Remove saved contact card for "${label}" (keep calendar encounters)?` : `Delete "${label}"${deleteHistory ? ' and all encounters' : ''}?`)) return;
  pushUndo(`Delete ${label}`);
  if (removeContactOnly || !deleteHistory) {
    savePjContacts(loadPjContacts().filter((c) => c.personId !== pid && normalizePjName(c.name) !== normalizePjName(label)));
    appStorage.removeItem(`ctc_${pid}`);
    recordLocalDeletedKey(`ctc_${pid}`, Date.now());
  }
  if (deleteHistory || !removeContactOnly) {
    if (!removeContactOnly) {
      pjMeta.deletedPersonIds[pid] = Date.now();
      savePjMeta();
    }
    if (deleteHistory) {
      listAllPjDays().forEach((ds) => {
        const d = getPjDayData(ds);
        if (d?.encounters?.some((e) => (e.personId || normalizePjName(e.name)) === pid)) {
          d.encounters.filter((e) => (e.personId || normalizePjName(e.name)) === pid).forEach((e) => { appStorage.removeItem(`int_${e.id}`); recordLocalDeletedKey(`int_${e.id}`, Date.now()); });
          d.encounters = d.encounters.filter((e) => (e.personId || normalizePjName(e.name)) !== pid);
          savePjDayData(ds, d);
        }
      });
    }
  }
  if (selectedPersonId === pid) selectedPersonId = null;
  pjNotifyMutated();
  showToast(removeContactOnly ? 'Contact card removed' : 'Person deleted');
}

// --- Deduplication & DSU Merge ---
export function findPjDuplicates(criteria = pjMeta.dupCriteria) {
  const c = { ...DEFAULT_DUP_CRITERIA, ...(criteria || {}) };
  const all = getPjPeopleRegistry();
  const pairs = [], seen = new Set();
  const toksOf = (n) => normalizePjName(n).split(' ').filter((w) => w.length > 1);

  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const p1 = all[i], p2 = all[j];
      const key = p1.personId < p2.personId ? `${p1.personId}||${p2.personId}` : `${p2.personId}||${p1.personId}`;
      if (seen.has(key)) continue;

      const ph1 = p1.phones.map(normPhone).filter(Boolean), ph2 = new Set(p2.phones.map(normPhone).filter(Boolean));
      const matchedPhone = ph1.find((x) => ph2.has(x)) || '';
      const em1 = p1.emails.map(normEmail).filter(Boolean), em2 = new Set(p2.emails.map(normEmail).filter(Boolean));
      const matchedEmail = em1.find((x) => em2.has(x)) || '';
      const n1 = normalizePjName(p1.name), n2 = normalizePjName(p2.name);
      const isExactName = !!(n1 && n1 === n2);
      const t1 = toksOf(p1.name), t2 = toksOf(p2.name);
      const isSimilarName = !isExactName && t1.length > 0 && t2.length > 0 && (t1.every((w) => t2.includes(w)) || t2.every((w) => t1.includes(w)));
      const oneNoPhone = !ph1.length || !ph2.size;

      const checks = [
        c.phone ? !!matchedPhone : null,
        c.email ? !!matchedEmail : null,
        c.nameExact ? isExactName : null,
        c.nameNoPhone ? (isExactName && oneNoPhone) : null,
        c.similarNoPhone ? (isSimilarName && oneNoPhone) : null,
        c.nameSimilar ? isSimilarName : null
      ].filter((v) => v !== null);
      if (!checks.length) continue;
      const hit = c.matchMode === 'all' ? checks.every(Boolean) : checks.some(Boolean);
      if (!hit) continue;

      seen.add(key);
      const reasons = [];
      if (c.phone && matchedPhone) reasons.push(`Same phone (${matchedPhone})`);
      if (c.email && matchedEmail) reasons.push(`Same email (${matchedEmail})`);
      if (c.nameNoPhone && isExactName && oneNoPhone) reasons.push(`Same name, missing phone ("${p1.name}")`);
      else if (c.nameExact && isExactName) reasons.push(`Exact name ("${p1.name}")`);
      if (c.similarNoPhone && isSimilarName && oneNoPhone) reasons.push(`Similar name, missing phone`);
      else if (c.nameSimilar && isSimilarName) reasons.push(`Similar name`);

      const s1 = p1.encounters.length * 3 + (p1.isContact ? 4 : 0) + p1.phones.length + p1.emails.length;
      const s2 = p2.encounters.length * 3 + (p2.isContact ? 4 : 0) + p2.phones.length + p2.emails.length;
      pairs.push({
        p1: s1 >= s2 ? p1 : p2, p2: s1 >= s2 ? p2 : p1,
        reason: reasons.join(' \u00b7 ') || 'Matches criteria',
        matchType: matchedPhone ? 'phone' : (matchedEmail ? 'email' : (isExactName ? 'name_exact' : 'name_similar')),
        confidence: (matchedPhone || matchedEmail || isExactName) ? 'high' : 'medium'
      });
    }
  }
  return pairs;
}

function mergePjPeople(primaryPid, secondaryPid, chosenName = '', { skipConfirm = false } = {}) {
  if (!primaryPid || !secondaryPid || primaryPid === secondaryPid) return alert('Choose two different people.');
  const all = getPjPeopleRegistry(), p1 = all.find((x) => x.personId === primaryPid), p2 = all.find((x) => x.personId === secondaryPid);
  if (!p1 || !p2) return;
  const targetName = (chosenName || p1.name || p2.name).trim();
  if (!skipConfirm && !confirm(`Merge "${p2.name}" into "${targetName}"?`)) return;
  pushUndo(`Merge "${p2.name}" into "${targetName}"`);

  const combinedPhones = uniq([...p1.phones, ...p2.phones]);
  const combinedEmails = uniq([...p1.emails, ...p2.emails]);
  const combinedTags = uniq([...p1.tags, ...p2.tags]);

  const contacts = loadPjContacts().filter((c) => c.personId !== secondaryPid && normalizePjName(c.name) !== normalizePjName(p2.name));
  let targetContact = contacts.find((c) => c.personId === primaryPid);
  if (!targetContact && (p1.isContact || p2.isContact)) {
    contacts.push({ personId: primaryPid, id: primaryPid, name: targetName, phones: combinedPhones, emails: combinedEmails, tags: combinedTags, isContact: true, source: p1.source || p2.source || 'merged' });
  } else if (targetContact) {
    Object.assign(targetContact, { name: targetName, phones: combinedPhones, emails: combinedEmails, tags: combinedTags, isContact: true });
  }
  savePjContacts(contacts);
  appStorage.removeItem(`ctc_${secondaryPid}`);
  recordLocalDeletedKey(`ctc_${secondaryPid}`, Date.now());

  listAllPjDays().forEach((ds) => {
    const d = getPjDayData(ds);
    let mod = false;
    (d?.encounters || []).forEach((e) => {
      if ((e.personId || normalizePjName(e.name)) === secondaryPid) { e.personId = primaryPid; e.name = targetName; mod = true; }
    });
    if (mod) savePjDayData(ds, d);
  });

  pjMeta.mergedPersonIds[secondaryPid] = { targetPid: primaryPid, targetName, ts: Date.now() };
  Object.assign(pjProfile(primaryPid), { displayName: targetName, tags: combinedTags });
  savePjMeta();
  pjNotifyMutated();
  if (document.getElementById('pjMergeModalOverlay')?.classList.contains('active')) renderPjMergeModal();
  showToast(`Merged "${p2.name}" into "${targetName}"`);
}

function mergeAllPjDuplicates() {
  const dups = findPjDuplicates();
  if (!dups.length) return showToast('No duplicates to merge');
  if (!confirm(`Merge all ${dups.length} detected duplicate pair(s) into unified profiles?`)) return;
  pushUndo(`Merge ${dups.length} duplicates`);

  const parent = new Map();
  const findR = (x) => { if (!parent.has(x)) parent.set(x, x); return parent.get(x) === x ? x : parent.set(x, findR(parent.get(x))).get(x); };
  dups.forEach((d) => { const a = findR(d.p1.personId), b = findR(d.p2.personId); if (a !== b) parent.set(a, b); });

  const reg = new Map(getPjPeopleRegistry().map((p) => [p.personId, p]));
  const clusters = new Map();
  dups.flatMap((d) => [d.p1.personId, d.p2.personId]).filter((v, i, a) => a.indexOf(v) === i).forEach((pid) => {
    const r = findR(pid);
    if (!clusters.has(r)) clusters.set(r, []);
    if (reg.has(pid)) clusters.get(r).push(reg.get(pid));
  });

  const redirect = new Map();
  let contacts = loadPjContacts();
  clusters.forEach((members) => {
    if (members.length <= 1) return;
    members.sort((a, b) => (b.encounters.length * 3 + (b.isContact ? 4 : 0) + b.phones.length) - (a.encounters.length * 3 + (a.isContact ? 4 : 0) + a.phones.length) || b.name.length - a.name.length);
    const pri = members[0], targetPid = pri.personId;
    const phones = uniq(members.flatMap((m) => m.phones)), emails = uniq(members.flatMap((m) => m.emails)), tags = uniq(members.flatMap((m) => m.tags));
    const isContact = members.some((m) => m.isContact);
    members.slice(1).forEach((sec) => {
      redirect.set(sec.personId, { targetPid, targetName: pri.name });
      pjMeta.mergedPersonIds[sec.personId] = { targetPid, targetName: pri.name, ts: Date.now() };
      appStorage.removeItem(`ctc_${sec.personId}`);
      recordLocalDeletedKey(`ctc_${sec.personId}`, Date.now());
    });
    contacts = contacts.filter((c) => !redirect.has(c.personId));
    let ex = contacts.find((c) => c.personId === targetPid);
    if (!ex && isContact) contacts.push({ personId: targetPid, id: targetPid, name: pri.name, phones, emails, tags, isContact: true, source: pri.source || 'csv' });
    else if (ex) Object.assign(ex, { name: pri.name, phones, emails, tags, isContact: true });
  });
  savePjContacts(contacts);
  listAllPjDays().forEach((ds) => {
    const d = getPjDayData(ds);
    let mod = false;
    (d?.encounters || []).forEach((e) => {
      const r = redirect.get(e.personId || normalizePjName(e.name));
      if (r) { e.personId = r.targetPid; e.name = r.targetName; mod = true; }
    });
    if (mod) savePjDayData(ds, d);
  });
  savePjMeta();
  pjNotifyMutated();
  if (document.getElementById('pjMergeModalOverlay')?.classList.contains('active')) renderPjMergeModal();
  showToast(`Merged ${redirect.size} duplicate record(s)`);
}

export function closePjMergeModal() {
  ModalStack.close('pjMergeModalOverlay');
  pjMergePreset = null;
}

export function openPjMergeModal(p1 = null, p2 = null) {
  pjMergePreset = { p1, p2 };
  ModalStack.open('pjMergeModalOverlay', closePjMergeModal);
  renderPjMergeModal();
}

function renderPjMergeModal() {
  const body = document.getElementById('pjMergeModalBody');
  if (!body) return;
  const c = pjMeta.dupCriteria || DEFAULT_DUP_CRITERIA;
  const dups = findPjDuplicates(c);
  const all = getPjPeopleRegistry().slice().sort((a, b) => a.name.localeCompare(b.name));
  const pill = (id, chk, label) => `<label class="pj-dup-check-pill ${chk ? 'active' : ''}"><input type="checkbox" id="${id}" ${chk ? 'checked' : ''}><span>${label}</span></label>`;

  body.innerHTML = `
    <div class="pj-dup-criteria-card">
      <div class="pj-dup-criteria-title"><span>&#9881; Duplicate Detection Criteria</span>
        <div class="pj-dup-mode-toggle"><label class="pj-dup-radio-label"><input type="radio" name="pjDupMatchMode" value="any" ${c.matchMode !== 'all' ? 'checked' : ''}> Match Any (OR)</label><label class="pj-dup-radio-label"><input type="radio" name="pjDupMatchMode" value="all" ${c.matchMode === 'all' ? 'checked' : ''}> Match All (AND)</label></div>
      </div>
      <div class="pj-dup-criteria-options">
        ${pill('pjCritPhone', c.phone, '&#128222; Same Phone')}
        ${pill('pjCritEmail', c.email, '&#9993; Same Email')}
        ${pill('pjCritNameExact', c.nameExact, '&#128100; Exact Name')}
        ${pill('pjCritNameNoPhone', c.nameNoPhone, '&#128241; Exact Name, One No Phone')}
        ${pill('pjCritSimilarNoPhone', c.similarNoPhone, '&#128292; Similar Name, One No Phone')}
        ${pill('pjCritNameSimilar', c.nameSimilar, '&#128101; Similar Name (All)')}
      </div>
    </div>
    ${!dups.length ? '<div class="pj-dup-summary-banner clean"><span>&#10024;</span><div><strong>No duplicates detected!</strong></div></div>' : `
      <div class="pj-dup-summary-banner"><span>&#128269;</span><div style="flex:1;"><strong>${dups.length} potential duplicate pair(s)</strong></div><button type="button" class="pj-btn-merge-all" id="btnMergeAllDuplicates">&#9889; 1-Click Merge All (${dups.length})</button></div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px;">
        ${dups.map((d, idx) => `
          <div class="pj-dup-card">
            <div class="pj-dup-badge ${d.confidence === 'high' ? 'high' : ''}">${escapeHtml(d.reason)}</div>
            <div class="pj-dup-comparison">
              <div class="pj-dup-side"><strong>${escapeHtml(d.p1.name)}</strong><div class="pj-dup-meta">${d.p1.encounters.length} met &middot; ${escapeHtml(d.p1.phones[0] || 'No phone')}</div></div>
              <div class="pj-dup-side"><strong>${escapeHtml(d.p2.name)}</strong><div class="pj-dup-meta">${d.p2.encounters.length} met &middot; ${escapeHtml(d.p2.phones[0] || 'No phone')}</div></div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;margin-top:8px;">
              <select id="pjDupSelect_${idx}" style="flex:1;padding:4px 8px;border:1px solid var(--border);border-radius:var(--r-sm);"><option value="${escapeAttr(d.p1.personId)}::${escapeAttr(d.p1.name)}">Keep: ${escapeHtml(d.p1.name)}</option><option value="${escapeAttr(d.p2.personId)}::${escapeAttr(d.p2.name)}">Keep: ${escapeHtml(d.p2.name)}</option></select>
              <button type="button" class="btn-primary btn-merge-dup-pair" data-idx="${idx}" data-p1="${escapeAttr(d.p1.personId)}" data-p2="${escapeAttr(d.p2.personId)}">Merge</button>
            </div>
          </div>`).join('')}
      </div>`}
    <div class="pj-card">
      <div class="pj-card-head">&#128256; Manual Merge</div>
      <div class="pj-form-row" style="align-items:flex-end;">
        <div class="pj-form-group"><label>Primary (Keep)</label><select id="pjManualMergeP1"><option value="">-- Choose Person A --</option>${all.map((p) => `<option value="${escapeAttr(p.personId)}" ${pjMergePreset?.p1 === p.personId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}</select></div>
        <div class="pj-form-group"><label>Secondary (Merge In)</label><select id="pjManualMergeP2"><option value="">-- Choose Person B --</option>${all.map((p) => `<option value="${escapeAttr(p.personId)}" ${pjMergePreset?.p2 === p.personId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}</select></div>
        <button type="button" class="btn-primary" id="btnExecuteManualMerge">Merge Now</button>
      </div>
    </div>`;
}

// --- People Directory & Inline Detail ---
export function closePjDirectory() {
  ModalStack.close('pjPeopleOverlay');
  selectedPersonId = null;
}

export function openPjDirectory() {
  ModalStack.open('pjPeopleOverlay', closePjDirectory);
  renderPjDirectory();
}

function renderPjDirectory() {
  const all = pjAllPeople().sort((a, b) => a.name.localeCompare(b.name));
  let filtered = all;
  if (peopleViewMode === 'contacts') filtered = filtered.filter((p) => p.isContact);
  else if (peopleViewMode === 'encounters') filtered = filtered.filter((p) => p.encounters.length > 0);
  if (peopleFilter.trim()) {
    const q = peopleFilter.trim().toLowerCase();
    filtered = filtered.filter((p) => [p.name, p.nickname, p.profile?.relation, p.organization, p.role, p.notes, p.phones.join(' '), p.emails.join(' '), p.tags.join(' ')].filter(Boolean).join(' ').toLowerCase().includes(q));
  }

  document.getElementById('pjFilterContacts')?.classList.toggle('active', peopleViewMode === 'contacts');
  document.getElementById('pjFilterEncounters')?.classList.toggle('active', peopleViewMode === 'encounters');
  const dups = findPjDuplicates();
  const dupBtn = document.getElementById('btnPjFindDuplicates');
  if (dupBtn) dupBtn.innerHTML = `&#128256; Duplicates ${dups.length ? `<span class="pj-badge warn" style="margin-left:4px;">${dups.length}</span>` : ''}`;
  const countEl = document.getElementById('pjPeopleCount');
  if (countEl) countEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'person' : 'people'}`;

  const listEl = document.getElementById('pjPeopleList');
  if (listEl) {
    listEl.innerHTML = filtered.length ? filtered.map((p) => `
      <button type="button" class="pj-dir-item ${p.personId === selectedPersonId ? 'active' : ''}" data-pid="${escapeAttr(p.personId)}">
        <div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:30px;height:30px;font-size:0.7rem;">${escapeHtml(initialsOfPj(p.name))}</div>
        <div style="flex:1;min-width:0;text-align:left;"><div style="font-size:var(--fs-xs);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</div><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${p.phones[0] ? `&#128222; ${escapeHtml(p.phones[0])} &middot; ` : ''}${p.encounters.length} met</div></div>
      </button>`).join('') : '<div style="padding:20px;text-align:center;color:var(--text-secondary);font-size:var(--fs-xs);">No matches found.</div>';
  }
  if (!filtered.some((p) => p.personId === selectedPersonId) && filtered.length) selectedPersonId = filtered[0].personId;
  renderPjPersonDetail();
}

function renderPjPersonDetail() {
  const mainEl = document.getElementById('pjPeopleMain');
  if (!mainEl) return;
  const p = selectedPersonId ? pjAllPeople().find((x) => x.personId === selectedPersonId) : null;
  if (!p) {
    mainEl.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--text-secondary);">Select a person from the list.</div>';
    return;
  }
  const encs = (p.encounters || []).slice().sort((a, b) => String(b._date).localeCompare(String(a._date)));
  const pills = [
    ...p.phones.map((ph) => `<span class="pj-contact-pill">&#128222; <a href="tel:${escapeAttr(ph)}">${escapeHtml(ph)}</a><button type="button" class="pj-contact-copy" data-copy="${escapeAttr(ph)}">&#128203;</button></span>`),
    ...p.emails.map((em) => `<span class="pj-contact-pill">&#9993; <a href="mailto:${escapeAttr(em)}">${escapeHtml(em)}</a><button type="button" class="pj-contact-copy" data-copy="${escapeAttr(em)}">&#128203;</button></span>`)
  ].join('');
  const pDups = findPjDuplicates().filter((d) => d.p1.personId === p.personId || d.p2.personId === p.personId);
  const dupBanner = pDups.length ? (() => {
    const other = pDups[0].p1.personId === p.personId ? pDups[0].p2 : pDups[0].p1;
    return `<div class="pj-profile-dup-banner"><span>&#9888;</span><div style="flex:1;"><strong>Potential duplicate:</strong> "${escapeHtml(other.name)}" (${escapeHtml(pDups[0].reason)})</div><button type="button" class="pj-toolbar-pill" style="background:var(--accent);color:#fff;" id="btnQuickMergeDup" data-p1="${escapeAttr(p.personId)}" data-p2="${escapeAttr(other.personId)}">Review & Merge</button></div>`;
  })() : '';

  mainEl.innerHTML = `
    ${dupBanner}
    <div style="display:flex;flex-direction:column;gap:12px;padding:16px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-lg);margin-bottom:16px;">
      <div style="display:flex;align-items:flex-start;gap:14px;">
        <div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:48px;height:48px;font-size:1.1rem;">${escapeHtml(initialsOfPj(p.name))}</div>
        <div style="flex:1;min-width:0;"><div style="font-size:var(--fs-lg);font-weight:700;">${escapeHtml(p.name)}</div>${p._profile.relation ? `<div style="font-size:var(--fs-xs);color:var(--text-secondary);">${escapeHtml(p._profile.relation)}</div>` : ''}<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;">${pills}</div></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;padding-top:10px;border-top:1px solid var(--border);">
        <button type="button" class="pj-toolbar-pill" id="btnEditCurrentProfile" data-pid="${escapeAttr(p.personId)}">&#9998; Edit Profile</button>
        <button type="button" class="pj-toolbar-pill" id="btnLogEncounterForPerson" data-pid="${escapeAttr(p.personId)}">&#128100; Log Interaction</button>
        <button type="button" class="pj-toolbar-pill" id="btnManualMergePerson" data-pid="${escapeAttr(p.personId)}">&#128256; Merge</button>
        ${p.isContact ? `<button type="button" class="pj-toolbar-pill pj-danger-pill" id="btnRemoveContactCard" data-pid="${escapeAttr(p.personId)}">&#128465; Remove Card</button>` : `<button type="button" class="pj-toolbar-pill" id="btnSaveAsSavedContact" data-pid="${escapeAttr(p.personId)}">+ Save Contact</button>`}
        <button type="button" class="pj-toolbar-pill pj-danger-pill" id="btnDeletePersonHistory" data-pid="${escapeAttr(p.personId)}">&#9888; Delete All</button>
      </div>
    </div>
    <div style="font-size:var(--fs-xs);font-weight:700;text-transform:uppercase;color:var(--text-secondary);margin-bottom:8px;">Interaction Timeline (${encs.length})</div>
    <div class="pj-dir-timeline">${encs.map((e) => `
      <div class="pj-dir-timeline-item">
        <div style="font-size:var(--fs-2xs);font-weight:700;color:var(--accent);margin-bottom:2px;">${getShortDate(e._date)}</div>
        <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-md);padding:8px;font-size:var(--fs-xs);">
          ${e.venue ? `<div><strong>&#127963; ${escapeHtml(e.venue)}</strong></div>` : ''}${e.summary ? `<div>${escapeHtml(e.summary)}</div>` : ''}${e.topics ? `<div class="pj-md-content">${renderMarkdown(e.topics)}</div>` : ''}
        </div>
      </div>`).join('') || '<div style="color:var(--text-secondary);font-size:var(--fs-xs);">No recorded interactions yet.</div>'}</div>`;
}

// --- Dual-Tab Person Profile Modal (Details + History + Trust 1-5) ---
export function closePjProfile() {
  ModalStack.close('pjProfileModal');
}

export function openPjProfile(pid, initialTab = 'details') {
  if (!pid) return;
  const resolved = pjResolvePid(pid);
  const all = pjAllPeople();
  const p = all.find((x) => x.personId === resolved) || all.find((x) => normalizePjName(x.name) === normalizePjName(pid));
  const body = document.getElementById('pjProfileBody');
  if (!p || !body) return;

  const pr = pjProfile(p.personId);
  const encs = (p.encounters || []).slice().sort((a, b) => String(b._date || '').localeCompare(String(a._date || '')));
  let currentTab = initialTab === 'history' ? 'history' : 'details';
  const curTags = new Set(Array.isArray(pr.tags) && pr.tags.length ? pr.tags : p.tags);
  const trustVal = Number(pr.trustLevel || 3);

  const historyHtml = encs.length ? encs.map((e) => `
    <div class="pj-dir-timeline-item" style="margin-bottom:10px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-md);padding:10px 12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;flex-wrap:wrap;gap:4px;">
        <span style="font-size:var(--fs-xs);font-weight:700;color:var(--accent);">&#128197; ${getShortDate(e._date)} ${e.venue ? `&middot; ${escapeHtml(e.venue)}` : ''}</span>
        <div style="display:flex;gap:4px;"><button type="button" class="pj-toolbar-pill" data-edit-enc="${escapeAttr(e.id)}" data-enc-date="${escapeAttr(e._date)}">&#9998; Edit</button><button type="button" class="pj-toolbar-pill pj-danger-pill" data-delete-enc="${escapeAttr(e.id)}" data-enc-date="${escapeAttr(e._date)}">&#128465;</button></div>
      </div>
      ${e.summary ? `<div style="font-size:var(--fs-xs);font-weight:600;">${escapeHtml(e.summary)}</div>` : ''}
      ${e.topics ? `<div class="pj-md-content" style="font-size:var(--fs-xs);margin-top:4px;">${renderMarkdown(e.topics)}</div>` : ''}
      ${e.followUp ? `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--border);display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;"><span style="font-size:var(--fs-2xs);font-weight:600;color:${e.followUpDone ? 'var(--success)' : 'var(--warning)'};">&#9200; Follow-up (${getShortDate(e.followUp)}): ${escapeHtml(e.followUpAction || 'Check in')}</span><div style="display:flex;gap:4px;"><button type="button" class="pj-toolbar-pill" data-toggle-enc-fu="${escapeAttr(e.id)}" data-enc-date="${escapeAttr(e._date)}">${e.followUpDone ? '&#8634; Reopen' : '&#10003; Done'}</button><button type="button" class="pj-btn-reschedule" data-reschedule-fu="${escapeAttr(p.personId)}" data-source="encounter" data-name="${escapeAttr(p.name)}" data-due="${escapeAttr(e.followUp)}" data-enc-id="${escapeAttr(e.id)}" data-enc-date="${escapeAttr(e._date)}">&#128197; Reschedule</button></div></div>` : ''}
    </div>`).join('') : `<div style="text-align:center;padding:24px;background:var(--surface-2);border:1.5px dashed var(--border);border-radius:var(--r-lg);"><div>No recorded interactions yet.</div><button type="button" class="btn-primary" id="btnPjpLogFirst" style="margin-top:8px;">+ Log First Interaction</button></div>`;

  body.innerHTML = `
    <div style="display:flex;align-items:center;gap:14px;padding:12px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-lg);margin-bottom:12px;">
      <div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:46px;height:46px;font-size:1.05rem;">${escapeHtml(initialsOfPj(p.name))}</div>
      <div style="flex:1;min-width:0;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><span style="font-size:var(--fs-md);font-weight:750;">${escapeHtml(p.name)}</span><span class="pj-badge ${p._status.cls}">${p._status.label}</span><button type="button" class="pj-star-btn ${pr.favorite ? 'active' : ''}" id="pjpHeaderFav" style="margin-left:auto;">&#9733;</button></div>
        <div style="font-size:var(--fs-2xs);color:var(--text-secondary);margin-top:2px;">${p.lastSeen ? `Last met: ${getShortDate(p.lastSeen)}` : 'Not met yet'} &middot; <strong>${encs.length}</strong> interaction(s) &middot; Health: <strong>${p._health}%</strong></div>
      </div>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;border-bottom:1px solid var(--border);padding-bottom:8px;flex-wrap:wrap;">
      <div class="pj-profile-tab-bar"><button type="button" class="pj-toolbar-pill ${currentTab === 'details' ? 'active' : ''}" id="tabPjpDetails">&#128100; Profile Details</button><button type="button" class="pj-toolbar-pill ${currentTab === 'history' ? 'active' : ''}" id="tabPjpHistory">&#128220; History (${encs.length})</button></div>
      <div style="display:flex;gap:6px;"><button type="button" class="pj-toolbar-pill" id="btnPjpMerge">&#128256; Merge</button><button type="button" class="btn-primary" id="btnPjpLogInteraction">+ Log Interaction</button></div>
    </div>
    <div id="pjpPaneDetails" style="${currentTab === 'details' ? 'display:block;' : 'display:none;'}">
      <div class="pj-form-grid">
        <div class="pj-form-field"><label>Display / Full Name *</label><input type="text" id="pjpName" value="${escapeAttr(pr.displayName || p.name)}"></div>
        <div class="pj-form-field"><label>Nickname / Alias</label><input type="text" id="pjpNickname" value="${escapeAttr(pr.nickname || p.profile?.nickname || '')}"></div>
        <div class="pj-form-field"><label>Relationship</label><input type="text" id="pjpRelation" list="pjRelationsList" value="${escapeAttr(pr.relation || p.profile?.relation || '')}"></div>
        <div class="pj-form-field"><label>Birthday</label><input type="date" id="pjpBirthday" value="${escapeAttr(pr.birthday || p.profile?.birthday || '')}"></div>
        <div class="pj-form-field"><label>Keep-in-Touch (Days)</label><input type="number" id="pjpFreq" min="0" max="365" value="${Number(pr.contactFrequencyDays || 0)}"></div>
        <div class="pj-form-field"><label>Priority & Trust (1-5)</label><div style="display:flex;gap:6px;"><select id="pjpPriority" style="flex:1;"><option value="low" ${pr.priority === 'low' ? 'selected' : ''}>Low</option><option value="normal" ${pr.priority === 'normal' || !pr.priority ? 'selected' : ''}>Normal</option><option value="high" ${pr.priority === 'high' ? 'selected' : ''}>High</option></select><select id="pjpTrust" style="width:90px;">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${trustVal === n ? 'selected' : ''}>Trust ${n}/5</option>`).join('')}</select></div></div>
        <div class="pj-form-field full"><label>Tags</label><div class="pj-tag-picker" id="pjpTagPicker">${renderTagPickerHtml(curTags, 'pjpNewCustomTagInput', 'btnAddNewCustomTagPjp')}</div></div>
        <div class="pj-form-field full"><label>Phone Numbers</label><div id="pjpPhonesList" class="pj-multi-list">${renderMultiInputList(p.phones, 'pjp-phone-input', '+1 555 1234', 'phone')}</div><button type="button" class="pj-multi-add" id="btnAddPjpPhone">+ Add Phone</button></div>
        <div class="pj-form-field full"><label>Email Addresses</label><div id="pjpEmailsList" class="pj-multi-list">${renderMultiInputList(p.emails, 'pjp-email-input', 'name@example.com', 'email')}</div><button type="button" class="pj-multi-add" id="btnAddPjpEmail">+ Add Email</button></div>
        <div class="pj-form-field full"><label>Next Action / Follow-up</label><input type="text" id="pjpNextAction" value="${escapeAttr(pr.nextAction || '')}"></div>
        <div class="pj-form-field"><label>Next Action Due Date</label><input type="date" id="pjpNextDue" value="${escapeAttr(pr.nextActionDue || '')}"></div>
        <div class="pj-form-field"><label>Next Action Status</label><select id="pjpNextStatus"><option value="open" ${pr.nextActionStatus !== 'done' ? 'selected' : ''}>Open</option><option value="done" ${pr.nextActionStatus === 'done' ? 'selected' : ''}>Completed / Done</option></select></div>
        <div class="pj-form-field full"><label>Private Notes</label><textarea id="pjpNotes" rows="3">${escapeHtml(pr.notes || '')}</textarea></div>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:14px;padding-top:10px;border-top:1px solid var(--border);flex-wrap:wrap;gap:8px;">
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${p.isContact ? `<button type="button" class="pj-toolbar-pill" id="btnPjpRemoveContact">&#128465; Remove Card</button>` : ''}
          <button type="button" class="pj-toolbar-pill pj-danger-pill" id="btnPjpDeleteAll">&#9888; Delete Person & History</button>
        </div>
        <div style="display:flex;gap:8px;"><button type="button" class="pj-toolbar-pill" id="btnPjpCancel">Cancel</button><button type="button" class="btn-primary" id="btnPjpSave">&#128190; Save Profile</button></div>
      </div>
    </div>
    <div id="pjpPaneHistory" style="${currentTab === 'history' ? 'display:block;' : 'display:none;'}">
      <div style="max-height:55vh;overflow-y:auto;">${historyHtml}</div>
      <div style="display:flex;justify-content:space-between;margin-top:12px;padding-top:8px;border-top:1px solid var(--border);"><button type="button" class="pj-toolbar-pill" id="btnPjpBackToDetails">&#128100; Edit Details</button><button type="button" class="pj-toolbar-pill" id="btnPjpCloseHistory">Close</button></div>
    </div>`;

  ModalStack.open('pjProfileModal', closePjProfile);
  const switchTab = (tab) => {
    currentTab = tab;
    document.getElementById('tabPjpDetails')?.classList.toggle('active', tab === 'details');
    document.getElementById('tabPjpHistory')?.classList.toggle('active', tab === 'history');
    const pd = document.getElementById('pjpPaneDetails'), ph = document.getElementById('pjpPaneHistory');
    if (pd) pd.style.display = tab === 'details' ? 'block' : 'none';
    if (ph) ph.style.display = tab === 'history' ? 'block' : 'none';
  };
  document.getElementById('tabPjpDetails')?.addEventListener('click', () => switchTab('details'));
  document.getElementById('tabPjpHistory')?.addEventListener('click', () => switchTab('history'));
  document.getElementById('btnPjpBackToDetails')?.addEventListener('click', () => switchTab('details'));
  document.getElementById('btnPjpCloseHistory')?.addEventListener('click', closePjProfile);
  document.getElementById('btnPjpCancel')?.addEventListener('click', closePjProfile);
  document.getElementById('btnPjpLogInteraction')?.addEventListener('click', () => openAddPjEncounter(p.personId, getTodayStr()));
  document.getElementById('btnPjpLogFirst')?.addEventListener('click', () => openAddPjEncounter(p.personId, getTodayStr()));
  document.getElementById('btnPjpMerge')?.addEventListener('click', () => openPjMergeModal(p.personId));
  document.getElementById('pjpHeaderFav')?.addEventListener('click', () => {
    pr.favorite = !pr.favorite;
    document.getElementById('pjpHeaderFav')?.classList.toggle('active', pr.favorite);
    savePjMeta();
    pjNotifyMutated();
    showToast(pr.favorite ? 'Added to favorites' : 'Removed from favorites');
  });
  document.getElementById('btnPjpRemoveContact')?.addEventListener('click', () => { deletePjContact(p.personId, { removeContactOnly: true }); closePjProfile(); });
  document.getElementById('btnPjpDeleteAll')?.addEventListener('click', () => { deletePjContact(p.personId, { deleteHistory: true }); closePjProfile(); });
  bindMultiAndTagEvents(body, { pickerId: 'pjpTagPicker', customInputId: 'pjpNewCustomTagInput', addBtnId: 'btnAddNewCustomTagPjp', phoneListId: 'pjpPhonesList', addPhoneBtnId: 'btnAddPjpPhone', phoneCls: 'pjp-phone-input', emailListId: 'pjpEmailsList', addEmailBtnId: 'btnAddPjpEmail', emailCls: 'pjp-email-input' });

  document.getElementById('pjpPaneHistory')?.addEventListener('click', (ev) => {
    const eb = ev.target.closest('[data-edit-enc]'); if (eb) return openAddPjEncounter(eb.dataset.encDate, eb.dataset.editEnc);
    const db = ev.target.closest('[data-delete-enc]'); if (db) return deletePjEncounter(db.dataset.deleteEnc, db.dataset.encDate);
    const fb = ev.target.closest('[data-toggle-enc-fu]'); if (fb) {
      const d = getPjDayData(fb.dataset.encDate);
      const item = d?.encounters?.find((x) => x.id === fb.dataset.toggleEncFu);
      if (item) { item.followUpDone = !item.followUpDone; savePjDayData(fb.dataset.encDate, d); openPjProfile(p.personId, 'history'); pjNotifyMutated([fb.dataset.encDate]); }
    }
    const rs = ev.target.closest('[data-reschedule-fu]');
    if (rs) openPjRescheduleModal({ pid: rs.dataset.rescheduleFu, source: rs.dataset.source, name: rs.dataset.name, due: rs.dataset.due, encId: rs.dataset.encId, encDate: rs.dataset.encDate });
  });

  document.getElementById('btnPjpSave')?.addEventListener('click', () => {
    const name = (document.getElementById('pjpName')?.value || '').trim();
    if (!name) return alert('Name cannot be empty.');
    const phones = uniq(Array.from(document.querySelectorAll('#pjpPhonesList .pjp-phone-input')).map((i) => i.value.trim()));
    const emails = uniq(Array.from(document.querySelectorAll('#pjpEmailsList .pjp-email-input')).map((i) => i.value.trim()));
    const tags = Array.from(document.querySelectorAll('#pjpTagPicker input:checked')).map((i) => i.value);
    pushUndo(`Edit profile ${name}`);

    const contacts = loadPjContacts();
    const c = contacts.find((x) => x.personId === p.personId);
    if (c) { Object.assign(c, { name, phones, emails, tags }); savePjContacts(contacts); }

    listAllPjDays().forEach((ds) => {
      const dd = getPjDayData(ds);
      let mod = false;
      (dd?.encounters || []).forEach((e) => { if (e.personId === p.personId) { e.name = name; mod = true; } });
      if (mod) savePjDayData(ds, dd);
    });

    Object.assign(pr, {
      displayName: name,
      nickname: (document.getElementById('pjpNickname')?.value || '').trim(),
      relation: (document.getElementById('pjpRelation')?.value || '').trim(),
      birthday: document.getElementById('pjpBirthday')?.value || '',
      contactFrequencyDays: Math.max(0, parseInt(document.getElementById('pjpFreq')?.value, 10) || 0),
      priority: document.getElementById('pjpPriority')?.value || 'normal',
      trustLevel: parseInt(document.getElementById('pjpTrust')?.value, 10) || 3,
      tags,
      nextAction: (document.getElementById('pjpNextAction')?.value || '').trim(),
      nextActionDue: document.getElementById('pjpNextDue')?.value || '',
      nextActionStatus: document.getElementById('pjpNextStatus')?.value || 'open',
      notes: (document.getElementById('pjpNotes')?.value || '').trim(),
      updatedAt: Date.now()
    });
    savePjMeta();
    closePjProfile();
    pjNotifyMutated([pr.nextActionDue]);
    showToast('Profile saved');
  });
}

// --- 9-Tab Relationship Center ---
function pjAllFollowUps() {
  const list = [];
  pjAllPeople().forEach((p) => {
    const pr = p._profile;
    if (pr.nextAction || pr.nextActionDue) {
      list.push({ source: 'profile', personId: p.personId, p, text: pr.nextAction || 'Follow-up', due: pr.nextActionDue || '', status: pr.nextActionStatus || 'open' });
    }
    (p.encounters || []).forEach((e) => {
      if (e.followUp) list.push({ source: 'encounter', personId: p.personId, p, text: e.followUpAction || 'Follow up', due: e.followUp, status: e.followUpDone ? 'done' : 'open', encounterId: e.id, encounterDate: e._date });
    });
  });
  return list.sort((a, b) => (!a.due ? 1 : (!b.due ? -1 : a.due.localeCompare(b.due))));
}

function pjUpcomingBirthdays(horizon) {
  const maxD = (horizon === 'all' || !horizon) ? 3650 : Number(horizon);
  const now = new Date(), y = now.getFullYear(), todayD = new Date(y, now.getMonth(), now.getDate());
  const out = [];
  pjAllPeople().forEach((p) => {
    const b = p._profile.birthday || p.profile?.birthday || '';
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(b) || /^(\d{1,2})-(\d{1,2})$/.exec(b);
    if (!m) return;
    const by = m.length === 4 ? +m[1] : null, bm = (m.length === 4 ? +m[2] : +m[1]) - 1, bd = m.length === 4 ? +m[3] : +m[2];
    let target = new Date(y, bm, bd);
    if (target < todayD) target = new Date(y + 1, bm, bd);
    const diff = Math.round((target - todayD) / 86400000);
    if (diff <= maxD) out.push({ p, dateStr: b, diff, nextAge: by ? target.getFullYear() - by : null });
  });
  return out.sort((a, b) => a.diff - b.diff);
}

function matchSearchTokens(p, query) {
  const tokens = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const hay = [p.name, p.nickname, p._profile.relation, p.phones.join(' '), p.emails.join(' '), p.tags.join(' '), ...(p.encounters || []).map((e) => `${e.summary || ''} ${e.notes || ''} ${e.topics || ''} ${e.venue || ''} ${e.city || ''}`)].join(' ').toLowerCase();
  const today = getTodayStr();
  return tokens.every((tok) => {
    if (tok.startsWith('tag:')) return p.tags.some((t) => t.toLowerCase().includes(tok.slice(4)));
    if (tok.startsWith('followup:')) {
      const v = tok.slice(9);
      const hasFu = !!(p._profile.nextActionDue || (p.encounters || []).some((e) => e.followUp && !e.followUpDone));
      if (v === 'due' || v === 'yes') return hasFu;
      if (v === 'overdue') return (p._profile.nextActionDue && p._profile.nextActionDue < today && p._profile.nextActionStatus !== 'done') || (p.encounters || []).some((e) => e.followUp && !e.followUpDone && e.followUp < today);
      return true;
    }
    if (tok.startsWith('met:')) {
      const v = tok.slice(4);
      if (v === 'none') return !p.encounters.length;
      if (v === 'recent') return !!p.lastSeen && pjDateDiff(p.lastSeen, today) <= 14;
      return true;
    }
    return hay.includes(tok);
  });
}

export function closePjCenter() {
  ModalStack.close('pjCenterOverlay');
}

export function openPjCenter(tab = 'dashboard') {
  pjActiveTab = tab || 'dashboard';
  ModalStack.open('pjCenterOverlay', closePjCenter);
  renderPjCenter();
}

function renderPjCenter() {
  const body = document.getElementById('pjCenterBody');
  if (!body) return;
  document.querySelectorAll('.pj-center-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === pjActiveTab));
  const people = pjAllPeople(), today = getTodayStr(), fus = pjAllFollowUps();
  const overdue = fus.filter((x) => x.status !== 'done' && x.due && x.due < today);
  const dueToday = fus.filter((x) => x.status !== 'done' && x.due === today);
  const encToday = getPjDayData(today)?.encounters || [];
  const neglected = people.filter((p) => p.encounters.length && p._status.days >= Number(pjMeta.notContactedDays || 60));
  const active = people.filter((p) => p._status.label === 'Active');

  const tabRenderers = {
    dashboard() {
      const birthdays30 = pjUpcomingBirthdays(31);
      const favs = people.filter((p) => p._profile.favorite || p._profile.priority === 'high').sort((a, b) => b._health - a._health).slice(0, 6);
      body.innerHTML = `
        <div class="pj-toolbar-row" style="justify-content:space-between;background:var(--card-bg);border:1px solid var(--border);border-radius:var(--r-lg);padding:10px 14px;margin-bottom:14px;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="pj-toolbar-pill" id="btnDashAddContact" style="background:var(--accent);color:#fff;font-weight:700;">+ Add Contact</button>
            <button type="button" class="pj-toolbar-pill" id="btnDashLogInteraction">&#128100; Log Interaction</button>
            <button type="button" class="pj-toolbar-pill" id="btnDashAddFu">&#9200; Schedule Follow-up</button>
            <button type="button" class="pj-toolbar-pill" id="btnDashAddBday">&#127874; Add Birthday</button>
          </div>
          <div style="display:flex;gap:8px;"><button type="button" class="pj-toolbar-pill" id="btnDashDirectory">&#128101; Directory</button><button type="button" class="pj-toolbar-pill" id="btnDashDuplicates">&#128256; Merge Duplicates</button></div>
        </div>
        <div class="pj-center-grid">
          <div class="pj-center-stat" data-tab="people"><div style="font-size:var(--fs-2xs);text-transform:uppercase;color:var(--text-secondary);font-weight:700;">Total People</div><div class="pj-center-stat-val">${people.length}</div></div>
          <div class="pj-center-stat" data-tab="people" data-filter="today"><div style="font-size:var(--fs-2xs);text-transform:uppercase;color:var(--text-secondary);font-weight:700;">Met Today</div><div class="pj-center-stat-val" style="color:var(--accent);">${encToday.length}</div></div>
          <div class="pj-center-stat" data-tab="followups"><div style="font-size:var(--fs-2xs);text-transform:uppercase;color:var(--text-secondary);font-weight:700;">Follow-ups Due</div><div class="pj-center-stat-val" style="color:var(--warning);">${overdue.length + dueToday.length}</div></div>
          <div class="pj-center-stat" data-tab="people" data-filter="neglected"><div style="font-size:var(--fs-2xs);text-transform:uppercase;color:var(--text-secondary);font-weight:700;">Needs Contact</div><div class="pj-center-stat-val" style="color:var(--danger);">${neglected.length}</div></div>
        </div>
        <div class="pj-two-col">
          <div class="pj-card"><div class="pj-card-head"><span>&#128197; Today's Interactions (${encToday.length})</span></div>${encToday.map((e) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(e.personId || normalizePjName(e.name))}"><div class="pj-encounter-avatar" style="width:28px;height:28px;font-size:0.65rem;">${escapeHtml(initialsOfPj(e.name))}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(e.name)}</strong><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${escapeHtml(e.summary || e.notes || 'Interaction logged today')}</div></div><span style="font-size:0.8rem;color:var(--accent);">&rarr;</span></div>`).join('') || '<div class="pj-empty-card">No interactions logged today.</div>'}</div>
          <div class="pj-card"><div class="pj-card-head"><span>&#9200; Overdue & Today Follow-ups (${overdue.length + dueToday.length})</span></div>${overdue.concat(dueToday).slice(0, 6).map((f) => `<div class="pj-center-row pj-card-interactive" data-jump-date="${escapeAttr(f.due)}"><div style="font-size:1.1rem;">${f.due < today ? '&#128680;' : '&#9200;'}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(f.p.name)}</strong> &middot; <span style="font-size:var(--fs-xs);">${escapeHtml(f.text)}</span></div><span class="pj-badge ${f.due < today ? 'bad' : 'accent'}">${f.due || 'Today'}</span></div>`).join('') || '<div class="pj-empty-card">No overdue or today follow-ups.</div>'}</div>
          <div class="pj-card"><div class="pj-card-head"><span>&#9733; Key Contacts (${favs.length})</span></div>${favs.map((p) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(p.personId)}"><div class="pj-encounter-avatar" style="width:28px;height:28px;font-size:0.65rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(p.name)}</strong> <span class="pj-badge ${p._status.cls}">${p._status.label}</span><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${p.encounters.length} encounter(s) &middot; Health: ${p._health}%</div></div><span style="color:#f59e0b;font-size:0.9rem;">&#9733;</span></div>`).join('') || '<div class="pj-empty-card">Star key people to pin them here.</div>'}</div>
          <div class="pj-card"><div class="pj-card-head"><span>&#127874; Upcoming Birthdays (30d: ${birthdays30.length})</span></div>${birthdays30.slice(0, 5).map((b) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(b.p.personId)}"><div style="font-size:1.15rem;">&#127874;</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(b.p.name)}</strong><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${escapeHtml(b.dateStr)}${b.nextAge ? ` &middot; Turning ${b.nextAge}` : ''}</div></div><span class="pj-badge accent">In ${b.diff}d</span></div>`).join('') || '<div class="pj-empty-card">No birthdays in next 30 days.</div>'}</div>
        </div>`;
      document.getElementById('btnDashAddContact')?.addEventListener('click', () => openAddPjContact());
      document.getElementById('btnDashLogInteraction')?.addEventListener('click', () => openAddPjEncounter());
      document.getElementById('btnDashAddFu')?.addEventListener('click', () => { pjShowFuForm = true; pjActiveTab = 'followups'; renderPjCenter(); });
      document.getElementById('btnDashAddBday')?.addEventListener('click', () => { pjShowBdayForm = true; pjActiveTab = 'birthdays'; renderPjCenter(); });
      document.getElementById('btnDashDirectory')?.addEventListener('click', openPjDirectory);
      document.getElementById('btnDashDuplicates')?.addEventListener('click', () => openPjMergeModal());
    },

    people() {
      let list = people;
      if (pjCenterPeopleFilter === 'favorites') list = list.filter((p) => p._profile.favorite);
      else if (pjCenterPeopleFilter === 'active') list = active;
      else if (pjCenterPeopleFilter === 'cooling') list = list.filter((p) => p._status.label === 'Cooling');
      else if (pjCenterPeopleFilter === 'neglected') list = neglected;
      else if (pjCenterPeopleFilter === 'contacts') list = list.filter((p) => p.isContact);
      else if (pjCenterPeopleFilter === 'today') list = list.filter((p) => encToday.some((e) => (e.personId || normalizePjName(e.name)) === p.personId));
      if (pjCenterPeopleSearch.trim()) {
        const q = pjCenterPeopleSearch.trim().toLowerCase();
        list = list.filter((p) => [p.name, p._profile.relation, p.phones.join(' '), p.emails.join(' '), p.tags.join(' ')].join(' ').toLowerCase().includes(q));
      }
      const sorters = {
        recent: (a, b) => (b.lastSeen || '').localeCompare(a.lastSeen || ''),
        frequency: (a, b) => b.encounters.length - a.encounters.length,
        name: (a, b) => a.name.localeCompare(b.name),
        favorite: (a, b) => (b._profile.favorite ? 1 : 0) - (a._profile.favorite ? 1 : 0) || a.name.localeCompare(b.name),
        followup: (a, b) => (a._profile.nextActionDue || '9999').localeCompare(b._profile.nextActionDue || '9999')
      };
      const sorted = list.slice().sort(sorters[pjCenterPeopleSort] || sorters.recent);
      body.innerHTML = `
        <div class="pj-toolbar-row" style="justify-content:space-between;background:var(--card-bg);border:1px solid var(--border);border-radius:var(--r-lg);padding:10px 14px;margin-bottom:10px;">
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <select id="pjCenterSort" class="pj-select"><option value="recent" ${pjCenterPeopleSort === 'recent' ? 'selected' : ''}>Recently met</option><option value="frequency" ${pjCenterPeopleSort === 'frequency' ? 'selected' : ''}>Most interactions</option><option value="followup" ${pjCenterPeopleSort === 'followup' ? 'selected' : ''}>Next follow-up</option><option value="name" ${pjCenterPeopleSort === 'name' ? 'selected' : ''}>Name A-Z</option><option value="favorite" ${pjCenterPeopleSort === 'favorite' ? 'selected' : ''}>Favorites first</option></select>
            <input type="text" id="pjCenterPeopleSearchInput" placeholder="Filter people..." value="${escapeAttr(pjCenterPeopleSearch)}" style="padding:4px 8px;border:1px solid var(--border);border-radius:var(--r-sm);font-size:var(--fs-xs);">
          </div>
          <div style="display:flex;gap:6px;"><button type="button" class="btn-primary" id="btnPeopleAdd">+ Add Contact</button><button type="button" class="pj-toolbar-pill" id="btnPeopleMergeDups">&#9851; Merge</button><button type="button" class="pj-toolbar-pill" id="btnPeopleExportCsv">&#128228; CSV</button></div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
          ${[['all', `All (${people.length})`], ['favorites', `&#9733; Favorites`], ['active', `Active (${active.length})`], ['neglected', `Neglected (${neglected.length})`], ['contacts', `Contacts`]].map(([k, lbl]) => `<button type="button" class="pj-toolbar-pill ${pjCenterPeopleFilter === k ? 'active' : ''}" data-p-filter="${k}">${lbl}</button>`).join('')}
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${sorted.map((p) => `
            <div class="pj-center-row" data-open-profile="${escapeAttr(p.personId)}">
              <button type="button" class="pj-star-btn ${p._profile.favorite ? 'active' : ''}" data-toggle-fav="${escapeAttr(p.personId)}">&#9733;</button>
              <div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:32px;height:32px;font-size:0.75rem;">${escapeHtml(initialsOfPj(p.name))}</div>
              <div style="flex:1;min-width:0;"><strong>${escapeHtml(p.name)}</strong> <span class="pj-badge ${p._status.cls}">${p._status.label}</span><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${p.phones[0] ? `&#128222; ${escapeHtml(p.phones[0])} &middot; ` : ''}${p.encounters.length} met</div></div>
              <div style="display:flex;gap:6px;"><button type="button" class="pj-toolbar-pill" data-open-history="${escapeAttr(p.personId)}">&#128220; History</button><button type="button" class="pj-toolbar-pill" data-open-encounter="${escapeAttr(p.personId)}">+ Meet</button><button type="button" class="pj-toolbar-pill pj-danger-pill" data-delete-person="${escapeAttr(p.personId)}">&#128465;</button></div>
            </div>`).join('') || '<div class="pj-empty-card">No matching people found.</div>'}
        </div>`;
      document.getElementById('pjCenterSort')?.addEventListener('change', (e) => { pjCenterPeopleSort = e.target.value; renderPjCenter(); });
      document.getElementById('pjCenterPeopleSearchInput')?.addEventListener('input', (e) => { pjCenterPeopleSearch = e.target.value; renderPjCenter(); });
      document.getElementById('btnPeopleAdd')?.addEventListener('click', () => openAddPjContact());
      document.getElementById('btnPeopleMergeDups')?.addEventListener('click', () => openPjMergeModal());
      document.getElementById('btnPeopleExportCsv')?.addEventListener('click', exportPjPeopleCSV);
    },

    followups() {
      const filters = {
        all: (x) => x.status !== 'done',
        overdue: (x) => x.status !== 'done' && x.due && x.due < today,
        today: (x) => x.status !== 'done' && x.due === today,
        upcoming: (x) => x.status !== 'done' && x.due > today,
        done: (x) => x.status === 'done'
      };
      const filtered = fus.filter(filters[pjFuFilter] || filters.all);
      body.innerHTML = `
        <div class="pj-toolbar-row" style="justify-content:space-between;background:var(--card-bg);border:1px solid var(--border);border-radius:var(--r-lg);padding:10px 14px;margin-bottom:12px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${[['all', 'Pending'], ['overdue', `Overdue (${overdue.length})`], ['today', `Today (${dueToday.length})`], ['upcoming', 'Upcoming'], ['done', 'Completed']].map(([k, l]) => `<button type="button" class="pj-toolbar-pill ${pjFuFilter === k ? 'active' : ''}" data-fu-filter="${k}">${l}</button>`).join('')}
          </div>
          <button type="button" class="btn-primary" id="btnToggleFuForm">+ Schedule Follow-up</button>
        </div>
        ${pjShowFuForm ? `
          <div class="pj-card" style="margin-bottom:12px;"><div class="pj-card-head"><span>&#9200; Schedule Follow-up</span><button type="button" class="pj-toolbar-pill" id="btnCancelFu">&times;</button></div>
            <div class="pj-form-grid">
              <div class="pj-form-field"><label>Person</label><select id="pjNewFuPerson"><option value="">-- Choose Contact --</option>${people.map((p) => `<option value="${escapeAttr(p.personId)}" ${p.personId === pjPrefillFuPersonId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}</select></div>
              <div class="pj-form-field"><label>Due Date</label><input type="date" id="pjNewFuDate" value="${today}"></div>
              <div class="pj-form-field full"><label>Action</label><input type="text" id="pjNewFuAction" placeholder="Follow-up action..."></div>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;"><button type="button" class="btn-primary" id="btnSaveFu">Save Follow-up</button></div>
          </div>` : ''}
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${filtered.map((f) => `
            <div class="pj-center-row">
              <div class="pj-encounter-avatar" style="width:32px;height:32px;font-size:0.72rem;">${escapeHtml(initialsOfPj(f.p.name))}</div>
              <div style="flex:1;min-width:0;"><strong>${escapeHtml(f.p.name)}</strong> <span class="pj-badge ${f.status === 'done' ? 'good' : (f.due < today ? 'bad' : 'accent')}">${f.status === 'done' ? 'Done' : (f.due || 'No date')}</span><div style="font-size:var(--fs-xs);">${escapeHtml(f.text)}</div></div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${f.status !== 'done' ? `<button type="button" class="pj-btn-done" data-mark-fu-done="${escapeAttr(f.personId)}" data-source="${f.source}" data-enc-date="${escapeAttr(f.encounterDate || '')}" data-enc-id="${escapeAttr(f.encounterId || '')}">&#10003; Done</button><button type="button" class="pj-btn-reschedule" data-reschedule-fu="${escapeAttr(f.personId)}" data-source="${f.source}" data-name="${escapeAttr(f.p.name)}" data-due="${escapeAttr(f.due)}" data-enc-id="${escapeAttr(f.encounterId || '')}" data-enc-date="${escapeAttr(f.encounterDate || '')}">&#128197; Reschedule</button>` : `<button type="button" class="pj-toolbar-pill" data-reopen-fu="${escapeAttr(f.personId)}" data-source="${f.source}" data-enc-date="${escapeAttr(f.encounterDate || '')}" data-enc-id="${escapeAttr(f.encounterId || '')}">&#8634; Reopen</button>`}
                <button type="button" class="pj-toolbar-pill" data-clear-fu="${escapeAttr(f.personId)}" data-source="${f.source}" data-enc-date="${escapeAttr(f.encounterDate || '')}" data-enc-id="${escapeAttr(f.encounterId || '')}">&times;</button>
              </div>
            </div>`).join('') || '<div class="pj-empty-card">No follow-ups in this view.</div>'}
        </div>`;
      document.getElementById('btnToggleFuForm')?.addEventListener('click', () => { pjShowFuForm = !pjShowFuForm; renderPjCenter(); });
      document.getElementById('btnCancelFu')?.addEventListener('click', () => { pjShowFuForm = false; renderPjCenter(); });
      document.getElementById('btnSaveFu')?.addEventListener('click', () => {
        const pid = document.getElementById('pjNewFuPerson')?.value, due = document.getElementById('pjNewFuDate')?.value, act = (document.getElementById('pjNewFuAction')?.value || '').trim();
        if (!pid || !act) return alert('Choose a contact and enter an action.');
        Object.assign(pjProfile(pid), { nextAction: act, nextActionDue: due, nextActionStatus: 'open' });
        savePjMeta();
        pjShowFuForm = false;
        pjNotifyMutated([due]);
        showToast('Follow-up scheduled');
      });
    },

    birthdays() {
      const bdays = pjUpcomingBirthdays(pjBdayHorizon);
      body.innerHTML = `
        <div class="pj-toolbar-row" style="justify-content:space-between;background:var(--card-bg);border:1px solid var(--border);border-radius:var(--r-lg);padding:10px 14px;margin-bottom:12px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${[[30, 'Next 30d'], [90, 'Next 90d'], [365, 'All Year'], ['all', 'All Saved']].map(([h, l]) => `<button type="button" class="pj-toolbar-pill ${pjBdayHorizon === h ? 'active' : ''}" data-bday-horizon="${h}">${l}</button>`).join('')}
          </div>
          <button type="button" class="btn-primary" id="btnToggleBdayForm">+ Set Birthday</button>
        </div>
        ${pjShowBdayForm ? `<div class="pj-card" style="margin-bottom:12px;"><div class="pj-form-grid"><div class="pj-form-field"><label>Contact</label><select id="pjNewBdayPerson"><option value="">-- Choose Contact --</option>${people.map((p) => `<option value="${escapeAttr(p.personId)}" ${p.personId === pjPrefillBdayPersonId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}</select></div><div class="pj-form-field"><label>Date</label><input type="date" id="pjNewBdayDate"></div></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;"><button type="button" class="btn-secondary" id="btnCancelBday">Cancel</button><button type="button" class="btn-primary" id="btnSaveBday">Save Birthday</button></div></div>` : ''}
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${bdays.map((b) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(b.p.personId)}"><span style="font-size:1.2rem;">&#127874;</span><div style="flex:1;min-width:0;"><strong>${escapeHtml(b.p.name)}</strong><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${escapeHtml(b.dateStr)}${b.nextAge ? ` &middot; Turning ${b.nextAge}` : ''}</div></div><span class="pj-badge ${b.diff === 0 ? 'good' : b.diff <= 7 ? 'warn' : 'accent'}">${b.diff === 0 ? '&#127881; Today!' : b.diff === 1 ? 'Tomorrow' : `In ${b.diff}d`}</span></div>`).join('') || '<div class="pj-empty-card">No birthdays in this window.</div>'}
        </div>`;
      document.getElementById('btnToggleBdayForm')?.addEventListener('click', () => { pjShowBdayForm = !pjShowBdayForm; renderPjCenter(); });
      document.getElementById('btnCancelBday')?.addEventListener('click', () => { pjShowBdayForm = false; renderPjCenter(); });
      document.getElementById('btnSaveBday')?.addEventListener('click', () => {
        const pid = document.getElementById('pjNewBdayPerson')?.value, bd = document.getElementById('pjNewBdayDate')?.value;
        if (!pid || !bd) return alert('Choose contact and birthday date.');
        pjProfile(pid).birthday = bd;
        savePjMeta();
        pjShowBdayForm = false;
        pjNotifyMutated();
        showToast('Birthday saved');
      });
    },

    analytics() {
      const allEncs = people.flatMap((p) => (p.encounters || []).map((e) => ({ p, e })));
      const topics = new Map(), places = new Map();
      allEncs.forEach(({ e }) => {
        String(e.topics || '').split(/[,;|]/).map((s) => s.trim().toLowerCase()).filter(Boolean).forEach((t) => topics.set(t, (topics.get(t) || 0) + 1));
        [e.city, e.venue].filter(Boolean).forEach((pl) => places.set(pl, (places.get(pl) || 0) + 1));
      });
      const top = (m, n = 10) => Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, n);
      body.innerHTML = `
        <div class="pj-center-grid">
          <div class="pj-center-stat"><div>Total Interactions</div><div class="pj-center-stat-val">${allEncs.length}</div></div>
          <div class="pj-center-stat"><div>Active Network</div><div class="pj-center-stat-val" style="color:var(--success)">${Math.round((active.length / (people.length || 1)) * 100)}%</div></div>
          <div class="pj-center-stat"><div>With Phone</div><div class="pj-center-stat-val">${people.filter((p) => p.phones.length).length}</div></div>
          <div class="pj-center-stat"><div>Avg Met / Person</div><div class="pj-center-stat-val">${people.length ? (allEncs.length / people.length).toFixed(1) : '0'}</div></div>
        </div>
        <div class="pj-two-col">
          <div class="pj-card"><div class="pj-card-head">&#127942; Top Contacts</div>${people.filter((p) => p.encounters.length).sort((a, b) => b.encounters.length - a.encounters.length).slice(0, 8).map((p) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(p.personId)}"><div class="pj-encounter-avatar" style="width:30px;height:30px;font-size:0.7rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(p.name)}</strong></div><span class="pj-badge accent">${p.encounters.length} met</span></div>`).join('') || '<div class="pj-empty-card">No encounters yet.</div>'}</div>
          <div class="pj-card"><div class="pj-card-head">&#127991; Top Topics & Places</div><div style="display:flex;flex-wrap:wrap;gap:6px;">${top(topics).map(([k, n]) => `<span class="pj-badge">${escapeHtml(k)} (${n})</span>`).join('')}${top(places).map(([k, n]) => `<span class="pj-badge accent">&#128205; ${escapeHtml(k)} (${n})</span>`).join('')}</div></div>
        </div>`;
    },

    search() {
      const c = pjAdvSearchCriteria;
      const res = people.filter((p) => {
        if (c.status && p._status.label.toLowerCase() !== c.status.toLowerCase()) return false;
        if (c.hasPhone && !p.phones.length) return false;
        if (c.hasEmail && !p.emails.length) return false;
        if (c.missingPhone && p.phones.length > 0) return false;
        if (c.hasFu && !p._profile.nextAction && !(p.encounters || []).some((e) => e.followUp)) return false;
        if (c.hasBday && !p._profile.birthday && !p.profile?.birthday) return false;
        if (c.favOnly && !p._profile.favorite) return false;
        return matchSearchTokens(p, c.query);
      });
      body.innerHTML = `
        <div class="pj-card" style="margin-bottom:14px;background:var(--card-bg);">
          <div class="pj-card-head">
            <span>&#128269; Advanced People &amp; Journal Search</span>
            <div style="display:flex;gap:6px;"><button type="button" class="pj-toolbar-pill" id="btnResetAdvSearch">&#128260; Reset Filters</button><button type="button" class="pj-toolbar-pill" id="btnSaveAdvView">&#128190; Save as View</button></div>
          </div>
          <div style="display:flex;gap:10px;margin-bottom:12px;">
            <input type="text" id="pjAdvSearchInput" value="${escapeAttr(c.query)}" placeholder="Search keywords (e.g. coffee, project, Ravi, Bangalore, AI...)" style="flex:1;padding:8px 12px;border:1.5px solid var(--border-strong);border-radius:var(--r-md);font-size:var(--fs-sm);">
            <button type="button" class="btn-primary" id="btnExecuteAdvSearch" style="padding:8px 18px;">&#128269; Search</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span style="font-size:var(--fs-2xs);font-weight:700;color:var(--text-secondary);text-transform:uppercase;">Status:</span>
            <button type="button" class="pj-toolbar-pill ${c.status === '' ? 'active' : ''}" data-adv-status="">All</button>
            <button type="button" class="pj-toolbar-pill ${c.status === 'Active' ? 'active' : ''}" data-adv-status="Active">&#128994; Active</button>
            <button type="button" class="pj-toolbar-pill ${c.status === 'Cooling' ? 'active' : ''}" data-adv-status="Cooling">&#128993; Cooling</button>
            <button type="button" class="pj-toolbar-pill ${c.status === 'Neglected' ? 'active' : ''}" data-adv-status="Neglected">&#128308; Neglected</button>
            <span style="margin:0 4px;color:var(--border);">|</span>
            <button type="button" class="pj-toolbar-pill ${c.hasPhone ? 'active' : ''}" id="btnAdvHasPhone">&#128222; Has Phone</button>
            <button type="button" class="pj-toolbar-pill ${c.hasEmail ? 'active' : ''}" id="btnAdvHasEmail">&#9993; Has Email</button>
            <button type="button" class="pj-toolbar-pill ${c.missingPhone ? 'active' : ''}" id="btnAdvNoPhone">&#9888; Missing Phone</button>
            <button type="button" class="pj-toolbar-pill ${c.hasFu ? 'active' : ''}" id="btnAdvHasFu">&#9200; Has Follow-up</button>
            <button type="button" class="pj-toolbar-pill ${c.hasBday ? 'active' : ''}" id="btnAdvHasBday">&#127874; Has Birthday</button>
            <button type="button" class="pj-toolbar-pill ${c.favOnly ? 'active' : ''}" id="btnAdvFav">&#9733; Favorites</button>
          </div>
        </div>
        <div style="font-size:var(--fs-xs);font-weight:700;color:var(--text-secondary);margin-bottom:8px;text-transform:uppercase;">
          Search Results (${res.length} matches)
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${res.map((p) => `
            <div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(p.personId)}">
              <div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:34px;height:34px;font-size:0.75rem;">${escapeHtml(initialsOfPj(p.name))}</div>
              <div style="flex:1;min-width:0;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong>${escapeHtml(p.name)}</strong>
                  <span class="pj-badge ${p._status.cls}">${p._status.label}</span>
                  ${(p.profile?.relation || p._profile.relation) ? `<span style="font-size:var(--fs-2xs);color:var(--text-secondary);">(${escapeHtml(p.profile?.relation || p._profile.relation)})</span>` : ''}
                </div>
                <div style="font-size:var(--fs-2xs);color:var(--text-secondary);margin-top:2px;">
                  ${p.phones[0] ? `&#128222; ${escapeHtml(p.phones[0])} &middot; ` : ''}${p.lastSeen ? `Last met: ${getShortDate(p.lastSeen)} &middot; ` : 'Not met yet &middot; '}${p.encounters.length} encounter(s)
                </div>
              </div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="pj-toolbar-pill" data-open-profile="${escapeAttr(p.personId)}">&#128100; Profile</button>
                <button type="button" class="pj-toolbar-pill" data-open-encounter="${escapeAttr(p.personId)}">+ Meet</button>
              </div>
            </div>`).join('') || `
            <div class="pj-empty-card">
              <div style="font-size:1.8rem;opacity:.5;">&#128269;</div>
              <div style="font-size:var(--fs-sm);font-weight:600;">No contacts match your search criteria.</div>
              <div style="font-size:var(--fs-xs);color:var(--text-secondary);">Try adjusting filters or clear keywords to view more contacts.</div>
              <button type="button" class="btn-primary" id="btnResetAdvSearchEmpty" style="padding:6px 14px;margin-top:4px;">&#128260; Reset Filters</button>
            </div>`}
        </div>`;
      const resetAdv = () => { pjAdvSearchCriteria = { query: '', status: '', hasPhone: false, hasEmail: false, missingPhone: false, hasFu: false, hasBday: false, favOnly: false }; renderPjCenter(); };
      document.getElementById('btnExecuteAdvSearch')?.addEventListener('click', () => { c.query = document.getElementById('pjAdvSearchInput')?.value || ''; renderPjCenter(); });
      document.getElementById('pjAdvSearchInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { c.query = e.target.value; renderPjCenter(); } });
      document.getElementById('btnResetAdvSearch')?.addEventListener('click', resetAdv);
      document.getElementById('btnResetAdvSearchEmpty')?.addEventListener('click', resetAdv);
      document.getElementById('btnAdvHasPhone')?.addEventListener('click', () => { c.hasPhone = !c.hasPhone; renderPjCenter(); });
      document.getElementById('btnAdvHasEmail')?.addEventListener('click', () => { c.hasEmail = !c.hasEmail; renderPjCenter(); });
      document.getElementById('btnAdvNoPhone')?.addEventListener('click', () => { c.missingPhone = !c.missingPhone; renderPjCenter(); });
      document.getElementById('btnAdvHasFu')?.addEventListener('click', () => { c.hasFu = !c.hasFu; renderPjCenter(); });
      document.getElementById('btnAdvHasBday')?.addEventListener('click', () => { c.hasBday = !c.hasBday; renderPjCenter(); });
      document.getElementById('btnAdvFav')?.addEventListener('click', () => { c.favOnly = !c.favOnly; renderPjCenter(); });
      document.getElementById('btnSaveAdvView')?.addEventListener('click', () => {
        const name = prompt('Enter a name for this saved search view:', 'Custom Search View');
        if (!name?.trim()) return;
        pjMeta.savedViews.push({ name: name.trim(), query: c.query, criteria: { ...c }, createdAt: Date.now() });
        savePjMeta();
        showToast('Search view saved');
        pjActiveTab = 'saved';
        renderPjCenter();
      });
    },

    saved() {
      const svs = pjMeta.savedViews || [];
      body.innerHTML = `
        <div class="pj-center-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:14px;">
          ${[['favorites', '&#9733;', 'Favorites'], ['overdue', '&#128680;', 'Overdue Follow-ups'], ['birthdays', '&#127874;', 'Birthdays (30d)'], ['missing-phone', '&#128222;', 'Missing Phone'], ['neglected', '&#128164;', 'Neglected (60d+)'], ['recent', '&#10022;', 'Recent (14d)']].map(([k, ic, t]) => `<div class="pj-card pj-card-interactive" data-open-smart-view="${k}" style="cursor:pointer;"><div>${ic} <strong>${t}</strong></div><button type="button" class="pj-toolbar-pill" style="margin-top:8px;">Open &rarr;</button></div>`).join('')}
        </div>
        <div class="pj-card"><div class="pj-card-head"><span>Custom Saved Views (${svs.length})</span><button type="button" class="btn-primary" id="btnToggleSaveViewForm">+ New View</button></div>
          ${pjShowSavedViewForm ? `<div class="pj-form-row" style="margin-bottom:10px;"><input type="text" id="pjNewViewName" placeholder="View name"><input type="text" id="pjNewViewQuery" placeholder="Search query"><button type="button" class="btn-primary" id="btnExecuteSaveView">Save</button></div>` : ''}
          ${svs.map((v, i) => `<div class="pj-center-row"><span>&#128269;</span><div style="flex:1;min-width:0;"><strong>${escapeHtml(v.name)}</strong> <span style="font-size:var(--fs-2xs);color:var(--text-secondary);">"${escapeHtml(v.query)}"</span></div><div style="display:flex;gap:6px;"><button type="button" class="btn-primary" data-apply-saved-view="${i}">Open</button><button type="button" class="pj-toolbar-pill pj-danger-pill" data-delete-saved-view="${i}">&#128465;</button></div></div>`).join('') || '<div class="pj-empty-card">No custom saved views yet.</div>'}
        </div>`;
      document.getElementById('btnToggleSaveViewForm')?.addEventListener('click', () => { pjShowSavedViewForm = !pjShowSavedViewForm; renderPjCenter(); });
      document.getElementById('btnExecuteSaveView')?.addEventListener('click', () => {
        const name = (document.getElementById('pjNewViewName')?.value || '').trim(), query = (document.getElementById('pjNewViewQuery')?.value || '').trim();
        if (!name) return;
        pjMeta.savedViews.push({ name, query });
        savePjMeta();
        pjShowSavedViewForm = false;
        renderPjCenter();
      });
    },

    tags() {
      const src = pjCenterTagScope === 'all' ? people : people.filter((p) => p.isContact);
      const list = pjCenterTagFilter === 'all' ? src : (pjCenterTagFilter === 'untagged' ? src.filter((p) => !p.tags.length) : src.filter((p) => p.tags.includes(pjCenterTagFilter)));
      const filtered = pjCenterTagSearch.trim() ? list.filter((p) => p.name.toLowerCase().includes(pjCenterTagSearch.trim().toLowerCase())) : list;
      body.innerHTML = `
        <div class="pj-toolbar-row" style="justify-content:space-between;background:var(--card-bg);border:1px solid var(--border);border-radius:var(--r-lg);padding:10px 14px;margin-bottom:10px;">
          <select id="pjCenterTagSelect" class="pj-select"><option value="all">All Tags (${src.length})</option>${pjAllTags().map((t) => `<option value="${escapeAttr(t)}" ${pjCenterTagFilter === t ? 'selected' : ''}>${pjTagMeta(t).icon} ${escapeHtml(pjTagMeta(t).label)}</option>`).join('')}<option value="untagged" ${pjCenterTagFilter === 'untagged' ? 'selected' : ''}>Untagged</option></select>
          <input type="text" id="pjCenterTagSearchInput" value="${escapeAttr(pjCenterTagSearch)}" placeholder="Filter name...">
          <select id="pjCenterTagScopeSelect" class="pj-select"><option value="contacts" ${pjCenterTagScope === 'contacts' ? 'selected' : ''}>Contacts only</option><option value="all" ${pjCenterTagScope === 'all' ? 'selected' : ''}>All people</option></select>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">${filtered.map((p) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(p.personId)}"><div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:30px;height:30px;font-size:0.7rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(p.name)}</strong></div><div class="pj-tags-row">${p.tags.map((t) => `<span class="pj-tag ${escapeAttr(t)}">${escapeHtml(pjTagMeta(t).label)}</span>`).join('')}</div></div>`).join('') || '<div class="pj-empty-card">No tagged people match.</div>'}</div>`;
      document.getElementById('pjCenterTagSelect')?.addEventListener('change', (e) => { pjCenterTagFilter = e.target.value; renderPjCenter(); });
      document.getElementById('pjCenterTagSearchInput')?.addEventListener('input', (e) => { pjCenterTagSearch = e.target.value; renderPjCenter(); });
      document.getElementById('pjCenterTagScopeSelect')?.addEventListener('change', (e) => { pjCenterTagScope = e.target.value; renderPjCenter(); });
    },

    data() {
      const dups = findPjDuplicates();
      body.innerHTML = `
        <div class="pj-two-col">
          <div class="pj-card"><div class="pj-card-head">&#128190; Export & Backup</div><div style="display:flex;flex-direction:column;gap:8px;"><button type="button" class="btn-primary" id="btnDataExportJson">Download Complete JSON Backup</button><button type="button" class="pj-toolbar-pill" id="btnDataExportCsv">Export People CSV</button></div></div>
          <div class="pj-card"><div class="pj-card-head">&#128194; Import & Restore</div><div style="display:flex;flex-direction:column;gap:8px;"><button type="button" class="pj-toolbar-pill" id="btnDataImportCsv">Import Google Contacts CSV</button><button type="button" class="pj-toolbar-pill" id="btnDataImportJson">Restore JSON Backup</button></div></div>
          <div class="pj-card"><div class="pj-card-head"><span>&#128256; Duplicates</span><span class="pj-badge ${dups.length ? 'warn' : 'good'}">${dups.length} pair(s)</span></div><button type="button" class="btn-primary" id="btnDataMergeDups">Open Merge Center</button></div>
          <div class="pj-card"><div class="pj-card-head">&#9203; Time Machine & Threshold</div><div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;"><input type="number" id="pjStaleThresholdInput" min="7" max="365" value="${Number(pjMeta.notContactedDays || 60)}" style="width:75px;"><button type="button" class="pj-toolbar-pill" id="btnSaveStaleThreshold">Save Days</button></div><button type="button" class="btn-primary" id="btnOpenTimeMachineFromData">Open Time Machine</button></div>
        </div>`;
      document.getElementById('btnDataExportJson')?.addEventListener('click', exportPjEnhancedBackup);
      document.getElementById('btnDataExportCsv')?.addEventListener('click', exportPjPeopleCSV);
      document.getElementById('btnDataImportCsv')?.addEventListener('click', () => document.getElementById('pjContactsCsvInput')?.click());
      document.getElementById('btnDataImportJson')?.addEventListener('click', () => document.getElementById('pjEnhancedBackupInput')?.click());
      document.getElementById('btnDataMergeDups')?.addEventListener('click', () => openPjMergeModal());
      document.getElementById('btnOpenTimeMachineFromData')?.addEventListener('click', () => openTimeMachineModal());
      document.getElementById('btnSaveStaleThreshold')?.addEventListener('click', () => {
        const v = parseInt(document.getElementById('pjStaleThresholdInput')?.value, 10);
        if (v > 0) { pjMeta.notContactedDays = v; savePjMeta(); renderPjCenter(); showToast(`Threshold set to ${v} days`); }
      });
    }
  };
  (tabRenderers[pjActiveTab] || tabRenderers.dashboard)();
}

// --- Global Search Overlay ---
export function closePjSearch() { ModalStack.close('pjGlobalSearchOverlay'); }
export function openPjSearch(prefill = '') {
  ModalStack.open('pjGlobalSearchOverlay', closePjSearch);
  const inp = document.getElementById('pjGlobalSearchInput');
  if (inp) { inp.value = prefill; setTimeout(() => { inp.focus(); searchPjJournal(inp.value); }, 40); }
}

function searchPjJournal(q) {
  const query = String(q || '').trim().toLowerCase();
  const resEl = document.getElementById('pjGlobalSearchResults'), metaEl = document.getElementById('pjGlobalSearchMeta');
  if (!resEl || !metaEl) return;
  if (!query) {
    metaEl.textContent = 'Type anything to search all contacts, interactions & notes.';
    resEl.innerHTML = '<div style="padding:36px;text-align:center;color:var(--text-secondary);">Type a name, phone digits, topic, place, follow-up, or day note.</div>';
    return;
  }
  const tokens = query.split(/\s+/).filter(Boolean), qDigits = query.replace(/\D/g, '');
  const hasAll = (txt) => !!txt && tokens.every((t) => String(txt).toLowerCase().includes(t));
  const hasDigits = (phs) => qDigits.length >= 3 && (phs || []).some((ph) => String(ph).replace(/\D/g, '').includes(qDigits));

  const contacts = [], encounters = [], dayItems = [];
  getPjPeopleRegistry().forEach((p) => {
    const pr = pjProfile(p.personId);
    const hay = [p.name, p.nickname, pr.relation, pr.notes, pr.nextAction, p.organization, p.phones.join(' '), p.emails.join(' '), p.tags.join(' ')].filter(Boolean).join(' ');
    if (!(hasAll(hay) || hasDigits(p.phones))) return;
    if (pjGlobalSearchFilter === 'person' && !hasAll(`${p.name} ${p.nickname}`)) return;
    if (pjGlobalSearchFilter === 'contact' && !hasAll(`${p.phones.join(' ')} ${p.emails.join(' ')}`) && !hasDigits(p.phones)) return;
    if (pjGlobalSearchFilter === 'followup' && !hasAll(`${pr.nextAction} ${pr.nextActionDue}`)) return;
    if (pjGlobalSearchFilter === 'notes' && !hasAll(pr.notes || p.notes)) return;
    contacts.push(p);
  });

  listAllPjDays().forEach((ds) => {
    (getPjDayData(ds)?.encounters || []).forEach((e) => {
      const hay = [e.name, e.venue, e.city, e.topics, e.summary, e.notes, e.followUpAction, (e.tags || []).join(' '), listPhones(e).join(' ')].filter(Boolean).join(' ');
      if (!(hasAll(hay) || hasDigits(listPhones(e)))) return;
      if (pjGlobalSearchFilter === 'place' && !hasAll(`${e.venue || ''} ${e.city || ''}`)) return;
      encounters.push({ e, ds });
    });
  });

  if (pjGlobalSearchFilter === 'all' || pjGlobalSearchFilter === 'notes') {
    for (const k of appStorage.keys()) {
      if (!/^td_\d{4}-\d{2}-\d{2}$/.test(k)) continue;
      const ds = k.slice(3), d = getData(ds);
      (d?.tasks || []).forEach((t) => { if (t?.text && hasAll(t.text)) dayItems.push({ ds, label: 'Task', txt: t.text }); });
      if (d?.notes && hasAll(d.notes)) dayItems.push({ ds, label: 'Day Note', txt: d.notes });
      (d?.textCalendar || []).forEach((tc) => { if (tc && hasAll(tc)) dayItems.push({ ds, label: 'Calendar Text', txt: tc }); });
    }
  }

  metaEl.textContent = `Found ${contacts.length + encounters.length + dayItems.length} result(s): ${contacts.length} contact(s), ${encounters.length} interaction(s), ${dayItems.length} note/task(s)`;
  resEl.innerHTML = [
    ...contacts.map((p) => `<div class="pj-search-result" data-open-profile="${escapeAttr(p.personId)}"><div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:36px;height:36px;font-size:0.8rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;"><strong>${escapeHtml(p.name)}</strong><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${escapeHtml(p.phones[0] || p.emails[0] || (p.lastSeen ? `Last met: ${getShortDate(p.lastSeen)}` : 'Contact'))}</div></div><button type="button" class="pj-toolbar-pill" data-open-profile="${escapeAttr(p.personId)}">Profile</button></div>`),
    ...encounters.map(({ e, ds }) => `<div class="pj-search-result" data-search-date="${escapeAttr(ds)}"><div style="flex:1;"><strong>${escapeHtml(e.name)}</strong> <span style="font-size:var(--fs-2xs);color:var(--accent);">${getShortDate(ds)}</span><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${escapeHtml(e.summary || e.topics || e.venue || '')}</div></div><button type="button" class="pj-toolbar-pill" data-search-edit-enc="${escapeAttr(e.id)}" data-search-enc-day="${escapeAttr(ds)}">&#9998;</button></div>`),
    ...dayItems.map((m) => `<div class="pj-search-result" data-search-date="${escapeAttr(m.ds)}"><div style="flex:1;"><strong style="color:var(--accent);">${getShortDate(m.ds)}</strong> (${m.label})<div style="font-size:var(--fs-xs);">${escapeHtml(m.txt.slice(0, 110))}</div></div></div>`)
  ].join('') || '<div class="pj-empty-card">No matching results found.</div>';
}

// --- RFC-4180 Google Contacts CSV & Enhanced Backup ---
export function parseGoogleContactsCSV(csvText) {
  const rows = [];
  let cur = [], field = '', inQ = false;
  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQ) {
      if (ch === '"' && csvText[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQ = false;
      else field += ch;
    } else {
      if (ch === '"') inQ = true;
      else if (ch === ',') { cur.push(field.trim()); field = ''; }
      else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && csvText[i + 1] === '\n') i++;
        cur.push(field.trim());
        if (cur.some(Boolean)) rows.push(cur);
        cur = []; field = '';
      } else field += ch;
    }
  }
  cur.push(field.trim());
  if (cur.some(Boolean)) rows.push(cur);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.toLowerCase());
  const contacts = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r], get = (idx) => (idx >= 0 && row[idx] ? row[idx].trim() : '');
    const fn = get(headers.indexOf('first name')), mn = get(headers.indexOf('middle name')), ln = get(headers.indexOf('last name'));
    const full = get(headers.findIndex((h) => h === 'name' || h === 'full name'));
    const name = full || [fn, mn, ln].filter(Boolean).join(' ').trim();
    const phones = [], emails = [];
    headers.forEach((h, i) => {
      const v = row[i]?.trim();
      if (!v) return;
      if (h.includes('phone') && h.includes('value')) v.split(':::').map((s) => s.trim()).filter(Boolean).forEach((p) => phones.push(p));
      else if ((h === 'phone' || h === 'mobile' || h === 'telephone') && !phones.includes(v)) phones.push(v);
      if (h.includes('e-mail') && h.includes('value')) v.split(':::').map((s) => s.trim()).filter(Boolean).forEach((em) => emails.push(em));
      else if ((h === 'email' || h === 'e-mail') && !emails.includes(v)) emails.push(v);
    });
    const finalName = name || emails[0] || phones[0] || '';
    const pid = normalizePjName(finalName) || (phones[0] ? `ph_${normPhone(phones[0])}` : '');
    if (pid) contacts.push({ personId: pid, id: pid, name: finalName, phones: uniq(phones), emails: uniq(emails), isContact: true, source: 'csv' });
  }
  return contacts;
}

export function importGoogleContactsCSV(fileOrText) {
  if (!fileOrText) return;
  const run = (csvText) => {
    const parsed = parseGoogleContactsCSV(csvText);
    if (!parsed.length) return alert('No contacts found in CSV.');
    const existing = loadPjContacts(), map = new Map(existing.map((x) => [x.personId, x]));
    const byName = new Map(), byPhone = new Map(), byEmail = new Map();
    existing.forEach((x) => {
      if (x.name) byName.set(normalizePjName(x.name), x.personId);
      listPhones(x).forEach((ph) => { const c = normPhone(ph); if (c) byPhone.set(c, x.personId); });
      listEmails(x).forEach((em) => { const c = normEmail(em); if (c) byEmail.set(c, x.personId); });
    });
    let added = 0, merged = 0;
    parsed.forEach((p) => {
      let pid = map.has(p.personId) ? p.personId : (byName.get(normalizePjName(p.name)) || p.phones.map((ph) => byPhone.get(normPhone(ph))).find(Boolean) || p.emails.map((em) => byEmail.get(normEmail(em))).find(Boolean));
      if (!pid || !map.has(pid)) { map.set(p.personId, p); added++; }
      else {
        const ext = map.get(pid);
        ext.phones = uniq([...listPhones(ext), ...p.phones]);
        ext.emails = uniq([...listEmails(ext), ...p.emails]);
        if (p.name && !ext.name) ext.name = p.name;
        ext.isContact = true;
        merged++;
      }
    });
    savePjContacts(Array.from(map.values()));
    pjNotifyMutated();
    showToast(`Imported ${added} new, merged ${merged} contacts`);
  };
  if (typeof fileOrText === 'string') return run(fileOrText);
  const r = new FileReader();
  r.onload = (e) => run(e.target.result);
  r.readAsText(fileOrText);
}

export function exportPjPeopleCSV() {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Name', 'Phone 1', 'Phone 2', 'Email', 'Relation', 'Birthday', 'Tags', 'Interactions', 'Last Met']];
  pjAllPeople().forEach((p) => rows.push([p.name, p.phones[0] || '', p.phones[1] || '', p.emails[0] || '', p._profile.relation || '', p._profile.birthday || '', p.tags.join('; '), p.encounters.length, p.lastSeen || '']));
  const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `people-directory-${getTodayStr()}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(a.href);
}

export function exportPjEnhancedBackup() {
  const days = {}, textCalendar = {};
  listAllPjDays().forEach((ds) => { days[ds] = getPjDayData(ds); });
  for (const k of appStorage.keys()) {
    if (/^td_\d{4}-\d{2}-\d{2}$/.test(k)) {
      const d = getData(k.slice(3));
      if (d?.textCalendar?.length) textCalendar[k.slice(3)] = d.textCalendar;
    }
  }
  downloadJsonFile({ version: 1, exportType: 'people-journal-backup', exportedAt: new Date().toISOString(), contacts: loadPjContacts(), meta: pjMeta, days, textCalendar }, `people-journal-backup-${getTodayStr()}.json`);
}

export function importPjEnhancedBackup(file) {
  if (!file) return;
  const r = new FileReader();
  r.onload = (ev) => {
    try {
      const p = JSON.parse(ev.target.result);
      if (!p || typeof p !== 'object') return;
      if (!confirm('Restore People & Text backup? Existing records will be merged.')) return;
      if (Array.isArray(p.contacts)) {
        const cur = new Map(loadPjContacts().map((c) => [c.personId, c]));
        p.contacts.forEach((c) => { if (c?.personId) cur.set(c.personId, { ...cur.get(c.personId), ...c }); });
        savePjContacts(Array.from(cur.values()));
      }
      if (p.meta) { pjMeta = { ...pjMeta, ...p.meta }; savePjMeta(); }
      Object.entries(p.days || {}).forEach(([ds, day]) => {
        if (day?.encounters?.length) {
          const ex = getPjDayData(ds) || { encounters: [] }, m = new Map((ex.encounters || []).map((e) => [e.id, e]));
          day.encounters.forEach((e) => { if (e?.id) m.set(e.id, e); });
          savePjDayData(ds, { encounters: Array.from(m.values()) });
        }
      });
      const tcMap = p.textCalendar || (p.entries ? Object.fromEntries(Object.entries(p.entries).filter(([, v]) => v?.textCalendar?.length).map(([k, v]) => [k, v.textCalendar])) : {});
      Object.entries(tcMap).forEach(([ds, texts]) => {
        if (Array.isArray(texts) && texts.length) {
          const d = getData(ds);
          d.textCalendar = uniq([...(d.textCalendar || []), ...texts]);
          saveData(ds, d);
        }
      });
      pjNotifyMutated();
      showToast('People & Text backup restored');
    } catch (err) { alert(`Failed to restore backup: ${err.message}`); }
  };
  r.readAsText(file);
}

// --- Initialization & Event Subscriptions ---
export function initPeople() {
  loadPjMeta();
  const bind = (id, fn) => document.getElementById(id)?.addEventListener('click', fn);

  bind('btnTopAddContact', () => openAddPjContact());
  bind('btnPjAddContact', () => openAddPjContact());
  bind('pjDirAddContact', () => openAddPjContact());
  bind('pjCenterAddContact', () => openAddPjContact());
  bind('btnTopAddEncounter', () => openAddPjEncounter());
  bind('btnAddPjEncounter', () => openAddPjEncounter());
  bind('pjCenterQuickAdd', () => openAddPjEncounter());
  bind('btnTopDirectory', openPjDirectory);
  bind('btnPjDirectory', openPjDirectory);
  bind('btnTopCenter', () => openPjCenter('dashboard'));
  bind('btnPjCenter', () => openPjCenter('dashboard'));
  bind('btnTopSearch', () => openPjSearch());
  bind('btnPjSearch', () => openPjSearch());
  bind('btnTopExportCsv', exportPjPeopleCSV);
  bind('btnExportPjPeopleCsv', exportPjPeopleCSV);
  bind('btnTopBackup', exportPjEnhancedBackup);
  bind('btnTopImportCsv', () => document.getElementById('pjContactsCsvInput')?.click());
  bind('btnPjImportCsv', () => document.getElementById('pjContactsCsvInput')?.click());
  bind('btnTopRestore', () => document.getElementById('pjEnhancedBackupInput')?.click());
  document.getElementById('pjContactsCsvInput')?.addEventListener('change', (e) => { if (e.target.files?.[0]) importGoogleContactsCSV(e.target.files[0]); e.target.value = ''; });
  document.getElementById('pjEnhancedBackupInput')?.addEventListener('change', (e) => { if (e.target.files?.[0]) importPjEnhancedBackup(e.target.files[0]); e.target.value = ''; });

  document.getElementById('pjDailySection')?.addEventListener('click', handlePjDailySectionClick);
  bind('pjEncounterModalClose', closePjEncounterModal);
  document.getElementById('pjEncounterModalOverlay')?.addEventListener('click', (e) => { if (e.target.id === 'pjEncounterModalOverlay') closePjEncounterModal(); });
  bind('pjContactModalClose', closePjContactModal);
  document.getElementById('pjContactModalOverlay')?.addEventListener('click', (e) => { if (e.target.id === 'pjContactModalOverlay') closePjContactModal(); });
  bind('pjPeopleClose', closePjDirectory);
  document.getElementById('pjPeopleOverlay')?.addEventListener('click', (e) => { if (e.target.id === 'pjPeopleOverlay') closePjDirectory(); });
  bind('pjFilterContacts', () => { peopleViewMode = peopleViewMode === 'contacts' ? 'all' : 'contacts'; renderPjDirectory(); });
  bind('pjFilterEncounters', () => { peopleViewMode = peopleViewMode === 'encounters' ? 'all' : 'encounters'; renderPjDirectory(); });
  bind('btnPjFindDuplicates', () => openPjMergeModal());
  document.getElementById('pjPeopleSearch')?.addEventListener('input', (e) => { peopleFilter = e.target.value; renderPjDirectory(); });
  document.getElementById('pjPeopleList')?.addEventListener('click', (e) => {
    const it = e.target.closest('.pj-dir-item');
    if (it) { selectedPersonId = it.dataset.pid; renderPjPersonDetail(); e.currentTarget.querySelectorAll('.pj-dir-item').forEach((n) => n.classList.toggle('active', n === it)); }
  });
  document.getElementById('pjPeopleMain')?.addEventListener('click', (e) => {
    const cp = e.target.closest('.pj-contact-copy'); if (cp?.dataset.copy) return copyToClipboard(cp.dataset.copy, 'Copied to clipboard');
    const qm = e.target.closest('#btnQuickMergeDup'); if (qm) return openPjMergeModal(qm.dataset.p1, qm.dataset.p2);
    const mm = e.target.closest('#btnManualMergePerson'); if (mm) return openPjMergeModal(mm.dataset.pid);
    const ep = e.target.closest('#btnEditCurrentProfile'); if (ep) return openPjProfile(ep.dataset.pid || selectedPersonId, 'details');
    const le = e.target.closest('#btnLogEncounterForPerson'); if (le) return openAddPjEncounter(le.dataset.pid || selectedPersonId, state.selectedDateStr || getTodayStr());
    const sc = e.target.closest('#btnSaveAsSavedContact');
    if (sc) {
      const p = getPjPeopleRegistry().find((x) => x.personId === (sc.dataset.pid || selectedPersonId));
      if (p) { const cs = loadPjContacts(); cs.push({ personId: p.personId, id: p.personId, name: p.name, phones: p.phones, emails: p.emails, tags: p.tags, isContact: true, source: 'manual' }); savePjContacts(cs); pjNotifyMutated(); showToast(`Saved "${p.name}"`); }
      return;
    }
    const rc = e.target.closest('#btnRemoveContactCard'); if (rc) return deletePjContact(rc.dataset.pid, { removeContactOnly: true });
    const dh = e.target.closest('#btnDeletePersonHistory'); if (dh) return deletePjContact(dh.dataset.pid, { deleteHistory: true });
  });

  bind('pjMergeModalClose', closePjMergeModal);
  document.getElementById('pjMergeModalOverlay')?.addEventListener('click', (e) => { if (e.target.id === 'pjMergeModalOverlay') closePjMergeModal(); });
  const mergeBody = document.getElementById('pjMergeModalBody');
  mergeBody?.addEventListener('click', (e) => {
    if (e.target.closest('#btnMergeAllDuplicates')) return mergeAllPjDuplicates();
    const pairBtn = e.target.closest('.btn-merge-dup-pair');
    if (pairBtn) {
      const sel = document.getElementById(`pjDupSelect_${pairBtn.dataset.idx}`)?.value || '';
      const [chosenPid, chosenName] = sel.split('::');
      const targetPid = chosenPid === pairBtn.dataset.p2 ? pairBtn.dataset.p2 : pairBtn.dataset.p1;
      const sourcePid = targetPid === pairBtn.dataset.p1 ? pairBtn.dataset.p2 : pairBtn.dataset.p1;
      return mergePjPeople(targetPid, sourcePid, chosenName);
    }
    if (e.target.closest('#btnExecuteManualMerge')) {
      const p1 = document.getElementById('pjManualMergeP1')?.value, p2 = document.getElementById('pjManualMergeP2')?.value;
      if (!p1 || !p2 || p1 === p2) return alert('Select two different people.');
      mergePjPeople(p1, p2);
    }
  });
  mergeBody?.addEventListener('change', (e) => {
    const keyMap = { pjCritPhone: 'phone', pjCritEmail: 'email', pjCritNameExact: 'nameExact', pjCritNameNoPhone: 'nameNoPhone', pjCritSimilarNoPhone: 'similarNoPhone', pjCritNameSimilar: 'nameSimilar' };
    if (keyMap[e.target.id]) { pjMeta.dupCriteria[keyMap[e.target.id]] = e.target.checked; savePjMeta(); renderPjMergeModal(); }
    else if (e.target.name === 'pjDupMatchMode') { pjMeta.dupCriteria.matchMode = e.target.value; savePjMeta(); renderPjMergeModal(); }
  });

  bind('pjCenterClose', closePjCenter);
  document.getElementById('pjCenterOverlay')?.addEventListener('click', (e) => { if (e.target.id === 'pjCenterOverlay') closePjCenter(); });
  document.getElementById('pjCenterTabs')?.addEventListener('click', (e) => { const tb = e.target.closest('.pj-center-tab'); if (tb) { pjActiveTab = tb.dataset.tab; renderPjCenter(); } });
  document.getElementById('pjCenterSearch')?.addEventListener('input', (e) => {
    if (pjActiveTab !== 'people' && pjActiveTab !== 'search') pjActiveTab = 'people';
    if (pjActiveTab === 'people') pjCenterPeopleSearch = e.target.value; else pjAdvSearchCriteria.query = e.target.value;
    renderPjCenter();
  });
  document.getElementById('pjCenterBody')?.addEventListener('click', (e) => {
    const rs = e.target.closest('[data-reschedule-fu]');
    if (rs) { e.stopPropagation(); openPjRescheduleModal({ pid: rs.dataset.rescheduleFu, source: rs.dataset.source, name: rs.dataset.name, due: rs.dataset.due, encId: rs.dataset.encId, encDate: rs.dataset.encDate }); return; }
    const st = e.target.closest('.pj-center-stat[data-tab]'); if (st) { pjActiveTab = st.dataset.tab; if (st.dataset.filter) pjCenterPeopleFilter = st.dataset.filter; renderPjCenter(); return; }
    const fav = e.target.closest('[data-toggle-fav]'); if (fav) { e.stopPropagation(); const pr = pjProfile(fav.dataset.toggleFav); pr.favorite = !pr.favorite; savePjMeta(); renderPjCenter(); return; }
    const hBtn = e.target.closest('[data-open-history]'); if (hBtn) { e.stopPropagation(); return openPjProfile(hBtn.dataset.openHistory, 'history'); }
    const eBtn = e.target.closest('[data-open-encounter]'); if (eBtn) { e.stopPropagation(); return openAddPjEncounter(eBtn.dataset.openEncounter, getTodayStr()); }
    const dpBtn = e.target.closest('[data-delete-person]'); if (dpBtn) { e.stopPropagation(); return deletePjContact(dpBtn.dataset.deletePerson); }
    const pBtn = e.target.closest('[data-open-profile]'); if (pBtn) { e.stopPropagation(); return openPjProfile(pBtn.dataset.openProfile, 'details'); }
    const pf = e.target.closest('[data-p-filter]'); if (pf) { pjCenterPeopleFilter = pf.dataset.pFilter; renderPjCenter(); return; }
    const ff = e.target.closest('[data-fu-filter]'); if (ff) { pjFuFilter = ff.dataset.fuFilter; renderPjCenter(); return; }
    const bh = e.target.closest('[data-bday-horizon]'); if (bh) { pjBdayHorizon = bh.dataset.bdayHorizon === 'all' ? 'all' : Number(bh.dataset.bdayHorizon); renderPjCenter(); return; }
    const as = e.target.closest('[data-adv-status]'); if (as) { pjAdvSearchCriteria.status = as.dataset.advStatus; renderPjCenter(); return; }
    const sv = e.target.closest('[data-open-smart-view]'); if (sv) {
      const t = sv.dataset.openSmartView;
      if (t === 'favorites') { pjCenterPeopleFilter = 'favorites'; pjActiveTab = 'people'; }
      else if (t === 'overdue') { pjFuFilter = 'overdue'; pjActiveTab = 'followups'; }
      else if (t === 'birthdays') { pjBdayHorizon = 30; pjActiveTab = 'birthdays'; }
      else if (t === 'missing-phone') { pjAdvSearchCriteria.missingPhone = true; pjActiveTab = 'search'; }
      else if (t === 'neglected') { pjCenterPeopleFilter = 'neglected'; pjActiveTab = 'people'; }
      else if (t === 'recent') { pjCenterPeopleSort = 'recent'; pjActiveTab = 'people'; }
      renderPjCenter(); return;
    }
    const av = e.target.closest('[data-apply-saved-view]'); if (av) { const v = pjMeta.savedViews[+av.dataset.applySavedView]; if (v) { pjAdvSearchCriteria.query = v.query || ''; pjActiveTab = 'search'; renderPjCenter(); } return; }
    const dv = e.target.closest('[data-delete-saved-view]'); if (dv && confirm('Delete saved view?')) { pjMeta.savedViews.splice(+dv.dataset.deleteSavedView, 1); savePjMeta(); renderPjCenter(); return; }
    const md = e.target.closest('[data-mark-fu-done]'); if (md) return markPjFollowUpDone(md.dataset.markFuDone, md.dataset.encId, md.dataset.encDate, 'done');
    const ro = e.target.closest('[data-reopen-fu]'); if (ro) return markPjFollowUpDone(ro.dataset.reopenFu, ro.dataset.encId, ro.dataset.encDate, 'open');
    const cl = e.target.closest('[data-clear-fu]'); if (cl) return clearPjFollowUp(cl.dataset.clearFu, cl.dataset.source, cl.dataset.encId, cl.dataset.encDate);
    const jd = e.target.closest('[data-jump-date]'); if (jd?.dataset.jumpDate) { closePjCenter(); emit('calendar:select-date', { dateStr: jd.dataset.jumpDate, animate: true }); }
  });

  bind('pjProfileClose', closePjProfile);
  document.getElementById('pjProfileModal')?.addEventListener('click', (e) => { if (e.target.id === 'pjProfileModal') closePjProfile(); });
  bind('pjGlobalSearchClose', closePjSearch);
  document.getElementById('pjGlobalSearchOverlay')?.addEventListener('click', (e) => { if (e.target.id === 'pjGlobalSearchOverlay') closePjSearch(); });
  document.getElementById('pjGlobalSearchInput')?.addEventListener('input', (e) => searchPjJournal(e.target.value));
  document.getElementById('pjGlobalSearchClear')?.addEventListener('click', () => { const i = document.getElementById('pjGlobalSearchInput'); if (i) { i.value = ''; searchPjJournal(''); i.focus(); } });
  document.getElementById('pjGlobalSearchFilters')?.addEventListener('click', (e) => {
    const p = e.target.closest('[data-filter]');
    if (!p) return;
    pjGlobalSearchFilter = p.dataset.filter;
    e.currentTarget.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === p));
    searchPjJournal(document.getElementById('pjGlobalSearchInput')?.value || '');
  });
  document.getElementById('pjGlobalSearchResults')?.addEventListener('click', (e) => {
    const pBtn = e.target.closest('[data-open-profile]'); if (pBtn) { closePjSearch(); return openPjProfile(pBtn.dataset.openProfile); }
    const eb = e.target.closest('[data-search-edit-enc]'); if (eb) { closePjSearch(); return openAddPjEncounter(eb.dataset.searchEncDay, eb.dataset.searchEditEnc); }
    const row = e.target.closest('[data-search-date]'); if (row) { closePjSearch(); emit('calendar:select-date', { dateStr: row.dataset.searchDate, animate: true }); }
  });

  // Reschedule modal: wire #pjReschedulePresets [data-days] + custom date confirm
  bind('pjRescheduleCloseBtn', closePjRescheduleModal);
  bind('pjRescheduleCancelBtn', closePjRescheduleModal);
  document.getElementById('pjRescheduleModalOverlay')?.addEventListener('click', (e) => { if (e.target.id === 'pjRescheduleModalOverlay') closePjRescheduleModal(); });
  document.querySelectorAll('#pjReschedulePresets [data-days], .pj-reschedule-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => executePjReschedule(addDaysToDateStr(getTodayStr(), parseInt(btn.dataset.days, 10) || 1)));
  });
  bind('pjRescheduleConfirmBtn', () => {
    const v = document.getElementById('pjRescheduleDateInput')?.value;
    if (v) executePjReschedule(v);
  });

  on('detail:updated', ({ mode, dateStr } = {}) => { if (mode === 'daily' && dateStr) renderPjDailySection(dateStr); });
  on('pj:open-profile', ({ personId } = {}) => openPjProfile(personId, 'details'));
  const reload = () => { loadPjMeta(); invalidatePjCache(); if (state.selectedDateStr) renderPjDailySection(state.selectedDateStr); };
  on('idb:ready', reload);
  on('sync:applied', reload);
  on('undo:restored', reload);
}
