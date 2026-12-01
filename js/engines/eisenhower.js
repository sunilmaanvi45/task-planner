import {
  KEYS, MIME, QUADRANT_KEYS, DEFAULT_QUAD_LABELS, DEFAULT_SUB_LABELS,
  EISEN_TAGS, TAG_META, TAG_RANK, DEFAULT_BUILTIN_PRESETS
} from '../core/constants.js';
import {
  formatDateStr, getTodayStr, getDaysInMonth, getShortDate,
  addDaysToDateStr, firstLineOf, escapeHtml, renderMarkdown
} from '../core/utils.js';
import { state, on, emit } from '../core/store.js';
import {
  appStorage, getData, saveData, findTaskByIdGlobal, findLearningById,
  moveLearningBetweenDates, pushUndo, pruneEisenItemGlobal, recordTaskLocation
} from '../core/storage.js';
import { showToast, copyToClipboard, ModalStack, exportElementPng } from '../core/dom.js';
import { srsStatus, getTypeIcon, clearLearningSelections } from './learnings.js';

const DEFAULT_TAG = 'nothing';
let eisenDateStr = null;
let eisenView = 'main';
let eisenDragPayload = null;
let eisenSortTimeout = null;
let eisenTagEditingIds = new Set();
let eisenTagFilter = new Set(['work']);
let eisenSubFilter = new Set(['0']);
let eisenShowCompleted = false;
let eisenJustStartMode = false;
let activeEisenPresetId = null;
let eisenDataCurrent = null;
let eisenDayCache = undefined;
let eisenLearningCache = null;
let justStartSaveTimer = null;
let pendingJustStartSave = null;

function resetEisenCaches() {
  eisenDayCache = undefined;
  eisenLearningCache = null;
}

function getEisenDayData() {
  if (!eisenDateStr) return null;
  if (eisenDayCache === undefined) eisenDayCache = getData(eisenDateStr);
  return eisenDayCache;
}

function findLearningCached(id) {
  if (!eisenLearningCache) eisenLearningCache = new Map();
  if (eisenLearningCache.has(id)) return eisenLearningCache.get(id);
  const f = findLearningById(id) || null;
  eisenLearningCache.set(id, f);
  return f;
}

export function getEisenLabelTemplate() {
  let t = null;
  try { t = JSON.parse(appStorage.getItem(KEYS.EISEN_TEMPLATE) || 'null'); } catch {}
  if (!t || typeof t !== 'object') t = {};
  if (!t.quadrants || typeof t.quadrants !== 'object') t.quadrants = {};
  const out = { version: 2, quadrants: {} };
  QUADRANT_KEYS.forEach((k) => {
    const q = (t.quadrants[k] && typeof t.quadrants[k] === 'object') ? t.quadrants[k] : {};
    const label = (typeof q.label === 'string' && q.label.trim()) ? q.label.trim() : DEFAULT_QUAD_LABELS[k];
    const subs = Array.isArray(q.subLabels) ? q.subLabels.slice(0, 4) : [];
    while (subs.length < 4) subs.push(DEFAULT_SUB_LABELS[subs.length]);
    for (let i = 0; i < 4; i++) if (typeof subs[i] !== 'string' || !subs[i].trim()) subs[i] = DEFAULT_SUB_LABELS[i];
    out.quadrants[k] = { label, subLabels: subs };
  });
  return out;
}

function saveEisenLabelTemplate(t) {
  const payload = { version: 2, quadrants: {} };
  QUADRANT_KEYS.forEach((k) => {
    const q = t?.quadrants?.[k] || {};
    const label = (typeof q.label === 'string' && q.label.trim()) ? q.label.trim() : DEFAULT_QUAD_LABELS[k];
    const subs = Array.isArray(q.subLabels) ? q.subLabels.slice(0, 4) : [];
    while (subs.length < 4) subs.push(DEFAULT_SUB_LABELS[subs.length]);
    for (let i = 0; i < 4; i++) if (typeof subs[i] !== 'string' || !subs[i].trim()) subs[i] = DEFAULT_SUB_LABELS[i];
    payload.quadrants[k] = { label, subLabels: subs };
  });
  try { appStorage.setItem(KEYS.EISEN_TEMPLATE, JSON.stringify(payload)); } catch {}
  return payload;
}

function getEisenSourceItems(ds) {
  if (!ds) return [];
  const day = getData(ds);
  return (day?.tasks || []).filter((t) => t.text && t.text.trim()).map((t) => ({
    id: `task_${t.id}`, kind: 'task', sourceId: t.id,
    title: firstLineOf(t.text).slice(0, 90) || '(untitled task)',
    detail: t.text || '', priority: t.priority || 'medium'
  }));
}

export function getEisenData(ds) {
  if (!ds) return { quadrants: { do_now: { items: [] }, do_later: { items: [] }, delegate: { items: [] }, delete: { items: [] } }, justStart: {} };
  const raw = appStorage.getItem(KEYS.EISEN_PREFIX + ds);
  let d = null;
  if (raw) try { d = JSON.parse(raw); } catch {}
  if (!d || typeof d !== 'object') d = {};
  if (!d.quadrants || typeof d.quadrants !== 'object') d.quadrants = {};
  if (!d.justStart || typeof d.justStart !== 'object') d.justStart = {};
  const tpl = getEisenLabelTemplate();
  const validIds = new Set();
  getEisenSourceItems(ds).forEach((it) => {
    validIds.add(it.id);
    if (it.sourceId) { validIds.add(String(it.sourceId)); validIds.add(`${it.kind}_${it.sourceId}`); }
  });

  let prunedAny = false;
  QUADRANT_KEYS.forEach((k) => {
    const q = (d.quadrants[k] && typeof d.quadrants[k] === 'object') ? d.quadrants[k] : {};
    if (!Array.isArray(q.items)) q.items = [];
    const prev = q.items.length;
    q.items = q.items.filter((it) => {
      if (!it?.id || it.kind === 'learning' || String(it.id).startsWith('learn_')) return false;
      return validIds.has(it.id) || (it.sourceId && (validIds.has(String(it.sourceId)) || validIds.has(`${it.kind}_${it.sourceId}`)));
    });
    if (q.items.length !== prev) prunedAny = true;
    q.items.forEach((it) => {
      if (![0, 1, 2, 3].includes(it.sub)) it.sub = null;
      if (!it.tag || !TAG_META[it.tag] || it.tag === 'learn') { it.tag = DEFAULT_TAG; prunedAny = true; }
    });
    q.label = tpl.quadrants[k].label;
    q.sub = { labels: tpl.quadrants[k].subLabels.slice() };
    delete q._labelCustom;
    d.quadrants[k] = q;
  });
  if (d.justStart?.kind === 'learning' || String(d.justStart?.id).startsWith('learn_')) { d.justStart = {}; prunedAny = true; }
  if (prunedAny && raw) saveEisenData(ds, d);
  return d;
}

export function saveEisenData(ds, data) {
  appStorage.setItem(KEYS.EISEN_PREFIX + ds, JSON.stringify(data));
}

export function sanitizeEisenAllStorage() {
  try {
    for (let i = 0; i < appStorage.length; i++) {
      const k = appStorage.key(i);
      if (k?.startsWith(KEYS.EISEN_PREFIX)) {
        const ds = k.slice(KEYS.EISEN_PREFIX.length);
        if (/^\d{4}-\d{2}-\d{2}$/.test(ds)) getEisenData(ds);
      }
    }
  } catch {}
}

export function computeEisenCountsMap(y, m) {
  const map = {}, dim = getDaysInMonth(y, m);
  let taskDoneMap = null;
  for (let d = 1; d <= dim; d++) {
    const ds = formatDateStr(y, m, d);
    if (!appStorage.getItem(KEYS.EISEN_PREFIX + ds)) continue;
    const data = getEisenData(ds);
    if (!data?.quadrants) continue;
    if (!taskDoneMap) {
      taskDoneMap = new Map();
      for (let i = 0; i < appStorage.length; i++) {
        const k = appStorage.key(i);
        if (!k || !k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) continue;
        const dd = getData(k.slice(KEYS.STORAGE_PREFIX.length));
        dd?.tasks?.forEach((t) => { if (t?.id) taskDoneMap.set(t.id, t.status === 'done'); });
      }
    }
    const c = [0, 0, 0, 0];
    QUADRANT_KEYS.forEach((k, idx) => {
      (data.quadrants[k]?.items || []).forEach((it) => {
        if (it?.kind === 'task' && taskDoneMap.get(it.sourceId) !== true) c[idx]++;
      });
    });
    if (c.some((x) => x > 0)) map[ds] = c;
  }
  return map;
}

function getSourceMeta(item) {
  if (!item?.sourceId) return { votes: 0, done: false };
  if (item.kind === 'task') {
    const t = getEisenDayData()?.tasks?.find((x) => x.id === item.sourceId);
    return t ? { votes: t.votes || 0, done: t.status === 'done' } : { votes: 0, done: false };
  }
  if (item.kind === 'learning') {
    const f = findLearningCached(item.sourceId);
    return f ? { votes: f.learning.votes || 0, done: f.learning.completed === true } : { votes: 0, done: false };
  }
  return { votes: 0, done: false };
}

function resolveChipTitle(item) {
  if (!item) return '';
  if (item.kind === 'task') {
    const t = getEisenDayData()?.tasks?.find((x) => x.id === item.sourceId);
    const fl = t?.text?.trim() ? firstLineOf(t.text) : firstLineOf(item.title);
    return (fl || '(untitled task)').slice(0, 90);
  }
  if (item.kind === 'learning') {
    const f = findLearningCached(item.sourceId);
    return f?.learning?.title?.trim() || item.title || 'Learning';
  }
  return firstLineOf(item.title);
}

function getSubRank(sub) { return sub === 0 ? 4 : sub === 1 ? 3 : sub === 2 ? 2 : sub === 3 ? 1 : 0; }
function sortEisenItems(items) {
  return items.slice().sort((a, b) => {
    const ma = getSourceMeta(a), mb = getSourceMeta(b);
    if (mb.votes !== ma.votes) return mb.votes - ma.votes;
    const sd = getSubRank(b.sub) - getSubRank(a.sub);
    if (sd !== 0) return sd;
    const td = (TAG_RANK[b.tag] ?? 0) - (TAG_RANK[a.tag] ?? 0);
    if (td !== 0) return td;
    return (a.title || '').toLowerCase().localeCompare((b.title || '').toLowerCase()) || String(a.id).localeCompare(String(b.id));
  });
}

function eisenFilterActive() { return eisenTagFilter.size > 0 || eisenSubFilter.size > 0; }
function eisenItemMatches(it, applySub = true) {
  if (!it) return false;
  if (!eisenShowCompleted && getSourceMeta(it).done) return false;
  const subMatches = () => {
    if (!applySub || eisenSubFilter.size === 0) return true;
    const s = (it.sub === null || it.sub === undefined || it.sub === '') ? 'none' : String(it.sub);
    return eisenSubFilter.has(s);
  };
  if (eisenTagEditingIds.has(it.id)) return subMatches();
  if (eisenTagFilter.size > 0 && !eisenTagFilter.has((it.tag && TAG_META[it.tag]) ? it.tag : DEFAULT_TAG)) return false;
  return subMatches();
}

function getStoredEisenPresets() {
  try {
    const parsed = JSON.parse(appStorage.getItem(KEYS.EISEN_PRESETS) || 'null');
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {}
  return structuredClone(DEFAULT_BUILTIN_PRESETS);
}

function saveStoredEisenPresets(presets) {
  try { appStorage.setItem(KEYS.EISEN_PRESETS, JSON.stringify(presets)); } catch {}
}

function isEisenPresetMatching(p) {
  if (!p) return false;
  const pTags = new Set(p.tags || []), pStatuses = new Set(p.statuses || []);
  if (pTags.size !== eisenTagFilter.size || pStatuses.size !== eisenSubFilter.size) return false;
  for (const t of pTags) if (!eisenTagFilter.has(t)) return false;
  for (const s of pStatuses) if (!eisenSubFilter.has(s)) return false;
  return !!p.completed === !!eisenShowCompleted && !!p.justStart === !!eisenJustStartMode;
}

function getActiveEisenPreset() {
  const presets = getStoredEisenPresets();
  const cur = presets.find((p) => p.id === activeEisenPresetId);
  if (cur && isEisenPresetMatching(cur)) return cur;
  const match = presets.find(isEisenPresetMatching);
  activeEisenPresetId = match?.id || null;
  return match || null;
}

function applyEisenPreset(preset) {
  if (!preset) return;
  activeEisenPresetId = preset.id;
  eisenTagFilter = new Set(preset.tags || []);
  eisenSubFilter = new Set(preset.statuses || []);
  eisenShowCompleted = !!preset.completed;
  eisenJustStartMode = !!preset.justStart;
  renderEisen();
}

function getJustStartText(id) {
  return (eisenDataCurrent?.justStart && typeof eisenDataCurrent.justStart === 'object' && eisenDataCurrent.justStart[id])
    ? String(eisenDataCurrent.justStart[id]) : '';
}

function setJustStartText(id, text) {
  if (!eisenDateStr || !id || !eisenDataCurrent) return;
  eisenDataCurrent.justStart = eisenDataCurrent.justStart || {};
  const v = String(text ?? '');
  if (v) eisenDataCurrent.justStart[id] = v; else delete eisenDataCurrent.justStart[id];
  saveEisenData(eisenDateStr, eisenDataCurrent);
}

function flushJustStartSave() {
  clearTimeout(justStartSaveTimer); justStartSaveTimer = null;
  if (!pendingJustStartSave) return;
  const { itemId, text } = pendingJustStartSave;
  pendingJustStartSave = null;
  setJustStartText(itemId, text);
}

function scheduleJustStartSave(itemId, text) {
  pendingJustStartSave = { itemId, text };
  clearTimeout(justStartSaveTimer);
  justStartSaveTimer = setTimeout(() => { justStartSaveTimer = null; flushJustStartSave(); }, 350);
}

function updateEisenFilterUI() {
  const tagBtn = document.getElementById('eisenTagFilterBtn');
  const subBtn = document.getElementById('eisenSubFilterBtn');
  const clrBtn = document.getElementById('eisenFilterClear');
  const preBtn = document.getElementById('eisenDefaultsToggle');
  const cmpBtn = document.getElementById('eisenCompletedToggle');
  const jsBtn = document.getElementById('eisenJustStartToggle');

  if (tagBtn) {
    tagBtn.textContent = eisenTagFilter.size === 0 ? '\ud83c\udff7 All tags' : eisenTagFilter.size === 1 ? `\ud83c\udff7 ${TAG_META[[...eisenTagFilter][0]]?.label || [...eisenTagFilter][0]}` : `\ud83c\udff7 ${eisenTagFilter.size} tags`;
    tagBtn.classList.toggle('active', eisenTagFilter.size > 0);
  }
  if (subBtn) {
    subBtn.textContent = eisenSubFilter.size === 0 ? '\u2691 All statuses' : eisenSubFilter.size === 1 ? `\u2691 ${[...eisenSubFilter][0] === 'none' ? 'Unassigned' : DEFAULT_SUB_LABELS[parseInt([...eisenSubFilter][0], 10)]}` : `\u2691 ${eisenSubFilter.size} statuses`;
    subBtn.classList.toggle('active', eisenSubFilter.size > 0);
  }
  clrBtn?.classList.toggle('visible', eisenFilterActive());
  const curP = getActiveEisenPreset();
  const hasFX = eisenTagFilter.size > 0 || eisenSubFilter.size > 0 || eisenShowCompleted || eisenJustStartMode;
  if (preBtn) {
    if (curP && hasFX) {
      preBtn.textContent = `\u2699 ${curP.name}`;
      preBtn.title = `Active Preset: ${curP.name} (Click to toggle/manage presets)`;
      preBtn.classList.add('active');
    } else {
      preBtn.textContent = '\u2699 Presets';
      preBtn.title = 'Presets (Click to select or manage presets)';
      preBtn.classList.remove('active');
    }
  }
  if (cmpBtn) {
    cmpBtn.classList.toggle('active', eisenShowCompleted);
    cmpBtn.textContent = eisenShowCompleted ? '\u2713 Completed' : '\u25cb Completed';
  }
  jsBtn?.classList.toggle('active', eisenJustStartMode);
}

function populateEisenFilters(data) {
  const all = [];
  QUADRANT_KEYS.forEach((k) => (data.quadrants[k]?.items || []).forEach((it) => {
    if (!it?.id || (!eisenShowCompleted && getSourceMeta(it).done)) return;
    all.push({
      tag: (it.tag && TAG_META[it.tag]) ? it.tag : DEFAULT_TAG,
      sub: (it.sub == null || it.sub === '') ? 'none' : String(it.sub)
    });
  }));

  const tagCounts = {}; let tagTotal = 0;
  all.forEach((it) => { if (!eisenSubFilter.size || eisenSubFilter.has(it.sub)) { tagCounts[it.tag] = (tagCounts[it.tag] || 0) + 1; tagTotal++; } });
  const tagMenu = document.getElementById('eisenTagFilterMenu');
  if (tagMenu) {
    tagMenu.innerHTML = `<label class="eisen-filter-menu-all"><input type="checkbox" data-filter-kind="tag" data-filter-value="__all__"${eisenTagFilter.size === 0 ? ' checked' : ''}> <em>All tags (${tagTotal})</em></label>`
      + EISEN_TAGS.map((t) => `<label><input type="checkbox" data-filter-kind="tag" data-filter-value="${t}"${eisenTagFilter.has(t) ? ' checked' : ''}> ${TAG_META[t].icon} ${escapeHtml(TAG_META[t].label)} (${tagCounts[t] || 0})</label>`).join('');
  }

  const subCounts = {}; let subTotal = 0;
  all.forEach((it) => { if (!eisenTagFilter.size || eisenTagFilter.has(it.tag)) { subCounts[it.sub] = (subCounts[it.sub] || 0) + 1; subTotal++; } });
  const refQ = (eisenView !== 'main' && data.quadrants[eisenView]) ? eisenView : 'do_now';
  const labels = data.quadrants[refQ]?.sub?.labels || DEFAULT_SUB_LABELS;
  const subMenu = document.getElementById('eisenSubFilterMenu');
  if (subMenu) {
    let h = `<label class="eisen-filter-menu-all"><input type="checkbox" data-filter-kind="sub" data-filter-value="__all__"${eisenSubFilter.size === 0 ? ' checked' : ''}> <em>All statuses (${subTotal})</em></label>`;
    for (let i = 0; i < 4; i++) h += `<label><input type="checkbox" data-filter-kind="sub" data-filter-value="${i}"${eisenSubFilter.has(String(i)) ? ' checked' : ''}> ${escapeHtml(labels[i] || DEFAULT_SUB_LABELS[i])} (${subCounts[String(i)] || 0})</label>`;
    h += `<label><input type="checkbox" data-filter-kind="sub" data-filter-value="none"${eisenSubFilter.has('none') ? ' checked' : ''}> \u2014 Unassigned \u2014 (${subCounts.none || 0})</label>`;
    subMenu.innerHTML = h;
  }
  updateEisenFilterUI();
}

function renderEisenPresetList() {
  const listEl = document.getElementById('eisenPresetList');
  if (!listEl) return;
  const presets = getStoredEisenPresets();
  const curP = getActiveEisenPreset();
  const hasFX = eisenTagFilter.size > 0 || eisenSubFilter.size > 0 || eisenShowCompleted || eisenJustStartMode;
  const activeId = (curP && hasFX) ? curP.id : null;
  listEl.innerHTML = presets.map((p) => {
    const isAct = p.id === activeId, isDef = !!p.isDefault;
    const desc = [
      p.tags?.length ? p.tags.map((t) => TAG_META[t]?.label || t).join(', ') : 'All tags',
      p.statuses?.length ? p.statuses.map((s) => s === 'none' ? 'Unassigned' : (DEFAULT_SUB_LABELS[parseInt(s, 10)] || s)).join(', ') : 'All statuses',
      p.completed ? '\u2713 Completed' : '', p.justStart ? '\u26a1 Just Start' : ''
    ].filter(Boolean).join(' \u00b7 ');
    return `<div class="eisen-preset-item ${isAct ? 'active' : ''}" data-preset-id="${p.id}" draggable="true"><span class="eisen-preset-drag-handle" title="Drag to reorder presets" aria-label="Drag to reorder presets">&#8942;&#8942;</span><div class="eisen-preset-left"><span class="eisen-preset-radio">${isAct ? '\u25cf' : '\u25cb'}</span><div class="eisen-preset-text"><span class="eisen-preset-name">${escapeHtml(p.name)}</span><span class="eisen-preset-desc" title="${escapeHtml(desc)}">${escapeHtml(desc)}</span></div></div><div class="eisen-preset-badges">${isDef ? '<span class="eisen-preset-default-badge" title="Default preset on matrix open">Default</span>' : ''}<button type="button" class="eisen-preset-star-btn ${isDef ? 'is-default' : ''}" data-star-id="${p.id}" title="${isDef ? 'Currently default on matrix open' : 'Set as default preset on open'}">${isDef ? '\u2605' : '\u2606'}</button><button type="button" class="eisen-preset-del-btn" data-del-id="${p.id}" title="Delete preset">&#10005;</button></div></div>`;
  }).join('');
}

export function clearAllEisenSelections() {
  state.selectedEisenIds.clear();
  state.selectedEisenSourceIds.clear();
  document.querySelectorAll('.eisen-chip.selected,.chip-select-box.selected').forEach((n) => n.classList.remove('selected'));
  renderEisenSelectionBar();
  renderEisenInboxBar();
}

function toggleEisenItemDone(kind, sourceId) {
  if (!eisenDateStr || !sourceId) return;
  pushUndo('Toggle done');
  const day = getData(eisenDateStr);
  const t = day?.tasks?.find((x) => x.id === sourceId);
  if (!t) return;
  t.status = t.status === 'done' ? 'todo' : 'done';
  saveData(eisenDateStr, day);
  resetEisenCaches();
  state.currentDataCache = null;
  renderEisen();
  emit('data:mutated', { source: 'eisen', dates: [eisenDateStr] });
  emit('cell:update', { dateStr: eisenDateStr, pop: true });
}

function cycleEisenTag(id, qk, dir) {
  if (!eisenDateStr || !qk) return;
  const data = getEisenData(eisenDateStr);
  const q = data.quadrants[qk];
  const it = q?.items.find((x) => x.id === id);
  if (!it) return;
  const cur = (it.tag && TAG_META[it.tag]) ? it.tag : DEFAULT_TAG;
  it.tag = EISEN_TAGS[(EISEN_TAGS.indexOf(cur) + (dir > 0 ? 1 : EISEN_TAGS.length - 1)) % EISEN_TAGS.length];
  saveEisenData(eisenDateStr, data);
  const meta = TAG_META[it.tag] || TAG_META[DEFAULT_TAG];
  document.querySelectorAll(`.eisen-chip[data-item-id="${id}"][data-origin="quadrant"][data-quad="${qk}"] .chip-tag`).forEach((tagEl) => {
    tagEl.setAttribute('data-tag', it.tag);
    tagEl.querySelector('.chip-tag-icon').textContent = meta.icon;
    tagEl.querySelector('.chip-tag-name').textContent = meta.label;
  });
  emit('cell:update', { dateStr: eisenDateStr });
  eisenTagEditingIds.add(id);
  clearTimeout(eisenSortTimeout);
  eisenSortTimeout = setTimeout(() => { eisenSortTimeout = null; eisenTagEditingIds.clear(); renderEisen(); }, 2500);
}

function buildEisenChip(item, origin, qk, ci) {
  const chip = document.createElement('div');
  chip.className = 'eisen-chip';
  chip.draggable = true;
  chip.dataset.itemId = item.id;
  chip.dataset.origin = origin;
  if (qk) chip.dataset.quad = qk;
  if (ci != null) chip.dataset.cell = String(ci);

  const sm = getSourceMeta(item);
  if (sm.done) chip.classList.add('chip-done');
  const title = resolveChipTitle(item);
  const isSel = origin === 'quadrant' ? state.selectedEisenIds.has(`${item.id}|${qk}`) : state.selectedEisenSourceIds.has(item.id);
  if (isSel) chip.classList.add('selected');

  const subTag = (origin === 'quadrant' && item.sub != null && eisenDateStr)
    ? `<span class="chip-sub">${escapeHtml(getEisenData(eisenDateStr).quadrants[qk]?.sub?.labels?.[item.sub] || '')}</span>` : '';
  const tk = (item.tag && TAG_META[item.tag]) ? item.tag : DEFAULT_TAG;
  const tagPill = origin === 'quadrant'
    ? `<span class="chip-tag" data-tag="${tk}"><button type="button" class="chip-tag-btn" data-tag-dir="-1" title="Previous">&#8249;</button><span class="chip-tag-label"><span class="chip-tag-icon">${TAG_META[tk].icon}</span><span class="chip-tag-name">${TAG_META[tk].label}</span></span><button type="button" class="chip-tag-btn" data-tag-dir="1" title="Next">&#8250;</button></span>` : '';
  const selAttr = origin === 'quadrant' ? `data-select-chip-id="${item.id}" data-select-chip-quad="${qk}"` : `data-select-inbox-id="${item.id}"`;
  const titleHTML = eisenJustStartMode
    ? `<textarea class="chip-title-input" rows="1" placeholder="${escapeHtml(title)}" data-just-start-id="${escapeHtml(item.id)}" spellcheck="false">${escapeHtml(getJustStartText(item.id))}</textarea>`
    : `<span class="chip-title" title="${escapeHtml(title)}">${escapeHtml(title)}</span>`;

  chip.innerHTML = `<div class="eisen-chip-main"><div class="chip-select-box${isSel ? ' selected' : ''}" ${selAttr}></div><button type="button" class="chip-done-box${sm.done ? ' checked' : ''}" title="${sm.done ? 'Mark as not done' : 'Mark as done'}" aria-label="Toggle complete" data-done-kind="${escapeHtml(item.kind || '')}" data-done-source="${escapeHtml(item.sourceId || '')}">${sm.done ? '&#10003;' : ''}</button><span class="chip-kind">\ud83d\udccb</span>${titleHTML}${origin === 'quadrant' ? '<button type="button" class="chip-remove" title="Remove">&#10005;</button>' : ''}</div>${(subTag || tagPill) ? `<div class="eisen-chip-tags">${subTag}${tagPill}</div>` : ''}`;

  chip.addEventListener('dragstart', (e) => {
    chip.classList.add('dragging');
    const payload = { item, origin, quadKey: qk || null, cellIdx: ci ?? null };
    eisenDragPayload = payload;
    try { e.dataTransfer.setData(MIME.EISEN, JSON.stringify(payload)); e.dataTransfer.setData('text/plain', item.title || ''); } catch {}
    e.dataTransfer.effectAllowed = 'move';
  });
  chip.addEventListener('dragend', () => { chip.classList.remove('dragging'); eisenDragPayload = null; });
  chip.querySelector('.chip-done-box')?.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); toggleEisenItemDone(item.kind, item.sourceId); });
  chip.querySelector('.chip-remove')?.addEventListener('click', (e) => {
    e.stopPropagation();
    pushUndo('Remove chip');
    const d = getEisenData(eisenDateStr);
    if (d.quadrants[qk]) d.quadrants[qk].items = d.quadrants[qk].items.filter((x) => x.id !== item.id);
    saveEisenData(eisenDateStr, d);
    state.selectedEisenIds.delete(`${item.id}|${qk}`);
    renderEisenSelectionBar();
    renderEisen();
    emit('cell:update', { dateStr: eisenDateStr });
  });
  chip.querySelector('.chip-select-box')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (origin === 'quadrant') {
      const k = `${item.id}|${qk}`;
      if (state.selectedEisenIds.has(k)) state.selectedEisenIds.delete(k); else state.selectedEisenIds.add(k);
      renderEisenSelectionBar();
    } else {
      if (state.selectedEisenSourceIds.has(item.id)) state.selectedEisenSourceIds.delete(item.id); else state.selectedEisenSourceIds.add(item.id);
      renderEisenInboxBar();
    }
    const on = origin === 'quadrant' ? state.selectedEisenIds.has(`${item.id}|${qk}`) : state.selectedEisenSourceIds.has(item.id);
    chip.classList.toggle('selected', on);
    chip.querySelector('.chip-select-box')?.classList.toggle('selected', on);
  });

  if (origin === 'quadrant') {
    chip.querySelector('[data-tag-dir="-1"]')?.addEventListener('click', (e) => { e.stopPropagation(); cycleEisenTag(item.id, qk, -1); });
    chip.querySelector('[data-tag-dir="1"]')?.addEventListener('click', (e) => { e.stopPropagation(); cycleEisenTag(item.id, qk, 1); });
    chip.querySelector('.chip-tag-label')?.addEventListener('click', (e) => { e.stopPropagation(); cycleEisenTag(item.id, qk, 1); });
  }

  const jsInput = chip.querySelector('.chip-title-input');
  if (jsInput) {
    jsInput.draggable = false;
    jsInput.addEventListener('mousedown', (e) => { e.stopPropagation(); chip.draggable = false; });
    jsInput.addEventListener('click', (e) => e.stopPropagation());
    jsInput.addEventListener('input', (e) => {
      e.stopPropagation();
      e.target.style.height = 'auto';
      e.target.style.height = `${Math.min(e.target.scrollHeight, 90)}px`;
      scheduleJustStartSave(item.id, e.target.value);
    });
    jsInput.addEventListener('blur', () => { chip.draggable = true; flushJustStartSave(); });
    jsInput.addEventListener('keydown', (e) => { if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); e.target.blur(); } });
  }

  chip.addEventListener('click', (e) => {
    if (e.target.closest('.chip-done-box,.chip-select-box,.chip-remove,.chip-tag,.chip-title-input')) return;
    if (origin === 'source') {
      e.stopPropagation();
      chip.querySelector('.chip-select-box')?.click();
    } else if (state.selectedEisenIds.size > 0) {
      e.stopPropagation();
      chip.querySelector('.chip-select-box')?.click();
    }
  });
  chip.addEventListener('dblclick', (e) => {
    if (e.target.closest('.chip-done-box,.chip-select-box,.chip-remove,.chip-tag,.chip-title-input')) return;
    e.stopPropagation(); e.preventDefault();
    openEisenItemPopup(item);
  });
  return chip;
}

function openEisenItemPopup(item) {
  const ov = document.getElementById('eisenItemPopupOverlay');
  const titleEl = document.getElementById('eisenItemPopupTitle');
  const bodyEl = document.getElementById('eisenItemPopupBody');
  if (!ov || !titleEl || !bodyEl) return;

  if (item.kind === 'learning') {
    const f = findLearningById(item.sourceId), l = f?.learning;
    titleEl.textContent = l?.title || item.title || 'Learning';
    if (!l) {
      bodyEl.innerHTML = `<div class="eisen-item-popup-text">${escapeHtml(item.detail || '(this learning could not be found)')}</div>`;
    } else {
      const st = srsStatus(l);
      let meta = `<span class="eisen-item-popup-kind">${getTypeIcon(l.type)} ${escapeHtml(l.type || 'text')}</span>`;
      meta += `<span class="srs-badge srs-${st.status}">${st.label}</span>`;
      if (l.deck && String(l.deck).trim()) meta += `<span class="deck-badge">\ud83d\udcda ${escapeHtml(l.deck)}</span>`;
      if (l.completed) meta += '<span class="eisen-item-popup-kind">\u2713 Done</span>';
      if (f?.dateStr) meta += `<span class="eisen-item-popup-kind">\ud83d\udcc5 ${escapeHtml(getShortDate(f.dateStr))}</span>`;
      let content = '';
      if (l.type === 'file') {
        const fp = l.filePath || l.content || '';
        content = `<div class="eisen-item-popup-file"><span class="eisen-item-popup-file-path">\ud83d\udcc1 ${escapeHtml(fp || '(no path)')}</span><button type="button" class="file-path-copy" data-copy-path="${escapeHtml(fp)}" title="Copy path">\ud83d\udccb</button></div>`;
      } else if (l.type === 'youtube' || l.type === 'link') {
        const url = l.content || l.url || '';
        content = `<a class="eisen-item-popup-link" href="${escapeHtml(url)}" target="_blank" rel="noopener">\ud83d\udd17 ${escapeHtml(url || '(no url)')}</a>`;
      } else {
        content = `<div class="eisen-item-popup-text">${renderMarkdown(l.content || '(no content)')}</div>`;
      }
      bodyEl.innerHTML = `<div class="eisen-item-popup-meta">${meta}</div>${content}`;
    }
  } else {
    const f = findTaskByIdGlobal(item.sourceId), t = f?.task;
    if (!t) {
      titleEl.textContent = firstLineOf(item.title) || '(untitled task)';
      bodyEl.innerHTML = `<div class="eisen-item-popup-text">${escapeHtml(item.detail || '(this task could not be found)')}</div>`;
    } else {
      const raw = String(t.text || '');
      titleEl.textContent = firstLineOf(raw) || '(untitled task)';
      const pri = t.priority || 'medium';
      const em = (t.estimatedMinutes === null || t.estimatedMinutes === undefined || t.estimatedMinutes === '') ? null : t.estimatedMinutes;
      let meta = `<span class="task-meta-pill pri-${pri}">${pri}</span>`;
      meta += `<span class="eisen-item-popup-kind">${t.status === 'done' ? '\u2611 Done' : '\u2610 Todo'}</span>`;
      if (t.votes > 0) meta += `<span class="task-meta-pill" title="Votes">\u25b2 ${t.votes}</span>`;
      if (em !== null) meta += `<span class="task-meta-pill" title="Estimated minutes">\u23f1 ${em}m</span>`;
      if (f?.dateStr) meta += `<span class="eisen-item-popup-kind">\ud83d\udcc5 ${escapeHtml(getShortDate(f.dateStr))}</span>`;
      const files = t.attachments?.length ? `<div class="eisen-item-popup-files">${t.attachments.map((p) => `<div class="file-path-chip"><span>${escapeHtml(p)}</span><button type="button" class="file-path-copy" data-copy-path="${escapeHtml(p)}" title="Copy path">\ud83d\udccb</button></div>`).join('')}</div>` : '';
      bodyEl.innerHTML = `<div class="eisen-item-popup-meta">${meta}</div><div class="eisen-item-popup-text">${renderMarkdown(raw)}</div>${files}`;
    }
  }
  ov.classList.add('active');
}

function setupDropZone(zoneEl, tq, tc) {
  zoneEl.ondragover = (e) => {
    if (!eisenDragPayload && !e.dataTransfer?.types?.includes(MIME.EISEN)) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move'; zoneEl.classList.add('drop-target');
  };
  zoneEl.ondragleave = (e) => { if (!e.relatedTarget || !zoneEl.contains(e.relatedTarget)) zoneEl.classList.remove('drop-target'); };
  zoneEl.ondrop = (e) => {
    zoneEl.classList.remove('drop-target');
    let payload = eisenDragPayload;
    if (!payload) try { payload = JSON.parse(e.dataTransfer.getData(MIME.EISEN)); } catch {}
    if (!payload?.item || !eisenDateStr) return;
    if (payload.item.kind === 'learning' || String(payload.item.id).startsWith('learn_')) return;
    e.preventDefault(); e.stopPropagation();
    pushUndo('Move chip');
    const data = getEisenData(eisenDateStr), item = payload.item;
    if (payload.quadKey && data.quadrants[payload.quadKey]) {
      data.quadrants[payload.quadKey].items = data.quadrants[payload.quadKey].items.filter((x) => x.id !== item.id);
      state.selectedEisenIds.delete(`${item.id}|${payload.quadKey}`);
    }
    if (tq && data.quadrants[tq]) {
      const q = data.quadrants[tq];
      const newSub = tc == null ? (eisenSubFilter.size === 1 ? ([...eisenSubFilter][0] === 'none' ? null : parseInt([...eisenSubFilter][0], 10)) : null) : tc;
      const newTag = eisenTagFilter.size === 1 ? [...eisenTagFilter][0] : ((item.tag && TAG_META[item.tag]) ? item.tag : DEFAULT_TAG);
      const ex = q.items.find((x) => x.id === item.id);
      if (ex) { ex.sub = newSub; if (eisenTagFilter.size === 1) ex.tag = newTag; }
      else q.items.push({ id: item.id, kind: item.kind, sourceId: item.sourceId, title: firstLineOf(item.title).slice(0, 90) || '(untitled task)', detail: item.detail || '', priority: item.priority || 'medium', type: item.type || null, tag: newTag, sub: newSub });
    }
    saveEisenData(eisenDateStr, data);
    eisenDragPayload = null;
    renderEisen();
    emit('cell:update', { dateStr: eisenDateStr });
  };
}

export function renderEisenInboxBar() {
  const bar = document.getElementById('eisenInboxBar');
  if (!bar) return;
  const n = state.selectedEisenSourceIds.size;
  if (!n) { bar.classList.remove('visible'); bar.innerHTML = ''; return; }
  bar.classList.add('visible');
  const tpl = getEisenLabelTemplate();
  bar.innerHTML = `<div class="eisen-inbox-bar-title">\ud83d\udce5 ${n} selected \u2192 move to</div><div class="eisen-inbox-bar-quads">${QUADRANT_KEYS.map((k) => `<button type="button" class="eisen-inbox-quad-btn" data-inbox-quad="${k}">${escapeHtml(tpl.quadrants[k].label)}</button>`).join('')}</div><button type="button" class="eisen-inbox-clear" data-inbox-clear="1">&#10005; Clear selection</button>`;
}

export function renderEisenSelectionBar() {
  const bar = document.getElementById('eisenSelectionBar');
  if (!bar) return;
  const n = state.selectedEisenIds.size;
  if (!n) { bar.classList.remove('visible'); bar.innerHTML = ''; return; }
  bar.classList.add('visible');
  const tpl = getEisenLabelTemplate();
  const refQ = (eisenView !== 'main' && eisenDataCurrent?.quadrants?.[eisenView]) ? eisenView : 'do_now';
  const labels = eisenDataCurrent?.quadrants?.[refQ]?.sub?.labels || DEFAULT_SUB_LABELS;
  bar.innerHTML = `
    <span class="eisen-selection-count">&#9745; ${n} item${n === 1 ? '' : 's'} selected</span>
    <button type="button" class="eisen-sel-btn" data-esel="select-all">&#9745; Select All</button>
    <button type="button" class="eisen-sel-btn success" data-esel="done">&#10003; Done</button>
    <button type="button" class="eisen-sel-btn" data-esel="todo">&#9675; Todo</button>
    <select class="eisen-sel-select" data-esel-select="tag"><option value="">\ud83c\udff7 Set tag\u2026</option>${EISEN_TAGS.map((t) => `<option value="${t}">${TAG_META[t].icon} ${escapeHtml(TAG_META[t].label)}</option>`).join('')}</select>
    <select class="eisen-sel-select" data-esel-select="sub"><option value="">\ud83d\udccc Set status\u2026</option>${[0, 1, 2, 3].map((i) => `<option value="${i}">${escapeHtml(labels[i] || DEFAULT_SUB_LABELS[i])}</option>`).join('')}<option value="none">\u2014 Unassigned \u2014</option></select>
    <select class="eisen-sel-select" data-esel-select="quad"><option value="">\ud83e\udde9 Move to quadrant\u2026</option>${QUADRANT_KEYS.map((k) => `<option value="${k}">${escapeHtml(tpl.quadrants[k].label)}</option>`).join('')}</select>
    <button type="button" class="eisen-sel-btn" data-esel="move-date">&#128197; Move to date\u2026</button>
    <button type="button" class="eisen-sel-btn danger" data-esel="remove">&#128465; Remove</button>
    <button type="button" class="eisen-sel-btn" data-esel="clear">&#10005; Clear</button>`;
}

function wireInlineEditableLabel(labelEl, onCommit, fallbackFn) {
  labelEl?.addEventListener('click', (e) => {
    if (labelEl.isContentEditable) return;
    e.stopPropagation(); labelEl.contentEditable = 'true'; labelEl.focus();
    const r = document.createRange(); r.selectNodeContents(labelEl);
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  });
  labelEl?.addEventListener('blur', () => {
    if (!labelEl.isContentEditable) return;
    labelEl.contentEditable = 'false';
    onCommit(labelEl.textContent);
    clearTimeout(eisenSortTimeout);
    resetEisenCaches(); renderEisen();
    if (eisenDateStr) emit('cell:update', { dateStr: eisenDateStr });
  });
  labelEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); labelEl.blur(); }
    if (e.key === 'Escape') { e.preventDefault(); labelEl.textContent = fallbackFn(); labelEl.blur(); }
  });
}

export function renderEisen() {
  renderEisenSelectionBar();
  renderEisenInboxBar();
  if (!eisenDateStr) return;
  resetEisenCaches();
  const data = getEisenData(eisenDateStr);
  eisenDataCurrent = data;
  populateEisenFilters(data);

  const srcList = document.getElementById('eisenSourceList');
  const grid = document.getElementById('eisenGrid');
  const backBtn = document.getElementById('eisenBack');
  const titleEl = document.getElementById('eisenTitle');
  const sideTitle = document.getElementById('eisenSidebarTitle');
  if (!srcList || !grid) return;

  if (eisenView === 'main') {
    if (backBtn) backBtn.style.display = 'none';
    if (titleEl) titleEl.textContent = `\ud83e\udde9 Eisenhower Matrix \u00b7 ${getShortDate(eisenDateStr)}`;
    if (sideTitle) sideTitle.textContent = '\ud83d\udce5 Inbox';

    const used = new Set(); QUADRANT_KEYS.forEach((k) => data.quadrants[k].items.forEach((it) => used.add(it.id)));
    const avail = getEisenSourceItems(eisenDateStr).filter((it) => !used.has(it.id) && eisenItemMatches(it, false));
    srcList.innerHTML = '';
    if (!avail.length) srcList.innerHTML = `<div class="eisen-empty">${eisenFilterActive() ? 'No unplaced items match the current filter.' : 'All items have been placed.'}</div>`;
    else avail.forEach((it) => srcList.appendChild(buildEisenChip(it, 'source', null, null)));
    setupDropZone(srcList, null, null);

    grid.innerHTML = '';
    QUADRANT_KEYS.forEach((k) => {
      const q = data.quadrants[k], base = q.items.filter((it) => eisenItemMatches(it, false)), vis = base.filter((it) => eisenItemMatches(it));
      const quad = document.createElement('div');
      quad.className = 'eisen-quadrant'; quad.dataset.quad = k;
      const cntTxt = (eisenFilterActive() && vis.length !== base.length) ? `${vis.length}/${base.length}` : String(vis.length);
      quad.innerHTML = `<div class="eisen-quadrant-header"><span class="eisen-quadrant-label" data-quad="${k}">${escapeHtml(q.label)}</span><span class="eisen-quadrant-count">${cntTxt}</span><button type="button" class="eisen-expand-btn" data-quad="${k}" title="Open sub-matrix">&#10530;</button></div><div class="eisen-quadrant-body" data-quad="${k}"></div>`;
      const body = quad.querySelector('.eisen-quadrant-body');
      if (!vis.length) body.innerHTML = `<div class="eisen-empty">${eisenFilterActive() && base.length ? 'No items match filter' : 'Drop tasks here \u2014 double-click to open sub-matrix'}</div>`;
      else sortEisenItems(vis).forEach((it) => body.appendChild(buildEisenChip(it, 'quadrant', k, it.sub)));

      wireInlineEditableLabel(quad.querySelector('.eisen-quadrant-label'), (txt) => {
        const t = getEisenLabelTemplate();
        t.quadrants[k].label = txt?.trim() || DEFAULT_QUAD_LABELS[k];
        saveEisenLabelTemplate(t);
      }, () => getEisenLabelTemplate().quadrants[k].label);

      quad.addEventListener('dblclick', (e) => { if (!e.target.closest('.eisen-quadrant-label,button,.eisen-chip')) { eisenView = k; renderEisen(); } });
      quad.querySelector('.eisen-expand-btn')?.addEventListener('click', (e) => { e.stopPropagation(); eisenView = k; renderEisen(); });
      setupDropZone(body, k, null);
      grid.appendChild(quad);
    });
  } else {
    const q = data.quadrants[eisenView];
    if (!q) { eisenView = 'main'; return renderEisen(); }
    if (backBtn) backBtn.style.display = 'flex';
    if (titleEl) titleEl.textContent = `\ud83e\udde9 ${q.label} \u00b7 ${getShortDate(eisenDateStr)}`;
    if (sideTitle) sideTitle.textContent = `Unassigned in "${q.label}"`;

    const un = q.items.filter((it) => it.sub == null && eisenItemMatches(it, false));
    srcList.innerHTML = '';
    if (!un.length) srcList.innerHTML = `<div class="eisen-empty">${eisenFilterActive() ? 'No items match the current filter.' : 'All items assigned.'}</div>`;
    else un.forEach((it) => srcList.appendChild(buildEisenChip(it, 'quadrant', eisenView, null)));
    setupDropZone(srcList, eisenView, null);

    grid.innerHTML = '';
    [0, 1, 3, 2].forEach((ci) => {
      const all = q.items.filter((it) => it.sub === ci && eisenItemMatches(it, false));
      const vis = all.filter((it) => eisenItemMatches(it));
      const cell = document.createElement('div');
      cell.className = 'eisen-quadrant'; cell.dataset.quad = eisenView; cell.dataset.cell = String(ci);
      const label = q.sub.labels[ci] || DEFAULT_SUB_LABELS[ci];
      cell.innerHTML = `<div class="eisen-quadrant-header"><span class="eisen-quadrant-label eisen-sub-label" data-cell="${ci}">${escapeHtml(label)}</span><span class="eisen-quadrant-count">${eisenFilterActive() && vis.length !== all.length ? `${vis.length}/${all.length}` : vis.length}</span></div><div class="eisen-quadrant-body" data-cell="${ci}"></div>`;
      const body = cell.querySelector('.eisen-quadrant-body');
      if (!vis.length) body.innerHTML = `<div class="eisen-empty">${eisenFilterActive() && all.length ? 'No items match filter' : 'Drop here'}</div>`;
      else sortEisenItems(vis).forEach((it) => body.appendChild(buildEisenChip(it, 'quadrant', eisenView, ci)));

      wireInlineEditableLabel(cell.querySelector('.eisen-sub-label'), (txt) => {
        const t = getEisenLabelTemplate();
        t.quadrants[eisenView].subLabels[ci] = txt?.trim() || DEFAULT_SUB_LABELS[ci];
        saveEisenLabelTemplate(t);
      }, () => getEisenLabelTemplate().quadrants[eisenView].subLabels[ci]);
      setupDropZone(body, eisenView, ci);
      grid.appendChild(cell);
    });
  }

  if (eisenJustStartMode) {
    document.querySelectorAll('.eisen-chip .chip-title-input').forEach((ta) => {
      ta.style.height = 'auto';
      ta.style.height = `${Math.min(ta.scrollHeight, 90)}px`;
    });
  }
}

export function openEisenModal(ds) {
  clearTimeout(eisenSortTimeout); eisenSortTimeout = null; eisenTagEditingIds.clear();
  eisenDateStr = ds; eisenView = 'main'; eisenDragPayload = null;
  state.selectedEisenIds.clear(); state.selectedEisenSourceIds.clear();
  resetEisenCaches();
  const presets = getStoredEisenPresets();
  const def = presets.find((p) => p.isDefault) || presets[0];
  if (def) {
    activeEisenPresetId = def.id;
    eisenTagFilter = new Set(def.tags || []);
    eisenSubFilter = new Set(def.statuses || []);
    eisenShowCompleted = !!def.completed;
    eisenJustStartMode = !!def.justStart;
  }
  const modal = document.getElementById('eisenModal');
  if (modal) { modal.style.left = ''; modal.style.top = ''; modal.style.transform = ''; }
  ModalStack.open('eisenOverlay', () => {
    flushJustStartSave();
    clearTimeout(eisenSortTimeout); eisenSortTimeout = null; eisenTagEditingIds.clear();
    document.getElementById('eisenItemPopupOverlay')?.classList.remove('active');
    const dsClosed = eisenDateStr;
    eisenDateStr = null; eisenView = 'main'; eisenDataCurrent = null;
    state.selectedEisenIds.clear(); state.selectedEisenSourceIds.clear();
    resetEisenCaches();
    renderEisenSelectionBar(); renderEisenInboxBar();
    if (dsClosed) emit('cell:update', { dateStr: dsClosed });
  });
  renderEisen();
}

export function closeEisenModal() { ModalStack.close('eisenOverlay'); }

export function openEisenMoveDateModal() {
  const total = state.selectedEisenIds.size + state.selectedEisenSourceIds.size;
  if (!total) { showToast('\u26a0\ufe0f No items selected to move'); return; }
  const baseDate = eisenDateStr || state.selectedDateStr || getTodayStr();
  const input = document.getElementById('eisenMoveDateInput');
  const summary = document.getElementById('eisenMoveSummary');
  if (input) input.value = addDaysToDateStr(baseDate, 1);
  if (summary) summary.textContent = `Moving ${total} item${total === 1 ? '' : 's'} from ${getShortDate(baseDate)}`;
  ModalStack.open('eisenMoveDateOverlay', closeEisenMoveDateModal);
  setTimeout(() => input?.focus(), 50);
}

export function closeEisenMoveDateModal() { ModalStack.close('eisenMoveDateOverlay'); }

function executeEisenMoveToDate(target, keepQuad) {
  if (!target || !/^\d{4}-\d{2}-\d{2}$/.test(target)) { alert('Please select a valid date in YYYY-MM-DD format.'); return; }
  if (target === eisenDateStr) { alert(`Items are already scheduled for ${getShortDate(target)}.`); return; }
  pushUndo(`Move items to ${getShortDate(target)}`);

  const fromDate = eisenDateStr;
  const srcEisen = getEisenData(fromDate), dstEisen = keepQuad ? getEisenData(target) : null;
  const fromData = getData(fromDate) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
  const toData = getData(target) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
  fromData.tasks = fromData.tasks || []; toData.tasks = toData.tasks || [];

  const seenT = new Set(), seenL = new Set(); let moved = 0;
  const moveItemRecord = (it, qk) => {
    if (it.kind === 'task') {
      const rawId = it.sourceId || it.id.replace(/^task_/, '');
      if (!seenT.has(rawId)) {
        seenT.add(rawId);
        const idx = fromData.tasks.findIndex((t) => t.id === rawId || t.id === it.id);
        let task = idx !== -1 ? fromData.tasks.splice(idx, 1)[0] : findTaskByIdGlobal(rawId)?.task;
        if (task) {
          task.dateStr = target; task.updatedAt = Date.now(); task.movedAt = Date.now();
          recordTaskLocation(task.id, target, Date.now());
          toData.tasks = [...toData.tasks.filter((t) => t.id !== task.id), task];
          moved++;
        }
      }
      if (keepQuad && dstEisen?.quadrants[qk]) {
        dstEisen.quadrants[qk].items = [...dstEisen.quadrants[qk].items.filter((x) => x.id !== it.id), { ...it }];
      }
    } else if (it.kind === 'learning') {
      const lid = it.sourceId || it.id.replace(/^learn_/, '');
      if (!seenL.has(lid)) { seenL.add(lid); moveLearningBetweenDates(lid, target, { silent: true }); moved++; }
    }
  };

  Array.from(state.selectedEisenIds).forEach((k) => {
    const i = k.lastIndexOf('|'), id = k.slice(0, i), qk = k.slice(i + 1);
    const q = srcEisen.quadrants[qk], it = q?.items.find((x) => x.id === id);
    if (it) { moveItemRecord(it, qk); q.items = q.items.filter((x) => x.id !== id); }
  });
  const srcById = new Map(getEisenSourceItems(fromDate).map((x) => [x.id, x]));
  Array.from(state.selectedEisenSourceIds).forEach((id) => { const it = srcById.get(id); if (it) moveItemRecord(it, null); });

  saveData(fromDate, fromData); saveData(target, toData);
  saveEisenData(fromDate, srcEisen); if (keepQuad && dstEisen) saveEisenData(target, dstEisen);
  clearAllEisenSelections(); clearLearningSelections(); resetEisenCaches(); state.currentDataCache = null;
  seenT.forEach((id) => pruneEisenItemGlobal('task', id, target));
  seenL.forEach((id) => pruneEisenItemGlobal('learning', id, target));
  closeEisenMoveDateModal();
  renderEisen();
  emit('data:mutated', { source: 'eisen', dates: [fromDate, target] });
  emit('cell:update', { dateStr: fromDate, pop: true });
  emit('cell:update', { dateStr: target, pop: true });
  showToast(`\ud83d\udcc5 Moved ${moved} item(s) to ${getShortDate(target)}`);
}

async function copyEisenPng() {
  if (!eisenDateStr) return;
  const modal = document.getElementById('eisenModal');
  const btn = document.getElementById('eisenCopyPng');
  if (!modal) return;
  const old = btn?.textContent || '';
  if (btn) { btn.textContent = '\u2026'; btn.disabled = true; }
  try {
    await exportElementPng(modal, `eisenhower-matrix-${eisenDateStr}.png`, {
      scale: 3, width: 1440,
      clonePrepare(clone) {
        clone.removeAttribute('id');
        clone.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
        Object.assign(clone.style, { position: 'static', width: '100%', height: 'auto', maxHeight: 'none', overflow: 'visible', boxShadow: 'none', borderRadius: '0' });
        clone.querySelectorAll('.eisen-quadrant-body,.eisen-source-list').forEach((x) => Object.assign(x.style, { overflow: 'visible', maxHeight: 'none', height: 'auto' }));
        clone.querySelectorAll('.eisen-quadrant').forEach((x) => { x.style.minHeight = '160px'; });
        clone.querySelectorAll('.chip-remove,.chip-tag-btn,.chip-select-box,.chip-done-box,.eisen-expand-btn,.eisen-copy-png,.eisen-close,.eisen-selection-bar,.eisen-item-popup-overlay,.eisen-filter-menu,.eisen-presets-menu').forEach((x) => { x.style.display = 'none'; });
        clone.querySelectorAll('.eisen-quadrant-label').forEach((x) => { x.style.cursor = 'default'; });
        clone.querySelectorAll('.chip-title-input').forEach((x) => Object.assign(x.style, { overflow: 'hidden', resize: 'none', cursor: 'default' }));
      }
    });
  } catch { alert('Failed to export the matrix image.'); }
  finally { if (btn) { btn.textContent = old; btn.disabled = false; } }
}

export function initEisenhower() {
  const ov = document.getElementById('eisenOverlay');
  const modal = document.getElementById('eisenModal');
  const hdr = document.getElementById('eisenHeader');

  document.getElementById('eisenClose')?.addEventListener('click', closeEisenModal);
  ov?.addEventListener('click', (e) => { if (e.target === ov) closeEisenModal(); });
  document.getElementById('eisenBack')?.addEventListener('click', () => { clearTimeout(eisenSortTimeout); eisenTagEditingIds.clear(); eisenView = 'main'; renderEisen(); });
  document.getElementById('eisenCopyPng')?.addEventListener('click', copyEisenPng);
  document.getElementById('eisenItemPopupClose')?.addEventListener('click', () => document.getElementById('eisenItemPopupOverlay')?.classList.remove('active'));
  document.getElementById('eisenItemPopupOverlay')?.addEventListener('click', (e) => { if (e.target.id === 'eisenItemPopupOverlay') e.currentTarget.classList.remove('active'); });
  document.getElementById('eisenItemPopupBody')?.addEventListener('click', (e) => {
    const cp = e.target.closest('[data-copy-path]'); if (cp) copyToClipboard(cp.dataset.copyPath || '');
  });

  if (hdr && modal) {
    hdr.addEventListener('mousedown', (e) => {
      if (e.target.closest('button,select,input,textarea,.eisen-filters,.eisen-filter-menu,.eisen-filter-group,.eisen-presets-menu')) return;
      const r = modal.getBoundingClientRect();
      modal.style.transform = 'none'; modal.style.left = `${r.left}px`; modal.style.top = `${r.top}px`;
      const sx = e.clientX, sy = e.clientY, sl = r.left, st = r.top;
      const mm = (ev) => {
        modal.style.left = `${Math.max(-modal.offsetWidth + 100, Math.min(window.innerWidth - 100, sl + ev.clientX - sx))}px`;
        modal.style.top = `${Math.max(0, Math.min(window.innerHeight - 40, st + ev.clientY - sy))}px`;
      };
      const mu = () => { document.removeEventListener('mousemove', mm); document.removeEventListener('mouseup', mu); };
      e.preventDefault(); document.addEventListener('mousemove', mm); document.addEventListener('mouseup', mu);
    });
  }

  document.getElementById('eisenInboxBar')?.addEventListener('click', (e) => {
    const qb = e.target.closest('[data-inbox-quad]');
    if (qb) {
      e.stopPropagation();
      const qk = qb.dataset.inboxQuad, ids = Array.from(state.selectedEisenSourceIds);
      if (!ids.length || !eisenDateStr) return;
      pushUndo(`Move to ${qk}`);
      const d = getEisenData(eisenDateStr), q = d.quadrants[qk], byId = new Map(getEisenSourceItems(eisenDateStr).map((x) => [x.id, x]));
      const newSub = eisenSubFilter.size === 1 ? ([...eisenSubFilter][0] === 'none' ? null : parseInt([...eisenSubFilter][0], 10)) : null;
      const newTag = eisenTagFilter.size === 1 ? [...eisenTagFilter][0] : DEFAULT_TAG;
      ids.forEach((id) => {
        const it = byId.get(id); if (!it) return;
        const ex = q.items.find((x) => x.id === id);
        if (ex) { ex.sub = newSub; ex.tag = newTag; }
        else q.items.push({ id: it.id, kind: it.kind, sourceId: it.sourceId, title: firstLineOf(it.title).slice(0, 90) || '(untitled task)', detail: it.detail || '', priority: it.priority || 'medium', type: null, tag: newTag, sub: newSub });
      });
      saveEisenData(eisenDateStr, d); state.selectedEisenSourceIds.clear(); renderEisen(); emit('cell:update', { dateStr: eisenDateStr });
      return;
    }
    if (e.target.closest('[data-inbox-clear]')) { state.selectedEisenSourceIds.clear(); renderEisen(); }
  });

  const selBar = document.getElementById('eisenSelectionBar');
  selBar?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-esel]'); if (!btn) return;
    const act = btn.dataset.esel;
    if (act === 'select-all') {
      const chips = document.querySelectorAll('.eisen-chip:not(.chip-done) .chip-select-box[data-select-chip-id]');
      const allSel = chips.length > 0 && state.selectedEisenIds.size >= chips.length;
      state.selectedEisenIds.clear();
      if (!allSel) chips.forEach((sb) => state.selectedEisenIds.add(`${sb.dataset.selectChipId}|${sb.dataset.selectChipQuad}`));
      renderEisen(); return;
    }
    if (act === 'clear') { clearAllEisenSelections(); return; }
    if (act === 'move-date') { openEisenMoveDateModal(); return; }
    if (!eisenDateStr) return;
    const entries = Array.from(state.selectedEisenIds).map((k) => { const i = k.lastIndexOf('|'); return { id: k.slice(0, i), quadKey: k.slice(i + 1) }; });
    if (act === 'remove') {
      if (!confirm(`Remove ${entries.length} item(s) from the matrix?`)) return;
      pushUndo('Remove from matrix');
      const d = getEisenData(eisenDateStr);
      entries.forEach(({ id, quadKey }) => { if (d.quadrants[quadKey]) d.quadrants[quadKey].items = d.quadrants[quadKey].items.filter((it) => it.id !== id); });
      saveEisenData(eisenDateStr, d); state.selectedEisenIds.clear(); renderEisen(); emit('cell:update', { dateStr: eisenDateStr });
    } else if (act === 'done' || act === 'todo') {
      const wantDone = act === 'done'; pushUndo(wantDone ? 'Batch done' : 'Batch todo');
      const d = getEisenData(eisenDateStr), day = getData(eisenDateStr);
      entries.forEach(({ id, quadKey }) => {
        const it = d.quadrants[quadKey]?.items.find((x) => x.id === id);
        const t = it && day?.tasks?.find((x) => x.id === it.sourceId);
        if (t) t.status = wantDone ? 'done' : 'todo';
      });
      if (day) saveData(eisenDateStr, day);
      state.selectedEisenIds.clear(); state.currentDataCache = null; renderEisen();
      emit('data:mutated', { source: 'eisen', dates: [eisenDateStr] }); emit('cell:update', { dateStr: eisenDateStr });
    }
  });
  selBar?.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-esel-select]'); if (!sel?.value || !eisenDateStr) return;
    const kind = sel.dataset.eselSelect, val = sel.value;
    const entries = Array.from(state.selectedEisenIds).map((k) => { const i = k.lastIndexOf('|'); return { id: k.slice(0, i), quadKey: k.slice(i + 1) }; });
    pushUndo(`Batch ${kind}`);
    const d = getEisenData(eisenDateStr);
    if (kind === 'tag' || kind === 'sub') {
      const newVal = kind === 'sub' ? (val === 'none' ? null : parseInt(val, 10)) : val;
      entries.forEach(({ id, quadKey }) => { const it = d.quadrants[quadKey]?.items.find((x) => x.id === id); if (it) it[kind] = newVal; });
    } else if (kind === 'quad' && QUADRANT_KEYS.includes(val)) {
      entries.forEach(({ id, quadKey }) => {
        if (quadKey === val) return;
        const srcQ = d.quadrants[quadKey], it = srcQ?.items.find((x) => x.id === id); if (!it) return;
        srcQ.items = srcQ.items.filter((x) => x.id !== id);
        if (!d.quadrants[val].items.some((x) => x.id === id)) d.quadrants[val].items.push({ ...it });
      });
      state.selectedEisenIds.clear();
    }
    saveEisenData(eisenDateStr, d); renderEisen(); emit('cell:update', { dateStr: eisenDateStr });
  });

  const tagMenu = document.getElementById('eisenTagFilterMenu');
  const subMenu = document.getElementById('eisenSubFilterMenu');
  const preMenu = document.getElementById('eisenPresetsMenu');
  document.getElementById('eisenTagFilterBtn')?.addEventListener('click', (e) => { e.stopPropagation(); const open = !tagMenu.hidden; tagMenu.hidden = open; if (subMenu) subMenu.hidden = true; if (preMenu) preMenu.hidden = true; });
  document.getElementById('eisenSubFilterBtn')?.addEventListener('click', (e) => { e.stopPropagation(); const open = !subMenu.hidden; subMenu.hidden = open; if (tagMenu) tagMenu.hidden = true; if (preMenu) preMenu.hidden = true; });
  const wireFilterCheckboxes = (menuEl, setObj) => {
    menuEl?.addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-filter-value]'); if (!cb) return;
      if (cb.dataset.filterValue === '__all__') { if (cb.checked) setObj.clear(); }
      else { if (cb.checked) setObj.add(cb.dataset.filterValue); else setObj.delete(cb.dataset.filterValue); }
      renderEisen();
    });
  };
  wireFilterCheckboxes(tagMenu, eisenTagFilter);
  wireFilterCheckboxes(subMenu, eisenSubFilter);

  document.getElementById('eisenCompletedToggle')?.addEventListener('click', (e) => { e.stopPropagation(); eisenShowCompleted = !eisenShowCompleted; renderEisen(); });
  document.getElementById('eisenJustStartToggle')?.addEventListener('click', (e) => { e.stopPropagation(); flushJustStartSave(); eisenJustStartMode = !eisenJustStartMode; renderEisen(); });
  document.getElementById('eisenFilterClear')?.addEventListener('click', (e) => { e.stopPropagation(); flushJustStartSave(); eisenTagFilter.clear(); eisenSubFilter.clear(); eisenShowCompleted = false; eisenJustStartMode = false; activeEisenPresetId = null; renderEisen(); });
  document.getElementById('btnPresetCycle')?.addEventListener('click', (e) => {
    e.stopPropagation(); flushJustStartSave();
    const ps = getStoredEisenPresets();
    if (ps.length) applyEisenPreset(ps[(ps.findIndex((p) => p.id === activeEisenPresetId) + 1) % ps.length]);
  });
  document.getElementById('eisenDefaultsToggle')?.addEventListener('click', (e) => {
    e.stopPropagation(); flushJustStartSave();
    preMenu.hidden = !preMenu.hidden;
    if (!preMenu.hidden) {
      renderEisenPresetList();
      document.getElementById('eisenPresetSaveForm').style.display = 'none';
      document.getElementById('btnPresetSaveTrigger').style.display = 'block';
    }
  });
  document.getElementById('btnPresetSaveTrigger')?.addEventListener('click', (e) => {
    e.stopPropagation(); e.currentTarget.style.display = 'none';
    const form = document.getElementById('eisenPresetSaveForm');
    if (form) form.style.display = 'flex';
    const nameIn = document.getElementById('eisenPresetNameInput');
    if (nameIn) { nameIn.value = ''; nameIn.focus(); }
    const defChk = document.getElementById('eisenPresetMakeDefault');
    if (defChk) defChk.checked = false;
  });
  document.getElementById('btnPresetSaveCancel')?.addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('eisenPresetSaveForm').style.display = 'none';
    document.getElementById('btnPresetSaveTrigger').style.display = 'block';
  });
  document.getElementById('btnPresetSaveSubmit')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const name = document.getElementById('eisenPresetNameInput')?.value?.trim();
    if (!name) { alert('Please enter a preset name'); return; }
    const isDef = !!document.getElementById('eisenPresetMakeDefault')?.checked;
    const ps = getStoredEisenPresets();
    if (isDef) ps.forEach((p) => { p.isDefault = false; });
    const np = { id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, name, tags: Array.from(eisenTagFilter), statuses: Array.from(eisenSubFilter), completed: eisenShowCompleted, justStart: eisenJustStartMode, isDefault: isDef, isBuiltin: false };
    ps.push(np); saveStoredEisenPresets(ps); activeEisenPresetId = np.id;
    document.getElementById('eisenPresetSaveForm').style.display = 'none';
    document.getElementById('btnPresetSaveTrigger').style.display = 'block';
    preMenu.hidden = true; renderEisen();
    showToast(`\u2728 Preset "${name}" saved`);
  });
  const preList = document.getElementById('eisenPresetList');
  let dragPid = null;
  let isDraggingPreset = false;
  preList?.addEventListener('dragstart', (e) => {
    const item = e.target.closest('.eisen-preset-item');
    if (!item) return;
    dragPid = item.dataset.presetId || null;
    isDraggingPreset = true;
    item.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', dragPid || ''); } catch {}
  });
  preList?.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const item = e.target.closest('.eisen-preset-item');
    if (!item || item.dataset.presetId === dragPid) return;
    preList.querySelectorAll('.eisen-preset-item.drag-over').forEach((el) => { if (el !== item) el.classList.remove('drag-over'); });
    item.classList.add('drag-over');
  });
  preList?.addEventListener('dragleave', (e) => {
    const item = e.target.closest('.eisen-preset-item');
    if (item && !item.contains(e.relatedTarget)) item.classList.remove('drag-over');
  });
  preList?.addEventListener('drop', (e) => {
    e.preventDefault();
    const targetItem = e.target.closest('.eisen-preset-item');
    preList.querySelectorAll('.eisen-preset-item').forEach((el) => el.classList.remove('drag-over', 'dragging'));
    const tid = targetItem?.dataset.presetId;
    if (dragPid && tid && dragPid !== tid) {
      const ps = getStoredEisenPresets(), fi = ps.findIndex((p) => p.id === dragPid), ti = ps.findIndex((p) => p.id === tid);
      if (fi !== -1 && ti !== -1) {
        const [mv] = ps.splice(fi, 1); ps.splice(ti, 0, mv);
        saveStoredEisenPresets(ps); renderEisenPresetList();
        showToast('\u2728 Presets reordered');
      }
    }
    dragPid = null;
    setTimeout(() => { isDraggingPreset = false; }, 100);
  });
  preList?.addEventListener('dragend', () => {
    preList.querySelectorAll('.eisen-preset-item').forEach((el) => el.classList.remove('drag-over', 'dragging'));
    dragPid = null;
    setTimeout(() => { isDraggingPreset = false; }, 100);
  });
  preList?.addEventListener('click', (e) => {
    if (isDraggingPreset) return;
    e.stopPropagation();
    const star = e.target.closest('[data-star-id]');
    if (star) { const ps = getStoredEisenPresets(); ps.forEach((p) => { p.isDefault = p.id === star.dataset.starId; }); saveStoredEisenPresets(ps); renderEisenPresetList(); return; }
    const del = e.target.closest('[data-del-id]');
    if (del && confirm('Delete this preset?')) {
      let ps = getStoredEisenPresets().filter((p) => p.id !== del.dataset.delId);
      if (!ps.length) ps = structuredClone(DEFAULT_BUILTIN_PRESETS.slice(1, 2)).map((p) => ({ ...p, isDefault: true }));
      if (!ps.some((p) => p.isDefault)) ps[0].isDefault = true;
      saveStoredEisenPresets(ps); renderEisenPresetList(); return;
    }
    const pItem = e.target.closest('[data-preset-id]');
    if (pItem) { const p = getStoredEisenPresets().find((x) => x.id === pItem.dataset.presetId); if (p) { applyEisenPreset(p); preMenu.hidden = true; } }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.eisen-filter-group') && !e.target.closest('.eisen-presets-container')) {
      if (tagMenu) tagMenu.hidden = true;
      if (subMenu) subMenu.hidden = true;
      if (preMenu) preMenu.hidden = true;
    }
  });

  const mvOv = document.getElementById('eisenMoveDateOverlay');
  document.getElementById('btnEisenMoveCancel')?.addEventListener('click', closeEisenMoveDateModal);
  document.getElementById('btnEisenMoveCancelTop')?.addEventListener('click', closeEisenMoveDateModal);
  document.getElementById('btnEisenMoveConfirm')?.addEventListener('click', () => {
    executeEisenMoveToDate(document.getElementById('eisenMoveDateInput')?.value?.trim(), document.getElementById('eisenMoveKeepQuadrant')?.checked ?? true);
  });
  mvOv?.addEventListener('click', (e) => {
    if (e.target === mvOv) { closeEisenMoveDateModal(); return; }
    const pb = e.target.closest('[data-move-preset]');
    if (pb) {
      const base = eisenDateStr || state.selectedDateStr || getTodayStr();
      const map = { today: getTodayStr(), tomorrow: addDaysToDateStr(base, 1), '+2d': addDaysToDateStr(base, 2), '+7d': addDaysToDateStr(base, 7) };
      const inp = document.getElementById('eisenMoveDateInput');
      if (inp && map[pb.dataset.movePreset]) inp.value = map[pb.dataset.movePreset];
    }
  });

  on('eisen:render', () => { if (document.getElementById('eisenOverlay')?.classList.contains('active')) renderEisen(); });
  on('data:mutated', () => { if (document.getElementById('eisenOverlay')?.classList.contains('active')) renderEisen(); });
  on('sync:applied', () => { if (document.getElementById('eisenOverlay')?.classList.contains('active')) renderEisen(); });
  on('undo:restored', () => { if (document.getElementById('eisenOverlay')?.classList.contains('active')) renderEisen(); });
}
