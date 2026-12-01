import { DEBOUNCE_MS, KEYS } from '../core/constants.js';
import { getTodayStr, getFormattedDate, computeWeeksForMonth, genUniqueId, escapeHtml } from '../core/utils.js';
import { state, on, emit, registerFlushHandler, flushDebounced } from '../core/store.js';
import {
  appStorage, getData, deleteData, deleteWeekData,
  getCurrentData, saveCurrentData, pushUndo
} from '../core/storage.js';
import { showSavingPending, showSaved } from '../core/dom.js';
import { renderTaskList, copyTaskListPng, addTask, addTextCalendarEntry, clearTaskSelections } from '../engines/tasks.js';
import { renderHabits } from '../engines/habits.js';
import { renderLearningsSection, clearLearningSelections } from '../engines/learnings.js';

let debounceTimer = null;
let destinationRows = [];
let destinationClockTimer = null;

export function getUiSectionStates() {
  try { return JSON.parse(appStorage.getItem(KEYS.UI_SECTIONS) || '{}') || {}; } catch { return {}; }
}

export function setUiSectionState(id, collapsed) {
  const st = getUiSectionStates();
  st[id] = !!collapsed;
  appStorage.setItem(KEYS.UI_SECTIONS, JSON.stringify(st));
}

export function expandSectionIfCollapsed(sectionId) {
  const sec = document.getElementById(sectionId);
  if (sec?.classList.contains('collapsed')) {
    sec.classList.remove('collapsed');
    setUiSectionState(sectionId, false);
    sec.querySelector(':scope > .ui-section-header')?.setAttribute('aria-expanded', 'true');
  }
}

function gatherDetailData() {
  const cache = getCurrentData();
  const notes = document.getElementById('inputNotes')?.value ?? '';
  if (state.selectionMode === 'weekly') {
    const wNotes = document.getElementById('inputNotesWeek')?.value ?? notes;
    return { tasks: cache.tasks || [], notes: wNotes, learnings: cache.learnings || [], textCalendar: cache.textCalendar || [] };
  }
  const dayTitle = document.getElementById('inputDayTitle')?.value?.trim() ?? '';
  return {
    tasks: cache.tasks || [], notes, dayTitle, holiday: false,
    attachments: cache.attachments || [], learnings: cache.learnings || [],
    habits: cache.habits || [], textCalendar: cache.textCalendar || []
  };
}

export function performDetailSave() {
  clearTimeout(debounceTimer);
  debounceTimer = null;
  if (state.isUpdatingFromCode) return;
  if (state.selectionMode === 'daily' && !state.selectedDateStr) return;
  if (state.selectionMode === 'weekly' && !state.selectedWeekId) return;
  saveCurrentData(gatherDetailData());
}

export function scheduleDetailSave() {
  showSavingPending();
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => { debounceTimer = null; performDetailSave(); }, DEBOUNCE_MS);
}

registerFlushHandler(() => { if (debounceTimer) performDetailSave(); });

export function updateDetailPanel(data, ds) {
  state.isUpdatingFromCode = true;
  const detailDate = document.getElementById('detailDate');
  const labelNotes = document.getElementById('labelNotes');
  const inNotes = document.getElementById('inputNotes');
  const inTitle = document.getElementById('inputDayTitle');
  if (detailDate) {
    detailDate.innerHTML = `<span>${getFormattedDate(ds)}${ds === getTodayStr() ? ' (Today)' : ''}</span><button class="detail-close-btn" data-close="1" title="Backup &amp; Close" aria-label="Backup and close">&#10005;</button>`;
  }
  if (labelNotes) labelNotes.textContent = 'Notes for the Day';
  if (inNotes) inNotes.placeholder = 'Write your notes, reflections, or ideas for this day...';
  const d = data || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
  state.currentDataCache = structuredClone(d);
  renderTaskList(d.tasks);
  if (inNotes) inNotes.value = d.notes || '';
  if (inTitle) inTitle.value = d.dayTitle || '';
  renderHabits();
  emit('detail:updated', { mode: 'daily', dateStr: ds, data: d });
  requestAnimationFrame(() => { state.isUpdatingFromCode = false; });
}

export function updateDetailPanelWeek(data, wid) {
  state.isUpdatingFromCode = true;
  const ws = computeWeeksForMonth(state.currentYear, state.currentMonth);
  const wk = ws.find((w) => w.id === wid);
  let title = wid;
  const days = wk?.dates || wk?.days || [];
  if (days.length) {
    const fp = days[0].split('-').map(Number), lp = days[days.length - 1].split('-').map(Number);
    const mn = new Date(fp[0], fp[1] - 1, fp[2]).toLocaleDateString('en-US', { month: 'long' });
    title = `Week ${wk.weekNum || wk.index || 1} \u00b7 ${mn} ${fp[2]}\u2013${lp[2]}, ${fp[0]}`;
  }
  const detailDate = document.getElementById('detailDate');
  if (detailDate) detailDate.innerHTML = `<span>${title}</span><span class="detail-mode-badge weekly">Weekly</span><button class="detail-close-btn" data-close="1" title="Backup &amp; Close">&#10005;</button>`;
  const d = data || { tasks: [], notes: '' };
  state.currentDataCache = structuredClone(d);
  renderTaskList(d.tasks);
  const inNotes = document.getElementById('inputNotes');
  const inWeekNotes = document.getElementById('inputNotesWeek');
  if (inNotes) inNotes.value = d.notes || '';
  if (inWeekNotes) inWeekNotes.value = d.notes || '';
  const inTitle = document.getElementById('inputDayTitle');
  if (inTitle) inTitle.value = '';
  renderHabits();
  emit('detail:updated', { mode: 'weekly', weekId: wid, data: d });
  requestAnimationFrame(() => { state.isUpdatingFromCode = false; });
}

function clearEntry() {
  if (state.selectionMode === 'daily' && state.selectedDateStr) {
    if (!confirm(`Delete all tasks and notes for ${getFormattedDate(state.selectedDateStr)}?`)) return;
    pushUndo('Clear entry');
    deleteData(state.selectedDateStr);
    state.currentDataCache = { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [], textCalendar: [] };
    state.activeTaskId = null;
    updateDetailPanel(state.currentDataCache, state.selectedDateStr);
    emit('cell:update', { dateStr: state.selectedDateStr, pop: true });
  } else if (state.selectionMode === 'weekly' && state.selectedWeekId) {
    if (!confirm(`Delete all tasks and notes for ${state.selectedWeekId}?`)) return;
    pushUndo('Clear week');
    deleteWeekData(state.selectedWeekId);
    state.currentDataCache = { tasks: [], notes: '' };
    state.activeTaskId = null;
    updateDetailPanelWeek(state.currentDataCache, state.selectedWeekId);
    emit('week:update', { weekId: state.selectedWeekId, pop: true });
  } else return;
  showSaved();
  renderLearningsSection();
  clearTaskSelections();
  clearLearningSelections();
  emit('data:mutated', { source: 'detail' });
}

function copyNotesToClipboard() {
  const data = getCurrentData();
  const notes = (state.selectionMode === 'weekly' ? document.getElementById('inputNotesWeek')?.value : document.getElementById('inputNotes')?.value)?.trim() || '';
  const tasks = data.tasks || [];
  if (!notes && !tasks.length) { alert('Nothing to copy.'); return; }
  let text = state.selectionMode === 'daily' && state.selectedDateStr
    ? `Date: ${getFormattedDate(state.selectedDateStr)}\n`
    : (state.selectionMode === 'weekly' && state.selectedWeekId ? `Week: ${state.selectedWeekId}\n` : '');
  if (tasks.length) {
    text += `\nTasks (${tasks.filter((t) => t.status === 'done').length}/${tasks.length} done):\n`;
    tasks.forEach((t) => {
      text += `${t.status === 'done' ? '\u2713' : '\u25cb'} [${(t.priority || 'med').toUpperCase()}] ${t.text || '(empty)'}${t.estimatedMinutes ? ` (${t.estimatedMinutes} min)` : ''}\n`;
    });
  }
  if (notes) text += `\nNotes:\n${notes}\n`;
  const btn = document.getElementById('btnCopy');
  navigator.clipboard?.writeText(text).then(() => {
    if (!btn) return;
    const orig = btn.textContent;
    btn.textContent = '\u2713 Copied!';
    btn.style.color = 'var(--success)';
    setTimeout(() => { btn.textContent = orig; btn.style.color = ''; }, 1500);
  }).catch(() => prompt('Copy manually:', text));
}

function initCollapsibleSections() {
  const wrapGroup = (id, title, icon, els, extra = '') => {
    if (document.getElementById(id)) return;
    const valid = els.filter(Boolean);
    if (!valid.length || !valid[0].parentNode) return;
    const sec = document.createElement('div');
    sec.className = `ui-section ${extra}`.trim(); sec.id = id;
    const hdr = document.createElement('div');
    hdr.className = 'ui-section-header';
    hdr.innerHTML = `<div class="ui-section-title"><button class="ui-section-chevron" type="button">&#9662;</button><span>${icon} ${title}</span></div>`;
    const body = document.createElement('div'); body.className = 'ui-section-body';
    valid[0].parentNode.insertBefore(sec, valid[0]);
    sec.append(hdr, body);
    valid.forEach((node) => body.append(node));
  };

  const calLayout = document.querySelector('.calendar-layout');
  if (calLayout && !document.getElementById('calendarSection')) {
    wrapGroup('calendarSection', 'Calendar', '&#128197;', [calLayout], 'compact');
  }
  wrapGroup('tasksSection', 'Tasks', '&#128221;', [
    document.querySelector('.add-task-row'),
    document.getElementById('taskToolbar'),
    document.getElementById('textCalendarActions'),
    document.getElementById('taskList')
  ]);
  wrapGroup('habitsCollapsibleSection', 'Habits', '&#128293;', [document.getElementById('habitsSection')], 'daily-only');
  wrapGroup('dayNotesSection', 'Notes for the Day', '&#128466;&#65039;', [document.querySelector('.text-area-group.daily-only')], 'daily-only');
  wrapGroup('weekNotesSection', 'Notes for the Week', '&#128466;&#65039;', [document.querySelector('.text-area-group.weekly-only')], 'weekly-only');

  document.querySelectorAll('.ui-section').forEach((sec) => {
    if (sec.id === 'statsBar') return;
    const hdr = sec.querySelector(':scope > .ui-section-header');
    const body = sec.querySelector(':scope > .ui-section-body');
    if (!hdr || !body) return;
    const id = sec.id || (`sec_${Math.random().toString(36).slice(2)}`);
    sec.id = id;
    const collapsedDefault = id !== 'calendarSection';
    sec.classList.toggle('collapsed', collapsedDefault);
    hdr.setAttribute('role', 'button'); hdr.setAttribute('tabindex', '0');
    hdr.setAttribute('aria-expanded', collapsedDefault ? 'false' : 'true');
    const toggle = () => {
      const next = !sec.classList.contains('collapsed');
      sec.classList.toggle('collapsed', next);
      setUiSectionState(id, next);
      hdr.setAttribute('aria-expanded', next ? 'false' : 'true');
    };
    hdr.addEventListener('click', (e) => {
      if (!e.target.closest('button,select,input,textarea,label,.learnings-deck-filter,[data-no-collapse]')) toggle();
    });
    hdr.querySelector('.ui-section-chevron')?.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
    hdr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
}

function parseTravelMinutes(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return null;
  let m = /^(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in(?:ute)?s?)?)?$/.exec(s);
  if (m) return Math.max(0, parseFloat(m[1]) * 60 + (m[2] ? parseFloat(m[2]) : 0));
  m = /^(\d{1,4}):(\d{1,2})$/.exec(s);
  if (m) return Math.max(0, parseInt(m[1], 10) * 60 + Math.min(59, parseInt(m[2], 10)));
  m = /^(\d+(?:\.\d+)?)\s*m(?:in(?:ute)?s?)?$/.exec(s);
  if (m) return Math.max(0, parseFloat(m[1]));
  const n = parseFloat(s);
  return isFinite(n) ? Math.max(0, n * 60) : null;
}

function formatDestDur(mins) {
  if (mins === null) return '\u2014';
  const total = Math.round(mins), h = Math.floor(total / 60), m = total % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

function saveDestinations() {
  try { appStorage.setItem(KEYS.DESTINATION_TIMES, JSON.stringify(destinationRows.map((x) => ({ id: x.id, name: x.name, travel: x.travel })))); } catch {}
}

function updateDestinationComputeds() {
  const now = new Date();
  const fmtDate = (d) => d.toLocaleDateString(undefined, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  const fmtTime = (d) => d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const lc = document.getElementById('destinationLocalClock');
  const ld = document.getElementById('destinationLocalDate');
  if (lc) lc.textContent = fmtTime(now);
  if (ld) ld.textContent = fmtDate(now);
  const rowsEl = document.getElementById('destinationRows');
  if (!rowsEl) return;
  const rowNodes = rowsEl.querySelectorAll('[data-destination-id]');
  let cum = 0;
  destinationRows.forEach((d, i) => {
    const mins = parseTravelMinutes(d.travel);
    if (mins !== null) cum += mins;
    const row = rowNodes[i]; if (!row) return;
    const arr = mins === null ? null : new Date(now.getTime() + cum * 60000);
    const clk = row.querySelector('[data-clock]');
    const meta = row.querySelector('.destination-meta');
    if (clk) clk.textContent = arr ? fmtTime(arr) : '\u2014';
    if (meta) meta.textContent = arr ? `Arrives ${fmtDate(arr)} \u00b7 ${formatDestDur(mins)} from previous` : 'Arrives Enter travel time';
  });
}

export function renderDestinationTimes() {
  const rowsEl = document.getElementById('destinationRows');
  const cnt = document.getElementById('destinationCount');
  if (!rowsEl) return;
  if (cnt) cnt.textContent = `${destinationRows.length} destination${destinationRows.length === 1 ? '' : 's'}`;
  rowsEl.innerHTML = destinationRows.map((d, i) => `
    <div class="destination-row" data-destination-id="${escapeHtml(d.id)}">
      <div class="destination-name-col"><div class="destination-name-row"><button class="destination-remove" type="button" data-remove="1" title="Remove destination" aria-label="Remove destination">&#10005;</button><input class="destination-input destination-name-input" data-field="name" value="${escapeHtml(d.name)}" placeholder="Destination ${i + 1}"></div><div class="destination-meta">Arrives Enter travel time</div></div>
      <input class="destination-input destination-travel-input" data-field="travel" value="${escapeHtml(d.travel)}" placeholder="Travel time (e.g. 2h 30m)">
      <div class="destination-clock" data-clock>\u2014</div>
    </div>`).join('');
  updateDestinationComputeds();
}

export function initDetailPanel() {
  initCollapsibleSections();
  try {
    const arr = JSON.parse(appStorage.getItem(KEYS.DESTINATION_TIMES) || '[]');
    destinationRows = Array.isArray(arr) ? arr.map((x) => ({ id: x.id || genUniqueId('dest_'), name: x.name || 'Destination', travel: x.travel == null ? '' : String(x.travel) })).filter((x) => x.name.trim()) : [];
  } catch { destinationRows = []; }

  const rowsEl = document.getElementById('destinationRows');
  renderDestinationTimes();
  document.getElementById('destinationAddBtn')?.addEventListener('click', () => {
    destinationRows.push({ id: genUniqueId('dest_'), name: `Destination ${destinationRows.length + 1}`, travel: '' });
    saveDestinations(); renderDestinationTimes();
    setTimeout(() => { const n = document.querySelector(`[data-destination-id="${destinationRows.at(-1).id}"] .destination-name-input`); n?.focus(); n?.select(); }, 0);
  });
  rowsEl?.addEventListener('input', (e) => {
    const d = destinationRows.find((x) => x.id === e.target.closest('[data-destination-id]')?.dataset.destinationId);
    if (!d) return;
    if (e.target.dataset.field === 'name') d.name = e.target.value;
    if (e.target.dataset.field === 'travel') d.travel = e.target.value;
    saveDestinations(); updateDestinationComputeds();
  });
  rowsEl?.addEventListener('click', (e) => {
    if (!e.target.closest('[data-remove]')) return;
    const id = e.target.closest('[data-destination-id]')?.dataset.destinationId;
    destinationRows = destinationRows.filter((x) => x.id !== id);
    saveDestinations(); renderDestinationTimes();
  });
  clearInterval(destinationClockTimer);
  destinationClockTimer = setInterval(updateDestinationComputeds, 1000);

  document.getElementById('btnAddTask')?.addEventListener('click', () => addTask());
  document.getElementById('btnTaskListPng')?.addEventListener('click', copyTaskListPng);
  document.getElementById('btnAddTextCalendar')?.addEventListener('click', addTextCalendarEntry);
  document.getElementById('btnTopAddText')?.addEventListener('click', addTextCalendarEntry);
  document.getElementById('btnClear')?.addEventListener('click', clearEntry);
  document.getElementById('btnCopy')?.addEventListener('click', copyNotesToClipboard);
  document.getElementById('detailDate')?.addEventListener('click', (e) => {
    if (e.target.closest('.detail-close-btn')) { e.preventDefault(); emit('app:close-with-backup'); }
  });

  ['inputNotes', 'inputNotesWeek'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => { if (!state.isUpdatingFromCode) scheduleDetailSave(); });
  });
  document.getElementById('inputDayTitle')?.addEventListener('input', () => {
    if (!state.isUpdatingFromCode && state.selectionMode === 'daily' && state.selectedDateStr) scheduleDetailSave();
  });

  on('detail:schedule-save', () => scheduleDetailSave());
  on('ui:section-expanded', ({ id }) => setUiSectionState(id, false));
  on('data:mutated', (p) => {
    if (p?.source === 'storage' || p?.source === 'wtb') return;
    if (state.selectionMode === 'daily' && state.selectedDateStr && (!p?.dates || p.dates.includes(state.selectedDateStr))) {
      updateDetailPanel(getData(state.selectedDateStr) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] }, state.selectedDateStr);
    }
  });
}
