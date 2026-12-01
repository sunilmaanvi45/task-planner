/** Shared storage keys, MIME types, presets, and domain constants matching v1 verbatim. */
export const KEYS = {
  STORAGE_PREFIX: 'td_',
  WEEK_PREFIX: 'tdw_',
  EISEN_PREFIX: 'td_eisen_',
  PERT_PREFIX: 'td_pert_',
  PJ_PREFIX: 'td_pj_',
  THEME: 'td_theme',
  FILE_PREFIX: 'td_file_prefix',
  STATS_COLLAPSED: 'td_stats_collapsed',
  PERT_COLLAPSED: 'td_pert_collapsed',
  UI_SECTIONS: 'td_ui_section_states',
  HABITS_LEGACY: 'td_habits',
  HABITS_LIST: 'tp_habits_list',
  DESTINATION_TIMES: 'td_destination_times',
  BACKUP_COUNTER: 'td_backup_counter',
  LEARNING_TYPE: 'td_learning_last_type',
  DECKS: 'td_decks',
  DECK_USAGE: 'td_deck_usage',
  EISEN_TEMPLATE: 'td_eisen_template',
  EISEN_PRESETS: 'td_eisen_presets',
  CONTACTS: 'tp_contacts',
  PEOPLE_META: 'tp_people_meta',
  TASK_LOCATIONS: 'tp_task_locations',
  DELETED_TASK_IDS: 'tp_deleted_task_ids',
  NORMALIZED_FLAG: 'tp_entity_normalized_v1',
  AUTH_USERS: 'tp_auth_users_v2',
  AUTH_SESSION: 'tp_auth_active_user_v2',
  KEY_TIMESTAMPS: 'tp_key_timestamps',
  KEY_DELETED: 'tp_key_deleted',
  LAST_SNAPSHOT_DATE: 'tp_last_snapshot_date'
};

export const IDB_CONFIG = {
  KV_DB: 'TaskPlannerIndexedDB',
  KV_VERSION: 1,
  KV_STORE: 'kv',
  SNAP_DB: 'TaskPlannerSnapshots',
  SNAP_VERSION: 1,
  SNAP_STORE: 'snapshots',
  MAX_ROLLING_SNAPSHOTS: 7,
  MAX_MANUAL_SNAPSHOTS: 5
};

export const SUPABASE_CONFIG = {
  url: 'https://sjstevixlkbvywfynqwg.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNqc3Rldml4bGtidnl3ZnlucXdnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA1MDgzNDMsImV4cCI6MjEwNjA4NDM0M30.xHtuWIppevF37htPaaFT4IXhvqygQ5yCCrIG5TuuhqM'
};

export const MIME = {
  TASK: 'application/x-td-task',
  LEARNING: 'application/x-td-learning',
  EISEN: 'application/x-eisen-item',
  WTB_TASK: 'application/x-wtb-task',
  WTB_BATCH: 'application/x-wtb-batch'
};

export const DEBOUNCE_MS = 400;
export const MAX_UNDO = 30;
export const THEMES = ['light', 'dark', 'oled'];
export const TASK_PLACEHOLDER = 'Task title\u2026\n\nTip: use **bold**, *italic*, `code`, - lists, and [links](url)';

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

export const LEARNING_TYPES = ['text', 'youtube', 'link', 'file'];

export const QUADRANT_KEYS = ['do_now', 'do_later', 'delegate', 'delete'];
export const DEFAULT_QUAD_LABELS = { do_now: 'Do it now', do_later: 'Do it later', delegate: 'Delegate', delete: 'Delete' };
export const DEFAULT_SUB_LABELS = ['My court', 'Others court', 'On-going', 'Ending'];
export const EISEN_TAGS = ['nothing', 'whatsapp', 'call', 'email', 'say', 'visit', 'work', 'check', 'meeting', 'escalate'];
export const TAG_META = {
  nothing: { icon: '\u26aa', label: 'Nothing' },
  whatsapp: { icon: '\ud83d\udcac', label: 'WhatsApp' },
  call: { icon: '\ud83d\udcde', label: 'Call' },
  email: { icon: '\u2709\ufe0f', label: 'Email' },
  say: { icon: '\ud83d\udde3\ufe0f', label: 'Say' },
  visit: { icon: '\ud83d\udccd', label: 'Visit' },
  work: { icon: '\ud83d\udcbc', label: 'Work' },
  check: { icon: '\u2705', label: 'Check' },
  meeting: { icon: '\ud83d\udcc5', label: 'Meeting' },
  escalate: { icon: '\ud83d\udea8', label: 'Escalate' }
};
export const TAG_RANK = { work: 10, check: 9, meeting: 8, visit: 7, escalate: 6, email: 5, call: 4, whatsapp: 3, say: 2, nothing: 0 };
export const DEFAULT_BUILTIN_PRESETS = [
  { id: 'preset_work_focus', name: 'Work Focus', tags: ['work'], statuses: ['0'], completed: false, justStart: true, isDefault: true },
  { id: 'preset_all_tasks', name: 'All Tasks', tags: [], statuses: [], completed: false, justStart: false, isDefault: false },
  { id: 'preset_say_court', name: 'Say & My Court', tags: ['say'], statuses: ['0'], completed: true, justStart: true, isDefault: false }
];

export const PJ_TAGS = ['family', 'friend', 'work', 'colleague', 'client', 'mentor', 'neighbor', 'community', 'doctor', 'service', 'school', 'vip', 'acquaintance', 'spiritual', 'fitness', 'other'];
export const PJ_TAG_META = {
  family: { icon: '\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67', label: 'Family' },
  friend: { icon: '\ud83e\udd1d', label: 'Friend' },
  work: { icon: '\ud83d\udcbc', label: 'Work' },
  colleague: { icon: '\ud83d\udc54', label: 'Colleague' },
  client: { icon: '\ud83d\udcbc', label: 'Client' },
  mentor: { icon: '\ud83c\udf93', label: 'Mentor' },
  neighbor: { icon: '\ud83c\udfe1', label: 'Neighbor' },
  community: { icon: '\ud83e\udd32', label: 'Community' },
  doctor: { icon: '\ud83e\ude7a', label: 'Doctor / Health' },
  service: { icon: '\ud83d\udee0', label: 'Service' },
  school: { icon: '\ud83c\udf92', label: 'School / College' },
  vip: { icon: '\u2605', label: 'VIP / Priority' },
  acquaintance: { icon: '\ud83d\udc4b', label: 'Acquaintance' },
  spiritual: { icon: '\ud83d\udd49', label: 'Spiritual' },
  fitness: { icon: '\ud83c\udfc3', label: 'Fitness / Sports' },
  other: { icon: '\ud83c\udff7', label: 'Other' }
};

export const PJ_RELATION_OPTIONS = [
  'Uncle', 'Aunt', 'Brother', 'Sister', 'Brother-in-law', 'Sister-in-law',
  'Father', 'Mother', 'Father-in-law', 'Mother-in-law', 'Son', 'Daughter',
  'Son-in-law', 'Daughter-in-law', 'Cousin', 'Nephew', 'Niece',
  'Grandfather', 'Grandmother', 'Grandson', 'Granddaughter',
  'Husband', 'Wife', 'Partner', 'Fianc\u00e9', 'Fianc\u00e9e',
  'Friend', 'Best friend', 'Colleague', 'Manager', 'Report', 'Client',
  'Vendor', 'Neighbor', 'Landlord', 'Tenant', 'Doctor', 'Teacher',
  'Mentor', 'Student', 'Acquaintance'
];

export const PJ_DEMEANOR_OPTIONS = [
  'Friendly', 'Warm', 'Kind', 'Helpful', 'Talkative', 'Reserved', 'Quiet',
  'Shy', 'Neutral', 'Professional', 'Formal', 'Casual', 'Direct', 'Blunt',
  'Suspicious', 'Cold', 'Distant', 'Hostile', 'Anxious', 'Confident', 'Charming'
];

export const PJ_SEARCH_GROUPS = {
  person: ['Name', 'Nickname', 'Relation', 'Birthday'],
  place: ['Native place', 'Home address', 'Context', 'Venue', 'City'],
  notes: ['Topics', 'Summary', 'Notes', 'Gifts', 'Appearance', 'Demeanor', 'Trust level', 'Time', 'Tags'],
  followup: ['Follow-up', 'Follow-up action'],
  contact: ['Phone', 'Email']
};

export const ACTIVITY_COLORS = [
  '#2563eb', '#dc2626', '#16a34a', '#ea580c', '#0891b2',
  '#ca8a04', '#db2777', '#65a30d', '#0d9488', '#4f46e5',
  '#b45309', '#059669', '#e11d48', '#0284c7', '#d97706',
  '#a16207', '#be123c', '#1d4ed8', '#15803d', '#7c2d12'
];

export const ENTITY_PREFIX_RE = /^(td_|tdw_|tp_|tsk_|lrn_|ctc_|int_|hdef_|hlog_|note_)/;
