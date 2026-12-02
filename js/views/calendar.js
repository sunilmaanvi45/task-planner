import { MIME } from '../core/constants.js';
import {
  formatDateStr, getTodayStr, getDaysInMonth, getFirstDayOffset,
  getFormattedDate, getShortDate, computeWeeksForMonth, getTaskStats, escapeHtml
} from '../core/utils.js';
import { state, on, emit, flushDebounced } from '../core/store.js';
import {
  getData, getWeekData, getMonthData,
  moveTaskBetweenDates, moveLearningBetweenDates, pushUndo
} from '../core/storage.js';
import { showToast } from '../core/dom.js';
import { computeLearningDueMap, renderLearningsSection, renderLearningsToolbar, clearLearningSelections } from '../engines/learnings.js';
import { renderHabits, renderHabitMiniCalendar } from '../engines/habits.js';
import { clearTaskSelections } from '../engines/tasks.js';
import { computeEisenCountsMap, openEisenModal, clearAllEisenSelections } from '../engines/eisenhower.js';
import { openWeekTimeblocksModal } from '../engines/week-blocks.js';
import { getPanchangaForDate, openPanchangaModal } from '../engines/panchanga.js';
import {
  getPjFollowUpsForDate, getPjDayData, buildCellPeopleHTML,
  buildCellFollowUpHTML, openPjProfile
} from '../engines/people.js';
import { updateDetailPanel, updateDetailPanelWeek } from './detail-panel.js';

let isMagnifierOn = false;
let magnifierX = 0, magnifierY = 0;
let isDraggingMagnifier = false;
let dragStartX = 0, dragStartY = 0, startLensX = 0, startLensY = 0;

function clearAllSelections() {
  clearTaskSelections();
  clearLearningSelections();
  clearAllEisenSelections();
}

export function buildCellHTML(ds, day, monthData, todayStr, learningDueMap, eisenCountsMap) {
  const isToday = ds === todayStr;
  const isSelected = state.selectionMode === 'daily' && ds === state.selectedDateStr;
  const data = monthData[ds] || { tasks: [], notes: '', dayTitle: '', textCalendar: [] };
  const stats = getTaskStats(data);
  const textMode = state.viewMode === 'people-text';
  const panMode = state.viewMode === 'panchanga';

  const classes = ['calendar-cell'];
  if (textMode) classes.push('text-calendar-cell');
  if (isToday) classes.push('today');
  if (isSelected) classes.push('selected');

  const dayFus = getPjFollowUpsForDate(ds);
  let fuBadgeHTML = '';
  if (dayFus.length > 0) {
    const incompleteTaskCount = (data.tasks || []).filter((t) => t.status !== 'done').length;
    const badgeStyle = (!textMode && (stats.total > 0 || incompleteTaskCount > 0)) ? ' style="right:22px;"' : '';
    fuBadgeHTML = `<div class="cell-followup-badge ${ds < todayStr ? 'overdue' : ''}"${badgeStyle} data-pid="${escapeHtml(dayFus[0]?.personId || '')}" title="${dayFus.length} follow-up(s) due: ${escapeHtml(dayFus.map((f) => f.name).join(', '))}">&#9200;${dayFus.length > 1 ? ` ${dayFus.length}` : ''}</div>`;
  }

  let taskHTML = '', titleHTML = '', ti = '', li = '', customStyle = '';
  if (panMode) {
    const p = getPanchangaForDate(ds);
    classes.push('panchanga-cell');
    if (p?.moon?.shadingStyle) customStyle = p.moon.shadingStyle;
    taskHTML = `<div class="panchanga-cell-content"><div class="panchanga-tithi-title" title="${escapeHtml(p.tithi.name)}">${escapeHtml(p.tithi.shortName)}</div><div class="panchanga-nakshatra-sub" title="Nakshatra: ${escapeHtml(p.nakshatra.name)}">${escapeHtml(p.nakshatra.name)}</div>${p.festival ? `<div class="panchanga-festival-badge" title="${escapeHtml(p.festival)}">${escapeHtml(p.festival)}</div>` : ''}<div class="panchanga-rahu-preview" title="Rahu Kalam: ${escapeHtml(p.rahuKalam.str)}">&#128308; ${escapeHtml(p.rahuKalam.short)}</div></div>`;
    return { classes, inner: `<span class="cell-date">${day}</span>${taskHTML}`, style: customStyle };
  }

  if (textMode) {
    const texts = (data.textCalendar || []).map((x) => String(x || '').trim()).filter(Boolean);
    const pjDay = getPjDayData(ds);
    const pjHtml = pjDay?.encounters?.length ? buildCellPeopleHTML(pjDay.encounters) : '';
    const fuHtml = dayFus.length ? buildCellFollowUpHTML(dayFus) : '';
    if (texts.length || pjHtml || fuHtml) {
      taskHTML = `<div class="text-calendar-cell-list">${texts.slice(0, 2).map((x) => `<div class="text-calendar-cell-item">${escapeHtml(x)}</div>`).join('')}${texts.length > 2 ? `<div class="text-calendar-cell-more">+ ${texts.length - 2} more</div>` : ''}${pjHtml}${fuHtml}</div>`;
    }
  } else {
    if (data.dayTitle?.trim()) titleHTML = `<div class="cell-day-title" title="${escapeHtml(data.dayTitle)}">${escapeHtml(data.dayTitle)}</div>`;
    if (stats.total > 0) {
      if (stats.done === stats.total) classes.push('all-done');
      else if (ds < todayStr) classes.push('overdue');
      else classes.push('some-pending');
      const sc = stats.done === stats.total ? 'done' : (ds < todayStr ? 'overdue' : 'pending');
      const pct = (stats.done / stats.total) * 100;
      taskHTML = `<div class="cell-task-count ${sc}"><span class="cell-count-pc">${stats.done}/${stats.total}</span><span class="cell-count-mobile">${stats.pending > 0 ? stats.pending : ''}</span></div><div class="cell-progress-bar"><div class="cell-progress-fill" style="width:${pct}%"></div></div>`;
    }
    const todoCount = (data.tasks || []).filter((t) => t.status !== 'done').length;
    if (todoCount > 0) ti = `<div class="cell-task-indicator" title="${todoCount} Tasks">${todoCount}</div>`;
  }

  const totLearnings = learningDueMap?.[ds] ?? 0;
  if (!textMode && totLearnings > 0) li = `<div class="cell-learning-indicator" title="${totLearnings} Learnings">${totLearnings}</div>`;
  const counts = eisenCountsMap?.[ds];
  const mg = (!textMode && counts)
    ? `<div class="cell-eisen-mini"><div class="cell-eisen-mini-cell q-do_now">${counts[0] || ''}</div><div class="cell-eisen-mini-cell q-do_later">${counts[1] || ''}</div><div class="cell-eisen-mini-cell q-delegate">${counts[2] || ''}</div><div class="cell-eisen-mini-cell q-delete">${counts[3] || ''}</div></div>`
    : '';

  return { classes, inner: `${titleHTML}<span class="cell-date">${day}</span>${taskHTML}${ti}${li}${mg}${fuBadgeHTML}`, style: '' };
}

function renderWeekColumn(md) {
  const weekCells = document.getElementById('weekCells');
  if (!weekCells) return;
  const ws = computeWeeksForMonth(state.currentYear, state.currentMonth);
  weekCells.innerHTML = ws.map((w) => {
    const days = w.dates || [];
    const isSel = state.selectionMode === 'weekly' && state.selectedWeekId === w.id;
    const classes = ['week-cell'];
    if (isSel) classes.push('selected');
    const wd = getWeekData(w.id);
    let dt = 0, dd = 0;
    days.forEach((ds) => { if (md[ds]) { const s = getTaskStats(md[ds]); dt += s.total; dd += s.done; } });
    const wStats = getTaskStats(wd);
    const ct = dt + wStats.total, cd = dd + wStats.done;
    let th = '';
    if (ct > 0) {
      classes.push(cd === ct ? 'all-done' : 'some-pending');
      const rem = ct - cd;
      th = `<div class="cell-task-count ${cd === ct ? 'done' : 'pending'}"><span class="cell-count-pc">${cd}/${ct}</span><span class="cell-count-mobile">${rem > 0 ? rem : ''}</span></div>`;
    }
    const fd = parseInt(days[0].split('-')[2], 10), ld = parseInt(days[days.length - 1].split('-')[2], 10);
    return `<div class="${classes.join(' ')}" data-week="${w.id}" title="Week ${w.weekNum}">${`<span class="week-cell-label">W${w.weekNum}</span><span class="week-cell-range">${fd}\u2013${ld}</span>${th}`}</div>`;
  }).join('');
}

function renderStats(md) {
  let tp = 0, tdl = 0;
  Object.values(md).forEach((d) => { tp += getTaskStats(d).pending; });
  const ld = computeLearningDueMap(state.currentYear, state.currentMonth);
  Object.values(ld).forEach((c) => { if (typeof c === 'number') tdl += c; });
  const elL = document.getElementById('statDueLearnings'), elT = document.getElementById('statDueTasks');
  if (elL) elL.textContent = String(tdl);
  if (elT) elT.textContent = String(tp);
}

export function renderCalendar(opts = {}) {
  const grid = document.getElementById('calendarGrid');
  const titleEl = document.getElementById('calendarTitle');
  if (!grid || !titleEl) return;

  const animate = opts.animate === true;
  const md = getMonthData(state.currentYear, state.currentMonth);
  const ld = computeLearningDueMap(state.currentYear, state.currentMonth);
  const ec = computeEisenCountsMap(state.currentYear, state.currentMonth);
  const dim = getDaysInMonth(state.currentYear, state.currentMonth);
  const off = getFirstDayOffset(state.currentYear, state.currentMonth);
  const ts = getTodayStr();
  const tot = Math.ceil((off + dim) / 7) * 7;

  titleEl.textContent = new Date(state.currentYear, state.currentMonth - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  let bestDay = null, bestCount = -1;
  Object.entries(md).forEach(([ds, d]) => { const s = getTaskStats(d); if (s.total > 0 && s.done > bestCount) { bestCount = s.done; bestDay = ds; } });

  let html = '';
  for (let i = 0; i < tot; i++) {
    if (i < off || i >= off + dim) { html += '<div class="calendar-cell empty"></div>'; continue; }
    const day = i - off + 1;
    const ds = formatDateStr(state.currentYear, state.currentMonth, day);
    const c = buildCellHTML(ds, day, md, ts, ld, ec);
    if (ds === bestDay && bestCount > 0) c.classes.push('best-day');
    const delayStyle = animate ? `animation-delay:${Math.min(((i - off) % 7) * 26 + Math.floor((i - off) / 7) * 34, 420)}ms;` : '';
    if (animate) c.classes.push('entering');
    const styleStr = [c.style, delayStyle].filter(Boolean).join('');
    const tip = state.viewMode === 'panchanga' ? `${getFormattedDate(ds)} - double-click for Panchanga Details` : `${getFormattedDate(ds)} - double-click for Eisenhower Matrix`;
    html += `<div class="${c.classes.join(' ')}" data-date="${ds}" title="${escapeHtml(tip)}"${styleStr ? ` style="${styleStr}"` : ''}>${c.inner}</div>`;
  }
  grid.innerHTML = html;

  if (isMagnifierOn) syncMagnifierClone();
  renderWeekColumn(md);
  renderStats(md);
  renderHabitMiniCalendar();
}

export function updateSingleCell(ds, opts = {}) {
  if (!ds) return;
  const [y, m, d] = ds.split('-').map(Number);
  if (y !== state.currentYear || m !== state.currentMonth) return;
  const cell = document.querySelector(`#calendarGrid [data-date="${ds}"]`);
  if (!cell) return;
  const md = getMonthData(state.currentYear, state.currentMonth);
  const b = buildCellHTML(ds, d, md, getTodayStr(), computeLearningDueMap(y, m), computeEisenCountsMap(y, m));
  cell.className = b.classes.join(' ');
  cell.innerHTML = b.inner;
  cell.style.cssText = b.style || '';
  if (opts.pop) { cell.classList.remove('just-saved'); void cell.offsetWidth; cell.classList.add('just-saved'); }
  renderWeekColumn(md);
  renderStats(md);
}

export function updateSingleWeekCell(wid, opts = {}) {
  const md = getMonthData(state.currentYear, state.currentMonth);
  renderWeekColumn(md);
  if (opts.pop) {
    const c = document.querySelector(`#weekCells [data-week="${wid}"]`);
    if (c) { c.classList.remove('just-saved'); void c.offsetWidth; c.classList.add('just-saved'); }
  }
}

export function selectDate(ds) {
  flushDebounced();
  state.currentDataCache = null;
  state.selectionMode = 'daily';
  document.body.classList.remove('weekly-mode');
  const pd = state.selectedDateStr, pw = state.selectedWeekId;
  state.selectedDateStr = ds;
  state.selectedWeekId = null;
  state.activeTaskId = null;
  clearAllSelections();

  const data = getData(ds) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
  updateDetailPanel(data, ds);
  if (pd) document.querySelector(`#calendarGrid [data-date="${pd}"]`)?.classList.remove('selected');
  if (pw) document.querySelector(`#weekCells [data-week="${pw}"]`)?.classList.remove('selected');
  const nc = document.querySelector(`#calendarGrid [data-date="${ds}"]`);
  if (nc) nc.classList.add('selected'); else renderCalendar();
  renderLearningsSection();
  renderHabits();
  emit('date:selected', { dateStr: ds });
}

export function selectWeek(wid) {
  if (state.viewMode === 'people-text') return;
  flushDebounced();
  state.currentDataCache = null;
  state.selectionMode = 'weekly';
  document.body.classList.add('weekly-mode');
  const pd = state.selectedDateStr, pw = state.selectedWeekId;
  state.selectedWeekId = wid;
  state.selectedDateStr = null;
  state.activeTaskId = null;
  clearAllSelections();

  updateDetailPanelWeek(getWeekData(wid) || { tasks: [], notes: '' }, wid);
  if (pd) document.querySelector(`#calendarGrid [data-date="${pd}"]`)?.classList.remove('selected');
  if (pw) document.querySelector(`#weekCells [data-week="${pw}"]`)?.classList.remove('selected');
  document.querySelector(`#weekCells [data-week="${wid}"]`)?.classList.add('selected');
  renderLearningsSection();
  renderHabits();
  emit('date:selected', { weekId: wid });
}

export function navigateMonth(delta) {
  flushDebounced();
  state.currentMonth += delta;
  if (state.currentMonth > 12) { state.currentMonth = 1; state.currentYear++; }
  else if (state.currentMonth < 1) { state.currentMonth = 12; state.currentYear--; }
  renderCalendar({ animate: true });
  renderLearningsSection();
  if (state.selectionMode === 'weekly') {
    const ws = computeWeeksForMonth(state.currentYear, state.currentMonth);
    if (ws.length) selectWeek(ws[0].id);
  }
}

export function goToToday() {
  flushDebounced();
  const ts = getTodayStr(), [y, m] = ts.split('-').map(Number);
  if (state.currentYear !== y || state.currentMonth !== m) {
    state.currentYear = y; state.currentMonth = m; renderCalendar({ animate: true });
  }
  selectDate(ts);
}

// ============================================================
// TEXT CALENDAR MAGNIFYING CIRCLE ENGINE (3.3x @ 190px)
// ============================================================
export function toggleMagnifier(force) {
  isMagnifierOn = typeof force === 'boolean' ? force : !isMagnifierOn;
  const lens = document.getElementById('calendarMagnifierLens');
  const btn = document.getElementById('btnTextMagnifier');
  if (!lens) return;
  if (isMagnifierOn) {
    lens.style.display = 'block';
    btn?.classList.add('active'); btn?.setAttribute('aria-pressed', 'true');
    const r = document.getElementById('calendarGrid')?.getBoundingClientRect();
    magnifierX = r ? r.left + r.width / 2 : window.innerWidth / 2;
    magnifierY = r ? r.top + r.height / 2 : window.innerHeight / 2;
    syncMagnifierClone();
  } else {
    lens.style.display = 'none';
    btn?.classList.remove('active'); btn?.setAttribute('aria-pressed', 'false');
  }
}

function updateMagnifierPosition(cx, cy) {
  const lens = document.getElementById('calendarMagnifierLens');
  const scaler = document.getElementById('magnifierContentScaler');
  const pill = document.getElementById('magnifierHeaderPill');
  const grid = document.getElementById('calendarGrid');
  if (!lens || !grid) return;

  const r = 95, gr = grid.getBoundingClientRect();
  cx = Math.max(Math.max(r + 8, gr.left - 20), Math.min(Math.min(window.innerWidth - r - 8, gr.right + 20), cx));
  cy = Math.max(Math.max(r + 56, gr.top - 20), Math.min(Math.min(window.innerHeight - r - 8, gr.bottom + 20), cy));
  magnifierX = cx; magnifierY = cy;
  lens.style.left = `${cx - r}px`; lens.style.top = `${cy - r}px`;

  const scale = 3.3;
  if (scaler) scaler.style.transform = `translate(${(r - (cx - gr.left) * scale).toFixed(1)}px, ${(r - (cy - gr.top) * scale).toFixed(1)}px) scale(${scale})`;

  if (pill) {
    let targetDate = null;
    for (const c of grid.querySelectorAll('.calendar-cell:not(.empty)')) {
      const rc = c.getBoundingClientRect();
      if (cx >= rc.left && cx <= rc.right && cy >= rc.top && cy <= rc.bottom) { targetDate = c.getAttribute('data-date'); break; }
    }
    if (targetDate) {
      const cnt = (getData(targetDate)?.textCalendar || []).filter((x) => String(x || '').trim()).length;
      pill.textContent = `\ud83d\udd0d Day ${parseInt(targetDate.split('-')[2], 10)} (${cnt} text${cnt === 1 ? '' : 's'})`;
    } else pill.textContent = '\ud83d\udd0d Magnifier';
  }
}

function syncMagnifierClone() {
  if (!isMagnifierOn) return;
  const grid = document.getElementById('calendarGrid'), scaler = document.getElementById('magnifierContentScaler');
  if (!grid || !scaler) return;
  scaler.innerHTML = '';
  const gr = grid.getBoundingClientRect(), cs = getComputedStyle(grid);
  const clone = grid.cloneNode(true);
  clone.id = 'calendarGridClone';
  clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  Object.assign(clone.style, {
    width: `${gr.width}px`, height: `${gr.height}px`, minWidth: `${gr.width}px`, maxWidth: `${gr.width}px`,
    display: 'grid', gridTemplateColumns: cs.gridTemplateColumns, gridTemplateRows: cs.gridTemplateRows,
    gap: cs.gap, padding: cs.padding, margin: '0', boxSizing: 'border-box'
  });
  for (let i = 0; i < grid.children.length && i < clone.children.length; i++) {
    const r = grid.children[i].getBoundingClientRect();
    Object.assign(clone.children[i].style, { width: `${r.width}px`, height: `${r.height}px`, minWidth: `${r.width}px`, minHeight: `${r.height}px`, boxSizing: 'border-box' });
  }
  scaler.appendChild(clone);
  updateMagnifierPosition(magnifierX, magnifierY);
}

export function initCalendar() {
  const grid = document.getElementById('calendarGrid');
  const weekCells = document.getElementById('weekCells');
  const lens = document.getElementById('calendarMagnifierLens');

  document.getElementById('btnPrevMonth')?.addEventListener('click', () => navigateMonth(-1));
  document.getElementById('btnNextMonth')?.addEventListener('click', () => navigateMonth(1));

  if (grid) {
    grid.addEventListener('click', (e) => {
      const c = e.target.closest('.calendar-cell:not(.empty)');
      if (!c) return;
      const ds = c.getAttribute('data-date');
      if (ds) selectDate(ds);
      const pid = e.target.closest('[data-pid]')?.dataset.pid;
      if (pid) emit('pj:open-profile', { personId: pid });
    });
    grid.addEventListener('dblclick', (e) => {
      if (state.viewMode === 'people-text') return;
      const ds = e.target.closest('.calendar-cell:not(.empty)')?.getAttribute('data-date');
      if (!ds) return;
      if (state.viewMode === 'panchanga') openPanchangaModal(ds);
      else openEisenModal(ds);
    });
    grid.addEventListener('pointerdown', (e) => {
      if (!isMagnifierOn) return;
      const c = e.target.closest('.calendar-cell:not(.empty)');
      if (c) { const r = c.getBoundingClientRect(); updateMagnifierPosition(r.left + r.width / 2, r.top + r.height / 2); }
    });
    grid.addEventListener('dragover', (e) => {
      if (state.viewMode === 'people-text') return;
      const cell = e.target.closest('.calendar-cell:not(.empty)');
      const types = e.dataTransfer?.types;
      if (!cell || !types || (!types.includes(MIME.TASK) && !types.includes(MIME.LEARNING))) return;
      e.preventDefault(); e.dataTransfer.dropEffect = 'move';
      grid.querySelectorAll('.calendar-cell.task-drop-target').forEach((n) => { if (n !== cell) n.classList.remove('task-drop-target'); });
      cell.classList.add('task-drop-target');
    });
    grid.addEventListener('dragleave', (e) => {
      const cell = e.target.closest('.calendar-cell');
      if (cell && !cell.contains(e.relatedTarget)) cell.classList.remove('task-drop-target');
    });
    grid.addEventListener('drop', (e) => {
      const cell = e.target.closest('.calendar-cell:not(.empty)');
      if (!cell) return;
      grid.querySelectorAll('.calendar-cell.task-drop-target').forEach((n) => n.classList.remove('task-drop-target'));
      const types = e.dataTransfer?.types;
      const targetDate = cell.getAttribute('data-date');
      if (!targetDate) return;

      if (types?.includes(MIME.TASK)) {
        e.preventDefault(); e.stopPropagation();
        let payload; try { payload = JSON.parse(e.dataTransfer.getData(MIME.TASK)); } catch { return; }
        const fromDate = payload?.sourceDate || (state.selectionMode === 'daily' ? state.selectedDateStr : null);
        if (!payload?.taskId || targetDate === fromDate) return;
        pushUndo(`Move task to ${getShortDate(targetDate)}`);
        if (moveTaskBetweenDates(payload.taskId, fromDate, targetDate)) {
          showToast(`\ud83d\udcc5 Task moved to ${getShortDate(targetDate)}`);
          renderCalendar();
          if (state.selectedDateStr) updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr);
        }
      } else if (types?.includes(MIME.LEARNING)) {
        e.preventDefault(); e.stopPropagation();
        let payload; try { payload = JSON.parse(e.dataTransfer.getData(MIME.LEARNING)); } catch { return; }
        if (!payload?.learningId || targetDate === payload.sourceDate) return;
        pushUndo(`Move learning to ${getShortDate(targetDate)}`);
        const payloadKey = `${payload.learningId}|${payload.sourceDate || ''}`;
        if (state.selectedLearningKeys.size > 0 && state.selectedLearningKeys.has(payloadKey)) {
          const ops = Array.from(state.selectedLearningKeys);
          clearLearningSelections();
          let moved = 0;
          ops.forEach((k) => {
            const i = k.lastIndexOf('|');
            if (i > -1 && moveLearningBetweenDates(k.slice(0, i), k.slice(i + 1), targetDate, { silent: true })) moved++;
          });
          if (moved) {
            renderCalendar(); renderLearningsSection(); renderLearningsToolbar();
            if (state.selectedDateStr) updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr);
            showToast(`\ud83d\udcda ${moved} learning(s) moved to ${getShortDate(targetDate)}`);
          }
        } else {
          clearLearningSelections();
          if (moveLearningBetweenDates(payload.learningId, payload.sourceDate, targetDate)) {
            renderCalendar(); renderLearningsSection();
            if (state.selectedDateStr) updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr);
            showToast(`\ud83d\udcda Learning moved to ${getShortDate(targetDate)}`);
          }
        }
      }
    });
  }

  weekCells?.addEventListener('click', (e) => {
    const wid = e.target.closest('.week-cell')?.getAttribute('data-week');
    if (wid) selectWeek(wid);
  });
  weekCells?.addEventListener('dblclick', (e) => {
    const wid = e.target.closest('.week-cell')?.getAttribute('data-week');
    if (wid) { e.preventDefault(); e.stopPropagation(); openWeekTimeblocksModal(wid); }
  });

  document.getElementById('btnTextMagnifier')?.addEventListener('click', (e) => { e.stopPropagation(); toggleMagnifier(); });
  document.getElementById('magnifierCloseBtn')?.addEventListener('click', (e) => { e.stopPropagation(); toggleMagnifier(false); });
  if (lens) {
    lens.addEventListener('pointerdown', (e) => {
      if (e.target.closest('#magnifierCloseBtn')) return;
      isDraggingMagnifier = true; dragStartX = e.clientX; dragStartY = e.clientY;
      startLensX = magnifierX; startLensY = magnifierY;
      lens.setPointerCapture(e.pointerId); e.preventDefault();
    });
    lens.addEventListener('pointermove', (e) => {
      if (isDraggingMagnifier) { updateMagnifierPosition(startLensX + e.clientX - dragStartX, startLensY + e.clientY - dragStartY); e.preventDefault(); }
    });
    const stop = (e) => { if (isDraggingMagnifier) { isDraggingMagnifier = false; try { lens.releasePointerCapture(e.pointerId); } catch {} } };
    lens.addEventListener('pointerup', stop); lens.addEventListener('pointercancel', stop);
  }
  window.addEventListener('resize', () => { if (isMagnifierOn) syncMagnifierClone(); });
  window.addEventListener('scroll', () => { if (isMagnifierOn) updateMagnifierPosition(magnifierX, magnifierY); }, { passive: true });

  on('cell:update', (p) => { if (p?.dateStr) updateSingleCell(p.dateStr, p); });
  on('week:update', (p) => {
    if (p?.weekId) updateSingleWeekCell(p.weekId, p);
    if (!p?.skipDetail && state.selectionMode === 'weekly' && state.selectedWeekId === p?.weekId) updateDetailPanelWeek(getWeekData(p.weekId), p.weekId);
  });
  on('calendar:render', (p) => renderCalendar(p));
  on('calendar:select-date', (p) => {
    if (!p?.dateStr) return;
    const [y, m] = p.dateStr.split('-').map(Number);
    if (state.currentYear !== y || state.currentMonth !== m) { state.currentYear = y; state.currentMonth = m; renderCalendar({ animate: !!p.animate }); }
    selectDate(p.dateStr);
  });
  on('calendar:select-week', (p) => { if (p?.weekId) selectWeek(p.weekId); });
  on('data:mutated', (p) => {
    if (p?.source === 'storage' || p?.source === 'learnings' || p?.source === 'detail' || p?.source === 'eisen') renderCalendar();
  });
  on('idb:ready', () => { renderCalendar(); if (state.selectedDateStr) selectDate(state.selectedDateStr); });
  on('sync:applied', (p) => {
    renderCalendar();
    if (!p?.skipActiveEditor) {
      if (state.selectionMode === 'daily' && state.selectedDateStr) updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr);
      else if (state.selectionMode === 'weekly' && state.selectedWeekId) updateDetailPanelWeek(getWeekData(state.selectedWeekId), state.selectedWeekId);
    }
  });
  on('undo:restored', () => {
    renderCalendar();
    if (state.selectionMode === 'daily' && state.selectedDateStr) updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr);
    else if (state.selectionMode === 'weekly' && state.selectedWeekId) updateDetailPanelWeek(getWeekData(state.selectedWeekId), state.selectedWeekId);
  });
}
