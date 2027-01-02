/** Fast unified core runtime for Task Planner (zero data loss, zero visual delta). */
export const KEYS = {
  STORAGE_PREFIX: 'td_', WEEK_PREFIX: 'tdw_', EISEN_PREFIX: 'td_eisen_', PERT_PREFIX: 'td_pert_', PJ_PREFIX: 'td_pj_',
  THEME: 'td_theme', FILE_PREFIX: 'td_file_prefix', STATS_COLLAPSED: 'td_stats_collapsed', PERT_COLLAPSED: 'td_pert_collapsed',
  UI_SECTIONS: 'td_ui_section_states', HABITS_LEGACY: 'td_habits', HABITS_LIST: 'tp_habits_list',
  DESTINATION_TIMES: 'td_destination_times', BACKUP_COUNTER: 'td_backup_counter', LEARNING_TYPE: 'td_learning_last_type',
  LEARNING_BATCH_MICRO: 'td_learning_batch_micro',
  DECKS: 'td_decks', DECK_USAGE: 'td_deck_usage', EISEN_TEMPLATE: 'td_eisen_template', EISEN_PRESETS: 'td_eisen_presets',
  CONTACTS: 'tp_contacts', PEOPLE_META: 'tp_people_meta', TASK_LOCATIONS: 'tp_task_locations',
  DELETED_TASK_IDS: 'tp_deleted_task_ids', DELETED_LEARNING_IDS: 'tp_deleted_learning_ids', NORMALIZED_FLAG: 'tp_entity_normalized_v1',
  AUTH_USERS: 'tp_auth_users_v2', AUTH_SESSION: 'tp_auth_active_user_v2',
  KEY_TIMESTAMPS: 'tp_key_timestamps', KEY_DELETED: 'tp_key_deleted', LAST_SNAPSHOT_DATE: 'tp_last_snapshot_date',
  CAL_EXPANDED: 'tp_calendar_expanded', MOBILE_TAB: 'tp_mobile_tab',
  IC_THOUGHTS: 'tp_ic_thoughts', IC_THOUGHT_HISTORY: 'tp_ic_thoughtHistory',
  IC_PRACTICES: 'tp_ic_practices', IC_PRACTICE_HISTORY: 'tp_ic_practiceHistory',
  IC_CHECKINS: 'tp_ic_checkins', IC_EVIDENCE: 'tp_ic_evidence',
  IC_SET_QUALITIES: 'tp_ic_set_qualities', IC_SET_MINDMAPS: 'tp_ic_set_mindmaps',
  IC_SET_CHAINS: 'tp_ic_set_chains', IC_SET_KEEPBOXES: 'tp_ic_set_keepboxes',
  IC_SET_APP: 'tp_ic_set_app', IC_DELETED: 'tp_ic_deleted'
};

export const IDB_CONFIG = {
  KV_DB: 'TaskPlannerIndexedDB', KV_VERSION: 1, KV_STORE: 'kv',
  SNAP_DB: 'TaskPlannerSnapshots', SNAP_VERSION: 1, SNAP_STORE: 'snapshots',
  MAX_ROLLING_SNAPSHOTS: 7, MAX_MANUAL_SNAPSHOTS: 5
};

export const SUPABASE_CONFIG = {
  url: 'https://sjstevixlkbvywfynqwg.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqc3Rldml4bGtidnl3ZnlucXdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1MDgzNDMsImV4cCI6MjEwNjA4NDM0M30.xHtuWIppevF37htPaaFT4IXhvqygQ5yCCrIG5TuuhqM'
};

export const MIME = {
  TASK: 'application/x-td-task', LEARNING: 'application/x-td-learning',
  EISEN: 'application/x-eisen-item', WTB_TASK: 'application/x-wtb-task', WTB_BATCH: 'application/x-wtb-batch'
};

export const DEBOUNCE_MS = 400;
export const MAX_UNDO = 30;
export const THEMES = ['light', 'dark', 'oled'];
export const TASK_PLACEHOLDER = 'Task title\u2026\n\nTip: use **bold**, *italic*, `code`, - lists, and [links](url)';
export const LEARNING_TYPES = ['text', 'youtube', 'link', 'file'];

export const TIMEBLOCK_DEFS = [
  { id: 'unscheduled', label: 'Unscheduled / Anytime', shortLabel: 'Anytime', startHour: null, tag: '' },
  { id: '0', label: '0-3 (12 AM - 3 AM)', shortLabel: '0-3', startHour: 0, tag: '@0' },
  { id: '3', label: '3-6 (3 AM - 6 AM)', shortLabel: '3-6', startHour: 3, tag: '@3' },
  { id: '6', label: '6-9 (6 AM - 9 AM)', shortLabel: '6-9', startHour: 6, tag: '@6' },
  { id: '9', label: '9-12 (9 AM - 12 PM)', shortLabel: '9-12', startHour: 9, tag: '@9' },
  { id: '12', label: '12-15 (12 PM - 3 PM)', shortLabel: '12-15', startHour: 12, tag: '@12' },
  { id: '15', label: '15-18 (3 PM - 6 PM)', shortLabel: '15-18', startHour: 15, tag: '@15' },
  { id: '18', label: '18-21 (6 PM - 9 PM)', shortLabel: '18-21', startHour: 18, tag: '@18' },
  { id: '21', label: '21-24 (9 PM - 12 AM)', shortLabel: '21-24', startHour: 21, tag: '@21' }
];

export const QUADRANT_KEYS = ['do_now', 'do_later', 'delegate', 'delete'];
export const DEFAULT_QUAD_LABELS = { do_now: 'Do it now', do_later: 'Do it later', delegate: 'Delegate', delete: 'Delete' };
export const DEFAULT_SUB_LABELS = ['My court', 'Others court', 'On-going', 'Ending'];
export const EISEN_TAGS = ['nothing', 'whatsapp', 'call', 'email', 'say', 'visit', 'work', 'check', 'meeting', 'escalate'];
export const TAG_META = {
  nothing: { icon: '\u26aa', label: 'Nothing' }, whatsapp: { icon: '\ud83d\udcac', label: 'WhatsApp' },
  call: { icon: '\ud83d\udcde', label: 'Call' }, email: { icon: '\u2709\ufe0f', label: 'Email' },
  say: { icon: '\ud83d\udde3\ufe0f', label: 'Say' }, visit: { icon: '\ud83d\udccd', label: 'Visit' },
  work: { icon: '\ud83d\udcbc', label: 'Work' }, check: { icon: '\u2705', label: 'Check' },
  meeting: { icon: '\ud83d\udcc5', label: 'Meeting' }, escalate: { icon: '\ud83d\udea8', label: 'Escalate' }
};
export const TAG_RANK = { work: 10, check: 9, meeting: 8, visit: 7, escalate: 6, email: 5, call: 4, whatsapp: 3, say: 2, nothing: 0 };
export const DEFAULT_BUILTIN_PRESETS = [
  { id: 'preset_work_focus', name: 'Work Focus', tags: ['work'], statuses: ['0'], completed: false, justStart: true, isDefault: true },
  { id: 'preset_all_tasks', name: 'All Tasks', tags: [], statuses: [], completed: false, justStart: false, isDefault: false },
  { id: 'preset_say_court', name: 'Say & My Court', tags: ['say'], statuses: ['0'], completed: true, justStart: true, isDefault: false }
];

export const PJ_TAGS = ['family', 'friend', 'work', 'colleague', 'client', 'mentor', 'neighbor', 'community', 'doctor', 'service', 'school', 'vip', 'acquaintance', 'spiritual', 'fitness', 'other'];
export const PJ_TAG_META = {
  family: { icon: '\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67', label: 'Family' }, friend: { icon: '\ud83e\udd1d', label: 'Friend' },
  work: { icon: '\ud83d\udcbc', label: 'Work' }, colleague: { icon: '\ud83d\udc54', label: 'Colleague' },
  client: { icon: '\ud83d\udcbc', label: 'Client' }, mentor: { icon: '\ud83c\udf93', label: 'Mentor' },
  neighbor: { icon: '\ud83c\udfe1', label: 'Neighbor' }, community: { icon: '\ud83e\udd32', label: 'Community' },
  doctor: { icon: '\ud83e\ude7a', label: 'Doctor / Health' }, service: { icon: '\ud83d\udee0', label: 'Service' },
  school: { icon: '\ud83c\udf92', label: 'School / College' }, vip: { icon: '\u2605', label: 'VIP / Priority' },
  acquaintance: { icon: '\ud83d\udc4b', label: 'Acquaintance' }, spiritual: { icon: '\ud83d\udd49', label: 'Spiritual' },
  fitness: { icon: '\ud83c\udfc3', label: 'Fitness / Sports' }, other: { icon: '\ud83c\udff7', label: 'Other' }
};
export const PJ_RELATION_OPTIONS = [
  'Uncle', 'Aunt', 'Brother', 'Sister', 'Brother-in-law', 'Sister-in-law', 'Father', 'Mother',
  'Father-in-law', 'Mother-in-law', 'Son', 'Daughter', 'Son-in-law', 'Daughter-in-law',
  'Cousin', 'Nephew', 'Niece', 'Grandfather', 'Grandmother', 'Grandson', 'Granddaughter',
  'Husband', 'Wife', 'Partner', 'Fianc\u00e9', 'Fianc\u00e9e', 'Friend', 'Best friend',
  'Colleague', 'Manager', 'Report', 'Client', 'Vendor', 'Neighbor', 'Landlord', 'Tenant',
  'Doctor', 'Teacher', 'Mentor', 'Student', 'Acquaintance'
];
export const PJ_DEMEANOR_OPTIONS = [
  'Friendly', 'Warm', 'Kind', 'Helpful', 'Talkative', 'Reserved', 'Quiet', 'Shy',
  'Neutral', 'Professional', 'Formal', 'Casual', 'Direct', 'Blunt', 'Suspicious',
  'Cold', 'Distant', 'Hostile', 'Anxious', 'Confident', 'Charming'
];
export const PJ_SEARCH_GROUPS = {
  person: ['Name', 'Nickname', 'Relation', 'Birthday'],
  place: ['Native place', 'Home address', 'Context', 'Venue', 'City'],
  notes: ['Topics', 'Summary', 'Notes', 'Gifts', 'Appearance', 'Demeanor', 'Trust level', 'Time', 'Tags'],
  followup: ['Follow-up', 'Follow-up action'],
  contact: ['Phone', 'Email']
};
export const ACTIVITY_COLORS = [
  '#2563eb', '#dc2626', '#16a34a', '#ea580c', '#0891b2', '#ca8a04', '#db2777', '#65a30d', '#0d9488', '#4f46e5',
  '#b45309', '#059669', '#e11d48', '#0284c7', '#d97706', '#a16207', '#be123c', '#1d4ed8', '#15803d', '#7c2d12'
];
export const ENTITY_PREFIX_RE = /^(td_|tdw_|tp_|tsk_|lrn_|ctc_|int_|hdef_|hlog_|note_)/;

// ============================================================================
// STORE & PUBSUB
// ============================================================================
const listeners = new Map();
const flushHandlers = new Set();

export const state = {
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth() + 1,
  selectedDateStr: '',
  selectedWeekId: null,
  selectionMode: 'daily',
  selectedHabit: null,
  viewMode: 'main',
  deckFilter: '',
  activeTaskId: null,
  isUpdatingFromCode: false,
  currentDataCache: null,
  selectedTaskIds: new Set(),
  selectedLearningKeys: new Set(),
  selectedEisenIds: new Set(),
  selectedEisenSourceIds: new Set(),
  currentTaskDeferMult: 1,
  currentLearningDeferMult: 1,
  textCalendarMode: false,
  pendingSyncMutations: false,
  sessionStartMs: Date.now(),
  undoRestoredLearnings: new Map(),
  mobileTab: (() => { try { const t = localStorage.getItem('tp_mobile_tab'); return ['today', 'calendar', 'tasks', 'learnings', 'more'].includes(t) ? t : 'today'; } catch { return 'today'; } })(),
  mobileSubview: '',
  mobileWeekFocusDate: ''
};

export function on(topic, fn) {
  let s = listeners.get(topic);
  if (!s) { s = new Set(); listeners.set(topic, s); }
  s.add(fn);
  return () => s.delete(fn);
}

export function emit(topic, payload) {
  const s = listeners.get(topic);
  if (!s) return;
  for (const fn of s) { try { fn(payload); } catch (e) { console.error(`[Store:${topic}]`, e); } }
}

export function registerFlushHandler(fn) {
  flushHandlers.add(fn);
  return () => flushHandlers.delete(fn);
}

export function flushDebounced() {
  for (const fn of flushHandlers) { try { fn(); } catch (e) { console.error('[Flush]', e); } }
}

export function isUserEditing() {
  const elNode = document.activeElement;
  if (!elNode) return false;
  return !!(elNode.tagName === 'INPUT' || elNode.tagName === 'TEXTAREA' || elNode.tagName === 'SELECT' ||
    elNode.isContentEditable || elNode.closest?.('.editing, .task-item.task-draft, #learningModalOverlay.active'));
}

// ============================================================================
// UTILITIES & MARKDOWN & CRYPTO
// ============================================================================
export const formatDateStr = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
export function getTodayStr() { const n = new Date(); return formatDateStr(n.getFullYear(), n.getMonth() + 1, n.getDate()); }
state.selectedDateStr = getTodayStr();
export const getDaysInMonth = (y, m) => new Date(y, m, 0).getDate();
export const getFirstDayOffset = (y, m) => (new Date(y, m - 1, 1).getDay() + 6) % 7;

export function getFormattedDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

export function getShortDate(s) {
  const [, m, d] = s.split('-').map(Number);
  return new Date(2000, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function addDaysToDateStr(s, days) {
  const d = new Date(`${s}T00:00:00`);
  d.setDate(d.getDate() + days);
  return formatDateStr(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function computeWeeksForMonth(y, m) {
  const dim = getDaysInMonth(y, m), firstOff = getFirstDayOffset(y, m), weeks = [];
  let wkNum = 1, day = 1;
  while (day <= dim) {
    const startDay = day, endDay = Math.min(dim, startDay + (weeks.length === 0 ? 7 - firstOff : 7) - 1);
    const id = `${y}-${String(m).padStart(2, '0')}-W${wkNum}`, dates = [];
    for (let dd = startDay; dd <= endDay; dd++) dates.push(formatDateStr(y, m, dd));
    weeks.push({ id, weekNum: wkNum, startDay, endDay, dates, rangeLabel: `${startDay}-${endDay}` });
    day = endDay + 1; wkNum++;
  }
  return weeks;
}

export function getWeekLabel(wid) {
  const m = /^(\d{4})-(\d{2})-W(\d+)$/.exec(wid || '');
  if (!m) return wid || '';
  return `Week ${m[3]} \u00b7 ${new Date(+m[1], +m[2] - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
}

export const genUniqueId = (prefix = 't_') => `${prefix}${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export function escapeHtml(t) {
  if (t === null || t === undefined) return '';
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
export const escapeAttr = (s) => escapeHtml(String(s ?? '')).replace(/"/g, '&quot;');
export const firstLineOf = (t) => (t === undefined || t === null) ? '' : String(t).split('\n')[0].trim();

export function getTaskStats(data) {
  const tasks = data?.tasks || [];
  let done = 0;
  for (let i = 0; i < tasks.length; i++) if (tasks[i].status === 'done') done++;
  return { total: tasks.length, done, pending: tasks.length - done, rate: tasks.length ? Math.round((done / tasks.length) * 100) : 0 };
}

const formatMdInline = (s) => s
  .replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>')
  .replace(/__([^_\n]+?)__/g, '<strong>$1</strong>')
  .replace(/~~([^~\n]+?)~~/g, '<del>$1</del>')
  .replace(/(^|[^*\w])\*([^*\n\s][^*\n]*?)\*(?!\w)/g, '$1<em>$2</em>')
  .replace(/(^|[^_\w])_([^_\n\s][^_\n]*?)_(?!\w)/g, '$1<em>$2</em>')
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, rawUrl) => {
    const safe = /^(https?:|mailto:|tel:|\/|#)/i.test(rawUrl.trim()) ? rawUrl.trim() : '#';
    return `<a href="${safe}" target="_blank" rel="noopener">${label}</a>`;
  });

export function renderInlineMarkdown(text) {
  if (text === undefined || text === null || text === '') return '';
  return formatMdInline(escapeHtml(String(text)).replace(/\r\n/g, ' ').replace(/[\r\n]+/g, ' '))
    .replace(/`([^`\n]+?)`/g, '<code>$1</code>');
}

export function renderMarkdown(text) {
  if (text === undefined || text === null || text === '') return '';
  let s = escapeHtml(String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n'));
  const codeBlocks = [], inlineCodes = [];
  s = s.replace(/```([\s\S]*?)```/g, (_, c) => {
    codeBlocks.push(`<pre><code>${c.replace(/^\n+/, '').replace(/\n+$/, '')}</code></pre>`);
    return `\u0001CB${codeBlocks.length - 1}\u0001`;
  }).replace(/`([^`\n]+)`/g, (_, c) => {
    inlineCodes.push(`<code>${c}</code>`);
    return `\u0001IC${inlineCodes.length - 1}\u0001`;
  });
  s = formatMdInline(s);

  const out = [];
  let listBuf = null;
  const flush = () => { if (listBuf) { out.push(`<ul>${listBuf.join('')}</ul>`); listBuf = null; } };
  for (const line of s.split('\n')) {
    const lm = line.match(/^\s*[-*] (.+)$/);
    if (lm) { (listBuf ||= []).push(`<li>${lm[1]}</li>`); continue; }
    const hm = line.match(/^(#{1,3}) (.+)$/);
    if (hm) { flush(); out.push(`<h${hm[1].length + 1}>${hm[2]}</h${hm[1].length + 1}>`); continue; }
    flush();
    out.push(line.trim() === '' ? '\u0003' : line);
  }
  flush();
  return out.join('\n').split('\u0003').map((p) => {
    const t = p.trim();
    if (!t) return '';
    return (/^<(h[1-6]|ul|ol|pre|blockquote|li)/.test(t) || /^\u0001(CB|IC)\d+\u0001$/.test(t)) ? t : `<p>${t.replace(/\n/g, '<br>')}</p>`;
  }).join('').replace(/\u0001CB(\d+)\u0001/g, (_, i) => codeBlocks[+i]).replace(/\u0001IC(\d+)\u0001/g, (_, i) => inlineCodes[+i]);
}

export function formatMinutes(mins) {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  if (!m) return '';
  const h = Math.floor(m / 60), rem = m % 60;
  return !h ? `${m}m` : (rem ? `${h}h ${rem}m` : `${h}h`);
}

export function getDeferMultiplierSelectHtml(selectId, currentVal = 1) {
  const v = parseInt(currentVal, 10) || 1;
  return `<select class="defer-multiplier-select" id="${selectId}" title="Move multiplier (1x, 2x, 3x, 4x)" aria-label="Move multiplier">${[1, 2, 3, 4]
    .map((n) => `<option value="${n}"${v === n ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
}

export function renderDeferGroupHtml(selectId, attrName, mult, includeMonthNeg = false) {
  const steps = includeMonthNeg ? [[-1, '\u22121d'], [-7, '\u22121w'], [-30, '\u22121m'], [1, '+1d'], [7, '+1w'], [30, '+1m']]
    : [[-7, '\u22121w'], [-1, '\u22121d'], [1, '+1d'], [7, '+1w'], [30, '+1m']];
  return `<div class="task-defer-group">${getDeferMultiplierSelectHtml(selectId, mult)}${steps.map(([d, lbl]) =>
    `<button class="task-defer-btn${d < 0 ? ' neg' : ''}" data-${attrName} data-days="${d}">${lbl}</button>`).join('')}</div>`;
}

export function debounce(fn, ms = 300) {
  let timer = null;
  const wrapped = (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
  wrapped.cancel = () => clearTimeout(timer);
  return wrapped;
}

const SHA256_K = [
  1116352408, 1899447441, 3049323471, 3921009573, 961987163, 1508970993, 2453635748, 2870763221,
  3624381080, 310598401, 607225278, 1426881987, 1925078388, 2162078206, 2614888103, 3248222580,
  3835390401, 4022224774, 264347078, 604807628, 770255983, 1249150122, 1555081692, 1996064986,
  2554220582, 2821834349, 2952996808, 3210303673, 3489299418, 3653835147, 3986341275, 4125299520,
  24669489, 396058241, 530742520, 730070216, 1048294686, 1561793746, 1620011102, 1813735846,
  2120023414, 2200785618, 2599740120, 2636506518, 2728421817, 3042858118, 3317780838, 3451602015,
  3594855634, 3801452691, 4195328474, 434288540, 582869504, 765228020, 936834070, 1113975101,
  1409587022, 1684307685, 1845489682, 2174372528, 2384958683, 2741495026, 2901305313, 3259930810,
  3445851724, 3687524856, 3840294744, 4194528374
];

function coreSha256Sync(message, v1Quirk = false) {
  const add = (x, y) => { const l = (x & 0xffff) + (y & 0xffff); return (((x >> 16) + (y >> 16) + (l >> 16)) << 16) | (l & 0xffff); };
  const S = (x, n) => (x >>> n) | (x << (32 - n));
  const bin = [], len = message.length * 8;
  for (let i = 0; i < len; i += 8) bin[i >> 5] |= (message.charCodeAt(i / 8) & 0xff) << (24 - (i % 32));
  bin[len >> 5] |= 0x80 << (24 - (len % 32));
  bin[((len + 64 >> 9) << 4) + 15] = len;
  const H = [1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225], W = new Array(64);
  for (let i = 0; i < bin.length; i += 16) {
    let [a, b, c, d, e, f, g, h] = H;
    for (let j = 0; j < 64; j++) {
      W[j] = j < 16 ? (bin[j + i] || 0) : add(add(add(S(W[j - 2], 17) ^ S(W[j - 2], 19) ^ (W[j - 2] >>> 10), W[j - 7]), S(W[j - 15], 7) ^ S(W[j - 15], 18) ^ (W[j - 15] >>> 3)), W[j - 16]);
      const t1 = add(add(add(add(h, S(e, 6) ^ S(e, 11) ^ S(e, 25)), (e & f) ^ (~e & g)), SHA256_K[j]), W[j]);
      const t2 = add(S(a, 2) ^ S(a, 13) ^ S(a, 22), (a & b) ^ (a & c) ^ (b & c));
      h = g; g = f; f = e; e = add(d, t1); d = c; c = b; b = a; a = add(t1, t2);
    }
    H[0] = add(a, H[0]); H[1] = add(b, H[1]); H[2] = add(c, H[2]); H[3] = add(d, H[3]);
    H[4] = add(e, H[4]); H[5] = add(v1Quirk ? g : f, H[5]); H[6] = add(g, H[6]); H[7] = add(h, H[7]);
  }
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 32; i++) out += hex[(H[i >> 2] >> ((3 - (i % 4)) * 8 + 4)) & 0xf] + hex[(H[i >> 2] >> ((3 - (i % 4)) * 8)) & 0xf];
  return out;
}

export async function sha256(message) {
  try {
    if (globalThis.crypto?.subtle?.digest) {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(message));
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {}
  return coreSha256Sync(message, false);
}
export const sha256V1LegacyCompat = (message) => coreSha256Sync(message, true);

// ============================================================================
// DOM HELPERS, TOASTS, MODALS, POPOVER & EXPORTERS
// ============================================================================
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'className' || k === 'class') node.className = v;
    else if (k === 'dataset') Object.entries(v).forEach(([dk, dv]) => { if (dv !== undefined) node.dataset[dk] = String(dv); });
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k in node && k !== 'list' && k !== 'type' && typeof v === 'boolean') node[k] = v;
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  const append = (c) => {
    if (Array.isArray(c)) c.forEach(append);
    else if (c !== undefined && c !== null && c !== false) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  };
  children.forEach(append);
  return node;
}

let toastTimer = null, savedTimer = null;
export function showToast(msg) {
  const box = document.getElementById('copyToast');
  if (!box) return;
  box.textContent = msg; box.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => box.classList.remove('visible'), 2600);
}
export function showSavingPending() {
  const ind = document.getElementById('saveIndicator');
  if (!ind) return;
  ind.textContent = '\u2026 Saving'; ind.classList.add('visible', 'saving'); clearTimeout(savedTimer);
}
export function showSaved() {
  const ind = document.getElementById('saveIndicator');
  if (!ind) return;
  ind.textContent = '\u2713 Saved'; ind.classList.remove('saving'); ind.classList.add('visible');
  clearTimeout(savedTimer); savedTimer = setTimeout(() => ind.classList.remove('visible'), 1400);
}
export function copyToClipboard(text, toastMsg = '\ud83d\udccb Path copied!') {
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => showToast(toastMsg)).catch(() => fallbackCopy(text, toastMsg));
  else fallbackCopy(text, toastMsg);
}
function fallbackCopy(text, toastMsg) {
  const ta = el('textarea', { value: text, style: { position: 'fixed', opacity: '0' } });
  document.body.append(ta); ta.select();
  try { document.execCommand('copy'); } catch {}
  ta.remove(); showToast(toastMsg);
}
on('ui:toast', showToast); on('ui:saving', showSavingPending); on('ui:saved', showSaved);

export function openMobileActionSheet(title, bodyHtml, onReady = null) {
  const ov = document.getElementById('mobileActionSheetOverlay'), tEl = document.getElementById('mobileActionSheetTitle'), bEl = document.getElementById('mobileActionSheetBody');
  if (!ov || !bEl) return;
  if (tEl) tEl.textContent = title || 'Actions';
  bEl.innerHTML = bodyHtml || '';
  ModalStack.open('mobileActionSheetOverlay', () => { bEl.innerHTML = ''; ModalStack.close('mobileActionSheetOverlay'); });
  onReady?.(bEl, () => ModalStack.close('mobileActionSheetOverlay'));
}
export function closeMobileActionSheet() { ModalStack.close('mobileActionSheetOverlay'); }

export const ModalStack = {
  stack: [],
  open(overlayId, onClose) {
    const ov = typeof overlayId === 'string' ? document.getElementById(overlayId) : overlayId;
    if (!ov) return;
    ov.classList.remove('hidden'); ov.classList.add('active', 'visible');
    if (ov.style.display === 'none') ov.dataset.flexDisplay = '1';
    if (ov.style.display === 'none' || ov.dataset.flexDisplay !== undefined) ov.style.display = 'flex';
    this.stack = this.stack.filter((x) => x.el !== ov);
    this.stack.push({ el: ov, onClose });
  },
  close(overlayId) {
    const ov = typeof overlayId === 'string' ? document.getElementById(overlayId) : overlayId;
    if (!ov) return;
    const entry = this.stack.find((x) => x.el === ov);
    this.stack = this.stack.filter((x) => x.el !== ov);
    ov.classList.remove('active', 'visible');
    if (ov.dataset.flexDisplay !== undefined) ov.style.display = 'none';
    entry?.onClose?.();
  },
  top() { return this.stack[this.stack.length - 1] || null; },
  closeTop() { const top = this.top(); if (!top) return false; this.close(top.el); return true; }
};

export const PopManager = {
  active: null,
  show(menuEl, anchorEl, { preferBelow = true, alignRight = false, onClose = null } = {}) {
    this.hide();
    if (!menuEl || !anchorEl) return;
    menuEl.hidden = false; menuEl.style.display = 'flex'; menuEl.style.position = 'fixed'; menuEl.style.zIndex = '99999';
    const ar = anchorEl.getBoundingClientRect(), mr = menuEl.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    let top = preferBelow ? ar.bottom + 4 : ar.top - mr.height - 4;
    if (top + mr.height > vh - 10) top = Math.max(8, ar.top - mr.height - 4);
    const left = Math.max(8, Math.min(vw - mr.width - 8, alignRight ? ar.right - mr.width : ar.left));
    menuEl.style.top = `${top}px`; menuEl.style.left = `${left}px`;
    this.active = { menuEl, anchorEl, onClose };
  },
  isOpen() { return Boolean(this.active); },
  closeCurrent() { this.hide(); },
  hide() {
    if (!this.active) return;
    const { menuEl, onClose } = this.active;
    this.active = null;
    if (menuEl) { menuEl.hidden = true; menuEl.style.display = 'none'; }
    onClose?.();
  }
};
document.addEventListener('pointerdown', (e) => {
  if (!PopManager.active) return;
  const { menuEl, anchorEl } = PopManager.active;
  if (!menuEl.contains(e.target) && !anchorEl?.contains(e.target)) PopManager.hide();
});

const loadedScripts = new Map();
export function loadScriptOnce(src) {
  if (loadedScripts.has(src)) return loadedScripts.get(src);
  const p = new Promise((res, rej) => document.head.append(el('script', { src, onLoad: () => res(), onError: () => rej(new Error(`Failed to load ${src}`)) })));
  loadedScripts.set(src, p);
  return p;
}

export async function exportElementPng(element, filename, { scale = 2.5, width = null, clonePrepare = null } = {}) {
  if (!globalThis.html2canvas) await loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  const holder = el('div', { style: { position: 'fixed', left: '-10000px', top: '0', zIndex: '-1', ...(width ? { width: `${width}px` } : {}) } });
  const clone = element.cloneNode(true);
  clonePrepare?.(clone);
  holder.append(clone); document.body.append(holder);
  try {
    const rect = holder.getBoundingClientRect();
    const safeScale = Math.max(1, Math.min(scale, 16000 / Math.max(rect.width || 1, rect.height || 1)));
    const canvas = await globalThis.html2canvas(holder, { scale: safeScale, useCORS: true, backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--card-bg').trim() || '#ffffff' });
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    try {
      if (blob && navigator.clipboard?.write && globalThis.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        return emit('ui:toast', '\ud83d\udcf8 Image copied to clipboard!');
      }
    } catch {}
    const url = URL.createObjectURL(blob), a = el('a', { href: url, download: filename });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    emit('ui:toast', `\ud83d\udcbe Downloaded ${filename}`);
  } finally { holder.remove(); }
}

export async function exportContainerPdf(container, filename) {
  await Promise.all([
    globalThis.html2canvas ? null : loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'),
    globalThis.jspdf?.jsPDF ? null : loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
  ]);
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#f2f3f6';
  const canvas = await globalThis.html2canvas(container, { scale: 2, useCORS: true, backgroundColor: bg });
  const pdf = new globalThis.jspdf.jsPDF({ orientation: canvas.width > canvas.height ? 'landscape' : 'portrait', unit: 'px', format: [canvas.width, canvas.height] });
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, canvas.width, canvas.height);
  pdf.save(filename);
}

// ============================================================================
// STORAGE, REVISION-INDEXED CACHES, IDB HYDRATION & UNDO/REDO
// ============================================================================
export function isSyncableKey(k) {
  if (!k || typeof k !== 'string' || k.startsWith('_')) return false;
  if (k.startsWith('tp_auth_') || k.startsWith('td_auth_') || k === KEYS.AUTH_USERS || k === KEYS.AUTH_SESSION) return false;
  if (k === KEYS.KEY_TIMESTAMPS || k === KEYS.KEY_DELETED) return false;
  return k.startsWith('td_') || k.startsWith('tdw_') || k.startsWith('tp_ic_') || k.startsWith('tp_contacts') || k.startsWith('tp_people_meta') ||
    k.startsWith('tp_eisen_presets') || k.startsWith('tp_habits_list') || k === KEYS.DELETED_TASK_IDS ||
    k === KEYS.DELETED_LEARNING_IDS || k === KEYS.TASK_LOCATIONS || k === KEYS.NORMALIZED_FLAG || /^(tsk_|lrn_|ctc_|int_|hdef_|hlog_|note_)/.test(k);
}

const cache = new Map();
let cachedKeys = null, kvDb = null, mutationHook = null;
let dataRev = 0, dayCacheRev = -1;
const dayCache = new Map();
let learningIdx = null, learningIdxRev = -1;
let decksCache = null, decksCacheRev = -1;
let pjFuIdx = null, pjFuIdxRev = -1;
let cachedTaskLocRaw = null, cachedTaskLocMap = null, dateToTasksIndex = null;
let cachedDelRaw = null, cachedDelMap = null;
const undoStack = [];
let redoStack = [], undoToastTimer = null;

function bumpRev() { dataRev++; cachedKeys = null; }

export function getJsonLS(key, fb = {}) { try { return JSON.parse(globalThis.localStorage?.getItem(key) || 'null') || fb; } catch { return fb; } }
export function setJsonLS(key, obj) { try { globalThis.localStorage?.setItem(key, JSON.stringify(obj)); } catch {} }
export const getLocalTimestamps = () => getJsonLS(KEYS.KEY_TIMESTAMPS, {});
export function setLocalKeyTimestamp(key, ts) {
  if (!key) return;
  const map = getLocalTimestamps(); map[key] = ts || Date.now(); setJsonLS(KEYS.KEY_TIMESTAMPS, map);
}
export const getLocalDeletedKeys = () => getJsonLS(KEYS.KEY_DELETED, {});
export function recordLocalDeletedKey(key, ts) {
  if (!key) return;
  const map = getLocalDeletedKeys(); map[key] = ts || Date.now(); setJsonLS(KEYS.KEY_DELETED, map);
}
export function clearLocalDeletedKey(key) {
  if (!key) return;
  const map = getLocalDeletedKeys(); if (map[key]) { delete map[key]; setJsonLS(KEYS.KEY_DELETED, map); }
}

// Default pre-lazy mutation hook ensures edits during first ms still get cloud-synced
let customHook = null;
export function setStorageMutationHook(fn) { customHook = fn; }
const defaultMutationHook = (op, k, v) => {
  if (customHook) return customHook(op, k, v);
  if (!isSyncableKey(k)) return;
  const now = Date.now();
  if (op === 'set') { clearLocalDeletedKey(k); setLocalKeyTimestamp(k, now); }
  else if (op === 'remove') recordLocalDeletedKey(k, now);
  state.pendingSyncMutations = true;
};

function prePopulateCache() {
  try {
    const ls = globalThis.localStorage;
    for (let i = 0; ls && i < ls.length; i++) {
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
      if (!req.result.objectStoreNames.contains(IDB_CONFIG.KV_STORE)) req.result.createObjectStore(IDB_CONFIG.KV_STORE, { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}
const kvPut = (k, v) => { if (kvDb) try { kvDb.transaction(IDB_CONFIG.KV_STORE, 'readwrite').objectStore(IDB_CONFIG.KV_STORE).put({ key: String(k), value: String(v) }); } catch {} };
const kvDelete = (k) => { if (kvDb) try { kvDb.transaction(IDB_CONFIG.KV_STORE, 'readwrite').objectStore(IDB_CONFIG.KV_STORE).delete(String(k)); } catch {} };
const getKeysList = () => (!cachedKeys || cachedKeys.length !== cache.size) ? (cachedKeys = Array.from(cache.keys())) : cachedKeys;

export const appStorage = {
  get length() { return cache.size; },
  key(index) { return (index >= 0 && index < cache.size) ? (getKeysList()[index] ?? null) : null; },
  keys() { return getKeysList(); },
  getItem(key) {
    const k = String(key);
    if (cache.has(k)) return cache.get(k);
    try { const val = globalThis.localStorage?.getItem(k); if (val !== null && val !== undefined) { cache.set(k, val); return val; } } catch {}
    return null;
  },
  setItem(key, value, { silent = false } = {}) {
    const k = String(key), v = String(value);
    if (cache.get(k) !== v) bumpRev();
    cache.set(k, v);
    try { globalThis.localStorage?.setItem(k, v); } catch {}
    kvPut(k, v);
    if (!silent) defaultMutationHook('set', k, v);
  },
  removeItem(key, { silent = false } = {}) {
    const k = String(key);
    if (cache.has(k)) bumpRev();
    cache.delete(k);
    try { globalThis.localStorage?.removeItem(k); } catch {}
    kvDelete(k);
    if (!silent) defaultMutationHook('remove', k);
  },
  clear() {
    const ks = getKeysList().slice();
    cache.clear(); bumpRev();
    ks.forEach((k) => { try { globalThis.localStorage?.removeItem(k); } catch {} });
    if (kvDb) try { kvDb.transaction(IDB_CONFIG.KV_STORE, 'readwrite').objectStore(IDB_CONFIG.KV_STORE).clear(); } catch {}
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
    let changed = false;
    if (records.length) {
      for (const r of records) {
        if (!r || r.key === undefined) continue;
        const sk = String(r.key), sv = String(r.value);
        if (!cache.has(sk)) {
          cache.set(sk, sv); changed = true;
          try { globalThis.localStorage?.setItem(sk, sv); } catch {}
        } else if (sk === KEYS.AUTH_USERS) {
          try {
            const c = JSON.parse(cache.get(sk) || '[]'), idbU = JSON.parse(sv || '[]');
            if (c.length && c[0].isDefault && idbU.length && !idbU[0].isDefault) {
              cache.set(sk, sv); changed = true;
              try { globalThis.localStorage?.setItem(sk, sv); } catch {}
            }
          } catch {}
        }
      }
      for (const [k, v] of cache.entries()) kvPut(k, v);
    } else if (cache.size) {
      await new Promise((res, rej) => {
        const tx = kvDb.transaction(IDB_CONFIG.KV_STORE, 'readwrite'), st = tx.objectStore(IDB_CONFIG.KV_STORE);
        for (const [k, v] of cache.entries()) st.put({ key: k, value: String(v) });
        tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error);
      });
    }
    if (changed) { bumpRev(); emit('idb:ready', true); }
    globalThis.dispatchEvent?.(new CustomEvent('td-idb-ready'));
    return true;
  } catch (err) {
    console.warn('IndexedDB unavailable, using localStorage fallback:', err);
    prePopulateCache(); bumpRev();
    emit('idb:ready', false);
    globalThis.dispatchEvent?.(new CustomEvent('td-idb-ready'));
    return false;
  }
})();
globalThis.__taskPlannerIDBReady = idbReadyPromise;

export function iterateDateKeys(fn) {
  for (const k of appStorage.keys()) {
    if (!k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) continue;
    const ds = k.slice(KEYS.STORAGE_PREFIX.length);
    if (/^\d{4}-\d{2}-\d{2}$/.test(ds)) fn(ds, k);
  }
}

export function getTaskLocations() {
  try {
    const raw = appStorage.getItem(KEYS.TASK_LOCATIONS);
    if (raw === cachedTaskLocRaw && cachedTaskLocMap) return cachedTaskLocMap;
    cachedTaskLocRaw = raw; cachedTaskLocMap = raw ? JSON.parse(raw) : {}; dateToTasksIndex = null;
    return cachedTaskLocMap;
  } catch { return {}; }
}

export function getDateToTasksIndex() {
  if (dateToTasksIndex) return dateToTasksIndex;
  const locs = getTaskLocations(), idx = new Map();
  for (const tid in locs) {
    const ds = locs[tid]?.dateStr;
    if (ds) { if (!idx.has(ds)) idx.set(ds, new Set()); idx.get(ds).add(tid); }
  }
  return (dateToTasksIndex = idx);
}

export function recordTaskLocation(taskId, dateStr, ts) {
  if (!taskId || !dateStr) return;
  try {
    const locs = { ...getTaskLocations() }, oldDate = locs[taskId]?.dateStr;
    locs[taskId] = { dateStr, ts: ts || Date.now() };
    const ks = Object.keys(locs);
    if (ks.length > 2000) {
      ks.sort((a, b) => (locs[a]?.ts || 0) - (locs[b]?.ts || 0));
      for (let i = 0; i < ks.length - 1500; i++) delete locs[ks[i]];
    }
    const json = JSON.stringify(locs);
    cachedTaskLocRaw = json; cachedTaskLocMap = locs;
    if (dateToTasksIndex) {
      if (oldDate && oldDate !== dateStr) dateToTasksIndex.get(oldDate)?.delete(taskId);
      if (!dateToTasksIndex.has(dateStr)) dateToTasksIndex.set(dateStr, new Set());
      dateToTasksIndex.get(dateStr).add(taskId);
    }
    appStorage.setItem(KEYS.TASK_LOCATIONS, json);
  } catch {}
}

const delMapCache = {
  task: { key: KEYS.DELETED_TASK_IDS, prefix: 'tsk_', raw: null, map: null },
  learning: { key: KEYS.DELETED_LEARNING_IDS, prefix: 'lrn_', raw: null, map: null }
};

function getDeletedIdMap(kind) {
  const c = delMapCache[kind];
  try {
    const r = appStorage.getItem(c.key);
    if (r === c.raw && c.map) return c.map;
    c.raw = r; c.map = r ? JSON.parse(r) : {};
    return c.map;
  } catch { return {}; }
}

function mutateDeletedIdMap(kind, id, add) {
  if (!id) return;
  const c = delMapCache[kind], cur = getDeletedIdMap(kind);
  if (!add && !cur[id]) return;
  const m = { ...cur }, now = Date.now(), cutoff = now - 90 * 86400000;
  if (add) {
    m[id] = now;
    if (kind === 'learning') state.undoRestoredLearnings?.delete(id);
    for (const k in m) if (m[k] < cutoff) delete m[k];
  } else {
    delete m[id];
  }
  const str = JSON.stringify(m);
  c.raw = str; c.map = m;
  appStorage.setItem(c.key, str);
  if (add) { appStorage.removeItem(`${c.prefix}${id}`); recordLocalDeletedKey(`${c.prefix}${id}`, now); }
}

export const getDeletedTaskIds = () => getDeletedIdMap('task');
export const recordDeletedTaskId = (id) => mutateDeletedIdMap('task', id, true);
export const unrecordDeletedTaskId = (id) => mutateDeletedIdMap('task', id, false);
export const getDeletedLearningIds = () => getDeletedIdMap('learning');
export const recordDeletedLearningId = (id) => mutateDeletedIdMap('learning', id, true);
export const unrecordDeletedLearningId = (id) => mutateDeletedIdMap('learning', id, false);

export function isDayEmpty(d) {
  return !d || (!d.tasks?.length && !d.notes?.trim() && !d.dayTitle?.trim() && !d.holiday &&
    !d.attachments?.length && !d.learnings?.length && !d.habits?.length && !d.textCalendar?.length);
}

let dateToLearningsIdx = null, dateToLearningsIdxRev = -1;
let cachedMetaTsRaw = null, cachedMetaTsMap = null, cachedMetaDelRaw = null, cachedMetaDelMap = null;
const getCachedMetaTs = () => { try { const r = globalThis.localStorage?.getItem(KEYS.KEY_TIMESTAMPS) || null; if (r !== cachedMetaTsRaw || !cachedMetaTsMap) { cachedMetaTsRaw = r; cachedMetaTsMap = r ? JSON.parse(r) : {}; } return cachedMetaTsMap; } catch { return {}; } };
const getCachedMetaDel = () => { try { const r = globalThis.localStorage?.getItem(KEYS.KEY_DELETED) || null; if (r !== cachedMetaDelRaw || !cachedMetaDelMap) { cachedMetaDelRaw = r; cachedMetaDelMap = r ? JSON.parse(r) : {}; } return cachedMetaDelMap; } catch { return {}; } };

function getDateToLearningsIndex() {
  if (dateToLearningsIdx && dateToLearningsIdxRev === dataRev) return dateToLearningsIdx;
  const byDate = new Map(), byId = new Map();
  for (const k of appStorage.keys()) {
    if (!k.startsWith('lrn_')) continue;
    try {
      const l = JSON.parse(appStorage.getItem(k) || 'null');
      if (!l?.id) continue;
      byId.set(l.id, l);
      const tgt = l.dateStr || l.currentDate;
      if (!tgt) continue;
      if (!byDate.has(tgt)) byDate.set(tgt, []);
      byDate.get(tgt).push(l);
    } catch {}
  }
  dateToLearningsIdx = { byDate, byId };
  dateToLearningsIdxRev = dataRev;
  return dateToLearningsIdx;
}

function syncCacheLearningsForDate(ds, learnings) {
  if (state.selectionMode === 'daily' && state.selectedDateStr === ds && state.currentDataCache) {
    state.currentDataCache.learnings = structuredClone(Array.isArray(learnings) ? learnings : []);
  }
}

export function getData(ds) {
  if (!ds) return null;
  if (dayCacheRev !== dataRev) { dayCache.clear(); dayCacheRev = dataRev; }
  if (dayCache.has(ds)) return dayCache.get(ds);
  try {
    const delMap = getDeletedTaskIds(), delLrnMap = getDeletedLearningIds(), locMap = getTaskLocations();
    const metaDel = getCachedMetaDel(), metaTs = getCachedMetaTs();
    const { byDate: lrnByDate, byId: lrnById } = getDateToLearningsIndex();
    const r = appStorage.getItem(KEYS.STORAGE_PREFIX + ds);
    const composite = r ? JSON.parse(r) : null;
    const taskMap = new Map();
    if (composite && Array.isArray(composite.tasks)) {
      for (const t of composite.tasks) {
        if (!t?.id || delMap[t.id] || (locMap[t.id]?.dateStr && locMap[t.id].dateStr !== ds)) continue;
        taskMap.set(t.id, t);
      }
    }
    const dateTaskIds = getDateToTasksIndex().get(ds);
    if (dateTaskIds?.size) {
      for (const tid of dateTaskIds) {
        if (delMap[tid] || taskMap.has(tid)) continue;
        try {
          const dt = JSON.parse(appStorage.getItem(`tsk_${tid}`) || 'null');
          if (dt?.id && (dt.dateStr === ds || !dt.dateStr)) { dt.dateStr = ds; taskMap.set(dt.id, dt); }
        } catch {}
      }
    }
    const learnMap = new Map();
    if (composite && Array.isArray(composite.learnings)) {
      for (const l of composite.learnings) {
        if (!l?.id || delLrnMap[l.id]) continue;
        const lTs = l.updatedAt || l.movedAt || l.createdAt || 0, lDel = metaDel[`lrn_${l.id}`] || 0;
        if (lDel > 0 && lDel >= lTs) continue;
        const rec = lrnById.get(l.id);
        if (rec) {
          const recDate = rec.dateStr || rec.currentDate, recTs = rec.updatedAt || rec.movedAt || 0;
          if (recDate && recDate !== ds && recTs >= lTs) continue;
          learnMap.set(l.id, (recTs > lTs && recDate === ds) ? rec : l);
        } else {
          learnMap.set(l.id, l);
        }
      }
    }
    const lrnList = lrnByDate.get(ds);
    if (lrnList?.length) {
      const tdKey = KEYS.STORAGE_PREFIX + ds, tdDel = metaDel[tdKey] || 0, tdTs = metaTs[tdKey] || 0;
      for (const l of lrnList) {
        if (learnMap.has(l.id) || delLrnMap[l.id]) continue;
        const lTs = l.updatedAt || l.movedAt || l.createdAt || 0, lDel = metaDel[`lrn_${l.id}`] || 0;
        if (lDel > 0 && lDel >= lTs) continue;
        if (!composite) { if (!(tdDel > 0 && tdDel >= lTs)) learnMap.set(l.id, l); }
        else if (lTs > tdTs) learnMap.set(l.id, l);
      }
    }
    let notes = composite?.notes || '', dayTitle = typeof composite?.dayTitle === 'string' ? composite.dayTitle : '';
    let holiday = !!composite?.holiday, habits = Array.isArray(composite?.habits) ? composite.habits : [];
    if (!composite) {
      try { const nObj = JSON.parse(appStorage.getItem(`note_${ds}`) || 'null'); if (nObj) { notes = nObj.notes ?? notes; dayTitle = nObj.dayTitle ?? dayTitle; if (nObj.holiday !== undefined) holiday = !!nObj.holiday; } } catch {}
      try { const hObj = JSON.parse(appStorage.getItem(`hlog_${ds}`) || 'null'); if (Array.isArray(hObj?.habits)) habits = hObj.habits; } catch {}
    }
    const res = {
      tasks: Array.from(taskMap.values()), notes, dayTitle, holiday,
      attachments: Array.isArray(composite?.attachments) ? composite.attachments : [],
      learnings: Array.from(learnMap.values()),
      habits,
      textCalendar: Array.isArray(composite?.textCalendar) ? composite.textCalendar.filter((x) => typeof x === 'string') : []
    };
    const out = (!composite && isDayEmpty(res)) ? null : res;
    dayCache.set(ds, out);
    return out;
  } catch { return null; }
}

export function saveData(ds, data) {
  if (!ds || !data) return;
  const now = Date.now();
  const cleanTasks = (Array.isArray(data.tasks) ? data.tasks : []).filter((t) => t && typeof t === 'object').map((raw) => {
    const t = raw.id ? raw : { ...raw, id: genUniqueId('t_') };
    t.dateStr = ds; t.updatedAt = now;
    unrecordDeletedTaskId(t.id);
    appStorage.setItem(`tsk_${t.id}`, JSON.stringify(t));
    setLocalKeyTimestamp(`tsk_${t.id}`, now);
    recordTaskLocation(t.id, ds, now);
    return t;
  });
  const delLrnMap = getDeletedLearningIds();
  const cleanLearnings = (Array.isArray(data.learnings) ? data.learnings : []).filter((l) => l && typeof l === 'object' && (!l.id || !delLrnMap[l.id])).map((raw) => {
    const l = raw.id ? raw : { ...raw, id: genUniqueId('l_') };
    if (!l.currentDate) l.currentDate = ds;
    const lKey = `lrn_${l.id}`, prevRaw = appStorage.getItem(lKey);
    l.dateStr = ds;
    if (!l.updatedAt) l.updatedAt = now;
    const nextJson = JSON.stringify(l);
    if (nextJson !== prevRaw) {
      clearLocalDeletedKey(lKey);
      appStorage.setItem(lKey, nextJson);
      setLocalKeyTimestamp(lKey, now);
    }
    return l;
  });
  appStorage.setItem(`note_${ds}`, JSON.stringify({ dateStr: ds, notes: data.notes || '', dayTitle: data.dayTitle || '', holiday: !!data.holiday, updatedAt: now }));
  setLocalKeyTimestamp(`note_${ds}`, now);
  appStorage.setItem(`hlog_${ds}`, JSON.stringify({ dateStr: ds, habits: Array.isArray(data.habits) ? data.habits : [], updatedAt: now }));
  setLocalKeyTimestamp(`hlog_${ds}`, now);
  const composite = {
    tasks: cleanTasks, notes: data.notes || '', dayTitle: data.dayTitle || '', holiday: !!data.holiday,
    attachments: Array.isArray(data.attachments) ? data.attachments : [],
    learnings: cleanLearnings, habits: Array.isArray(data.habits) ? data.habits : [],
    textCalendar: Array.isArray(data.textCalendar) ? data.textCalendar.filter((x) => typeof x === 'string' && x.trim()) : []
  };
  const key = KEYS.STORAGE_PREFIX + ds;
  clearLocalDeletedKey(key);
  appStorage.setItem(key, JSON.stringify(composite));
  setLocalKeyTimestamp(key, now);
  syncCacheLearningsForDate(ds, cleanLearnings);
}

export function deleteData(ds, opts = {}) {
  if (!ds) return;
  const now = Date.now(), exT = new Set(opts.excludeTaskIds || []), exL = new Set(opts.excludeLearningIds || []), locMap = getTaskLocations();
  try {
    const d = JSON.parse(appStorage.getItem(KEYS.STORAGE_PREFIX + ds) || 'null');
    (d?.tasks || []).forEach((t) => {
      if (!t?.id || exT.has(t.id) || (locMap[t.id]?.dateStr && locMap[t.id].dateStr !== ds)) return;
      try { const dt = JSON.parse(appStorage.getItem(`tsk_${t.id}`) || 'null'); if (dt?.dateStr && dt.dateStr !== ds) return; } catch {}
      recordDeletedTaskId(t.id);
    });
    (d?.learnings || []).forEach((l) => {
      if (!l?.id || exL.has(l.id)) return;
      try { const dl = JSON.parse(appStorage.getItem(`lrn_${l.id}`) || 'null'); if (dl && (dl.dateStr || dl.currentDate) && dl.dateStr !== ds && dl.currentDate !== ds) return; } catch {}
      appStorage.removeItem(`lrn_${l.id}`);
      recordLocalDeletedKey(`lrn_${l.id}`, now);
    });
  } catch {}
  for (const k of [`note_${ds}`, `hlog_${ds}`, KEYS.STORAGE_PREFIX + ds]) { appStorage.removeItem(k); recordLocalDeletedKey(k, now); }
  syncCacheLearningsForDate(ds, []);
}

export function getWeekData(w) {
  try { const p = JSON.parse(appStorage.getItem(KEYS.WEEK_PREFIX + w) || 'null'); return p ? { tasks: Array.isArray(p.tasks) ? p.tasks : [], notes: p.notes || '' } : null; } catch { return null; }
}
export function saveWeekData(w, data) { appStorage.setItem(KEYS.WEEK_PREFIX + w, JSON.stringify({ tasks: data.tasks || [], notes: data.notes || '' })); }
export function deleteWeekData(w) { appStorage.removeItem(KEYS.WEEK_PREFIX + w); }

export function getMonthData(y, m) {
  const out = {}, dim = getDaysInMonth(y, m);
  for (let d = 1; d <= dim; d++) { const ds = formatDateStr(y, m, d), dd = getData(ds); if (dd) out[ds] = dd; }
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
        (d.tasks || []).forEach((t) => { if (t?.id) { t.dateStr = ds; t.updatedAt ||= now; appStorage.setItem(`tsk_${t.id}`, JSON.stringify(t)); recordTaskLocation(t.id, ds, t.updatedAt); } });
        (d.learnings || []).forEach((l) => { if (l?.id) { l.dateStr = ds; l.updatedAt ||= now; appStorage.setItem(`lrn_${l.id}`, JSON.stringify(l)); } });
        if (d.notes || d.dayTitle || d.holiday) appStorage.setItem(`note_${ds}`, JSON.stringify({ dateStr: ds, notes: d.notes || '', dayTitle: d.dayTitle || '', holiday: !!d.holiday, updatedAt: now }));
        if (d.habits?.length) appStorage.setItem(`hlog_${ds}`, JSON.stringify({ dateStr: ds, habits: d.habits, updatedAt: now }));
      } catch {}
    } else if (k === KEYS.CONTACTS) {
      try { (JSON.parse(appStorage.getItem(k) || '[]') || []).forEach((c) => { if (c?.id) { c.updatedAt ||= now; appStorage.setItem(`ctc_${c.id}`, JSON.stringify(c)); } }); } catch {}
    } else if (k === KEYS.HABITS_LIST) {
      try { (JSON.parse(appStorage.getItem(k) || '[]') || []).forEach((h) => { if (h?.id) { h.updatedAt ||= now; appStorage.setItem(`hdef_${h.id}`, JSON.stringify(h)); } }); } catch {}
    } else if (/^td_pj_\d{4}-\d{2}-\d{2}$/.test(k)) {
      const ds = k.slice(6);
      try { const d = JSON.parse(appStorage.getItem(k) || 'null'); (d?.encounters || []).forEach((enc) => { if (enc?.id) { enc.dateStr = ds; enc.updatedAt ||= now; appStorage.setItem(`int_${enc.id}`, JSON.stringify(enc)); } }); } catch {}
    }
  }
  appStorage.setItem(KEYS.NORMALIZED_FLAG, '1');
}

export function findTaskByIdGlobal(id) {
  if (!id) return null;
  const loc = getTaskLocations()[id]?.dateStr;
  if (loc) { const hit = getData(loc)?.tasks?.find((x) => x.id === id); if (hit) return { dateStr: loc, task: hit }; }
  let found = null;
  iterateDateKeys((ds) => { if (!found) { const t = getData(ds)?.tasks?.find((x) => x.id === id); if (t) found = { dateStr: ds, task: t }; } });
  return found;
}

export function findLearningById(id) {
  if (!id) return null;
  const hit = getLearningIndex().find((x) => x.id === id);
  if (hit) return { dateStr: hit._sourceDate, learning: getData(hit._sourceDate)?.learnings?.find((l) => l.id === id) || hit };
  try {
    const lrn = JSON.parse(appStorage.getItem(`lrn_${id}`) || 'null');
    const cand = lrn?.dateStr || lrn?.currentDate;
    if (cand) { const h = getData(cand)?.learnings?.find((x) => x.id === id); if (h) return { dateStr: cand, learning: h }; }
  } catch {}
  return null;
}

export function pruneEisenItemsBatch(kind, targetDateById) {
  if (!targetDateById || !(targetDateById instanceof Map) || !targetDateById.size) return;
  const chipIds = new Set();
  for (const id of targetDateById.keys()) {
    chipIds.add(String(id));
    chipIds.add((kind === 'task' ? 'task_' : kind === 'learning' ? 'learn_' : '') + id);
  }
  let activeOverlay = false;
  for (const k of appStorage.keys()) {
    if (!k.startsWith(KEYS.EISEN_PREFIX)) continue;
    const ds = k.slice(KEYS.EISEN_PREFIX.length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ds)) continue;
    try {
      const data = JSON.parse(appStorage.getItem(k) || 'null');
      if (!data?.quadrants) continue;
      let mod = false;
      for (const qk of QUADRANT_KEYS) {
        const q = data.quadrants[qk];
        if (!Array.isArray(q?.items)) continue;
        const nextItems = [];
        for (const it of q.items) {
          if (!it) { mod = true; continue; }
          if (it.kind === 'batch' && (!kind || kind === 'task')) {
            const orig = Array.isArray(it.sourceIds) ? it.sourceIds.map(String) : [];
            const kept = orig.filter((sid) => {
              if (!targetDateById.has(sid)) return true;
              const allowed = targetDateById.get(sid);
              return allowed ? allowed === ds : false;
            });
            if (kept.length !== orig.length) mod = true;
            if (kept.length) nextItems.push(kept.length === orig.length ? it : { ...it, sourceIds: kept });
            else mod = true;
            continue;
          }
          const sid = String(it.sourceId || '');
          const matchedId = chipIds.has(it.id) ? (it.sourceId || it.id) : (sid && chipIds.has(sid) && (!kind || it.kind === kind) ? sid : null);
          if (!matchedId) { nextItems.push(it); continue; }
          const allowed = targetDateById.get(matchedId) ?? targetDateById.get(String(matchedId));
          if (allowed ? allowed === ds : false) nextItems.push(it); else mod = true;
        }
        q.items = nextItems;
      }
      if (mod) {
        appStorage.setItem(k, JSON.stringify(data));
        emit('cell:update', { dateStr: ds });
        if (document.getElementById('eisenOverlay')?.classList.contains('active') && state.eisenDateStr === ds) activeOverlay = true;
      }
    } catch {}
  }
  if (activeOverlay) {
    for (const cid of chipIds) { state.selectedEisenIds.delete(cid); state.selectedEisenSourceIds.delete(cid); }
    emit('eisen:render');
  }
}

export function pruneEisenItemGlobal(kind, sourceId, allowedDate = null) {
  if (!sourceId) return;
  pruneEisenItemsBatch(kind, new Map([[String(sourceId), allowedDate]]));
}

export function moveTaskBetweenDates(taskId, fromDate, toDate, opts = {}) {
  if (!taskId || !toDate) return false;
  flushDebounced();
  let task = fromDate ? getData(fromDate)?.tasks?.find((t) => t.id === taskId) : null;
  if (!task) { const f = findTaskByIdGlobal(taskId); if (f) { task = f.task; if (!fromDate) fromDate = f.dateStr; } }
  if (!task || !fromDate || fromDate === toDate) return false;
  unrecordDeletedTaskId(taskId);
  recordTaskLocation(taskId, toDate, Date.now());
  const stripAndPersist = (ds) => {
    const d = structuredClone(getData(ds));
    if (!d?.tasks?.some((t) => t.id === taskId)) return;
    d.tasks = d.tasks.filter((t) => t.id !== taskId);
    if (isDayEmpty(d)) deleteData(ds, { excludeTaskIds: [taskId] }); else saveData(ds, d);
  };
  const recLoc = getTaskLocations()[taskId]?.dateStr;
  stripAndPersist(fromDate);
  if (recLoc && recLoc !== fromDate && recLoc !== toDate) stripAndPersist(recLoc);
  const toData = structuredClone(getData(toDate) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] });
  toData.tasks = (toData.tasks || []).filter((t) => t.id !== taskId);
  const cloned = { ...task, dateStr: toDate, updatedAt: Date.now(), movedAt: Date.now() };
  toData.tasks.push(cloned);
  saveData(toDate, toData);
  setLocalKeyTimestamp(`td_${fromDate}`, Date.now());
  setLocalKeyTimestamp(`td_${toDate}`, Date.now());
  pruneEisenItemGlobal('task', taskId, toDate);
  state.selectedTaskIds.delete(taskId);
  if (state.activeTaskId === taskId) state.activeTaskId = null;
  if (!opts.silent) {
    state.currentDataCache = null;
    emit('data:mutated', { dates: [fromDate, toDate], reason: 'move-task' });
    scheduleCloudPush(100);
  }
  return true;
}

const yieldToMain = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => setTimeout(r, 0)));

function writeDayRecordPreserveEntities(ds, data, changedLearningIds = []) {
  const now = Date.now(), key = KEYS.STORAGE_PREFIX + ds;
  for (const lid of changedLearningIds) {
    const l = data.learnings?.find((x) => x.id === lid);
    if (l) { clearLocalDeletedKey(`lrn_${lid}`); appStorage.setItem(`lrn_${lid}`, JSON.stringify(l)); setLocalKeyTimestamp(`lrn_${lid}`, now); }
    else { appStorage.removeItem(`lrn_${lid}`); recordLocalDeletedKey(`lrn_${lid}`, now); }
  }
  if (isDayEmpty(data)) { deleteData(ds, { excludeLearningIds: changedLearningIds }); return; }
  clearLocalDeletedKey(key);
  appStorage.setItem(key, JSON.stringify({
    tasks: data.tasks || [], notes: data.notes || '', dayTitle: data.dayTitle || '', holiday: !!data.holiday,
    attachments: data.attachments || [], learnings: data.learnings || [], habits: data.habits || [],
    textCalendar: Array.isArray(data.textCalendar) ? data.textCalendar.filter((x) => typeof x === 'string' && x.trim()) : []
  }));
  setLocalKeyTimestamp(key, now);
  syncCacheLearningsForDate(ds, data.learnings);
}

export async function moveLearningsBatch(rawItems, resolveToDate, { undoLabel = 'Move learnings', silent = false, isDefer = false, patchFields = null } = {}) {
  if (!Array.isArray(rawItems) || !rawItems.length) return 0;
  flushDebounced();
  if (!silent) pushUndo(undoLabel);

  const needsIndex = rawItems.some((it) => !it?.sourceDate);
  const idxMap = needsIndex ? new Map(getLearningIndex().map((x) => [x.id, x])) : null;
  const remByDate = new Map(), addByDate = new Map(), targetById = new Map(), touched = new Set(), movedIds = [];
  const now = Date.now();
  let movedToCold = 0;

  for (const req of rawItems) {
    if (!req?.id) continue;
    let src = req.sourceDate, lObj = src ? getData(src)?.learnings?.find((x) => x.id === req.id) : null;
    if (!lObj) {
      const idxHit = idxMap?.get(req.id) || findLearningById(req.id);
      if (idxHit) { src = idxHit._sourceDate || idxHit.dateStr; lObj = getData(src)?.learnings?.find((x) => x.id === req.id) || idxHit.learning || idxHit; }
    }
    if (!lObj || !src) continue;
    const toDate = typeof resolveToDate === 'function' ? resolveToDate({ id: req.id, learning: lObj, originDate: src }) : resolveToDate;
    if (!toDate || toDate === src) continue;
    if (!remByDate.has(src)) remByDate.set(src, new Set());
    remByDate.get(src).add(req.id);
    if (!addByDate.has(toDate)) addByDate.set(toDate, []);
    const baseCur = lObj.currentDate || src;
    let extra = {};
    if (isDefer && toDate > baseCur) {
      const nextDef = (lObj.deferCount || 0) + 1;
      const becomesCold = (lObj.votes || 0) === 0 && nextDef >= 3;
      if (becomesCold) movedToCold++;
      extra = { deferCount: nextDef, ...(becomesCold ? { cold: true, coldAt: now } : {}) };
    }
    const nextItem = { ...lObj, ...(patchFields || {}), ...extra, currentDate: toDate, dateStr: toDate, updatedAt: now, movedAt: now };
    if (patchFields && patchFields.cold === false) delete nextItem.coldAt;
    addByDate.get(toDate).push(nextItem);
    targetById.set(req.id, toDate);
    touched.add(src); touched.add(toDate);
    movedIds.push({ id: req.id, from: src, to: toDate });
  }

  if (!movedIds.length) return 0;

  let deadline = (globalThis.performance?.now?.() || Date.now()) + 50;
  for (const ds of touched) {
    const remSet = remByDate.get(ds), adds = addByDate.get(ds) || [];
    const base = structuredClone(getData(ds) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] });
    const addIds = new Set(adds.map((x) => x.id));
    let nextLearnings = (base.learnings || []).filter((x) => x?.id && !(remSet?.has(x.id)) && !addIds.has(x.id));
    if (adds.length) nextLearnings = nextLearnings.concat(adds);
    base.learnings = nextLearnings;
    const changedOnDs = [...(remSet ? remSet : []), ...adds.map((x) => x.id)];
    writeDayRecordPreserveEntities(ds, base, changedOnDs);
    if ((globalThis.performance?.now?.() || Date.now()) >= deadline) {
      await yieldToMain();
      deadline = (globalThis.performance?.now?.() || Date.now()) + 50;
    }
  }

  pruneEisenItemsBatch('learning', targetById);
  if (!silent) {
    state.currentDataCache = null;
    clearLearningSelections();
    if (!quickBatchModalKey) closeLearningModal();
    emit('learning:moved', { dates: Array.from(touched), count: movedIds.length });
    emit('data:mutated', { source: 'learnings', dates: Array.from(touched), reason: 'move-learning-batch' });
    renderLearningsSection();
    if (quickBatchModalKey) renderQuickBatchModalBody();
    showSaved();
    if (movedToCold > 0) showToast(`\ud83e\uddca Moved ${movedToCold} skipped learning${movedToCold === 1 ? '' : 's'} to Cold / Someday`);
    scheduleCloudPush(100);
  }
  return movedIds.length;
}

export function moveLearningBetweenDates(learningId, a, b, c) {
  flushDebounced();
  const hasFrom = typeof b === 'string', toDate = hasFrom ? b : a, opts = (hasFrom ? c : b) || {};
  let fromDate = hasFrom ? a : null;
  if (!learningId || !toDate) return false;
  let found = fromDate ? (() => { const it = getData(fromDate)?.learnings?.find((x) => x.id === learningId); return it ? { dateStr: fromDate, learning: it } : null; })() : null;
  if (!found) found = findLearningById(learningId);
  if (!found) return false;
  const originDate = found.dateStr;
  if (!fromDate) fromDate = originDate;
  if (fromDate === toDate) return false;
  for (const ds of new Set([originDate, fromDate])) {
    if (!ds || ds === toDate) continue;
    const d = structuredClone(getData(ds));
    if (!d?.learnings?.some((x) => x.id === learningId)) continue;
    d.learnings = d.learnings.filter((x) => x.id !== learningId);
    writeDayRecordPreserveEntities(ds, d, []);
  }
  const toData = structuredClone(getData(toDate) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] });
  toData.learnings = (toData.learnings || []).filter((x) => x.id !== learningId);
  toData.learnings.push({ ...found.learning, currentDate: toDate, dateStr: toDate, updatedAt: Date.now(), movedAt: Date.now() });
  writeDayRecordPreserveEntities(toDate, toData, [learningId]);
  pruneEisenItemGlobal('learning', learningId, toDate);
  state.selectedLearningKeys.clear();
  if (!opts.silent) {
    state.currentDataCache = null;
    emit('learning:moved', { dates: [originDate, fromDate, toDate] });
    emit('data:mutated', { dates: [originDate, fromDate, toDate], reason: 'move-learning' });
    scheduleCloudPush(100);
  }
  return true;
}

export function saveDayNotesFast(ds, { notes = '', dayTitle = '', holiday = false } = {}) {
  if (!ds) return;
  const now = Date.now(), cur = structuredClone(getData(ds) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [], textCalendar: [] });
  const next = { ...cur, notes, dayTitle, holiday: !!holiday };
  if (isDayEmpty(next)) { deleteData(ds); return; }
  appStorage.setItem(`note_${ds}`, JSON.stringify({ dateStr: ds, notes, dayTitle, holiday: !!holiday, updatedAt: now }));
  setLocalKeyTimestamp(`note_${ds}`, now);
  appStorage.setItem(KEYS.STORAGE_PREFIX + ds, JSON.stringify(next));
  setLocalKeyTimestamp(KEYS.STORAGE_PREFIX + ds, now);
}

export function getCurrentData() {
  if (state.currentDataCache) return state.currentDataCache;
  if (state.selectionMode === 'daily' && state.selectedDateStr) {
    return structuredClone(getData(state.selectedDateStr) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [], textCalendar: [] });
  }
  if (state.selectionMode === 'weekly' && state.selectedWeekId) {
    return structuredClone(getWeekData(state.selectedWeekId) || { tasks: [], notes: '', textCalendar: [] });
  }
  return { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [], textCalendar: [] };
}

export function saveCurrentData(data, { noteOnly = false } = {}) {
  const activeId = (document.activeElement?.classList?.contains?.('task-text')) ? document.activeElement.dataset?.id : null;
  let safeData = data;
  if (state.selectionMode === 'daily' && state.selectedDateStr) {
    const latest = getData(state.selectedDateStr);
    if (Array.isArray(latest?.learnings)) safeData = { ...data, learnings: structuredClone(latest.learnings) };
  }
  const allTasks = Array.isArray(safeData.tasks) ? safeData.tasks : [];
  const persisted = { ...safeData, tasks: allTasks.filter((t) => t.text && t.text.trim() !== '') };
  if (safeData.textCalendar === undefined && state.selectionMode === 'daily' && state.selectedDateStr) {
    const existing = getData(state.selectedDateStr);
    if (Array.isArray(existing?.textCalendar)) persisted.textCalendar = existing.textCalendar;
  }
  const cachedTasks = activeId ? allTasks.filter((t) => (t.text && t.text.trim() !== '') || t.id === activeId) : persisted.tasks;
  state.currentDataCache = structuredClone({ ...persisted, tasks: cachedTasks });
  if (state.selectionMode === 'daily' && state.selectedDateStr) {
    if (noteOnly) {
      saveDayNotesFast(state.selectedDateStr, persisted);
      emit('ui:saved');
      updateCellDayTitleFast(state.selectedDateStr, persisted.dayTitle || '');
      emit('data:mutated', { source: 'note-only', reason: 'note-only', dates: [state.selectedDateStr] });
      return;
    }
    if (!isDayEmpty(persisted)) saveData(state.selectedDateStr, persisted); else deleteData(state.selectedDateStr);
    emit('ui:saved');
    emit('cell:update', { dateStr: state.selectedDateStr, pop: true });
  } else if (state.selectionMode === 'weekly' && state.selectedWeekId) {
    if (persisted.tasks?.length || persisted.notes?.trim()) saveWeekData(state.selectedWeekId, persisted); else deleteWeekData(state.selectedWeekId);
    emit('ui:saved');
    if (noteOnly) { emit('data:mutated', { source: 'note-only', reason: 'note-only', weekId: state.selectedWeekId }); return; }
    emit('week:update', { weekId: state.selectedWeekId, pop: true, skipDetail: true });
  }
  emit('data:mutated', { source: 'save-current', reason: 'save-current' });
}

export function deferTask(taskId, days) {
  pushUndo('Defer task');
  const data = getCurrentData(), idx = data.tasks.findIndex((t) => t.id === taskId);
  if (idx === -1) return;
  const [task] = data.tasks.splice(idx, 1);
  saveCurrentData(data);
  const baseDate = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr();
  const targetDs = addDaysToDateStr(baseDate, days);
  const td = structuredClone(getData(targetDs) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] });
  td.tasks = (td.tasks || []).filter((t) => t.id !== taskId);
  Object.assign(task, { dateStr: targetDs, updatedAt: Date.now(), movedAt: Date.now() });
  recordTaskLocation(taskId, targetDs, Date.now());
  td.tasks.push(task);
  saveData(targetDs, td);
  pruneEisenItemGlobal('task', taskId, targetDs);
  if (state.activeTaskId === taskId) state.activeTaskId = null;
  state.currentDataCache = null;
  emit('data:mutated', { dates: [state.selectedDateStr, targetDs], reason: 'defer-task' });
}

const isUndoKey = (k) => k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX) || k.startsWith(KEYS.EISEN_PREFIX) || k.startsWith(KEYS.PJ_PREFIX) || k.startsWith('tsk_') || k.startsWith('lrn_') || k.startsWith('note_') || k === KEYS.TASK_LOCATIONS || k === KEYS.DELETED_TASK_IDS || k === KEYS.DELETED_LEARNING_IDS || k === KEYS.CONTACTS || k === KEYS.PEOPLE_META;
function captureAllState() { const s = {}; for (const k of appStorage.keys()) if (isUndoKey(k)) s[k] = appStorage.getItem(k); return s; }
function restoreAllState(s) {
  appStorage.keys().filter(isUndoKey).forEach((k) => appStorage.removeItem(k));
  Object.entries(s).forEach(([k, v]) => { if (v !== null && v !== undefined) appStorage.setItem(k, v); });
  cachedTaskLocRaw = null; cachedTaskLocMap = null; dateToTasksIndex = null;
  delMapCache.task.raw = delMapCache.task.map = delMapCache.learning.raw = delMapCache.learning.map = null;
  try {
    const restoredDelLrn = s[KEYS.DELETED_LEARNING_IDS] ? JSON.parse(s[KEYS.DELETED_LEARNING_IDS]) : {};
    for (const k of Object.keys(s)) {
      if (k.startsWith('lrn_')) {
        const lid = k.slice(4);
        if (!restoredDelLrn[lid]) state.undoRestoredLearnings.set(lid, Date.now());
      }
    }
  } catch {}
  state.currentDataCache = null; state.selectedTaskIds.clear(); state.selectedLearningKeys.clear();
  state.selectedEisenIds.clear(); state.selectedEisenSourceIds.clear(); state.activeTaskId = null; state.isUpdatingFromCode = true;
  emit('undo:restored');
  requestAnimationFrame(() => { state.isUpdatingFromCode = false; });
}

export function pushUndo(label) {
  redoStack = []; undoStack.push({ label: label || 'Action', state: captureAllState() });
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  const ut = document.getElementById('undoToast'), um = document.getElementById('undoToastMsg');
  if (ut && um) {
    um.textContent = `${label || 'Action'} \u2014 Undo?`; ut.classList.add('visible');
    clearTimeout(undoToastTimer); undoToastTimer = setTimeout(() => ut.classList.remove('visible'), 6500);
  }
}
export function performUndo() {
  if (!undoStack.length) return emit('ui:toast', 'Nothing to undo');
  const entry = undoStack.pop(); redoStack.push({ label: entry.label, state: captureAllState() });
  restoreAllState(entry.state); emit('ui:toast', `\u21b6 Undone: ${entry.label || 'action'}`);
}
export function performRedo() {
  if (!redoStack.length) return emit('ui:toast', 'Nothing to redo');
  const entry = redoStack.pop(); undoStack.push({ label: entry.label, state: captureAllState() });
  restoreAllState(entry.state); emit('ui:toast', `\u21b7 Redone: ${entry.label || 'action'}`);
}

export function deduplicateTasksAndLearnings(items, timestamps, taskLocMap, _delMap, storage = appStorage) {
  const taskOcc = new Map(), lrnOcc = new Map();
  for (const k in items) {
    if ((!k.startsWith(KEYS.STORAGE_PREFIX) && !k.startsWith(KEYS.WEEK_PREFIX)) || k.startsWith(KEYS.PJ_PREFIX) || k.startsWith(KEYS.PERT_PREFIX) || k.startsWith(KEYS.EISEN_PREFIX)) continue;
    const ds = k.startsWith(KEYS.STORAGE_PREFIX) ? k.slice(KEYS.STORAGE_PREFIX.length) : k.slice(KEYS.WEEK_PREFIX.length);
    let obj; try { obj = typeof items[k] === 'string' ? JSON.parse(items[k]) : items[k]; } catch { continue; }
    if (!obj) continue;
    const ts = timestamps?.[k] || 0;
    (obj.tasks || []).forEach((t) => { if (t?.id) { if (!taskOcc.has(t.id)) taskOcc.set(t.id, []); taskOcc.get(t.id).push({ dateKey: k, task: t, ts, dateStr: ds }); } });
    (obj.learnings || []).forEach((l) => { if (l?.id) { if (!lrnOcc.has(l.id)) lrnOcc.set(l.id, []); lrnOcc.get(l.id).push({ dateKey: k, learning: l, ts, dateStr: ds }); } });
  }
  let dirty = false;
  const pickWinner = (list, keyName, recordedDate) => {
    if (recordedDate) {
      const hit = list.find((x) => x.dateStr === recordedDate);
      if (hit) return hit;
    }
    list.sort((a, b) => {
      const diff = (b[keyName].movedAt || b[keyName].updatedAt || 0) - (a[keyName].movedAt || a[keyName].updatedAt || 0);
      if (diff) return diff;
      const matchA = a[keyName].dateStr === a.dateStr ? 1 : 0, matchB = b[keyName].dateStr === b.dateStr ? 1 : 0;
      if (matchB !== matchA) return matchB - matchA;
      return (b.ts - a.ts) || b.dateStr.localeCompare(a.dateStr);
    });
    return list[0];
  };
  for (const [tid, list] of taskOcc) {
    if (list.length <= 1) continue;
    dirty = true;
    const win = pickWinner(list, 'task', taskLocMap?.[tid]?.dateStr);
    recordTaskLocation(tid, win.dateStr, Date.now());
    list.filter((i) => i.dateKey !== win.dateKey).forEach((i) => {
      try { const d = typeof items[i.dateKey] === 'string' ? JSON.parse(items[i.dateKey]) : items[i.dateKey]; d.tasks = (d.tasks || []).filter((t) => t.id !== tid); items[i.dateKey] = JSON.stringify(d); storage?.setItem(i.dateKey, items[i.dateKey]); } catch {}
    });
  }
  for (const [lid, list] of lrnOcc) {
    if (list.length <= 1) continue;
    dirty = true;
    const win = pickWinner(list, 'learning', null);
    list.filter((i) => i.dateKey !== win.dateKey).forEach((i) => {
      try { const d = typeof items[i.dateKey] === 'string' ? JSON.parse(items[i.dateKey]) : items[i.dateKey]; d.learnings = (d.learnings || []).filter((l) => l.id !== lid); items[i.dateKey] = JSON.stringify(d); storage?.setItem(i.dateKey, items[i.dateKey]); } catch {}
    });
  }
  return dirty;
}

export function deduplicateAllStorage() {
  const items = {}, ts = {}, tsMap = getLocalTimestamps();
  for (const k of appStorage.keys()) {
    if ((k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX)) && !k.startsWith(KEYS.PJ_PREFIX) && !k.startsWith(KEYS.PERT_PREFIX) && !k.startsWith(KEYS.EISEN_PREFIX)) {
      const v = appStorage.getItem(k); if (v) { items[k] = v; ts[k] = tsMap[k] || 0; }
    }
  }
  const mod = deduplicateTasksAndLearnings(items, ts, getTaskLocations(), getDeletedTaskIds(), appStorage);
  if (mod) scheduleCloudPush(150);
  return mod;
}

// ============================================================================
// AUTHENTICATION / DEVICE SCREEN LOCK
// ============================================================================
let isForcedChange = false;
async function getStoredUsers() {
  try { await idbReadyPromise; } catch {}
  try {
    const raw = globalThis.localStorage?.getItem(KEYS.AUTH_USERS) || appStorage.getItem(KEYS.AUTH_USERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter((u) => !u.isDefault && u.username && u.passwordHash);
    if (valid.length) return valid;
    globalThis.localStorage?.removeItem(KEYS.AUTH_USERS);
    appStorage.removeItem(KEYS.AUTH_USERS, { silent: true });
  } catch {}
  return [];
}
const getActiveUser = () => sessionStorage.getItem(KEYS.AUTH_SESSION) || localStorage.getItem(KEYS.AUTH_SESSION);
const setActiveUser = (u, rem) => {
  if (rem) { localStorage.setItem(KEYS.AUTH_SESSION, u); sessionStorage.removeItem(KEYS.AUTH_SESSION); }
  else { sessionStorage.setItem(KEYS.AUTH_SESSION, u); localStorage.removeItem(KEYS.AUTH_SESSION); }
};
const clearActiveUser = () => { localStorage.removeItem(KEYS.AUTH_SESSION); sessionStorage.removeItem(KEYS.AUTH_SESSION); };
const passwordMatches = async (p, h) => (await sha256(p)) === h || sha256V1LegacyCompat(p) === h;
const showAuthMsg = (node, msg) => { if (node) { node.textContent = msg; node.classList.toggle('visible', Boolean(msg)); } };

export function showLogin() {
  const ov = document.getElementById('appAuthOverlay');
  if (!ov) return;
  ov.classList.add('active'); ov.style.display = 'flex';
  const pw = document.getElementById('authPasswordInput'); if (pw) pw.value = '';
  showAuthMsg(document.getElementById('authErrorMsg'), '');
  setTimeout(() => document.getElementById('authUsernameInput')?.focus(), 100);
}
export function hideLogin() {
  const ov = document.getElementById('appAuthOverlay');
  if (!ov) return;
  ov.classList.remove('active'); setTimeout(() => { ov.style.display = 'none'; }, 200);
}
export async function openAccountModal(forced = false) {
  isForcedChange = !!forced;
  const users = await getStoredUsers(), hasExisting = users.length > 0, gid = (id) => document.getElementById(id);
  if (gid('accUsernameInput')) gid('accUsernameInput').value = getActiveUser() || (hasExisting ? users[0].username : '');
  ['accCurrentPwInput', 'accNewPwInput', 'accConfirmPwInput'].forEach((id) => { if (gid(id)) gid(id).value = ''; });
  showAuthMsg(gid('accountErrorMsg'), ''); showAuthMsg(gid('accountSuccessMsg'), '');
  if (gid('btnAccountDisableLock')) gid('btnAccountDisableLock').style.display = (hasExisting && !isForcedChange) ? 'inline-flex' : 'none';
  if (gid('accCurrentPwField')) gid('accCurrentPwField').style.display = (hasExisting && !isForcedChange) ? 'flex' : 'none';
  const ts = gid('accountModalTitle')?.querySelector('span');
  if (ts) ts.textContent = (hasExisting && !isForcedChange) ? 'Change Screen Lock Passcode' : 'Set Device Screen Lock Passcode';
  const ov = gid('accountModalOverlay');
  if (ov) { ov.classList.add('active'); setTimeout(() => ((hasExisting && !isForcedChange) ? gid('accCurrentPwInput') : gid('accUsernameInput'))?.focus(), 120); }
}
export function closeAccountModal() { if (!isForcedChange) document.getElementById('accountModalOverlay')?.classList.remove('active'); }

async function initAuth() {
  const gid = (id) => document.getElementById(id);
  gid('btnAccountModalClose')?.addEventListener('click', closeAccountModal);
  gid('btnAccountCancel')?.addEventListener('click', closeAccountModal);
  gid('btnAccountDisableLock')?.addEventListener('click', async () => {
    const curPw = gid('accCurrentPwInput')?.value || '', err = gid('accountErrorMsg');
    if (!curPw) { showAuthMsg(err, 'Please enter current password to disable screen lock.'); return gid('accCurrentPwInput')?.focus(); }
    const users = await getStoredUsers();
    if (!users.length || !(await passwordMatches(curPw, users[0].passwordHash))) return showAuthMsg(err, 'Current password is incorrect.');
    if (!confirm('Disable screen lock on this device? The planner will open without requiring credentials.')) return;
    localStorage.removeItem(KEYS.AUTH_USERS); appStorage.removeItem(KEYS.AUTH_USERS, { silent: true }); clearActiveUser(); closeAccountModal(); hideLogin();
  });
  gid('authLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const uname = (gid('authUsernameInput')?.value || '').trim(), pwd = gid('authPasswordInput')?.value || '', err = gid('authErrorMsg');
    if (!uname || !pwd) return showAuthMsg(err, 'Please enter both username and password.');
    const users = await getStoredUsers();
    if (!users.length) return hideLogin();
    let matched = null;
    for (const u of users) if (u.username.toLowerCase() === uname.toLowerCase() && (await passwordMatches(pwd, u.passwordHash))) { matched = u; break; }
    if (!matched) return showAuthMsg(err, 'Incorrect username or password.');
    setActiveUser(matched.username, gid('authRememberMe')?.checked ?? true); hideLogin();
  });
  gid('accountForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const uname = (gid('accUsernameInput')?.value || '').trim(), cur = gid('accCurrentPwInput')?.value || '', nw = gid('accNewPwInput')?.value || '', cf = gid('accConfirmPwInput')?.value || '';
    const err = gid('accountErrorMsg'), ok = gid('accountSuccessMsg');
    if (!uname) return showAuthMsg(err, 'Username cannot be blank.');
    if (nw.length < 4) return showAuthMsg(err, 'New passcode must be at least 4 characters.');
    if (nw !== cf) return showAuthMsg(err, 'New passcodes do not match.');
    const users = await getStoredUsers();
    if (users.length && !isForcedChange && !(await passwordMatches(cur, users[0].passwordHash))) return showAuthMsg(err, 'Current password is incorrect.');
    const json = JSON.stringify([{ username: uname, passwordHash: await sha256(nw), isDefault: false }]);
    try { localStorage.setItem(KEYS.AUTH_USERS, json); } catch {}
    appStorage.setItem(KEYS.AUTH_USERS, json, { silent: true }); setActiveUser(uname, true);
    showAuthMsg(err, ''); showAuthMsg(ok, 'Screen lock passcode updated successfully!');
    setTimeout(() => { isForcedChange = false; closeAccountModal(); }, 900);
  });
  gid('btnAuthLogout')?.addEventListener('click', async () => {
    const users = await getStoredUsers();
    if (users.length) { if (confirm('Lock screen on this device?')) { clearActiveUser(); showLogin(); } }
    else openAccountModal(false);
  });
  const users = await getStoredUsers();
  if (!users.length || getActiveUser()) hideLogin(); else showLogin();
}

// ============================================================================
// LIGHTWEIGHT JSON BACKUP & EXPORT/IMPORT
// ============================================================================
export function downloadJsonFile(obj, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
  const a = el('a', { href: url, download: filename }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function exportJSON(fullArchive = false) {
  flushDebounced();
  if (fullArchive) {
    const records = {};
    for (const k of appStorage.keys()) if (isSyncableKey(k)) records[k] = appStorage.getItem(k);
    return downloadJsonFile({ version: 2, exportType: 'v2-full-kv', exportedAt: new Date().toISOString(), records }, `todo-full-backup-${getTodayStr()}.json`);
  }
  const out = {
    version: 1, exportType: 'todo-complete', exportedAt: new Date().toISOString(), entries: {}, weeks: {},
    decks: (() => { try { return JSON.parse(appStorage.getItem(KEYS.DECKS) || '[]'); } catch { return []; } })(),
    deckUsage: (() => { try { return JSON.parse(appStorage.getItem(KEYS.DECK_USAGE) || '{}'); } catch { return {}; } })()
  };
  for (const k of appStorage.keys()) {
    if (k.startsWith(KEYS.WEEK_PREFIX)) { try { out.weeks[k.slice(KEYS.WEEK_PREFIX.length)] = JSON.parse(appStorage.getItem(k)); } catch {} }
    else if (/^td_\d{4}-\d{2}-\d{2}$/.test(k)) { try { out.entries[k.slice(3)] = JSON.parse(appStorage.getItem(k)); } catch {} }
  }
  downloadJsonFile(out, `todo-planner-${getTodayStr()}.json`);
}

function importJSON(file) {
  if (!file) return;
  const r = new FileReader();
  r.onerror = () => alert('Failed to read file.');
  r.onload = (ev) => {
    let o; try { o = JSON.parse(ev.target.result); } catch { return alert('Invalid JSON file.'); }
    if (!o || typeof o !== 'object') return;
    if (o.exportType === 'v2-full-kv' && o.records && typeof o.records === 'object') {
      const n = Object.keys(o.records).length;
      const mode = prompt(`Found full v2 archive (${n} records). Type "merge" or "replace".`, 'merge')?.trim().toLowerCase();
      if (mode !== 'merge' && mode !== 'replace') return;
      if (mode === 'replace') appStorage.keys().filter(isSyncableKey).forEach((k) => appStorage.removeItem(k));
      Object.entries(o.records).forEach(([k, v]) => { if (isSyncableKey(k) && (mode !== 'merge' || appStorage.getItem(k) === null)) appStorage.setItem(k, v); });
      emit('undo:restored'); scheduleCloudPush(100);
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
    Object.entries(o.weeks || {}).forEach(([w, d]) => { if (/^\d{4}-\d{2}-W\d+$/.test(w) && d) vw[w] = { tasks: Array.isArray(d.tasks) ? d.tasks : [], notes: d.notes || '' }; });
    const total = Object.keys(ve).length + Object.keys(vw).length;
    if (!total) return alert('No valid data found.');
    const mode = prompt(`Found ${total} items. Type "merge" or "replace".`, 'merge')?.trim().toLowerCase();
    if (mode !== 'merge' && mode !== 'replace') return alert('Cancelled.');
    if (mode === 'replace') appStorage.keys().filter((k) => k.startsWith(KEYS.STORAGE_PREFIX) || k.startsWith(KEYS.WEEK_PREFIX) || /^(tsk_|lrn_|note_|hlog_)/.test(k) || k === KEYS.TASK_LOCATIONS || k === KEYS.DELETED_TASK_IDS || k === KEYS.DELETED_LEARNING_IDS).forEach((k) => appStorage.removeItem(k));
    let ei = 0, wi = 0;
    Object.entries(ve).forEach(([ds, d]) => {
      if (mode === 'merge' && appStorage.getItem(`td_${ds}`)) return;
      (d.tasks || []).forEach((t) => { if (t?.id) unrecordDeletedTaskId(t.id); });
      (d.learnings || []).forEach((l) => { if (l?.id) unrecordDeletedLearningId(l.id); });
      appStorage.setItem(`td_${ds}`, JSON.stringify(d)); ei++;
    });
    Object.entries(vw).forEach(([w, d]) => { if (mode === 'merge' && appStorage.getItem(`tdw_${w}`)) return; appStorage.setItem(`tdw_${w}`, JSON.stringify(d)); wi++; });
    emit('undo:restored'); alert(`\u2713 Import complete.\nDaily: ${ei}\nWeekly: ${wi}`);
  };
  r.readAsText(file);
}

function handleCloseWithBackup() {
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

// ============================================================================
// LIGHTWEIGHT SHARED EISENHOWER & PEOPLE HELPERS (FOR MAIN CALENDAR RENDER)
// ============================================================================
export function getEisenLabelTemplate() {
  let t = null; try { t = JSON.parse(appStorage.getItem(KEYS.EISEN_TEMPLATE) || 'null'); } catch {}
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

export function saveEisenLabelTemplate(t) {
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

export function getEisenData(ds) {
  if (!ds) return { quadrants: { do_now: { items: [] }, do_later: { items: [] }, delegate: { items: [] }, delete: { items: [] } }, justStart: {} };
  const raw = appStorage.getItem(KEYS.EISEN_PREFIX + ds);
  let d = null; if (raw) try { d = JSON.parse(raw); } catch {}
  if (!d || typeof d !== 'object') d = {};
  if (!d.quadrants || typeof d.quadrants !== 'object') d.quadrants = {};
  if (!d.justStart || typeof d.justStart !== 'object') d.justStart = {};
  const tpl = getEisenLabelTemplate(), validIds = new Set();
  (getData(ds)?.tasks || []).forEach((t) => {
    if (t.text?.trim()) { validIds.add(`task_${t.id}`); if (t.id) validIds.add(String(t.id)); }
  });
  let prunedAny = false;
  QUADRANT_KEYS.forEach((k) => {
    const q = (d.quadrants[k] && typeof d.quadrants[k] === 'object') ? d.quadrants[k] : {};
    if (!Array.isArray(q.items)) q.items = [];
    const clean = [];
    for (const it of q.items) {
      if (!it?.id || it.kind === 'learning' || String(it.id).startsWith('learn_')) { prunedAny = true; continue; }
      if (it.kind === 'batch') {
        const origIds = Array.isArray(it.sourceIds) ? it.sourceIds.map(String) : [];
        const seen = new Set();
        const kept = origIds.filter((sid) => !seen.has(sid) && validIds.has(sid) && (seen.add(sid), true));
        if (!kept.length) { prunedAny = true; continue; }
        if (kept.length !== origIds.length) { it.sourceIds = kept; prunedAny = true; }
        clean.push(it);
        continue;
      }
      if (validIds.has(it.id) || (it.sourceId && (validIds.has(String(it.sourceId)) || validIds.has(`${it.kind}_${it.sourceId}`)))) clean.push(it);
      else prunedAny = true;
    }
    q.items = clean;
    q.items.forEach((it) => { if (![0, 1, 2, 3].includes(it.sub)) it.sub = null; if (!it.tag || !TAG_META[it.tag] || it.tag === 'learn') { it.tag = 'nothing'; prunedAny = true; } });
    q.label = tpl.quadrants[k].label; q.sub = { labels: tpl.quadrants[k].subLabels.slice() }; delete q._labelCustom;
    d.quadrants[k] = q;
  });
  if (d.justStart?.kind === 'learning' || String(d.justStart?.id).startsWith('learn_')) { d.justStart = {}; prunedAny = true; }
  if (prunedAny && raw) saveEisenData(ds, d);
  return d;
}
export function saveEisenData(ds, data) { appStorage.setItem(KEYS.EISEN_PREFIX + ds, JSON.stringify(data)); }

export function sanitizeEisenAllStorage() {
  try {
    for (const k of appStorage.keys()) {
      if (k.startsWith(KEYS.EISEN_PREFIX)) { const ds = k.slice(KEYS.EISEN_PREFIX.length); if (/^\d{4}-\d{2}-\d{2}$/.test(ds)) getEisenData(ds); }
    }
  } catch {}
}

/** O(D_month) instead of O(N*D): builds taskDone set directly from monthData (and only parses extra dates if cross-date referenced). */
function computeEisenCountsMap(y, m, monthData, onlyDate = null) {
  const map = {}, dim = getDaysInMonth(y, m);
  const start = onlyDate ? Number(onlyDate.slice(8, 10)) : 1, end = onlyDate ? start : dim;
  for (let d = start; d <= end; d++) {
    const ds = formatDateStr(y, m, d);
    if (!appStorage.getItem(KEYS.EISEN_PREFIX + ds)) continue;
    const data = getEisenData(ds);
    if (!data?.quadrants) continue;
    const doneSet = new Set(((monthData?.[ds] || getData(ds))?.tasks || []).filter((t) => t.status === 'done').map((t) => t.id));
    const c = [0, 0, 0, 0];
    QUADRANT_KEYS.forEach((k, idx) => (data.quadrants[k]?.items || []).forEach((it) => {
      if (it?.kind === 'task' && !doneSet.has(it.sourceId)) c[idx]++;
      else if (it?.kind === 'batch' && Array.isArray(it.sourceIds) && it.sourceIds.some((sid) => !doneSet.has(sid))) c[idx]++;
    }));
    if (c[0] + c[1] + c[2] + c[3] > 0) map[ds] = c;
  }
  return map;
}

export const normalizePjName = (n) => String(n || '').toLowerCase().trim().replace(/\s+/g, ' ');
export const initialsOfPj = (n) => {
  const parts = String(n || '?').trim().split(/\s+/).filter(Boolean);
  return parts.length >= 2 ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase() : String(n || '?').slice(0, 2).toUpperCase();
};
export function getPjDayData(ds) { try { const p = JSON.parse(appStorage.getItem(`${KEYS.PJ_PREFIX}${ds}`) || 'null'); return (p && typeof p === 'object') ? p : null; } catch { return null; } }
export function loadPjContacts() { try { const p = JSON.parse(appStorage.getItem(KEYS.CONTACTS) || '[]'); return Array.isArray(p) ? p : []; } catch { return []; } }
export function loadPjMeta() {
  try {
    const p = JSON.parse(appStorage.getItem(KEYS.PEOPLE_META) || 'null');
    return (p && typeof p === 'object') ? { customTags: [], profiles: {}, savedViews: [], notContactedDays: 60, backups: [], mergedPersonIds: {}, deletedPersonIds: {}, ...p } : { customTags: [], profiles: {}, savedViews: [], notContactedDays: 60, backups: [], mergedPersonIds: {}, deletedPersonIds: {} };
  } catch { return { customTags: [], profiles: {}, savedViews: [], notContactedDays: 60, backups: [], mergedPersonIds: {}, deletedPersonIds: {} }; }
}
export function savePjMeta(meta) { if (meta) try { appStorage.setItem(KEYS.PEOPLE_META, JSON.stringify(meta)); } catch {} pjFuIdx = null; }
export function invalidatePjCache() { pjFuIdx = null; lazyApi?.invalidatePjCache?.(); }

export function savePjContacts(arr) {
  try {
    const clean = Array.isArray(arr) ? arr : [], now = Date.now();
    appStorage.setItem(KEYS.CONTACTS, JSON.stringify(clean));
    clean.forEach((c) => { const cid = c?.id || c?.personId; if (cid) { clearLocalDeletedKey(`ctc_${cid}`); appStorage.setItem(`ctc_${cid}`, JSON.stringify({ ...c, id: cid, updatedAt: c.updatedAt || now })); } });
  } catch {}
  invalidatePjCache();
}
export function savePjDayData(ds, data) {
  if (!ds) return;
  const key = `${KEYS.PJ_PREFIX}${ds}`, encs = Array.isArray(data?.encounters) ? data.encounters : [];
  if (!encs.length && !data?.dayNotes) { appStorage.removeItem(key); recordLocalDeletedKey(key, Date.now()); }
  else {
    const payload = { encounters: encs, ...(data?.dayNotes ? { dayNotes: data.dayNotes } : {}) };
    appStorage.setItem(key, JSON.stringify(payload));
    const now = Date.now();
    encs.forEach((e) => { if (e?.id) { clearLocalDeletedKey(`int_${e.id}`); appStorage.setItem(`int_${e.id}`, JSON.stringify({ ...e, dateStr: ds, updatedAt: e.updatedAt || now })); } });
  }
  invalidatePjCache();
}

export function getPjFollowUpsForDate(ds) {
  if (!ds) return [];
  if (pjFuIdx && pjFuIdxRev === dataRev) return pjFuIdx.get(ds) || [];
  const meta = loadPjMeta(), idx = new Map(), nameByPid = new Map();
  const resolve = (pid) => {
    let cur = pid; const seen = new Set();
    while (cur && meta.mergedPersonIds?.[cur]?.targetPid && !seen.has(cur)) { seen.add(cur); cur = meta.mergedPersonIds[cur].targetPid; }
    return cur;
  };
  for (const c of loadPjContacts()) {
    const rawPid = c?.personId || normalizePjName(c?.name);
    if (!rawPid || meta.deletedPersonIds?.[rawPid]) continue;
    const pid = resolve(rawPid);
    if (!nameByPid.has(pid)) nameByPid.set(pid, meta.profiles?.[pid]?.displayName || c.name || pid);
  }
  const pushFu = (date, item) => { if (date) { if (!idx.has(date)) idx.set(date, []); idx.get(date).push(item); } };
  for (const k of appStorage.keys()) {
    if (!k.startsWith(KEYS.PJ_PREFIX)) continue;
    const dStr = k.slice(KEYS.PJ_PREFIX.length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dStr)) continue;
    for (const e of (getPjDayData(dStr)?.encounters || [])) {
      const rawPid = e?.personId || normalizePjName(e?.name);
      if (!rawPid || meta.deletedPersonIds?.[rawPid]) continue;
      const pid = resolve(rawPid), cName = meta.profiles?.[pid]?.displayName || nameByPid.get(pid) || e.name || 'Unnamed';
      nameByPid.set(pid, cName);
      if (e.followUp && !e.followUpDone) pushFu(e.followUp, { personId: pid, name: cName, action: e.followUpAction || 'Follow up', source: 'encounter', status: 'open', due: e.followUp, encounterId: e.id, encounterDate: dStr });
    }
  }
  for (const [pid, pr] of Object.entries(meta.profiles || {})) {
    if (pr?.nextActionDue && pr.nextActionStatus !== 'done' && !meta.deletedPersonIds?.[pid]) {
      pushFu(pr.nextActionDue, { personId: pid, name: pr.displayName || nameByPid.get(pid) || pid, action: pr.nextAction || 'Follow-up', source: 'profile', status: 'open', due: pr.nextActionDue });
    }
  }
  pjFuIdx = idx; pjFuIdxRev = dataRev;
  return idx.get(ds) || [];
}

function buildCellPeopleHTML(encounters) {
  if (!encounters?.length) return '';
  const seen = new Set(), people = [];
  encounters.forEach((e) => {
    const pid = e.personId || normalizePjName(e.name);
    if (!pid || seen.has(pid)) return;
    seen.add(pid);
    people.push({ name: e.name || '?', tag: (Array.isArray(e.tags) ? e.tags : []).find((t) => PJ_TAGS.includes(t)) || '', personId: pid });
  });
  let html = people.slice(0, 2).map((p) => `<div class="cell-person-name" data-pid="${escapeAttr(p.personId)}" data-tag="${escapeAttr(p.tag)}" title="${escapeAttr(p.name)}">&#128101; ${escapeHtml(p.name)}</div>`).join('');
  if (people.length > 2) html += `<div style="font-size:0.5rem;color:var(--text-secondary);padding-left:3px;">+ ${people.length - 2} more</div>`;
  return html;
}
function buildCellFollowUpHTML(followUps) {
  if (!followUps?.length) return '';
  const seen = new Set(), items = [];
  followUps.forEach((fu) => { if (fu.personId && !seen.has(fu.personId)) { seen.add(fu.personId); items.push(fu); } });
  let html = items.slice(0, 2).map((f) => `<div class="cell-person-name cell-followup-name" data-pid="${escapeAttr(f.personId)}" title="Follow-up: ${escapeAttr(f.name)}${f.action ? ' - ' + escapeAttr(f.action) : ''}">&#9200; ${escapeHtml(f.name)}</div>`).join('');
  if (items.length > 2) html += `<div style="font-size:0.5rem;color:var(--warning);padding-left:3px;">+ ${items.length - 2} more follow-up(s)</div>`;
  return html;
}

// ============================================================================
// LAZY BRIDGE (DEMAND + IDLE PREFETCH)
// ============================================================================
let lazyPromise = null, lazyApi = null;
export function setLazyHandlers(api) { lazyApi = api; }
export function scheduleCloudPush(delayMs = 800) {
  if (lazyApi?.scheduleCloudPush) lazyApi.scheduleCloudPush(delayMs);
  else state.pendingSyncMutations = true;
}
export async function ensureLazy() {
  if (lazyApi) return lazyApi;
  if (!lazyPromise) {
    lazyPromise = import('./lazy.js').then((mod) => {
      lazyApi = mod.initLazy();
      return lazyApi;
    }).catch((err) => { lazyPromise = null; console.error('[LazyLoad]', err); throw err; });
  }
  return lazyPromise;
}

// ============================================================================
// TASKS ENGINE
// ============================================================================
let currentDraggingTaskId = null, toolbarPointerDown = false, pendingFileTargetTaskId = null;
let textCalendarDragSrc = null, textCalendarDebounceTimer = null;

export function parseTaskTimeblock(text) {
  if (!text) return 'unscheduled';
  const m = (String(text).split('\n')[0] || '').match(/@(\d{1,2})(?::\d{2})?(am|pm)?(?:-\d{1,2})?\b/i);
  if (!m) return 'unscheduled';
  let hour = parseInt(m[1], 10);
  const mer = (m[2] || '').toLowerCase();
  if (mer === 'pm' && hour < 12) hour += 12;
  if (mer === 'am' && hour === 12) hour = 0;
  if (isNaN(hour) || hour < 0 || hour > 24) return 'unscheduled';
  if (hour === 24) hour = 21;
  return String(Math.min(21, Math.floor(hour / 3) * 3));
}
export function applyTaskTimeblock(text, blockId) {
  const lines = String(text || '').split('\n');
  let first = (lines[0] || '').replace(/\s*@\d{1,2}(?::\d{2})?(am|pm)?(?:-\d{1,2})?\b/gi, '').trimEnd();
  if (blockId && blockId !== 'unscheduled') first = first ? `${first} @${blockId}` : `@${blockId}`;
  return [first, ...lines.slice(1)].join('\n');
}
export function getTaskShortform(task) {
  const raw = typeof task === 'string' ? task : (task?.text || '');
  if (!raw.trim()) return 'Untitled';
  const first = raw.split('\n')[0].trim().replace(/@\d{1,2}(?::\d{2})?(?:am|pm)?(?:-\d{1,2})?\b/gi, '')
    .replace(/^[-*+]\s+/, '').replace(/^\[[ xX]\]\s*/, '').trim();
  return !first ? 'Untitled' : (first.length > 16 ? `${first.slice(0, 13).trim()}...` : first);
}
export const sortTasksForDisplay = (tasks) => (tasks || []).slice().sort((a, b) => (a.status === 'done' ? 1 : 0) - (b.status === 'done' ? 1 : 0));
function autoResizeTextarea(ta) { if (ta) { ta.style.height = 'auto'; ta.style.height = `${ta.scrollHeight}px`; } }
const anySelectionActive = () => state.selectedTaskIds.size > 0 || state.selectedLearningKeys.size > 0 || state.selectedEisenIds.size > 0 || state.selectedEisenSourceIds.size > 0;

export function setActiveTask(id) {
  if (state.activeTaskId === id) return;
  state.activeTaskId = id;
  document.querySelectorAll('#taskList .task-item').forEach((n) => n.classList.toggle('active-task', n.dataset.id === id));
  renderTaskToolbar();
}
export function clearTaskSelections() {
  state.selectedTaskIds.clear();
  document.querySelectorAll('.task-item.selected,.task-select-box.selected').forEach((n) => n.classList.remove('selected'));
  renderTaskToolbar();
}
function toggleTaskSelection(id) {
  if (state.selectedTaskIds.has(id)) state.selectedTaskIds.delete(id); else state.selectedTaskIds.add(id);
  const onFlag = state.selectedTaskIds.has(id), sel = document.querySelector(`.task-select-box[data-id="${id}"]`);
  if (sel) { sel.classList.toggle('selected', onFlag); sel.closest('.task-item')?.classList.toggle('selected', onFlag); }
  renderTaskToolbar();
}
function selectAllTasks(force) {
  const inc = (getCurrentData().tasks || []).filter((t) => t.status !== 'done');
  if (!inc.length) return;
  const should = typeof force === 'boolean' ? force : state.selectedTaskIds.size < inc.length;
  state.selectedTaskIds.clear();
  document.querySelectorAll('.task-item.selected,.task-select-box.selected').forEach((n) => n.classList.remove('selected'));
  if (should) inc.forEach((t) => {
    state.selectedTaskIds.add(t.id);
    const sb = document.querySelector(`.task-select-box[data-id="${t.id}"]`);
    sb?.classList.add('selected'); sb?.closest('.task-item')?.classList.add('selected');
  });
  renderTaskToolbar();
}

export function renderTaskToolbar() {
  const tb = document.getElementById('taskToolbar'), titleEl = document.getElementById('taskToolbarTitle'),
    actionsEl = document.getElementById('taskToolbarActions'), filesEl = document.getElementById('taskToolbarFiles');
  if (!tb || !titleEl || !actionsEl || !filesEl) return;
  const data = getCurrentData();
  if (state.selectedTaskIds.size > 0) {
    const n = state.selectedTaskIds.size, inc = (data.tasks || []).filter((t) => t.status !== 'done'), allSel = inc.length > 0 && n >= inc.length;
    tb.classList.remove('disabled'); titleEl.textContent = `${n}${n === 1 ? ' task' : ' tasks'} selected`; titleEl.classList.remove('empty'); filesEl.innerHTML = '';
    actionsEl.innerHTML = `<button class="task-toolbar-btn" data-tt="bulk-select-all" title="${allSel ? 'Deselect all tasks' : 'Select all tasks'}">${allSel ? '&#9744; Deselect All' : '&#9745; Select All'}</button><button class="task-toolbar-btn success" data-tt="bulk-done">&#10003; Done</button><button class="task-toolbar-btn" data-tt="bulk-todo">&#9675; Todo</button>${renderDeferGroupHtml('taskBulkDeferMult', 'tt="bulk-defer"', state.currentTaskDeferMult, true)}<button class="task-toolbar-btn danger" data-tt="bulk-delete">&#128465; Delete</button><button class="task-toolbar-btn" data-tt="bulk-clear">&#10005; Clear</button>`;
    return;
  }
  const t = (data.tasks || []).find((x) => x.id === state.activeTaskId);
  if (!t) {
    state.activeTaskId = null;
    const inc = (data.tasks || []).filter((x) => x.status !== 'done');
    if (inc.length > 0) {
      tb.classList.remove('disabled'); titleEl.textContent = 'Select tasks or edit'; titleEl.classList.add('empty'); filesEl.innerHTML = '';
      actionsEl.innerHTML = `<button class="task-toolbar-btn" data-tt="bulk-select-all" title="Select all incomplete tasks">&#9745; Select All (${inc.length})</button>`;
      return;
    }
    tb.classList.add('disabled'); titleEl.textContent = 'Select a task to edit it'; titleEl.classList.add('empty'); filesEl.innerHTML = ''; actionsEl.innerHTML = '';
    return;
  }
  tb.classList.remove('disabled');
  const txt = firstLineOf(t.text);
  titleEl.textContent = t.draft === true ? (txt || '(draft task)') : (txt || '(untitled task)');
  titleEl.classList.toggle('empty', !txt && t.draft !== true);
  actionsEl.innerHTML = `<button class="task-toolbar-btn" data-tt="bulk-select-all" title="Select all tasks">&#9745; Select All</button><select class="task-timeblock-select" id="ttTimeblock" title="Timeblock">${TIMEBLOCK_DEFS.map((d) => `<option value="${d.id}">&#9201; ${escapeHtml(d.label)}</option>`).join('')}</select>${renderDeferGroupHtml('taskSingleDeferMult', 'tt="defer"', state.currentTaskDeferMult, true)}<button class="task-attach" data-tt="attach" title="Attach a file path">&#128206;</button><button class="task-delete" data-tt="delete" title="Delete task">&#10005;</button>`;
  const selTb = document.getElementById('ttTimeblock'); if (selTb) selTb.value = parseTaskTimeblock(t.text) || 'unscheduled';
  filesEl.innerHTML = (t.attachments || []).map((p) => `<div class="file-path-chip"><span>${escapeHtml(p)}</span><button type="button" class="file-path-copy" title="Copy path">&#128203;</button><button type="button" class="file-path-remove" title="Remove">&#10005;</button></div>`).join('');
}

function renderTextCalendarList(texts) {
  const listEl = document.getElementById('taskList'); if (!listEl) return;
  const arr = Array.isArray(texts) ? texts.filter((x) => typeof x === 'string') : [];
  listEl.innerHTML = `<div class="text-calendar-list">${arr.length ? arr.map((x, i) => `
    <div class="text-calendar-row" data-text-index="${i}" draggable="true"><span class="text-calendar-drag-handle" title="Drag to reorder">&#x283F;</span><span class="text-calendar-index">${i + 1}</span><input class="text-calendar-input" data-text-index="${i}" type="text" maxlength="160" value="${escapeHtml(x)}" placeholder="Day text..."><div class="text-calendar-actions-cell"><button type="button" class="text-calendar-move-btn" data-text-move-up="${i}"${i === 0 ? ' disabled' : ''}>&#9650;</button><button type="button" class="text-calendar-move-btn" data-text-move-down="${i}"${i === arr.length - 1 ? ' disabled' : ''}>&#9660;</button><button type="button" class="text-calendar-delete" data-text-delete="${i}" title="Delete text">&#10005;</button></div></div>`).join('') : '<div class="text-calendar-empty">No day text yet. Click "Add Day Text" to add the first one.</div>'}</div>`;
}
const getTextCalendarData = () => (state.selectionMode === 'daily' && state.selectedDateStr && Array.isArray(getCurrentData().textCalendar)) ? getCurrentData().textCalendar : [];
function saveTextCalendarList(arr, rerender = true) {
  if (state.selectionMode !== 'daily' || !state.selectedDateStr) return;
  const data = getCurrentData(); data.textCalendar = (Array.isArray(arr) ? arr : []).map((x) => String(x ?? ''));
  state.currentDataCache = structuredClone(data);
  if (!isDayEmpty(data)) saveData(state.selectedDateStr, data); else deleteData(state.selectedDateStr);
  if (rerender) renderTextCalendarList(data.textCalendar);
  emit('cell:update', { dateStr: state.selectedDateStr, pop: true }); showSaved();
}
export function addTextCalendarEntry() {
  if (state.selectionMode !== 'daily' || !state.selectedDateStr) return;
  const arr = getTextCalendarData().slice(); arr.push(''); saveTextCalendarList(arr, true);
  const last = Array.from(document.querySelectorAll('#taskList .text-calendar-input')).at(-1);
  if (last) { last.focus(); last.scrollIntoView({ block: 'nearest' }); }
}

export function moveTaskToPosition(taskId, targetBlockId, targetTaskId, dropPosition) {
  const data = getCurrentData(); data.tasks = data.tasks || [];
  const idx = data.tasks.findIndex((t) => t.id === taskId); if (idx === -1) return;
  pushUndo('Move task');
  if (targetBlockId != null) data.tasks[idx].text = applyTaskTimeblock(data.tasks[idx].text, targetBlockId);
  if (targetTaskId && targetTaskId !== taskId) {
    const [rem] = data.tasks.splice(idx, 1), tIdx = data.tasks.findIndex((t) => t.id === targetTaskId);
    if (tIdx !== -1) data.tasks.splice(dropPosition === 'before' ? tIdx : tIdx + 1, 0, rem); else data.tasks.push(rem);
  }
  state.currentDataCache = structuredClone(data); saveCurrentData(data); renderTaskList(data.tasks); renderTaskToolbar();
}
function toggleTaskStatus(id) {
  pushUndo('Toggle status');
  const data = getCurrentData(), t = data.tasks?.find((x) => x.id === id); if (!t) return;
  t.status = t.status === 'done' ? 'todo' : 'done';
  state.currentDataCache = structuredClone(data); saveCurrentData(data); renderTaskList(data.tasks); emit('eisen:render');
}
function deleteTask(id) {
  if (!id) return;
  recordDeletedTaskId(id); pushUndo('Delete task');
  const rowEl = document.querySelector(`#taskList .task-item[data-id="${id}"]`), data = getCurrentData();
  data.tasks = (data.tasks || []).filter((t) => t.id !== id);
  state.selectedTaskIds.delete(id); if (state.activeTaskId === id) state.activeTaskId = null;
  renderTaskToolbar(); state.currentDataCache = structuredClone(data); saveCurrentData(data);
  const delLoc = getTaskLocations()[id];
  if (delLoc?.dateStr && delLoc.dateStr !== (state.selectionMode === 'daily' ? state.selectedDateStr : null)) {
    const od = getData(delLoc.dateStr);
    if (od?.tasks?.some((x) => x.id === id)) { const next = structuredClone(od); next.tasks = next.tasks.filter((x) => x.id !== id); if (!isDayEmpty(next)) saveData(delLoc.dateStr, next); else deleteData(delLoc.dateStr); }
  }
  pruneEisenItemGlobal('task', id, null); scheduleCloudPush(50);
  const finish = () => { renderTaskList(data.tasks); emit('eisen:render'); };
  if (rowEl) { let done = false; const fin = () => { if (!done) { done = true; finish(); } }; rowEl.classList.add('task-exit'); rowEl.addEventListener('animationend', fin, { once: true }); setTimeout(fin, 220); }
  else finish();
}
function addTaskCommon(afterId, blockId = null) {
  expandSectionIfCollapsed('tasksSection');
  const data = getCurrentData(), emptyDraft = data.tasks?.find((t) => !t.text || !t.text.trim());
  if (emptyDraft) {
    if (blockId && blockId !== 'unscheduled') emptyDraft.text = applyTaskTimeblock(emptyDraft.text, blockId);
    state.activeTaskId = emptyDraft.id; state.currentDataCache = structuredClone(data); renderTaskList(data.tasks);
    return setTimeout(() => { const ta = document.querySelector(`#taskList [data-id="${emptyDraft.id}"] .task-text`); if (ta) { ta.focus(); if (blockId && blockId !== 'unscheduled') try { ta.setSelectionRange(0, 0); } catch {} autoResizeTextarea(ta); } }, 50);
  }
  pushUndo('Add task'); data.tasks = data.tasks || [];
  const initText = (blockId && blockId !== 'unscheduled') ? ` @${blockId}` : '';
  const nt = { id: genUniqueId('t_'), text: initText, status: 'todo', attachments: [], votes: 0, draft: true };
  if (afterId) { const i = data.tasks.findIndex((t) => t.id === afterId); if (i !== -1) data.tasks.splice(i + 1, 0, nt); else data.tasks.push(nt); } else data.tasks.push(nt);
  state.activeTaskId = nt.id; state.currentDataCache = structuredClone(data); renderTaskList(data.tasks);
  setTimeout(() => {
    const ta = document.querySelector(`#taskList [data-id="${nt.id}"] .task-text`);
    if (ta) { ta.focus(); if (initText) try { ta.setSelectionRange(0, 0); } catch {} autoResizeTextarea(ta); }
    const row = document.querySelector(`#taskList .task-item[data-id="${nt.id}"]`);
    if (row) { row.classList.add('task-enter'); setTimeout(() => row.classList.remove('task-enter'), 300); }
  }, 50);
}
export const addTask = (afterId) => addTaskCommon(afterId, null);
export const addTaskInTimeblock = (blockId) => addTaskCommon(null, blockId);

export function renderTaskList(tasks) {
  const listEl = document.getElementById('taskList'); if (!listEl) return;
  if (state.viewMode === 'panchanga') {
    if (lazyApi?.renderPanchangaDetail) return lazyApi.renderPanchangaDetail(state.selectedDateStr);
    ensureLazy().then((L) => { if (state.viewMode === 'panchanga') L.renderPanchangaDetail(state.selectedDateStr); });
    return;
  }
  if (state.viewMode === 'people-text') return renderTextCalendarList(getCurrentData().textCalendar || []);
  const sc = document.getElementById('detailPanel'), prevScroll = sc ? sc.scrollTop : 0, act = document.activeElement;
  const editingTaskId = (act?.classList?.contains?.('task-text') && listEl.contains?.(act)) ? act.dataset?.id : null;
  const editingText = editingTaskId ? act.value : null, ss = editingTaskId ? act.selectionStart : null, se = editingTaskId ? act.selectionEnd : null;
  listEl.innerHTML = '';
  const allTasks = tasks || [], draft = allTasks.find((t) => t.draft === true || (!String(t.text || '').trim() && t.id === state.activeTaskId));
  const ordered = allTasks.filter((t) => !draft || t.id !== draft.id);
  const blockMap = Object.fromEntries(TIMEBLOCK_DEFS.map((d) => [d.id, []]));
  if (draft) (blockMap[parseTaskTimeblock(draft.text)] || blockMap.unscheduled).push(draft);
  ordered.forEach((t) => (blockMap[parseTaskTimeblock(t.text)] || blockMap.unscheduled).push(t));
  const frag = document.createDocumentFragment();
  TIMEBLOCK_DEFS.forEach((def) => {
    const blockTasks = sortTasksForDisplay(blockMap[def.id]), sec = document.createElement('div');
    sec.className = `task-timeblock-section ${blockTasks.length ? 'has-tasks' : 'is-empty'}`;
    sec.dataset.blockId = def.id; sec.dataset.taskCount = String(blockTasks.length);
    sec.innerHTML = `<div class="task-timeblock-header"><div class="task-timeblock-title"><span class="task-timeblock-icon">&#9201;</span><span class="task-timeblock-name">${escapeHtml(def.label)}</span><span class="task-timeblock-count">(${blockTasks.length})</span></div><div class="task-timeblock-actions"><button type="button" class="task-timeblock-add-btn" data-add-block="${def.id}" title="Add task in ${escapeHtml(def.shortLabel)}">+ Add</button></div></div>`;
    const body = document.createElement('div'); body.className = 'task-timeblock-body'; body.dataset.blockId = def.id;
    if (!blockTasks.length) {
      body.appendChild(el('div', { className: 'task-timeblock-empty' }, def.id === 'unscheduled' ? 'No unscheduled tasks' : `Drop tasks here or click + Add for ${def.shortLabel}`));
    } else {
      blockTasks.forEach((task) => {
        const isSel = state.selectedTaskIds.has(task.id), isActive = task.id === state.activeTaskId, raw = task.text || '', hasText = raw.trim() !== '';
        const tbId = parseTaskTimeblock(raw), def2 = TIMEBLOCK_DEFS.find((d) => d.id === tbId);
        let meta = (tbId && tbId !== 'unscheduled') ? `<span class="task-meta-pill task-tb-pill" title="Timeblock: ${escapeHtml(def2?.label || '')}">\u23f1 ${escapeHtml(def2 ? def2.shortLabel : `${tbId}-${Number(tbId) + 3}`)}</span>` : '';
        if (task.attachments?.length) meta += `<span class="task-meta-pill" title="Attachments">\ud83d\udcce ${task.attachments.length}</span>`;
        const item = el('div', { className: `task-item${task.status === 'done' ? ' done' : ''}${task.draft === true ? ' task-draft' : ''}${isSel ? ' selected' : ''}${isActive ? ' active-task' : ''}`, dataset: { id: task.id }, draggable: 'true' });
        const metaHtml = meta ? `<div class="task-row-meta">${meta}</div>` : '';
        item.innerHTML = `<div class="task-row-main"><div class="task-select-box${isSel ? ' selected' : ''}" data-id="${task.id}"></div><div class="task-drag-handle" draggable="true" data-id="${task.id}" title="Drag to timeblock, calendar day, or Eisenhower Matrix">&#10070;</div><div class="task-checkbox ${task.status === 'done' ? 'checked' : ''}" data-id="${task.id}"></div><div class="task-text-wrap"><div class="task-text-view${hasText ? '' : ' empty'}" data-id="${task.id}">${hasText ? renderMarkdown(raw) : 'Click to add a task.'}</div><textarea class="task-text" rows="1" data-id="${task.id}">${escapeHtml(raw)}</textarea></div>${metaHtml}<button type="button" class="task-more-btn" data-mobile-task-menu="${task.id}" aria-label="Task actions" title="Task actions">&#8942;</button><button type="button" class="task-delete-btn" data-delete-task="${task.id}" title="Delete task" aria-label="Delete task">&#10005;</button></div>`;
        body.appendChild(item);
        const ta = item.querySelector('.task-text'); if (ta) { ta.placeholder = TASK_PLACEHOLDER; autoResizeTextarea(ta); }
      });
    }
    sec.appendChild(body); frag.appendChild(sec);
  });
  listEl.replaceChildren(frag);
  if (sc) { sc.scrollTop = prevScroll; requestAnimationFrame(() => { sc.scrollTop = prevScroll; }); }
  if (editingTaskId) {
    for (const ta of listEl.querySelectorAll('.task-text')) {
      if (ta.dataset?.id !== editingTaskId) continue;
      if (editingText !== null && ta.value !== editingText) ta.value = editingText;
      ta.closest('.task-text-wrap')?.classList.add('editing'); autoResizeTextarea(ta); ta.focus?.({ preventScroll: true });
      try { if (typeof ss === 'number' && typeof se === 'number') ta.setSelectionRange(ss, se); } catch {}
      break;
    }
  }
  renderTaskToolbar();
}

async function copyTaskListPng() {
  const data = getCurrentData(), rawTasks = data.tasks || [];
  if (!rawTasks.length) return alert('No tasks to export.');
  const tasks = sortTasksForDisplay(rawTasks), btn = document.getElementById('btnTaskListPng'), oldTxt = btn?.textContent || '';
  if (btn) { btn.textContent = '\u2026'; btn.disabled = true; }
  const cs = getComputedStyle(document.documentElement), bg = cs.getPropertyValue('--card-bg').trim() || '#ffffff',
    textCol = cs.getPropertyValue('--text').trim() || '#14161b', textSec = cs.getPropertyValue('--text-secondary').trim() || '#6a7280',
    borderCol = cs.getPropertyValue('--border').trim() || 'rgba(17,24,39,.075)';
  let title = state.selectionMode === 'daily' && state.selectedDateStr ? getFormattedDate(state.selectedDateStr) : (state.selectionMode === 'weekly' && state.selectedWeekId ? `Week: ${state.selectedWeekId}` : 'Task List');
  if (data.dayTitle?.trim()) title += ` \u00b7 ${data.dayTitle.trim()}`;
  const card = document.createElement('div');
  card.style.cssText = `width:720px;background:${bg};color:${textCol};font-family:Inter,system-ui,-apple-system,sans-serif;padding:32px;box-sizing:border-box;`;
  card.innerHTML = `<div style="font-size:22px;font-weight:700;letter-spacing:-.02em;margin-bottom:6px;">\ud83d\udccb ${escapeHtml(title)}</div><div style="font-size:13px;color:${textSec};margin-bottom:22px;">${tasks.filter((t) => t.status === 'done').length}/${tasks.length} tasks completed</div>` +
    tasks.map((t) => {
      const isDone = t.status === 'done', metas = [];
      if (t.votes > 0) metas.push(`<span>\u25b2 ${t.votes}</span>`);
      if (t.attachments?.length) metas.push(`<span>\ud83d\udcce ${t.attachments.length}</span>`);
      return `<div style="display:flex;gap:12px;padding:11px 0;border-bottom:1px solid ${borderCol};align-items:flex-start;"><div style="font-size:18px;flex-shrink:0;line-height:1.3;">${isDone ? '\u2611' : '\u2610'}</div><div style="flex:1;min-width:0;"><div style="font-size:14px;line-height:1.45;${isDone ? `color:${textSec};text-decoration:line-through;` : ''}word-break:break-word;">${escapeHtml(String(t.text || '(untitled)')).replace(/\n/g, '<br>')}</div>${metas.length ? `<div style="font-size:11px;color:${textSec};margin-top:4px;display:flex;gap:12px;flex-wrap:wrap;">${metas.join('')}</div>` : ''}</div></div>`;
    }).join('') + `<div style="font-size:10px;color:${textSec};margin-top:20px;text-align:center;opacity:.6;">Generated ${new Date().toLocaleString()}</div>`;
  try { await exportElementPng(card, `task-list-${state.selectedDateStr || state.selectedWeekId || 'export'}.png`, { scale: 2.5, width: 720 }); }
  catch { alert('Failed to export the task list.'); }
  finally { if (btn) { btn.textContent = oldTxt; btn.disabled = false; } }
}

function handleBulkTaskAction(kind, value) {
  const data = getCurrentData(), ids = Array.from(state.selectedTaskIds); if (!ids.length) return;
  if (kind === 'status') {
    pushUndo('Batch status');
    (data.tasks || []).forEach((t) => { if (state.selectedTaskIds.has(t.id)) t.status = value; });
    state.currentDataCache = structuredClone(data); saveCurrentData(data); renderTaskList(data.tasks); emit('eisen:render');
  } else if (kind === 'delete') {
    if (!confirm(`Delete ${ids.length} task(s)?`)) return;
    ids.forEach(recordDeletedTaskId); pushUndo('Batch delete');
    data.tasks = (data.tasks || []).filter((t) => !state.selectedTaskIds.has(t.id));
    if (ids.includes(state.activeTaskId)) state.activeTaskId = null;
    clearTaskSelections(); state.currentDataCache = structuredClone(data); saveCurrentData(data);
    ids.forEach((id) => pruneEisenItemGlobal('task', id, null)); scheduleCloudPush(50);
    renderTaskList(data.tasks); emit('eisen:render');
  } else if (kind === 'defer') {
    if (state.selectionMode !== 'daily' || !state.selectedDateStr) return alert('Batch defer is only available in Daily view.');
    pushUndo('Batch defer');
    const targetDate = addDaysToDateStr(state.selectedDateStr, value);
    const td = structuredClone(getData(targetDate) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] });
    td.tasks = td.tasks || [];
    const moved = [];
    data.tasks = (data.tasks || []).filter((t) => { if (state.selectedTaskIds.has(t.id)) { moved.push(t); return false; } return true; });
    const now = Date.now();
    moved.forEach((t) => { Object.assign(t, { dateStr: targetDate, updatedAt: now, movedAt: now }); recordTaskLocation(t.id, targetDate, now); td.tasks.push(t); });
    saveData(targetDate, td); ids.forEach((id) => pruneEisenItemGlobal('task', id, targetDate));
    if (ids.includes(state.activeTaskId)) state.activeTaskId = null;
    state.selectedTaskIds.clear(); state.currentDataCache = structuredClone(data); saveCurrentData(data);
    renderTaskList(data.tasks); emit('cell:update', { dateStr: state.selectedDateStr, pop: true });
    if (state.selectedDateStr !== targetDate) emit('cell:update', { dateStr: targetDate, pop: true });
    emit('eisen:render');
  }
}

function initTasks() {
  const listEl = document.getElementById('taskList'), tb = document.getElementById('taskToolbar'),
    filesEl = document.getElementById('taskToolbarFiles'), fileIn = document.getElementById('fileInput');
  fileIn?.addEventListener('change', () => {
    const file = fileIn.files?.[0]; if (!file) return;
    const prefix = appStorage.getItem(KEYS.FILE_PREFIX) || '', sep = prefix && !prefix.endsWith('\\') && !prefix.endsWith('/') ? '\\' : '';
    const fp = prefix ? `${prefix}${sep}${file.name}` : file.name;
    if (pendingFileTargetTaskId) {
      const data = getCurrentData(), t = data.tasks?.find((x) => x.id === pendingFileTargetTaskId);
      if (t) { t.attachments ||= []; if (!t.attachments.includes(fp)) t.attachments.push(fp); state.currentDataCache = structuredClone(data); saveCurrentData(data); renderTaskList(data.tasks); }
      pendingFileTargetTaskId = null;
    }
    fileIn.value = '';
  });

  if (listEl) {
    listEl.addEventListener('click', (e) => {
      if (state.viewMode === 'people-text') {
        const up = e.target.closest('[data-text-move-up]'), dn = e.target.closest('[data-text-move-down]'), del = e.target.closest('[data-text-delete]');
        if (up) { e.preventDefault(); const i = +up.dataset.textMoveUp, a = getTextCalendarData().slice(); if (i > 0 && i < a.length) { [a[i], a[i - 1]] = [a[i - 1], a[i]]; saveTextCalendarList(a, true); } return; }
        if (dn) { e.preventDefault(); const i = +dn.dataset.textMoveDown, a = getTextCalendarData().slice(); if (i >= 0 && i < a.length - 1) { [a[i], a[i + 1]] = [a[i + 1], a[i]]; saveTextCalendarList(a, true); } return; }
        if (del) { e.preventDefault(); const i = +del.dataset.textDelete, a = getTextCalendarData().slice(); if (i >= 0 && i < a.length) { a.splice(i, 1); saveTextCalendarList(a, true); } return; }
        return;
      }
      const delBtn = e.target.closest('[data-delete-task]'); if (delBtn) { e.stopPropagation(); e.preventDefault(); return deleteTask(delBtn.dataset.deleteTask); }
      const mobMenu = e.target.closest('[data-mobile-task-menu]'); if (mobMenu) { e.stopPropagation(); e.preventDefault(); return openTaskMobileMenu(mobMenu.dataset.mobileTaskMenu); }
      const addBlk = e.target.closest('[data-add-block]'); if (addBlk) { e.stopPropagation(); return addTaskInTimeblock(addBlk.dataset.addBlock); }
      const sb = e.target.closest('.task-select-box'); if (sb) { e.stopPropagation(); return toggleTaskSelection(sb.dataset.id); }
      const cb = e.target.closest('.task-checkbox'); if (cb) return toggleTaskStatus(cb.dataset.id);
      const item = e.target.closest('.task-item');
      if (item && !e.target.closest('.task-drag-handle,button,input,select,a')) {
        if (anySelectionActive()) { e.stopPropagation(); return toggleTaskSelection(item.dataset.id); }
        setActiveTask(item.dataset.id);
        const wrap = item.querySelector('.task-text-wrap'), ta = wrap?.querySelector('.task-text');
        if (ta) {
          const already = wrap.classList.contains('editing') && document.activeElement === ta;
          wrap.classList.add('editing');
          if (!already) { ta.focus(); autoResizeTextarea(ta); try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch {} }
        }
      }
    });
    listEl.addEventListener('dragstart', (e) => {
      if (state.viewMode === 'people-text') {
        const row = e.target.closest('.text-calendar-row'); if (!row) return;
        textCalendarDragSrc = +row.dataset.textIndex; e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(textCalendarDragSrc)); row.classList.add('text-calendar-dragging'); return;
      }
      if (e.target.closest('textarea:focus,input:focus,select,button')) return;
      const item = e.target.closest('.task-item'), id = e.target.closest('.task-drag-handle')?.dataset.id || item?.dataset.id;
      const task = id ? (getCurrentData().tasks || []).find((t) => t.id === id) : null;
      if (!task || !item) return;
      currentDraggingTaskId = task.id;
      try {
        e.dataTransfer.setData('application/x-task-id', task.id);
        e.dataTransfer.setData(MIME.TASK, JSON.stringify({ taskId: task.id, sourceDate: state.selectedDateStr }));
        e.dataTransfer.setData(MIME.EISEN, JSON.stringify({ item: { id: `task_${task.id}`, kind: 'task', sourceId: task.id, title: firstLineOf(task.text).slice(0, 90) || '(untitled task)', detail: task.text || '' }, origin: 'external', quadKey: null, cellIdx: null }));
        e.dataTransfer.setData('text/plain', task.text || ''); e.dataTransfer.effectAllowed = 'copyMove';
      } catch {}
      item.classList.add('task-dragging');
    });
    const clearDrops = () => listEl.querySelectorAll('.task-drop-before,.task-drop-after,.timeblock-drop-active,.text-calendar-drag-over-top,.text-calendar-drag-over-bottom,.text-calendar-dragging')
      .forEach((n) => n.classList.remove('task-drop-before', 'task-drop-after', 'timeblock-drop-active', 'text-calendar-drag-over-top', 'text-calendar-drag-over-bottom', 'text-calendar-dragging'));
    listEl.addEventListener('dragover', (e) => {
      if (state.viewMode === 'people-text' && textCalendarDragSrc !== null) {
        const row = e.target.closest('.text-calendar-row'); if (!row) return;
        e.preventDefault(); const r = row.getBoundingClientRect();
        row.classList.toggle('text-calendar-drag-over-top', e.clientY < r.top + r.height / 2);
        row.classList.toggle('text-calendar-drag-over-bottom', e.clientY >= r.top + r.height / 2); return;
      }
      if (!currentDraggingTaskId && !e.dataTransfer?.types?.includes('application/x-task-id')) return;
      const sec = e.target.closest('.task-timeblock-section'), item = e.target.closest('.task-item');
      if (!sec && !item) return;
      e.preventDefault(); e.dataTransfer.dropEffect = 'move'; sec?.classList.add('timeblock-drop-active');
      if (item && item.dataset.id !== currentDraggingTaskId) {
        const r = item.getBoundingClientRect(), top = (e.clientY - r.top) < (r.height / 2);
        item.classList.toggle('task-drop-before', top); item.classList.toggle('task-drop-after', !top);
      }
    });
    listEl.addEventListener('dragleave', (e) => {
      const item = e.target.closest('.task-item'); if (item && !item.contains(e.relatedTarget)) item.classList.remove('task-drop-before', 'task-drop-after');
      const sec = e.target.closest('.task-timeblock-section'); if (sec && !sec.contains(e.relatedTarget)) sec.classList.remove('timeblock-drop-active');
      const row = e.target.closest('.text-calendar-row'); if (row) row.classList.remove('text-calendar-drag-over-top', 'text-calendar-drag-over-bottom');
    });
    listEl.addEventListener('drop', (e) => {
      if (state.viewMode === 'people-text' && textCalendarDragSrc !== null) {
        const row = e.target.closest('.text-calendar-row'); if (!row) return;
        e.preventDefault(); const targetIdx = +row.dataset.textIndex, r = row.getBoundingClientRect(), after = e.clientY >= r.top + r.height / 2;
        const fromIdx = textCalendarDragSrc; textCalendarDragSrc = null; clearDrops();
        if (isNaN(fromIdx) || isNaN(targetIdx) || fromIdx === targetIdx) return;
        const arr = getTextCalendarData().slice(), [mv] = arr.splice(fromIdx, 1);
        arr.splice(Math.max(0, Math.min(arr.length, fromIdx < targetIdx ? (after ? targetIdx : targetIdx - 1) : (after ? targetIdx + 1 : targetIdx))), 0, mv);
        return saveTextCalendarList(arr, true);
      }
      const draggedId = e.dataTransfer?.getData('application/x-task-id') || currentDraggingTaskId; clearDrops();
      if (!draggedId) return;
      const item = e.target.closest('.task-item'), sec = e.target.closest('.task-timeblock-section'); if (!sec && !item) return;
      e.preventDefault(); e.stopPropagation();
      const targetBlockId = sec?.dataset.blockId || 'unscheduled';
      if (item && item.dataset.id !== draggedId) {
        const r = item.getBoundingClientRect();
        moveTaskToPosition(draggedId, targetBlockId, item.dataset.id, (e.clientY - r.top) < (r.height / 2) ? 'before' : 'after');
      } else moveTaskToPosition(draggedId, targetBlockId, null, null);
    });
    window.addEventListener('dragend', () => {
      currentDraggingTaskId = null; textCalendarDragSrc = null;
      document.querySelectorAll('.task-item.task-dragging').forEach((n) => n.classList.remove('task-dragging')); clearDrops();
    });
    listEl.addEventListener('focusin', (e) => { const item = e.target.closest('.task-item'); if (item && !e.target.closest('.task-select-box')) setActiveTask(item.dataset.id); });
    listEl.addEventListener('input', (e) => {
      if (e.target.classList.contains('text-calendar-input')) {
        const idx = +e.target.dataset.textIndex, arr = getTextCalendarData().slice();
        if (!isNaN(idx)) { arr[idx] = e.target.value; getCurrentData().textCalendar = arr; clearTimeout(textCalendarDebounceTimer); textCalendarDebounceTimer = setTimeout(() => saveTextCalendarList(arr, false), 400); }
        return;
      }
      if (e.target.classList.contains('task-text')) {
        const t = getCurrentData().tasks?.find((x) => x.id === e.target.dataset.id);
        if (t) { t.text = e.target.value; emit('detail:schedule-save'); }
        autoResizeTextarea(e.target);
      }
    });
    listEl.addEventListener('keydown', (e) => {
      if (state.viewMode === 'people-text' && e.target.classList.contains('text-calendar-input')) {
        if (e.key === 'Enter') { e.preventDefault(); clearTimeout(textCalendarDebounceTimer); const idx = +e.target.dataset.textIndex, arr = getTextCalendarData().slice(); if (!isNaN(idx)) { arr[idx] = e.target.value.trim(); saveTextCalendarList(arr, true); addTextCalendarEntry(); } }
        else if (e.key === 'Escape') { e.preventDefault(); e.target.blur(); }
        return;
      }
      if (e.target.classList.contains('task-text')) {
        if ((e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) || e.key === 'Escape') {
          e.preventDefault(); if (!e.target.value.trim()) deleteTask(e.target.dataset.id); else e.target.blur();
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); toggleTaskStatus(e.target.dataset.id); }
      }
    });
    listEl.addEventListener('blur', (e) => {
      if (state.viewMode === 'people-text' && e.target.classList.contains('text-calendar-input')) {
        clearTimeout(textCalendarDebounceTimer); const idx = +e.target.dataset.textIndex, arr = getTextCalendarData().slice();
        if (!isNaN(idx)) { arr[idx] = e.target.value.trim(); if (!arr[idx]) arr.splice(idx, 1); saveTextCalendarList(arr, true); } return;
      }
      if (e.target.classList.contains('task-text')) {
        const id = e.target.dataset.id, text = e.target.value, wrap = e.target.closest('.task-text-wrap');
        setTimeout(() => {
          if (toolbarPointerDown) { toolbarPointerDown = false; wrap?.classList.remove('editing'); return; }
          const data = getCurrentData(), t = data.tasks?.find((x) => x.id === id);
          if (!t) { wrap?.classList.remove('editing'); return; }
          if (text.trim()) {
            t.text = text;
            if (t.draft === true) { t.draft = false; const i = data.tasks.findIndex((x) => x.id === id); if (i !== -1) { const [mv] = data.tasks.splice(i, 1); data.tasks.push(mv); } }
            state.currentDataCache = structuredClone(data); saveCurrentData(data); flushDebounced();
            wrap?.classList.remove('editing'); renderTaskList(data.tasks);
          } else { wrap?.classList.remove('editing'); deleteTask(id); }
        }, 0);
      }
    }, true);
  }
  if (tb) {
    tb.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tt]'); if (!btn) return;
      const kind = btn.dataset.tt;
      if (kind === 'bulk-select-all') return selectAllTasks();
      if (kind === 'bulk-done') return handleBulkTaskAction('status', 'done');
      if (kind === 'bulk-todo') return handleBulkTaskAction('status', 'todo');
      if (kind === 'bulk-delete') return handleBulkTaskAction('delete');
      if (kind === 'bulk-clear') return clearTaskSelections();
      if (kind === 'bulk-defer') {
        const m = parseInt(document.getElementById('taskBulkDeferMult')?.value || state.currentTaskDeferMult || 1, 10) || 1;
        state.currentTaskDeferMult = m; const d = parseInt(btn.dataset.days, 10) * m; if (!isNaN(d)) handleBulkTaskAction('defer', d); return;
      }
      if (!state.activeTaskId) return;
      if (kind === 'defer') {
        const m = parseInt(document.getElementById('taskSingleDeferMult')?.value || state.currentTaskDeferMult || 1, 10) || 1;
        state.currentTaskDeferMult = m; const d = parseInt(btn.dataset.days, 10) * m; if (!isNaN(d)) { deferTask(state.activeTaskId, d); renderTaskList(getCurrentData().tasks); }
      } else if (kind === 'attach') {
        if (fileIn) { pendingFileTargetTaskId = state.activeTaskId; fileIn.click(); }
        else { const p = prompt('Enter file path:'); if (p?.trim()) { const d = getCurrentData(), t = d.tasks?.find((x) => x.id === state.activeTaskId); if (t) { (t.attachments ||= []).push(p.trim()); state.currentDataCache = structuredClone(d); saveCurrentData(d); renderTaskList(d.tasks); } } }
      } else if (kind === 'delete') deleteTask(state.activeTaskId);
    });
    tb.addEventListener('change', (e) => { if (state.activeTaskId && e.target.id === 'ttTimeblock') moveTaskToPosition(state.activeTaskId, e.target.value, null, null); });
    filesEl?.addEventListener('click', (e) => {
      const pathText = e.target.closest('.file-path-chip')?.querySelector('span')?.textContent?.trim();
      if (e.target.closest('.file-path-copy') && pathText) copyToClipboard(pathText);
      else if (e.target.closest('.file-path-remove') && pathText && state.activeTaskId) {
        const d = getCurrentData(), t = d.tasks?.find((x) => x.id === state.activeTaskId);
        if (t) { t.attachments = (t.attachments || []).filter((p) => p !== pathText); state.currentDataCache = structuredClone(d); saveCurrentData(d); renderTaskList(d.tasks); }
      }
    });
  }
  const markToolbar = (e) => { if (e.target.closest('#taskToolbar,#taskToolbarActions')) toolbarPointerDown = true; };
  document.addEventListener('mousedown', markToolbar, true); document.addEventListener('pointerdown', markToolbar, true);
  document.addEventListener('click', (e) => {
    const draftEl = document.querySelector('#taskList .task-item.task-draft'), inListOrToolbar = e.target.closest('#taskList,#taskToolbar');
    if (draftEl && !inListOrToolbar) {
      const id = draftEl.dataset.id, text = draftEl.querySelector('.task-text')?.value || '';
      if (text.trim()) {
        const data = getCurrentData(), t = data.tasks?.find((x) => x.id === id);
        if (t?.draft === true) { t.text = text; t.draft = false; const i = data.tasks.findIndex((x) => x.id === id); if (i !== -1) { const [mv] = data.tasks.splice(i, 1); data.tasks.push(mv); } state.currentDataCache = structuredClone(data); saveCurrentData(data); renderTaskList(data.tasks); }
      }
    }
    if (state.activeTaskId && !inListOrToolbar) { state.activeTaskId = null; renderTaskToolbar(); document.querySelectorAll('.task-item.active-task').forEach((n) => n.classList.remove('active-task')); }
  });
  on('data:mutated', (p) => { if (p?.source === 'storage' || p?.source === 'eisen') renderTaskList(getCurrentData().tasks); });
  on('sync:applied', (p) => { if (!p?.skipActiveEditor) renderTaskList(getCurrentData().tasks); });
  on('undo:restored', () => renderTaskList(getCurrentData().tasks));
}

// ============================================================================
// HABITS ENGINE
// ============================================================================
const habitCompletionsCache = new Map();
let habitCompCacheRev = -1, habitFilter = 'all';
const FREQ_INTERVALS = { daily: 1, alternate: 2, gap2: 3, weekly: 7 };
const FREQ_LABELS = { daily: 'Daily', alternate: 'Alternate Day', gap2: '2-Day Gap', weekly: 'Weekly' };
export const getHabitIntervalDays = (h) => !h ? 1 : ((h.frequency in FREQ_INTERVALS) ? FREQ_INTERVALS[h.frequency] : Math.max(1, parseInt(h.intervalDays, 10) || 1));
export const getHabitFrequencyLabel = (f, interval) => f === 'custom' ? `Every ${interval || 1}d` : (FREQ_LABELS[f] || 'Daily');

export function loadHabits() {
  const raw = appStorage.getItem(KEYS.HABITS_LEGACY) || appStorage.getItem(KEYS.HABITS_LIST);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw); if (!Array.isArray(parsed)) return [];
    let mod = false;
    const hs = parsed.map((item) => {
      if (typeof item === 'string') { mod = true; return { id: genUniqueId('t_'), name: item, createdDate: getTodayStr(), frequency: 'daily', intervalDays: 1, formationTarget: 21, streakAdjustment: 0, streakFrozen: false, notes: '' }; }
      if (item && typeof item === 'object' && item.name) {
        if (!item.id) { item.id = genUniqueId('t_'); mod = true; }
        if (!item.createdDate) { item.createdDate = getTodayStr(); mod = true; }
        if (!item.frequency) { item.frequency = 'daily'; mod = true; }
        if (!item.intervalDays) { item.intervalDays = FREQ_INTERVALS[item.frequency] || 1; mod = true; }
        if (!item.formationTarget || isNaN(item.formationTarget) || item.formationTarget < 1) { item.formationTarget = 21; mod = true; }
        if (item.streakAdjustment === undefined) { item.streakAdjustment = 0; mod = true; }
        if (item.streakFrozen === undefined) { item.streakFrozen = item.frozen === true; mod = true; }
        if (item.frozen === undefined) item.frozen = item.streakFrozen === true;
        return item;
      }
      return null;
    }).filter(Boolean);
    if (mod) saveHabitsToStorage(hs);
    return hs;
  } catch { return []; }
}

export function saveHabitsToStorage(habits) {
  habitCompletionsCache.clear();
  appStorage.setItem(KEYS.HABITS_LEGACY, JSON.stringify(habits));
  try {
    if (Array.isArray(habits)) {
      const now = Date.now();
      habits.forEach((h) => { if (h?.id) { h.updatedAt = h.updatedAt || now; const hk = `hdef_${h.id}`; appStorage.setItem(hk, JSON.stringify(h)); setLocalKeyTimestamp(hk, h.updatedAt); } });
    }
  } catch {}
  scheduleCloudPush(200);
}

export function getStoredHabitsForDate(d) {
  if (habitCompCacheRev !== dataRev) { habitCompletionsCache.clear(); habitCompCacheRev = dataRev; }
  if (habitCompletionsCache.has(d)) return habitCompletionsCache.get(d);
  const raw = appStorage.getItem(KEYS.STORAGE_PREFIX + d);
  let arr = [];
  if (raw && raw.includes('"habits"')) { try { const p = JSON.parse(raw); if (Array.isArray(p?.habits)) arr = p.habits; } catch {} }
  habitCompletionsCache.set(d, arr);
  return arr;
}
export function getHabitCompletions(d, optHs) {
  const dc = getStoredHabitsForDate(d), hs = optHs || loadHabits();
  const hc = hs.filter((h) => Array.isArray(h.history) && h.history.includes(d)).map((h) => h.name);
  return hc.length ? Array.from(new Set([...dc, ...hc])) : dc;
}
const dayDiff = (a, b) => Math.round((new Date(`${a}T12:00:00`) - new Date(`${b}T12:00:00`)) / 86400000);
const stepDate = (dt, delta) => { dt.setDate(dt.getDate() + delta); return formatDateStr(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()); };

export function setHabitCompletion(d, name, completed) {
  habitCompletionsCache.clear();
  const data = structuredClone(getData(d) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] });
  data.habits = Array.isArray(data.habits) ? data.habits : [];
  const idx = data.habits.indexOf(name);
  if (completed && idx === -1) data.habits.push(name); else if (!completed && idx !== -1) data.habits.splice(idx, 1);
  saveData(d, data);
  const hs = loadHabits(), h = hs.find((x) => x.name === name || x.id === name);
  if (h && Array.isArray(h.history)) {
    const hi = h.history.indexOf(d);
    if (completed && hi === -1) h.history.push(d); else if (!completed && hi !== -1) h.history.splice(hi, 1);
    saveHabitsToStorage(hs);
  }
  if (completed && h && getHabitStreak(h, d, hs) === (h.formationTarget || 21)) {
    showToast(`\ud83c\udf89 Milestone Reached: "${name}" reached ${h.formationTarget || 21} days and graduated into an Established Routine!`);
  }
  emit('habits:changed', { dateStr: d, habit: name, completed });
  emit('cell:update', { dateStr: d, pop: true });
}

export function isHabitDueOnDate(hOrName, targetDs, optHs) {
  const hs = optHs || loadHabits(), h = typeof hOrName === 'string' ? hs.find((x) => x.name === hOrName || x.id === hOrName) : hOrName;
  if (!h) return false;
  const interval = getHabitIntervalDays(h);
  if (interval <= 1 || getHabitCompletions(targetDs, hs).includes(h.name)) return true;
  let lastDone = null;
  const cursor = new Date(`${targetDs}T12:00:00`), created = h.createdDate || '2020-01-01';
  for (let i = 0; i < 60; i++) {
    const ds = stepDate(cursor, -1); if (ds < created) break;
    if (getHabitCompletions(ds, hs).includes(h.name)) { lastDone = ds; break; }
  }
  return lastDone ? (dayDiff(targetDs, lastDone) >= interval) : (dayDiff(targetDs, h.createdDate || getTodayStr()) % interval === 0);
}

function computeRunStreak(h, startDs, isDoneFn, optHs, refDs = null) {
  const interval = getHabitIntervalDays(h), adj = parseInt(h.streakAdjustment, 10) || 0, frozen = h.streakFrozen === true, created = h.createdDate || '2020-01-01';
  const dt = new Date(`${startDs}T12:00:00`); let ds = formatDateStr(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()), todayStr = getTodayStr();
  if ((ds >= todayStr || ds === refDs) && !isDoneFn(ds, optHs)) ds = stepDate(dt, -1);
  let streak = 0, lastDone = null, daysSince = 0;
  for (let step = 0; step <= 365; step++) {
    if (ds < created) break;
    if (isDoneFn(ds, optHs)) {
      if (lastDone && dayDiff(lastDone, ds) > interval && !frozen) break;
      streak++; lastDone = ds; daysSince = 0;
    } else { daysSince++; if ((daysSince >= interval && !frozen) || daysSince > 60) break; }
    ds = stepDate(dt, -1);
  }
  return Math.max(0, streak + adj);
}
export function getHabitStreak(nameOrHabit, refDs, optHs) {
  const name = typeof nameOrHabit === 'object' && nameOrHabit?.name ? nameOrHabit.name : nameOrHabit;
  const hs = optHs || loadHabits(), h = typeof nameOrHabit === 'object' && nameOrHabit ? nameOrHabit : hs.find((x) => x.name === name || x.id === name);
  return h ? computeRunStreak(h, refDs, (ds, a) => getHabitCompletions(ds, a).includes(name), hs, refDs) : 0;
}
export function getHabitDetailedStats(name, optH, optHs) {
  const hs = optHs || loadHabits(), h = optH || hs.find((x) => x.name === name);
  if (!h) return { currentStreak: 0, bestStreak: 0, totalCompletions: 0, monthRate: 0 };
  const interval = getHabitIntervalDays(h), adj = parseInt(h.streakAdjustment, 10) || 0, today = getTodayStr(), set = new Set();
  if (Array.isArray(h.history)) h.history.forEach((d) => { if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) set.add(d); });
  iterateDateKeys((ds, k) => {
    const raw = appStorage.getItem(k);
    if (raw && raw.includes(name) && getStoredHabitsForDate(ds).includes(name)) set.add(ds);
  });
  const sorted = Array.from(set).sort(), cur = computeRunStreak(h, today, (ds) => set.has(ds), hs, today);
  let best = 0, run = 0, prev = null;
  sorted.forEach((ds) => { run = (!prev || dayDiff(ds, prev) <= interval) ? run + 1 : 1; if (run > best) best = run; prev = ds; });
  const thirty = formatDateStr(...(() => { const d = new Date(); d.setDate(d.getDate() - 30); return [d.getFullYear(), d.getMonth() + 1, d.getDate()]; })());
  let last30 = 0; sorted.forEach((ds) => { if (ds >= thirty && ds <= today) last30++; });
  return { currentStreak: cur, bestStreak: Math.max(best + adj, cur), totalCompletions: sorted.length, monthRate: Math.min(100, Math.round((last30 / Math.max(1, Math.round(30 / interval))) * 100)) };
}

function getHabitNextDueText(h, curDate, allHs) {
  const interval = getHabitIntervalDays(h); if (interval <= 1) return 'Due tomorrow';
  let lastDone = null; const cursor = new Date(`${curDate}T12:00:00`), created = h.createdDate || '2020-01-01';
  for (let i = 0; i < 60; i++) {
    const ds = formatDateStr(cursor.getFullYear(), cursor.getMonth() + 1, cursor.getDate());
    if (ds < created) break;
    if (getHabitCompletions(ds, allHs).includes(h.name)) { lastDone = ds; break; }
    cursor.setDate(cursor.getDate() - 1);
  }
  const daysSince = lastDone ? dayDiff(curDate, lastDone) : Math.max(0, dayDiff(curDate, h.createdDate || curDate) % interval);
  const rem = Math.max(1, interval - daysSince);
  return rem === 1 ? 'Rest (Due tomorrow)' : `Rest (Due in ${rem}d)`;
}

function sortHabitsForDisplay(arr, sc, curDate, allHs) {
  const dueMap = new Map(arr.map((h) => [h.name || h.id, isHabitDueOnDate(h, curDate, allHs)]));
  return arr.slice().sort((a, b) => {
    const ad = sc.includes(a.name) ? 1 : 0, bd = sc.includes(b.name) ? 1 : 0;
    if (ad !== bd) return ad - bd;
    return (dueMap.get(a.name || a.id) ? 0 : 1) - (dueMap.get(b.name || b.id) ? 0 : 1);
  });
}

function renderHabitsCardList(arr, sc, curDate, allHs) {
  return arr.map((h, i) => {
    const ic = sc.includes(h.name), st = getHabitStreak(h, curDate, allHs), ia = state.selectedHabit === h.name, isDue = isHabitDueOnDate(h, curDate, allHs);
    const freqLabel = getHabitFrequencyLabel(h.frequency, h.intervalDays), target = h.formationTarget || 21, est = st >= target, pct = Math.min(100, Math.round((st / target) * 100));
    const [statusText, statusClass] = ic ? ['Done today', 'status-done'] : (isDue ? ['Due today', 'status-due'] : [getHabitNextDueText(h, curDate, allHs), 'status-rest']);
    const badge = est ? `<span class="habit-badge habit-established-badge" title="Established Routine! (${st} days streak)">&#11088; Established</span>` : `<span class="habit-badge habit-forming-badge" title="Habit formation progress: ${st} of ${target} days (${pct}%)">&#127793; Day ${st}/${target}</span>`;
    const pill = est ? `<div class="habit-flame-pill habit-streak-pill established" title="Master streak: ${st} days!">&#128293; <span class="streak-count">${st}</span></div>` : (st > 0 ? `<div class="habit-flame-pill habit-streak-pill" title="Formation streak: ${st} of ${target} days">&#127793; <span class="streak-count">${st}d</span></div>` : `<div class="habit-flame-pill habit-streak-pill empty" title="No active streak">&#9675; 0</div>`);
    return `<div class="habit-card ${ic ? 'is-completed' : ''} ${isDue ? 'is-due' : 'is-rest'} ${est ? 'is-established' : 'is-forming'}" data-habit="${escapeHtml(h.name)}" data-habit-id="${h.id || escapeHtml(h.name)}"><div class="habit-card-main"><button type="button" class="habit-toggle-btn ${ic ? 'checked' : ''}" data-habit="${escapeHtml(h.name)}" title="${ic ? 'Mark as incomplete' : 'Mark as complete'}"><span class="habit-check-icon">&#10003;</span></button><div class="habit-info" data-habit-name="${escapeHtml(h.name)}" title="Click to view month calendar history &amp; 21-day pathway"><div class="habit-name habit-card-name ${ia ? 'active' : ''}">${escapeHtml(h.name)}</div><div class="habit-badges"><span class="habit-badge habit-freq-badge">${escapeHtml(freqLabel)}</span><span class="habit-badge habit-status-badge ${statusClass}">${statusText}</span>${badge}${h.streakFrozen ? '<span class="habit-badge habit-frozen-badge">&#10052;&#65039; Frozen</span>' : ''}</div>${!est ? `<div class="habit-formation-track" title="Formation: ${st}/${target} days (${pct}%)"><div class="habit-formation-bar" style="width:${pct}%;"></div></div>` : ''}</div><div class="habit-streak-wrap">${pill}</div><div class="habit-card-actions"><button type="button" class="habit-reorder-btn habit-move-up" data-move-habit-up="${escapeHtml(h.name)}" title="Move habit up"${i === 0 ? ' disabled style="opacity:0.25;cursor:default;"' : ''}>&#9650;</button><button type="button" class="habit-reorder-btn habit-move-down" data-move-habit-down="${escapeHtml(h.name)}" title="Move habit down"${i === arr.length - 1 ? ' disabled style="opacity:0.25;cursor:default;"' : ''}>&#9660;</button><button type="button" class="habit-manage-btn" data-manage-habit="${escapeHtml(h.name)}" title="Manage streak, frequency, and formation goal">&#9881;&#65039;</button><button type="button" class="habit-delete-btn" data-delete-habit="${escapeHtml(h.name)}" title="Delete habit">&#10005;</button></div></div></div>`;
  }).join('');
}

export function renderHabitMiniCalendar() {
  const container = document.getElementById('habitMiniCalendarContainer'); if (!container) return;
  if (!state.selectedHabit) { container.innerHTML = ''; return; }
  const dim = getDaysInMonth(state.currentYear, state.currentMonth), off = getFirstDayOffset(state.currentYear, state.currentMonth), ts = Math.ceil((off + dim) / 7) * 7, todayStr = getTodayStr();
  const hs = loadHabits(), h = hs.find((x) => x.name === state.selectedHabit), stats = getHabitDetailedStats(state.selectedHabit, h, hs);
  const freqLbl = h ? getHabitFrequencyLabel(h.frequency, h.intervalDays) : 'Daily', target = h?.formationTarget || 21, cur = stats.currentStreak, pct = Math.min(100, Math.round((cur / target) * 100));
  let pips = '';
  for (let d = 1; d <= Math.min(target, 42); d++) pips += `<div class="pathway-pip ${d <= cur ? 'done' : d === cur + 1 ? 'next' : ''}" title="Day ${d}${d <= cur ? ' (Completed)' : d === cur + 1 ? ' (Next milestone)' : ''}">${d <= cur ? '&#10003;' : d}</div>`;
  const cells = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<div style="font-size:.55rem;font-weight:700;color:var(--text-secondary);text-align:center;">${d}</div>`);
  for (let i = 0; i < ts; i++) {
    if (i < off || i >= off + dim) { cells.push('<div></div>'); continue; }
    const day = i - off + 1, ds = formatDateStr(state.currentYear, state.currentMonth, day), dn = getHabitCompletions(ds, hs).includes(state.selectedHabit);
    cells.push(`<div class="habit-mini-cell${ds === todayStr ? ' today' : ''}${dn ? ' done' : ''}" data-habit-cell-date="${ds}" title="${getFormattedDate(ds)}: ${dn ? 'Completed' : 'Not completed'} (Click to toggle)">${day}</div>`);
  }
  container.innerHTML = `<div class="habit-calendar-section" style="margin-top:10px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-md);padding:10px;"><div class="habit-calendar-title" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;"><span style="font-weight:700;font-size:0.85rem;color:var(--text);">&#128197; ${escapeHtml(state.selectedHabit)} <span style="font-size:0.7rem;font-weight:600;color:var(--accent);margin-left:6px;">(${escapeHtml(freqLbl)} &#8226; Streak: &#128293;${stats.currentStreak} &#8226; Best: &#11088;${stats.bestStreak})</span></span><button type="button" class="habit-calendar-deselect" id="habitCalendarDeselect" style="background:transparent;border:1px solid var(--border);border-radius:4px;color:var(--text-secondary);font-size:0.7rem;padding:2px 6px;cursor:pointer;">&#10005; Close</button></div><div class="habit-pathway-card"><div class="habit-pathway-header"><div class="habit-pathway-title"><span>${cur >= target ? '&#11088; Routine Established!' : '&#127793; 21-Day Habit Pathway'}</span><span class="habit-pathway-pct">${cur}/${target} Days (${pct}%)</span></div><div class="habit-pathway-phases"><span class="phase-lbl ${cur < 7 ? 'active' : ''}">Phase 1: Initiation (D1-7)</span><span class="phase-sep">&#8226;</span><span class="phase-lbl ${cur >= 7 && cur < 14 ? 'active' : ''}">Phase 2: Transition (D8-14)</span><span class="phase-sep">&#8226;</span><span class="phase-lbl ${cur >= 14 && cur < 21 ? 'active' : ''}">Phase 3: Integration (D15-21)</span></div></div><div class="habit-pathway-track">${pips}</div></div><div class="habit-mini-grid">${cells.join('')}</div></div>`;
}

export function renderHabits() {
  const hs = loadHabits(), curDate = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr(), sc = getHabitCompletions(curDate, hs);
  let completedCount = 0; const forming = [], est = [];
  hs.forEach((h) => { if (sc.includes(h.name)) completedCount++; (getHabitStreak(h, curDate, hs) >= (h.formationTarget || 21) ? est : forming).push(h); });
  const hdr = document.querySelector('#habitsSection .habits-header');
  if (hdr) hdr.innerHTML = `<div class="habits-header-main" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;width:100%;"><div class="habits-title-wrap"><span class="habits-title-icon">&#127919;</span><span class="habits-title-text">Habits &amp; Routines</span><span class="habits-progress-pill ${hs.length > 0 && completedCount === hs.length ? 'all-done' : ''}" id="habitsProgressPill">${completedCount}/${hs.length} Done</span></div><div class="habit-filter-tabs" id="habitFilterTabs"><button type="button" class="habit-filter-btn ${habitFilter === 'all' ? 'active' : ''}" data-habit-filter="all">All (${hs.length})</button><button type="button" class="habit-filter-btn ${habitFilter === 'forming' ? 'active' : ''}" data-habit-filter="forming">&#127793; Forming (${forming.length})</button><button type="button" class="habit-filter-btn ${habitFilter === 'established' ? 'active' : ''}" data-habit-filter="established">&#11088; Established (${est.length})</button></div></div>`;
  let html = '';
  if (!hs.length) html = '<div class="learnings-empty" style="padding:12px;text-align:center;">No habits defined yet. Add your first habit below!</div>';
  else {
    const filtered = habitFilter === 'forming' ? forming : (habitFilter === 'established' ? est : hs);
    if (!filtered.length) html = `<div class="learnings-empty" style="padding:12px;text-align:center;">${habitFilter === 'forming' ? 'No habits currently in formation. All active habits are established!' : 'No established habits yet. Complete a habit for 21 consecutive days to establish it!'}</div>`;
    else if (habitFilter === 'all' && forming.length && est.length) {
      html = `<div class="habit-subgroup-title">&#127793; In Formation (${forming.length}) <span class="habit-subgroup-hint">&#8226; Target: 21 Days</span></div>${renderHabitsCardList(sortHabitsForDisplay(forming, sc, curDate, hs), sc, curDate, hs)}<div class="habit-subgroup-title" style="margin-top:12px;">&#11088; Established Routines (${est.length}) <span class="habit-subgroup-hint">&#8226; Mastered 21+ Days</span></div>${renderHabitsCardList(sortHabitsForDisplay(est, sc, curDate, hs), sc, curDate, hs)}`;
    } else html = renderHabitsCardList(sortHabitsForDisplay(filtered, sc, curDate, hs), sc, curDate, hs);
  }
  const hl = document.getElementById('habitList'); if (hl) hl.innerHTML = html;
  renderHabitMiniCalendar();
  renderMobileTodayIfActive();
  renderMobileCalAgendaIfActive();
}

function addNewHabit() {
  const inp = document.getElementById('habitAddInput'), sel = document.getElementById('habitAddFreqSelect'), n = inp?.value?.trim();
  if (!n) return;
  const hs = loadHabits();
  if (hs.some((h) => h.name.toLowerCase() === n.toLowerCase())) return alert('A habit with this name already exists.');
  const freq = sel?.value || 'daily';
  hs.push({ id: genUniqueId('t_'), name: n, createdDate: getTodayStr(), frequency: freq, intervalDays: FREQ_INTERVALS[freq] || 1, formationTarget: 21, streakAdjustment: 0, streakFrozen: false, notes: '' });
  saveHabitsToStorage(hs); inp.value = ''; if (!state.selectedHabit) state.selectedHabit = n; renderHabits();
}

function initHabits() {
  const habitsSec = document.getElementById('habitsSection'), listEl = document.getElementById('habitList'), miniCal = document.getElementById('habitMiniCalendarContainer');
  habitsSec?.addEventListener('click', (e) => { const fBtn = e.target.closest('[data-habit-filter]'); if (fBtn) { e.stopPropagation(); habitFilter = fBtn.dataset.habitFilter || 'all'; renderHabits(); } });
  listEl?.addEventListener('click', (e) => {
    const mv = e.target.closest('[data-move-habit-up]:not(:disabled), [data-move-habit-down]:not(:disabled)');
    if (mv) {
      e.stopPropagation();
      const up = !!mv.dataset.moveHabitUp, hName = mv.dataset.moveHabitUp || mv.dataset.moveHabitDown, hs = loadHabits();
      if (hs.length < 2) return;
      const cur = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr();
      const sorted = sortHabitsForDisplay(hs, getHabitCompletions(cur, hs), cur, hs), di = sorted.findIndex((x) => x.name === hName), ti = up ? di - 1 : di + 1;
      if (di < 0 || ti < 0 || ti >= sorted.length) return;
      const i1 = hs.findIndex((x) => x.name === hName), i2 = hs.findIndex((x) => x.name === sorted[ti].name);
      if (i1 !== -1 && i2 !== -1) { [hs[i1], hs[i2]] = [hs[i2], hs[i1]]; saveHabitsToStorage(hs); renderHabits(); }
      return;
    }
    const tog = e.target.closest('.habit-toggle-btn');
    if (tog) {
      e.stopPropagation(); const cur = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr(), hName = tog.dataset.habit;
      if (!hName || !cur) return;
      flushDebounced(); setHabitCompletion(cur, hName, !tog.classList.contains('checked'));
      if (state.currentDataCache && state.selectedDateStr === cur) { const d = getData(cur); if (d) state.currentDataCache.habits = [...(d.habits || [])]; }
      showSaved(); renderHabits(); return;
    }
    const man = e.target.closest('[data-manage-habit]');
    if (man) { e.stopPropagation(); ensureLazy().then((L) => L.openHabitManageModal(man.dataset.manageHabit)); return; }
    const del = e.target.closest('[data-delete-habit]');
    if (del) {
      e.stopPropagation(); const hName = del.dataset.deleteHabit; if (!hName || !confirm(`Remove habit "${hName}"?`)) return;
      flushDebounced(); const cur = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr();
      saveHabitsToStorage(loadHabits().filter((x) => x.name !== hName));
      if (cur) setHabitCompletion(cur, hName, false);
      if (state.selectedHabit === hName) state.selectedHabit = null;
      state.currentDataCache = null; showSaved(); renderHabits(); return;
    }
    const nm = e.target.closest('[data-habit-name]');
    if (nm) { state.selectedHabit = state.selectedHabit === nm.dataset.habitName ? null : nm.dataset.habitName; renderHabits(); }
  });
  miniCal?.addEventListener('click', (e) => {
    if (e.target.closest('#habitCalendarDeselect')) { state.selectedHabit = null; return renderHabits(); }
    const cell = e.target.closest('[data-habit-cell-date]');
    if (cell && state.selectedHabit) {
      const ds = cell.dataset.habitCellDate; if (!ds) return;
      flushDebounced(); setHabitCompletion(ds, state.selectedHabit, !getHabitCompletions(ds).includes(state.selectedHabit));
      if (state.currentDataCache && state.selectedDateStr === ds) { const d = getData(ds); if (d) state.currentDataCache.habits = [...(d.habits || [])]; }
      showSaved(); renderHabits();
    }
  });
  document.getElementById('habitAddBtn')?.addEventListener('click', addNewHabit);
  document.getElementById('habitAddInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addNewHabit(); } });
  const refresh = () => { habitCompletionsCache.clear(); renderHabits(); };
  on('idb:ready', refresh); on('sync:applied', refresh); on('undo:restored', refresh); on('date:selected', () => renderHabits());
}

// ============================================================================
// LEARNINGS ENGINE (WITH SINGLE-PASS INDEX CACHE)
// ============================================================================
let learningsSearchQuery = '', editingLearningInfo = null, viewingNotesContext = null, activeDeckSwitchTarget = null;
let learningFocusSeq = 0, activeAddedHighlightId = null, learningHighlightTimer = null;
let learningSortMode = 'smart', showColdLearnings = false;
let isBatchMicroMode = appStorage.getItem(KEYS.LEARNING_BATCH_MICRO) === '1';
let quickBatchModalKey = null;
const virtualBatches = new Map();
const quickBatchQueueState = { batchKey: null, deckLabel: '', origIds: [], completedCount: 0, expandedRowIds: new Set() };
const copyFeedbackTimers = new WeakMap();

export const getTypeIcon = (t) => t === 'text' ? '\ud83d\udcdd' : t === 'youtube' ? '\u25b6\ufe0f' : t === 'link' ? '\ud83d\udd17' : t === 'file' ? '\ud83d\udcc1' : '\ud83d\udccc';
const getPreviewContent = (l) => l.type === 'file' ? (l.filePath || l.notes || '') : (l.content || l.url || l.notes || '');

function getRegisteredDecks() { try { const p = JSON.parse(appStorage.getItem(KEYS.DECKS) || '[]'); return Array.isArray(p) ? p.map((x) => typeof x === 'string' ? x.trim() : '').filter(Boolean) : []; } catch { return []; } }
function saveRegisteredDecks(arr) {
  const uniq = [], seen = new Set();
  (arr || []).forEach((d) => { const s = typeof d === 'string' ? d.trim() : ''; if (s && !seen.has(s.toLowerCase())) { seen.add(s.toLowerCase()); uniq.push(s); } });
  uniq.sort((a, b) => a.localeCompare(b)); appStorage.setItem(KEYS.DECKS, JSON.stringify(uniq)); return uniq;
}
function registerDeck(name) { const t = typeof name === 'string' ? name.trim() : ''; if (t) { const cur = getRegisteredDecks(); if (!cur.some((d) => d.toLowerCase() === t.toLowerCase())) saveRegisteredDecks([...cur, t]); } }
function getDeckUsageMap() { try { const p = JSON.parse(appStorage.getItem(KEYS.DECK_USAGE) || localStorage.getItem(KEYS.DECK_USAGE) || 'null'); return (p && typeof p === 'object' && !Array.isArray(p)) ? p : {}; } catch { return {}; } }
function saveDeckUsageMap(map) { const j = JSON.stringify(map || {}); try { appStorage.setItem(KEYS.DECK_USAGE, j); localStorage.setItem(KEYS.DECK_USAGE, j); } catch {} }
function recordDeckUsage(name) { const t = typeof name === 'string' ? name.trim() : ''; if (t) { const m = getDeckUsageMap(); m[t.toLowerCase()] = Date.now(); saveDeckUsageMap(m); } }

function getLearningIndex() {
  if (learningIdx && learningIdxRev === dataRev) return learningIdx;
  const res = [], seen = new Set();
  iterateDateKeys((ds) => {
    const data = getData(ds);
    if (!Array.isArray(data?.learnings)) return;
    data.learnings.forEach((l) => { if (l?.id && !seen.has(l.id)) { seen.add(l.id); res.push({ ...l, _sourceDate: ds }); } });
  });
  learningIdx = res; learningIdxRev = dataRev;
  return res;
}

function getAllDecks() {
  if (decksCache && decksCacheRev === dataRev) return decksCache;
  const decks = new Set(getRegisteredDecks()); let foundNew = false;
  getLearningIndex().forEach((l) => {
    const d = l?.deck ? String(l.deck).trim() : '';
    if (d && !Array.from(decks).some((x) => x.toLowerCase() === d.toLowerCase())) { decks.add(d); foundNew = true; }
  });
  const sorted = Array.from(decks).sort((a, b) => a.localeCompare(b));
  if (foundNew || (!appStorage.getItem(KEYS.DECKS) && sorted.length > 0)) saveRegisteredDecks(sorted);
  decksCache = sorted; decksCacheRev = dataRev;
  return sorted;
}

export function srsStatus(l) {
  if (l.completed) return { status: 'completed', label: 'Done' };
  if (l.cold) return { status: 'cold', label: 'Cold' };
  const cur = l.currentDate, today = getTodayStr();
  if (!cur) return { status: 'new', label: 'New' };
  if (cur <= today) return { status: 'due', label: 'Due' };
  const dd = Math.ceil((new Date(`${cur}T00:00:00`) - new Date(`${today}T00:00:00`)) / 86400000);
  return { status: 'future', label: dd <= 1 ? '1d' : `${dd}d` };
}

export const srsSort = (arr) => arr.slice().sort((a, b) => {
  if (a.completed !== b.completed) return a.completed ? 1 : -1;
  const vA = a.votes || 0, vB = b.votes || 0;
  if ((vA > 0 || vB > 0) && vB !== vA) return vB - vA;
  const dA = (a.duration != null && a.duration !== '' && !isNaN(a.duration) && Number(a.duration) > 0) ? Number(a.duration) : Infinity;
  const dB = (b.duration != null && b.duration !== '' && !isNaN(b.duration) && Number(b.duration) > 0) ? Number(b.duration) : Infinity;
  return (dA !== dB) ? dA - dB : (a.currentDate || '9999').localeCompare(b.currentDate || '9999');
});

function sortLearningsByMode(arr, mode = learningSortMode) {
  if (mode === 'most-deferred') {
    return arr.slice().sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const df = (b.deferCount || 0) - (a.deferCount || 0); if (df) return df;
      const vc = (a.viewCount || 0) - (b.viewCount || 0); if (vc) return vc;
      return (a.currentDate || '9999').localeCompare(b.currentDate || '9999');
    });
  }
  if (mode === 'unread') {
    return arr.slice().sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const ua = (a.viewCount || 0) > 0 ? 1 : 0, ub = (b.viewCount || 0) > 0 ? 1 : 0; if (ua !== ub) return ua - ub;
      const df = (b.deferCount || 0) - (a.deferCount || 0); if (df) return df;
      return (b.votes || 0) - (a.votes || 0);
    });
  }
  if (mode === 'viewed') {
    return arr.slice().sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const va = (a.viewCount || 0) > 0 ? 1 : 0, vb = (b.viewCount || 0) > 0 ? 1 : 0; if (va !== vb) return vb - va;
      const vc = (b.viewCount || 0) - (a.viewCount || 0); if (vc) return vc;
      return (b.votes || 0) - (a.votes || 0);
    });
  }
  return srsSort(arr);
}

export const getLearningsDueForDate = (t) => sortLearningsByMode(getLearningIndex().filter((l) => !l.cold && (l.currentDate || l._sourceDate) === t));
export const getLearningsDueForWeek = (wd) => { const s = new Set(wd || []); return sortLearningsByMode(getLearningIndex().filter((l) => !l.cold && s.has(l.currentDate || l._sourceDate))); };
export const getColdLearnings = () => sortLearningsByMode(getLearningIndex().filter((l) => !l.completed && l.cold));

function computeLearningDueMap(y, m) {
  const map = {}, dim = getDaysInMonth(y, m), mPre = `${y}-${String(m).padStart(2, '0')}-`;
  for (let d = 1; d <= dim; d++) map[formatDateStr(y, m, d)] = 0;
  getLearningIndex().forEach((l) => { const target = l.currentDate || l._sourceDate; if (target?.startsWith(mPre) && !l.completed && !l.cold && map[target] !== undefined) map[target]++; });
  return map;
}

const saveLearningDateRecord = (ds, data) => (!isDayEmpty(data) || data.learnings?.length > 0) ? saveData(ds, data) : deleteData(ds);
export function clearLearningSelections() {
  state.selectedLearningKeys.clear();
  document.querySelectorAll('.learning-tile.selected,.learning-select-box.selected').forEach((n) => n.classList.remove('selected'));
  renderLearningsToolbar();
  renderMobileHeader();
  renderMobileTodayIfActive();
  renderMobileCalAgendaIfActive();
}
const formatLearningDur = (mins) => (!mins || isNaN(mins) || mins <= 0) ? '0 min' : ((m) => (Math.floor(m / 60) > 0 ? (m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 60)}h`) : `${m % 60} min`))(Math.round(mins));
function computeSelectedDur(keys) {
  return (keys || []).reduce((sum, k) => {
    const idx = k.lastIndexOf('|'); if (idx < 0) return sum;
    const id = k.slice(0, idx), sd = k.slice(idx + 1), l = (sd && getData(sd)?.learnings?.find((x) => x.id === id)) || findLearningById(id)?.learning;
    const n = l?.duration != null && !isNaN(l.duration) ? Number(l.duration) : 0;
    return sum + (n > 0 ? n : 0);
  }, 0);
}

async function deferLearning(id, days, sourceDate) {
  const computeTarget = ({ learning, originDate }) => {
    const base = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : (learning.currentDate || originDate || getTodayStr());
    let nd = addDaysToDateStr(base, days); if (days > 0 && nd <= base) nd = addDaysToDateStr(base, 1);
    return nd;
  };
  await moveLearningsBatch([{ id, sourceDate }], computeTarget, { undoLabel: 'Defer learning', isDefer: true });
}

function safeExternalUrl(raw) {
  let u = String(raw || '').trim(); if (!u) return '';
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(u) && !u.startsWith('/')) {
    if (/^(www\.|youtube\.com|youtu\.be)/i.test(u) || /^[^\s/]+\.[a-z]{2,}/i.test(u)) u = `https://${u}`;
  }
  return /^(https?:|\/)/i.test(u) ? u : '';
}

function flashCopyButtonStatus(btnEl) {
  if (!btnEl) return;
  clearTimeout(copyFeedbackTimers.get(btnEl));
  btnEl.removeAttribute('data-copied');
  void btnEl.offsetWidth;
  btnEl.setAttribute('data-copied', '');
  const tip = btnEl.nextElementSibling?.classList?.contains('learning-copy-status') ? btnEl.nextElementSibling : null;
  if (tip) { tip.textContent = '\u2713 Copied'; tip.classList.add('show'); }
  copyFeedbackTimers.set(btnEl, setTimeout(() => {
    btnEl.removeAttribute('data-copied');
    if (tip) { tip.classList.remove('show'); tip.textContent = ''; }
  }, 1800));
}

export function recordLearningView(id, sd, { rerender = true } = {}) {
  const f = (sd && getData(sd)?.learnings?.some((x) => x.id === id)) ? { dateStr: sd } : findLearningById(id);
  if (!f?.dateStr) return null;
  const d = structuredClone(getData(f.dateStr)), l = d?.learnings?.find((x) => x.id === id);
  if (!l) return null;
  const now = Date.now();
  l.viewCount = (l.viewCount || 0) + 1; l.lastViewedAt = now; if (!l.cold) l.deferCount = 0; l.updatedAt = now;
  saveData(f.dateStr, d);
  const lmMeta = document.getElementById('lmEngageMeta');
  if (lmMeta && lmMeta.dataset.id === id) lmMeta.innerHTML = buildEngageMetaHtml(l);
  if (rerender) { renderLearningsSection(); if (quickBatchModalKey) renderQuickBatchModalBody(); }
  emit('data:mutated', { source: 'learnings', dates: [f.dateStr] });
  scheduleCloudPush(200);
  return l.viewCount;
}

export async function restoreColdLearning(id, sourceDate) {
  const f = (sourceDate && getData(sourceDate)?.learnings?.some((x) => x.id === id)) ? { dateStr: sourceDate } : findLearningById(id);
  if (!f?.dateStr) return false;
  const target = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr();
  if (target === f.dateStr) {
    pushUndo('Restore learning');
    const d = structuredClone(getData(target)), l = d?.learnings?.find((x) => x.id === id); if (!l) return false;
    l.cold = false; delete l.coldAt; l.deferCount = 0; l.currentDate = target; l.updatedAt = Date.now();
    saveData(target, d);
    emit('data:mutated', { source: 'learnings', dates: [target] });
    scheduleCloudPush(200);
  } else {
    await moveLearningsBatch([{ id, sourceDate: f.dateStr }], target, { undoLabel: 'Restore learning', isDefer: false, patchFields: { cold: false, deferCount: 0 } });
  }
  if (showColdLearnings && getColdLearnings().length === 0) showColdLearnings = false;
  renderLearningsSection();
  showToast(`\u21a9 Restored to ${target}`);
  return true;
}

function engageLearningAction(act, id, sd, { btnEl = null } = {}) {
  if (act === 'restore-cold') return restoreColdLearning(id, sd);
  const f = (sd && getData(sd)?.learnings?.some((x) => x.id === id)) ? { dateStr: sd, learning: getData(sd).learnings.find((x) => x.id === id) } : findLearningById(id);
  if (!f?.learning) return;
  const l = f.learning, origin = f.dateStr;
  if (act === 'open' || act === 'modal-open') {
    const url = safeExternalUrl(l.content || l.url || '');
    if (url) globalThis.open?.(url, '_blank', 'noopener,noreferrer');
    else showToast('No valid link URL');
    recordLearningView(id, origin, { rerender: true });
    return;
  }
  if (act === 'copy' || act === 'modal-copy') {
    const raw = l.type === 'file' ? (l.filePath || l.content || '') : (l.content || l.url || '');
    if (!raw) return showToast('Nothing to copy');
    copyToClipboard(raw, l.type === 'file' ? '\ud83d\udccb Path copied!' : '\ud83d\udccb Link copied!');
    recordLearningView(id, origin, { rerender: true });
    const targetBtn = btnEl?.isConnected ? btnEl : (Array.from(document.querySelectorAll('#learningsActiveGrid [data-learn-act="copy"],#learningsGrid [data-learn-act="copy"]')).find((b) => b.dataset?.id === id) || null);
    flashCopyButtonStatus(targetBtn);
    return;
  }
  if (act === 'read') return openLearningModal(id, origin, { revealText: true });
  if (act === 'modal-read') {
    const hiddenEl = document.getElementById('learningModalHiddenContent'), revealBtn = btnEl || document.getElementById('btnRevealLearningText');
    if (hiddenEl) hiddenEl.removeAttribute('hidden');
    if (revealBtn) { revealBtn.setAttribute('aria-expanded', 'true'); revealBtn.setAttribute('aria-disabled', 'true'); revealBtn.hidden = true; }
    recordLearningView(id, origin, { rerender: true });
  }
}

export function markLearningDone(id, storageDate) {
  pushUndo('Mark learning done');
  const data = structuredClone(getData(storageDate)), l = data?.learnings?.find((x) => x.id === id); if (!l) return;
  const now = Date.now();
  l.completed = true; l.completedAt = now; l.cold = false; delete l.coldAt; l.updatedAt = now; saveData(storageDate, data);
  renderLearningsSection();
  if (quickBatchModalKey) { quickBatchQueueState.completedCount++; renderQuickBatchModalBody(); }
  emit('data:mutated', { source: 'learnings', dates: [storageDate] });
  scheduleCloudPush(200);
}
function deleteLearning(id, storageDate) {
  if (!id) return;
  pushUndo('Delete learning');
  const touched = [];
  const data = structuredClone(getData(storageDate));
  const extraDates = [];
  iterateDateKeys((ds) => {
    if (ds === storageDate) return;
    const od = getData(ds);
    if (od?.learnings?.some((l) => l.id === id)) extraDates.push(ds);
  });
  recordDeletedLearningId(id);
  for (const k of Array.from(state.selectedLearningKeys)) if (k.startsWith(`${id}|`)) state.selectedLearningKeys.delete(k);
  if (data?.learnings) {
    data.learnings = data.learnings.filter((l) => l.id !== id);
    saveLearningDateRecord(storageDate, data);
    touched.push(storageDate);
  }
  for (const ds of extraDates) {
    const od = structuredClone(getData(ds));
    if (od) { od.learnings = (od.learnings || []).filter((l) => l.id !== id); saveLearningDateRecord(ds, od); touched.push(ds); }
  }
  pruneEisenItemGlobal('learning', id, null); renderLearningsSection();
  emit('data:mutated', { source: 'learnings', dates: touched.length ? touched : [storageDate] });
  scheduleCloudPush(100);
}
function addLearningToDate(ds, l) {
  if (l?.id) unrecordDeletedLearningId(l.id);
  const data = structuredClone(getData(ds) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] });
  data.learnings = data.learnings || []; l.currentDate = ds; l.createdDate = ds; l.votes = l.votes || 0; l.updatedAt = Date.now();
  data.learnings.push(l); saveData(ds, data);
}
function updateLearningInDate(sd, id, upd) {
  const data = structuredClone(getData(sd)), i = data?.learnings?.findIndex((l) => l.id === id) ?? -1;
  if (i === -1) return false;
  data.learnings[i] = { ...data.learnings[i], ...upd, id, updatedAt: Date.now() }; saveData(sd, data); return true;
}
function updateLearningVotes(id, sd, valOrDelta, { isDelta = false, skipRender = false } = {}) {
  const f = (sd && getData(sd)?.learnings?.some((x) => x.id === id)) ? { dateStr: sd } : findLearningById(id);
  if (!f?.dateStr) return null;
  const d = structuredClone(getData(f.dateStr)), l = d?.learnings?.find((x) => x.id === id);
  if (!l) return null;
  const parsed = parseInt(valOrDelta, 10);
  const next = isDelta ? Math.max(0, (l.votes || 0) + (parsed || 0)) : (isNaN(parsed) ? 0 : Math.max(0, parsed));
  l.votes = next; if (next > 0) { l.deferCount = 0; l.cold = false; delete l.coldAt; }
  l.updatedAt = Date.now(); saveData(f.dateStr, d);
  if (!skipRender) { renderLearningsSection(); emit('data:mutated', { source: 'learnings', dates: [f.dateStr] }); scheduleCloudPush(200); }
  return next;
}
function renderVoteGroupHtml(inputId, votes, { upAttr, downAttr, inputAttr = '' }) {
  return `<div class="learning-vote-group"><button type="button" class="task-vote-btn" ${upAttr} title="Vote up">&#9650;</button><input type="number" class="task-vote-input" id="${inputId}" min="0" step="1" value="${votes || 0}" ${inputAttr} aria-label="Votes"><button type="button" class="task-vote-btn" ${downAttr} title="Vote down">&#9660;</button></div>`;
}

function buildEngageMetaHtml(l) {
  const vc = l.viewCount || 0, dc = l.deferCount || 0;
  const viewPill = vc > 0 ? `<span class="task-meta-pill learning-view-pill viewed" title="Opened / read ${vc} time(s)">&#128064; ${vc}x</span>`
    : `<span class="task-meta-pill learning-view-pill unread" title="Not viewed yet">Unread</span>`;
  const deferPill = (!l.completed && dc > 0) ? ` <span class="task-meta-pill learning-defer-pill" title="${l.cold ? 'Moved to Cold / Someday' : `Deferred ${dc}/3 times without viewing`}">&#9197; ${dc}${l.cold ? '' : '/3'}</span>` : '';
  return `${viewPill}${deferPill}`;
}

function buildEngageControlsHtml(l, srcDate, { inModal = false, inBatch = false, revealText = false } = {}) {
  const id = l.id, t = l.type || 'text';
  if (t === 'youtube' || t === 'link') {
    const openAct = inModal ? 'modal-open' : 'open', copyAct = inModal ? 'modal-copy' : 'copy';
    const openLbl = t === 'youtube' ? '&#9654; Watch' : '&#8599; Open';
    return `<div class="${inModal ? 'learning-modal-engage' : 'learning-engage-row'}"><button type="button" class="learning-engage-btn primary" data-learn-act="${openAct}" data-id="${id}" data-source="${srcDate}">${openLbl}${inModal ? (t === 'youtube' ? ' Video' : ' Link') : ''}</button><span class="learning-copy-wrap"><button type="button" class="learning-engage-btn" data-learn-act="${copyAct}" data-id="${id}" data-source="${srcDate}">&#128203; Copy Link</button>${inModal ? '<span class="learning-copy-status" role="status"></span>' : ''}</span></div>`;
  }
  if (t === 'file') {
    const copyAct = inModal ? 'modal-copy' : 'copy';
    return `<div class="${inModal ? 'learning-modal-engage' : 'learning-engage-row'}">${inModal ? '' : '<span class="learning-hidden-hint">&#128193; Path hidden</span>'}<span class="learning-copy-wrap"><button type="button" class="learning-engage-btn" data-learn-act="${copyAct}" data-id="${id}" data-source="${srcDate}">&#128203; Copy Path</button>${inModal ? '<span class="learning-copy-status" role="status"></span>' : ''}</span></div>`;
  }
  if (inModal) {
    const contentHtml = l.content ? renderMarkdown(l.content) : '(no content)';
    return `<div class="learning-modal-text-gate"><button type="button" class="learning-engage-btn primary" id="btnRevealLearningText" data-learn-act="modal-read" data-id="${id}" data-source="${srcDate}" aria-expanded="${revealText ? 'true' : 'false'}" aria-controls="learningModalHiddenContent"${revealText ? ' aria-disabled="true" hidden' : ''}>&#128214; Read Text</button><div id="learningModalHiddenContent"${revealText ? '' : ' hidden="until-found"'}><div class="learning-modal-content">${contentHtml}</div></div></div>`;
  }
  if (inBatch) {
    const exp = quickBatchQueueState.expandedRowIds.has(id);
    const revId = `qbReveal_${escapeAttr(id)}`, contentHtml = l.content ? renderMarkdown(l.content) : '(no content)';
    return `<button type="button" class="learning-engage-btn primary" data-qb-read="${id}" data-id="${id}" data-source="${srcDate}" aria-expanded="${exp ? 'true' : 'false'}" aria-controls="${revId}">&#128214; ${exp ? 'Hide' : 'Read'}</button><div class="qb-row-reveal" id="${revId}"${exp ? '' : ' hidden="until-found"'}><div class="learning-modal-content">${contentHtml}</div></div>`;
  }
  return `<div class="learning-engage-row"><span class="learning-hidden-hint">&#128274; Text hidden</span><button type="button" class="learning-engage-btn primary" data-learn-act="read" data-id="${id}" data-source="${srcDate}">&#128214; Read</button></div>`;
}

function buildLearningTileHTML(l, isActive) {
  const s = srsStatus(l);
  const title = l.title || (l.type === 'text' ? 'Note' : l.type === 'youtube' ? 'YouTube' : l.type === 'link' ? 'Link' : 'File');
  const srcDate = l._sourceDate || l.currentDate || l.createdDate || state.selectedDateStr || '';
  const sk = `${l.id}|${srcDate}`, selected = state.selectedLearningKeys.has(sk);
  const curDeck = l.deck ? String(l.deck).trim() : '';
  const hasPrev = l.prevDeck !== undefined && l.prevDeck !== null && String(l.prevDeck).trim() !== curDeck;
  const prevBtn = hasPrev ? `<button type="button" class="learning-deck-revert-btn" data-learning-id="${l.id}" data-source-date="${srcDate}" data-revert-deck="${escapeHtml(String(l.prevDeck).trim())}" title="Switch back to previous deck: ${escapeHtml(String(l.prevDeck).trim() || 'No deck')}">&#8592;</button>` : '';
  const deckBtn = `${prevBtn}<button type="button" class="learning-deck-btn ${curDeck ? 'has-deck' : 'no-deck'}" data-learning-id="${l.id}" data-source-date="${srcDate}" title="${curDeck ? `Switch Deck (Current: ${escapeHtml(curDeck)})` : 'Assign to Deck'}"><span class="deck-btn-icon">&#128218;</span> <span class="deck-btn-text">${escapeHtml(curDeck || '+ Deck')}</span> <span class="deck-btn-arrow">&#9662;</span></button>`;
  const durBadge = (l.duration && !isNaN(l.duration) && Number(l.duration) > 0) ? `<span class="task-meta-pill" title="Duration: ${l.duration}m">&#9201; ${l.duration}m</span>` : '';
  const notesBadge = (l.notes && String(l.notes).trim()) ? `<span class="task-meta-pill learning-note-pill" title="${escapeHtml(String(l.notes).trim().slice(0, 200))}">&#128221; Notes</span>` : '';
  const vc = l.viewCount || 0, dc = l.deferCount || 0;
  const viewBadge = vc > 0 ? `<span class="task-meta-pill learning-view-pill viewed" title="Viewed ${vc} time(s)">&#128064; ${vc}x</span>` : '';
  const deferBadge = (!l.completed && dc > 0) ? `<span class="task-meta-pill learning-defer-pill" title="${l.cold ? 'Moved to Cold / Someday' : `Deferred ${dc}/3 times without viewing`}">&#9197; ${dc}${l.cold ? '' : '/3'}</span>` : '';
  const restoreBtn = l.cold ? `<button type="button" class="learning-engage-btn restore" data-learn-act="restore-cold" data-id="${l.id}" data-source="${srcDate}" title="Restore from Cold archive to Today">&#8617; Restore</button>` : '';
  return `<div class="learning-tile${l.completed ? ' completed' : ''}${l.cold ? ' cold-learning' : ''}${isActive ? ' active-learning' : ''}${selected ? ' selected' : ''}" tabindex="-1" draggable="true" data-id="${l.id}" data-source="${srcDate}"><div class="learning-select-box${selected ? ' selected' : ''}" data-select-learning="${l.id}" data-select-source="${srcDate}"></div><div class="learning-tile-drag" draggable="true" data-id="${l.id}" data-source="${srcDate}" title="Drag into Calendar">&#10255;</div><div class="learning-tile-top"><span class="learning-type-icon">${getTypeIcon(l.type)}</span><span class="learning-tile-title">${renderInlineMarkdown(title)}</span></div>${buildEngageControlsHtml(l, srcDate, { inModal: false })}<div class="learning-tile-bottom"><span class="srs-badge srs-${s.status}">${s.label}</span><div class="learning-tile-actions">${restoreBtn}${deckBtn}${durBadge}${notesBadge}${viewBadge}${deferBadge}${l.votes > 0 ? `<span class="task-meta-pill" title="Votes">&#9650; ${l.votes}</span>` : ''}</div></div></div>`;
}

function buildQuickBatchTileHTML(b) {
  const titlePreview = b.items.slice(0, 2).map((x) => x.title || 'Learning').join(' \u00b7 ');
  const more = b.items.length > 2 ? ` +${b.items.length - 2} more` : '';
  const viewedCnt = b.items.filter((x) => (x.viewCount || 0) > 0).length;
  return `<div class="learning-tile learning-batch-tile" role="button" tabindex="0" data-batch-key="${escapeAttr(b.batchKey)}" aria-label="Quick Watch batch for ${escapeAttr(b.deckLabel)}, ${b.items.length} items, ${formatLearningDur(b.totalMin)}"><div class="learning-tile-top"><span class="learning-type-icon">&#9889;</span><span class="learning-tile-title">Quick Watch \u00b7 ${escapeHtml(b.deckLabel)}</span></div><div class="learning-batch-summary">${b.items.length} items \u00b7 ${Number(b.totalMin.toFixed(1))}m total</div><div class="learning-batch-titles">${escapeHtml(titlePreview + more)}</div><div class="learning-tile-bottom"><span class="srs-badge srs-new">&#9889; &lt;2m Batch</span><div class="learning-tile-actions">${b.deckName ? `<span class="deck-badge">&#128218; ${escapeHtml(b.deckName)}</span>` : ''}${viewedCnt > 0 ? `<span class="task-meta-pill learning-view-pill viewed">&#128064; ${viewedCnt}/${b.items.length}</span>` : ''}<span class="task-meta-pill">&#9654; Open</span></div></div></div>`;
}

export function renderLearningsToolbar() {
  const tb = document.getElementById('learningsToolbar'), titleEl = document.getElementById('learningsToolbarTitle'), actionsEl = document.getElementById('learningsToolbarActions');
  if (!tb || !titleEl || !actionsEl) return;
  const keys = Array.from(state.selectedLearningKeys);
  if (!keys.length) {
    const incCount = document.querySelectorAll('.learning-tile:not(.completed) .learning-select-box[data-select-learning]').length;
    tb.classList.toggle('disabled', incCount === 0); titleEl.textContent = 'Select learnings to edit'; titleEl.classList.add('empty');
    actionsEl.innerHTML = incCount > 0 ? `<button class="task-toolbar-btn" data-lt="bulk-select-all" title="Select all incomplete learnings">&#9745; Select All (${incCount})</button>` : '';
    return;
  }
  tb.classList.remove('disabled');
  const totalDur = computeSelectedDur(keys);
  const durBadge = `<span class="learning-total-duration-badge" id="ltTotalDuration" title="Total duration of all selected learnings combined: ${totalDur} min">&#9201; ${formatLearningDur(totalDur)}</span>`;
  if (keys.length > 1) {
    const allCount = document.querySelectorAll('.learning-tile:not(.completed) .learning-select-box[data-select-learning]').length;
    titleEl.textContent = `${keys.length} learnings selected`; titleEl.classList.remove('empty');
    actionsEl.innerHTML = `<button class="task-toolbar-btn" data-lt="bulk-select-all">${allCount > 0 && keys.length >= allCount ? '&#9744; Deselect All' : '&#9745; Select All'}</button><button class="task-toolbar-btn success" data-lt="bulk-done">&#10003; Done</button><button type="button" class="task-toolbar-btn learning-bulk-deck-btn" data-lt="bulk-deck" title="Change deck for all selected learnings">&#128218; Deck &#9662;</button>${renderDeferGroupHtml('learningBulkDeferMult', 'lt="bulk-defer"', state.currentLearningDeferMult)}<button class="task-toolbar-btn danger" data-lt="bulk-delete">&#128465; Delete</button><button class="task-toolbar-btn" data-lt="bulk-clear">&#10005; Clear</button>${durBadge}`;
    return;
  }
  const id = keys[0].slice(0, keys[0].lastIndexOf('|')), found = findLearningById(id);
  if (!found) { actionsEl.innerHTML = ''; return; }
  const l = found.learning, srs = srsStatus(l);
  titleEl.textContent = String(l.title || 'Learning').slice(0, 60); titleEl.classList.remove('empty');
  actionsEl.innerHTML = `<button class="task-toolbar-btn" data-lt="bulk-select-all">&#9745; Select All</button>${renderVoteGroupHtml('ltVotes', l.votes, { upAttr: 'data-lt="vote-up"', downAttr: 'data-lt="vote-down"' })}<div class="learning-duration-group" style="display:inline-flex;align-items:center;gap:3px;" title="Duration in minutes"><span style="font-size:var(--fs-2xs);color:var(--text-secondary);font-weight:700;">&#9201;</span><input type="number" class="task-vote-input" id="ltDuration" min="1" step="1" placeholder="min" value="${l.duration || ''}" style="width:48px;"></div><span class="srs-badge srs-${srs.status}">${srs.label}</span>${!l.completed ? renderDeferGroupHtml('learningSingleDeferMult', 'lt="defer"', state.currentLearningDeferMult) : ''}<button class="task-toolbar-btn" data-lt="edit">&#9998; Edit</button>${!l.completed ? '<button class="task-toolbar-btn success" data-lt="done">&#10003; Done</button>' : ''}<button type="button" class="task-toolbar-btn learning-bulk-deck-btn" data-lt="bulk-deck">&#128218; Deck &#9662;</button><button class="task-toolbar-btn danger" data-lt="delete">&#128465; Delete</button><button class="task-toolbar-btn" data-lt="bulk-clear">&#10005; Clear</button>${durBadge}`;
}

function countPendingByDeck(items, allDecks) {
  const counts = {}; let undecked = 0, total = 0;
  for (const l of items) {
    if (l?.completed) continue;
    total++;
    const d = l?.deck ? String(l.deck).trim() : '';
    if (d) { const m = allDecks.find((x) => x.toLowerCase() === d.toLowerCase()) || d; counts[m] = (counts[m] || 0) + 1; } else undecked++;
  }
  return { counts, undecked, total };
}

function partitionMicroBatches(items) {
  virtualBatches.clear();
  const byDeck = new Map(), regular = [];
  for (const l of items) {
    const dur = l.duration != null && !isNaN(l.duration) ? Number(l.duration) : 0;
    if (!l.completed && !l.cold && dur > 0 && dur <= 2) {
      const dn = l.deck ? String(l.deck).trim() : '', dk = dn.toLowerCase();
      if (!byDeck.has(dk)) byDeck.set(dk, { deckName: dn, deckLabel: dn || 'No deck', items: [] });
      byDeck.get(dk).items.push(l);
    } else regular.push(l);
  }
  const batches = [];
  for (const [dk, grp] of byDeck) {
    if (grp.items.length < 2) { regular.push(...grp.items); continue; }
    const chunks = [];
    let cur = [], curMin = 0;
    for (const item of grp.items) {
      const d = Number(item.duration) || 0;
      if (cur.length >= 8 || (cur.length >= 2 && curMin + d > 10)) { chunks.push(cur); cur = []; curMin = 0; }
      cur.push(item); curMin += d;
    }
    if (cur.length === 1 && chunks.length) chunks[chunks.length - 1].push(cur[0]);
    else if (cur.length === 1) { regular.push(cur[0]); continue; }
    else if (cur.length) chunks.push(cur);
    chunks.forEach((cItems, idx) => {
      const batchKey = `qb_${dk || '_none'}_${idx}`;
      const label = chunks.length > 1 ? `${grp.deckLabel} #${idx + 1}` : grp.deckLabel;
      const bObj = { isBatch: true, batchKey, deckName: grp.deckName, deckLabel: label, items: cItems, totalMin: cItems.reduce((s, x) => s + (Number(x.duration) || 0), 0) };
      virtualBatches.set(batchKey, bObj);
      batches.push(bObj);
    });
  }
  return { regular: sortLearningsByMode(regular), batches };
}

export function renderLearningsSection() {
  let learnings = [];
  const isSearching = learningsSearchQuery.trim().length > 0;
  const coldAll = getColdLearnings();
  const coldBadge = document.getElementById('coldLearningsCount'), coldBtn = document.getElementById('btnColdLearnings'), batchBtn = document.getElementById('btnBatchMicro'), sortSel = document.getElementById('learningSortSelect');
  if (coldBadge) coldBadge.textContent = `(${coldAll.length})`;
  if (coldBtn) { coldBtn.classList.toggle('active', showColdLearnings && !isSearching); coldBtn.setAttribute('aria-pressed', String(showColdLearnings && !isSearching)); }
  if (batchBtn) { batchBtn.classList.toggle('active', isBatchMicroMode && !showColdLearnings && !isSearching); batchBtn.setAttribute('aria-pressed', String(isBatchMicroMode)); }
  if (sortSel && sortSel.value !== learningSortMode) sortSel.value = learningSortMode;

  if (isSearching) {
    const q = learningsSearchQuery.trim().toLowerCase();
    learnings = sortLearningsByMode(getLearningIndex().filter((l) => [l.title, l.content, l.notes, l.url || l.filePath, l.deck].some((f) => (f || '').toLowerCase().includes(q))));
  } else if (showColdLearnings) learnings = coldAll;
  else if (state.selectionMode === 'daily' && state.selectedDateStr) learnings = getLearningsDueForDate(state.selectedDateStr);
  else if (state.selectionMode === 'weekly' && state.selectedWeekId) {
    const wk = computeWeeksForMonth(state.currentYear, state.currentMonth).find((w) => w.id === state.selectedWeekId);
    if (wk) learnings = getLearningsDueForWeek(wk.dates || []);
  }
  const allDecks = getAllDecks();
  if (state.deckFilter && state.deckFilter !== '__none__' && !allDecks.includes(state.deckFilter)) state.deckFilter = '';
  const { counts: deckCounts, undecked: undeckedCount, total: pendingTotal } = countPendingByDeck(learnings, allDecks);
  const deckSel = document.getElementById('deckFilterSelect');
  if (deckSel) {
    const usage = getDeckUsageMap();
    const entries = [...allDecks.map((d) => ({ value: d, label: `&#128218; ${escapeHtml(d)}`, count: deckCounts[d] || 0, usage: usage[d.toLowerCase()] || 0, isNone: false })),
      { value: '__none__', label: '&#8212; No deck &#8212;', count: undeckedCount, usage: -1, isNone: true }]
      .sort((a, b) => (b.count - a.count) || (b.usage - a.usage) || (a.isNone ? 1 : -1) - (b.isNone ? 1 : -1) || a.value.localeCompare(b.value));
    deckSel.innerHTML = `<option value="">&#128218; All decks (${pendingTotal})</option>` + entries.map((i) => `<option value="${escapeHtml(i.value)}"${i.value === state.deckFilter ? ' selected' : ''}>${i.label} (${i.count})</option>`).join('');
    deckSel.classList.toggle('active', state.deckFilter !== '');
  }
  if (state.deckFilter === '__none__') learnings = learnings.filter((l) => !l.deck || !String(l.deck).trim());
  else if (state.deckFilter) learnings = learnings.filter((l) => l.deck === state.deckFilter);
  const countEl = document.getElementById('learningsCount');
  if (countEl) countEl.textContent = isSearching ? `(${learnings.length} found)` : showColdLearnings ? `(Cold: ${learnings.length})` : (learnings.length > 0 ? `(${learnings.length})` : '');
  const activeSec = document.getElementById('learningsActiveSection'), activeGrid = document.getElementById('learningsActiveGrid'), grid = document.getElementById('learningsGrid');
  const ae = document.activeElement, inGrid = ae && ((activeGrid && activeGrid.contains(ae)) || (grid && grid.contains(ae)));
  const prevFoc = ae?.classList?.contains?.('learning-tile') ? { kind: 'tile', id: ae.dataset?.id }
    : (inGrid && ae?.dataset?.learnAct && ae?.dataset?.id) ? { kind: 'act', act: ae.dataset.learnAct, id: ae.dataset.id }
    : (inGrid && ae?.classList?.contains?.('learning-batch-tile') && ae?.dataset?.batchKey) ? { kind: 'batch', key: ae.dataset.batchKey }
    : null;
  const pA = activeGrid?.scrollTop || 0, pG = grid?.scrollTop || 0;

  let regularItems = learnings, batches = [];
  if (!isSearching && !showColdLearnings && isBatchMicroMode) ({ regular: regularItems, batches } = partitionMicroBatches(learnings));
  else virtualBatches.clear();

  let al = null, ol = [...regularItems];
  if (!isSearching && !showColdLearnings && learningSortMode === 'smart' && regularItems.length > 0) {
    const voted = regularItems.filter((l) => !l.completed && (l.votes || 0) > 0).sort((a, b) => ((b.votes || 0) - (a.votes || 0)) || ((a.duration && !isNaN(a.duration) ? +a.duration : Infinity) - (b.duration && !isNaN(b.duration) ? +b.duration : Infinity)));
    if (voted.length) { al = voted[0]; ol = regularItems.filter((l) => l.id !== al.id); }
  }
  if (activeSec && activeGrid) { activeSec.style.display = (!isSearching && !showColdLearnings && al) ? 'block' : 'none'; activeGrid.innerHTML = (!isSearching && !showColdLearnings && al) ? buildLearningTileHTML(al, true) : ''; }
  if (grid) {
    const batchHtml = batches.map((b) => buildQuickBatchTileHTML(b)).join('');
    const tileHtml = ol.map((l) => buildLearningTileHTML(l, false)).join('');
    grid.innerHTML = (batchHtml || tileHtml) ? `${batchHtml}${tileHtml}` : `<div class="learnings-empty">${isSearching ? `No learnings matching "${escapeHtml(learningsSearchQuery.trim())}" across all dates.` : showColdLearnings ? 'No Cold / Someday learnings right now.' : (state.deckFilter ? (state.deckFilter === '__none__' ? 'No undecked learnings here.' : 'No learnings in this deck here.') : 'No other learnings.')}</div>`;
  }
  if (activeGrid && pA) activeGrid.scrollTop = pA;
  if (grid && pG) grid.scrollTop = pG;
  const findTile = (id) => id ? Array.from(document.querySelectorAll('#learningsActiveGrid .learning-tile,#learningsGrid .learning-tile')).find((n) => n.dataset?.id === id) : null;
  if (activeAddedHighlightId) findTile(activeAddedHighlightId)?.classList?.add('newly-added');
  if (prevFoc?.kind === 'tile') { const rt = findTile(prevFoc.id); if (rt) { rt.tabIndex = -1; rt.focus?.({ preventScroll: true }); } }
  else if (prevFoc?.kind === 'act') {
    const rb = Array.from(document.querySelectorAll('#learningsActiveGrid [data-learn-act],#learningsGrid [data-learn-act]')).find((b) => b.dataset?.learnAct === prevFoc.act && b.dataset?.id === prevFoc.id);
    rb?.focus?.({ preventScroll: true });
  } else if (prevFoc?.kind === 'batch') {
    const rbt = Array.from(document.querySelectorAll('#learningsGrid .learning-batch-tile')).find((b) => b.dataset?.batchKey === prevFoc.key);
    rbt?.focus?.({ preventScroll: true });
  }
  renderLearningsToolbar();
  renderMobileHeader();
  renderMobileTodayIfActive();
  renderMobileCalAgendaIfActive();
}

function closeDeckPickerMenu() { PopManager.hide(); activeDeckSwitchTarget = null; }
function switchLearningDeck(id, sd, name) {
  const sDate = sd || state.selectedDateStr || findLearningById(id)?.dateStr || '', san = typeof name === 'string' ? name.trim() : '';
  if (san) { registerDeck(san); recordDeckUsage(san); }
  const curL = getData(sDate)?.learnings?.find((x) => x.id === id) || findLearningById(id)?.learning, curD = curL?.deck ? String(curL.deck).trim() : '';
  const upd = { deck: san, ...(curD.toLowerCase() !== san.toLowerCase() ? { prevDeck: curD } : {}) };
  pushUndo('Switch Learning Deck');
  const ok = updateLearningInDate(sDate, id, upd); closeDeckPickerMenu();
  if (ok) { renderLearningsSection(); emit('data:mutated', { source: 'learnings', dates: [sDate] }); }
}
function openDeckPickerMenu(btnEl, learningId, sourceDate, bulkKeys) {
  const menu = document.getElementById('learningDeckPickerMenu'), list = document.getElementById('deckPickerList');
  if (!menu || !list || !btnEl) return;
  if (PopManager.active?.menuEl === menu && activeDeckSwitchTarget?.triggerEl === btnEl) return closeDeckPickerMenu();
  const isBulk = Array.isArray(bulkKeys) && bulkKeys.length > 0;
  let targets = [], sDate = sourceDate || state.selectedDateStr || '';
  if (isBulk) {
    const seen = new Set();
    bulkKeys.forEach((k) => { const idx = k.lastIndexOf('|'); if (idx < 0) return; const id = k.slice(0, idx), sd = k.slice(idx + 1); if (seen.has(id)) return; let l = sd ? getData(sd)?.learnings?.find((x) => x.id === id) : null, ad = sd; if (!l) { const f = findLearningById(id); if (f) { l = f.learning; ad = f.dateStr; } } if (l && ad) { seen.add(id); targets.push({ id, sourceDate: ad, learning: l }); } });
    if (!targets.length) return;
    activeDeckSwitchTarget = { mode: 'bulk', targets, sourceDate: sDate, triggerEl: btnEl };
  } else {
    let curL = sDate ? getData(sDate)?.learnings?.find((x) => x.id === learningId) : null;
    if (!curL) { const f = findLearningById(learningId); if (f) { curL = f.learning; if (!sDate) sDate = f.dateStr; } }
    targets = [{ id: learningId, sourceDate: sDate, learning: curL || {} }];
    activeDeckSwitchTarget = { mode: 'single', id: learningId, sourceDate: sDate, targets, triggerEl: btnEl };
  }
  const hdr = menu.querySelector('.deck-picker-header'); if (hdr) hdr.textContent = (isBulk && targets.length > 1) ? `Change Deck (${targets.length} selected)` : 'Switch Deck';
  const curDecks = targets.map((t) => t.learning?.deck ? String(t.learning.deck).trim() : ''), commonCur = curDecks.every((d) => d.toLowerCase() === curDecks[0].toLowerCase()) ? curDecks[0] : null;
  const presentLower = new Set(curDecks.filter(Boolean).map((d) => d.toLowerCase())), prevDecks = targets.map((t) => t.learning?.prevDeck != null ? String(t.learning.prevDeck).trim() : null);
  const commonPrev = (prevDecks.every((p, i) => p !== null && p.toLowerCase() !== curDecks[i].toLowerCase()) && prevDecks.every((p) => p.toLowerCase() === prevDecks[0].toLowerCase())) ? prevDecks[0] : null;
  const allDecks = getAllDecks(), usage = getDeckUsageMap(), sortedDecks = allDecks.slice().sort((a, b) => ((usage[b.toLowerCase()] || 0) - (usage[a.toLowerCase()] || 0)) || a.localeCompare(b));
  const countSource = (!isBulk && sDate) ? (getData(sDate)?.learnings || []) : (state.selectionMode === 'daily' && state.selectedDateStr ? getLearningsDueForDate(state.selectedDateStr) : []);
  const { counts: dayCounts } = countPendingByDeck(countSource, allDecks);
  let html = commonPrev !== null ? `<div class="deck-picker-revert-row"><button type="button" class="deck-picker-revert-btn" data-revert-deck="${escapeHtml(commonPrev)}"><span style="margin-right:4px;">&#8592;</span> Switch ${isBulk && targets.length > 1 ? 'all ' : ''}back to <strong>${escapeHtml(commonPrev || 'No deck')}</strong></button></div><div class="deck-picker-divider"></div>` : '';
  html += sortedDecks.length ? sortedDecks.map((d) => {
    const allC = commonCur !== null && d.toLowerCase() === commonCur.toLowerCase(), someC = !allC && presentLower.has(d.toLowerCase());
    return `<div class="deck-picker-item-row"><button type="button" class="deck-picker-item${allC ? ' active' : someC ? ' partial' : ''}" data-deck="${escapeHtml(d)}"><span class="deck-picker-item-name">&#128218; ${escapeHtml(d)} <span class="deck-picker-count">(${dayCounts[d] || 0})</span></span>${allC ? '<span class="deck-picker-check">&#10003;</span>' : someC ? '<span class="deck-picker-partial">&#9679;</span>' : ''}</button><button type="button" class="deck-picker-del-btn" data-delete-deck="${escapeHtml(d)}" title="Delete deck">&times;</button></div>`;
  }).join('') : '<div class="deck-picker-empty">No decks created yet</div>';
  list.innerHTML = html;
  PopManager.show(menu, btnEl, { preferBelow: true, onClose: () => { activeDeckSwitchTarget = null; } });
}

function flushLearningModalNotes({ render = false } = {}) {
  if (!viewingNotesContext) return;
  clearTimeout(viewingNotesContext.notesTimer); viewingNotesContext.notesTimer = null;
  const ta = document.getElementById('learningModalNotes'); if (!ta) return;
  const nextNotes = ta.value;
  if (nextNotes === viewingNotesContext.savedNotes) { if (render && viewingNotesContext.dirty) { viewingNotesContext.dirty = false; renderLearningsSection(); } return; }
  if (!viewingNotesContext.undoPushed) { pushUndo('Edit learning notes'); viewingNotesContext.undoPushed = true; }
  if (!updateLearningInDate(viewingNotesContext.sourceDate, viewingNotesContext.id, { notes: nextNotes })) return;
  viewingNotesContext.savedNotes = nextNotes; viewingNotesContext.dirty = true;
  const st = document.getElementById('learningModalNotesStatus'); if (st) { st.textContent = '\u2713 Saved'; st.classList.add('saved'); }
  showSaved(); emit('data:mutated', { source: 'learnings', dates: [viewingNotesContext.sourceDate] });
  if (render) { viewingNotesContext.dirty = false; renderLearningsSection(); }
}

function cleanupLearningModal() {
  flushLearningModalNotes({ render: true }); viewingNotesContext = null;
  quickBatchModalKey = null; quickBatchQueueState.expandedRowIds.clear();
  document.getElementById('learningModal')?.classList.remove('completed');
  const body = document.getElementById('learningModalBody'); if (body) body.innerHTML = ''; editingLearningInfo = null;
}
export const closeLearningModal = () => ModalStack.close('learningModalOverlay');

function renderQuickBatchModalBody() {
  const titleEl = document.getElementById('learningModalTitle'), bodyEl = document.getElementById('learningModalBody');
  if (!bodyEl || !titleEl) return;
  const remaining = [];
  for (const lid of quickBatchQueueState.origIds) {
    const f = findLearningById(lid);
    if (f?.learning && !f.learning.completed && !f.learning.cold) remaining.push({ ...f.learning, _sourceDate: f.dateStr });
  }
  const origTotal = quickBatchQueueState.origIds.length, doneCount = Math.max(0, origTotal - remaining.length);
  const remMin = remaining.reduce((s, x) => s + (Number(x.duration) || 0), 0);
  const pct = origTotal ? Math.round((doneCount / origTotal) * 100) : 100;
  titleEl.innerHTML = `&#9889; Quick Watch \u00b7 ${escapeHtml(quickBatchQueueState.deckLabel)}`;
  if (!remaining.length) {
    bodyEl.innerHTML = `<div class="qb-progress-wrap"><div class="qb-progress-meta"><span>All ${origTotal} micro-learnings finished!</span><span>100%</span></div><div class="qb-progress-bar"><div class="qb-progress-fill" style="width:100%"></div></div></div><div class="qb-footer"><span style="font-size:var(--fs-xs);color:var(--success);font-weight:600;">&#10003; Session complete</span><button type="button" class="learning-modal-done" id="btnQbCloseDone">Close</button></div>`;
    document.getElementById('btnQbCloseDone')?.addEventListener('click', closeLearningModal);
    return;
  }
  const rowsHtml = remaining.map((l, idx) => {
    const srcDate = l._sourceDate, title = l.title || (l.type === 'text' ? 'Note' : l.type === 'youtube' ? 'YouTube' : l.type === 'link' ? 'Link' : 'File');
    const durPill = l.duration ? `<span class="task-meta-pill">&#9201; ${l.duration}m</span>` : '';
    const vc = l.viewCount || 0, viewPill = vc > 0 ? `<span class="task-meta-pill learning-view-pill viewed">&#128064; ${vc}x</span>` : '';
    const dc = l.deferCount || 0, defPill = dc > 0 ? `<span class="task-meta-pill learning-defer-pill">&#9197; ${dc}/3</span>` : '';
    return `<div class="qb-row" data-qb-row="${l.id}"><div class="qb-row-main"><div class="qb-row-info"><span class="qb-row-num">${idx + 1}.</span><span class="learning-type-icon">${getTypeIcon(l.type)}</span><span class="qb-row-title">${escapeHtml(title)}</span></div><div class="qb-row-badges">${durPill}${viewPill}${defPill}</div></div><div class="qb-row-actions">${buildEngageControlsHtml(l, srcDate, { inBatch: true })}<button type="button" class="learning-engage-btn" data-qb-defer="${l.id}" data-id="${l.id}" data-source="${srcDate}" title="Defer +1 week">&#9197; +1w</button><button type="button" class="learning-engage-btn restore" data-qb-done="${l.id}" data-id="${l.id}" data-source="${srcDate}">&#10003; Done</button></div></div>`;
  }).join('');
  bodyEl.innerHTML = `<div class="qb-progress-wrap"><div class="qb-progress-meta"><span>${doneCount}/${origTotal} cleared \u00b7 ${remaining.length} left</span><span>&#9201; ${Number(remMin.toFixed(1))} min remaining</span></div><div class="qb-progress-bar"><div class="qb-progress-fill" style="width:${pct}%"></div></div></div><div class="qb-list">${rowsHtml}</div><div class="qb-footer"><button type="button" class="learning-modal-done" id="btnQbDoneAll">&#10003; Mark All Remaining Done</button><button type="button" class="learning-engage-btn" id="btnQbTurnOffBatch">Turn Off Batch &lt;2m</button></div>`;
  if (!('onbeforematch' in HTMLElement.prototype)) {
    bodyEl.querySelectorAll('.qb-row-reveal[hidden="until-found"]').forEach((elR) => elR.removeAttribute('hidden'));
  }
}

function openQuickBatchModal(batchKey) {
  const b = virtualBatches.get(batchKey); if (!b?.items?.length) return;
  flushLearningModalNotes({ render: false }); viewingNotesContext = null; editingLearningInfo = null;
  quickBatchModalKey = batchKey;
  quickBatchQueueState.batchKey = batchKey;
  quickBatchQueueState.deckLabel = b.deckLabel;
  quickBatchQueueState.origIds = b.items.map((x) => x.id);
  quickBatchQueueState.completedCount = 0;
  quickBatchQueueState.expandedRowIds.clear();
  document.getElementById('learningModal')?.classList.remove('completed');
  ModalStack.open('learningModalOverlay', cleanupLearningModal);
  renderQuickBatchModalBody();
}

export function openLearningModal(id, sourceDate, { revealText = false } = {}) {
  flushLearningModalNotes({ render: false }); viewingNotesContext = null;
  quickBatchModalKey = null; quickBatchQueueState.expandedRowIds.clear();
  let found = sourceDate ? (() => { const it = getData(sourceDate)?.learnings?.find((x) => x.id === id); return it ? { dateStr: sourceDate, learning: it } : null; })() : null;
  if (!found) found = findLearningById(id); if (!found) return;
  const l = found.learning, srs = srsStatus(l), titleEl = document.getElementById('learningModalTitle'), bodyEl = document.getElementById('learningModalBody');
  if (!bodyEl || !titleEl) return;
  titleEl.innerHTML = `${getTypeIcon(l.type)} ${escapeHtml(l.title || 'Learning')}`;
  let b = l.deck?.trim() ? `<div class="learning-modal-srs"><span class="learning-modal-srs-label">Deck:</span> <span class="deck-badge">&#128218; ${escapeHtml(l.deck)}</span></div>` : '';
  if (l.duration && !isNaN(l.duration) && Number(l.duration) > 0) b += `<div class="learning-modal-srs"><span class="learning-modal-srs-label">Duration:</span> <span class="task-meta-pill">&#9201; ${l.duration} min</span></div>`;
  b += `<div class="learning-modal-srs"><span class="learning-modal-srs-label">Status:</span> <span class="srs-badge srs-${srs.status}">${srs.label}</span>${l.currentDate ? ` <small style="color:var(--text-secondary)">(due: ${l.currentDate})</small>` : ''}</div>`;
  b += `<div class="learning-modal-srs"><span class="learning-modal-srs-label">Activity:</span> <span id="lmEngageMeta" data-id="${l.id}">${buildEngageMetaHtml(l)}</span></div>`;
  b += `<div class="learning-modal-srs"><span class="learning-modal-srs-label">Votes:</span> ${renderVoteGroupHtml('lmVotes', l.votes, { upAttr: `data-action="modal-vote-up" data-id="${l.id}" data-source="${found.dateStr}"`, downAttr: `data-action="modal-vote-down" data-id="${l.id}" data-source="${found.dateStr}"`, inputAttr: `data-id="${l.id}" data-source="${found.dateStr}"` })}</div>`;
  b += buildEngageControlsHtml(l, found.dateStr, { inModal: true, revealText });
  const savedNotes = String(l.notes || '');
  b += `<div class="learning-modal-notes-section"><div class="learning-modal-notes-header"><label class="learning-modal-srs-label" for="learningModalNotes">&#128221; Notes</label><div class="learning-modal-notes-tools"><span class="learning-modal-notes-status" id="learningModalNotesStatus"></span><div class="learning-modal-notes-tabs"><button type="button" class="learning-tab-btn" id="btnModalNotesWrite">&#9998; Write</button><button type="button" class="learning-tab-btn active" id="btnModalNotesPreview">&#128065; Preview</button></div></div></div><textarea id="learningModalNotes" class="learning-modal-notes-input" style="display:none;" placeholder="Jot down important points, key takeaways, or timestamps...">${escapeHtml(savedNotes)}</textarea><div id="learningModalNotesPreview" class="learning-modal-content learning-modal-notes-preview"></div></div>`;
  if (!l.completed) b += `<div class="learning-modal-srs-label" style="margin-top:8px;">Defer:</div><div class="learning-modal-defer">${getDeferMultiplierSelectHtml('learningModalDeferMult', state.currentLearningDeferMult)}${[-7, -1, 1, 7, 30].map((d) => `<button type="button" class="learning-modal-defer-btn" data-action="modal-defer" data-id="${l.id}" data-source="${found.dateStr}" data-days="${d}">${d < 0 ? (d === -7 ? '\u22121w' : '\u22121d') : (d === 1 ? '+1d' : d === 7 ? '+1w' : '+1m')}</button>`).join('')}</div>`;
  b += `<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap;">${l.cold ? `<button type="button" class="learning-engage-btn restore" data-action="modal-restore-cold" data-id="${l.id}" data-source="${found.dateStr}">&#8617; Restore to Today</button>` : ''}${!l.completed ? `<button type="button" class="learning-modal-done" data-action="modal-done" data-id="${l.id}" data-source="${found.dateStr}">&#10003; Done</button>` : ''}<button type="button" class="learning-modal-delete" data-action="modal-delete" data-id="${l.id}" data-source="${found.dateStr}">&#128465; Delete</button><button type="button" class="learning-modal-rating-btn" data-action="modal-edit" data-id="${l.id}" data-source="${found.dateStr}" style="border-color:var(--warning-border);color:var(--warning);">&#9998; Edit</button></div>`;
  bodyEl.innerHTML = b;
  document.getElementById('learningModal')?.classList.toggle('completed', !!l.completed);
  ModalStack.open('learningModalOverlay', cleanupLearningModal);

  const hidEl = document.getElementById('learningModalHiddenContent'), revBtn = document.getElementById('btnRevealLearningText');
  if (hidEl) {
    if (!('onbeforematch' in HTMLElement.prototype) && hidEl.getAttribute('hidden') === 'until-found') {
      hidEl.removeAttribute('hidden');
      if (revBtn) { revBtn.setAttribute('aria-expanded', 'true'); revBtn.setAttribute('aria-disabled', 'true'); }
    }
    hidEl.addEventListener?.('beforematch', () => {
      if (revBtn) { revBtn.setAttribute('aria-expanded', 'true'); revBtn.setAttribute('aria-disabled', 'true'); revBtn.hidden = true; }
      recordLearningView(l.id, found.dateStr, { rerender: true });
    });
  }
  if (revealText && (l.type === 'text' || !l.type)) recordLearningView(l.id, found.dateStr, { rerender: true });

  viewingNotesContext = { id: l.id, sourceDate: found.dateStr, savedNotes, notesTimer: null, undoPushed: false, dirty: false };
  const ta = document.getElementById('learningModalNotes'), prevEl = document.getElementById('learningModalNotesPreview'),
    bW = document.getElementById('btnModalNotesWrite'), bP = document.getElementById('btnModalNotesPreview'), st = document.getElementById('learningModalNotesStatus');
  if (ta) {
    ta.addEventListener('input', () => { if (!viewingNotesContext || viewingNotesContext.id !== l.id) return; if (st) { st.textContent = 'Saving\u2026'; st.classList.remove('saved'); } clearTimeout(viewingNotesContext.notesTimer); viewingNotesContext.notesTimer = setTimeout(() => flushLearningModalNotes({ render: false }), 350); });
    ta.addEventListener('blur', () => flushLearningModalNotes({ render: true }));
    if (bW && bP && prevEl) {
      const showNotesPreview = (flush = false) => { if (flush) flushLearningModalNotes({ render: false }); prevEl.innerHTML = ta.value.trim() ? renderMarkdown(ta.value) : '<i style="color:var(--text-secondary);">(no notes yet)</i>'; ta.style.display = 'none'; prevEl.style.display = 'block'; bP.classList.add('active'); bW.classList.remove('active'); };
      showNotesPreview(false);
      bW.onclick = () => { ta.style.display = 'block'; prevEl.style.display = 'none'; bW.classList.add('active'); bP.classList.remove('active'); ta.focus(); };
      bP.onclick = () => showNotesPreview(true);
    }
  }
}

function openLearningFormModal(isEdit, id = null) {
  let values = { type: LEARNING_TYPES.includes(appStorage.getItem(KEYS.LEARNING_TYPE)) ? appStorage.getItem(KEYS.LEARNING_TYPE) : 'text', title: '', deck: (state.deckFilter && state.deckFilter !== '__none__') ? state.deckFilter : '', duration: '', content: '', notes: '' };
  editingLearningInfo = null;
  if (isEdit) {
    const f = findLearningById(id); if (!f) return;
    editingLearningInfo = { id, sourceDate: f.dateStr };
    document.getElementById('learningModal')?.classList.remove('completed');
    values = { type: f.learning.type || 'text', title: f.learning.title || '', deck: f.learning.deck || '', duration: f.learning.duration || '', content: f.learning.type === 'file' ? (f.learning.filePath || '') : (f.learning.content || f.learning.url || ''), notes: f.learning.notes || '' };
  }
  document.getElementById('learningModalTitle').innerHTML = isEdit ? '&#9998; Edit Learning' : '&#129504; New Learning';
  const opts = [['text', '&#128221; Text Note'], ['youtube', '&#9654;&#65039; YouTube Link'], ['link', '&#128279; Website Link'], ['file', '&#128193; File Path']].map(([v, lbl]) => `<option value="${v}"${v === values.type ? ' selected' : ''}>${lbl}</option>`).join('');
  const datalist = `<datalist id="learningDeckList">${getAllDecks().map((d) => `<option value="${escapeHtml(d)}"></option>`).join('')}</datalist>`;
  document.getElementById('learningModalBody').innerHTML = `<div class="learning-form-group"><label>Type</label><select id="learningFormType">${opts}</select></div><div class="learning-form-group"><label for="learningFormTitle">Title</label><input type="text" id="learningFormTitle" value="${escapeHtml(values.title)}" placeholder="e.g., React Hooks Tutorial"></div><div class="learning-form-group"><label for="learningFormDeck">Deck / Category (optional)</label><input type="text" id="learningFormDeck" list="learningDeckList" value="${escapeHtml(values.deck)}" placeholder="e.g., Spanish, React, Math" autocomplete="off">${datalist}</div><div class="learning-form-group"><label for="learningFormDuration">Duration in minutes (optional)</label><input type="number" id="learningFormDuration" min="1" step="1" value="${values.duration}" placeholder="e.g., 15, 30"></div><div class="learning-form-group" id="learningFormContentGroup"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:2px;"><label for="learningFormContent" id="learningFormContentLabel">Content</label><div id="learningMdToggleGroup" style="display:none;gap:4px;"><button type="button" class="learning-tab-btn active" id="btnLearningModeEdit">&#9998; Write</button><button type="button" class="learning-tab-btn" id="btnLearningModePreview">&#128065; Preview</button></div></div><textarea id="learningFormContent" placeholder="Write or paste notes...">${escapeHtml(values.content)}</textarea><div id="learningFormContentPreview" class="learning-modal-content" style="display:none;min-height:180px;max-height:48vh;overflow-y:auto;"></div><div id="learningMdHint" style="font-size:11px;color:var(--text-secondary);display:none;margin-top:2px;">Markdown supported: <b>**bold**</b>, <i>*italic*</i>, <code>\`code\`</code>, - lists, # headings</div></div><div class="learning-form-group" id="learningFormNotesGroup"><label for="learningFormNotes">Notes / Important Points (optional)</label><textarea id="learningFormNotes" placeholder="Key takeaways, timestamps, or important points (Markdown supported)...">${escapeHtml(values.notes)}</textarea></div><div class="learning-form-actions"><button type="button" class="btn-cancel-learning" id="btnCancelLearning">Cancel</button><button type="button" class="btn-save-learning" id="btnSaveLearning">${isEdit ? 'Update' : 'Save Learning'}</button></div>`;
  ModalStack.open('learningModalOverlay', cleanupLearningModal);

  const applyType = (t) => {
    const cl = document.getElementById('learningFormContentLabel'), ci = document.getElementById('learningFormContent'),
      cprev = document.getElementById('learningFormContentPreview'), tgrp = document.getElementById('learningMdToggleGroup'), mhint = document.getElementById('learningMdHint');
    if (!ci) return; if (cprev) cprev.style.display = 'none'; ci.style.display = 'block';
    document.getElementById('btnLearningModeEdit')?.classList.add('active'); document.getElementById('btnLearningModePreview')?.classList.remove('active');
    if (t === 'youtube' || t === 'link' || t === 'file') {
      if (cl) cl.textContent = t === 'file' ? 'File Path' : 'URL';
      ci.placeholder = t === 'file' ? 'C:\\Users\\...\\file.pdf' : 'https://...';
      ci.style.minHeight = '42px'; ci.style.height = '42px';
      if (tgrp) tgrp.style.display = 'none'; if (mhint) mhint.style.display = 'none';
    } else {
      if (cl) cl.textContent = 'Content (Notes & Markdown)';
      ci.placeholder = 'Write or paste notes here...\nSupports **bold**, *italic*, `code`, - bullet lists, # headings, etc.';
      ci.style.minHeight = '180px'; ci.style.height = '220px';
      if (tgrp) tgrp.style.display = 'flex'; if (mhint) mhint.style.display = 'block';
    }
  };
  const saveFn = () => {
    const type = document.getElementById('learningFormType')?.value || 'text', title = document.getElementById('learningFormTitle')?.value?.trim() || '',
      deck = document.getElementById('learningFormDeck')?.value?.trim() || '', durVal = document.getElementById('learningFormDuration')?.value?.trim() || '',
      duration = (durVal && !isNaN(durVal) && Number(durVal) > 0) ? Number(durVal) : null, content = document.getElementById('learningFormContent')?.value?.trim() || '',
      notes = document.getElementById('learningFormNotes')?.value ?? '';
    if (!title && !content && !notes.trim()) return alert('Please enter a title, content, or notes.');
    if (deck) { registerDeck(deck); recordDeckUsage(deck); }
    if (LEARNING_TYPES.includes(type)) try { appStorage.setItem(KEYS.LEARNING_TYPE, type); } catch {}
    const fbTitle = type === 'text' ? 'Note' : type === 'youtube' ? 'YouTube' : type === 'link' ? 'Link' : 'File';
    if (editingLearningInfo) {
      const curL = findLearningById(editingLearningInfo.id)?.learning, curD = curL?.deck ? String(curL.deck).trim() : '';
      pushUndo('Edit learning');
      const src = editingLearningInfo.sourceDate;
      if (!updateLearningInDate(src, editingLearningInfo.id, { type, title: title || fbTitle, content: type === 'file' ? '' : content, filePath: type === 'file' ? content : '', notes, deck, duration, ...((curL && curD.toLowerCase() !== deck.toLowerCase()) ? { prevDeck: curD } : {}) })) return alert('Failed to update.');
      closeLearningModal(); renderLearningsSection(); emit('data:mutated', { source: 'learnings', dates: [src] }); scheduleCloudPush(200);
    } else {
      pushUndo('Add learning');
      let td = getTodayStr();
      if (state.selectionMode === 'daily' && state.selectedDateStr) td = state.selectedDateStr;
      else if (state.selectionMode === 'weekly' && state.selectedWeekId) { const wk = computeWeeksForMonth(state.currentYear, state.currentMonth).find((x) => x.id === state.selectedWeekId); if (wk?.dates?.length) td = wk.dates[0]; }
      const newId = genUniqueId('l_');
      addLearningToDate(td, { id: newId, type, title: title || fbTitle, content: type === 'file' ? '' : content, filePath: type === 'file' ? content : '', notes, duration, votes: 0, createdAt: Date.now(), deck });
      closeLearningModal(); expandSectionIfCollapsed('learningsSection'); renderLearningsSection(); emit('data:mutated', { source: 'learnings', dates: [td] }); scheduleCloudPush(200);
      focusAddedLearning(newId, td, deck);
    }
  };
  document.getElementById('btnCancelLearning')?.addEventListener('click', closeLearningModal);
  document.getElementById('btnSaveLearning')?.addEventListener('click', saveFn);
  const ts = document.getElementById('learningFormType'); ts?.addEventListener('change', () => applyType(ts.value)); applyType(values.type);
  const bEdit = document.getElementById('btnLearningModeEdit'), bPrev = document.getElementById('btnLearningModePreview'), ci = document.getElementById('learningFormContent'), cprev = document.getElementById('learningFormContentPreview');
  if (bEdit && bPrev && ci && cprev) {
    bEdit.onclick = () => { ci.style.display = 'block'; cprev.style.display = 'none'; bEdit.classList.add('active'); bPrev.classList.remove('active'); ci.focus(); };
    bPrev.onclick = () => { cprev.innerHTML = ci.value.trim() ? renderMarkdown(ci.value) : '<i style="color:var(--text-secondary);">(empty note)</i>'; ci.style.display = 'none'; cprev.style.display = 'block'; bPrev.classList.add('active'); bEdit.classList.remove('active'); };
  }
  const ti = document.getElementById('learningFormTitle'); if (ti) { ti.focus(); if (isEdit) ti.select(); }
  ['learningFormTitle', 'learningFormDeck', 'learningFormDuration'].forEach((fid) => document.getElementById(fid)?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveFn(); } }));
  ci?.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); saveFn(); } });
  document.getElementById('learningFormNotes')?.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); saveFn(); } });
}

async function focusAddedLearning(id, targetDate, deck = '') {
  const seq = ++learningFocusSeq; activeAddedHighlightId = null; clearTimeout(learningHighlightTimer);
  expandSectionIfCollapsed('learningsSection');
  const findTile = (lid) => {
    const all = Array.from(document.querySelectorAll('#learningsActiveGrid .learning-tile,#learningsGrid .learning-tile'));
    const direct = all.find((n) => n.dataset?.id === lid);
    if (direct) return direct;
    if (isBatchMicroMode) {
      for (const [bk, bObj] of virtualBatches) {
        if (bObj.items.some((x) => x.id === lid)) return all.find((n) => n.dataset?.batchKey === bk) || null;
      }
    }
    return null;
  };
  let tile = findTile(id);
  if (!tile) {
    let needs = false;
    if (showColdLearnings) { showColdLearnings = false; needs = true; }
    if (learningsSearchQuery.trim()) {
      learningsSearchQuery = '';
      const si = document.getElementById('learningsSearchInput'), sc = document.getElementById('learningsSearchClear');
      if (si) si.value = ''; if (sc) sc.style.display = 'none'; needs = true;
    }
    const desiredDeck = deck ? String(deck).trim() : '';
    if (desiredDeck && state.deckFilter && state.deckFilter !== desiredDeck) { state.deckFilter = desiredDeck; needs = true; }
    else if (!desiredDeck && state.deckFilter && state.deckFilter !== '__none__') { state.deckFilter = ''; needs = true; }
    if (!(state.selectionMode === 'daily' && state.selectedDateStr === targetDate) && !(state.selectionMode === 'weekly' && state.selectedWeekId) && targetDate) {
      emit('calendar:select-date', { dateStr: targetDate, animate: false }); needs = false;
    }
    if (needs) renderLearningsSection();
    tile = findTile(id);
  }
  if (!tile) return;
  document.querySelectorAll('.learning-tile.newly-added').forEach((n) => n.classList.remove('newly-added'));
  const red = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  tile.scrollIntoView?.({ behavior: red ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
  await new Promise((r) => setTimeout(r, red ? 20 : 120));
  const live = findTile(id) || tile;
  if (seq !== learningFocusSeq || !live?.isConnected) return;
  live.tabIndex = -1; live.focus?.({ preventScroll: true });
  activeAddedHighlightId = id; live.classList.add('newly-added');
  learningHighlightTimer = setTimeout(() => { if (activeAddedHighlightId === id) activeAddedHighlightId = null; findTile(id)?.classList?.remove('newly-added'); }, 2800);
}

function handleQuickLearningSubmit() {
  const input = document.getElementById('quickLearningInput'), raw = input?.value?.trim(); if (!raw) return;
  const parts = raw.split(';').map((p) => p.trim()), isUrl = (s) => /^(https?:\/\/|www\.|youtube\.com|youtu\.be)/i.test(s);
  let title = '', duration = null, link = '';
  if (parts.length === 1) { if (isUrl(parts[0])) link = parts[0]; else title = parts[0]; }
  else if (parts.length === 2) { title = parts[0]; if (/^\d+(\.\d+)?$/.test(parts[1])) duration = parseFloat(parts[1]); else if (isUrl(parts[1])) link = parts[1]; else { const n = parseFloat(parts[1]); if (!isNaN(n) && n > 0) duration = n; else link = parts[1]; } }
  else { title = parts[0]; if (/^\d+(\.\d+)?$/.test(parts[1])) duration = parseFloat(parts[1]); link = parts.slice(2).join(';').trim(); }
  if (link && !/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//i.test(link) && !link.startsWith('/') && /^(www\.|youtube\.com|youtu\.be)/i.test(link)) link = `https://${link}`;
  const isYt = /youtube\.com|youtu\.be/i.test(link), type = link ? (isYt ? 'youtube' : 'link') : 'text';
  if (!title) { try { const u = new URL(link.startsWith('http') ? link : `https://${link}`); title = u.hostname.replace(/^www\./, '') + (u.pathname !== '/' ? u.pathname : ''); } catch { title = link ? (isYt ? 'YouTube' : 'Link') : 'Note'; } }
  const selVal = document.getElementById('deckFilterSelect')?.value, deck = (state.deckFilter && state.deckFilter !== '__none__') ? state.deckFilter : ((selVal && selVal !== '__none__') ? selVal : '');
  let td = getTodayStr();
  if (state.selectionMode === 'daily' && state.selectedDateStr) td = state.selectedDateStr;
  else if (state.selectionMode === 'weekly' && state.selectedWeekId) { const wk = computeWeeksForMonth(state.currentYear, state.currentMonth).find((x) => x.id === state.selectedWeekId); if (wk?.dates?.length) td = wk.dates[0]; }
  const newId = genUniqueId('l_'); pushUndo('Quick add learning');
  addLearningToDate(td, { id: newId, type, title, content: link || '', filePath: '', duration: (duration && !isNaN(duration) && Number(duration) > 0) ? Number(duration) : null, votes: 0, createdAt: Date.now(), deck });
  input.value = ''; expandSectionIfCollapsed('learningsSection'); renderLearningsSection();
  emit('data:mutated', { source: 'learnings', dates: [td] }); showSaved(); scheduleCloudPush(200); focusAddedLearning(newId, td, deck);
}

function initLearnings() {
  document.getElementById('btnAddLearning')?.addEventListener('click', () => openLearningFormModal(false));
  document.getElementById('btnOldestDue')?.addEventListener('click', () => {
    const todayStr = getTodayStr(); let od = null;
    getLearningIndex().forEach((l) => { if (!l.completed && !l.cold && l.currentDate && l.currentDate <= todayStr && (!od || l.currentDate < od)) od = l.currentDate; });
    if (!od) return alert('No due learnings found.');
    if (showColdLearnings) showColdLearnings = false;
    flushDebounced(); emit('calendar:select-date', { dateStr: od, animate: true });
  });
  const sortSel = document.getElementById('learningSortSelect');
  if (sortSel) { ['click', 'mousedown', 'pointerdown'].forEach((ev) => sortSel.addEventListener(ev, (e) => e.stopPropagation())); sortSel.addEventListener('change', () => { learningSortMode = sortSel.value || 'smart'; renderLearningsSection(); }); }
  const batchMicroBtn = document.getElementById('btnBatchMicro');
  batchMicroBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    isBatchMicroMode = !isBatchMicroMode;
    try { appStorage.setItem(KEYS.LEARNING_BATCH_MICRO, isBatchMicroMode ? '1' : '0'); } catch {}
    if (isBatchMicroMode && showColdLearnings) showColdLearnings = false;
    renderLearningsSection();
  });
  const coldBtn = document.getElementById('btnColdLearnings');
  coldBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    showColdLearnings = !showColdLearnings;
    clearLearningSelections();
    renderLearningsSection();
  });
  const deckSel = document.getElementById('deckFilterSelect');
  if (deckSel) { ['click', 'mousedown', 'pointerdown'].forEach((ev) => deckSel.addEventListener(ev, (e) => e.stopPropagation())); deckSel.addEventListener('change', () => { state.deckFilter = deckSel.value; renderLearningsSection(); }); }
  const searchIn = document.getElementById('learningsSearchInput'), searchClr = document.getElementById('learningsSearchClear');
  if (searchIn) {
    ['click', 'mousedown', 'pointerdown'].forEach((ev) => searchIn.addEventListener(ev, (e) => e.stopPropagation()));
    searchIn.addEventListener('input', () => { learningsSearchQuery = searchIn.value; if (searchClr) searchClr.style.display = learningsSearchQuery.trim() ? 'flex' : 'none'; renderLearningsSection(); });
    searchIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { searchIn.value = ''; learningsSearchQuery = ''; if (searchClr) searchClr.style.display = 'none'; searchIn.blur(); renderLearningsSection(); } });
  }
  searchClr?.addEventListener('click', (e) => { e.stopPropagation(); if (searchIn) { searchIn.value = ''; searchIn.focus(); } learningsSearchQuery = ''; searchClr.style.display = 'none'; renderLearningsSection(); });
  const quickIn = document.getElementById('quickLearningInput');
  if (quickIn) {
    ['click', 'mousedown', 'pointerdown'].forEach((ev) => quickIn.addEventListener(ev, (e) => e.stopPropagation()));
    quickIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); handleQuickLearningSubmit(); } else if (e.key === 'Escape') { quickIn.value = ''; quickIn.blur(); } });
  }
  ['learningsActiveGrid', 'learningsGrid'].forEach((gid) => {
    const g = document.getElementById(gid); if (!g) return;
    g.addEventListener('click', (e) => {
      const actBtn = e.target.closest('[data-learn-act]');
      if (actBtn) { e.stopPropagation(); e.preventDefault(); return engageLearningAction(actBtn.dataset.learnAct, actBtn.dataset.id, actBtn.dataset.source, { btnEl: actBtn }); }
      const batchTile = e.target.closest('.learning-batch-tile');
      if (batchTile?.dataset.batchKey) { e.stopPropagation(); return openQuickBatchModal(batchTile.dataset.batchKey); }
      const rb = e.target.closest('.learning-deck-revert-btn'); if (rb) { e.stopPropagation(); e.preventDefault(); return switchLearningDeck(rb.dataset.learningId, rb.dataset.sourceDate, rb.dataset.revertDeck || ''); }
      const db = e.target.closest('.learning-deck-btn'); if (db) { e.stopPropagation(); e.preventDefault(); return openDeckPickerMenu(db, db.dataset.learningId, db.dataset.sourceDate); }
      const sb = e.target.closest('.learning-select-box');
      if (sb) { e.stopPropagation(); const k = `${sb.dataset.selectLearning}|${sb.dataset.selectSource}`; if (state.selectedLearningKeys.has(k)) state.selectedLearningKeys.delete(k); else state.selectedLearningKeys.add(k); const onF = state.selectedLearningKeys.has(k); sb.classList.toggle('selected', onF); sb.closest('.learning-tile')?.classList.toggle('selected', onF); return renderLearningsToolbar(); }
      if (e.target.closest('.learning-tile-drag') || e.target.closest('a')) return;
      const tile = e.target.closest('.learning-tile'); if (!tile) return;
      if (anySelectionActive()) { e.stopPropagation(); const k = `${tile.dataset.id}|${tile.dataset.source}`; if (state.selectedLearningKeys.has(k)) state.selectedLearningKeys.delete(k); else state.selectedLearningKeys.add(k); const onF = state.selectedLearningKeys.has(k); tile.classList.toggle('selected', onF); tile.querySelector('.learning-select-box')?.classList.toggle('selected', onF); return renderLearningsToolbar(); }
      openLearningModal(tile.dataset.id, tile.dataset.source);
    });
    g.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target?.classList?.contains('learning-batch-tile')) { e.preventDefault(); return openQuickBatchModal(e.target.dataset.batchKey); }
      if (e.key === 'Enter' && e.target?.classList?.contains('learning-tile')) { e.preventDefault(); openLearningModal(e.target.dataset.id, e.target.dataset.source); }
    });
    g.addEventListener('dragstart', (e) => {
      if (e.target.closest('.learning-select-box,button,input')) return;
      const tile = e.target.closest('.learning-tile'), f = (e.target.closest('.learning-tile-drag')?.dataset?.id || tile?.dataset?.id) ? findLearningById(e.target.closest('.learning-tile-drag')?.dataset?.id || tile?.dataset?.id) : null;
      if (!f) return;
      const srcDate = f.learning._sourceDate || f.dateStr || (state.selectionMode === 'daily' ? state.selectedDateStr : null);
      try { e.dataTransfer.setData(MIME.LEARNING, JSON.stringify({ learningId: f.learning.id, sourceDate: srcDate })); e.dataTransfer.setData('text/plain', f.learning.title || getPreviewContent(f.learning) || ''); } catch {}
      e.dataTransfer.effectAllowed = 'copyMove'; tile?.classList.add('learning-dragging');
    });
    g.addEventListener('dragend', () => document.querySelectorAll('.learning-dragging,.calendar-cell.task-drop-target').forEach((n) => n.classList.remove('learning-dragging', 'task-drop-target')));
  });
  const tb = document.getElementById('learningsToolbar');
  if (tb) {
    const updDur = (id, sd, mins, skip) => {
      const f = (sd ? { dateStr: sd, learning: getData(sd)?.learnings?.find((x) => x.id === id) } : null) || findLearningById(id); if (!f?.dateStr) return;
      const d = structuredClone(getData(f.dateStr)), l = d?.learnings?.find((x) => x.id === id); if (!l) return;
      const p = parseFloat(mins); l.duration = (isNaN(p) || p <= 0) ? null : p; l.updatedAt = Date.now(); saveData(f.dateStr, d);
      const badge = document.getElementById('ltTotalDuration');
      if (badge) { const cm = computeSelectedDur(Array.from(state.selectedLearningKeys)); badge.innerHTML = `&#9201; ${formatLearningDur(cm)}`; badge.title = `Total duration of all selected learnings combined: ${cm} min`; }
      if (!skip) { renderLearningsSection(); emit('data:mutated', { source: 'learnings', dates: [f.dateStr] }); scheduleCloudPush(200); }
    };
    const setVotes = (id, sd, v) => updateLearningVotes(id, sd, v, { isDelta: false, skipRender: false });
    tb.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lt]'); if (!btn) return;
      const kind = btn.dataset.lt, keys = Array.from(state.selectedLearningKeys);
      if (kind === 'bulk-select-all') {
        const tiles = document.querySelectorAll('.learning-tile:not(.completed) .learning-select-box[data-select-learning]'); if (!tiles.length) return;
        const should = state.selectedLearningKeys.size < tiles.length; state.selectedLearningKeys.clear();
        document.querySelectorAll('.learning-tile.selected,.learning-select-box.selected').forEach((n) => n.classList.remove('selected'));
        if (should) tiles.forEach((sb) => { state.selectedLearningKeys.add(`${sb.dataset.selectLearning}|${sb.dataset.selectSource}`); sb.classList.add('selected'); sb.closest('.learning-tile')?.classList.add('selected'); });
        return renderLearningsToolbar();
      }
      if (kind === 'bulk-deck') { e.stopPropagation(); return openDeckPickerMenu(btn, null, null, keys); }
      if (kind === 'bulk-clear') return clearLearningSelections();
      if (kind === 'bulk-done') { if (!confirm(`Mark ${keys.length} learning(s) as done?`)) return; const ops = keys.slice(); state.selectedLearningKeys.clear(); ops.forEach((k) => { const i = k.lastIndexOf('|'); if (i > -1) markLearningDone(k.slice(0, i), k.slice(i + 1)); }); return renderLearningsSection(); }
      if (kind === 'bulk-defer') {
        const m = parseInt(document.getElementById('learningBulkDeferMult')?.value || state.currentLearningDeferMult || 1, 10) || 1;
        state.currentLearningDeferMult = m; const days = parseInt(btn.dataset.days, 10) * m; if (isNaN(days)) return;
        const items = keys.map((k) => { const i = k.lastIndexOf('|'); return i > -1 ? { id: k.slice(0, i), sourceDate: k.slice(i + 1) } : null; }).filter(Boolean);
        clearLearningSelections();
        moveLearningsBatch(items, ({ learning, originDate }) => {
          const base = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : (learning.currentDate || originDate || getTodayStr());
          let nd = addDaysToDateStr(base, days); if (days > 0 && nd <= base) nd = addDaysToDateStr(base, 1);
          return nd;
        }, { undoLabel: `Defer ${items.length} learning${items.length === 1 ? '' : 's'}`, isDefer: true });
        return;
      }
      if (kind === 'bulk-delete') { if (!confirm(`Delete ${keys.length} learning(s)?`)) return; const ops = keys.slice(); clearLearningSelections(); ops.forEach((k) => { const i = k.lastIndexOf('|'); if (i > -1) deleteLearning(k.slice(0, i), k.slice(i + 1)); }); clearLearningSelections(); return renderLearningsSection(); }
      if (!keys.length) return;
      const idx = keys[0].lastIndexOf('|'), id = keys[0].slice(0, idx), src = keys[0].slice(idx + 1);
      if (kind === 'vote-up' || kind === 'vote-down') { updateLearningVotes(id, src, kind === 'vote-up' ? 1 : -1, { isDelta: true }); return; }
      if (kind === 'defer') { const m = parseInt(document.getElementById('learningSingleDeferMult')?.value || state.currentLearningDeferMult || 1, 10) || 1; state.currentLearningDeferMult = m; const days = parseInt(btn.dataset.days, 10) * m; if (!isNaN(days)) { deferLearning(id, days, src); clearLearningSelections(); } return; }
      if (kind === 'done') return markLearningDone(id, src);
      if (kind === 'delete') { if (confirm('Delete this learning?')) deleteLearning(id, src); return; }
      if (kind === 'edit') return openLearningFormModal(true, id);
    });
    tb.addEventListener('input', (e) => {
      const keys = Array.from(state.selectedLearningKeys); if (keys.length !== 1) return;
      const idx = keys[0].lastIndexOf('|'), id = keys[0].slice(0, idx), sd = keys[0].slice(idx + 1);
      if (e.target.id === 'ltVotes' && e.target.value !== '') updateLearningVotes(id, sd, e.target.value, { isDelta: false, skipRender: true });
      else if (e.target.id === 'ltDuration') updDur(id, sd, e.target.value.trim(), true);
    });
    const commitField = (e, tid) => {
      if (e.target.id !== tid) return;
      const keys = Array.from(state.selectedLearningKeys); if (keys.length !== 1) return;
      const idx = keys[0].lastIndexOf('|'), id = keys[0].slice(0, idx), sd = keys[0].slice(idx + 1); flushDebounced();
      if (tid === 'ltDuration') updDur(id, sd, e.target.value.trim(), false); else setVotes(id, sd, e.target.value);
    };
    tb.addEventListener('change', (e) => { commitField(e, 'ltDuration'); commitField(e, 'ltVotes'); });
    tb.addEventListener('blur', (e) => { commitField(e, 'ltDuration'); commitField(e, 'ltVotes'); }, true);
    tb.addEventListener('keydown', (e) => { if ((e.target.id === 'ltDuration' || e.target.id === 'ltVotes') && e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
  }
  const lOv = document.getElementById('learningModalOverlay');
  document.getElementById('learningModalClose')?.addEventListener('click', closeLearningModal);
  lOv?.addEventListener('click', (e) => { if (e.target === lOv) closeLearningModal(); });
  const lmBody = document.getElementById('learningModalBody');
  lmBody?.addEventListener('beforematch', (e) => {
    const rev = e.target.closest('.qb-row-reveal'); if (!rev) return;
    const row = rev.closest('.qb-row'), lid = row?.dataset.qbRow;
    if (lid) {
      quickBatchQueueState.expandedRowIds.add(lid);
      const btn = row.querySelector('[data-qb-read]');
      if (btn) { btn.setAttribute('aria-expanded', 'true'); btn.textContent = '\ud83d\udcd6 Hide'; }
      recordLearningView(lid, null, { rerender: false });
      renderLearningsSection();
    }
  }, true);
  lmBody?.addEventListener('click', (e) => {
    const qbRead = e.target.closest('[data-qb-read]');
    if (qbRead) {
      const id = qbRead.dataset.id, src = qbRead.dataset.source;
      if (quickBatchQueueState.expandedRowIds.has(id)) { quickBatchQueueState.expandedRowIds.delete(id); renderQuickBatchModalBody(); }
      else { quickBatchQueueState.expandedRowIds.add(id); recordLearningView(id, src, { rerender: true }); }
      return;
    }
    const qbDefer = e.target.closest('[data-qb-defer]');
    if (qbDefer) return deferLearning(qbDefer.dataset.id, 7, qbDefer.dataset.source);
    const qbDone = e.target.closest('[data-qb-done]');
    if (qbDone) return markLearningDone(qbDone.dataset.id, qbDone.dataset.source);
    if (e.target.closest('#btnQbDoneAll')) {
      const rem = quickBatchQueueState.origIds.map((lid) => findLearningById(lid)).filter((f) => f?.learning && !f.learning.completed && !f.learning.cold);
      if (!rem.length) return;
      pushUndo(`Complete ${rem.length} batch learning${rem.length === 1 ? '' : 's'}`);
      const now = Date.now(), byDs = new Map();
      for (const f of rem) {
        if (!byDs.has(f.dateStr)) byDs.set(f.dateStr, new Set());
        byDs.get(f.dateStr).add(f.learning.id);
      }
      for (const [ds, ids] of byDs) {
        const d = structuredClone(getData(ds)); if (!d?.learnings) continue;
        d.learnings.forEach((l) => { if (ids.has(l.id)) { l.completed = true; l.completedAt = now; l.cold = false; delete l.coldAt; l.updatedAt = now; quickBatchQueueState.completedCount++; } });
        saveData(ds, d);
      }
      renderLearningsSection(); renderQuickBatchModalBody();
      emit('data:mutated', { source: 'learnings', dates: Array.from(byDs.keys()) });
      scheduleCloudPush(200);
      return;
    }
    if (e.target.closest('#btnQbTurnOffBatch')) {
      isBatchMicroMode = false;
      try { appStorage.setItem(KEYS.LEARNING_BATCH_MICRO, '0'); } catch {}
      closeLearningModal(); renderLearningsSection(); return;
    }
    const actBtn = e.target.closest('[data-learn-act]');
    if (actBtn) return engageLearningAction(actBtn.dataset.learnAct, actBtn.dataset.id, actBtn.dataset.source, { btnEl: actBtn });
    const mr = e.target.closest('[data-action="modal-restore-cold"]');
    if (mr) { const { id, source } = mr.dataset; closeLearningModal(); return restoreColdLearning(id, source); }
    const cp = e.target.closest('[data-copy-path]'); if (cp) return copyToClipboard(cp.dataset.copyPath);
    const vb = e.target.closest('[data-action="modal-vote-up"],[data-action="modal-vote-down"]');
    if (vb) { const next = updateLearningVotes(vb.dataset.id, vb.dataset.source, vb.dataset.action === 'modal-vote-up' ? 1 : -1, { isDelta: true }); const inp = document.getElementById('lmVotes'); if (inp && next !== null) inp.value = String(next); return; }
    const db = e.target.closest('[data-action="modal-delete"]');
    if (db) { if (confirm('Delete this learning?')) { if (viewingNotesContext) { clearTimeout(viewingNotesContext.notesTimer); viewingNotesContext = null; } deleteLearning(db.dataset.id, db.dataset.source); closeLearningModal(); } return; }
    const dn = e.target.closest('[data-action="modal-done"]');
    if (dn) { flushLearningModalNotes({ render: false }); viewingNotesContext = null; markLearningDone(dn.dataset.id, dn.dataset.source); closeLearningModal(); return; }
    const eb = e.target.closest('[data-action="modal-edit"]');
    if (eb) { const { id, source } = eb.dataset; flushLearningModalNotes({ render: false }); viewingNotesContext = null; closeLearningModal(); openLearningFormModal(true, id); return; }
    const df = e.target.closest('[data-action="modal-defer"]');
    if (df) { const m = parseInt(document.getElementById('learningModalDeferMult')?.value || state.currentLearningDeferMult || 1, 10) || 1; state.currentLearningDeferMult = m; flushLearningModalNotes({ render: false }); viewingNotesContext = null; if (!quickBatchModalKey) closeLearningModal(); deferLearning(df.dataset.id, parseInt(df.dataset.days, 10) * m, df.dataset.source); }
  });
  lmBody?.addEventListener('input', (e) => { if (e.target.id === 'lmVotes' && e.target.value !== '') updateLearningVotes(e.target.dataset.id, e.target.dataset.source, e.target.value, { isDelta: false, skipRender: true }); });
  const commitModalVotes = (e) => { if (e.target.id !== 'lmVotes') return; flushDebounced(); const next = updateLearningVotes(e.target.dataset.id, e.target.dataset.source, e.target.value, { isDelta: false, skipRender: false }); if (next !== null) e.target.value = String(next); };
  lmBody?.addEventListener('change', commitModalVotes);
  lmBody?.addEventListener('blur', commitModalVotes, true);
  lmBody?.addEventListener('keydown', (e) => { if (e.target.id === 'lmVotes' && e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
  registerFlushHandler(() => flushLearningModalNotes({ render: false }));
  const menu = document.getElementById('learningDeckPickerMenu');
  if (menu) {
    const applyDeck = (deckName) => {
      if (!activeDeckSwitchTarget) return;
      if (activeDeckSwitchTarget.mode === 'bulk') {
        const resolved = activeDeckSwitchTarget.targets, san = typeof deckName === 'string' ? deckName.trim() : '';
        if (san) { registerDeck(san); recordDeckUsage(san); }
        const byDate = new Map();
        resolved.forEach((t) => { if ((t.learning?.deck || '').trim() !== san) { if (!byDate.has(t.sourceDate)) byDate.set(t.sourceDate, []); byDate.get(t.sourceDate).push(t.id); } });
        if (!byDate.size) { closeDeckPickerMenu(); clearLearningSelections(); return showToast(san ? `Deck is already "${san}"` : 'Selected learnings already have no deck'); }
        let cnt = 0; pushUndo(`Change Deck (${resolved.length})`);
        byDate.forEach((ids, ds) => {
          const d = structuredClone(getData(ds)); if (!Array.isArray(d?.learnings)) return;
          ids.forEach((id) => { const i = d.learnings.findIndex((l) => l.id === id); if (i !== -1) { const prev = d.learnings[i], curD = (prev.deck || '').trim(); d.learnings[i] = { ...prev, deck: san, ...(curD.toLowerCase() !== san.toLowerCase() ? { prevDeck: curD } : {}), id, updatedAt: Date.now() }; cnt++; } });
          saveData(ds, d);
        });
        closeDeckPickerMenu(); clearLearningSelections();
        if (cnt) { renderLearningsSection(); emit('data:mutated', { source: 'learnings', dates: Array.from(byDate.keys()) }); showSaved(); scheduleCloudPush(100); showToast(san ? `\ud83d\udcda Changed deck to "${san}" for ${cnt} learning${cnt === 1 ? '' : 's'}` : `\ud83d\udcda Removed deck from ${cnt} learning${cnt === 1 ? '' : 's'}`); }
      } else if (activeDeckSwitchTarget.id) switchLearningDeck(activeDeckSwitchTarget.id, activeDeckSwitchTarget.sourceDate, deckName);
    };
    menu.addEventListener('click', (e) => {
      const del = e.target.closest('.deck-picker-del-btn');
      if (del?.dataset.deleteDeck) {
        const san = del.dataset.deleteDeck.trim();
        if (!confirm(`Delete deck "${san}"?\n\nLearnings attached to this deck will NOT be deleted \u2014 they will become undecked (No deck).`)) return;
        pushUndo(`Delete Deck ${san}`); saveRegisteredDecks(getRegisteredDecks().filter((d) => d.toLowerCase() !== san.toLowerCase()));
        const m = getDeckUsageMap(); delete m[san.toLowerCase()]; saveDeckUsageMap(m);
        const changed = [];
        iterateDateKeys((ds) => { const d = structuredClone(getData(ds)); if (d?.learnings) { let ch = false; d.learnings.forEach((l) => { if (l?.deck?.trim().toLowerCase() === san.toLowerCase()) { l.deck = ''; ch = true; } }); if (ch) { saveData(ds, d); changed.push(ds); } } });
        if (state.deckFilter?.toLowerCase() === san.toLowerCase()) state.deckFilter = '';
        closeDeckPickerMenu(); renderLearningsSection(); return emit('data:mutated', { source: 'learnings', dates: changed });
      }
      const rev = e.target.closest('.deck-picker-revert-btn'); if (rev) return applyDeck(rev.dataset.revertDeck || '');
      const item = e.target.closest('.deck-picker-item'); if (item) return applyDeck(item.dataset.deck);
      if (e.target.closest('#btnDeckPickerNew')) { const ent = prompt('Enter new deck name:'); if (ent?.trim()) { const dn = ent.trim(); registerDeck(dn); recordDeckUsage(dn); if (activeDeckSwitchTarget) applyDeck(dn); else { closeDeckPickerMenu(); renderLearningsSection(); } } return; }
      if (e.target.closest('#btnDeckPickerRemove')) applyDeck('');
    });
    menu.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
    menu.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });
  }
  on('idb:ready', renderLearningsSection);
  on('sync:applied', (p) => { if (!p?.skipActiveEditor) renderLearningsSection(); });
  on('undo:restored', renderLearningsSection);
  on('date:selected', () => { activeAddedHighlightId = null; showColdLearnings = false; renderLearningsSection(); });
  on('data:mutated', (p) => { if (p?.source !== 'learnings' && p?.source !== 'note-only') renderLearningsSection(); });
}

// ============================================================================
// DETAIL PANEL, COLLAPSIBLE SECTIONS & DESTINATION CLOCKS
// ============================================================================
let debounceTimer = null, destinationRows = [], destinationClockTimer = null;
const getUiSectionStates = () => { try { return JSON.parse(appStorage.getItem(KEYS.UI_SECTIONS) || '{}') || {}; } catch { return {}; } };
function setUiSectionState(id, collapsed) { const st = getUiSectionStates(); st[id] = !!collapsed; appStorage.setItem(KEYS.UI_SECTIONS, JSON.stringify(st)); }
function expandSectionIfCollapsed(id) {
  const sec = document.getElementById(id);
  if (sec?.classList.contains('collapsed')) { sec.classList.remove('collapsed'); setUiSectionState(id, false); sec.querySelector(':scope > .ui-section-header')?.setAttribute('aria-expanded', 'true'); }
}

function gatherDetailData() {
  const cache = getCurrentData(), notes = document.getElementById('inputNotes')?.value ?? '';
  if (state.selectionMode === 'weekly') return { tasks: cache.tasks || [], notes: document.getElementById('inputNotesWeek')?.value ?? notes, learnings: cache.learnings || [], textCalendar: cache.textCalendar || [] };
  return { tasks: cache.tasks || [], notes, dayTitle: document.getElementById('inputDayTitle')?.value?.trim() ?? '', holiday: !!cache.holiday, attachments: cache.attachments || [], learnings: cache.learnings || [], habits: cache.habits || [], textCalendar: cache.textCalendar || [] };
}
function performDetailSave() {
  clearTimeout(debounceTimer); debounceTimer = null;
  if (state.isUpdatingFromCode || (state.selectionMode === 'daily' && !state.selectedDateStr) || (state.selectionMode === 'weekly' && !state.selectedWeekId)) return;
  saveCurrentData(gatherDetailData(), { noteOnly: true });
}
function scheduleDetailSave() { showSavingPending(); clearTimeout(debounceTimer); debounceTimer = setTimeout(() => { debounceTimer = null; performDetailSave(); }, DEBOUNCE_MS); }
registerFlushHandler(() => { if (debounceTimer) performDetailSave(); });

export function updateDetailPanel(data, ds) {
  state.isUpdatingFromCode = true;
  const dd = document.getElementById('detailDate'), ln = document.getElementById('labelNotes'), inN = document.getElementById('inputNotes'), inT = document.getElementById('inputDayTitle');
  if (dd) dd.innerHTML = `<span>${getFormattedDate(ds)}${ds === getTodayStr() ? ' (Today)' : ''}</span><button class="detail-close-btn" data-close="1" title="Backup &amp; Close" aria-label="Backup and close">&#10005;</button>`;
  if (ln) ln.textContent = 'Notes for the Day';
  if (inN) inN.placeholder = 'Write your notes, reflections, or ideas for this day...';
  const d = data || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] };
  state.currentDataCache = structuredClone(d);
  renderTaskList(d.tasks);
  if (inN) inN.value = d.notes || ''; if (inT) inT.value = d.dayTitle || '';
  renderHabits();
  renderMobileWeekStrip?.();
  renderMobileHeader?.();
  emit('detail:updated', { mode: 'daily', dateStr: ds, data: d });
  requestAnimationFrame(() => { state.isUpdatingFromCode = false; });
}

export function updateDetailPanelWeek(data, wid) {
  state.isUpdatingFromCode = true;
  const wk = computeWeeksForMonth(state.currentYear, state.currentMonth).find((w) => w.id === wid);
  let title = wid; const days = wk?.dates || [];
  if (days.length) { const fp = days[0].split('-').map(Number), lp = days.at(-1).split('-').map(Number); title = `Week ${wk.weekNum || 1} \u00b7 ${new Date(fp[0], fp[1] - 1, fp[2]).toLocaleDateString('en-US', { month: 'long' })} ${fp[2]}\u2013${lp[2]}, ${fp[0]}`; }
  const dd = document.getElementById('detailDate');
  if (dd) dd.innerHTML = `<span>${title}</span><span class="detail-mode-badge weekly">Weekly</span><button class="detail-close-btn" data-close="1" title="Backup &amp; Close">&#10005;</button>`;
  const d = data || { tasks: [], notes: '' }; state.currentDataCache = structuredClone(d); renderTaskList(d.tasks);
  const inN = document.getElementById('inputNotes'), inW = document.getElementById('inputNotesWeek'), inT = document.getElementById('inputDayTitle');
  if (inN) inN.value = d.notes || ''; if (inW) inW.value = d.notes || ''; if (inT) inT.value = '';
  renderHabits();
  renderMobileWeekStrip?.();
  renderMobileHeader?.();
  emit('detail:updated', { mode: 'weekly', weekId: wid, data: d });
  requestAnimationFrame(() => { state.isUpdatingFromCode = false; });
}

function initDestinationTime() {
  const parseMins = (raw) => {
    const s = String(raw ?? '').trim().toLowerCase(); if (!s) return null;
    let m = /^(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in(?:ute)?s?)?)?$/.exec(s);
    if (m) return Math.max(0, parseFloat(m[1]) * 60 + (m[2] ? parseFloat(m[2]) : 0));
    m = /^(\d{1,4}):(\d{1,2})$/.exec(s); if (m) return Math.max(0, parseInt(m[1], 10) * 60 + Math.min(59, parseInt(m[2], 10)));
    m = /^(\d+(?:\.\d+)?)\s*m(?:in(?:ute)?s?)?$/.exec(s); if (m) return Math.max(0, parseFloat(m[1]));
    const n = parseFloat(s); return isFinite(n) ? Math.max(0, n * 60) : null;
  };
  const fmtDur = (mins) => { if (mins === null) return '\u2014'; const t = Math.round(mins), h = Math.floor(t / 60), m = t % 60; return h ? `${h}h ${m}m` : `${m}m`; };
  const saveDests = () => { try { appStorage.setItem(KEYS.DESTINATION_TIMES, JSON.stringify(destinationRows.map((x) => ({ id: x.id, name: x.name, travel: x.travel })))); } catch {} };
  const updateClocks = () => {
    const now = new Date(), fmtD = (d) => d.toLocaleDateString(undefined, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }), fmtT = (d) => d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const lc = document.getElementById('destinationLocalClock'), ld = document.getElementById('destinationLocalDate');
    if (lc) lc.textContent = fmtT(now); if (ld) ld.textContent = fmtD(now);
    const nodes = document.getElementById('destinationRows')?.querySelectorAll('[data-destination-id]'); if (!nodes) return;
    let cum = 0;
    destinationRows.forEach((d, i) => {
      const mins = parseMins(d.travel); if (mins !== null) cum += mins;
      const row = nodes[i]; if (!row) return;
      const arr = mins === null ? null : new Date(now.getTime() + cum * 60000);
      const clk = row.querySelector('[data-clock]'), meta = row.querySelector('.destination-meta');
      if (clk) clk.textContent = arr ? fmtT(arr) : '\u2014';
      if (meta) meta.textContent = arr ? `Arrives ${fmtD(arr)} \u00b7 ${fmtDur(mins)} from previous` : 'Arrives Enter travel time';
    });
  };
  const renderDests = () => {
    const rowsEl = document.getElementById('destinationRows'), cnt = document.getElementById('destinationCount'); if (!rowsEl) return;
    if (cnt) cnt.textContent = `${destinationRows.length} destination${destinationRows.length === 1 ? '' : 's'}`;
    rowsEl.innerHTML = destinationRows.map((d, i) => `<div class="destination-row" data-destination-id="${escapeHtml(d.id)}"><div class="destination-name-col"><div class="destination-name-row"><button class="destination-remove" type="button" data-remove="1" title="Remove destination" aria-label="Remove destination">&#10005;</button><input class="destination-input destination-name-input" data-field="name" value="${escapeHtml(d.name)}" placeholder="Destination ${i + 1}"></div><div class="destination-meta">Arrives Enter travel time</div></div><input class="destination-input destination-travel-input" data-field="travel" value="${escapeHtml(d.travel)}" placeholder="Travel time (e.g. 2h 30m)"><div class="destination-clock" data-clock>\u2014</div></div>`).join('');
    updateClocks();
  };
  try { const arr = JSON.parse(appStorage.getItem(KEYS.DESTINATION_TIMES) || '[]'); destinationRows = Array.isArray(arr) ? arr.map((x) => ({ id: x.id || genUniqueId('dest_'), name: x.name || 'Destination', travel: x.travel == null ? '' : String(x.travel) })).filter((x) => x.name.trim()) : []; } catch { destinationRows = []; }
  const rowsEl = document.getElementById('destinationRows'); renderDests();
  document.getElementById('destinationAddBtn')?.addEventListener('click', () => { destinationRows.push({ id: genUniqueId('dest_'), name: `Destination ${destinationRows.length + 1}`, travel: '' }); saveDests(); renderDests(); setTimeout(() => { const n = document.querySelector(`[data-destination-id="${destinationRows.at(-1).id}"] .destination-name-input`); n?.focus(); n?.select(); }, 0); });
  rowsEl?.addEventListener('input', (e) => { const d = destinationRows.find((x) => x.id === e.target.closest('[data-destination-id]')?.dataset.destinationId); if (!d) return; if (e.target.dataset.field === 'name') d.name = e.target.value; if (e.target.dataset.field === 'travel') d.travel = e.target.value; saveDests(); updateClocks(); });
  rowsEl?.addEventListener('click', (e) => { if (!e.target.closest('[data-remove]')) return; const id = e.target.closest('[data-destination-id]')?.dataset.destinationId; destinationRows = destinationRows.filter((x) => x.id !== id); saveDests(); renderDests(); });
  clearInterval(destinationClockTimer); destinationClockTimer = setInterval(updateClocks, 1000);
}

function initDetailPanel() {
  document.querySelectorAll('.ui-section').forEach((sec) => {
    if (sec.id === 'statsBar') return;
    const hdr = sec.querySelector(':scope > .ui-section-header'), body = sec.querySelector(':scope > .ui-section-body');
    if (!hdr || !body) return;
    const id = sec.id || (`sec_${Math.random().toString(36).slice(2)}`); sec.id = id;
    const collapsedDefault = id !== 'calendarSection' && id !== 'learningsSection';
    sec.classList.toggle('collapsed', collapsedDefault);
    hdr.setAttribute('role', 'button'); hdr.setAttribute('tabindex', '0'); hdr.setAttribute('aria-expanded', collapsedDefault ? 'false' : 'true');
    const toggle = () => { const next = !sec.classList.contains('collapsed'); sec.classList.toggle('collapsed', next); setUiSectionState(id, next); hdr.setAttribute('aria-expanded', next ? 'false' : 'true'); };
    hdr.addEventListener('click', (e) => { if (!e.target.closest('button,select,input,textarea,label,.learnings-deck-filter,[data-no-collapse]')) toggle(); });
    hdr.querySelector('.ui-section-chevron')?.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
    hdr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
  initDestinationTime();
  document.getElementById('btnAddTask')?.addEventListener('click', () => addTask());
  document.getElementById('btnTaskListPng')?.addEventListener('click', copyTaskListPng);
  document.getElementById('btnAddTextCalendar')?.addEventListener('click', addTextCalendarEntry);
  document.getElementById('btnTopAddText')?.addEventListener('click', addTextCalendarEntry);
  document.getElementById('btnClear')?.addEventListener('click', () => {
    if (state.selectionMode === 'daily' && state.selectedDateStr) {
      if (!confirm(`Delete all tasks and notes for ${getFormattedDate(state.selectedDateStr)}?`)) return;
      pushUndo('Clear entry'); deleteData(state.selectedDateStr);
      state.currentDataCache = { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [], textCalendar: [] };
      state.activeTaskId = null; updateDetailPanel(state.currentDataCache, state.selectedDateStr); emit('cell:update', { dateStr: state.selectedDateStr, pop: true });
    } else if (state.selectionMode === 'weekly' && state.selectedWeekId) {
      if (!confirm(`Delete all tasks and notes for ${state.selectedWeekId}?`)) return;
      pushUndo('Clear week'); deleteWeekData(state.selectedWeekId);
      state.currentDataCache = { tasks: [], notes: '' }; state.activeTaskId = null;
      updateDetailPanelWeek(state.currentDataCache, state.selectedWeekId); emit('week:update', { weekId: state.selectedWeekId, pop: true });
    } else return;
    showSaved(); renderLearningsSection(); clearTaskSelections(); clearLearningSelections(); emit('data:mutated', { source: 'detail' });
  });
  document.getElementById('btnCopy')?.addEventListener('click', () => {
    const data = getCurrentData(), notes = (state.selectionMode === 'weekly' ? document.getElementById('inputNotesWeek')?.value : document.getElementById('inputNotes')?.value)?.trim() || '', tasks = data.tasks || [];
    if (!notes && !tasks.length) return alert('Nothing to copy.');
    let text = state.selectionMode === 'daily' && state.selectedDateStr ? `Date: ${getFormattedDate(state.selectedDateStr)}\n` : (state.selectedWeekId ? `Week: ${state.selectedWeekId}\n` : '');
    if (tasks.length) { text += `\nTasks (${tasks.filter((t) => t.status === 'done').length}/${tasks.length} done):\n`; tasks.forEach((t) => { text += `${t.status === 'done' ? '\u2713' : '\u25cb'} ${t.text || '(empty)'}\n`; }); }
    if (notes) text += `\nNotes:\n${notes}\n`;
    const btn = document.getElementById('btnCopy');
    navigator.clipboard?.writeText(text).then(() => { if (!btn) return; const o = btn.textContent; btn.textContent = '\u2713 Copied!'; btn.style.color = 'var(--success)'; setTimeout(() => { btn.textContent = o; btn.style.color = ''; }, 1500); }).catch(() => prompt('Copy manually:', text));
  });
  document.getElementById('detailDate')?.addEventListener('click', (e) => { if (e.target.closest('.detail-close-btn')) { e.preventDefault(); handleCloseWithBackup(); } });
  ['inputNotes', 'inputNotesWeek'].forEach((id) => document.getElementById(id)?.addEventListener('input', () => { if (!state.isUpdatingFromCode) scheduleDetailSave(); }));
  const dayTitleEl = document.getElementById('inputDayTitle');
  const handleDayTitleInput = (e) => {
    if (state.isUpdatingFromCode || state.selectionMode !== 'daily' || !state.selectedDateStr) return;
    if (e?.isComposing) return;
    const val = (dayTitleEl?.value ?? '').trim();
    if (state.currentDataCache) state.currentDataCache.dayTitle = val;
    updateCellDayTitleFast(state.selectedDateStr, val);
    scheduleDetailSave();
  };
  dayTitleEl?.addEventListener('input', handleDayTitleInput);
  dayTitleEl?.addEventListener('compositionend', handleDayTitleInput);
  on('detail:schedule-save', () => scheduleDetailSave());
  on('ui:section-expanded', ({ id }) => setUiSectionState(id, false));
  on('data:mutated', (p) => {
    if (p?.source === 'learnings') {
      if (state.selectionMode === 'daily' && state.selectedDateStr && (!p?.dates || p.dates.includes(state.selectedDateStr))) {
        syncCacheLearningsForDate(state.selectedDateStr, getData(state.selectedDateStr)?.learnings);
      }
      return;
    }
    if (p?.source === 'storage' || p?.source === 'wtb' || p?.source === 'save-current' || p?.source === 'note-only') return;
    if (state.selectionMode === 'daily' && state.selectedDateStr && (!p?.dates || p.dates.includes(state.selectedDateStr))) {
      updateDetailPanel(getData(state.selectedDateStr) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] }, state.selectedDateStr);
    }
  });
}

// ============================================================================
// CALENDAR VIEW & MAGNIFIER
// ============================================================================
let isMagnifierOn = false, magnifierX = 0, magnifierY = 0, isDraggingMagnifier = false, dragStartX = 0, dragStartY = 0, startLensX = 0, startLensY = 0;

function clearAllSelections() { clearTaskSelections(); clearLearningSelections(); state.selectedEisenIds.clear(); state.selectedEisenSourceIds.clear(); }

function buildCellHTML(ds, day, monthData, todayStr, learningDueMap, eisenCountsMap) {
  const isToday = ds === todayStr, isSelected = state.selectionMode === 'daily' && ds === state.selectedDateStr;
  const data = monthData[ds] || { tasks: [], notes: '', dayTitle: '', textCalendar: [] }, stats = getTaskStats(data);
  const textMode = state.viewMode === 'people-text', panMode = state.viewMode === 'panchanga';
  const classes = ['calendar-cell']; if (textMode) classes.push('text-calendar-cell'); if (isToday) classes.push('today'); if (isSelected) classes.push('selected');
  if (panMode) {
    const p = lazyApi?.getPanchangaForDate?.(ds);
    classes.push('panchanga-cell');
    const taskHTML = p ? `<div class="panchanga-cell-content"><div class="panchanga-tithi-title" title="${escapeHtml(p.tithi.name)}">${escapeHtml(p.tithi.shortName)}</div><div class="panchanga-nakshatra-sub" title="Nakshatra: ${escapeHtml(p.nakshatra.name)}">${escapeHtml(p.nakshatra.name)}</div>${p.festival ? `<div class="panchanga-festival-badge" title="${escapeHtml(p.festival)}">${escapeHtml(p.festival)}</div>` : ''}<div class="panchanga-rahu-preview" title="Rahu Kalam: ${escapeHtml(p.rahuKalam.str)}">&#128308; ${escapeHtml(p.rahuKalam.short)}</div></div>` : '';
    return { classes, inner: `<span class="cell-date">${day}</span>${taskHTML}`, style: p?.moon?.shadingStyle || '' };
  }
  const dayFus = getPjFollowUpsForDate(ds);
  const incompleteCnt = (data.tasks || []).filter((t) => t.status !== 'done').length;
  const fuBadgeHTML = dayFus.length > 0 ? `<div class="cell-followup-badge ${ds < todayStr ? 'overdue' : ''}"${(!textMode && (stats.total > 0 || incompleteCnt > 0)) ? ' style="right:22px;"' : ''} data-pid="${escapeHtml(dayFus[0]?.personId || '')}" title="${dayFus.length} follow-up(s) due: ${escapeHtml(dayFus.map((f) => f.name).join(', '))}">&#9200;${dayFus.length > 1 ? ` ${dayFus.length}` : ''}</div>` : '';
  let taskHTML = '', titleHTML = '', ti = '', li = '';
  if (textMode) {
    const texts = (data.textCalendar || []).map((x) => String(x || '').trim()).filter(Boolean), pjDay = getPjDayData(ds);
    const pjHtml = pjDay?.encounters?.length ? buildCellPeopleHTML(pjDay.encounters) : '', fuHtml = dayFus.length ? buildCellFollowUpHTML(dayFus) : '';
    if (texts.length || pjHtml || fuHtml) taskHTML = `<div class="text-calendar-cell-list">${texts.slice(0, 2).map((x) => `<div class="text-calendar-cell-item">${escapeHtml(x)}</div>`).join('')}${texts.length > 2 ? `<div class="text-calendar-cell-more">+ ${texts.length - 2} more</div>` : ''}${pjHtml}${fuHtml}</div>`;
  } else {
    if (data.dayTitle?.trim()) titleHTML = `<div class="cell-day-title" title="${escapeHtml(data.dayTitle)}">${escapeHtml(data.dayTitle)}</div>`;
    if (stats.total > 0) {
      classes.push(stats.done === stats.total ? 'all-done' : (ds < todayStr ? 'overdue' : 'some-pending'));
      const sc = stats.done === stats.total ? 'done' : (ds < todayStr ? 'overdue' : 'pending');
      taskHTML = `<div class="cell-task-count ${sc}"><span class="cell-count-pc">${stats.done}/${stats.total}</span><span class="cell-count-mobile">${stats.pending > 0 ? stats.pending : ''}</span></div><div class="cell-progress-bar"><div class="cell-progress-fill" style="width:${(stats.done / stats.total) * 100}%"></div></div>`;
    }
    if (incompleteCnt > 0) ti = `<div class="cell-task-indicator" title="${incompleteCnt} Tasks">${incompleteCnt}</div>`;
  }
  const totL = learningDueMap?.[ds] ?? 0;
  if (!textMode && totL > 0) li = `<div class="cell-learning-indicator" title="${totL} Learnings">${totL}</div>`;
  const counts = eisenCountsMap?.[ds];
  const mg = (!textMode && counts) ? `<div class="cell-eisen-mini"><div class="cell-eisen-mini-cell q-do_now">${counts[0] || ''}</div><div class="cell-eisen-mini-cell q-do_later">${counts[1] || ''}</div><div class="cell-eisen-mini-cell q-delegate">${counts[2] || ''}</div><div class="cell-eisen-mini-cell q-delete">${counts[3] || ''}</div></div>` : '';
  return { classes, inner: `${titleHTML}<span class="cell-date">${day}</span>${taskHTML}${ti}${li}${mg}${fuBadgeHTML}`, style: '' };
}

function renderWeekColumn(md) {
  const weekCells = document.getElementById('weekCells'); if (!weekCells) return;
  weekCells.innerHTML = computeWeeksForMonth(state.currentYear, state.currentMonth).map((w) => {
    const days = w.dates || [], classes = ['week-cell'];
    if (state.selectionMode === 'weekly' && state.selectedWeekId === w.id) classes.push('selected');
    const wd = getWeekData(w.id); let dt = 0, dd = 0;
    days.forEach((ds) => { if (md[ds]) { const s = getTaskStats(md[ds]); dt += s.total; dd += s.done; } });
    const ws = getTaskStats(wd), ct = dt + ws.total, cd = dd + ws.done;
    let th = '';
    if (ct > 0) { classes.push(cd === ct ? 'all-done' : 'some-pending'); const rem = ct - cd; th = `<div class="cell-task-count ${cd === ct ? 'done' : 'pending'}"><span class="cell-count-pc">${cd}/${ct}</span><span class="cell-count-mobile">${rem > 0 ? rem : ''}</span></div>`; }
    const fd = parseInt(days[0].split('-')[2], 10), ld = parseInt(days[days.length - 1].split('-')[2], 10);
    return `<div class="${classes.join(' ')}" data-week="${w.id}" title="Week ${w.weekNum}"><span class="week-cell-label">W${w.weekNum}</span><span class="week-cell-range">${fd}\u2013${ld}</span>${th}</div>`;
  }).join('');
}

function renderStats(md, ld) {
  let tp = 0, tdl = 0;
  for (const ds in md) tp += getTaskStats(md[ds]).pending;
  for (const k in ld) if (typeof ld[k] === 'number') tdl += ld[k];
  const elL = document.getElementById('statDueLearnings'), elT = document.getElementById('statDueTasks');
  const cL = document.getElementById('cornerStatDueLearnings'), cT = document.getElementById('cornerStatDueTasks');
  if (elL) elL.textContent = String(tdl); if (elT) elT.textContent = String(tp);
  if (cL) cL.textContent = String(tdl); if (cT) cT.textContent = String(tp);
}

let isCalendarExpanded = appStorage.getItem(KEYS.CAL_EXPANDED) === '1';

function updateCellDayTitleFast(ds, title) {
  if (!ds) return;
  const trimmed = String(title || '').trim();
  const cell = document.querySelector(`#calendarGrid [data-date="${ds}"]`);
  if (cell && state.viewMode === 'main') {
    let elT = cell.querySelector('.cell-day-title');
    if (trimmed) {
      if (!elT) { elT = document.createElement('div'); elT.className = 'cell-day-title'; cell.prepend(elT); }
      elT.textContent = trimmed;
      elT.title = trimmed;
    } else if (elT) elT.remove();
  }
  const cBtn = document.querySelector(`#cornerCalGrid [data-date="${ds}"]`);
  if (cBtn) {
    const s = getTaskStats(getData(ds));
    const parts = [getShortDate(ds)];
    if (trimmed) parts.push(trimmed);
    if (s.total > 0) parts.push(`${s.done}/${s.total} tasks`);
    cBtn.title = parts.join(' \u00b7 ');
  }
}

function renderCornerCalendar(md = getMonthData(state.currentYear, state.currentMonth), ld = null) {
  const grid = document.getElementById('cornerCalGrid'), title = document.getElementById('cornerCalTitle');
  if (!grid) return;
  if (title) title.textContent = new Date(state.currentYear, state.currentMonth - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  const dim = getDaysInMonth(state.currentYear, state.currentMonth), off = getFirstDayOffset(state.currentYear, state.currentMonth);
  const total = Math.ceil((off + dim) / 7) * 7, ts = getTodayStr();
  const lMap = ld || computeLearningDueMap(state.currentYear, state.currentMonth);
  let html = '';
  for (let i = 0; i < total; i++) {
    if (i < off || i >= off + dim) { html += '<div class="corner-day-empty"></div>'; continue; }
    const day = i - off + 1, ds = formatDateStr(state.currentYear, state.currentMonth, day);
    const data = md[ds], s = getTaskStats(data), lCnt = lMap?.[ds] || 0;
    const cls = ['corner-day-btn'];
    if (ds === ts) cls.push('today');
    if (state.selectionMode === 'daily' && ds === state.selectedDateStr) cls.push('selected');
    if (s.total > 0) cls.push(s.done === s.total ? 'all-done' : (ds < ts ? 'overdue' : 'some-pending'));
    else if (lCnt > 0) cls.push('some-pending');
    const tipParts = [getShortDate(ds)];
    if (data?.dayTitle?.trim()) tipParts.push(data.dayTitle.trim());
    if (s.total > 0) tipParts.push(`${s.done}/${s.total} tasks`);
    if (lCnt > 0) tipParts.push(`${lCnt} learning${lCnt === 1 ? '' : 's'}`);
    html += `<button type="button" class="${cls.join(' ')}" data-date="${ds}" title="${escapeHtml(tipParts.join(' \u00b7 '))}"><span>${day}</span>${(s.total > 0 || lCnt > 0) ? '<span class="corner-day-dot"></span>' : ''}</button>`;
  }
  grid.innerHTML = html;
  renderCornerWeeks(md);
}

function renderCornerWeeks(md = getMonthData(state.currentYear, state.currentMonth)) {
  const wkCol = document.getElementById('cornerWeekCol'); if (!wkCol) return;
  wkCol.innerHTML = computeWeeksForMonth(state.currentYear, state.currentMonth).map((w) => {
    let dt = 0, dd = 0;
    (w.dates || []).forEach((ds) => { if (md[ds]) { const s = getTaskStats(md[ds]); dt += s.total; dd += s.done; } });
    const ws = getTaskStats(getWeekData(w.id)), ct = dt + ws.total, cd = dd + ws.done;
    const sel = state.selectionMode === 'weekly' && state.selectedWeekId === w.id;
    return `<button type="button" class="corner-week-btn${sel ? ' selected' : ''}" data-week="${w.id}" title="Week ${w.weekNum} (${cd}/${ct} done)">W${w.weekNum}</button>`;
  }).join('');
}

function setCalendarExpanded(expand, { persist = true, skipFocus = false, skipTransition = false } = {}) {
  const stage = document.getElementById('workspaceStage'), next = !!expand;
  isCalendarExpanded = next;
  if (persist) appStorage.setItem(KEYS.CAL_EXPANDED, next ? '1' : '0');
  const applyState = () => {
    stage?.classList.toggle('is-collapsed', !next);
    document.getElementById('btnExpandCalendar')?.setAttribute('aria-expanded', String(next));
    if (!next) renderCornerCalendar();
  };
  if (!skipTransition && typeof document.startViewTransition === 'function' && stage) {
    stage.classList.add(next ? 'vt-corner-cal' : 'vt-full-cal');
    const vt = document.startViewTransition(() => {
      stage.classList.remove('vt-corner-cal', 'vt-full-cal');
      stage.classList.add(next ? 'vt-full-cal' : 'vt-corner-cal');
      applyState();
    });
    vt.finished.finally(() => {
      stage.classList.remove('vt-corner-cal', 'vt-full-cal');
      if (!skipFocus) (next ? document.getElementById('btnCollapseCalendar') : document.getElementById('btnExpandCalendar'))?.focus({ preventScroll: true });
    });
  } else {
    applyState();
    if (!skipFocus) (next ? document.getElementById('btnCollapseCalendar') : document.getElementById('btnExpandCalendar'))?.focus({ preventScroll: true });
  }
}

export function renderCalendar(opts = {}) {
  const grid = document.getElementById('calendarGrid'), titleEl = document.getElementById('calendarTitle');
  if (!grid || !titleEl) return;
  const animate = opts.animate === true, md = getMonthData(state.currentYear, state.currentMonth);
  const ld = computeLearningDueMap(state.currentYear, state.currentMonth), ec = computeEisenCountsMap(state.currentYear, state.currentMonth, md);
  const dim = getDaysInMonth(state.currentYear, state.currentMonth), off = getFirstDayOffset(state.currentYear, state.currentMonth), ts = getTodayStr(), tot = Math.ceil((off + dim) / 7) * 7;
  titleEl.textContent = new Date(state.currentYear, state.currentMonth - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  let bestDay = null, bestCount = -1;
  for (const ds in md) { const s = getTaskStats(md[ds]); if (s.total > 0 && s.done > bestCount) { bestCount = s.done; bestDay = ds; } }
  let html = '';
  for (let i = 0; i < tot; i++) {
    if (i < off || i >= off + dim) { html += '<div class="calendar-cell empty"></div>'; continue; }
    const day = i - off + 1, ds = formatDateStr(state.currentYear, state.currentMonth, day), c = buildCellHTML(ds, day, md, ts, ld, ec);
    if (ds === bestDay && bestCount > 0) c.classes.push('best-day');
    const delayStyle = animate ? `animation-delay:${Math.min(((i - off) % 7) * 26 + Math.floor((i - off) / 7) * 34, 420)}ms;` : '';
    if (animate) c.classes.push('entering');
    const styleStr = [c.style, delayStyle].filter(Boolean).join(''), tip = state.viewMode === 'panchanga' ? `${getFormattedDate(ds)} - double-click for Panchanga Details` : `${getFormattedDate(ds)} - double-click for Eisenhower Matrix`;
    html += `<div class="${c.classes.join(' ')}" data-date="${ds}" title="${escapeHtml(tip)}"${styleStr ? ` style="${styleStr}"` : ''}>${c.inner}</div>`;
  }
  grid.innerHTML = html;
  if (isMagnifierOn) syncMagnifierClone();
  renderWeekColumn(md); renderStats(md, ld); renderCornerCalendar(md, ld); renderHabitMiniCalendar();
  renderMobileActiveViews();
}

export function updateSingleCell(ds, opts = {}) {
  if (!ds) return;
  const [y, m, d] = ds.split('-').map(Number); if (y !== state.currentYear || m !== state.currentMonth) return;
  const cell = document.querySelector(`#calendarGrid [data-date="${ds}"]`); if (!cell) return;
  const md = getMonthData(y, m), ld = computeLearningDueMap(y, m), b = buildCellHTML(ds, d, md, getTodayStr(), ld, computeEisenCountsMap(y, m, md, ds));
  cell.className = b.classes.join(' '); cell.innerHTML = b.inner; cell.style.cssText = b.style || '';
  if (opts.pop) { cell.classList.remove('just-saved'); void cell.offsetWidth; cell.classList.add('just-saved'); }
  renderWeekColumn(md); renderStats(md, ld); renderCornerCalendar(md, ld);
}

export function selectDate(ds) {
  flushDebounced(); state.currentDataCache = null; state.selectionMode = 'daily'; document.body.classList.remove('weekly-mode');
  const pd = state.selectedDateStr, pw = state.selectedWeekId;
  state.selectedDateStr = ds; state.selectedWeekId = null; state.activeTaskId = null; clearAllSelections();
  updateDetailPanel(getData(ds) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] }, ds);
  if (pd) {
    document.querySelector(`#calendarGrid [data-date="${pd}"]`)?.classList.remove('selected');
    document.querySelector(`#cornerCalGrid [data-date="${pd}"]`)?.classList.remove('selected');
  }
  if (pw) {
    document.querySelector(`#weekCells [data-week="${pw}"]`)?.classList.remove('selected');
    document.querySelector(`#cornerWeekCol [data-week="${pw}"]`)?.classList.remove('selected');
  }
  const nc = document.querySelector(`#calendarGrid [data-date="${ds}"]`); if (nc) nc.classList.add('selected'); else renderCalendar();
  document.querySelector(`#cornerCalGrid [data-date="${ds}"]`)?.classList.add('selected');
  state.mobileWeekFocusDate = ds;
  renderLearningsSection(); renderHabits(); renderMobileActiveViews(); emit('date:selected', { dateStr: ds });
}

export function selectWeek(wid) {
  if (state.viewMode === 'people-text') return;
  flushDebounced(); state.currentDataCache = null; state.selectionMode = 'weekly'; document.body.classList.add('weekly-mode');
  const pd = state.selectedDateStr, pw = state.selectedWeekId;
  state.selectedWeekId = wid; state.selectedDateStr = null; state.activeTaskId = null; clearAllSelections();
  const wk = computeWeeksForMonth(state.currentYear, state.currentMonth).find((w) => w.id === wid);
  if (!state.mobileWeekFocusDate || (state.mobileWeekFocusDate !== '__week__' && !(wk?.dates || []).includes(state.mobileWeekFocusDate))) {
    state.mobileWeekFocusDate = '__week__';
  }
  updateDetailPanelWeek(getWeekData(wid) || { tasks: [], notes: '' }, wid);
  if (pd) {
    document.querySelector(`#calendarGrid [data-date="${pd}"]`)?.classList.remove('selected');
    document.querySelector(`#cornerCalGrid [data-date="${pd}"]`)?.classList.remove('selected');
  }
  if (pw) {
    document.querySelector(`#weekCells [data-week="${pw}"]`)?.classList.remove('selected');
    document.querySelector(`#cornerWeekCol [data-week="${pw}"]`)?.classList.remove('selected');
  }
  document.querySelector(`#weekCells [data-week="${wid}"]`)?.classList.add('selected');
  document.querySelector(`#cornerWeekCol [data-week="${wid}"]`)?.classList.add('selected');
  renderLearningsSection(); renderHabits(); renderMobileActiveViews(); emit('date:selected', { weekId: wid });
}

function navigateMonth(delta) {
  flushDebounced(); state.currentMonth += delta;
  if (state.currentMonth > 12) { state.currentMonth = 1; state.currentYear++; } else if (state.currentMonth < 1) { state.currentMonth = 12; state.currentYear--; }
  renderCalendar({ animate: true }); renderLearningsSection();
  if (state.selectionMode === 'weekly') { const ws = computeWeeksForMonth(state.currentYear, state.currentMonth); if (ws.length) selectWeek(ws[0].id); }
}
export function goToToday() {
  flushDebounced(); const ts = getTodayStr(), [y, m] = ts.split('-').map(Number);
  if (state.currentYear !== y || state.currentMonth !== m) { state.currentYear = y; state.currentMonth = m; renderCalendar({ animate: true }); }
  selectDate(ts);
}

function toggleMagnifier(force) {
  isMagnifierOn = typeof force === 'boolean' ? force : !isMagnifierOn;
  const lens = document.getElementById('calendarMagnifierLens'), btn = document.getElementById('btnTextMagnifier');
  if (!lens) return;
  if (isMagnifierOn) {
    lens.style.display = 'block'; btn?.classList.add('active'); btn?.setAttribute('aria-pressed', 'true');
    const r = document.getElementById('calendarGrid')?.getBoundingClientRect();
    magnifierX = r ? r.left + r.width / 2 : window.innerWidth / 2; magnifierY = r ? r.top + r.height / 2 : window.innerHeight / 2;
    syncMagnifierClone();
  } else { lens.style.display = 'none'; btn?.classList.remove('active'); btn?.setAttribute('aria-pressed', 'false'); }
}
function updateMagnifierPosition(cx, cy) {
  const lens = document.getElementById('calendarMagnifierLens'), scaler = document.getElementById('magnifierContentScaler'), pill = document.getElementById('magnifierHeaderPill'), grid = document.getElementById('calendarGrid');
  if (!lens || !grid) return;
  const r = 95, gr = grid.getBoundingClientRect();
  cx = Math.max(Math.max(r + 8, gr.left - 20), Math.min(Math.min(window.innerWidth - r - 8, gr.right + 20), cx));
  cy = Math.max(Math.max(r + 56, gr.top - 20), Math.min(Math.min(window.innerHeight - r - 8, gr.bottom + 20), cy));
  magnifierX = cx; magnifierY = cy; lens.style.left = `${cx - r}px`; lens.style.top = `${cy - r}px`;
  if (scaler) scaler.style.transform = `translate(${(r - (cx - gr.left) * 3.3).toFixed(1)}px, ${(r - (cy - gr.top) * 3.3).toFixed(1)}px) scale(3.3)`;
  if (pill) {
    let targetDate = null;
    for (const c of grid.querySelectorAll('.calendar-cell:not(.empty)')) { const rc = c.getBoundingClientRect(); if (cx >= rc.left && cx <= rc.right && cy >= rc.top && cy <= rc.bottom) { targetDate = c.getAttribute('data-date'); break; } }
    pill.textContent = targetDate ? `\ud83d\udd0d Day ${parseInt(targetDate.split('-')[2], 10)} (${(getData(targetDate)?.textCalendar || []).filter((x) => String(x || '').trim()).length} text${(getData(targetDate)?.textCalendar || []).filter((x) => String(x || '').trim()).length === 1 ? '' : 's'})` : '\ud83d\udd0d Magnifier';
  }
}
function syncMagnifierClone() {
  if (!isMagnifierOn) return;
  const grid = document.getElementById('calendarGrid'), scaler = document.getElementById('magnifierContentScaler'); if (!grid || !scaler) return;
  scaler.innerHTML = ''; const gr = grid.getBoundingClientRect(), cs = getComputedStyle(grid), clone = grid.cloneNode(true);
  clone.id = 'calendarGridClone'; clone.querySelectorAll('[id]').forEach((elNode) => elNode.removeAttribute('id'));
  Object.assign(clone.style, { width: `${gr.width}px`, height: `${gr.height}px`, minWidth: `${gr.width}px`, maxWidth: `${gr.width}px`, display: 'grid', gridTemplateColumns: cs.gridTemplateColumns, gridTemplateRows: cs.gridTemplateRows, gap: cs.gap, padding: cs.padding, margin: '0', boxSizing: 'border-box' });
  for (let i = 0; i < grid.children.length && i < clone.children.length; i++) { const r = grid.children[i].getBoundingClientRect(); Object.assign(clone.children[i].style, { width: `${r.width}px`, height: `${r.height}px`, minWidth: `${r.width}px`, minHeight: `${r.height}px`, boxSizing: 'border-box' }); }
  scaler.appendChild(clone); updateMagnifierPosition(magnifierX, magnifierY);
}

function bindDateDropContainer(container, cellSelector) {
  if (!container) return;
  container.addEventListener('dragover', (e) => {
    if (state.viewMode === 'people-text') return;
    const cell = e.target.closest(cellSelector), types = e.dataTransfer?.types;
    if (!cell || !types || (!types.includes(MIME.TASK) && !types.includes(MIME.LEARNING))) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    container.querySelectorAll(`${cellSelector}.task-drop-target`).forEach((n) => { if (n !== cell) n.classList.remove('task-drop-target'); });
    cell.classList.add('task-drop-target');
  });
  container.addEventListener('dragleave', (e) => { const c = e.target.closest(cellSelector); if (c && !c.contains(e.relatedTarget)) c.classList.remove('task-drop-target'); });
  container.addEventListener('drop', async (e) => {
    const cell = e.target.closest(cellSelector); if (!cell) return;
    container.querySelectorAll(`${cellSelector}.task-drop-target`).forEach((n) => n.classList.remove('task-drop-target'));
    const types = e.dataTransfer?.types, targetDate = cell.getAttribute('data-date'); if (!targetDate) return;
    if (types?.includes(MIME.TASK)) {
      e.preventDefault(); e.stopPropagation();
      let payload; try { payload = JSON.parse(e.dataTransfer.getData(MIME.TASK)); } catch { return; }
      const fromDate = payload?.sourceDate || (state.selectionMode === 'daily' ? state.selectedDateStr : null);
      if (!payload?.taskId || targetDate === fromDate) return;
      pushUndo(`Move task to ${getShortDate(targetDate)}`);
      if (moveTaskBetweenDates(payload.taskId, fromDate, targetDate)) { showToast(`\ud83d\udcc5 Task moved to ${getShortDate(targetDate)}`); renderCalendar(); if (state.selectedDateStr) updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr); }
    } else if (types?.includes(MIME.LEARNING)) {
      e.preventDefault(); e.stopPropagation();
      let payload; try { payload = JSON.parse(e.dataTransfer.getData(MIME.LEARNING)); } catch { return; }
      if (!payload?.learningId || targetDate === payload.sourceDate) return;
      const pk = `${payload.learningId}|${payload.sourceDate || ''}`;
      const items = (state.selectedLearningKeys.size > 0 && state.selectedLearningKeys.has(pk))
        ? Array.from(state.selectedLearningKeys).map((k) => { const i = k.lastIndexOf('|'); return i > -1 ? { id: k.slice(0, i), sourceDate: k.slice(i + 1) } : null; }).filter(Boolean)
        : [{ id: payload.learningId, sourceDate: payload.sourceDate }];
      const moved = await moveLearningsBatch(items, targetDate, { undoLabel: `Move learning${items.length > 1 ? 's' : ''} to ${getShortDate(targetDate)}` });
      if (moved) { if (state.selectedDateStr) updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr); showToast(`\ud83d\udcda ${moved} learning${moved === 1 ? '' : 's'} moved to ${getShortDate(targetDate)}`); }
    }
  });
}

function initCalendar() {
  const grid = document.getElementById('calendarGrid'), weekCells = document.getElementById('weekCells'), lens = document.getElementById('calendarMagnifierLens');
  const cGrid = document.getElementById('cornerCalGrid'), cWeekCol = document.getElementById('cornerWeekCol');
  document.getElementById('btnPrevMonth')?.addEventListener('click', () => navigateMonth(-1));
  document.getElementById('btnNextMonth')?.addEventListener('click', () => navigateMonth(1));
  document.getElementById('btnCornerPrev')?.addEventListener('click', () => navigateMonth(-1));
  document.getElementById('btnCornerNext')?.addEventListener('click', () => navigateMonth(1));
  if (grid) {
    grid.addEventListener('click', (e) => {
      const ds = e.target.closest('.calendar-cell:not(.empty)')?.getAttribute('data-date'); if (ds) selectDate(ds);
      const pid = e.target.closest('[data-pid]')?.dataset.pid; if (pid) ensureLazy().then((L) => L.openPjProfile(pid));
    });
    grid.addEventListener('dblclick', (e) => {
      if (state.viewMode === 'people-text') return;
      const ds = e.target.closest('.calendar-cell:not(.empty)')?.getAttribute('data-date'); if (!ds) return;
      ensureLazy().then((L) => state.viewMode === 'panchanga' ? L.openPanchangaModal(ds) : L.openEisenModal(ds));
    });
    grid.addEventListener('pointerdown', (e) => { if (isMagnifierOn) { const c = e.target.closest('.calendar-cell:not(.empty)'); if (c) { const r = c.getBoundingClientRect(); updateMagnifierPosition(r.left + r.width / 2, r.top + r.height / 2); } } });
    bindDateDropContainer(grid, '.calendar-cell:not(.empty)');
  }
  if (cGrid) {
    cGrid.addEventListener('click', (e) => { const ds = e.target.closest('.corner-day-btn')?.getAttribute('data-date'); if (ds) selectDate(ds); });
    cGrid.addEventListener('dblclick', (e) => { const ds = e.target.closest('.corner-day-btn')?.getAttribute('data-date'); if (ds) ensureLazy().then((L) => L.openEisenModal(ds)); });
    bindDateDropContainer(cGrid, '.corner-day-btn[data-date]');
  }
  cWeekCol?.addEventListener('click', (e) => { const wid = e.target.closest('.corner-week-btn')?.getAttribute('data-week'); if (wid) selectWeek(wid); });
  cWeekCol?.addEventListener('dblclick', (e) => { const wid = e.target.closest('.corner-week-btn')?.getAttribute('data-week'); if (wid) { e.preventDefault(); e.stopPropagation(); ensureLazy().then((L) => L.openWeekTimeblocksModal(wid)); } });
  document.getElementById('btnExpandCalendar')?.addEventListener('click', () => { document.documentElement.classList.add('tp-hydrated'); setCalendarExpanded(true); });
  document.getElementById('btnCollapseCalendar')?.addEventListener('click', () => { document.documentElement.classList.add('tp-hydrated'); setCalendarExpanded(false); });
  weekCells?.addEventListener('click', (e) => { const wid = e.target.closest('.week-cell')?.getAttribute('data-week'); if (wid) selectWeek(wid); });
  weekCells?.addEventListener('dblclick', (e) => { const wid = e.target.closest('.week-cell')?.getAttribute('data-week'); if (wid) { e.preventDefault(); e.stopPropagation(); ensureLazy().then((L) => L.openWeekTimeblocksModal(wid)); } });
  document.getElementById('btnTextMagnifier')?.addEventListener('click', (e) => { e.stopPropagation(); toggleMagnifier(); });
  document.getElementById('magnifierCloseBtn')?.addEventListener('click', (e) => { e.stopPropagation(); toggleMagnifier(false); });
  if (lens) {
    lens.addEventListener('pointerdown', (e) => { if (!e.target.closest('#magnifierCloseBtn')) { isDraggingMagnifier = true; dragStartX = e.clientX; dragStartY = e.clientY; startLensX = magnifierX; startLensY = magnifierY; lens.setPointerCapture(e.pointerId); e.preventDefault(); } });
    lens.addEventListener('pointermove', (e) => { if (isDraggingMagnifier) { updateMagnifierPosition(startLensX + e.clientX - dragStartX, startLensY + e.clientY - dragStartY); e.preventDefault(); } });
    const stop = (e) => { if (isDraggingMagnifier) { isDraggingMagnifier = false; try { lens.releasePointerCapture(e.pointerId); } catch {} } };
    lens.addEventListener('pointerup', stop); lens.addEventListener('pointercancel', stop);
  }
  window.addEventListener('resize', () => { if (isMagnifierOn) syncMagnifierClone(); });
  window.addEventListener('scroll', () => { if (isMagnifierOn) updateMagnifierPosition(magnifierX, magnifierY); }, { passive: true });

  on('cell:update', (p) => { if (p?.dateStr) updateSingleCell(p.dateStr, p); });
  on('week:update', (p) => {
    if (p?.weekId) { renderWeekColumn(getMonthData(state.currentYear, state.currentMonth)); if (p.pop) { const c = document.querySelector(`#weekCells [data-week="${p.weekId}"]`); if (c) { c.classList.remove('just-saved'); void c.offsetWidth; c.classList.add('just-saved'); } } }
    if (!p?.skipDetail && state.selectionMode === 'weekly' && state.selectedWeekId === p?.weekId) updateDetailPanelWeek(getWeekData(p.weekId), p.weekId);
  });
  on('calendar:render', (p) => renderCalendar(p));
  on('calendar:select-date', (p) => {
    if (!p?.dateStr) return; const [y, m] = p.dateStr.split('-').map(Number);
    if (state.currentYear !== y || state.currentMonth !== m) { state.currentYear = y; state.currentMonth = m; renderCalendar({ animate: !!p.animate }); }
    selectDate(p.dateStr);
  });
  on('calendar:select-week', (p) => { if (p?.weekId) selectWeek(p.weekId); });
  on('data:mutated', (p) => { if (p?.source === 'storage' || p?.source === 'learnings' || p?.source === 'detail' || p?.source === 'eisen') renderCalendar(); });
  on('idb:ready', () => {
    if (state.viewMode === 'main') {
      const pref = appStorage.getItem(KEYS.CAL_EXPANDED) === '1';
      if (isCalendarExpanded !== pref) setCalendarExpanded(pref, { persist: false, skipFocus: true, skipTransition: true });
    }
    renderCalendar();
    if (state.selectedDateStr && !isUserEditing()) selectDate(state.selectedDateStr);
  });
  on('sync:applied', (p) => {
    renderCalendar();
    if (!p?.skipActiveEditor) {
      if (state.selectionMode === 'daily' && state.selectedDateStr) updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr);
      else if (state.selectionMode === 'weekly' && state.selectedWeekId) updateDetailPanelWeek(getWeekData(state.selectedWeekId), state.selectedWeekId);
    }
  });
  on('undo:restored', () => {
    renderCalendar();
    if (state.selectionMode === 'daily' && state.selectedDateStr) updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr);
    else if (state.selectionMode === 'weekly' && state.selectedWeekId) updateDetailPanelWeek(getWeekData(state.selectedWeekId), state.selectedWeekId);
  });
}

// ============================================================================
// MOBILE SHELL, NAVIGATION & RESPONSIVE COMPANION VIEWS (<= 900px ONLY)
// ============================================================================
const MOBILE_TABS = ['today', 'calendar', 'tasks', 'learnings', 'more'];
const isMobileViewport = () => Boolean(globalThis.matchMedia?.('(max-width: 900px)')?.matches);

function addTaskForSpecificDate(ds, text) {
  const clean = String(text || '').trim();
  if (!clean || !ds) return false;
  pushUndo('Quick add task');
  const d = structuredClone(getData(ds) || { tasks: [], notes: '', dayTitle: '', holiday: false, attachments: [], learnings: [], habits: [] });
  d.tasks ||= [];
  const nt = { id: genUniqueId('t_'), text: clean, status: 'todo', attachments: [], votes: 0, updatedAt: Date.now() };
  d.tasks.push(nt);
  recordTaskLocation(nt.id, ds, nt.updatedAt);
  saveData(ds, d);
  if (state.selectionMode === 'daily' && state.selectedDateStr === ds) updateDetailPanel(d, ds);
  renderCalendar();
  emit('data:mutated', { source: 'tasks', dates: [ds] });
  scheduleCloudPush(200);
  showSaved();
  return true;
}

function toggleTaskStatusForDate(ds, taskId, isWeekGoal = false) {
  if (!taskId) return;
  pushUndo('Toggle status');
  const isCurrent = isWeekGoal ? (state.selectionMode === 'weekly' && state.selectedWeekId === ds)
    : (state.selectionMode === 'daily' && state.selectedDateStr === ds);
  const d = isCurrent ? getCurrentData() : structuredClone(isWeekGoal ? getWeekData(ds) : getData(ds));
  const t = d?.tasks?.find((x) => x.id === taskId);
  if (!t) return;
  t.status = t.status === 'done' ? 'todo' : 'done';
  t.updatedAt = Date.now();
  if (isCurrent) { state.currentDataCache = structuredClone(d); saveCurrentData(d); renderTaskList(d.tasks); }
  else if (isWeekGoal) { saveWeekData(ds, d); emit('week:update', { weekId: ds, pop: true }); }
  else { saveData(ds, d); emit('cell:update', { dateStr: ds, pop: true }); renderCalendar(); }
  emit('eisen:render');
  renderMobileActiveViews();
}

export function openTaskMobileMenu(taskId, optDs = null, optIsWeek = false) {
  const ds = optDs || (state.selectionMode === 'daily' ? state.selectedDateStr : state.selectedWeekId);
  const isWk = optDs ? optIsWeek : state.selectionMode === 'weekly';
  const isCur = isWk ? (state.selectionMode === 'weekly' && state.selectedWeekId === ds) : (state.selectionMode === 'daily' && state.selectedDateStr === ds);
  const data = isCur ? getCurrentData() : (isWk ? getWeekData(ds) : getData(ds));
  const tasks = data?.tasks || [], idx = tasks.findIndex((x) => x.id === taskId), t = tasks[idx];
  if (!t) return;
  const curTb = parseTaskTimeblock(t.text), title = firstLineOf(t.text) || '(untitled task)';
  const tbButtons = TIMEBLOCK_DEFS.map((def) => `<button type="button" class="m-sheet-pill${curTb === def.id ? ' active' : ''}" data-m-tb="${def.id}">${escapeHtml(def.shortLabel)}</button>`).join('');
  const deferHtml = !isWk && ds ? `<div class="m-sheet-sec-title">Reschedule / Defer</div><div class="m-sheet-grid">${[[-1, '-1d'], [1, '+1d'], [2, '+2d'], [7, '+1w'], [30, '+1m']].map(([d, l]) => `<button type="button" class="m-sheet-pill" data-m-defer="${d}">${l}</button>`).join('')}</div>` : '';
  const bodyHtml = `<div class="m-sheet-preview">${escapeHtml(title)}</div>
    <div class="m-sheet-row-btns">
      <button type="button" class="m-sheet-btn primary" data-m-act="toggle">${t.status === 'done' ? '&#9675; Mark Pending' : '&#10003; Mark Complete'}</button>
      <button type="button" class="m-sheet-btn" data-m-act="edit">&#9998; Edit Text</button>
    </div>
    <div class="m-sheet-sec-title">Priority / Votes</div>
    <div class="m-sheet-votes-row">
      <button type="button" class="m-sheet-btn" data-m-vote="-1">&#8722;</button>
      <span class="m-sheet-vote-val" id="mSheetVoteVal">Votes: ${Number(t.votes) || 0}</span>
      <button type="button" class="m-sheet-btn" data-m-vote="1">+</button>
    </div>
    <div class="m-sheet-sec-title">Time Block</div>
    <div class="m-sheet-grid m-sheet-tb-grid">${tbButtons}</div>
    ${deferHtml}
    <div class="m-sheet-sec-title">Organize</div>
    <div class="m-sheet-grid">
      <button type="button" class="m-sheet-pill" data-m-act="up"${idx <= 0 ? ' disabled' : ''}>&#9650; Move Up</button>
      <button type="button" class="m-sheet-pill" data-m-act="down"${idx >= tasks.length - 1 ? ' disabled' : ''}>&#9660; Move Down</button>
      <button type="button" class="m-sheet-pill" data-m-act="select">${state.selectedTaskIds.has(taskId) ? '&#9745; Selected' : '&#9744; Select'}</button>
      <button type="button" class="m-sheet-pill danger" data-m-act="delete">&#128465; Delete</button>
    </div>`;

  openMobileActionSheet('Task Options', bodyHtml, (bEl, closeFn) => {
    const commit = (nextData) => {
      nextData.updatedAt = Date.now();
      if (isCur) { state.currentDataCache = structuredClone(nextData); saveCurrentData(nextData); renderTaskList(nextData.tasks); }
      else if (isWk) { saveWeekData(ds, nextData); emit('week:update', { weekId: ds, pop: true }); }
      else { saveData(ds, nextData); emit('cell:update', { dateStr: ds, pop: true }); renderCalendar(); }
      emit('eisen:render'); renderMobileActiveViews();
    };
    bEl.addEventListener('click', (e) => {
      const tb = e.target.closest('[data-m-tb]');
      if (tb) {
        pushUndo('Change timeblock');
        const cloned = structuredClone(isCur ? getCurrentData() : (isWk ? getWeekData(ds) : getData(ds)));
        const it = cloned?.tasks?.find((x) => x.id === taskId); if (!it) return;
        it.text = applyTaskTimeblock(it.text, tb.dataset.mTb); it.updatedAt = Date.now();
        commit(cloned); return closeFn();
      }
      const df = e.target.closest('[data-m-defer]');
      if (df && ds && !isWk) {
        const tgt = addDaysToDateStr(ds, parseInt(df.dataset.mDefer, 10) || 1);
        pushUndo('Defer task');
        if (moveTaskBetweenDates(taskId, ds, tgt)) { renderCalendar(); if (state.selectedDateStr) updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr); renderMobileActiveViews(); showToast(`Moved to ${getShortDate(tgt)}`); }
        return closeFn();
      }
      const vt = e.target.closest('[data-m-vote]');
      if (vt) {
        const cloned = structuredClone(isCur ? getCurrentData() : (isWk ? getWeekData(ds) : getData(ds)));
        const it = cloned?.tasks?.find((x) => x.id === taskId); if (!it) return;
        it.votes = (Number(it.votes) || 0) + parseInt(vt.dataset.mVote, 10);
        it.updatedAt = Date.now();
        const vv = document.getElementById('mSheetVoteVal'); if (vv) vv.textContent = `Votes: ${it.votes}`;
        commit(cloned); return;
      }
      const act = e.target.closest('[data-m-act]')?.dataset.mAct;
      if (!act) return;
      if (act === 'toggle') { closeFn(); return toggleTaskStatusForDate(ds, taskId, isWk); }
      if (act === 'edit') {
        closeFn();
        if (!isCur && !isWk && ds) selectDate(ds);
        setMobileTab('tasks', { scrollTop: false });
        setTimeout(() => {
          const item = document.querySelector(`#taskList .task-item[data-id="${taskId}"]`);
          const wrap = item?.querySelector('.task-text-wrap'), ta = wrap?.querySelector('.task-text');
          if (wrap && ta) { setActiveTask(taskId); wrap.classList.add('editing'); autoResizeTextarea(ta); ta.focus(); item.scrollIntoView?.({ block: 'center' }); }
        }, 60);
        return;
      }
      if (act === 'select') {
        if (!isCur && !isWk && ds) selectDate(ds);
        toggleTaskSelection(taskId); closeFn(); return;
      }
      if (act === 'up' || act === 'down') {
        const cloned = structuredClone(isCur ? getCurrentData() : (isWk ? getWeekData(ds) : getData(ds)));
        const i = cloned?.tasks?.findIndex((x) => x.id === taskId) ?? -1, j = act === 'up' ? i - 1 : i + 1;
        if (i >= 0 && j >= 0 && j < cloned.tasks.length) { pushUndo('Reorder task'); [cloned.tasks[i], cloned.tasks[j]] = [cloned.tasks[j], cloned.tasks[i]]; commit(cloned); }
        return closeFn();
      }
      if (act === 'delete') {
        closeFn();
        if (isCur) return deleteTask(taskId);
        if (!isWk && ds) {
          pushUndo('Delete task'); recordDeletedTaskId(taskId);
          const cloned = structuredClone(getData(ds)); cloned.tasks = (cloned.tasks || []).filter((x) => x.id !== taskId);
          saveData(ds, cloned); pruneEisenItemGlobal('task', taskId, null); scheduleCloudPush(50); renderCalendar(); renderMobileActiveViews();
        }
      }
    });
  });
}

function renderMobileHeader() {
  const today = getTodayStr();
  const hDate = document.getElementById('mHeaderDate');
  if (hDate) {
    if (state.selectionMode === 'weekly' && state.selectedWeekId) {
      const wk = computeWeeksForMonth(state.currentYear, state.currentMonth).find((w) => w.id === state.selectedWeekId);
      hDate.textContent = `Week ${wk?.weekNum || ''}`.trim();
    } else if (state.selectedDateStr) {
      const label = state.selectedDateStr === today ? `Today \u00b7 ${getShortDate(today)}` : getShortDate(state.selectedDateStr);
      hDate.textContent = label;
    } else {
      hDate.textContent = `Today \u00b7 ${getShortDate(today)}`;
    }
  }
  const activeDs = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : today;
  const activeTasks = state.selectionMode === 'weekly' && state.selectedWeekId ? (getWeekData(state.selectedWeekId)?.tasks || []) : (getData(activeDs)?.tasks || []);
  const tPending = activeTasks.filter((t) => t.status !== 'done').length;
  const lPending = getLearningsDueForDate(activeDs).filter((l) => !l.completed && !l.cold).length;
  const tdPending = getTaskStats(getData(today)).pending;
  const tdLearn = getLearningsDueForDate(today).filter((l) => !l.completed && !l.cold).length;
  const tdFus = getPjFollowUpsForDate(today).filter((f) => f.status !== 'done').length;
  const totNotif = tdPending + tdLearn + tdFus;

  const tBadge = document.getElementById('mNavTasksBadge');
  if (tBadge) { tBadge.textContent = tPending > 99 ? '99+' : String(tPending); tBadge.hidden = tPending <= 0; }
  const lBadge = document.getElementById('mNavLearningsBadge');
  if (lBadge) { lBadge.textContent = lPending > 99 ? '99+' : String(lPending); lBadge.hidden = lPending <= 0; }
  const nBadge = document.getElementById('mNotifBadge');
  if (nBadge) { nBadge.textContent = totNotif > 99 ? '99+' : String(totNotif); nBadge.hidden = totNotif <= 0; }

  const deskDot = document.getElementById('syncStatusDot'), mDot = document.getElementById('mSyncDot');
  if (deskDot && mDot) mDot.className = `sync-status-dot m-sync-dot ${deskDot.classList.contains('disconnected') ? 'disconnected' : deskDot.classList.contains('syncing') ? 'syncing' : deskDot.classList.contains('error') ? 'error' : ''}`.trim();
}

function buildMobileTaskRowHtml(t, ds, isWeekGoal = false) {
  const txt = firstLineOf(t.text) || '(untitled task)', tb = parseTaskTimeblock(t.text);
  const tbLabel = tb !== 'unscheduled' ? (TIMEBLOCK_DEFS.find((d) => d.id === tb)?.shortLabel || `@${tb}`) : '';
  return `<div class="m-item-row${t.status === 'done' ? ' is-done' : ''}" data-m-task-id="${escapeHtml(t.id)}" data-m-ds="${escapeHtml(ds)}"${isWeekGoal ? ' data-m-wk="1"' : ''}>
    <button type="button" class="m-check-btn${t.status === 'done' ? ' checked' : ''}" data-m-toggle-task="${escapeHtml(t.id)}" aria-label="${t.status === 'done' ? 'Mark pending' : 'Mark complete'}"><span>&#10003;</span></button>
    <button type="button" class="m-item-body" data-m-open-task="${escapeHtml(t.id)}">
      <span class="m-item-title">${escapeHtml(txt)}</span>
      <span class="m-item-sub">${tbLabel ? `<span class="m-mini-pill">&#9201; ${escapeHtml(tbLabel)}</span>` : ''}${t.votes ? `<span class="m-mini-pill">&#9650; ${t.votes}</span>` : ''}${t.attachments?.length ? `<span class="m-mini-pill">&#128206; ${t.attachments.length}</span>` : ''}</span>
    </button>
    <button type="button" class="m-more-btn" data-m-task-menu="${escapeHtml(t.id)}" aria-label="Task actions">&#8942;</button>
  </div>`;
}

function renderMobileTodayView() {
  const root = document.getElementById('mobileTodayView');
  if (!root || !isMobileViewport() || state.mobileTab !== 'today') return;
  const today = getTodayStr(), td = getData(today) || { tasks: [], dayTitle: '', notes: '' };
  const tasks = sortTasksForDisplay(td.tasks || []), pendingT = tasks.filter((t) => t.status !== 'done'), doneT = tasks.filter((t) => t.status === 'done');
  const dueL = getLearningsDueForDate(today).filter((l) => !l.completed && !l.cold);
  const hs = loadHabits(), hComps = getHabitCompletions(today, hs), hDone = hs.filter((h) => hComps.includes(h.name)).length;
  const fus = getPjFollowUpsForDate(today);
  const dateLabel = new Date(`${today}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  root.innerHTML = `
    <div class="m-today-hero">
      <div class="m-hero-top">
        <div>
          <div class="m-hero-eyebrow">Today</div>
          <h1 class="m-hero-date">${escapeHtml(dateLabel)}</h1>
        </div>
        <button type="button" class="m-hero-agenda-btn" data-m-today-act="agenda">&#128197; Overview</button>
      </div>
      ${td.dayTitle?.trim() ? `<div class="m-hero-focus">&#127919; ${escapeHtml(td.dayTitle.trim())}</div>` : ''}
      <div class="m-stat-grid">
        <button type="button" class="m-stat-card" data-m-goto="tasks"><span class="m-stat-val">${doneT.length}/${tasks.length}</span><span class="m-stat-lbl">Tasks Done</span></button>
        <button type="button" class="m-stat-card" data-m-goto="learnings"><span class="m-stat-val">${dueL.length}</span><span class="m-stat-lbl">Learnings Due</span></button>
        <button type="button" class="m-stat-card" data-m-today-act="habits"><span class="m-stat-val">${hDone}/${hs.length}</span><span class="m-stat-lbl">Habits</span></button>
        <button type="button" class="m-stat-card" data-m-today-act="eisen"><span class="m-stat-val">&#129513;</span><span class="m-stat-lbl">Matrix</span></button>
      </div>
    </div>

    <form class="m-quick-add-card" id="mTodayQuickTaskForm">
      <input type="text" id="mTodayQuickTaskInput" class="m-quick-input" placeholder="Quick add a task for today (e.g. Call Alex @9)..." autocomplete="off">
      <button type="submit" class="m-quick-submit">+ Task</button>
    </form>

    <div class="m-quick-chips">
      <button type="button" class="m-action-pill primary" data-m-today-act="add-learning">+ Learning</button>
      <button type="button" class="m-action-pill" data-m-today-act="eisen">&#129513; Eisenhower</button>
      <button type="button" class="m-action-pill" data-m-today-act="pert">&#128208; PERT</button>
      <button type="button" class="m-action-pill" data-m-today-act="wtb">&#128338; Week Blocks</button>
    </div>

    <section class="m-card">
      <div class="m-card-head"><h2>&#9745; Today's Tasks (${pendingT.length} open)</h2><button type="button" class="m-link-btn" data-m-goto="tasks">All Tasks &rarr;</button></div>
      ${tasks.length ? `<div class="m-item-list">${tasks.slice(0, 8).map((t) => buildMobileTaskRowHtml(t, today)).join('')}${tasks.length > 8 ? `<button type="button" class="m-more-rows-btn" data-m-goto="tasks">View all ${tasks.length} tasks in Tasks &rarr;</button>` : ''}</div>`
        : '<div class="m-empty-inline">No tasks for today yet. Use Quick Add above to start!</div>'}
    </section>

    <section class="m-card">
      <div class="m-card-head"><h2>&#129504; Learnings Due Today (${dueL.length})</h2><button type="button" class="m-link-btn" data-m-goto="learnings">Open Learnings &rarr;</button></div>
      ${dueL.length ? `<div class="m-item-list">${dueL.slice(0, 5).map((l) => `<button type="button" class="m-item-row m-learning-row" data-m-open-learning="${escapeHtml(l.id)}" data-m-src="${escapeHtml(l._sourceDate || today)}"><span class="m-l-icon">${getTypeIcon(l.type)}</span><span class="m-item-body"><span class="m-item-title">${escapeHtml(l.title || 'Learning')}</span><span class="m-item-sub">${l.deck ? `<span class="m-mini-pill">&#128218; ${escapeHtml(l.deck)}</span>` : ''}${l.duration ? `<span class="m-mini-pill">&#9201; ${l.duration}m</span>` : ''}</span></span><span class="m-chevron">&#10095;</span></button>`).join('')}${dueL.length > 5 ? `<button type="button" class="m-more-rows-btn" data-m-goto="learnings">See all ${dueL.length} due learnings &rarr;</button>` : ''}</div>`
        : '<div class="m-empty-inline">You are caught up on due learnings for today!</div>'}
    </section>

    <section class="m-card">
      <div class="m-card-head"><h2>&#127919; Today's Habits (${hDone}/${hs.length})</h2><button type="button" class="m-link-btn" data-m-today-act="habits">Manage &rarr;</button></div>
      ${hs.length ? `<div class="m-item-list">${hs.map((h) => { const checked = hComps.includes(h.name), st = getHabitStreak(h, today, hs); return `<div class="m-item-row${checked ? ' is-done' : ''}"><button type="button" class="m-check-btn${checked ? ' checked' : ''}" data-m-toggle-habit="${escapeHtml(h.name)}" aria-label="Toggle ${escapeHtml(h.name)}"><span>&#10003;</span></button><button type="button" class="m-item-body" data-m-today-act="habits"><span class="m-item-title">${escapeHtml(h.name)}</span><span class="m-item-sub"><span class="m-mini-pill">${escapeHtml(getHabitFrequencyLabel(h.frequency, h.intervalDays))}</span><span class="m-mini-pill">&#128293; ${st}d</span></span></button></div>`; }).join('')}</div>`
        : '<div class="m-empty-inline">No habits defined yet.</div>'}
    </section>

    ${fus.length ? `<section class="m-card"><div class="m-card-head"><h2>&#9200; Follow-ups Today (${fus.length})</h2><button type="button" class="m-link-btn" data-m-today-act="people-center">CRM &rarr;</button></div><div class="m-item-list">${fus.slice(0, 4).map((f) => `<div class="m-item-row"><div class="m-item-body"><span class="m-item-title">${escapeHtml(f.name)}</span><span class="m-item-sub">${escapeHtml(f.action || 'Follow up')}</span></div></div>`).join('')}</div></section>` : ''}
  `;
}

function renderMobileCalAgenda() {
  const root = document.getElementById('mobileCalAgenda');
  if (!root || !isMobileViewport() || state.mobileTab !== 'calendar') return;
  const today = getTodayStr();
  const weeks = computeWeeksForMonth(state.currentYear, state.currentMonth);
  const weekPillsHtml = `<div class="m-cal-weeks-row" aria-label="Select Week">${weeks.map((w) => {
    const fd = parseInt(w.dates[0].slice(8), 10), ld = parseInt(w.dates.at(-1).slice(8), 10);
    const active = state.selectionMode === 'weekly' && state.selectedWeekId === w.id;
    return `<button type="button" class="m-week-chip${active ? ' active' : ''}" data-m-select-week="${w.id}">W${w.weekNum} (${fd}-${ld})</button>`;
  }).join('')}</div>`;

  let targetDs = state.selectedDateStr || today;
  let headerHtml = '', dayStripHtml = '';
  if (state.selectionMode === 'weekly' && state.selectedWeekId) {
    const wk = weeks.find((w) => w.id === state.selectedWeekId) || weeks[0];
    const wDates = wk?.dates || [];
    targetDs = (state.mobileWeekFocusDate && wDates.includes(state.mobileWeekFocusDate))
      ? state.mobileWeekFocusDate
      : (wDates.includes(today) ? today : (wDates[0] || today));
    dayStripHtml = `<div class="m-cal-day-strip">${wDates.map((ds) => {
      const dt = new Date(`${ds}T12:00:00`), st = getTaskStats(getData(ds));
      return `<button type="button" class="m-cal-day-pill${ds === targetDs ? ' active' : ''}${ds === today ? ' is-today' : ''}" data-m-pick-cal-day="${ds}"><span>${dt.toLocaleDateString('en-US', { weekday: 'short' })}</span><strong>${dt.getDate()}</strong>${st.total ? `<small>${st.done}/${st.total}</small>` : ''}</button>`;
    }).join('')}</div>`;
    headerHtml = `<div class="m-agenda-head"><div><div class="m-agenda-eyebrow">Weekly Mode &middot; Week ${wk?.weekNum || 1}</div><h2 class="m-agenda-title">${escapeHtml(getFormattedDate(targetDs))}</h2></div><div class="m-agenda-nav-btns"><button type="button" class="m-pill-btn" data-m-cal-act="wtb">&#128338; Blocks</button><button type="button" class="m-pill-btn primary" data-m-cal-act="open-tasks">Open Tasks &rarr;</button></div></div>`;
  } else {
    const dPrev = addDaysToDateStr(targetDs, -1), dNext = addDaysToDateStr(targetDs, 1);
    const td = getData(targetDs) || {};
    headerHtml = `<div class="m-agenda-head"><div><div class="m-agenda-eyebrow">${targetDs === today ? 'Selected Date \u00b7 Today' : 'Selected Date'}${td.dayTitle?.trim() ? ` \u00b7 ${escapeHtml(td.dayTitle.trim())}` : ''}</div><h2 class="m-agenda-title">${escapeHtml(getFormattedDate(targetDs))}</h2></div><div class="m-agenda-nav-btns"><button type="button" class="m-step-btn" data-m-jump-date="${dPrev}" aria-label="Previous day">&#10094;</button><button type="button" class="m-step-btn" data-m-jump-date="${dNext}" aria-label="Next day">&#10095;</button></div></div>`;
  }

  const dData = getData(targetDs) || { tasks: [], notes: '', dayTitle: '' };
  const allT = sortTasksForDisplay(dData.tasks || []), pendingT = allT.filter((t) => t.status !== 'done'), doneT = allT.filter((t) => t.status === 'done');
  const dueL = getLearningsDueForDate(targetDs).filter((l) => !l.completed && !l.cold);
  const hs = loadHabits(), hComps = getHabitCompletions(targetDs, hs), hDone = hs.filter((h) => hComps.includes(h.name)).length;
  const fus = getPjFollowUpsForDate(targetDs), encs = getPjDayData(targetDs)?.encounters || [];
  const pInfo = state.viewMode === 'panchanga' ? lazyApi?.getPanchangaForDate?.(targetDs) : null;

  root.innerHTML = `${weekPillsHtml}
    <div class="m-agenda-card">
      ${headerHtml}
      ${dayStripHtml}
      <div class="m-quick-chips" style="margin-bottom:10px;">
        <button type="button" class="m-action-pill primary" data-m-cal-act="open-tasks" data-ds="${targetDs}">&#9745; Open Tasks</button>
        <button type="button" class="m-action-pill" data-m-cal-act="eisen" data-ds="${targetDs}">&#129513; Matrix</button>
        ${state.viewMode === 'panchanga' ? `<button type="button" class="m-action-pill" data-m-cal-act="panchanga" data-ds="${targetDs}">&#128334; Panchanga</button>` : ''}
        ${state.viewMode === 'people-text' ? `<button type="button" class="m-action-pill" data-m-cal-act="log-person" data-ds="${targetDs}">+ Log Person</button>` : ''}
      </div>
      ${pInfo ? `<div class="m-pan-strip"><span><strong>${escapeHtml(pInfo.tithi.name)}</strong> &middot; ${escapeHtml(pInfo.nakshatra.name)}</span><span>&#128308; ${escapeHtml(pInfo.rahuKalam.short)}</span></div>` : ''}
      <form class="m-quick-add-card" id="mCalQuickTaskForm" data-ds="${targetDs}">
        <input type="text" id="mCalQuickTaskInput" class="m-quick-input" placeholder="Add task to ${escapeHtml(getShortDate(targetDs))}..." autocomplete="off">
        <button type="submit" class="m-quick-submit">+ Add</button>
      </form>
      <div class="m-agenda-sec-title">Pending Tasks (${pendingT.length})</div>
      ${pendingT.length ? `<div class="m-item-list">${pendingT.map((t) => buildMobileTaskRowHtml(t, targetDs)).join('')}</div>` : '<div class="m-empty-inline">No pending tasks for this date.</div>'}
      ${doneT.length ? `<details class="m-done-details"><summary>Completed Tasks (${doneT.length})</summary><div class="m-item-list">${doneT.map((t) => buildMobileTaskRowHtml(t, targetDs)).join('')}</div></details>` : ''}
      <div class="m-agenda-sec-title">Learnings (${dueL.length})</div>
      ${dueL.length ? `<div class="m-item-list">${dueL.map((l) => `<button type="button" class="m-item-row" data-m-open-learning="${escapeHtml(l.id)}" data-m-src="${escapeHtml(l._sourceDate || targetDs)}"><span class="m-l-icon">${getTypeIcon(l.type)}</span><span class="m-item-body"><span class="m-item-title">${escapeHtml(l.title || 'Learning')}</span></span><span class="m-chevron">&#10095;</span></button>`).join('')}</div>` : '<div class="m-empty-inline">No learnings due on this date.</div>'}
      <div class="m-agenda-sec-title">Habits (${hDone}/${hs.length})</div>
      ${hs.length ? `<div class="m-habit-pills">${hs.map((h) => { const c = hComps.includes(h.name); return `<button type="button" class="m-habit-pill${c ? ' checked' : ''}" data-m-cal-habit="${escapeHtml(h.name)}" data-ds="${targetDs}">${c ? '&#10003;' : '&#9675;'} ${escapeHtml(h.name)}</button>`; }).join('')}</div>` : '<div class="m-empty-inline">No habits tracked.</div>'}
      ${(fus.length || encs.length) ? `<div class="m-agenda-sec-title">People (${encs.length} met &middot; ${fus.length} follow-up)</div><div class="m-item-list">${encs.map((en) => `<div class="m-item-row"><div class="m-item-body"><span class="m-item-title">&#128100; ${escapeHtml(en.name || 'Contact')}</span>${en.summary ? `<span class="m-item-sub">${escapeHtml(en.summary)}</span>` : ''}</div></div>`).join('')}${fus.map((f) => `<div class="m-item-row"><div class="m-item-body"><span class="m-item-title">&#9200; ${escapeHtml(f.name)}</span><span class="m-item-sub">${escapeHtml(f.action || 'Follow-up')}</span></div></div>`).join('')}</div>` : ''}
      ${dData.notes?.trim() ? `<div class="m-agenda-sec-title">Notes</div><div class="m-notes-preview">${escapeHtml(dData.notes)}</div>` : ''}
    </div>`;
}

function renderMobileWeekStrip() {
  const host = document.getElementById('mobileWeekStrip'), detail = document.getElementById('detailPanel');
  if (!host || !detail) return;
  if (!isMobileViewport() || state.selectionMode !== 'weekly' || !state.selectedWeekId) {
    host.innerHTML = ''; delete detail.dataset.mobileWkFocus; return;
  }
  const ws = computeWeeksForMonth(state.currentYear, state.currentMonth), idx = ws.findIndex((w) => w.id === state.selectedWeekId);
  const wk = ws[idx] || ws[0]; if (!wk) return;
  const focus = state.mobileWeekFocusDate || '__week__';
  detail.dataset.mobileWkFocus = focus;
  const today = getTodayStr();
  const prevWk = idx > 0 ? ws[idx - 1].id : null, nextWk = idx < ws.length - 1 ? ws[idx + 1].id : null;
  const chipsHtml = `<button type="button" class="m-wk-day-pill${focus === '__week__' ? ' active' : ''}" data-m-wk-focus="__week__"><span>Goals</span><strong>W${wk.weekNum}</strong></button>` +
    wk.dates.map((ds) => {
      const dt = new Date(`${ds}T12:00:00`), st = getTaskStats(getData(ds));
      return `<button type="button" class="m-wk-day-pill${focus === ds ? ' active' : ''}${ds === today ? ' is-today' : ''}" data-m-wk-focus="${ds}"><span>${dt.toLocaleDateString('en-US', { weekday: 'short' })}</span><strong>${dt.getDate()}</strong>${st.total ? `<small>${st.done}/${st.total}</small>` : ''}</button>`;
    }).join('');

  let dayBodyHtml = '';
  if (focus !== '__week__') {
    const fd = getData(focus) || { tasks: [] }, tasks = sortTasksForDisplay(fd.tasks || []);
    dayBodyHtml = `<div class="m-wk-day-panel">
      <div class="m-wk-day-head">
        <div><strong>${escapeHtml(getFormattedDate(focus))}</strong>${fd.dayTitle?.trim() ? `<div class="m-wk-day-sub">${escapeHtml(fd.dayTitle.trim())}</div>` : ''}</div>
        <button type="button" class="m-pill-btn primary" data-m-wk-open-day="${focus}">Full Day &rarr;</button>
      </div>
      <form class="m-quick-add-card" id="mWkDayQuickForm" data-ds="${focus}">
        <input type="text" id="mWkDayQuickInput" class="m-quick-input" placeholder="Add task to ${escapeHtml(getShortDate(focus))}..." autocomplete="off">
        <button type="submit" class="m-quick-submit">+ Add</button>
      </form>
      <div class="m-item-list">${tasks.length ? tasks.map((t) => buildMobileTaskRowHtml(t, focus)).join('') : '<div class="m-empty-inline">No tasks scheduled on this day yet.</div>'}</div>
    </div>`;
  }

  host.innerHTML = `<div class="m-wk-topbar">
    <div class="m-wk-nav">
      <button type="button" class="m-step-btn" data-m-wk-step="prev"${!prevWk ? ' disabled' : ''} aria-label="Previous week">&#10094;</button>
      <span class="m-wk-title">Week ${wk.weekNum}</span>
      <button type="button" class="m-step-btn" data-m-wk-step="next"${!nextWk ? ' disabled' : ''} aria-label="Next week">&#10095;</button>
    </div>
    <div class="m-wk-actions">
      <button type="button" class="m-pill-btn" data-m-wk-act="wtb">&#128338; Time Blocks</button>
      <button type="button" class="m-pill-btn" data-m-wk-act="daily">Today</button>
    </div>
  </div>
  <div class="m-wk-pills-scroll">${chipsHtml}</div>
  ${dayBodyHtml}`;
}

function renderMobileMoreView() {
  const root = document.getElementById('mobileMoreView');
  if (!root || !isMobileViewport() || state.mobileTab !== 'more' || state.mobileSubview) return;
  const theme = document.documentElement.getAttribute('data-theme') || 'light';
  const targetDs = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr();
  const tile = (act, icon, title, sub, cls = '') => `<button type="button" class="m-more-tile${cls ? ` ${cls}` : ''}" data-m-more="${act}"><span class="m-more-ico">${icon}</span><span class="m-more-txt"><strong>${title}</strong><small>${sub}</small></span></button>`;

  root.innerHTML = `
    <div class="m-more-group">
      <h2 class="m-more-heading">Productivity Modules</h2>
      <div class="m-more-grid">
        ${tile('eisen', '&#129513;', 'Eisenhower Matrix', `Priority matrix for ${getShortDate(targetDs)}`)}
        ${tile('wtb', '&#128338;', 'Week Time Blocks', '7-day time block planner')}
        ${tile('pert', '&#128208;', 'PERT Network', 'Activity table & AoA graph')}
        ${tile('habits', '&#127919;', 'Habits & Routines', 'Streaks, pathways & frequencies')}
        ${tile('destinations', '&#129517;', 'Destination Time', 'Live ETA & destination clocks')}
        ${tile('agenda', '&#128197;', "Today's Agenda", 'Complete daily cockpit')}
      </div>
    </div>
    <div class="m-more-group">
      <h2 class="m-more-heading">Calendar Modes &amp; Inner Circles</h2>
      <div class="m-more-grid">
        ${tile('mode-main', '&#128467;', 'Main Calendar', 'Tasks & learnings view', state.viewMode === 'main' ? 'active' : '')}
        ${tile('mode-panchanga', '&#128334;', 'Vedic Panchanga', 'Tithi, Nakshatra & Muhurta', state.viewMode === 'panchanga' ? 'active' : '')}
        ${tile('panchanga-modal', '&#9775;', 'Muhurta Dial', `24h Panchanga (${getShortDate(targetDs)})`)}
        ${tile('mode-people', '&#128101;', 'People & Text', 'Daily encounters & text entries', state.viewMode === 'people-text' ? 'active' : '')}
        ${tile('mode-ic', '&#11093;', 'Inner Circles', 'Mind Maps, Keep Boxes & Circles', state.viewMode === 'inner-circles' ? 'active' : '')}
      </div>
    </div>
    <div class="m-more-group">
      <h2 class="m-more-heading">People Directory &amp; CRM</h2>
      <div class="m-more-grid">
        ${tile('pj-dir', '&#128101;', 'People Directory', 'All contacts & timelines')}
        ${tile('pj-center', '&#9829;', 'Relationship Center', 'Analytics, follow-ups & birthdays')}
        ${tile('pj-search', '&#128269;', 'Search Journal', 'Search people, places & notes')}
        ${tile('pj-contact', '+', 'Add Contact', 'Create new saved contact')}
        ${tile('pj-encounter', '&#128221;', 'Log Interaction', 'Record meeting or note')}
      </div>
    </div>
    <div class="m-more-group">
      <h2 class="m-more-heading">Sync, Backup &amp; Appearance</h2>
      <div class="m-more-grid">
        ${tile('cloud-sync', '&#9729;', 'Cloud Sync', 'Supabase realtime sync')}
        ${tile('time-machine', '&#9203;', 'Time Machine', 'Rolling 7-day snapshots')}
        ${tile('export-json', '&#11015;', 'Export JSON', 'Tasks & entries backup')}
        ${tile('export-full', '&#128230;', 'Full Archive', 'Export all synced records')}
        ${tile('export-pdf', '&#128196;', 'Export PDF', 'Printable visual snapshot')}
        ${tile('import-json', '&#11014;', 'Import JSON', 'Restore from backup file')}
        ${tile('cycle-theme', '&#127912;', `Theme: ${theme.toUpperCase()}`, 'Tap to switch Light / Dark / OLED')}
        ${tile('account', '&#128274;', 'Screen Lock', 'Device passcode settings')}
      </div>
    </div>`;
}

function renderMobileHabitSectionIfHidden() {
  if (state.mobileTab === 'more' && state.mobileSubview === 'habits') renderHabits();
}
function renderMobileTodayIfActive() {
  if (isMobileViewport() && state.mobileTab === 'today') renderMobileTodayView();
}
function renderMobileCalAgendaIfActive() {
  if (isMobileViewport() && state.mobileTab === 'calendar') renderMobileCalAgenda();
}
function renderMobileActiveViews() {
  renderMobileHeader();
  if (!isMobileViewport()) return;
  if (state.mobileTab === 'today') renderMobileTodayView();
  else if (state.mobileTab === 'calendar') renderMobileCalAgenda();
  else if (state.mobileTab === 'tasks') renderMobileWeekStrip();
  else if (state.mobileTab === 'more' && !state.mobileSubview) renderMobileMoreView();
  renderMobileHabitSectionIfHidden();
}

export function setMobileTab(tab, opts = {}) {
  const next = MOBILE_TABS.includes(tab) ? tab : 'today';
  if (state.viewMode === 'inner-circles' && opts.keepInnerCircles !== true) {
    switchViewMode('main', { skipRender: false });
  }
  state.mobileTab = next;
  state.mobileSubview = opts.subview || '';
  try { localStorage.setItem(KEYS.MOBILE_TAB, next); } catch {}
  document.body.dataset.mobileTab = next;
  document.body.dataset.mobileSubview = state.mobileSubview || '';
  document.querySelectorAll('#mobileBottomNav [data-mobile-tab]').forEach((b) => {
    const active = b.dataset.mobileTab === next;
    b.classList.toggle('active', active);
    if (active) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  const subBar = document.getElementById('mobileSubviewBar');
  if (subBar) subBar.hidden = !(next === 'more' && state.mobileSubview);
  renderMobileActiveViews();
  if (opts.scrollTop !== false && isMobileViewport()) window.scrollTo?.({ top: 0, behavior: 'auto' });
}

function openMobileSubview(subview, title) {
  setMobileTab('more', { subview });
  const tEl = document.getElementById('mSubviewTitle');
  if (tEl) tEl.textContent = title || 'Module';
  if (subview === 'pert') { ensureLazy(); document.getElementById('pertSection')?.classList.remove('collapsed'); }
  else if (subview === 'destinations') { document.getElementById('destinationTimeSection')?.classList.remove('collapsed'); }
  else if (subview === 'habits') { document.getElementById('habitsCollapsibleSection')?.classList.remove('collapsed'); renderHabits(); }
}

function initMobileUI() {
  setMobileTab(state.mobileTab || 'today', { scrollTop: false, keepInnerCircles: true });

  document.getElementById('mobileBottomNav')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-mobile-tab]');
    if (btn) setMobileTab(btn.dataset.mobileTab);
  });

  document.getElementById('mHeaderTodayBtn')?.addEventListener('click', () => { goToToday(); setMobileTab('today'); });
  document.getElementById('mBtnTheme')?.addEventListener('click', () => document.getElementById('btnTheme')?.click());
  document.getElementById('mBtnAgenda')?.addEventListener('click', () => ensureLazy().then((L) => L.openTodayAgendaModal()));
  document.getElementById('mBtnSearch')?.addEventListener('click', () => {
    if (state.viewMode === 'people-text') return ensureLazy().then((L) => L.openPjSearch());
    setMobileTab('learnings');
    setTimeout(() => document.getElementById('learningsSearchInput')?.focus(), 60);
  });

  const actBtn = document.getElementById('mBtnActionsMenu'), actPop = document.getElementById('mobileActionsPopover');
  const setPopOpen = (open) => {
    if (!actPop || !actBtn) return;
    actPop.hidden = !open;
    actBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  actBtn?.addEventListener('click', (e) => { e.stopPropagation(); setPopOpen(actPop?.hidden !== false); });
  actPop?.addEventListener('click', (e) => {
    if (e.target.closest('[data-m-close-pop]')) setPopOpen(false);
    else if (e.target.closest('#mPopEisenBtn')) { setPopOpen(false); const ds = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr(); ensureLazy().then((L) => L.openEisenModal(ds)); }
    else if (e.target.closest('#mPopWtbBtn')) { setPopOpen(false); ensureLazy().then((L) => L.openWeekTimeblocksModal(state.selectedWeekId)); }
    else if (e.target.closest('#mPopTimeMachineBtn')) { setPopOpen(false); ensureLazy().then((L) => L.openTimeMachineModal()); }
    else if (e.target.closest('#mPopExportFullBtn')) { setPopOpen(false); exportJSON(true); }
  });
  document.addEventListener('click', (e) => { if (actPop && !actPop.hidden && !e.target.closest('#mBtnActionsMenu,#mobileActionsPopover')) setPopOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && actPop && !actPop.hidden) setPopOpen(false); });

  document.getElementById('btnIcBackToPlanner')?.addEventListener('click', () => switchViewMode('main'));
  document.getElementById('mBtnBackToMore')?.addEventListener('click', () => setMobileTab('more'));

  document.getElementById('mobileActionSheetClose')?.addEventListener('click', () => ModalStack.close('mobileActionSheetOverlay'));
  document.getElementById('mobileActionSheetOverlay')?.addEventListener('click', (e) => { if (e.target.id === 'mobileActionSheetOverlay') ModalStack.close('mobileActionSheetOverlay'); });

  const filtBtn = document.getElementById('btnMobileLearningsFilters'), lSec = document.getElementById('learningsSection');
  filtBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = lSec?.classList.toggle('is-filters-open');
    filtBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  // Today View delegation
  const mToday = document.getElementById('mobileTodayView');
  mToday?.addEventListener('submit', (e) => {
    if (e.target.id === 'mTodayQuickTaskForm') {
      e.preventDefault();
      const inp = document.getElementById('mTodayQuickTaskInput'), val = inp?.value || '';
      if (addTaskForSpecificDate(getTodayStr(), val) && inp) inp.value = '';
    }
  });
  mToday?.addEventListener('click', (e) => {
    const gt = e.target.closest('[data-m-goto]');
    if (gt) { const t = gt.dataset.mGoto; if (t === 'tasks') selectDate(getTodayStr()); return setMobileTab(t); }
    const act = e.target.closest('[data-m-today-act]')?.dataset.mTodayAct;
    if (act === 'add-learning') return openLearningFormModal(false);
    if (act === 'agenda') return ensureLazy().then((L) => L.openTodayAgendaModal());
    if (act === 'eisen') return ensureLazy().then((L) => L.openEisenModal(getTodayStr()));
    if (act === 'wtb') return ensureLazy().then((L) => L.openWeekTimeblocksModal());
    if (act === 'pert') return openMobileSubview('pert', 'PERT Network');
    if (act === 'habits') return openMobileSubview('habits', 'Habits & Routines');
    if (act === 'people-center') return ensureLazy().then((L) => L.openPjCenter('followups'));
    const togT = e.target.closest('[data-m-toggle-task]');
    if (togT) return toggleTaskStatusForDate(togT.closest('[data-m-ds]')?.dataset.mDs || getTodayStr(), togT.dataset.mToggleTask);
    const mn = e.target.closest('[data-m-task-menu]');
    if (mn) return openTaskMobileMenu(mn.dataset.mTaskMenu, mn.closest('[data-m-ds]')?.dataset.mDs || getTodayStr());
    const opT = e.target.closest('[data-m-open-task]');
    if (opT) { const ds = opT.closest('[data-m-ds]')?.dataset.mDs || getTodayStr(); selectDate(ds); setMobileTab('tasks'); return; }
    const opL = e.target.closest('[data-m-open-learning]');
    if (opL) return openLearningModal(opL.dataset.mOpenLearning, opL.dataset.mSrc);
    const togH = e.target.closest('[data-m-toggle-habit]');
    if (togH) {
      const today = getTodayStr(), hn = togH.dataset.mToggleHabit;
      setHabitCompletion(today, hn, !togH.classList.contains('checked'));
      renderHabits(); renderMobileTodayView(); showSaved();
    }
  });

  // Below-Calendar Agenda delegation
  const mCal = document.getElementById('mobileCalAgenda');
  mCal?.addEventListener('submit', (e) => {
    if (e.target.id === 'mCalQuickTaskForm') {
      e.preventDefault();
      const ds = e.target.dataset.ds || state.selectedDateStr || getTodayStr(), inp = document.getElementById('mCalQuickTaskInput');
      if (addTaskForSpecificDate(ds, inp?.value || '') && inp) inp.value = '';
    }
  });
  mCal?.addEventListener('click', (e) => {
    const wkBtn = e.target.closest('[data-m-select-week]');
    if (wkBtn) { selectWeek(wkBtn.dataset.mSelectWeek); return renderMobileCalAgenda(); }
    const pdBtn = e.target.closest('[data-m-pick-cal-day]');
    if (pdBtn) { state.mobileWeekFocusDate = pdBtn.dataset.mPickCalDay; return renderMobileCalAgenda(); }
    const jBtn = e.target.closest('[data-m-jump-date]');
    if (jBtn) { emit('calendar:select-date', { dateStr: jBtn.dataset.mJumpDate, animate: false }); return; }
    const cAct = e.target.closest('[data-m-cal-act]');
    if (cAct) {
      const ds = cAct.dataset.ds || state.selectedDateStr || getTodayStr(), act = cAct.dataset.mCalAct;
      if (act === 'open-tasks') { if (state.selectionMode === 'daily' && ds) selectDate(ds); return setMobileTab('tasks'); }
      if (act === 'eisen') return ensureLazy().then((L) => L.openEisenModal(ds));
      if (act === 'wtb') return ensureLazy().then((L) => L.openWeekTimeblocksModal(state.selectedWeekId));
      if (act === 'panchanga') return ensureLazy().then((L) => L.openPanchangaModal(ds));
      if (act === 'log-person') return ensureLazy().then((L) => L.openAddPjEncounter(ds));
    }
    const togT = e.target.closest('[data-m-toggle-task]');
    if (togT) return toggleTaskStatusForDate(togT.closest('[data-m-ds]')?.dataset.mDs, togT.dataset.mToggleTask);
    const mn = e.target.closest('[data-m-task-menu]');
    if (mn) return openTaskMobileMenu(mn.dataset.mTaskMenu, mn.closest('[data-m-ds]')?.dataset.mDs);
    const opT = e.target.closest('[data-m-open-task]');
    if (opT) { const ds = opT.closest('[data-m-ds]')?.dataset.mDs; if (ds) selectDate(ds); return setMobileTab('tasks'); }
    const opL = e.target.closest('[data-m-open-learning]');
    if (opL) return openLearningModal(opL.dataset.mOpenLearning, opL.dataset.mSrc);
    const hab = e.target.closest('[data-m-cal-habit]');
    if (hab) {
      const ds = hab.dataset.ds || getTodayStr(), hn = hab.dataset.mCalHabit;
      setHabitCompletion(ds, hn, !hab.classList.contains('checked'));
      renderHabits(); renderMobileCalAgenda(); showSaved();
    }
  });

  // Weekly Day Selector strip delegation
  const mWk = document.getElementById('mobileWeekStrip');
  mWk?.addEventListener('submit', (e) => {
    if (e.target.id === 'mWkDayQuickForm') {
      e.preventDefault();
      const ds = e.target.dataset.ds, inp = document.getElementById('mWkDayQuickInput');
      if (ds && addTaskForSpecificDate(ds, inp?.value || '') && inp) { inp.value = ''; renderMobileWeekStrip(); }
    }
  });
  mWk?.addEventListener('click', (e) => {
    const fBtn = e.target.closest('[data-m-wk-focus]');
    if (fBtn) { state.mobileWeekFocusDate = fBtn.dataset.mWkFocus; return renderMobileWeekStrip(); }
    const stBtn = e.target.closest('[data-m-wk-step]');
    if (stBtn) {
      const ws = computeWeeksForMonth(state.currentYear, state.currentMonth), i = ws.findIndex((w) => w.id === state.selectedWeekId);
      const tgt = stBtn.dataset.mWkStep === 'prev' ? ws[i - 1] : ws[i + 1];
      if (tgt) selectWeek(tgt.id); return;
    }
    const act = e.target.closest('[data-m-wk-act]')?.dataset.mWkAct;
    if (act === 'wtb') return ensureLazy().then((L) => L.openWeekTimeblocksModal(state.selectedWeekId));
    if (act === 'daily') return goToToday();
    const od = e.target.closest('[data-m-wk-open-day]');
    if (od) return selectDate(od.dataset.mWkOpenDay);
    const togT = e.target.closest('[data-m-toggle-task]');
    if (togT) { toggleTaskStatusForDate(togT.closest('[data-m-ds]')?.dataset.mDs, togT.dataset.mToggleTask); return renderMobileWeekStrip(); }
    const mn = e.target.closest('[data-m-task-menu]');
    if (mn) return openTaskMobileMenu(mn.dataset.mTaskMenu, mn.closest('[data-m-ds]')?.dataset.mDs);
    const opT = e.target.closest('[data-m-open-task]');
    if (opT) { const ds = opT.closest('[data-m-ds]')?.dataset.mDs; if (ds) selectDate(ds); }
  });

  // More Hub delegation
  document.getElementById('mobileMoreView')?.addEventListener('click', (e) => {
    const act = e.target.closest('[data-m-more]')?.dataset.mMore;
    if (!act) return;
    const ds = (state.selectionMode === 'daily' && state.selectedDateStr) ? state.selectedDateStr : getTodayStr();
    if (act === 'eisen') return ensureLazy().then((L) => L.openEisenModal(ds));
    if (act === 'wtb') return ensureLazy().then((L) => L.openWeekTimeblocksModal(state.selectedWeekId));
    if (act === 'pert') return openMobileSubview('pert', 'PERT Network');
    if (act === 'habits') return openMobileSubview('habits', 'Habits & Routines');
    if (act === 'destinations') return openMobileSubview('destinations', 'Destination Time');
    if (act === 'agenda') return ensureLazy().then((L) => L.openTodayAgendaModal());
    if (act === 'mode-main') { switchViewMode('main'); return setMobileTab('calendar'); }
    if (act === 'mode-panchanga') { switchViewMode('panchanga'); return setMobileTab('calendar'); }
    if (act === 'panchanga-modal') return ensureLazy().then((L) => L.openPanchangaModal(ds));
    if (act === 'mode-people') { switchViewMode('people-text'); return setMobileTab('calendar'); }
    if (act === 'mode-ic') return switchViewMode('inner-circles');
    if (act === 'pj-dir') return ensureLazy().then((L) => L.openPjDirectory());
    if (act === 'pj-center') return ensureLazy().then((L) => L.openPjCenter('dashboard'));
    if (act === 'pj-search') return ensureLazy().then((L) => L.openPjSearch());
    if (act === 'pj-contact') return ensureLazy().then((L) => L.openAddPjContact());
    if (act === 'pj-encounter') return ensureLazy().then((L) => L.openAddPjEncounter(ds));
    if (act === 'cloud-sync') return ensureLazy().then((L) => L.openCloudSyncModal());
    if (act === 'time-machine') return ensureLazy().then((L) => L.openTimeMachineModal());
    if (act === 'export-json') return exportJSON(false);
    if (act === 'export-full') return exportJSON(true);
    if (act === 'export-pdf') return ensureLazy().then((L) => L.exportPDF());
    if (act === 'import-json') return document.getElementById('importFileInput')?.click();
    if (act === 'cycle-theme') { document.getElementById('btnTheme')?.click(); return renderMobileMoreView(); }
    if (act === 'account') return document.getElementById('btnAuthLogout')?.click();
  });

  globalThis.matchMedia?.('(max-width: 900px)')?.addEventListener('change', (ev) => {
    if (ev.matches) renderMobileActiveViews();
  });
  ['idb:ready', 'sync:applied', 'undo:restored', 'data:mutated', 'habits:changed', 'date:selected', 'detail:updated'].forEach((ev) => {
    on(ev, () => renderMobileActiveViews());
  });
}

// ============================================================================
// THEME, VIEW MODE SWITCHER, SHORTCUTS & BOOTSTRAP
// ============================================================================
const THEME_ICONS = {
  light: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  dark: '<circle cx="12" cy="12" r="9" fill="currentColor" stroke="currentColor"/><circle cx="12" cy="12" r="3" fill="var(--bg)" stroke="none"/>',
  oled: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>'
};
const THEME_TITLES = { light: 'Switch to Dark mode', dark: 'Switch to OLED Black mode', oled: 'Switch to Light mode' };

function applyTheme(theme) {
  const t = THEMES.includes(theme) ? theme : 'light';
  document.documentElement.setAttribute('data-theme', t);
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', t === 'light' ? 'light dark' : 'dark');
  const icon = document.getElementById('themeIcon'), icIcon = document.getElementById('icThemeIcon'), mIcon = document.getElementById('mThemeIcon'), btn = document.getElementById('btnTheme'), cBtn = document.getElementById('btnCornerTheme'), icBtn = document.getElementById('btnIcTheme'), mBtn = document.getElementById('mBtnTheme');
  if (icon) icon.innerHTML = THEME_ICONS[t];
  if (icIcon) icIcon.innerHTML = THEME_ICONS[t];
  if (mIcon) mIcon.innerHTML = THEME_ICONS[t];
  if (btn) btn.title = THEME_TITLES[t];
  if (cBtn) cBtn.title = THEME_TITLES[t];
  if (icBtn) icBtn.title = THEME_TITLES[t];
  if (mBtn) mBtn.title = THEME_TITLES[t];
  lazyApi?.syncInnerCirclesTheme?.(t);
  if (isMobileViewport() && state.mobileTab === 'more' && !state.mobileSubview) renderMobileMoreView();
}

async function switchViewMode(mode, { skipRender = false } = {}) {
  const valid = ['main', 'panchanga', 'people-text', 'inner-circles'].includes(mode) ? mode : 'main';
  if (!skipRender) document.documentElement.classList.add('tp-hydrated');
  if (valid !== 'people-text') toggleMagnifier(false);
  if (valid !== 'main' && !skipRender && !lazyApi) await ensureLazy();
  state.viewMode = valid;
  state.textCalendarMode = valid === 'people-text';
  document.body.classList.toggle('panchanga-mode', valid === 'panchanga');
  document.body.classList.toggle('text-calendar-mode', valid === 'people-text');
  document.body.classList.toggle('inner-circles-mode', valid === 'inner-circles');
  const icStage = document.getElementById('innerCirclesStage');
  if (icStage) icStage.hidden = valid !== 'inner-circles';
  [['btnPanchanga', 'panchanga'], ['btnMainView', 'main'], ['btnTextCalendar', 'people-text'], ['btnInnerCircles', 'inner-circles']].forEach(([id, v]) => {
    const b = document.getElementById(id); b?.classList.toggle('active', valid === v); b?.setAttribute('aria-pressed', valid === v ? 'true' : 'false');
  });
  document.querySelectorAll('[data-switch-view]').forEach((b) => {
    const active = b.dataset.switchView === valid;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.getElementById('viewModeToggle')?.setAttribute('data-active-view', valid);
  if (valid === 'inner-circles') {
    const curTheme = document.documentElement.getAttribute('data-theme') || 'light';
    const L = await ensureLazy();
    L.mountInnerCircles?.(curTheme);
    return;
  }
  if (valid === 'panchanga' || valid === 'people-text') {
    if (!isCalendarExpanded) setCalendarExpanded(true, { persist: false, skipFocus: true, skipTransition: true });
  } else {
    const pref = appStorage.getItem(KEYS.CAL_EXPANDED) === '1';
    if (isCalendarExpanded !== pref) setCalendarExpanded(pref, { persist: false, skipFocus: true, skipTransition: true });
  }
  if (skipRender) return;
  if (state.selectionMode !== 'daily') selectDate(state.selectedDateStr || getTodayStr());
  else if (state.selectedDateStr) updateDetailPanel(getData(state.selectedDateStr), state.selectedDateStr);
  renderCalendar();
  renderMobileActiveViews();
}

function bindGlobalEvents() {
  const cycleTheme = () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'light', next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
    appStorage.setItem(KEYS.THEME, next); applyTheme(next);
  };
  document.getElementById('btnTheme')?.addEventListener('click', cycleTheme);
  document.getElementById('btnCornerTheme')?.addEventListener('click', cycleTheme);
  document.getElementById('statsHeader')?.addEventListener('click', () => {
    const bar = document.getElementById('statsBar'); if (!bar) return;
    bar.classList.toggle('collapsed'); appStorage.setItem(KEYS.STATS_COLLAPSED, bar.classList.contains('collapsed') ? '1' : '0');
  });
  const handleTodayClick = () => { goToToday(); ensureLazy().then((L) => L.openTodayAgendaModal()); };
  document.getElementById('btnToday')?.addEventListener('click', handleTodayClick);
  document.getElementById('btnCornerToday')?.addEventListener('click', handleTodayClick);
  document.getElementById('btnPanchanga')?.addEventListener('click', () => switchViewMode('panchanga'));
  document.getElementById('btnMainView')?.addEventListener('click', () => switchViewMode('main'));
  document.getElementById('btnTextCalendar')?.addEventListener('click', () => switchViewMode('people-text'));
  document.getElementById('btnInnerCircles')?.addEventListener('click', () => switchViewMode('inner-circles'));
  document.addEventListener('click', (e) => {
    const sv = e.target.closest('[data-switch-view]'); if (sv) return switchViewMode(sv.dataset.switchView);
    const px = e.target.closest('[data-proxy-click]'); if (px) return document.getElementById(px.dataset.proxyClick)?.click();
  });
  document.getElementById('btnExport')?.addEventListener('click', (e) => exportJSON(e.altKey));
  const importInp = document.getElementById('importFileInput');
  document.getElementById('btnImport')?.addEventListener('click', () => importInp?.click());
  importInp?.addEventListener('change', (e) => { if (e.target.files?.[0]) importJSON(e.target.files[0]); e.target.value = ''; });
  const btnPdf = document.getElementById('btnExportPdf');
  btnPdf?.addEventListener('click', () => ensureLazy().then((L) => L.exportPDF(btnPdf)));
  document.getElementById('btnCloudSync')?.addEventListener('click', () => ensureLazy().then((L) => L.openCloudSyncModal()));
  document.getElementById('btnSyncTimeMachine')?.addEventListener('click', () => { document.getElementById('cloudSyncModalOverlay')?.classList.remove('active', 'visible'); ensureLazy().then((L) => L.openTimeMachineModal()); });
  document.getElementById('btnTimeMachineFooterClose')?.addEventListener('click', () => lazyApi?.closeTimeMachineModal?.());
  document.getElementById('undoToastBtn')?.addEventListener('click', performUndo);

  // Lazy-wired triggers (PERT toggle & People toolbar/pills)
  document.getElementById('pertToggle')?.addEventListener('click', () => { ensureLazy().then((L) => L.togglePertSection?.()); });
  [['btnPjDirectory', 'openPjDirectory'], ['btnTopDirectory', 'openPjDirectory'], ['btnPjCenter', 'openPjCenter'], ['btnTopCenter', 'openPjCenter'],
   ['btnPjSearch', 'openPjSearch'], ['btnTopSearch', 'openPjSearch'], ['btnPjAddContact', 'openAddPjContact'], ['btnTopAddContact', 'openAddPjContact'],
   ['btnAddPjEncounter', 'openAddPjEncounter'], ['btnTopAddEncounter', 'openAddPjEncounter'], ['btnPjImportCsv', 'triggerPjCsvImport'],
   ['btnTopImportCsv', 'triggerPjCsvImport'], ['btnTopExportCsv', 'handlePjCsvExport'], ['btnTopBackup', 'triggerPjBackup'], ['btnTopRestore', 'triggerPjRestore']]
    .forEach(([id, fn]) => document.getElementById(id)?.addEventListener('click', () => { ensureLazy().then((L) => L[fn]?.()); }));

  window.addEventListener('beforeunload', flushDebounced);
  document.addEventListener('keydown', (e) => {
    const t = e.target, act = document.activeElement;
    const isEditable = (elN) => !!elN && (elN.tagName === 'INPUT' || elN.tagName === 'TEXTAREA' || elN.tagName === 'SELECT' || elN.isContentEditable || elN.closest?.('[contenteditable="true"]'));
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && state.viewMode === 'people-text') { e.preventDefault(); return ensureLazy().then((L) => L.openPjSearch()); }
    if (e.key === 'Escape') {
      if (PopManager.isOpen()) { e.preventDefault(); return PopManager.closeCurrent(); }
      if (ModalStack.top()) { e.preventDefault(); return ModalStack.closeTop(); }
      if (!isEditable(t) && anySelectionActive()) { e.preventDefault(); clearAllSelections(); lazyApi?.clearAllEisenSelections?.(); }
      return;
    }
    if (isEditable(t) || isEditable(act)) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); return performUndo(); }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) { e.preventDefault(); return performRedo(); }
    if (state.viewMode === 'inner-circles') return;
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && state.selectionMode === 'daily' && state.selectedDateStr) {
      e.preventDefault(); const next = addDaysToDateStr(state.selectedDateStr, e.key === 'ArrowLeft' ? -1 : 1), [ny, nm] = next.split('-').map(Number);
      if (ny !== state.currentYear || nm !== state.currentMonth) { state.currentYear = ny; state.currentMonth = nm; renderCalendar({ animate: true }); }
      return selectDate(next);
    }
    if (e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'p') { e.preventDefault(); ensureLazy().then((L) => L.openPjDirectory()); }
      else if (k === 'r') { e.preventDefault(); ensureLazy().then((L) => L.openPjCenter('dashboard')); }
      else if (k === 't') { e.preventDefault(); goToToday(); }
      else if (k === 'n') { e.preventDefault(); if (state.viewMode === 'people-text') ensureLazy().then((L) => L.openAddPjEncounter()); else addTask(); }
    }
  });
}

async function boot() {
  const pref = appStorage.getItem(KEYS.THEME), mq = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
  applyTheme(pref || (mq?.matches ? 'dark' : 'light'));
  mq?.addEventListener('change', (e) => { if (!appStorage.getItem(KEYS.THEME)) applyTheme(e.matches ? 'dark' : 'light'); });
  if (appStorage.getItem(KEYS.STATS_COLLAPSED) !== '0') document.getElementById('statsBar')?.classList.add('collapsed');
  if (appStorage.getItem(KEYS.PERT_COLLAPSED) !== '0') document.getElementById('pertSection')?.classList.add('collapsed');

  sanitizeEisenAllStorage();
  deduplicateAllStorage();
  migrateToNormalizedEntities();

  initTasks(); initLearnings(); initHabits(); initCalendar(); initDetailPanel(); initMobileUI();
  isCalendarExpanded = appStorage.getItem(KEYS.CAL_EXPANDED) === '1';
  setCalendarExpanded(isCalendarExpanded, { persist: false, skipFocus: true, skipTransition: true });
  const today = getTodayStr(), [y, m] = today.split('-').map(Number);
  state.currentYear = y; state.currentMonth = m; state.selectedDateStr = today;
  switchViewMode('main', { skipRender: true });
  renderCalendar({ animate: true });
  selectDate(today);
  setTimeout(() => document.documentElement.classList.add('tp-hydrated'), 450);
  bindGlobalEvents();

  const bToast = document.getElementById('breakToast'), hideBreak = () => { if (bToast) { bToast.classList.remove('visible'); bToast.classList.add('hiding'); setTimeout(() => bToast.classList.remove('hiding'), 350); } };
  document.getElementById('breakToastClose')?.addEventListener('click', hideBreak);
  setInterval(() => { if (document.visibilityState === 'visible' && bToast) { bToast.classList.add('visible'); setTimeout(hideBreak, 12000); } }, 3600000);

  await idbReadyPromise;
  deduplicateAllStorage(); sanitizeEisenAllStorage(); migrateToNormalizedEntities();
  initAuth();

  if (appStorage.getItem(KEYS.PERT_COLLAPSED) === '0') ensureLazy();
  else {
    const idle = globalThis.requestIdleCallback || ((fn) => setTimeout(fn, 150));
    idle(() => ensureLazy(), { timeout: 1200 });
  }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
