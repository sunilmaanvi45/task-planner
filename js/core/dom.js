import { on, emit } from './store.js';

/** Hyperscript-style safe DOM builder avoiding unsafe raw string assembly. */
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

let toastTimer = null;
let savedTimer = null;

export function showToast(msg) {
  const box = document.getElementById('copyToast');
  if (!box) return;
  box.textContent = msg;
  box.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('visible'), 2600);
}

export function showSavingPending() {
  const ind = document.getElementById('saveIndicator');
  if (!ind) return;
  ind.textContent = '\u2026 Saving';
  ind.classList.add('visible', 'saving');
  clearTimeout(savedTimer);
}

export function showSaved() {
  const ind = document.getElementById('saveIndicator');
  if (!ind) return;
  ind.textContent = '\u2713 Saved';
  ind.classList.remove('saving');
  ind.classList.add('visible');
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => ind.classList.remove('visible'), 1400);
}

export function copyToClipboard(text, toastMsg = '\ud83d\udccb Path copied!') {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(toastMsg)).catch(() => fallbackCopy(text, toastMsg));
  } else fallbackCopy(text, toastMsg);
}

function fallbackCopy(text, toastMsg) {
  const ta = el('textarea', { value: text, style: { position: 'fixed', opacity: '0' } });
  document.body.append(ta);
  ta.select();
  try { document.execCommand('copy'); } catch {}
  ta.remove();
  showToast(toastMsg);
}

on('ui:toast', (m) => showToast(m));
on('ui:saving', () => showSavingPending());
on('ui:saved', () => showSaved());

/** Unified layered modal stack with deterministic Escape dismissal & backdrop close. */
export const ModalStack = {
  stack: [],
  open(overlayId, onClose) {
    const ov = typeof overlayId === 'string' ? document.getElementById(overlayId) : overlayId;
    if (!ov) return;
    ov.classList.remove('hidden');
    ov.classList.add('active', 'visible');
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
  closeTop() {
    const top = this.top();
    if (!top) return false;
    this.close(top.el);
    return true;
  }
};

/** Single viewport-aware popover manager (Decks, Eisen Presets, Eisen Filter, PERT Predecessors). */
export const PopManager = {
  active: null,
  show(menuEl, anchorEl, { preferBelow = true, alignRight = false, onClose = null } = {}) {
    this.hide();
    if (!menuEl || !anchorEl) return;
    menuEl.hidden = false;
    menuEl.style.display = 'flex';
    menuEl.style.position = 'fixed';
    menuEl.style.zIndex = '99999';
    const ar = anchorEl.getBoundingClientRect();
    const mr = menuEl.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    let top = preferBelow ? ar.bottom + 4 : ar.top - mr.height - 4;
    if (top + mr.height > vh - 10) top = Math.max(8, ar.top - mr.height - 4);
    let left = alignRight ? ar.right - mr.width : ar.left;
    left = Math.max(8, Math.min(vw - mr.width - 8, left));
    menuEl.style.top = `${top}px`;
    menuEl.style.left = `${left}px`;
    this.active = { menuEl, anchorEl, onClose };
  },
  isOpen() {
    return Boolean(this.active);
  },
  closeCurrent() {
    this.hide();
  },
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
  const p = new Promise((res, rej) => {
    const s = el('script', { src, onLoad: () => res(), onError: () => rej(new Error(`Failed to load ${src}`)) });
    document.head.append(s);
  });
  loadedScripts.set(src, p);
  return p;
}

/** Parameterized offscreen snapshot canvas helper shared across Tasks PNG, Eisen PNG, PERT PNG & PDF. */
export async function exportElementPng(element, filename, { scale = 2.5, width = null, clonePrepare = null } = {}) {
  if (!globalThis.html2canvas) {
    await loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  }
  const holder = el('div', {
    style: { position: 'fixed', left: '-10000px', top: '0', zIndex: '-1', ...(width ? { width: `${width}px` } : {}) }
  });
  const clone = element.cloneNode(true);
  clonePrepare?.(clone);
  holder.append(clone);
  document.body.append(holder);
  try {
    const rect = holder.getBoundingClientRect();
    const safeScale = Math.min(scale, 16000 / Math.max(rect.width || 1, rect.height || 1));
    const canvas = await globalThis.html2canvas(holder, {
      scale: Math.max(1, safeScale),
      useCORS: true,
      backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--card-bg').trim() || '#ffffff'
    });
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    try {
      if (blob && navigator.clipboard?.write && globalThis.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        emit('ui:toast', '\ud83d\udcf8 Image copied to clipboard!');
        return;
      }
    } catch {}
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    emit('ui:toast', `\ud83d\udcbe Downloaded ${filename}`);
  } finally {
    holder.remove();
  }
}

export async function exportContainerPdf(container, filename) {
  await Promise.all([
    globalThis.html2canvas ? null : loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'),
    globalThis.jspdf?.jsPDF ? null : loadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
  ]);
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#f2f3f6';
  const canvas = await globalThis.html2canvas(container, { scale: 2, useCORS: true, backgroundColor: bg });
  const { jsPDF } = globalThis.jspdf;
  const pdf = new jsPDF({
    orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
    unit: 'px',
    format: [canvas.width, canvas.height]
  });
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, canvas.width, canvas.height);
  pdf.save(filename);
}
