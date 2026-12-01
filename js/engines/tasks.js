import { KEYS, MIME, TASK_PLACEHOLDER, TIMEBLOCK_DEFS } from '../core/constants.js';
import {
  genUniqueId, escapeHtml, firstLineOf, renderMarkdown,
  addDaysToDateStr, getFormattedDate, getDeferMultiplierSelectHtml
} from '../core/utils.js';
import { state, on, emit, flushDebounced } from '../core/store.js';
import {
  appStorage, getData, saveData, deleteData, isDayEmpty,
  getCurrentData, saveCurrentData, deferTask, pushUndo,
  pruneEisenItemGlobal, getTaskLocations, recordTaskLocation,
  recordDeletedTaskId
} from '../core/storage.js';
import { showSaved, copyToClipboard, exportElementPng } from '../core/dom.js';
import { scheduleCloudPush } from '../core/sync.js';

let currentDraggingTaskId = null;
let toolbarPointerDown = false;
let pendingFileTargetTaskId = null;
let textCalendarDragSrc = null;
let textCalendarDebounceTimer = null;

export function parseTaskTimeblock(text) {
  if (!text) return 'unscheduled';
  const line = String(text).split('\n')[0] || '';
  const m = line.match(/@(\d{1,2})(?::\d{2})?(am|pm)?(?:-\d{1,2})?\b/i);
  if (!m) return 'unscheduled';
  let hour = parseInt(m[1], 10);
  const mer = (m[2] || '').toLowerCase();
  if (mer === 'pm' && hour < 12) hour += 12;
  if (mer === 'am' && hour === 12) hour = 0;
  if (isNaN(hour) || hour < 0 || hour > 24) return 'unscheduled';
  if (hour === 24) hour = 21;
  return String(Math.min(21, Math.floor(hour / 3) * 3));
}

export function applyTaskTimeblock(text, blockId) {
  const lines = String(text || '').split('\n');
  let first = (lines[0] || '').replace(/\s*@\d{1,2}(?::\d{2})?(am|pm)?(?:-\d{1,2})?\b/gi, '').trimEnd();
  if (blockId && blockId !== 'unscheduled') first = first ? `${first} @${blockId}` : `@${blockId}`;
  return [first, ...lines.slice(1)].join('\n');
}

export function getTaskShortform(task) {
  const raw = typeof task === 'string' ? task : (task?.text || '');
  if (!raw.trim()) return 'Untitled';
  let first = raw.split('\n')[0].trim()
    .replace(/@\d{1,2}(?::\d{2})?(?:am|pm)?(?:-\d{1,2})?\b/gi, '')
    .replace(/^[-*+]\s+/, '').replace(/^\[[ xX]\]\s*/, '').trim();
  if (!first) return 'Untitled';
  return first.length > 16 ? `${first.slice(0, 13).trim()}...` : first;
}

export function sortTasksForDisplay(tasks) {
  return (tasks || []).slice().sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0));
}

export function autoResizeTextarea(el) {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

function buildTaskMetaHTML(task) {
  let meta = '';
  const tbId = parseTaskTimeblock(task.text);
  if (tbId && tbId !== 'unscheduled') {
    const def = TIMEBLOCK_DEFS.find((d) => d.id === tbId);
    meta += `<span class="task-meta-pill task-tb-pill" title="Timeblock: ${escapeHtml(def?.label || '')}">\u23f1 ${escapeHtml(def ? def.shortLabel : `${tbId}-${Number(tbId) + 3}`)}</span>`;
  }
  const em = task.estimatedMinutes;
  if (em !== null && em !== undefined && em !== '') meta += `<span class="task-meta-pill" title="Estimated minutes">${em}m</span>`;
  const fc = (task.attachments || []).length;
  if (fc > 0) meta += `<span class="task-meta-pill" title="Attachments">\ud83d\udcce ${fc}</span>`;
  return meta;
}

function refreshTaskRowMeta(id) {
  const row = document.querySelector(`#taskList .task-item[data-id="${id}"] .task-row-meta`);
  const t = (getCurrentData().tasks || []).find((x) => x.id === id);
  if (row && t) row.innerHTML = buildTaskMetaHTML(t);
}

function anySelectionActive() {
  return state.selectedTaskIds.size > 0 || state.selectedLearningKeys.size > 0
    || state.selectedEisenIds.size > 0 || state.selectedEisenSourceIds.size > 0;
}

function expandTasksSectionIfCollapsed() {
  const sec = document.getElementById('tasksSection');
  if (sec?.classList.contains('collapsed')) {
    sec.classList.remove('collapsed');
    emit('ui:section-expanded', { id: 'tasksSection' });
  }
}

export function setActiveTask(id) {
  if (state.activeTaskId === id) return;
  state.activeTaskId = id;
  document.querySelectorAll('#taskList .task-item').forEach((n) => n.classList.toggle('active-task', n.dataset.id === id));
  renderTaskToolbar();
}

export function clearTaskSelections() {
  state.selectedTaskIds.clear();
  document.querySelectorAll('.task-item.selected,.task-select-box.selected').forEach((n) => n.classList.remove('selected'));
  renderTaskToolbar();
}

function toggleTaskSelection(id) {
  if (state.selectedTaskIds.has(id)) state.selectedTaskIds.delete(id);
  else state.selectedTaskIds.add(id);
  const on = state.selectedTaskIds.has(id);
  const sel = document.querySelector(`.task-select-box[data-id="${id}"]`);
  if (sel) { sel.classList.toggle('selected', on); sel.closest('.task-item')?.classList.toggle('selected', on); }
  renderTaskToolbar();
}

function selectAllTasks(forceSelect) {
  const incTasks = (getCurrentData().tasks || []).filter((t) => t.status !== 'done');
  if (!incTasks.length) return;
  const shouldSelect = typeof forceSelect === 'boolean' ? forceSelect : state.selectedTaskIds.size < incTasks.length;
  state.selectedTaskIds.clear();
  document.querySelectorAll('.task-item.selected,.task-select-box.selected').forEach((n) => n.classList.remove('selected'));
  if (shouldSelect) {
    incTasks.forEach((t) => {
      state.selectedTaskIds.add(t.id);
      const sb = document.querySelector(`.task-select-box[data-id="${t.id}"]`);
      sb?.classList.add('selected');
      sb?.closest('.task-item')?.classList.add('selected');
    });
  }
  renderTaskToolbar();
}

export function renderTaskToolbar() {
  const tb = document.getElementById('taskToolbar');
  const titleEl = document.getElementById('taskToolbarTitle');
  const actionsEl = document.getElementById('taskToolbarActions');
  const filesEl = document.getElementById('taskToolbarFiles');
  if (!tb || !titleEl || !actionsEl || !filesEl) return;

  const data = getCurrentData();
  if (state.selectedTaskIds.size > 0) {
    const n = state.selectedTaskIds.size;
    const incTasks = (data.tasks || []).filter((t) => t.status !== 'done');
    const allSel = incTasks.length > 0 && n >= incTasks.length;
    tb.classList.remove('disabled');
    titleEl.textContent = `${n}${n === 1 ? ' task' : ' tasks'} selected`;
    titleEl.classList.remove('empty');
    filesEl.innerHTML = '';
    actionsEl.innerHTML = `
      <button class="task-toolbar-btn" data-tt="bulk-select-all" title="${allSel ? 'Deselect all tasks' : 'Select all tasks'}">${allSel ? '&#9744; Deselect All' : '&#9745; Select All'}</button>
      <button class="task-toolbar-btn success" data-tt="bulk-done">&#10003; Done</button>
      <button class="task-toolbar-btn" data-tt="bulk-todo">&#9675; Todo</button>
      <div class="task-defer-group">${getDeferMultiplierSelectHtml('taskBulkDeferMult', state.currentTaskDeferMult)}<button class="task-defer-btn neg" data-tt="bulk-defer" data-days="-1">&#8722;1d</button><button class="task-defer-btn neg" data-tt="bulk-defer" data-days="-7">&#8722;1w</button><button class="task-defer-btn neg" data-tt="bulk-defer" data-days="-30">&#8722;1m</button><button class="task-defer-btn" data-tt="bulk-defer" data-days="1">+1d</button><button class="task-defer-btn" data-tt="bulk-defer" data-days="7">+1w</button><button class="task-defer-btn" data-tt="bulk-defer" data-days="30">+1m</button></div>
      <button class="task-toolbar-btn danger" data-tt="bulk-delete">&#128465; Delete</button>
      <button class="task-toolbar-btn" data-tt="bulk-clear">&#10005; Clear</button>`;
    return;
  }

  const t = (data.tasks || []).find((x) => x.id === state.activeTaskId);
  if (!t) {
    state.activeTaskId = null;
    const incTasks = (data.tasks || []).filter((x) => x.status !== 'done');
    if (incTasks.length > 0) {
      tb.classList.remove('disabled');
      titleEl.textContent = 'Select tasks or edit';
      titleEl.classList.add('empty');
      filesEl.innerHTML = '';
      actionsEl.innerHTML = `<button class="task-toolbar-btn" data-tt="bulk-select-all" title="Select all incomplete tasks">&#9745; Select All (${incTasks.length})</button>`;
      return;
    }
    tb.classList.add('disabled');
    titleEl.textContent = 'Select a task to edit it';
    titleEl.classList.add('empty');
    filesEl.innerHTML = '';
    actionsEl.innerHTML = '';
    return;
  }

  tb.classList.remove('disabled');
  const txt = String(t.text || '').split('\n')[0].trim();
  titleEl.textContent = t.draft === true ? (txt || '(draft task)') : (txt || '(untitled task)');
  titleEl.classList.toggle('empty', !txt && t.draft !== true);
  const em = (t.estimatedMinutes == null || t.estimatedMinutes === '') ? '' : t.estimatedMinutes;
  actionsEl.innerHTML = `
    <button class="task-toolbar-btn" data-tt="bulk-select-all" title="Select all tasks">&#9745; Select All</button>
    <select class="task-timeblock-select" id="ttTimeblock" title="Timeblock">${TIMEBLOCK_DEFS.map((d) => `<option value="${d.id}">&#9201; ${escapeHtml(d.label)}</option>`).join('')}</select>
    <input type="number" class="task-estimated" id="ttEstimated" value="${em}" placeholder="min" min="0" step="1" title="Estimated minutes">
    <div class="task-defer-group">${getDeferMultiplierSelectHtml('taskSingleDeferMult', state.currentTaskDeferMult)}<button class="task-defer-btn neg" data-tt="defer" data-days="-1">&minus;1d</button><button class="task-defer-btn neg" data-tt="defer" data-days="-7">&minus;1w</button><button class="task-defer-btn neg" data-tt="defer" data-days="-30">&minus;1m</button><button class="task-defer-btn" data-tt="defer" data-days="1">+1d</button><button class="task-defer-btn" data-tt="defer" data-days="7">+1w</button><button class="task-defer-btn" data-tt="defer" data-days="30">+1m</button></div>
    <button class="task-attach" data-tt="attach" title="Attach a file path">&#128206;</button>
    <button class="task-delete" data-tt="delete" title="Delete task">&#10005;</button>`;
  const selTb = document.getElementById('ttTimeblock');
  if (selTb) selTb.value = parseTaskTimeblock(t.text) || 'unscheduled';
  filesEl.innerHTML = (t.attachments || []).map((p) => `<div class="file-path-chip"><span>${escapeHtml(p)}</span><button type="button" class="file-path-copy" title="Copy path">&#128203;</button><button type="button" class="file-path-remove" title="Remove">&#10005;</button></div>`).join('');
}

export function renderTextCalendarList(texts) {
  const listEl = document.getElementById('taskList');
  if (!listEl) return;
  const arr = Array.isArray(texts) ? texts.filter((x) => typeof x === 'string') : [];
  listEl.innerHTML = `<div class="text-calendar-list">${arr.length ? arr.map((x, i) => `
    <div class="text-calendar-row" data-text-index="${i}" draggable="true">
      <span class="text-calendar-drag-handle" title="Drag to reorder">&#x283F;</span>
      <span class="text-calendar-index">${i + 1}</span>
      <input class="text-calendar-input" data-text-index="${i}" type="text" maxlength="160" value="${escapeHtml(x)}" placeholder="Day text...">
      <div class="text-calendar-actions-cell">
        <button type="button" class="text-calendar-move-btn" data-text-move-up="${i}"${i === 0 ? ' disabled' : ''}>&#9650;</button>
        <button type="button" class="text-calendar-move-btn" data-text-move-down="${i}"${i === arr.length - 1 ? ' disabled' : ''}>&#9660;</button>
        <button type="button" class="text-calendar-delete" data-text-delete="${i}" title="Delete text">&#10005;</button>
      </div>
    </div>`).join('') : '<div class="text-calendar-empty">No day text yet. Click "Add Day Text" to add the first one.</div>'}</div>`;
}

function getTextCalendarData() {
  if (state.selectionMode !== 'daily' || !state.selectedDateStr) return [];
  const d = getCurrentData();
  return Array.isArray(d.textCalendar) ? d.textCalendar : [];
}

function saveTextCalendarList(arr, rerender = true) {
  if (state.selectionMode !== 'daily' || !state.selectedDateStr) return;
  const data = getCurrentData();
  data.textCalendar = (Array.isArray(arr) ? arr : []).map((x) => String(x ?? ''));
  state.currentDataCache = structuredClone(data);
  if (!isDayEmpty(data)) saveData(state.selectedDateStr, data);
  else deleteData(state.selectedDateStr);
  if (rerender) renderTextCalendarList(data.textCalendar);
  emit('cell:update', { dateStr: state.selectedDateStr, pop: true });
  showSaved();
}

export function addTextCalendarEntry() {
  if (state.selectionMode !== 'daily' || !state.selectedDateStr) return;
  const arr = getTextCalendarData().slice();
  arr.push('');
  saveTextCalendarList(arr, true);
  const inputs = document.querySelectorAll('#taskList .text-calendar-input');
  const last = inputs[inputs.length - 1];
  if (last) { last.focus(); last.scrollIntoView({ block: 'nearest' }); }
}

export function moveTaskToPosition(taskId, targetBlockId, targetTaskId, dropPosition) {
  const data = getCurrentData();
  data.tasks = data.tasks || [];
  const idx = data.tasks.findIndex((t) => t.id === taskId);
  if (idx === -1) return;
  pushUndo('Move task');
  const task = data.tasks[idx];
  if (targetBlockId != null) task.text = applyTaskTimeblock(task.text, targetBlockId);
  if (targetTaskId && targetTaskId !== taskId) {
    const [removed] = data.tasks.splice(idx, 1);
    const tIdx = data.tasks.findIndex((t) => t.id === targetTaskId);
    if (tIdx !== -1) data.tasks.splice(dropPosition === 'before' ? tIdx : tIdx + 1, 0, removed);
    else data.tasks.push(removed);
  }
  state.currentDataCache = structuredClone(data);
  saveCurrentData(data);
  renderTaskList(data.tasks);
  renderTaskToolbar();
}

export function toggleTaskStatus(id) {
  pushUndo('Toggle status');
  const data = getCurrentData();
  const t = data.tasks?.find((x) => x.id === id);
  if (!t) return;
  t.status = t.status === 'done' ? 'todo' : 'done';
  state.currentDataCache = structuredClone(data);
  saveCurrentData(data);
  renderTaskList(data.tasks);
  emit('eisen:render');
}

export function deleteTask(id) {
  if (!id) return;
  recordDeletedTaskId(id);
  pushUndo('Delete task');
  const rowEl = document.querySelector(`#taskList .task-item[data-id="${id}"]`);
  const data = getCurrentData();
  data.tasks = (data.tasks || []).filter((t) => t.id !== id);
  state.selectedTaskIds.delete(id);
  if (state.activeTaskId === id) state.activeTaskId = null;
  renderTaskToolbar();
  state.currentDataCache = structuredClone(data);
  saveCurrentData(data);

  const delLoc = getTaskLocations()[id];
  if (delLoc?.dateStr && delLoc.dateStr !== (state.selectionMode === 'daily' ? state.selectedDateStr : null)) {
    const od = getData(delLoc.dateStr);
    if (od?.tasks?.some((x) => x.id === id)) {
      od.tasks = od.tasks.filter((x) => x.id !== id);
      if (!isDayEmpty(od)) saveData(delLoc.dateStr, od); else deleteData(delLoc.dateStr);
    }
  }
  pruneEisenItemGlobal('task', id, null);
  scheduleCloudPush(50);
  const finish = () => { renderTaskList(data.tasks); emit('eisen:render'); };
  if (rowEl) {
    let done = false;
    const fin = () => { if (!done) { done = true; finish(); } };
    rowEl.classList.add('task-exit');
    rowEl.addEventListener('animationend', fin, { once: true });
    setTimeout(fin, 220);
  } else finish();
}

function addTaskCommon(afterId, blockId = null) {
  expandTasksSectionIfCollapsed();
  const data = getCurrentData();
  const emptyDraft = data.tasks?.find((t) => !t.text || !t.text.trim());
  if (emptyDraft) {
    if (blockId && blockId !== 'unscheduled') emptyDraft.text = applyTaskTimeblock(emptyDraft.text, blockId);
    state.activeTaskId = emptyDraft.id;
    state.currentDataCache = structuredClone(data);
    renderTaskList(data.tasks);
    setTimeout(() => {
      const ta = document.querySelector(`#taskList [data-id="${emptyDraft.id}"] .task-text`);
      if (ta) { ta.focus(); if (blockId && blockId !== 'unscheduled') try { ta.setSelectionRange(0, 0); } catch {} autoResizeTextarea(ta); }
    }, 50);
    return;
  }
  pushUndo('Add task');
  data.tasks = data.tasks || [];
  const initText = (blockId && blockId !== 'unscheduled') ? ` @${blockId}` : '';
  const nt = { id: genUniqueId('t_'), text: initText, priority: 'medium', status: 'todo', attachments: [], votes: 0, estimatedMinutes: null, draft: true };
  if (afterId) {
    const i = data.tasks.findIndex((t) => t.id === afterId);
    if (i !== -1) data.tasks.splice(i + 1, 0, nt); else data.tasks.push(nt);
  } else data.tasks.push(nt);
  state.activeTaskId = nt.id;
  state.currentDataCache = structuredClone(data);
  renderTaskList(data.tasks);
  setTimeout(() => {
    const ta = document.querySelector(`#taskList [data-id="${nt.id}"] .task-text`);
    if (ta) { ta.focus(); if (initText) try { ta.setSelectionRange(0, 0); } catch {} autoResizeTextarea(ta); }
    const row = document.querySelector(`#taskList .task-item[data-id="${nt.id}"]`);
    if (row) { row.classList.add('task-enter'); setTimeout(() => row.classList.remove('task-enter'), 300); }
  }, 50);
}

export function addTask(afterId) { addTaskCommon(afterId, null); }
export function addTaskInTimeblock(blockId) { addTaskCommon(null, blockId); }

export function addTaskAttachment(id, fp) {
  if (!fp) return;
  const data = getCurrentData();
  const t = data.tasks?.find((x) => x.id === id);
  if (!t) return;
  t.attachments = t.attachments || [];
  if (!t.attachments.includes(fp)) t.attachments.push(fp);
  state.currentDataCache = structuredClone(data);
  saveCurrentData(data);
  renderTaskList(data.tasks);
}

function removeTaskAttachment(id, fp) {
  const data = getCurrentData();
  const t = data.tasks?.find((x) => x.id === id);
  if (!t) return;
  t.attachments = (t.attachments || []).filter((p) => p !== fp);
  state.currentDataCache = structuredClone(data);
  saveCurrentData(data);
  renderTaskList(data.tasks);
}

export function renderTaskList(tasks) {
  const listEl = document.getElementById('taskList');
  if (!listEl) return;
  if (state.viewMode === 'panchanga') {
    emit('panchanga:render-detail', { dateStr: state.selectedDateStr });
    return;
  }
  if (state.viewMode === 'people-text') {
    renderTextCalendarList(getCurrentData().textCalendar || []);
    return;
  }

  const sc = document.getElementById('detailPanel');
  const prevScroll = sc ? sc.scrollTop : 0;
  listEl.innerHTML = '';

  const allTasks = tasks || [];
  const draft = allTasks.find((t) => t.draft === true || (!String(t.text || '').trim() && t.id === state.activeTaskId));
  const ordered = allTasks.filter((t) => !draft || t.id !== draft.id);
  const blockMap = Object.fromEntries(TIMEBLOCK_DEFS.map((d) => [d.id, []]));
  if (draft) (blockMap[parseTaskTimeblock(draft.text)] || blockMap.unscheduled).push(draft);
  ordered.forEach((t) => (blockMap[parseTaskTimeblock(t.text)] || blockMap.unscheduled).push(t));

  TIMEBLOCK_DEFS.forEach((def) => {
    const blockTasks = sortTasksForDisplay(blockMap[def.id]);
    const hasTasks = blockTasks.length > 0;
    const sec = document.createElement('div');
    sec.className = `task-timeblock-section ${hasTasks ? 'has-tasks' : 'is-empty'}`;
    sec.dataset.blockId = def.id;
    sec.dataset.taskCount = String(blockTasks.length);
    sec.innerHTML = `<div class="task-timeblock-header"><div class="task-timeblock-title"><span class="task-timeblock-icon">&#9201;</span><span class="task-timeblock-name">${escapeHtml(def.label)}</span><span class="task-timeblock-count">(${blockTasks.length})</span></div><div class="task-timeblock-actions"><button type="button" class="task-timeblock-add-btn" data-add-block="${def.id}" title="Add task in ${escapeHtml(def.shortLabel)}">+ Add</button></div></div>`;

    const body = document.createElement('div');
    body.className = 'task-timeblock-body';
    body.dataset.blockId = def.id;

    if (!blockTasks.length) {
      const emp = document.createElement('div');
      emp.className = 'task-timeblock-empty';
      emp.textContent = def.id === 'unscheduled' ? 'No unscheduled tasks' : `Drop tasks here or click + Add for ${def.shortLabel}`;
      body.appendChild(emp);
    } else {
      blockTasks.forEach((task) => {
        const item = document.createElement('div');
        const isSel = state.selectedTaskIds.has(task.id);
        const isActive = task.id === state.activeTaskId;
        const raw = task.text || '';
        const hasText = raw.trim() !== '';
        item.className = `task-item${task.status === 'done' ? ' done' : ''}${task.draft === true ? ' task-draft' : ''}${isSel ? ' selected' : ''}${isActive ? ' active-task' : ''}`;
        item.dataset.id = task.id;
        item.draggable = true;
        item.innerHTML = `<div class="task-row-main"><div class="task-select-box${isSel ? ' selected' : ''}" data-id="${task.id}"></div><div class="task-drag-handle" draggable="true" data-id="${task.id}" title="Drag to timeblock, calendar day, or Eisenhower Matrix">&#10070;</div><div class="task-checkbox ${task.status === 'done' ? 'checked' : ''}" data-id="${task.id}"></div><div class="task-text-wrap"><div class="task-text-view${hasText ? '' : ' empty'}" data-id="${task.id}">${hasText ? renderMarkdown(raw) : 'Click to add a task.'}</div><textarea class="task-text" rows="1" data-id="${task.id}">${escapeHtml(raw)}</textarea></div><div class="task-row-meta">${buildTaskMetaHTML(task)}</div><button type="button" class="task-delete-btn" data-delete-task="${task.id}" title="Delete task" aria-label="Delete task">&#10005;</button></div>`;
        body.appendChild(item);
        const ta = item.querySelector('.task-text');
        if (ta) { ta.placeholder = TASK_PLACEHOLDER; autoResizeTextarea(ta); }
      });
    }
    sec.appendChild(body);
    listEl.appendChild(sec);
  });

  if (sc) requestAnimationFrame(() => { sc.scrollTop = prevScroll; });
  renderTaskToolbar();
}

export async function copyTaskListPng() {
  const data = getCurrentData();
  const rawTasks = data.tasks || [];
  if (!rawTasks.length) { alert('No tasks to export.'); return; }
  const tasks = sortTasksForDisplay(rawTasks);
  const btn = document.getElementById('btnTaskListPng');
  const oldTxt = btn?.textContent || '';
  if (btn) { btn.textContent = '\u2026'; btn.disabled = true; }

  const cs = getComputedStyle(document.documentElement);
  const bg = cs.getPropertyValue('--card-bg').trim() || '#ffffff';
  const textCol = cs.getPropertyValue('--text').trim() || '#14161b';
  const textSec = cs.getPropertyValue('--text-secondary').trim() || '#6a7280';
  const borderCol = cs.getPropertyValue('--border').trim() || 'rgba(17,24,39,.075)';
  const card = document.createElement('div');
  card.style.cssText = `width:720px;background:${bg};color:${textCol};font-family:Inter,system-ui,-apple-system,sans-serif;padding:32px;box-sizing:border-box;`;

  let title = state.selectionMode === 'daily' && state.selectedDateStr
    ? getFormattedDate(state.selectedDateStr)
    : (state.selectionMode === 'weekly' && state.selectedWeekId ? `Week: ${state.selectedWeekId}` : 'Task List');
  if (data.dayTitle?.trim()) title += ` \u00b7 ${data.dayTitle.trim()}`;
  const done = tasks.filter((t) => t.status === 'done').length;

  let html = `<div style="font-size:22px;font-weight:700;letter-spacing:-.02em;margin-bottom:6px;">\ud83d\udccb ${escapeHtml(title)}</div>`;
  html += `<div style="font-size:13px;color:${textSec};margin-bottom:22px;">${done}/${tasks.length} tasks completed</div>`;
  tasks.forEach((t) => {
    const isDone = t.status === 'done', pri = t.priority || 'medium';
    const priCol = { high: '#d92d2d', medium: '#b8740b', low: '#15a34a' }[pri] || '#6a7280';
    const metas = [`<span style="color:${priCol};font-weight:700;">${pri.toUpperCase()}</span>`];
    if (t.votes > 0) metas.push(`<span>\u25b2 ${t.votes}</span>`);
    if (t.estimatedMinutes) metas.push(`<span>\u23f1 ${t.estimatedMinutes} min</span>`);
    if (t.attachments?.length) metas.push(`<span>\ud83d\udcce ${t.attachments.length}</span>`);
    html += `<div style="display:flex;gap:12px;padding:11px 0;border-bottom:1px solid ${borderCol};align-items:flex-start;"><div style="font-size:18px;flex-shrink:0;line-height:1.3;">${isDone ? '\u2611' : '\u2610'}</div><div style="flex:1;min-width:0;"><div style="font-size:14px;line-height:1.45;${isDone ? `color:${textSec};text-decoration:line-through;` : ''}word-break:break-word;">${escapeHtml(String(t.text || '(untitled)')).replace(/\n/g, '<br>')}</div><div style="font-size:11px;color:${textSec};margin-top:4px;display:flex;gap:12px;flex-wrap:wrap;">${metas.join('')}</div></div></div>`;
  });
  html += `<div style="font-size:10px;color:${textSec};margin-top:20px;text-align:center;opacity:.6;">Generated ${new Date().toLocaleString()}</div>`;
  card.innerHTML = html;

  try {
    await exportElementPng(card, `task-list-${state.selectedDateStr || state.selectedWeekId || 'export'}.png`, { scale: 2.5, width: 720 });
  } catch { alert('Failed to export the task list.'); }
  finally { if (btn) { btn.textContent = oldTxt; btn.disabled = false; } }
}

function handleBulkTaskAction(kind, value) {
  const data = getCurrentData();
  const ids = Array.from(state.selectedTaskIds);
  if (!ids.length) return;
  if (kind === 'status' || kind === 'priority') {
    pushUndo(kind === 'status' ? 'Batch status' : 'Batch priority');
    (data.tasks || []).forEach((t) => { if (state.selectedTaskIds.has(t.id)) t[kind] = value; });
    state.currentDataCache = structuredClone(data);
    saveCurrentData(data);
    renderTaskList(data.tasks);
    if (kind === 'status') emit('eisen:render');
    return;
  }
  if (kind === 'delete') {
    if (!confirm(`Delete ${ids.length} task(s)?`)) return;
    ids.forEach((id) => recordDeletedTaskId(id));
    pushUndo('Batch delete');
    data.tasks = (data.tasks || []).filter((t) => !state.selectedTaskIds.has(t.id));
    if (ids.includes(state.activeTaskId)) state.activeTaskId = null;
    clearTaskSelections();
    state.currentDataCache = structuredClone(data);
    saveCurrentData(data);
    ids.forEach((id) => pruneEisenItemGlobal('task', id, null));
    scheduleCloudPush(50);
    renderTaskList(data.tasks);
    emit('eisen:render');
    return;
  }
  if (kind === 'defer') {
    if (state.selectionMode !== 'daily' || !state.selectedDateStr) { alert('Batch defer is only available in Daily view.'); return; }
    pushUndo('Batch defer');
    const targetDate = addDaysToDateStr(state.selectedDateStr, value);
    const td = getData(targetDate) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
    td.tasks = td.tasks || [];
    const moved = [];
    data.tasks = (data.tasks || []).filter((t) => { if (state.selectedTaskIds.has(t.id)) { moved.push(t); return false; } return true; });
    const now = Date.now();
    moved.forEach((t) => { t.dateStr = targetDate; t.updatedAt = now; t.movedAt = now; recordTaskLocation(t.id, targetDate, now); td.tasks.push(t); });
    saveData(targetDate, td);
    ids.forEach((id) => pruneEisenItemGlobal('task', id, targetDate));
    if (ids.includes(state.activeTaskId)) state.activeTaskId = null;
    state.selectedTaskIds.clear();
    state.currentDataCache = structuredClone(data);
    saveCurrentData(data);
    renderTaskList(data.tasks);
    emit('cell:update', { dateStr: state.selectedDateStr, pop: true });
    if (state.selectedDateStr !== targetDate) emit('cell:update', { dateStr: targetDate, pop: true });
    emit('eisen:render');
  }
}

export function initTasks() {
  const listEl = document.getElementById('taskList');
  const tb = document.getElementById('taskToolbar');
  const filesEl = document.getElementById('taskToolbarFiles');
  const fileIn = document.getElementById('fileInput');

  fileIn?.addEventListener('change', () => {
    const file = fileIn.files?.[0];
    if (!file) return;
    const prefix = appStorage.getItem(KEYS.FILE_PREFIX) || '';
    const sep = prefix && !prefix.endsWith('\\') && !prefix.endsWith('/') ? '\\' : '';
    const fp = prefix ? `${prefix}${sep}${file.name}` : file.name;
    if (pendingFileTargetTaskId) { addTaskAttachment(pendingFileTargetTaskId, fp); pendingFileTargetTaskId = null; }
    fileIn.value = '';
  });

  if (listEl) {
    listEl.addEventListener('click', (e) => {
      if (state.viewMode === 'people-text') {
        const up = e.target.closest('[data-text-move-up]');
        if (up) {
          e.preventDefault();
          const idx = parseInt(up.dataset.textMoveUp, 10), arr = getTextCalendarData().slice();
          if (idx > 0 && idx < arr.length) { [arr[idx], arr[idx - 1]] = [arr[idx - 1], arr[idx]]; saveTextCalendarList(arr, true); }
          return;
        }
        const dn = e.target.closest('[data-text-move-down]');
        if (dn) {
          e.preventDefault();
          const idx = parseInt(dn.dataset.textMoveDown, 10), arr = getTextCalendarData().slice();
          if (idx >= 0 && idx < arr.length - 1) { [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]]; saveTextCalendarList(arr, true); }
          return;
        }
        const del = e.target.closest('[data-text-delete]');
        if (del) {
          e.preventDefault();
          const idx = parseInt(del.dataset.textDelete, 10), arr = getTextCalendarData().slice();
          if (idx >= 0 && idx < arr.length) { arr.splice(idx, 1); saveTextCalendarList(arr, true); }
          return;
        }
        return;
      }

      const delBtn = e.target.closest('[data-delete-task]');
      if (delBtn) { e.stopPropagation(); e.preventDefault(); deleteTask(delBtn.dataset.deleteTask); return; }
      const addBlk = e.target.closest('[data-add-block]');
      if (addBlk) { e.stopPropagation(); addTaskInTimeblock(addBlk.dataset.addBlock); return; }
      const sb = e.target.closest('.task-select-box');
      if (sb) { e.stopPropagation(); toggleTaskSelection(sb.dataset.id); return; }
      const cb = e.target.closest('.task-checkbox');
      if (cb) { toggleTaskStatus(cb.dataset.id); return; }
      const item = e.target.closest('.task-item');
      if (item && !e.target.closest('.task-drag-handle,button,input,select,a')) {
        if (anySelectionActive()) { e.stopPropagation(); toggleTaskSelection(item.dataset.id); return; }
        setActiveTask(item.dataset.id);
        const wrap = item.querySelector('.task-text-wrap');
        const ta = wrap?.querySelector('.task-text');
        if (ta) {
          wrap.classList.add('editing'); ta.focus(); autoResizeTextarea(ta);
          try { const l = ta.value.length; ta.setSelectionRange(l, l); } catch {}
        }
      }
    });

    listEl.addEventListener('dragstart', (e) => {
      if (state.viewMode === 'people-text') {
        const row = e.target.closest('.text-calendar-row');
        if (!row) return;
        textCalendarDragSrc = parseInt(row.dataset.textIndex, 10);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(textCalendarDragSrc));
        row.classList.add('text-calendar-dragging');
        return;
      }
      if (e.target.closest('textarea:focus,input:focus,select,button')) return;
      const item = e.target.closest('.task-item');
      const id = e.target.closest('.task-drag-handle')?.dataset.id || item?.dataset.id;
      const task = id ? (getCurrentData().tasks || []).find((t) => t.id === id) : null;
      if (!task || !item) return;
      currentDraggingTaskId = task.id;
      const eisenPayload = {
        item: { id: `task_${task.id}`, kind: 'task', sourceId: task.id, title: firstLineOf(task.text).slice(0, 90) || '(untitled task)', detail: task.text || '', priority: task.priority || 'medium' },
        origin: 'external', quadKey: null, cellIdx: null
      };
      try {
        e.dataTransfer.setData('application/x-task-id', task.id);
        e.dataTransfer.setData(MIME.TASK, JSON.stringify({ taskId: task.id, sourceDate: state.selectedDateStr }));
        e.dataTransfer.setData(MIME.EISEN, JSON.stringify(eisenPayload));
        e.dataTransfer.setData('text/plain', task.text || '');
        e.dataTransfer.effectAllowed = 'copyMove';
      } catch {}
      item.classList.add('task-dragging');
    });

    const clearDropIndicators = () => {
      listEl.querySelectorAll('.task-drop-before,.task-drop-after,.timeblock-drop-active').forEach((n) => n.classList.remove('task-drop-before', 'task-drop-after', 'timeblock-drop-active'));
      listEl.querySelectorAll('.text-calendar-drag-over-top,.text-calendar-drag-over-bottom,.text-calendar-dragging').forEach((n) => n.classList.remove('text-calendar-drag-over-top', 'text-calendar-drag-over-bottom', 'text-calendar-dragging'));
    };

    listEl.addEventListener('dragover', (e) => {
      if (state.viewMode === 'people-text' && textCalendarDragSrc !== null) {
        const row = e.target.closest('.text-calendar-row'); if (!row) return;
        e.preventDefault();
        const r = row.getBoundingClientRect();
        row.classList.toggle('text-calendar-drag-over-top', e.clientY < r.top + r.height / 2);
        row.classList.toggle('text-calendar-drag-over-bottom', e.clientY >= r.top + r.height / 2);
        return;
      }
      const hasTask = e.dataTransfer?.types?.includes('application/x-task-id');
      if (!currentDraggingTaskId && !hasTask) return;
      const sec = e.target.closest('.task-timeblock-section');
      const item = e.target.closest('.task-item');
      if (!sec && !item) return;
      e.preventDefault(); e.dataTransfer.dropEffect = 'move';
      sec?.classList.add('timeblock-drop-active');
      if (item && item.dataset.id !== currentDraggingTaskId) {
        const r = item.getBoundingClientRect();
        const top = (e.clientY - r.top) < (r.height / 2);
        item.classList.toggle('task-drop-before', top);
        item.classList.toggle('task-drop-after', !top);
      }
    });

    listEl.addEventListener('dragleave', (e) => {
      const item = e.target.closest('.task-item'); if (item && !item.contains(e.relatedTarget)) item.classList.remove('task-drop-before', 'task-drop-after');
      const sec = e.target.closest('.task-timeblock-section'); if (sec && !sec.contains(e.relatedTarget)) sec.classList.remove('timeblock-drop-active');
      const row = e.target.closest('.text-calendar-row'); if (row) row.classList.remove('text-calendar-drag-over-top', 'text-calendar-drag-over-bottom');
    });

    listEl.addEventListener('drop', (e) => {
      if (state.viewMode === 'people-text' && textCalendarDragSrc !== null) {
        const row = e.target.closest('.text-calendar-row'); if (!row) return;
        e.preventDefault();
        const targetIdx = parseInt(row.dataset.textIndex, 10);
        const r = row.getBoundingClientRect(), after = e.clientY >= r.top + r.height / 2;
        const fromIdx = textCalendarDragSrc; textCalendarDragSrc = null;
        clearDropIndicators();
        if (isNaN(fromIdx) || isNaN(targetIdx) || fromIdx === targetIdx) return;
        const arr = getTextCalendarData().slice();
        const [moved] = arr.splice(fromIdx, 1);
        let ins = fromIdx < targetIdx ? (after ? targetIdx : targetIdx - 1) : (after ? targetIdx + 1 : targetIdx);
        arr.splice(Math.max(0, Math.min(arr.length, ins)), 0, moved);
        saveTextCalendarList(arr, true);
        return;
      }
      const draggedId = e.dataTransfer?.getData('application/x-task-id') || currentDraggingTaskId;
      clearDropIndicators();
      if (!draggedId) return;
      const item = e.target.closest('.task-item');
      const sec = e.target.closest('.task-timeblock-section');
      if (!sec && !item) return;
      e.preventDefault(); e.stopPropagation();
      const targetBlockId = sec?.dataset.blockId || 'unscheduled';
      if (item && item.dataset.id !== draggedId) {
        const r = item.getBoundingClientRect();
        moveTaskToPosition(draggedId, targetBlockId, item.dataset.id, (e.clientY - r.top) < (r.height / 2) ? 'before' : 'after');
      } else {
        moveTaskToPosition(draggedId, targetBlockId, null, null);
      }
    });

    window.addEventListener('dragend', () => {
      currentDraggingTaskId = null; textCalendarDragSrc = null;
      document.querySelectorAll('.task-item.task-dragging').forEach((n) => n.classList.remove('task-dragging'));
      clearDropIndicators();
    });

    listEl.addEventListener('focusin', (e) => {
      const item = e.target.closest('.task-item');
      if (item && !e.target.closest('.task-select-box')) setActiveTask(item.dataset.id);
    });

    listEl.addEventListener('input', (e) => {
      if (e.target.classList.contains('text-calendar-input')) {
        const idx = parseInt(e.target.dataset.textIndex, 10), arr = getTextCalendarData().slice();
        if (!isNaN(idx)) {
          arr[idx] = e.target.value;
          getCurrentData().textCalendar = arr;
          clearTimeout(textCalendarDebounceTimer);
          textCalendarDebounceTimer = setTimeout(() => saveTextCalendarList(arr, false), 400);
        }
        return;
      }
      if (e.target.classList.contains('task-text')) {
        const t = getCurrentData().tasks?.find((x) => x.id === e.target.dataset.id);
        if (t) { t.text = e.target.value; emit('detail:schedule-save'); }
        autoResizeTextarea(e.target);
      }
    });

    listEl.addEventListener('keydown', (e) => {
      if (state.viewMode === 'people-text' && e.target.classList.contains('text-calendar-input')) {
        if (e.key === 'Enter') {
          e.preventDefault(); clearTimeout(textCalendarDebounceTimer);
          const idx = parseInt(e.target.dataset.textIndex, 10), arr = getTextCalendarData().slice();
          if (!isNaN(idx)) { arr[idx] = e.target.value.trim(); saveTextCalendarList(arr, true); addTextCalendarEntry(); }
        } else if (e.key === 'Escape') { e.preventDefault(); e.target.blur(); }
        return;
      }
      if (e.target.classList.contains('task-text')) {
        if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          if (!e.target.value.trim()) deleteTask(e.target.dataset.id); else e.target.blur();
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault(); toggleTaskStatus(e.target.dataset.id);
        } else if (e.key === 'Escape') {
          e.preventDefault(); if (!e.target.value.trim()) deleteTask(e.target.dataset.id); else e.target.blur();
        }
      }
    });

    listEl.addEventListener('blur', (e) => {
      if (state.viewMode === 'people-text' && e.target.classList.contains('text-calendar-input')) {
        clearTimeout(textCalendarDebounceTimer);
        const idx = parseInt(e.target.dataset.textIndex, 10), arr = getTextCalendarData().slice();
        if (isNaN(idx)) return;
        arr[idx] = e.target.value.trim();
        if (!arr[idx]) arr.splice(idx, 1);
        saveTextCalendarList(arr, true);
        return;
      }
      if (e.target.classList.contains('task-text')) {
        const id = e.target.dataset.id, text = e.target.value, wrap = e.target.closest('.task-text-wrap');
        setTimeout(() => {
          if (toolbarPointerDown) { toolbarPointerDown = false; wrap?.classList.remove('editing'); return; }
          const data = getCurrentData();
          const t = data.tasks?.find((x) => x.id === id);
          if (!t) { wrap?.classList.remove('editing'); return; }
          if (text.trim()) {
            t.text = text;
            if (t.draft === true) {
              t.draft = false;
              const i = data.tasks.findIndex((x) => x.id === id);
              if (i !== -1) { const [mv] = data.tasks.splice(i, 1); data.tasks.push(mv); }
            }
            state.currentDataCache = structuredClone(data);
            saveCurrentData(data);
            flushDebounced();
            wrap?.classList.remove('editing');
            renderTaskList(data.tasks);
          } else { wrap?.classList.remove('editing'); deleteTask(id); }
        }, 0);
      }
    }, true);
  }

  if (tb) {
    tb.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tt]'); if (!btn) return;
      const kind = btn.dataset.tt;
      if (kind === 'bulk-select-all') return selectAllTasks();
      if (kind === 'bulk-done') return handleBulkTaskAction('status', 'done');
      if (kind === 'bulk-todo') return handleBulkTaskAction('status', 'todo');
      if (kind === 'bulk-delete') return handleBulkTaskAction('delete');
      if (kind === 'bulk-clear') return clearTaskSelections();
      if (kind === 'bulk-defer') {
        const m = parseInt(document.getElementById('taskBulkDeferMult')?.value || state.currentTaskDeferMult || 1, 10) || 1;
        state.currentTaskDeferMult = m;
        const d = parseInt(btn.dataset.days, 10) * m; if (!isNaN(d)) handleBulkTaskAction('defer', d); return;
      }
      if (!state.activeTaskId) return;
      if (kind === 'defer') {
        const m = parseInt(document.getElementById('taskSingleDeferMult')?.value || state.currentTaskDeferMult || 1, 10) || 1;
        state.currentTaskDeferMult = m;
        const d = parseInt(btn.dataset.days, 10) * m; if (!isNaN(d)) { deferTask(state.activeTaskId, d); renderTaskList(getCurrentData().tasks); }
        return;
      }
      if (kind === 'attach') {
        if (fileIn) { pendingFileTargetTaskId = state.activeTaskId; fileIn.click(); }
        else { const p = prompt('Enter file path:'); if (p?.trim()) addTaskAttachment(state.activeTaskId, p.trim()); }
        return;
      }
      if (kind === 'delete') return deleteTask(state.activeTaskId);
    });
    tb.addEventListener('input', (e) => {
      if (!state.activeTaskId || e.target.id !== 'ttEstimated') return;
      const data = getCurrentData(), t = data.tasks?.find((x) => x.id === state.activeTaskId);
      if (!t) return;
      const p = parseFloat(e.target.value);
      t.estimatedMinutes = (isNaN(p) || p <= 0) ? null : p;
      state.currentDataCache = structuredClone(data);
      refreshTaskRowMeta(state.activeTaskId);
      emit('detail:schedule-save');
    });
    tb.addEventListener('change', (e) => {
      if (!state.activeTaskId) return;
      if (e.target.id === 'ttTimeblock') moveTaskToPosition(state.activeTaskId, e.target.value, null, null);
      else if (e.target.id === 'ttEstimated') flushDebounced();
    });
    tb.addEventListener('keydown', (e) => { if (e.target.id === 'ttEstimated' && e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
    filesEl?.addEventListener('click', (e) => {
      const cb = e.target.closest('.file-path-copy'), rb = e.target.closest('.file-path-remove');
      const pathText = e.target.closest('.file-path-chip')?.querySelector('span')?.textContent?.trim();
      if (cb && pathText) copyToClipboard(pathText);
      else if (rb && pathText && state.activeTaskId) removeTaskAttachment(state.activeTaskId, pathText);
    });
  }

  const markToolbar = (e) => { if (e.target.closest('#taskToolbar,#taskToolbarActions')) toolbarPointerDown = true; };
  document.addEventListener('mousedown', markToolbar, true);
  document.addEventListener('pointerdown', markToolbar, true);
  document.addEventListener('click', (e) => {
    const draftEl = document.querySelector('#taskList .task-item.task-draft');
    const inListOrToolbar = e.target.closest('#taskList,#taskToolbar');
    if (draftEl && !inListOrToolbar) {
      const id = draftEl.dataset.id, text = draftEl.querySelector('.task-text')?.value || '';
      if (text.trim()) {
        const data = getCurrentData(), t = data.tasks?.find((x) => x.id === id);
        if (t?.draft === true) {
          t.text = text; t.draft = false;
          const i = data.tasks.findIndex((x) => x.id === id);
          if (i !== -1) { const [mv] = data.tasks.splice(i, 1); data.tasks.push(mv); }
          state.currentDataCache = structuredClone(data); saveCurrentData(data); renderTaskList(data.tasks);
        }
      }
    }
    if (state.activeTaskId && !inListOrToolbar) {
      state.activeTaskId = null; renderTaskToolbar();
      document.querySelectorAll('.task-item.active-task').forEach((n) => n.classList.remove('active-task'));
    }
  });

  on('data:mutated', (p) => { if (p?.source === 'storage' || p?.source === 'eisen') renderTaskList(getCurrentData().tasks); });
  on('sync:applied', (p) => { if (!p?.skipActiveEditor) renderTaskList(getCurrentData().tasks); });
  on('undo:restored', () => renderTaskList(getCurrentData().tasks));
}
