import { KEYS } from '../core/constants.js';
import { getTodayStr, getFormattedDate, escapeHtml } from '../core/utils.js';
import { state } from '../core/store.js';
import { appStorage, getData, saveData } from '../core/storage.js';
import { ModalStack } from '../core/dom.js';
import { getLearningsDueForDate, getTypeIcon, srsStatus, markLearningDone } from '../engines/learnings.js';
import {
  loadHabits, getStoredHabitsForDate, getHabitCompletions,
  getHabitStreak, isHabitDueOnDate, setHabitCompletion, renderHabits
} from '../engines/habits.js';
import {
  getPjFollowUpsForDate, getPjDayData, pjProfile, savePjMeta,
  invalidatePjCache, markPjFollowUpDone, initialsOfPj
} from '../engines/people.js';
import { updateDetailPanel } from './detail-panel.js';
import { renderCalendar, updateSingleCell } from './calendar.js';

function loadAllHabitsComprehensive(today, todayData) {
  let all = loadHabits();
  if (!all.length) {
    try {
      const raw = appStorage.getItem(KEYS.HABITS_LEGACY) || localStorage.getItem('td_habits') || localStorage.getItem('taskPlanner_habits');
      const p = raw ? JSON.parse(raw) : [];
      if (Array.isArray(p)) all = p.map((it) => (typeof it === 'string' ? { id: it, name: it, frequency: 'daily', intervalDays: 1 } : it)).filter(Boolean);
    } catch {}
  }
  const extraNames = Array.from(new Set([...(getStoredHabitsForDate(today) || []), ...(Array.isArray(todayData?.habits) ? todayData.habits : [])]));
  extraNames.forEach((n) => {
    if (typeof n === 'string' && n.trim() && !all.some((h) => h.name === n || h.id === n)) {
      all.push({ id: `h_${n}`, name: n, frequency: 'daily', intervalDays: 1 });
    }
  });
  return all;
}

export function openTodayAgendaModal() {
  const modalOverlay = document.getElementById('todayAgendaModalOverlay');
  const body = document.getElementById('todayAgendaBody');
  const badge = document.getElementById('todayAgendaDateBadge');
  const statsBar = document.getElementById('todayAgendaStatsBar');
  if (!modalOverlay || !body) return;

  const today = getTodayStr();
  if (badge) badge.textContent = getFormattedDate(today);

  const todayData = getData(today) || {};
  const tasks = Array.isArray(todayData.tasks) ? todayData.tasks : [];
  const doneTasks = tasks.filter((t) => t.status === 'done').length;
  const learnings = getLearningsDueForDate(today);
  const followUps = getPjFollowUpsForDate(today);
  const openFollowUps = followUps.filter((f) => f.status !== 'done');
  const allHabits = loadAllHabitsComprehensive(today, todayData);
  const habitComps = getHabitCompletions(today, allHabits);
  const doneHabits = allHabits.filter((h) => habitComps.includes(h.name)).length;

  const mainTitle = todayData.dayTitle || '';
  const mainNotes = todayData.notes || todayData.dayNotes || '';
  const textCal = Array.isArray(todayData.textCalendar) ? todayData.textCalendar.filter((x) => typeof x === 'string' && x.trim()) : [];
  const pjNotes = getPjDayData(today)?.dayNotes || '';

  if (statsBar) {
    statsBar.innerHTML = `
      <span class="today-agenda-stat-chip">&#9745; Tasks: <strong>${doneTasks}/${tasks.length}</strong></span>
      <span class="today-agenda-stat-chip">&#128218; Learnings: <strong>${learnings.length}</strong></span>
      <span class="today-agenda-stat-chip">&#9200; Follow-ups: <strong>${openFollowUps.length}</strong></span>
      <span class="today-agenda-stat-chip">&#127919; Habits: <strong>${doneHabits}/${allHabits.length}</strong></span>`;
  }

  body.innerHTML = `
    <div class="today-agenda-grid">
      <div style="display:flex;flex-direction:column;gap:18px;">
        <div class="today-agenda-card">
          <div class="today-agenda-card-head"><span class="today-agenda-card-title">&#9745; Tasks</span><span class="today-agenda-card-count">${doneTasks}/${tasks.length} Done</span></div>
          <div class="today-agenda-list">${tasks.length ? tasks.map((t) => {
            const done = t.status === 'done';
            return `<div class="today-agenda-item-row"><div class="today-agenda-item-left"><input type="checkbox" class="agenda-task-chk" data-task-id="${escapeHtml(t.id)}" ${done ? 'checked' : ''} style="width:16px;height:16px;cursor:pointer;"><span class="today-agenda-item-text ${done ? 'done' : ''}">${escapeHtml(t.text || '(Untitled task)')}</span></div><div style="display:flex;gap:6px;flex-shrink:0;"><span class="task-meta-pill">${(t.priority || 'med').toUpperCase()}</span>${t.estimatedMinutes ? `<span class="task-meta-pill">&#9201; ${t.estimatedMinutes}m</span>` : ''}</div></div>`;
          }).join('') : '<div class="today-agenda-empty">No tasks scheduled for today.</div>'}</div>
        </div>
        <div class="today-agenda-card">
          <div class="today-agenda-card-head"><span class="today-agenda-card-title">&#128218; Learnings</span><span class="today-agenda-card-count">${learnings.length} Due</span></div>
          <div class="today-agenda-list">${learnings.length ? learnings.map((l) => {
            const srs = srsStatus(l);
            return `<div class="today-agenda-item-row"><div class="today-agenda-item-left"><span>${getTypeIcon(l.type)}</span><span class="today-agenda-item-text ${l.completed ? 'done' : ''}">${escapeHtml(l.title || 'Learning')}</span></div><div style="display:flex;gap:6px;flex-shrink:0;"><span class="srs-badge srs-${srs.status}">${srs.label}</span>${l.duration ? `<span class="task-meta-pill">&#9201; ${l.duration}m</span>` : ''}${!l.completed ? `<button type="button" class="pj-toolbar-pill agenda-learning-done-btn" data-lid="${escapeHtml(l.id)}" data-src="${escapeHtml(l._sourceDate || today)}" style="background:var(--success);color:#fff;font-weight:700;">&#10003; Done</button>` : '<span style="font-size:.68rem;color:var(--success);font-weight:700;">Done</span>'}</div></div>`;
          }).join('') : '<div class="today-agenda-empty">No learnings due today.</div>'}</div>
        </div>
        <div class="today-agenda-card">
          <div class="today-agenda-card-head"><span class="today-agenda-card-title">&#9200; People Follow-ups</span><span class="today-agenda-card-count">${followUps.length} Scheduled</span></div>
          <div class="today-agenda-list">${followUps.length ? followUps.map((fu) => {
            const done = fu.status === 'done';
            return `<div class="today-agenda-item-row"><div class="today-agenda-item-left"><div class="pj-encounter-avatar" style="width:26px;height:26px;font-size:.65rem;flex-shrink:0;">${escapeHtml(initialsOfPj(fu.name))}</div><div style="display:flex;flex-direction:column;min-width:0;flex:1;"><span style="font-size:.8rem;font-weight:700;">${escapeHtml(fu.name)}</span><span style="font-size:.72rem;color:var(--text-secondary);">${escapeHtml(fu.action)}</span></div></div><div style="display:flex;gap:6px;flex-shrink:0;"><span class="pj-badge ${fu.source === 'profile' ? 'purple' : 'accent'}">${fu.source === 'profile' ? 'Profile' : 'Encounter'}</span>${!done ? `<button type="button" class="pj-toolbar-pill agenda-fu-done-btn" data-fu-src="${escapeHtml(fu.source)}" data-fu-pid="${escapeHtml(fu.personId)}" ${fu.encounterId ? `data-fu-enc="${escapeHtml(fu.encounterId)}" data-fu-date="${escapeHtml(fu.encounterDate || today)}"` : ''} style="background:var(--success);color:#fff;font-weight:700;">&#10003; Done</button>` : '<span style="font-size:.68rem;color:var(--success);font-weight:700;">Done</span>'}</div></div>`;
          }).join('') : '<div class="today-agenda-empty">No people follow-ups scheduled for today.</div>'}</div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:18px;">
        <div class="today-agenda-card">
          <div class="today-agenda-card-head"><span class="today-agenda-card-title">&#127919; Today's Habits</span><span class="today-agenda-card-count">${doneHabits}/${allHabits.length} Done</span></div>
          <div class="today-agenda-list">${allHabits.length ? allHabits.map((h) => {
            const done = habitComps.includes(h.name), streak = getHabitStreak(h, today, allHabits), due = isHabitDueOnDate(h, today, allHabits);
            const pill = done ? '<span class="task-meta-pill" style="background:var(--success-tint);color:var(--success);">Done</span>' : (due ? '<span class="task-meta-pill" style="background:var(--accent-light);color:var(--accent);">Due</span>' : '<span class="task-meta-pill">Rest</span>');
            return `<div class="today-agenda-item-row"><div class="today-agenda-item-left"><input type="checkbox" class="agenda-habit-chk" data-habit="${escapeHtml(h.name)}" ${done ? 'checked' : ''} style="width:16px;height:16px;cursor:pointer;"><span class="today-agenda-item-text ${done ? 'done' : ''}">${escapeHtml(h.name)}</span></div><div style="display:flex;gap:6px;flex-shrink:0;">${pill}<span class="task-meta-pill">&#128293; ${streak}d</span></div></div>`;
          }).join('') : '<div class="today-agenda-empty">No habits found. Add habits in the sidebar to track them here!</div>'}</div>
        </div>
        <div class="today-agenda-card">
          <div class="today-agenda-card-head"><span class="today-agenda-card-title">&#128221; Day Tile Text (Both Views)</span><span class="today-agenda-card-count">Overview</span></div>
          <div class="today-agenda-notes-card">
            <div style="display:flex;gap:6px;align-items:center;"><strong style="font-size:.8rem;">&#128197; Main View Day Tile Text</strong><span class="pj-badge accent">Main Calendar</span></div>
            <div class="today-agenda-view-headline">${mainTitle ? escapeHtml(mainTitle) : '<span class="today-agenda-view-empty">(No headline or holiday set for today)</span>'}</div>
            <div class="today-agenda-view-text">${mainNotes ? escapeHtml(mainNotes) : '<span class="today-agenda-view-empty">(No notes recorded for today)</span>'}</div>
          </div>
          <div class="today-agenda-notes-card" style="margin-bottom:0;">
            <div style="display:flex;gap:6px;align-items:center;"><strong style="font-size:.8rem;">&#128101; Text View Day Tile Text</strong><span class="pj-badge purple">People &amp; Text Calendar</span></div>
            ${textCal.length ? `<div class="today-agenda-textcal-list">${textCal.map((txt, i) => `<div class="today-agenda-textcal-item"><span class="today-agenda-textcal-num">${i + 1}</span><span>${escapeHtml(txt)}</span></div>`).join('')}</div>` : '<div class="today-agenda-view-empty">(No day text entries on today\'s text tile)</div>'}
            <div class="today-agenda-view-text">${pjNotes ? escapeHtml(pjNotes) : '<span class="today-agenda-view-empty">(No people journal notes for today)</span>'}</div>
          </div>
        </div>
      </div>
    </div>`;

  body.querySelectorAll('.agenda-task-chk').forEach((chk) => {
    chk.addEventListener('change', () => {
      const data = getData(today);
      const t = data?.tasks?.find((x) => x.id === chk.dataset.taskId);
      if (!t) return;
      t.status = chk.checked ? 'done' : 'todo'; t.updatedAt = Date.now();
      saveData(today, data); renderCalendar(); updateSingleCell(today, { pop: true });
      if (state.selectedDateStr === today) updateDetailPanel(data, today);
      openTodayAgendaModal();
    });
  });

  body.querySelectorAll('.agenda-learning-done-btn').forEach((btn) => {
    btn.addEventListener('click', () => { markLearningDone(btn.dataset.lid, btn.dataset.src || today); openTodayAgendaModal(); });
  });

  body.querySelectorAll('.agenda-fu-done-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const src = btn.dataset.fuSrc, pid = btn.dataset.fuPid;
      if (src === 'profile' && pid) {
        pjProfile(pid).nextActionStatus = 'done';
        savePjMeta(); invalidatePjCache(); renderCalendar();
      } else if (src === 'encounter' && pid) {
        markPjFollowUpDone(pid, btn.dataset.fuEnc, btn.dataset.fuDate || today);
      }
      openTodayAgendaModal();
    });
  });

  body.querySelectorAll('.agenda-habit-chk').forEach((chk) => {
    chk.addEventListener('change', () => {
      setHabitCompletion(today, chk.dataset.habit, chk.checked);
      renderHabits(); renderCalendar(); updateSingleCell(today, { pop: true });
      openTodayAgendaModal();
    });
  });

  ModalStack.open('todayAgendaModalOverlay', closeTodayAgendaModal);
}

export function closeTodayAgendaModal() {
  ModalStack.close('todayAgendaModalOverlay');
}

export function initTodayAgendaModal() {
  document.getElementById('todayAgendaClose')?.addEventListener('click', closeTodayAgendaModal);
  document.getElementById('btnAgendaDone')?.addEventListener('click', closeTodayAgendaModal);
  document.getElementById('todayAgendaModalOverlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'todayAgendaModalOverlay') closeTodayAgendaModal();
  });
}
