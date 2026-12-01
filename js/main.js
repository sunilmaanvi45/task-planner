/** Main ES module entry point: theme, view switching, shortcuts, and sequential boot. */
import { KEYS, THEMES } from './core/constants.js';
import { getTodayStr, addDaysToDateStr } from './core/utils.js';
import { state, on, flushDebounced } from './core/store.js';
import {
  appStorage, idbReadyPromise, getData,
  performUndo, performRedo, deduplicateAllStorage, migrateToNormalizedEntities
} from './core/storage.js';
import { ModalStack, PopManager } from './core/dom.js';
import { initAuth, openAccountModal } from './core/auth.js';
import { initCloudSync, bindCloudSyncModalEvents } from './core/sync.js';
import {
  initBackupAndTimeMachine, exportJSON, importJSON, exportPDF,
  handleCloseWithBackup, openTimeMachineModal, closeTimeMachineModal
} from './core/backup.js';
import { initCalendar, renderCalendar, selectDate, goToToday, toggleMagnifier } from './views/calendar.js';
import { initDetailPanel, updateDetailPanel } from './views/detail-panel.js';
import { initTodayAgendaModal, openTodayAgendaModal } from './views/today-agenda.js';
import { initTasks, addTask, clearTaskSelections } from './engines/tasks.js';
import { initLearnings, clearLearningSelections } from './engines/learnings.js';
import { initHabits } from './engines/habits.js';
import { initEisenhower, sanitizeEisenAllStorage, clearAllEisenSelections } from './engines/eisenhower.js';
import { initWeekTimeblocksModal } from './engines/week-blocks.js';
import { initPanchanga } from './engines/panchanga.js';
import { initPert } from './engines/pert.js';
import { initPeople, openPjDirectory, openPjCenter, openPjSearch, openAddPjEncounter } from './engines/people.js';

const THEME_ICONS = {
  light: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  dark: '<circle cx="12" cy="12" r="9" fill="currentColor" stroke="currentColor"/><circle cx="12" cy="12" r="3" fill="var(--bg)" stroke="none"/>',
  oled: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>'
};
const THEME_TITLES = { light: 'Switch to Dark mode', dark: 'Switch to OLED Black mode', oled: 'Switch to Light mode' };

function applyTheme(theme) {
  const t = THEMES.includes(theme) ? theme : 'light';
  document.documentElement.setAttribute('data-theme', t);
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute('content', t === 'light' ? 'light dark' : 'dark');
  const icon = document.getElementById('themeIcon');
  const btn = document.getElementById('btnTheme');
  if (icon) icon.innerHTML = THEME_ICONS[t];
  if (btn) btn.title = THEME_TITLES[t];
}

function initTheme() {
  const pref = appStorage.getItem(KEYS.THEME);
  const mq = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
  applyTheme(pref || (mq?.matches ? 'dark' : 'light'));
  mq?.addEventListener('change', (e) => { if (!appStorage.getItem(KEYS.THEME)) applyTheme(e.matches ? 'dark' : 'light'); });
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'light';
  const next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
  appStorage.setItem(KEYS.THEME, next);
  applyTheme(next);
}

function initStatsCollapse() {
  if (appStorage.getItem(KEYS.STATS_COLLAPSED) !== '0') document.getElementById('statsBar')?.classList.add('collapsed');
}

function toggleStatsCollapse() {
  const bar = document.getElementById('statsBar');
  if (!bar) return;
  bar.classList.toggle('collapsed');
  appStorage.setItem(KEYS.STATS_COLLAPSED, bar.classList.contains('collapsed') ? '1' : '0');
}

function switchViewMode(mode, { skipRender = false } = {}) {
  const valid = ['main', 'panchanga', 'people-text'].includes(mode) ? mode : 'main';
  if (valid !== 'people-text') toggleMagnifier(false);
  state.viewMode = valid;
  document.body.classList.toggle('panchanga-mode', valid === 'panchanga');
  document.body.classList.toggle('text-calendar-mode', valid === 'people-text');
  const btnP = document.getElementById('btnPanchanga');
  const btnM = document.getElementById('btnMainView');
  const btnT = document.getElementById('btnTextCalendar');
  const toggleGroup = document.getElementById('viewModeToggle');
  btnP?.classList.toggle('active', valid === 'panchanga');
  btnP?.setAttribute('aria-pressed', valid === 'panchanga' ? 'true' : 'false');
  btnM?.classList.toggle('active', valid === 'main');
  btnM?.setAttribute('aria-pressed', valid === 'main' ? 'true' : 'false');
  btnT?.classList.toggle('active', valid === 'people-text');
  btnT?.setAttribute('aria-pressed', valid === 'people-text' ? 'true' : 'false');
  toggleGroup?.setAttribute('data-active-view', valid);
  if (skipRender) return;

  if (state.selectionMode !== 'daily') {
    selectDate(state.selectedDateStr || getTodayStr());
  } else if (state.selectedDateStr) {
    updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr);
  }
  renderCalendar();
}

function initBreakReminder() {
  const toast = document.getElementById('breakToast');
  const hide = () => {
    if (!toast) return;
    toast.classList.remove('visible');
    toast.classList.add('hiding');
    setTimeout(() => toast.classList.remove('hiding'), 350);
  };
  document.getElementById('breakToastClose')?.addEventListener('click', hide);
  setInterval(() => {
    if (document.visibilityState === 'visible' && toast) {
      toast.classList.add('visible');
      setTimeout(hide, 12000);
    }
  }, 3600000);
}

function bindGlobalEvents() {
  document.getElementById('btnTheme')?.addEventListener('click', toggleTheme);
  document.getElementById('statsHeader')?.addEventListener('click', toggleStatsCollapse);
  document.getElementById('btnToday')?.addEventListener('click', () => { goToToday(); openTodayAgendaModal(); });
  document.getElementById('btnPanchanga')?.addEventListener('click', () => switchViewMode('panchanga'));
  document.getElementById('btnMainView')?.addEventListener('click', () => switchViewMode('main'));
  document.getElementById('btnTextCalendar')?.addEventListener('click', () => switchViewMode('people-text'));

  document.getElementById('btnExport')?.addEventListener('click', () => exportJSON(false));
  const importInp = document.getElementById('importFileInput');
  document.getElementById('btnImport')?.addEventListener('click', () => importInp?.click());
  importInp?.addEventListener('change', (e) => { if (e.target.files?.[0]) importJSON(e.target.files[0]); e.target.value = ''; });
  const btnPdf = document.getElementById('btnExportPdf');
  btnPdf?.addEventListener('click', () => exportPDF(btnPdf));

  document.getElementById('btnSyncTimeMachine')?.addEventListener('click', () => {
    document.getElementById('cloudSyncModalOverlay')?.classList.remove('active', 'visible');
    openTimeMachineModal();
  });
  document.getElementById('btnTimeMachineFooterClose')?.addEventListener('click', closeTimeMachineModal);

  on('app:close-with-backup', handleCloseWithBackup);
  window.addEventListener('beforeunload', flushDebounced);

  document.addEventListener('keydown', (e) => {
    const t = e.target, act = document.activeElement;
    const isEditable = (el) => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable || el.closest?.('[contenteditable="true"]'));

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && state.viewMode === 'people-text') {
      e.preventDefault();
      return openPjSearch();
    }
    if (e.key === 'Escape') {
      if (PopManager.isOpen()) { e.preventDefault(); return PopManager.closeCurrent(); }
      if (ModalStack.top()) { e.preventDefault(); return ModalStack.closeTop(); }
      if (!isEditable(t) && (state.selectedTaskIds.size || state.selectedLearningKeys.size || state.selectedEisenIds.size || state.selectedEisenSourceIds.size)) {
        e.preventDefault();
        clearTaskSelections();
        clearLearningSelections();
        clearAllEisenSelections();
      }
      return;
    }
    if (isEditable(t) || isEditable(act)) return;

    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); return performUndo(); }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); return performRedo(); }

    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && state.selectionMode === 'daily' && state.selectedDateStr) {
      e.preventDefault();
      const next = addDaysToDateStr(state.selectedDateStr, e.key === 'ArrowLeft' ? -1 : 1);
      const [ny, nm] = next.split('-').map(Number);
      if (ny !== state.currentYear || nm !== state.currentMonth) {
        state.currentYear = ny;
        state.currentMonth = nm;
        renderCalendar({ animate: true });
      }
      return selectDate(next);
    }

    if (e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'p') { e.preventDefault(); openPjDirectory(); }
      else if (k === 'r') { e.preventDefault(); openPjCenter('dashboard'); }
      else if (k === 't') { e.preventDefault(); goToToday(); }
      else if (k === 'n') { e.preventDefault(); state.viewMode === 'people-text' ? openAddPjEncounter() : addTask(); }
    }
  });
}

async function boot() {
  initTheme();
  initStatsCollapse();
  sanitizeEisenAllStorage();
  deduplicateAllStorage();
  migrateToNormalizedEntities();

  initTasks();
  initLearnings();
  initHabits();
  initEisenhower();
  initWeekTimeblocksModal();
  initPanchanga();
  initPert();
  initPeople();
  initCalendar();
  initDetailPanel();
  initTodayAgendaModal();

  const today = getTodayStr();
  const [y, m] = today.split('-').map(Number);
  state.currentYear = y;
  state.currentMonth = m;
  state.selectedDateStr = today;
  switchViewMode('main', { skipRender: true });
  renderCalendar({ animate: true });
  selectDate(today);

  bindGlobalEvents();
  initBreakReminder();

  await idbReadyPromise;
  deduplicateAllStorage();
  sanitizeEisenAllStorage();
  migrateToNormalizedEntities();

  initAuth();
  bindCloudSyncModalEvents(openAccountModal);
  initCloudSync();
  initBackupAndTimeMachine();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
