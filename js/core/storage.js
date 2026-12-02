import { KEYS, IDB_CONFIG, MAX_UNDO, ENTITY_PREFIX_RE, QUADRANT_KEYS } from './constants.js';
import { state, emit, flushDebounced } from './store.js';
import { genUniqueId, addDaysToDateStr, getTodayStr } from './utils.js';

const cache = new Map();
let cachedKeys = null;
let kvDb = null;
let mutationHook = null;
let cachedTaskLocRaw = null, cachedTaskLocMap = null, dateToTasksIndex = null;
let cachedDelRaw = null, cachedDelMap = null;
const undoStack = [];
let redoStack = [];
let undoToastTimer = null;

function prePopulateCache() {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return;
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (k && ENTITY_PREFIX_RE.test(k)) {
        const val = ls.getItem(k);
        if (val !== null && val !== undefined) cache.set(k, val);
      }
    }
  } catch {}
}
prePopulateCache();

function openKVDB() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(IDB_CONFIG.KV_DB, IDB_CONFIG.KV_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_CONFIG.KV_STORE)) {
        req.result.createObjectStore(IDB_CONFIG.KV_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

function kvPut(key, value) {
  if (!kvDb) return;
  try { kvDb.transaction(IDB_CONFIG.KV_STORE, 'readwrite').objectStore(IDB_CONFIG.KV_STORE).put({ key: String(key), value: String(value) }); } catch {}
}

function kvDelete(key) {
  if (!kvDb) return;
  try { kvDb.transaction(IDB_CONFIG.KV_STORE, 'readwrite').objectStore(IDB_CONFIG.KV_STORE).delete(String(key)); } catch {}
}

function getKeysList() {
  if (!cachedKeys || cachedKeys.length !== cache.size) cachedKeys = Array.from(cache.keys());
  return cachedKeys;
}

export function setStorageMutationHook(fn) {
  mutationHook = fn;
}

export const appStorage = {
  get length() { return cache.size; },
  key(index) { return (index >= 0 && index < cache.size) ? (getKeysList()[index] ?? null) : null; },
  keys() { return getKeysList(); },
  getItem(key) {
    const k = String(key);
    if (cache.has(k)) return cache.get(k);
    try {
      const val = globalThis.localStorage?.getItem(k);
      if (val !== null && val !== undefined) { cache.set(k, val); return val; }
    } catch {}
    return null;
  },
  setItem(key, value, { silent = false } = {}) {
    const k = String(key), v = String(value);
    cache.set(k, v);
    cachedKeys = null;
    try { globalThis.localStorage?.setItem(k, v); } catch {}
    kvPut(k, v);
    if (!silent && mutationHook) mutationHook('set', k, v);
  },
  removeItem(key, { silent = false } = {}) {
    const k = String(key);
    cache.delete(k);
    cachedKeys = null;
    try { globalThis.localStorage?.removeItem(k); } catch {}
    kvDelete(k);
    if (!silent && mutationHook) mutationHook('remove', k);
  },
  clear() {
    const ks = getKeysList().slice();
    cache.clear();
    cachedKeys = null;
    ks.forEach((k) => { try { globalThis.localStorage?.removeItem(k); } catch {} });
    if (kvDb) {
      try { kvDb.transaction(IDB_CONFIG.KV_STORE, 'readwrite').objectStore(IDB_CONFIG.KV_STORE).clear(); } catch {}
    }
    return ks;
  }
};
globalThis.appStorage = appStorage;

export const idbReadyPromise = (async () => {
  try {
    kvDb = await openKVDB();
    const records = await new Promise((res, rej) => {
      const req = kvDb.transaction(IDB_CONFIG.KV_STORE, 'readonly').objectStore(IDB_CONFIG.KV_STORE).getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => rej(req.error);
    });
    if (records.length) {
      for (const r of records) {
        if (!r || r.key === undefined) continue;
        const sk = String(r.key), sv = String(r.value);
        if (!cache.has(sk)) {
          cache.set(sk, sv);
          try { globalThis.localStorage?.setItem(sk, sv); } catch {}
        } else if (sk === KEYS.AUTH_USERS) {
          try {
            const c = JSON.parse(cache.get(sk) || '[]');
            const idbU = JSON.parse(sv || '[]');
            if (c.length && c[0].isDefault && idbU.length && !idbU[0].isDefault) {
              cache.set(sk, sv);
              try { globalThis.localStorage?.setItem(sk, sv); } catch {}
            }
          } catch {}
        }
      }
      for (const [k, v] of cache.entries()) kvPut(k, v);
    } else if (cache.size) {
      await new Promise((res, rej) => {
        const tx = kvDb.transaction(IDB_CONFIG.KV_STORE, 'readwrite');
        const st = tx.objectStore(IDB_CONFIG.KV_STORE);
        for (const [k, v] of cache.entries()) st.put({ key: k, value: String(v) });
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
    }
    cachedKeys = null;
    emit('idb:ready', true);
    globalThis.dispatchEvent?.(new CustomEvent('td-idb-ready'));
    return true;
  } catch (err) {
    console.warn('IndexedDB unavailable, using localStorage fallback:', err);
    prePopulateCache();
    cachedKeys = null;
    emit('idb:ready', false);
    globalThis.dispatchEvent?.(new CustomEvent('td-idb-ready'));
    return false;
  }
})();
globalThis.__taskPlannerIDBReady = idbReadyPromise;

export function getJsonLS(key, fallback = {}) {
  try { return JSON.parse(globalThis.localStorage?.getItem(key) || 'null') || fallback; } catch { return fallback; }
}

export function setJsonLS(key, obj) {
  try { globalThis.localStorage?.setItem(key, JSON.stringify(obj)); } catch {}
}

export function getLocalTimestamps() { return getJsonLS(KEYS.KEY_TIMESTAMPS, {}); }
export function setLocalKeyTimestamp(key, ts) {
  if (!key) return;
  const map = getLocalTimestamps();
  map[key] = ts || Date.now();
  setJsonLS(KEYS.KEY_TIMESTAMPS, map);
}

export function getLocalDeletedKeys() { return getJsonLS(KEYS.KEY_DELETED, {}); }
export function recordLocalDeletedKey(key, ts) {
  if (!key) return;
  const map = getLocalDeletedKeys();
  map[key] = ts || Date.now();
  setJsonLS(KEYS.KEY_DELETED, map);
}
export function clearLocalDeletedKey(key) {
  if (!key) return;
  const map = getLocalDeletedKeys();
  if (map[key]) { delete map[key]; setJsonLS(KEYS.KEY_DELETED, map); }
}

export function getTaskLocations() {
  try {
    const raw = appStorage.getItem(KEYS.TASK_LOCATIONS);
    if (raw === cachedTaskLocRaw && cachedTaskLocMap) return cachedTaskLocMap;
    cachedTaskLocRaw = raw;
    cachedTaskLocMap = raw ? JSON.parse(raw) : {};
    dateToTasksIndex = null;
    return cachedTaskLocMap;
  } catch { return {}; }
}

export function getDateToTasksIndex() {
  if (dateToTasksIndex) return dateToTasksIndex;
  const locs = getTaskLocations();
  const idx = new Map();
  for (const tid in locs) {
    const ds = locs[tid]?.dateStr;
    if (ds) {
      if (!idx.has(ds)) idx.set(ds, new Set());
      idx.get(ds).add(tid);
    }
  }
  dateToTasksIndex = idx;
  return idx;
}

export function recordTaskLocation(taskId, dateStr, ts) {
  if (!taskId || !dateStr) return;
  try {
    const locs = { ...getTaskLocations() };
    const oldDate = locs[taskId]?.dateStr;
    locs[taskId] = { dateStr, ts: ts || Date.now() };
    const ks = Object.keys(locs);
    if (ks.length > 2000) {
      ks.sort((a, b) => (locs[a]?.ts || 0) - (locs[b]?.ts || 0));
      for (let i = 0; i < ks.length - 1500; i++) delete locs[ks[i]];
    }
    const json = JSON.stringify(locs);
    cachedTaskLocRaw = json;
    cachedTaskLocMap = locs;
    if (dateToTasksIndex) {
      if (oldDate && oldDate !== dateStr) dateToTasksIndex.get(oldDate)?.delete(taskId);
      if (!dateToTasksIndex.has(dateStr)) dateToTasksIndex.set(dateStr, new Set());
      dateToTasksIndex.get(dateStr).add(taskId);
    }
    appStorage.setItem(KEYS.TASK_LOCATIONS, json);
  } catch {}
}

export function getDeletedTaskIds() {
  try {
    const r = appStorage.getItem(KEYS.DELETED_TASK_IDS);
    if (r === cachedDelRaw && cachedDelMap) return cachedDelMap;
    cachedDelRaw = r;
    cachedDelMap = r ? JSON.parse(r) : {};
    return cachedDelMap;
  } catch { return {}; }
}

export function recordDeletedTaskId(id) {
  if (!id) return;
  const m = { ...getDeletedTaskIds(), [id]: Date.now() };
  const cutoff = Date.now() - (90 * 86400000);
  for (const k in m) if (m[k] < cutoff) delete m[k];
  const str = JSON.stringify(m);
  cachedDelRaw = str;
  cachedDelMap = m;
  appStorage.setItem(KEYS.DELETED_TASK_IDS, str);
  appStorage.removeItem(`tsk_${id}`);
  recordLocalDeletedKey(`tsk_${id}`, Date.now());
}

export function unrecordDeletedTaskId(id) {
  if (!id) return;
  const m = { ...getDeletedTaskIds() };
  if (!m[id]) return;
  delete m[id];
  const str = JSON.stringify(m);
  cachedDelRaw = str;
  cachedDelMap = m;
  appStorage.setItem(KEYS.DELETED_TASK_IDS, str);
}

export function isDayEmpty(d) {
  if (!d) return true;
  return !d.tasks?.length && !d.notes?.trim() && !d.dayTitle?.trim() &&
    !d.holiday && !d.attachments?.length && !d.learnings?.length &&
    !d.habits?.length && !d.textCalendar?.length;
}

export function getData(ds) {
  if (!ds) return null;
  try {
    const delMap = getDeletedTaskIds();
    const locMap = getTaskLocations();
    const r = appStorage.getItem(KEYS.STORAGE_PREFIX + ds);
    const composite = r ? JSON.parse(r) : null;
    const taskMap = new Map();
    if (composite && Array.isArray(composite.tasks)) {
      for (const t of composite.tasks) {
        if (!t?.id || delMap[t.id]) continue;
        if (locMap[t.id]?.dateStr && locMap[t.id].dateStr !== ds) continue;
        taskMap.set(t.id, t);
      }
    }
    const dateTaskIds = getDateToTasksIndex().get(ds);
    if (dateTaskIds?.size) {
      for (const tid of dateTaskIds) {
        if (delMap[tid] || taskMap.has(tid)) continue;
        try {
          const raw = appStorage.getItem(`tsk_${tid}`);
          if (!raw) continue;
          const dt = JSON.parse(raw);
          if (dt?.id && (dt.dateStr === ds || !dt.dateStr)) { dt.dateStr = ds; taskMap.set(dt.id, dt); }
        } catch {}
      }
    }
    const cleanTasks = Array.from(taskMap.values());
    const cleanLearnings = Array.isArray(composite?.learnings) ? composite.learnings : [];
    let notes = composite?.notes || '';
    let dayTitle = typeof composite?.dayTitle === 'string' ? composite.dayTitle : '';
    let holiday = !!composite?.holiday;
    let habits = Array.isArray(composite?.habits) ? composite.habits : [];
    const attachments = Array.isArray(composite?.attachments) ? composite.attachments : [];
    const textCalendar = Array.isArray(composite?.textCalendar) ? composite.textCalendar.filter((x) => typeof x === 'string') : [];
    if (!composite) {
      try {
        const nObj = JSON.parse(appStorage.getItem(`note_${ds}`) || 'null');
        if (nObj) { notes = nObj.notes ?? notes; dayTitle = nObj.dayTitle ?? dayTitle; if (nObj.holiday !== undefined) holiday = !!nObj.holiday; }
      } catch {}
      try {
        const hObj = JSON.parse(appStorage.getItem(`hlog_${ds}`) || 'null');
        if (Array.isArray(hObj?.habits)) habits = hObj.habits;
      } catch {}
    }
    const res = { tasks: cleanTasks, notes, dayTitle, holiday, attachments, learnings: cleanLearnings, habits, textCalendar };
    return (!composite && isDayEmpty(res)) ? null : res;
  } catch { return null; }
}

export function saveData(ds, data) {
  if (!ds || !data) return;
  const now = Date.now();
  const cleanTasks = (Array.isArray(data.tasks) ? data.tasks : []).filter((t) => t && typeof t === 'object').map((raw) => {
    const t = raw.id ? raw : { ...raw, id: genUniqueId('t_') };
    t.dateStr = ds;
    t.updatedAt = now;
    unrecordDeletedTaskId(t.id);
    appStorage.setItem(`tsk_${t.id}`, JSON.stringify(t));
    setLocalKeyTimestamp(`tsk_${t.id}`, now);
    recordTaskLocation(t.id, ds, now);
    return t;
  });
  const cleanLearnings = (Array.isArray(data.learnings) ? data.learnings : []).filter((l) => l && typeof l === 'object').map((raw) => {
    const l = raw.id ? raw : { ...raw, id: genUniqueId('l_') };
    l.dateStr = ds;
    l.updatedAt = now;
    appStorage.setItem(`lrn_${l.id}`, JSON.stringify(l));
    setLocalKeyTimestamp(`lrn_${l.id}`, now);
    return l;
  });
  appStorage.setItem(`note_${ds}`, JSON.stringify({ dateStr: ds, notes: data.notes || '', dayTitle: data.dayTitle || '', holiday: !!data.holiday, updatedAt: now }));
  setLocalKeyTimestamp(`note_${ds}`, now);
  appStorage.setItem(`hlog_${ds}`, JSON.stringify({ dateStr: ds, habits: Array.isArray(data.habits) ? data.habits : [], updatedAt: now }));
  setLocalKeyTimestamp(`hlog_${ds}`, now);
  const composite = {
    tasks: cleanTasks,
    notes: data.notes || '',
    dayTitle: data.dayTitle || '',
    holiday: !!data.holiday,
    attachments: Array.isArray(data.attachments) ? data.attachments : [],
    learnings: cleanLearnings,
    habits: Array.isArray(data.habits) ? data.habits : [],
    textCalendar: Array.isArray(data.textCalendar) ? data.textCalendar.filter((x) => typeof x === 'string' && x.trim()) : []
  };
  const key = KEYS.STORAGE_PREFIX + ds;
  appStorage.setItem(key, JSON.stringify(composite));
  setLocalKeyTimestamp(key, now);
}

export function deleteData(ds, opts = {}) {
  if (!ds) return;
  const now = Date.now();
  const exT = new Set(opts.excludeTaskIds || []);
  const exL = new Set(opts.excludeLearningIds || []);
  const locMap = getTaskLocations();
  try {
    const raw = appStorage.getItem(KEYS.STORAGE_PREFIX + ds);
    if (raw) {
      const d = JSON.parse(raw);
      (d?.tasks || []).forEach((t) => {
        if (!t?.id || exT.has(t.id) || (locMap[t.id]?.dateStr && locMap[t.id].dateStr !== ds)) return;
        try {
          const dt = JSON.parse(appStorage.getItem(`tsk_${t.id}`) || 'null');
          if (dt?.dateStr && dt.dateStr !== ds) return;
        } catch {}
        recordDeletedTaskId(t.id);
      });
      (d?.learnings || []).forEach((l) => {
        if (!l?.id || exL.has(l.id)) return;
        try {
          const dl = JSON.parse(appStorage.getItem(`lrn_${l.id}`) || 'null');
          if (dl && (dl.dateStr || dl.currentDate) && dl.dateStr !== ds && dl.currentDate !== ds) return;
        } catch {}
        appStorage.removeItem(`lrn_${l.id}`);
        recordLocalDeletedKey(`lrn_${l.id}`, now);
      });
    }
  } catch {}
  for (const k of [`note_${ds}`, `hlog_${ds}`, KEYS.STORAGE_PREFIX + ds]) {
    appStorage.removeItem(k);
    recordLocalDeletedKey(k, now);
  }
}

export function getWeekData(w) {
  const r = appStorage.getItem(KEYS.WEEK_PREFIX + w);
  if (!r) return null;
  try { const p = JSON.parse(r); return { tasks: Array.isArray(p.tasks) ? p.tasks : [], notes: p.notes || '' }; } catch { return null; }
}
export function saveWeekData(w, data) { appStorage.setItem(KEYS.WEEK_PREFIX + w, JSON.stringify({ tasks: data.tasks || [], notes: data.notes || '' })); }
export function deleteWeekData(w) { appStorage.removeItem(KEYS.WEEK_PREFIX + w); }

export function getMonthData(y, m) {
  const out = {};
  const dim = new Date(y, m, 0).getDate();
  for (let d = 1; d <= dim; d++) {
    const ds = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dd = getData(ds);
    if (dd) out[ds] = dd;
  }
  return out;
}

export function migrateToNormalizedEntities() {
  if (appStorage.getItem(KEYS.NORMALIZED_FLAG)) return;
  const now = Date.now();
  for (const k of appStorage.keys().slice()) {
    if (/^td_\d{4}-\d{2}-\d{2}$/.test(k)) {
      const ds = k.slice(3);
      try {
        const d = JSON.parse(appStorage.getItem(k) || 'null');
        if (!d) continue;
        (d.tasks || []).forEach((t) => {
          if (!t?.id) return;
          t.dateStr = ds; t.updatedAt ||= now;
          appStorage.setItem(`tsk_${t.id}`, JSON.stringify(t));
          recordTaskLocation(t.id, ds, t.updatedAt);
        });
        (d.learnings || []).forEach((l) => {
          if (!l?.id) return;
          l.dateStr = ds; l.updatedAt ||= now;
          appStorage.setItem(`lrn_${l.id}`, JSON.stringify(l));
        });
        if (d.notes || d.dayTitle || d.holiday) {
          appStorage.setItem(`note_${ds}`, JSON.stringify({ dateStr: ds, notes: d.notes || '', dayTitle: d.dayTitle || '', holiday: !!d.holiday, updatedAt: now }));
        }
        if (d.habits?.length) appStorage.setItem(`hlog_${ds}`, JSON.stringify({ dateStr: ds, habits: d.habits, updatedAt: now }));
      } catch {}
    } else if (k === KEYS.CONTACTS) {
      try {
        (JSON.parse(appStorage.getItem(k) || '[]') || []).forEach((c) => {
          if (c?.id) { c.updatedAt ||= now; appStorage.setItem(`ctc_${c.id}`, JSON.stringify(c)); }
        });
      } catch {}
    } else if (k === KEYS.HABITS_LIST) {
      try {
        (JSON.parse(appStorage.getItem(k) || '[]') || []).forEach((h) => {
          if (h?.id) { h.updatedAt ||= now; appStorage.setItem(`hdef_${h.id}`, JSON.stringify(h)); }
        });
      } catch {}
    } else if (/^td_pj_\d{4}-\d{2}-\d{2}$/.test(k)) {
      const ds = k.slice(6);
      try {
        const d = JSON.parse(appStorage.getItem(k) || 'null');
        (d?.encounters || []).forEach((enc) => {
          if (enc?.id) { enc.dateStr = ds; enc.updatedAt ||= now; appStorage.setItem(`int_${enc.id}`, JSON.stringify(enc)); }
        });
      } catch {}
    }
  }
  appStorage.setItem(KEYS.NORMALIZED_FLAG, '1');
}

export function findTaskByIdGlobal(id) {
  if (!id) return null;
  const loc = getTaskLocations()[id]?.dateStr;
  if (loc) {
    const d = getData(loc);
    const hit = d?.tasks?.find((x) => x.id === id);
    if (hit) return { dateStr: loc, task: hit };
  }
  for (const k of appStorage.keys()) {
    if (!/^td_\d{4}-\d{2}-\d{2}$/.test(k)) continue;
    const ds = k.slice(3);
    const t = getData(ds)?.tasks?.find((x) => x.id === id);
    if (t) return { dateStr: ds, task: t };
  }
  return null;
}

export function findLearningById(id) {
  if (!id) return null;
  try {
    const lrn = JSON.parse(appStorage.getItem(`lrn_${id}`) || 'null');
    const candidate = lrn?.dateStr || lrn?.currentDate;
    if (candidate) {
      const hit = getData(candidate)?.learnings?.find((x) => x.id === id);
      if (hit) return { dateStr: candidate, learning: hit };
    }
  } catch {}
  for (const k of appStorage.keys()) {
    if (!/^td_\d{4}-\d{2}-\d{2}$/.test(k)) continue;
    const ds = k.slice(3);
    const l = getData(ds)?.learnings?.find((x) => x.id === id);
    if (l) return { dateStr: ds, learning: l };
  }
  return null;
}

export function pruneEisenItemGlobal(kind, sourceId, allowedDate = null) {
  if (!sourceId) return;
  const targetChipId = (kind === 'task' ? 'task_' : kind === 'learning' ? 'learn_' : '') + sourceId;
  const strId = String(sourceId);
  let activeOverlay = false;
  for (const k of appStorage.keys()) {
    if (!k.startsWith(KEYS.EISEN_PREFIX)) continue;
    const ds = k.slice(KEYS.EISEN_PREFIX.length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ds) || (allowedDate && ds === allowedDate)) continue;
    try {
      const data = JSON.parse(appStorage.getItem(k) || 'null');
      if (!data?.quadrants) continue;
      let mod = false;
      for (const qk of QUADRANT_KEYS) {
        const q = data.quadrants[qk];
        if (!Array.isArray(q?.items)) continue;
        const prev = q.items.length;
        q.items = q.items.filter((it) => it && it.id !== targetChipId && it.id !== strId && !(String(it.sourceId) === strId && (!kind || it.kind === kind)));
        if (q.items.length !== prev) mod = true;
      }
      if (mod) {
        appStorage.setItem(k, JSON.stringify(data));
        emit('cell:update', { dateStr: ds });
        if (document.getElementById('eisenOverlay')?.classList.contains('active') && state.eisenDateStr === ds) activeOverlay = true;
      }
    } catch {}
  }
  if (activeOverlay) {
    state.selectedEisenIds.delete(targetChipId);
    state.selectedEisenSourceIds.delete(targetChipId);
    emit('eisen:render');
  }
}

export function moveTaskBetweenDates(taskId, fromDate, toDate, opts = {}) {
  if (!taskId || !toDate) return false;
  flushDebounced();
  let task = fromDate ? getData(fromDate)?.tasks?.find((t) => t.id === taskId) : null;
  if (!task) {
    const found = findTaskByIdGlobal(taskId);
    if (found) { task = found.task; if (!fromDate) fromDate = found.dateStr; }
  }
  if (!task || !fromDate || fromDate === toDate) return false;
  unrecordDeletedTaskId(taskId);
  recordTaskLocation(taskId, toDate, Date.now());

  const stripAndPersist = (ds) => {
    const d = getData(ds);
    if (!d?.tasks?.some((t) => t.id === taskId)) return;
    d.tasks = d.tasks.filter((t) => t.id !== taskId);
    if (isDayEmpty(d)) deleteData(ds, { excludeTaskIds: [taskId] });
    else saveData(ds, d);
  };
  const recLoc = getTaskLocations()[taskId]?.dateStr;
  stripAndPersist(fromDate);
  if (recLoc && recLoc !== fromDate && recLoc !== toDate) stripAndPersist(recLoc);

  const toData = getData(toDate) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
  toData.tasks = (toData.tasks || []).filter((t) => t.id !== taskId);
  task.dateStr = toDate;
  task.updatedAt = Date.now();
  task.movedAt = Date.now();
  toData.tasks.push(task);
  saveData(toDate, toData);
  setLocalKeyTimestamp(`td_${fromDate}`, Date.now());
  setLocalKeyTimestamp(`td_${toDate}`, Date.now());
  pruneEisenItemGlobal('task', taskId, toDate);
  state.selectedTaskIds.delete(taskId);
  if (state.activeTaskId === taskId) state.activeTaskId = null;

  if (!opts.silent) {
    state.currentDataCache = null;
    emit('data:mutated', { dates: [fromDate, toDate], reason: 'move-task' });
    emit('sync:schedule', 100);
  }
  return true;
}

export function moveLearningBetweenDates(learningId, a, b, c) {
  flushDebounced();
  const hasFrom = typeof b === 'string';
  let fromDate = hasFrom ? a : null;
  const toDate = hasFrom ? b : a;
  const opts = (hasFrom ? c : b) || {};
  if (!learningId || !toDate) return false;
  let found = fromDate ? (() => { const it = getData(fromDate)?.learnings?.find((x) => x.id === learningId); return it ? { dateStr: fromDate, learning: it } : null; })() : null;
  if (!found) found = findLearningById(learningId);
  if (!found) return false;
  const { learning: l, dateStr: originDate } = found;
  if (!fromDate) fromDate = originDate;
  if (fromDate === toDate) return false;

  for (const ds of new Set([originDate, fromDate])) {
    if (!ds || ds === toDate) continue;
    const d = getData(ds);
    if (!d?.learnings?.some((x) => x.id === learningId)) continue;
    d.learnings = d.learnings.filter((x) => x.id !== learningId);
    if (isDayEmpty(d)) deleteData(ds, { excludeLearningIds: [learningId] });
    else saveData(ds, d);
  }
  const toData = getData(toDate) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
  toData.learnings = (toData.learnings || []).filter((x) => x.id !== learningId);
  l.currentDate = toDate;
  l.dateStr = toDate;
  l.updatedAt = Date.now();
  l.movedAt = Date.now();
  toData.learnings.push(l);
  saveData(toDate, toData);
  setLocalKeyTimestamp(`td_${fromDate}`, Date.now());
  setLocalKeyTimestamp(`td_${toDate}`, Date.now());
  pruneEisenItemGlobal('learning', learningId, toDate);
  state.selectedLearningKeys.clear();
  if (!opts.silent) {
    state.currentDataCache = null;
    emit('learning:moved', { dates: [originDate, fromDate, toDate] });
    emit('data:mutated', { dates: [originDate, fromDate, toDate], reason: 'move-learning' });
    emit('sync:schedule', 100);
  }
  return true;
}

export function getCurrentData() {
  if (state.currentDataCache) return state.currentDataCache;
  if (state.selectionMode === 'daily' && state.selectedDateStr) {
    return getData(state.selectedDateStr) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [], textCalendar: [] };
  }
  if (state.selectionMode === 'weekly' && state.selectedWeekId) {
    return getWeekData(state.selectedWeekId) || { tasks: [], notes: '', textCalendar: [] };
  }
  return { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [], textCalendar: [] };
}

export function saveCurrentData(data) {
  const activeTaskId = (typeof document !== 'undefined' && document.activeElement?.classList?.contains?.('task-text'))
    ? document.activeElement.dataset?.id
    : null;
  const allTasks = Array.isArray(data.tasks) ? data.tasks : [];
  const persistedData = { ...data, tasks: allTasks.filter((t) => t.text && t.text.trim() !== '') };
  if (data.textCalendar === undefined && state.selectionMode === 'daily' && state.selectedDateStr) {
    const existing = getData(state.selectedDateStr);
    if (Array.isArray(existing?.textCalendar)) persistedData.textCalendar = existing.textCalendar;
  }
  const cachedTasks = activeTaskId
    ? allTasks.filter((t) => (t.text && t.text.trim() !== '') || t.id === activeTaskId)
    : persistedData.tasks;
  state.currentDataCache = structuredClone({ ...persistedData, tasks: cachedTasks });
  if (state.selectionMode === 'daily' && state.selectedDateStr) {
    if (!isDayEmpty(persistedData)) saveData(state.selectedDateStr, persistedData);
    else deleteData(state.selectedDateStr);
    emit('ui:saved');
    emit('cell:update', { dateStr: state.selectedDateStr, pop: true });
  } else if (state.selectionMode === 'weekly' && state.selectedWeekId) {
    if (persistedData.tasks?.length || persistedData.notes?.trim()) saveWeekData(state.selectedWeekId, persistedData);
    else deleteWeekData(state.selectedWeekId);
    emit('ui:saved');
    emit('week:update', { weekId: state.selectedWeekId, pop: true, skipDetail: true });
  }
  emit('data:mutated', { source: 'save-current', reason: 'save-current' });
}

export function deferTask(taskId, days) {
  pushUndo('Defer task');
  const data = getCurrentData();
  const idx = data.tasks.findIndex((t) => t.id === taskId);
  if (idx === -1) return;
  const [task] = data.tasks.splice(idx, 1);
  saveCurrentData(data);
  const baseDate = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr();
  const targetDs = addDaysToDateStr(baseDate, days);
  const td = getData(targetDs) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
  td.tasks = (td.tasks || []).filter((t) => t.id !== taskId);
  task.dateStr = targetDs;
  task.updatedAt = Date.now();
  task.movedAt = Date.now();
  recordTaskLocation(taskId, targetDs, Date.now());
  td.tasks.push(task);
  saveData(targetDs, td);
  pruneEisenItemGlobal('task', taskId, targetDs);
  if (state.activeTaskId === taskId) state.activeTaskId = null;
  state.currentDataCache = null;
  emit('data:mutated', { dates: [state.selectedDateStr, targetDs], reason: 'defer-task' });
}

function isUndoKey(k) {
  return k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX) ||
    k.startsWith(KEYS.EISEN_PREFIX) || k.startsWith(KEYS.PJ_PREFIX) ||
    k === KEYS.CONTACTS || k === KEYS.PEOPLE_META;
}

export function captureAllState() {
  const s = {};
  for (const k of appStorage.keys()) if (isUndoKey(k)) s[k] = appStorage.getItem(k);
  return s;
}

export function restoreAllState(s) {
  appStorage.keys().filter(isUndoKey).forEach((k) => appStorage.removeItem(k));
  Object.entries(s).forEach(([k, v]) => { if (v !== null && v !== undefined) appStorage.setItem(k, v); });
  state.currentDataCache = null;
  state.selectedTaskIds.clear();
  state.selectedLearningKeys.clear();
  state.selectedEisenIds.clear();
  state.selectedEisenSourceIds.clear();
  state.activeTaskId = null;
  state.isUpdatingFromCode = true;
  emit('undo:restored');
  requestAnimationFrame(() => { state.isUpdatingFromCode = false; });
}

export function pushUndo(label) {
  redoStack = [];
  undoStack.push({ label: label || 'Action', state: captureAllState() });
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  const undoToast = document.getElementById('undoToast');
  const undoMsg = document.getElementById('undoToastMsg');
  if (undoToast && undoMsg) {
    undoMsg.textContent = `${label || 'Action'} \u2014 Undo?`;
    undoToast.classList.add('visible');
    clearTimeout(undoToastTimer);
    undoToastTimer = setTimeout(() => undoToast.classList.remove('visible'), 6500);
  }
}

export function performUndo() {
  if (!undoStack.length) return emit('ui:toast', 'Nothing to undo');
  const entry = undoStack.pop();
  redoStack.push({ label: entry.label, state: captureAllState() });
  restoreAllState(entry.state);
  emit('ui:toast', `\u21b6 Undone: ${entry.label || 'action'}`);
}

export function performRedo() {
  if (!redoStack.length) return emit('ui:toast', 'Nothing to redo');
  const entry = redoStack.pop();
  undoStack.push({ label: entry.label, state: captureAllState() });
  restoreAllState(entry.state);
  emit('ui:toast', `\u21b7 Redone: ${entry.label || 'action'}`);
}

export function deduplicateTasksAndLearnings(items, timestamps, taskLocMap, delTaskMap, storage = appStorage) {
  const taskOcc = new Map();
  const lrnOcc = new Map();
  for (const k in items) {
    if ((!k.startsWith(KEYS.STORAGE_PREFIX) && !k.startsWith(KEYS.WEEK_PREFIX)) || k.startsWith(KEYS.PJ_PREFIX) || k.startsWith(KEYS.PERT_PREFIX) || k.startsWith(KEYS.EISEN_PREFIX)) continue;
    const ds = k.startsWith(KEYS.STORAGE_PREFIX) ? k.slice(KEYS.STORAGE_PREFIX.length) : k.slice(KEYS.WEEK_PREFIX.length);
    let obj = null;
    try { obj = typeof items[k] === 'string' ? JSON.parse(items[k]) : items[k]; } catch { continue; }
    if (!obj) continue;
    const ts = timestamps?.[k] || 0;
    (obj.tasks || []).forEach((t) => { if (t?.id) { if (!taskOcc.has(t.id)) taskOcc.set(t.id, []); taskOcc.get(t.id).push({ dateKey: k, task: t, ts, dateStr: ds }); } });
    (obj.learnings || []).forEach((l) => { if (l?.id) { if (!lrnOcc.has(l.id)) lrnOcc.set(l.id, []); lrnOcc.get(l.id).push({ dateKey: k, learning: l, ts, dateStr: ds }); } });
  }
  let dirty = false;
  const pickWinner = (list, keyName, recordedDate) => {
    let win = recordedDate ? list.find((x) => x.dateStr === recordedDate) : null;
    win ||= list.find((x) => x[keyName].dateStr === x.dateStr);
    if (!win) {
      list.sort((a, b) => (b[keyName].movedAt || b[keyName].updatedAt || 0) - (a[keyName].movedAt || a[keyName].updatedAt || 0) || (b.ts - a.ts) || b.dateStr.localeCompare(a.dateStr));
      win = list[0];
    }
    return win;
  };
  for (const [tid, list] of taskOcc) {
    if (list.length <= 1) continue;
    dirty = true;
    const win = pickWinner(list, 'task', taskLocMap?.[tid]?.dateStr);
    recordTaskLocation(tid, win.dateStr, Date.now());
    list.filter((i) => i.dateKey !== win.dateKey).forEach((i) => {
      try {
        const d = typeof items[i.dateKey] === 'string' ? JSON.parse(items[i.dateKey]) : items[i.dateKey];
        d.tasks = (d.tasks || []).filter((t) => t.id !== tid);
        items[i.dateKey] = JSON.stringify(d);
        storage?.setItem(i.dateKey, items[i.dateKey]);
      } catch {}
    });
  }
  for (const [lid, list] of lrnOcc) {
    if (list.length <= 1) continue;
    dirty = true;
    const win = pickWinner(list, 'learning', null);
    list.filter((i) => i.dateKey !== win.dateKey).forEach((i) => {
      try {
        const d = typeof items[i.dateKey] === 'string' ? JSON.parse(items[i.dateKey]) : items[i.dateKey];
        d.learnings = (d.learnings || []).filter((l) => l.id !== lid);
        items[i.dateKey] = JSON.stringify(d);
        storage?.setItem(i.dateKey, items[i.dateKey]);
      } catch {}
    });
  }
  return dirty;
}

export function deduplicateAllStorage() {
  const items = {};
  const ts = {};
  const tsMap = getLocalTimestamps();
  for (const k of appStorage.keys()) {
    if ((k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) && !k.startsWith(KEYS.PJ_PREFIX) && !k.startsWith(KEYS.PERT_PREFIX) && !k.startsWith(KEYS.EISEN_PREFIX)) {
      const v = appStorage.getItem(k);
      if (v) { items[k] = v; ts[k] = tsMap[k] || 0; }
    }
  }
  const mod = deduplicateTasksAndLearnings(items, ts, getTaskLocations(), getDeletedTaskIds(), appStorage);
  if (mod) emit('sync:schedule', 150);
  return mod;
}
