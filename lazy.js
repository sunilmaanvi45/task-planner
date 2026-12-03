/** Lazy-loaded feature modules: Eisenhower Matrix, Week Timeblocks, PERT, Panchanga, People CRM, Today Agenda, Time Machine & Cloud Sync. */
import {
  KEYS, IDB_CONFIG, SUPABASE_CONFIG, MIME, ACTIVITY_COLORS, QUADRANT_KEYS,
  DEFAULT_QUAD_LABELS, DEFAULT_SUB_LABELS, EISEN_TAGS, TAG_META, TAG_RANK, DEFAULT_BUILTIN_PRESETS,
  PJ_TAGS, PJ_TAG_META, PJ_RELATION_OPTIONS, PJ_DEMEANOR_OPTIONS, TIMEBLOCK_DEFS,
  state, on, emit, flushDebounced, isUserEditing,
  formatDateStr, getTodayStr, getFormattedDate, getShortDate, addDaysToDateStr, computeWeeksForMonth,
  genUniqueId, escapeHtml, escapeAttr, firstLineOf, renderMarkdown,
  el, showToast, showSaved, copyToClipboard, ModalStack, PopManager, loadScriptOnce, exportElementPng, exportContainerPdf,
  appStorage, idbReadyPromise, setStorageMutationHook, getJsonLS, setJsonLS, getLocalTimestamps, setLocalKeyTimestamp,
  getLocalDeletedKeys, recordLocalDeletedKey, clearLocalDeletedKey, getTaskLocations, recordTaskLocation,
  getDeletedTaskIds, isDayEmpty, getData, saveData, deleteData, getWeekData, saveWeekData, getMonthData,
  findTaskByIdGlobal, pruneEisenItemGlobal, pushUndo, deduplicateTasksAndLearnings, isSyncableKey,
  iterateDateKeys, downloadJsonFile, renderCalendar, updateSingleCell, updateDetailPanel, renderTaskList,
  parseTaskTimeblock, applyTaskTimeblock, getTaskShortform,
  loadHabits, saveHabitsToStorage, getStoredHabitsForDate, getHabitCompletions, setHabitCompletion,
  getHabitStreak, getHabitDetailedStats, isHabitDueOnDate, renderHabits,
  getLearningsDueForDate, getTypeIcon, srsStatus, markLearningDone,
  getEisenData, saveEisenData, getEisenLabelTemplate, saveEisenLabelTemplate,
  loadPjContacts, savePjContacts, getPjDayData, savePjDayData, loadPjMeta, savePjMeta,
  getPjFollowUpsForDate, normalizePjName, initialsOfPj, openAccountModal, setLazyHandlers
} from './app.js';

const bindOverlay = (ovId, closeFn, ...closeBtnIds) => {
  const ov = document.getElementById(ovId);
  closeBtnIds.forEach((id) => document.getElementById(id)?.addEventListener('click', closeFn));
  ov?.addEventListener('click', (e) => { if (e.target === ov) closeFn(); });
};

// ============================================================================
// 1. CLOUD SYNC (SUPABASE REALTIME + LAZY SDK)
// ============================================================================
const CLIENT_SESSION_ID = `client_${Math.random().toString(36).slice(2, 10)}_${Date.now()}`;
let supabaseClient = null, isApplyingRemoteUpdate = false, hasPendingLocalEdits = !!state.pendingSyncMutations;
let isTabResuming = false, lastAppliedRemoteUpdatedAt = null, cloudPushTimer = null, realtimeChannel = null;

const asStr = (v) => (v === undefined || v === null) ? null : (typeof v === 'object' ? JSON.stringify(v) : String(v));
const parseSafe = (s, fb = null) => { try { return s ? (typeof s === 'object' ? s : JSON.parse(s)) : fb; } catch { return fb; } };

export function collectSyncPayload() {
  const items = {};
  for (const k of appStorage.keys()) if (isSyncableKey(k)) { const v = appStorage.getItem(k); if (v != null) items[k] = v; }
  try {
    const ls = globalThis.localStorage;
    for (let i = 0; ls && i < ls.length; i++) { const k = ls.key(i); if (isSyncableKey(k) && items[k] === undefined) items[k] = ls.getItem(k); }
  } catch {}
  items._meta_timestamps = getLocalTimestamps();
  items._meta_deleted = getLocalDeletedKeys();
  return items;
}

function mergeContacts(curLocalVal, remoteStrVal, localPayload, remotePayload, storage) {
  const localArr = Array.isArray(parseSafe(curLocalVal, [])) ? parseSafe(curLocalVal, []) : [];
  const remoteArr = Array.isArray(parseSafe(remoteStrVal, [])) ? parseSafe(remoteStrVal, []) : [];
  if (!localArr.length && !remoteArr.length) return (curLocalVal || remoteStrVal) ? { str: '[]', applied: false, newer: false } : null;
  const lMeta = parseSafe(localPayload?.tp_people_meta || storage.getItem(KEYS.PEOPLE_META), {});
  const rMeta = parseSafe(remotePayload?.tp_people_meta, {});
  const mergedPids = { ...rMeta.mergedPersonIds, ...lMeta.mergedPersonIds }, deletedPids = { ...rMeta.deletedPersonIds, ...lMeta.deletedPersonIds };
  const keyFor = (c) => c.personId ? `id:${c.personId}` : (c.name?.trim() ? `name:${c.name.trim().toLowerCase()}` : (c.phones?.[0] ? `phone:${String(c.phones[0]).replace(/\D+/g, '')}` : (c.emails?.[0] ? `email:${String(c.emails[0]).trim().toLowerCase()}` : `raw:${Math.random()}`)));
  const mergePair = (a, b) => ({
    ...a, ...b, personId: a.personId || b.personId || `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: (a.name?.length || 0) >= (b.name?.length || 0) ? (a.name || b.name || '') : b.name,
    phones: Array.from(new Set([...(a.phones || []), ...(b.phones || [])])).filter(Boolean),
    emails: Array.from(new Set([...(a.emails || []), ...(b.emails || [])])).filter(Boolean),
    tags: Array.from(new Set([...(a.tags || []), ...(b.tags || [])])).filter(Boolean),
    company: b.company || a.company || '', role: b.role || a.role || '',
    notes: (b.notes?.length || 0) >= (a.notes?.length || 0) ? (b.notes || a.notes || '') : a.notes,
    isContact: !!(a.isContact || b.isContact), frequencyDays: b.frequencyDays || a.frequencyDays || null,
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
      for (const [mk, ex] of map) if (ex.personId === mi.targetPid || (ex.name || '').trim().toLowerCase() === (mi.targetName || '').trim().toLowerCase()) { map.set(mk, mergePair(ex, rc)); break; }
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
    if (hit) { map.set(hit, mergePair(map.get(hit), rc)); updated++; } else { map.set(rk, rc); added++; }
  }
  const merged = Array.from(map.values()), str = JSON.stringify(merged);
  return { str, applied: added > 0 || updated > 0 || curLocalVal !== str, newer: localShielded || merged.length !== remoteArr.length || curLocalVal !== str };
}

function mergeDayArrays(k, localDay, remoteDay, localTs, remoteTs, localPayload, remotePayload, delTaskMap, taskLocMap) {
  const curDs = k.startsWith('td_') ? k.slice(3) : k.slice(4);
  const movedElsewhere = (tid) => Boolean(tid && taskLocMap[tid]?.dateStr && taskLocMap[tid].dateStr !== curDs);
  const onOtherDate = (field, id, payload) => {
    if (!id || !payload) return false;
    for (const pk in payload) {
      if (pk === k || (!pk.startsWith('td_') && !pk.startsWith('tdw_')) || pk.startsWith('td_pj_') || pk.startsWith('td_pert_')) continue;
      const po = parseSafe(payload[pk]); if (Array.isArray(po?.[field]) && po[field].some((x) => x?.id === id)) return true;
    }
    return false;
  };
  const mergeList = (lArr, rArr, field, checkDel) => {
    const m = new Map(), ok = (x) => x?.id && (!checkDel || (!delTaskMap[x.id] && !movedElsewhere(x.id)));
    if (remoteTs > localTs + 500) {
      rArr.filter(ok).forEach((r) => m.set(r.id, r));
      lArr.filter(ok).forEach((l) => { if (m.has(l.id)) m.set(l.id, { ...l, ...m.get(l.id) }); else if (!onOtherDate(field, l.id, remotePayload) && (l.updatedAt || localTs) > remoteTs) m.set(l.id, l); });
    } else if (localTs > remoteTs + 500) {
      lArr.filter(ok).forEach((l) => m.set(l.id, l));
      rArr.filter(ok).forEach((r) => { if (m.has(r.id)) m.set(r.id, { ...r, ...m.get(r.id) }); else if (!onOtherDate(field, r.id, localPayload) && (r.updatedAt || remoteTs) > localTs) m.set(r.id, r); });
    } else {
      lArr.filter(ok).forEach((l) => { if (!onOtherDate(field, l.id, remotePayload)) m.set(l.id, l); });
      rArr.filter(ok).forEach((r) => { if (m.has(r.id)) { const l = m.get(r.id); m.set(r.id, remoteTs > localTs ? { ...l, ...r } : { ...r, ...l }); } else if (!onOtherDate(field, r.id, localPayload)) m.set(r.id, r); });
    }
    return Array.from(m.values());
  };
  const hMap = new Map();
  (localDay.habits || []).forEach((h) => { const id = typeof h === 'object' ? (h.id || h.name) : String(h); if (id) hMap.set(id, h); });
  (remoteDay.habits || []).forEach((rh) => { const id = typeof rh === 'object' ? (rh.id || rh.name) : String(rh); if (id && (!hMap.has(id) || remoteTs > localTs + 500)) hMap.set(id, rh); });
  const pickStr = (lv, rv) => (remoteTs > localTs + 500) ? (rv || lv || '') : (lv || rv || '');
  return { ...localDay, ...remoteDay, tasks: mergeList(localDay.tasks || [], remoteDay.tasks || [], 'tasks', true), learnings: mergeList(localDay.learnings || [], remoteDay.learnings || [], 'learnings', false), habits: Array.from(hMap.values()), notes: pickStr(localDay.notes, remoteDay.notes), dayTitle: pickStr(localDay.dayTitle, remoteDay.dayTitle), holiday: !!(localDay.holiday || remoteDay.holiday) };
}

export function mergePayloads(localPayload, remotePayload, remoteUpdatedAt, storage = appStorage) {
  const localTsMap = localPayload?._meta_timestamps ? { ...localPayload._meta_timestamps } : getLocalTimestamps();
  const localDelMap = localPayload?._meta_deleted ? { ...localPayload._meta_deleted } : getLocalDeletedKeys();
  const remoteTsMap = remotePayload?._meta_timestamps || {}, remoteDelMap = remotePayload?._meta_deleted || {};
  const remoteDefTs = remoteUpdatedAt ? new Date(remoteUpdatedAt).getTime() : 0;
  const mergedItems = {}, mergedTimestamps = { ...localTsMap }, mergedDeleted = { ...localDelMap };
  let hasLocalNewerChanges = false, localAppliedRemoteChanges = false;
  const delTaskMap = parseSafe(localPayload?.tp_deleted_task_ids || storage.getItem(KEYS.DELETED_TASK_IDS) || remotePayload?.tp_deleted_task_ids, {});
  const taskLocMap = parseSafe(localPayload?.tp_task_locations || storage.getItem(KEYS.TASK_LOCATIONS) || remotePayload?.tp_task_locations, {});
  const allKeys = new Set([...Object.keys(localPayload || {}).filter(isSyncableKey), ...Object.keys(remotePayload || {}).filter(isSyncableKey), ...Object.keys(localDelMap).filter(isSyncableKey), ...Object.keys(remoteDelMap).filter(isSyncableKey)]);

  const applyRecency = (k, curLocal, remoteStr, lTs, rTs) => {
    if (remoteStr !== null && (curLocal == null || rTs > lTs + 500)) {
      if (remoteStr !== curLocal) { storage.setItem(k, remoteStr, { silent: true }); localAppliedRemoteChanges = true; }
      mergedItems[k] = remoteStr; mergedTimestamps[k] = rTs;
    } else if (curLocal != null) {
      mergedItems[k] = curLocal; mergedTimestamps[k] = lTs || Date.now();
      if (curLocal !== remoteStr) hasLocalNewerChanges = true;
    }
  };
  for (const k of allKeys) {
    let curLocalVal = localPayload?.[k] !== undefined ? asStr(localPayload[k]) : storage.getItem(k);
    let remoteStrVal = remotePayload?.[k] !== undefined ? asStr(remotePayload[k]) : null;
    const localTs = localTsMap[k] || 0, remoteTs = remoteTsMap[k] || (remoteStrVal !== null ? remoteDefTs : 0);
    const effDelTs = Math.max(localDelMap[k] || 0, remoteDelMap[k] || 0), effEditTs = Math.max(localTs, remoteTs);
    if (k.startsWith(KEYS.PERT_PREFIX)) {
      const lp = parseSafe(curLocalVal, {}), rp = parseSafe(remoteStrVal, {});
      if ((lp.activities?.length || 0) > 0 && (rp.activities?.length || 0) === 0) { mergedItems[k] = curLocalVal; mergedTimestamps[k] = Math.max(localTs, Date.now()); hasLocalNewerChanges = true; continue; }
    }
    if (k === KEYS.CONTACTS) {
      const res = mergeContacts(curLocalVal, remoteStrVal, localPayload, remotePayload, storage);
      if (res) { if (res.applied) { storage.setItem(k, res.str, { silent: true }); localAppliedRemoteChanges = true; } if (res.newer) hasLocalNewerChanges = true; mergedItems[k] = res.str; mergedTimestamps[k] = Math.max(localTs, remoteTs, Date.now()); }
      continue;
    }
    if (k === KEYS.PEOPLE_META) {
      const lm = parseSafe(curLocalVal, {}), rm = parseSafe(remoteStrVal, {});
      const mm = { ...lm, ...rm, customTags: Array.from(new Set([...(lm.customTags || []), ...(rm.customTags || [])])).filter(Boolean), profiles: { ...(lm.profiles || {}), ...(rm.profiles || {}) }, mergedPersonIds: { ...(rm.mergedPersonIds || {}), ...(lm.mergedPersonIds || {}) }, deletedPersonIds: { ...(rm.deletedPersonIds || {}), ...(lm.deletedPersonIds || {}) } };
      const str = JSON.stringify(mm);
      if (str !== curLocalVal) { storage.setItem(k, str, { silent: true }); localAppliedRemoteChanges = true; }
      if (mm.customTags.length > (rm.customTags || []).length || Object.keys(mm.profiles).length > Object.keys(rm.profiles || {}).length) hasLocalNewerChanges = true;
      mergedItems[k] = str; mergedTimestamps[k] = Math.max(localTs, remoteTs, Date.now()); continue;
    }
    if (k.startsWith(KEYS.PJ_PREFIX)) {
      const ld = parseSafe(curLocalVal), rd = parseSafe(remoteStrVal);
      if (ld && rd && Array.isArray(ld.encounters) && Array.isArray(rd.encounters)) {
        const seen = new Set(), merged = [];
        [...ld.encounters, ...rd.encounters].forEach((e) => { const eid = e?.encounterId || `${e?.personId}_${e?.time || ''}_${e?.type || ''}`; if (e && !seen.has(eid)) { seen.add(eid); merged.push(e); } });
        const str = JSON.stringify({ ...ld, ...rd, encounters: merged });
        if (merged.length > rd.encounters.length) hasLocalNewerChanges = true;
        if (merged.length > ld.encounters.length || curLocalVal !== str) { storage.setItem(k, str, { silent: true }); localAppliedRemoteChanges = true; }
        mergedItems[k] = str; mergedTimestamps[k] = Math.max(localTs, remoteTs, Date.now()); continue;
      }
    }
    if (k === KEYS.DELETED_TASK_IDS) {
      const str = JSON.stringify({ ...parseSafe(remoteStrVal, {}), ...parseSafe(curLocalVal, {}) });
      storage.setItem(k, str, { silent: true }); mergedItems[k] = str; mergedTimestamps[k] = Math.max(localTs, remoteTs, Date.now()); continue;
    }
    if (k === KEYS.TASK_LOCATIONS) {
      const ll = parseSafe(curLocalVal, {}), mergedLoc = { ...parseSafe(remoteStrVal, {}) };
      for (const tid in ll) if (!mergedLoc[tid] || (ll[tid].ts || 0) >= (mergedLoc[tid].ts || 0)) mergedLoc[tid] = ll[tid];
      const str = JSON.stringify(mergedLoc); storage.setItem(k, str, { silent: true }); mergedItems[k] = str; mergedTimestamps[k] = Math.max(localTs, remoteTs, Date.now()); continue;
    }
    if (k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) {
      const prune = (s) => { const obj = parseSafe(s); if (!Array.isArray(obj?.tasks) || !Object.keys(delTaskMap).length) return s; const kept = obj.tasks.filter((t) => t?.id && !delTaskMap[t.id]); return kept.length === obj.tasks.length ? s : JSON.stringify({ ...obj, tasks: kept }); };
      remoteStrVal = prune(remoteStrVal); const nextL = prune(curLocalVal);
      if (nextL !== curLocalVal && nextL) { curLocalVal = nextL; storage.setItem(k, nextL, { silent: true }); }
    }
    if (localTs > 0 && (Date.now() - localTs) < 4000 && curLocalVal != null) { mergedItems[k] = curLocalVal; mergedTimestamps[k] = localTs; hasLocalNewerChanges = true; continue; }
    if (effDelTs > 0 && effDelTs >= effEditTs) {
      mergedDeleted[k] = effDelTs; delete mergedTimestamps[k];
      if (curLocalVal != null) { storage.removeItem(k, { silent: true }); localAppliedRemoteChanges = true; }
      continue;
    }
    if (k.startsWith('tsk_')) {
      const tid = k.slice(4);
      if (delTaskMap[tid]) { if (curLocalVal !== null) { storage.removeItem(k, { silent: true }); localAppliedRemoteChanges = true; } mergedDeleted[k] = Math.max(effDelTs, Date.now()); delete mergedTimestamps[k]; continue; }
      const lt = parseSafe(curLocalVal), rt = parseSafe(remoteStrVal), lT = Math.max(localTs, lt?.updatedAt || 0, lt?.movedAt || 0), rT = Math.max(remoteTs, rt?.updatedAt || 0, rt?.movedAt || 0);
      if (remoteStrVal !== null && (curLocalVal == null || rT > lT)) {
        if (remoteStrVal !== curLocalVal) { storage.setItem(k, remoteStrVal, { silent: true }); localAppliedRemoteChanges = true; if (rt?.dateStr) recordTaskLocation(tid, rt.dateStr, rT); }
        mergedItems[k] = remoteStrVal; mergedTimestamps[k] = rT;
      } else if (curLocalVal != null) { mergedItems[k] = curLocalVal; mergedTimestamps[k] = lT || Date.now(); if (curLocalVal !== remoteStrVal) hasLocalNewerChanges = true; }
      continue;
    }
    if (k.startsWith('lrn_')) { const ll = parseSafe(curLocalVal), rl = parseSafe(remoteStrVal); applyRecency(k, curLocalVal, remoteStrVal, Math.max(localTs, ll?.updatedAt || 0), Math.max(remoteTs, rl?.updatedAt || 0)); continue; }
    if (/^(note_|hlog_|ctc_|int_|hdef_)/.test(k)) { applyRecency(k, curLocalVal, remoteStrVal, localTs, remoteTs); continue; }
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
  setJsonLS(KEYS.KEY_TIMESTAMPS, mergedTimestamps); setJsonLS(KEYS.KEY_DELETED, mergedDeleted);
  for (const mk in mergedItems) {
    if (!/^td_\d{4}-\d{2}-\d{2}$/.test(mk)) continue;
    const ds = mk.slice(3), dObj = parseSafe(mergedItems[mk]); if (!Array.isArray(dObj?.tasks)) continue;
    let dirty = false;
    const filtered = dObj.tasks.filter((t) => {
      if (!t?.id || delTaskMap[t.id]) { dirty = true; return false; }
      const disc = parseSafe(mergedItems[`tsk_${t.id}`] || storage.getItem(`tsk_${t.id}`));
      if (disc?.dateStr && disc.dateStr !== ds) { dirty = true; return false; }
      return true;
    });
    for (const ek in mergedItems) {
      if (!ek.startsWith('tsk_')) continue;
      const tid = ek.slice(4); if (delTaskMap[tid]) continue;
      const tObj = parseSafe(mergedItems[ek]);
      if (tObj?.dateStr === ds && !filtered.some((x) => x.id === tid)) { filtered.push(tObj); dirty = true; }
    }
    if (dirty) { dObj.tasks = filtered; const upd = JSON.stringify(dObj); mergedItems[mk] = upd; storage.setItem(mk, upd, { silent: true }); localAppliedRemoteChanges = true; }
  }
  mergedItems._meta_timestamps = mergedTimestamps; mergedItems._meta_deleted = mergedDeleted;
  return { mergedPayload: mergedItems, hasLocalNewerChanges, localAppliedRemoteChanges };
}

function setSyncStatus(st, msg, detail) {
  const dot = document.getElementById('syncStatusDot'), btn = document.getElementById('btnCloudSync'), banner = document.getElementById('syncStatusBanner');
  if (dot) dot.className = `sync-status-dot ${st === 'connected' ? 'active' : (st === 'syncing' || st === 'error' ? st : '')}`;
  if (btn) btn.title = `Cloud Sync: ${msg || st}`;
  if (banner) banner.className = `sync-status-banner ${st}`;
  const bTxt = document.getElementById('syncBannerText'), dTxt = document.getElementById('syncDetailText');
  if (bTxt && msg) bTxt.textContent = msg; if (dTxt && detail) dTxt.textContent = detail;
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
    const lt = document.getElementById('syncLastTime'); if (lt) lt.textContent = new Date().toLocaleTimeString();
    if (hasLocalNewerChanges && hasPendingLocalEdits) scheduleCloudPush(300);
  } finally { setTimeout(() => { isApplyingRemoteUpdate = false; }, 200); }
}
async function pushToCloud() {
  if (!supabaseClient || isApplyingRemoteUpdate || isTabResuming) return;
  if (!hasPendingLocalEdits && lastAppliedRemoteUpdatedAt) return;
  setSyncStatus('syncing', 'Syncing to cloud...', 'Merging and uploading updates to Supabase');
  for (let attempt = 0; attempt < 3; attempt++) {
    let remoteRow = null;
    try { const { data } = await supabaseClient.from('app_sync').select('data, updated_at').eq('id', 'primary').maybeSingle(); remoteRow = data; } catch {}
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
    lastAppliedRemoteUpdatedAt = res[0]?.updated_at || nowIso; hasPendingLocalEdits = false;
    setSyncStatus('connected', 'Live Sync Active', 'Connected & synced in real-time');
    const lt = document.getElementById('syncLastTime'); if (lt) lt.textContent = new Date().toLocaleTimeString(); return;
  }
  setSyncStatus('syncing', 'Sync Retrying...', 'High concurrency detected, retrying...'); scheduleCloudPush(1500);
}
export function scheduleCloudPush(delay = 1000) {
  if (isTabResuming) return; clearTimeout(cloudPushTimer); cloudPushTimer = setTimeout(() => pushToCloud(), delay);
}
async function pollCheckRemote(forcePull = false) {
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
    .on('postgres_changes', { event: '*', schema: 'public', table: 'app_sync', filter: 'id=eq.primary' }, (p) => { if (p.new?.data && p.new.data._senderId !== CLIENT_SESSION_ID) applyIncomingPayload(p.new.data, p.new.updated_at); })
    .subscribe((st) => {
      if (st === 'SUBSCRIBED') setSyncStatus('connected', 'Live Sync Active', 'Listening for real-time changes');
      else if (st === 'CLOSED' || st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') { setSyncStatus('syncing', 'Reconnecting...', 'Connection interrupted, reconnecting...'); setTimeout(() => { if (document.visibilityState === 'visible') subscribeRealtime(); }, 3000); }
    });
}
async function initCloudSync() {
  setStorageMutationHook((op, k) => {
    if (isApplyingRemoteUpdate || !isSyncableKey(k)) return;
    const now = Date.now();
    if (op === 'set') { clearLocalDeletedKey(k); setLocalKeyTimestamp(k, now); scheduleCloudPush(1000); }
    else { recordLocalDeletedKey(k, now); setLocalKeyTimestamp(k, now); scheduleCloudPush(50); }
    hasPendingLocalEdits = true;
  });
  on('sync:schedule', (ms) => { hasPendingLocalEdits = true; scheduleCloudPush(ms || 100); });
  if (!globalThis.supabase?.createClient) {
    try { await loadScriptOnce('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'); }
    catch { return setSyncStatus('error', 'SDK Missing', 'Could not load Supabase client'); }
  }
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
      flushDebounced(); clearTimeout(cloudPushTimer);
      if (!hasPendingLocalEdits || !globalThis.fetch) return;
      const payload = { ...collectSyncPayload(), _senderId: CLIENT_SESSION_ID };
      fetch(`${SUPABASE_CONFIG.url}/rest/v1/app_sync?on_conflict=id`, {
        method: 'POST', headers: { apikey: SUPABASE_CONFIG.anonKey, Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({ id: 'primary', data: payload, updated_at: new Date().toISOString() }), keepalive: true
      }).then(() => { hasPendingLocalEdits = false; }).catch(() => {});
    };
    const onResume = () => { isTabResuming = true; clearTimeout(cloudPushTimer); if (!realtimeChannel || realtimeChannel.state !== 'joined') subscribeRealtime(); pollCheckRemote(false).finally(() => setTimeout(() => { isTabResuming = false; }, 400)); };
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' ? onResume() : flushExit());
    window.addEventListener('pageshow', onResume); window.addEventListener('pagehide', flushExit); window.addEventListener('beforeunload', flushExit);
    window.addEventListener('focus', () => pollCheckRemote(false)); window.addEventListener('online', () => { subscribeRealtime(); pollCheckRemote(false); });
    setInterval(() => { if (document.visibilityState === 'visible') pollCheckRemote(false); }, 25000);
  } catch (e) { setSyncStatus('error', 'Init Error', e.message); }
}

// ============================================================================
// 2. TIME MACHINE SNAPSHOTS & PDF EXPORT
// ============================================================================
const openSnapDB = () => new Promise((res, rej) => {
  if (!globalThis.indexedDB) return rej(new Error('IndexedDB unsupported'));
  const req = indexedDB.open(IDB_CONFIG.SNAP_DB, IDB_CONFIG.SNAP_VERSION);
  req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(IDB_CONFIG.SNAP_STORE)) req.result.createObjectStore(IDB_CONFIG.SNAP_STORE, { keyPath: 'id' }).createIndex('timestamp', 'timestamp', { unique: false }); };
  req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error);
});
async function withSnapStore(mode, fn) {
  const db = await openSnapDB();
  try {
    return await new Promise((res, rej) => {
      const tx = db.transaction(IDB_CONFIG.SNAP_STORE, mode), out = fn(tx.objectStore(IDB_CONFIG.SNAP_STORE));
      tx.oncomplete = () => res(out?._result ?? out); tx.onerror = () => rej(tx.error);
      if (out instanceof IDBRequest) out.onsuccess = () => { out._result = out.result; };
    });
  } finally { db.close(); }
}
const getAllSnapshots = async () => { try { return ((await withSnapStore('readonly', (s) => s.getAll())) || []).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)); } catch { return []; } };
const getSnapshotById = async (id) => { try { return (await withSnapStore('readonly', (s) => s.get(id))) || null; } catch { return null; } };
async function saveSnapshotRecord(record) {
  await withSnapStore('readwrite', (s) => s.put(record));
  const all = await getAllSnapshots(), toDel = [...all.filter((s) => s.isAuto).slice(IDB_CONFIG.MAX_ROLLING_SNAPSHOTS), ...all.filter((s) => !s.isAuto).slice(IDB_CONFIG.MAX_MANUAL_SNAPSHOTS)];
  if (toDel.length) await withSnapStore('readwrite', (s) => { toDel.forEach((d) => s.delete(d.id)); });
}
function makeSnapshotRecord(prefix, isAuto) {
  const payload = {}; let totalKeys = 0, taskCount = 0, habitCount = 0, learningCount = 0, dayCount = 0;
  for (const k of appStorage.keys()) {
    if (!isSyncableKey(k)) continue;
    const val = appStorage.getItem(k); if (val == null) continue;
    payload[k] = val; totalKeys++;
    if (/^td_\d{4}-\d{2}-\d{2}$/.test(k)) { dayCount++; try { const d = JSON.parse(val); taskCount += (d?.tasks || []).length; habitCount += (d?.habits || []).length; learningCount += (d?.learnings || []).length; } catch {} }
  }
  const today = getTodayStr();
  return { id: `${prefix}_${today}_${Date.now().toString(36)}`, dateStr: today, createdAt: new Date().toISOString(), timestamp: Date.now(), isAuto, totalKeys, taskCount, habitCount, learningCount, dayCount, payload };
}
let autoRetries = 0;
async function captureDailyAutoSnapshot() {
  try {
    const today = getTodayStr(); if (localStorage.getItem(KEYS.LAST_SNAPSHOT_DATE) === today) return;
    const rec = makeSnapshotRecord('snap', true);
    if (rec.totalKeys < 2 || (rec.taskCount < 1 && rec.learningCount < 1)) { if (autoRetries++ < 3) setTimeout(captureDailyAutoSnapshot, 5000); return; }
    await saveSnapshotRecord(rec); localStorage.setItem(KEYS.LAST_SNAPSHOT_DATE, today);
  } catch {}
}
export function closeTimeMachineModal() {
  const ov = document.getElementById('timeMachineOverlay'); if (!ov) return;
  ov.classList.add('hidden'); ov.classList.remove('active'); ov.style.display = 'none';
  ModalStack.stack = ModalStack.stack.filter((x) => x.el !== ov);
}
export function openTimeMachineModal() { ModalStack.open('timeMachineOverlay', closeTimeMachineModal); renderSnapshotsList(); }
async function renderSnapshotsList() {
  const box = document.getElementById('timeMachineSnapshotsList'); if (!box) return;
  box.textContent = 'Loading snapshots...';
  const list = await getAllSnapshots(); box.replaceChildren();
  if (!list.length) {
    return box.append(el('div', { className: 'tm-empty' }, el('div', { className: 'tm-empty-title' }, 'No Snapshots Recorded Yet'),
      el('p', {}, 'Snapshots are created automatically once daily during idle time, or take one now.'),
      el('button', { type: 'button', className: 'btn-primary', onClick: createManualSnapshot }, 'Take Snapshot Now')));
  }
  const today = getTodayStr();
  const clearTombstones = (ids = null) => {
    if (!ids) { try { localStorage.removeItem(KEYS.KEY_DELETED); } catch {} return appStorage.removeItem(KEYS.DELETED_TASK_IDS, { silent: true }); }
    try { const m = JSON.parse(appStorage.getItem(KEYS.DELETED_TASK_IDS) || '{}'); ids.forEach((i) => delete m[i]); appStorage.setItem(KEYS.DELETED_TASK_IDS, JSON.stringify(m)); } catch {}
  };
  list.forEach((s) => {
    const d = new Date(s.timestamp || s.createdAt), kind = s.id?.startsWith('snap_prerestore_') ? '(Safety Backup)' : (s.isAuto ? '(Daily Auto)' : '(Manual)');
    const drawer = el('div', { className: 'tm-preview-drawer', id: `tmPreview_${s.id}`, hidden: true });
    box.append(el('div', { className: 'tm-snapshot-card' },
      el('div', { className: 'tm-snap-top' }, el('div', { className: 'tm-snap-meta' }, el('strong', {}, `\ud83d\udcc5 ${d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`), el('span', { className: 'pj-badge' }, s.dateStr === today ? 'Today' : s.dateStr), el('span', { className: 'tm-snap-kind' }, kind)), el('div', { className: 'tm-snap-counts' }, `${s.taskCount || 0} tasks \u00b7 ${s.learningCount || 0} learnings \u00b7 ${s.dayCount || 0} days`)),
      el('div', { className: 'tm-snap-actions' }, el('span', {}, `\u23f0 Captured at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`),
        el('div', { className: 'tm-snap-btns' },
          el('button', { type: 'button', className: 'btn-secondary btn-tm-preview', onClick: async () => {
            drawer.hidden = !drawer.hidden; if (drawer.hidden) return; drawer.textContent = 'Loading snapshot preview...';
            const rec = await getSnapshotById(s.id); if (!rec?.payload) { drawer.textContent = 'Could not read snapshot details.'; return; }
            const dks = Object.keys(rec.payload).filter((k) => /^td_\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse();
            drawer.replaceChildren(el('div', { className: 'tm-preview-head' }, `Dates included (${dks.length}):`));
            dks.slice(0, 5).forEach((k) => { let txt = ''; try { const p = JSON.parse(rec.payload[k]), ts = p.tasks || [], ls = p.learnings || []; txt = `${ts.length} task(s): ${ts.slice(0, 3).map((t) => firstLineOf(t.text)).filter(Boolean).join(', ') || 'No tasks'}${ls.length ? ` \u00b7 ${ls.length} learning(s): ${ls.slice(0, 2).map((l) => firstLineOf(l.content || l.title)).filter(Boolean).join(', ')}` : ''}`; } catch {} drawer.append(el('div', { className: 'tm-preview-line' }, el('strong', {}, `${k.slice(3)}: `), txt)); });
            if (dks.length > 5) drawer.append(el('div', { className: 'tm-preview-more' }, `+ ${dks.length - 5} more dates`));
          } }, '\ud83d\udc41 Preview'),
          el('button', { type: 'button', className: 'btn-secondary btn-tm-restore-day', onClick: async () => {
            const rec = await getSnapshotById(s.id); if (!rec?.payload) return alert('Snapshot record not found.');
            const dks = Object.keys(rec.payload).filter((k) => /^td_\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse(); if (!dks.length) return alert('No day records found.');
            const ds = prompt(`Enter date (YYYY-MM-DD) to restore:\nAvailable: ${dks.slice(0, 10).map((k) => k.slice(3)).join(', ')}`, state.selectedDateStr || dks[0].slice(3))?.trim();
            if (!ds || !/^\d{4}-\d{2}-\d{2}$/.test(ds) || !rec.payload[`td_${ds}`] || !confirm(`Restore only ${ds} from snapshot? Other dates remain untouched.`)) return;
            try { await saveSnapshotRecord(makeSnapshotRecord('snap_prerestore', false)); } catch {}
            const now = Date.now(); [`td_${ds}`, `td_eisen_${ds}`, `td_pert_${ds}`, `note_${ds}`, `hlog_${ds}`].forEach((k) => { if (rec.payload[k] !== undefined) { appStorage.setItem(k, rec.payload[k]); setLocalKeyTimestamp(k, now); } });
            try { clearTombstones((JSON.parse(rec.payload[`td_${ds}`])?.tasks || []).map((t) => t?.id).filter(Boolean)); } catch {}
            emit('sync:schedule', 50); emit('undo:restored'); closeTimeMachineModal(); emit('ui:toast', `Time Machine: Restored ${ds} from snapshot!`);
          } }, '\ud83d\udcc5 Restore Day...'),
          el('button', { type: 'button', className: 'btn-primary btn-tm-restore-all', onClick: async () => {
            const rec = await getSnapshotById(s.id); if (!rec?.payload || !confirm(`Restore all data from snapshot (${s.dateStr || 'selected'})?\n\nUpdates ${Object.keys(rec.payload).length} records & syncs to cloud.`)) return;
            try { await saveSnapshotRecord(makeSnapshotRecord('snap_prerestore', false)); } catch {}
            clearTombstones(); const now = Date.now();
            Object.entries(rec.payload).forEach(([k, v]) => { appStorage.setItem(k, v); setLocalKeyTimestamp(k, now); });
            emit('sync:schedule', 50); emit('undo:restored'); closeTimeMachineModal(); emit('ui:toast', `Time Machine: Restored full snapshot from ${s.dateStr}`);
          } }, 'Restore All'))),
      drawer));
  });
}
async function createManualSnapshot() {
  const btn = document.getElementById('btnTakeManualSnapshot'); if (btn) btn.disabled = true;
  try { await saveSnapshotRecord(makeSnapshotRecord('snap_manual', false)); showToast('Time Machine: Snapshot created successfully!'); renderSnapshotsList(); }
  finally { if (btn) btn.disabled = false; }
}
export async function exportPDF(btn) {
  flushDebounced(); const oh = btn?.innerHTML;
  if (btn) { btn.style.pointerEvents = 'none'; btn.textContent = '...'; }
  try { await exportContainerPdf(document.querySelector('.app-container'), `todo-planner-${getTodayStr()}.pdf`); }
  catch { alert('PDF export failed.'); } finally { if (btn) { btn.style.pointerEvents = 'auto'; btn.innerHTML = oh; } }
}

// ============================================================================
// 3. HABIT MANAGE MODAL
// ============================================================================
let curManName = null, curManId = null;
const cleanupHabitModal = () => { const ov = document.getElementById('habitManageOverlay'); if (ov) ov.style.display = 'none'; curManName = curManId = null; };
const closeHabitManageModal = () => ModalStack.close('habitManageOverlay');
export function openHabitManageModal(hOrName) {
  const habits = loadHabits(), h = (typeof hOrName === 'object' && hOrName) ? (habits.find((x) => (hOrName.id && x.id === hOrName.id) || x.name === hOrName.name) || hOrName) : habits.find((x) => x.name === hOrName || x.id === hOrName);
  if (!h) return;
  curManName = h.name; curManId = h.id || null;
  const body = document.getElementById('habitManageBody'), ov = document.getElementById('habitManageOverlay'); if (!ov || !body) return;
  const stats = getHabitDetailedStats(h.name, h, habits); let bubbleHTML = '';
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i); const ds = formatDateStr(d.getFullYear(), d.getMonth() + 1, d.getDate()), isDone = getHabitCompletions(ds, habits).includes(h.name);
    bubbleHTML += `<div class="habit-bubble-item ${isDone ? 'checked' : ''}" data-bubble-date="${ds}" title="${getFormattedDate(ds)}: ${isDone ? 'Done' : 'Not done'} (Click to toggle)"><span class="habit-bubble-day">${['S', 'M', 'T', 'W', 'T', 'F', 'S'][d.getDay()]} ${d.getDate()}</span><span class="habit-bubble-state">${isDone ? '&#10003;' : '&#9675;'}</span></div>`;
  }
  body.innerHTML = `<div class="habit-m-group"><label class="habit-m-label" for="habitManageName">Habit Name</label><input type="text" id="habitManageName" class="habit-m-input" value="${escapeHtml(h.name)}"></div>
    <div class="habit-m-group"><label class="habit-m-label" for="habitManageFreq">Tracking Frequency</label><select id="habitManageFreq" class="habit-m-select"><option value="daily" ${h.frequency === 'daily' ? 'selected' : ''}>Daily (Track every day)</option><option value="alternate" ${h.frequency === 'alternate' ? 'selected' : ''}>Every Alternate Day (1-day gap)</option><option value="gap2" ${h.frequency === 'gap2' ? 'selected' : ''}>Maintain 2-Day Gap (Every 3 days)</option><option value="weekly" ${h.frequency === 'weekly' ? 'selected' : ''}>Weekly (Once every 7 days)</option><option value="custom" ${h.frequency === 'custom' ? 'selected' : ''}>Custom Interval</option></select></div>
    <div class="habit-m-group" id="habitManageCustomWrap" style="display:${h.frequency === 'custom' ? 'flex' : 'none'};"><label class="habit-m-label" for="habitManageInterval">Days Between Cycles</label><input type="number" id="habitManageInterval" class="habit-m-input" min="1" max="90" value="${h.intervalDays || 1}"></div>
    <div class="habit-m-group"><label class="habit-m-label" for="habitManageTarget">Habit Formation Goal</label><div style="display:flex;align-items:center;gap:8px;"><input type="number" id="habitManageTarget" class="habit-m-input" min="7" max="365" value="${h.formationTarget || 21}" style="width:85px;"><span style="font-size:0.75rem;color:var(--text-secondary);">consecutive days (Standard: 21 days)</span></div></div>
    <div class="habit-streak-box"><div class="habit-streak-display"><span class="habit-m-label">Current Streak</span><span class="habit-streak-val" id="habitManageStreakVal">&#128293; ${stats.currentStreak}</span></div><div style="font-size:0.75rem;color:var(--text-secondary);">Manual Streak Offset / Adjustment:</div><div class="habit-stepper-row">${['-5', '-1'].map((s) => `<button type="button" class="habit-step-btn" data-step="${s}">${s}</button>`).join('')}<input type="number" id="habitManageStreakAdj" class="habit-step-input" value="${h.streakAdjustment || 0}">${['1', '5', 'reset'].map((s) => `<button type="button" class="habit-step-btn" data-step="${s}">${s === 'reset' ? 'Reset' : `+${s}`}</button>`).join('')}</div><div style="margin-top:6px;"><label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:0.8rem;color:var(--text-secondary);"><input type="checkbox" id="habitManageFreeze" name="habitFreezeStreak" ${h.streakFrozen ? 'checked' : ''}><span>&#10052;&#65039; Freeze Streak (Preserve streak during sick days / vacation)</span></label></div></div>
    <div class="habit-m-group"><label class="habit-m-label">Past 14 Days Check-in History (Click to toggle)</label><div class="habit-bubble-trail">${bubbleHTML}</div></div>
    <div class="habit-m-stats"><div class="habit-stat-tile"><span class="habit-stat-num">&#11088; ${stats.bestStreak}</span><span class="habit-stat-lbl">Best Streak</span></div><div class="habit-stat-tile"><span class="habit-stat-num">&#10003; ${stats.totalCompletions}</span><span class="habit-stat-lbl">Total Done</span></div><div class="habit-stat-tile"><span class="habit-stat-num">&#128200; ${stats.monthRate}%</span><span class="habit-stat-lbl">30d Rate</span></div></div>`;
  const fs = document.getElementById('habitManageFreq'), cw = document.getElementById('habitManageCustomWrap');
  fs?.addEventListener('change', () => { if (cw) cw.style.display = fs.value === 'custom' ? 'flex' : 'none'; });
  const adjIn = document.getElementById('habitManageStreakAdj'), sdEl = document.getElementById('habitManageStreakVal');
  const updPrev = () => { const curAdj = parseInt(adjIn?.value || '0', 10) || 0; if (sdEl) sdEl.textContent = `\ud83d\udd25 ${Math.max(0, stats.currentStreak - (h.streakAdjustment || 0) + curAdj)}`; };
  body.querySelectorAll('[data-step]').forEach((btn) => { btn.onclick = () => { let c = parseInt(adjIn?.value || '0', 10) || 0; c = btn.dataset.step === 'reset' ? 0 : c + parseInt(btn.dataset.step, 10); if (adjIn) adjIn.value = c; updPrev(); }; });
  adjIn?.addEventListener('input', updPrev);
  body.querySelectorAll('[data-bubble-date]').forEach((bub) => {
    bub.onclick = () => { const td = bub.dataset.bubbleDate, next = !bub.classList.contains('checked'); setHabitCompletion(td, h.name, next); bub.classList.toggle('checked', next); const st = bub.querySelector('.habit-bubble-state'); if (st) st.textContent = next ? '\u2713' : '\u25CB'; if (sdEl) sdEl.textContent = `\ud83d\udd25 ${getHabitStreak(h, getTodayStr(), habits)}`; renderHabits(); };
  });
  ov.dataset.flexDisplay = '1'; ov.style.display = 'flex'; ModalStack.open('habitManageOverlay', cleanupHabitModal);
}

// ============================================================================
// 4. EISENHOWER MATRIX MODAL
// ============================================================================
let eisenDateStr = null, eisenView = 'main', eisenDragPayload = null, eisenSortTimeout = null;
let eisenTagEditingIds = new Set(), eisenTagFilter = new Set(['work']), eisenSubFilter = new Set(['0']);
let eisenShowCompleted = false, eisenJustStartMode = false, activeEisenPresetId = null, eisenDataCurrent = null, eisenDayCache = undefined;
let justStartSaveTimer = null, pendingJustStartSave = null;
const FREQ_INT = { daily: 1, alternate: 2, gap2: 3, weekly: 7 };
const getEisenDayData = () => (eisenDateStr && eisenDayCache === undefined ? (eisenDayCache = getData(eisenDateStr)) : eisenDayCache);
const getEisenSrcItems = (ds) => (ds ? (getData(ds)?.tasks || []).filter((t) => t.text?.trim()).map((t) => ({ id: `task_${t.id}`, kind: 'task', sourceId: t.id, title: firstLineOf(t.text).slice(0, 90) || '(untitled task)', detail: t.text || '' })) : []);
const getSrcMeta = (item) => { if (!item?.sourceId || item.kind !== 'task') return { votes: 0, done: false }; const t = getEisenDayData()?.tasks?.find((x) => x.id === item.sourceId); return t ? { votes: t.votes || 0, done: t.status === 'done' } : { votes: 0, done: false }; };
const getPresets = () => { try { const p = JSON.parse(appStorage.getItem(KEYS.EISEN_PRESETS) || 'null'); if (Array.isArray(p) && p.length) return p; } catch {} return structuredClone(DEFAULT_BUILTIN_PRESETS); };
const savePresets = (ps) => { try { appStorage.setItem(KEYS.EISEN_PRESETS, JSON.stringify(ps)); } catch {} };
const flushJustStart = () => { clearTimeout(justStartSaveTimer); justStartSaveTimer = null; if (!pendingJustStartSave) return; const { itemId, text } = pendingJustStartSave; pendingJustStartSave = null; if (eisenDateStr && itemId && eisenDataCurrent) { eisenDataCurrent.justStart ||= {}; if (String(text ?? '')) eisenDataCurrent.justStart[itemId] = String(text); else delete eisenDataCurrent.justStart[itemId]; saveEisenData(eisenDateStr, eisenDataCurrent); } };
export function clearAllEisenSelections() { state.selectedEisenIds.clear(); state.selectedEisenSourceIds.clear(); document.querySelectorAll('.eisen-chip.selected,.chip-select-box.selected').forEach((n) => n.classList.remove('selected')); renderEisenSelectionBar(); renderEisenInboxBar(); }

function renderEisenInboxBar() {
  const bar = document.getElementById('eisenInboxBar'); if (!bar) return;
  const n = state.selectedEisenSourceIds.size; if (!n) { bar.classList.remove('visible'); bar.innerHTML = ''; return; }
  bar.classList.add('visible'); const tpl = getEisenLabelTemplate();
  bar.innerHTML = `<div class="eisen-inbox-bar-title">\ud83d\udce5 ${n} selected \u2192 move to</div><div class="eisen-inbox-bar-quads">${QUADRANT_KEYS.map((k) => `<button type="button" class="eisen-inbox-quad-btn" data-inbox-quad="${k}">${escapeHtml(tpl.quadrants[k].label)}</button>`).join('')}</div><button type="button" class="eisen-inbox-clear" data-inbox-clear="1">&#10005; Clear selection</button>`;
}
function renderEisenSelectionBar() {
  const bar = document.getElementById('eisenSelectionBar'); if (!bar) return;
  const n = state.selectedEisenIds.size; if (!n) { bar.classList.remove('visible'); bar.innerHTML = ''; return; }
  bar.classList.add('visible'); const tpl = getEisenLabelTemplate(), refQ = (eisenView !== 'main' && eisenDataCurrent?.quadrants?.[eisenView]) ? eisenView : 'do_now', labels = eisenDataCurrent?.quadrants?.[refQ]?.sub?.labels || DEFAULT_SUB_LABELS;
  bar.innerHTML = `<span class="eisen-selection-count">&#9745; ${n} item${n === 1 ? '' : 's'} selected</span><button type="button" class="eisen-sel-btn" data-esel="select-all">&#9745; Select All</button><button type="button" class="eisen-sel-btn success" data-esel="done">&#10003; Done</button><button type="button" class="eisen-sel-btn" data-esel="todo">&#9675; Todo</button><select class="eisen-sel-select" data-esel-select="tag"><option value="">\ud83c\udff7 Set tag\u2026</option>${EISEN_TAGS.map((t) => `<option value="${t}">${TAG_META[t].icon} ${escapeHtml(TAG_META[t].label)}</option>`).join('')}</select><select class="eisen-sel-select" data-esel-select="sub"><option value="">\ud83d\udccc Set status\u2026</option>${[0, 1, 2, 3].map((i) => `<option value="${i}">${escapeHtml(labels[i] || DEFAULT_SUB_LABELS[i])}</option>`).join('')}<option value="none">\u2014 Unassigned \u2014</option></select><select class="eisen-sel-select" data-esel-select="quad"><option value="">\ud83e\udde9 Move to quadrant\u2026</option>${QUADRANT_KEYS.map((k) => `<option value="${k}">${escapeHtml(tpl.quadrants[k].label)}</option>`).join('')}</select><button type="button" class="eisen-sel-btn" data-esel="move-date">&#128197; Move to date\u2026</button><button type="button" class="eisen-sel-btn danger" data-esel="remove">&#128465; Remove</button><button type="button" class="eisen-sel-btn" data-esel="clear">&#10005; Clear</button>`;
}

function renderEisen() {
  renderEisenSelectionBar(); renderEisenInboxBar();
  if (!eisenDateStr) return; eisenDayCache = undefined;
  const data = getEisenData(eisenDateStr); eisenDataCurrent = data;
  const matches = (it, applySub = true) => {
    if (!it || (!eisenShowCompleted && getSrcMeta(it).done)) return false;
    const subOk = () => !applySub || !eisenSubFilter.size || eisenSubFilter.has(it.sub == null || it.sub === '' ? 'none' : String(it.sub));
    return (!eisenTagEditingIds.has(it.id) && eisenTagFilter.size > 0 && !eisenTagFilter.has((it.tag && TAG_META[it.tag]) ? it.tag : 'nothing')) ? false : subOk();
  };
  const filterOn = eisenTagFilter.size > 0 || eisenSubFilter.size > 0;
  // Filters UI
  const all = []; QUADRANT_KEYS.forEach((k) => (data.quadrants[k]?.items || []).forEach((it) => { if (it?.id && (eisenShowCompleted || !getSrcMeta(it).done)) all.push({ tag: (it.tag && TAG_META[it.tag]) ? it.tag : 'nothing', sub: (it.sub == null || it.sub === '') ? 'none' : String(it.sub) }); }));
  const tagCounts = {}, subCounts = {}; let tagTot = 0, subTot = 0;
  all.forEach((it) => { if (!eisenSubFilter.size || eisenSubFilter.has(it.sub)) { tagCounts[it.tag] = (tagCounts[it.tag] || 0) + 1; tagTot++; } if (!eisenTagFilter.size || eisenTagFilter.has(it.tag)) { subCounts[it.sub] = (subCounts[it.sub] || 0) + 1; subTot++; } });
  const tm = document.getElementById('eisenTagFilterMenu'), sm = document.getElementById('eisenSubFilterMenu');
  if (tm) tm.innerHTML = `<label class="eisen-filter-menu-all"><input type="checkbox" data-filter-kind="tag" data-filter-value="__all__"${!eisenTagFilter.size ? ' checked' : ''}> <em>All tags (${tagTot})</em></label>` + EISEN_TAGS.map((t) => `<label><input type="checkbox" data-filter-kind="tag" data-filter-value="${t}"${eisenTagFilter.has(t) ? ' checked' : ''}> ${TAG_META[t].icon} ${escapeHtml(TAG_META[t].label)} (${tagCounts[t] || 0})</label>`).join('');
  if (sm) {
    const labels = data.quadrants[(eisenView !== 'main' && data.quadrants[eisenView]) ? eisenView : 'do_now']?.sub?.labels || DEFAULT_SUB_LABELS;
    sm.innerHTML = `<label class="eisen-filter-menu-all"><input type="checkbox" data-filter-kind="sub" data-filter-value="__all__"${!eisenSubFilter.size ? ' checked' : ''}> <em>All statuses (${subTot})</em></label>` + [0, 1, 2, 3].map((i) => `<label><input type="checkbox" data-filter-kind="sub" data-filter-value="${i}"${eisenSubFilter.has(String(i)) ? ' checked' : ''}> ${escapeHtml(labels[i] || DEFAULT_SUB_LABELS[i])} (${subCounts[String(i)] || 0})</label>`).join('') + `<label><input type="checkbox" data-filter-kind="sub" data-filter-value="none"${eisenSubFilter.has('none') ? ' checked' : ''}> \u2014 Unassigned \u2014 (${subCounts.none || 0})</label>`;
  }
  const tagBtn = document.getElementById('eisenTagFilterBtn'), subBtn = document.getElementById('eisenSubFilterBtn'), preBtn = document.getElementById('eisenDefaultsToggle'), cmpBtn = document.getElementById('eisenCompletedToggle');
  if (tagBtn) { tagBtn.textContent = !eisenTagFilter.size ? '\ud83c\udff7 All tags' : (eisenTagFilter.size === 1 ? `\ud83c\udff7 ${TAG_META[[...eisenTagFilter][0]]?.label}` : `\ud83c\udff7 ${eisenTagFilter.size} tags`); tagBtn.classList.toggle('active', eisenTagFilter.size > 0); }
  if (subBtn) { subBtn.textContent = !eisenSubFilter.size ? '\u2691 All statuses' : (eisenSubFilter.size === 1 ? `\u2691 ${[...eisenSubFilter][0] === 'none' ? 'Unassigned' : DEFAULT_SUB_LABELS[+[...eisenSubFilter][0]]}` : `\u2691 ${eisenSubFilter.size} statuses`); subBtn.classList.toggle('active', eisenSubFilter.size > 0); }
  document.getElementById('eisenFilterClear')?.classList.toggle('visible', filterOn);
  const presets = getPresets(), matchP = presets.find((p) => { const pt = new Set(p.tags || []), ps = new Set(p.statuses || []); return pt.size === eisenTagFilter.size && ps.size === eisenSubFilter.size && [...pt].every((t) => eisenTagFilter.has(t)) && [...ps].every((s) => eisenSubFilter.has(s)) && !!p.completed === !!eisenShowCompleted && !!p.justStart === !!eisenJustStartMode; });
  activeEisenPresetId = matchP?.id || null;
  if (preBtn) { const fx = filterOn || eisenShowCompleted || eisenJustStartMode; preBtn.textContent = (matchP && fx) ? `\u2699 ${matchP.name}` : '\u2699 Presets'; preBtn.classList.toggle('active', Boolean(matchP && fx)); }
  if (cmpBtn) { cmpBtn.classList.toggle('active', eisenShowCompleted); cmpBtn.textContent = eisenShowCompleted ? '\u2713 Completed' : '\u25cb Completed'; }
  document.getElementById('eisenJustStartToggle')?.classList.toggle('active', eisenJustStartMode);

  const srcList = document.getElementById('eisenSourceList'), grid = document.getElementById('eisenGrid'), backBtn = document.getElementById('eisenBack'), titleEl = document.getElementById('eisenTitle'), sideTitle = document.getElementById('eisenSidebarTitle');
  if (!srcList || !grid) return;

  const sortItems = (items) => items.slice().sort((a, b) => {
    const ma = getSrcMeta(a), mb = getSrcMeta(b), sr = (s) => (s === 0 ? 4 : s === 1 ? 3 : s === 2 ? 2 : s === 3 ? 1 : 0);
    return (mb.votes - ma.votes) || (sr(b.sub) - sr(a.sub)) || ((TAG_RANK[b.tag] ?? 0) - (TAG_RANK[a.tag] ?? 0)) || (a.title || '').localeCompare(b.title || '') || String(a.id).localeCompare(String(b.id));
  });
  const buildChip = (item, origin, qk, ci) => {
    const chip = document.createElement('div'), smeta = getSrcMeta(item), isSel = origin === 'quadrant' ? state.selectedEisenIds.has(`${item.id}|${qk}`) : state.selectedEisenSourceIds.has(item.id);
    chip.className = `eisen-chip${smeta.done ? ' chip-done' : ''}${isSel ? ' selected' : ''}`; chip.draggable = true; chip.dataset.itemId = item.id; chip.dataset.origin = origin;
    if (qk) chip.dataset.quad = qk; if (ci != null) chip.dataset.cell = String(ci);
    const t = getEisenDayData()?.tasks?.find((x) => x.id === item.sourceId), title = (t?.text?.trim() ? firstLineOf(t.text) : firstLineOf(item.title)) || '(untitled task)';
    const tk = (item.tag && TAG_META[item.tag]) ? item.tag : 'nothing', subTag = (origin === 'quadrant' && item.sub != null) ? `<span class="chip-sub">${escapeHtml(data.quadrants[qk]?.sub?.labels?.[item.sub] || '')}</span>` : '';
    const tagPill = origin === 'quadrant' ? `<span class="chip-tag" data-tag="${tk}"><button type="button" class="chip-tag-btn" data-tag-dir="-1" title="Previous">&#8249;</button><span class="chip-tag-label"><span class="chip-tag-icon">${TAG_META[tk].icon}</span><span class="chip-tag-name">${TAG_META[tk].label}</span></span><button type="button" class="chip-tag-btn" data-tag-dir="1" title="Next">&#8250;</button></span>` : '';
    const titleHTML = eisenJustStartMode ? `<textarea class="chip-title-input" rows="1" placeholder="${escapeHtml(title.slice(0, 90))}" data-just-start-id="${escapeHtml(item.id)}" spellcheck="false">${escapeHtml((data.justStart && data.justStart[item.id]) || '')}</textarea>` : `<span class="chip-title" title="${escapeHtml(title)}">${escapeHtml(title.slice(0, 90))}</span>`;
    chip.innerHTML = `<div class="eisen-chip-main"><div class="chip-select-box${isSel ? ' selected' : ''}" ${origin === 'quadrant' ? `data-select-chip-id="${item.id}" data-select-chip-quad="${qk}"` : `data-select-inbox-id="${item.id}"`}></div><button type="button" class="chip-done-box${smeta.done ? ' checked' : ''}">${smeta.done ? '&#10003;' : ''}</button><span class="chip-kind">\ud83d\udccb</span>${titleHTML}${origin === 'quadrant' ? '<button type="button" class="chip-remove" title="Remove">&#10005;</button>' : ''}</div>${(subTag || tagPill) ? `<div class="eisen-chip-tags">${subTag}${tagPill}</div>` : ''}`;
    chip.addEventListener('dragstart', (e) => { chip.classList.add('dragging'); eisenDragPayload = { item, origin, quadKey: qk || null, cellIdx: ci ?? null }; try { e.dataTransfer.setData(MIME.EISEN, JSON.stringify(eisenDragPayload)); e.dataTransfer.setData('text/plain', item.title || ''); } catch {} e.dataTransfer.effectAllowed = 'move'; });
    chip.addEventListener('dragend', () => { chip.classList.remove('dragging'); eisenDragPayload = null; });
    chip.querySelector('.chip-done-box')?.addEventListener('click', (e) => {
      e.stopPropagation(); e.preventDefault(); if (!eisenDateStr || !item.sourceId) return; pushUndo('Toggle done');
      const day = structuredClone(getData(eisenDateStr)), tsk = day?.tasks?.find((x) => x.id === item.sourceId); if (!tsk) return;
      tsk.status = tsk.status === 'done' ? 'todo' : 'done'; saveData(eisenDateStr, day); state.currentDataCache = null; renderEisen(); emit('data:mutated', { source: 'eisen', dates: [eisenDateStr] }); emit('cell:update', { dateStr: eisenDateStr, pop: true });
    });
    chip.querySelector('.chip-remove')?.addEventListener('click', (e) => { e.stopPropagation(); pushUndo('Remove chip'); const d = getEisenData(eisenDateStr); if (d.quadrants[qk]) d.quadrants[qk].items = d.quadrants[qk].items.filter((x) => x.id !== item.id); saveEisenData(eisenDateStr, d); state.selectedEisenIds.delete(`${item.id}|${qk}`); renderEisenSelectionBar(); renderEisen(); emit('cell:update', { dateStr: eisenDateStr }); });
    chip.querySelector('.chip-select-box')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (origin === 'quadrant') { const k = `${item.id}|${qk}`; if (state.selectedEisenIds.has(k)) state.selectedEisenIds.delete(k); else state.selectedEisenIds.add(k); renderEisenSelectionBar(); }
      else { if (state.selectedEisenSourceIds.has(item.id)) state.selectedEisenSourceIds.delete(item.id); else state.selectedEisenSourceIds.add(item.id); renderEisenInboxBar(); }
      const onF = origin === 'quadrant' ? state.selectedEisenIds.has(`${item.id}|${qk}`) : state.selectedEisenSourceIds.has(item.id);
      chip.classList.toggle('selected', onF); chip.querySelector('.chip-select-box')?.classList.toggle('selected', onF);
    });
    const cycleTag = (dir) => {
      const d = getEisenData(eisenDateStr), it = d.quadrants[qk]?.items.find((x) => x.id === item.id); if (!it) return;
      it.tag = EISEN_TAGS[(EISEN_TAGS.indexOf(TAG_META[it.tag] ? it.tag : 'nothing') + (dir > 0 ? 1 : EISEN_TAGS.length - 1)) % EISEN_TAGS.length];
      saveEisenData(eisenDateStr, d); emit('cell:update', { dateStr: eisenDateStr }); eisenTagEditingIds.add(item.id);
      document.querySelectorAll(`.eisen-chip[data-item-id="${item.id}"][data-origin="quadrant"][data-quad="${qk}"] .chip-tag`).forEach((te) => { te.dataset.tag = it.tag; te.querySelector('.chip-tag-icon').textContent = TAG_META[it.tag].icon; te.querySelector('.chip-tag-name').textContent = TAG_META[it.tag].label; });
      clearTimeout(eisenSortTimeout); eisenSortTimeout = setTimeout(() => { eisenSortTimeout = null; eisenTagEditingIds.clear(); renderEisen(); }, 2500);
    };
    if (origin === 'quadrant') {
      chip.querySelector('[data-tag-dir="-1"]')?.addEventListener('click', (e) => { e.stopPropagation(); cycleTag(-1); });
      chip.querySelector('[data-tag-dir="1"]')?.addEventListener('click', (e) => { e.stopPropagation(); cycleTag(1); });
      chip.querySelector('.chip-tag-label')?.addEventListener('click', (e) => { e.stopPropagation(); cycleTag(1); });
    }
    const jsIn = chip.querySelector('.chip-title-input');
    if (jsIn) {
      jsIn.draggable = false; jsIn.addEventListener('mousedown', (e) => { e.stopPropagation(); chip.draggable = false; });
      jsIn.addEventListener('click', (e) => e.stopPropagation());
      jsIn.addEventListener('input', (e) => { e.stopPropagation(); e.target.style.height = 'auto'; e.target.style.height = `${Math.min(e.target.scrollHeight, 90)}px`; pendingJustStartSave = { itemId: item.id, text: e.target.value }; clearTimeout(justStartSaveTimer); justStartSaveTimer = setTimeout(flushJustStart, 350); });
      jsIn.addEventListener('blur', () => { chip.draggable = true; flushJustStart(); });
      jsIn.addEventListener('keydown', (e) => { if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); e.target.blur(); } });
    }
    chip.addEventListener('click', (e) => { if (!e.target.closest('.chip-done-box,.chip-select-box,.chip-remove,.chip-tag,.chip-title-input') && (origin === 'source' || state.selectedEisenIds.size > 0)) { e.stopPropagation(); chip.querySelector('.chip-select-box')?.click(); } });
    chip.addEventListener('dblclick', (e) => {
      if (e.target.closest('.chip-done-box,.chip-select-box,.chip-remove,.chip-tag,.chip-title-input')) return;
      e.stopPropagation(); e.preventDefault();
      const ov = document.getElementById('eisenItemPopupOverlay'), tEl = document.getElementById('eisenItemPopupTitle'), bEl = document.getElementById('eisenItemPopupBody');
      if (!ov || !tEl || !bEl) return;
      const f = findTaskByIdGlobal(item.sourceId), tsk = f?.task;
      if (!tsk) { tEl.textContent = firstLineOf(item.title) || '(untitled task)'; bEl.innerHTML = `<div class="eisen-item-popup-text">${escapeHtml(item.detail || '(not found)')}</div>`; }
      else { tEl.textContent = firstLineOf(tsk.text) || '(untitled task)'; bEl.innerHTML = `<div class="eisen-item-popup-meta"><span class="eisen-item-popup-kind">${tsk.status === 'done' ? '\u2611 Done' : '\u2610 Todo'}</span>${tsk.votes > 0 ? `<span class="task-meta-pill">\u25b2 ${tsk.votes}</span>` : ''}${f?.dateStr ? `<span class="eisen-item-popup-kind">\ud83d\udcc5 ${escapeHtml(getShortDate(f.dateStr))}</span>` : ''}</div><div class="eisen-item-popup-text">${renderMarkdown(tsk.text)}</div>${tsk.attachments?.length ? `<div class="eisen-item-popup-files">${tsk.attachments.map((p) => `<div class="file-path-chip"><span>${escapeHtml(p)}</span><button type="button" class="file-path-copy" data-copy-path="${escapeHtml(p)}">\ud83d\udccb</button></div>`).join('')}</div>` : ''}`; }
      ov.classList.add('active');
    });
    return chip;
  };
  const setupDrop = (zoneEl, tq, tc) => {
    zoneEl.ondragover = (e) => { if (eisenDragPayload || e.dataTransfer?.types?.includes(MIME.EISEN)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; zoneEl.classList.add('drop-target'); } };
    zoneEl.ondragleave = (e) => { if (!e.relatedTarget || !zoneEl.contains(e.relatedTarget)) zoneEl.classList.remove('drop-target'); };
    zoneEl.ondrop = (e) => {
      zoneEl.classList.remove('drop-target');
      let payload = eisenDragPayload; if (!payload) try { payload = JSON.parse(e.dataTransfer.getData(MIME.EISEN)); } catch {}
      if (!payload?.item || !eisenDateStr || payload.item.kind === 'learning' || String(payload.item.id).startsWith('learn_')) return;
      e.preventDefault(); e.stopPropagation(); pushUndo('Move chip');
      const d = getEisenData(eisenDateStr), it = payload.item;
      if (payload.quadKey && d.quadrants[payload.quadKey]) { d.quadrants[payload.quadKey].items = d.quadrants[payload.quadKey].items.filter((x) => x.id !== it.id); state.selectedEisenIds.delete(`${it.id}|${payload.quadKey}`); }
      if (tq && d.quadrants[tq]) {
        const q = d.quadrants[tq], newSub = tc == null ? (eisenSubFilter.size === 1 ? ([...eisenSubFilter][0] === 'none' ? null : +[...eisenSubFilter][0]) : null) : tc, newTag = eisenTagFilter.size === 1 ? [...eisenTagFilter][0] : (TAG_META[it.tag] ? it.tag : 'nothing');
        const ex = q.items.find((x) => x.id === it.id); if (ex) { ex.sub = newSub; if (eisenTagFilter.size === 1) ex.tag = newTag; } else q.items.push({ id: it.id, kind: it.kind, sourceId: it.sourceId, title: firstLineOf(it.title).slice(0, 90) || '(untitled task)', detail: it.detail || '', type: null, tag: newTag, sub: newSub });
      }
      saveEisenData(eisenDateStr, d); eisenDragPayload = null; renderEisen(); emit('cell:update', { dateStr: eisenDateStr });
    };
  };
  const wireEditLbl = (elL, onCommit, fb) => {
    elL?.addEventListener('click', (e) => { if (elL.isContentEditable) return; e.stopPropagation(); elL.contentEditable = 'true'; elL.focus(); const r = document.createRange(); r.selectNodeContents(elL); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
    elL?.addEventListener('blur', () => { if (!elL.isContentEditable) return; elL.contentEditable = 'false'; onCommit(elL.textContent); renderEisen(); if (eisenDateStr) emit('cell:update', { dateStr: eisenDateStr }); });
    elL?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); elL.blur(); } if (e.key === 'Escape') { e.preventDefault(); elL.textContent = fb(); elL.blur(); } });
  };

  if (eisenView === 'main') {
    if (backBtn) backBtn.style.display = 'none';
    if (titleEl) titleEl.textContent = `\ud83e\udde9 Eisenhower Matrix \u00b7 ${getShortDate(eisenDateStr)}`;
    if (sideTitle) sideTitle.textContent = '\ud83d\udce5 Inbox';
    const used = new Set(); QUADRANT_KEYS.forEach((k) => data.quadrants[k].items.forEach((it) => used.add(it.id)));
    const avail = getEisenSrcItems(eisenDateStr).filter((it) => !used.has(it.id) && matches(it, false));
    srcList.innerHTML = avail.length ? '' : `<div class="eisen-empty">${filterOn ? 'No unplaced items match the current filter.' : 'All items have been placed.'}</div>`;
    avail.forEach((it) => srcList.appendChild(buildChip(it, 'source', null, null))); setupDrop(srcList, null, null);
    grid.innerHTML = '';
    QUADRANT_KEYS.forEach((k) => {
      const q = data.quadrants[k], base = q.items.filter((it) => matches(it, false)), vis = base.filter((it) => matches(it));
      const quad = el('div', { className: 'eisen-quadrant', dataset: { quad: k } });
      quad.innerHTML = `<div class="eisen-quadrant-header"><span class="eisen-quadrant-label" data-quad="${k}">${escapeHtml(q.label)}</span><span class="eisen-quadrant-count">${filterOn && vis.length !== base.length ? `${vis.length}/${base.length}` : vis.length}</span><button type="button" class="eisen-expand-btn" data-quad="${k}" title="Open sub-matrix">&#10530;</button></div><div class="eisen-quadrant-body" data-quad="${k}"></div>`;
      const body = quad.querySelector('.eisen-quadrant-body');
      if (!vis.length) body.innerHTML = `<div class="eisen-empty">${filterOn && base.length ? 'No items match filter' : 'Drop tasks here \u2014 double-click to open sub-matrix'}</div>`;
      else sortItems(vis).forEach((it) => body.appendChild(buildChip(it, 'quadrant', k, it.sub)));
      wireEditLbl(quad.querySelector('.eisen-quadrant-label'), (txt) => { const t = getEisenLabelTemplate(); t.quadrants[k].label = txt?.trim() || DEFAULT_QUAD_LABELS[k]; saveEisenLabelTemplate(t); }, () => getEisenLabelTemplate().quadrants[k].label);
      quad.addEventListener('dblclick', (e) => { if (!e.target.closest('.eisen-quadrant-label,button,.eisen-chip')) { eisenView = k; renderEisen(); } });
      quad.querySelector('.eisen-expand-btn')?.addEventListener('click', (e) => { e.stopPropagation(); eisenView = k; renderEisen(); });
      setupDrop(body, k, null); grid.appendChild(quad);
    });
  } else {
    const q = data.quadrants[eisenView]; if (!q) { eisenView = 'main'; return renderEisen(); }
    if (backBtn) backBtn.style.display = 'flex';
    if (titleEl) titleEl.textContent = `\ud83e\udde9 ${q.label} \u00b7 ${getShortDate(eisenDateStr)}`;
    if (sideTitle) sideTitle.textContent = `Unassigned in "${q.label}"`;
    const un = q.items.filter((it) => it.sub == null && matches(it, false));
    srcList.innerHTML = un.length ? '' : `<div class="eisen-empty">${filterOn ? 'No items match the current filter.' : 'All items assigned.'}</div>`;
    un.forEach((it) => srcList.appendChild(buildChip(it, 'quadrant', eisenView, null))); setupDrop(srcList, eisenView, null);
    grid.innerHTML = '';
    [0, 1, 3, 2].forEach((ci) => {
      const allQ = q.items.filter((it) => it.sub === ci && matches(it, false)), vis = allQ.filter((it) => matches(it));
      const cell = el('div', { className: 'eisen-quadrant', dataset: { quad: eisenView, cell: String(ci) } });
      cell.innerHTML = `<div class="eisen-quadrant-header"><span class="eisen-quadrant-label eisen-sub-label" data-cell="${ci}">${escapeHtml(q.sub.labels[ci] || DEFAULT_SUB_LABELS[ci])}</span><span class="eisen-quadrant-count">${filterOn && vis.length !== allQ.length ? `${vis.length}/${allQ.length}` : vis.length}</span></div><div class="eisen-quadrant-body" data-cell="${ci}"></div>`;
      const body = cell.querySelector('.eisen-quadrant-body');
      if (!vis.length) body.innerHTML = `<div class="eisen-empty">${filterOn && allQ.length ? 'No items match filter' : 'Drop here'}</div>`;
      else sortItems(vis).forEach((it) => body.appendChild(buildChip(it, 'quadrant', eisenView, ci)));
      wireEditLbl(cell.querySelector('.eisen-sub-label'), (txt) => { const t = getEisenLabelTemplate(); t.quadrants[eisenView].subLabels[ci] = txt?.trim() || DEFAULT_SUB_LABELS[ci]; saveEisenLabelTemplate(t); }, () => getEisenLabelTemplate().quadrants[eisenView].subLabels[ci]);
      setupDrop(body, eisenView, ci); grid.appendChild(cell);
    });
  }
  if (eisenJustStartMode) document.querySelectorAll('.eisen-chip .chip-title-input').forEach((ta) => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 90)}px`; });
}

export function openEisenModal(ds) {
  clearTimeout(eisenSortTimeout); eisenSortTimeout = null; eisenTagEditingIds.clear();
  eisenDateStr = ds; eisenView = 'main'; eisenDragPayload = null;
  state.selectedEisenIds.clear(); state.selectedEisenSourceIds.clear(); eisenDayCache = undefined;
  const presets = getPresets(), def = presets.find((p) => p.isDefault) || presets[0];
  if (def) { activeEisenPresetId = def.id; eisenTagFilter = new Set(def.tags || []); eisenSubFilter = new Set(def.statuses || []); eisenShowCompleted = !!def.completed; eisenJustStartMode = !!def.justStart; }
  const modal = document.getElementById('eisenModal'); if (modal) modal.style.left = modal.style.top = modal.style.transform = '';
  ModalStack.open('eisenOverlay', () => {
    flushJustStart(); clearTimeout(eisenSortTimeout); eisenSortTimeout = null; eisenTagEditingIds.clear();
    document.getElementById('eisenItemPopupOverlay')?.classList.remove('active');
    const closed = eisenDateStr; eisenDateStr = null; eisenView = 'main'; eisenDataCurrent = null;
    state.selectedEisenIds.clear(); state.selectedEisenSourceIds.clear(); eisenDayCache = undefined;
    renderEisenSelectionBar(); renderEisenInboxBar(); if (closed) emit('cell:update', { dateStr: closed });
  });
  renderEisen();
}

// ============================================================================
// 5. WEEK TIMEBLOCKS MODAL
// ============================================================================
let curWtbWid = null, isWtbActiveOnly = false, wtbDrag = null;
function renderWeekTimeblocksModal(wid) {
  const grid = document.getElementById('wtbGrid'); if (!grid) return;
  const [y, m] = (wid || '').split('-').map(Number), ws = (!isNaN(y) && !isNaN(m)) ? computeWeeksForMonth(y, m) : computeWeeksForMonth(state.currentYear, state.currentMonth);
  const weekObj = ws.find((w) => w.id === wid) || ws[0]; if (!weekObj) return;
  curWtbWid = weekObj.id; const days = weekObj.dates || [];
  const wb = document.getElementById('wtbWeekBadge'), wr = document.getElementById('wtbWeekDateRange');
  if (wb) wb.textContent = `Week ${weekObj.weekNum || 1}`;
  if (wr && days.length) {
    const [y1, m1, d1] = days[0].split('-').map(Number), [y2, m2, d2] = days.at(-1).split('-').map(Number);
    const n1 = new Date(y1, m1 - 1, d1).toLocaleDateString('en-US', { month: 'short' }), n2 = new Date(y2, m2 - 1, d2).toLocaleDateString('en-US', { month: 'short' });
    wr.textContent = m1 === m2 ? `${n1} ${d1} - ${d2}, ${y1}` : `${n1} ${d1} - ${n2} ${d2}, ${y2}`;
  }
  let total = 0, done = 0; const todayStr = getTodayStr();
  let html = days.map((ds) => {
    const [yy, mm, dd] = ds.split('-').map(Number), dt = new Date(yy, mm - 1, dd), tasks = getData(ds)?.tasks || [];
    const blockMap = Object.fromEntries(TIMEBLOCK_DEFS.map((b) => [b.id, []]));
    tasks.forEach((t) => { total++; if (t.status === 'done') done++; (blockMap[parseTaskTimeblock(t.text)] ||= []).push(t); });
    const dayDone = tasks.filter((t) => t.status === 'done').length;
    const blocks = TIMEBLOCK_DEFS.map((bDef) => {
      const bt = blockMap[bDef.id] || [], chips = bt.map((t) => `<div class="wtb-task-chip ${t.status === 'done' ? 'is-done' : ''}" draggable="true" title="${escapeHtml(t.text || '')}" data-date="${ds}" data-block-id="${bDef.id}" data-task-id="${t.id}"><span class="wtb-chip-icon">${t.status === 'done' ? '&#10003;' : '&bull;'}</span> <span class="wtb-chip-text">${escapeHtml(getTaskShortform(t))}</span></div>`).join('');
      return `<div class="wtb-timeblock-tile ${bt.length ? 'has-tasks' : 'is-empty'}" data-date="${ds}" data-block-id="${bDef.id}"><div class="wtb-tb-header"><span class="wtb-tb-label">${escapeHtml(bDef.shortLabel)}</span>${bt.length ? `<span class="wtb-tb-badge" draggable="true" title="Drag all ${bt.length} tasks" data-date="${ds}" data-block-id="${bDef.id}" data-task-ids="${bt.map((t) => t.id).join(',')}">${bt.length}</span>` : ''}</div><div class="wtb-chips-container">${chips}</div></div>`;
    }).join('');
    return `<div class="wtb-day-col ${ds === todayStr ? 'is-today' : ''}" data-date="${ds}"><div class="wtb-day-header" data-date="${ds}" title="Click to open this day"><div class="wtb-day-title-wrap"><span class="wtb-day-name">${dt.toLocaleDateString('en-US', { weekday: 'short' })}</span><span class="wtb-day-date">${dt.toLocaleDateString('en-US', { month: 'short' })} ${dd}</span></div><span class="wtb-day-task-count ${tasks.length ? 'has-items' : ''}">${tasks.length ? `${dayDone}/${tasks.length}` : '0'}</span></div><div class="wtb-day-blocks">${blocks}</div></div>`;
  }).join('');
  const wt = getWeekData(weekObj.id)?.tasks || [];
  if (wt.length) {
    total += wt.length; done += wt.filter((t) => t.status === 'done').length;
    html += `<div class="wtb-day-col week-level-col" data-week="${weekObj.id}"><div class="wtb-day-header" data-week="${weekObj.id}"><div class="wtb-day-title-wrap"><span class="wtb-day-name">Week Level</span><span class="wtb-day-date">W${weekObj.weekNum || 1} Tasks</span></div><span class="wtb-day-task-count has-items">${wt.length}</span></div><div class="wtb-day-blocks"><div class="wtb-timeblock-tile has-tasks" data-week="${weekObj.id}"><div class="wtb-tb-header"><span class="wtb-tb-label">Weekly Goals</span><span class="wtb-tb-badge" draggable="true" data-week="${weekObj.id}" data-task-ids="${wt.map((t) => t.id).join(',')}">${wt.length}</span></div><div class="wtb-chips-container">${wt.map((t) => `<div class="wtb-task-chip ${t.status === 'done' ? 'is-done' : ''}" draggable="false" title="${escapeHtml(t.text || '')}" data-week="${weekObj.id}" data-task-id="${t.id}"><span class="wtb-chip-icon">${t.status === 'done' ? '&#10003;' : '&bull;'}</span> <span class="wtb-chip-text">${escapeHtml(getTaskShortform(t))}</span></div>`).join('')}</div></div></div></div>`;
  }
  grid.innerHTML = html; grid.classList.toggle('wtb-hide-empty', isWtbActiveOnly);
  const st = document.getElementById('wtbStatTotal'), sd = document.getElementById('wtbStatDone'), sp = document.getElementById('wtbStatPending');
  if (st) st.textContent = `${total} task${total === 1 ? '' : 's'}`; if (sd) sd.textContent = `${done} done`; if (sp) sp.textContent = `${total - done} pending`;
}
export function openWeekTimeblocksModal(wid) {
  let tw = wid || state.selectedWeekId;
  if (!tw) { const ts = state.selectedDateStr || getTodayStr(), [y, m] = ts.split('-').map(Number), ws = computeWeeksForMonth(y, m); tw = (ws.find((w) => w.dates.includes(ts)) || ws[0])?.id || `${y}-${String(m).padStart(2, '0')}-W1`; }
  curWtbWid = tw; renderWeekTimeblocksModal(tw); ModalStack.open('weekTimeblocksOverlay', () => ModalStack.close('weekTimeblocksOverlay'));
}

// ============================================================================
// 6. VEDIC PANCHANGA ENGINE & MODAL
// ============================================================================
const PANCHANGA_TITHIS = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashti', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dvadashi', 'Trayodashi', 'Chaturdashi', 'Purnima', 'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashti', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dvadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya'];
const PANCHANGA_NAKS = ['Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashirsha', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'];
const PANCHANGA_YOGAS = ['Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyana', 'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti'];
const PANCHANGA_MOV_KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garija', 'Vanija', 'Vishti (Bhadra)'];
const PANCHANGA_VARAS = [{ name: 'Ravivara', ruler: 'Surya (Sun)', short: 'Sun' }, { name: 'Somavara', ruler: 'Chandra (Moon)', short: 'Mon' }, { name: 'Mangalavara', ruler: 'Mangala (Mars)', short: 'Tue' }, { name: 'Budhavara', ruler: 'Budha (Mercury)', short: 'Wed' }, { name: 'Guruvara', ruler: 'Guru (Jupiter)', short: 'Thu' }, { name: 'Shukravara', ruler: 'Shukra (Venus)', short: 'Fri' }, { name: 'Shanivara', ruler: 'Shani (Saturn)', short: 'Sat' }];
const PANCHANGA_MASAS = ['Chaitra', 'Vaishakha', 'Jyeshtha', 'Ashadha', 'Shravana', 'Bhadrapada', 'Ashvina', 'Kartika', 'Margashirsha', 'Pausha', 'Magha', 'Phalguna'];
const PANCHANGA_RITUS = ['Vasanta (Spring)', 'Grishma (Summer)', 'Varsha (Monsoon)', 'Sharad (Autumn)', 'Hemanta (Pre-Winter)', 'Shishira (Winter)'];
const ASHUBHA_YOGAS = new Set([0, 5, 8, 9, 12, 14, 16, 18, 26]);
const panCache = new Map();

export function getPanchangaJD(year, month, day, hour = 6) {
  let y = year, m = month; if (m <= 2) { y -= 1; m += 12; }
  const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5 + (hour / 24);
}
export function getPanchangaSunLongitude(jd) {
  const T = (jd - 2451545) / 36525, L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T, Mr = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * Math.PI / 180;
  const C = (1.914602 - 0.004817 * T) * Math.sin(Mr) + (0.019993 - 0.000101 * T) * Math.sin(2 * Mr) + 0.000289 * Math.sin(3 * Mr);
  return (((((L0 + C) % 360) + 360) % 360 - 0.00569 - 0.00478 * Math.sin((125.04452 - 1934.136261 * T) * Math.PI / 180)) % 360 + 360) % 360;
}
export function getPanchangaMoonLongitude(jd) {
  const T = (jd - 2451545) / 36525, r = Math.PI / 180, Lp = 218.3164477 + 481267.88123421 * T, D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, Mp = 134.9633964 + 477198.8675055 * T, F = 93.2720950 + 483202.0175233 * T, E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const dl = 6.288774 * Math.sin(Mp * r) + 1.274027 * Math.sin((2 * D - Mp) * r) + 0.658314 * Math.sin(2 * D * r) + 0.213618 * Math.sin(2 * Mp * r) - 0.185116 * E * Math.sin(M * r) - 0.114332 * Math.sin(2 * F * r) + 0.058793 * Math.sin((2 * D - 2 * Mp) * r) + 0.057066 * E * Math.sin((2 * D - M - Mp) * r) + 0.053322 * Math.sin((2 * D + Mp) * r) + 0.045758 * E * Math.sin((2 * D - M) * r) - 0.040923 * E * Math.sin((Mp - 2 * D) * r) - 0.03472 * E * Math.sin((2 * D - Mp + M) * r) - 0.030383 * Math.sin((2 * D + M) * r) + 0.015327 * Math.sin((2 * D - 2 * F) * r) - 0.012528 * Math.sin((Mp + 2 * F) * r) + 0.01098 * Math.sin((Mp - 2 * F) * r) + 0.008541 * Math.sin((4 * D - Mp) * r) + 0.00791 * Math.sin(4 * D * r) + 0.006783 * Math.sin((2 * D + 2 * Mp) * r) + 0.005162 * Math.sin((Mp - D) * r) + 0.004987 * E * Math.sin((D + M) * r) + 0.004036 * E * Math.sin((2 * D - Mp - M) * r) + 0.003994 * Math.sin((2 * Mp + 2 * D) * r) + 0.003861 * Math.sin(4 * D * r) + 0.003665 * Math.sin((2 * D - 3 * Mp) * r);
  return (((Lp + dl + 0.15) % 360) + 360) % 360;
}
const ayanamsha = (jd) => { const T = (jd - 2451545) / 36525; return (85885.53192 + 5029.0966 * T + 1.11161 * T * T) / 3600 + 34 / 3600; };
const fmt12 = (m) => { const v = ((Math.round(m) % 1440) + 1440) % 1440, h = Math.floor(v / 60); return `${h % 12 || 12}:${String(v % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const yogaObj = (i) => { const idx = ((i % 27) + 27) % 27, bad = ASHUBHA_YOGAS.has(idx); return { index: idx, num: idx + 1, name: PANCHANGA_YOGAS[idx], isAuspicious: !bad, nature: bad ? 'Inauspicious' : 'Auspicious' }; };
const karanaObj = (k) => { const i = ((k % 60) + 60) % 60; if (i === 0) return { index: 0, num: 1, name: 'Kintughna', type: 'Fixed (Sthira)', isBhadra: false }; if (i >= 57) return { index: i, num: i + 1, name: ['Shakuni', 'Chatushpada', 'Naga'][i - 57], type: 'Fixed (Sthira)', isBhadra: false }; const mi = (i - 1) % 7, bh = mi === 6; return { index: i, num: i + 1, name: PANCHANGA_MOV_KARANAS[mi], type: bh ? 'Vishti (Bhadra)' : 'Movable (Chara)', isBhadra: bh }; };

export function getPanchangaForDate(ds) {
  if (!ds || typeof ds !== 'string') return null;
  if (panCache.has(ds)) return panCache.get(ds);
  const [y, m, d] = ds.split('-').map(Number); if (!y || !m || !d) return null;
  const jd = getPanchangaJD(y, m, d, 0.5), sun = getPanchangaSunLongitude(jd), moon = getPanchangaMoonLongitude(jd), ay = ayanamsha(jd), sSid = (sun - ay + 360) % 360, mSid = (moon - ay + 360) % 360;
  const diff = (moon - sun + 360) % 360, ti = Math.floor(diff / 12), tn = ti + 1, paksha = ti < 15 ? 'Shukla' : 'Krishna', tName = PANCHANGA_TITHIS[ti], full = tn === 15, amav = tn === 30;
  const nakIdx = Math.floor(mSid / (360 / 27)), pada = Math.floor((mSid % (360 / 27)) / (360 / 108)) + 1, dow = new Date(y, m - 1, d, 12, 0, 0).getDay(), vara = PANCHANGA_VARAS[dow];
  const illumPct = Math.round(((1 - Math.cos(diff * Math.PI / 180)) / 2) * 100), wax = diff < 180;
  const phaseName = (amav || illumPct <= 1) ? 'New Moon (Amavasya)' : (full || illumPct >= 99) ? 'Full Moon (Purnima)' : wax ? (illumPct < 45 ? 'Waxing Crescent' : illumPct <= 55 ? 'First Quarter (Shukla Ashtami)' : 'Waxing Gibbous') : (illumPct > 55 ? 'Waning Gibbous' : illumPct >= 45 ? 'Third Quarter (Krishna Ashtami)' : 'Waning Crescent');
  const shadingStyle = full ? 'background:#ffffff;border-color:#cbd5e1;' : amav ? 'background:#cbd5e1;border-color:#94a3b8;' : wax ? `background:linear-gradient(to right,#cbd5e1 ${100 - illumPct}%,#ffffff ${100 - illumPct}%);border-color:#94a3b8;` : `background:linear-gradient(to right,#ffffff ${illumPct}%,#cbd5e1 ${illumPct}%);border-color:#94a3b8;`;
  const masaIdx = (Math.floor(((sSid - ((diff / 12.190747) * 0.985647) + 360) % 360) / 30) + 1) % 12;
  const offM = Math.round(23.44 * Math.sin(sun * Math.PI / 180) * 1.6), rise = 375 - offM, set = 1095 + offM, s8 = (set - rise) / 8, s15 = (set - rise) / 15;
  const rSl = [7, 1, 6, 4, 5, 3, 2][dow], ySl = [4, 3, 2, 1, 0, 6, 5][dow], dSl = [[13], [8, 11], [5, 10], [7], [11, 12], [3, 8], [1, 2]][dow];
  const abS = dow === 3 ? null : rise + 7 * s15, abE = dow === 3 ? null : rise + 8 * s15;
  const festival = { 11: 'Ekadashi Vrata', 26: 'Ekadashi Vrata', 13: 'Pradosham Vrata', 28: 'Pradosham Vrata', 15: 'Purnima (Full Moon)', 30: 'Amavasya (New Moon)', 19: 'Sankashti Chaturthi', 4: 'Vinayaka Chaturthi', 29: 'Masa Shivaratri' }[tn] || '';

  const angAt = (off) => { const j = getPanchangaJD(y, m, d, (rise + off - 330) / 60), s = getPanchangaSunLongitude(j), l = getPanchangaMoonLongitude(j), a = ayanamsha(j); return { diff: (l - s + 360) % 360, ySum: ((s - a + 360) % 360 + (l - a + 360) % 360) % 360, mSid: (l - a + 360) % 360 }; };
  const cfgs = [
    { arr: [], idxOf: (a) => Math.floor(a.ySum / (360 / 27)) % 27, make: yogaObj },
    { arr: [], idxOf: (a) => Math.floor(a.diff / 6) % 60, make: karanaObj },
    { arr: [], idxOf: (a) => Math.floor(a.diff / 12) % 30, make: (i) => ({ index: i, num: i + 1, name: `${i < 15 ? 'Shukla' : 'Krishna'} ${PANCHANGA_TITHIS[i]}` }) },
    { arr: [], idxOf: (a) => Math.floor(a.mSid / (360 / 27)) % 27, make: (i) => ({ index: i, name: PANCHANGA_NAKS[i] }) }
  ];
  const curI = cfgs.map((c) => { const i = c.idxOf(angAt(0)); c.arr.push({ ...c.make(i), startMins: rise, startTime: fmt12(rise) }); return i; });
  for (let off = 10; off <= 1440; off += 10) {
    const cur = angAt(off);
    cfgs.forEach((c, ci) => {
      const ni = c.idxOf(cur); if (ni === curI[ci]) return;
      let lo = off - 10, hi = off; for (let it = 0; it < 6; it++) { const mid = (lo + hi) / 2; if (c.idxOf(angAt(mid)) === curI[ci]) lo = mid; else hi = mid; }
      const tm = Math.round(rise + hi), ts = fmt12(tm);
      c.arr.at(-1).endTime = ts; c.arr.at(-1).endMins = tm; curI[ci] = ni; c.arr.push({ ...c.make(ni), startMins: tm, startTime: ts });
    });
  }
  cfgs.forEach(({ arr }) => arr.length === 1 ? (arr[0].timingStr = 'Full Day (Till next Sunrise)', arr[0].endTime = 'Next Day') : arr.forEach((it, i) => { if (i === 0) it.timingStr = `Up to ${it.endTime}`; else if (i === arr.length - 1) { it.endTime ||= 'Next Day'; it.timingStr = `From ${it.startTime} onwards`; } else it.timingStr = `${it.startTime} - ${it.endTime}`; }));
  const fmtR = (a, b) => `${fmt12(a)} - ${fmt12(b)}`;
  const out = {
    dateStr: ds,
    tithi: { index: ti, num: tn, name: `${paksha} ${tName}`, shortName: `${paksha === 'Shukla' ? 'Sh. ' : 'Kr. '}${tName}`, paksha, isPurnima: full, isAmavasya: amav, endTime: cfgs[2].arr[0]?.endTime || null, nextTithi: cfgs[2].arr[1]?.name || null }, tithis: cfgs[2].arr,
    nakshatra: { index: nakIdx, name: PANCHANGA_NAKS[nakIdx], pada, endTime: cfgs[3].arr[0]?.endTime || null, nextNakshatra: cfgs[3].arr[1]?.name || null }, nakshatras: cfgs[3].arr,
    yoga: cfgs[0].arr[0], yogas: cfgs[0].arr, karana: cfgs[1].arr[0], karanas: cfgs[1].arr, vara,
    moon: { illumPct, isWaxing: wax, phaseName, shadingStyle },
    meta: { masa: `${PANCHANGA_MASAS[masaIdx]} (Amanta) Masa`, ritu: PANCHANGA_RITUS[Math.floor(masaIdx / 2)], ayanam: (sun >= 270 || sun < 90) ? 'Uttarayana (Northern Solar Path)' : 'Dakshinayana (Southern Solar Path)' },
    timings: { sunrise: fmt12(rise), sunset: fmt12(set), sunriseMins: rise, sunsetMins: set },
    rahuKalam: { startMins: rise + rSl * s8, endMins: rise + (rSl + 1) * s8, str: fmtR(rise + rSl * s8, rise + (rSl + 1) * s8), short: fmtR(rise + rSl * s8, rise + (rSl + 1) * s8) },
    yamagandam: { startMins: rise + ySl * s8, endMins: rise + (ySl + 1) * s8, str: fmtR(rise + ySl * s8, rise + (ySl + 1) * s8) },
    durmuhurtham: { ranges: dSl.map((s) => ({ start: rise + s * s15, end: rise + (s + 1) * s15 })), str: dSl.map((s) => fmtR(rise + s * s15, rise + (s + 1) * s15)).join(', ') },
    abhijit: { valid: dow !== 3, startMins: abS, endMins: abE, str: abS !== null ? fmtR(abS, abE) : 'None (Cancelled on Wednesday)' },
    brahma: { startMins: rise - 96, endMins: rise - 48, str: fmtR(rise - 96, rise - 48) }, festival
  };
  panCache.set(ds, out);
  return out;
}

function renderPanchangaDetailHTML(ds) {
  const p = getPanchangaForDate(ds);
  if (!p) return '<div class="panchanga-card"><div class="today-agenda-empty">Select a date to view Vedic Panchanga details.</div></div>';
  const cx = 125, cy = 125, r = 85, strokeW = 28, m2a = (m) => ((((m - 720) % 1440) + 1440) % 1440) / 1440 * 360 - 90;
  const pol = (rad, deg) => ({ x: cx + rad * Math.cos(deg * Math.PI / 180), y: cy + rad * Math.sin(deg * Math.PI / 180) });
  const arc = (sD, eD) => { const s = pol(r, eD), e = pol(r, sD), d = ((eD - sD) % 360 + 360) % 360; return `M ${s.x} ${s.y} A ${r} ${r} 0 ${d <= 180 ? 0 : 1} 0 ${e.x} ${e.y}`; };
  const bad = [{ name: 'Rahu Kalam', s: p.rahuKalam.startMins, e: p.rahuKalam.endMins }, { name: 'Yamagandam', s: p.yamagandam.startMins, e: p.yamagandam.endMins }, ...(p.durmuhurtham.ranges || []).map((dr) => ({ name: 'Durmuhurtham', s: dr.start, e: dr.end }))];
  const good = [{ name: 'Brahma Muhurta', s: p.brahma.startMins, e: p.brahma.endMins }, ...(p.abhijit.valid && p.abhijit.startMins != null ? [{ name: 'Abhijit Muhurta', s: p.abhijit.startMins, e: p.abhijit.endMins }] : [])];
  const isToday = p.dateStr === getTodayStr(), curM = new Date().getHours() * 60 + new Date().getMinutes();
  let inBad = false, activeBad = '', needle = '';
  if (isToday) {
    bad.forEach((k) => { if (curM >= k.s && curM <= k.e) { inBad = true; activeBad = k.name; } });
    const ang = m2a(curM), pIn = pol(r, ang), pOut = pol(r + strokeW / 2 + 2, ang), col = inBad ? '#ef4444' : '#22c55e';
    needle = `<line x1="${cx}" y1="${cy}" x2="${pIn.x}" y2="${pIn.y}" stroke="${col}" stroke-width="3" stroke-linecap="round" class="muhurta-needle" /><circle cx="${pOut.x}" cy="${pOut.y}" r="4" fill="${col}" stroke="#ffffff" stroke-width="1.5" />`;
  }
  const dialSvg = `<svg class="muhurta-circle-svg muhurta-dial-svg muhurta-svg" viewBox="0 0 250 250" role="img" aria-label="24-Hour Muhurta Dial"><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#22c55e" stroke-width="${strokeW}" opacity="0.95" />${good.map((g) => `<path d="${arc(m2a(g.s), m2a(g.e))}" fill="none" stroke="#10b981" stroke-width="${strokeW + 2}" class="muhurta-arc-green"><title>${escapeHtml(g.name)}</title></path>`).join('')}${bad.map((b) => `<path d="${arc(m2a(b.s), m2a(b.e))}" fill="none" stroke="#ef4444" stroke-width="${strokeW + 1}" class="muhurta-arc-red"><title>${escapeHtml(b.name)}</title></path>`).join('')}${[['12 PM', 720], ['3 PM', 900], ['6 PM', 1080], ['9 PM', 1260], ['12 AM', 0], ['3 AM', 180], ['6 AM', 360], ['9 AM', 540]].map(([lbl, m]) => { const pt = pol(r + strokeW / 2 + 10, m2a(m)); return `<text x="${pt.x}" y="${pt.y + 1}" font-size="8.5" font-weight="700" fill="var(--text-secondary)" text-anchor="middle" dominant-baseline="middle">${lbl}</text>`; }).join('')}${needle}<circle cx="${cx}" cy="${cy}" r="45" fill="var(--card-bg)" stroke="var(--border)" stroke-width="1.5" /><text x="${cx}" y="${cy - 4}" font-size="11" font-weight="800" fill="${isToday ? (inBad ? '#ef4444' : '#22c55e') : 'var(--text)'}" text-anchor="middle" dominant-baseline="middle">${isToday ? (inBad ? 'ASHUBHA' : 'SHUBHA') : '24H DIAL'}</text><text x="${cx}" y="${cy + 10}" font-size="8" font-weight="600" fill="var(--text-secondary)" text-anchor="middle" dominant-baseline="middle">${escapeHtml(isToday ? (inBad ? activeBad : 'Safe / Clear') : p.vara.name)}</text></svg>`;
  return `<div class="panchanga-detail-container">
    <div class="panchanga-meta-banner"><span style="font-weight:750;">&#128334; ${escapeHtml(p.meta.masa)}</span><span class="pj-badge purple">${escapeHtml(p.meta.ritu)}</span><span class="pj-badge accent">${escapeHtml(p.meta.ayanam)}</span></div>
    <div class="panchanga-card"><div class="panchanga-card-head"><span class="panchanga-card-title">&#9775; 24-Hour Muhurta Chakra (Daily Auspicious Dial)</span><span class="task-meta-pill">360&deg; Day Dial</span></div><div class="muhurta-dial-wrapper">${dialSvg}</div>
      <div class="muhurta-legend-grid"><div class="muhurta-legend-item ashubha"><span class="muhurta-legend-title">&#128308; Rahu Kalam</span><span class="muhurta-legend-time">${escapeHtml(p.rahuKalam.str)}</span></div><div class="muhurta-legend-item ashubha"><span class="muhurta-legend-title">&#128308; Yamagandam</span><span class="muhurta-legend-time">${escapeHtml(p.yamagandam.str)}</span></div>${p.durmuhurtham?.str ? `<div class="muhurta-legend-item ashubha"><span class="muhurta-legend-title">&#128308; Durmuhurtham</span><span class="muhurta-legend-time">${escapeHtml(p.durmuhurtham.str)}</span></div>` : ''}${p.abhijit?.valid ? `<div class="muhurta-legend-item shubha"><span class="muhurta-legend-title">&#128994; Abhijit Muhurta</span><span class="muhurta-legend-time">${escapeHtml(p.abhijit.str)}</span></div>` : ''}<div class="muhurta-legend-item shubha"><span class="muhurta-legend-title">&#128994; Brahma Muhurta</span><span class="muhurta-legend-time">${escapeHtml(p.brahma.str)}</span></div></div>
    </div>
    <div class="panchanga-card"><div class="panchanga-card-head"><span class="panchanga-card-title">&#127774; Five Limbs of the Day (Pancha-Angas)</span><span class="task-meta-pill">Drik Ganita</span></div>
      <div class="panchanga-limbs-grid">
        <div class="panchanga-limb-cell"><span class="panchanga-limb-label">1. Tithi (Lunar Day)</span><span class="panchanga-limb-value">${escapeHtml(p.tithi.name)}</span>${p.tithi.endTime && p.tithi.endTime !== 'Next Day' ? `<span class="panchanga-limb-timing-sub">&#8987; Up to ${escapeHtml(p.tithi.endTime)}${p.tithi.nextTithi ? `, then ${escapeHtml(p.tithi.nextTithi)}` : ''}</span>` : ''}<span class="panchanga-limb-extra">Moon Illumination: ${p.moon.illumPct}% (${escapeHtml(p.moon.phaseName)})</span></div>
        <div class="panchanga-limb-cell"><span class="panchanga-limb-label">2. Vara (Vedic Solar Day)</span><span class="panchanga-limb-value">${escapeHtml(p.vara.name)}</span><span class="panchanga-limb-extra">Ruler: ${escapeHtml(p.vara.ruler)}</span></div>
        <div class="panchanga-limb-cell"><span class="panchanga-limb-label">3. Nakshatra (Constellation)</span><span class="panchanga-limb-value">${escapeHtml(p.nakshatra.name)}</span>${p.nakshatra.endTime && p.nakshatra.endTime !== 'Next Day' ? `<span class="panchanga-limb-timing-sub">&#8987; Up to ${escapeHtml(p.nakshatra.endTime)}${p.nakshatra.nextNakshatra ? `, then ${escapeHtml(p.nakshatra.nextNakshatra)}` : ''}</span>` : ''}<span class="panchanga-limb-extra">Pada: ${p.nakshatra.pada} of 4</span></div>
        <div class="panchanga-limb-cell"><div style="display:flex;justify-content:space-between;"><span class="panchanga-limb-label">4. Yoga (Luni-Solar)</span><span class="task-meta-pill">${p.yogas.length} Active</span></div><div class="panchanga-sub-items">${p.yogas.map((y, idx) => `<div class="panchanga-sub-item ${y.isAuspicious ? 'shubha-border' : 'ashubha-border'}"><div class="panchanga-sub-item-header"><span>${idx + 1}. ${escapeHtml(y.name)}</span><span class="pj-badge ${y.isAuspicious ? 'good' : 'bad'}">${y.isAuspicious ? '&#128994; Auspicious' : '&#128308; Inauspicious'}</span></div><div class="panchanga-sub-item-timing">${escapeHtml(y.timingStr)} (Yoga ${y.num}/27)</div></div>`).join('')}</div></div>
        <div class="panchanga-limb-cell"><div style="display:flex;justify-content:space-between;"><span class="panchanga-limb-label">5. Karana (Half-Tithi)</span><span class="task-meta-pill">${p.karanas.length} Active</span></div><div class="panchanga-sub-items">${p.karanas.map((k, idx) => `<div class="panchanga-sub-item ${k.isBhadra ? 'ashubha-border' : ''}"><div class="panchanga-sub-item-header"><span>${idx + 1}. ${escapeHtml(k.name)}</span><span class="pj-badge ${k.isBhadra ? 'bad' : ''}">${escapeHtml(k.type)}</span></div><div class="panchanga-sub-item-timing">${escapeHtml(k.timingStr)} (Karana ${k.num}/60)</div></div>`).join('')}</div></div>
      </div>
    </div>
    <div class="panchanga-card"><div class="panchanga-card-head"><span class="panchanga-card-title">&#9728; Sun Timings &amp; Observances</span></div><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;"><div>&#9728; <strong>Sunrise:</strong> ${escapeHtml(p.timings.sunrise)}</div><div>&#127749; <strong>Sunset:</strong> ${escapeHtml(p.timings.sunset)}</div>${p.festival ? `<div>&#127881; <strong>Vrata:</strong> <span class="panchanga-festival-badge">${escapeHtml(p.festival)}</span></div>` : ''}</div></div>
  </div>`;
}
export function openPanchangaModal(ds) {
  const t = ds || state.selectedDateStr || getTodayStr(); emit('calendar:select-date', { dateStr: t });
  const b = document.getElementById('panchangaModalDateBadge'), body = document.getElementById('panchangaModalBody'); if (!body) return;
  if (b) b.textContent = getFormattedDate(t); body.innerHTML = renderPanchangaDetailHTML(t);
  ModalStack.open('panchangaModalOverlay', () => ModalStack.close('panchangaModalOverlay'));
}

// ============================================================================
// 7. PERT NETWORK ENGINE
// ============================================================================
const START_DEFAULT = '08:00', NODE_R = 16, PAD_X = 30, PAD_Y = 78, LANE_H = 190;
let pertActs = [], pertTasks = [], pertDate = null, pertStart = START_DEFAULT;
let baseW = 0, baseH = 0, zoom = 1, panX = 0, panY = 0, predsMenuEl = null, openPredsId = null;
const numOr = (v, d) => { const n = parseFloat(v); return isNaN(n) ? d : n; };
const fmtNum = (n, dp = 2) => (!isFinite(n) ? '\u2014' : n.toFixed(dp));
const shortText = (t, max) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return !s ? '(untitled)' : (s.length > max ? `${s.slice(0, max - 1)}\u2026` : s); };
export function parseStartTime(str) { const m = /^(\d{1,2}):(\d{2})/.exec(String(str ?? '').trim()); return m ? (((parseInt(m[1], 10) % 24) + 24) % 24) * 60 + Math.max(0, Math.min(59, parseInt(m[2], 10))) : null; }
const fmtClk = (mins) => { if (!isFinite(mins)) return '\u2014'; const t = ((Math.round(mins) % 1440) + 1440) % 1440, h = Math.floor(t / 60); return `${h % 12 || 12}:${String(t % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const taskHrs = (raw, baseM) => { const s = String(raw ?? '').trim(); if (!s) return null; const m = /^(\d{1,2}):(\d{1,2})$/.exec(s); if (m) return ((((+m[1] % 24) * 60 + Math.min(59, +m[2]) - baseM) % 1440) + 1440) % 1440 / 60; const n = parseFloat(s); return isFinite(n) ? n : null; };
function wrapLbl(text, maxChars, maxLines) {
  const src = String(text || '').replace(/\s+/g, ' ').trim(); if (!src) return [''];
  const words = src.split(' ').filter(Boolean), lines = []; let cur = '';
  for (let w of words) {
    while (w.length > maxChars) { if (cur) { lines.push(cur); cur = ''; if (lines.length >= maxLines) break; } lines.push(w.slice(0, maxChars)); w = w.slice(maxChars); if (lines.length >= maxLines) break; }
    if (lines.length >= maxLines) break;
    if (!cur) cur = w; else if ((cur.length + 1 + w.length) <= maxChars) cur += ` ${w}`; else { lines.push(cur); cur = w; if (lines.length >= maxLines) break; }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (!lines.length) lines.push(src.slice(0, maxChars));
  if (lines.join(' ').trim().length < src.length) lines[lines.length - 1] = `${lines.at(-1).length >= maxChars ? lines.at(-1).slice(0, maxChars - 1) : lines.at(-1)}\u2026`;
  return lines;
}

export function computePertAnalysis(rawActs, rawTasks = [], baseStr = START_DEFAULT) {
  const globalStartMin = parseStartTime(baseStr) ?? 480, list = [], byId = {};
  (rawActs || []).forEach((a) => {
    const name = a?.activityText ? String(a.activityText).trim() : ''; if (!name) return;
    const o = numOr(a.o, 0), m = numOr(a.m, 0), p = numOr(a.p, 0);
    const r = { id: a.id, displayName: name, preds: (a.preds || []).slice(), o, m, p, startTime: a.startTime || '', te: (o + 4 * m + p) / 6, variance: Math.pow((p - o) / 6, 2) };
    list.push(r); byId[a.id] = r;
  });
  list.forEach((r) => { r.preds = r.preds.filter((pid) => byId[pid] && pid !== r.id); });
  if (!list.length) return { empty: true };
  const warnings = []; list.forEach((r) => { if (r.p < r.o) warnings.push(`"${r.displayName}" has P < O`); if (r.o < 0 || r.m < 0 || r.p < 0) warnings.push(`"${r.displayName}" has a negative estimate`); });
  const indeg = {}, adj = {}; list.forEach((r) => { indeg[r.id] = 0; adj[r.id] = []; }); list.forEach((r) => r.preds.forEach((pid) => { adj[pid].push(r.id); indeg[r.id]++; }));
  const q = list.filter((r) => indeg[r.id] === 0).map((r) => r.id), orderIds = [];
  while (q.length) { const id = q.shift(); orderIds.push(id); adj[id].forEach((nid) => { if (--indeg[nid] === 0) q.push(nid); }); }
  if (orderIds.length !== list.length) return { error: 'Cycle detected in the network. Check your predecessor selections.' };
  const order = orderIds.map((id) => byId[id]), longestTo = {}, shortestTo = {}, longestFrom = {}, shortestFrom = {}, sT = {}, eT = {};
  order.forEach((r) => {
    let lmax = 0, lpred = null, smin = 0, spred = null, first = true;
    r.preds.forEach((pid) => { const lp = longestTo[pid] || 0, sp = shortestTo[pid] || 0; if (first || lp > lmax) { lmax = lp; lpred = pid; } if (first || sp < smin) { smin = sp; spred = pid; } first = false; });
    if (r.preds.length && r.startTime && parseStartTime(r.startTime) !== null) { let off = (parseStartTime(r.startTime) - globalStartMin) / 60; if (off < 0) off += 24; lmax = Math.max(lmax, off); smin = Math.max(smin, off); }
    longestTo[r.id] = r.te + lmax; shortestTo[r.id] = r.te + smin; longestFrom[r.id] = lpred; shortestFrom[r.id] = spred; sT[r.id] = lmax; eT[r.id] = lmax + Math.max(0, r.te);
  });
  const usedAsPred = new Set(); list.forEach((r) => r.preds.forEach((pid) => usedAsPred.add(pid)));
  const terminals = list.filter((r) => !usedAsPred.has(r.id)); if (!terminals.length) return { error: 'No terminal activities' };
  let ltTerm = null, ltDur = -Infinity, stTerm = null, stDur = Infinity;
  terminals.forEach((t) => { if (longestTo[t.id] > ltDur) { ltDur = longestTo[t.id]; ltTerm = t.id; } if (shortestTo[t.id] < stDur) { stDur = shortestTo[t.id]; stTerm = t.id; } });
  const buildPath = (tid, from) => { const path = [], seen = new Set(); let cur = tid; while (cur && !seen.has(cur)) { seen.add(cur); path.unshift(cur); cur = from[cur]; } return path; };
  const longestPath = buildPath(ltTerm, longestFrom), shortestPath = buildPath(stTerm, shortestFrom), longSet = new Set(longestPath);
  let varSum = 0; list.forEach((r) => { if (longSet.has(r.id)) varSum += r.variance; });
  return { list, byId, order, startTime: sT, endTime: eT, tasks: rawTasks, globalStartMin, paths: { longestPath, longestDuration: ltDur, shortestPath, shortestDuration: stDur, longestTo, shortestTo }, longSet, shortSet: new Set(shortestPath), variance: varSum, sd: Math.sqrt(varSum), warnings };
}

function renderPertAll(skipSave = false) {
  const valid = new Set(pertActs.map((a) => a.id)); pertActs.forEach((a) => { a.preds = a.preds.filter((pid) => pid !== a.id && valid.has(pid)); });
  if (!skipSave && pertDate) {
    if (pertActs.length || pertTasks.length || (pertStart && pertStart !== START_DEFAULT)) appStorage.setItem(KEYS.PERT_PREFIX + pertDate, JSON.stringify({ activities: pertActs, startTime: pertStart, tasks: pertTasks }));
    else if (appStorage.getItem(KEYS.PERT_PREFIX + pertDate) !== null) appStorage.removeItem(KEYS.PERT_PREFIX + pertDate);
  }
  const tableBody = document.getElementById('pertTableBody'), tasksEl = document.getElementById('pertTasksList');
  if (tableBody) tableBody.innerHTML = !pertDate ? '<div class="pert-empty-row">Select a date on the calendar to manage its PERT network.</div>' : (!pertActs.length ? '<div class="pert-empty-row">No activities yet. Click <b>+ Activity</b> or <b>Example</b> to start. Drag the \u22ee\u22ee handle to reorder.</div>' : pertActs.map((a) => {
    const o = numOr(a.o, 0), m = numOr(a.m, 0), p = numOr(a.p, 0), te = (o + 4 * m + p) / 6;
    const predText = a.preds.length ? a.preds.map((pid) => pertActs.find((x) => x.id === pid)?.activityText?.trim() || '(no activity)').join(', ') : 'None';
    return `<div class="pert-activity-row" data-row-id="${a.id}"><div class="pert-drag-handle" title="Drag to reorder">&#8942;&#8942;</div><input class="pert-act-input" type="text" data-id="${a.id}" data-field="activity" value="${escapeHtml(a.activityText || '')}" placeholder="e.g. bathing, cooking\u2026" autocomplete="off"><div class="pert-preds-wrapper" data-row-id="${a.id}"><div class="pert-preds-display${a.preds.length ? '' : ' empty'}" data-row-id="${a.id}" tabindex="0" role="button">${escapeHtml(predText)}</div></div><input type="time" class="pert-start-input" data-id="${a.id}" data-field="start" value="${escapeHtml(!a.preds.length ? (pertStart || START_DEFAULT) : (a.startTime || ''))}"${!a.preds.length ? ' disabled' : ''}><input class="pert-o${o < 0 ? ' invalid' : ''}" type="number" step="0.1" value="${a.o}" data-id="${a.id}" data-field="o"><input class="pert-m" type="number" step="0.1" value="${a.m}" data-id="${a.id}" data-field="m"><input class="pert-p${p < o ? ' invalid' : ''}" type="number" step="0.1" value="${a.p}" data-id="${a.id}" data-field="p"><input class="pert-te-input" type="number" step="0.1" value="${fmtNum(te, 2)}" data-id="${a.id}" data-field="te"><div class="pert-row-actions"><button type="button" class="pert-ins" data-insert="${a.id}" title="Insert after">+</button><button type="button" class="pert-dup" data-dup="${a.id}" title="Duplicate">&#128203;</button><button type="button" class="pert-del" data-del="${a.id}" title="Delete">&#128465;</button></div></div>`;
  }).join(''));
  if (tasksEl) tasksEl.innerHTML = !pertDate ? '<div class="pert-tasks-empty">Select a date to add tasks.</div>' : (!pertTasks.length ? '<div class="pert-tasks-empty">No tasks yet \u2014 click <b>+ Task</b>.</div>' : pertTasks.map((t) => `<div class="pert-task-row" data-task-id="${escapeHtml(t.id)}"><input class="pert-task-name" type="text" value="${escapeHtml(t.name)}" placeholder="Task name" data-task-field="name" data-task-id="${escapeHtml(t.id)}"><input class="pert-task-time" type="text" value="${escapeHtml(t.time)}" placeholder="0.0h" data-task-field="time" data-task-id="${escapeHtml(t.id)}"><button type="button" class="pert-task-del" data-task-del="${escapeHtml(t.id)}">&#10005;</button></div>`).join(''));
  const res = computePertAnalysis(pertActs, pertTasks, pertStart);
  renderPertVisuals(res);
  const chip = document.getElementById('pertDateChip'), stEl = document.getElementById('pertStartTime');
  if (chip) { if (!pertDate) chip.textContent = '\u2014'; else { const [y, m, d] = pertDate.split('-').map(Number); chip.textContent = new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); } }
  if (stEl && document.activeElement !== stEl) stEl.value = parseStartTime(pertStart) === null ? START_DEFAULT : pertStart;
}

function renderPertVisuals(res) {
  const sumEl = document.getElementById('pertSummary'), svgEl = document.getElementById('pertSvg'), sMin = parseStartTime(pertStart) ?? 480;
  const chron = (!res || res.empty || res.error || !res.list) ? [] : [...res.list.map((a) => ({ time: res.startTime[a.id], end: res.endTime[a.id], type: 'activity', name: a.displayName, startClock: fmtClk(sMin + res.startTime[a.id] * 60), endClock: fmtClk(sMin + res.endTime[a.id] * 60) })), ...pertTasks.map((t) => ({ t, hrs: taskHrs(t.time, sMin) })).filter((x) => x.hrs !== null).map(({ t, hrs }) => ({ time: hrs, type: 'task', name: t.name || '(task)', startClock: fmtClk(sMin + hrs * 60) }))].sort((a, b) => Math.abs(a.time - b.time) > 1e-9 ? a.time - b.time : (a.type !== b.type ? (a.type === 'activity' ? -1 : 1) : 0));
  if (sumEl) {
    if (res.empty) sumEl.innerHTML = '<div class="pert-msg">Add at least one named activity to build the network.</div>';
    else if (res.error) sumEl.innerHTML = `<div class="pert-msg error">&#9888; ${escapeHtml(res.error)}</div>`;
    else {
      const itm = (l, v, c = '') => `<div class="pert-summary-item"><span class="pert-summary-label">${escapeHtml(l)}</span><span class="pert-summary-value${c ? ` ${c}` : ''}">${v}</span></div>`;
      const chHtml = chron.length ? chron.map((e) => e.type === 'activity' ? `<span class="chron-act">${escapeHtml(e.name)}</span> <span class="chron-time">${escapeHtml(e.startClock)} &rarr; ${escapeHtml(e.endClock)}</span>` : `<span class="chron-task">&#128205; ${escapeHtml(e.name)}</span> <span class="chron-time">@ ${escapeHtml(e.startClock)}</span>`).join(' <span class="chron-arrow">&rsaquo;</span> ') : '<span>\u2014</span>';
      sumEl.innerHTML = [itm('Start Time (Node 1)', escapeHtml(fmtClk(sMin)), 'mono'), itm('Finish Time (Node n)', escapeHtml(fmtClk(sMin + res.paths.longestDuration * 60)), 'mono'), itm('Longest Path Duration', `${fmtNum(res.paths.longestDuration)} h`, 'critical'), itm('Shortest Path Duration', `${fmtNum(res.paths.shortestDuration)} h`, 'shortest'), itm('Std. Deviation (\u03c3)', fmtNum(res.sd, 3)), itm('Variance (\u03c3\u00b2)', fmtNum(res.variance, 4)), itm('Activities', String(res.list.length)), itm('Tasks', String(pertTasks.length)), `<div class="pert-summary-item pert-summary-wide"><span class="pert-summary-label">Chronology (Activities &amp; Tasks)</span><span class="pert-summary-value chron">${chHtml}</span></div>`, res.warnings?.length ? `<div class="pert-msg warn">&#9888; ${escapeHtml(res.warnings.slice(0, 6).join(' \u00b7 '))}</div>` : ''].join('');
    }
  }
  if (!svgEl) return;
  if (res.empty || res.error) { svgEl.innerHTML = ''; svgEl.removeAttribute('viewBox'); svgEl.removeAttribute('width'); svgEl.removeAttribute('height'); svgEl.style.transform = ''; baseW = baseH = panX = panY = 0; return; }
  const { list, byId, startTime: sT, endTime: eT } = res, colorOf = Object.fromEntries(list.map((a, i) => [a.id, ACTIVITY_COLORS[i % ACTIVITY_COLORS.length]]));
  const succ = {}; list.forEach((a) => { succ[a.id] = []; }); list.forEach((a) => a.preds.forEach((pid) => succ[pid]?.push(a.id)));
  const paths = [], dfs = (id, p) => { if (paths.length >= 200 || p.length > 80) return; p.push(id); const s = succ[id] || []; if (!s.length) paths.push(p.slice()); else for (let i = 0; i < s.length && paths.length < 200; i++) dfs(s[i], p); p.pop(); };
  list.filter((a) => !a.preds.some((pid) => byId[pid])).forEach((a) => dfs(a.id, []));
  paths.forEach((p) => { p._dur = p.reduce((s, id) => s + (byId[id]?.te || 0), 0); });
  paths.sort((a, b) => Math.abs(b._dur - a._dur) > 1e-9 ? b._dur - a._dur : (b.length - a.length) || a.join(',').localeCompare(b.join(',')));
  const laneOf = {}; paths.forEach((p, i) => { const l = i === 0 ? 0 : (i % 2 === 1 ? Math.ceil(i / 2) : -Math.ceil(i / 2)); p.forEach((id) => { if (laneOf[id] === undefined) laneOf[id] = l; }); });
  list.forEach((a) => { if (laneOf[a.id] === undefined) laneOf[a.id] = 0; });
  const laneTimes = {}; list.forEach((a) => { (laneTimes[laneOf[a.id]] ||= []).push(sT[a.id], eT[a.id]); });
  let reqScale = 0; Object.values(laneTimes).forEach((arr) => { const u = Array.from(new Set(arr.slice().sort((a, b) => a - b))); for (let i = 1; i < u.length; i++) if (u[i] - u[i - 1] > 1e-9) reqScale = Math.max(reqScale, (NODE_R * 2 + 2) / (u[i] - u[i - 1])); });
  const timeScale = reqScale <= 0 ? 60 : Math.max(2, reqScale), minT = Math.min(...list.map((a) => sT[a.id] || 0), 0), minL = Math.min(0, ...list.map((a) => laneOf[a.id]));
  const t2x = (t) => PAD_X + NODE_R + (t - minT) * timeScale, l2y = (l) => PAD_Y + NODE_R + (l - minL) * LANE_H;
  const nodeMap = new Map(); list.forEach((a) => { const l = laneOf[a.id]; [[sT[a.id], l], [eT[a.id], l]].forEach(([t, ln]) => { const k = `${t.toFixed(4)}|${ln}`; if (!nodeMap.has(k)) nodeMap.set(k, { time: t, lane: ln }); }); });
  const sortedNodes = Array.from(nodeMap.values()).sort((a, b) => Math.abs(a.time - b.time) > 1e-9 ? a.time - b.time : (Math.abs(a.lane) - Math.abs(b.lane)) || b.lane - a.lane);
  sortedNodes.forEach((n, i) => { n.num = i + 1; n.x = t2x(n.time); n.y = l2y(n.lane); });
  const B = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }, grow = (x1, y1, x2, y2) => { B.minX = Math.min(B.minX, x1); B.minY = Math.min(B.minY, y1); B.maxX = Math.max(B.maxX, x2); B.maxY = Math.max(B.maxY, y2); };
  const occupied = [], occupy = (x, y, w, h) => occupied.push({ x, y, w, h });
  sortedNodes.forEach((n) => occupy(n.x - NODE_R - 2, n.y - NODE_R - 2, NODE_R * 2 + 4, NODE_R * 2 + 4));
  list.forEach((a) => { const x1 = t2x(sT[a.id]), x2 = t2x(eT[a.id]), y = l2y(laneOf[a.id]); occupy(Math.min(x1, x2) - 3, y - 7, Math.abs(x2 - x1) + 6, 14); });
  const jobs = list.map((a) => {
    const lines = wrapLbl(a.displayName, 16, 2), teTxt = `t\u2091 ${fmtNum(a.te)}h`, tmTxt = `${fmtClk(sMin + sT[a.id] * 60)}\u2192${fmtClk(sMin + eT[a.id] * 60)}`;
    const maxCh = Math.max(5, ...lines.map((l) => l.length), teTxt.length, tmTxt.length);
    return { a, cx: (t2x(sT[a.id]) + t2x(eT[a.id])) / 2, baseY: l2y(laneOf[a.id]), m: { lines, teTxt, tmTxt, width: maxCh * 6.25 + 14, height: 12 + (lines.length - 1) * 12 + 22 + 8 } };
  }).sort((p, q) => Math.abs(p.cx - q.cx) > 0.5 ? p.cx - q.cx : q.m.width - p.m.width);
  const levelH = Math.max(50, ...jobs.map((j) => j.m.height)) + 12, dMinX = Math.min(...sortedNodes.map((n) => n.x - NODE_R), 0), dMaxX = Math.max(...sortedNodes.map((n) => n.x + NODE_R), 140);
  const clampX = (x, w) => (w >= dMaxX - dMinX) ? dMinX + (dMaxX - dMinX - w) / 2 : Math.max(dMinX, Math.min(x, dMaxX - w));
  const pickRect = (cx, baseY, w, h) => {
    let best = null, bestArea = Infinity;
    for (const lv of [0, -1, -2, -3, 1, 2, 3]) {
      const r = { x: clampX(cx - w / 2, w), y: baseY + lv * levelH - h / 2, w, h };
      let area = 0; for (const o of occupied) { const aw = Math.min(r.x + r.w, o.x + o.w) - Math.max(r.x, o.x), ah = Math.min(r.y + r.h, o.y + o.h) - Math.max(r.y, o.y); if (aw > 0 && ah > 0) area += aw * ah; }
      if (area < bestArea) { bestArea = area; best = r; } if (area === 0) break;
    }
    return best;
  };
  jobs.forEach((j) => { const r = pickRect(j.cx, j.baseY, j.m.width, j.m.height); j.a._label = { rect: r, m: j.m }; occupy(r.x - 2, r.y - 2, r.w + 4, r.h + 4); });
  let svg = '';
  list.forEach((a) => {
    const ml = laneOf[a.id], ms = sT[a.id];
    a.preds.forEach((pid) => {
      if (!byId[pid] || (Math.abs(eT[pid] - ms) < 1e-9 && laneOf[pid] === ml)) return;
      const x1 = t2x(eT[pid]), y1 = l2y(laneOf[pid]), x2 = t2x(ms), y2 = l2y(ml), c = Math.max((x2 - x1) * 0.4, 20);
      svg += `<path d="${Math.abs(x1 - x2) < 0.5 ? `M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}` : `M ${x1.toFixed(2)} ${y1.toFixed(2)} C ${(x1 + c).toFixed(2)} ${y1.toFixed(2)}, ${(x2 - c).toFixed(2)} ${y2.toFixed(2)}, ${x2.toFixed(2)} ${y2.toFixed(2)}`}" class="pert-connector"/>`;
      grow(Math.min(x1, x2) - 24, Math.min(y1, y2), Math.max(x1, x2) + 24, Math.max(y1, y2));
    });
  });
  list.forEach((a) => {
    const x1 = t2x(sT[a.id]), x2 = t2x(eT[a.id]), y = l2y(laneOf[a.id]), col = colorOf[a.id];
    svg += `<line x1="${x1.toFixed(2)}" y1="${y.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y.toFixed(2)}" class="pert-edge" style="stroke:${col}"><title>${escapeHtml(`${a.displayName} \u00b7 te=${fmtNum(a.te)}`)}</title></line>`;
    grow(Math.min(x1, x2) - 4, y - 5, Math.max(x1, x2) + 4, y + 5);
    const pl = a._label; if (!pl) return;
    const r = pl.rect, m = pl.m, ax = Math.max(Math.min(r.x + r.w / 2, Math.max(x1, x2)), Math.min(x1, x2)), bx = Math.max(r.x, Math.min(ax, r.x + r.w)), by = Math.max(r.y, Math.min(y, r.y + r.h));
    if (Math.abs(y - by) > 0.5 || Math.abs(ax - bx) > 0.5) svg += `<line x1="${ax.toFixed(2)}" y1="${y.toFixed(2)}" x2="${bx.toFixed(2)}" y2="${by.toFixed(2)}" class="pert-label-link" style="stroke:${col};stroke-opacity:0.6"/>`;
    svg += `<rect x="${r.x.toFixed(2)}" y="${r.y.toFixed(2)}" width="${r.w.toFixed(2)}" height="${r.h.toFixed(2)}" rx="5" class="pert-edge-label-bg" style="stroke:${col};stroke-opacity:0.55"/>`;
    const mx = r.x + r.w / 2; let ty = r.y + 12;
    m.lines.forEach((ln, idx) => { svg += `<text x="${mx.toFixed(2)}" y="${(ty + idx * 12).toFixed(2)}" class="pert-edge-label" style="fill:${col}">${escapeHtml(ln)}</text>`; });
    ty += (m.lines.length - 1) * 12 + 11;
    svg += `<text x="${mx.toFixed(2)}" y="${ty.toFixed(2)}" class="pert-edge-sub" style="fill:${col};font-weight:700">${escapeHtml(m.teTxt)}</text><text x="${mx.toFixed(2)}" y="${(ty + 11).toFixed(2)}" class="pert-edge-sub" style="fill:${col};fill-opacity:0.7">${escapeHtml(m.tmTxt)}</text>`;
    grow(r.x, r.y, r.x + r.w, r.y + r.h);
  });
  sortedNodes.forEach((n) => { svg += `<circle cx="${n.x.toFixed(2)}" cy="${n.y.toFixed(2)}" r="${NODE_R}" class="pert-node-circle"/><text x="${n.x.toFixed(2)}" y="${n.y.toFixed(2)}" class="pert-node-num">${n.num}</text>`; grow(n.x - NODE_R, n.y - NODE_R, n.x + NODE_R, n.y + NODE_R); });
  const chain = res.paths.longestPath.map((id) => byId[id]).filter(Boolean);
  if (chain.length) pertTasks.map((t) => ({ t, hrs: taskHrs(t.time, sMin) })).filter((x) => x.hrs !== null).sort((a, b) => a.hrs - b.hrs).forEach((item) => {
    const T = Math.max(0, Math.min(item.hrs, res.paths.longestDuration)), host = chain.find((c) => T <= eT[c.id] + 1e-6) || chain.at(-1), dx = t2x(T), dy = l2y(laneOf[host.id] ?? 0);
    const lines = wrapLbl(item.t.name || '(task)', 18, 2), tm = fmtClk(sMin + item.hrs * 60), w = Math.max(5, ...lines.map((l) => l.length), tm.length) * 6 + 14, h = lines.length * 11 + 27, r = pickRect(dx, dy, w, h);
    grow(dx - 7, dy - 7, dx + 7, dy + 7); grow(r.x, r.y, r.x + r.w, r.y + r.h); occupy(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
    const lx = Math.max(r.x, Math.min(dx, r.x + r.w)), ly = Math.max(r.y, Math.min(dy, r.y + r.h));
    svg += `<line x1="${dx.toFixed(2)}" y1="${dy.toFixed(2)}" x2="${lx.toFixed(2)}" y2="${ly.toFixed(2)}" class="pert-task-link"/><circle cx="${dx.toFixed(2)}" cy="${dy.toFixed(2)}" r="5" class="pert-task-dot"/><rect x="${r.x.toFixed(2)}" y="${r.y.toFixed(2)}" width="${r.w.toFixed(2)}" height="${r.h.toFixed(2)}" rx="5" class="pert-task-label-bg"/>`;
    lines.forEach((ln, i) => { svg += `<text x="${(r.x + r.w / 2).toFixed(2)}" y="${(r.y + 12 + i * 11).toFixed(2)}" class="pert-task-label">${escapeHtml(ln)}</text>`; });
    svg += `<text x="${(r.x + r.w / 2).toFixed(2)}" y="${(r.y + 12 + lines.length * 11).toFixed(2)}" class="pert-task-sub">${escapeHtml(tm)}</text>`;
  });
  const vx = (isFinite(B.minX) ? B.minX : 0) - 26, vy = (isFinite(B.minY) ? B.minY : 0) - 26, vw = ((isFinite(B.maxX) ? B.maxX : 400) - (isFinite(B.minX) ? B.minX : 0)) + 52, vh = ((isFinite(B.maxY) ? B.maxY : 200) - (isFinite(B.minY) ? B.minY : 0)) + 52;
  svgEl.setAttribute('viewBox', `${vx.toFixed(2)} ${vy.toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`); svgEl.innerHTML = svg;
  baseW = Math.max(1, Math.round(vw)); baseH = Math.max(1, Math.round(vh)); svgEl.setAttribute('width', String(baseW)); svgEl.setAttribute('height', String(baseH));
  applyPertZoom();
}
function applyPertZoom() {
  const svgEl = document.getElementById('pertSvg'), zEl = document.getElementById('pertZoomLevel'), sEl = document.getElementById('pertNetworkScroll');
  if (!svgEl || !baseW || !baseH) return;
  zoom = Math.max(0.15, Math.min(3.5, zoom));
  if (sEl) { const r = sEl.getBoundingClientRect(); if (r.width > 120 && r.height > 120) { panX = Math.min(r.width - 48, Math.max(48 - baseW * zoom, panX)); panY = Math.min(r.height - 48, Math.max(48 - baseH * zoom, panY)); } }
  svgEl.style.transformOrigin = '0 0'; svgEl.style.transform = `translate3d(${panX.toFixed(1)}px, ${panY.toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`;
  if (zEl) zEl.textContent = `${Math.round(zoom * 100)}%`;
}
function pertFit() {
  const sEl = document.getElementById('pertNetworkScroll'); if (!baseW || !baseH || !sEl) return;
  const r = sEl.getBoundingClientRect(), rw = r.width || sEl.clientWidth || 640, rh = r.height || sEl.clientHeight || 340;
  zoom = Math.max(0.15, Math.min(Math.max(120, rw - 32) / baseW, Math.max(120, rh - 32) / baseH, 1.25));
  panX = Math.round((rw - baseW * zoom) / 2); panY = Math.round((rh - baseH * zoom) / 2); sEl.scrollLeft = sEl.scrollTop = 0; applyPertZoom();
}

// ============================================================================
// 8. PEOPLE JOURNAL / CRM / CSV / DEDUP DSU / CENTER / PROFILE / SEARCH
// ============================================================================
const uniq = (a) => Array.from(new Set((a || []).filter(Boolean)));
const listPhones = (o) => Array.isArray(o?.phones) ? o.phones : (o?.phone ? [o.phone] : []);
const listEmails = (o) => Array.isArray(o?.emails) ? o.emails : (o?.email ? [o.email] : []);
const normPhone = (ph) => { const d = String(ph || '').replace(/\D/g, ''); return d.length >= 7 ? d.slice(-10) : ''; };
const normEmail = (em) => String(em || '').trim().toLowerCase();
const DEF_DUP = { phone: true, email: true, nameExact: true, nameNoPhone: true, similarNoPhone: true, nameSimilar: false, matchMode: 'any' };
let pjMeta = { customTags: [], profiles: {}, savedViews: [], notContactedDays: 60, backups: [], dupCriteria: { ...DEF_DUP }, mergedPersonIds: {}, deletedPersonIds: {} };
let regCache = null, dupCache = null, dupCacheSig = '', selPid = null, peopleFilter = '', peopleViewMode = 'all';
let editEncId = null, editEncDay = null, pjTab = 'dashboard', pjPSort = 'recent', pjPFilter = 'all', pjPSearch = '';
let pjFuFilter = 'all', pjBdayHor = 30, pjAdvCrit = { query: '', status: '', hasPhone: false, hasEmail: false, missingPhone: false, hasFu: false, hasBday: false, favOnly: false };
let pjShowFu = false, pjShowBday = false, pjShowSv = false, pjTagFilt = 'all', pjTagSrch = '', pjTagScope = 'contacts', pjGlobFilt = 'all';
let expandedEncs = new Set(), pjMergePreset = null, reschCtx = null, voiceRec = null, voiceTgt = null;

function syncMetaFromStorage() {
  const m = loadPjMeta();
  pjMeta = { ...m, dupCriteria: { ...DEF_DUP, ...(m.dupCriteria || {}) } };
}
const persistMeta = () => { savePjMeta(pjMeta); dupCache = null; };
const pjProfile = (pid) => (pjMeta.profiles[pid] ||= { favorite: false, birthday: '', relation: '', nickname: '', nextAction: '', nextActionDue: '', nextActionStatus: 'open', contactFrequencyDays: 60, priority: 'normal', trustLevel: 3, notes: '', tags: [], updatedAt: Date.now() });
export function invalidatePjCache() { regCache = null; dupCache = null; }
const pjAllTags = () => Array.from(new Set([...PJ_TAGS, ...(pjMeta.customTags || [])]));
const pjTagMeta = (t) => PJ_TAG_META[t] || { label: t, icon: '\ud83c\udff7', cls: 'other' };
const pjName = (p, pid) => (pjMeta.profiles?.[pid]?.displayName?.trim()) || p?.name?.trim() || pid || 'Unknown';
const pjResolvePid = (pid) => { let c = pid; const seen = new Set(); while (c && pjMeta.mergedPersonIds?.[c]?.targetPid && !seen.has(c)) { seen.add(c); c = pjMeta.mergedPersonIds[c].targetPid; } return c; };
const listPjDays = () => appStorage.keys().filter((k) => k.startsWith(KEYS.PJ_PREFIX) && /^\d{4}-\d{2}-\d{2}$/.test(k.slice(KEYS.PJ_PREFIX.length))).map((k) => k.slice(KEYS.PJ_PREFIX.length)).sort().reverse();
const dayDiff = (d1, d2) => (!d1 || !d2) ? 9999 : Math.round((new Date(`${d2}T00:00:00`) - new Date(`${d1}T00:00:00`)) / 86400000);

function getPjReg() {
  if (regCache) return regCache;
  const map = new Map();
  const findTarget = (pid, name) => { const h = pjMeta.mergedPersonIds?.[pid] || pjMeta.mergedPersonIds?.[normalizePjName(name)]; return h ? pjResolvePid(h.targetPid) : null; };
  const ensure = (rPid, rName) => { const pid = findTarget(rPid, rName) || rPid; if (!map.has(pid)) map.set(pid, { personId: pid, name: rName || pid, nickname: '', phones: [], emails: [], tags: [], encounters: [], isContact: false, lastSeen: '', source: '', profile: {}, organization: '', role: '', notes: '' }); return map.get(pid); };
  for (const c of loadPjContacts()) {
    if (!c || (!c.name && !c.personId)) continue;
    const rPid = c.personId || normalizePjName(c.name), rNorm = normalizePjName(c.name);
    if (pjMeta.deletedPersonIds?.[rPid] || (rNorm && pjMeta.deletedPersonIds?.[rNorm])) continue;
    const p = ensure(rPid, c.name || 'Unnamed'); p.isContact = true; p.phones = uniq([...p.phones, ...listPhones(c)]); p.emails = uniq([...p.emails, ...listEmails(c)]); p.tags = uniq([...p.tags, ...(Array.isArray(c.tags) ? c.tags : [])]);
    ['nickname', 'organization', 'role', 'notes', 'source'].forEach((k) => { if (c[k] && !p[k]) p[k] = c[k]; });
    p.profile = { ...p.profile, ...c };
  }
  for (const ds of listPjDays()) {
    for (const e of (getPjDayData(ds)?.encounters || [])) {
      if (!e || (!e.name && !e.personId)) continue;
      const rPid = e.personId || normalizePjName(e.name); if (pjMeta.deletedPersonIds?.[rPid]) continue;
      const p = ensure(rPid, e.name || 'Unnamed'); p.encounters.push({ ...e, _date: ds }); if (!p.lastSeen || ds > p.lastSeen) p.lastSeen = ds;
      p.phones = uniq([...p.phones, ...listPhones(e)]); p.emails = uniq([...p.emails, ...listEmails(e)]); p.tags = uniq([...p.tags, ...(Array.isArray(e.tags) ? e.tags : [])]);
      ['nickname', 'relation', 'birthday'].forEach((k) => { if (e[k] && !p.profile[k]) p.profile[k] = e[k]; });
    }
  }
  for (const p of map.values()) {
    const pr = pjMeta.profiles?.[p.personId];
    if (pr) { if (pr.displayName) p.name = pr.displayName; if (pr.tags?.length) p.tags = uniq([...p.tags, ...pr.tags]); ['relation', 'birthday', 'nickname'].forEach((k) => { if (pr[k]) p.profile[k] = pr[k]; }); }
  }
  return (regCache = Array.from(map.values()));
}
function pjAllPeople() {
  const today = getTodayStr();
  return getPjReg().map((p) => {
    const pr = pjProfile(p.personId), days = p.lastSeen ? dayDiff(p.lastSeen, today) : 9999, freq = Number(pr.contactFrequencyDays || pjMeta.notContactedDays || 60);
    const st = days <= Math.max(14, Math.round(freq * 0.5)) ? { label: 'Active', cls: 'good', days } : (days <= freq ? { label: 'Cooling', cls: 'warn', days } : { label: 'Neglected', cls: 'bad', days });
    let sc = st.label === 'Active' ? 85 : (st.label === 'Cooling' ? 55 : 25) + Math.min(15, p.encounters.length * 3) + (pr.favorite ? 5 : 0);
    if (pr.nextAction && pr.nextActionStatus !== 'done' && pr.nextActionDue && pr.nextActionDue < today) sc -= 15;
    return { ...p, name: pjName(p, p.personId), _profile: pr, _status: st, _health: Math.max(5, Math.min(100, sc)) };
  });
}
const findKnown = (n) => { const norm = normalizePjName(n); return norm ? getPjReg().find((p) => p.personId === n || normalizePjName(p.name) === norm) || null : null; };
const pjMutated = (dates = []) => { invalidatePjCache(); emit('calendar:render'); dates.filter(Boolean).forEach((ds) => emit('cell:update', { dateStr: ds, pop: true })); if (state.selectedDateStr) renderPjDailySection(state.selectedDateStr); if (document.getElementById('pjCenterOverlay')?.classList.contains('active')) renderPjCenter(); if (document.getElementById('pjPeopleOverlay')?.classList.contains('active')) renderPjDirectory(); };

export function findPjDuplicates(criteria = pjMeta.dupCriteria) {
  const c = { ...DEF_DUP, ...(criteria || {}) }, sig = JSON.stringify(c) + '|' + getPjReg().length;
  if (dupCache && dupCacheSig === sig) return dupCache;
  const all = getPjReg(), pairs = [], seen = new Set(), toksOf = (n) => normalizePjName(n).split(' ').filter((w) => w.length > 1);
  // Precompute normalized sets + inverted candidate buckets for OR-mode fast lookup
  const metaList = all.map((p, idx) => ({ idx, p, ph: p.phones.map(normPhone).filter(Boolean), phSet: new Set(p.phones.map(normPhone).filter(Boolean)), em: p.emails.map(normEmail).filter(Boolean), emSet: new Set(p.emails.map(normEmail).filter(Boolean)), norm: normalizePjName(p.name), toks: toksOf(p.name) }));
  const candPairs = new Set();
  const addBucket = (mapObj, key, idx) => { if (!key) return; let arr = mapObj.get(key); if (!arr) mapObj.set(key, arr = []); for (const oi of arr) candPairs.add(`${Math.min(oi, idx)}|${Math.max(oi, idx)}`); arr.push(idx); };
  if (c.matchMode !== 'all') {
    const byPh = new Map(), byEm = new Map(), byNm = new Map(), byTok = new Map();
    metaList.forEach((m, idx) => {
      if (c.phone) m.ph.forEach((x) => addBucket(byPh, x, idx));
      if (c.email) m.em.forEach((x) => addBucket(byEm, x, idx));
      if (c.nameExact || c.nameNoPhone) addBucket(byNm, m.norm, idx);
      if (c.similarNoPhone || c.nameSimilar) m.toks.forEach((t) => addBucket(byTok, t, idx));
    });
  } else {
    for (let i = 0; i < metaList.length; i++) for (let j = i + 1; j < metaList.length; j++) candPairs.add(`${i}|${j}`);
  }
  for (const cp of candPairs) {
    const [i, j] = cp.split('|').map(Number), m1 = metaList[i], m2 = metaList[j], p1 = m1.p, p2 = m2.p;
    const key = p1.personId < p2.personId ? `${p1.personId}||${p2.personId}` : `${p2.personId}||${p1.personId}`;
    if (seen.has(key)) continue;
    const mPh = m1.ph.find((x) => m2.phSet.has(x)) || '', mEm = m1.em.find((x) => m2.emSet.has(x)) || '';
    const exName = !!(m1.norm && m1.norm === m2.norm), simName = !exName && m1.toks.length && m2.toks.length && (m1.toks.every((w) => m2.toks.includes(w)) || m2.toks.every((w) => m1.toks.includes(w))), oneNoPh = !m1.ph.length || !m2.phSet.size;
    const checks = [c.phone ? !!mPh : null, c.email ? !!mEm : null, c.nameExact ? exName : null, c.nameNoPhone ? (exName && oneNoPh) : null, c.similarNoPhone ? (simName && oneNoPh) : null, c.nameSimilar ? simName : null].filter((v) => v !== null);
    if (!checks.length || !(c.matchMode === 'all' ? checks.every(Boolean) : checks.some(Boolean))) continue;
    seen.add(key);
    const reasons = [];
    if (c.phone && mPh) reasons.push(`Same phone (${mPh})`); if (c.email && mEm) reasons.push(`Same email (${mEm})`);
    if (c.nameNoPhone && exName && oneNoPh) reasons.push(`Same name, missing phone ("${p1.name}")`); else if (c.nameExact && exName) reasons.push(`Exact name ("${p1.name}")`);
    if (c.similarNoPhone && simName && oneNoPh) reasons.push('Similar name, missing phone'); else if (c.nameSimilar && simName) reasons.push('Similar name');
    const s1 = p1.encounters.length * 3 + (p1.isContact ? 4 : 0) + p1.phones.length + p1.emails.length, s2 = p2.encounters.length * 3 + (p2.isContact ? 4 : 0) + p2.phones.length + p2.emails.length;
    pairs.push({ p1: s1 >= s2 ? p1 : p2, p2: s1 >= s2 ? p2 : p1, reason: reasons.join(' \u00b7 ') || 'Matches criteria', matchType: mPh ? 'phone' : (mEm ? 'email' : (exName ? 'name_exact' : 'name_similar')), confidence: (mPh || mEm || exName) ? 'high' : 'medium' });
  }
  dupCache = pairs; dupCacheSig = sig; return pairs;
}

export function renderPjDailySection(ds) {
  const sec = document.getElementById('pjDailySection'); if (!sec || !ds) return;
  const pjDay = getPjDayData(ds) || { encounters: [] }, encs = Array.isArray(pjDay.encounters) ? pjDay.encounters : [], dayFus = getPjFollowUpsForDate(ds);
  if (state.viewMode !== 'people-text' && !state.textCalendarMode && !dayFus.length && !encs.length) { sec.innerHTML = ''; return; }
  const reg = getPjReg(), firstMap = new Map();
  reg.forEach((p) => { let minD = ''; p.encounters.forEach((e) => { if (e._date && (!minD || e._date < minD)) minD = e._date; }); if (minD) firstMap.set(p.personId, minD); });
  const todayStr = getTodayStr(), newFaces = encs.filter((e) => firstMap.get(e.personId || normalizePjName(e.name)) === ds).length;
  const fuHtml = dayFus.length ? `<div class="pj-day-followups-card"><div class="pj-day-followups-header"><span class="pj-day-followups-title">&#9200; Follow-ups Scheduled for this Date (${dayFus.length})</span></div><div class="pj-day-followups-list">${dayFus.map((fu) => `
    <div class="pj-day-followup-row ${ds < todayStr && fu.status !== 'done' ? 'overdue' : ''} ${fu.status === 'done' ? 'done' : ''}"><div class="pj-encounter-avatar pj-avatar-clickable" data-pid="${escapeAttr(fu.personId)}" title="Open ${escapeAttr(fu.name)}'s profile">${escapeHtml(initialsOfPj(fu.name))}</div><div class="pj-day-followup-info"><div class="pj-day-followup-name-line"><button type="button" class="pj-person-name-btn" data-pid="${escapeAttr(fu.personId)}">${escapeHtml(fu.name)}</button><span class="pj-badge ${fu.source === 'profile' ? 'purple' : 'accent'}">${fu.source === 'profile' ? 'Profile action' : 'Encounter'}</span>${ds < todayStr && fu.status !== 'done' ? '<span class="pj-badge danger">Overdue</span>' : ''}${fu.status === 'done' ? '<span class="pj-badge success">Done</span>' : ''}</div><div class="pj-day-followup-text">&#128172; ${escapeHtml(fu.action)}</div></div><div class="pj-day-followup-actions">${fu.status !== 'done' ? `<button type="button" class="pj-btn-done" data-action="complete-followup" data-source="${escapeAttr(fu.source)}" data-pid="${escapeAttr(fu.personId)}" ${fu.encounterId ? `data-enc-id="${escapeAttr(fu.encounterId)}" data-enc-date="${escapeAttr(fu.encounterDate || ds)}"` : ''}>&#10003; Done</button><button type="button" class="pj-btn-reschedule" data-action="reschedule-followup" data-source="${escapeAttr(fu.source)}" data-pid="${escapeAttr(fu.personId)}" ${fu.encounterId ? `data-enc-id="${escapeAttr(fu.encounterId)}" data-enc-date="${escapeAttr(fu.encounterDate || ds)}"` : ''} data-due="${escapeAttr(fu.due || ds)}" data-name="${escapeAttr(fu.name)}">&#128197; Reschedule</button>` : ''}<button type="button" class="pj-action-btn" data-pid="${escapeAttr(fu.personId)}" title="Open Profile">&#128100;</button></div></div>`).join('')}</div></div>` : '';
  const listHtml = !encs.length ? (!dayFus.length ? '<div class="pj-encounter-empty">No people recorded for this date.<br>Click "Add Person Met" above to log who you interacted with.</div>' : '<div style="font-size:var(--fs-xs);color:var(--text-secondary);padding:6px 4px;">No interactions logged on this date yet.</div>') : encs.map((e) => {
    const known = findKnown(e.personId || e.name), pid = e.personId || known?.personId || normalizePjName(e.name);
    const phones = listPhones(e).length ? listPhones(e) : (known?.phones || []), emails = listEmails(e).length ? listEmails(e) : (known?.emails || []);
    const pills = [...phones.map((p) => `<span class="pj-contact-pill">&#128222; <a href="tel:${escapeAttr(p)}">${escapeHtml(p)}</a><button type="button" class="pj-contact-copy" data-copy="${escapeAttr(p)}">&#128203;</button></span>`), ...emails.map((em) => `<span class="pj-contact-pill">&#9993; <a href="mailto:${escapeAttr(em)}">${escapeHtml(em)}</a><button type="button" class="pj-contact-copy" data-copy="${escapeAttr(em)}">&#128203;</button></span>`)].join('');
    const rows = [['&#128205; Context', e.context], ['&#127963; Venue', e.venue], ['&#127750; City', e.city], ['&#128336; Time', e.timeOfDay], ['&#127873; Gifts', e.gifts], ['&#128204; Follow-up action', e.followUpAction]].filter(([, v]) => v).map(([l, v]) => `<div class="pj-detail-row"><span class="pj-detail-label">${l}:</span><span class="pj-detail-value">${escapeHtml(v)}</span></div>`).join('');
    return `<div class="pj-encounter-card ${expandedEncs.has(e.id) ? '' : 'collapsed'}" data-encounter-id="${escapeAttr(e.id)}" data-enc-date="${escapeAttr(ds)}"><div class="pj-encounter-header"><div class="pj-encounter-avatar ${known?.isContact ? 'contact-marker' : ''} pj-avatar-clickable" data-pid="${escapeAttr(pid)}">${escapeHtml(initialsOfPj(e.name))}</div><div class="pj-encounter-info"><div class="pj-encounter-name-row"><button type="button" class="pj-encounter-name-link" data-pid="${escapeAttr(pid)}">${escapeHtml(e.name || '(No name)')}</button>${e.relation ? `<span class="pj-encounter-relation">${escapeHtml(e.relation)}</span>` : ''}</div>${pills ? `<div class="pj-contact-pills">${pills}</div>` : ''}${e.tags?.length ? `<div class="pj-tags-row">${e.tags.map((t) => `<span class="pj-tag ${escapeAttr(t)}">${pjTagMeta(t).icon} ${escapeHtml(pjTagMeta(t).label)}</span>`).join('')}</div>` : ''}</div><div class="pj-encounter-actions"><button type="button" class="pj-action-btn" data-pid="${escapeAttr(pid)}">&#128100;</button><button type="button" class="pj-action-btn pj-collapse-btn" data-action="toggle">&#9662;</button><button type="button" class="pj-action-btn" data-action="edit">&#9998;</button><button type="button" class="pj-action-btn delete" data-action="delete">&times;</button></div></div><div class="pj-encounter-details">${rows}${e.topics ? `<div><div class="pj-md-label">&#128172; Topics</div><div class="pj-md-content">${renderMarkdown(e.topics)}</div></div>` : ''}${e.summary ? `<div><div class="pj-md-label">&#128221; Summary</div><div class="pj-md-content">${renderMarkdown(e.summary)}</div></div>` : ''}${e.notes ? `<div><div class="pj-md-label">&#128466; Notes</div><div class="pj-md-content">${renderMarkdown(e.notes)}</div></div>` : ''}${e.followUp ? `<button type="button" class="pj-followup-badge-btn ${e.followUp < todayStr ? 'overdue' : ''}" data-jump-followup="${escapeAttr(e.followUp)}">&#9200; Follow-up: ${getShortDate(e.followUp)}</button>` : ''}</div></div>`;
  }).join('');
  sec.innerHTML = `<div class="pj-day-summary"><div class="pj-day-summary-row"><span class="pj-day-summary-label">&#128101; People met</span><span class="pj-day-summary-value accent">${encs.length}</span></div><div class="pj-day-summary-row"><span class="pj-day-summary-label">&#10024; New faces</span><span class="pj-day-summary-value success">${newFaces}</span></div><div class="pj-day-summary-row"><span class="pj-day-summary-label">&#128199; Contacts saved</span><span class="pj-day-summary-value">${encs.filter((e) => listPhones(e).length || listEmails(e).length).length}</span></div><div class="pj-day-summary-row"><span class="pj-day-summary-label">&#9200; Follow-ups due</span><span class="pj-day-summary-value warning">${dayFus.filter((f) => f.status !== 'done').length}</span></div></div>${fuHtml}<div class="pj-encounter-list">${listHtml}</div>`;
}

const renderMultiList = (items, cls, ph, kind) => (items?.length ? items : ['']).map((v) => `<div class="pj-multi-item"><input type="${kind === 'email' ? 'email' : 'tel'}" class="${cls}" placeholder="${ph}" value="${escapeAttr(v)}" autocomplete="off"><button type="button" class="pj-multi-remove">&times;</button></div>`).join('');
const renderTagPicker = (selSet, cid, bid) => pjAllTags().map((t) => `<label class="pj-tag-check ${selSet.has(t) ? 'checked' : ''}" data-tag="${escapeAttr(t)}"><input type="checkbox" value="${escapeAttr(t)}" ${selSet.has(t) ? 'checked' : ''}><span>${pjTagMeta(t).icon} ${escapeHtml(pjTagMeta(t).label)}</span></label>`).join('') + `<div class="pj-tag-add-inline"><input type="text" id="${cid}" placeholder="+ Custom tag" maxlength="24"><button type="button" id="${bid}">+</button></div>`;
const stopVoice = () => { if (voiceRec) try { voiceRec.stop(); } catch {} voiceRec = voiceTgt = null; document.querySelectorAll('.pj-voice-btn').forEach((b) => b.classList.remove('recording')); };
function bindMultiTag(container, o) {
  const addRow = (l, tp, cl, ph) => { const r = el('div', { className: 'pj-multi-item' }); r.innerHTML = `<input type="${tp}" class="${cl}" placeholder="${ph}" autocomplete="off"><button type="button" class="pj-multi-remove">&times;</button>`; l?.append(r); r.querySelector('input')?.focus(); };
  document.getElementById(o.ap)?.addEventListener('click', () => addRow(document.getElementById(o.pl), 'tel', o.pc, '+1 555 1234'));
  document.getElementById(o.ae)?.addEventListener('click', () => addRow(document.getElementById(o.el), 'email', o.ec, 'name@example.com'));
  const ci = document.getElementById(o.ci), addTag = () => {
    const raw = (ci?.value || '').trim().toLowerCase().replace(/[^a-z0-9_\-\s]/g, ''); if (!raw) return;
    const k = raw.replace(/\s+/g, '-'); if (!pjMeta.customTags.includes(k) && !PJ_TAGS.includes(k)) { pjMeta.customTags.push(k); persistMeta(); }
    const pk = document.getElementById(o.pk), aw = pk?.querySelector('.pj-tag-add-inline');
    if (pk && aw && !pk.querySelector(`[data-tag="${CSS.escape(k)}"]`)) { const m = pjTagMeta(k), lb = el('label', { className: 'pj-tag-check checked', dataset: { tag: k } }); lb.innerHTML = `<input type="checkbox" value="${escapeAttr(k)}" checked><span>${m.icon} ${escapeHtml(raw.replace(/\b\w/g, (c) => c.toUpperCase()))}</span>`; pk.insertBefore(lb, aw); }
    if (ci) ci.value = '';
  };
  document.getElementById(o.ab)?.addEventListener('click', addTag);
  ci?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } });
  container?.addEventListener('change', (e) => { const c = e.target.closest('.pj-tag-check input'); if (c) c.closest('.pj-tag-check')?.classList.toggle('checked', !!c.checked); });
  container?.addEventListener('click', (e) => {
    if (e.target.closest('.pj-multi-remove')) return e.target.closest('.pj-multi-item')?.remove();
    const vb = e.target.closest('.pj-voice-btn');
    if (vb?.dataset.voiceTarget) {
      const tid = vb.dataset.voiceTarget; if (voiceTgt === tid) return stopVoice(); stopVoice();
      const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition, tEl = document.getElementById(tid);
      if (!SR) return showToast('Voice dictation requires Chrome/Edge speech recognition'); if (!tEl) return;
      try {
        voiceRec = new SR(); voiceRec.continuous = true; voiceRec.interimResults = false; voiceRec.lang = 'en-US';
        voiceRec.onresult = (ev) => { let tx = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) tx += ev.results[i][0].transcript + ' '; if (tx.trim()) { tEl.value = (tEl.value ? `${tEl.value.trim()} ` : '') + tx.trim(); tEl.dispatchEvent(new Event('input', { bubbles: true })); } };
        voiceRec.onerror = voiceRec.onend = stopVoice; voiceRec.start(); voiceTgt = tid;
        document.querySelectorAll(`.pj-voice-btn[data-voice-target="${CSS.escape(tid)}"]`).forEach((b) => b.classList.add('recording'));
      } catch { showToast('Could not start voice input'); stopVoice(); }
      return;
    }
    const tg = e.target.closest('.pj-tag-check'); if (tg) setTimeout(() => tg.classList.toggle('checked', !!tg.querySelector('input')?.checked), 0);
  });
}

function markFuDone(pid, encId, encDate, status = 'done') {
  const done = status === 'done';
  if (!encId && pid) { pjProfile(pid).nextActionStatus = done ? 'done' : 'open'; persistMeta(); }
  else if (encId) { for (const ds of (encDate ? [encDate] : listPjDays())) { const d = getPjDayData(ds), enc = d?.encounters?.find((x) => x.id === encId); if (enc) { enc.followUpDone = done; savePjDayData(ds, d); break; } } }
  pjMutated([encDate, state.selectedDateStr]); showToast(done ? 'Follow-up marked completed' : 'Follow-up reopened');
}

export function openAddPjEncounter(pOrD = null, encOrD = null) {
  let preset = null, dateStr = state.selectedDateStr || getTodayStr(), editId = null;
  if (typeof pOrD === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(pOrD)) { dateStr = pOrD; editId = (typeof encOrD === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(encOrD)) ? encOrD : null; }
  else if (pOrD) { preset = pOrD; if (typeof encOrD === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(encOrD)) { dateStr = encOrD; const h = getPjDayData(encOrD)?.encounters?.find((x) => x.id === pOrD); if (h) { editId = h.id; preset = null; } } }
  editEncId = editId; editEncDay = dateStr; const e = (editId ? getPjDayData(dateStr)?.encounters?.find((x) => x.id === editId) : null) || {};
  const tEl = document.getElementById('pjEncounterModalTitle'), body = document.getElementById('pjEncounterModalBody'); if (!body) return;
  if (tEl) tEl.textContent = editId ? '\u270e Edit Person / Interaction' : '\ud83d\udc64 Log Person / Interaction';
  const people = getPjReg().slice().sort((a, b) => pjName(a, a.personId).localeCompare(pjName(b, b.personId)));
  let pPid = e.personId || '', pNm = e.name || '';
  if (!pPid && preset) { if (typeof preset === 'object') { pPid = preset.personId || ''; pNm = preset.name || ''; } else { pPid = preset; pNm = people.find((x) => x.personId === preset || normalizePjName(x.name) === normalizePjName(preset))?.name || ''; } }
  body.innerHTML = `<div class="pj-quick-grid"><div class="pj-form-group"><label>&#128100; Select Person or Type Name *</label><select id="pjEncPersonSelect" style="width:100%;padding:7px 10px;border-radius:var(--r-md);border:1px solid var(--border);background:var(--input-bg);color:var(--text);font-size:var(--fs-xs);margin-bottom:6px;"><option value="">-- Choose Existing Contact (or type below) --</option>${people.map((p) => `<option value="${escapeAttr(p.personId)}" ${(pPid === p.personId || (!pPid && pNm && normalizePjName(p.name) === normalizePjName(pNm))) ? 'selected' : ''}>${escapeHtml(pjName(p, p.personId))}</option>`).join('')}</select><div class="pj-voice-field"><input type="text" id="pjEncQuickName" list="pjKnownNamesList" placeholder="Full name or clue" value="${escapeAttr(pNm)}" maxlength="80" autocomplete="off"><button type="button" class="pj-voice-btn" data-voice-target="pjEncQuickName">&#127908;</button></div><div style="font-size:var(--fs-2xs);color:var(--accent);font-weight:600;margin-top:4px;" id="pjKnownHint"></div><label style="display:inline-flex;align-items:center;gap:6px;margin-top:6px;font-size:var(--fs-xs);cursor:pointer;"><input type="checkbox" id="pjEncSaveAsContact" ${!e.id ? 'checked' : ''}><span>Save or update contact card in Directory</span></label></div><div class="pj-form-group"><label>&#128197; Interaction Date *</label><div style="display:flex;gap:6px;"><input type="date" id="pjEncDate" value="${escapeAttr(dateStr)}" style="flex:1;"><button type="button" class="btn-secondary" id="btnEncSetToday" style="padding:4px 10px;font-size:var(--fs-xs);">Today</button></div></div><div class="pj-form-group pj-quick-memory"><label>&#129504; Quick memory</label><div class="pj-voice-field"><textarea id="pjEncQuickMemory" maxlength="1000" placeholder="Topics, places, appearance or what you want to recall...">${escapeHtml(e.summary || e.notes || '')}</textarea><button type="button" class="pj-voice-btn" data-voice-target="pjEncQuickMemory">&#127908;</button></div></div></div>
    <datalist id="pjKnownNamesList">${people.map((p) => `<option value="${escapeAttr(p.name)}"></option>`).join('')}</datalist><datalist id="pjRelationsList">${PJ_RELATION_OPTIONS.map((r) => `<option value="${escapeAttr(r)}"></option>`).join('')}</datalist><datalist id="pjDemeanorsList">${PJ_DEMEANOR_OPTIONS.map((dm) => `<option value="${escapeAttr(dm)}"></option>`).join('')}</datalist>
    <details class="form-section"><summary class="form-section-header">&#128100; Contact &amp; Tags</summary><div class="form-section-body" style="padding:12px;display:flex;flex-direction:column;gap:8px;"><div class="pj-form-group"><label>Phone numbers</label><div class="pj-multi-list" id="pjPhonesList">${renderMultiList(listPhones(e), 'pj-phone-input', '+1 555 1234', 'phone')}</div><button type="button" class="pj-multi-add" id="btnAddPjPhone">+ Add phone</button></div><div class="pj-form-group"><label>Email addresses</label><div class="pj-multi-list" id="pjEmailsList">${renderMultiList(listEmails(e), 'pj-email-input', 'name@example.com', 'email')}</div><button type="button" class="pj-multi-add" id="btnAddPjEmail">+ Add email</button></div><div class="pj-form-group"><label>Tags</label><div class="pj-tag-picker" id="pjTagPicker">${renderTagPicker(new Set(Array.isArray(e.tags) ? e.tags : []), 'pjNewCustomTagInput', 'btnAddNewCustomTag')}</div></div></div></details>
    <details class="form-section"><summary class="form-section-header">&#128106; Personal Details (optional)</summary><div class="form-section-body" style="padding:12px;display:flex;flex-direction:column;gap:8px;"><div class="pj-form-row"><div class="pj-form-group"><label>Nickname</label><input type="text" id="pjEncNickname" value="${escapeAttr(e.nickname || '')}"></div><div class="pj-form-group"><label>Relation</label><input type="text" id="pjEncRelation" list="pjRelationsList" value="${escapeAttr(e.relation || '')}"></div></div><div class="pj-form-row"><div class="pj-form-group"><label>Birthday</label><input type="text" id="pjEncBirthday" value="${escapeAttr(e.birthday || '')}"></div><div class="pj-form-group"><label>Native Place</label><input type="text" id="pjEncNativePlace" value="${escapeAttr(e.nativePlace || '')}"></div></div><div class="pj-form-group"><label>Home Address</label><input type="text" id="pjEncHomeAddress" value="${escapeAttr(e.homeAddress || '')}"></div></div></details>
    <details class="form-section"><summary class="form-section-header">&#128173; Impression &amp; Interaction Details</summary><div class="form-section-body" style="padding:12px;display:flex;flex-direction:column;gap:8px;"><div class="pj-form-row"><div class="pj-form-group"><label>Demeanor</label><input type="text" id="pjEncDemeanor" list="pjDemeanorsList" value="${escapeAttr(e.demeanor || '')}"></div><div class="pj-form-group"><label>Time of day</label><input type="text" id="pjEncTimeOfDay" value="${escapeAttr(e.timeOfDay || '')}"></div></div><div class="pj-form-row"><div class="pj-form-group"><label>Venue</label><input type="text" id="pjEncVenue" value="${escapeAttr(e.venue || '')}"></div><div class="pj-form-group"><label>City / Area</label><input type="text" id="pjEncCity" value="${escapeAttr(e.city || '')}"></div></div><div class="pj-form-group"><label>Topics Discussed</label><div class="pj-voice-field"><textarea id="pjEncTopics">${escapeHtml(e.topics || '')}</textarea><button type="button" class="pj-voice-btn" data-voice-target="pjEncTopics">&#127908;</button></div></div><div class="pj-form-group"><label>Gifts / Items exchanged</label><input type="text" id="pjEncGifts" value="${escapeAttr(e.gifts || '')}"></div></div></details>
    <details class="form-section"><summary class="form-section-header">&#9200; Follow-up &amp; Extra Notes</summary><div class="form-section-body" style="padding:12px;display:flex;flex-direction:column;gap:8px;"><div class="pj-form-row"><div class="pj-form-group"><label>Follow-up Date</label><input type="date" id="pjEncFollowUp" value="${escapeAttr(e.followUp || '')}"></div><div class="pj-form-group"><label>Follow-up Action</label><input type="text" id="pjEncFollowUpAction" value="${escapeAttr(e.followUpAction || '')}"></div></div><div class="pj-form-group"><label>Additional Notes</label><div class="pj-voice-field"><textarea id="pjEncNotes">${escapeHtml(e.notes || '')}</textarea><button type="button" class="pj-voice-btn" data-voice-target="pjEncNotes">&#127908;</button></div></div></div></details>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;"><button type="button" class="btn-secondary" id="btnCancelPjEncounter">Cancel</button><button type="button" class="btn-primary" id="btnSavePjEncounter">${editId ? 'Update Encounter' : 'Save Encounter'}</button></div>`;
  ModalStack.open('pjEncounterModalOverlay', () => { stopVoice(); ModalStack.close('pjEncounterModalOverlay'); editEncId = editEncDay = null; });
  document.getElementById('btnCancelPjEncounter')?.addEventListener('click', () => ModalStack.close('pjEncounterModalOverlay'));
  document.getElementById('btnEncSetToday')?.addEventListener('click', () => { const d = document.getElementById('pjEncDate'); if (d) d.value = getTodayStr(); });
  bindMultiTag(body, { pk: 'pjTagPicker', ci: 'pjNewCustomTagInput', ab: 'btnAddNewCustomTag', pl: 'pjPhonesList', ap: 'btnAddPjPhone', pc: 'pj-phone-input', el: 'pjEmailsList', ae: 'btnAddPjEmail', ec: 'pj-email-input' });
  document.getElementById('pjEncPersonSelect')?.addEventListener('change', (ev) => {
    const p = getPjReg().find((x) => x.personId === ev.target.value); if (!p) return;
    const ni = document.getElementById('pjEncQuickName'); if (ni) ni.value = pjName(p, p.personId);
    const ht = document.getElementById('pjKnownHint'); if (ht) ht.textContent = `\u2713 Selected contact (${pjName(p, p.personId)})`;
    [['pjEncNickname', p.profile?.nickname], ['pjEncRelation', p.profile?.relation], ['pjEncBirthday', p.profile?.birthday]].forEach(([id, v]) => { const f = document.getElementById(id); if (f && !f.value && v) f.value = v; });
    if (p.phones?.length) { const l = document.getElementById('pjPhonesList'); if (l && !Array.from(l.querySelectorAll('.pj-phone-input')).some((i) => i.value.trim())) l.innerHTML = renderMultiList(p.phones, 'pj-phone-input', '+1 555 1234', 'phone'); }
    if (p.emails?.length) { const l = document.getElementById('pjEmailsList'); if (l && !Array.from(l.querySelectorAll('.pj-email-input')).some((i) => i.value.trim())) l.innerHTML = renderMultiList(p.emails, 'pj-email-input', 'name@example.com', 'email'); }
  });
  document.getElementById('pjEncQuickName')?.addEventListener('input', (ev) => {
    const k = findKnown(ev.target.value.trim()), ht = document.getElementById('pjKnownHint'), sel = document.getElementById('pjEncPersonSelect');
    if (ht) ht.textContent = k ? `\u2713 Known contact (${pjName(k, k.personId)})` : '';
    if (k && sel && sel.value !== k.personId) sel.value = k.personId;
  });
  document.getElementById('btnSavePjEncounter')?.addEventListener('click', () => {
    const v = (id) => (document.getElementById(id)?.value || '').trim(), name = v('pjEncQuickName'); if (!name) return alert('Please enter a person name.');
    const td = v('pjEncDate') || editEncDay || getTodayStr(), selPid = v('pjEncPersonSelect'), existing = (selPid ? getPjReg().find((x) => x.personId === selPid) : null) || findKnown(name);
    const personId = existing?.personId || normalizePjName(name) || `p_${Date.now().toString(36)}`, phones = uniq(Array.from(document.querySelectorAll('#pjPhonesList .pj-phone-input')).map((i) => i.value.trim())), emails = uniq(Array.from(document.querySelectorAll('#pjEmailsList .pj-email-input')).map((i) => i.value.trim())), tags = Array.from(document.querySelectorAll('#pjTagPicker input:checked')).map((i) => i.value);
    pushUndo(editEncId ? `Edit encounter ${name}` : `Log encounter ${name}`);
    const payload = { personId, name, phones, emails, tags, summary: v('pjEncQuickMemory'), notes: v('pjEncNotes') || v('pjEncQuickMemory'), nickname: v('pjEncNickname'), relation: v('pjEncRelation'), birthday: v('pjEncBirthday'), nativePlace: v('pjEncNativePlace'), homeAddress: v('pjEncHomeAddress'), demeanor: v('pjEncDemeanor'), timeOfDay: v('pjEncTimeOfDay'), venue: v('pjEncVenue'), city: v('pjEncCity'), topics: v('pjEncTopics'), gifts: v('pjEncGifts'), followUp: v('pjEncFollowUp'), followUpAction: v('pjEncFollowUpAction'), updatedAt: Date.now() };
    if (document.getElementById('pjEncSaveAsContact')?.checked) {
      const cs = loadPjContacts(), c = cs.find((x) => x.personId === personId);
      if (!c) cs.push({ personId, name, phones, emails, tags, relation: payload.relation, birthday: payload.birthday, nickname: payload.nickname, isContact: true, source: 'encounter' });
      else Object.assign(c, { name, phones: uniq([...listPhones(c), ...phones]), emails: uniq([...listEmails(c), ...emails]), tags: uniq([...(c.tags || []), ...tags]) });
      savePjContacts(cs);
    }
    const orig = editEncDay; if (editEncId && orig && orig !== td) { const od = getPjDayData(orig); if (od?.encounters) { od.encounters = od.encounters.filter((x) => x.id !== editEncId); savePjDayData(orig, od); } }
    const dd = getPjDayData(td) || { encounters: [] }; dd.encounters ||= [];
    if (editEncId) { const i = dd.encounters.findIndex((x) => x.id === editEncId); if (i !== -1) dd.encounters[i] = { ...dd.encounters[i], ...payload }; else dd.encounters.push({ id: editEncId, createdAt: Date.now(), ...payload }); }
    else dd.encounters.push({ id: `e_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, createdAt: Date.now(), ...payload });
    savePjDayData(td, dd); const wasE = !!editEncId; ModalStack.close('pjEncounterModalOverlay'); pjMutated([td, orig, payload.followUp]); showToast(wasE ? 'Encounter updated' : 'Encounter logged');
  });
  setTimeout(() => document.getElementById('pjEncQuickName')?.focus(), 50);
}

export function openAddPjContact(prefill = null) {
  const body = document.getElementById('pjContactModalBody'); if (!body) return;
  body.innerHTML = `<div class="pj-form-grid"><div class="pj-form-field full"><label>Full Name *</label><input type="text" id="pjcName" placeholder="e.g. Ravi Kumar" value="${escapeAttr(prefill?.name || '')}" autocomplete="off"><div id="pjcNameError" style="display:none;color:var(--danger);font-size:var(--fs-2xs);margin-top:3px;">Please enter a name.</div></div><div class="pj-form-field"><label>Nickname</label><input type="text" id="pjcNickname"></div><div class="pj-form-field"><label>Relation</label><input type="text" id="pjcRelation" list="pjRelationsList" placeholder="Friend, Colleague..."></div><div class="pj-form-field"><label>Birthday</label><input type="date" id="pjcBirthday"></div><div class="pj-form-field"><label>Keep-in-Touch (Days)</label><input type="number" id="pjcFreq" min="0" max="365" value="60"></div><div class="pj-form-field"><label>Organization</label><input type="text" id="pjcOrg"></div><div class="pj-form-field"><label>Role</label><input type="text" id="pjcRole"></div><div class="pj-form-field"><label>Priority</label><select id="pjcPriority"><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></select></div><div class="pj-form-field" style="justify-content:flex-end;"><label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" id="pjcFavorite"><span>&#9733; Favorite</span></label></div><div class="pj-form-field full"><label>Phone Numbers</label><div id="pjcPhonesList" class="pj-multi-list">${renderMultiList([], 'pjc-phone-input', '+1 555 1234', 'phone')}</div><button type="button" class="pj-multi-add" id="btnAddPjcPhone">+ Add Phone</button></div><div class="pj-form-field full"><label>Email Addresses</label><div id="pjcEmailsList" class="pj-multi-list">${renderMultiList([], 'pjc-email-input', 'name@example.com', 'email')}</div><button type="button" class="pj-multi-add" id="btnAddPjcEmail">+ Add Email</button></div><div class="pj-form-field full"><label>Tags</label><div class="pj-tag-picker" id="pjcTagPicker">${renderTagPicker(new Set(Array.isArray(prefill?.tags) ? prefill.tags : []), 'pjcNewCustomTagInput', 'btnAddNewCustomTagPjc')}</div></div><div class="pj-form-field full"><label>Private Notes</label><textarea id="pjcNotes" rows="2"></textarea></div></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;"><button type="button" class="btn-secondary" id="btnCancelPjc">Cancel</button><button type="button" class="btn-primary" id="btnSavePjc">&#128190; Save Contact</button></div>`;
  ModalStack.open('pjContactModalOverlay', () => ModalStack.close('pjContactModalOverlay'));
  document.getElementById('btnCancelPjc')?.addEventListener('click', () => ModalStack.close('pjContactModalOverlay'));
  bindMultiTag(body, { pk: 'pjcTagPicker', ci: 'pjcNewCustomTagInput', ab: 'btnAddNewCustomTagPjc', pl: 'pjcPhonesList', ap: 'btnAddPjcPhone', pc: 'pjc-phone-input', el: 'pjcEmailsList', ae: 'btnAddPjcEmail', ec: 'pjc-email-input' });
  document.getElementById('btnSavePjc')?.addEventListener('click', () => {
    const g = (id) => (document.getElementById(id)?.value || '').trim(), name = g('pjcName'), err = document.getElementById('pjcNameError');
    if (!name) { if (err) err.style.display = 'block'; return document.getElementById('pjcName')?.focus(); }
    if (err) err.style.display = 'none';
    const pid = `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, phones = uniq(Array.from(document.querySelectorAll('#pjcPhonesList .pjc-phone-input')).map((i) => i.value.trim())), emails = uniq(Array.from(document.querySelectorAll('#pjcEmailsList .pjc-email-input')).map((i) => i.value.trim())), tags = Array.from(document.querySelectorAll('#pjcTagPicker input:checked')).map((i) => i.value);
    pushUndo(`Add contact ${name}`);
    const cs = loadPjContacts(); cs.push({ personId: pid, id: pid, name, nickname: g('pjcNickname'), phones, emails, relation: g('pjcRelation'), tags, birthday: g('pjcBirthday'), organization: g('pjcOrg'), role: g('pjcRole'), notes: g('pjcNotes'), isContact: true, source: 'manual' });
    savePjContacts(cs); Object.assign(pjProfile(pid), { displayName: name, nickname: g('pjcNickname'), relation: g('pjcRelation'), birthday: g('pjcBirthday'), contactFrequencyDays: Math.max(0, parseInt(g('pjcFreq'), 10) || 60), priority: g('pjcPriority') || 'normal', favorite: !!document.getElementById('pjcFavorite')?.checked, notes: g('pjcNotes'), tags });
    persistMeta(); ModalStack.close('pjContactModalOverlay'); pjMutated(); showToast('Contact saved');
  });
  setTimeout(() => document.getElementById('pjcName')?.focus(), 50);
}

function delPjPerson(pid, { removeContactOnly = false, deleteHistory = false } = {}) {
  const lbl = getPjReg().find((p) => p.personId === pid)?.name || pid;
  if (!confirm(removeContactOnly ? `Remove saved contact card for "${lbl}" (keep calendar encounters)?` : `Delete "${lbl}"${deleteHistory ? ' and all encounters' : ''}?`)) return;
  pushUndo(`Delete ${lbl}`);
  if (removeContactOnly || !deleteHistory) { savePjContacts(loadPjContacts().filter((c) => c.personId !== pid && normalizePjName(c.name) !== normalizePjName(lbl))); appStorage.removeItem(`ctc_${pid}`); recordLocalDeletedKey(`ctc_${pid}`, Date.now()); }
  if (!removeContactOnly) { pjMeta.deletedPersonIds[pid] = Date.now(); persistMeta(); }
  if (deleteHistory) listPjDays().forEach((ds) => { const d = getPjDayData(ds); if (d?.encounters?.some((e) => (e.personId || normalizePjName(e.name)) === pid)) { d.encounters.filter((e) => (e.personId || normalizePjName(e.name)) === pid).forEach((e) => { appStorage.removeItem(`int_${e.id}`); recordLocalDeletedKey(`int_${e.id}`, Date.now()); }); d.encounters = d.encounters.filter((e) => (e.personId || normalizePjName(e.name)) !== pid); savePjDayData(ds, d); } });
  if (selPid === pid) selPid = null;
  pjMutated(); showToast(removeContactOnly ? 'Contact card removed' : 'Person deleted');
}

function renderPjDirectory() {
  let list = pjAllPeople().sort((a, b) => a.name.localeCompare(b.name));
  if (peopleViewMode === 'contacts') list = list.filter((p) => p.isContact);
  else if (peopleViewMode === 'encounters') list = list.filter((p) => p.encounters.length);
  if (peopleFilter.trim()) { const q = peopleFilter.trim().toLowerCase(); list = list.filter((p) => [p.name, p.nickname, p.profile?.relation, p.organization, p.role, p.notes, p.phones.join(' '), p.emails.join(' '), p.tags.join(' ')].filter(Boolean).join(' ').toLowerCase().includes(q)); }
  document.getElementById('pjFilterContacts')?.classList.toggle('active', peopleViewMode === 'contacts');
  document.getElementById('pjFilterEncounters')?.classList.toggle('active', peopleViewMode === 'encounters');
  const dups = findPjDuplicates(), db = document.getElementById('btnPjFindDuplicates'), ce = document.getElementById('pjPeopleCount'), le = document.getElementById('pjPeopleList');
  if (db) db.innerHTML = `&#128256; Duplicates ${dups.length ? `<span class="pj-badge warn" style="margin-left:4px;">${dups.length}</span>` : ''}`;
  if (ce) ce.textContent = `${list.length} ${list.length === 1 ? 'person' : 'people'}`;
  if (le) le.innerHTML = list.length ? list.map((p) => `<button type="button" class="pj-dir-item ${p.personId === selPid ? 'active' : ''}" data-pid="${escapeAttr(p.personId)}"><div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:30px;height:30px;font-size:0.7rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;min-width:0;text-align:left;"><div style="font-size:var(--fs-xs);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.name)}</div><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${p.phones[0] ? `&#128222; ${escapeHtml(p.phones[0])} &middot; ` : ''}${p.encounters.length} met</div></div></button>`).join('') : '<div style="padding:20px;text-align:center;color:var(--text-secondary);font-size:var(--fs-xs);">No matches found.</div>';
  if (!list.some((p) => p.personId === selPid) && list.length) selPid = list[0].personId;
  renderPjDetail();
}
function renderPjDetail() {
  const mainEl = document.getElementById('pjPeopleMain'); if (!mainEl) return;
  const p = selPid ? pjAllPeople().find((x) => x.personId === selPid) : null;
  if (!p) { mainEl.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:var(--text-secondary);">Select a person from the list.</div>'; return; }
  const encs = (p.encounters || []).slice().sort((a, b) => String(b._date).localeCompare(String(a._date)));
  const pills = [...p.phones.map((ph) => `<span class="pj-contact-pill">&#128222; <a href="tel:${escapeAttr(ph)}">${escapeHtml(ph)}</a><button type="button" class="pj-contact-copy" data-copy="${escapeAttr(ph)}">&#128203;</button></span>`), ...p.emails.map((em) => `<span class="pj-contact-pill">&#9993; <a href="mailto:${escapeAttr(em)}">${escapeHtml(em)}</a><button type="button" class="pj-contact-copy" data-copy="${escapeAttr(em)}">&#128203;</button></span>`)].join('');
  const pDups = findPjDuplicates().filter((d) => d.p1.personId === p.personId || d.p2.personId === p.personId);
  const dupB = pDups.length ? (() => { const o = pDups[0].p1.personId === p.personId ? pDups[0].p2 : pDups[0].p1; return `<div class="pj-profile-dup-banner"><span>&#9888;</span><div style="flex:1;"><strong>Potential duplicate:</strong> "${escapeHtml(o.name)}" (${escapeHtml(pDups[0].reason)})</div><button type="button" class="pj-toolbar-pill" style="background:var(--accent);color:#fff;" id="btnQuickMergeDup" data-p1="${escapeAttr(p.personId)}" data-p2="${escapeAttr(o.personId)}">Review &amp; Merge</button></div>`; })() : '';
  mainEl.innerHTML = `${dupB}<div style="display:flex;flex-direction:column;gap:12px;padding:16px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-lg);margin-bottom:16px;"><div style="display:flex;align-items:flex-start;gap:14px;"><div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:48px;height:48px;font-size:1.1rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;min-width:0;"><div style="font-size:var(--fs-lg);font-weight:700;">${escapeHtml(p.name)}</div>${p._profile.relation ? `<div style="font-size:var(--fs-xs);color:var(--text-secondary);">${escapeHtml(p._profile.relation)}</div>` : ''}<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;">${pills}</div></div></div><div style="display:flex;flex-wrap:wrap;gap:6px;padding-top:10px;border-top:1px solid var(--border);"><button type="button" class="pj-toolbar-pill" id="btnEditCurrentProfile" data-pid="${escapeAttr(p.personId)}">&#9998; Edit Profile</button><button type="button" class="pj-toolbar-pill" id="btnLogEncounterForPerson" data-pid="${escapeAttr(p.personId)}">&#128100; Log Interaction</button><button type="button" class="pj-toolbar-pill" id="btnManualMergePerson" data-pid="${escapeAttr(p.personId)}">&#128256; Merge</button>${p.isContact ? `<button type="button" class="pj-toolbar-pill pj-danger-pill" id="btnRemoveContactCard" data-pid="${escapeAttr(p.personId)}">&#128465; Remove Card</button>` : `<button type="button" class="pj-toolbar-pill" id="btnSaveAsSavedContact" data-pid="${escapeAttr(p.personId)}">+ Save Contact</button>`}<button type="button" class="pj-toolbar-pill pj-danger-pill" id="btnDeletePersonHistory" data-pid="${escapeAttr(p.personId)}">&#9888; Delete All</button></div></div><div style="font-size:var(--fs-xs);font-weight:700;text-transform:uppercase;color:var(--text-secondary);margin-bottom:8px;">Interaction Timeline (${encs.length})</div><div class="pj-dir-timeline">${encs.map((e) => `<div class="pj-dir-timeline-item"><div style="font-size:var(--fs-2xs);font-weight:700;color:var(--accent);margin-bottom:2px;">${getShortDate(e._date)}</div><div style="background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-md);padding:8px;font-size:var(--fs-xs);">${e.venue ? `<div><strong>&#127963; ${escapeHtml(e.venue)}</strong></div>` : ''}${e.summary ? `<div>${escapeHtml(e.summary)}</div>` : ''}${e.topics ? `<div class="pj-md-content">${renderMarkdown(e.topics)}</div>` : ''}</div></div>`).join('') || '<div style="color:var(--text-secondary);font-size:var(--fs-xs);">No recorded interactions yet.</div>'}</div>`;
}
export function openPjProfile(pid, initialTab = 'details') {
  if (!pid) return;
  const resolved = pjResolvePid(pid), all = pjAllPeople(), p = all.find((x) => x.personId === resolved) || all.find((x) => normalizePjName(x.name) === normalizePjName(pid)), body = document.getElementById('pjProfileBody');
  if (!p || !body) return;
  const pr = pjProfile(p.personId), encs = (p.encounters || []).slice().sort((a, b) => String(b._date || '').localeCompare(String(a._date || ''))), curTab = initialTab === 'history' ? 'history' : 'details', curTags = new Set(Array.isArray(pr.tags) && pr.tags.length ? pr.tags : p.tags), tv = Number(pr.trustLevel || 3);
  const hist = encs.length ? encs.map((e) => `<div class="pj-dir-timeline-item" style="margin-bottom:10px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-md);padding:10px 12px;"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;flex-wrap:wrap;gap:4px;"><span style="font-size:var(--fs-xs);font-weight:700;color:var(--accent);">&#128197; ${getShortDate(e._date)} ${e.venue ? `&middot; ${escapeHtml(e.venue)}` : ''}</span><div style="display:flex;gap:4px;"><button type="button" class="pj-toolbar-pill" data-edit-enc="${escapeAttr(e.id)}" data-enc-date="${escapeAttr(e._date)}">&#9998; Edit</button><button type="button" class="pj-toolbar-pill pj-danger-pill" data-delete-enc="${escapeAttr(e.id)}" data-enc-date="${escapeAttr(e._date)}">&#128465;</button></div></div>${e.summary ? `<div style="font-size:var(--fs-xs);font-weight:600;">${escapeHtml(e.summary)}</div>` : ''}${e.topics ? `<div class="pj-md-content" style="font-size:var(--fs-xs);margin-top:4px;">${renderMarkdown(e.topics)}</div>` : ''}${e.followUp ? `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--border);display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;"><span style="font-size:var(--fs-2xs);font-weight:600;color:${e.followUpDone ? 'var(--success)' : 'var(--warning)'};">&#9200; Follow-up (${getShortDate(e.followUp)}): ${escapeHtml(e.followUpAction || 'Check in')}</span><div style="display:flex;gap:4px;"><button type="button" class="pj-toolbar-pill" data-toggle-enc-fu="${escapeAttr(e.id)}" data-enc-date="${escapeAttr(e._date)}">${e.followUpDone ? '&#8634; Reopen' : '&#10003; Done'}</button><button type="button" class="pj-btn-reschedule" data-reschedule-fu="${escapeAttr(p.personId)}" data-source="encounter" data-name="${escapeAttr(p.name)}" data-due="${escapeAttr(e.followUp)}" data-enc-id="${escapeAttr(e.id)}" data-enc-date="${escapeAttr(e._date)}">&#128197; Reschedule</button></div></div>` : ''}</div>`).join('') : '<div style="text-align:center;padding:24px;background:var(--surface-2);border:1.5px dashed var(--border);border-radius:var(--r-lg);"><div>No recorded interactions yet.</div><button type="button" class="btn-primary" id="btnPjpLogFirst" style="margin-top:8px;">+ Log First Interaction</button></div>';
  body.innerHTML = `<div style="display:flex;align-items:center;gap:14px;padding:12px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-lg);margin-bottom:12px;"><div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:46px;height:46px;font-size:1.05rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;min-width:0;"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><span style="font-size:var(--fs-md);font-weight:750;">${escapeHtml(p.name)}</span><span class="pj-badge ${p._status.cls}">${p._status.label}</span><button type="button" class="pj-star-btn ${pr.favorite ? 'active' : ''}" id="pjpHeaderFav" style="margin-left:auto;">&#9733;</button></div><div style="font-size:var(--fs-2xs);color:var(--text-secondary);margin-top:2px;">${p.lastSeen ? `Last met: ${getShortDate(p.lastSeen)}` : 'Not met yet'} &middot; <strong>${encs.length}</strong> interaction(s) &middot; Health: <strong>${p._health}%</strong></div></div></div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;border-bottom:1px solid var(--border);padding-bottom:8px;flex-wrap:wrap;"><div class="pj-profile-tab-bar"><button type="button" class="pj-toolbar-pill ${curTab === 'details' ? 'active' : ''}" id="tabPjpDetails">&#128100; Profile Details</button><button type="button" class="pj-toolbar-pill ${curTab === 'history' ? 'active' : ''}" id="tabPjpHistory">&#128220; History (${encs.length})</button></div><div style="display:flex;gap:6px;"><button type="button" class="pj-toolbar-pill" id="btnPjpMerge">&#128256; Merge</button><button type="button" class="btn-primary" id="btnPjpLogInteraction">+ Log Interaction</button></div></div>
    <div id="pjpPaneDetails" style="display:${curTab === 'details' ? 'block' : 'none'};"><div class="pj-form-grid"><div class="pj-form-field"><label>Display / Full Name *</label><input type="text" id="pjpName" value="${escapeAttr(pr.displayName || p.name)}"></div><div class="pj-form-field"><label>Nickname / Alias</label><input type="text" id="pjpNickname" value="${escapeAttr(pr.nickname || p.profile?.nickname || '')}"></div><div class="pj-form-field"><label>Relationship</label><input type="text" id="pjpRelation" list="pjRelationsList" value="${escapeAttr(pr.relation || p.profile?.relation || '')}"></div><div class="pj-form-field"><label>Birthday</label><input type="date" id="pjpBirthday" value="${escapeAttr(pr.birthday || p.profile?.birthday || '')}"></div><div class="pj-form-field"><label>Keep-in-Touch (Days)</label><input type="number" id="pjpFreq" min="0" max="365" value="${Number(pr.contactFrequencyDays || 0)}"></div><div class="pj-form-field"><label>Priority &amp; Trust (1-5)</label><div style="display:flex;gap:6px;"><select id="pjpPriority" style="flex:1;"><option value="low" ${pr.priority === 'low' ? 'selected' : ''}>Low</option><option value="normal" ${pr.priority === 'normal' || !pr.priority ? 'selected' : ''}>Normal</option><option value="high" ${pr.priority === 'high' ? 'selected' : ''}>High</option></select><select id="pjpTrust" style="width:90px;">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${tv === n ? 'selected' : ''}>Trust ${n}/5</option>`).join('')}</select></div></div><div class="pj-form-field full"><label>Tags</label><div class="pj-tag-picker" id="pjpTagPicker">${renderTagPicker(curTags, 'pjpNewCustomTagInput', 'btnAddNewCustomTagPjp')}</div></div><div class="pj-form-field full"><label>Phone Numbers</label><div id="pjpPhonesList" class="pj-multi-list">${renderMultiList(p.phones, 'pjp-phone-input', '+1 555 1234', 'phone')}</div><button type="button" class="pj-multi-add" id="btnAddPjpPhone">+ Add Phone</button></div><div class="pj-form-field full"><label>Email Addresses</label><div id="pjpEmailsList" class="pj-multi-list">${renderMultiList(p.emails, 'pjp-email-input', 'name@example.com', 'email')}</div><button type="button" class="pj-multi-add" id="btnAddPjpEmail">+ Add Email</button></div><div class="pj-form-field full"><label>Next Action / Follow-up</label><input type="text" id="pjpNextAction" value="${escapeAttr(pr.nextAction || '')}"></div><div class="pj-form-field"><label>Next Action Due Date</label><input type="date" id="pjpNextDue" value="${escapeAttr(pr.nextActionDue || '')}"></div><div class="pj-form-field"><label>Next Action Status</label><select id="pjpNextStatus"><option value="open" ${pr.nextActionStatus !== 'done' ? 'selected' : ''}>Open</option><option value="done" ${pr.nextActionStatus === 'done' ? 'selected' : ''}>Completed / Done</option></select></div><div class="pj-form-field full"><label>Private Notes</label><textarea id="pjpNotes" rows="3">${escapeHtml(pr.notes || '')}</textarea></div></div><div style="display:flex;align-items:center;justify-content:space-between;margin-top:14px;padding-top:10px;border-top:1px solid var(--border);flex-wrap:wrap;gap:8px;"><div style="display:flex;gap:6px;flex-wrap:wrap;">${p.isContact ? `<button type="button" class="pj-toolbar-pill" id="btnPjpRemoveContact">&#128465; Remove Card</button>` : ''}<button type="button" class="pj-toolbar-pill pj-danger-pill" id="btnPjpDeleteAll">&#9888; Delete Person &amp; History</button></div><div style="display:flex;gap:8px;"><button type="button" class="pj-toolbar-pill" id="btnPjpCancel">Cancel</button><button type="button" class="btn-primary" id="btnPjpSave">&#128190; Save Profile</button></div></div></div>
    <div id="pjpPaneHistory" style="display:${curTab === 'history' ? 'block' : 'none'};"><div style="max-height:55vh;overflow-y:auto;">${hist}</div><div style="display:flex;justify-content:space-between;margin-top:12px;padding-top:8px;border-top:1px solid var(--border);"><button type="button" class="pj-toolbar-pill" id="btnPjpBackToDetails">&#128100; Edit Details</button><button type="button" class="pj-toolbar-pill" id="btnPjpCloseHistory">Close</button></div></div>`;
  ModalStack.open('pjProfileModal', () => ModalStack.close('pjProfileModal'));
  const sw = (tab) => { ['tabPjpDetails', 'tabPjpHistory'].forEach((id) => document.getElementById(id)?.classList.toggle('active', id.includes(tab === 'details' ? 'Details' : 'History'))); const pd = document.getElementById('pjpPaneDetails'), ph = document.getElementById('pjpPaneHistory'); if (pd) pd.style.display = tab === 'details' ? 'block' : 'none'; if (ph) ph.style.display = tab === 'history' ? 'block' : 'none'; };
  document.getElementById('tabPjpDetails')?.addEventListener('click', () => sw('details'));
  document.getElementById('tabPjpHistory')?.addEventListener('click', () => sw('history'));
  document.getElementById('btnPjpBackToDetails')?.addEventListener('click', () => sw('details'));
  document.getElementById('btnPjpCloseHistory')?.addEventListener('click', () => ModalStack.close('pjProfileModal'));
  document.getElementById('btnPjpCancel')?.addEventListener('click', () => ModalStack.close('pjProfileModal'));
  document.getElementById('btnPjpLogInteraction')?.addEventListener('click', () => openAddPjEncounter(p.personId, getTodayStr()));
  document.getElementById('btnPjpLogFirst')?.addEventListener('click', () => openAddPjEncounter(p.personId, getTodayStr()));
  document.getElementById('btnPjpMerge')?.addEventListener('click', () => openPjMergeModal(p.personId));
  document.getElementById('pjpHeaderFav')?.addEventListener('click', () => { pr.favorite = !pr.favorite; document.getElementById('pjpHeaderFav')?.classList.toggle('active', pr.favorite); persistMeta(); pjMutated(); showToast(pr.favorite ? 'Added to favorites' : 'Removed from favorites'); });
  document.getElementById('btnPjpRemoveContact')?.addEventListener('click', () => { delPjPerson(p.personId, { removeContactOnly: true }); ModalStack.close('pjProfileModal'); });
  document.getElementById('btnPjpDeleteAll')?.addEventListener('click', () => { delPjPerson(p.personId, { deleteHistory: true }); ModalStack.close('pjProfileModal'); });
  bindMultiTag(body, { pk: 'pjpTagPicker', ci: 'pjpNewCustomTagInput', ab: 'btnAddNewCustomTagPjp', pl: 'pjpPhonesList', ap: 'btnAddPjpPhone', pc: 'pjp-phone-input', el: 'pjpEmailsList', ae: 'btnAddPjpEmail', ec: 'pjp-email-input' });
  document.getElementById('pjpPaneHistory')?.addEventListener('click', (ev) => {
    const eb = ev.target.closest('[data-edit-enc]'); if (eb) return openAddPjEncounter(eb.dataset.encDate, eb.dataset.editEnc);
    const db = ev.target.closest('[data-delete-enc]'); if (db) { const d = getPjDayData(db.dataset.encDate), enc = d?.encounters?.find((x) => x.id === db.dataset.deleteEnc); if (enc && confirm(`Delete encounter for "${enc.name || 'this person'}"?`)) { pushUndo('Delete encounter'); d.encounters = d.encounters.filter((x) => x.id !== db.dataset.deleteEnc); savePjDayData(db.dataset.encDate, d); appStorage.removeItem(`int_${enc.id}`); recordLocalDeletedKey(`int_${enc.id}`, Date.now()); expandedEncs.delete(enc.id); pjMutated([db.dataset.encDate, enc.followUp]); openPjProfile(p.personId, 'history'); } return; }
    const fb = ev.target.closest('[data-toggle-enc-fu]'); if (fb) { const d = getPjDayData(fb.dataset.encDate), it = d?.encounters?.find((x) => x.id === fb.dataset.toggleEncFu); if (it) { it.followUpDone = !it.followUpDone; savePjDayData(fb.dataset.encDate, d); openPjProfile(p.personId, 'history'); pjMutated([fb.dataset.encDate]); } return; }
    const rs = ev.target.closest('[data-reschedule-fu]'); if (rs) openPjReschModal({ pid: rs.dataset.rescheduleFu, source: rs.dataset.source, name: rs.dataset.name, due: rs.dataset.due, encId: rs.dataset.encId, encDate: rs.dataset.encDate });
  });
  document.getElementById('btnPjpSave')?.addEventListener('click', () => {
    const name = (document.getElementById('pjpName')?.value || '').trim(); if (!name) return alert('Name cannot be empty.');
    const phones = uniq(Array.from(document.querySelectorAll('#pjpPhonesList .pjc-phone-input,#pjpPhonesList .pjp-phone-input')).map((i) => i.value.trim()));
    const emails = uniq(Array.from(document.querySelectorAll('#pjpEmailsList .pjp-email-input')).map((i) => i.value.trim()));
    const tags = Array.from(document.querySelectorAll('#pjpTagPicker input:checked')).map((i) => i.value);
    pushUndo(`Edit profile ${name}`);
    const cs = loadPjContacts(), c = cs.find((x) => x.personId === p.personId); if (c) { Object.assign(c, { name, phones, emails, tags }); savePjContacts(cs); }
    listPjDays().forEach((ds) => { const dd = getPjDayData(ds); let m = false; (dd?.encounters || []).forEach((e) => { if (e.personId === p.personId) { e.name = name; m = true; } }); if (m) savePjDayData(ds, dd); });
    Object.assign(pr, { displayName: name, nickname: (document.getElementById('pjpNickname')?.value || '').trim(), relation: (document.getElementById('pjpRelation')?.value || '').trim(), birthday: document.getElementById('pjpBirthday')?.value || '', contactFrequencyDays: Math.max(0, parseInt(document.getElementById('pjpFreq')?.value, 10) || 0), priority: document.getElementById('pjpPriority')?.value || 'normal', trustLevel: parseInt(document.getElementById('pjpTrust')?.value, 10) || 3, tags, nextAction: (document.getElementById('pjpNextAction')?.value || '').trim(), nextActionDue: document.getElementById('pjpNextDue')?.value || '', nextActionStatus: document.getElementById('pjpNextStatus')?.value || 'open', notes: (document.getElementById('pjpNotes')?.value || '').trim(), updatedAt: Date.now() });
    persistMeta(); ModalStack.close('pjProfileModal'); pjMutated([pr.nextActionDue]); showToast('Profile saved');
  });
}

function openPjMergeModal(p1 = null, p2 = null) {
  pjMergePreset = { p1, p2 }; ModalStack.open('pjMergeModalOverlay', () => { ModalStack.close('pjMergeModalOverlay'); pjMergePreset = null; });
  renderPjMergeModal();
}
function renderPjMergeModal() {
  const body = document.getElementById('pjMergeModalBody'); if (!body) return;
  const c = pjMeta.dupCriteria || DEF_DUP, dups = findPjDuplicates(c), all = getPjReg().slice().sort((a, b) => a.name.localeCompare(b.name));
  const pill = (id, chk, lbl) => `<label class="pj-dup-check-pill ${chk ? 'active' : ''}"><input type="checkbox" id="${id}" ${chk ? 'checked' : ''}><span>${lbl}</span></label>`;
  body.innerHTML = `<div class="pj-dup-criteria-card"><div class="pj-dup-criteria-title"><span>&#9881; Duplicate Detection Criteria</span><div class="pj-dup-mode-toggle"><label class="pj-dup-radio-label"><input type="radio" name="pjDupMatchMode" value="any" ${c.matchMode !== 'all' ? 'checked' : ''}> Match Any (OR)</label><label class="pj-dup-radio-label"><input type="radio" name="pjDupMatchMode" value="all" ${c.matchMode === 'all' ? 'checked' : ''}> Match All (AND)</label></div></div><div class="pj-dup-criteria-options">${pill('pjCritPhone', c.phone, '&#128222; Same Phone')}${pill('pjCritEmail', c.email, '&#9993; Same Email')}${pill('pjCritNameExact', c.nameExact, '&#128100; Exact Name')}${pill('pjCritNameNoPhone', c.nameNoPhone, '&#128241; Exact Name, One No Phone')}${pill('pjCritSimilarNoPhone', c.similarNoPhone, '&#128292; Similar Name, One No Phone')}${pill('pjCritNameSimilar', c.nameSimilar, '&#128101; Similar Name (All)')}</div></div>
    ${!dups.length ? '<div class="pj-dup-summary-banner clean"><span>&#10024;</span><div><strong>No duplicates detected!</strong></div></div>' : `<div class="pj-dup-summary-banner"><span>&#128269;</span><div style="flex:1;"><strong>${dups.length} potential duplicate pair(s)</strong></div><button type="button" class="pj-btn-merge-all" id="btnMergeAllDuplicates">&#9889; 1-Click Merge All (${dups.length})</button></div><div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px;">${dups.map((d, idx) => `<div class="pj-dup-card"><div class="pj-dup-badge ${d.confidence === 'high' ? 'high' : ''}">${escapeHtml(d.reason)}</div><div class="pj-dup-comparison"><div class="pj-dup-side"><strong>${escapeHtml(d.p1.name)}</strong><div class="pj-dup-meta">${d.p1.encounters.length} met &middot; ${escapeHtml(d.p1.phones[0] || 'No phone')}</div></div><div class="pj-dup-side"><strong>${escapeHtml(d.p2.name)}</strong><div class="pj-dup-meta">${d.p2.encounters.length} met &middot; ${escapeHtml(d.p2.phones[0] || 'No phone')}</div></div></div><div style="display:flex;gap:8px;align-items:center;margin-top:8px;"><select id="pjDupSelect_${idx}" style="flex:1;padding:4px 8px;border:1px solid var(--border);border-radius:var(--r-sm);"><option value="${escapeAttr(d.p1.personId)}::${escapeAttr(d.p1.name)}">Keep: ${escapeHtml(d.p1.name)}</option><option value="${escapeAttr(d.p2.personId)}::${escapeAttr(d.p2.name)}">Keep: ${escapeHtml(d.p2.name)}</option></select><button type="button" class="btn-primary btn-merge-dup-pair" data-idx="${idx}" data-p1="${escapeAttr(d.p1.personId)}" data-p2="${escapeAttr(d.p2.personId)}">Merge</button></div></div>`).join('')}</div>`}
    <div class="pj-card"><div class="pj-card-head">&#128256; Manual Merge</div><div class="pj-form-row" style="align-items:flex-end;"><div class="pj-form-group"><label>Primary (Keep)</label><select id="pjManualMergeP1"><option value="">-- Choose Person A --</option>${all.map((p) => `<option value="${escapeAttr(p.personId)}" ${pjMergePreset?.p1 === p.personId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}</select></div><div class="pj-form-group"><label>Secondary (Merge In)</label><select id="pjManualMergeP2"><option value="">-- Choose Person B --</option>${all.map((p) => `<option value="${escapeAttr(p.personId)}" ${pjMergePreset?.p2 === p.personId ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('')}</select></div><button type="button" class="btn-primary" id="btnExecuteManualMerge">Merge Now</button></div></div>`;
}
function mergeTwo(primaryPid, secondaryPid, chosenName = '') {
  if (!primaryPid || !secondaryPid || primaryPid === secondaryPid) return alert('Choose two different people.');
  const all = getPjReg(), p1 = all.find((x) => x.personId === primaryPid), p2 = all.find((x) => x.personId === secondaryPid); if (!p1 || !p2) return;
  const tn = (chosenName || p1.name || p2.name).trim(); if (!confirm(`Merge "${p2.name}" into "${tn}"?`)) return;
  pushUndo(`Merge "${p2.name}" into "${tn}"`);
  const ph = uniq([...p1.phones, ...p2.phones]), em = uniq([...p1.emails, ...p2.emails]), tg = uniq([...p1.tags, ...p2.tags]);
  const cs = loadPjContacts().filter((c) => c.personId !== secondaryPid && normalizePjName(c.name) !== normalizePjName(p2.name));
  const tc = cs.find((c) => c.personId === primaryPid);
  if (!tc && (p1.isContact || p2.isContact)) cs.push({ personId: primaryPid, id: primaryPid, name: tn, phones: ph, emails: em, tags: tg, isContact: true, source: p1.source || p2.source || 'merged' });
  else if (tc) Object.assign(tc, { name: tn, phones: ph, emails: em, tags: tg, isContact: true });
  savePjContacts(cs); appStorage.removeItem(`ctc_${secondaryPid}`); recordLocalDeletedKey(`ctc_${secondaryPid}`, Date.now());
  listPjDays().forEach((ds) => { const d = getPjDayData(ds); let m = false; (d?.encounters || []).forEach((e) => { if ((e.personId || normalizePjName(e.name)) === secondaryPid) { e.personId = primaryPid; e.name = tn; m = true; } }); if (m) savePjDayData(ds, d); });
  pjMeta.mergedPersonIds[secondaryPid] = { targetPid: primaryPid, targetName: tn, ts: Date.now() };
  Object.assign(pjProfile(primaryPid), { displayName: tn, tags: tg }); persistMeta(); pjMutated();
  if (document.getElementById('pjMergeModalOverlay')?.classList.contains('active')) renderPjMergeModal();
  showToast(`Merged "${p2.name}" into "${tn}"`);
}
function mergeAllDups() {
  const dups = findPjDuplicates(); if (!dups.length) return showToast('No duplicates to merge');
  if (!confirm(`Merge all ${dups.length} detected duplicate pair(s) into unified profiles?`)) return;
  pushUndo(`Merge ${dups.length} duplicates`);
  const par = new Map(), findR = (x) => { if (!par.has(x)) par.set(x, x); return par.get(x) === x ? x : par.set(x, findR(par.get(x))).get(x); };
  dups.forEach((d) => { const a = findR(d.p1.personId), b = findR(d.p2.personId); if (a !== b) par.set(a, b); });
  const reg = new Map(getPjReg().map((p) => [p.personId, p])), clusters = new Map();
  Array.from(new Set(dups.flatMap((d) => [d.p1.personId, d.p2.personId]))).forEach((pid) => { const r = findR(pid); if (!clusters.has(r)) clusters.set(r, []); if (reg.has(pid)) clusters.get(r).push(reg.get(pid)); });
  const redir = new Map(); let cs = loadPjContacts();
  clusters.forEach((members) => {
    if (members.length <= 1) return;
    members.sort((a, b) => (b.encounters.length * 3 + (b.isContact ? 4 : 0) + b.phones.length) - (a.encounters.length * 3 + (a.isContact ? 4 : 0) + a.phones.length) || b.name.length - a.name.length);
    const pri = members[0], tp = pri.personId, ph = uniq(members.flatMap((m) => m.phones)), em = uniq(members.flatMap((m) => m.emails)), tg = uniq(members.flatMap((m) => m.tags)), ic = members.some((m) => m.isContact);
    members.slice(1).forEach((s) => { redir.set(s.personId, { tp, tn: pri.name }); pjMeta.mergedPersonIds[s.personId] = { targetPid: tp, targetName: pri.name, ts: Date.now() }; appStorage.removeItem(`ctc_${s.personId}`); recordLocalDeletedKey(`ctc_${s.personId}`, Date.now()); });
    cs = cs.filter((c) => !redir.has(c.personId));
    const ex = cs.find((c) => c.personId === tp);
    if (!ex && ic) cs.push({ personId: tp, id: tp, name: pri.name, phones: ph, emails: em, tags: tg, isContact: true, source: pri.source || 'csv' });
    else if (ex) Object.assign(ex, { name: pri.name, phones: ph, emails: em, tags: tg, isContact: true });
  });
  savePjContacts(cs);
  listPjDays().forEach((ds) => { const d = getPjDayData(ds); let m = false; (d?.encounters || []).forEach((e) => { const r = redir.get(e.personId || normalizePjName(e.name)); if (r) { e.personId = r.tp; e.name = r.tn; m = true; } }); if (m) savePjDayData(ds, d); });
  persistMeta(); pjMutated();
  if (document.getElementById('pjMergeModalOverlay')?.classList.contains('active')) renderPjMergeModal();
  showToast(`Merged ${redir.size} duplicate record(s)`);
}

function renderPjCenter() {
  const body = document.getElementById('pjCenterBody'); if (!body) return;
  document.querySelectorAll('.pj-center-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === pjTab));
  const people = pjAllPeople(), today = getTodayStr();
  const fus = []; people.forEach((p) => { const pr = p._profile; if (pr.nextAction || pr.nextActionDue) fus.push({ source: 'profile', personId: p.personId, p, text: pr.nextAction || 'Follow-up', due: pr.nextActionDue || '', status: pr.nextActionStatus || 'open' }); (p.encounters || []).forEach((e) => { if (e.followUp) fus.push({ source: 'encounter', personId: p.personId, p, text: e.followUpAction || 'Follow up', due: e.followUp, status: e.followUpDone ? 'done' : 'open', encounterId: e.id, encounterDate: e._date }); }); });
  fus.sort((a, b) => !a.due ? 1 : (!b.due ? -1 : a.due.localeCompare(b.due)));
  const bdaysFn = (hor) => {
    const maxD = (hor === 'all' || !hor) ? 3650 : Number(hor), now = new Date(), y = now.getFullYear(), td = new Date(y, now.getMonth(), now.getDate()), out = [];
    people.forEach((p) => { const b = p._profile.birthday || p.profile?.birthday || '', m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(b) || /^(\d{1,2})-(\d{1,2})$/.exec(b); if (!m) return; const by = m.length === 4 ? +m[1] : null, bm = (m.length === 4 ? +m[2] : +m[1]) - 1, bd = m.length === 4 ? +m[3] : +m[2]; let tgt = new Date(y, bm, bd); if (tgt < td) tgt = new Date(y + 1, bm, bd); const diff = Math.round((tgt - td) / 86400000); if (diff <= maxD) out.push({ p, dateStr: b, diff, nextAge: by ? tgt.getFullYear() - by : null }); });
    return out.sort((a, b) => a.diff - b.diff);
  };
  const overdue = fus.filter((x) => x.status !== 'done' && x.due && x.due < today), dueToday = fus.filter((x) => x.status !== 'done' && x.due === today);
  const encToday = getPjDayData(today)?.encounters || [], neglected = people.filter((p) => p.encounters.length && p._status.days >= Number(pjMeta.notContactedDays || 60)), active = people.filter((p) => p._status.label === 'Active');

  const tabs = {
    dashboard() {
      const b30 = bdaysFn(31), favs = people.filter((p) => p._profile.favorite || p._profile.priority === 'high').sort((a, b) => b._health - a._health).slice(0, 6);
      body.innerHTML = `<div class="pj-toolbar-row" style="justify-content:space-between;background:var(--card-bg);border:1px solid var(--border);border-radius:var(--r-lg);padding:10px 14px;margin-bottom:14px;"><div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="pj-toolbar-pill" id="btnDashAddContact" style="background:var(--accent);color:#fff;font-weight:700;">+ Add Contact</button><button type="button" class="pj-toolbar-pill" id="btnDashLogInteraction">&#128100; Log Interaction</button><button type="button" class="pj-toolbar-pill" id="btnDashAddFu">&#9200; Schedule Follow-up</button><button type="button" class="pj-toolbar-pill" id="btnDashAddBday">&#127874; Add Birthday</button></div><div style="display:flex;gap:8px;"><button type="button" class="pj-toolbar-pill" id="btnDashDirectory">&#128101; Directory</button><button type="button" class="pj-toolbar-pill" id="btnDashDuplicates">&#128256; Merge Duplicates</button></div></div>
        <div class="pj-center-grid"><div class="pj-center-stat" data-tab="people"><div style="font-size:var(--fs-2xs);text-transform:uppercase;color:var(--text-secondary);font-weight:700;">Total People</div><div class="pj-center-stat-val">${people.length}</div></div><div class="pj-center-stat" data-tab="people" data-filter="today"><div style="font-size:var(--fs-2xs);text-transform:uppercase;color:var(--text-secondary);font-weight:700;">Met Today</div><div class="pj-center-stat-val" style="color:var(--accent);">${encToday.length}</div></div><div class="pj-center-stat" data-tab="followups"><div style="font-size:var(--fs-2xs);text-transform:uppercase;color:var(--text-secondary);font-weight:700;">Follow-ups Due</div><div class="pj-center-stat-val" style="color:var(--warning);">${overdue.length + dueToday.length}</div></div><div class="pj-center-stat" data-tab="people" data-filter="neglected"><div style="font-size:var(--fs-2xs);text-transform:uppercase;color:var(--text-secondary);font-weight:700;">Needs Contact</div><div class="pj-center-stat-val" style="color:var(--danger);">${neglected.length}</div></div></div>
        <div class="pj-two-col"><div class="pj-card"><div class="pj-card-head"><span>&#128197; Today's Interactions (${encToday.length})</span></div>${encToday.map((e) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(e.personId || normalizePjName(e.name))}"><div class="pj-encounter-avatar" style="width:28px;height:28px;font-size:0.65rem;">${escapeHtml(initialsOfPj(e.name))}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(e.name)}</strong><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${escapeHtml(e.summary || e.notes || 'Interaction logged today')}</div></div><span style="font-size:0.8rem;color:var(--accent);">&rarr;</span></div>`).join('') || '<div class="pj-empty-card">No interactions logged today.</div>'}</div>
        <div class="pj-card"><div class="pj-card-head"><span>&#9200; Overdue &amp; Today Follow-ups (${overdue.length + dueToday.length})</span></div>${overdue.concat(dueToday).slice(0, 6).map((f) => `<div class="pj-center-row pj-card-interactive" data-jump-date="${escapeAttr(f.due)}"><div style="font-size:1.1rem;">${f.due < today ? '&#128680;' : '&#9200;'}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(f.p.name)}</strong> &middot; <span style="font-size:var(--fs-xs);">${escapeHtml(f.text)}</span></div><span class="pj-badge ${f.due < today ? 'bad' : 'accent'}">${f.due || 'Today'}</span></div>`).join('') || '<div class="pj-empty-card">No overdue or today follow-ups.</div>'}</div>
        <div class="pj-card"><div class="pj-card-head"><span>&#9733; Key Contacts (${favs.length})</span></div>${favs.map((p) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(p.personId)}"><div class="pj-encounter-avatar" style="width:28px;height:28px;font-size:0.65rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(p.name)}</strong> <span class="pj-badge ${p._status.cls}">${p._status.label}</span><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${p.encounters.length} encounter(s) &middot; Health: ${p._health}%</div></div><span style="color:#f59e0b;font-size:0.9rem;">&#9733;</span></div>`).join('') || '<div class="pj-empty-card">Star key people to pin them here.</div>'}</div>
        <div class="pj-card"><div class="pj-card-head"><span>&#127874; Upcoming Birthdays (30d: ${b30.length})</span></div>${b30.slice(0, 5).map((b) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(b.p.personId)}"><div style="font-size:1.15rem;">&#127874;</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(b.p.name)}</strong><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${escapeHtml(b.dateStr)}${b.nextAge ? ` &middot; Turning ${b.nextAge}` : ''}</div></div><span class="pj-badge accent">In ${b.diff}d</span></div>`).join('') || '<div class="pj-empty-card">No birthdays in next 30 days.</div>'}</div></div>`;
      document.getElementById('btnDashAddContact')?.addEventListener('click', () => openAddPjContact());
      document.getElementById('btnDashLogInteraction')?.addEventListener('click', () => openAddPjEncounter());
      document.getElementById('btnDashAddFu')?.addEventListener('click', () => { pjShowFu = true; pjTab = 'followups'; renderPjCenter(); });
      document.getElementById('btnDashAddBday')?.addEventListener('click', () => { pjShowBday = true; pjTab = 'birthdays'; renderPjCenter(); });
      document.getElementById('btnDashDirectory')?.addEventListener('click', () => { ModalStack.open('pjPeopleOverlay', () => ModalStack.close('pjPeopleOverlay')); renderPjDirectory(); });
      document.getElementById('btnDashDuplicates')?.addEventListener('click', () => openPjMergeModal());
    },
    people() {
      let list = people;
      if (pjPFilter === 'favorites') list = list.filter((p) => p._profile.favorite); else if (pjPFilter === 'active') list = active; else if (pjPFilter === 'neglected') list = neglected; else if (pjPFilter === 'contacts') list = list.filter((p) => p.isContact); else if (pjPFilter === 'today') list = list.filter((p) => encToday.some((e) => (e.personId || normalizePjName(e.name)) === p.personId));
      if (pjPSearch.trim()) { const q = pjPSearch.trim().toLowerCase(); list = list.filter((p) => [p.name, p._profile.relation, p.phones.join(' '), p.emails.join(' '), p.tags.join(' ')].join(' ').toLowerCase().includes(q)); }
      const s = { recent: (a, b) => (b.lastSeen || '').localeCompare(a.lastSeen || ''), frequency: (a, b) => b.encounters.length - a.encounters.length, name: (a, b) => a.name.localeCompare(b.name), favorite: (a, b) => (b._profile.favorite ? 1 : 0) - (a._profile.favorite ? 1 : 0) || a.name.localeCompare(b.name), followup: (a, b) => (a._profile.nextActionDue || '9999').localeCompare(b._profile.nextActionDue || '9999') };
      const sorted = list.slice().sort(s[pjPSort] || s.recent);
      body.innerHTML = `<div class="pj-toolbar-row" style="justify-content:space-between;background:var(--card-bg);border:1px solid var(--border);border-radius:var(--r-lg);padding:10px 14px;margin-bottom:10px;"><div style="display:flex;gap:8px;flex-wrap:wrap;"><select id="pjCenterSort" class="pj-select"><option value="recent" ${pjPSort === 'recent' ? 'selected' : ''}>Recently met</option><option value="frequency" ${pjPSort === 'frequency' ? 'selected' : ''}>Most interactions</option><option value="followup" ${pjPSort === 'followup' ? 'selected' : ''}>Next follow-up</option><option value="name" ${pjPSort === 'name' ? 'selected' : ''}>Name A-Z</option><option value="favorite" ${pjPSort === 'favorite' ? 'selected' : ''}>Favorites first</option></select><input type="text" id="pjCenterPeopleSearchInput" placeholder="Filter people..." value="${escapeAttr(pjPSearch)}" style="padding:4px 8px;border:1px solid var(--border);border-radius:var(--r-sm);font-size:var(--fs-xs);"></div><div style="display:flex;gap:6px;"><button type="button" class="btn-primary" id="btnPeopleAdd">+ Add Contact</button><button type="button" class="pj-toolbar-pill" id="btnPeopleMergeDups">&#9851; Merge</button><button type="button" class="pj-toolbar-pill" id="btnPeopleExportCsv">&#128228; CSV</button></div></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">${[['all', `All (${people.length})`], ['favorites', '&#9733; Favorites'], ['active', `Active (${active.length})`], ['neglected', `Neglected (${neglected.length})`], ['contacts', 'Contacts']].map(([k, lbl]) => `<button type="button" class="pj-toolbar-pill ${pjPFilter === k ? 'active' : ''}" data-p-filter="${k}">${lbl}</button>`).join('')}</div>
        <div style="display:flex;flex-direction:column;gap:8px;">${sorted.map((p) => `<div class="pj-center-row" data-open-profile="${escapeAttr(p.personId)}"><button type="button" class="pj-star-btn ${p._profile.favorite ? 'active' : ''}" data-toggle-fav="${escapeAttr(p.personId)}">&#9733;</button><div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:32px;height:32px;font-size:0.75rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(p.name)}</strong> <span class="pj-badge ${p._status.cls}">${p._status.label}</span><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${p.phones[0] ? `&#128222; ${escapeHtml(p.phones[0])} &middot; ` : ''}${p.encounters.length} met</div></div><div style="display:flex;gap:6px;"><button type="button" class="pj-toolbar-pill" data-open-history="${escapeAttr(p.personId)}">&#128220; History</button><button type="button" class="pj-toolbar-pill" data-open-encounter="${escapeAttr(p.personId)}">+ Meet</button><button type="button" class="pj-toolbar-pill pj-danger-pill" data-delete-person="${escapeAttr(p.personId)}">&#128465;</button></div></div>`).join('') || '<div class="pj-empty-card">No matching people found.</div>'}</div>`;
      document.getElementById('pjCenterSort')?.addEventListener('change', (e) => { pjPSort = e.target.value; renderPjCenter(); });
      document.getElementById('pjCenterPeopleSearchInput')?.addEventListener('input', (e) => { pjPSearch = e.target.value; renderPjCenter(); });
      document.getElementById('btnPeopleAdd')?.addEventListener('click', () => openAddPjContact());
      document.getElementById('btnPeopleMergeDups')?.addEventListener('click', () => openPjMergeModal());
      document.getElementById('btnPeopleExportCsv')?.addEventListener('click', exportPjPeopleCSV);
    },
    followups() {
      const fMap = { all: (x) => x.status !== 'done', overdue: (x) => x.status !== 'done' && x.due && x.due < today, today: (x) => x.status !== 'done' && x.due === today, upcoming: (x) => x.status !== 'done' && x.due > today, done: (x) => x.status === 'done' };
      const filtered = fus.filter(fMap[pjFuFilter] || fMap.all);
      body.innerHTML = `<div class="pj-toolbar-row" style="justify-content:space-between;background:var(--card-bg);border:1px solid var(--border);border-radius:var(--r-lg);padding:10px 14px;margin-bottom:12px;"><div style="display:flex;gap:6px;flex-wrap:wrap;">${[['all', 'Pending'], ['overdue', `Overdue (${overdue.length})`], ['today', `Today (${dueToday.length})`], ['upcoming', 'Upcoming'], ['done', 'Completed']].map(([k, l]) => `<button type="button" class="pj-toolbar-pill ${pjFuFilter === k ? 'active' : ''}" data-fu-filter="${k}">${l}</button>`).join('')}</div><button type="button" class="btn-primary" id="btnToggleFuForm">+ Schedule Follow-up</button></div>
        ${pjShowFu ? `<div class="pj-card" style="margin-bottom:12px;"><div class="pj-card-head"><span>&#9200; Schedule Follow-up</span><button type="button" class="pj-toolbar-pill" id="btnCancelFu">&times;</button></div><div class="pj-form-grid"><div class="pj-form-field"><label>Person</label><select id="pjNewFuPerson"><option value="">-- Choose Contact --</option>${people.map((p) => `<option value="${escapeAttr(p.personId)}">${escapeHtml(p.name)}</option>`).join('')}</select></div><div class="pj-form-field"><label>Due Date</label><input type="date" id="pjNewFuDate" value="${today}"></div><div class="pj-form-field full"><label>Action</label><input type="text" id="pjNewFuAction" placeholder="Follow-up action..."></div></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;"><button type="button" class="btn-primary" id="btnSaveFu">Save Follow-up</button></div></div>` : ''}
        <div style="display:flex;flex-direction:column;gap:8px;">${filtered.map((f) => `<div class="pj-center-row"><div class="pj-encounter-avatar" style="width:32px;height:32px;font-size:0.72rem;">${escapeHtml(initialsOfPj(f.p.name))}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(f.p.name)}</strong> <span class="pj-badge ${f.status === 'done' ? 'good' : (f.due < today ? 'bad' : 'accent')}">${f.status === 'done' ? 'Done' : (f.due || 'No date')}</span><div style="font-size:var(--fs-xs);">${escapeHtml(f.text)}</div></div><div style="display:flex;gap:6px;flex-wrap:wrap;">${f.status !== 'done' ? `<button type="button" class="pj-btn-done" data-mark-fu-done="${escapeAttr(f.personId)}" data-source="${f.source}" data-enc-date="${escapeAttr(f.encounterDate || '')}" data-enc-id="${escapeAttr(f.encounterId || '')}">&#10003; Done</button><button type="button" class="pj-btn-reschedule" data-reschedule-fu="${escapeAttr(f.personId)}" data-source="${f.source}" data-name="${escapeAttr(f.p.name)}" data-due="${escapeAttr(f.due)}" data-enc-id="${escapeAttr(f.encounterId || '')}" data-enc-date="${escapeAttr(f.encounterDate || '')}">&#128197; Reschedule</button>` : `<button type="button" class="pj-toolbar-pill" data-reopen-fu="${escapeAttr(f.personId)}" data-source="${f.source}" data-enc-date="${escapeAttr(f.encounterDate || '')}" data-enc-id="${escapeAttr(f.encounterId || '')}">&#8634; Reopen</button>`}<button type="button" class="pj-toolbar-pill" data-clear-fu="${escapeAttr(f.personId)}" data-source="${f.source}" data-enc-date="${escapeAttr(f.encounterDate || '')}" data-enc-id="${escapeAttr(f.encounterId || '')}">&times;</button></div></div>`).join('') || '<div class="pj-empty-card">No follow-ups in this view.</div>'}</div>`;
      document.getElementById('btnToggleFuForm')?.addEventListener('click', () => { pjShowFu = !pjShowFu; renderPjCenter(); });
      document.getElementById('btnCancelFu')?.addEventListener('click', () => { pjShowFu = false; renderPjCenter(); });
      document.getElementById('btnSaveFu')?.addEventListener('click', () => { const pid = document.getElementById('pjNewFuPerson')?.value, due = document.getElementById('pjNewFuDate')?.value, act = (document.getElementById('pjNewFuAction')?.value || '').trim(); if (!pid || !act) return alert('Choose a contact and enter an action.'); Object.assign(pjProfile(pid), { nextAction: act, nextActionDue: due, nextActionStatus: 'open' }); persistMeta(); pjShowFu = false; pjMutated([due]); showToast('Follow-up scheduled'); });
    },
    birthdays() {
      const bds = bdaysFn(pjBdayHor);
      body.innerHTML = `<div class="pj-toolbar-row" style="justify-content:space-between;background:var(--card-bg);border:1px solid var(--border);border-radius:var(--r-lg);padding:10px 14px;margin-bottom:12px;"><div style="display:flex;gap:6px;flex-wrap:wrap;">${[[30, 'Next 30d'], [90, 'Next 90d'], [365, 'All Year'], ['all', 'All Saved']].map(([h, l]) => `<button type="button" class="pj-toolbar-pill ${pjBdayHor === h ? 'active' : ''}" data-bday-horizon="${h}">${l}</button>`).join('')}</div><button type="button" class="btn-primary" id="btnToggleBdayForm">+ Set Birthday</button></div>
        ${pjShowBday ? `<div class="pj-card" style="margin-bottom:12px;"><div class="pj-form-grid"><div class="pj-form-field"><label>Contact</label><select id="pjNewBdayPerson"><option value="">-- Choose Contact --</option>${people.map((p) => `<option value="${escapeAttr(p.personId)}">${escapeHtml(p.name)}</option>`).join('')}</select></div><div class="pj-form-field"><label>Date</label><input type="date" id="pjNewBdayDate"></div></div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:8px;"><button type="button" class="btn-secondary" id="btnCancelBday">Cancel</button><button type="button" class="btn-primary" id="btnSaveBday">Save Birthday</button></div></div>` : ''}
        <div style="display:flex;flex-direction:column;gap:8px;">${bds.map((b) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(b.p.personId)}"><span style="font-size:1.2rem;">&#127874;</span><div style="flex:1;min-width:0;"><strong>${escapeHtml(b.p.name)}</strong><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${escapeHtml(b.dateStr)}${b.nextAge ? ` &middot; Turning ${b.nextAge}` : ''}</div></div><span class="pj-badge ${b.diff === 0 ? 'good' : b.diff <= 7 ? 'warn' : 'accent'}">${b.diff === 0 ? '&#127881; Today!' : b.diff === 1 ? 'Tomorrow' : `In ${b.diff}d`}</span></div>`).join('') || '<div class="pj-empty-card">No birthdays in this window.</div>'}</div>`;
      document.getElementById('btnToggleBdayForm')?.addEventListener('click', () => { pjShowBday = !pjShowBday; renderPjCenter(); });
      document.getElementById('btnCancelBday')?.addEventListener('click', () => { pjShowBday = false; renderPjCenter(); });
      document.getElementById('btnSaveBday')?.addEventListener('click', () => { const pid = document.getElementById('pjNewBdayPerson')?.value, bd = document.getElementById('pjNewBdayDate')?.value; if (!pid || !bd) return alert('Choose contact and birthday date.'); pjProfile(pid).birthday = bd; persistMeta(); pjShowBday = false; pjMutated(); showToast('Birthday saved'); });
    },
    analytics() {
      const allE = people.flatMap((p) => (p.encounters || []).map((e) => ({ p, e }))), topics = new Map(), places = new Map();
      allE.forEach(({ e }) => { String(e.topics || '').split(/[,;|]/).map((s) => s.trim().toLowerCase()).filter(Boolean).forEach((t) => topics.set(t, (topics.get(t) || 0) + 1)); [e.city, e.venue].filter(Boolean).forEach((pl) => places.set(pl, (places.get(pl) || 0) + 1)); });
      const top = (m, n = 10) => Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, n);
      body.innerHTML = `<div class="pj-center-grid"><div class="pj-center-stat"><div>Total Interactions</div><div class="pj-center-stat-val">${allE.length}</div></div><div class="pj-center-stat"><div>Active Network</div><div class="pj-center-stat-val" style="color:var(--success)">${Math.round((active.length / (people.length || 1)) * 100)}%</div></div><div class="pj-center-stat"><div>With Phone</div><div class="pj-center-stat-val">${people.filter((p) => p.phones.length).length}</div></div><div class="pj-center-stat"><div>Avg Met / Person</div><div class="pj-center-stat-val">${people.length ? (allE.length / people.length).toFixed(1) : '0'}</div></div></div>
        <div class="pj-two-col"><div class="pj-card"><div class="pj-card-head">&#127942; Top Contacts</div>${people.filter((p) => p.encounters.length).sort((a, b) => b.encounters.length - a.encounters.length).slice(0, 8).map((p) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(p.personId)}"><div class="pj-encounter-avatar" style="width:30px;height:30px;font-size:0.7rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(p.name)}</strong></div><span class="pj-badge accent">${p.encounters.length} met</span></div>`).join('') || '<div class="pj-empty-card">No encounters yet.</div>'}</div><div class="pj-card"><div class="pj-card-head">&#127991; Top Topics &amp; Places</div><div style="display:flex;flex-wrap:wrap;gap:6px;">${top(topics).map(([k, n]) => `<span class="pj-badge">${escapeHtml(k)} (${n})</span>`).join('')}${top(places).map(([k, n]) => `<span class="pj-badge accent">&#128205; ${escapeHtml(k)} (${n})</span>`).join('')}</div></div></div>`;
    },
    search() {
      const c = pjAdvCrit, toks = String(c.query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
      const res = people.filter((p) => {
        if (c.status && p._status.label.toLowerCase() !== c.status.toLowerCase()) return false;
        if (c.hasPhone && !p.phones.length) return false; if (c.hasEmail && !p.emails.length) return false; if (c.missingPhone && p.phones.length > 0) return false;
        if (c.hasFu && !p._profile.nextAction && !(p.encounters || []).some((e) => e.followUp)) return false;
        if (c.hasBday && !p._profile.birthday && !p.profile?.birthday) return false; if (c.favOnly && !p._profile.favorite) return false;
        if (!toks.length) return true;
        const hay = [p.name, p.nickname, p._profile.relation, p.phones.join(' '), p.emails.join(' '), p.tags.join(' '), ...(p.encounters || []).map((e) => `${e.summary || ''} ${e.notes || ''} ${e.topics || ''} ${e.venue || ''} ${e.city || ''}`)].join(' ').toLowerCase();
        return toks.every((tok) => {
          if (tok.startsWith('tag:')) return p.tags.some((t) => t.toLowerCase().includes(tok.slice(4)));
          if (tok.startsWith('followup:')) { const v = tok.slice(9); if (v === 'due' || v === 'yes') return !!(p._profile.nextActionDue || (p.encounters || []).some((e) => e.followUp && !e.followUpDone)); if (v === 'overdue') return (p._profile.nextActionDue && p._profile.nextActionDue < today && p._profile.nextActionStatus !== 'done') || (p.encounters || []).some((e) => e.followUp && !e.followUpDone && e.followUp < today); return true; }
          if (tok.startsWith('met:')) { const v = tok.slice(4); if (v === 'none') return !p.encounters.length; if (v === 'recent') return !!p.lastSeen && dayDiff(p.lastSeen, today) <= 14; return true; }
          return hay.includes(tok);
        });
      });
      body.innerHTML = `<div class="pj-card" style="margin-bottom:14px;background:var(--card-bg);"><div class="pj-card-head"><span>&#128269; Advanced People &amp; Journal Search</span><div style="display:flex;gap:6px;"><button type="button" class="pj-toolbar-pill" id="btnResetAdvSearch">&#128260; Reset Filters</button><button type="button" class="pj-toolbar-pill" id="btnSaveAdvView">&#128190; Save as View</button></div></div><div style="display:flex;gap:10px;margin-bottom:12px;"><input type="text" id="pjAdvSearchInput" value="${escapeAttr(c.query)}" placeholder="Search keywords (e.g. coffee, project, Ravi, Bangalore, AI...)" style="flex:1;padding:8px 12px;border:1.5px solid var(--border-strong);border-radius:var(--r-md);font-size:var(--fs-sm);"><button type="button" class="btn-primary" id="btnExecuteAdvSearch" style="padding:8px 18px;">&#128269; Search</button></div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;"><span style="font-size:var(--fs-2xs);font-weight:700;color:var(--text-secondary);text-transform:uppercase;">Status:</span>${[['', 'All'], ['Active', '&#128994; Active'], ['Cooling', '&#128993; Cooling'], ['Neglected', '&#128308; Neglected']].map(([v, l]) => `<button type="button" class="pj-toolbar-pill ${c.status === v ? 'active' : ''}" data-adv-status="${v}">${l}</button>`).join('')}<span style="margin:0 4px;color:var(--border);">|</span>${[['btnAdvHasPhone', c.hasPhone, '&#128222; Has Phone'], ['btnAdvHasEmail', c.hasEmail, '&#9993; Has Email'], ['btnAdvNoPhone', c.missingPhone, '&#9888; Missing Phone'], ['btnAdvHasFu', c.hasFu, '&#9200; Has Follow-up'], ['btnAdvHasBday', c.hasBday, '&#127874; Has Birthday'], ['btnAdvFav', c.favOnly, '&#9733; Favorites']].map(([id, onF, l]) => `<button type="button" class="pj-toolbar-pill ${onF ? 'active' : ''}" id="${id}">${l}</button>`).join('')}</div></div>
        <div style="font-size:var(--fs-xs);font-weight:700;color:var(--text-secondary);margin-bottom:8px;text-transform:uppercase;">Search Results (${res.length} matches)</div>
        <div style="display:flex;flex-direction:column;gap:8px;">${res.map((p) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(p.personId)}"><div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:34px;height:34px;font-size:0.75rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;min-width:0;"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><strong>${escapeHtml(p.name)}</strong><span class="pj-badge ${p._status.cls}">${p._status.label}</span>${(p.profile?.relation || p._profile.relation) ? `<span style="font-size:var(--fs-2xs);color:var(--text-secondary);">(${escapeHtml(p.profile?.relation || p._profile.relation)})</span>` : ''}</div><div style="font-size:var(--fs-2xs);color:var(--text-secondary);margin-top:2px;">${p.phones[0] ? `&#128222; ${escapeHtml(p.phones[0])} &middot; ` : ''}${p.lastSeen ? `Last met: ${getShortDate(p.lastSeen)} &middot; ` : 'Not met yet &middot; '}${p.encounters.length} encounter(s)</div></div><div style="display:flex;gap:6px;"><button type="button" class="pj-toolbar-pill" data-open-profile="${escapeAttr(p.personId)}">&#128100; Profile</button><button type="button" class="pj-toolbar-pill" data-open-encounter="${escapeAttr(p.personId)}">+ Meet</button></div></div>`).join('') || '<div class="pj-empty-card"><div style="font-size:1.8rem;opacity:.5;">&#128269;</div><div style="font-size:var(--fs-sm);font-weight:600;">No contacts match your search criteria.</div><button type="button" class="btn-primary" id="btnResetAdvSearchEmpty" style="padding:6px 14px;margin-top:4px;">&#128260; Reset Filters</button></div>'}</div>`;
      const rst = () => { pjAdvCrit = { query: '', status: '', hasPhone: false, hasEmail: false, missingPhone: false, hasFu: false, hasBday: false, favOnly: false }; renderPjCenter(); };
      document.getElementById('btnExecuteAdvSearch')?.addEventListener('click', () => { c.query = document.getElementById('pjAdvSearchInput')?.value || ''; renderPjCenter(); });
      document.getElementById('pjAdvSearchInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { c.query = e.target.value; renderPjCenter(); } });
      document.getElementById('btnResetAdvSearch')?.addEventListener('click', rst); document.getElementById('btnResetAdvSearchEmpty')?.addEventListener('click', rst);
      [['btnAdvHasPhone', 'hasPhone'], ['btnAdvHasEmail', 'hasEmail'], ['btnAdvNoPhone', 'missingPhone'], ['btnAdvHasFu', 'hasFu'], ['btnAdvHasBday', 'hasBday'], ['btnAdvFav', 'favOnly']].forEach(([id, k]) => document.getElementById(id)?.addEventListener('click', () => { c[k] = !c[k]; renderPjCenter(); }));
      document.getElementById('btnSaveAdvView')?.addEventListener('click', () => { const nm = prompt('Enter a name for this saved search view:', 'Custom Search View'); if (nm?.trim()) { pjMeta.savedViews.push({ name: nm.trim(), query: c.query, criteria: { ...c }, createdAt: Date.now() }); persistMeta(); showToast('Search view saved'); pjTab = 'saved'; renderPjCenter(); } });
    },
    saved() {
      const svs = pjMeta.savedViews || [];
      body.innerHTML = `<div class="pj-center-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:14px;">${[['favorites', '&#9733;', 'Favorites'], ['overdue', '&#128680;', 'Overdue Follow-ups'], ['birthdays', '&#127874;', 'Birthdays (30d)'], ['missing-phone', '&#128222;', 'Missing Phone'], ['neglected', '&#128164;', 'Neglected (60d+)'], ['recent', '&#10022;', 'Recent (14d)']].map(([k, ic, t]) => `<div class="pj-card pj-card-interactive" data-open-smart-view="${k}" style="cursor:pointer;"><div>${ic} <strong>${t}</strong></div><button type="button" class="pj-toolbar-pill" style="margin-top:8px;">Open &rarr;</button></div>`).join('')}</div><div class="pj-card"><div class="pj-card-head"><span>Custom Saved Views (${svs.length})</span><button type="button" class="btn-primary" id="btnToggleSaveViewForm">+ New View</button></div>${pjShowSv ? '<div class="pj-form-row" style="margin-bottom:10px;"><input type="text" id="pjNewViewName" placeholder="View name"><input type="text" id="pjNewViewQuery" placeholder="Search query"><button type="button" class="btn-primary" id="btnExecuteSaveView">Save</button></div>' : ''}${svs.map((v, i) => `<div class="pj-center-row"><span>&#128269;</span><div style="flex:1;min-width:0;"><strong>${escapeHtml(v.name)}</strong> <span style="font-size:var(--fs-2xs);color:var(--text-secondary);">"${escapeHtml(v.query)}"</span></div><div style="display:flex;gap:6px;"><button type="button" class="btn-primary" data-apply-saved-view="${i}">Open</button><button type="button" class="pj-toolbar-pill pj-danger-pill" data-delete-saved-view="${i}">&#128465;</button></div></div>`).join('') || '<div class="pj-empty-card">No custom saved views yet.</div>'}</div>`;
      document.getElementById('btnToggleSaveViewForm')?.addEventListener('click', () => { pjShowSv = !pjShowSv; renderPjCenter(); });
      document.getElementById('btnExecuteSaveView')?.addEventListener('click', () => { const nm = (document.getElementById('pjNewViewName')?.value || '').trim(), q = (document.getElementById('pjNewViewQuery')?.value || '').trim(); if (nm) { pjMeta.savedViews.push({ name: nm, query: q }); persistMeta(); pjShowSv = false; renderPjCenter(); } });
    },
    tags() {
      const src = pjTagScope === 'all' ? people : people.filter((p) => p.isContact), list = pjTagFilt === 'all' ? src : (pjTagFilt === 'untagged' ? src.filter((p) => !p.tags.length) : src.filter((p) => p.tags.includes(pjTagFilt))), filtered = pjTagSrch.trim() ? list.filter((p) => p.name.toLowerCase().includes(pjTagSrch.trim().toLowerCase())) : list;
      body.innerHTML = `<div class="pj-toolbar-row" style="justify-content:space-between;background:var(--card-bg);border:1px solid var(--border);border-radius:var(--r-lg);padding:10px 14px;margin-bottom:10px;"><select id="pjCenterTagSelect" class="pj-select"><option value="all">All Tags (${src.length})</option>${pjAllTags().map((t) => `<option value="${escapeAttr(t)}" ${pjTagFilt === t ? 'selected' : ''}>${pjTagMeta(t).icon} ${escapeHtml(pjTagMeta(t).label)}</option>`).join('')}<option value="untagged" ${pjTagFilt === 'untagged' ? 'selected' : ''}>Untagged</option></select><input type="text" id="pjCenterTagSearchInput" value="${escapeAttr(pjTagSrch)}" placeholder="Filter name..."><select id="pjCenterTagScopeSelect" class="pj-select"><option value="contacts" ${pjTagScope === 'contacts' ? 'selected' : ''}>Contacts only</option><option value="all" ${pjTagScope === 'all' ? 'selected' : ''}>All people</option></select></div><div style="display:flex;flex-direction:column;gap:8px;">${filtered.map((p) => `<div class="pj-center-row pj-card-interactive" data-open-profile="${escapeAttr(p.personId)}"><div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:30px;height:30px;font-size:0.7rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;min-width:0;"><strong>${escapeHtml(p.name)}</strong></div><div class="pj-tags-row">${p.tags.map((t) => `<span class="pj-tag ${escapeAttr(t)}">${escapeHtml(pjTagMeta(t).label)}</span>`).join('')}</div></div>`).join('') || '<div class="pj-empty-card">No tagged people match.</div>'}</div>`;
      document.getElementById('pjCenterTagSelect')?.addEventListener('change', (e) => { pjTagFilt = e.target.value; renderPjCenter(); });
      document.getElementById('pjCenterTagSearchInput')?.addEventListener('input', (e) => { pjTagSrch = e.target.value; renderPjCenter(); });
      document.getElementById('pjCenterTagScopeSelect')?.addEventListener('change', (e) => { pjTagScope = e.target.value; renderPjCenter(); });
    },
    data() {
      const dups = findPjDuplicates();
      body.innerHTML = `<div class="pj-two-col"><div class="pj-card"><div class="pj-card-head">&#128190; Export &amp; Backup</div><div style="display:flex;flex-direction:column;gap:8px;"><button type="button" class="btn-primary" id="btnDataExportJson">Download Complete JSON Backup</button><button type="button" class="pj-toolbar-pill" id="btnDataExportCsv">Export People CSV</button></div></div><div class="pj-card"><div class="pj-card-head">&#128194; Import &amp; Restore</div><div style="display:flex;flex-direction:column;gap:8px;"><button type="button" class="pj-toolbar-pill" id="btnDataImportCsv">Import Google Contacts CSV</button><button type="button" class="pj-toolbar-pill" id="btnDataImportJson">Restore JSON Backup</button></div></div><div class="pj-card"><div class="pj-card-head"><span>&#128256; Duplicates</span><span class="pj-badge ${dups.length ? 'warn' : 'good'}">${dups.length} pair(s)</span></div><button type="button" class="btn-primary" id="btnDataMergeDups">Open Merge Center</button></div><div class="pj-card"><div class="pj-card-head">&#9203; Time Machine &amp; Threshold</div><div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;"><input type="number" id="pjStaleThresholdInput" min="7" max="365" value="${Number(pjMeta.notContactedDays || 60)}" style="width:75px;"><button type="button" class="pj-toolbar-pill" id="btnSaveStaleThreshold">Save Days</button></div><button type="button" class="btn-primary" id="btnOpenTimeMachineFromData">Open Time Machine</button></div></div>`;
      document.getElementById('btnDataExportJson')?.addEventListener('click', exportPjBackup);
      document.getElementById('btnDataExportCsv')?.addEventListener('click', exportPjPeopleCSV);
      document.getElementById('btnDataImportCsv')?.addEventListener('click', () => document.getElementById('pjContactsCsvInput')?.click());
      document.getElementById('btnDataImportJson')?.addEventListener('click', () => document.getElementById('pjEnhancedBackupInput')?.click());
      document.getElementById('btnDataMergeDups')?.addEventListener('click', () => openPjMergeModal());
      document.getElementById('btnOpenTimeMachineFromData')?.addEventListener('click', openTimeMachineModal);
      document.getElementById('btnSaveStaleThreshold')?.addEventListener('click', () => { const v = parseInt(document.getElementById('pjStaleThresholdInput')?.value, 10); if (v > 0) { pjMeta.notContactedDays = v; persistMeta(); renderPjCenter(); showToast(`Threshold set to ${v} days`); } });
    }
  };
  (tabs[pjTab] || tabs.dashboard)();
}

function searchPjJournal(q) {
  const query = String(q || '').trim().toLowerCase(), resEl = document.getElementById('pjGlobalSearchResults'), metaEl = document.getElementById('pjGlobalSearchMeta');
  if (!resEl || !metaEl) return;
  if (!query) { metaEl.textContent = 'Type anything to search all contacts, interactions & notes.'; resEl.innerHTML = '<div style="padding:36px;text-align:center;color:var(--text-secondary);">Type a name, phone digits, topic, place, follow-up, or day note.</div>'; return; }
  const toks = query.split(/\s+/).filter(Boolean), qd = query.replace(/\D/g, ''), hasAll = (tx) => !!tx && toks.every((t) => String(tx).toLowerCase().includes(t)), hasDig = (phs) => qd.length >= 3 && (phs || []).some((ph) => String(ph).replace(/\D/g, '').includes(qd));
  const contacts = [], encounters = [], dayItems = [];
  getPjReg().forEach((p) => {
    const pr = pjProfile(p.personId), hay = [p.name, p.nickname, pr.relation, pr.notes, pr.nextAction, p.organization, p.phones.join(' '), p.emails.join(' '), p.tags.join(' ')].filter(Boolean).join(' ');
    if (!(hasAll(hay) || hasDig(p.phones))) return;
    if (pjGlobFilt === 'person' && !hasAll(`${p.name} ${p.nickname}`)) return;
    if (pjGlobFilt === 'contact' && !hasAll(`${p.phones.join(' ')} ${p.emails.join(' ')}`) && !hasDig(p.phones)) return;
    if (pjGlobFilt === 'followup' && !hasAll(`${pr.nextAction} ${pr.nextActionDue}`)) return;
    if (pjGlobFilt === 'notes' && !hasAll(pr.notes || p.notes)) return;
    contacts.push(p);
  });
  listPjDays().forEach((ds) => (getPjDayData(ds)?.encounters || []).forEach((e) => {
    const hay = [e.name, e.venue, e.city, e.topics, e.summary, e.notes, e.followUpAction, (e.tags || []).join(' '), listPhones(e).join(' ')].filter(Boolean).join(' ');
    if (!(hasAll(hay) || hasDig(listPhones(e)))) return;
    if (pjGlobFilt === 'place' && !hasAll(`${e.venue || ''} ${e.city || ''}`)) return;
    encounters.push({ e, ds });
  }));
  if (pjGlobFilt === 'all' || pjGlobFilt === 'notes') iterateDateKeys((ds) => {
    const d = getData(ds); (d?.tasks || []).forEach((t) => { if (t?.text && hasAll(t.text)) dayItems.push({ ds, label: 'Task', txt: t.text }); });
    if (d?.notes && hasAll(d.notes)) dayItems.push({ ds, label: 'Day Note', txt: d.notes });
    (d?.textCalendar || []).forEach((tc) => { if (tc && hasAll(tc)) dayItems.push({ ds, label: 'Calendar Text', txt: tc }); });
  });
  metaEl.textContent = `Found ${contacts.length + encounters.length + dayItems.length} result(s): ${contacts.length} contact(s), ${encounters.length} interaction(s), ${dayItems.length} note/task(s)`;
  resEl.innerHTML = [
    ...contacts.map((p) => `<div class="pj-search-result" data-open-profile="${escapeAttr(p.personId)}"><div class="pj-encounter-avatar ${p.isContact ? 'contact-marker' : ''}" style="width:36px;height:36px;font-size:0.8rem;">${escapeHtml(initialsOfPj(p.name))}</div><div style="flex:1;"><strong>${escapeHtml(p.name)}</strong><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${escapeHtml(p.phones[0] || p.emails[0] || (p.lastSeen ? `Last met: ${getShortDate(p.lastSeen)}` : 'Contact'))}</div></div><button type="button" class="pj-toolbar-pill" data-open-profile="${escapeAttr(p.personId)}">Profile</button></div>`),
    ...encounters.map(({ e, ds }) => `<div class="pj-search-result" data-search-date="${escapeAttr(ds)}"><div style="flex:1;"><strong>${escapeHtml(e.name)}</strong> <span style="font-size:var(--fs-2xs);color:var(--accent);">${getShortDate(ds)}</span><div style="font-size:var(--fs-2xs);color:var(--text-secondary);">${escapeHtml(e.summary || e.topics || e.venue || '')}</div></div><button type="button" class="pj-toolbar-pill" data-search-edit-enc="${escapeAttr(e.id)}" data-search-enc-day="${escapeAttr(ds)}">&#9998;</button></div>`),
    ...dayItems.map((m) => `<div class="pj-search-result" data-search-date="${escapeAttr(m.ds)}"><div style="flex:1;"><strong style="color:var(--accent);">${getShortDate(m.ds)}</strong> (${m.label})<div style="font-size:var(--fs-xs);">${escapeHtml(m.txt.slice(0, 110))}</div></div></div>`)
  ].join('') || '<div class="pj-empty-card">No matching results found.</div>';
}

export function parseGoogleContactsCSV(csvText) {
  const rows = []; let cur = [], field = '', inQ = false;
  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQ) { if (ch === '"' && csvText[i + 1] === '"') { field += '"'; i++; } else if (ch === '"') inQ = false; else field += ch; }
    else if (ch === '"') inQ = true; else if (ch === ',') { cur.push(field.trim()); field = ''; }
    else if (ch === '\r' || ch === '\n') { if (ch === '\r' && csvText[i + 1] === '\n') i++; cur.push(field.trim()); if (cur.some(Boolean)) rows.push(cur); cur = []; field = ''; }
    else field += ch;
  }
  cur.push(field.trim()); if (cur.some(Boolean)) rows.push(cur); if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.toLowerCase()), contacts = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r], g = (idx) => (idx >= 0 && row[idx] ? row[idx].trim() : '');
    const name = g(headers.findIndex((h) => h === 'name' || h === 'full name')) || [g(headers.indexOf('first name')), g(headers.indexOf('middle name')), g(headers.indexOf('last name'))].filter(Boolean).join(' ').trim();
    const phones = [], emails = [];
    headers.forEach((h, i) => {
      const v = row[i]?.trim(); if (!v) return;
      if (h.includes('phone') && h.includes('value')) v.split(':::').map((s) => s.trim()).filter(Boolean).forEach((p) => phones.push(p));
      else if ((h === 'phone' || h === 'mobile' || h === 'telephone') && !phones.includes(v)) phones.push(v);
      if (h.includes('e-mail') && h.includes('value')) v.split(':::').map((s) => s.trim()).filter(Boolean).forEach((em) => emails.push(em));
      else if ((h === 'email' || h === 'e-mail') && !emails.includes(v)) emails.push(v);
    });
    const fn = name || emails[0] || phones[0] || '', pid = normalizePjName(fn) || (phones[0] ? `ph_${normPhone(phones[0])}` : '');
    if (pid) contacts.push({ personId: pid, id: pid, name: fn, phones: uniq(phones), emails: uniq(emails), isContact: true, source: 'csv' });
  }
  return contacts;
}
function exportPjPeopleCSV() {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Name', 'Phone 1', 'Phone 2', 'Email', 'Relation', 'Birthday', 'Tags', 'Interactions', 'Last Met']];
  pjAllPeople().forEach((p) => rows.push([p.name, p.phones[0] || '', p.phones[1] || '', p.emails[0] || '', p._profile.relation || '', p._profile.birthday || '', p.tags.join('; '), p.encounters.length, p.lastSeen || '']));
  const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' }), a = el('a', { href: URL.createObjectURL(blob), download: `people-directory-${getTodayStr()}.csv` });
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href);
}
function exportPjBackup() {
  const days = {}, textCalendar = {}; listPjDays().forEach((ds) => { days[ds] = getPjDayData(ds); });
  iterateDateKeys((ds) => { const d = getData(ds); if (d?.textCalendar?.length) textCalendar[ds] = d.textCalendar; });
  downloadJsonFile({ version: 1, exportType: 'people-journal-backup', exportedAt: new Date().toISOString(), contacts: loadPjContacts(), meta: pjMeta, days, textCalendar }, `people-journal-backup-${getTodayStr()}.json`);
}
function openPjReschModal(ctx) {
  reschCtx = ctx; const ov = document.getElementById('pjRescheduleModalOverlay'); if (!ov) return;
  document.getElementById('pjRescheduleTargetName').textContent = ctx.name || 'Contact';
  document.getElementById('pjRescheduleCurrentDue').textContent = `Currently due: ${ctx.due || 'Not set'}`;
  const inp = document.getElementById('pjRescheduleDateInput'); if (inp) inp.value = addDaysToDateStr(getTodayStr(), 1);
  ModalStack.open('pjRescheduleModalOverlay', () => { reschCtx = null; ModalStack.close('pjRescheduleModalOverlay'); });
}

// ============================================================================
// 9. TODAY AGENDA COCKPIT MODAL
// ============================================================================
export function openTodayAgendaModal() {
  const ov = document.getElementById('todayAgendaModalOverlay'), body = document.getElementById('todayAgendaBody'), badge = document.getElementById('todayAgendaDateBadge'), statsBar = document.getElementById('todayAgendaStatsBar');
  if (!ov || !body) return;
  const today = getTodayStr(), td = getData(today) || {}, tasks = Array.isArray(td.tasks) ? td.tasks : [], doneT = tasks.filter((t) => t.status === 'done').length;
  const learnings = getLearningsDueForDate(today), fus = getPjFollowUpsForDate(today), openFu = fus.filter((f) => f.status !== 'done').length;
  let allH = loadHabits();
  Array.from(new Set([...(getStoredHabitsForDate(today) || []), ...(Array.isArray(td.habits) ? td.habits : [])])).forEach((n) => { if (typeof n === 'string' && n.trim() && !allH.some((h) => h.name === n || h.id === n)) allH.push({ id: `h_${n}`, name: n, frequency: 'daily', intervalDays: 1 }); });
  const hComps = getHabitCompletions(today, allH), doneH = allH.filter((h) => hComps.includes(h.name)).length;
  const textCal = Array.isArray(td.textCalendar) ? td.textCalendar.filter((x) => typeof x === 'string' && x.trim()) : [], pjNotes = getPjDayData(today)?.dayNotes || '';
  if (badge) badge.textContent = getFormattedDate(today);
  if (statsBar) statsBar.innerHTML = `<span class="today-agenda-stat-chip">&#9745; Tasks: <strong>${doneT}/${tasks.length}</strong></span><span class="today-agenda-stat-chip">&#128218; Learnings: <strong>${learnings.length}</strong></span><span class="today-agenda-stat-chip">&#9200; Follow-ups: <strong>${openFu}</strong></span><span class="today-agenda-stat-chip">&#127919; Habits: <strong>${doneH}/${allH.length}</strong></span>`;
  body.innerHTML = `<div class="today-agenda-grid"><div style="display:flex;flex-direction:column;gap:18px;">
    <div class="today-agenda-card"><div class="today-agenda-card-head"><span class="today-agenda-card-title">&#9745; Tasks</span><span class="today-agenda-card-count">${doneT}/${tasks.length} Done</span></div><div class="today-agenda-list">${tasks.length ? tasks.map((t) => `<div class="today-agenda-item-row"><div class="today-agenda-item-left"><input type="checkbox" class="agenda-task-chk" data-task-id="${escapeHtml(t.id)}" ${t.status === 'done' ? 'checked' : ''} style="width:16px;height:16px;cursor:pointer;"><span class="today-agenda-item-text ${t.status === 'done' ? 'done' : ''}">${escapeHtml(t.text || '(Untitled task)')}</span></div></div>`).join('') : '<div class="today-agenda-empty">No tasks scheduled for today.</div>'}</div></div>
    <div class="today-agenda-card"><div class="today-agenda-card-head"><span class="today-agenda-card-title">&#128218; Learnings</span><span class="today-agenda-card-count">${learnings.length} Due</span></div><div class="today-agenda-list">${learnings.length ? learnings.map((l) => { const s = srsStatus(l); return `<div class="today-agenda-item-row"><div class="today-agenda-item-left"><span>${getTypeIcon(l.type)}</span><span class="today-agenda-item-text ${l.completed ? 'done' : ''}">${escapeHtml(l.title || 'Learning')}</span></div><div style="display:flex;gap:6px;flex-shrink:0;"><span class="srs-badge srs-${s.status}">${s.label}</span>${l.duration ? `<span class="task-meta-pill">&#9201; ${l.duration}m</span>` : ''}${!l.completed ? `<button type="button" class="pj-toolbar-pill agenda-learning-done-btn" data-lid="${escapeHtml(l.id)}" data-src="${escapeHtml(l._sourceDate || today)}" style="background:var(--success);color:#fff;font-weight:700;">&#10003; Done</button>` : '<span style="font-size:.68rem;color:var(--success);font-weight:700;">Done</span>'}</div></div>`; }).join('') : '<div class="today-agenda-empty">No learnings due today.</div>'}</div></div>
    <div class="today-agenda-card"><div class="today-agenda-card-head"><span class="today-agenda-card-title">&#9200; People Follow-ups</span><span class="today-agenda-card-count">${fus.length} Scheduled</span></div><div class="today-agenda-list">${fus.length ? fus.map((fu) => `<div class="today-agenda-item-row"><div class="today-agenda-item-left"><div class="pj-encounter-avatar" style="width:26px;height:26px;font-size:.65rem;flex-shrink:0;">${escapeHtml(initialsOfPj(fu.name))}</div><div style="display:flex;flex-direction:column;min-width:0;flex:1;"><span style="font-size:.8rem;font-weight:700;">${escapeHtml(fu.name)}</span><span style="font-size:.72rem;color:var(--text-secondary);">${escapeHtml(fu.action)}</span></div></div><div style="display:flex;gap:6px;flex-shrink:0;"><span class="pj-badge ${fu.source === 'profile' ? 'purple' : 'accent'}">${fu.source === 'profile' ? 'Profile' : 'Encounter'}</span>${fu.status !== 'done' ? `<button type="button" class="pj-toolbar-pill agenda-fu-done-btn" data-fu-src="${escapeHtml(fu.source)}" data-fu-pid="${escapeHtml(fu.personId)}" ${fu.encounterId ? `data-fu-enc="${escapeHtml(fu.encounterId)}" data-fu-date="${escapeHtml(fu.encounterDate || today)}"` : ''} style="background:var(--success);color:#fff;font-weight:700;">&#10003; Done</button>` : '<span style="font-size:.68rem;color:var(--success);font-weight:700;">Done</span>'}</div></div>`).join('') : '<div class="today-agenda-empty">No people follow-ups scheduled for today.</div>'}</div></div>
  </div><div style="display:flex;flex-direction:column;gap:18px;">
    <div class="today-agenda-card"><div class="today-agenda-card-head"><span class="today-agenda-card-title">&#127919; Today's Habits</span><span class="today-agenda-card-count">${doneH}/${allH.length} Done</span></div><div class="today-agenda-list">${allH.length ? allH.map((h) => { const d = hComps.includes(h.name), st = getHabitStreak(h, today, allH), due = isHabitDueOnDate(h, today, allH); return `<div class="today-agenda-item-row"><div class="today-agenda-item-left"><input type="checkbox" class="agenda-habit-chk" data-habit="${escapeHtml(h.name)}" ${d ? 'checked' : ''} style="width:16px;height:16px;cursor:pointer;"><span class="today-agenda-item-text ${d ? 'done' : ''}">${escapeHtml(h.name)}</span></div><div style="display:flex;gap:6px;flex-shrink:0;">${d ? '<span class="task-meta-pill" style="background:var(--success-tint);color:var(--success);">Done</span>' : (due ? '<span class="task-meta-pill" style="background:var(--accent-light);color:var(--accent);">Due</span>' : '<span class="task-meta-pill">Rest</span>')}<span class="task-meta-pill">&#128293; ${st}d</span></div></div>`; }).join('') : '<div class="today-agenda-empty">No habits found. Add habits in the sidebar to track them here!</div>'}</div></div>
    <div class="today-agenda-card"><div class="today-agenda-card-head"><span class="today-agenda-card-title">&#128221; Day Tile Text (Both Views)</span><span class="today-agenda-card-count">Overview</span></div><div class="today-agenda-notes-card"><div style="display:flex;gap:6px;align-items:center;"><strong style="font-size:.8rem;">&#128197; Main View Day Tile Text</strong><span class="pj-badge accent">Main Calendar</span></div><div class="today-agenda-view-headline">${td.dayTitle ? escapeHtml(td.dayTitle) : '<span class="today-agenda-view-empty">(No headline or holiday set for today)</span>'}</div><div class="today-agenda-view-text">${(td.notes || td.dayNotes) ? escapeHtml(td.notes || td.dayNotes) : '<span class="today-agenda-view-empty">(No notes recorded for today)</span>'}</div></div><div class="today-agenda-notes-card" style="margin-bottom:0;"><div style="display:flex;gap:6px;align-items:center;"><strong style="font-size:.8rem;">&#128101; Text View Day Tile Text</strong><span class="pj-badge purple">People &amp; Text Calendar</span></div>${textCal.length ? `<div class="today-agenda-textcal-list">${textCal.map((txt, i) => `<div class="today-agenda-textcal-item"><span class="today-agenda-textcal-num">${i + 1}</span><span>${escapeHtml(txt)}</span></div>`).join('')}</div>` : '<div class="today-agenda-view-empty">(No day text entries on today\'s text tile)</div>'}<div class="today-agenda-view-text">${pjNotes ? escapeHtml(pjNotes) : '<span class="today-agenda-view-empty">(No people journal notes for today)</span>'}</div></div></div>
  </div></div>`;
  body.querySelectorAll('.agenda-task-chk').forEach((c) => c.addEventListener('change', () => { const d = structuredClone(getData(today)), t = d?.tasks?.find((x) => x.id === c.dataset.taskId); if (!t) return; t.status = c.checked ? 'done' : 'todo'; t.updatedAt = Date.now(); saveData(today, d); renderCalendar(); updateSingleCell(today, { pop: true }); if (state.selectedDateStr === today) updateDetailPanel(d, today); openTodayAgendaModal(); }));
  body.querySelectorAll('.agenda-learning-done-btn').forEach((b) => b.addEventListener('click', () => { markLearningDone(b.dataset.lid, b.dataset.src || today); openTodayAgendaModal(); }));
  body.querySelectorAll('.agenda-fu-done-btn').forEach((b) => b.addEventListener('click', () => { if (b.dataset.fuSrc === 'profile' && b.dataset.fuPid) { pjProfile(b.dataset.fuPid).nextActionStatus = 'done'; persistMeta(); regCache = null; renderCalendar(); } else if (b.dataset.fuSrc === 'encounter') markFuDone(b.dataset.fuPid, b.dataset.fuEnc, b.dataset.fuDate || today); openTodayAgendaModal(); }));
  body.querySelectorAll('.agenda-habit-chk').forEach((c) => c.addEventListener('change', () => { setHabitCompletion(today, c.dataset.habit, c.checked); renderHabits(); renderCalendar(); updateSingleCell(today, { pop: true }); openTodayAgendaModal(); }));
  ModalStack.open('todayAgendaModalOverlay', () => ModalStack.close('todayAgendaModalOverlay'));
}

// ============================================================================
// INIT ALL LAZY MODULES ONCE
// ============================================================================
let lazyInitialized = false;
export function initLazy() {
  if (lazyInitialized) return api;
  lazyInitialized = true;

  // Bind Cloud Sync modal + Time Machine + Agenda + Panchanga + Habit Manage
  bindOverlay('cloudSyncModalOverlay', () => document.getElementById('cloudSyncModalOverlay')?.classList.remove('active', 'visible'), 'btnCloudSyncClose');
  document.getElementById('btnAccountSettingsOpen')?.addEventListener('click', () => { document.getElementById('cloudSyncModalOverlay')?.classList.remove('active', 'visible'); openAccountModal(false); });
  document.getElementById('btnForceSync')?.addEventListener('click', async (e) => { const b = e.currentTarget, t = b.textContent; b.disabled = true; b.textContent = 'Syncing...'; try { await pollCheckRemote(true); if (hasPendingLocalEdits) await pushToCloud(); setSyncStatus('connected', 'Sync Complete', 'Local and cloud synchronized'); } catch (err) { setSyncStatus('error', 'Sync Failed', err?.message || String(err)); } finally { b.disabled = false; b.textContent = t; } });
  document.getElementById('btnForcePull')?.addEventListener('click', async (e) => { const b = e.currentTarget, t = b.textContent; b.disabled = true; b.textContent = 'Pulling...'; try { await pollCheckRemote(true); setSyncStatus('connected', 'Pull Complete', 'Latest cloud data loaded'); } catch (err) { setSyncStatus('error', 'Pull Failed', err?.message || String(err)); } finally { b.disabled = false; b.textContent = t; } });
  bindOverlay('timeMachineOverlay', closeTimeMachineModal, 'btnTimeMachineClose', 'btnTimeMachineFooterClose');
  document.getElementById('btnTakeManualSnapshot')?.addEventListener('click', createManualSnapshot);
  (globalThis.requestIdleCallback || ((fn) => setTimeout(fn, 4000)))(captureDailyAutoSnapshot);

  bindOverlay('todayAgendaModalOverlay', () => ModalStack.close('todayAgendaModalOverlay'), 'todayAgendaClose', 'btnAgendaDone');
  bindOverlay('panchangaModalOverlay', () => ModalStack.close('panchangaModalOverlay'), 'panchangaModalClose', 'btnPanchangaModalDone');
  bindOverlay('habitManageOverlay', closeHabitManageModal, 'btnHabitManageClose');
  document.getElementById('btnHabitSaveInModal')?.addEventListener('click', () => {
    if (!curManName && !curManId) return;
    const newN = document.getElementById('habitManageName')?.value?.trim() || ''; if (!newN) return alert('Habit name cannot be empty.');
    const hs = loadHabits(), h = hs.find((x) => (curManId && x.id === curManId) || x.name === curManName) || hs.find((x) => x.name.toLowerCase() === String(curManName || '').toLowerCase());
    if (!h) return closeHabitManageModal();
    const tid = curManName || h.name; if (newN.toLowerCase() !== tid.toLowerCase() && hs.some((x) => x.name.toLowerCase() === newN.toLowerCase())) return alert('A habit with that name already exists.');
    const oldN = h.name; h.name = newN; h.frequency = document.getElementById('habitManageFreq')?.value || 'daily';
    h.intervalDays = h.frequency === 'custom' ? Math.max(1, parseInt(document.getElementById('habitManageInterval')?.value || '1', 10) || 1) : (FREQ_INT[h.frequency] || 1);
    h.streakAdjustment = parseInt(document.getElementById('habitManageStreakAdj')?.value || '0', 10) || 0;
    h.streakFrozen = h.frozen = !!document.getElementById('habitManageFreeze')?.checked;
    h.formationTarget = Math.max(1, parseInt(document.getElementById('habitManageTarget')?.value || '21', 10) || 21);
    if (newN !== oldN) {
      iterateDateKeys((ds, k) => { if (appStorage.getItem(k)?.includes(oldN)) { const d = structuredClone(getData(ds)); if (d?.habits?.includes(oldN)) { d.habits = d.habits.map((x) => x === oldN ? newN : x); saveData(ds, d); } } });
      if (state.selectedHabit === oldN) state.selectedHabit = newN;
    }
    saveHabitsToStorage(hs); closeHabitManageModal(); renderHabits(); showToast(`Saved changes for "${newN}"`);
  });
  document.getElementById('btnHabitDeleteInModal')?.addEventListener('click', () => {
    if ((!curManName && !curManId) || !confirm(`Delete habit "${curManName || 'this habit'}"?`)) return;
    saveHabitsToStorage(loadHabits().filter((x) => curManId ? x.id !== curManId : x.name !== curManName));
    if (state.selectedHabit === curManName) state.selectedHabit = null; closeHabitManageModal(); renderHabits(); showToast('Habit deleted');
  });

  // Eisenhower wiring
  const eOv = document.getElementById('eisenOverlay'), eModal = document.getElementById('eisenModal'), eHdr = document.getElementById('eisenHeader');
  bindOverlay('eisenOverlay', () => ModalStack.close('eisenOverlay'), 'eisenClose');
  document.getElementById('eisenBack')?.addEventListener('click', () => { clearTimeout(eisenSortTimeout); eisenTagEditingIds.clear(); eisenView = 'main'; renderEisen(); });
  document.getElementById('eisenCopyPng')?.addEventListener('click', async () => {
    if (!eisenDateStr || !eModal) return; const btn = document.getElementById('eisenCopyPng'), old = btn?.textContent || ''; if (btn) { btn.textContent = '\u2026'; btn.disabled = true; }
    try { await exportElementPng(eModal, `eisenhower-matrix-${eisenDateStr}.png`, { scale: 3, width: 1440, clonePrepare(c) { c.removeAttribute('id'); c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id')); Object.assign(c.style, { position: 'static', width: '100%', height: 'auto', maxHeight: 'none', overflow: 'visible', boxShadow: 'none', borderRadius: '0' }); c.querySelectorAll('.eisen-quadrant-body,.eisen-source-list').forEach((x) => Object.assign(x.style, { overflow: 'visible', maxHeight: 'none', height: 'auto' })); c.querySelectorAll('.eisen-quadrant').forEach((x) => { x.style.minHeight = '160px'; }); c.querySelectorAll('.chip-remove,.chip-tag-btn,.chip-select-box,.chip-done-box,.eisen-expand-btn,.eisen-copy-png,.eisen-close,.eisen-selection-bar,.eisen-item-popup-overlay,.eisen-filter-menu,.eisen-presets-menu').forEach((x) => { x.style.display = 'none'; }); c.querySelectorAll('.eisen-quadrant-label').forEach((x) => { x.style.cursor = 'default'; }); c.querySelectorAll('.chip-title-input').forEach((x) => Object.assign(x.style, { overflow: 'hidden', resize: 'none', cursor: 'default' })); } }); }
    catch { alert('Failed to export the matrix image.'); } finally { if (btn) { btn.textContent = old; btn.disabled = false; } }
  });
  document.getElementById('eisenItemPopupClose')?.addEventListener('click', () => document.getElementById('eisenItemPopupOverlay')?.classList.remove('active'));
  document.getElementById('eisenItemPopupOverlay')?.addEventListener('click', (e) => { if (e.target.id === 'eisenItemPopupOverlay') e.currentTarget.classList.remove('active'); });
  document.getElementById('eisenItemPopupBody')?.addEventListener('click', (e) => { const cp = e.target.closest('[data-copy-path]'); if (cp) copyToClipboard(cp.dataset.copyPath || ''); });
  if (eHdr && eModal) eHdr.addEventListener('mousedown', (e) => { if (e.target.closest('button,select,input,textarea,.eisen-filters,.eisen-filter-menu,.eisen-filter-group,.eisen-presets-menu')) return; const r = eModal.getBoundingClientRect(); eModal.style.transform = 'none'; eModal.style.left = `${r.left}px`; eModal.style.top = `${r.top}px`; const sx = e.clientX, sy = e.clientY, sl = r.left, st = r.top; const mm = (ev) => { eModal.style.left = `${Math.max(-eModal.offsetWidth + 100, Math.min(innerWidth - 100, sl + ev.clientX - sx))}px`; eModal.style.top = `${Math.max(0, Math.min(innerHeight - 40, st + ev.clientY - sy))}px`; }; const mu = () => { document.removeEventListener('mousemove', mm); document.removeEventListener('mouseup', mu); }; e.preventDefault(); document.addEventListener('mousemove', mm); document.addEventListener('mouseup', mu); });
  document.getElementById('eisenInboxBar')?.addEventListener('click', (e) => {
    const qb = e.target.closest('[data-inbox-quad]');
    if (qb) {
      e.stopPropagation(); const qk = qb.dataset.inboxQuad, ids = Array.from(state.selectedEisenSourceIds); if (!ids.length || !eisenDateStr) return; pushUndo(`Move to ${qk}`);
      const d = getEisenData(eisenDateStr), q = d.quadrants[qk], byId = new Map(getEisenSrcItems(eisenDateStr).map((x) => [x.id, x])), nSub = eisenSubFilter.size === 1 ? ([...eisenSubFilter][0] === 'none' ? null : +[...eisenSubFilter][0]) : null, nTag = eisenTagFilter.size === 1 ? [...eisenTagFilter][0] : 'nothing';
      ids.forEach((id) => { const it = byId.get(id); if (!it) return; const ex = q.items.find((x) => x.id === id); if (ex) { ex.sub = nSub; ex.tag = nTag; } else q.items.push({ id: it.id, kind: it.kind, sourceId: it.sourceId, title: firstLineOf(it.title).slice(0, 90) || '(untitled task)', detail: it.detail || '', type: null, tag: nTag, sub: nSub }); });
      saveEisenData(eisenDateStr, d); state.selectedEisenSourceIds.clear(); renderEisen(); return emit('cell:update', { dateStr: eisenDateStr });
    }
    if (e.target.closest('[data-inbox-clear]')) { state.selectedEisenSourceIds.clear(); renderEisen(); }
  });
  const selBar = document.getElementById('eisenSelectionBar');
  selBar?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-esel]'); if (!btn) return; const act = btn.dataset.esel;
    if (act === 'select-all') { const ch = document.querySelectorAll('.eisen-chip:not(.chip-done) .chip-select-box[data-select-chip-id]'), allS = ch.length && state.selectedEisenIds.size >= ch.length; state.selectedEisenIds.clear(); if (!allS) ch.forEach((s) => state.selectedEisenIds.add(`${s.dataset.selectChipId}|${s.dataset.selectChipQuad}`)); return renderEisen(); }
    if (act === 'clear') return clearAllEisenSelections();
    if (act === 'move-date') { const tot = state.selectedEisenIds.size + state.selectedEisenSourceIds.size; if (!tot) return showToast('\u26a0\ufe0f No items selected to move'); const bd = eisenDateStr || state.selectedDateStr || getTodayStr(), inE = document.getElementById('eisenMoveDateInput'), sum = document.getElementById('eisenMoveSummary'); if (inE) inE.value = addDaysToDateStr(bd, 1); if (sum) sum.textContent = `Moving ${tot} item${tot === 1 ? '' : 's'} from ${getShortDate(bd)}`; ModalStack.open('eisenMoveDateOverlay', () => ModalStack.close('eisenMoveDateOverlay')); return setTimeout(() => inE?.focus(), 50); }
    if (!eisenDateStr) return; const ent = Array.from(state.selectedEisenIds).map((k) => { const i = k.lastIndexOf('|'); return { id: k.slice(0, i), qk: k.slice(i + 1) }; });
    if (act === 'remove') { if (!confirm(`Remove ${ent.length} item(s) from the matrix?`)) return; pushUndo('Remove from matrix'); const d = getEisenData(eisenDateStr); ent.forEach(({ id, qk }) => { if (d.quadrants[qk]) d.quadrants[qk].items = d.quadrants[qk].items.filter((it) => it.id !== id); }); saveEisenData(eisenDateStr, d); state.selectedEisenIds.clear(); renderEisen(); emit('cell:update', { dateStr: eisenDateStr }); }
    else if (act === 'done' || act === 'todo') { const wd = act === 'done'; pushUndo(wd ? 'Batch done' : 'Batch todo'); const d = getEisenData(eisenDateStr), day = structuredClone(getData(eisenDateStr)); ent.forEach(({ id, qk }) => { const it = d.quadrants[qk]?.items.find((x) => x.id === id), t = it && day?.tasks?.find((x) => x.id === it.sourceId); if (t) t.status = wd ? 'done' : 'todo'; }); if (day) saveData(eisenDateStr, day); state.selectedEisenIds.clear(); state.currentDataCache = null; renderEisen(); emit('data:mutated', { source: 'eisen', dates: [eisenDateStr] }); emit('cell:update', { dateStr: eisenDateStr }); }
  });
  selBar?.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-esel-select]'); if (!sel?.value || !eisenDateStr) return; const kind = sel.dataset.eselSelect, val = sel.value;
    const ent = Array.from(state.selectedEisenIds).map((k) => { const i = k.lastIndexOf('|'); return { id: k.slice(0, i), qk: k.slice(i + 1) }; }); pushUndo(`Batch ${kind}`);
    const d = getEisenData(eisenDateStr);
    if (kind === 'tag' || kind === 'sub') { const nv = kind === 'sub' ? (val === 'none' ? null : +val) : val; ent.forEach(({ id, qk }) => { const it = d.quadrants[qk]?.items.find((x) => x.id === id); if (it) it[kind] = nv; }); }
    else if (kind === 'quad' && QUADRANT_KEYS.includes(val)) { ent.forEach(({ id, qk }) => { if (qk === val) return; const sq = d.quadrants[qk], it = sq?.items.find((x) => x.id === id); if (it) { sq.items = sq.items.filter((x) => x.id !== id); if (!d.quadrants[val].items.some((x) => x.id === id)) d.quadrants[val].items.push({ ...it }); } }); state.selectedEisenIds.clear(); }
    saveEisenData(eisenDateStr, d); renderEisen(); emit('cell:update', { dateStr: eisenDateStr });
  });
  const tm = document.getElementById('eisenTagFilterMenu'), sm = document.getElementById('eisenSubFilterMenu'), pm = document.getElementById('eisenPresetsMenu');
  document.getElementById('eisenTagFilterBtn')?.addEventListener('click', (e) => { e.stopPropagation(); tm.hidden = !tm.hidden; if (sm) sm.hidden = true; if (pm) pm.hidden = true; });
  document.getElementById('eisenSubFilterBtn')?.addEventListener('click', (e) => { e.stopPropagation(); sm.hidden = !sm.hidden; if (tm) tm.hidden = true; if (pm) pm.hidden = true; });
  [[tm, eisenTagFilter], [sm, eisenSubFilter]].forEach(([m, s]) => m?.addEventListener('change', (e) => { const cb = e.target.closest('input[data-filter-value]'); if (!cb) return; if (cb.dataset.filterValue === '__all__') { if (cb.checked) s.clear(); } else if (cb.checked) s.add(cb.dataset.filterValue); else s.delete(cb.dataset.filterValue); renderEisen(); }));
  document.getElementById('eisenCompletedToggle')?.addEventListener('click', (e) => { e.stopPropagation(); eisenShowCompleted = !eisenShowCompleted; renderEisen(); });
  document.getElementById('eisenJustStartToggle')?.addEventListener('click', (e) => { e.stopPropagation(); flushJustStart(); eisenJustStartMode = !eisenJustStartMode; renderEisen(); });
  document.getElementById('eisenFilterClear')?.addEventListener('click', (e) => { e.stopPropagation(); flushJustStart(); eisenTagFilter.clear(); eisenSubFilter.clear(); eisenShowCompleted = false; eisenJustStartMode = false; activeEisenPresetId = null; renderEisen(); });
  const renderPresetMenu = () => {
    const l = document.getElementById('eisenPresetList'); if (!l) return;
    l.innerHTML = getPresets().map((p) => { const act = p.id === activeEisenPresetId, def = !!p.isDefault, desc = [p.tags?.length ? p.tags.map((t) => TAG_META[t]?.label || t).join(', ') : 'All tags', p.statuses?.length ? p.statuses.map((s) => s === 'none' ? 'Unassigned' : (DEFAULT_SUB_LABELS[+s] || s)).join(', ') : 'All statuses', p.completed ? '\u2713 Completed' : '', p.justStart ? '\u26a1 Just Start' : ''].filter(Boolean).join(' \u00b7 '); return `<div class="eisen-preset-item ${act ? 'active' : ''}" data-preset-id="${p.id}" draggable="true"><span class="eisen-preset-drag-handle">&#8942;&#8942;</span><div class="eisen-preset-left"><span class="eisen-preset-radio">${act ? '\u25cf' : '\u25cb'}</span><div class="eisen-preset-text"><span class="eisen-preset-name">${escapeHtml(p.name)}</span><span class="eisen-preset-desc">${escapeHtml(desc)}</span></div></div><div class="eisen-preset-badges">${def ? '<span class="eisen-preset-default-badge">Default</span>' : ''}<button type="button" class="eisen-preset-star-btn ${def ? 'is-default' : ''}" data-star-id="${p.id}">${def ? '\u2605' : '\u2606'}</button><button type="button" class="eisen-preset-del-btn" data-del-id="${p.id}">&#10005;</button></div></div>`; }).join('');
  };
  document.getElementById('btnPresetCycle')?.addEventListener('click', (e) => { e.stopPropagation(); flushJustStart(); const ps = getPresets(); if (ps.length) { const p = ps[(ps.findIndex((x) => x.id === activeEisenPresetId) + 1) % ps.length]; activeEisenPresetId = p.id; eisenTagFilter = new Set(p.tags || []); eisenSubFilter = new Set(p.statuses || []); eisenShowCompleted = !!p.completed; eisenJustStartMode = !!p.justStart; renderEisen(); } });
  document.getElementById('eisenDefaultsToggle')?.addEventListener('click', (e) => { e.stopPropagation(); flushJustStart(); pm.hidden = !pm.hidden; if (!pm.hidden) { renderPresetMenu(); document.getElementById('eisenPresetSaveForm').style.display = 'none'; document.getElementById('btnPresetSaveTrigger').style.display = 'block'; } });
  document.getElementById('btnPresetSaveTrigger')?.addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.style.display = 'none'; document.getElementById('eisenPresetSaveForm').style.display = 'flex'; const ni = document.getElementById('eisenPresetNameInput'); if (ni) { ni.value = ''; ni.focus(); } const dc = document.getElementById('eisenPresetMakeDefault'); if (dc) dc.checked = false; });
  document.getElementById('btnPresetSaveCancel')?.addEventListener('click', (e) => { e.stopPropagation(); document.getElementById('eisenPresetSaveForm').style.display = 'none'; document.getElementById('btnPresetSaveTrigger').style.display = 'block'; });
  document.getElementById('btnPresetSaveSubmit')?.addEventListener('click', (e) => { e.stopPropagation(); const name = document.getElementById('eisenPresetNameInput')?.value?.trim(); if (!name) return alert('Please enter a preset name'); const isDef = !!document.getElementById('eisenPresetMakeDefault')?.checked, ps = getPresets(); if (isDef) ps.forEach((p) => { p.isDefault = false; }); const np = { id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, name, tags: Array.from(eisenTagFilter), statuses: Array.from(eisenSubFilter), completed: eisenShowCompleted, justStart: eisenJustStartMode, isDefault: isDef, isBuiltin: false }; ps.push(np); savePresets(ps); activeEisenPresetId = np.id; document.getElementById('eisenPresetSaveForm').style.display = 'none'; document.getElementById('btnPresetSaveTrigger').style.display = 'block'; pm.hidden = true; renderEisen(); showToast(`\u2728 Preset "${name}" saved`); });
  document.getElementById('eisenPresetList')?.addEventListener('click', (e) => {
    e.stopPropagation(); const st = e.target.closest('[data-star-id]'); if (st) { const ps = getPresets(); ps.forEach((p) => { p.isDefault = p.id === st.dataset.starId; }); savePresets(ps); return renderPresetMenu(); }
    const dl = e.target.closest('[data-del-id]'); if (dl && confirm('Delete this preset?')) { let ps = getPresets().filter((p) => p.id !== dl.dataset.delId); if (!ps.length) ps = structuredClone(DEFAULT_BUILTIN_PRESETS.slice(1, 2)).map((p) => ({ ...p, isDefault: true })); if (!ps.some((p) => p.isDefault)) ps[0].isDefault = true; savePresets(ps); return renderPresetMenu(); }
    const pi = e.target.closest('[data-preset-id]'); if (pi) { const p = getPresets().find((x) => x.id === pi.dataset.presetId); if (p) { activeEisenPresetId = p.id; eisenTagFilter = new Set(p.tags || []); eisenSubFilter = new Set(p.statuses || []); eisenShowCompleted = !!p.completed; eisenJustStartMode = !!p.justStart; pm.hidden = true; renderEisen(); } }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.eisen-filter-group') && !e.target.closest('.eisen-presets-container')) { if (tm) tm.hidden = true; if (sm) sm.hidden = true; if (pm) pm.hidden = true; } });
  bindOverlay('eisenMoveDateOverlay', () => ModalStack.close('eisenMoveDateOverlay'), 'btnEisenMoveCancel', 'btnEisenMoveCancelTop');
  document.getElementById('eisenMoveDateOverlay')?.addEventListener('click', (e) => { const pb = e.target.closest('[data-move-preset]'); if (pb) { const base = eisenDateStr || state.selectedDateStr || getTodayStr(), m = { today: getTodayStr(), tomorrow: addDaysToDateStr(base, 1), '+2d': addDaysToDateStr(base, 2), '+7d': addDaysToDateStr(base, 7) }; const inp = document.getElementById('eisenMoveDateInput'); if (inp && m[pb.dataset.movePreset]) inp.value = m[pb.dataset.movePreset]; } });
  document.getElementById('btnEisenMoveConfirm')?.addEventListener('click', () => {
    const tgt = document.getElementById('eisenMoveDateInput')?.value?.trim(), keepQ = document.getElementById('eisenMoveKeepQuadrant')?.checked ?? true;
    if (!tgt || !/^\d{4}-\d{2}-\d{2}$/.test(tgt)) return alert('Please select a valid date in YYYY-MM-DD format.');
    if (tgt === eisenDateStr) return alert(`Items are already scheduled for ${getShortDate(tgt)}.`);
    pushUndo(`Move items to ${getShortDate(tgt)}`);
    const fd = eisenDateStr, srcE = getEisenData(fd), dstE = keepQ ? getEisenData(tgt) : null, fD = structuredClone(getData(fd) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] }), tD = structuredClone(getData(tgt) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] });
    fD.tasks ||= []; tD.tasks ||= []; const seenT = new Set(); let moved = 0;
    const mvRec = (it, qk) => { if (it.kind !== 'task') return; const rid = it.sourceId || it.id.replace(/^task_/, ''); if (!seenT.has(rid)) { seenT.add(rid); const idx = fD.tasks.findIndex((t) => t.id === rid || t.id === it.id); const tsk = idx !== -1 ? fD.tasks.splice(idx, 1)[0] : findTaskByIdGlobal(rid)?.task; if (tsk) { const cl = { ...tsk, dateStr: tgt, updatedAt: Date.now(), movedAt: Date.now() }; recordTaskLocation(cl.id, tgt, Date.now()); tD.tasks = [...tD.tasks.filter((t) => t.id !== cl.id), cl]; moved++; } } if (keepQ && dstE?.quadrants[qk]) dstE.quadrants[qk].items = [...dstE.quadrants[qk].items.filter((x) => x.id !== it.id), { ...it }]; };
    Array.from(state.selectedEisenIds).forEach((k) => { const i = k.lastIndexOf('|'), id = k.slice(0, i), qk = k.slice(i + 1), q = srcE.quadrants[qk], it = q?.items.find((x) => x.id === id); if (it) { mvRec(it, qk); q.items = q.items.filter((x) => x.id !== id); } });
    const srcM = new Map(getEisenSrcItems(fd).map((x) => [x.id, x])); Array.from(state.selectedEisenSourceIds).forEach((id) => { const it = srcM.get(id); if (it) mvRec(it, null); });
    saveData(fd, fD); saveData(tgt, tD); saveEisenData(fd, srcE); if (keepQ && dstE) saveEisenData(tgt, dstE);
    clearAllEisenSelections(); eisenDayCache = undefined; state.currentDataCache = null; seenT.forEach((id) => pruneEisenItemGlobal('task', id, tgt));
    ModalStack.close('eisenMoveDateOverlay'); renderEisen(); emit('data:mutated', { source: 'eisen', dates: [fd, tgt] }); emit('cell:update', { dateStr: fd, pop: true }); emit('cell:update', { dateStr: tgt, pop: true }); showToast(`\ud83d\udcc5 Moved ${moved} item(s) to ${getShortDate(tgt)}`);
  });
  ['eisen:render', 'data:mutated', 'sync:applied', 'undo:restored'].forEach((ev) => on(ev, () => { if (document.getElementById('eisenOverlay')?.classList.contains('active')) renderEisen(); }));

  // Week Timeblocks wiring
  const wtb = document.getElementById('weekTimeblocksOverlay');
  wtb?.addEventListener('click', (e) => {
    if (e.target === wtb || e.target.closest('#btnWtbClose,#btnWtbFooterClose')) return ModalStack.close('weekTimeblocksOverlay');
    if (e.target.closest('#btnWtbPrevWeek') || e.target.closest('#btnWtbNextWeek')) {
      const d = e.target.closest('#btnWtbNextWeek') ? 1 : -1; let [y, m] = curWtbWid.split('-').map(Number); if (isNaN(y) || isNaN(m)) return;
      const ws = computeWeeksForMonth(y, m), i = ws.findIndex((w) => w.id === curWtbWid);
      let tid = null; if (d > 0) tid = (i >= 0 && i < ws.length - 1) ? ws[i + 1].id : (() => { if (++m > 12) { m = 1; y++; } return computeWeeksForMonth(y, m)[0]?.id; })(); else tid = i > 0 ? ws[i - 1].id : (() => { if (--m < 1) { m = 12; y--; } return computeWeeksForMonth(y, m).at(-1)?.id; })();
      if (tid) renderWeekTimeblocksModal(tid); return;
    }
    if (e.target.closest('#btnWtbCurrentWeek')) { const ts = getTodayStr(), [y, m] = ts.split('-').map(Number), f = computeWeeksForMonth(y, m).find((w) => w.dates.includes(ts)); if (f) renderWeekTimeblocksModal(f.id); return; }
    if (e.target.closest('#btnWtbToggleActiveOnly')) { isWtbActiveOnly = !isWtbActiveOnly; document.getElementById('btnWtbToggleActiveOnly')?.classList.toggle('active', isWtbActiveOnly); document.getElementById('wtbGrid')?.classList.toggle('wtb-hide-empty', isWtbActiveOnly); return; }
    if (e.target.closest('.wtb-tb-badge')) return e.stopPropagation();
    const chip = e.target.closest('.wtb-task-chip');
    if (chip && !wtbDrag) {
      ModalStack.close('weekTimeblocksOverlay'); document.getElementById('tasksSection')?.classList.remove('collapsed');
      if (chip.dataset.date) { emit('calendar:select-date', { dateStr: chip.dataset.date }); setTimeout(() => { const it = document.querySelector(`#taskList .task-item[data-id="${chip.dataset.taskId}"]`); if (it) { it.scrollIntoView({ behavior: 'smooth', block: 'center' }); it.querySelector('.task-text')?.focus(); } }, 120); }
      else if (chip.dataset.week) emit('calendar:select-week', { weekId: chip.dataset.week });
      return;
    }
    const dh = e.target.closest('.wtb-day-header');
    if (dh) { ModalStack.close('weekTimeblocksOverlay'); if (dh.dataset.date) emit('calendar:select-date', { dateStr: dh.dataset.date }); else if (dh.dataset.week) emit('calendar:select-week', { weekId: dh.dataset.week }); }
  });
  wtb?.addEventListener('dragstart', (e) => {
    const b = e.target.closest('.wtb-tb-badge');
    if (b && (b.dataset.date || b.dataset.week)) { const ids = (b.dataset.taskIds || '').split(',').filter(Boolean); if (!ids.length) return e.preventDefault(); wtbDrag = { isBatch: true, taskIds: ids, fromDate: b.dataset.date || null, fromWeek: b.dataset.week || null, fromBlockId: b.dataset.blockId || 'unscheduled' }; try { e.dataTransfer.setData('application/json', JSON.stringify(wtbDrag)); e.dataTransfer.effectAllowed = 'move'; } catch {} b.classList.add('wtb-badge-dragging'); b.closest('.wtb-timeblock-tile')?.classList.add('wtb-tile-source-dragging'); return; }
    const ch = e.target.closest('.wtb-task-chip'); if (ch?.dataset.taskId) { wtbDrag = { isBatch: false, taskId: ch.dataset.taskId, fromDate: ch.dataset.date || null, fromWeek: ch.dataset.week || null, fromBlockId: ch.dataset.blockId || 'unscheduled' }; try { e.dataTransfer.setData('application/json', JSON.stringify(wtbDrag)); e.dataTransfer.effectAllowed = 'move'; } catch {} ch.classList.add('wtb-chip-dragging'); }
  });
  wtb?.addEventListener('dragend', () => { wtb.querySelectorAll('.wtb-badge-dragging,.wtb-chip-dragging,.wtb-tile-source-dragging,.wtb-tile-dragover').forEach((n) => n.classList.remove('wtb-badge-dragging', 'wtb-chip-dragging', 'wtb-tile-source-dragging', 'wtb-tile-dragover')); wtbDrag = null; });
  wtb?.addEventListener('dragover', (e) => { const tile = e.target.closest('.wtb-timeblock-tile'); if (tile || e.target.closest('.wtb-day-col')) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; wtb.querySelectorAll('.wtb-tile-dragover').forEach((n) => { if (n !== tile) n.classList.remove('wtb-tile-dragover'); }); tile?.classList.add('wtb-tile-dragover'); } });
  wtb?.addEventListener('drop', (e) => {
    wtb.querySelectorAll('.wtb-tile-dragover,.wtb-tile-source-dragging').forEach((n) => n.classList.remove('wtb-tile-dragover', 'wtb-tile-source-dragging'));
    const tile = e.target.closest('.wtb-timeblock-tile'), col = e.target.closest('.wtb-day-col'), td = tile?.dataset.date || col?.dataset.date || null, tw = tile?.dataset.week || col?.dataset.week || null;
    if (!td && !tw) return; e.preventDefault(); let p = wtbDrag; if (!p) try { p = JSON.parse(e.dataTransfer.getData('application/json')); } catch {} wtbDrag = null; if (!p) return;
    const tb = tile?.dataset.blockId || p.fromBlockId || 'unscheduled', afterWtb = (dates, wks) => { if (state.selectedDateStr && dates.includes(state.selectedDateStr)) { const cur = getData(state.selectedDateStr) || { tasks: [], notes: '' }; state.currentDataCache = structuredClone(cur); renderTaskList(cur.tasks); } else if (state.selectedWeekId && wks.includes(state.selectedWeekId)) emit('week:update', { weekId: state.selectedWeekId }); dates.forEach((ds) => ds && emit('cell:update', { dateStr: ds, pop: true })); if (curWtbWid) renderWeekTimeblocksModal(curWtbWid); showSaved(); scheduleCloudPush(100); emit('data:mutated', { source: 'wtb', dates }); };
    if (p.isBatch && p.taskIds?.length) {
      if ((p.fromDate && td === p.fromDate && p.fromBlockId === tb) || (p.fromWeek && tw === p.fromWeek)) return;
      flushDebounced(); const idS = new Set(p.taskIds), fD = structuredClone(p.fromDate ? getData(p.fromDate) : getWeekData(p.fromWeek)), mv = fD?.tasks?.filter((t) => t && idS.has(t.id)) || []; if (!mv.length) return;
      let tD = td ? (p.fromDate === td ? fD : structuredClone(getData(td) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] })) : (p.fromWeek === tw ? fD : structuredClone(getWeekData(tw) || { tasks: [], notes: '' }));
      pushUndo(`Move ${mv.length} task${mv.length === 1 ? '' : 's'}`); const now = Date.now(); fD.tasks = fD.tasks.filter((t) => !idS.has(t.id));
      mv.forEach((t) => { if (td) { t.text = applyTaskTimeblock(t.text, tb); t.dateStr = td; recordTaskLocation(t.id, td, now); } else { t.text = applyTaskTimeblock(t.text, 'unscheduled'); delete t.dateStr; } t.updatedAt = now; t.movedAt = now; });
      tD.tasks = [...(tD.tasks || []).filter((t) => !idS.has(t.id)), ...mv];
      if (p.fromDate) { saveData(p.fromDate, fD); setLocalKeyTimestamp(KEYS.STORAGE_PREFIX + p.fromDate, now); } else if (p.fromWeek) { saveWeekData(p.fromWeek, fD); setLocalKeyTimestamp(KEYS.WEEK_PREFIX + p.fromWeek, now); }
      if (td && td !== p.fromDate) { saveData(td, tD); setLocalKeyTimestamp(KEYS.STORAGE_PREFIX + td, now); iterateDateKeys((ds) => { if (ds === p.fromDate || ds === td) return; const od = structuredClone(getData(ds)); if (od?.tasks?.some((x) => idS.has(x.id))) { od.tasks = od.tasks.filter((x) => !idS.has(x.id)); if (!isDayEmpty(od)) saveData(ds, od); else deleteData(ds); } }); } else if (tw && tw !== p.fromWeek) { saveWeekData(tw, tD); setLocalKeyTimestamp(KEYS.WEEK_PREFIX + tw, now); }
      afterWtb([p.fromDate, td].filter(Boolean), [p.fromWeek, tw].filter(Boolean));
    } else if (p.taskId && p.fromDate) {
      flushDebounced(); const fD = structuredClone(getData(p.fromDate)); if (!Array.isArray(fD?.tasks)) return; const tD = p.fromDate === td ? fD : structuredClone(getData(td) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] }); tD.tasks ||= [];
      const i = fD.tasks.findIndex((t) => t.id === p.taskId); if (i === -1) return; pushUndo('Move task timeblock'); const [tsk] = fD.tasks.splice(i, 1), now = Date.now(), ch = e.target.closest('.wtb-task-chip');
      tsk.text = applyTaskTimeblock(tsk.text, tb); tsk.dateStr = td; tsk.updatedAt = tsk.movedAt = now; recordTaskLocation(p.taskId, td, now);
      tD.tasks = tD.tasks.filter((t) => t.id !== p.taskId); if (ch?.dataset.taskId && ch.dataset.taskId !== p.taskId) { const ti = tD.tasks.findIndex((t) => t.id === ch.dataset.taskId); if (ti !== -1) tD.tasks.splice((e.offsetY < ch.offsetHeight / 2) ? ti : ti + 1, 0, tsk); else tD.tasks.push(tsk); } else tD.tasks.push(tsk);
      saveData(p.fromDate, fD); setLocalKeyTimestamp(KEYS.STORAGE_PREFIX + p.fromDate, now); if (p.fromDate !== td) { saveData(td, tD); setLocalKeyTimestamp(KEYS.STORAGE_PREFIX + td, now); iterateDateKeys((ds) => { if (ds === p.fromDate || ds === td) return; const od = structuredClone(getData(ds)); if (od?.tasks?.some((x) => x.id === p.taskId)) { od.tasks = od.tasks.filter((x) => x.id !== p.taskId); if (!isDayEmpty(od)) saveData(ds, od); else deleteData(ds); } }); }
      afterWtb([p.fromDate, td], []);
    }
  });

  // PERT wiring
  const tBody = document.getElementById('pertTableBody'), scEl = document.getElementById('pertNetworkScroll'), stEl = document.getElementById('pertStartTime'), ptEl = document.getElementById('pertTasksList');
  let tTimer = null, tkTimer = null, pDrag = null;
  document.getElementById('pertAddBtn')?.addEventListener('click', () => { if (!pertDate) return; pertActs.push({ id: `pa${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, activityText: '', preds: [], startTime: '', o: 1, m: 2, p: 3 }); renderPertAll(); tBody?.querySelector(`.pert-act-input[data-id="${pertActs.at(-1).id}"]`)?.focus(); });
  document.getElementById('pertExampleBtn')?.addEventListener('click', () => { if (!pertDate || (pertActs.length && !confirm('Replace the current PERT network with an example?'))) return; pertActs = [['Design', 1, 2, 3], ['Develop', 3, 5, 8], ['Test', 2, 3, 5], ['Deploy', 0.5, 1, 2]].map(([tx, o, m, p], i) => ({ id: `pa${Date.now().toString(36)}_${i}`, activityText: tx, preds: [], startTime: '', o, m, p })); for (let i = 1; i < pertActs.length; i++) pertActs[i].preds = [pertActs[i - 1].id]; renderPertAll(); showToast('\u2728 Example network loaded'); });
  document.getElementById('pertClearBtn')?.addEventListener('click', () => { if (pertDate && (!(pertActs.length || pertTasks.length) || confirm('Clear all PERT activities and tasks for this date?'))) { pertActs = []; pertTasks = []; renderPertAll(); } });
  document.getElementById('pertPrintBtn')?.addEventListener('click', () => window.print());
  document.getElementById('pertExportBtn')?.addEventListener('click', () => { if (pertDate) { downloadJsonFile({ app: 'pert-network', version: 2, date: pertDate, startTime: pertStart, activities: pertActs, tasks: pertTasks }, `pert-network-${pertDate}.json`); showToast('\u2b07 Network exported as JSON'); } });
  document.getElementById('pertImportBtn')?.addEventListener('click', () => { if (!pertDate) return; const inp = el('input', { type: 'file', accept: 'application/json,.json' }); inp.onchange = () => { const f = inp.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(String(r.result)); if (!Array.isArray(d?.activities)) throw new Error('Invalid format'); pertActs = d.activities.map((a) => ({ id: a.id || `pa_${Math.random().toString(36).slice(2, 7)}`, activityText: a.activityText || '', preds: Array.isArray(a.preds) ? a.preds.slice() : [], startTime: a.startTime || '', o: numOr(a.o, 1), m: numOr(a.m, 2), p: numOr(a.p, 3) })); pertTasks = Array.isArray(d.tasks) ? d.tasks.map((t) => ({ id: t.id || `pa_${Math.random().toString(36).slice(2, 7)}`, name: t.name || '', time: t.time != null ? String(t.time) : '' })) : []; if (typeof d.startTime === 'string' && parseStartTime(d.startTime) !== null) pertStart = d.startTime.slice(0, 5); renderPertAll(); showToast(`\u2b06 Imported ${pertActs.length} activities`); } catch (err) { alert(`Could not read that file: ${err.message}`); } }; r.readAsText(f); }; inp.click(); });
  document.getElementById('pertCopyPng')?.addEventListener('click', async () => {
    const svgEl = document.getElementById('pertSvg'), copyBtn = document.getElementById('pertCopyPng'); if (!svgEl?.firstChild) return alert('Nothing to copy yet \u2014 add at least one activity first.');
    const vbAttr = svgEl.getAttribute('viewBox') || '0 0 800 600', vb = vbAttr.split(/\s+/).map(Number), w = vb[2] || 800, h = vb[3] || 600, res = computePertAnalysis(pertActs, pertTasks, pertStart), sMin = parseStartTime(pertStart) ?? 480;
    const chron = (!res || res.empty || res.error) ? [] : [...res.list.map((a) => ({ time: res.startTime[a.id], end: res.endTime[a.id], type: 'activity', name: a.displayName, startClock: fmtClk(sMin + res.startTime[a.id] * 60), endClock: fmtClk(sMin + res.endTime[a.id] * 60) })), ...pertTasks.map((t) => ({ t, hrs: taskHrs(t.time, sMin) })).filter((x) => x.hrs !== null).map(({ t, hrs }) => ({ time: hrs, type: 'task', name: t.name || '(task)', startClock: fmtClk(sMin + hrs * 60) }))].sort((a, b) => a.time - b.time);
    const totalW = w + (chron.length ? 366 : 0), totalH = Math.max(h, chron.length ? 134 + chron.length * 44 : 0), bg = getComputedStyle(document.documentElement).getPropertyValue('--surface-2').trim() || '#ffffff', clone = svgEl.cloneNode(true);
    const props = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'stroke-opacity', 'fill-opacity'];
    const sAll = [svgEl, ...svgEl.querySelectorAll('*')], cAll = [clone, ...clone.querySelectorAll('*')];
    sAll.forEach((n, i) => { const cs = getComputedStyle(n); cAll[i].setAttribute('style', props.map((p) => { const v = cs.getPropertyValue(p); return v ? `${p}:${v};` : ''; }).join('')); });
    clone.style.transform = clone.style.transformOrigin = ''; clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', String(w)); clone.setAttribute('height', String(h)); clone.setAttribute('viewBox', vbAttr);
    const svgUrl = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' })); if (copyBtn) copyBtn.disabled = true;
    try {
      const img = await new Promise((resI, rejI) => { const im = new Image(); im.onload = () => resI(im); im.onerror = rejI; im.src = svgUrl; });
      const sc = Math.min(3, Math.max(1, 16000 / Math.max(totalW, totalH))), cvs = el('canvas', { width: Math.round(totalW * sc), height: Math.round(totalH * sc) }), ctx = cvs.getContext('2d');
      ctx.scale(sc, sc); ctx.fillStyle = bg; ctx.fillRect(0, 0, totalW, totalH); ctx.drawImage(img, 0, (totalH - h) / 2, w, h);
      if (chron.length) {
        const cs = getComputedStyle(document.documentElement), isDark = ['dark', 'oled'].includes(document.documentElement.getAttribute('data-theme')), x = w + 26;
        ctx.strokeStyle = isDark ? 'rgba(255,255,255,.12)' : 'rgba(17,24,39,.12)'; ctx.beginPath(); ctx.moveTo(w + 13, 12); ctx.lineTo(w + 13, totalH - 12); ctx.stroke();
        ctx.fillStyle = cs.getPropertyValue('--text').trim() || '#14161b'; ctx.font = '700 17px Inter, sans-serif'; ctx.fillText('Chronology', x + 16, 40);
        chron.forEach((e, i) => { const y = 78 + i * 44; ctx.fillStyle = e.type === 'activity' ? (cs.getPropertyValue('--accent').trim() || '#3d6bf5') : (isDark ? '#a78bfa' : '#7c3aed'); ctx.font = '600 12.5px Inter, sans-serif'; ctx.fillText(`${String(i + 1).padStart(2, '0')}. ${shortText(e.name, 26)}`, x + 16, y); ctx.fillStyle = cs.getPropertyValue('--text-secondary').trim() || '#6a7280'; ctx.font = '500 10.5px ui-monospace, monospace'; ctx.fillText(e.type === 'activity' ? `${e.startClock} \u2192 ${e.endClock}` : `@ ${e.startClock}`, x + 16, y + 15); });
      }
      const blob = await new Promise((r) => cvs.toBlob(r, 'image/png'));
      try { if (blob && navigator.clipboard?.write && globalThis.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); return showToast('\ud83d\udccb Network copied as PNG!'); } } catch {}
      const a = el('a', { href: URL.createObjectURL(blob), download: `pert-network-${pertDate || 'diagram'}.png` }); document.body.append(a); a.click(); a.remove(); showToast('\u2b07 Network downloaded as PNG');
    } finally { URL.revokeObjectURL(svgUrl); if (copyBtn) copyBtn.disabled = false; }
  });
  const zoomAt = (nz, cx = null, cy = null) => { const pz = zoom || 1, cl = Math.max(0.15, Math.min(3.5, nz)); if (!scEl || !baseW || !baseH) { zoom = cl; return applyPertZoom(); } const r = scEl.getBoundingClientRect(), px = cx === null ? (r.width || 640) / 2 : cx - r.left, py = cy === null ? (r.height || 340) / 2 : cy - r.top, wx = (px - panX) / pz, wy = (py - panY) / pz; zoom = cl; panX = px - wx * zoom; panY = py - wy * zoom; applyPertZoom(); };
  document.getElementById('pertZoomIn')?.addEventListener('click', () => zoomAt(zoom * 1.2));
  document.getElementById('pertZoomOut')?.addEventListener('click', () => zoomAt(zoom / 1.2));
  document.getElementById('pertZoomFit')?.addEventListener('click', pertFit);
  stEl?.addEventListener('input', () => { pertStart = parseStartTime(stEl.value) === null ? START_DEFAULT : stEl.value.slice(0, 5); renderPertAll(); });
  if (scEl) {
    let pan = null;
    scEl.addEventListener('dblclick', (e) => { if (!e.target.closest('input,button,select')) pertFit(); });
    scEl.addEventListener('pointerdown', (e) => { if ((e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('input,button,select,a')) return; e.preventDefault(); pan = { id: e.pointerId, x: e.clientX, y: e.clientY, px: panX, py: panY, raf: 0, dx: 0, dy: 0 }; scEl.classList.add('panning'); try { scEl.setPointerCapture(e.pointerId); } catch {} });
    scEl.addEventListener('pointermove', (e) => { if (!pan || e.pointerId !== pan.id) return; pan.dx = e.clientX - pan.x; pan.dy = e.clientY - pan.y; if (!pan.raf) pan.raf = requestAnimationFrame(() => { if (!pan) return; pan.raf = 0; panX = pan.px + pan.dx; panY = pan.py + pan.dy; applyPertZoom(); }); });
    const ep = (e) => { if (!pan || (e && e.pointerId !== pan.id)) return; if (pan.raf) cancelAnimationFrame(pan.raf); panX = pan.px + pan.dx; panY = pan.py + pan.dy; applyPertZoom(); try { scEl.releasePointerCapture(pan.id); } catch {} pan = null; scEl.classList.remove('panning'); };
    scEl.addEventListener('pointerup', ep); scEl.addEventListener('pointercancel', ep);
    scEl.addEventListener('wheel', (e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomAt(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY); } }, { passive: false });
  }
  tBody?.addEventListener('click', (e) => {
    const ins = e.target.closest('[data-insert]'); if (ins) { const i = pertActs.findIndex((a) => a.id === ins.dataset.insert); if (i !== -1) { const na = { id: `pa${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, activityText: '', preds: [], startTime: '', o: 1, m: 2, p: 3 }; pertActs.splice(i + 1, 0, na); renderPertAll(); tBody.querySelector(`.pert-act-input[data-id="${na.id}"]`)?.focus(); } return; }
    const dup = e.target.closest('[data-dup]'); if (dup) { const i = pertActs.findIndex((a) => a.id === dup.dataset.dup); if (i !== -1) { const s = pertActs[i], cp = { ...s, id: `pa${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, activityText: `${s.activityText} (copy)`, preds: s.preds.slice() }; pertActs.splice(i + 1, 0, cp); renderPertAll(); tBody.querySelector(`.pert-act-input[data-id="${cp.id}"]`)?.focus(); } return; }
    const del = e.target.closest('[data-del]'); if (del) { pertActs = pertActs.filter((a) => a.id !== del.dataset.del); pertActs.forEach((a) => { a.preds = a.preds.filter((pid) => pid !== del.dataset.del); }); PopManager.hide(); return renderPertAll(); }
    const disp = e.target.closest('.pert-preds-display');
    if (disp) {
      e.stopPropagation(); const act = pertActs.find((a) => a.id === disp.dataset.rowId); if (!act) return;
      if (!predsMenuEl) { predsMenuEl = el('div', { className: 'pert-preds-menu', hidden: true }); document.body.append(predsMenuEl); predsMenuEl.addEventListener('change', (ev) => { const cb = ev.target.closest('input[data-pred-value]'); if (!cb) return; const ca = pertActs.find((a) => a.id === openPredsId); if (!ca) return; const val = cb.dataset.predValue; if (val === '__none__') { if (cb.checked) ca.preds = []; } else if (cb.checked && !ca.preds.includes(val)) ca.preds.push(val); else if (!cb.checked) ca.preds = ca.preds.filter((p) => p !== val); renderPertAll(); }); }
      openPredsId = act.id; predsMenuEl.innerHTML = `<label><input type="checkbox" data-pred-value="__none__"${!act.preds.length ? ' checked' : ''}> <em>None</em></label>` + pertActs.filter((a) => a.id !== act.id).map((o) => `<label><input type="checkbox" data-pred-value="${escapeHtml(o.id)}"${act.preds.includes(o.id) ? ' checked' : ''}> ${escapeHtml(shortText(o.activityText || '(no activity)', 46))}</label>`).join('');
      PopManager.show(predsMenuEl, disp, { preferBelow: true, onClose: () => { openPredsId = null; } });
    }
  });
  tBody?.addEventListener('input', (e) => {
    const t = e.target, act = pertActs.find((a) => a.id === t?.dataset?.id), f = t?.dataset?.field; if (!act || !f) return;
    if (f === 'activity') { act.activityText = t.value; appStorage.setItem(KEYS.PERT_PREFIX + pertDate, JSON.stringify({ activities: pertActs, startTime: pertStart, tasks: pertTasks })); return renderPertVisuals(computePertAnalysis(pertActs, pertTasks, pertStart)); }
    if (f === 'te') { const tv = numOr(t.value, 0); act.o = act.m = act.p = tv; const row = t.closest('.pert-activity-row'); ['o', 'm', 'p'].forEach((k) => { const i = row?.querySelector(`.pert-${k}`); if (i) i.value = tv; }); appStorage.setItem(KEYS.PERT_PREFIX + pertDate, JSON.stringify({ activities: pertActs, startTime: pertStart, tasks: pertTasks })); return renderPertVisuals(computePertAnalysis(pertActs, pertTasks, pertStart)); }
    if (f === 'start' || f === 'o' || f === 'm' || f === 'p') { if (f === 'start') act.startTime = t.value.trim(); else act[f] = t.value; const teIn = t.closest('.pert-activity-row')?.querySelector('.pert-te-input'); if (teIn && f !== 'start') teIn.value = fmtNum((numOr(act.o, 0) + 4 * numOr(act.m, 0) + numOr(act.p, 0)) / 6, 2); clearTimeout(tTimer); tTimer = setTimeout(() => renderPertAll(), 240); }
  });
  tBody?.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.pert-drag-handle'); if (!h || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const row = h.closest('.pert-activity-row'); if (!row) return; e.preventDefault(); try { h.setPointerCapture(e.pointerId); } catch {}
    const rows = Array.from(tBody.querySelectorAll('.pert-activity-row')); let raf = 0, lastY = e.clientY, actT = null; pDrag = { pointerId: e.pointerId, id: row.dataset.rowId, targetId: null, before: true }; row.classList.add('dragging');
    const upd = () => { raf = 0; if (!pDrag) return; const br = tBody.getBoundingClientRect(); if (lastY < br.top + 28) tBody.scrollTop -= Math.ceil((br.top + 28 - lastY) * 0.4); else if (lastY > br.bottom - 28) tBody.scrollTop += Math.ceil((lastY - (br.bottom - 28)) * 0.4); let cand = null, before = true, bd = Infinity; for (const r of rows) { if (r === row) continue; const rc = r.getBoundingClientRect(), mid = rc.top + rc.height / 2; if (lastY >= rc.top && lastY <= rc.bottom) { cand = r; before = lastY < mid; break; } const d = Math.abs(lastY - mid); if (d < bd) { bd = d; cand = r; before = lastY < mid; } } if (cand?.dataset.rowId !== pDrag.targetId || before !== pDrag.before || cand !== actT) { actT?.classList.remove('drop-above', 'drop-below'); pDrag.targetId = cand?.dataset.rowId || null; pDrag.before = before; actT = cand; cand?.classList.add(before ? 'drop-above' : 'drop-below'); } };
    const om = (ev) => { if (pDrag && ev.pointerId === pDrag.pointerId) { lastY = ev.clientY; if (!raf) raf = requestAnimationFrame(upd); } }, ou = (ev) => { if (pDrag && ev && ev.pointerId !== pDrag.pointerId) return; if (raf) cancelAnimationFrame(raf); document.removeEventListener('pointermove', om); document.removeEventListener('pointerup', ou); document.removeEventListener('pointercancel', ou); try { h.releasePointerCapture(e.pointerId); } catch {} rows.forEach((n) => n.classList.remove('drop-above', 'drop-below', 'dragging')); if (pDrag?.targetId && pDrag.targetId !== pDrag.id) { const fi = pertActs.findIndex((a) => a.id === pDrag.id); if (fi !== -1) { const [mv] = pertActs.splice(fi, 1); const ti = pertActs.findIndex((a) => a.id === pDrag.targetId); pertActs.splice(ti !== -1 ? (pDrag.before ? ti : ti + 1) : pertActs.length, 0, mv); renderPertAll(); } } pDrag = null; };
    document.addEventListener('pointermove', om); document.addEventListener('pointerup', ou); document.addEventListener('pointercancel', ou);
  });
  document.getElementById('pertAddTaskBtn')?.addEventListener('click', () => { if (!pertDate) return; pertTasks.push({ id: `pa${Date.now().toString(36)}`, name: '', time: '' }); renderPertAll(); ptEl?.querySelector(`.pert-task-name[data-task-id="${pertTasks.at(-1).id}"]`)?.focus(); });
  ptEl?.addEventListener('input', (e) => { const t = pertTasks.find((x) => x.id === e.target?.dataset?.taskId); if (!t || !e.target.dataset.taskField) return; t[e.target.dataset.taskField] = e.target.value; clearTimeout(tkTimer); tkTimer = setTimeout(() => renderPertAll(), 240); });
  ptEl?.addEventListener('click', (e) => { const d = e.target.closest('[data-task-del]'); if (d) { pertTasks = pertTasks.filter((x) => x.id !== d.dataset.taskDel); renderPertAll(); } });
  const setPertDate = (ds) => {
    pertDate = ds || getTodayStr(); zoom = 1; pertActs = []; pertTasks = []; pertStart = START_DEFAULT;
    try { const d = JSON.parse(appStorage.getItem(KEYS.PERT_PREFIX + pertDate) || 'null'); if (Array.isArray(d?.activities)) { pertActs = d.activities.map((a) => ({ id: a.id || `pa_${Math.random().toString(36).slice(2, 7)}`, activityText: a.activityText || '', preds: Array.isArray(a.preds) ? a.preds.slice() : [], startTime: a.startTime || '', o: numOr(a.o, 1), m: numOr(a.m, 2), p: numOr(a.p, 3) })); pertTasks = Array.isArray(d.tasks) ? d.tasks.map((t) => ({ id: t?.id || `pa_${Math.random().toString(36).slice(2, 7)}`, name: t?.name || '', time: t?.time != null ? String(t.time) : '' })) : []; if (typeof d.startTime === 'string' && parseStartTime(d.startTime) !== null) pertStart = d.startTime.slice(0, 5); } } catch {}
    renderPertAll(true); requestAnimationFrame(() => { if (baseW) pertFit(); });
  };
  setPertDate(state.selectedDateStr || getTodayStr());
  on('date:selected', (p) => setPertDate(p?.dateStr || null));
  on('idb:ready', () => setPertDate(state.selectedDateStr || pertDate));
  on('sync:applied', (p) => { if (!p?.skipActiveEditor) setPertDate(state.selectedDateStr || pertDate); });
  on('undo:restored', () => setPertDate(state.selectedDateStr || pertDate));

  // People CRM wiring (unique listeners not in app.js)
  syncMetaFromStorage();
  if (state.selectedDateStr) renderPjDailySection(state.selectedDateStr);
  const triggerCsv = () => document.getElementById('pjContactsCsvInput')?.click(), triggerBak = () => document.getElementById('pjEnhancedBackupInput')?.click();
  document.getElementById('pjDirAddContact')?.addEventListener('click', () => openAddPjContact());
  document.getElementById('pjCenterAddContact')?.addEventListener('click', () => openAddPjContact());
  document.getElementById('pjCenterQuickAdd')?.addEventListener('click', () => openAddPjEncounter());
  document.getElementById('btnExportPjPeopleCsv')?.addEventListener('click', exportPjPeopleCSV);
  document.getElementById('pjContactsCsvInput')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0]; if (f) { const r = new FileReader(); r.onload = (ev) => { const parsed = parseGoogleContactsCSV(ev.target.result); if (!parsed.length) return alert('No contacts found in CSV.'); const ex = loadPjContacts(), m = new Map(ex.map((x) => [x.personId, x])), bN = new Map(), bP = new Map(), bE = new Map(); ex.forEach((x) => { if (x.name) bN.set(normalizePjName(x.name), x.personId); listPhones(x).forEach((ph) => { const c = normPhone(ph); if (c) bP.set(c, x.personId); }); listEmails(x).forEach((em) => { const c = normEmail(em); if (c) bE.set(c, x.personId); }); }); let a = 0, mg = 0; parsed.forEach((p) => { const pid = m.has(p.personId) ? p.personId : (bN.get(normalizePjName(p.name)) || p.phones.map((ph) => bP.get(normPhone(ph))).find(Boolean) || p.emails.map((em) => bE.get(normEmail(em))).find(Boolean)); if (!pid || !m.has(pid)) { m.set(p.personId, p); a++; } else { const ext = m.get(pid); ext.phones = uniq([...listPhones(ext), ...p.phones]); ext.emails = uniq([...listEmails(ext), ...p.emails]); if (p.name && !ext.name) ext.name = p.name; ext.isContact = true; mg++; } }); savePjContacts(Array.from(m.values())); pjMutated(); showToast(`Imported ${a} new, merged ${mg} contacts`); }; r.readAsText(f); }
    e.target.value = '';
  });
  document.getElementById('pjEnhancedBackupInput')?.addEventListener('change', (e) => {
    const f = e.target.files?.[0]; if (f) { const r = new FileReader(); r.onload = (ev) => { try { const p = JSON.parse(ev.target.result); if (!p || typeof p !== 'object' || !confirm('Restore People & Text backup? Existing records will be merged.')) return; if (Array.isArray(p.contacts)) { const cur = new Map(loadPjContacts().map((c) => [c.personId, c])); p.contacts.forEach((c) => { if (c?.personId) cur.set(c.personId, { ...cur.get(c.personId), ...c }); }); savePjContacts(Array.from(cur.values())); } if (p.meta) { Object.assign(pjMeta, p.meta); persistMeta(); } Object.entries(p.days || {}).forEach(([ds, day]) => { if (day?.encounters?.length) { const ex = getPjDayData(ds) || { encounters: [] }, m = new Map((ex.encounters || []).map((en) => [en.id, en])); day.encounters.forEach((en) => { if (en?.id) m.set(en.id, en); }); savePjDayData(ds, { encounters: Array.from(m.values()) }); } }); const tcM = p.textCalendar || (p.entries ? Object.fromEntries(Object.entries(p.entries).filter(([, v]) => v?.textCalendar?.length).map(([k, v]) => [k, v.textCalendar])) : {}); Object.entries(tcM).forEach(([ds, tx]) => { if (Array.isArray(tx) && tx.length) { const d = structuredClone(getData(ds) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] }); d.textCalendar = uniq([...(d.textCalendar || []), ...tx]); saveData(ds, d); } }); pjMutated(); showToast('People & Text backup restored'); } catch (err) { alert(`Failed to restore backup: ${err.message}`); } }; r.readAsText(f); }
    e.target.value = '';
  });
  document.getElementById('pjDailySection')?.addEventListener('click', (e) => {
    const cp = e.target.closest('.pj-contact-copy'); if (cp) { e.preventDefault(); return copyToClipboard(cp.dataset.copy || '', 'Copied to clipboard'); }
    const fuB = e.target.closest('[data-jump-followup]'); if (fuB) { e.preventDefault(); const t = fuB.dataset.jumpFollowup; if (t) { emit('calendar:select-date', { dateStr: t, animate: true }); showToast(`Follow-up: ${getShortDate(t)}`); } return; }
    const rs = e.target.closest('[data-action="reschedule-followup"],[data-reschedule-fu]'); if (rs) { e.preventDefault(); return openPjReschModal({ pid: rs.dataset.pid || rs.dataset.rescheduleFu, source: rs.dataset.source, name: rs.dataset.name, due: rs.dataset.due, encId: rs.dataset.encId, encDate: rs.dataset.encDate }); }
    const md = e.target.closest('[data-action="complete-followup"],[data-mark-fu-done]'); if (md) { e.preventDefault(); return markFuDone(md.dataset.pid || md.dataset.markFuDone, md.dataset.encId, md.dataset.encDate); }
    const col = e.target.closest('.pj-collapse-btn'); if (col) { const c = col.closest('.pj-encounter-card'); if (c) { const id = c.dataset.encounterId; if (expandedEncs.has(id)) expandedEncs.delete(id); else expandedEncs.add(id); c.classList.toggle('collapsed', !expandedEncs.has(id)); } return; }
    const act = e.target.closest('.pj-action-btn'); if (act) { const c = act.closest('.pj-encounter-card'); if (act.dataset.action === 'edit' && c) return openAddPjEncounter(c.dataset.encDate || state.selectedDateStr, c.dataset.encounterId); if (act.dataset.action === 'delete' && c) { const d = getPjDayData(c.dataset.encDate || state.selectedDateStr), enc = d?.encounters?.find((x) => x.id === c.dataset.encounterId); if (enc && confirm(`Delete encounter for "${enc.name || 'this person'}"?`)) { pushUndo('Delete encounter'); d.encounters = d.encounters.filter((x) => x.id !== enc.id); savePjDayData(c.dataset.encDate || state.selectedDateStr, d); appStorage.removeItem(`int_${enc.id}`); recordLocalDeletedKey(`int_${enc.id}`, Date.now()); expandedEncs.delete(enc.id); pjMutated([c.dataset.encDate, enc.followUp]); showToast('Encounter deleted'); } return; } if (act.dataset.pid) return openPjProfile(act.dataset.pid, 'details'); }
    const pc = e.target.closest('[data-pid],[data-open-profile]'); if (pc && !e.target.closest('.pj-action-btn[data-action]') && !e.target.closest('.pj-collapse-btn')) { e.preventDefault(); openPjProfile(pc.dataset.pid || pc.dataset.openProfile, 'details'); }
  });
  bindOverlay('pjEncounterModalOverlay', () => { stopVoice(); ModalStack.close('pjEncounterModalOverlay'); editEncId = editEncDay = null; }, 'pjEncounterModalClose');
  bindOverlay('pjContactModalOverlay', () => ModalStack.close('pjContactModalOverlay'), 'pjContactModalClose');
  bindOverlay('pjPeopleOverlay', () => { ModalStack.close('pjPeopleOverlay'); selPid = null; }, 'pjPeopleClose');
  document.getElementById('pjFilterContacts')?.addEventListener('click', () => { peopleViewMode = peopleViewMode === 'contacts' ? 'all' : 'contacts'; renderPjDirectory(); });
  document.getElementById('pjFilterEncounters')?.addEventListener('click', () => { peopleViewMode = peopleViewMode === 'encounters' ? 'all' : 'encounters'; renderPjDirectory(); });
  document.getElementById('btnPjFindDuplicates')?.addEventListener('click', () => openPjMergeModal());
  document.getElementById('pjPeopleSearch')?.addEventListener('input', (e) => { peopleFilter = e.target.value; renderPjDirectory(); });
  document.getElementById('pjPeopleList')?.addEventListener('click', (e) => { const it = e.target.closest('.pj-dir-item'); if (it) { selPid = it.dataset.pid; renderPjDetail(); e.currentTarget.querySelectorAll('.pj-dir-item').forEach((n) => n.classList.toggle('active', n === it)); } });
  document.getElementById('pjPeopleMain')?.addEventListener('click', (e) => {
    const cp = e.target.closest('.pj-contact-copy'); if (cp?.dataset.copy) return copyToClipboard(cp.dataset.copy, 'Copied to clipboard');
    const qm = e.target.closest('#btnQuickMergeDup'); if (qm) return openPjMergeModal(qm.dataset.p1, qm.dataset.p2);
    const mm = e.target.closest('#btnManualMergePerson'); if (mm) return openPjMergeModal(mm.dataset.pid);
    const ep = e.target.closest('#btnEditCurrentProfile'); if (ep) return openPjProfile(ep.dataset.pid || selPid, 'details');
    const le = e.target.closest('#btnLogEncounterForPerson'); if (le) return openAddPjEncounter(le.dataset.pid || selPid, state.selectedDateStr || getTodayStr());
    const sc = e.target.closest('#btnSaveAsSavedContact'); if (sc) { const p = getPjReg().find((x) => x.personId === (sc.dataset.pid || selPid)); if (p) { const cs = loadPjContacts(); cs.push({ personId: p.personId, id: p.personId, name: p.name, phones: p.phones, emails: p.emails, tags: p.tags, isContact: true, source: 'manual' }); savePjContacts(cs); pjMutated(); showToast(`Saved "${p.name}"`); } return; }
    const rc = e.target.closest('#btnRemoveContactCard'); if (rc) return delPjPerson(rc.dataset.pid, { removeContactOnly: true });
    const dh = e.target.closest('#btnDeletePersonHistory'); if (dh) return delPjPerson(dh.dataset.pid, { deleteHistory: true });
  });
  bindOverlay('pjMergeModalOverlay', () => { ModalStack.close('pjMergeModalOverlay'); pjMergePreset = null; }, 'pjMergeModalClose');
  const mBody = document.getElementById('pjMergeModalBody');
  mBody?.addEventListener('click', (e) => {
    if (e.target.closest('#btnMergeAllDuplicates')) return mergeAllDups();
    const pb = e.target.closest('.btn-merge-dup-pair'); if (pb) { const [cpid, cnm] = (document.getElementById(`pjDupSelect_${pb.dataset.idx}`)?.value || '').split('::'), tp = cpid === pb.dataset.p2 ? pb.dataset.p2 : pb.dataset.p1; return mergeTwo(tp, tp === pb.dataset.p1 ? pb.dataset.p2 : pb.dataset.p1, cnm); }
    if (e.target.closest('#btnExecuteManualMerge')) { const p1 = document.getElementById('pjManualMergeP1')?.value, p2 = document.getElementById('pjManualMergeP2')?.value; if (!p1 || !p2 || p1 === p2) return alert('Select two different people.'); mergeTwo(p1, p2); }
  });
  mBody?.addEventListener('change', (e) => { const km = { pjCritPhone: 'phone', pjCritEmail: 'email', pjCritNameExact: 'nameExact', pjCritNameNoPhone: 'nameNoPhone', pjCritSimilarNoPhone: 'similarNoPhone', pjCritNameSimilar: 'nameSimilar' }; if (km[e.target.id]) { pjMeta.dupCriteria[km[e.target.id]] = e.target.checked; persistMeta(); renderPjMergeModal(); } else if (e.target.name === 'pjDupMatchMode') { pjMeta.dupCriteria.matchMode = e.target.value; persistMeta(); renderPjMergeModal(); } });
  bindOverlay('pjCenterOverlay', () => ModalStack.close('pjCenterOverlay'), 'pjCenterClose');
  document.getElementById('pjCenterTabs')?.addEventListener('click', (e) => { const tb = e.target.closest('.pj-center-tab'); if (tb) { pjTab = tb.dataset.tab; renderPjCenter(); } });
  document.getElementById('pjCenterSearch')?.addEventListener('input', (e) => { if (pjTab !== 'people' && pjTab !== 'search') pjTab = 'people'; if (pjTab === 'people') pjPSearch = e.target.value; else pjAdvCrit.query = e.target.value; renderPjCenter(); });
  document.getElementById('pjCenterBody')?.addEventListener('click', (e) => {
    const rs = e.target.closest('[data-reschedule-fu]'); if (rs) { e.stopPropagation(); return openPjReschModal({ pid: rs.dataset.rescheduleFu, source: rs.dataset.source, name: rs.dataset.name, due: rs.dataset.due, encId: rs.dataset.encId, encDate: rs.dataset.encDate }); }
    const st = e.target.closest('.pj-center-stat[data-tab]'); if (st) { pjTab = st.dataset.tab; if (st.dataset.filter) pjPFilter = st.dataset.filter; return renderPjCenter(); }
    const fv = e.target.closest('[data-toggle-fav]'); if (fv) { e.stopPropagation(); const pr = pjProfile(fv.dataset.toggleFav); pr.favorite = !pr.favorite; persistMeta(); return renderPjCenter(); }
    const hb = e.target.closest('[data-open-history]'); if (hb) { e.stopPropagation(); return openPjProfile(hb.dataset.openHistory, 'history'); }
    const eb = e.target.closest('[data-open-encounter]'); if (eb) { e.stopPropagation(); return openAddPjEncounter(eb.dataset.openEncounter, getTodayStr()); }
    const dp = e.target.closest('[data-delete-person]'); if (dp) { e.stopPropagation(); return delPjPerson(dp.dataset.deletePerson); }
    const pb = e.target.closest('[data-open-profile]'); if (pb) { e.stopPropagation(); return openPjProfile(pb.dataset.openProfile, 'details'); }
    const pf = e.target.closest('[data-p-filter]'); if (pf) { pjPFilter = pf.dataset.pFilter; return renderPjCenter(); }
    const ff = e.target.closest('[data-fu-filter]'); if (ff) { pjFuFilter = ff.dataset.fuFilter; return renderPjCenter(); }
    const bh = e.target.closest('[data-bday-horizon]'); if (bh) { pjBdayHor = bh.dataset.bdayHorizon === 'all' ? 'all' : +bh.dataset.bdayHorizon; return renderPjCenter(); }
    const as = e.target.closest('[data-adv-status]'); if (as) { pjAdvCrit.status = as.dataset.advStatus; return renderPjCenter(); }
    const sv = e.target.closest('[data-open-smart-view]'); if (sv) { const t = sv.dataset.openSmartView; if (t === 'favorites') { pjPFilter = 'favorites'; pjTab = 'people'; } else if (t === 'overdue') { pjFuFilter = 'overdue'; pjTab = 'followups'; } else if (t === 'birthdays') { pjBdayHor = 30; pjTab = 'birthdays'; } else if (t === 'missing-phone') { pjAdvCrit.missingPhone = true; pjTab = 'search'; } else if (t === 'neglected') { pjPFilter = 'neglected'; pjTab = 'people'; } else if (t === 'recent') { pjPSort = 'recent'; pjTab = 'people'; } return renderPjCenter(); }
    const av = e.target.closest('[data-apply-saved-view]'); if (av) { const v = pjMeta.savedViews[+av.dataset.applySavedView]; if (v) { pjAdvCrit.query = v.query || ''; pjTab = 'search'; renderPjCenter(); } return; }
    const dv = e.target.closest('[data-delete-saved-view]'); if (dv && confirm('Delete saved view?')) { pjMeta.savedViews.splice(+dv.dataset.deleteSavedView, 1); persistMeta(); return renderPjCenter(); }
    const md = e.target.closest('[data-mark-fu-done]'); if (md) return markFuDone(md.dataset.markFuDone, md.dataset.encId, md.dataset.encDate, 'done');
    const ro = e.target.closest('[data-reopen-fu]'); if (ro) return markFuDone(ro.dataset.reopenFu, ro.dataset.encId, ro.dataset.encDate, 'open');
    const cl = e.target.closest('[data-clear-fu]'); if (cl) { if (cl.dataset.source === 'profile' && cl.dataset.clearFu) { Object.assign(pjProfile(cl.dataset.clearFu), { nextAction: '', nextActionDue: '', nextActionStatus: 'open' }); persistMeta(); } else if (cl.dataset.encId && cl.dataset.encDate) { const d = getPjDayData(cl.dataset.encDate), enc = d?.encounters?.find((x) => x.id === cl.dataset.encId); if (enc) { enc.followUp = ''; savePjDayData(cl.dataset.encDate, d); } } pjMutated([cl.dataset.encDate, state.selectedDateStr]); return showToast('Follow-up cleared'); }
    const jd = e.target.closest('[data-jump-date]'); if (jd?.dataset.jumpDate) { ModalStack.close('pjCenterOverlay'); emit('calendar:select-date', { dateStr: jd.dataset.jumpDate, animate: true }); }
  });
  bindOverlay('pjProfileModal', () => ModalStack.close('pjProfileModal'), 'pjProfileClose');
  bindOverlay('pjGlobalSearchOverlay', () => ModalStack.close('pjGlobalSearchOverlay'), 'pjGlobalSearchClose');
  document.getElementById('pjGlobalSearchInput')?.addEventListener('input', (e) => searchPjJournal(e.target.value));
  document.getElementById('pjGlobalSearchClear')?.addEventListener('click', () => { const i = document.getElementById('pjGlobalSearchInput'); if (i) { i.value = ''; searchPjJournal(''); i.focus(); } });
  document.getElementById('pjGlobalSearchFilters')?.addEventListener('click', (e) => { const p = e.target.closest('[data-filter]'); if (p) { pjGlobFilt = p.dataset.filter; e.currentTarget.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === p)); searchPjJournal(document.getElementById('pjGlobalSearchInput')?.value || ''); } });
  document.getElementById('pjGlobalSearchResults')?.addEventListener('click', (e) => {
    const pB = e.target.closest('[data-open-profile]'); if (pB) { ModalStack.close('pjGlobalSearchOverlay'); return openPjProfile(pB.dataset.openProfile); }
    const eb = e.target.closest('[data-search-edit-enc]'); if (eb) { ModalStack.close('pjGlobalSearchOverlay'); return openAddPjEncounter(eb.dataset.searchEncDay, eb.dataset.searchEditEnc); }
    const r = e.target.closest('[data-search-date]'); if (r) { ModalStack.close('pjGlobalSearchOverlay'); emit('calendar:select-date', { dateStr: r.dataset.searchDate, animate: true }); }
  });
  bindOverlay('pjRescheduleModalOverlay', () => { reschCtx = null; ModalStack.close('pjRescheduleModalOverlay'); }, 'pjRescheduleCloseBtn', 'pjRescheduleCancelBtn');
  const execResch = (nd) => {
    if (!reschCtx || !nd) return; const { source, pid, encId, encDate, due } = reschCtx;
    if (source === 'profile' && pid) { const pr = pjProfile(pid); pr.nextActionDue = nd; pr.nextActionStatus = 'open'; persistMeta(); }
    else if (source === 'encounter') for (const dk of (encDate ? [encDate, ...listPjDays().filter((x) => x !== encDate)] : listPjDays())) { const dObj = getPjDayData(dk), f = dObj?.encounters?.find((x) => (encId && x.id === encId) || (x.personId === pid && x.followUp === due)); if (f) { f.followUp = nd; f.followUpDone = false; savePjDayData(dk, dObj); break; } }
    ModalStack.close('pjRescheduleModalOverlay'); pjMutated([due, nd, encDate, state.selectedDateStr]); showToast(`Follow-up rescheduled to ${getShortDate(nd)}`);
  };
  document.querySelectorAll('#pjReschedulePresets [data-days]').forEach((b) => b.addEventListener('click', () => execResch(addDaysToDateStr(getTodayStr(), parseInt(b.dataset.days, 10) || 1))));
  document.getElementById('pjRescheduleConfirmBtn')?.addEventListener('click', () => { const v = document.getElementById('pjRescheduleDateInput')?.value; if (v) execResch(v); });
  on('detail:updated', ({ mode, dateStr } = {}) => { if (mode === 'daily' && dateStr) renderPjDailySection(dateStr); });
  const reloadPj = () => { syncMetaFromStorage(); invalidatePjCache(); if (state.selectedDateStr) renderPjDailySection(state.selectedDateStr); };
  on('idb:ready', reloadPj); on('sync:applied', reloadPj); on('undo:restored', reloadPj);

  initCloudSync();
  return api;
}

const api = {
  openEisenModal, clearAllEisenSelections, openWeekTimeblocksModal,
  getPanchangaForDate, renderPanchangaDetail: (ds) => { const le = document.getElementById('taskList'); if (le) le.innerHTML = renderPanchangaDetailHTML(ds || state.selectedDateStr); document.getElementById('taskToolbar')?.classList.add('disabled'); },
  openPanchangaModal, openTodayAgendaModal, openHabitManageModal,
  openPjDirectory: () => { ModalStack.open('pjPeopleOverlay', () => { ModalStack.close('pjPeopleOverlay'); selPid = null; }); renderPjDirectory(); },
  openPjCenter: (tab = 'dashboard') => { pjTab = tab || 'dashboard'; ModalStack.open('pjCenterOverlay', () => ModalStack.close('pjCenterOverlay')); renderPjCenter(); },
  openPjSearch: (pre = '') => { ModalStack.open('pjGlobalSearchOverlay', () => ModalStack.close('pjGlobalSearchOverlay')); const i = document.getElementById('pjGlobalSearchInput'); if (i) { i.value = pre; setTimeout(() => { i.focus(); searchPjJournal(i.value); }, 40); } },
  openAddPjEncounter, openAddPjContact, openPjProfile, renderPjDailySection, invalidatePjCache,
  handlePjCsvExport: exportPjPeopleCSV,
  triggerPjCsvImport: () => document.getElementById('pjContactsCsvInput')?.click(),
  triggerPjBackup: exportPjBackup,
  triggerPjRestore: () => document.getElementById('pjEnhancedBackupInput')?.click(),
  openTimeMachineModal, closeTimeMachineModal, exportPDF, scheduleCloudPush,
  openCloudSyncModal: () => document.getElementById('cloudSyncModalOverlay')?.classList.add('active', 'visible'),
  togglePertSection: () => { const s = document.getElementById('pertSection'); s?.classList.toggle('collapsed'); appStorage.setItem(KEYS.PERT_COLLAPSED, s?.classList.contains('collapsed') ? '1' : '0'); }
};
setLazyHandlers(api);
