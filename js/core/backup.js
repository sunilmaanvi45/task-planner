import { KEYS, IDB_CONFIG } from './constants.js';
import { getTodayStr, escapeHtml } from './utils.js';
import { emit, flushDebounced, state } from './store.js';
import { appStorage, setLocalKeyTimestamp } from './storage.js';
import { el, ModalStack, exportContainerPdf } from './dom.js';
import { isSyncableKey } from './sync.js';

function openSnapDB() {
  return new Promise((res, rej) => {
    if (!globalThis.indexedDB) return rej(new Error('IndexedDB unsupported'));
    const req = indexedDB.open(IDB_CONFIG.SNAP_DB, IDB_CONFIG.SNAP_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_CONFIG.SNAP_STORE)) {
        const s = req.result.createObjectStore(IDB_CONFIG.SNAP_STORE, { keyPath: 'id' });
        s.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error || new Error('Could not open snapshots DB'));
  });
}

async function withSnapStore(mode, fn) {
  const db = await openSnapDB();
  try {
    return await new Promise((res, rej) => {
      const tx = db.transaction(IDB_CONFIG.SNAP_STORE, mode);
      const st = tx.objectStore(IDB_CONFIG.SNAP_STORE);
      const out = fn(st);
      tx.oncomplete = () => res(out?._result ?? out);
      tx.onerror = () => rej(tx.error);
      if (out instanceof IDBRequest) out.onsuccess = () => { out._result = out.result; };
    });
  } finally { db.close(); }
}

async function getAllSnapshots() {
  try {
    const list = (await withSnapStore('readonly', (s) => s.getAll())) || [];
    return list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  } catch { return []; }
}

async function getSnapshotById(id) {
  try { return (await withSnapStore('readonly', (s) => s.get(id))) || null; } catch { return null; }
}

async function saveSnapshotRecord(record) {
  await withSnapStore('readwrite', (s) => s.put(record));
  const all = await getAllSnapshots();
  const auto = all.filter((s) => s.isAuto), manual = all.filter((s) => !s.isAuto);
  const toDel = [...auto.slice(IDB_CONFIG.MAX_ROLLING_SNAPSHOTS), ...manual.slice(IDB_CONFIG.MAX_MANUAL_SNAPSHOTS)];
  if (toDel.length) await withSnapStore('readwrite', (s) => { toDel.forEach((d) => s.delete(d.id)); });
}

export function collectSnapshotStats() {
  const payload = {};
  let totalKeys = 0, taskCount = 0, habitCount = 0, learningCount = 0, dayCount = 0;
  for (const k of appStorage.keys()) {
    if (!isSyncableKey(k)) continue;
    const val = appStorage.getItem(k);
    if (val === null || val === undefined) continue;
    payload[k] = val;
    totalKeys++;
    if (/^td_\d{4}-\d{2}-\d{2}$/.test(k)) {
      dayCount++;
      try {
        const d = JSON.parse(val);
        taskCount += (d?.tasks || []).length;
        habitCount += (d?.habits || []).length;
        learningCount += (d?.learnings || []).length;
      } catch {}
    }
  }
  return { payload, totalKeys, taskCount, habitCount, learningCount, dayCount };
}

function makeSnapshotRecord(prefix, isAuto, stats = collectSnapshotStats()) {
  const today = getTodayStr();
  return {
    id: `${prefix}_${today}_${Date.now().toString(36)}`,
    dateStr: today,
    createdAt: new Date().toISOString(),
    timestamp: Date.now(),
    isAuto,
    totalKeys: stats.totalKeys,
    taskCount: stats.taskCount,
    habitCount: stats.habitCount,
    learningCount: stats.learningCount,
    dayCount: stats.dayCount,
    payload: stats.payload
  };
}

let autoRetries = 0;
export async function captureDailyAutoSnapshot() {
  try {
    const today = getTodayStr();
    if (localStorage.getItem(KEYS.LAST_SNAPSHOT_DATE) === today) return;
    const stats = collectSnapshotStats();
    if (stats.totalKeys < 2 || (stats.taskCount < 1 && stats.learningCount < 1)) {
      if (autoRetries < 3) { autoRetries++; setTimeout(captureDailyAutoSnapshot, 5000); }
      return;
    }
    await saveSnapshotRecord(makeSnapshotRecord('snap', true, stats));
    localStorage.setItem(KEYS.LAST_SNAPSHOT_DATE, today);
  } catch {}
}

export function scheduleIdleAutoSnapshot() {
  const idle = globalThis.requestIdleCallback || ((fn) => setTimeout(fn, 4000));
  idle(() => captureDailyAutoSnapshot());
}

export function openTimeMachineModal() {
  ModalStack.open('timeMachineOverlay', closeTimeMachineModal);
  renderSnapshotsList();
}

export function closeTimeMachineModal() {
  const ov = document.getElementById('timeMachineOverlay');
  if (!ov) return;
  ov.classList.add('hidden');
  ov.classList.remove('active');
  ov.style.display = 'none';
  ModalStack.stack = ModalStack.stack.filter((x) => x.el !== ov);
}

async function renderSnapshotsList() {
  const box = document.getElementById('timeMachineSnapshotsList');
  if (!box) return;
  box.textContent = 'Loading snapshots...';
  const list = await getAllSnapshots();
  box.replaceChildren();
  if (!list.length) {
    box.append(el('div', { className: 'tm-empty' },
      el('div', { className: 'tm-empty-title' }, 'No Snapshots Recorded Yet'),
      el('p', {}, 'Snapshots are created automatically once daily during idle time, or take one now.'),
      el('button', { type: 'button', className: 'btn-primary', onClick: createManualSnapshot }, 'Take Snapshot Now')
    ));
    return;
  }
  const today = getTodayStr();
  list.forEach((s) => {
    const d = new Date(s.timestamp || s.createdAt);
    const kindLabel = s.id?.startsWith('snap_prerestore_') ? '(Safety Backup)' : (s.isAuto ? '(Daily Auto)' : '(Manual)');
    const previewDrawer = el('div', { className: 'tm-preview-drawer', id: `tmPreview_${s.id}`, hidden: true });
    box.append(el('div', { className: 'tm-snapshot-card' },
      el('div', { className: 'tm-snap-top' },
        el('div', { className: 'tm-snap-meta' },
          el('strong', {}, `\ud83d\udcc5 ${d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}`),
          el('span', { className: 'pj-badge' }, s.dateStr === today ? 'Today' : s.dateStr),
          el('span', { className: 'tm-snap-kind' }, kindLabel)
        ),
        el('div', { className: 'tm-snap-counts' }, `${s.taskCount || 0} tasks \u00b7 ${s.learningCount || 0} learnings \u00b7 ${s.dayCount || 0} days`)
      ),
      el('div', { className: 'tm-snap-actions' },
        el('span', {}, `\u23f0 Captured at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`),
        el('div', { className: 'tm-snap-btns' },
          el('button', { type: 'button', className: 'btn-secondary btn-tm-preview', onClick: () => togglePreview(s.id, previewDrawer) }, '\ud83d\udc41 Preview'),
          el('button', { type: 'button', className: 'btn-secondary btn-tm-restore-day', onClick: () => restoreSingleDay(s.id) }, '\ud83d\udcc5 Restore Day...'),
          el('button', { type: 'button', className: 'btn-primary btn-tm-restore-all', onClick: () => restoreAll(s.id) }, 'Restore All')
        )
      ),
      previewDrawer
    ));
  });
}

async function togglePreview(id, drawer) {
  drawer.hidden = !drawer.hidden;
  if (drawer.hidden) return;
  drawer.textContent = 'Loading snapshot preview...';
  const s = await getSnapshotById(id);
  if (!s?.payload) { drawer.textContent = 'Could not read snapshot details.'; return; }
  const dateKeys = Object.keys(s.payload).filter((k) => /^td_\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse();
  drawer.replaceChildren(el('div', { className: 'tm-preview-head' }, `Dates included (${dateKeys.length}):`));
  dateKeys.slice(0, 5).forEach((k) => {
    let txt = '';
    try {
      const p = JSON.parse(s.payload[k]);
      const ts = p.tasks || [], ls = p.learnings || [];
      txt = `${ts.length} task(s): ${ts.slice(0, 3).map((t) => (t.text || '').split('\n')[0]).filter(Boolean).join(', ') || 'No tasks'}`;
      if (ls.length) txt += ` \u00b7 ${ls.length} learning(s): ${ls.slice(0, 2).map((l) => (l.content || l.title || '').split('\n')[0]).filter(Boolean).join(', ')}`;
    } catch {}
    drawer.append(el('div', { className: 'tm-preview-line' }, el('strong', {}, `${k.slice(3)}: `), txt));
  });
  if (dateKeys.length > 5) drawer.append(el('div', { className: 'tm-preview-more' }, `+ ${dateKeys.length - 5} more dates`));
}

async function createManualSnapshot() {
  const btn = document.getElementById('btnTakeManualSnapshot');
  if (btn) btn.disabled = true;
  try {
    await saveSnapshotRecord(makeSnapshotRecord('snap_manual', false));
    emit('ui:toast', 'Time Machine: Snapshot created successfully!');
    renderSnapshotsList();
  } finally { if (btn) btn.disabled = false; }
}

function clearTaskTombstones(onlyIds = null) {
  if (!onlyIds) {
    try { globalThis.localStorage?.removeItem(KEYS.KEY_DELETED); } catch {}
    appStorage.removeItem(KEYS.DELETED_TASK_IDS, { silent: true });
    return;
  }
  try {
    const map = JSON.parse(appStorage.getItem(KEYS.DELETED_TASK_IDS) || '{}');
    onlyIds.forEach((id) => delete map[id]);
    appStorage.setItem(KEYS.DELETED_TASK_IDS, JSON.stringify(map));
  } catch {}
}

async function restoreAll(snapId) {
  const s = await getSnapshotById(snapId);
  if (!s?.payload) return alert('Snapshot record not found.');
  if (!confirm(`Restore all data from snapshot (${s.dateStr || 'selected'})?\n\nUpdates ${Object.keys(s.payload).length} records & syncs to cloud. A safety backup will be created first.`)) return;
  try { await saveSnapshotRecord(makeSnapshotRecord('snap_prerestore', false)); } catch {}
  clearTaskTombstones();
  const now = Date.now();
  Object.entries(s.payload).forEach(([k, v]) => {
    appStorage.setItem(k, v);
    setLocalKeyTimestamp(k, now);
  });
  emit('sync:schedule', 50);
  emit('undo:restored');
  closeTimeMachineModal();
  emit('ui:toast', `Time Machine: Restored full snapshot from ${s.dateStr}`);
}

async function restoreSingleDay(snapId) {
  const s = await getSnapshotById(snapId);
  if (!s?.payload) return alert('Snapshot record not found.');
  const dates = Object.keys(s.payload).filter((k) => /^td_\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse();
  if (!dates.length) return alert('No day records found in this snapshot.');
  const rawDate = prompt(`Enter date (YYYY-MM-DD) to restore:\nAvailable: ${dates.slice(0, 10).map((k) => k.slice(3)).join(', ')}`, state.selectedDateStr || dates[0].slice(3));
  const ds = rawDate?.trim();
  if (!ds || !/^\d{4}-\d{2}-\d{2}$/.test(ds)) return;
  if (!s.payload[`td_${ds}`]) return alert(`Date ${ds} is not in this snapshot.`);
  if (!confirm(`Restore only ${ds} from snapshot? Other dates remain untouched.`)) return;
  try { await saveSnapshotRecord(makeSnapshotRecord('snap_prerestore', false)); } catch {}
  const now = Date.now();
  [`td_${ds}`, `td_eisen_${ds}`, `td_pert_${ds}`, `note_${ds}`, `hlog_${ds}`].forEach((k) => {
    if (s.payload[k] !== undefined) { appStorage.setItem(k, s.payload[k]); setLocalKeyTimestamp(k, now); }
  });
  try {
    const parsed = JSON.parse(s.payload[`td_${ds}`]);
    clearTaskTombstones((parsed?.tasks || []).map((t) => t?.id).filter(Boolean));
  } catch {}
  emit('sync:schedule', 50);
  emit('undo:restored');
  closeTimeMachineModal();
  emit('ui:toast', `Time Machine: Restored ${ds} from snapshot!`);
}

export function downloadJsonFile(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Backward-compatible v1 JSON exporter + lossless v2 full-KV option via Alt+Click. */
export function exportJSON(fullArchive = false) {
  flushDebounced();
  if (fullArchive) {
    const records = {};
    for (const k of appStorage.keys()) if (isSyncableKey(k)) records[k] = appStorage.getItem(k);
    downloadJsonFile({ version: 2, exportType: 'v2-full-kv', exportedAt: new Date().toISOString(), records }, `todo-full-backup-${getTodayStr()}.json`);
    return;
  }
  const out = {
    version: 1, exportType: 'todo-complete', exportedAt: new Date().toISOString(),
    entries: {}, weeks: {},
    decks: (() => { try { return JSON.parse(appStorage.getItem(KEYS.DECKS) || '[]'); } catch { return []; } })(),
    deckUsage: (() => { try { return JSON.parse(appStorage.getItem(KEYS.DECK_USAGE) || '{}'); } catch { return {}; } })()
  };
  for (const k of appStorage.keys()) {
    if (k.startsWith(KEYS.WEEK_PREFIX)) { try { out.weeks[k.slice(KEYS.WEEK_PREFIX.length)] = JSON.parse(appStorage.getItem(k)); } catch {} }
    else if (/^td_\d{4}-\d{2}-\d{2}$/.test(k)) { try { out.entries[k.slice(3)] = JSON.parse(appStorage.getItem(k)); } catch {} }
  }
  downloadJsonFile(out, `todo-planner-${getTodayStr()}.json`);
}

export function importJSON(file) {
  if (!file) return;
  const r = new FileReader();
  r.onerror = () => alert('Failed to read file.');
  r.onload = (ev) => {
    let o;
    try { o = JSON.parse(ev.target.result); } catch { return alert('Invalid JSON file.'); }
    if (!o || typeof o !== 'object') return;
    if (o.exportType === 'v2-full-kv' && o.records && typeof o.records === 'object') {
      const n = Object.keys(o.records).length;
      const mode = prompt(`Found full v2 archive (${n} records). Type "merge" or "replace".`, 'merge')?.trim().toLowerCase();
      if (mode !== 'merge' && mode !== 'replace') return;
      if (mode === 'replace') appStorage.keys().filter(isSyncableKey).forEach((k) => appStorage.removeItem(k));
      Object.entries(o.records).forEach(([k, v]) => {
        if (!isSyncableKey(k)) return;
        if (mode === 'merge' && appStorage.getItem(k) !== null) return;
        appStorage.setItem(k, v);
      });
      emit('undo:restored');
      emit('sync:schedule', 100);
      return alert(`\u2713 Imported full archive (${n} keys).`);
    }
    if (Array.isArray(o.decks)) appStorage.setItem(KEYS.DECKS, JSON.stringify(o.decks));
    if (o.deckUsage && typeof o.deckUsage === 'object') appStorage.setItem(KEYS.DECK_USAGE, JSON.stringify(o.deckUsage));
    const ve = {}, vw = {};
    Object.entries(o.entries || {}).forEach(([ds, d]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ds) || !d) return;
      ve[ds] = {
        tasks: Array.isArray(d.tasks) ? d.tasks : [], notes: d.notes || '',
        dayTitle: typeof d.dayTitle === 'string' ? d.dayTitle : '', holiday: d.holiday === true,
        attachments: Array.isArray(d.attachments) ? d.attachments.map((a) => typeof a === 'string' ? a : (a?.name || '')) : [],
        learnings: Array.isArray(d.learnings) ? d.learnings : [], habits: Array.isArray(d.habits) ? d.habits : [],
        textCalendar: Array.isArray(d.textCalendar) ? d.textCalendar.filter((x) => typeof x === 'string') : []
      };
    });
    Object.entries(o.weeks || {}).forEach(([w, d]) => {
      if (/^\d{4}-\d{2}-W\d+$/.test(w) && d) vw[w] = { tasks: Array.isArray(d.tasks) ? d.tasks : [], notes: d.notes || '' };
    });
    const total = Object.keys(ve).length + Object.keys(vw).length;
    if (!total) return alert('No valid data found.');
    const mode = prompt(`Found ${total} items. Type "merge" or "replace".`, 'merge')?.trim().toLowerCase();
    if (mode !== 'merge' && mode !== 'replace') return alert('Cancelled.');
    if (mode === 'replace') appStorage.keys().filter((k) => k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)).forEach((k) => appStorage.removeItem(k));
    let ei = 0, wi = 0;
    Object.entries(ve).forEach(([ds, d]) => { if (mode === 'merge' && appStorage.getItem(`td_${ds}`)) return; appStorage.setItem(`td_${ds}`, JSON.stringify(d)); ei++; });
    Object.entries(vw).forEach(([w, d]) => { if (mode === 'merge' && appStorage.getItem(`tdw_${w}`)) return; appStorage.setItem(`tdw_${w}`, JSON.stringify(d)); wi++; });
    emit('undo:restored');
    alert(`\u2713 Import complete.\nDaily: ${ei}\nWeekly: ${wi}`);
  };
  r.readAsText(file);
}

export async function exportPDF(btn) {
  flushDebounced();
  const oh = btn?.innerHTML;
  if (btn) { btn.style.pointerEvents = 'none'; btn.textContent = '...'; }
  try { await exportContainerPdf(document.querySelector('.app-container'), `todo-planner-${getTodayStr()}.pdf`); }
  catch { alert('PDF export failed.'); }
  finally { if (btn) { btn.style.pointerEvents = 'auto'; btn.innerHTML = oh; } }
}

export function handleCloseWithBackup() {
  flushDebounced();
  const backup = { version: 1, exportType: 'todo-complete-backup', exportedAt: new Date().toISOString(), entries: {}, weeks: {} };
  for (const k of appStorage.keys()) {
    if (k.startsWith(KEYS.WEEK_PREFIX)) { try { backup.weeks[k.slice(4)] = JSON.parse(appStorage.getItem(k)); } catch {} }
    else if (/^td_\d{4}-\d{2}-\d{2}$/.test(k)) { try { backup.entries[k.slice(3)] = JSON.parse(appStorage.getItem(k)); } catch {} }
  }
  const c = ((parseInt(appStorage.getItem(KEYS.BACKUP_COUNTER) || '0', 10) || 0) % 3) + 1;
  appStorage.setItem(KEYS.BACKUP_COUNTER, String(c));
  downloadJsonFile(backup, `backup${c}.json`);
  emit('ui:toast', `\ud83d\udcbe backup${c}.json saved. You can close this tab.`);
  setTimeout(() => { try { window.close(); } catch {} }, 600);
}

export function initBackupAndTimeMachine() {
  document.getElementById('btnTimeMachineClose')?.addEventListener('click', closeTimeMachineModal);
  document.getElementById('btnTimeMachineFooterClose')?.addEventListener('click', closeTimeMachineModal);
  document.getElementById('btnTakeManualSnapshot')?.addEventListener('click', createManualSnapshot);
  document.getElementById('timeMachineOverlay')?.addEventListener('click', (e) => {
    if (e.target.id === 'timeMachineOverlay') closeTimeMachineModal();
  });
  scheduleIdleAutoSnapshot();
}
