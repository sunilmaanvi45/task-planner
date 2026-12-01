import { getTodayStr } from './utils.js';

/** Reactive pub/sub hub & shared application state replacing window.__taskPlannerAppBridge. */
const listeners = new Map();
const flushHandlers = new Set();

export const state = {
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth() + 1,
  selectedDateStr: getTodayStr(),
  selectedWeekId: null,
  selectionMode: 'daily',
  selectedHabit: null,
  viewMode: 'main', // 'main' | 'panchanga' | 'people-text'
  deckFilter: '',
  activeTaskId: null,
  isUpdatingFromCode: false,
  currentDataCache: null,
  selectedTaskIds: new Set(),
  selectedLearningKeys: new Set(),
  selectedEisenIds: new Set(),
  selectedEisenSourceIds: new Set(),
  currentTaskDeferMult: 1,
  currentLearningDeferMult: 1
};

export function on(topic, fn) {
  if (!listeners.has(topic)) listeners.set(topic, new Set());
  listeners.get(topic).add(fn);
  return () => listeners.get(topic)?.delete(fn);
}

export function emit(topic, payload) {
  const set = listeners.get(topic);
  if (!set) return;
  for (const fn of set) {
    try { fn(payload); } catch (e) { console.error(`[Store:${topic}]`, e); }
  }
}

export function registerFlushHandler(fn) {
  flushHandlers.add(fn);
  return () => flushHandlers.delete(fn);
}

export function flushDebounced() {
  for (const fn of flushHandlers) {
    try { fn(); } catch (e) { console.error('[Flush]', e); }
  }
}

/** True when typing inside inputs/textareas/inline editors or editing Learnings modal. */
export function isUserEditing() {
  const el = document.activeElement;
  if (!el) return false;
  return !!(
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.tagName === 'SELECT' ||
    el.isContentEditable ||
    el.closest?.('.editing, .task-item.task-draft, #learningModalOverlay.active')
  );
}
