import { KEYS } from '../core/constants.js';
import {
  formatDateStr, getTodayStr, getDaysInMonth, getFirstDayOffset,
  getFormattedDate, genUniqueId, escapeHtml
} from '../core/utils.js';
import { state, on, emit, flushDebounced } from '../core/store.js';
import { appStorage, getData, saveData, setLocalKeyTimestamp } from '../core/storage.js';
import { showToast, showSaved, ModalStack } from '../core/dom.js';
import { scheduleCloudPush } from '../core/sync.js';

const habitCompletionsCache = new Map();
let currentManagingHabitName = null;
let currentManagingHabitId = null;
let habitFilter = 'all'; // 'all' | 'forming' | 'established'

const FREQ_INTERVALS = { daily: 1, alternate: 2, gap2: 3, weekly: 7 };
const FREQ_LABELS = {
  daily: 'Daily',
  alternate: 'Alternate Day',
  gap2: '2-Day Gap',
  weekly: 'Weekly'
};

export function getHabitIntervalDays(h) {
  if (!h) return 1;
  if (h.frequency in FREQ_INTERVALS) return FREQ_INTERVALS[h.frequency];
  return Math.max(1, parseInt(h.intervalDays, 10) || 1);
}

export function getHabitFrequencyLabel(frequency, intervalDays) {
  if (frequency === 'custom') return `Every ${intervalDays || 1}d`;
  return FREQ_LABELS[frequency] || 'Daily';
}

export function loadHabits() {
  const raw = appStorage.getItem(KEYS.HABITS_LEGACY) || appStorage.getItem(KEYS.HABITS_LIST);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let modified = false;
    const habits = parsed.map((item) => {
      if (typeof item === 'string') {
        modified = true;
        return {
          id: genUniqueId('t_'),
          name: item,
          createdDate: getTodayStr(),
          frequency: 'daily',
          intervalDays: 1,
          formationTarget: 21,
          streakAdjustment: 0,
          streakFrozen: false,
          notes: ''
        };
      }
      if (item && typeof item === 'object' && item.name) {
        if (!item.id) { item.id = genUniqueId('t_'); modified = true; }
        if (!item.createdDate) { item.createdDate = getTodayStr(); modified = true; }
        if (!item.frequency) { item.frequency = 'daily'; modified = true; }
        if (!item.intervalDays) {
          item.intervalDays = FREQ_INTERVALS[item.frequency] || 1;
          modified = true;
        }
        if (item.formationTarget === undefined || isNaN(item.formationTarget) || item.formationTarget < 1) {
          item.formationTarget = 21;
          modified = true;
        }
        if (item.streakAdjustment === undefined) { item.streakAdjustment = 0; modified = true; }
        if (item.streakFrozen === undefined) { item.streakFrozen = item.frozen === true; modified = true; }
        if (item.frozen === undefined) item.frozen = item.streakFrozen === true;
        return item;
      }
      return null;
    }).filter(Boolean);
    if (modified) saveHabitsToStorage(habits);
    return habits;
  } catch {
    return [];
  }
}

export function saveHabitsToStorage(habits) {
  habitCompletionsCache.clear();
  appStorage.setItem(KEYS.HABITS_LEGACY, JSON.stringify(habits));
  try {
    if (Array.isArray(habits)) {
      const now = Date.now();
      habits.forEach((h) => {
        if (h && h.id) {
          h.updatedAt = h.updatedAt || now;
          const hKey = `hdef_${h.id}`;
          appStorage.setItem(hKey, JSON.stringify(h));
          setLocalKeyTimestamp(hKey, h.updatedAt);
        }
      });
    }
  } catch {}
  scheduleCloudPush(200);
}

export function getStoredHabitsForDate(d) {
  if (habitCompletionsCache.has(d)) return habitCompletionsCache.get(d);
  const raw = appStorage.getItem(KEYS.STORAGE_PREFIX + d);
  if (!raw || !raw.includes('"habits"')) {
    habitCompletionsCache.set(d, []);
    return [];
  }
  try {
    const p = JSON.parse(raw);
    const arr = (p && Array.isArray(p.habits)) ? p.habits : [];
    habitCompletionsCache.set(d, arr);
    return arr;
  } catch {
    habitCompletionsCache.set(d, []);
    return [];
  }
}

export function getHabitCompletions(d, optionalHabits) {
  const dayComps = getStoredHabitsForDate(d);
  const hs = optionalHabits || loadHabits();
  const historyComps = hs.filter((h) => Array.isArray(h.history) && h.history.includes(d)).map((h) => h.name);
  return Array.from(new Set([...dayComps, ...historyComps]));
}

export function setHabitCompletion(d, name, completed) {
  habitCompletionsCache.clear();
  const data = getData(d) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
  if (!Array.isArray(data.habits)) data.habits = [];
  const idx = data.habits.indexOf(name);
  if (completed && idx === -1) data.habits.push(name);
  else if (!completed && idx !== -1) data.habits.splice(idx, 1);
  saveData(d, data);

  const hs = loadHabits();
  const h = hs.find((x) => x.name === name || x.id === name);
  if (h && Array.isArray(h.history)) {
    const hi = h.history.indexOf(d);
    if (completed && hi === -1) h.history.push(d);
    else if (!completed && hi !== -1) h.history.splice(hi, 1);
    saveHabitsToStorage(hs);
  }

  if (completed && h) {
    const target = h.formationTarget || 21;
    const newStreak = getHabitStreak(h, d, hs);
    if (newStreak === target) {
      showToast(`\ud83c\udf89 Milestone Reached: "${name}" reached ${target} days and graduated into an Established Routine!`);
    }
  }
  emit('habits:changed', { dateStr: d, habit: name, completed });
  emit('cell:update', { dateStr: d, pop: true });
}

function dayDiff(laterDateStr, earlierDateStr) {
  return Math.round((new Date(`${laterDateStr}T12:00:00`) - new Date(`${earlierDateStr}T12:00:00`)) / 86400000);
}

function stepDateStr(dt, delta) {
  dt.setDate(dt.getDate() + delta);
  return formatDateStr(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

export function isHabitDueOnDate(hOrName, targetDateStr, optionalHabits) {
  const hs = optionalHabits || loadHabits();
  const h = typeof hOrName === 'string' ? hs.find((x) => x.name === hOrName || x.id === hOrName) : hOrName;
  if (!h) return false;
  const interval = getHabitIntervalDays(h);
  if (interval <= 1) return true;
  if (getHabitCompletions(targetDateStr, hs).includes(h.name)) return true;

  let lastDone = null;
  const cursor = new Date(`${targetDateStr}T12:00:00`);
  const createdDate = h.createdDate || '2020-01-01';
  for (let i = 0; i < 60; i++) {
    const ds = stepDateStr(cursor, -1);
    if (ds < createdDate) break;
    if (getHabitCompletions(ds, hs).includes(h.name)) { lastDone = ds; break; }
  }
  if (!lastDone) {
    const start = h.createdDate || getTodayStr();
    return dayDiff(targetDateStr, start) % interval === 0;
  }
  return dayDiff(targetDateStr, lastDone) >= interval;
}

function computeRunStreak(h, startDateStr, isDoneFn, optionalHabits, refDateStr = null) {
  const interval = getHabitIntervalDays(h);
  const manualAdj = parseInt(h.streakAdjustment, 10) || 0;
  const isFrozen = h.streakFrozen === true;
  const createdDate = h.createdDate || '2020-01-01';
  const dt = new Date(`${startDateStr}T12:00:00`);
  let ds = formatDateStr(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  const todayStr = getTodayStr();

  if ((ds >= todayStr || ds === refDateStr) && !isDoneFn(ds, optionalHabits)) {
    ds = stepDateStr(dt, -1);
  }

  let streak = 0;
  let lastDone = null;
  let daysSinceLast = 0;
  for (let step = 0; step <= 365; step++) {
    if (ds < createdDate) break;
    if (isDoneFn(ds, optionalHabits)) {
      if (lastDone && dayDiff(lastDone, ds) > interval && !isFrozen) break;
      streak++;
      lastDone = ds;
      daysSinceLast = 0;
    } else {
      daysSinceLast++;
      if ((daysSinceLast >= interval && !isFrozen) || daysSinceLast > 60) break;
    }
    ds = stepDateStr(dt, -1);
  }
  return Math.max(0, streak + manualAdj);
}

export function getHabitStreak(nameOrHabit, refDateStr, optionalHabits) {
  const name = typeof nameOrHabit === 'object' && nameOrHabit?.name ? nameOrHabit.name : nameOrHabit;
  const habits = optionalHabits || loadHabits();
  const h = typeof nameOrHabit === 'object' && nameOrHabit ? nameOrHabit : habits.find((x) => x.name === name || x.id === name);
  if (!h) return 0;
  return computeRunStreak(h, refDateStr, (ds, hs) => getHabitCompletions(ds, hs).includes(name), habits, refDateStr);
}

export function getHabitDetailedStats(name, optionalHabit, optionalHabits) {
  const habits = optionalHabits || loadHabits();
  const h = optionalHabit || habits.find((x) => x.name === name);
  if (!h) return { currentStreak: 0, bestStreak: 0, totalCompletions: 0, monthRate: 0 };

  const interval = getHabitIntervalDays(h);
  const manualAdj = parseInt(h.streakAdjustment, 10) || 0;
  const todayStr = getTodayStr();
  const completedDatesSet = new Set();

  if (Array.isArray(h.history)) {
    h.history.forEach((d) => { if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) completedDatesSet.add(d); });
  }
  for (let i = 0; i < appStorage.length; i++) {
    const k = appStorage.key(i);
    if (!k || !k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) continue;
    const ds = k.slice(KEYS.STORAGE_PREFIX.length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ds)) continue;
    const raw = appStorage.getItem(k);
    if (raw && raw.includes(name) && getStoredHabitsForDate(ds).includes(name)) {
      completedDatesSet.add(ds);
    }
  }

  const completedDates = Array.from(completedDatesSet).sort();
  const totalCompletions = completedDates.length;
  const currentStreak = computeRunStreak(h, todayStr, (ds) => completedDatesSet.has(ds), habits, todayStr);

  let best = 0, run = 0, prev = null;
  completedDates.forEach((dStr) => {
    run = !prev || dayDiff(dStr, prev) <= interval ? run + 1 : 1;
    if (run > best) best = run;
    prev = dStr;
  });
  const bestStreak = Math.max(best + manualAdj, currentStreak);

  const thirtyAgo = new Date();
  thirtyAgo.setDate(thirtyAgo.getDate() - 30);
  const thirtyStr = formatDateStr(thirtyAgo.getFullYear(), thirtyAgo.getMonth() + 1, thirtyAgo.getDate());
  let last30Count = 0;
  completedDates.forEach((dStr) => { if (dStr >= thirtyStr && dStr <= todayStr) last30Count++; });
  const expectedIn30 = Math.max(1, Math.round(30 / interval));
  const monthRate = Math.min(100, Math.round((last30Count / expectedIn30) * 100));

  return { currentStreak, bestStreak, totalCompletions, monthRate };
}

export function getHabitNextDueText(h, curDate, optionalHabits) {
  if (!h) return 'Rest day';
  const interval = getHabitIntervalDays(h);
  if (interval <= 1) return 'Due tomorrow';
  const hs = optionalHabits || loadHabits();
  let lastDone = null;
  const cursor = new Date(`${curDate}T12:00:00`);
  const createdDate = h.createdDate || '2020-01-01';
  for (let i = 0; i < 60; i++) {
    const ds = formatDateStr(cursor.getFullYear(), cursor.getMonth() + 1, cursor.getDate());
    if (ds < createdDate) break;
    if (getHabitCompletions(ds, hs).includes(h.name)) { lastDone = ds; break; }
    cursor.setDate(cursor.getDate() - 1);
  }
  const daysSince = lastDone
    ? dayDiff(curDate, lastDone)
    : (() => {
        const diff = dayDiff(curDate, h.createdDate || curDate);
        return diff >= 0 ? (diff % interval) : 0;
      })();
  const rem = Math.max(1, interval - daysSince);
  return rem === 1 ? 'Rest (Due tomorrow)' : `Rest (Due in ${rem}d)`;
}

function sortHabitsForDisplay(arr, sc, curDate, optionalHabits) {
  const hs = optionalHabits || arr;
  const dueMap = new Map(arr.map((h) => [h.name || h.id, isHabitDueOnDate(h, curDate, hs)]));
  return arr.slice().sort((a, b) => {
    const aDone = sc.includes(a.name) ? 1 : 0;
    const bDone = sc.includes(b.name) ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    const aDue = dueMap.get(a.name || a.id) ? 0 : 1;
    const bDue = dueMap.get(b.name || b.id) ? 0 : 1;
    return aDue - bDue;
  });
}

export function moveHabit(hName, direction) {
  const hs = loadHabits();
  if (hs.length < 2) return;
  const curDate = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr();
  const sc = getHabitCompletions(curDate, hs);
  const sorted = sortHabitsForDisplay(hs, sc, curDate, hs);
  const dispIdx = sorted.findIndex((x) => x.name === hName);
  const targetDispIdx = direction === 'up' ? dispIdx - 1 : dispIdx + 1;
  if (dispIdx === -1 || targetDispIdx < 0 || targetDispIdx >= sorted.length) return;

  const targetHabit = sorted[targetDispIdx];
  const i1 = hs.findIndex((x) => x.name === hName);
  const i2 = hs.findIndex((x) => x.name === targetHabit.name);
  if (i1 === -1 || i2 === -1 || i1 === i2) return;
  [hs[i1], hs[i2]] = [hs[i2], hs[i1]];
  saveHabitsToStorage(hs);
  renderHabits();
}

function renderHabitsCardList(arr, sc, curDate, allHs) {
  return arr.map((h, dispIdx) => {
    const ic = sc.includes(h.name);
    const st = getHabitStreak(h, curDate, allHs);
    const ia = state.selectedHabit === h.name;
    const isDue = isHabitDueOnDate(h, curDate, allHs);
    const freqLabel = getHabitFrequencyLabel(h.frequency, h.intervalDays);
    const target = h.formationTarget || 21;
    const isEstablished = st >= target;
    const pct = Math.min(100, Math.round((st / target) * 100));

    let statusText = 'Rest day', statusClass = 'status-rest';
    if (ic) { statusText = 'Done today'; statusClass = 'status-done'; }
    else if (isDue) { statusText = 'Due today'; statusClass = 'status-due'; }
    else { statusText = getHabitNextDueText(h, curDate, allHs); }

    const badgeHtml = isEstablished
      ? `<span class="habit-badge habit-established-badge" title="Established Routine! (${st} days streak)">&#11088; Established</span>`
      : `<span class="habit-badge habit-forming-badge" title="Habit formation progress: ${st} of ${target} days (${pct}%)">&#127793; Day ${st}/${target}</span>`;

    const streakPillHtml = isEstablished
      ? `<div class="habit-flame-pill habit-streak-pill established" title="Master streak: ${st} days!">&#128293; <span class="streak-count">${st}</span></div>`
      : (st > 0 ? `<div class="habit-flame-pill habit-streak-pill" title="Formation streak: ${st} of ${target} days">&#127793; <span class="streak-count">${st}d</span></div>` : `<div class="habit-flame-pill habit-streak-pill empty" title="No active streak">&#9675; 0</div>`);

    const progressBarHtml = !isEstablished
      ? `<div class="habit-formation-track" title="Formation: ${st}/${target} days (${pct}%)"><div class="habit-formation-bar" style="width:${pct}%;"></div></div>`
      : '';

    const isFirst = dispIdx === 0;
    const isLast = dispIdx === arr.length - 1;
    return `
      <div class="habit-card ${ic ? 'is-completed' : ''} ${isDue ? 'is-due' : 'is-rest'} ${isEstablished ? 'is-established' : 'is-forming'}" data-habit="${escapeHtml(h.name)}" data-habit-id="${h.id || escapeHtml(h.name)}">
        <div class="habit-card-main">
          <button type="button" class="habit-toggle-btn ${ic ? 'checked' : ''}" data-habit="${escapeHtml(h.name)}" title="${ic ? 'Mark as incomplete' : 'Mark as complete'}">
            <span class="habit-check-icon">&#10003;</span>
          </button>
          <div class="habit-info" data-habit-name="${escapeHtml(h.name)}" title="Click to view month calendar history &amp; 21-day pathway">
            <div class="habit-name habit-card-name ${ia ? 'active' : ''}">${escapeHtml(h.name)}</div>
            <div class="habit-badges">
              <span class="habit-badge habit-freq-badge">${escapeHtml(freqLabel)}</span>
              <span class="habit-badge habit-status-badge ${statusClass}">${statusText}</span>
              ${badgeHtml}
              ${h.streakFrozen ? '<span class="habit-badge habit-frozen-badge">&#10052;&#65039; Frozen</span>' : ''}
            </div>
            ${progressBarHtml}
          </div>
          <div class="habit-streak-wrap">${streakPillHtml}</div>
          <div class="habit-card-actions">
            <button type="button" class="habit-reorder-btn habit-move-up" data-move-habit-up="${escapeHtml(h.name)}" title="Move habit up" ${isFirst ? 'disabled style="opacity:0.25;cursor:default;"' : ''}>&#9650;</button>
            <button type="button" class="habit-reorder-btn habit-move-down" data-move-habit-down="${escapeHtml(h.name)}" title="Move habit down" ${isLast ? 'disabled style="opacity:0.25;cursor:default;"' : ''}>&#9660;</button>
            <button type="button" class="habit-manage-btn" data-manage-habit="${escapeHtml(h.name)}" title="Manage streak, frequency, and formation goal">&#9881;&#65039;</button>
            <button type="button" class="habit-delete-btn" data-delete-habit="${escapeHtml(h.name)}" title="Delete habit">&#10005;</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

export function renderHabitMiniCalendar() {
  const container = document.getElementById('habitMiniCalendarContainer');
  if (!container) return;
  if (!state.selectedHabit) { container.innerHTML = ''; return; }

  const dim = getDaysInMonth(state.currentYear, state.currentMonth);
  const off = getFirstDayOffset(state.currentYear, state.currentMonth);
  const ts = Math.ceil((off + dim) / 7) * 7;
  const todayStr = getTodayStr();
  const hs = loadHabits();
  const h = hs.find((x) => x.name === state.selectedHabit);
  const stats = getHabitDetailedStats(state.selectedHabit, h, hs);
  const freqLbl = h ? getHabitFrequencyLabel(h.frequency, h.intervalDays) : 'Daily';
  const target = h?.formationTarget || 21;
  const curStreak = stats.currentStreak;
  const isEstablished = curStreak >= target;
  const pct = Math.min(100, Math.round((curStreak / target) * 100));

  let pips = '';
  const numPips = Math.min(target, 42);
  for (let day = 1; day <= numPips; day++) {
    const isDone = day <= curStreak;
    const isNext = day === curStreak + 1;
    pips += `<div class="pathway-pip ${isDone ? 'done' : isNext ? 'next' : ''}" title="Day ${day}${isDone ? ' (Completed)' : isNext ? ' (Next milestone)' : ''}">${isDone ? '&#10003;' : day}</div>`;
  }

  const cells = [];
  ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d) => cells.push(`<div style="font-size:.55rem;font-weight:700;color:var(--text-secondary);text-align:center;">${d}</div>`));
  for (let i = 0; i < ts; i++) {
    if (i < off || i >= off + dim) { cells.push('<div></div>'); continue; }
    const day = i - off + 1;
    const ds = formatDateStr(state.currentYear, state.currentMonth, day);
    const dn = getHabitCompletions(ds, hs).includes(state.selectedHabit);
    cells.push(`<div class="habit-mini-cell${ds === todayStr ? ' today' : ''}${dn ? ' done' : ''}" data-habit-cell-date="${ds}" title="${getFormattedDate(ds)}: ${dn ? 'Completed' : 'Not completed'} (Click to toggle)">${day}</div>`);
  }

  container.innerHTML = `
    <div class="habit-calendar-section" style="margin-top:10px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-md);padding:10px;">
      <div class="habit-calendar-title" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <span style="font-weight:700;font-size:0.85rem;color:var(--text);">&#128197; ${escapeHtml(state.selectedHabit)} <span style="font-size:0.7rem;font-weight:600;color:var(--accent);margin-left:6px;">(${escapeHtml(freqLbl)} &#8226; Streak: &#128293;${stats.currentStreak} &#8226; Best: &#11088;${stats.bestStreak})</span></span>
        <button type="button" class="habit-calendar-deselect" id="habitCalendarDeselect" style="background:transparent;border:1px solid var(--border);border-radius:4px;color:var(--text-secondary);font-size:0.7rem;padding:2px 6px;cursor:pointer;">&#10005; Close</button>
      </div>
      <div class="habit-pathway-card">
        <div class="habit-pathway-header">
          <div class="habit-pathway-title">
            <span>${isEstablished ? '&#11088; Routine Established!' : '&#127793; 21-Day Habit Pathway'}</span>
            <span class="habit-pathway-pct">${curStreak}/${target} Days (${pct}%)</span>
          </div>
          <div class="habit-pathway-phases">
            <span class="phase-lbl ${curStreak < 7 ? 'active' : ''}">Phase 1: Initiation (D1-7)</span>
            <span class="phase-sep">&#8226;</span>
            <span class="phase-lbl ${curStreak >= 7 && curStreak < 14 ? 'active' : ''}">Phase 2: Transition (D8-14)</span>
            <span class="phase-sep">&#8226;</span>
            <span class="phase-lbl ${curStreak >= 14 && curStreak < 21 ? 'active' : ''}">Phase 3: Integration (D15-21)</span>
          </div>
        </div>
        <div class="habit-pathway-track">${pips}</div>
      </div>
      <div class="habit-mini-grid">${cells.join('')}</div>
    </div>`;
}

export function renderHabits() {
  const hs = loadHabits();
  const curDate = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr();
  const sc = getHabitCompletions(curDate, hs);

  let completedCount = 0, formingCount = 0, establishedCount = 0;
  hs.forEach((h) => {
    if (sc.includes(h.name)) completedCount++;
    if (getHabitStreak(h, curDate, hs) >= (h.formationTarget || 21)) establishedCount++;
    else formingCount++;
  });

  const habitsSection = document.getElementById('habitsSection');
  const headerEl = habitsSection?.querySelector('.habits-header');
  if (headerEl) {
    const allDone = hs.length > 0 && completedCount === hs.length;
    headerEl.innerHTML = `
      <div class="habits-header-main" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;width:100%;">
        <div class="habits-title-wrap">
          <span class="habits-title-icon">&#127919;</span>
          <span class="habits-title-text">Habits &amp; Routines</span>
          <span class="habits-progress-pill ${allDone ? 'all-done' : ''}" id="habitsProgressPill">${completedCount}/${hs.length} Done</span>
        </div>
        <div class="habit-filter-tabs" id="habitFilterTabs">
          <button type="button" class="habit-filter-btn ${habitFilter === 'all' ? 'active' : ''}" data-habit-filter="all">All (${hs.length})</button>
          <button type="button" class="habit-filter-btn ${habitFilter === 'forming' ? 'active' : ''}" data-habit-filter="forming">&#127793; Forming (${formingCount})</button>
          <button type="button" class="habit-filter-btn ${habitFilter === 'established' ? 'active' : ''}" data-habit-filter="established">&#11088; Established (${establishedCount})</button>
        </div>
      </div>`;
  }

  let html = '';
  if (hs.length === 0) {
    html = '<div class="learnings-empty" style="padding:12px;text-align:center;">No habits defined yet. Add your first habit below!</div>';
  } else {
    const filtered = habitFilter === 'forming'
      ? hs.filter((h) => getHabitStreak(h, curDate, hs) < (h.formationTarget || 21))
      : habitFilter === 'established'
        ? hs.filter((h) => getHabitStreak(h, curDate, hs) >= (h.formationTarget || 21))
        : hs;

    if (filtered.length === 0) {
      const msg = habitFilter === 'forming'
        ? 'No habits currently in formation. All active habits are established!'
        : 'No established habits yet. Complete a habit for 21 consecutive days to establish it!';
      html = `<div class="learnings-empty" style="padding:12px;text-align:center;">${msg}</div>`;
    } else if (habitFilter !== 'all') {
      html = renderHabitsCardList(sortHabitsForDisplay(filtered, sc, curDate, hs), sc, curDate, hs);
    } else {
      const formingList = hs.filter((h) => getHabitStreak(h, curDate, hs) < (h.formationTarget || 21));
      const estList = hs.filter((h) => getHabitStreak(h, curDate, hs) >= (h.formationTarget || 21));
      if (formingList.length > 0 && estList.length > 0) {
        html += `<div class="habit-subgroup-title">&#127793; In Formation (${formingList.length}) <span class="habit-subgroup-hint">&#8226; Target: 21 Days</span></div>`;
        html += renderHabitsCardList(sortHabitsForDisplay(formingList, sc, curDate, hs), sc, curDate, hs);
        html += `<div class="habit-subgroup-title" style="margin-top:12px;">&#11088; Established Routines (${estList.length}) <span class="habit-subgroup-hint">&#8226; Mastered 21+ Days</span></div>`;
        html += renderHabitsCardList(sortHabitsForDisplay(estList, sc, curDate, hs), sc, curDate, hs);
      } else {
        html = renderHabitsCardList(sortHabitsForDisplay(filtered, sc, curDate, hs), sc, curDate, hs);
      }
    }
  }

  const habitList = document.getElementById('habitList');
  if (habitList) habitList.innerHTML = html;
  renderHabitMiniCalendar();
}

export function addNewHabit() {
  const input = document.getElementById('habitAddInput');
  const freqSelect = document.getElementById('habitAddFreqSelect');
  const n = input?.value?.trim();
  if (!n) return;

  const hs = loadHabits();
  if (hs.some((h) => h.name.toLowerCase() === n.toLowerCase())) {
    alert('A habit with this name already exists.');
    return;
  }

  const freq = freqSelect?.value || 'daily';
  hs.push({
    id: genUniqueId('t_'),
    name: n,
    createdDate: getTodayStr(),
    frequency: freq,
    intervalDays: FREQ_INTERVALS[freq] || 1,
    formationTarget: 21,
    streakAdjustment: 0,
    streakFrozen: false,
    notes: ''
  });
  saveHabitsToStorage(hs);
  input.value = '';
  if (!state.selectedHabit) state.selectedHabit = n;
  renderHabits();
}

function cleanupHabitModal() {
  const ov = document.getElementById('habitManageOverlay');
  if (ov) ov.style.display = 'none';
  currentManagingHabitName = null;
  currentManagingHabitId = null;
}

export function closeHabitManageModal() {
  ModalStack.close('habitManageOverlay');
}

export function openHabitManageModal(hOrName) {
  const habits = loadHabits();
  const h = (typeof hOrName === 'object' && hOrName)
    ? (habits.find((x) => (hOrName.id && x.id === hOrName.id) || x.name === hOrName.name) || hOrName)
    : habits.find((x) => x.name === hOrName || x.id === hOrName);
  if (!h) return;

  currentManagingHabitName = h.name;
  currentManagingHabitId = h.id || null;
  const body = document.getElementById('habitManageBody');
  const ov = document.getElementById('habitManageOverlay');
  if (!ov || !body) return;

  const stats = getHabitDetailedStats(h.name, h, habits);
  let bubbleHTML = '';
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = formatDateStr(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const isDone = getHabitCompletions(ds, habits).includes(h.name);
    const dayLetter = ['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()];
    bubbleHTML += `<div class="habit-bubble-item ${isDone ? 'checked' : ''}" data-bubble-date="${ds}" title="${getFormattedDate(ds)}: ${isDone ? 'Done' : 'Not done'} (Click to toggle)"><span class="habit-bubble-day">${dayLetter} ${d.getDate()}</span><span class="habit-bubble-state">${isDone ? '&#10003;' : '&#9675;'}</span></div>`;
  }

  body.innerHTML = `
    <div class="habit-m-group">
      <label class="habit-m-label" for="habitManageName">Habit Name</label>
      <input type="text" id="habitManageName" class="habit-m-input" value="${escapeHtml(h.name)}" />
    </div>
    <div class="habit-m-group">
      <label class="habit-m-label" for="habitManageFreq">Tracking Frequency</label>
      <select id="habitManageFreq" class="habit-m-select">
        <option value="daily" ${h.frequency === 'daily' ? 'selected' : ''}>Daily (Track every day)</option>
        <option value="alternate" ${h.frequency === 'alternate' ? 'selected' : ''}>Every Alternate Day (1-day gap)</option>
        <option value="gap2" ${h.frequency === 'gap2' ? 'selected' : ''}>Maintain 2-Day Gap (Every 3 days)</option>
        <option value="weekly" ${h.frequency === 'weekly' ? 'selected' : ''}>Weekly (Once every 7 days)</option>
        <option value="custom" ${h.frequency === 'custom' ? 'selected' : ''}>Custom Interval</option>
      </select>
    </div>
    <div class="habit-m-group" id="habitManageCustomWrap" style="display:${h.frequency === 'custom' ? 'flex' : 'none'};">
      <label class="habit-m-label" for="habitManageInterval">Days Between Cycles</label>
      <input type="number" id="habitManageInterval" class="habit-m-input" min="1" max="90" value="${h.intervalDays || 1}" />
    </div>
    <div class="habit-m-group">
      <label class="habit-m-label" for="habitManageTarget">Habit Formation Goal</label>
      <div style="display:flex;align-items:center;gap:8px;">
        <input type="number" id="habitManageTarget" class="habit-m-input" min="7" max="365" value="${h.formationTarget || 21}" style="width:85px;" />
        <span style="font-size:0.75rem;color:var(--text-secondary);">consecutive days (Standard: 21 days)</span>
      </div>
    </div>
    <div class="habit-streak-box">
      <div class="habit-streak-display">
        <span class="habit-m-label">Current Streak</span>
        <span class="habit-streak-val" id="habitManageStreakVal">&#128293; ${stats.currentStreak}</span>
      </div>
      <div style="font-size:0.75rem;color:var(--text-secondary);">Manual Streak Offset / Adjustment:</div>
      <div class="habit-stepper-row">
        <button type="button" class="habit-step-btn" data-step="-5">-5</button>
        <button type="button" class="habit-step-btn" data-step="-1">-1</button>
        <input type="number" id="habitManageStreakAdj" class="habit-step-input" value="${h.streakAdjustment || 0}" />
        <button type="button" class="habit-step-btn" data-step="1">+1</button>
        <button type="button" class="habit-step-btn" data-step="5">+5</button>
        <button type="button" class="habit-step-btn" data-step="reset">Reset</button>
      </div>
      <div style="margin-top:6px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:0.8rem;color:var(--text-secondary);">
          <input type="checkbox" id="habitManageFreeze" name="habitFreezeStreak" ${h.streakFrozen ? 'checked' : ''} />
          <span>&#10052;&#65039; Freeze Streak (Preserve streak during sick days / vacation)</span>
        </label>
      </div>
    </div>
    <div class="habit-m-group">
      <label class="habit-m-label">Past 14 Days Check-in History (Click to toggle)</label>
      <div class="habit-bubble-trail">${bubbleHTML}</div>
    </div>
    <div class="habit-m-stats">
      <div class="habit-stat-tile"><span class="habit-stat-num">&#11088; ${stats.bestStreak}</span><span class="habit-stat-lbl">Best Streak</span></div>
      <div class="habit-stat-tile"><span class="habit-stat-num">&#10003; ${stats.totalCompletions}</span><span class="habit-stat-lbl">Total Done</span></div>
      <div class="habit-stat-tile"><span class="habit-stat-num">&#128200; ${stats.monthRate}%</span><span class="habit-stat-lbl">30d Rate</span></div>
    </div>`;

  const freqSelect = document.getElementById('habitManageFreq');
  const customWrap = document.getElementById('habitManageCustomWrap');
  freqSelect?.addEventListener('change', () => {
    if (customWrap) customWrap.style.display = freqSelect.value === 'custom' ? 'flex' : 'none';
  });

  const adjInput = document.getElementById('habitManageStreakAdj');
  const streakDisplay = document.getElementById('habitManageStreakVal');
  const updateStreakPreview = () => {
    const curAdj = parseInt(adjInput?.value || '0', 10) || 0;
    const updated = Math.max(0, stats.currentStreak - (h.streakAdjustment || 0) + curAdj);
    if (streakDisplay) streakDisplay.textContent = `\ud83d\udd25 ${updated}`;
  };
  body.querySelectorAll('[data-step]').forEach((btn) => {
    btn.onclick = () => {
      const step = btn.dataset.step;
      let curAdj = parseInt(adjInput?.value || '0', 10) || 0;
      curAdj = step === 'reset' ? 0 : curAdj + parseInt(step, 10);
      if (adjInput) adjInput.value = curAdj;
      updateStreakPreview();
    };
  });
  adjInput?.addEventListener('input', updateStreakPreview);

  body.querySelectorAll('[data-bubble-date]').forEach((bubble) => {
    bubble.onclick = () => {
      const targetDate = bubble.dataset.bubbleDate;
      const next = !bubble.classList.contains('checked');
      setHabitCompletion(targetDate, h.name, next);
      bubble.classList.toggle('checked', next);
      const st = bubble.querySelector('.habit-bubble-state');
      if (st) st.textContent = next ? '\u2713' : '\u25CB';
      if (streakDisplay) streakDisplay.textContent = `\ud83d\udd25 ${getHabitStreak(h, getTodayStr(), habits)}`;
      renderHabits();
    };
  });

  ov.dataset.flexDisplay = '1';
  ov.style.display = 'flex';
  ModalStack.open('habitManageOverlay', cleanupHabitModal);
}

export function saveHabitManageModal() {
  if (!currentManagingHabitName && !currentManagingHabitId) return;
  const newName = document.getElementById('habitManageName')?.value?.trim() || '';
  if (!newName) { alert('Habit name cannot be empty.'); return; }

  const habits = loadHabits();
  const h = habits.find((x) => (currentManagingHabitId && x.id === currentManagingHabitId) || x.name === currentManagingHabitName)
    || habits.find((x) => x.name.toLowerCase() === String(currentManagingHabitName || '').toLowerCase());
  if (!h) { closeHabitManageModal(); return; }

  const targetId = currentManagingHabitName || h.name;
  if (newName.toLowerCase() !== targetId.toLowerCase() && habits.some((x) => x.name.toLowerCase() === newName.toLowerCase())) {
    alert('A habit with that name already exists.');
    return;
  }

  const oldName = h.name;
  h.name = newName;
  h.frequency = document.getElementById('habitManageFreq')?.value || 'daily';
  h.intervalDays = h.frequency === 'custom'
    ? Math.max(1, parseInt(document.getElementById('habitManageInterval')?.value || '1', 10) || 1)
    : (FREQ_INTERVALS[h.frequency] || 1);
  h.streakAdjustment = parseInt(document.getElementById('habitManageStreakAdj')?.value || '0', 10) || 0;
  h.streakFrozen = !!document.getElementById('habitManageFreeze')?.checked;
  h.frozen = h.streakFrozen;
  h.formationTarget = Math.max(1, parseInt(document.getElementById('habitManageTarget')?.value || '21', 10) || 21);

  if (newName !== oldName) {
    habitCompletionsCache.clear();
    for (let i = 0; i < appStorage.length; i++) {
      const k = appStorage.key(i);
      if (!k || !k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) continue;
      const ds = k.slice(KEYS.STORAGE_PREFIX.length);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ds)) continue;
      const raw = appStorage.getItem(k);
      if (raw && raw.includes(oldName)) {
        const d = getData(ds);
        if (d && Array.isArray(d.habits) && d.habits.includes(oldName)) {
          d.habits = d.habits.map((x) => (x === oldName ? newName : x));
          saveData(ds, d);
        }
      }
    }
    if (state.selectedHabit === oldName) state.selectedHabit = newName;
  }

  saveHabitsToStorage(habits);
  closeHabitManageModal();
  renderHabits();
  showToast(`Saved changes for "${newName}"`);
}

export function deleteHabitFromManageModal() {
  if (!currentManagingHabitName && !currentManagingHabitId) return;
  const targetName = currentManagingHabitName || 'this habit';
  if (!confirm(`Delete habit "${targetName}"?`)) return;
  const habits = loadHabits().filter((x) => (currentManagingHabitId ? x.id !== currentManagingHabitId : x.name !== currentManagingHabitName));
  saveHabitsToStorage(habits);
  if (state.selectedHabit === currentManagingHabitName) state.selectedHabit = null;
  closeHabitManageModal();
  renderHabits();
  showToast('Habit deleted');
}

export function initHabits() {
  const habitsSection = document.getElementById('habitsSection');
  const habitList = document.getElementById('habitList');
  const miniCal = document.getElementById('habitMiniCalendarContainer');
  const addInput = document.getElementById('habitAddInput');

  habitsSection?.addEventListener('click', (e) => {
    const fBtn = e.target.closest('[data-habit-filter]');
    if (fBtn) {
      e.stopPropagation();
      habitFilter = fBtn.dataset.habitFilter || 'all';
      renderHabits();
    }
  });

  habitList?.addEventListener('click', (e) => {
    const up = e.target.closest('[data-move-habit-up]:not(:disabled)');
    if (up) { e.stopPropagation(); moveHabit(up.dataset.moveHabitUp, 'up'); return; }
    const dn = e.target.closest('[data-move-habit-down]:not(:disabled)');
    if (dn) { e.stopPropagation(); moveHabit(dn.dataset.moveHabitDown, 'down'); return; }

    const toggleBtn = e.target.closest('.habit-toggle-btn');
    if (toggleBtn) {
      e.stopPropagation();
      const curDate = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr();
      const hName = toggleBtn.dataset.habit;
      if (!hName || !curDate) return;
      flushDebounced();
      const next = !toggleBtn.classList.contains('checked');
      setHabitCompletion(curDate, hName, next);
      if (state.currentDataCache && state.selectedDateStr === curDate) {
        const d = getData(curDate);
        if (d) state.currentDataCache.habits = [...(d.habits || [])];
      }
      showSaved();
      renderHabits();
      return;
    }

    const manageBtn = e.target.closest('[data-manage-habit]');
    if (manageBtn) { e.stopPropagation(); openHabitManageModal(manageBtn.dataset.manageHabit); return; }

    const delBtn = e.target.closest('[data-delete-habit]');
    if (delBtn) {
      e.stopPropagation();
      const hName = delBtn.dataset.deleteHabit;
      if (!hName || !confirm(`Remove habit "${hName}"?`)) return;
      flushDebounced();
      const curDate = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr();
      saveHabitsToStorage(loadHabits().filter((x) => x.name !== hName));
      if (curDate) setHabitCompletion(curDate, hName, false);
      if (state.selectedHabit === hName) state.selectedHabit = null;
      state.currentDataCache = null;
      showSaved();
      renderHabits();
      return;
    }

    const nameEl = e.target.closest('[data-habit-name]');
    if (nameEl) {
      const n = nameEl.dataset.habitName;
      state.selectedHabit = state.selectedHabit === n ? null : n;
      renderHabits();
    }
  });

  miniCal?.addEventListener('click', (e) => {
    if (e.target.closest('#habitCalendarDeselect')) {
      state.selectedHabit = null;
      renderHabits();
      return;
    }
    const cell = e.target.closest('[data-habit-cell-date]');
    if (cell && state.selectedHabit) {
      const ds = cell.dataset.habitCellDate;
      if (!ds) return;
      flushDebounced();
      const isDone = getHabitCompletions(ds).includes(state.selectedHabit);
      setHabitCompletion(ds, state.selectedHabit, !isDone);
      if (state.currentDataCache && state.selectedDateStr === ds) {
        const d = getData(ds);
        if (d) state.currentDataCache.habits = [...(d.habits || [])];
      }
      showSaved();
      renderHabits();
    }
  });

  document.getElementById('habitAddBtn')?.addEventListener('click', addNewHabit);
  addInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); addNewHabit(); }
  });

  const ov = document.getElementById('habitManageOverlay');
  document.getElementById('btnHabitManageClose')?.addEventListener('click', closeHabitManageModal);
  document.getElementById('btnHabitSaveInModal')?.addEventListener('click', saveHabitManageModal);
  document.getElementById('btnHabitDeleteInModal')?.addEventListener('click', deleteHabitFromManageModal);
  ov?.addEventListener('click', (e) => { if (e.target === ov) closeHabitManageModal(); });

  const refresh = () => { habitCompletionsCache.clear(); renderHabits(); };
  on('idb:ready', refresh);
  on('sync:applied', refresh);
  on('undo:restored', refresh);
  on('date:selected', () => renderHabits());
}
