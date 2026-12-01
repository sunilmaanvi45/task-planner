import { ACTIVITY_COLORS, KEYS } from '../core/constants.js';
import { escapeHtml, getTodayStr } from '../core/utils.js';
import { state, on } from '../core/store.js';
import { appStorage } from '../core/storage.js';
import { showToast, PopManager } from '../core/dom.js';

const START_DEFAULT = '08:00';
const NODE_R = 16, PAD_X = 30, PAD_Y = 78, LANE_H = 190;
const LABEL_LINE_H = 12, LABEL_SUB_H = 11, LABEL_CHAR_W = 6.25, LABEL_PAD_X = 14, LABEL_TOP_PAD = 12, LABEL_BOTTOM_PAD = 8;
const LEVEL_ORDER = [0, -1, -2, -3, 1, 2, 3];

let activities = [];
let tasks = [];
let currentDate = null;
let startTime = START_DEFAULT;
let baseW = 0, baseH = 0, zoom = 1, panX = 0, panY = 0;
let tableInputTimer = null, taskInputTimer = null;
let pointerDrag = null, predsMenuEl = null, openPredsRowId = null;

const uid = () => `pa${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
const numOr = (v, d) => { const n = parseFloat(v); return isNaN(n) ? d : n; };
const fmt = (n, dp = 2) => (!isFinite(n) ? '\u2014' : n.toFixed(dp));
const shortText = (t, max) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return !s ? '(untitled)' : s.length > max ? `${s.slice(0, max - 1)}\u2026` : s; };

function wrapLabel(text, maxChars, maxLines) {
  const src = String(text || '').replace(/\s+/g, ' ').trim();
  if (!src) return [''];
  const words = src.split(' ').filter(Boolean), lines = [];
  let cur = '';
  for (let w of words) {
    while (w.length > maxChars) {
      if (cur) { lines.push(cur); cur = ''; if (lines.length >= maxLines) break; }
      lines.push(w.slice(0, maxChars)); w = w.slice(maxChars);
      if (lines.length >= maxLines) break;
    }
    if (lines.length >= maxLines) break;
    if (!cur) cur = w;
    else if ((cur.length + 1 + w.length) <= maxChars) cur += ` ${w}`;
    else { lines.push(cur); cur = w; if (lines.length >= maxLines) break; }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (!lines.length) lines.push(src.slice(0, maxChars));
  if (lines.join(' ').trim().length < src.length) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = `${last.length >= maxChars ? last.slice(0, maxChars - 1) : last}\u2026`;
  }
  return lines;
}

export function parseStartTime(str) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(str ?? '').trim());
  if (!m) return null;
  const h = ((parseInt(m[1], 10) % 24) + 24) % 24;
  const mi = Math.max(0, Math.min(59, parseInt(m[2], 10)));
  return h * 60 + mi;
}

function formatClock(totalMinutes) {
  if (!isFinite(totalMinutes)) return '\u2014';
  const t = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60), m = t % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

function getStartMinutes() { return parseStartTime(startTime) ?? 480; }

function taskTimeHours(raw, baseMins = getStartMinutes()) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const m = /^(\d{1,2}):(\d{1,2})$/.exec(s);
  if (m) {
    const mins = (parseInt(m[1], 10) % 24) * 60 + Math.min(59, parseInt(m[2], 10));
    return (((mins - baseMins) % 1440) + 1440) % 1440 / 60;
  }
  const n = parseFloat(s);
  return isFinite(n) ? n : null;
}

/** Pure PERT DAG solver exported cleanly for both SVG rendering & Node unit verification. */
export function computePertAnalysis(rawActivities, rawTasks = [], baseStartStr = START_DEFAULT) {
  const globalStartMin = parseStartTime(baseStartStr) ?? 480;
  const list = [], byId = {};
  (rawActivities || []).forEach((a) => {
    const name = a?.activityText ? String(a.activityText).trim() : '';
    if (!name) return;
    const o = numOr(a.o, 0), m = numOr(a.m, 0), p = numOr(a.p, 0);
    const r = { id: a.id, displayName: name, preds: (a.preds || []).slice(), o, m, p, startTime: a.startTime || '', te: (o + 4 * m + p) / 6, variance: Math.pow((p - o) / 6, 2) };
    list.push(r); byId[a.id] = r;
  });
  list.forEach((r) => { r.preds = r.preds.filter((pid) => byId[pid] && pid !== r.id); });
  if (!list.length) return { empty: true };

  const warnings = [];
  list.forEach((r) => {
    if (r.p < r.o) warnings.push(`"${r.displayName}" has P < O`);
    if (r.o < 0 || r.m < 0 || r.p < 0) warnings.push(`"${r.displayName}" has a negative estimate`);
  });

  const indeg = {}, adj = {};
  list.forEach((r) => { indeg[r.id] = 0; adj[r.id] = []; });
  list.forEach((r) => r.preds.forEach((pid) => { adj[pid].push(r.id); indeg[r.id]++; }));
  const q = list.filter((r) => indeg[r.id] === 0).map((r) => r.id), orderIds = [];
  while (q.length) {
    const id = q.shift(); orderIds.push(id);
    adj[id].forEach((nid) => { if (--indeg[nid] === 0) q.push(nid); });
  }
  if (orderIds.length !== list.length) return { error: 'Cycle detected in the network. Check your predecessor selections.' };
  const order = orderIds.map((id) => byId[id]);

  const longestTo = {}, shortestTo = {}, longestFrom = {}, shortestFrom = {}, sT = {}, eT = {};
  order.forEach((r) => {
    let lmax = 0, lpred = null, smin = 0, spred = null, first = true;
    r.preds.forEach((pid) => {
      const lp = longestTo[pid] || 0, sp = shortestTo[pid] || 0;
      if (first || lp > lmax) { lmax = lp; lpred = pid; }
      if (first || sp < smin) { smin = sp; spred = pid; }
      first = false;
    });
    if (r.preds.length > 0 && r.startTime && parseStartTime(r.startTime) !== null) {
      let off = (parseStartTime(r.startTime) - globalStartMin) / 60;
      if (off < 0) off += 24;
      lmax = Math.max(lmax, off); smin = Math.max(smin, off);
    }
    longestTo[r.id] = r.te + lmax; shortestTo[r.id] = r.te + smin;
    longestFrom[r.id] = lpred; shortestFrom[r.id] = spred;
    sT[r.id] = lmax; eT[r.id] = lmax + Math.max(0, r.te);
  });

  const usedAsPred = new Set();
  list.forEach((r) => r.preds.forEach((pid) => usedAsPred.add(pid)));
  const terminals = list.filter((r) => !usedAsPred.has(r.id));
  if (!terminals.length) return { error: 'No terminal activities' };

  let ltTerm = null, ltDur = -Infinity, stTerm = null, stDur = Infinity;
  terminals.forEach((t) => {
    if (longestTo[t.id] > ltDur) { ltDur = longestTo[t.id]; ltTerm = t.id; }
    if (shortestTo[t.id] < stDur) { stDur = shortestTo[t.id]; stTerm = t.id; }
  });
  const buildPath = (tid, from) => {
    const path = [], seen = new Set(); let cur = tid;
    while (cur && !seen.has(cur)) { seen.add(cur); path.unshift(cur); cur = from[cur]; }
    return path;
  };
  const longestPath = buildPath(ltTerm, longestFrom);
  const shortestPath = buildPath(stTerm, shortestFrom);
  const longSet = new Set(longestPath);
  let varSum = 0; list.forEach((r) => { if (longSet.has(r.id)) varSum += r.variance; });

  return {
    list, byId, order, startTime: sT, endTime: eT, tasks: rawTasks, globalStartMin,
    paths: { longestPath, longestDuration: ltDur, shortestPath, shortestDuration: stDur, longestTo, shortestTo },
    longSet, shortSet: new Set(shortestPath), variance: varSum, sd: Math.sqrt(varSum), warnings
  };
}

function assignLanesToActivities(list, byId) {
  const succ = {}; list.forEach((a) => { succ[a.id] = []; });
  list.forEach((a) => a.preds.forEach((pid) => succ[pid]?.push(a.id)));
  const paths = [];
  const dfs = (id, path) => {
    if (paths.length >= 200 || path.length > 80) return;
    path.push(id);
    const s = succ[id] || [];
    if (!s.length) paths.push(path.slice());
    else for (let i = 0; i < s.length && paths.length < 200; i++) dfs(s[i], path);
    path.pop();
  };
  list.filter((a) => !a.preds.some((pid) => byId[pid])).forEach((a) => dfs(a.id, []));
  paths.forEach((p) => { p._dur = p.reduce((s, id) => s + (byId[id]?.te || 0), 0); });
  paths.sort((a, b) => Math.abs(b._dur - a._dur) > 1e-9 ? b._dur - a._dur : (b.length - a.length) || a.join(',').localeCompare(b.join(',')));

  const laneOf = {};
  paths.forEach((p, i) => {
    const lane = i === 0 ? 0 : (i % 2 === 1 ? Math.ceil(i / 2) : -Math.ceil(i / 2));
    p.forEach((id) => { if (laneOf[id] === undefined) laneOf[id] = lane; });
  });
  list.forEach((a) => { if (laneOf[a.id] === undefined) laneOf[a.id] = 0; });
  return laneOf;
}

function buildChronologyData(res) {
  if (!res || res.empty || res.error || !res.list) return [];
  const sMin = getStartMinutes(), evs = [];
  res.list.forEach((a) => evs.push({
    time: res.startTime[a.id], end: res.endTime[a.id], type: 'activity', name: a.displayName,
    startClock: formatClock(sMin + res.startTime[a.id] * 60), endClock: formatClock(sMin + res.endTime[a.id] * 60)
  }));
  tasks.forEach((tk) => {
    const hrs = taskTimeHours(tk.time); if (hrs === null) return;
    evs.push({ time: hrs, type: 'task', name: tk.name || '(task)', startClock: formatClock(sMin + hrs * 60) });
  });
  return evs.sort((a, b) => Math.abs(a.time - b.time) > 1e-9 ? a.time - b.time : (a.type !== b.type ? (a.type === 'activity' ? -1 : 1) : 0));
}

function loadForDate(ds) {
  activities = []; tasks = []; startTime = START_DEFAULT;
  if (!ds) return;
  try {
    const d = JSON.parse(appStorage.getItem(KEYS.PERT_PREFIX + ds) || 'null');
    if (!d || !Array.isArray(d.activities)) return;
    activities = d.activities.map((a) => ({
      id: a.id || uid(), activityText: typeof a.activityText === 'string' ? a.activityText : '',
      preds: Array.isArray(a.preds) ? a.preds.slice() : [],
      startTime: typeof a.startTime === 'string' ? a.startTime : '',
      o: numOr(a.o, 1), m: numOr(a.m, 2), p: numOr(a.p, 3)
    }));
    tasks = Array.isArray(d.tasks) ? d.tasks.map((t) => ({
      id: t?.id || uid(), name: typeof t?.name === 'string' ? t.name : '',
      time: t?.time != null ? String(t.time) : ''
    })) : [];
    if (typeof d.startTime === 'string' && parseStartTime(d.startTime) !== null) startTime = d.startTime.slice(0, 5);
  } catch {}
}

function saveForDate() {
  if (!currentDate) return;
  const hasContent = activities.length > 0 || tasks.length > 0 || (startTime && startTime !== START_DEFAULT);
  if (hasContent) appStorage.setItem(KEYS.PERT_PREFIX + currentDate, JSON.stringify({ activities, startTime, tasks }));
  else if (appStorage.getItem(KEYS.PERT_PREFIX + currentDate) !== null) appStorage.removeItem(KEYS.PERT_PREFIX + currentDate);
}

function overlapArea(r, list) {
  let a = 0;
  for (const o of list) {
    const w = Math.min(r.x + r.w, o.x + o.w) - Math.max(r.x, o.x);
    const h = Math.min(r.y + r.h, o.y + o.h) - Math.max(r.y, o.y);
    if (w > 0 && h > 0) a += w * h;
  }
  return a;
}

function clampPan() {
  const scrollEl = document.getElementById('pertNetworkScroll');
  if (!scrollEl || !baseW || !baseH) return;
  const r = scrollEl.getBoundingClientRect();
  if (r.width <= 120 || r.height <= 120) return;
  const pad = 48;
  panX = Math.min(r.width - pad, Math.max(pad - baseW * zoom, panX));
  panY = Math.min(r.height - pad, Math.max(pad - baseH * zoom, panY));
}

function applyZoom() {
  const svgEl = document.getElementById('pertSvg'), zoomEl = document.getElementById('pertZoomLevel');
  if (!svgEl || !baseW || !baseH) return;
  zoom = Math.max(0.15, Math.min(3.5, zoom));
  clampPan();
  svgEl.style.transformOrigin = '0 0';
  svgEl.style.transform = `translate3d(${panX.toFixed(1)}px, ${panY.toFixed(1)}px, 0) scale(${zoom.toFixed(4)})`;
  if (zoomEl) zoomEl.textContent = `${Math.round(zoom * 100)}%`;
}

function zoomAt(nextZoom, clientX = null, clientY = null) {
  const scrollEl = document.getElementById('pertNetworkScroll');
  const prevZoom = zoom || 1;
  const clamped = Math.max(0.15, Math.min(3.5, nextZoom));
  if (!scrollEl || !baseW || !baseH) { zoom = clamped; applyZoom(); return; }
  const r = scrollEl.getBoundingClientRect();
  const rw = r.width || scrollEl.clientWidth || 640, rh = r.height || scrollEl.clientHeight || 340;
  const px = clientX === null ? rw / 2 : clientX - r.left;
  const py = clientY === null ? rh / 2 : clientY - r.top;
  const wx = (px - panX) / prevZoom, wy = (py - panY) / prevZoom;
  zoom = clamped;
  panX = px - wx * zoom;
  panY = py - wy * zoom;
  applyZoom();
}

function fitToView() {
  const scrollEl = document.getElementById('pertNetworkScroll');
  if (!baseW || !baseH || !scrollEl) return;
  const r = scrollEl.getBoundingClientRect();
  const rw = r.width || scrollEl.clientWidth || 640, rh = r.height || scrollEl.clientHeight || 340;
  zoom = Math.max(0.15, Math.min(Math.max(120, rw - 32) / baseW, Math.max(120, rh - 32) / baseH, 1.25));
  panX = Math.round((rw - baseW * zoom) / 2);
  panY = Math.round((rh - baseH * zoom) / 2);
  scrollEl.scrollLeft = 0; scrollEl.scrollTop = 0;
  applyZoom();
}

function renderSummary(res) {
  const summaryEl = document.getElementById('pertSummary');
  if (!summaryEl) return;
  if (res.empty) { summaryEl.innerHTML = '<div class="pert-msg">Add at least one named activity to build the network.</div>'; return; }
  if (res.error) { summaryEl.innerHTML = `<div class="pert-msg error">&#9888; ${escapeHtml(res.error)}</div>`; return; }

  const startMin = getStartMinutes(), endMin = startMin + res.paths.longestDuration * 60;
  const item = (lbl, val, cls = '', wide = false) => `<div class="pert-summary-item${wide ? ' pert-summary-wide' : ''}"><span class="pert-summary-label">${escapeHtml(lbl)}</span><span class="pert-summary-value${cls ? ` ${cls}` : ''}">${val}</span></div>`;
  const chron = buildChronologyData(res);
  const chronHtml = chron.length ? chron.map((e) => e.type === 'activity'
    ? `<span class="chron-act">${escapeHtml(e.name)}</span> <span class="chron-time">${escapeHtml(e.startClock)} &rarr; ${escapeHtml(e.endClock)}</span>`
    : `<span class="chron-task">&#128205; ${escapeHtml(e.name)}</span> <span class="chron-time">@ ${escapeHtml(e.startClock)}</span>`
  ).join(' <span class="chron-arrow">&rsaquo;</span> ') : '<span>\u2014</span>';

  summaryEl.innerHTML = [
    item('Start Time (Node 1)', escapeHtml(formatClock(startMin)), 'mono'),
    item('Finish Time (Node n)', escapeHtml(formatClock(endMin)), 'mono'),
    item('Longest Path Duration', `${fmt(res.paths.longestDuration)} h`, 'critical'),
    item('Shortest Path Duration', `${fmt(res.paths.shortestDuration)} h`, 'shortest'),
    item('Std. Deviation (\u03c3)', fmt(res.sd, 3)),
    item('Variance (\u03c3\u00b2)', fmt(res.variance, 4)),
    item('Activities', String(res.list.length)),
    item('Tasks', String(tasks.length)),
    `<div class="pert-summary-item pert-summary-wide"><span class="pert-summary-label">Chronology (Activities &amp; Tasks)</span><span class="pert-summary-value chron">${chronHtml}</span></div>`,
    res.warnings?.length ? `<div class="pert-msg warn">&#9888; ${escapeHtml(res.warnings.slice(0, 6).join(' \u00b7 '))}</div>` : ''
  ].join('');
}

function renderNetwork(res) {
  const svgEl = document.getElementById('pertSvg');
  if (!svgEl) return;
  if (res.empty || res.error) {
    svgEl.innerHTML = ''; svgEl.removeAttribute('viewBox'); svgEl.removeAttribute('width'); svgEl.removeAttribute('height');
    svgEl.style.transform = ''; svgEl.style.transformOrigin = '';
    baseW = 0; baseH = 0; panX = 0; panY = 0; return;
  }

  const { list, byId, startTime: sT, endTime: eT } = res;
  const colorOf = Object.fromEntries(list.map((a, i) => [a.id, ACTIVITY_COLORS[i % ACTIVITY_COLORS.length]]));
  const laneOf = assignLanesToActivities(list, byId);

  const laneTimes = {};
  list.forEach((a) => { (laneTimes[laneOf[a.id]] ||= []).push(sT[a.id], eT[a.id]); });
  let reqScale = 0;
  Object.values(laneTimes).forEach((arr) => {
    const uniq = Array.from(new Set(arr.slice().sort((a, b) => a - b)));
    for (let i = 1; i < uniq.length; i++) if (uniq[i] - uniq[i - 1] > 1e-9) reqScale = Math.max(reqScale, (NODE_R * 2 + 2) / (uniq[i] - uniq[i - 1]));
  });
  const timeScale = reqScale <= 0 ? 60 : Math.max(2, reqScale);
  const minTime = Math.min(...list.map((a) => sT[a.id] || 0), 0);
  const minLane = Math.min(0, ...list.map((a) => laneOf[a.id]));
  const padX = PAD_X + NODE_R, padY = PAD_Y + NODE_R;
  const timeToX = (t) => padX + (t - minTime) * timeScale;
  const laneToY = (l) => padY + (l - minLane) * LANE_H;

  const nodeMap = new Map();
  list.forEach((a) => {
    const l = laneOf[a.id];
    [[sT[a.id], l], [eT[a.id], l]].forEach(([t, ln]) => {
      const k = `${t.toFixed(4)}|${ln}`;
      if (!nodeMap.has(k)) nodeMap.set(k, { time: t, lane: ln });
    });
  });
  const sortedNodes = Array.from(nodeMap.values()).sort((a, b) => Math.abs(a.time - b.time) > 1e-9 ? a.time - b.time : (Math.abs(a.lane) - Math.abs(b.lane)) || b.lane - a.lane);
  sortedNodes.forEach((n, i) => { n.num = i + 1; n.x = timeToX(n.time); n.y = laneToY(n.lane); });

  const B = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const grow = (x1, y1, x2, y2) => { B.minX = Math.min(B.minX, x1); B.minY = Math.min(B.minY, y1); B.maxX = Math.max(B.maxX, x2); B.maxY = Math.max(B.maxY, y2); };
  const occupied = [];
  const occupy = (x, y, w, h) => occupied.push({ x, y, w, h });
  const diagMinX = Math.min(...sortedNodes.map((n) => n.x - NODE_R), 0), diagMaxX = Math.max(...sortedNodes.map((n) => n.x + NODE_R), 140);

  sortedNodes.forEach((n) => occupy(n.x - NODE_R - 2, n.y - NODE_R - 2, NODE_R * 2 + 4, NODE_R * 2 + 4));
  list.forEach((a) => {
    const x1 = timeToX(sT[a.id]), x2 = timeToX(eT[a.id]), y = laneToY(laneOf[a.id]);
    occupy(Math.min(x1, x2) - 3, y - 7, Math.abs(x2 - x1) + 6, 14);
  });

  const sMin = getStartMinutes();
  const labelJobs = list.map((a) => {
    const lines = wrapLabel(a.displayName, 16, 2), teText = `t\u2091 ${fmt(a.te)}h`, timeText = `${formatClock(sMin + sT[a.id] * 60)}\u2192${formatClock(sMin + eT[a.id] * 60)}`;
    const maxCh = Math.max(5, ...lines.map((l) => l.length), teText.length, timeText.length);
    return {
      a, cx: (timeToX(sT[a.id]) + timeToX(eT[a.id])) / 2, baseY: laneToY(laneOf[a.id]),
      metrics: { lines, teText, timeText, width: maxCh * LABEL_CHAR_W + LABEL_PAD_X, height: LABEL_TOP_PAD + (lines.length - 1) * LABEL_LINE_H + LABEL_SUB_H * 2 + LABEL_BOTTOM_PAD }
    };
  }).sort((p, q) => Math.abs(p.cx - q.cx) > 0.5 ? p.cx - q.cx : q.metrics.width - p.metrics.width);

  const levelH = Math.max(50, ...labelJobs.map((j) => j.metrics.height)) + 12;
  const clampX = (x, w) => (w >= diagMaxX - diagMinX) ? diagMinX + (diagMaxX - diagMinX - w) / 2 : Math.max(diagMinX, Math.min(x, diagMaxX - w));
  const pickRect = (cx, baseY, w, h) => {
    let best = null, bestArea = Infinity;
    for (const lv of LEVEL_ORDER) {
      const r = { x: clampX(cx - w / 2, w), y: baseY + lv * levelH - h / 2, w, h };
      const area = overlapArea(r, occupied);
      if (area < bestArea) { bestArea = area; best = r; }
      if (area === 0) break;
    }
    return best || { x: clampX(cx - w / 2, w), y: baseY - h / 2 - levelH, w, h };
  };

  labelJobs.forEach((j) => {
    const r = pickRect(j.cx, j.baseY, j.metrics.width, j.metrics.height);
    j.a._label = { rect: r, metrics: j.metrics };
    occupy(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
  });

  let svg = '';
  list.forEach((a) => {
    const myLane = laneOf[a.id], myStart = sT[a.id];
    a.preds.forEach((pid) => {
      if (!byId[pid] || (Math.abs(eT[pid] - myStart) < 1e-9 && laneOf[pid] === myLane)) return;
      const x1 = timeToX(eT[pid]), y1 = laneToY(laneOf[pid]), x2 = timeToX(myStart), y2 = laneToY(myLane);
      const d = Math.abs(x1 - x2) < 0.5 ? `M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}`
        : (() => { const c = Math.max((x2 - x1) * 0.4, 20); return `M ${x1.toFixed(2)} ${y1.toFixed(2)} C ${(x1 + c).toFixed(2)} ${y1.toFixed(2)}, ${(x2 - c).toFixed(2)} ${y2.toFixed(2)}, ${x2.toFixed(2)} ${y2.toFixed(2)}`; })();
      svg += `<path d="${d}" class="pert-connector"/>`;
      grow(Math.min(x1, x2) - 24, Math.min(y1, y2), Math.max(x1, x2) + 24, Math.max(y1, y2));
    });
  });

  list.forEach((a) => {
    const x1 = timeToX(sT[a.id]), x2 = timeToX(eT[a.id]), y = laneToY(laneOf[a.id]), col = colorOf[a.id];
    svg += `<line x1="${x1.toFixed(2)}" y1="${y.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y.toFixed(2)}" class="pert-edge" style="stroke:${col}"><title>${escapeHtml(`${a.displayName} \u00b7 te=${fmt(a.te)}`)}</title></line>`;
    grow(Math.min(x1, x2) - 4, y - 5, Math.max(x1, x2) + 4, y + 5);
    const pl = a._label;
    if (pl) {
      const r = pl.rect, m = pl.metrics, ax = Math.max(Math.min(r.x + r.w / 2, Math.max(x1, x2)), Math.min(x1, x2));
      const bx = Math.max(r.x, Math.min(ax, r.x + r.w)), by = Math.max(r.y, Math.min(y, r.y + r.h));
      if (Math.abs(y - by) > 0.5 || Math.abs(ax - bx) > 0.5) svg += `<line x1="${ax.toFixed(2)}" y1="${y.toFixed(2)}" x2="${bx.toFixed(2)}" y2="${by.toFixed(2)}" class="pert-label-link" style="stroke:${col};stroke-opacity:0.6"/>`;
      svg += `<rect x="${r.x.toFixed(2)}" y="${r.y.toFixed(2)}" width="${r.w.toFixed(2)}" height="${r.h.toFixed(2)}" rx="5" class="pert-edge-label-bg" style="stroke:${col};stroke-opacity:0.55"/>`;
      const mx = r.x + r.w / 2; let ty = r.y + LABEL_TOP_PAD;
      m.lines.forEach((ln, idx) => { svg += `<text x="${mx.toFixed(2)}" y="${(ty + idx * LABEL_LINE_H).toFixed(2)}" class="pert-edge-label" style="fill:${col}">${escapeHtml(ln)}</text>`; });
      ty += (m.lines.length - 1) * LABEL_LINE_H + LABEL_SUB_H;
      svg += `<text x="${mx.toFixed(2)}" y="${ty.toFixed(2)}" class="pert-edge-sub" style="fill:${col};font-weight:700">${escapeHtml(m.teText)}</text>`;
      svg += `<text x="${mx.toFixed(2)}" y="${(ty + LABEL_SUB_H).toFixed(2)}" class="pert-edge-sub" style="fill:${col};fill-opacity:0.7">${escapeHtml(m.timeText)}</text>`;
      grow(r.x, r.y, r.x + r.w, r.y + r.h);
    }
  });

  sortedNodes.forEach((n) => {
    svg += `<circle cx="${n.x.toFixed(2)}" cy="${n.y.toFixed(2)}" r="${NODE_R}" class="pert-node-circle"/><text x="${n.x.toFixed(2)}" y="${n.y.toFixed(2)}" class="pert-node-num">${n.num}</text>`;
    grow(n.x - NODE_R, n.y - NODE_R, n.x + NODE_R, n.y + NODE_R);
  });

  const chain = res.paths.longestPath.map((id) => byId[id]).filter(Boolean);
  if (chain.length) {
    const items = tasks.map((t) => ({ t, hrs: taskTimeHours(t.time) })).filter((x) => x.hrs !== null).sort((a, b) => a.hrs - b.hrs);
    items.forEach((item) => {
      const T = Math.max(0, Math.min(item.hrs, res.paths.longestDuration));
      const host = chain.find((c) => T <= eT[c.id] + 1e-6) || chain[chain.length - 1];
      const dotX = timeToX(T), dotY = laneToY(laneOf[host.id] ?? 0);
      const lines = wrapLabel(item.t.name || '(task)', 18, 2), timeTxt = formatClock(sMin + item.hrs * 60);
      const w = Math.max(5, ...lines.map((l) => l.length), timeTxt.length) * 6 + 14, h = lines.length * 11 + 27;
      const r = pickRect(dotX, dotY, w, h);
      grow(dotX - 7, dotY - 7, dotX + 7, dotY + 7); grow(r.x, r.y, r.x + r.w, r.y + r.h);
      occupy(r.x - 2, r.y - 2, r.w + 4, r.h + 4);
      const lx = Math.max(r.x, Math.min(dotX, r.x + r.w)), ly = Math.max(r.y, Math.min(dotY, r.y + r.h));
      svg += `<line x1="${dotX.toFixed(2)}" y1="${dotY.toFixed(2)}" x2="${lx.toFixed(2)}" y2="${ly.toFixed(2)}" class="pert-task-link"/><circle cx="${dotX.toFixed(2)}" cy="${dotY.toFixed(2)}" r="5" class="pert-task-dot"/><rect x="${r.x.toFixed(2)}" y="${r.y.toFixed(2)}" width="${r.w.toFixed(2)}" height="${r.h.toFixed(2)}" rx="5" class="pert-task-label-bg"/>`;
      lines.forEach((ln, i) => { svg += `<text x="${(r.x + r.w / 2).toFixed(2)}" y="${(r.y + 12 + i * 11).toFixed(2)}" class="pert-task-label">${escapeHtml(ln)}</text>`; });
      svg += `<text x="${(r.x + r.w / 2).toFixed(2)}" y="${(r.y + 12 + lines.length * 11).toFixed(2)}" class="pert-task-sub">${escapeHtml(timeTxt)}</text>`;
    });
  }

  const vx = (isFinite(B.minX) ? B.minX : 0) - 26, vy = (isFinite(B.minY) ? B.minY : 0) - 26;
  const vw = ((isFinite(B.maxX) ? B.maxX : 400) - (isFinite(B.minX) ? B.minX : 0)) + 52;
  const vh = ((isFinite(B.maxY) ? B.maxY : 200) - (isFinite(B.minY) ? B.minY : 0)) + 52;
  svgEl.setAttribute('viewBox', `${vx.toFixed(2)} ${vy.toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`);
  svgEl.innerHTML = svg;
  baseW = Math.max(1, Math.round(vw)); baseH = Math.max(1, Math.round(vh));
  svgEl.setAttribute('width', String(baseW)); svgEl.setAttribute('height', String(baseH));
  applyZoom();
}

function renderTable() {
  const tableBody = document.getElementById('pertTableBody');
  if (!tableBody) return;
  if (!currentDate) { tableBody.innerHTML = '<div class="pert-empty-row">Select a date on the calendar to manage its PERT network.</div>'; return; }
  if (!activities.length) { tableBody.innerHTML = '<div class="pert-empty-row">No activities yet. Click <b>+ Activity</b> or <b>Example</b> to start. Drag the \u22ee\u22ee handle to reorder.</div>'; return; }

  tableBody.innerHTML = activities.map((a, idx) => {
    const o = numOr(a.o, 0), m = numOr(a.m, 0), p = numOr(a.p, 0), te = (o + 4 * m + p) / 6;
    const predText = a.preds.length ? a.preds.map((pid) => activities.find((x) => x.id === pid)?.activityText?.trim() || '(no activity)').join(', ') : 'None';
    const isFirst = !a.preds.length;
    const startVal = isFirst ? (startTime || START_DEFAULT) : (a.startTime || '');
    return `<div class="pert-activity-row" data-row-id="${a.id}">
      <div class="pert-drag-handle" title="Drag to reorder">&#8942;&#8942;</div>
      <input class="pert-act-input" type="text" data-id="${a.id}" data-field="activity" value="${escapeHtml(a.activityText || '')}" placeholder="e.g. bathing, cooking\u2026" autocomplete="off">
      <div class="pert-preds-wrapper" data-row-id="${a.id}"><div class="pert-preds-display${a.preds.length ? '' : ' empty'}" data-row-id="${a.id}" tabindex="0" role="button">${escapeHtml(predText)}</div></div>
      <input type="time" class="pert-start-input" data-id="${a.id}" data-field="start" value="${escapeHtml(startVal)}"${isFirst ? ' disabled' : ''}>
      <input class="pert-o${o < 0 ? ' invalid' : ''}" type="number" step="0.1" value="${a.o}" data-id="${a.id}" data-field="o">
      <input class="pert-m" type="number" step="0.1" value="${a.m}" data-id="${a.id}" data-field="m">
      <input class="pert-p${p < o ? ' invalid' : ''}" type="number" step="0.1" value="${a.p}" data-id="${a.id}" data-field="p">
      <input class="pert-te-input" type="number" step="0.1" value="${fmt(te, 2)}" data-id="${a.id}" data-field="te">
      <div class="pert-row-actions"><button type="button" class="pert-ins" data-insert="${a.id}" title="Insert after">+</button><button type="button" class="pert-dup" data-dup="${a.id}" title="Duplicate">&#128203;</button><button type="button" class="pert-del" data-del="${a.id}" title="Delete">&#128465;</button></div>
    </div>`;
  }).join('');
}

function renderTasksPanel() {
  const el = document.getElementById('pertTasksList');
  if (!el) return;
  if (!currentDate) { el.innerHTML = '<div class="pert-tasks-empty">Select a date to add tasks.</div>'; return; }
  if (!tasks.length) { el.innerHTML = '<div class="pert-tasks-empty">No tasks yet \u2014 click <b>+ Task</b>.</div>'; return; }
  el.innerHTML = tasks.map((t) => `<div class="pert-task-row" data-task-id="${escapeHtml(t.id)}"><input class="pert-task-name" type="text" value="${escapeHtml(t.name)}" placeholder="Task name" data-task-field="name" data-task-id="${escapeHtml(t.id)}"><input class="pert-task-time" type="text" value="${escapeHtml(t.time)}" placeholder="0.0h" data-task-field="time" data-task-id="${escapeHtml(t.id)}"><button type="button" class="pert-task-del" data-task-del="${escapeHtml(t.id)}">&#10005;</button></div>`).join('');
}

function refreshPert(skipSave = false) {
  const valid = new Set(activities.map((a) => a.id));
  activities.forEach((a) => { a.preds = a.preds.filter((pid) => pid !== a.id && valid.has(pid)); });
  if (!skipSave) saveForDate();
  renderTable();
  renderTasksPanel();
  const res = computePertAnalysis(activities, tasks, startTime);
  renderSummary(res);
  renderNetwork(res);
  const chip = document.getElementById('pertDateChip');
  if (chip) {
    if (!currentDate) chip.textContent = '\u2014';
    else {
      const [y, m, d] = currentDate.split('-').map(Number);
      chip.textContent = new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  }
  const stEl = document.getElementById('pertStartTime');
  if (stEl && document.activeElement !== stEl) stEl.value = parseStartTime(startTime) === null ? START_DEFAULT : startTime;
}

function openPredsPopover(displayEl, rowId) {
  const act = activities.find((a) => a.id === rowId);
  if (!act) return;
  if (!predsMenuEl) {
    predsMenuEl = document.createElement('div');
    predsMenuEl.className = 'pert-preds-menu';
    predsMenuEl.hidden = true;
    document.body.append(predsMenuEl);
    predsMenuEl.addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-pred-value]'); if (!cb) return;
      const curAct = activities.find((a) => a.id === openPredsRowId); if (!curAct) return;
      const val = cb.dataset.predValue;
      if (val === '__none__') { if (cb.checked) curAct.preds = []; }
      else if (cb.checked && !curAct.preds.includes(val)) curAct.preds.push(val);
      else if (!cb.checked) curAct.preds = curAct.preds.filter((pid) => pid !== val);
      saveForDate();
      refreshPert(true);
    });
  }
  openPredsRowId = rowId;
  const others = activities.filter((a) => a.id !== rowId);
  predsMenuEl.innerHTML = `<label><input type="checkbox" data-pred-value="__none__"${!act.preds.length ? ' checked' : ''}> <em>None</em></label>`
    + others.map((o) => `<label><input type="checkbox" data-pred-value="${escapeHtml(o.id)}"${act.preds.includes(o.id) ? ' checked' : ''}> ${escapeHtml(shortText(o.activityText || '(no activity)', 46))}</label>`).join('');
  PopManager.show(predsMenuEl, displayEl, { preferBelow: true, onClose: () => { openPredsRowId = null; } });
}

async function copyPertPng() {
  const svgEl = document.getElementById('pertSvg'), copyBtn = document.getElementById('pertCopyPng');
  if (!svgEl?.firstChild) { alert('Nothing to copy yet \u2014 add at least one activity first.'); return; }
  const vbAttr = svgEl.getAttribute('viewBox') || '0 0 800 600', vb = vbAttr.split(/\s+/).map(Number);
  const w = vb[2] || 800, h = vb[3] || 600;
  const res = computePertAnalysis(activities, tasks, startTime), chron = buildChronologyData(res);
  const CHRON_W = 340, GAP = 26, hasChron = chron.length > 0;
  const totalW = w + (hasChron ? GAP + CHRON_W : 0);
  const totalH = Math.max(h, hasChron ? 74 + chron.length * 44 + 60 : 0);
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--surface-2').trim() || '#ffffff';

  const clone = svgEl.cloneNode(true);
  const props = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'stroke-opacity', 'fill-opacity'];
  const srcAll = [svgEl, ...svgEl.querySelectorAll('*')], clAll = [clone, ...clone.querySelectorAll('*')];
  srcAll.forEach((el, i) => {
    const cs = getComputedStyle(el);
    clAll[i].setAttribute('style', props.map((p) => { const v = cs.getPropertyValue(p); return v ? `${p}:${v};` : ''; }).join(''));
  });
  clone.style.transform = ''; clone.style.transformOrigin = '';
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(w)); clone.setAttribute('height', String(h)); clone.setAttribute('viewBox', vbAttr);

  const svgUrl = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' }));
  if (copyBtn) copyBtn.disabled = true;
  try {
    const img = await new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = reject; im.src = svgUrl; });
    const scale = Math.min(3, Math.max(1, 16000 / Math.max(totalW, totalH)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(totalW * scale); canvas.height = Math.round(totalH * scale);
    const ctx = canvas.getContext('2d'); ctx.scale(scale, scale);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, totalW, totalH);
    ctx.drawImage(img, 0, (totalH - h) / 2, w, h);

    if (hasChron) {
      const cs = getComputedStyle(document.documentElement), isDark = ['dark', 'oled'].includes(document.documentElement.getAttribute('data-theme'));
      const x = w + GAP;
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,.12)' : 'rgba(17,24,39,.12)';
      ctx.beginPath(); ctx.moveTo(w + GAP / 2, 12); ctx.lineTo(w + GAP / 2, totalH - 12); ctx.stroke();
      ctx.fillStyle = cs.getPropertyValue('--text').trim() || '#14161b';
      ctx.font = '700 17px Inter, sans-serif'; ctx.fillText('Chronology', x + 16, 40);
      chron.forEach((e, i) => {
        const y = 78 + i * 44;
        ctx.fillStyle = e.type === 'activity' ? (cs.getPropertyValue('--accent').trim() || '#3d6bf5') : (isDark ? '#a78bfa' : '#7c3aed');
        ctx.font = '600 12.5px Inter, sans-serif'; ctx.fillText(`${String(i + 1).padStart(2, '0')}. ${shortText(e.name, 26)}`, x + 16, y);
        ctx.fillStyle = cs.getPropertyValue('--text-secondary').trim() || '#6a7280';
        ctx.font = '500 10.5px ui-monospace, monospace'; ctx.fillText(e.type === 'activity' ? `${e.startClock} \u2192 ${e.endClock}` : `@ ${e.startClock}`, x + 16, y + 15);
      });
    }
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    try {
      if (blob && navigator.clipboard?.write && globalThis.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast('\ud83d\udccb Network copied as PNG!');
        return;
      }
    } catch {}
    const dl = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = dl; a.download = `pert-network-${currentDate || 'diagram'}.png`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(dl), 4000);
    showToast('\u2b07 Network downloaded as PNG');
  } finally {
    URL.revokeObjectURL(svgUrl);
    if (copyBtn) copyBtn.disabled = false;
  }
}

export function initPert() {
  const sec = document.getElementById('pertSection');
  const tableBody = document.getElementById('pertTableBody');
  const scrollEl = document.getElementById('pertNetworkScroll');
  const stEl = document.getElementById('pertStartTime');
  const tasksEl = document.getElementById('pertTasksList');

  if (appStorage.getItem(KEYS.PERT_COLLAPSED) !== '0') sec?.classList.add('collapsed');
  document.getElementById('pertToggle')?.addEventListener('click', () => {
    sec?.classList.toggle('collapsed');
    appStorage.setItem(KEYS.PERT_COLLAPSED, sec?.classList.contains('collapsed') ? '1' : '0');
  });

  document.getElementById('pertAddBtn')?.addEventListener('click', () => {
    if (!currentDate) return;
    activities.push({ id: uid(), activityText: '', preds: [], startTime: '', o: 1, m: 2, p: 3 });
    refreshPert();
    tableBody?.querySelector(`.pert-act-input[data-id="${activities.at(-1).id}"]`)?.focus();
  });
  document.getElementById('pertExampleBtn')?.addEventListener('click', () => {
    if (!currentDate || (activities.length && !confirm('Replace the current PERT network with an example?'))) return;
    activities = [
      { id: uid(), activityText: 'Design', preds: [], startTime: '', o: 1, m: 2, p: 3 },
      { id: uid(), activityText: 'Develop', preds: [], startTime: '', o: 3, m: 5, p: 8 },
      { id: uid(), activityText: 'Test', preds: [], startTime: '', o: 2, m: 3, p: 5 },
      { id: uid(), activityText: 'Deploy', preds: [], startTime: '', o: 0.5, m: 1, p: 2 }
    ];
    for (let i = 1; i < activities.length; i++) activities[i].preds = [activities[i - 1].id];
    refreshPert();
    showToast('\u2728 Example network loaded');
  });
  document.getElementById('pertClearBtn')?.addEventListener('click', () => {
    if (!currentDate || ((activities.length || tasks.length) && !confirm('Clear all PERT activities and tasks for this date?'))) return;
    activities = []; tasks = []; refreshPert();
  });
  document.getElementById('pertCopyPng')?.addEventListener('click', copyPertPng);
  document.getElementById('pertPrintBtn')?.addEventListener('click', () => window.print());
  document.getElementById('pertExportBtn')?.addEventListener('click', () => {
    if (!currentDate) return;
    const dl = URL.createObjectURL(new Blob([JSON.stringify({ app: 'pert-network', version: 2, date: currentDate, startTime, activities, tasks }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = dl; a.download = `pert-network-${currentDate}.json`;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(dl), 4000);
    showToast('\u2b07 Network exported as JSON');
  });
  document.getElementById('pertImportBtn')?.addEventListener('click', () => {
    if (!currentDate) return;
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.onchange = () => {
      const f = inp.files?.[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const d = JSON.parse(String(r.result)); if (!Array.isArray(d?.activities)) throw new Error('Invalid format');
          activities = d.activities.map((a) => ({ id: a.id || uid(), activityText: a.activityText || '', preds: Array.isArray(a.preds) ? a.preds.slice() : [], startTime: a.startTime || '', o: numOr(a.o, 1), m: numOr(a.m, 2), p: numOr(a.p, 3) }));
          tasks = Array.isArray(d.tasks) ? d.tasks.map((t) => ({ id: t.id || uid(), name: t.name || '', time: t.time != null ? String(t.time) : '' })) : [];
          if (typeof d.startTime === 'string' && parseStartTime(d.startTime) !== null) startTime = d.startTime.slice(0, 5);
          refreshPert();
          showToast(`\u2b06 Imported ${activities.length} activities`);
        } catch (err) { alert(`Could not read that file: ${err.message}`); }
      };
      r.readAsText(f);
    };
    inp.click();
  });

  stEl?.addEventListener('input', () => {
    startTime = parseStartTime(stEl.value) === null ? START_DEFAULT : stEl.value.slice(0, 5);
    saveForDate();
    const res = computePertAnalysis(activities, tasks, startTime);
    renderSummary(res); renderNetwork(res);
  });

  document.getElementById('pertZoomIn')?.addEventListener('click', () => zoomAt(zoom * 1.2));
  document.getElementById('pertZoomOut')?.addEventListener('click', () => zoomAt(zoom / 1.2));
  document.getElementById('pertZoomFit')?.addEventListener('click', fitToView);

  if (scrollEl) {
    let pan = null;
    scrollEl.addEventListener('dblclick', (e) => {
      if (!e.target.closest('input,button,select')) fitToView();
    });
    scrollEl.addEventListener('pointerdown', (e) => {
      if ((e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('input,button,select,a')) return;
      e.preventDefault();
      pan = { id: e.pointerId, x: e.clientX, y: e.clientY, px: panX, py: panY, raf: 0, dx: 0, dy: 0 };
      scrollEl.classList.add('panning'); try { scrollEl.setPointerCapture(e.pointerId); } catch {}
    });
    scrollEl.addEventListener('pointermove', (e) => {
      if (!pan || e.pointerId !== pan.id) return;
      pan.dx = e.clientX - pan.x; pan.dy = e.clientY - pan.y;
      if (!pan.raf) {
        pan.raf = requestAnimationFrame(() => {
          if (!pan) return;
          pan.raf = 0;
          panX = pan.px + pan.dx; panY = pan.py + pan.dy;
          applyZoom();
        });
      }
    });
    const endPan = (e) => {
      if (!pan || (e && e.pointerId !== pan.id)) return;
      if (pan.raf) cancelAnimationFrame(pan.raf);
      panX = pan.px + pan.dx; panY = pan.py + pan.dy;
      applyZoom();
      try { scrollEl.releasePointerCapture(pan.id); } catch {}
      pan = null; scrollEl.classList.remove('panning');
    };
    scrollEl.addEventListener('pointerup', endPan); scrollEl.addEventListener('pointercancel', endPan);
    scrollEl.addEventListener('wheel', (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault(); zoomAt(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX, e.clientY);
    }, { passive: false });
  }

  tableBody?.addEventListener('click', (e) => {
    const ins = e.target.closest('[data-insert]');
    if (ins) {
      const idx = activities.findIndex((a) => a.id === ins.dataset.insert);
      if (idx !== -1) {
        const na = { id: uid(), activityText: '', preds: [], startTime: '', o: 1, m: 2, p: 3 };
        activities.splice(idx + 1, 0, na); refreshPert();
        tableBody.querySelector(`.pert-act-input[data-id="${na.id}"]`)?.focus();
      }
      return;
    }
    const dup = e.target.closest('[data-dup]');
    if (dup) {
      const idx = activities.findIndex((a) => a.id === dup.dataset.dup);
      if (idx !== -1) {
        const src = activities[idx], copy = { ...src, id: uid(), activityText: `${src.activityText} (copy)`, preds: src.preds.slice() };
        activities.splice(idx + 1, 0, copy); refreshPert();
        tableBody.querySelector(`.pert-act-input[data-id="${copy.id}"]`)?.focus();
      }
      return;
    }
    const del = e.target.closest('[data-del]');
    if (del) {
      const id = del.dataset.del;
      activities = activities.filter((a) => a.id !== id);
      activities.forEach((a) => { a.preds = a.preds.filter((pid) => pid !== id); });
      PopManager.hide(); refreshPert(); return;
    }
    const disp = e.target.closest('.pert-preds-display');
    if (disp) { e.stopPropagation(); openPredsPopover(disp, disp.dataset.rowId); }
  });

  tableBody?.addEventListener('input', (e) => {
    const t = e.target, act = activities.find((a) => a.id === t?.dataset?.id);
    if (!act) return;
    const f = t.dataset.field;
    if (f === 'activity') { act.activityText = t.value; saveForDate(); const r = computePertAnalysis(activities, tasks, startTime); renderSummary(r); renderNetwork(r); return; }
    if (f === 'te') {
      const tv = numOr(t.value, 0); act.o = tv; act.m = tv; act.p = tv; saveForDate();
      const row = t.closest('.pert-activity-row');
      ['o', 'm', 'p'].forEach((k) => { const i = row?.querySelector(`.pert-${k}`); if (i) i.value = tv; });
      const r = computePertAnalysis(activities, tasks, startTime); renderSummary(r); renderNetwork(r); return;
    }
    if (f === 'start' || f === 'o' || f === 'm' || f === 'p') {
      if (f === 'start') act.startTime = t.value.trim(); else act[f] = t.value;
      saveForDate();
      const teIn = t.closest('.pert-activity-row')?.querySelector('.pert-te-input');
      if (teIn && f !== 'start') teIn.value = fmt((numOr(act.o, 0) + 4 * numOr(act.m, 0) + numOr(act.p, 0)) / 6, 2);
      clearTimeout(tableInputTimer);
      tableInputTimer = setTimeout(() => { const r = computePertAnalysis(activities, tasks, startTime); renderSummary(r); renderNetwork(r); }, 240);
    }
  });

  tableBody?.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.pert-drag-handle'); if (!h) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const row = h.closest('.pert-activity-row'); if (!row) return;
    e.preventDefault();
    try { h.setPointerCapture(e.pointerId); } catch {}
    const rows = Array.from(tableBody.querySelectorAll('.pert-activity-row'));
    let rafId = 0, lastY = e.clientY, activeTarget = null;
    pointerDrag = { pointerId: e.pointerId, id: row.dataset.rowId, targetId: null, before: true };
    row.classList.add('dragging');
    const updateDropTarget = () => {
      rafId = 0;
      if (!pointerDrag) return;
      const bodyRect = tableBody.getBoundingClientRect();
      if (lastY < bodyRect.top + 28) tableBody.scrollTop -= Math.ceil((bodyRect.top + 28 - lastY) * 0.4);
      else if (lastY > bodyRect.bottom - 28) tableBody.scrollTop += Math.ceil((lastY - (bodyRect.bottom - 28)) * 0.4);
      let cand = null, before = true, bestDist = Infinity;
      for (const r of rows) {
        if (r === row) continue;
        const rc = r.getBoundingClientRect();
        const mid = rc.top + rc.height / 2;
        if (lastY >= rc.top && lastY <= rc.bottom) { cand = r; before = lastY < mid; break; }
        const d = Math.abs(lastY - mid);
        if (d < bestDist) { bestDist = d; cand = r; before = lastY < mid; }
      }
      const nextId = cand?.dataset.rowId || null;
      if (nextId !== pointerDrag.targetId || before !== pointerDrag.before || cand !== activeTarget) {
        activeTarget?.classList.remove('drop-above', 'drop-below');
        pointerDrag.targetId = nextId; pointerDrag.before = before; activeTarget = cand;
        cand?.classList.add(before ? 'drop-above' : 'drop-below');
      }
    };
    const onMove = (ev) => {
      if (!pointerDrag || ev.pointerId !== pointerDrag.pointerId) return;
      lastY = ev.clientY;
      if (!rafId) rafId = requestAnimationFrame(updateDropTarget);
    };
    const onUp = (ev) => {
      if (pointerDrag && ev && ev.pointerId !== pointerDrag.pointerId) return;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      try { h.releasePointerCapture(e.pointerId); } catch {}
      rows.forEach((n) => n.classList.remove('drop-above', 'drop-below', 'dragging'));
      if (pointerDrag?.targetId && pointerDrag.targetId !== pointerDrag.id) {
        const fi = activities.findIndex((a) => a.id === pointerDrag.id);
        if (fi !== -1) {
          const [mv] = activities.splice(fi, 1);
          let ti = activities.findIndex((a) => a.id === pointerDrag.targetId);
          if (ti !== -1) activities.splice(pointerDrag.before ? ti : ti + 1, 0, mv); else activities.push(mv);
          refreshPert();
        }
      }
      pointerDrag = null;
    };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
  });

  document.getElementById('pertAddTaskBtn')?.addEventListener('click', () => {
    if (!currentDate) return;
    tasks.push({ id: uid(), name: '', time: '' }); saveForDate(); renderTasksPanel();
    tasksEl?.querySelector(`.pert-task-name[data-task-id="${tasks.at(-1).id}"]`)?.focus();
  });
  tasksEl?.addEventListener('input', (e) => {
    const t = tasks.find((x) => x.id === e.target?.dataset?.taskId);
    if (!t || !e.target.dataset.taskField) return;
    t[e.target.dataset.taskField] = e.target.value; saveForDate();
    clearTimeout(taskInputTimer);
    taskInputTimer = setTimeout(() => { const r = computePertAnalysis(activities, tasks, startTime); renderSummary(r); renderNetwork(r); }, 240);
  });
  tasksEl?.addEventListener('click', (e) => {
    const del = e.target.closest('[data-task-del]');
    if (del) { tasks = tasks.filter((x) => x.id !== del.dataset.taskDel); refreshPert(); }
  });

  const setDate = (ds) => {
    currentDate = ds || getTodayStr();
    zoom = 1;
    loadForDate(currentDate);
    refreshPert(true);
    requestAnimationFrame(() => { if (baseW) fitToView(); });
  };
  setDate(state.selectedDateStr || getTodayStr());

  on('date:selected', (p) => setDate(p?.dateStr || null));
  on('idb:ready', () => setDate(state.selectedDateStr || currentDate));
  on('sync:applied', (p) => { if (!p?.skipActiveEditor) setDate(state.selectedDateStr || currentDate); });
  on('undo:restored', () => setDate(state.selectedDateStr || currentDate));
}
