import { KEYS, TIMEBLOCK_DEFS } from '../core/constants.js';
import { getTodayStr, computeWeeksForMonth, escapeHtml } from '../core/utils.js';
import { state, emit, flushDebounced } from '../core/store.js';
import {
  appStorage, getData, saveData, deleteData, isDayEmpty,
  getWeekData, saveWeekData, pushUndo, recordTaskLocation, setLocalKeyTimestamp
} from '../core/storage.js';
import { showSaved, ModalStack } from '../core/dom.js';
import { scheduleCloudPush } from '../core/sync.js';
import { parseTaskTimeblock, applyTaskTimeblock, getTaskShortform, renderTaskList, renderTaskToolbar } from './tasks.js';

let currentWtbWeekId = null;
let isWtbActiveFilterOn = false;
let wtbDragState = null;

function getWeekObjById(wid) {
  if (!wid) return null;
  const [yStr, mStr] = wid.split('-');
  const y = parseInt(yStr, 10), m = parseInt(mStr, 10);
  if (isNaN(y) || isNaN(m)) return null;
  const ws = computeWeeksForMonth(y, m);
  return ws.find((w) => w.id === wid) || ws[0] || null;
}

function formatWeekDateRange(days) {
  if (!days?.length) return '';
  const [y1, m1, d1] = days[0].split('-').map(Number);
  const [y2, m2, d2] = days[days.length - 1].split('-').map(Number);
  const n1 = new Date(y1, m1 - 1, d1).toLocaleDateString('en-US', { month: 'short' });
  const n2 = new Date(y2, m2 - 1, d2).toLocaleDateString('en-US', { month: 'short' });
  return m1 === m2 ? `${n1} ${d1} - ${d2}, ${y1}` : `${n1} ${d1} - ${n2} ${d2}, ${y2}`;
}

function pruneDuplicateTaskAcrossOtherDates(taskIds, keepDateA, keepDateB) {
  const idSet = new Set(taskIds);
  for (let i = 0; i < appStorage.length; i++) {
    const k = appStorage.key(i);
    if (!k || !k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) continue;
    const ds = k.slice(KEYS.STORAGE_PREFIX.length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ds) || ds === keepDateA || ds === keepDateB) continue;
    const other = getData(ds);
    if (other?.tasks?.some((x) => idSet.has(x.id))) {
      other.tasks = other.tasks.filter((x) => !idSet.has(x.id));
      if (!isDayEmpty(other)) saveData(ds, other); else deleteData(ds);
    }
  }
}

function syncAfterWtbMove(touchedDates, touchedWeeks) {
  if (state.selectedDateStr && touchedDates.includes(state.selectedDateStr)) {
    const cur = getData(state.selectedDateStr) || { tasks: [], notes: '' };
    state.currentDataCache = structuredClone(cur);
    renderTaskList(cur.tasks);
    renderTaskToolbar();
  } else if (state.selectedWeekId && touchedWeeks.includes(state.selectedWeekId)) {
    emit('week:update', { weekId: state.selectedWeekId });
  }
  touchedDates.forEach((ds) => ds && emit('cell:update', { dateStr: ds, pop: true }));
  if (currentWtbWeekId) renderWeekTimeblocksModal(currentWtbWeekId);
  showSaved();
  scheduleCloudPush(100);
  emit('data:mutated', { source: 'wtb', dates: touchedDates });
}

export function moveWtbTask(taskId, fromDate, toDate, targetBlockId, targetTaskId, dropPos) {
  if (!taskId || !toDate) return;
  flushDebounced();
  const fromData = getData(fromDate);
  if (!Array.isArray(fromData?.tasks)) return;
  const toData = fromDate === toDate
    ? fromData
    : (getData(toDate) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] });
  if (!Array.isArray(toData.tasks)) toData.tasks = [];

  const idx = fromData.tasks.findIndex((t) => t.id === taskId);
  if (idx === -1) return;
  pushUndo('Move task timeblock');
  const [task] = fromData.tasks.splice(idx, 1);
  const now = Date.now();
  task.text = applyTaskTimeblock(task.text, targetBlockId);
  task.dateStr = toDate;
  task.updatedAt = now;
  task.movedAt = now;
  recordTaskLocation(taskId, toDate, now);

  toData.tasks = toData.tasks.filter((t) => t.id !== taskId);
  if (targetTaskId && targetTaskId !== taskId) {
    const tIdx = toData.tasks.findIndex((t) => t.id === targetTaskId);
    if (tIdx !== -1) toData.tasks.splice(dropPos === 'before' ? tIdx : tIdx + 1, 0, task);
    else toData.tasks.push(task);
  } else toData.tasks.push(task);

  saveData(fromDate, fromData);
  setLocalKeyTimestamp(KEYS.STORAGE_PREFIX + fromDate, now);
  if (fromDate !== toDate) {
    saveData(toDate, toData);
    setLocalKeyTimestamp(KEYS.STORAGE_PREFIX + toDate, now);
    pruneDuplicateTaskAcrossOtherDates([taskId], fromDate, toDate);
  }
  syncAfterWtbMove([fromDate, toDate], []);
}

export function moveWtbBatchBlock(taskIds, fromDate, fromWeek, targetDate, targetWeek, targetBlockId) {
  if (!Array.isArray(taskIds) || !taskIds.length) return;
  flushDebounced();
  const idSet = new Set(taskIds);
  const fromData = fromDate ? getData(fromDate) : (fromWeek ? getWeekData(fromWeek) : null);
  const toMove = fromData?.tasks?.filter((t) => t && idSet.has(t.id)) || [];
  if (!toMove.length) return;

  let toData = null;
  if (targetDate) {
    toData = fromDate === targetDate ? fromData : (getData(targetDate) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] });
  } else if (targetWeek) {
    toData = fromWeek === targetWeek ? fromData : (getWeekData(targetWeek) || { tasks: [], notes: '' });
  }
  if (!toData) return;
  toData.tasks = toData.tasks || [];

  pushUndo(`Move ${toMove.length} task${toMove.length === 1 ? '' : 's'}`);
  const now = Date.now();
  fromData.tasks = fromData.tasks.filter((t) => !idSet.has(t.id));
  toMove.forEach((t) => {
    if (targetDate) {
      t.text = applyTaskTimeblock(t.text, targetBlockId || 'unscheduled');
      t.dateStr = targetDate;
      recordTaskLocation(t.id, targetDate, now);
    } else {
      t.text = applyTaskTimeblock(t.text, 'unscheduled');
      delete t.dateStr;
    }
    t.updatedAt = now; t.movedAt = now;
  });
  toData.tasks = [...toData.tasks.filter((t) => !idSet.has(t.id)), ...toMove];

  if (fromDate) { saveData(fromDate, fromData); setLocalKeyTimestamp(KEYS.STORAGE_PREFIX + fromDate, now); }
  else if (fromWeek) { saveWeekData(fromWeek, fromData); setLocalKeyTimestamp(KEYS.WEEK_PREFIX + fromWeek, now); }

  if (targetDate && targetDate !== fromDate) {
    saveData(targetDate, toData); setLocalKeyTimestamp(KEYS.STORAGE_PREFIX + targetDate, now);
    pruneDuplicateTaskAcrossOtherDates(taskIds, fromDate, targetDate);
  } else if (targetWeek && targetWeek !== fromWeek) {
    saveWeekData(targetWeek, toData); setLocalKeyTimestamp(KEYS.WEEK_PREFIX + targetWeek, now);
  }
  syncAfterWtbMove([fromDate, targetDate].filter(Boolean), [fromWeek, targetWeek].filter(Boolean));
}

export function renderWeekTimeblocksModal(wid) {
  const grid = document.getElementById('wtbGrid');
  if (!grid) return;
  const weekObj = getWeekObjById(wid) || computeWeeksForMonth(state.currentYear, state.currentMonth)[0];
  if (!weekObj) return;
  currentWtbWeekId = weekObj.id;
  const days = weekObj.dates || weekObj.days || [];
  const weekBadge = document.getElementById('wtbWeekBadge');
  const weekRange = document.getElementById('wtbWeekDateRange');
  if (weekBadge) weekBadge.textContent = `Week ${weekObj.weekNum || weekObj.index || 1}`;
  if (weekRange) weekRange.textContent = formatWeekDateRange(days);

  let totalTasks = 0, doneTasks = 0;
  const todayStr = getTodayStr();
  let gridHTML = days.map((ds) => {
    const [y, m, d] = ds.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dayName = dt.toLocaleDateString('en-US', { weekday: 'short' });
    const monShort = dt.toLocaleDateString('en-US', { month: 'short' });
    const tasks = getData(ds)?.tasks || [];
    const blockMap = Object.fromEntries(TIMEBLOCK_DEFS.map((b) => [b.id, []]));
    tasks.forEach((t) => {
      totalTasks++;
      if (t.status === 'done') doneTasks++;
      const bId = parseTaskTimeblock(t.text);
      (blockMap[bId] ||= []).push(t);
    });
    const dayDone = tasks.filter((t) => t.status === 'done').length;
    const blocksHTML = TIMEBLOCK_DEFS.map((bDef) => {
      const bTasks = blockMap[bDef.id] || [];
      const has = bTasks.length > 0;
      const chips = bTasks.map((t) => {
        const isD = t.status === 'done';
        return `<div class="wtb-task-chip ${isD ? 'is-done' : ''}" draggable="true" title="${escapeHtml(t.text || '')}" data-date="${ds}" data-block-id="${bDef.id}" data-task-id="${t.id}"><span class="wtb-chip-icon">${isD ? '&#10003;' : '&bull;'}</span> <span class="wtb-chip-text">${escapeHtml(getTaskShortform(t))}</span></div>`;
      }).join('');
      const badge = has ? `<span class="wtb-tb-badge" draggable="true" title="Drag all ${bTasks.length} tasks" data-date="${ds}" data-block-id="${bDef.id}" data-task-ids="${bTasks.map((t) => t.id).join(',')}">${bTasks.length}</span>` : '';
      return `<div class="wtb-timeblock-tile ${has ? 'has-tasks' : 'is-empty'}" data-date="${ds}" data-block-id="${bDef.id}"><div class="wtb-tb-header"><span class="wtb-tb-label">${escapeHtml(bDef.shortLabel)}</span>${badge}</div><div class="wtb-chips-container">${chips}</div></div>`;
    }).join('');
    return `<div class="wtb-day-col ${ds === todayStr ? 'is-today' : ''}" data-date="${ds}"><div class="wtb-day-header" data-date="${ds}" title="Click to open this day"><div class="wtb-day-title-wrap"><span class="wtb-day-name">${dayName}</span><span class="wtb-day-date">${monShort} ${d}</span></div><span class="wtb-day-task-count ${tasks.length ? 'has-items' : ''}">${tasks.length ? `${dayDone}/${tasks.length}` : '0'}</span></div><div class="wtb-day-blocks">${blocksHTML}</div></div>`;
  }).join('');

  const weekTasks = getWeekData(weekObj.id)?.tasks || [];
  if (weekTasks.length > 0) {
    totalTasks += weekTasks.length;
    doneTasks += weekTasks.filter((t) => t.status === 'done').length;
    const chips = weekTasks.map((t) => `<div class="wtb-task-chip ${t.status === 'done' ? 'is-done' : ''}" draggable="false" title="${escapeHtml(t.text || '')}" data-week="${weekObj.id}" data-task-id="${t.id}"><span class="wtb-chip-icon">${t.status === 'done' ? '&#10003;' : '&bull;'}</span> <span class="wtb-chip-text">${escapeHtml(getTaskShortform(t))}</span></div>`).join('');
    gridHTML += `<div class="wtb-day-col week-level-col" data-week="${weekObj.id}"><div class="wtb-day-header" data-week="${weekObj.id}" title="Week-level tasks"><div class="wtb-day-title-wrap"><span class="wtb-day-name">Week Level</span><span class="wtb-day-date">W${weekObj.weekNum || 1} Tasks</span></div><span class="wtb-day-task-count has-items">${weekTasks.length}</span></div><div class="wtb-day-blocks"><div class="wtb-timeblock-tile has-tasks" data-week="${weekObj.id}"><div class="wtb-tb-header"><span class="wtb-tb-label">Weekly Goals</span><span class="wtb-tb-badge" draggable="true" data-week="${weekObj.id}" data-task-ids="${weekTasks.map((t) => t.id).join(',')}">${weekTasks.length}</span></div><div class="wtb-chips-container">${chips}</div></div></div></div>`;
  }

  grid.innerHTML = gridHTML;
  grid.classList.toggle('wtb-hide-empty', isWtbActiveFilterOn);
  const totEl = document.getElementById('wtbStatTotal');
  const doneEl = document.getElementById('wtbStatDone');
  const pendEl = document.getElementById('wtbStatPending');
  if (totEl) totEl.textContent = `${totalTasks} task${totalTasks === 1 ? '' : 's'}`;
  if (doneEl) doneEl.textContent = `${doneTasks} done`;
  if (pendEl) pendEl.textContent = `${totalTasks - doneTasks} pending`;
}

export function openWeekTimeblocksModal(wid) {
  let targetWid = wid || state.selectedWeekId;
  if (!targetWid) {
    const ts = state.selectedDateStr || getTodayStr();
    const [y, m] = ts.split('-').map(Number);
    const ws = computeWeeksForMonth(y, m);
    targetWid = (ws.find((w) => (w.dates || w.days || []).includes(ts)) || ws[0])?.id || `${y}-${String(m).padStart(2, '0')}-W1`;
  }
  currentWtbWeekId = targetWid;
  renderWeekTimeblocksModal(targetWid);
  ModalStack.open('weekTimeblocksOverlay', closeWeekTimeblocksModal);
}

export function closeWeekTimeblocksModal() {
  ModalStack.close('weekTimeblocksOverlay');
}

function navigateWtbWeek(delta) {
  if (!currentWtbWeekId) return;
  const parts = currentWtbWeekId.split('-');
  let y = parseInt(parts[0], 10), m = parseInt(parts[1], 10);
  if (isNaN(y) || isNaN(m)) return;
  const ws = computeWeeksForMonth(y, m);
  const idx = ws.findIndex((w) => w.id === currentWtbWeekId);
  let targetWid = null;
  if (delta > 0) {
    if (idx >= 0 && idx < ws.length - 1) targetWid = ws[idx + 1].id;
    else { if (++m > 12) { m = 1; y++; } targetWid = computeWeeksForMonth(y, m)[0]?.id; }
  } else {
    if (idx > 0) targetWid = ws[idx - 1].id;
    else { if (--m < 1) { m = 12; y--; } const p = computeWeeksForMonth(y, m); targetWid = p[p.length - 1]?.id; }
  }
  if (targetWid) { currentWtbWeekId = targetWid; renderWeekTimeblocksModal(targetWid); }
}

export function initWeekTimeblocksModal() {
  const overlay = document.getElementById('weekTimeblocksOverlay');
  if (!overlay) return;

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('#btnWtbClose,#btnWtbFooterClose')) { closeWeekTimeblocksModal(); return; }
    if (e.target.closest('#btnWtbPrevWeek')) { navigateWtbWeek(-1); return; }
    if (e.target.closest('#btnWtbNextWeek')) { navigateWtbWeek(1); return; }
    if (e.target.closest('#btnWtbCurrentWeek')) {
      const ts = getTodayStr(), [y, m] = ts.split('-').map(Number);
      const found = computeWeeksForMonth(y, m).find((w) => (w.dates || w.days || []).includes(ts));
      if (found) renderWeekTimeblocksModal(found.id);
      return;
    }
    if (e.target.closest('#btnWtbToggleActiveOnly')) {
      isWtbActiveFilterOn = !isWtbActiveFilterOn;
      document.getElementById('btnWtbToggleActiveOnly')?.classList.toggle('active', isWtbActiveFilterOn);
      document.getElementById('wtbGrid')?.classList.toggle('wtb-hide-empty', isWtbActiveFilterOn);
      return;
    }
    if (e.target.closest('.wtb-tb-badge')) { e.stopPropagation(); return; }
    const chip = e.target.closest('.wtb-task-chip');
    if (chip && !wtbDragState) {
      closeWeekTimeblocksModal();
      const ds = chip.dataset.date, wid = chip.dataset.week, taskId = chip.dataset.taskId;
      document.getElementById('tasksSection')?.classList.remove('collapsed');
      if (ds) {
        emit('calendar:select-date', { dateStr: ds });
        setTimeout(() => {
          const it = document.querySelector(`#taskList .task-item[data-id="${taskId}"]`);
          if (it) { it.scrollIntoView({ behavior: 'smooth', block: 'center' }); it.querySelector('.task-text')?.focus(); }
        }, 120);
      } else if (wid) emit('calendar:select-week', { weekId: wid });
      return;
    }
    const dh = e.target.closest('.wtb-day-header');
    if (dh) {
      closeWeekTimeblocksModal();
      if (dh.dataset.date) emit('calendar:select-date', { dateStr: dh.dataset.date });
      else if (dh.dataset.week) emit('calendar:select-week', { weekId: dh.dataset.week });
    }
  });

  overlay.addEventListener('dragstart', (e) => {
    const badge = e.target.closest('.wtb-tb-badge');
    if (badge && (badge.dataset.date || badge.dataset.week)) {
      const ids = (badge.dataset.taskIds || '').split(',').filter(Boolean);
      if (!ids.length) { e.preventDefault(); return; }
      wtbDragState = { isBatch: true, taskIds: ids, fromDate: badge.dataset.date || null, fromWeek: badge.dataset.week || null, fromBlockId: badge.dataset.blockId || 'unscheduled' };
      try { e.dataTransfer.setData('application/json', JSON.stringify(wtbDragState)); e.dataTransfer.effectAllowed = 'move'; } catch {}
      badge.classList.add('wtb-badge-dragging');
      badge.closest('.wtb-timeblock-tile')?.classList.add('wtb-tile-source-dragging');
      return;
    }
    const chip = e.target.closest('.wtb-task-chip');
    if (!chip?.dataset.taskId) return;
    wtbDragState = { isBatch: false, taskId: chip.dataset.taskId, fromDate: chip.dataset.date || null, fromWeek: chip.dataset.week || null, fromBlockId: chip.dataset.blockId || 'unscheduled' };
    try { e.dataTransfer.setData('application/json', JSON.stringify(wtbDragState)); e.dataTransfer.effectAllowed = 'move'; } catch {}
    chip.classList.add('wtb-chip-dragging');
  });

  overlay.addEventListener('dragend', () => {
    overlay.querySelectorAll('.wtb-badge-dragging,.wtb-chip-dragging,.wtb-tile-source-dragging,.wtb-tile-dragover').forEach((n) =>
      n.classList.remove('wtb-badge-dragging', 'wtb-chip-dragging', 'wtb-tile-source-dragging', 'wtb-tile-dragover'));
    wtbDragState = null;
  });

  overlay.addEventListener('dragover', (e) => {
    const tile = e.target.closest('.wtb-timeblock-tile'), col = e.target.closest('.wtb-day-col');
    if (!tile && !col) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    overlay.querySelectorAll('.wtb-tile-dragover').forEach((n) => { if (n !== tile) n.classList.remove('wtb-tile-dragover'); });
    tile?.classList.add('wtb-tile-dragover');
  });

  overlay.addEventListener('drop', (e) => {
    overlay.querySelectorAll('.wtb-tile-dragover,.wtb-tile-source-dragging').forEach((n) => n.classList.remove('wtb-tile-dragover', 'wtb-tile-source-dragging'));
    const tile = e.target.closest('.wtb-timeblock-tile'), col = e.target.closest('.wtb-day-col');
    const targetDate = tile?.dataset.date || col?.dataset.date || null;
    const targetWeek = tile?.dataset.week || col?.dataset.week || null;
    if (!targetDate && !targetWeek) return;
    e.preventDefault();
    let payload = wtbDragState;
    if (!payload) try { payload = JSON.parse(e.dataTransfer.getData('application/json')); } catch {}
    wtbDragState = null;
    if (!payload) return;
    const targetBlockId = tile?.dataset.blockId || payload.fromBlockId || 'unscheduled';
    if (payload.isBatch && payload.taskIds?.length) {
      if ((payload.fromDate && targetDate === payload.fromDate && payload.fromBlockId === targetBlockId) || (payload.fromWeek && targetWeek === payload.fromWeek)) return;
      moveWtbBatchBlock(payload.taskIds, payload.fromDate, payload.fromWeek, targetDate, targetWeek, targetBlockId);
    } else if (payload.taskId && payload.fromDate) {
      const chip = e.target.closest('.wtb-task-chip');
      moveWtbTask(payload.taskId, payload.fromDate, targetDate, targetBlockId, chip?.dataset.taskId || null, chip ? ((e.offsetY < chip.offsetHeight / 2) ? 'before' : 'after') : null);
    }
  });
}
