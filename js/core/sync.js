import { KEYS, SUPABASE_CONFIG } from './constants.js';
import { emit, flushDebounced, isUserEditing, on } from './store.js';
import {
  appStorage, idbReadyPromise, setStorageMutationHook,
  getLocalTimestamps, setLocalKeyTimestamp, setJsonLS,
  getLocalDeletedKeys, recordLocalDeletedKey, clearLocalDeletedKey,
  recordTaskLocation, deduplicateTasksAndLearnings
} from './storage.js';

const CLIENT_SESSION_ID = `client_${Math.random().toString(36).slice(2, 10)}_${Date.now()}`;
let supabaseClient = null;
let isApplyingRemoteUpdate = false;
let hasPendingLocalEdits = false;
let isTabResuming = false;
let lastAppliedRemoteUpdatedAt = null;
let cloudPushTimer = null;
let realtimeChannel = null;

export function isSyncableKey(k) {
  if (!k || typeof k !== 'string' || k.startsWith('_')) return false;
  if (k.startsWith('tp_auth_') || k.startsWith('td_auth_') || k === KEYS.AUTH_USERS || k === KEYS.AUTH_SESSION) return false;
  if (k === KEYS.KEY_TIMESTAMPS || k === KEYS.KEY_DELETED) return false;
  return k.startsWith('td_') || k.startsWith('tdw_') ||
    k.startsWith('tp_contacts') || k.startsWith('tp_people_meta') ||
    k.startsWith('tp_eisen_presets') || k.startsWith('tp_habits_list') ||
    k === KEYS.DELETED_TASK_IDS || k === KEYS.TASK_LOCATIONS || k === KEYS.NORMALIZED_FLAG ||
    /^(tsk_|lrn_|ctc_|int_|hdef_|hlog_|note_)/.test(k);
}

export function collectSyncPayload() {
  const items = {};
  for (const k of appStorage.keys()) {
    if (isSyncableKey(k)) {
      const v = appStorage.getItem(k);
      if (v !== null && v !== undefined) items[k] = v;
    }
  }
  try {
    const ls = globalThis.localStorage;
    for (let i = 0; ls && i < ls.length; i++) {
      const k = ls.key(i);
      if (isSyncableKey(k) && items[k] === undefined) items[k] = ls.getItem(k);
    }
  } catch {}
  items._meta_timestamps = getLocalTimestamps();
  items._meta_deleted = getLocalDeletedKeys();
  return items;
}

const asStr = (v) => (v === undefined || v === null) ? null : (typeof v === 'object' ? JSON.stringify(v) : String(v));
const parseSafe = (s, fb = null) => { try { return s ? (typeof s === 'object' ? s : JSON.parse(s)) : fb; } catch { return fb; } };

function mergeContacts(curLocalVal, remoteStrVal, localPayload, remotePayload, storage) {
  const localArr = Array.isArray(parseSafe(curLocalVal, [])) ? parseSafe(curLocalVal, []) : [];
  const remoteArr = Array.isArray(parseSafe(remoteStrVal, [])) ? parseSafe(remoteStrVal, []) : [];
  if (!localArr.length && !remoteArr.length) return (curLocalVal || remoteStrVal) ? { str: '[]', added: false, changed: false } : null;

  const lMeta = parseSafe(localPayload?.tp_people_meta || storage.getItem(KEYS.PEOPLE_META), {});
  const rMeta = parseSafe(remotePayload?.tp_people_meta, {});
  const mergedPids = { ...rMeta.mergedPersonIds, ...lMeta.mergedPersonIds };
  const deletedPids = { ...rMeta.deletedPersonIds, ...lMeta.deletedPersonIds };

  const keyFor = (c) => c.personId ? `id:${c.personId}` :
    (c.name?.trim() ? `name:${c.name.trim().toLowerCase()}` :
      (c.phones?.[0] ? `phone:${String(c.phones[0]).replace(/\D+/g, '')}` :
        (c.emails?.[0] ? `email:${String(c.emails[0]).trim().toLowerCase()}` : `raw:${Math.random()}`)));

  const mergePair = (a, b) => ({
    ...a, ...b,
    personId: a.personId || b.personId || `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: (a.name?.length || 0) >= (b.name?.length || 0) ? (a.name || b.name || '') : b.name,
    phones: Array.from(new Set([...(a.phones || []), ...(b.phones || [])])).filter(Boolean),
    emails: Array.from(new Set([...(a.emails || []), ...(b.emails || [])])).filter(Boolean),
    tags: Array.from(new Set([...(a.tags || []), ...(b.tags || [])])).filter(Boolean),
    company: b.company || a.company || '',
    role: b.role || a.role || '',
    notes: (b.notes?.length || 0) >= (a.notes?.length || 0) ? (b.notes || a.notes || '') : a.notes,
    isContact: !!(a.isContact || b.isContact),
    frequencyDays: b.frequencyDays || a.frequencyDays || null,
    lastInteractionDate: (b.lastInteractionDate && (!a.lastInteractionDate || b.lastInteractionDate > a.lastInteractionDate)) ? b.lastInteractionDate : (a.lastInteractionDate || b.lastInteractionDate || null),
    updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0, Date.now())
  });

  const map = new Map();
  for (const c of localArr) {
    if (!c || typeof c !== 'object') continue;
    const norm = (c.name || '').trim().toLowerCase();
    if ((c.personId && (deletedPids[c.personId] || mergedPids[c.personId])) || (norm && (deletedPids[norm] || mergedPids[norm]))) continue;
    map.set(keyFor(c), c);
  }

  let added = 0, updated = 0, localShielded = false;
  for (const rc of remoteArr) {
    if (!rc || typeof rc !== 'object') continue;
    const norm = (rc.name || '').trim().toLowerCase();
    if ((rc.personId && deletedPids[rc.personId]) || (norm && deletedPids[norm])) { localShielded = true; continue; }
    const mi = (rc.personId && mergedPids[rc.personId]) || (norm && mergedPids[norm]);
    if (mi?.targetPid) {
      for (const [mk, ex] of map) {
        if (ex.personId === mi.targetPid || (ex.name || '').trim().toLowerCase() === (mi.targetName || '').trim().toLowerCase()) {
          map.set(mk, mergePair(ex, rc)); break;
        }
      }
      localShielded = true; continue;
    }
    const rk = keyFor(rc);
    let hit = map.has(rk) ? rk : null;
    if (!hit) {
      const rp = (rc.phones || []).map((p) => String(p).replace(/\D+/g, '')).filter((p) => p.length >= 7);
      const re = (rc.emails || []).map((e) => String(e).trim().toLowerCase()).filter(Boolean);
      for (const [mk, ex] of map) {
        if ((norm && (ex.name || '').trim().toLowerCase() === norm) || (rc.personId && ex.personId === rc.personId)) { hit = mk; break; }
        const ep = (ex.phones || []).map((p) => String(p).replace(/\D+/g, '')).filter((p) => p.length >= 7);
        if (rp.some((a) => ep.some((b) => a.endsWith(b.slice(-10)) || b.endsWith(a.slice(-10))))) { hit = mk; break; }
        const ee = (ex.emails || []).map((e) => String(e).trim().toLowerCase()).filter(Boolean);
        if (re.some((e) => ee.includes(e))) { hit = mk; break; }
      }
    }
    if (hit) { map.set(hit, mergePair(map.get(hit), rc)); updated++; }
    else { map.set(rk, rc); added++; }
  }
  const merged = Array.from(map.values());
  const str = JSON.stringify(merged);
  return { str, applied: added > 0 || updated > 0 || curLocalVal !== str, newer: localShielded || merged.length !== remoteArr.length || curLocalVal !== str };
}

function mergeDayArrays(k, localDay, remoteDay, localTs, remoteTs, localPayload, remotePayload, delTaskMap, taskLocMap) {
  const curDs = k.startsWith('td_') ? k.slice(3) : k.slice(4);
  const movedElsewhere = (tid) => Boolean(tid && taskLocMap[tid]?.dateStr && taskLocMap[tid].dateStr !== curDs);
  const onOtherDate = (field, id, payload) => {
    if (!id || !payload) return false;
    for (const pk in payload) {
      if (pk === k || (!pk.startsWith('td_') && !pk.startsWith('tdw_')) || pk.startsWith('td_pj_') || pk.startsWith('td_pert_')) continue;
      const po = parseSafe(payload[pk]);
      if (Array.isArray(po?.[field]) && po[field].some((x) => x?.id === id)) return true;
    }
    return false;
  };
  const mergeList = (lArr, rArr, field, checkDeleted) => {
    const m = new Map();
    const ok = (x) => x?.id && (!checkDeleted || (!delTaskMap[x.id] && !movedElsewhere(x.id)));
    if (remoteTs > localTs + 500) {
      rArr.filter(ok).forEach((r) => m.set(r.id, r));
      lArr.filter(ok).forEach((l) => {
        if (m.has(l.id)) m.set(l.id, { ...l, ...m.get(l.id) });
        else if (!onOtherDate(field, l.id, remotePayload) && (l.updatedAt || localTs) > remoteTs) m.set(l.id, l);
      });
    } else if (localTs > remoteTs + 500) {
      lArr.filter(ok).forEach((l) => m.set(l.id, l));
      rArr.filter(ok).forEach((r) => {
        if (m.has(r.id)) m.set(r.id, { ...r, ...m.get(r.id) });
        else if (!onOtherDate(field, r.id, localPayload) && (r.updatedAt || remoteTs) > localTs) m.set(r.id, r);
      });
    } else {
      lArr.filter(ok).forEach((l) => { if (!onOtherDate(field, l.id, remotePayload)) m.set(l.id, l); });
      rArr.filter(ok).forEach((r) => {
        if (m.has(r.id)) { const l = m.get(r.id); m.set(r.id, remoteTs > localTs ? { ...l, ...r } : { ...r, ...l }); }
        else if (!onOtherDate(field, r.id, localPayload)) m.set(r.id, r);
      });
    }
    return Array.from(m.values());
  };

  const mergedTasks = mergeList(localDay.tasks || [], remoteDay.tasks || [], 'tasks', true);
  const mergedLearnings = mergeList(localDay.learnings || [], remoteDay.learnings || [], 'learnings', false);
  const hMap = new Map();
  (localDay.habits || []).forEach((h) => { const id = typeof h === 'object' ? (h.id || h.name) : String(h); if (id) hMap.set(id, h); });
  (remoteDay.habits || []).forEach((rh) => {
    const id = typeof rh === 'object' ? (rh.id || rh.name) : String(rh);
    if (id && (!hMap.has(id) || remoteTs > localTs + 500)) hMap.set(id, rh);
  });
  const pickStr = (lv, rv) => (remoteTs > localTs + 500) ? (rv || lv || '') : (lv || rv || '');
  return {
    ...localDay, ...remoteDay,
    tasks: mergedTasks,
    learnings: mergedLearnings,
    habits: Array.from(hMap.values()),
    notes: pickStr(localDay.notes, remoteDay.notes),
    dayTitle: pickStr(localDay.dayTitle, remoteDay.dayTitle),
    holiday: !!(localDay.holiday || remoteDay.holiday)
  };
}

/** Schema-driven reconciliation of all syncable entity families with tombstones & move guards. */
export function mergePayloads(localPayload, remotePayload, remoteUpdatedAt, storage = appStorage) {
  const localTsMap = localPayload?._meta_timestamps ? { ...localPayload._meta_timestamps } : getLocalTimestamps();
  const localDelMap = localPayload?._meta_deleted ? { ...localPayload._meta_deleted } : getLocalDeletedKeys();
  const remoteTsMap = remotePayload?._meta_timestamps || {};
  const remoteDelMap = remotePayload?._meta_deleted || {};
  const remoteDefTs = remoteUpdatedAt ? new Date(remoteUpdatedAt).getTime() : 0;

  const mergedItems = {};
  const mergedTimestamps = { ...localTsMap };
  const mergedDeleted = { ...localDelMap };
  let hasLocalNewerChanges = false;
  let localAppliedRemoteChanges = false;

  const delTaskMap = parseSafe(localPayload?.tp_deleted_task_ids || storage.getItem(KEYS.DELETED_TASK_IDS) || remotePayload?.tp_deleted_task_ids, {});
  const taskLocMap = parseSafe(localPayload?.tp_task_locations || storage.getItem(KEYS.TASK_LOCATIONS) || remotePayload?.tp_task_locations, {});

  const allKeys = new Set([
    ...Object.keys(localPayload || {}).filter(isSyncableKey),
    ...Object.keys(remotePayload || {}).filter(isSyncableKey),
    ...Object.keys(localDelMap).filter(isSyncableKey),
    ...Object.keys(remoteDelMap).filter(isSyncableKey)
  ]);

  const applyRecency = (k, curLocal, remoteStr, lTs, rTs) => {
    if (remoteStr !== null && (curLocal === null || curLocal === undefined || rTs > lTs + 500)) {
      if (remoteStr !== curLocal) { storage.setItem(k, remoteStr, { silent: true }); localAppliedRemoteChanges = true; }
      mergedItems[k] = remoteStr;
      mergedTimestamps[k] = rTs;
    } else if (curLocal !== null && curLocal !== undefined) {
      mergedItems[k] = curLocal;
      mergedTimestamps[k] = lTs || Date.now();
      if (curLocal !== remoteStr) hasLocalNewerChanges = true;
    }
  };

  for (const k of allKeys) {
    let curLocalVal = localPayload?.[k] !== undefined ? asStr(localPayload[k]) : storage.getItem(k);
    let remoteStrVal = remotePayload?.[k] !== undefined ? asStr(remotePayload[k]) : null;
    const localTs = localTsMap[k] || 0;
    const remoteTs = remoteTsMap[k] || (remoteStrVal !== null ? remoteDefTs : 0);
    const effDelTs = Math.max(localDelMap[k] || 0, remoteDelMap[k] || 0);
    const effEditTs = Math.max(localTs, remoteTs);

    if (k.startsWith(KEYS.PERT_PREFIX)) {
      const lp = parseSafe(curLocalVal, {}), rp = parseSafe(remoteStrVal, {});
      if ((lp.activities?.length || 0) > 0 && (rp.activities?.length || 0) === 0) {
        mergedItems[k] = curLocalVal; mergedTimestamps[k] = Math.max(localTs, Date.now()); hasLocalNewerChanges = true; continue;
      }
    }
    if (k === KEYS.CONTACTS) {
      const res = mergeContacts(curLocalVal, remoteStrVal, localPayload, remotePayload, storage);
      if (res) {
        if (res.applied) { storage.setItem(k, res.str, { silent: true }); localAppliedRemoteChanges = true; }
        if (res.newer) hasLocalNewerChanges = true;
        mergedItems[k] = res.str;
        mergedTimestamps[k] = Math.max(localTs, remoteTs, Date.now());
      }
      continue;
    }
    if (k === KEYS.PEOPLE_META) {
      const lm = parseSafe(curLocalVal, {}), rm = parseSafe(remoteStrVal, {});
      const mm = {
        ...lm, ...rm,
        customTags: Array.from(new Set([...(lm.customTags || []), ...(rm.customTags || [])])).filter(Boolean),
        profiles: { ...(lm.profiles || {}), ...(rm.profiles || {}) },
        mergedPersonIds: { ...(rm.mergedPersonIds || {}), ...(lm.mergedPersonIds || {}) },
        deletedPersonIds: { ...(rm.deletedPersonIds || {}), ...(lm.deletedPersonIds || {}) }
      };
      const str = JSON.stringify(mm);
      if (str !== curLocalVal) { storage.setItem(k, str, { silent: true }); localAppliedRemoteChanges = true; }
      if (mm.customTags.length > (rm.customTags || []).length || Object.keys(mm.profiles).length > Object.keys(rm.profiles || {}).length) hasLocalNewerChanges = true;
      mergedItems[k] = str; mergedTimestamps[k] = Math.max(localTs, remoteTs, Date.now()); continue;
    }
    if (k.startsWith(KEYS.PJ_PREFIX)) {
      const ld = parseSafe(curLocalVal), rd = parseSafe(remoteStrVal);
      if (ld && rd && Array.isArray(ld.encounters) && Array.isArray(rd.encounters)) {
        const seen = new Set(), merged = [];
        [...ld.encounters, ...rd.encounters].forEach((e) => {
          const eid = e?.encounterId || `${e?.personId}_${e?.time || ''}_${e?.type || ''}`;
          if (e && !seen.has(eid)) { seen.add(eid); merged.push(e); }
        });
        const str = JSON.stringify({ ...ld, ...rd, encounters: merged });
        if (merged.length > rd.encounters.length) hasLocalNewerChanges = true;
        if (merged.length > ld.encounters.length || curLocalVal !== str) { storage.setItem(k, str, { silent: true }); localAppliedRemoteChanges = true; }
        mergedItems[k] = str; mergedTimestamps[k] = Math.max(localTs, remoteTs, Date.now()); continue;
      }
    }
    if (k === KEYS.DELETED_TASK_IDS) {
      const str = JSON.stringify({ ...parseSafe(remoteStrVal, {}), ...parseSafe(curLocalVal, {}) });
      storage.setItem(k, str, { silent: true });
      mergedItems[k] = str; mergedTimestamps[k] = Math.max(localTs, remoteTs, Date.now()); continue;
    }
    if (k === KEYS.TASK_LOCATIONS) {
      const ll = parseSafe(curLocalVal, {}), mergedLoc = { ...parseSafe(remoteStrVal, {}) };
      for (const tid in ll) if (!mergedLoc[tid] || (ll[tid].ts || 0) >= (mergedLoc[tid].ts || 0)) mergedLoc[tid] = ll[tid];
      const str = JSON.stringify(mergedLoc);
      storage.setItem(k, str, { silent: true });
      mergedItems[k] = str; mergedTimestamps[k] = Math.max(localTs, remoteTs, Date.now()); continue;
    }

    if (k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) {
      const prune = (s) => {
        const obj = parseSafe(s);
        if (!Array.isArray(obj?.tasks) || !Object.keys(delTaskMap).length) return s;
        const kept = obj.tasks.filter((t) => t?.id && !delTaskMap[t.id]);
        return kept.length === obj.tasks.length ? s : JSON.stringify({ ...obj, tasks: kept });
      };
      remoteStrVal = prune(remoteStrVal);
      const nextL = prune(curLocalVal);
      if (nextL !== curLocalVal && nextL) { curLocalVal = nextL; storage.setItem(k, nextL, { silent: true }); }
    }

    if (localTs > 0 && (Date.now() - localTs) < 4000 && curLocalVal !== null && curLocalVal !== undefined) {
      mergedItems[k] = curLocalVal; mergedTimestamps[k] = localTs; hasLocalNewerChanges = true; continue;
    }
    if (effDelTs > 0 && effDelTs >= effEditTs) {
      mergedDeleted[k] = effDelTs;
      delete mergedTimestamps[k];
      if (curLocalVal !== null && curLocalVal !== undefined) { storage.removeItem(k, { silent: true }); localAppliedRemoteChanges = true; }
      continue;
    }
    if (k.startsWith('tsk_')) {
      const tid = k.slice(4);
      if (delTaskMap[tid]) {
        if (curLocalVal !== null) { storage.removeItem(k, { silent: true }); localAppliedRemoteChanges = true; }
        mergedDeleted[k] = Math.max(effDelTs, Date.now()); delete mergedTimestamps[k]; continue;
      }
      const lt = parseSafe(curLocalVal), rt = parseSafe(remoteStrVal);
      const lT = Math.max(localTs, lt?.updatedAt || 0, lt?.movedAt || 0);
      const rT = Math.max(remoteTs, rt?.updatedAt || 0, rt?.movedAt || 0);
      if (remoteStrVal !== null && (curLocalVal === null || curLocalVal === undefined || rT > lT)) {
        if (remoteStrVal !== curLocalVal) { storage.setItem(k, remoteStrVal, { silent: true }); localAppliedRemoteChanges = true; if (rt?.dateStr) recordTaskLocation(tid, rt.dateStr, rT); }
        mergedItems[k] = remoteStrVal; mergedTimestamps[k] = rT;
      } else if (curLocalVal !== null && curLocalVal !== undefined) {
        mergedItems[k] = curLocalVal; mergedTimestamps[k] = lT || Date.now();
        if (curLocalVal !== remoteStrVal) hasLocalNewerChanges = true;
      }
      continue;
    }
    if (k.startsWith('lrn_')) {
      const ll = parseSafe(curLocalVal), rl = parseSafe(remoteStrVal);
      applyRecency(k, curLocalVal, remoteStrVal, Math.max(localTs, ll?.updatedAt || 0), Math.max(remoteTs, rl?.updatedAt || 0));
      continue;
    }
    if (/^(note_|hlog_|ctc_|int_|hdef_)/.test(k)) {
      applyRecency(k, curLocalVal, remoteStrVal, localTs, remoteTs); continue;
    }
    if ((/^td_\d{4}-\d{2}-\d{2}$/.test(k) || /^tdw_\d{4}-W\d{2}$/.test(k)) && curLocalVal !== null && remoteStrVal !== null) {
      const ld = parseSafe(curLocalVal), rd = parseSafe(remoteStrVal);
      if (ld && rd) {
        const mergedStr = JSON.stringify(mergeDayArrays(k, ld, rd, localTs, remoteTs, localPayload, remotePayload, delTaskMap, taskLocMap));
        if (mergedStr !== curLocalVal) { storage.setItem(k, mergedStr, { silent: true }); localAppliedRemoteChanges = true; }
        if (mergedStr !== remoteStrVal) hasLocalNewerChanges = true;
        mergedItems[k] = mergedStr; mergedTimestamps[k] = Math.max(localTs, remoteTs, Date.now()); continue;
      }
    }
    applyRecency(k, curLocalVal, remoteStrVal, localTs, remoteTs);
  }

  if (deduplicateTasksAndLearnings(mergedItems, mergedTimestamps, taskLocMap, delTaskMap, storage)) localAppliedRemoteChanges = true;
  setJsonLS(KEYS.KEY_TIMESTAMPS, mergedTimestamps);
  setJsonLS(KEYS.KEY_DELETED, mergedDeleted);

  for (const mk in mergedItems) {
    if (!/^td_\d{4}-\d{2}-\d{2}$/.test(mk)) continue;
    const ds = mk.slice(3);
    const dObj = parseSafe(mergedItems[mk]);
    if (!Array.isArray(dObj?.tasks)) continue;
    let dirty = false;
    const filtered = dObj.tasks.filter((t) => {
      if (!t?.id || delTaskMap[t.id]) { dirty = true; return false; }
      const discrete = parseSafe(mergedItems[`tsk_${t.id}`] || storage.getItem(`tsk_${t.id}`));
      if (discrete?.dateStr && discrete.dateStr !== ds) { dirty = true; return false; }
      return true;
    });
    for (const ek in mergedItems) {
      if (!ek.startsWith('tsk_')) continue;
      const tid = ek.slice(4);
      if (delTaskMap[tid]) continue;
      const tObj = parseSafe(mergedItems[ek]);
      if (tObj?.dateStr === ds && !filtered.some((x) => x.id === tid)) { filtered.push(tObj); dirty = true; }
    }
    if (dirty) {
      dObj.tasks = filtered;
      const upd = JSON.stringify(dObj);
      mergedItems[mk] = upd;
      storage.setItem(mk, upd, { silent: true });
      localAppliedRemoteChanges = true;
    }
  }
  mergedItems._meta_timestamps = mergedTimestamps;
  mergedItems._meta_deleted = mergedDeleted;
  return { mergedPayload: mergedItems, hasLocalNewerChanges, localAppliedRemoteChanges };
}

function setSyncStatus(st, msg, detail) {
  const dot = document.getElementById('syncStatusDot');
  const btn = document.getElementById('btnCloudSync');
  const banner = document.getElementById('syncStatusBanner');
  if (dot) dot.className = `sync-status-dot ${st === 'connected' ? 'active' : (st === 'syncing' || st === 'error' ? st : '')}`;
  if (btn) btn.title = `Cloud Sync: ${msg || st}`;
  if (banner) banner.className = `sync-status-banner ${st}`;
  const bTxt = document.getElementById('syncBannerText');
  const dTxt = document.getElementById('syncDetailText');
  if (bTxt && msg) bTxt.textContent = msg;
  if (dTxt && detail) dTxt.textContent = detail;
}

function applyIncomingPayload(remotePayload, remoteUpdatedAt, force = false) {
  if (!remotePayload || typeof remotePayload !== 'object') return;
  if (!force && (remotePayload._senderId === CLIENT_SESSION_ID || (remoteUpdatedAt && remoteUpdatedAt === lastAppliedRemoteUpdatedAt))) return;
  isApplyingRemoteUpdate = true;
  try {
    const { hasLocalNewerChanges, localAppliedRemoteChanges } = mergePayloads(collectSyncPayload(), remotePayload, remoteUpdatedAt);
    lastAppliedRemoteUpdatedAt = remoteUpdatedAt;
    if (localAppliedRemoteChanges) emit('sync:applied', { skipActiveEditor: isUserEditing() });
    setSyncStatus('connected', 'Live Sync Active', localAppliedRemoteChanges ? 'Applied remote updates' : 'Synced with cloud');
    const lt = document.getElementById('syncLastTime');
    if (lt) lt.textContent = new Date().toLocaleTimeString();
    if (hasLocalNewerChanges && hasPendingLocalEdits) scheduleCloudPush(300);
  } finally {
    setTimeout(() => { isApplyingRemoteUpdate = false; }, 200);
  }
}

export async function pushToCloud() {
  if (!supabaseClient || isApplyingRemoteUpdate || isTabResuming) return;
  if (!hasPendingLocalEdits && lastAppliedRemoteUpdatedAt) return;
  setSyncStatus('syncing', 'Syncing to cloud...', 'Merging and uploading updates to Supabase');
  for (let attempt = 0; attempt < 3; attempt++) {
    let remoteRow = null;
    try {
      const { data } = await supabaseClient.from('app_sync').select('data, updated_at').eq('id', 'primary').maybeSingle();
      remoteRow = data;
    } catch {}
    const { mergedPayload, localAppliedRemoteChanges } = mergePayloads(collectSyncPayload(), remoteRow?.data || {}, remoteRow?.updated_at);
    if (localAppliedRemoteChanges) emit('sync:applied', { skipActiveEditor: isUserEditing() });
    mergedPayload._senderId = CLIENT_SESSION_ID;
    const nowIso = new Date().toISOString();
    const q = remoteRow?.updated_at
      ? supabaseClient.from('app_sync').update({ data: mergedPayload, updated_at: nowIso }).eq('id', 'primary').eq('updated_at', remoteRow.updated_at).select('updated_at')
      : supabaseClient.from('app_sync').insert({ id: 'primary', data: mergedPayload, updated_at: nowIso }).select('updated_at');
    const { data: res, error } = await q;
    if (error && remoteRow?.updated_at) return setSyncStatus('error', 'Sync Error', error.message);
    if (error || !res?.length) { await new Promise((r) => setTimeout(r, 100 + Math.random() * 200)); continue; }
    lastAppliedRemoteUpdatedAt = res[0]?.updated_at || nowIso;
    hasPendingLocalEdits = false;
    setSyncStatus('connected', 'Live Sync Active', 'Connected & synced in real-time');
    const lt = document.getElementById('syncLastTime');
    if (lt) lt.textContent = new Date().toLocaleTimeString();
    return;
  }
  setSyncStatus('syncing', 'Sync Retrying...', 'High concurrency detected, retrying...');
  scheduleCloudPush(1500);
}

export function scheduleCloudPush(delay = 1000) {
  if (isTabResuming) return;
  clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => pushToCloud(), delay);
}

export async function pollCheckRemote(forcePull = false) {
  if (!supabaseClient || isApplyingRemoteUpdate) return;
  try {
    const { data } = await supabaseClient.from('app_sync').select('updated_at').eq('id', 'primary').maybeSingle();
    if (data?.updated_at && (forcePull || data.updated_at !== lastAppliedRemoteUpdatedAt)) {
      const full = await supabaseClient.from('app_sync').select('data, updated_at').eq('id', 'primary').maybeSingle();
      if (full.data?.data) applyIncomingPayload(full.data.data, full.data.updated_at, forcePull);
    }
  } catch {}
}

function subscribeRealtime() {
  if (!supabaseClient) return;
  try { if (realtimeChannel) supabaseClient.removeChannel(realtimeChannel); } catch {}
  realtimeChannel = supabaseClient.channel(`realtime_app_sync_${Date.now()}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_sync', filter: 'id=eq.primary' }, (p) => {
      if (p.new?.data && p.new.data._senderId !== CLIENT_SESSION_ID) applyIncomingPayload(p.new.data, p.new.updated_at);
    })
    .subscribe((st) => {
      if (st === 'SUBSCRIBED') setSyncStatus('connected', 'Live Sync Active', 'Listening for real-time changes');
      else if (st === 'CLOSED' || st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') {
        setSyncStatus('syncing', 'Reconnecting...', 'Connection interrupted, reconnecting...');
        setTimeout(() => { if (document.visibilityState === 'visible') subscribeRealtime(); }, 3000);
      }
    });
}

export async function initCloudSync() {
  setStorageMutationHook((op, k) => {
    if (isApplyingRemoteUpdate || !isSyncableKey(k)) return;
    const now = Date.now();
    if (op === 'set') { clearLocalDeletedKey(k); setLocalKeyTimestamp(k, now); scheduleCloudPush(1000); }
    else { recordLocalDeletedKey(k, now); setLocalKeyTimestamp(k, now); scheduleCloudPush(50); }
    hasPendingLocalEdits = true;
  });
  on('sync:schedule', (ms) => { hasPendingLocalEdits = true; scheduleCloudPush(ms || 100); });
  if (!globalThis.supabase?.createClient) return setSyncStatus('error', 'SDK Missing', 'Could not load Supabase client');
  await idbReadyPromise;
  try {
    supabaseClient = globalThis.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
    setSyncStatus('syncing', 'Connecting to Cloud...', 'Checking database for sync data');
    const { data, error } = await supabaseClient.from('app_sync').select('data, updated_at').eq('id', 'primary').maybeSingle();
    const localCount = Object.keys(collectSyncPayload()).filter(isSyncableKey).length;
    const remoteKeys = Object.keys(data?.data || {}).filter(isSyncableKey);
    if (error) setSyncStatus('error', 'Connection Error', error.message);
    else if (remoteKeys.length) applyIncomingPayload(data.data, data.updated_at);
    else if (localCount && hasPendingLocalEdits) await pushToCloud();
    else setSyncStatus('connected', 'Live Sync Active', 'Connected & ready to sync');

    subscribeRealtime();
    const flushExit = () => {
      flushDebounced();
      clearTimeout(cloudPushTimer);
      if (!hasPendingLocalEdits || !globalThis.fetch) return;
      const payload = { ...collectSyncPayload(), _senderId: CLIENT_SESSION_ID };
      fetch(`${SUPABASE_CONFIG.url}/rest/v1/app_sync?on_conflict=id`, {
        method: 'POST',
        headers: { apikey: SUPABASE_CONFIG.anonKey, Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({ id: 'primary', data: payload, updated_at: new Date().toISOString() }),
        keepalive: true
      }).then(() => { hasPendingLocalEdits = false; }).catch(() => {});
    };
    const onResume = () => {
      isTabResuming = true; clearTimeout(cloudPushTimer);
      if (!realtimeChannel || realtimeChannel.state !== 'joined') subscribeRealtime();
      pollCheckRemote(false).finally(() => setTimeout(() => { isTabResuming = false; }, 400));
    };
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' ? onResume() : flushExit());
    window.addEventListener('pageshow', onResume);
    window.addEventListener('pagehide', flushExit);
    window.addEventListener('beforeunload', flushExit);
    window.addEventListener('focus', () => pollCheckRemote(false));
    window.addEventListener('online', () => { subscribeRealtime(); pollCheckRemote(false); });
    setInterval(() => { if (document.visibilityState === 'visible') pollCheckRemote(false); }, 25000);
  } catch (e) { setSyncStatus('error', 'Init Error', e.message); }
}

export function bindCloudSyncModalEvents(openAccountFn) {
  document.getElementById('btnCloudSync')?.addEventListener('click', () => {
    const ov = document.getElementById('cloudSyncModalOverlay');
    ov?.classList.add('active', 'visible');
  });
  document.getElementById('btnCloudSyncClose')?.addEventListener('click', () => {
    document.getElementById('cloudSyncModalOverlay')?.classList.remove('active', 'visible');
  });
  document.getElementById('cloudSyncModalOverlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'cloudSyncModalOverlay') e.currentTarget.classList.remove('active', 'visible');
  });
  document.getElementById('btnAccountSettingsOpen')?.addEventListener('click', () => {
    document.getElementById('cloudSyncModalOverlay')?.classList.remove('active', 'visible');
    openAccountFn?.(false);
  });
  document.getElementById('btnForceSync')?.addEventListener('click', async (e) => {
    const b = e.currentTarget, t = b.textContent; b.disabled = true; b.textContent = 'Syncing...';
    try { await pollCheckRemote(true); if (hasPendingLocalEdits) await pushToCloud(); setSyncStatus('connected', 'Sync Complete', 'Local and cloud synchronized'); }
    catch (err) { setSyncStatus('error', 'Sync Failed', err?.message || String(err)); }
    finally { b.disabled = false; b.textContent = t; }
  });
  document.getElementById('btnForcePull')?.addEventListener('click', async (e) => {
    const b = e.currentTarget, t = b.textContent; b.disabled = true; b.textContent = 'Pulling...';
    try { await pollCheckRemote(true); setSyncStatus('connected', 'Pull Complete', 'Latest cloud data loaded'); }
    catch (err) { setSyncStatus('error', 'Pull Failed', err?.message || String(err)); }
    finally { b.disabled = false; b.textContent = t; }
  });
}
