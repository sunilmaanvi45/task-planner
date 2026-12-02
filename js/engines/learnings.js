import { KEYS, MIME, LEARNING_TYPES } from '../core/constants.js';
import {
  formatDateStr, getTodayStr, getDaysInMonth, addDaysToDateStr, computeWeeksForMonth,
  genUniqueId, escapeHtml, renderMarkdown, renderInlineMarkdown, getDeferMultiplierSelectHtml
} from '../core/utils.js';
import { state, on, emit, registerFlushHandler, flushDebounced } from '../core/store.js';
import {
  appStorage, getData, saveData, deleteData, getWeekData, isDayEmpty,
  findLearningById, pruneEisenItemGlobal, pushUndo
} from '../core/storage.js';
import { showToast, showSaved, copyToClipboard, ModalStack, PopManager } from '../core/dom.js';
import { scheduleCloudPush } from '../core/sync.js';

let learningsSearchQuery = '';
let editingLearningInfo = null;
let viewingNotesContext = null;
let activeDeckSwitchTarget = null;
let learningFocusSeq = 0;
let activeAddedHighlightId = null;
let learningHighlightTimer = null;

export function getTypeIcon(t) {
  return t === 'text' ? '\ud83d\udcdd' : t === 'youtube' ? '\u25b6\ufe0f' : t === 'link' ? '\ud83d\udd17' : t === 'file' ? '\ud83d\udcc1' : '\ud83d\udccc';
}

export function getPreviewContent(l) {
  if (l.type === 'file') return l.filePath || l.notes || '';
  return l.content || l.url || l.notes || '';
}

export function getRegisteredDecks() {
  try {
    const p = JSON.parse(appStorage.getItem(KEYS.DECKS) || '[]');
    if (Array.isArray(p)) return p.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim());
  } catch {}
  return [];
}

export function saveRegisteredDecks(decksArr) {
  const unique = [];
  const seen = new Set();
  (decksArr || []).forEach((d) => {
    const s = typeof d === 'string' ? d.trim() : '';
    if (s && !seen.has(s.toLowerCase())) { seen.add(s.toLowerCase()); unique.push(s); }
  });
  unique.sort((a, b) => a.localeCompare(b));
  appStorage.setItem(KEYS.DECKS, JSON.stringify(unique));
  return unique;
}

export function registerDeck(deckName) {
  const trimmed = typeof deckName === 'string' ? deckName.trim() : '';
  if (!trimmed) return;
  const current = getRegisteredDecks();
  if (!current.some((d) => d.toLowerCase() === trimmed.toLowerCase())) {
    current.push(trimmed);
    saveRegisteredDecks(current);
  }
}

export function getDeckUsageMap() {
  try {
    const raw = appStorage.getItem(KEYS.DECK_USAGE) || localStorage.getItem(KEYS.DECK_USAGE);
    const p = raw ? JSON.parse(raw) : null;
    if (p && typeof p === 'object' && !Array.isArray(p)) return p;
  } catch {}
  return {};
}

function saveDeckUsageMap(map) {
  const json = JSON.stringify(map || {});
  try {
    appStorage.setItem(KEYS.DECK_USAGE, json);
    localStorage.setItem(KEYS.DECK_USAGE, json);
  } catch {}
}

export function recordDeckUsage(deckName) {
  const trimmed = typeof deckName === 'string' ? deckName.trim() : '';
  if (!trimmed) return;
  const map = getDeckUsageMap();
  map[trimmed.toLowerCase()] = Date.now();
  saveDeckUsageMap(map);
}

export function removeDeckUsage(deckName) {
  const trimmed = typeof deckName === 'string' ? deckName.trim() : '';
  if (!trimmed) return;
  const map = getDeckUsageMap();
  delete map[trimmed.toLowerCase()];
  saveDeckUsageMap(map);
}

export function getAllDecks() {
  const decks = new Set(getRegisteredDecks());
  let foundNew = false;
  for (let i = 0; i < appStorage.length; i++) {
    const k = appStorage.key(i);
    if (!k || !k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) continue;
    const ds = k.slice(KEYS.STORAGE_PREFIX.length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ds)) continue;
    const data = getData(ds);
    (data?.learnings || []).forEach((l) => {
      const d = l?.deck ? String(l.deck).trim() : '';
      if (d && !Array.from(decks).some((x) => x.toLowerCase() === d.toLowerCase())) {
        decks.add(d);
        foundNew = true;
      }
    });
  }
  const sorted = Array.from(decks).sort((a, b) => a.localeCompare(b));
  if (foundNew || (!appStorage.getItem(KEYS.DECKS) && sorted.length > 0)) saveRegisteredDecks(sorted);
  return sorted;
}

function buildDeckDatalistHTML() {
  return `<datalist id="learningDeckList">${getAllDecks().map((d) => `<option value="${escapeHtml(d)}"></option>`).join('')}</datalist>`;
}

export function srsStatus(l) {
  if (l.completed) return { status: 'completed', label: 'Done' };
  const cur = l.currentDate;
  const today = getTodayStr();
  if (!cur) return { status: 'new', label: 'New' };
  if (cur <= today) return { status: 'due', label: 'Due' };
  const dd = Math.ceil((new Date(`${cur}T00:00:00`) - new Date(`${today}T00:00:00`)) / 86400000);
  return { status: 'future', label: dd <= 1 ? '1d' : `${dd}d` };
}

export function srsSort(arr) {
  return arr.slice().sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    const vA = a.votes || 0, vB = b.votes || 0;
    if ((vA > 0 || vB > 0) && vB !== vA) return vB - vA;
    const dA = (a.duration != null && a.duration !== '' && !isNaN(a.duration) && Number(a.duration) > 0) ? Number(a.duration) : Infinity;
    const dB = (b.duration != null && b.duration !== '' && !isNaN(b.duration) && Number(b.duration) > 0) ? Number(b.duration) : Infinity;
    if (dA !== dB) return dA - dB;
    return (a.currentDate || '9999').localeCompare(b.currentDate || '9999');
  });
}

function collectLearningsMatching(predicate) {
  const res = [], seen = new Set();
  for (let i = 0; i < appStorage.length; i++) {
    const k = appStorage.key(i);
    if (!k || !k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) continue;
    const ds = k.slice(KEYS.STORAGE_PREFIX.length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ds)) continue;
    const data = getData(ds);
    if (!Array.isArray(data?.learnings)) continue;
    data.learnings.forEach((l) => {
      if (!l?.id || seen.has(l.id)) return;
      if (predicate(l, ds)) { seen.add(l.id); res.push({ ...l, _sourceDate: ds }); }
    });
  }
  return res;
}

export function getLearningsDueForDate(t) {
  return srsSort(collectLearningsMatching((l, ds) => (l.currentDate || ds) === t));
}

export function getLearningsDueForWeek(wd) {
  const wdSet = new Set(wd || []);
  return srsSort(collectLearningsMatching((l, ds) => wdSet.has(l.currentDate || ds)));
}

export function computeLearningDueMap(y, m) {
  const map = {};
  const dim = getDaysInMonth(y, m);
  for (let d = 1; d <= dim; d++) map[formatDateStr(y, m, d)] = 0;
  const mPre = `${y}-${String(m).padStart(2, '0')}-`;
  collectLearningsMatching((l, ds) => {
    const target = l.currentDate || ds;
    if (target?.startsWith(mPre) && !l.completed && map[target] !== undefined) map[target]++;
    return false;
  });
  return map;
}

export function getAllLearningsAcrossDates() {
  return collectLearningsMatching(() => true).map((l) => ({ ...l, _dueDate: l._sourceDate }));
}

function saveLearningDateRecord(ds, data) {
  if (!isDayEmpty(data) || data.learnings?.length > 0) saveData(ds, data);
  else deleteData(ds);
}

export function clearLearningSelections() {
  state.selectedLearningKeys.clear();
  document.querySelectorAll('.learning-tile.selected,.learning-select-box.selected').forEach((n) => n.classList.remove('selected'));
  renderLearningsToolbar();
}

export function formatLearningTotalDuration(mins) {
  if (!mins || isNaN(mins) || mins <= 0) return '0 min';
  const m = Math.round(mins), h = Math.floor(m / 60), rem = m % 60;
  return h > 0 ? (rem > 0 ? `${h}h ${rem}m` : `${h}h`) : `${rem} min`;
}

export function computeSelectedLearningsDuration(keys) {
  return (keys || []).reduce((sum, k) => {
    const idx = k.lastIndexOf('|');
    if (idx < 0) return sum;
    const id = k.slice(0, idx), sd = k.slice(idx + 1);
    const l = (sd && getData(sd)?.learnings?.find((x) => x.id === id)) || findLearningById(id)?.learning;
    const num = l?.duration != null && !isNaN(l.duration) ? Number(l.duration) : 0;
    return sum + (num > 0 ? num : 0);
  }, 0);
}

export function selectAllLearnings(forceSelect) {
  const tiles = document.querySelectorAll('.learning-tile:not(.completed) .learning-select-box[data-select-learning]');
  if (!tiles.length) return;
  const shouldSelect = typeof forceSelect === 'boolean' ? forceSelect : state.selectedLearningKeys.size < tiles.length;
  state.selectedLearningKeys.clear();
  document.querySelectorAll('.learning-tile.selected,.learning-select-box.selected').forEach((n) => n.classList.remove('selected'));
  if (shouldSelect) {
    tiles.forEach((sb) => {
      state.selectedLearningKeys.add(`${sb.dataset.selectLearning}|${sb.dataset.selectSource}`);
      sb.classList.add('selected');
      sb.closest('.learning-tile')?.classList.add('selected');
    });
  }
  renderLearningsToolbar();
}

export function deferLearning(id, days, sourceDate) {
  flushDebounced();
  pushUndo('Defer learning');
  let found = null;
  if (sourceDate) {
    const item = getData(sourceDate)?.learnings?.find((x) => x.id === id);
    if (item) found = { dateStr: sourceDate, learning: item };
  }
  if (!found) found = findLearningById(id);
  if (!found) return;

  const l = found.learning;
  const originDate = found.dateStr;
  const baseDate = (state.selectionMode === 'daily' && state.selectedDateStr)
    ? state.selectedDateStr
    : (l.currentDate || found.dateStr || getTodayStr());
  let newDate = addDaysToDateStr(baseDate, days);
  if (days > 0 && newDate <= baseDate) newDate = addDaysToDateStr(baseDate, 1);

  for (let i = 0; i < appStorage.length; i++) {
    const k = appStorage.key(i);
    if (!k || !k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) continue;
    const ds = k.slice(KEYS.STORAGE_PREFIX.length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ds) || ds === newDate) continue;
    const d = getData(ds);
    if (d?.learnings?.some((x) => x.id === id)) {
      d.learnings = d.learnings.filter((x) => x.id !== id);
      saveLearningDateRecord(ds, d);
    }
  }

  const td = getData(newDate) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
  td.learnings = (td.learnings || []).filter((x) => x.id !== id);
  l.currentDate = newDate;
  td.learnings.push(l);
  saveData(newDate, td);
  pruneEisenItemGlobal('learning', id, newDate);
  clearLearningSelections();
  closeLearningModal();
  emit('learning:moved', { learningId: id, from: originDate, to: newDate });
  emit('data:mutated', { source: 'learnings', dates: [originDate, sourceDate, newDate].filter(Boolean) });
  renderLearningsSection();
  showSaved();
  scheduleCloudPush(100);
}

export function markLearningDone(id, storageDate) {
  pushUndo('Mark learning done');
  const data = getData(storageDate);
  const l = data?.learnings?.find((x) => x.id === id);
  if (!l) return;
  l.completed = true;
  l.completedAt = Date.now();
  saveData(storageDate, data);
  renderLearningsSection();
  emit('data:mutated', { source: 'learnings', dates: [storageDate] });
}

export function deleteLearning(id, storageDate) {
  pushUndo('Delete learning');
  const data = getData(storageDate);
  if (!data?.learnings) return;
  data.learnings = data.learnings.filter((l) => l.id !== id);
  saveLearningDateRecord(storageDate, data);
  pruneEisenItemGlobal('learning', id, null);
  renderLearningsSection();
  emit('data:mutated', { source: 'learnings', dates: [storageDate] });
}

function addLearningToDate(ds, l) {
  const data = getData(ds) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
  data.learnings = data.learnings || [];
  l.currentDate = ds;
  l.createdDate = ds;
  l.votes = l.votes || 0;
  data.learnings.push(l);
  saveData(ds, data);
}

function updateLearningInDate(sd, id, upd) {
  const data = getData(sd);
  const i = data?.learnings?.findIndex((l) => l.id === id) ?? -1;
  if (i === -1) return false;
  data.learnings[i] = { ...data.learnings[i], ...upd, id };
  saveData(sd, data);
  return true;
}

function voteLearning(id, sd, delta) {
  const data = getData(sd);
  const l = data?.learnings?.find((x) => x.id === id);
  if (!l) return;
  l.votes = Math.max(0, (l.votes || 0) + delta);
  saveData(sd, data);
  renderLearningsSection();
  emit('data:mutated', { source: 'learnings', dates: [sd] });
}

function setLearningVotes(id, sd, votes) {
  const data = getData(sd);
  const l = data?.learnings?.find((x) => x.id === id);
  if (!l) return;
  const p = parseInt(votes, 10);
  l.votes = isNaN(p) ? 0 : Math.max(0, p);
  saveData(sd, data);
  renderLearningsSection();
  emit('data:mutated', { source: 'learnings', dates: [sd] });
}

function updateLearningDuration(id, sourceDate, mins, skipRender) {
  const found = (sourceDate ? { dateStr: sourceDate, learning: getData(sourceDate)?.learnings?.find((x) => x.id === id) } : null) || findLearningById(id);
  if (!found?.dateStr) return;
  const data = getData(found.dateStr);
  const l = data?.learnings?.find((x) => x.id === id);
  if (!l) return;
  const p = parseFloat(mins);
  l.duration = (isNaN(p) || p <= 0) ? null : p;
  saveData(found.dateStr, data);
  const badge = document.getElementById('ltTotalDuration');
  if (badge) {
    const curMins = computeSelectedLearningsDuration(Array.from(state.selectedLearningKeys));
    badge.innerHTML = `&#9201; ${formatLearningTotalDuration(curMins)}`;
    badge.title = `Total duration of all selected learnings combined: ${curMins} min`;
  }
  if (!skipRender) {
    renderLearningsSection();
    emit('data:mutated', { source: 'learnings', dates: [found.dateStr] });
  }
}

export function buildLearningTileHTML(l, isActive) {
  const s = srsStatus(l);
  const pClean = getPreviewContent(l).replace(/\r?\n+/g, ' ');
  const tp = pClean.length > 100 ? `${pClean.slice(0, 100)}\u2026` : pClean;
  const title = l.title || (l.type === 'text' ? 'Note' : l.type === 'youtube' ? 'YouTube' : l.type === 'link' ? 'Link' : 'File');
  const sk = `${l.id}|${l._sourceDate}`;
  const selected = state.selectedLearningKeys.has(sk);
  const curDeck = l.deck ? String(l.deck).trim() : '';
  const deckSrc = l._sourceDate || l.currentDate || l.createdDate || state.selectedDateStr || '';
  const hasPrev = l.prevDeck !== undefined && l.prevDeck !== null && String(l.prevDeck).trim() !== curDeck;
  const prevVal = hasPrev ? String(l.prevDeck).trim() : '';

  const prevBtn = hasPrev
    ? `<button type="button" class="learning-deck-revert-btn" data-learning-id="${l.id}" data-source-date="${deckSrc}" data-revert-deck="${escapeHtml(prevVal)}" title="Switch back to previous deck: ${escapeHtml(prevVal || 'No deck')}">&#8592;</button>`
    : '';
  const deckBtn = `${prevBtn}<button type="button" class="learning-deck-btn ${curDeck ? 'has-deck' : 'no-deck'}" data-learning-id="${l.id}" data-source-date="${deckSrc}" title="${curDeck ? `Switch Deck (Current: ${escapeHtml(curDeck)})` : 'Assign to Deck'}"><span class="deck-btn-icon">&#128218;</span> <span class="deck-btn-text">${escapeHtml(curDeck || '+ Deck')}</span> <span class="deck-btn-arrow">&#9662;</span></button>`;
  const durBadge = (l.duration && !isNaN(l.duration) && Number(l.duration) > 0) ? `<span class="task-meta-pill" title="Duration: ${l.duration}m">&#9201; ${l.duration}m</span>` : '';
  const hasNotes = Boolean(l.notes && String(l.notes).trim());
  const notesBadge = hasNotes ? `<span class="task-meta-pill learning-note-pill" title="${escapeHtml(String(l.notes).trim().slice(0, 200))}">&#128221; Notes</span>` : '';
  const previewHTML = (l.type === 'text' || !l.type) ? renderInlineMarkdown(tp) : escapeHtml(tp);

  return `<div class="learning-tile${l.completed ? ' completed' : ''}${isActive ? ' active-learning' : ''}${selected ? ' selected' : ''}" tabindex="-1" draggable="true" data-id="${l.id}" data-source="${l._sourceDate}"><div class="learning-select-box${selected ? ' selected' : ''}" data-select-learning="${l.id}" data-select-source="${l._sourceDate}"></div><div class="learning-tile-drag" draggable="true" data-id="${l.id}" data-source="${l._sourceDate}" title="Drag into Calendar">&#10255;</div><div class="learning-tile-top"><span class="learning-type-icon">${getTypeIcon(l.type)}</span><span class="learning-tile-title">${renderInlineMarkdown(title)}</span></div><div class="learning-tile-preview">${previewHTML}</div><div class="learning-tile-bottom"><span class="srs-badge srs-${s.status}">${s.label}</span><div class="learning-tile-actions">${deckBtn}${durBadge}${notesBadge}${l.votes > 0 ? `<span class="task-meta-pill" title="Votes">&#9650; ${l.votes}</span>` : ''}</div></div></div>`;
}

export function renderLearningsToolbar() {
  const tb = document.getElementById('learningsToolbar');
  const titleEl = document.getElementById('learningsToolbarTitle');
  const actionsEl = document.getElementById('learningsToolbarActions');
  if (!tb || !titleEl || !actionsEl) return;

  const keys = Array.from(state.selectedLearningKeys);
  if (keys.length === 0) {
    const incCount = document.querySelectorAll('.learning-tile:not(.completed) .learning-select-box[data-select-learning]').length;
    tb.classList.toggle('disabled', incCount === 0);
    titleEl.textContent = 'Select learnings to edit';
    titleEl.classList.add('empty');
    actionsEl.innerHTML = incCount > 0
      ? `<button class="task-toolbar-btn" data-lt="bulk-select-all" title="Select all incomplete learnings">&#9745; Select All (${incCount})</button>`
      : '';
    return;
  }

  tb.classList.remove('disabled');
  const totalDur = computeSelectedLearningsDuration(keys);
  const durBadge = `<span class="learning-total-duration-badge" id="ltTotalDuration" title="Total duration of all selected learnings combined: ${totalDur} min">&#9201; ${formatLearningTotalDuration(totalDur)}</span>`;

  if (keys.length > 1) {
    const allCount = document.querySelectorAll('.learning-tile:not(.completed) .learning-select-box[data-select-learning]').length;
    const allSel = allCount > 0 && keys.length >= allCount;
    titleEl.textContent = `${keys.length} learnings selected`;
    titleEl.classList.remove('empty');
    actionsEl.innerHTML = `
      <button class="task-toolbar-btn" data-lt="bulk-select-all">${allSel ? '&#9744; Deselect All' : '&#9745; Select All'}</button>
      <button class="task-toolbar-btn success" data-lt="bulk-done">&#10003; Done</button>
      <button type="button" class="task-toolbar-btn learning-bulk-deck-btn" data-lt="bulk-deck" title="Change deck for all selected learnings">&#128218; Deck &#9662;</button>
      <div class="task-defer-group">${getDeferMultiplierSelectHtml('learningBulkDeferMult', state.currentLearningDeferMult)}<button class="task-defer-btn neg" data-lt="bulk-defer" data-days="-7">&#8722;1w</button><button class="task-defer-btn neg" data-lt="bulk-defer" data-days="-1">&#8722;1d</button><button class="task-defer-btn" data-lt="bulk-defer" data-days="1">+1d</button><button class="task-defer-btn" data-lt="bulk-defer" data-days="7">+1w</button><button class="task-defer-btn" data-lt="bulk-defer" data-days="30">+1m</button></div>
      <button class="task-toolbar-btn danger" data-lt="bulk-delete">&#128465; Delete</button>
      <button class="task-toolbar-btn" data-lt="bulk-clear">&#10005; Clear</button>${durBadge}`;
    return;
  }

  const idx = keys[0].lastIndexOf('|');
  const id = keys[0].slice(0, idx);
  const found = findLearningById(id);
  if (!found) { actionsEl.innerHTML = ''; return; }
  const l = found.learning;
  const srs = srsStatus(l);
  titleEl.textContent = String(l.title || 'Learning').slice(0, 60);
  titleEl.classList.remove('empty');
  actionsEl.innerHTML = `
    <button class="task-toolbar-btn" data-lt="bulk-select-all">&#9745; Select All</button>
    <div class="learning-vote-group"><button class="task-vote-btn" data-lt="vote-up">&#9650;</button><input type="number" class="task-vote-input" id="ltVotes" min="0" step="1" value="${l.votes || 0}"><button class="task-vote-btn" data-lt="vote-down">&#9660;</button></div>
    <div class="learning-duration-group" style="display:inline-flex;align-items:center;gap:3px;" title="Duration in minutes"><span style="font-size:var(--fs-2xs);color:var(--text-secondary);font-weight:700;">&#9201;</span><input type="number" class="task-vote-input" id="ltDuration" min="1" step="1" placeholder="min" value="${l.duration || ''}" style="width:48px;"></div>
    <span class="srs-badge srs-${srs.status}">${srs.label}</span>
    ${!l.completed ? `<div class="task-defer-group">${getDeferMultiplierSelectHtml('learningSingleDeferMult', state.currentLearningDeferMult)}<button class="task-defer-btn neg" data-lt="defer" data-days="-7">&#8722;1w</button><button class="task-defer-btn neg" data-lt="defer" data-days="-1">&#8722;1d</button><button class="task-defer-btn" data-lt="defer" data-days="1">+1d</button><button class="task-defer-btn" data-lt="defer" data-days="7">+1w</button><button class="task-defer-btn" data-lt="defer" data-days="30">+1m</button></div>` : ''}
    <button class="task-toolbar-btn" data-lt="edit">&#9998; Edit</button>
    ${!l.completed ? '<button class="task-toolbar-btn success" data-lt="done">&#10003; Done</button>' : ''}
    <button type="button" class="task-toolbar-btn learning-bulk-deck-btn" data-lt="bulk-deck">&#128218; Deck &#9662;</button>
    <button class="task-toolbar-btn danger" data-lt="delete">&#128465; Delete</button>
    <button class="task-toolbar-btn" data-lt="bulk-clear">&#10005; Clear</button>${durBadge}`;
}

export function renderLearningsSection() {
  let learnings = [];
  const isSearching = learningsSearchQuery.trim().length > 0;
  if (isSearching) {
    const q = learningsSearchQuery.trim().toLowerCase();
    learnings = getAllLearningsAcrossDates().filter((l) =>
      [l.title, l.content, l.notes, l.url || l.filePath, l.deck].some((f) => (f || '').toLowerCase().includes(q))
    );
  } else if (state.selectionMode === 'daily' && state.selectedDateStr) {
    learnings = getLearningsDueForDate(state.selectedDateStr);
  } else if (state.selectionMode === 'weekly' && state.selectedWeekId) {
    const wk = computeWeeksForMonth(state.currentYear, state.currentMonth).find((w) => w.id === state.selectedWeekId);
    if (wk) learnings = getLearningsDueForWeek(wk.dates || wk.days || []);
  }

  const allDecks = getAllDecks();
  if (state.deckFilter && state.deckFilter !== '__none__' && !allDecks.includes(state.deckFilter)) state.deckFilter = '';
  const deckCounts = {};
  let undeckedCount = 0;
  learnings.forEach((l) => {
    const d = l?.deck ? String(l.deck).trim() : '';
    if (d) {
      const m = allDecks.find((x) => x.toLowerCase() === d.toLowerCase()) || d;
      deckCounts[m] = (deckCounts[m] || 0) + 1;
    } else undeckedCount++;
  });

  const deckFilterSelect = document.getElementById('deckFilterSelect');
  if (deckFilterSelect) {
    const usageMap = getDeckUsageMap();
    const deckEntries = [
      ...allDecks.map((d) => ({
        value: d,
        label: `&#128218; ${escapeHtml(d)}`,
        count: deckCounts[d] || 0,
        usage: usageMap[d.toLowerCase()] || 0,
        isNone: false
      })),
      {
        value: '__none__',
        label: '&#8212; No deck &#8212;',
        count: undeckedCount,
        usage: -1,
        isNone: true
      }
    ].sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      if (b.usage !== a.usage) return b.usage - a.usage;
      if (a.isNone !== b.isNone) return a.isNone ? 1 : -1;
      return a.value.localeCompare(b.value);
    });
    let opts = `<option value="">&#128218; All decks (${learnings.length})</option>`;
    deckEntries.forEach((item) => {
      opts += `<option value="${escapeHtml(item.value)}"${item.value === state.deckFilter ? ' selected' : ''}>${item.label} (${item.count})</option>`;
    });
    deckFilterSelect.innerHTML = opts;
    deckFilterSelect.classList.toggle('active', state.deckFilter !== '');
  }

  if (state.deckFilter === '__none__') learnings = learnings.filter((l) => !l.deck || !String(l.deck).trim());
  else if (state.deckFilter) learnings = learnings.filter((l) => l.deck === state.deckFilter);

  const countEl = document.getElementById('learningsCount');
  if (countEl) countEl.textContent = isSearching ? `(${learnings.length} found)` : (learnings.length > 0 ? `(${learnings.length})` : '');

  const activeSec = document.getElementById('learningsActiveSection');
  const activeGrid = document.getElementById('learningsActiveGrid');
  const grid = document.getElementById('learningsGrid');
  const prevFocusedId = (typeof document !== 'undefined' && document.activeElement?.classList?.contains?.('learning-tile'))
    ? document.activeElement.dataset?.id
    : null;
  const prevActiveScrollTop = activeGrid?.scrollTop || 0;
  const prevGridScrollTop = grid?.scrollTop || 0;
  let al = null, ol = [...learnings];

  if (!isSearching && learnings.length > 0) {
    const voted = learnings.filter((l) => !l.completed && (l.votes || 0) > 0).sort((a, b) => {
      const diff = (b.votes || 0) - (a.votes || 0);
      if (diff !== 0) return diff;
      const dA = (a.duration && !isNaN(a.duration)) ? Number(a.duration) : Infinity;
      const dB = (b.duration && !isNaN(b.duration)) ? Number(b.duration) : Infinity;
      return dA - dB;
    });
    if (voted.length > 0) { al = voted[0]; ol = learnings.filter((l) => l.id !== al.id); }
  }
  if (activeSec && activeGrid) {
    activeSec.style.display = (!isSearching && al) ? 'block' : 'none';
    activeGrid.innerHTML = (!isSearching && al) ? buildLearningTileHTML(al, true) : '';
  }
  if (grid) {
    if (ol.length === 0) {
      const msg = isSearching
        ? `No learnings matching "${escapeHtml(learningsSearchQuery.trim())}" across all dates.`
        : (state.deckFilter ? (state.deckFilter === '__none__' ? 'No undecked learnings here.' : 'No learnings in this deck here.') : 'No other learnings.');
      grid.innerHTML = `<div class="learnings-empty">${msg}</div>`;
    } else {
      grid.innerHTML = ol.map((l) => buildLearningTileHTML(l, false)).join('');
    }
  }
  if (activeGrid && prevActiveScrollTop) activeGrid.scrollTop = prevActiveScrollTop;
  if (grid && prevGridScrollTop) grid.scrollTop = prevGridScrollTop;
  if (activeAddedHighlightId) {
    findRenderedLearningTile(activeAddedHighlightId)?.classList?.add('newly-added');
  }
  if (prevFocusedId) {
    const restoreTile = findRenderedLearningTile(prevFocusedId);
    if (restoreTile) {
      restoreTile.tabIndex = -1;
      restoreTile.focus?.({ preventScroll: true });
    }
  }
  renderLearningsToolbar();
}

function resolveSelectedLearningTargets(rawKeys) {
  const list = [], seen = new Set();
  (rawKeys || []).forEach((k) => {
    const idx = typeof k === 'string' ? k.lastIndexOf('|') : -1;
    if (idx < 0) return;
    const id = k.slice(0, idx), sd = k.slice(idx + 1);
    if (!id || seen.has(id)) return;
    let actualDate = sd, learning = sd ? getData(sd)?.learnings?.find((x) => x.id === id) : null;
    if (!learning) {
      const f = findLearningById(id);
      if (f) { actualDate = f.dateStr; learning = f.learning; }
    }
    if (learning && actualDate) { seen.add(id); list.push({ id, sourceDate: actualDate, learning }); }
  });
  return list;
}

export function closeDeckPickerMenu() {
  PopManager.hide();
  activeDeckSwitchTarget = null;
}

export function switchLearningDeck(learningId, sourceDate, newDeckName) {
  let sDate = sourceDate || (state.selectedDateStr || findLearningById(learningId)?.dateStr || '');
  const sanitized = typeof newDeckName === 'string' ? newDeckName.trim() : '';
  if (sanitized) { registerDeck(sanitized); recordDeckUsage(sanitized); }
  const curL = getData(sDate)?.learnings?.find((x) => x.id === learningId) || findLearningById(learningId)?.learning;
  const curDeck = curL?.deck ? String(curL.deck).trim() : '';
  const upd = { deck: sanitized };
  if (curDeck.toLowerCase() !== sanitized.toLowerCase()) upd.prevDeck = curDeck;

  pushUndo('Switch Learning Deck');
  const ok = updateLearningInDate(sDate, learningId, upd);
  closeDeckPickerMenu();
  if (!ok) return;
  renderLearningsSection();
  emit('data:mutated', { source: 'learnings', dates: [sDate] });
}

export function switchMultipleLearningDecks(targetsInput, newDeckName) {
  const rawList = Array.isArray(targetsInput) ? targetsInput : [];
  const resolved = rawList.length && typeof rawList[0] === 'string' ? resolveSelectedLearningTargets(rawList) : rawList;
  const sanitized = typeof newDeckName === 'string' ? newDeckName.trim() : '';
  if (!resolved.length) { closeDeckPickerMenu(); return 0; }

  const updatesByDate = new Map();
  resolved.forEach((t) => {
    const curDeck = t.learning?.deck ? String(t.learning.deck).trim() : '';
    if (curDeck === sanitized) return;
    if (!updatesByDate.has(t.sourceDate)) updatesByDate.set(t.sourceDate, []);
    updatesByDate.get(t.sourceDate).push({ id: t.id, curDeck });
  });
  if (sanitized) { registerDeck(sanitized); recordDeckUsage(sanitized); }
  if (updatesByDate.size === 0) {
    closeDeckPickerMenu();
    clearLearningSelections();
    showToast(sanitized ? `Deck is already "${sanitized}"` : 'Selected learnings already have no deck');
    return 0;
  }

  let updatedCount = 0;
  pushUndo(`Change Deck (${resolved.length})`);
  updatesByDate.forEach((items, ds) => {
    const data = getData(ds);
    if (!Array.isArray(data?.learnings)) return;
    let changed = false;
    items.forEach(({ id }) => {
      const idx = data.learnings.findIndex((l) => l.id === id);
      if (idx === -1) return;
      const prev = data.learnings[idx];
      const curD = prev.deck ? String(prev.deck).trim() : '';
      const next = { ...prev, deck: sanitized, id };
      if (curD.toLowerCase() !== sanitized.toLowerCase()) next.prevDeck = curD;
      data.learnings[idx] = next;
      changed = true;
      updatedCount++;
    });
    if (changed) saveData(ds, data);
  });

  closeDeckPickerMenu();
  clearLearningSelections();
  if (updatedCount > 0) {
    renderLearningsSection();
    emit('data:mutated', { source: 'learnings', dates: Array.from(updatesByDate.keys()) });
    showSaved();
    scheduleCloudPush(100);
    showToast(sanitized ? `\ud83d\udcda Changed deck to "${sanitized}" for ${updatedCount} learning${updatedCount === 1 ? '' : 's'}` : `\ud83d\udcda Removed deck from ${updatedCount} learning${updatedCount === 1 ? '' : 's'}`);
  }
  return updatedCount;
}

export function deleteDeck(deckName) {
  const sanitized = deckName?.trim();
  if (!sanitized || !confirm(`Delete deck "${sanitized}"?\n\nLearnings attached to this deck will NOT be deleted \u2014 they will become undecked (No deck).`)) return;
  pushUndo(`Delete Deck ${sanitized}`);
  saveRegisteredDecks(getRegisteredDecks().filter((d) => d.toLowerCase() !== sanitized.toLowerCase()));
  removeDeckUsage(sanitized);
  const changedDates = [];
  for (let i = 0; i < appStorage.length; i++) {
    const k = appStorage.key(i);
    if (!k || !k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) continue;
    const ds = k.slice(KEYS.STORAGE_PREFIX.length);
    const data = /^\d{4}-\d{2}-\d{2}$/.test(ds) ? getData(ds) : null;
    if (data?.learnings) {
      let changed = false;
      data.learnings.forEach((l) => {
        if (l?.deck && l.deck.trim().toLowerCase() === sanitized.toLowerCase()) { l.deck = ''; changed = true; }
      });
      if (changed) { saveData(ds, data); changedDates.push(ds); }
    }
  }
  if (state.deckFilter?.toLowerCase() === sanitized.toLowerCase()) state.deckFilter = '';
  closeDeckPickerMenu();
  renderLearningsSection();
  emit('data:mutated', { source: 'learnings', dates: changedDates });
}

export function openDeckPickerMenu(btnEl, learningId, sourceDate, bulkKeys) {
  const menu = document.getElementById('learningDeckPickerMenu');
  const list = document.getElementById('deckPickerList');
  if (!menu || !list || !btnEl) return;
  if (PopManager.active?.menuEl === menu && activeDeckSwitchTarget?.triggerEl === btnEl) {
    closeDeckPickerMenu();
    return;
  }

  const isBulk = Array.isArray(bulkKeys) && bulkKeys.length > 0;
  let targets = [];
  let sDate = sourceDate || state.selectedDateStr || '';
  if (isBulk) {
    targets = resolveSelectedLearningTargets(bulkKeys);
    if (!targets.length) return;
    activeDeckSwitchTarget = { mode: 'bulk', targets, sourceDate: sDate, triggerEl: btnEl };
  } else {
    let curL = sDate ? getData(sDate)?.learnings?.find((x) => x.id === learningId) : null;
    if (!curL) {
      const f = findLearningById(learningId);
      if (f) { curL = f.learning; if (!sDate) sDate = f.dateStr; }
    }
    targets = [{ id: learningId, sourceDate: sDate, learning: curL || {} }];
    activeDeckSwitchTarget = { mode: 'single', id: learningId, sourceDate: sDate, targets, triggerEl: btnEl };
  }

  const hdr = menu.querySelector('.deck-picker-header');
  if (hdr) hdr.textContent = (isBulk && targets.length > 1) ? `Change Deck (${targets.length} selected)` : 'Switch Deck';

  const curDecks = targets.map((t) => (t.learning?.deck ? String(t.learning.deck).trim() : ''));
  const commonCur = curDecks.length && curDecks.every((d) => d.toLowerCase() === curDecks[0].toLowerCase()) ? curDecks[0] : null;
  const presentLower = new Set(curDecks.filter(Boolean).map((d) => d.toLowerCase()));
  const prevDecks = targets.map((t) => (t.learning?.prevDeck != null ? String(t.learning.prevDeck).trim() : null));
  const commonPrev = (prevDecks.length && prevDecks.every((p, i) => p !== null && p.toLowerCase() !== curDecks[i].toLowerCase()) && prevDecks.every((p) => p.toLowerCase() === prevDecks[0].toLowerCase()))
    ? prevDecks[0] : null;

  const allDecks = getAllDecks();
  const usageMap = getDeckUsageMap();
  const sortedDecks = allDecks.slice().sort((a, b) => {
    const td = (usageMap[b.toLowerCase()] || 0) - (usageMap[a.toLowerCase()] || 0);
    return td !== 0 ? td : a.localeCompare(b);
  });

  const countSource = (!isBulk && sDate)
    ? (getData(sDate)?.learnings || [])
    : (state.selectionMode === 'daily' && state.selectedDateStr ? getLearningsDueForDate(state.selectedDateStr) : (sDate ? (getData(sDate)?.learnings || []) : []));
  const dayCounts = {};
  countSource.forEach((l) => {
    const d = l?.deck ? String(l.deck).trim() : '';
    if (d) {
      const m = allDecks.find((x) => x.toLowerCase() === d.toLowerCase()) || d;
      dayCounts[m] = (dayCounts[m] || 0) + 1;
    }
  });

  let html = '';
  if (commonPrev !== null) {
    html += `<div class="deck-picker-revert-row"><button type="button" class="deck-picker-revert-btn" data-revert-deck="${escapeHtml(commonPrev)}"><span style="margin-right:4px;">&#8592;</span> Switch ${isBulk && targets.length > 1 ? 'all ' : ''}back to <strong>${escapeHtml(commonPrev || 'No deck')}</strong></button></div><div class="deck-picker-divider"></div>`;
  }
  if (!sortedDecks.length) {
    html += '<div class="deck-picker-empty">No decks created yet</div>';
  } else {
    sortedDecks.forEach((d) => {
      const allC = commonCur !== null && d.toLowerCase() === commonCur.toLowerCase();
      const someC = !allC && presentLower.has(d.toLowerCase());
      const mark = allC ? '<span class="deck-picker-check">&#10003;</span>' : (someC ? '<span class="deck-picker-partial">&#9679;</span>' : '');
      html += `<div class="deck-picker-item-row"><button type="button" class="deck-picker-item${allC ? ' active' : someC ? ' partial' : ''}" data-deck="${escapeHtml(d)}"><span class="deck-picker-item-name">&#128218; ${escapeHtml(d)} <span class="deck-picker-count">(${dayCounts[d] || 0})</span></span>${mark}</button><button type="button" class="deck-picker-del-btn" data-delete-deck="${escapeHtml(d)}" title="Delete deck">&times;</button></div>`;
    });
  }
  list.innerHTML = html;
  PopManager.show(menu, btnEl, { preferBelow: true, onClose: () => { activeDeckSwitchTarget = null; } });
}

function getLastLearningType() {
  const t = appStorage.getItem(KEYS.LEARNING_TYPE);
  return LEARNING_TYPES.includes(t) ? t : 'text';
}

function rememberLearningType(t) {
  if (LEARNING_TYPES.includes(t)) try { appStorage.setItem(KEYS.LEARNING_TYPE, t); } catch {}
}

function applyLearningTypeUI(type) {
  const cl = document.getElementById('learningFormContentLabel');
  const ci = document.getElementById('learningFormContent');
  const cprev = document.getElementById('learningFormContentPreview');
  const tgrp = document.getElementById('learningMdToggleGroup');
  const mhint = document.getElementById('learningMdHint');
  if (!ci) return;
  if (cprev) cprev.style.display = 'none';
  ci.style.display = 'block';
  document.getElementById('btnLearningModeEdit')?.classList.add('active');
  document.getElementById('btnLearningModePreview')?.classList.remove('active');
  if (type === 'youtube' || type === 'link') {
    if (cl) cl.textContent = 'URL';
    ci.placeholder = 'https://...';
    ci.style.minHeight = '42px'; ci.style.height = '42px';
    if (tgrp) tgrp.style.display = 'none';
    if (mhint) mhint.style.display = 'none';
  } else if (type === 'file') {
    if (cl) cl.textContent = 'File Path';
    ci.placeholder = 'C:\\Users\\...\\file.pdf';
    ci.style.minHeight = '42px'; ci.style.height = '42px';
    if (tgrp) tgrp.style.display = 'none';
    if (mhint) mhint.style.display = 'none';
  } else {
    if (cl) cl.textContent = 'Content (Notes & Markdown)';
    ci.placeholder = 'Write or paste notes here...\nSupports **bold**, *italic*, `code`, - bullet lists, # headings, etc.';
    ci.style.minHeight = '180px'; ci.style.height = '220px';
    if (tgrp) tgrp.style.display = 'flex';
    if (mhint) mhint.style.display = 'block';
  }
}

function wireLearningFormModal(isEdit, defaultType) {
  const saveFn = isEdit ? saveEditedLearning : saveNewLearning;
  document.getElementById('btnCancelLearning')?.addEventListener('click', closeLearningModal);
  document.getElementById('btnSaveLearning')?.addEventListener('click', saveFn);
  const ts = document.getElementById('learningFormType');
  ts?.addEventListener('change', () => applyLearningTypeUI(ts.value));
  applyLearningTypeUI(defaultType);

  const bEdit = document.getElementById('btnLearningModeEdit');
  const bPrev = document.getElementById('btnLearningModePreview');
  const ci = document.getElementById('learningFormContent');
  const cprev = document.getElementById('learningFormContentPreview');
  if (bEdit && bPrev && ci && cprev) {
    bEdit.onclick = () => { ci.style.display = 'block'; cprev.style.display = 'none'; bEdit.classList.add('active'); bPrev.classList.remove('active'); ci.focus(); };
    bPrev.onclick = () => {
      cprev.innerHTML = ci.value.trim() ? renderMarkdown(ci.value) : '<i style="color:var(--text-secondary);">(empty note)</i>';
      ci.style.display = 'none'; cprev.style.display = 'block'; bPrev.classList.add('active'); bEdit.classList.remove('active');
    };
  }
  const ti = document.getElementById('learningFormTitle');
  if (ti) { ti.focus(); if (isEdit) ti.select(); }
  ['learningFormTitle', 'learningFormDeck', 'learningFormDuration'].forEach((id) => {
    document.getElementById(id)?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveFn(); } });
  });
  ci?.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); saveFn(); } });
  document.getElementById('learningFormNotes')?.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); saveFn(); } });
}

function buildLearningFormHtml(values, isEdit) {
  const opts = [['text', '&#128221; Text Note'], ['youtube', '&#9654;&#65039; YouTube Link'], ['link', '&#128279; Website Link'], ['file', '&#128193; File Path']]
    .map(([v, lbl]) => `<option value="${v}"${v === values.type ? ' selected' : ''}>${lbl}</option>`).join('');
  return `<div class="learning-form-group"><label>Type</label><select id="learningFormType">${opts}</select></div>`
    + `<div class="learning-form-group"><label for="learningFormTitle">Title</label><input type="text" id="learningFormTitle" value="${escapeHtml(values.title)}" placeholder="e.g., React Hooks Tutorial" /></div>`
    + `<div class="learning-form-group"><label for="learningFormDeck">Deck / Category (optional)</label><input type="text" id="learningFormDeck" list="learningDeckList" value="${escapeHtml(values.deck)}" placeholder="e.g., Spanish, React, Math" autocomplete="off" />${buildDeckDatalistHTML()}</div>`
    + `<div class="learning-form-group"><label for="learningFormDuration">Duration in minutes (optional)</label><input type="number" id="learningFormDuration" min="1" step="1" value="${values.duration}" placeholder="e.g., 15, 30" /></div>`
    + `<div class="learning-form-group" id="learningFormContentGroup"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;"><label for="learningFormContent" id="learningFormContentLabel">Content</label><div id="learningMdToggleGroup" style="display:none;gap:4px;"><button type="button" class="learning-tab-btn active" id="btnLearningModeEdit">&#9998; Write</button><button type="button" class="learning-tab-btn" id="btnLearningModePreview">&#128065; Preview</button></div></div><textarea id="learningFormContent" placeholder="Write or paste notes...">${escapeHtml(values.content)}</textarea><div id="learningFormContentPreview" class="learning-modal-content" style="display:none;min-height:180px;max-height:48vh;overflow-y:auto;"></div><div id="learningMdHint" style="font-size:11px;color:var(--text-secondary);display:none;margin-top:2px;">Markdown supported: <b>**bold**</b>, <i>*italic*</i>, <code>\`code\`</code>, - lists, # headings</div></div>`
    + `<div class="learning-form-group" id="learningFormNotesGroup"><label for="learningFormNotes">Notes / Important Points (optional)</label><textarea id="learningFormNotes" placeholder="Key takeaways, timestamps, or important points (Markdown supported)...">${escapeHtml(values.notes || '')}</textarea></div>`
    + `<div class="learning-form-actions"><button type="button" class="btn-cancel-learning" id="btnCancelLearning">Cancel</button><button type="button" class="btn-save-learning" id="btnSaveLearning">${isEdit ? 'Update' : 'Save Learning'}</button></div>`;
}

function flushLearningModalNotes({ render = false } = {}) {
  if (!viewingNotesContext) return;
  clearTimeout(viewingNotesContext.notesTimer);
  viewingNotesContext.notesTimer = null;
  const ta = document.getElementById('learningModalNotes');
  if (!ta) return;
  const nextNotes = ta.value;
  if (nextNotes === viewingNotesContext.savedNotes) {
    if (render && viewingNotesContext.dirty) {
      viewingNotesContext.dirty = false;
      renderLearningsSection();
    }
    return;
  }
  const { id, sourceDate } = viewingNotesContext;
  if (!viewingNotesContext.undoPushed) {
    pushUndo('Edit learning notes');
    viewingNotesContext.undoPushed = true;
  }
  const ok = updateLearningInDate(sourceDate, id, { notes: nextNotes });
  if (!ok) return;
  viewingNotesContext.savedNotes = nextNotes;
  viewingNotesContext.dirty = true;
  const statusEl = document.getElementById('learningModalNotesStatus');
  if (statusEl) {
    statusEl.textContent = '\u2713 Saved';
    statusEl.classList.add('saved');
  }
  showSaved();
  emit('data:mutated', { source: 'learnings', dates: [sourceDate] });
  if (render) {
    viewingNotesContext.dirty = false;
    renderLearningsSection();
  }
}

function wireLearningModalNotes(id, sourceDate, initialNotes) {
  viewingNotesContext = {
    id,
    sourceDate,
    savedNotes: initialNotes,
    notesTimer: null,
    undoPushed: false,
    dirty: false
  };
  const ta = document.getElementById('learningModalNotes');
  const prevEl = document.getElementById('learningModalNotesPreview');
  const bWrite = document.getElementById('btnModalNotesWrite');
  const bPrev = document.getElementById('btnModalNotesPreview');
  const statusEl = document.getElementById('learningModalNotesStatus');
  if (!ta) return;
  ta.addEventListener('input', () => {
    if (!viewingNotesContext || viewingNotesContext.id !== id) return;
    if (statusEl) {
      statusEl.textContent = 'Saving\u2026';
      statusEl.classList.remove('saved');
    }
    clearTimeout(viewingNotesContext.notesTimer);
    viewingNotesContext.notesTimer = setTimeout(() => {
      flushLearningModalNotes({ render: false });
    }, 350);
  });
  ta.addEventListener('blur', () => flushLearningModalNotes({ render: true }));
  if (bWrite && bPrev && prevEl) {
    bWrite.addEventListener('click', () => {
      ta.style.display = 'block';
      prevEl.style.display = 'none';
      bWrite.classList.add('active');
      bPrev.classList.remove('active');
      ta.focus();
    });
    bPrev.addEventListener('click', () => {
      flushLearningModalNotes({ render: false });
      prevEl.innerHTML = ta.value.trim() ? renderMarkdown(ta.value) : '<i style="color:var(--text-secondary);">(no notes yet)</i>';
      ta.style.display = 'none';
      prevEl.style.display = 'block';
      bPrev.classList.add('active');
      bWrite.classList.remove('active');
    });
  }
}

function cleanupLearningModal() {
  flushLearningModalNotes({ render: true });
  viewingNotesContext = null;
  document.getElementById('learningModal')?.classList.remove('completed');
  const body = document.getElementById('learningModalBody');
  if (body) body.innerHTML = '';
  editingLearningInfo = null;
}

export function closeLearningModal() {
  ModalStack.close('learningModalOverlay');
}

export function openLearningModal(id, sourceDate) {
  flushLearningModalNotes({ render: false });
  viewingNotesContext = null;
  let found = sourceDate ? (() => { const it = getData(sourceDate)?.learnings?.find((x) => x.id === id); return it ? { dateStr: sourceDate, learning: it } : null; })() : null;
  if (!found) found = findLearningById(id);
  if (!found) return;
  const l = found.learning;
  const srs = srsStatus(l);
  const titleEl = document.getElementById('learningModalTitle');
  const bodyEl = document.getElementById('learningModalBody');
  const modal = document.getElementById('learningModal');
  if (!bodyEl || !titleEl) return;

  titleEl.innerHTML = `${getTypeIcon(l.type)} ${escapeHtml(l.title || 'Learning')}`;
  let b = '';
  if (l.deck && String(l.deck).trim()) b += `<div class="learning-modal-srs"><span class="learning-modal-srs-label">Deck:</span> <span class="deck-badge">&#128218; ${escapeHtml(l.deck)}</span></div>`;
  if (l.duration && !isNaN(l.duration) && Number(l.duration) > 0) b += `<div class="learning-modal-srs"><span class="learning-modal-srs-label">Duration:</span> <span class="task-meta-pill">&#9201; ${l.duration} min</span></div>`;
  b += `<div class="learning-modal-srs"><span class="learning-modal-srs-label">Status:</span> <span class="srs-badge srs-${srs.status}">${srs.label}</span>${l.currentDate ? ` <small style="color:var(--text-secondary)">(due: ${l.currentDate})</small>` : ''}</div>`;

  if (l.type === 'text') b += `<div class="learning-modal-content">${l.content ? renderMarkdown(l.content) : '(no content)'}</div>`;
  else if (l.type === 'youtube' || l.type === 'link') {
    const url = l.content || l.url || '';
    b += `<a class="learning-modal-link" href="${escapeHtml(url)}" target="_blank" rel="noopener">&#128279; ${escapeHtml(url)}</a>`;
  } else if (l.type === 'file') {
    const fp = l.filePath || l.content || '';
    b += `<div class="learning-modal-file"><span>&#128193; ${escapeHtml(fp)}</span><button type="button" class="file-path-copy" data-copy-path="${escapeHtml(fp)}">&#128203;</button></div>`;
  }

  const savedNotes = String(l.notes || '');
  b += `<div class="learning-modal-notes-section">`
    + `<div class="learning-modal-notes-header">`
    + `<label class="learning-modal-srs-label" for="learningModalNotes">&#128221; Notes</label>`
    + `<div class="learning-modal-notes-tools">`
    + `<span class="learning-modal-notes-status" id="learningModalNotesStatus"></span>`
    + `<div class="learning-modal-notes-tabs">`
    + `<button type="button" class="learning-tab-btn active" id="btnModalNotesWrite">&#9998; Write</button>`
    + `<button type="button" class="learning-tab-btn" id="btnModalNotesPreview">&#128065; Preview</button>`
    + `</div></div></div>`
    + `<textarea id="learningModalNotes" class="learning-modal-notes-input" placeholder="Jot down important points, key takeaways, or timestamps...">${escapeHtml(savedNotes)}</textarea>`
    + `<div id="learningModalNotesPreview" class="learning-modal-content learning-modal-notes-preview" style="display:none;"></div>`
    + `</div>`;

  if (!l.completed) {
    b += `<div class="learning-modal-srs-label" style="margin-top:8px;">Defer:</div><div class="learning-modal-defer">${getDeferMultiplierSelectHtml('learningModalDeferMult', state.currentLearningDeferMult)}<button type="button" class="learning-modal-defer-btn" data-action="modal-defer" data-id="${l.id}" data-source="${found.dateStr}" data-days="-7">&#8722;1w</button><button type="button" class="learning-modal-defer-btn" data-action="modal-defer" data-id="${l.id}" data-source="${found.dateStr}" data-days="-1">&#8722;1d</button><button type="button" class="learning-modal-defer-btn" data-action="modal-defer" data-id="${l.id}" data-source="${found.dateStr}" data-days="1">+1d</button><button type="button" class="learning-modal-defer-btn" data-action="modal-defer" data-id="${l.id}" data-source="${found.dateStr}" data-days="7">+1w</button><button type="button" class="learning-modal-defer-btn" data-action="modal-defer" data-id="${l.id}" data-source="${found.dateStr}" data-days="30">+1m</button></div>`;
  }
  b += `<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">${!l.completed ? `<button type="button" class="learning-modal-done" data-action="modal-done" data-id="${l.id}" data-source="${found.dateStr}">&#10003; Done</button>` : ''}<button type="button" class="learning-modal-delete" data-action="modal-delete" data-id="${l.id}" data-source="${found.dateStr}">&#128465; Delete</button><button type="button" class="learning-modal-rating-btn" data-action="modal-edit" data-id="${l.id}" data-source="${found.dateStr}" style="border-color:var(--warning-border);color:var(--warning);">&#9998; Edit</button></div>`;

  bodyEl.innerHTML = b;
  modal?.classList.toggle('completed', !!l.completed);
  ModalStack.open('learningModalOverlay', cleanupLearningModal);
  wireLearningModalNotes(l.id, found.dateStr, savedNotes);
}

export function openAddLearningModal() {
  editingLearningInfo = null;
  const defaultType = getLastLearningType();
  const defaultDeck = (state.deckFilter && state.deckFilter !== '__none__') ? state.deckFilter : '';
  document.getElementById('learningModalTitle').innerHTML = '&#129504; New Learning';
  document.getElementById('learningModalBody').innerHTML = buildLearningFormHtml({ type: defaultType, title: '', deck: defaultDeck, duration: '', content: '', notes: '' }, false);
  ModalStack.open('learningModalOverlay', cleanupLearningModal);
  wireLearningFormModal(false, defaultType);
}

export function openEditLearningModal(id, sourceDate) {
  const found = findLearningById(id);
  if (!found) return;
  const l = found.learning;
  editingLearningInfo = { id, sourceDate: found.dateStr };
  document.getElementById('learningModal')?.classList.remove('completed');
  document.getElementById('learningModalTitle').innerHTML = '&#9998; Edit Learning';
  document.getElementById('learningModalBody').innerHTML = buildLearningFormHtml({
    type: l.type || 'text',
    title: l.title || '',
    deck: l.deck || '',
    duration: l.duration || '',
    content: l.type === 'file' ? (l.filePath || '') : (l.content || l.url || ''),
    notes: l.notes || ''
  }, true);
  ModalStack.open('learningModalOverlay', cleanupLearningModal);
  wireLearningFormModal(true, l.type || 'text');
}

function getTargetDateForNewLearning() {
  if (state.selectionMode === 'daily' && state.selectedDateStr) return state.selectedDateStr;
  if (state.selectionMode === 'weekly' && state.selectedWeekId) {
    const wk = computeWeeksForMonth(state.currentYear, state.currentMonth).find((x) => x.id === state.selectedWeekId);
    const days = wk?.dates || wk?.days;
    if (days?.length) return days[0];
  }
  return getTodayStr();
}

function expandLearningsSectionIfCollapsed() {
  const sec = document.getElementById('learningsSection');
  if (sec?.classList?.contains('collapsed')) {
    sec.classList.remove('collapsed');
    sec.querySelector(':scope > .ui-section-header')?.setAttribute('aria-expanded', 'true');
    emit('ui:section-expanded', { id: 'learningsSection' });
  }
}

function findRenderedLearningTile(id) {
  if (!id) return null;
  const tiles = document.querySelectorAll('#learningsActiveGrid .learning-tile, #learningsGrid .learning-tile');
  for (const el of tiles) {
    if (el?.dataset?.id === id) return el;
  }
  return null;
}

function scrollIntoViewAsync(element, options, scrollers = []) {
  if (typeof element?.scrollIntoView !== 'function') return Promise.resolve();
  const result = element.scrollIntoView(options);
  if (result instanceof Promise) return result;
  const targets = Array.from(new Set(scrollers.filter((s) => s && typeof s.addEventListener === 'function')));
  if (!targets.length) return Promise.resolve();
  return new Promise((resolve) => {
    let timeoutId;
    const finish = () => {
      clearTimeout(timeoutId);
      targets.forEach((s) => {
        s.removeEventListener('scrollend', onScrollEnd);
        s.removeEventListener('scroll', onScroll);
      });
      resolve();
    };
    const onScroll = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(finish, 100);
    };
    const onScrollEnd = () => {
      if (targets.length === 1) finish();
      else onScroll();
    };
    targets.forEach((s) => {
      s.addEventListener('scrollend', onScrollEnd);
      s.addEventListener('scroll', onScroll, { passive: true });
    });
    timeoutId = setTimeout(finish, 100);
  });
}

async function focusAddedLearning(id, targetDate, deck = '') {
  const seq = ++learningFocusSeq;
  activeAddedHighlightId = null;
  clearTimeout(learningHighlightTimer);
  expandLearningsSectionIfCollapsed();

  let tile = findRenderedLearningTile(id);
  if (!tile) {
    let needsRender = false;
    if (learningsSearchQuery.trim()) {
      learningsSearchQuery = '';
      const searchIn = document.getElementById('learningsSearchInput');
      const searchClr = document.getElementById('learningsSearchClear');
      if (searchIn) searchIn.value = '';
      if (searchClr) searchClr.style.display = 'none';
      needsRender = true;
    }
    const desiredDeck = deck ? String(deck).trim() : '';
    if (desiredDeck && state.deckFilter && state.deckFilter !== desiredDeck) {
      state.deckFilter = desiredDeck;
      needsRender = true;
    } else if (!desiredDeck && state.deckFilter && state.deckFilter !== '__none__') {
      state.deckFilter = '';
      needsRender = true;
    }
    const targetShown = (state.selectionMode === 'daily' && state.selectedDateStr === targetDate)
      || (state.selectionMode === 'weekly' && state.selectedWeekId);
    if (!targetShown && targetDate) {
      emit('calendar:select-date', { dateStr: targetDate, animate: false });
      needsRender = false;
    }
    if (needsRender) renderLearningsSection();
    tile = findRenderedLearningTile(id);
  }
  if (!tile) return;

  document.querySelectorAll('.learning-tile.newly-added').forEach((n) => n.classList.remove('newly-added'));
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  await scrollIntoViewAsync(
    tile,
    { behavior: reducedMotion ? 'auto' : 'smooth', block: 'center', inline: 'nearest' },
    [tile.closest?.('.learnings-grid'), typeof window !== 'undefined' ? window : null]
  );

  const liveTile = findRenderedLearningTile(id) || tile;
  if (seq !== learningFocusSeq || !liveTile || liveTile.isConnected === false) return;
  if (liveTile !== tile) {
    liveTile.scrollIntoView?.({ behavior: 'auto', block: 'center', inline: 'nearest' });
  }
  liveTile.tabIndex = -1;
  liveTile.focus?.({ preventScroll: true });
  activeAddedHighlightId = id;
  liveTile.classList.add('newly-added');
  clearTimeout(learningHighlightTimer);
  learningHighlightTimer = setTimeout(() => {
    if (activeAddedHighlightId === id) activeAddedHighlightId = null;
    findRenderedLearningTile(id)?.classList?.remove('newly-added');
  }, 2800);
}

function saveNewLearning() {
  const type = document.getElementById('learningFormType')?.value || 'text';
  const title = document.getElementById('learningFormTitle')?.value?.trim() || '';
  const deck = document.getElementById('learningFormDeck')?.value?.trim() || '';
  const durVal = document.getElementById('learningFormDuration')?.value?.trim() || '';
  const duration = (durVal && !isNaN(durVal) && Number(durVal) > 0) ? Number(durVal) : null;
  const content = document.getElementById('learningFormContent')?.value?.trim() || '';
  const notes = document.getElementById('learningFormNotes')?.value ?? '';
  if (!title && !content && !notes.trim()) { alert('Please enter a title, content, or notes.'); return; }
  if (deck) { registerDeck(deck); recordDeckUsage(deck); }
  pushUndo('Add learning');
  rememberLearningType(type);
  const td = getTargetDateForNewLearning();
  const newId = genUniqueId('l_');
  addLearningToDate(td, {
    id: newId,
    type,
    title: title || (type === 'text' ? 'Note' : type === 'youtube' ? 'YouTube' : type === 'link' ? 'Link' : 'File'),
    content: type === 'file' ? '' : content,
    filePath: type === 'file' ? content : '',
    notes,
    duration,
    votes: 0,
    createdAt: Date.now(),
    deck
  });
  closeLearningModal();
  expandLearningsSectionIfCollapsed();
  renderLearningsSection();
  emit('data:mutated', { source: 'learnings', dates: [td] });
  focusAddedLearning(newId, td, deck);
}

function saveEditedLearning() {
  if (!editingLearningInfo) return;
  const type = document.getElementById('learningFormType')?.value || 'text';
  const title = document.getElementById('learningFormTitle')?.value?.trim() || '';
  const deck = document.getElementById('learningFormDeck')?.value?.trim() || '';
  const durVal = document.getElementById('learningFormDuration')?.value?.trim() || '';
  const duration = (durVal && !isNaN(durVal) && Number(durVal) > 0) ? Number(durVal) : null;
  const content = document.getElementById('learningFormContent')?.value?.trim() || '';
  const notes = document.getElementById('learningFormNotes')?.value ?? '';
  if (!title && !content && !notes.trim()) { alert('Please enter a title, content, or notes.'); return; }

  const curL = findLearningById(editingLearningInfo.id)?.learning;
  const curD = curL?.deck ? String(curL.deck).trim() : '';
  const prevDeckProp = (curL && curD.toLowerCase() !== deck.toLowerCase()) ? { prevDeck: curD } : {};
  if (deck) { registerDeck(deck); recordDeckUsage(deck); }

  pushUndo('Edit learning');
  rememberLearningType(type);
  const src = editingLearningInfo.sourceDate;
  const ok = updateLearningInDate(src, editingLearningInfo.id, {
    type,
    title: title || (type === 'text' ? 'Note' : type === 'youtube' ? 'YouTube' : type === 'link' ? 'Link' : 'File'),
    content: type === 'file' ? '' : content,
    filePath: type === 'file' ? content : '',
    notes,
    deck,
    duration,
    ...prevDeckProp
  });
  if (!ok) { alert('Failed to update.'); return; }
  closeLearningModal();
  renderLearningsSection();
  emit('data:mutated', { source: 'learnings', dates: [src] });
}

export function handleQuickLearningSubmit() {
  const input = document.getElementById('quickLearningInput');
  const raw = input?.value?.trim();
  if (!raw) return;

  const parts = raw.split(';').map((p) => p.trim());
  let title = '', duration = null, link = '';
  const isUrl = (s) => /^(https?:\/\/|www\.|youtube\.com|youtu\.be)/i.test(s);
  if (parts.length === 1) {
    if (isUrl(parts[0])) link = parts[0]; else title = parts[0];
  } else if (parts.length === 2) {
    title = parts[0];
    if (/^\d+(\.\d+)?$/.test(parts[1])) duration = parseFloat(parts[1]);
    else if (isUrl(parts[1])) link = parts[1];
    else { const n = parseFloat(parts[1]); if (!isNaN(n) && n > 0) duration = n; else link = parts[1]; }
  } else {
    title = parts[0];
    if (/^\d+(\.\d+)?$/.test(parts[1])) duration = parseFloat(parts[1]);
    link = parts.slice(2).join(';').trim();
  }

  if (link && !/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//i.test(link) && !link.startsWith('/')) {
    if (/^(www\.|youtube\.com|youtu\.be)/i.test(link)) link = `https://${link}`;
  }
  const isYt = /youtube\.com|youtu\.be/i.test(link);
  const type = link ? (isYt ? 'youtube' : 'link') : 'text';
  if (!title) {
    try { const u = new URL(link.startsWith('http') ? link : `https://${link}`); title = u.hostname.replace(/^www\./, '') + (u.pathname !== '/' ? u.pathname : ''); }
    catch { title = link ? (isYt ? 'YouTube' : 'Link') : 'Note'; }
  }

  const selVal = document.getElementById('deckFilterSelect')?.value;
  const deck = (state.deckFilter && state.deckFilter !== '__none__') ? state.deckFilter : ((selVal && selVal !== '__none__') ? selVal : '');
  const td = getTargetDateForNewLearning();
  const newId = genUniqueId('l_');
  pushUndo('Quick add learning');
  addLearningToDate(td, {
    id: newId,
    type,
    title,
    content: link || '',
    filePath: '',
    duration: (duration && !isNaN(duration) && Number(duration) > 0) ? Number(duration) : null,
    votes: 0,
    createdAt: Date.now(),
    deck
  });
  input.value = '';
  expandLearningsSectionIfCollapsed();
  renderLearningsSection();
  emit('data:mutated', { source: 'learnings', dates: [td] });
  showSaved();
  focusAddedLearning(newId, td, deck);
}

export function goToOldestDue() {
  const todayStr = getTodayStr();
  let od = null;
  for (let i = 0; i < appStorage.length; i++) {
    const k = appStorage.key(i);
    if (!k || !k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) continue;
    const data = getData(k.slice(KEYS.STORAGE_PREFIX.length));
    data?.learnings?.forEach((l) => {
      if (!l.completed && l.currentDate && l.currentDate <= todayStr && (!od || l.currentDate < od)) od = l.currentDate;
    });
  }
  if (!od) { alert('No due learnings found.'); return; }
  flushDebounced();
  emit('calendar:select-date', { dateStr: od, animate: true });
}

function handleLearningGridClick(e) {
  const rb = e.target.closest('.learning-deck-revert-btn');
  if (rb) { e.stopPropagation(); e.preventDefault(); switchLearningDeck(rb.dataset.learningId, rb.dataset.sourceDate, rb.dataset.revertDeck || ''); return; }
  const db = e.target.closest('.learning-deck-btn');
  if (db) { e.stopPropagation(); e.preventDefault(); openDeckPickerMenu(db, db.dataset.learningId, db.dataset.sourceDate); return; }
  const sb = e.target.closest('.learning-select-box');
  if (sb) {
    e.stopPropagation();
    const k = `${sb.dataset.selectLearning}|${sb.dataset.selectSource}`;
    if (state.selectedLearningKeys.has(k)) state.selectedLearningKeys.delete(k); else state.selectedLearningKeys.add(k);
    const on = state.selectedLearningKeys.has(k);
    sb.classList.toggle('selected', on);
    sb.closest('.learning-tile')?.classList.toggle('selected', on);
    renderLearningsToolbar();
    return;
  }
  if (e.target.closest('.learning-tile-drag') || e.target.closest('a')) return;
  const tile = e.target.closest('.learning-tile');
  if (!tile) return;
  const anySel = state.selectedTaskIds.size > 0 || state.selectedLearningKeys.size > 0 || state.selectedEisenIds.size > 0 || state.selectedEisenSourceIds.size > 0;
  if (anySel) {
    e.stopPropagation();
    const k = `${tile.dataset.id}|${tile.dataset.source}`;
    if (state.selectedLearningKeys.has(k)) state.selectedLearningKeys.delete(k); else state.selectedLearningKeys.add(k);
    const on = state.selectedLearningKeys.has(k);
    tile.classList.toggle('selected', on);
    tile.querySelector('.learning-select-box')?.classList.toggle('selected', on);
    renderLearningsToolbar();
    return;
  }
  openLearningModal(tile.dataset.id, tile.dataset.source);
}

function handleLearningDragStart(e) {
  if (e.target.closest('.learning-select-box,button,input')) return;
  const tile = e.target.closest('.learning-tile');
  const handle = e.target.closest('.learning-tile-drag');
  const target = handle || tile;
  const learnId = target?.dataset?.id || tile?.dataset?.id;
  const f = learnId ? findLearningById(learnId) : null;
  if (!f) return;
  const srcDate = f.learning._sourceDate || f.dateStr || (state.selectionMode === 'daily' ? state.selectedDateStr : null);
  try {
    e.dataTransfer.setData(MIME.LEARNING, JSON.stringify({ learningId: f.learning.id, sourceDate: srcDate }));
    e.dataTransfer.setData('text/plain', f.learning.title || getPreviewContent(f.learning) || '');
  } catch {}
  e.dataTransfer.effectAllowed = 'copyMove';
  tile?.classList.add('learning-dragging');
}

export function initLearnings() {
  document.getElementById('btnAddLearning')?.addEventListener('click', openAddLearningModal);
  document.getElementById('btnOldestDue')?.addEventListener('click', goToOldestDue);

  const deckFilterSelect = document.getElementById('deckFilterSelect');
  if (deckFilterSelect) {
    ['click', 'mousedown', 'pointerdown'].forEach((ev) => deckFilterSelect.addEventListener(ev, (e) => e.stopPropagation()));
    deckFilterSelect.addEventListener('change', () => { state.deckFilter = deckFilterSelect.value; renderLearningsSection(); });
  }

  const searchIn = document.getElementById('learningsSearchInput');
  const searchClr = document.getElementById('learningsSearchClear');
  if (searchIn) {
    ['click', 'mousedown', 'pointerdown'].forEach((ev) => searchIn.addEventListener(ev, (e) => e.stopPropagation()));
    searchIn.addEventListener('input', () => {
      learningsSearchQuery = searchIn.value;
      if (searchClr) searchClr.style.display = learningsSearchQuery.trim() ? 'flex' : 'none';
      renderLearningsSection();
    });
    searchIn.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        searchIn.value = ''; learningsSearchQuery = '';
        if (searchClr) searchClr.style.display = 'none';
        searchIn.blur();
        renderLearningsSection();
      }
    });
  }
  searchClr?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (searchIn) { searchIn.value = ''; searchIn.focus(); }
    learningsSearchQuery = '';
    searchClr.style.display = 'none';
    renderLearningsSection();
  });

  const quickIn = document.getElementById('quickLearningInput');
  if (quickIn) {
    ['click', 'mousedown', 'pointerdown'].forEach((ev) => quickIn.addEventListener(ev, (e) => e.stopPropagation()));
    quickIn.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); handleQuickLearningSubmit(); }
      else if (e.key === 'Escape') { quickIn.value = ''; quickIn.blur(); }
    });
  }

  ['learningsActiveGrid', 'learningsGrid'].forEach((gid) => {
    const g = document.getElementById(gid);
    if (!g) return;
    g.addEventListener('click', handleLearningGridClick);
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target?.classList?.contains('learning-tile')) {
        e.preventDefault();
        openLearningModal(e.target.dataset.id, e.target.dataset.source);
      }
    });
    g.addEventListener('dragstart', handleLearningDragStart);
    g.addEventListener('dragend', () => {
      document.querySelectorAll('.learning-dragging').forEach((n) => n.classList.remove('learning-dragging'));
      document.querySelectorAll('.calendar-cell.task-drop-target').forEach((n) => n.classList.remove('task-drop-target'));
    });
  });

  const tb = document.getElementById('learningsToolbar');
  if (tb) {
    tb.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lt]');
      if (!btn) return;
      const kind = btn.dataset.lt;
      const keys = Array.from(state.selectedLearningKeys);
      if (kind === 'bulk-select-all') { selectAllLearnings(); return; }
      if (kind === 'bulk-deck') { e.stopPropagation(); openDeckPickerMenu(btn, null, null, keys); return; }
      if (kind === 'bulk-clear') { clearLearningSelections(); return; }
      if (kind === 'bulk-done') {
        if (!confirm(`Mark ${keys.length} learning(s) as done?`)) return;
        const ops = keys.slice(); state.selectedLearningKeys.clear();
        ops.forEach((k) => { const i = k.lastIndexOf('|'); if (i > -1) markLearningDone(k.slice(0, i), k.slice(i + 1)); });
        renderLearningsSection(); return;
      }
      if (kind === 'bulk-defer') {
        const m = parseInt(document.getElementById('learningBulkDeferMult')?.value || state.currentLearningDeferMult || 1, 10) || 1;
        state.currentLearningDeferMult = m;
        const days = parseInt(btn.dataset.days, 10) * m;
        if (isNaN(days)) return;
        const ops = keys.slice(); clearLearningSelections();
        ops.forEach((k) => { const i = k.lastIndexOf('|'); if (i > -1) deferLearning(k.slice(0, i), days, k.slice(i + 1)); });
        clearLearningSelections(); renderLearningsSection(); return;
      }
      if (kind === 'bulk-delete') {
        if (!confirm(`Delete ${keys.length} learning(s)?`)) return;
        const ops = keys.slice(); clearLearningSelections();
        ops.forEach((k) => { const i = k.lastIndexOf('|'); if (i > -1) deleteLearning(k.slice(0, i), k.slice(i + 1)); });
        clearLearningSelections(); renderLearningsSection(); return;
      }
      if (!keys.length) return;
      const idx = keys[0].lastIndexOf('|');
      const id = keys[0].slice(0, idx), src = keys[0].slice(idx + 1);
      if (kind === 'vote-up') return voteLearning(id, src, 1);
      if (kind === 'vote-down') return voteLearning(id, src, -1);
      if (kind === 'defer') {
        const m = parseInt(document.getElementById('learningSingleDeferMult')?.value || state.currentLearningDeferMult || 1, 10) || 1;
        state.currentLearningDeferMult = m;
        const days = parseInt(btn.dataset.days, 10) * m;
        if (!isNaN(days)) { deferLearning(id, days, src); clearLearningSelections(); }
        return;
      }
      if (kind === 'done') return markLearningDone(id, src);
      if (kind === 'delete') { if (confirm('Delete this learning?')) deleteLearning(id, src); return; }
      if (kind === 'edit') return openEditLearningModal(id, src);
    });

    tb.addEventListener('input', (e) => {
      const keys = Array.from(state.selectedLearningKeys);
      if (keys.length !== 1) return;
      const idx = keys[0].lastIndexOf('|'); if (idx < 0) return;
      const id = keys[0].slice(0, idx), sd = keys[0].slice(idx + 1);
      if (e.target.id === 'ltVotes' && e.target.value !== '') {
        const data = getData(sd);
        const l = data?.learnings?.find((x) => x.id === id);
        if (l) {
          const p = parseInt(e.target.value, 10);
          l.votes = isNaN(p) ? 0 : Math.max(0, p);
          saveData(sd, data);
        }
      } else if (e.target.id === 'ltDuration') {
        updateLearningDuration(id, sd, e.target.value.trim(), true);
      }
    });

    const commitField = (e, targetId) => {
      if (e.target.id !== targetId) return;
      const keys = Array.from(state.selectedLearningKeys);
      if (keys.length !== 1) return;
      const idx = keys[0].lastIndexOf('|'); if (idx < 0) return;
      const id = keys[0].slice(0, idx), sd = keys[0].slice(idx + 1);
      flushDebounced();
      if (targetId === 'ltDuration') updateLearningDuration(id, sd, e.target.value.trim(), false);
      else setLearningVotes(id, sd, e.target.value);
    };
    tb.addEventListener('change', (e) => { commitField(e, 'ltDuration'); commitField(e, 'ltVotes'); });
    tb.addEventListener('blur', (e) => { commitField(e, 'ltDuration'); commitField(e, 'ltVotes'); }, true);
    tb.addEventListener('keydown', (e) => {
      if ((e.target.id === 'ltDuration' || e.target.id === 'ltVotes') && e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
    });
  }

  const lOv = document.getElementById('learningModalOverlay');
  document.getElementById('learningModalClose')?.addEventListener('click', closeLearningModal);
  lOv?.addEventListener('click', (e) => { if (e.target === lOv) closeLearningModal(); });
  document.getElementById('learningModalBody')?.addEventListener('click', (e) => {
    const cp = e.target.closest('[data-copy-path]');
    if (cp) { copyToClipboard(cp.dataset.copyPath); return; }
    const db = e.target.closest('[data-action="modal-delete"]');
    if (db) {
      if (confirm('Delete this learning?')) {
        if (viewingNotesContext) { clearTimeout(viewingNotesContext.notesTimer); viewingNotesContext = null; }
        deleteLearning(db.dataset.id, db.dataset.source);
        closeLearningModal();
      }
      return;
    }
    const dn = e.target.closest('[data-action="modal-done"]');
    if (dn) {
      flushLearningModalNotes({ render: false });
      viewingNotesContext = null;
      markLearningDone(dn.dataset.id, dn.dataset.source);
      closeLearningModal();
      return;
    }
    const eb = e.target.closest('[data-action="modal-edit"]');
    if (eb) {
      const { id, source } = eb.dataset;
      flushLearningModalNotes({ render: false });
      viewingNotesContext = null;
      closeLearningModal();
      openEditLearningModal(id, source);
      return;
    }
    const df = e.target.closest('[data-action="modal-defer"]');
    if (df) {
      const m = parseInt(document.getElementById('learningModalDeferMult')?.value || state.currentLearningDeferMult || 1, 10) || 1;
      state.currentLearningDeferMult = m;
      flushLearningModalNotes({ render: false });
      viewingNotesContext = null;
      deferLearning(df.dataset.id, parseInt(df.dataset.days, 10) * m, df.dataset.source);
    }
  });
  registerFlushHandler(() => flushLearningModalNotes({ render: false }));

  const menu = document.getElementById('learningDeckPickerMenu');
  if (menu) {
    const applyDeck = (deckName) => {
      if (!activeDeckSwitchTarget) return;
      if (activeDeckSwitchTarget.mode === 'bulk') switchMultipleLearningDecks(activeDeckSwitchTarget.targets, deckName);
      else if (activeDeckSwitchTarget.id) switchLearningDeck(activeDeckSwitchTarget.id, activeDeckSwitchTarget.sourceDate, deckName);
    };
    menu.addEventListener('click', (e) => {
      const del = e.target.closest('.deck-picker-del-btn');
      if (del?.dataset.deleteDeck) { deleteDeck(del.dataset.deleteDeck); return; }
      const rev = e.target.closest('.deck-picker-revert-btn');
      if (rev) { applyDeck(rev.dataset.revertDeck || ''); return; }
      const item = e.target.closest('.deck-picker-item');
      if (item) { applyDeck(item.dataset.deck); return; }
      if (e.target.closest('#btnDeckPickerNew')) {
        const entered = prompt('Enter new deck name:');
        if (entered?.trim()) {
          const dName = entered.trim();
          registerDeck(dName); recordDeckUsage(dName);
          if (activeDeckSwitchTarget) applyDeck(dName);
          else { closeDeckPickerMenu(); renderLearningsSection(); }
        }
        return;
      }
      if (e.target.closest('#btnDeckPickerRemove')) { applyDeck(''); }
    });
    menu.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    menu.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });
  }

  on('idb:ready', renderLearningsSection);
  on('sync:applied', (p) => { if (!p?.skipActiveEditor) renderLearningsSection(); });
  on('undo:restored', renderLearningsSection);
  on('date:selected', () => { activeAddedHighlightId = null; renderLearningsSection(); });
  on('data:mutated', (p) => { if (p?.source !== 'learnings') renderLearningsSection(); });
}
