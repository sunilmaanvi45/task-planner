/** Shared date, markdown, escaping, hashing, and formatting utilities. */
export function formatDateStr(y, m, d) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function getTodayStr() {
  const n = new Date();
  return formatDateStr(n.getFullYear(), n.getMonth() + 1, n.getDate());
}

export function getDaysInMonth(y, m) {
  return new Date(y, m, 0).getDate();
}

export function getFirstDayOffset(y, m) {
  return (new Date(y, m - 1, 1).getDay() + 6) % 7;
}

export function getFormattedDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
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
  const dim = getDaysInMonth(y, m);
  const firstOff = getFirstDayOffset(y, m);
  const weeks = [];
  let wkNum = 1;
  let day = 1;
  while (day <= dim) {
    const startDay = day;
    const colEnd = weeks.length === 0 ? 7 - firstOff : 7;
    const endDay = Math.min(dim, startDay + colEnd - 1);
    const id = `${y}-${String(m).padStart(2, '0')}-W${wkNum}`;
    const dates = [];
    for (let dd = startDay; dd <= endDay; dd++) dates.push(formatDateStr(y, m, dd));
    weeks.push({ id, weekNum: wkNum, startDay, endDay, dates, rangeLabel: `${startDay}-${endDay}` });
    day = endDay + 1;
    wkNum++;
  }
  return weeks;
}

export function getWeekLabel(wid) {
  const m = /^(\d{4})-(\d{2})-W(\d+)$/.exec(wid || '');
  if (!m) return wid || '';
  const monthName = new Date(+m[1], +m[2] - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return `Week ${m[3]} \u00b7 ${monthName}`;
}

export function genUniqueId(prefix = 't_') {
  return `${prefix}${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function escapeHtml(t) {
  if (t === null || t === undefined) return '';
  return String(t)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function firstLineOf(t) {
  return (t === undefined || t === null) ? '' : String(t).split('\n')[0].trim();
}

export function getTaskStats(data) {
  const tasks = data?.tasks || [];
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'done').length;
  const high = tasks.filter((t) => t.priority === 'high' && t.status !== 'done').length;
  return { total, done, pending: total - done, high, rate: total > 0 ? Math.round((done / total) * 100) : 0 };
}

export function renderMarkdown(text) {
  if (text === undefined || text === null || text === '') return '';
  let s = escapeHtml(String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n'));
  const codeBlocks = [];
  const inlineCodes = [];
  s = s.replace(/```([\s\S]*?)```/g, (_, c) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre><code>${c.replace(/^\n+/, '').replace(/\n+$/, '')}</code></pre>`);
    return `\u0001CB${idx}\u0001`;
  });
  s = s.replace(/`([^`\n]+)`/g, (_, c) => {
    const idx = inlineCodes.length;
    inlineCodes.push(`<code>${c}</code>`);
    return `\u0001IC${idx}\u0001`;
  });
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
    .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, rawUrl) => {
      const safe = /^(https?:|mailto:|tel:|\/|#)/i.test(rawUrl.trim()) ? rawUrl.trim() : '#';
      return `<a href="${safe}" target="_blank" rel="noopener">${label}</a>`;
    });

  const out = [];
  let listBuf = null;
  const flush = () => { if (listBuf) { out.push(`<ul>${listBuf.join('')}</ul>`); listBuf = null; } };
  for (const line of s.split('\n')) {
    const lm = line.match(/^\s*[-*] (.+)$/);
    if (lm) { (listBuf ||= []).push(`<li>${lm[1]}</li>`); continue; }
    const hm = line.match(/^(#{1,3}) (.+)$/);
    if (hm) { flush(); const lvl = hm[1].length + 1; out.push(`<h${lvl}>${hm[2]}</h${lvl}>`); continue; }
    flush();
    out.push(line.trim() === '' ? '\u0003' : line);
  }
  flush();

  s = out.join('\n').split('\u0003').map((p) => {
    const t = p.trim();
    if (!t) return '';
    if (/^<(h[1-6]|ul|ol|pre|blockquote|li)/.test(t) || /^\u0001(CB|IC)\d+\u0001$/.test(t)) return t;
    return `<p>${t.replace(/\n/g, '<br>')}</p>`;
  }).join('');
  return s.replace(/\u0001CB(\d+)\u0001/g, (_, i) => codeBlocks[+i])
    .replace(/\u0001IC(\d+)\u0001/g, (_, i) => inlineCodes[+i]);
}

export function formatMinutes(mins) {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  if (!m) return '';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem ? `${h}h ${rem}m` : `${h}h`;
}

export function renderInlineMarkdown(text) {
  if (text === undefined || text === null || text === '') return '';
  let s = escapeHtml(String(text)).replace(/\r\n/g, ' ').replace(/[\r\n]+/g, ' ');
  s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_\n]+?)__/g, '<strong>$1</strong>')
    .replace(/~~([^~\n]+?)~~/g, '<del>$1</del>')
    .replace(/(^|[^*\w])\*([^*\n\s][^*\n]*?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/(^|[^_\w])_([^_\n\s][^_\n]*?)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/`([^`\n]+?)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, rawUrl) => {
      const safe = /^(https?:|mailto:|tel:|\/|#)/i.test(rawUrl.trim()) ? rawUrl.trim() : '#';
      return `<a href="${safe}" target="_blank" rel="noopener">${label}</a>`;
    });
  return s;
}

export function getDeferMultiplierSelectHtml(selectId, currentVal = 1) {
  const v = parseInt(currentVal, 10) || 1;
  return `<select class="defer-multiplier-select" id="${selectId}" title="Move multiplier (1x, 2x, 3x, 4x)" aria-label="Move multiplier">${[1, 2, 3, 4]
    .map((n) => `<option value="${n}"${v === n ? ' selected' : ''}>${n}</option>`)
    .join('')}</select>`;
}

export function debounce(fn, ms = 300) {
  let timer = null;
  const wrapped = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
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
  const safeAdd = (x, y) => {
    const lsw = (x & 0xffff) + (y & 0xffff);
    return (((x >> 16) + (y >> 16) + (lsw >> 16)) << 16) | (lsw & 0xffff);
  };
  const S = (x, n) => (x >>> n) | (x << (32 - n));
  const R = (x, n) => x >>> n;
  const bin = [];
  const len = message.length * 8;
  for (let i = 0; i < len; i += 8) bin[i >> 5] |= (message.charCodeAt(i / 8) & 0xff) << (24 - (i % 32));
  bin[len >> 5] |= 0x80 << (24 - (len % 32));
  bin[((len + 64 >> 9) << 4) + 15] = len;

  const H = [1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225];
  const W = new Array(64);
  for (let i = 0; i < bin.length; i += 16) {
    let [a, b, c, d, e, f, g, h] = H;
    for (let j = 0; j < 64; j++) {
      if (j < 16) W[j] = bin[j + i] || 0;
      else {
        const g1 = S(W[j - 2], 17) ^ S(W[j - 2], 19) ^ R(W[j - 2], 10);
        const g0 = S(W[j - 15], 7) ^ S(W[j - 15], 18) ^ R(W[j - 15], 3);
        W[j] = safeAdd(safeAdd(safeAdd(g1, W[j - 7]), g0), W[j - 16]);
      }
      const s1 = S(e, 6) ^ S(e, 11) ^ S(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = safeAdd(safeAdd(safeAdd(safeAdd(h, s1), ch), SHA256_K[j]), W[j]);
      const s0 = S(a, 2) ^ S(a, 13) ^ S(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = safeAdd(s0, maj);
      h = g; g = f; f = e; e = safeAdd(d, t1); d = c; c = b; b = a; a = safeAdd(t1, t2);
    }
    H[0] = safeAdd(a, H[0]); H[1] = safeAdd(b, H[1]); H[2] = safeAdd(c, H[2]); H[3] = safeAdd(d, H[3]);
    H[4] = safeAdd(e, H[4]); H[5] = safeAdd(v1Quirk ? g : f, H[5]); H[6] = safeAdd(g, H[6]); H[7] = safeAdd(h, H[7]);
  }
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < H.length * 4; i++) {
    out += hex.charAt((H[i >> 2] >> ((3 - (i % 4)) * 8 + 4)) & 0xf) + hex.charAt((H[i >> 2] >> ((3 - (i % 4)) * 8)) & 0xf);
  }
  return out;
}

/** Standard SHA-256 via WebCrypto with synchronous JS fallback for plain-HTTP LAN origins. */
export async function sha256(message) {
  try {
    if (globalThis.crypto?.subtle?.digest) {
      const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(message));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {}
  return coreSha256Sync(message, false);
}

/** Computes legacy v1 fallback digest (HASH[5]+=g) only when verifying older non-HTTPS credentials. */
export function sha256V1LegacyCompat(message) {
  return coreSha256Sync(message, true);
}
