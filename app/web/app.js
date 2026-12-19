'use strict';
/* PixelParfait interface (by 009Yann) */
const T = window.PP_TOKEN;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SYS_REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
let REDUCED = SYS_REDUCED;          // also on when "Reduce motion" is switched on in Settings

const ICONS = {
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/>',
  usb: '<rect x="7" y="9" width="10" height="13" rx="2"/><path d="M9 9V3h6v6M10.5 5.5h.01M13.5 5.5h.01"/>',
  drive: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 14h.01M11 14h6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  tag: '<path d="M3 4v7l10 10 8-8L11 3H4z"/><circle cx="7.5" cy="7.5" r="1.4" fill="currentColor"/>',
  albums: '<rect x="6" y="7" width="15" height="12" rx="2"/><path d="M3 15V6a2 2 0 0 1 2-2h11"/><path d="M6 16l4-4 3 3 2-2 6 5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  gear: '<path d="M12.200 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.700l-.4.300a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.700.700l-.2.4a2 2 0 0 0 .700 2.700l.2.1a2 2 0 0 1 1 1.700v.5a2 2 0 0 1-1 1.700l-.2.1a2 2 0 0 0-.700 2.700l.2.4a2 2 0 0 0 2.700.700l.2-.1a2 2 0 0 1 2 0l.4.300a2 2 0 0 1 1 1.700V20a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.700l.4-.300a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.700-.700l.2-.4a2 2 0 0 0-.700-2.700l-.2-.1a2 2 0 0 1-1-1.700v-.5a2 2 0 0 1 1-1.700l.2-.1a2 2 0 0 0 .700-2.700l-.2-.4a2 2 0 0 0-2.700-.700l-.2.1a2 2 0 0 1-2 0l-.4-.300a2 2 0 0 1-1-1.700V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  kbd: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  disk: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.700 3.600 3 8 3s8-1.300 8-3V5M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12l5 5 9-10"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  speaker: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.500a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9l5 6M21 9l-5 6"/>',
  open: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.3-5.700M20 4v5h-5"/>',
  flip: '<path d="M12 3v18M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.5"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  gauge: '<path d="M4.500 17.500a8.500 8.500 0 1 1 15 0"/><path d="M12 14l4.500-5"/>',
  loop: '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  nextv: '<path d="M5 5l10 7-10 7z" fill="currentColor"/><path d="M19 5v14"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9.500h4M3 14.500h4M17 9.500h4M17 14.500h4"/>',
  scissors: '<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8 8.500L20 17M8 15.500L20 7"/>',
  crop: '<path d="M7 3v14h14M3 7h14v14"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
  back10: '<path d="M4 12a8 8 0 1 0 2.300-5.700M4 4v5h5"/><text x="12.500" y="15.600" text-anchor="middle" font-size="8" font-weight="800" fill="currentColor" stroke="none" font-family="sans-serif">10</text>',
  fwd10: '<path d="M20 12a8 8 0 1 1-2.300-5.700M20 4v5h-5"/><text x="11.500" y="15.600" text-anchor="middle" font-size="8" font-weight="800" fill="currentColor" stroke="none" font-family="sans-serif">10</text>',
  skipb: '<path d="M4 12a8 8 0 1 0 2.300-5.700M4 4v5h5"/>', skipf: '<path d="M20 12a8 8 0 1 1-2.300-5.700M20 4v5h-5"/>',
  unfull: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>', pause: '<path d="M9 5v14M15 5v14" stroke-width="3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500V5M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M5.300 18.700l1.800-1.800M16.900 7.100l1.800-1.800"/>',
  moonf: '<path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z" fill="currentColor"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.700M20 4v5h-5"/>', pin: '<path d="M12 17v4M8 3h8l-1 6 3 4H6l3-4z"/>',
  eyeoff: '<path d="M3 3l18 18"/><path d="M10.600 5.100A10 10 0 0 1 12 5c5 0 9 4.500 10 7-.4 1-1.200 2.300-2.400 3.500M6.600 6.600C4.400 8 2.800 10.200 2 12c1 2.500 5 7 10 7 1.900 0 3.600-.6 5-1.500"/><path d="M9.900 9.900a3 3 0 0 0 4.200 4.200"/>',
  eyeon: '<path d="M2 12c1-2.500 5-7 10-7s9 4.500 10 7c-1 2.500-5 7-10 7S3 14.500 2 12z"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.700-1.500"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>', restore: '<path d="M4 12a8 8 0 1 0 2.300-5.700M4 4v5h5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const ico = (n, s = 16, extra = '') => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${ICONS[n] || ''}</svg>`;
const heartIco = (s, on) => ico('heart', s, on ? 'style="fill:currentColor"' : '');

async function api(path, body) {
  const opt = { headers: { 'X-PP-Token': T } };
  if (body !== undefined) { opt.method = 'POST'; opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  const r = await fetch(path, opt);
  let j = {};
  try { j = await r.json(); } catch (e) { /* not json */ }
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}
const enc = encodeURIComponent;
// mods.js is loaded after this file; these calls do nothing until it is there.
const modsHook = (fn, ...a) => { const f = window[fn]; if (typeof f === 'function') { try { f(...a); } catch (e) { console.warn(e); } } };
const thumbUrl = (it, s = 360) => `/thumb?t=${T}&s=${s}&v=${Math.round(it.m)}&p=${enc(it.p)}`;
const fileUrl = it => `/file?t=${T}&v=${Math.round(it.m)}&p=${enc(it.p)}`;
const fmtDur = s => { s = Math.max(0, Math.round(s || 0)); const m = Math.floor(s / 60); return (m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const fmtSize = b => b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
const baseName = p => p.split(/[\\/]/).pop();
const dirName = p => { const i = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\')); return i <= 0 ? p.slice(0, i + 1) : (/^[A-Za-z]:$/.test(p.slice(0, i)) ? p.slice(0, i + 1) : p.slice(0, i)); };

const S = {
  st: null, view: 'library', filter: 'all', sort: 'new', q: '', hsub: 'all',
  items: [], total: 0, tiles: [], shown: 0, folder: null, fdata: null, loading: false, gen: 0,
  sel: new Set(), anchor: -1, drag: null, pv: {},
  tree: { open: new Set(), kids: new Map() },
};
const FILTERS = { albums: 'Albums', tags: 'Tags', all: 'All media', photos: 'Photos', videos: 'Videos', favphotos: 'Favorite photos', favvideos: 'Favorite videos', trash: 'Trash', hidden: 'Hidden' };
const inHidden = () => S.view === 'library' && S.filter === 'hidden';

/* ------------------------------------------------------------------ toast */
function toast(msg, err) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, err ? 4200 : 2200);
}
const fail = e => { console.warn(e); toast(e.message || String(e), true); };

/* ----------------------------------------------------------------- sounds */
const Snd = {
  ctx: null, buf: {}, wantStartup: true, gate: false, lastHover: 0,
  async init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      await Promise.all(['startup', 'favorite', 'trash', 'open', 'switch', 'click', 'hover', 'hide', 'unlock'].map(async n => {
        const data = await (await fetch(`/static/sounds/${n}.wav`)).arrayBuffer();
        this.buf[n] = await this.ctx.decodeAudioData(data);
      }));
      if (this.ctx.state === 'running') this.startup();
    } catch (e) { console.warn('sound unavailable', e); }
  },
  // The chime waits for the mods: a look pack's own startup sound has to be loaded before it plays.
  startup() { if (this.wantStartup && this.gate && this.buf.startup) { this.wantStartup = false; this.play('startup'); } },
  openGate() { if (this.gate) return; this.gate = true; if (this.ctx && this.ctx.state === 'running') this.startup(); },
  unlock() {
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') this.ctx.resume().then(() => this.startup()).catch(() => {});
    else this.startup();
  },
  play(name, preview) {             // preview: the ▶ buttons in Settings play even a switched-off sound
    const set = S.st && S.st.settings;
    if (!this.ctx || !this.buf[name] || !set || this.ctx.state !== 'running') return;
    if (!preview && (set.muted || (set.sndOff || []).includes(name))) return;
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = this.buf[name];
    gain.gain.value = clamp(set.volume / 100, 0, 1);
    src.connect(gain).connect(this.ctx.destination);
    src.start();
  },
};
document.addEventListener('pointerdown', () => Snd.unlock(), true);
document.addEventListener('keydown', () => Snd.unlock(), true);
// One small sound for every press, a whisper for every hover. data-snd overrides; "none" stays silent.
document.addEventListener('click', e => {
  const b = e.target.closest('button, .tile, [role=button]');
  if (!b || b.disabled) return;
  const s = b.dataset.snd || 'click';
  if (s !== 'none') Snd.play(s);
}, true);
document.addEventListener('mouseover', e => {
  const b = e.target.closest('button, .tile');
  if (!b || b.contains(e.relatedTarget) || b.dataset.snd === 'none' && b.classList.contains('nav')) return;
  const now = performance.now();
  if (now - Snd.lastHover > 70) { Snd.lastHover = now; Snd.play('hover'); }
});

/* ------------------------------------------------------------ menus, prompt */
function closeMenu() { const m = $('#menu'); m.hidden = true; m.classList.remove('apick', 'tpick'); }
function showMenu(x, y, items) {
  const m = $('#menu');
  m.classList.remove('apick', 'tpick');
  m.innerHTML = items.map((it, i) => it === '-' ? '<hr>' : it.cap ? `<div class="mcap">${esc(it.cap)}</div>` :
    `<button class="mi${it.danger ? ' danger' : ''}" role="menuitem" data-i="${i}"${it.snd ? ` data-snd="${it.snd}"` : ''}>${it.html || ico(it.icon || 'right')}<span>${esc(it.label)}</span>${it.kb ? `<span class="kb">${esc(it.kb)}</span>` : ''}</button>`).join('');
  m.hidden = false;
  const r = { width: m.offsetWidth, height: m.offsetHeight };    // not getBoundingClientRect: the pop-in animation shrinks it
  m.style.left = clamp(x, 8, innerWidth - r.width - 8) + 'px';
  m.style.top = clamp(y, 8, innerHeight - r.height - 8) + 'px';
  m.onclick = e => {
    const b = e.target.closest('.mi');
    if (!b) return;
    closeMenu();
    const it = items[+b.dataset.i];
    if (it && it.act) Promise.resolve(it.act(e)).catch(fail);
  };
  const first = $('.mi', m); if (first) first.focus({ preventScroll: true });
}
document.addEventListener('pointerdown', e => { if (!e.target.closest('#menu')) closeMenu(); }, true);
window.addEventListener('blur', closeMenu);

let askDone = null;
function ask(title, value = '', ok = 'OK') {
  return new Promise(res => {
    $('#dlgTitle').textContent = title; $('#dlgOk').textContent = ok;
    const inp = $('#dlgInput'); inp.value = value;
    $('#modal').hidden = false;
    inp.focus();
    const dot = value.lastIndexOf('.');
    inp.setSelectionRange(0, dot > 0 ? dot : value.length);
    askDone = v => { askDone = null; $('#modal').hidden = true; res(v); };
  });
}
$('#dialog').addEventListener('submit', e => { e.preventDefault(); if (askDone) askDone($('#dlgInput').value.trim() || null); });
$('#dlgCancel').addEventListener('click', () => askDone && askDone(null));
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal' && askDone) askDone(null); });

/* ------------------------------------------------------------------ state */
async function getState() {         // a fresh copy from the engine, with settings not yet saved laid on top
  const st = await api('/api/state');
  Object.assign(st.settings, pendingSet);
  return st;
}
async function refreshState() {
  S.st = await getState();
  renderSide();
  renderHeadCount();
}
let saveTimer = 0;
let pendingSet = {};                // changes not saved yet: they survive a refresh in the meantime
function saveSettings(patch) {
  Object.assign(S.st.settings, patch);
  Object.assign(pendingSet, patch);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const sent = { ...pendingSet };
    api('/api/settings', sent).then(() => { for (const k in sent) if (pendingSet[k] === sent[k]) delete pendingSet[k]; }).catch(fail);
  }, 250);
}

/* ----------------------------------------------------------- sidebar width */
const SIDE_MIN = 226, SIDE_MAX = 452;
function sideWidth(w) {
  w = clamp(+w || SIDE_MIN, SIDE_MIN, SIDE_MAX);
  const side = $('#side');
  side.style.width = w + 'px';
  side.classList.toggle('wide', w >= SIDE_MAX);
  return w;
}
$('#side').addEventListener('pointerdown', e => {
  const g = e.target.closest('#sideGrip');
  if (!g || e.button !== 0) return;
  e.preventDefault();
  const side = $('#side'), left = side.getBoundingClientRect().left;
  g.setPointerCapture(e.pointerId);
  document.body.classList.add('resizing');
  let w = side.offsetWidth;
  const move = ev => { w = sideWidth(ev.clientX - left); };
  const up = () => { g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); document.body.classList.remove('resizing'); saveSettings({ sideW: w }); };
  g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
});
$('#side').addEventListener('dblclick', e => { if (e.target.closest('#sideGrip')) { sideWidth(SIDE_MIN); saveSettings({ sideW: SIDE_MIN }); } });
// Plugged-in drives come and go: while the Folders view is open, look every few seconds.
setInterval(async () => {
  if (S.view !== 'folders' || document.hidden || !S.st) return;
  try {
    const d = await api('/api/drives');
    if (JSON.stringify(d.map(x => [x.path, x.name])) !== JSON.stringify((S.st.drives || []).map(x => [x.path, x.name]))) { S.st.drives = d; renderSide(); }
  } catch (e) { /* the next look will tell */ }
}, 4000);

/* ------------------------------------------------- size and sort, per page */
// Every page (each folder, each library section, each album) keeps its own thumbnail size and sort
// order. Pages that were never changed use the default size from Settings and Newest first.
const pageKey = () => S.view === 'library' ? 'lib:' + S.filter : S.view === 'folders' && S.folder ? 'dir:' + S.folder : null;
const pageSize = () => { const v = S.pv[pageKey()]; return (v && v.size) || S.st.settings.tile || 180; };
const pageSort = key => { const v = S.pv[key]; return v && SORTS[v.sort] ? v.sort : 'new'; };
function applySize() {
  document.documentElement.style.setProperty('--tile', pageSize() + 'px');
  const r = $('#size');
  if (r && +r.value !== pageSize()) r.value = pageSize();
}
const pvTimers = {};
function savePage(patch) {
  const key = pageKey();
  if (!key) return;
  S.pv[key] = { ...(S.pv[key] || {}), ...patch };
  clearTimeout(pvTimers[key]);
  pvTimers[key] = setTimeout(() => api('/api/pageview', { key, ...S.pv[key] }).catch(fail), 'size' in patch ? 300 : 0);
}
function setPageSize(v) {
  v = clamp(Math.round(v), 110, 320);
  savePage({ size: v });
  applySize();
}

/* ---------------------------------------------------------------- sidebar */
function renderSide() {
  const side = $('#side'), c = S.st.counts;
  const keep = $('.list', side) ? $('.list', side).scrollTop : 0;
  let h = '<div class="list">';
  if (S.view !== 'folders') {
    const lib = S.view === 'library';
    const row = (f, icon, n) => `<button class="navrow${lib && S.filter === f ? ' on' : ''}" data-filter="${f}" data-snd="switch">${icon}<span class="nm">${FILTERS[f]}</span>${n == null ? '' : `<span>${n.toLocaleString()}</span>`}</button>`;
    h += '<div class="cap">LIBRARY</div>' + row('all', ico('grid', 18), c.all) + row('photos', ico('image', 18), c.photos) + row('videos', ico('video', 18), c.videos)
      + row('favphotos', `<span class="heart">${heartIco(18, true)}</span>`, c.favphotos) + row('favvideos', `<span class="heart">${heartIco(18, true)}</span>`, c.favvideos)
      + row('trash', ico('trash', 18), c.trash);
    const hs = S.st.hidden || {};
    if (S.st.settings.hiddenSide !== false || lib && S.filter === 'hidden') h += `<button class="navrow${lib && S.filter === 'hidden' ? ' on' : ''}" data-filter="hidden"${S.filter === 'hidden' ? '' : ' data-drop="hidden:"'} data-snd="switch">${ico('eyeoff', 18)}<span class="nm">Hidden</span>${hs.open ? `<span>${(hs.count || 0).toLocaleString()}</span>` : `<span class="lockic" title="Locked">${ico('lock', 15)}</span>`}</button>`;
    h += '<div class="cap">ALBUMS</div>';
    const recent = recentAlbums(3), inAlbum = lib && S.filter.startsWith('album:');
    const allOn = lib && (S.filter === 'albums' || inAlbum && !recent.some(a => S.filter === 'album:' + a.id));
    h += `<button class="navrow${allOn ? ' on' : ''}" data-filter="albums" data-snd="switch">${ico('albums', 18)}<span class="nm">All albums</span><span>${S.st.albums.length.toLocaleString()}</span></button>`;
    if (recent.length) h += '<div class="subcap">RECENT</div>';
    for (const a of recent) {
      const cover = a.cover ? `<img class="cover" alt="" src="${thumbUrl({ p: a.cover, m: 0 }, 96)}">` : '<span class="cover"></span>';
      h += `<button class="navrow${lib && S.filter === 'album:' + a.id ? ' on' : ''}" data-filter="album:${a.id}" data-drop="album:${a.id}" data-album="${a.id}" data-snd="switch">${cover}<span class="nm">${esc(a.name)}</span><span>${a.count}</span></button>`;
    }
    h += `<button class="navrow dashed" id="newAlbum">${ico('plus', 18)}<span class="nm">New album</span></button>`;
    h += '<div class="cap">TAGS</div>';
    h += `<button class="navrow${lib && (S.filter === 'tags' || S.filter.startsWith('tags:')) ? ' on' : ''}" data-filter="tags" data-snd="switch">${ico('tag', 18)}<span class="nm">All tags</span><span>${(S.st.tags || []).length.toLocaleString()}</span></button>`;
  } else {
    const pins = (S.st.settings.pinned || []).map(p => ({ name: baseName(p) || p, path: p, pin: true }));
    if (pins.length) h += '<div class="cap">PINNED</div>' + pins.map(r => treeRow(r, 0, true)).join('');
    h += '<div class="cap">FOLDERS</div>' + S.st.roots.filter(r => r.path === S.st.home || r.path === '/').map(r => treeRow(r, 0)).join('');
    const drives = S.st.drives || [];
    if (drives.length) h += '<div class="cap">DRIVES</div>' + drives.map(d => treeRow({ ...d, icon: d.kind === 'usb' ? 'usb' : d.kind === 'network' ? 'globe' : 'drive', note: d.total ? fmtSize(d.total) : '' }, 0)).join('');
    h += `<button class="navrow dashed" id="pinBtn">${ico('pin', 18)}<span class="nm">${(S.st.settings.pinned || []).includes(S.folder) ? 'Unpin this folder' : 'Pin this folder'}</span></button>`;
  }
  side.innerHTML = h + '</div>'
    + `<span id="sideGrip" role="separator" aria-orientation="vertical" aria-label="Sidebar width" title="Drag to resize. Double-click to reset."></span>`
    + `<button class="btn setbtn${S.view === 'settings' ? ' on' : ''}" id="setBtn" data-snd="switch">${ico('gear', 17)}Settings</button>`;
  $('.list', side).scrollTop = keep;
}
function treeRow(d, depth, flat) {
  const open = !flat && S.tree.open.has(d.path), kids = S.tree.kids.get(d.path);
  let h = `<button class="navrow${S.folder === d.path ? ' on' : ''}" data-folder="${esc(d.path)}" data-drop="folder:${esc(d.path)}" style="padding-left:${8 + depth * 14}px" data-snd="switch" title="${esc(d.path)}">`
    + (flat ? '<span class="chev"></span>' : `<span class="chev${open ? ' open' : ''}" data-chev="${esc(d.path)}">${ico('right', 14)}</span>`)
    + `${ico(d.icon || 'folder', 18)}<span class="nm">${esc(d.name)}</span>${d.note ? `<span class="dnote">${esc(d.note)}</span>` : ''}</button>`;
  if (open && kids) h += kids.map(k => treeRow(k, depth + 1)).join('');
  return h;
}
async function toggleTree(path, force) {
  const open = force !== undefined ? force : !S.tree.open.has(path);
  if (open) {
    S.tree.open.add(path);
    if (!S.tree.kids.has(path)) {
      try { S.tree.kids.set(path, (await api('/api/folder?path=' + enc(path))).dirs); } catch (e) { S.tree.kids.set(path, []); }
    }
  } else S.tree.open.delete(path);
  renderSide();
}
$('#side').addEventListener('click', e => {
  const chev = e.target.closest('[data-chev]');
  if (chev) { e.stopPropagation(); toggleTree(chev.dataset.chev).catch(fail); return; }
  const row = e.target.closest('.navrow');
  if (e.target.closest('#muteBtn')) { saveSettings({ muted: !S.st.settings.muted }); renderSide(); return; }
  if (e.target.closest('#setBtn')) return void setView('settings').catch(fail);
  if (!row) return;
  if (row.id === 'newAlbum') return void newAlbum([]).catch(fail);
  if (row.id === 'pinBtn') {
    const pins = new Set(S.st.settings.pinned || []);
    pins.has(S.folder) ? pins.delete(S.folder) : pins.add(S.folder);
    saveSettings({ pinned: [...pins] }); renderSide(); return;
  }
  if (row.dataset.filter) { S.filter = row.dataset.filter; setView('library').catch(fail); }
  else if (row.dataset.folder) openFolder(row.dataset.folder).catch(fail);
});
$('#side').addEventListener('input', e => { if (e.target.id === 'vol') saveSettings({ volume: +e.target.value }); });
$('#side').addEventListener('change', e => { if (e.target.id === 'vol') Snd.play('click'); });
$('#side').addEventListener('contextmenu', e => {
  const row = e.target.closest('.navrow');
  if (!row) return;
  e.preventDefault();
  if (row.dataset.album) albumMenu(+row.dataset.album, e.clientX, e.clientY, false);
  else if (row.dataset.folder) {
    const p = row.dataset.folder;
    showMenu(e.clientX, e.clientY, [
      { label: 'Open in new tab', icon: 'plus', act: () => tabOpen({ view: 'folders', folder: p }, false) },
      { label: 'Rename folder', icon: 'edit', act: () => renameFolder(p) },
      { label: 'Open in file manager', icon: 'open', act: () => api('/api/open', { path: p }) },
    ]);
  } else if (row.dataset.filter) {
    const f = row.dataset.filter;
    showMenu(e.clientX, e.clientY, [{ label: 'Open in new tab', icon: 'plus', act: () => tabOpen({ view: 'library', filter: f }, false) }]);
  }
});
function albumMenu(id, x, y, withOpen) {
  const a = S.st.albums.find(z => z.id === id);
  if (!a) return;
  showMenu(x, y, [
    ...(withOpen ? [{ label: 'Open', icon: 'open', act: () => { S.filter = 'album:' + id; return loadLibrary(); } }] : []),
    { label: 'Open in new tab', icon: 'plus', act: () => tabOpen({ view: 'library', filter: 'album:' + id }, false) },
    { label: 'Rename album', icon: 'edit', act: async () => {
      const n = await ask('Rename album', a.name, 'Rename');
      if (!n) return;
      await api('/api/album/rename', { id, name: n }); await refreshState();
      if (S.view === 'library' && S.filter === 'albums') renderAlbums(true); else renderHead();
      renderTabs();
    } },
    { label: 'Delete album (photos stay)', icon: 'x', danger: true, act: async () => {
      await api('/api/album/delete', { id });
      if (S.filter === 'album:' + id) S.filter = 'albums';
      for (const t of Tabs.list) if (t.id !== Tabs.active && t.filter === 'album:' + id) t.filter = 'albums';
      await loadLibrary(true); toast('Album removed. Its photos were not touched.');
    } },
  ]);
}
// The albums used most recently (opened, created or added to), newest first.
const recentAlbums = n => S.st.albums.filter(a => a.used).sort((a, b) => b.used - a.used || a.name.localeCompare(b.name)).slice(0, n);
async function renameFolder(p) {
  const n = await ask('Rename folder', baseName(p), 'Rename');
  if (!n) return;
  const r = await api('/api/rename', { path: p, name: n });
  S.tree.kids.clear();
  for (const o of [...S.tree.open]) if (o === p || o.startsWith(p + S.st.sep)) { S.tree.open.delete(o); S.tree.open.add(r.path + o.slice(p.length)); }
  if (S.folder && (S.folder === p || S.folder.startsWith(p + S.st.sep))) S.folder = r.path + S.folder.slice(p.length);
  await refreshState();
  for (const o of S.tree.open) await toggleTree(o, true);
  if (S.view === 'folders') await openFolder(S.folder);
  toast('Folder renamed');
}

/* ------------------------------------------------- back / forward history */
// Every tab keeps its own history (up to 50 steps), so Back and Forward never jump to another
// tab. Switching tabs is not a step. Histories are saved with the tabs and survive a restart.
let restoring = 0;
const HIST_MAX = 50;
const locNow = () => ({ view: S.view, filter: S.filter, folder: S.folder,
  viewer: V.open && cur() ? (inHidden() ? 'hidden' : cur().p) : null });   // never keep hidden file names
const locSig = l => l ? [l.view, l.view === 'library' ? l.filter : l.view === 'folders' ? l.folder : '', l.viewer ? 1 : 0].join('|') : '';
function pushNav() {
  if (restoring) return;
  const t = tabCur();
  if (!t) return;
  const l = locNow();
  if (!Array.isArray(t.hist) || !t.hist.length) { t.hist = [l]; t.pos = 0; }
  else if (locSig(l) === locSig(t.hist[t.pos])) t.hist[t.pos] = l;
  else {
    t.hist.splice(t.pos + 1);
    t.hist.push(l);
    if (t.hist.length > HIST_MAX) t.hist.splice(0, t.hist.length - HIST_MAX);
    t.pos = t.hist.length - 1;
  }
  saveTabs();
}
async function navTo(i) {
  const t = tabCur();
  if (!t || !t.hist || !t.hist[i]) return;
  const st = t.hist[i];
  t.pos = i;
  saveTabs();
  restoring++;
  try {
    closeMenu();
    if (askDone) askDone(null);
    if (V.open) vClose(true, true);
    const same = st.view === S.view && (st.view === 'library' ? st.filter === S.filter : st.view === 'settings' || st.folder === S.folder);
    if (!same) {
      if (st.view === 'library') { S.filter = st.filter; await setView('library'); }
      else if (st.view === 'settings') await setView('settings');
      else { S.folder = st.folder; await setView('folders'); }
      Snd.play('switch');
    }
    if (st.viewer && st.viewer !== 'hidden') {
      const k = S.items.findIndex(x => x.p === st.viewer);
      if (k >= 0) { while (S.shown <= k) appendTiles(); vOpen(k); }
    }
  } catch (err) { fail(err); } finally { restoring--; }
}
function goBack() {
  const t = tabCur();
  if (t && t.hist && t.pos > 0) return void navTo(t.pos - 1);
  if (V.open) return vClose(true, true);
  if (S.view === 'folders' && S.fdata && S.fdata.parent) return void openFolder(S.fdata.parent).catch(fail);
  if (S.view === 'library' && S.filter.startsWith('album:')) { S.filter = 'albums'; loadLibrary().catch(fail); }
  else if (S.view === 'library' && S.filter.startsWith('tags:')) { S.filter = 'tags'; loadLibrary().catch(fail); }
}
function goForward() {
  const t = tabCur();
  if (t && t.hist && t.pos < t.hist.length - 1) navTo(t.pos + 1);
}
// The mouse's side buttons and Alt+Left/Right are the browser's own Back/Forward. The window keeps
// three entries in the browser's history and sits on the middle one: a step to either side is turned
// into Back or Forward in the current tab, and the window returns to the middle.
const Trap = { settle: 0, mouse: 0, pop: 0 };
function trapInit() {
  history.replaceState({ pp: 0 }, '');
  history.pushState({ pp: 1 }, '');
  history.pushState({ pp: 2 }, '');
  Trap.settle++;
  history.back();
}
window.addEventListener('popstate', e => {
  const st = e.state || {};
  if (st.pp === 1) { if (Trap.settle) Trap.settle--; return; }
  if (st.pp !== 0 && st.pp !== 2) return;
  Trap.settle++;
  if (st.pp === 0) history.forward(); else history.back();
  if (Date.now() - Trap.mouse < 500) return;      // the side button was already handled below
  Trap.pop = Date.now();
  if (st.pp === 0) goBack(); else goForward();
});
document.addEventListener('mouseup', e => {
  if (e.button !== 3 && e.button !== 4) return;
  e.preventDefault();
  if (Date.now() - Trap.pop < 500) return;        // the browser got there first
  Trap.mouse = Date.now();
  if (e.button === 3) goBack(); else goForward();
});

/* ------------------------------------------------------------------- tabs */
const Tabs = { list: [], active: 0, seq: 1 };
const tabCur = () => Tabs.list.find(t => t.id === Tabs.active);
function tabSave() {
  const t = tabCur();
  if (t) Object.assign(t, { view: S.view, filter: S.filter, folder: S.folder, sort: S.sort, scroll: $('#scroll').scrollTop });
}
function tabTitle(t) {
  if (t.view === 'settings') return 'Settings';
  if (t.view === 'folders') return t.folder === S.st.home ? 'Home' : (baseName(t.folder || '') || t.folder || 'Folder');
  if (t.filter.startsWith('album:')) { const a = S.st.albums.find(x => 'album:' + x.id === t.filter); return a ? a.name : 'Album'; }
  if (t.filter.startsWith('tags:')) return tagTitle(t.filter);
  return FILTERS[t.filter] || 'Library';
}
function renderTabs() {
  const one = Tabs.list.length < 2;
  $('#tabs').innerHTML = Tabs.list.map(t => {
    const on = t.id === Tabs.active, title = tabTitle(t), icon = t.view === 'settings' ? 'gear' : t.view === 'folders' ? 'folder' : /^fav/.test(t.filter) ? 'heart' : t.filter === 'videos' ? 'video' : t.filter === 'trash' ? 'trash' : t.filter === 'hidden' ? 'eyeoff' : t.filter === 'all' ? 'grid' : t.filter === 'albums' ? 'albums' : /^tags/.test(t.filter) ? 'tag' : 'image';
    return `<div class="tab${on ? ' on' : ''}" data-tab="${t.id}"${t.view === 'folders' && !on ? ` data-drop="folder:${esc(t.folder)}"` : ''} title="${esc(t.view === 'folders' ? t.folder : title)}">`
      + `<button class="tabb" data-snd="switch" aria-pressed="${on}">${ico(icon)}<span>${esc(title)}</span></button>`
      + (one ? '' : `<button class="tabx" aria-label="Close tab ${esc(title)}">${ico('x', 12)}</button>`) + '</div>';
  }).join('') + `<button class="round lite" id="tabNew" aria-label="New tab" title="New tab">${ico('plus', 14)}</button>`;
  saveTabs();
}
function saveTabs() {
  const saved = Tabs.list.map(t => ({ view: t.view, filter: t.filter, folder: t.folder, sort: t.sort, hist: t.hist || [], pos: t.pos || 0 }));
  const idx = Tabs.list.findIndex(t => t.id === Tabs.active);
  if (JSON.stringify(saved) !== JSON.stringify(S.st.settings.tabs) || idx !== S.st.settings.activeTab) saveSettings({ tabs: saved, activeTab: idx });
}
function cleanHist(h) {                    // a saved history, checked before it is trusted
  if (!Array.isArray(h)) return [];
  return h.filter(l => l && (l.view === 'library' && typeof l.filter === 'string' || l.view === 'folders' && typeof l.folder === 'string' || l.view === 'settings'))
    .slice(-HIST_MAX).map(l => ({ view: l.view, filter: typeof l.filter === 'string' ? l.filter : 'all', folder: typeof l.folder === 'string' ? l.folder : null,
      viewer: typeof l.viewer === 'string' ? l.viewer : null }));
}
function tabAdd(loc, at) {
  const hist = cleanHist(loc.hist);
  const t = { id: Tabs.seq++, view: loc.view || 'library', filter: loc.filter || 'all', folder: loc.folder || S.st.home, sort: loc.sort || 'new', scroll: 0,
    hist, pos: clamp(loc.pos | 0, 0, Math.max(0, hist.length - 1)) };
  Tabs.list.splice(at === undefined ? Tabs.list.length : at, 0, t);
  return t;
}
async function restoreScroll(top) {
  const sc = $('#scroll');
  for (let k = 0; k < 12 && top && sc.scrollHeight < top + sc.clientHeight && (S.shown < S.items.length || S.items.length < S.total); k++) await loadMore();
  sc.scrollTop = top || 0;
}
async function tabGo(id, skipSave) {
  const t = Tabs.list.find(x => x.id === id);
  if (!t || id === Tabs.active) return;
  if (V.open) vClose(true, true);
  if (!skipSave) tabSave();
  Tabs.active = id;
  Object.assign(S, { view: t.view, filter: t.filter, folder: t.folder, sort: t.sort, q: '' });
  $('#search').value = '';
  const top = t.scroll;
  renderTabs();
  try { await setView(S.view); } catch (e) { fail(e); S.filter = 'all'; await setView('library'); }
  await restoreScroll(top);
}
function tabOpen(loc, activate) {       // "Open in new tab": appears next to the current tab
  if (Tabs.list.length >= 12) return toast('That is a lot of tabs. Close one first.', true);
  tabSave();
  const t = tabAdd(loc, Tabs.list.findIndex(x => x.id === Tabs.active) + 1);
  renderTabs();
  if (activate) return tabGo(t.id, true);
}
async function tabClose(id) {
  const i = Tabs.list.findIndex(t => t.id === id);
  if (i < 0 || Tabs.list.length < 2) return;
  const [gone] = Tabs.list.splice(i, 1);
  if (gone.id === Tabs.active) { const next = Tabs.list[Math.min(i, Tabs.list.length - 1)]; Tabs.active = -1; await tabGo(next.id, true); }
  else renderTabs();
}
const locOf = target => {
  const f = target.closest && target.closest('[data-folder]');
  if (f) return { view: 'folders', folder: f.dataset.folder };
  const l = target.closest && target.closest('[data-filter]');
  return l ? { view: 'library', filter: l.dataset.filter } : null;
};
$('#tabs').addEventListener('click', e => {
  const tab = e.target.closest('.tab');
  if (e.target.closest('#tabNew')) return void tabOpen(S.view === 'settings' ? { view: 'library', filter: 'all' } : S.view === 'folders' ? { view: 'folders', folder: S.st.home } : { view: 'library', filter: 'all' }, true);
  if (!tab) return;
  if (e.target.closest('.tabx')) tabClose(+tab.dataset.tab).catch(fail); else tabGo(+tab.dataset.tab).catch(fail);
});
// Drag a tab left or right to put it somewhere else. A glowing marker shows where it will land;
// the new order is saved with the tabs. A short press is still a normal click.
const TabDrag = { on: false, justDropped: 0 };
$('#tabs').addEventListener('pointerdown', e => {
  const tab = e.target.closest('.tab');
  if (!tab || e.button !== 0 || e.target.closest('.tabx') || Tabs.list.length < 2) return;
  const bar = $('#tabs'), id = +tab.dataset.tab, x0 = e.clientX;
  let marker = null, to = -1;
  const tabsNow = () => $$('.tab', bar).filter(t => t !== tab);
  const move = ev => {
    if (!TabDrag.on) {
      if (Math.abs(ev.clientX - x0) < 8) return;
      TabDrag.on = true;
      tab.setPointerCapture(ev.pointerId);
      tab.classList.add('tabdrag');
      document.body.classList.add('tabmoving');
      marker = document.createElement('i'); marker.className = 'tabmark'; bar.append(marker);
    }
    const br = bar.getBoundingClientRect(), tr0 = tab.getBoundingClientRect(), dx0 = new DOMMatrix(getComputedStyle(tab).transform).m41;
    const dx = clamp(ev.clientX - x0, br.left - (tr0.left - dx0), br.right - 40 - (tr0.right - dx0));   // stays inside the tab bar
    tab.style.transform = `translateX(${dx}px)`;
    const others = tabsNow();
    to = others.findIndex(t => { const r = t.getBoundingClientRect(); return ev.clientX < r.left + r.width / 2; });
    if (to < 0) to = others.length;
    const ref = others[to] || others[others.length - 1], r = ref.getBoundingClientRect(), b = bar.getBoundingClientRect();
    marker.style.left = ((others[to] ? r.left - 4 : r.right + 2) - b.left) + 'px';
  };
  const up = () => {
    tab.removeEventListener('pointermove', move); tab.removeEventListener('pointerup', up); tab.removeEventListener('pointercancel', up);
    if (!TabDrag.on) return;
    TabDrag.on = false; TabDrag.justDropped = Date.now();
    document.body.classList.remove('tabmoving');
    if (marker) marker.remove();
    const from = Tabs.list.findIndex(t => t.id === id);
    if (from >= 0 && to >= 0) {
      const [t] = Tabs.list.splice(from, 1);
      Tabs.list.splice(to, 0, t);
      if (to !== from) Snd.play('switch');
    }
    renderTabs();
  };
  tab.addEventListener('pointermove', move); tab.addEventListener('pointerup', up); tab.addEventListener('pointercancel', up);
});
$('#tabs').addEventListener('click', e => { if (Date.now() - TabDrag.justDropped < 250) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
$('#tabs').addEventListener('contextmenu', e => {
  const tab = e.target.closest('.tab');
  if (!tab) return;
  e.preventDefault();
  const id = +tab.dataset.tab, t = Tabs.list.find(x => x.id === id);
  showMenu(e.clientX, e.clientY, [
    { label: 'Duplicate tab', icon: 'plus', act: () => { if (id === Tabs.active) tabSave(); return tabOpen({ ...t, hist: (t.hist || []).map(l => ({ ...l })) }, true); } },
    ...(Tabs.list.length > 1 ? [{ label: 'Close tab', icon: 'x', act: () => tabClose(id) },
      { label: 'Close other tabs', icon: 'x', act: async () => { if (id !== Tabs.active) await tabGo(id); Tabs.list = Tabs.list.filter(x => x.id === id); renderTabs(); } }] : []),
  ]);
});
// Middle-click: a folder or library section opens in a new tab; a tab closes.
document.addEventListener('mousedown', e => { if (e.button === 1 && (e.target.closest('.tab') || locOf(e.target))) e.preventDefault(); });
document.addEventListener('auxclick', e => {
  if (e.button !== 1) return;
  const tab = e.target.closest('.tab');
  if (tab) { e.preventDefault(); Snd.play('click'); return void tabClose(+tab.dataset.tab).catch(fail); }
  const loc = locOf(e.target);
  if (loc) { e.preventDefault(); Snd.play('switch'); tabOpen(loc, false); }
});

/* -------------------------------------------------------------- main view */
function setView(v) {
  S.view = v;
  $$('.segb').forEach(b => { b.classList.toggle('on', b.dataset.view === v); b.setAttribute('aria-selected', b.dataset.view === v); });
  if (v === 'library') return loadLibrary();
  if (v === 'settings') return openSettings();
  return openFolder(S.folder || S.st.home);
}
$$('.segb').forEach(b => b.addEventListener('click', () => { if (V.open) vClose(true, true); setView(b.dataset.view).catch(fail); }));

function headTitle() {
  if (S.view === 'folders') return '';
  if (S.filter.startsWith('album:')) { const a = S.st.albums.find(x => 'album:' + x.id === S.filter); return a ? a.name : 'Album'; }
  if (S.filter.startsWith('tags:')) return tagTitle(S.filter);
  return FILTERS[S.filter] || 'Library';
}
const HSUB = { all: 'All', photos: 'Photos', videos: 'Videos', favs: 'Favorites' };
const SORTS = { new: 'Newest first', old: 'Oldest first', added: 'Recently added', name: 'Name A to Z', namez: 'Name Z to A', big: 'Largest first' };
function renderHead() {
  const head = $('#head');
  let h;
  if (S.view === 'folders' && S.fdata) {
    const cr = driveCrumbs(S.fdata.crumbs);
    h = `<button class="btn" id="upBtn" aria-label="Up one folder" ${S.fdata.parent && (driveOf(S.folder) || {}).path !== S.folder ? '' : 'disabled'} data-snd="switch">${ico('left')}</button><div class="crumbs">`
      + cr.map((c, i) => `${i ? `<span class="sepi">${ico('right', 14)}</span>` : ''}<button class="crumb${i === cr.length - 1 ? ' on' : ''}" data-folder="${esc(c.path)}" data-drop="folder:${esc(c.path)}" data-snd="switch">${esc(c.name)}</button>`).join('') + '</div>';
  } else if (S.view === 'library' && S.filter.startsWith('album:')) {
    h = `<button class="btn" id="upAlb" aria-label="All albums" title="All albums" data-snd="switch">${ico('left')}</button><div class="crumbs">`
      + `<button class="crumb" data-filter="albums" data-snd="switch">Albums</button><span class="sepi">${ico('right', 14)}</span>`
      + `<button class="crumb on" data-filter="${esc(S.filter)}" data-drop="${esc(S.filter)}" data-snd="switch">${esc(headTitle())}</button></div>`;
  } else if (S.view === 'library' && S.filter.startsWith('tags:')) h = tagViewHead();
  else h = `<h1>${esc(headTitle())}</h1>`;
  h += `<span class="sub" id="headCount"></span><div class="grow"></div>`;
  if (S.view === 'library' && S.filter === 'tags') {
    head.innerHTML = h + tagsHead();
    renderHeadCount();
    return modsHook('modsDecorate', 'head');
  }
  if (S.view === 'library' && S.filter === 'albums') {
    h += `<button class="btn" id="albSortBtn">${ASORTS[albumSort()]}</button><label for="size">Size</label><input id="size" type="range" min="110" max="320" value="${pageSize()}">`
      + `<button class="btn primary" id="albNewBtn">${ico('plus')}New album</button>`;
    head.innerHTML = h;
    renderHeadCount();
    return modsHook('modsDecorate', 'head');
  }
  if (inHidden()) {
    if ((S.st.hidden || {}).open && !padShown()) {
      h += '<div class="hseg" role="tablist" aria-label="Show">' + Object.entries(HSUB).map(([k, l]) => `<button role="tab" data-hsub="${k}" class="${S.hsub === k ? 'on' : ''}" aria-selected="${S.hsub === k}" data-snd="switch">${l}</button>`).join('') + '</div>'
        + `<button class="btn" id="sortBtn">${SORTS[S.sort]}</button><label for="size">Size</label><input id="size" type="range" min="110" max="320" value="${pageSize()}">`
        + `<button class="btn" id="codeBtn" aria-label="Code options" title="Code options">${ico('key')}</button><button class="btn primary" id="lockBtn" data-snd="none">${ico('lock')}Lock</button>`;
    }
    head.innerHTML = h;
    return renderHeadCount();
  }
  if (S.filter === 'trash' && S.view === 'library') h += `<button class="btn" id="sysTrash">${ico('open')}Open system Trash</button>`;
  else h += `<button class="btn" id="sortBtn">${SORTS[S.sort]}</button>`;
  h += `<label for="size">Size</label><input id="size" type="range" min="110" max="320" value="${pageSize()}"><button class="btn" id="rescan" aria-label="Look for new photos and videos" title="Look for new photos and videos">${ico('refresh')}</button>`;
  head.innerHTML = h;
  renderHeadCount();
  modsHook('modsDecorate', 'head');
}
function renderHeadCount() {
  const elc = $('#headCount');
  if (!elc || !S.st) return;
  let t;
  if (S.view === 'folders' && S.fdata) { const d = S.fdata.dirs.length; t = `${d} folder${d === 1 ? '' : 's'}, ${S.total} item${S.total === 1 ? '' : 's'}`; }
  else if (inHidden() && padShown()) return void (elc.textContent = '');
  else if (S.view === 'library' && S.filter === 'albums') { const n = S.st.albums.length; t = `${n.toLocaleString()} album${n === 1 ? '' : 's'}`; }
  else if (S.view === 'library' && S.filter === 'tags') { const n = (S.st.tags || []).length; t = `${n.toLocaleString()} tag${n === 1 ? '' : 's'}`; }
  else t = `${S.total.toLocaleString()} item${S.total === 1 ? '' : 's'}`;
  if (S.st.scan.scanning) t += ` · scanning, ${S.st.scan.found.toLocaleString()} found`;
  elc.textContent = t;
}
$('#head').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'sortBtn') {
    const r = b.getBoundingClientRect();
    showMenu(r.left, r.bottom + 6, Object.entries(SORTS).map(([k, label]) => ({ label, icon: k === S.sort ? 'check' : 'right', act: () => { savePage({ sort: k }); return S.view === 'library' ? loadLibrary() : openFolder(S.folder); } })));
  } else if (b.id === 'rescan') { api('/api/scan', {}).then(pollScan).catch(fail); toast('Looking for new photos and videos'); }
  else if (b.id === 'upBtn') openFolder(S.fdata.parent).catch(fail);
  else if (b.id === 'sysTrash') api('/api/opentrash', {}).catch(fail);
  else if (b.dataset.hsub) { S.hsub = b.dataset.hsub; loadLibrary().catch(fail); }
  else if (b.id === 'lockBtn') hiddenLock().catch(fail);
  else if (b.id === 'codeBtn') {
    const r = b.getBoundingClientRect();
    showMenu(r.left, r.bottom + 6, [
      { label: 'Change code', icon: 'key', act: () => { padReset(); Object.assign(H, { flow: 'change', mode: 'choose' }); padRefresh(); } },
      { label: 'Make a new backup code', icon: 'refresh', act: async () => { const r2 = await api('/api/hidden/newbackup', {}); padReset(); Object.assign(H, { flow: 'newbackup', mode: 'backup', backup: r2.backup }); padRefresh(); } },
    ]);
  }
  else if (b.dataset.folder) openFolder(b.dataset.folder).catch(fail);
  else if (b.id === 'upAlb' || b.dataset.filter) { const f = b.id === 'upAlb' ? 'albums' : b.dataset.filter; if (f !== S.filter) { S.filter = f; loadLibrary().catch(fail); } }
  else if (b.id === 'albNewBtn') newAlbum([]).catch(fail);
  else if (b.id === 'albSortBtn') {
    const r = b.getBoundingClientRect();
    showMenu(r.left, r.bottom + 6, Object.entries(ASORTS).map(([k, label]) => ({ label, icon: k === albumSort() ? 'check' : 'right',
      act: () => { saveSettings({ albumSort: k }); renderHead(); renderAlbums(); } })));
  }
});
$('#head').addEventListener('input', e => {
  if (e.target.id === 'size') setPageSize(+e.target.value);
});

const PAGE = 240;
async function loadLibrary(keepScroll) {
  if (S.filter !== 'hidden') await hiddenLeave();
  const gen = ++S.gen;
  S.view = 'library'; S.fdata = null;
  if (S.filter.startsWith('album:') && !S.st.albums.some(a => 'album:' + a.id === S.filter)) S.filter = 'albums';
  if (S.filter.startsWith('tags:')) { const ok = tagIds(S.filter).filter(tagById); S.filter = ok.length ? 'tags:' + ok.join(',') : 'tags'; }
  if (S.filter !== 'tags') TG.pick.clear();
  S.sort = pageSort('lib:' + S.filter);
  applySize();
  clearSel();
  if (S.filter === 'albums' || S.filter === 'tags') {
    await refreshState();
    if (gen !== S.gen) return;
    S.items = []; S.total = 0;
    renderHead(); S.filter === 'tags' ? renderTags(keepScroll) : renderAlbums(keepScroll);
    tabSave(); renderTabs(); pushNav();
    return modsHook('modsNotify', 'view');
  }
  if (S.filter.startsWith('album:')) await api('/api/album/used', { id: +S.filter.slice(6) }).catch(() => {});
  let data;
  if (S.filter === 'trash') {
    data = S.st.caps.trashList ? await api('/api/trashlist') : { items: [], total: 0 };
    if (S.q) data.items = data.items.filter(i => i.n.toLowerCase().includes(S.q.toLowerCase()));
    data.total = data.items.length;
  } else if (S.filter === 'hidden') {
    const hs = S.st.hidden = await api('/api/hidden/status');
    if (!hs.set && H.flow !== 'setup') { padReset(); Object.assign(H, { flow: 'setup', mode: 'choose' }); }
    else if (hs.set && !hs.open && H.flow !== 'recover' && H.mode !== 'recover') padReset();
    if (hs.wait && !H.wait) padWait(hs.wait);
    data = hs.open ? await api(`/api/hidden/list?filter=${S.hsub}&sort=${S.sort}&q=${enc(S.q)}`) : { items: [], total: 0 };
  } else data = await api(`/api/library?filter=${enc(S.filter)}&sort=${S.sort}&q=${enc(S.q)}&offset=0&limit=${PAGE}`);
  if (gen !== S.gen) return;
  S.items = data.items; S.total = data.total;
  await refreshState();
  renderHead();
  renderItems(keepScroll);
  tabSave(); renderTabs();
  pushNav();
  modsHook('modsNotify', 'view');
}
async function openFolder(path, keepScroll) {
  await hiddenLeave();
  const gen = ++S.gen;
  const data = await api('/api/folder?path=' + enc(path));
  if (gen !== S.gen) return;
  S.view = 'folders'; S.folder = data.path; S.fdata = data;
  S.sort = pageSort('dir:' + data.path);
  applySize();
  clearSel();
  let items = data.items;
  if (S.q) items = items.filter(i => i.n.toLowerCase().includes(S.q.toLowerCase()));
  const byName = (a, b) => a.n.localeCompare(b.n, undefined, { numeric: true, sensitivity: 'base' });
  const by = { new: (a, b) => b.m - a.m, old: (a, b) => a.m - b.m, added: (a, b) => b.a - a.a, name: byName, namez: (a, b) => byName(b, a), big: (a, b) => b.s - a.s }[S.sort] || ((a, b) => b.m - a.m);
  S.items = items.sort(by); S.total = items.length;
  S.tree.kids.set(data.path, data.dirs);
  // open the tree down to this folder
  for (const c of driveCrumbs(data.crumbs).slice(0, -1)) if (!S.tree.open.has(c.path)) { S.tree.open.add(c.path); if (!S.tree.kids.has(c.path)) { try { S.tree.kids.set(c.path, (await api('/api/folder?path=' + enc(c.path))).dirs); } catch (e) { /* unreadable */ } } }
  $$('.segb').forEach(b => b.classList.toggle('on', b.dataset.view === 'folders'));
  renderSide(); renderHead(); renderItems(keepScroll);
  tabSave(); renderTabs();
  pushNav();
  modsHook('modsNotify', 'view');
}
async function reload(keepScroll = true) { return S.view === 'library' ? loadLibrary(keepScroll) : openFolder(S.folder, keepScroll); }
async function loadMore() {
  if (S.loading) return;
  if (S.shown < S.items.length) return appendTiles();
  if (S.view !== 'library' || S.filter === 'trash' || S.filter === 'hidden' || S.items.length >= S.total) return;
  S.loading = true;
  const gen = S.gen;
  try {
    const data = await api(`/api/library?filter=${enc(S.filter)}&sort=${S.sort}&q=${enc(S.q)}&offset=${S.items.length}&limit=${PAGE}`);
    if (gen !== S.gen) return;
    S.items.push(...data.items); S.total = data.total;
    appendTiles();
    if (V.open) vFilm();
  } catch (e) { fail(e); } finally { S.loading = false; }
}
const monthOf = it => new Date(it.m * 1000).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
function tileHtml(it, i) {
  const trash = S.filter === 'trash' && S.view === 'library';
  return `<div class="tile ${it.k}${S.sel.has(it.p) ? ' sel' : ''}${Clip.cut && Clip.set.has(it.p) ? ' cut' : ''}" data-i="${i}" role="button" tabindex="0" draggable="${!trash && !inHidden()}" aria-label="${it.k === 'video' ? 'Video' : 'Photo'} ${esc(it.n)}${it.f ? ', favorite' : ''}">`
    + `<img loading="lazy" decoding="async" alt="" src="${Cap.url.get(it.p) || thumbUrl(it)}"><span class="gl"></span>`
    + (it.k === 'video' ? `<span class="vb">${ico('play', 10)}${it.d ? fmtDur(it.d) : 'Video'}</span>` : '')
    + `<span class="nm">${esc(it.n)}</span>${tagPill(it)}<span class="ck">${ico('check', 14, 'stroke-width="3"')}</span>`
    + (trash ? '' : `<button class="hb${it.f ? ' on' : ''}" data-snd="none" aria-label="${it.f ? 'Remove from favorites' : 'Favorite'}" aria-pressed="${!!it.f}">${heartIco(14, true)}</button>`) + '</div>';
}
const ASORTS = { name: 'Name A to Z', namez: 'Name Z to A', changed: 'Recently changed', most: 'Most items' };
const albumSort = () => ASORTS[S.st.settings.albumSort] ? S.st.settings.albumSort : 'name';
function renderAlbums(keepScroll) {
  const sc = $('#scroll'), top = sc.scrollTop, content = $('#content');
  S.tiles = []; S.shown = 0; S.lastGroup = null; S.grid = null;
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  const by = { name: byName, namez: (a, b) => byName(b, a), changed: (a, b) => b.changed - a.changed || byName(a, b), most: (a, b) => b.count - a.count || byName(a, b) }[albumSort()];
  const q = (S.q || '').toLowerCase();
  const list = S.st.albums.filter(a => !q || a.name.toLowerCase().includes(q)).sort(by);
  const cover = a => {
    const c = a.covers || [];
    if (c.length >= 4) return `<span class="col">${c.map(p => `<img alt="" loading="lazy" src="${thumbUrl({ p, m: 0 }, 240)}">`).join('')}</span>`;
    if (c.length) return `<span class="col one"><img alt="" loading="lazy" src="${thumbUrl({ p: c[0], m: 0 }, 360)}"></span>`;
    return `<span class="col none">${ico('albums', 44)}</span>`;
  };
  const cards = list.map(a => `<button class="acard" data-filter="album:${a.id}" data-drop="album:${a.id}" data-album="${a.id}" data-snd="switch" title="${esc(a.name)}">`
    + `${cover(a)}<span class="nm">${esc(a.name)}</span><span class="ct">${a.count.toLocaleString()} item${a.count === 1 ? '' : 's'}</span></button>`).join('');
  const newCard = q ? '' : `<button class="acard newc" id="albNewCard"><span class="plus">${ico('plus', 30)}</span><b>New album</b></button>`;
  let note = '';
  if (q && !list.length) note = `<div class="empty">No album is called "${esc(S.q)}".</div>`;
  else if (!S.st.albums.length) note = '<div class="empty">No albums yet. Make one with New album, or select photos and choose Add to album.</div>';
  content.innerHTML = note + (list.length || newCard ? `<div class="group"><div class="algrid">${newCard}${cards}</div></div>` : '');
  sc.scrollTop = keepScroll ? top : 0;
  updateSelBar();
}
function renderItems(keepScroll) {
  const sc = $('#scroll'), top = sc.scrollTop, want = keepScroll ? Math.max(S.shown, 60) : 0;
  const content = $('#content');
  content.innerHTML = ''; S.tiles = []; S.shown = 0; S.lastGroup = null; S.grid = null;
  if (inHidden() && padShown()) { content.innerHTML = padHtml(); sc.scrollTop = 0; renderHead(); updateSelBar(); return padFocus(); }
  if (S.view === 'folders' && S.fdata && S.fdata.dirs.length) {
    const g = document.createElement('div'); g.className = 'group';
    g.innerHTML = '<h2>Folders</h2><div class="grid">' + S.fdata.dirs.map(d => `<button class="fcard" draggable="true" data-folder="${esc(d.path)}" data-drop="folder:${esc(d.path)}" data-snd="switch" title="${esc(d.name)}"><span class="fi">${ico('folder', 40, 'style="fill:currentColor;stroke:#8a5a00;stroke-width:1"')}</span><span class="nm">${esc(d.name)}</span></button>`).join('') + '</div>';
    content.append(g);
  }
  if (!S.items.length) {
    const e = document.createElement('div'); e.className = 'empty';
    if (S.view === 'library' && S.filter === 'trash') e.innerHTML = S.st.caps.trashList ? 'The Trash has no photos or videos.' : `Deleted items go to the Recycle Bin.<br><button class="btn" id="sysTrash2">${ico('open')}Open Recycle Bin</button>`;
    else if (S.q) e.textContent = `Nothing matches "${S.q}".`;
    else if (inHidden()) e.innerHTML = S.hsub === 'all' ? `Nothing is hidden yet.<br>Select photos or videos and choose ${ico('eyeoff')} Hide to keep them here.` : 'Nothing here yet.';
    else if (S.view === 'library' && S.st.scan.scanning) e.textContent = 'Looking through your folders for photos and videos…';
    else if (S.view === 'library') e.textContent = S.filter === 'all' ? 'No photos or videos found yet.' : 'Nothing here yet.';
    else if (!(S.fdata && S.fdata.dirs.length)) e.textContent = 'This folder has no photos, videos or folders.';
    if (e.innerHTML) content.append(e);
  }
  appendTiles(want);
  sc.scrollTop = keepScroll ? top : 0;
  renderHeadCount();
  updateSelBar();
  modsHook('renderNotice');
}
function appendTiles(min = 0) {
  const content = $('#content');
  const end = Math.min(S.items.length, S.shown + Math.max(PAGE, min));
  const grouped = (S.sort === 'new' || S.sort === 'old') && S.view === 'library' && S.filter !== 'trash' && S.st.settings.groups !== false;
  let html = '', group = S.lastGroup;
  const flush = () => { if (html && S.grid) { S.grid.insertAdjacentHTML('beforeend', html); html = ''; } };
  for (let i = S.shown; i < end; i++) {
    const it = S.items[i], label = grouped ? monthOf(it) : (S.view === 'folders' ? 'Photos and videos' : '');
    if (!S.grid || label !== group) {
      flush();
      const g = document.createElement('div'); g.className = 'group';
      g.innerHTML = (label ? `<h2>${esc(label)}</h2>` : '') + '<div class="grid"></div>';
      content.append(g); S.grid = $('.grid', g); group = label;
    }
    html += tileHtml(it, i);
  }
  flush();
  S.lastGroup = group; S.shown = end;
  S.tiles = $$('.tile', content);
}
/* Videos whose preview the engine could not make (no ffmpeg): grab a frame right here instead. */
const Cap = {
  url: new Map(), queue: [], busy: 0, tried: new Set(), live: new Set(),
  // Thumbnails are made by quietly playing videos in the background. While a video is open in the viewer,
  // that waits: two hidden videos starting up beside it is what made the first video sometimes fail on Linux.
  get held() { return V.open && isVid(); },
  want(it) { if (!it || this.tried.has(it.p)) return; this.tried.add(it.p); this.queue.push(it); this.pump(); },
  pump() { while (this.busy < 2 && this.queue.length && !this.held) { this.busy++; this.grab(this.queue.shift()).catch(() => {}).finally(() => { this.busy--; this.pump(); }); } },
  hold() { [...this.live].forEach(stop => stop()); },   // stops the ones running now; they go back in the queue
  grab(it) {
    return new Promise(done => {
      const v = document.createElement('video'); let over = false;
      const finish = again => { if (over) return; over = true; clearTimeout(timer); this.live.delete(stop); v.removeAttribute('src'); v.load(); if (again) this.queue.unshift(it); done(); };
      const stop = () => finish(true);
      this.live.add(stop);
      const timer = setTimeout(() => finish(), 9000);
      v.muted = true; v.preload = 'auto'; v.playsInline = true;
      v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 0) / 3); };
      v.onerror = () => finish();
      v.onseeked = () => {
        try {
          if (!v.videoWidth) return void finish();
          const h = 360, w = Math.round(v.videoWidth / v.videoHeight * h), c = document.createElement('canvas');
          c.width = w; c.height = h; c.getContext('2d').drawImage(v, 0, 0, w, h);
          const dur = isFinite(v.duration) ? v.duration : 0;
          c.toBlob(blob => {
            if (blob) {
              this.url.set(it.p, URL.createObjectURL(blob));
              const i = S.items.findIndex(x => x.p === it.p), now = S.items[i];   // the list may have been reloaded meanwhile
              if (now && dur && !now.d) now.d = dur;
              const tile = S.tiles[i], img = tile && $('img', tile);
              if (img) { img.src = this.url.get(it.p); img.style.display = ''; const vb = $('.vb', tile); if (vb && dur) vb.lastChild.textContent = fmtDur(dur); }
              fetch(`/api/thumbput?p=${enc(it.p)}&dur=${dur}`, { method: 'POST', headers: { 'X-PP-Token': T, 'Content-Type': 'image/jpeg' }, body: blob }).catch(() => {});
            }
            finish();
          }, 'image/jpeg', 0.82);
        } catch (e) { finish(); }
      };
      v.src = fileUrl(it);
    });
  },
};
document.addEventListener('error', e => {
  const img = e.target;
  if (!img || img.tagName !== 'IMG') return;
  const tile = img.closest('.tile');
  if (!tile) { img.style.visibility = 'hidden'; return; }   // never show a broken-image icon
  const it = S.items[+tile.dataset.i];
  if (it && Cap.url.has(it.p) && img.src !== Cap.url.get(it.p)) { img.src = Cap.url.get(it.p); return; }
  img.style.display = 'none';
  if (tile.classList.contains('video')) Cap.want(it);
}, true);

new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) loadMore(); }, { root: $('#scroll'), rootMargin: '600px' }).observe($('#sentinel'));

/* -------------------------------------------------------------- selection */
function clearSel() { S.sel.clear(); S.anchor = -1; $$('.tile.sel').forEach(t => t.classList.remove('sel')); updateSelBar(); }
function setSel(paths) {
  S.sel = new Set(paths);
  S.tiles.forEach((t, i) => t.classList.toggle('sel', !!S.items[i] && S.sel.has(S.items[i].p)));   // tiles can briefly outnumber items while a page is swapped
  updateSelBar();
}
const selItems = () => S.items.filter(i => S.sel.has(i.p));
function updateSelBar() {
  const bar = $('#selbar'), n = S.sel.size;
  if (!n) S.multi = false;                     // nothing selected: "Select multiple" is over
  $('#content').classList.toggle('multi', !!S.multi);
  if (!n || V.open) { bar.hidden = true; return; }
  const items = selItems(), allFav = items.length && items.every(i => i.f), trash = S.filter === 'trash' && S.view === 'library', hid = inHidden();
  const favBtn = `<button class="btn lite" data-act="fav" data-snd="none"><span style="color:var(--pink)">${heartIco(16, true)}</span>${allFav ? 'Unfavorite' : 'Favorite'}</button>`;
  const multiBtn = `<button class="btn lite${S.multi ? ' on' : ''}" data-act="multi" aria-pressed="${!!S.multi}" title="Click photos and videos to add them to the selection, or click again to take them out">${ico('check')}Select multiple</button>`;
  const was = bar.hidden;
  bar.className = 'bar';
  bar.innerHTML = `<span class="cnt">${n} selected</span>` + (trash
    ? `<button class="btn lite" data-act="restore">${ico('restore')}Restore</button>` + multiBtn
    : hid ? favBtn + `<button class="btn lite" data-act="unhide">${ico('eyeon')}Unhide</button>` + multiBtn
      + `<button class="btn danger" data-act="trash" data-snd="none">${ico('trash')}Trash</button>`
    : favBtn
    + `<button class="btn lite" data-act="album">${ico('plus')}Add to album</button>`
    + `<button class="btn lite" data-act="tag" title="Tag (T)">${ico('tag')}Tag</button>`
    + (S.filter.startsWith('album:') && S.view === 'library' ? `<button class="btn lite" data-act="unalbum">${ico('x')}Remove from album</button>` : '')
    + multiBtn
    + (items.some(i => i.k === 'video') ? `<button class="btn lite" data-act="join">${ico('film')}Make a video</button>` : '')
    + `<button class="btn lite" data-act="hide" data-snd="none">${ico('eyeoff')}Hide</button>`
    + `<button class="btn danger" data-act="trash" data-snd="none">${ico('trash')}Trash</button>`)
    + `<button class="round" data-act="clear" aria-label="Clear selection" style="width:38px;height:38px">${ico('x')}</button>`;
  bar.hidden = false;
  if (!was) bar.style.animation = 'none'; else bar.style.animation = '';
  modsHook('modsNotify', 'selection');
}
$('#selbar').addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const items = selItems(), paths = items.map(i => i.p);
  ({ fav: () => doFavorite(items, !items.every(i => i.f)), album: () => pickAlbum(paths, b), tag: () => pickTag(paths, b).catch(fail), trash: () => doTrash(paths), clear: () => clearSel(),
     open: () => vOpen(S.items.indexOf(items[0])),
     multi: () => { S.multi = !S.multi; updateSelBar(); if (S.multi) toast('Click photos and videos to add them. Click one again to take it out.'); },
     join: () => joinOpen(items),
     restore: () => doRestore(items), hide: () => doHide(paths), unhide: () => doUnhide(paths),
     unalbum: async () => { await api('/api/album/remove', { id: +S.filter.slice(6), paths }); await loadLibrary(true); toast('Removed from album'); } })[b.dataset.act]();
});

const content = $('#content');
content.addEventListener('click', e => {
  const pk = e.target.closest('[data-key]');
  if (pk) return void padKey(pk.dataset.key);
  const pa = e.target.closest('[data-pad]');
  if (pa) return void padAction(pa.dataset.pad).catch(fail);
  if (e.target.closest('.vault')) return;
  if (e.target.closest('#sysTrash2')) return void api('/api/opentrash', {}).catch(fail);
  const fc = e.target.closest('.fcard');
  if (fc) return void openFolder(fc.dataset.folder).catch(fail);
  if (e.target.closest('#albNewCard')) return void newAlbum([]).catch(fail);
  const ac = e.target.closest('.acard[data-album]');
  if (ac) { S.filter = ac.dataset.filter; return void loadLibrary().catch(fail); }
  const tile = e.target.closest('.tile');
  if (!tile) return;   // empty space never clears the selection: only the bar's ✕ or Esc do (Build 1.1, Dec 12 2026)
  const i = +tile.dataset.i, it = S.items[i];
  if (!it) return;   // a tile from the page being replaced
  if (e.target.closest('.hb')) { const group = S.sel.has(it.p) && S.sel.size > 1 ? selItems() : [it]; doFavorite(group, !it.f); return; }
  if (e.shiftKey && S.anchor >= 0) { const [a, b] = [Math.min(S.anchor, i), Math.max(S.anchor, i)]; setSel(S.items.slice(a, b + 1).map(x => x.p)); }
  else if (e.ctrlKey || e.metaKey || S.multi) { const s = new Set(S.sel); s.has(it.p) ? s.delete(it.p) : s.add(it.p); S.anchor = i; setSel(s); }
  else { S.anchor = i; setSel([it.p]); }
});
content.addEventListener('dblclick', e => {
  const tile = e.target.closest('.tile');
  if (tile && !S.multi && !e.target.closest('.hb') && !(S.filter === 'trash' && S.view === 'library')) vOpen(+tile.dataset.i, tile);
});
$('#scroll').addEventListener('contextmenu', e => {
  if (S.view !== 'folders' || e.target.closest('.tile, .fcard, .acard') || !Clip.paths.length) return;
  e.preventDefault();
  showMenu(e.clientX, e.clientY, [{ label: Clip.paths.length === 1 ? 'Paste here' : `Paste ${Clip.paths.length} items here`, icon: 'check', kb: 'Ctrl+V', act: () => doPaste() }]);
});
content.addEventListener('contextmenu', e => {
  const ac = e.target.closest('.acard[data-album]');
  if (ac) { e.preventDefault(); return albumMenu(+ac.dataset.album, e.clientX, e.clientY, true); }
  const tile = e.target.closest('.tile'), fc = e.target.closest('.fcard');
  if (fc) {
    e.preventDefault(); const p = fc.dataset.folder;
    return showMenu(e.clientX, e.clientY, [{ label: 'Open', icon: 'open', act: () => openFolder(p) }, { label: 'Open in new tab', icon: 'plus', act: () => tabOpen({ view: 'folders', folder: p }, false) },
      { label: 'Rename folder', icon: 'edit', act: () => renameFolder(p) }, '-', ...copyItems([p], p)]);
  }
  if (!tile) return;
  e.preventDefault();
  const i = +tile.dataset.i, it = S.items[i];
  if (!S.sel.has(it.p)) { S.anchor = i; setSel([it.p]); }
  const items = selItems(), paths = items.map(x => x.p), many = items.length > 1;
  if (S.filter === 'trash' && S.view === 'library') return showMenu(e.clientX, e.clientY, [{ label: many ? `Restore ${items.length} items` : 'Restore', icon: 'restore', act: () => doRestore(items) }]);
  if (inHidden()) return showMenu(e.clientX, e.clientY, [
    ...(many ? [] : [{ label: 'Open', icon: 'open', snd: 'none', act: () => vOpen(i, tile) }]),
    { label: it.f ? 'Remove from favorites' : 'Favorite', html: `<span style="color:var(--pink)">${heartIco(16, true)}</span>`, snd: 'none', act: () => doFavorite(items, !it.f) },
    { label: many ? `Unhide ${items.length} items` : 'Unhide', icon: 'eyeon', act: () => doUnhide(paths) },
    '-', { label: many ? `Trash ${items.length} items` : 'Trash', icon: 'trash', danger: true, snd: 'none', act: () => doTrash(paths) },
  ]);
  showMenu(e.clientX, e.clientY, [
    ...(many ? [] : [{ label: 'Open', icon: 'open', snd: 'none', act: () => vOpen(i, tile) }]),
    { label: it.f ? 'Remove from favorites' : 'Favorite', html: `<span style="color:var(--pink)">${heartIco(16, true)}</span>`, snd: 'none', act: () => doFavorite(items, !it.f) },
    { label: 'Add to album', icon: 'plus', act: ev => pickAlbum(paths, null, e.clientX, e.clientY) },
    { label: 'Tag', icon: 'tag', kb: 'T', act: () => pickTag(paths, null, e.clientX, e.clientY) },
    ...(many ? [] : [{ label: 'Rename', icon: 'edit', act: () => doRename(it) }, { label: 'Show in folder', icon: 'folder', act: () => showInFolder(it) }]),
    '-', ...copyItems(paths),
  ]);
});

/* ---------------------------------------------------------------- actions */
function burst(elm) {
  if (REDUCED || !elm) return;
  const r = elm.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let k = 0; k < 8; k++) {
    const s = document.createElement('i'); s.className = 'spark';
    s.style.left = cx - 4 + 'px'; s.style.top = cy - 4 + 'px';
    document.body.append(s);
    const a = k / 8 * Math.PI * 2, d = 26 + Math.random() * 16;
    s.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) scale(.2)`, opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => s.remove();
  }
}
async function doFavorite(items, on) {
  if (!items.length) return;
  try {
    await api('/api/favorite', { paths: items.map(i => i.p), on });
    if (on) Snd.play('favorite'); else Snd.play('click');
    for (const it of items) {
      it.f = on;
      const tile = S.tiles[S.items.indexOf(it)], hb = tile && $('.hb', tile);
      if (hb) { hb.classList.toggle('on', on); hb.setAttribute('aria-pressed', on); hb.classList.remove('pop'); void hb.offsetWidth; hb.classList.add('pop'); if (on) burst(hb); }
    }
    if (V.open) vSyncFav(true);
    updateSelBar();
    const gone = S.view === 'library' && (/^fav/.test(S.filter) || inHidden() && S.hsub === 'favs') && !on && !V.open;
    if (gone) await removeFromList(items.map(i => i.p));
    await refreshState();
    if (items.length > 1) toast(on ? `${items.length} items favorited` : `${items.length} items unfavorited`);
  } catch (e) { fail(e); }
}
async function removeFromList(paths) {
  const set = new Set(paths);
  S.tiles.forEach((t, i) => { if (set.has(S.items[i].p)) t.classList.add('going'); });
  if (!REDUCED) await sleep(230);
  const before = S.items.length;
  S.items = S.items.filter(i => !set.has(i.p));
  S.total -= before - S.items.length;
  for (const p of paths) S.sel.delete(p);
  renderItems(true);
}
async function doTrash(paths) {
  if (!paths.length) return;
  try {
    Snd.play('trash');
    const r = await api('/api/trash', { paths });
    if (r.done.length) await removeFromList(r.done);
    await refreshState();
    if (r.errors.length) toast(r.errors[0], true);
    else if (r.done.length > 1) toast(`${r.done.length} items moved to the Trash`);
    return r.done;
  } catch (e) { fail(e); return []; }
}
async function doRestore(items) {
  try {
    const r = await api('/api/restore', { names: items.map(i => i.tn) });
    await loadLibrary(true);
    r.errors.length ? toast(r.errors[0], true) : toast(`${r.restored.length} item${r.restored.length === 1 ? '' : 's'} restored`);
  } catch (e) { fail(e); }
}
async function doRename(it) {
  const n = await ask('Rename', it.n, 'Rename');
  if (!n || n === it.n) return;
  const held = vRelease(it);
  try {
    const r = await api('/api/rename', { path: it.p, name: n });
    if (S.sel.delete(it.p)) S.sel.add(r.path);
    it.p = r.path; it.n = baseName(r.path);
    const tile = S.tiles[S.items.indexOf(it)];
    if (tile) { $('.nm', tile).textContent = it.n; }
    if (V.open) { vHeader(); vDetails(); }
    toast('Renamed');
  } catch (e) { fail(e); }
  vResume(held);   // plays on from the same moment, under its new name if it worked
}
async function newAlbum(paths, name = '') {
  const n = await ask('Name the new album', name, 'Create');
  if (!n) return;
  const r = await api('/api/album/create', { name: n, paths });
  await refreshState();
  if (S.view === 'library' && S.filter === 'albums') { renderHead(); renderAlbums(true); }
  toast(paths.length ? `Added to "${n}"` : `Album "${n}" created`);
  return r.id;
}
function pickAlbum(paths, anchor, x, y) {
  const m = $('#menu');
  const addTo = async a => {
    closeMenu();
    await api('/api/album/add', { id: a.id, paths }); await refreshState();
    if (V.open) vDetails();
    Snd.play('click'); toast(`Added to "${a.name}"`);
  };
  m.innerHTML = `<input class="apin" type="search" placeholder="Find an album…" aria-label="Find an album" autocomplete="off"><div class="aplist" role="menu"></div>`;
  m.classList.add('apick');
  const inp = $('.apin', m), list = $('.aplist', m);
  let shown = [];
  const row = (a, i) => `<button class="mi ar" role="menuitem" data-i="${i}">${a.cover ? `<img alt="" src="${thumbUrl({ p: a.cover, m: 0 }, 96)}">` : `<span class="cv">${ico('albums', 16)}</span>`}<span>${esc(a.name)}</span><small>${a.count}</small></button>`;
  const draw = () => {
    const q = inp.value.trim().toLowerCase(), byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
    let h = '';
    if (q) {
      shown = S.st.albums.filter(a => a.name.toLowerCase().includes(q)).sort(byName);
      h = shown.length ? '<div class="mcap">MATCHES</div>' + shown.map(row).join('') : '<div class="apnone">No album matches.</div>';
    } else {
      const rec = recentAlbums(3), rest = S.st.albums.slice().sort(byName);
      shown = [...rec, ...rest];
      if (rec.length && S.st.albums.length > 3) h += '<div class="mcap">RECENT</div>' + rec.map(row).join('') + '<div class="mcap">ALL ALBUMS</div>' + rest.map((a, i) => row(a, i + rec.length)).join('');
      else { shown = rest; h += rest.map(row).join(''); }
    }
    h += `<hr><button class="mi" data-new="1">${ico('plus')}<span>${q ? `New album "${esc(inp.value.trim())}"` : 'New album…'}</span></button>`;
    list.innerHTML = h;
  };
  draw();
  m.hidden = false;
  if (anchor) { const r = anchor.getBoundingClientRect(); x = r.left; y = r.top - 8 - m.offsetHeight; }
  const r = { width: m.offsetWidth, height: m.offsetHeight };
  m.style.left = clamp(x, 8, innerWidth - r.width - 8) + 'px';
  m.style.top = clamp(y, 8, innerHeight - r.height - 8) + 'px';
  inp.focus();
  inp.oninput = draw;
  inp.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (inp.value.trim() && shown.length) addTo(shown[0]).catch(fail); else if (inp.value.trim()) { const n = inp.value.trim(); closeMenu(); newAlbum(paths, n).then(() => V.open && vDetails()).catch(fail); } }
    else if (e.key === 'ArrowDown') { e.preventDefault(); const f = $('.mi', list); if (f) f.focus(); }
  };
  list.onkeydown = e => {
    const items = $$('.mi', list), i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' && i >= 0) { e.preventDefault(); (items[i + 1] || items[i]).focus(); }
    else if (e.key === 'ArrowUp' && i >= 0) { e.preventDefault(); (i ? items[i - 1] : inp).focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeMenu(); }
  };
  m.onclick = e => {
    const b = e.target.closest('.mi');
    if (!b) return;
    if (b.dataset.new) { const n = inp.value.trim(); closeMenu(); return void newAlbum(paths, n).then(() => V.open && vDetails()).catch(fail); }
    const a = shown[+b.dataset.i];
    if (a) addTo(a).catch(fail);
  };
}
/* -------------------------------------------- copy, cut, paste, copy to, move to */
// Same drive: a plain drag moves. Another drive: it copies. Ctrl+drag always copies, Shift+drag
// always moves. Ctrl+C / Ctrl+X / Ctrl+V work like in a file manager. The engine does the work in
// the background, checks every copy, never overwrites, and a big job shows its progress here.
const Clip = { paths: [], set: new Set(), cut: false };
function clipSet(paths, cut) {
  Clip.paths = paths.slice(); Clip.set = new Set(paths); Clip.cut = cut;
  for (const t of S.tiles) t.classList.toggle('cut', cut && Clip.set.has(S.items[+t.dataset.i].p));
  const n = paths.length, what = n === 1 ? `"${baseName(paths[0])}"` : `${n} items`;
  Snd.play('click');
  toast(`${cut ? 'Cut' : 'Copied'} ${what}. Open a folder and paste (Ctrl+V).`);
}
function clipClear() { Clip.paths = []; Clip.set = new Set(); Clip.cut = false; $$('.tile.cut').forEach(t => t.classList.remove('cut')); }
function doPaste(dest) {
  if (!Clip.paths.length) return toast('Nothing to paste yet. Copy (Ctrl+C) or cut (Ctrl+X) something first.');
  dest = dest || (S.view === 'folders' ? S.folder : null);
  if (!dest) return toast('Open a folder to paste into.');
  return runJob(Clip.paths, dest, Clip.cut ? 'move' : 'copy', Clip.cut);
}
function copyItems(paths, folder) {
  const n = paths.length, many = n > 1;
  return [
    { label: 'Copy', icon: 'copy', kb: 'Ctrl+C', act: () => clipSet(paths, false) },
    { label: 'Cut', icon: 'scissors', kb: 'Ctrl+X', act: () => clipSet(paths, true) },
    ...(Clip.paths.length && (folder || S.view === 'folders') ? [{ label: folder ? 'Paste into this folder' : `Paste ${Clip.paths.length === 1 ? 'here' : Clip.paths.length + ' items here'}`, icon: 'check', kb: folder ? '' : 'Ctrl+V', act: () => doPaste(folder) }] : []),
    { label: 'Copy to…', icon: 'folder', act: async () => { const d = await pickFolder(many ? `Copy ${n} items to…` : 'Copy to…'); if (d) runJob(paths, d, 'copy'); } },
    { label: 'Move to…', icon: 'folder', act: async () => { const d = await pickFolder(many ? `Move ${n} items to…` : 'Move to…'); if (d) runJob(paths, d, 'move'); } },
  ];
}
const Job = { timer: 0, shownAt: 0, cut: false };
async function runJob(paths, dest, mode, fromCut) {
  try { await api('/api/transfer/start', { paths, dest, mode }); } catch (e) { return fail(e); }
  Job.cut = !!fromCut;
  Job.started = Date.now();
  clearTimeout(Job.timer);
  jobPoll();
}
async function jobPoll() {
  let st;
  try { st = await api('/api/transfer'); } catch (e) { st = { state: 'failed', errors: [e.message] }; }
  const busy = st.state === 'planning' || st.state === 'running';
  if (busy) {
    if (Date.now() - Job.started > 500) jobCard(st);
    Job.timer = setTimeout(jobPoll, 300);
    return;
  }
  jobCard(null);
  const did = (st.copied || 0) + (st.moved || 0), to = st.dest ? placeName(st.dest) : st.destName || '';
  if (st.state === 'cancelled') toast(did ? `Stopped. ${did} item${did === 1 ? ' was' : 's were'} already done.` : 'Stopped. Nothing was changed.');
  else if (did) {
    Snd.play('switch');
    const verb = st.copied && st.moved ? 'copied and moved' : st.copied ? 'copied' : 'moved';
    toast(`${did === 1 ? `"${baseName(st.results[0].to)}"` : did + ' items'} ${verb} to ${to}`);
  }
  if (st.errors && st.errors.length) toast((st.errors.length > 1 ? `${st.errors.length} items could not be done. ` : '') + st.errors[0], true);
  if (Job.cut && st.state === 'done' && !(st.errors || []).length) clipClear();
  await refreshState().catch(() => {});
  if (S.view === 'folders') { try { await openFolder(S.folder, true); } catch (e) { await openFolder(st.dest || S.st.home).catch(fail); } }
  else if (S.view === 'library') await loadLibrary(true).catch(fail);
}
function jobCard(st) {
  let c = $('#jobcard');
  if (!st) { if (c) c.remove(); return; }
  if (!c) {
    c = document.createElement('div'); c.id = 'jobcard'; c.className = 'card jobcard'; c.setAttribute('role', 'status');
    document.body.append(c);
    c.addEventListener('click', e => { if (e.target.closest('#jobCancel')) api('/api/transfer/cancel', {}).catch(fail); });
  }
  const verb = st.action === 'copy' ? 'Copying' : st.action === 'move' ? 'Moving' : st.state === 'planning' ? 'Getting ready' : 'Copying and moving';
  const n = st.count || 0, pct = st.total ? Math.min(100, st.bytes / st.total * 100) : 0;
  c.innerHTML = `<button class="lnk" id="jobCancel">Cancel</button><b>${verb} ${n === 1 ? esc(`"${st.current || ''}"`) : n + ' items'} to ${esc(st.dest ? placeName(st.dest) : st.destName || '')}</b>`
    + `<div class="pbar"><i style="width:${pct.toFixed(1)}%"></i></div>`
    + `<small>${st.total ? `${fmtSize(st.bytes / 2)} of ${fmtSize(st.total / 2)} · each copy is checked` : 'Working…'}${n > 1 ? ` · ${st.done} of ${n}` : ''}</small>`;
}
async function doMove(paths, dest) {            // used by mods (PP.move): photos and videos only
  try {
    const r = await api('/api/move', { paths, dest });
    if (r.moved.length) { Snd.play('switch'); toast(`${r.moved.length} item${r.moved.length === 1 ? '' : 's'} moved to ${baseName(dest) || dest}`); }
    if (r.errors.length) toast(r.errors[0], true);
    await reload();
  } catch (e) { fail(e); }
}
// "Show in file manager" opens Nemo / Explorer (the system's own) with the file selected, unlike
// "Show in folder", which opens the folder inside PixelParfait.
async function revealInFileManager(it) {
  try {
    const r = await api('/api/reveal', { path: it.p });
    if (!r.selected) toast('Opened its folder. Your file manager can\'t pick out the file by itself.');
  } catch (e) { fail(e); }
}
// Set as wallpaper: a small window to pick how the photo fits the screen. The engine keeps its own
// copy of the photo for the desktop. Photos only, never in Hidden (the button isn't shown there).
const FITS = [['fill', 'Fill'], ['fit', 'Fit'], ['center', 'Center'], ['stretch', 'Stretch']];
function wallDialog(it, d) {
  const sup = S.st.caps.wallpaper || {};
  if (!sup.ok) return toast(sup.why || 'Setting the wallpaper isn\'t supported here.', true);
  let fit = S.st.settings.wallFit || 'fill';
  const sw = screen.width * devicePixelRatio, sh = screen.height * devicePixelRatio;
  const box = document.createElement('div');
  box.id = 'wallModal';
  box.innerHTML = `<div class="card dialog wall" role="dialog" aria-modal="true" aria-labelledby="wallT"><h2 id="wallT">Set as wallpaper</h2>
    <div class="wpv"><div class="mon" style="aspect-ratio:${sw}/${sh}"><div class="pic"></div></div>
      <div class="wopt"><b>How it fits</b><div class="hseg" role="radiogroup" aria-label="How it fits">${FITS.map(([v, l]) => `<button type="button" role="radio" data-fit="${v}">${l}</button>`).join('')}</div>
      <small>Your ${sup.desktop === 'Windows' ? '' : esc(sup.desktop) + ' '}desktop will show this photo.</small></div></div>
    <small>PixelParfait keeps its own copy of the photo for the wallpaper, so moving, renaming or deleting the photo later won't break your desktop.</small>
    <div class="row"><button type="button" class="btn" data-w="cancel">Cancel</button><button type="button" class="btn primary" data-w="ok">Set wallpaper</button></div></div>`;
  document.body.append(box);
  const pic = box.querySelector('.pic');
  pic.style.backgroundImage = `url('${thumbUrl(it, 600)}')`;
  const show = () => {
    box.querySelectorAll('[data-fit]').forEach(b => { const on = b.dataset.fit === fit; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    // Center shows the photo at its real size against the real screen
    const real = d.width && d.height ? `${Math.min(100, d.width / sw * 100)}% auto` : 'auto';
    pic.style.backgroundSize = { fill: 'cover', fit: 'contain', stretch: '100% 100%', center: real }[fit];
  };
  show();
  const close = () => { box.remove(); document.removeEventListener('keydown', onKey, true); };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
  document.addEventListener('keydown', onKey, true);
  box.addEventListener('pointerdown', e => { if (e.target === box) close(); });
  box.addEventListener('click', async e => {
    const f = e.target.closest('[data-fit]'); if (f) { fit = f.dataset.fit; return show(); }
    const w = e.target.closest('[data-w]'); if (!w) return;
    if (w.dataset.w === 'cancel') return close();
    w.disabled = true; w.textContent = 'Setting…';
    try {
      await api('/api/wallpaper', { path: it.p, fit });
      saveSettings({ wallFit: fit });
      close(); Snd.play('favorite'); toast('Wallpaper set');
    } catch (err) { close(); fail(err); }
  });
  box.querySelector('[data-w=ok]').focus();
}
async function copyText(text, done) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) {   // older or locked-down windows: the classic way
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.cssText = 'position:fixed;left:-9999px'; document.body.append(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove();
    if (!ok) return toast('Copying didn\'t work here. Select the path and press Ctrl+C.');
  }
  Snd.play('click'); toast(done);
}
async function showInFolder(it) {
  if (V.open) vClose(true, true);
  S.q = ''; $('#search').value = '';
  await openFolder(dirName(it.p));
  const i = S.items.findIndex(x => x.p === it.p);
  if (i >= 0) { while (S.shown <= i) appendTiles(); S.anchor = i; setSel([it.p]); S.tiles[i].scrollIntoView({ block: 'center' }); }
}

/* ----------------------------------------------------------------- Hidden */
// Hidden items live in a private vault that a 4 to 6 digit code opens. The backup code is the only way
// back in if the code is forgotten. The vault locks when you leave Hidden, after a few idle minutes,
// and whenever the app closes.
const H = { mode: 'unlock', flow: null, code: '', first: '', backup: '', bin: '', msg: '', wait: 0, timer: 0, pending: null, from: null, busy: false };
function padReset() {
  clearInterval(H.timer);
  Object.assign(H, { mode: 'unlock', flow: null, code: '', first: '', backup: '', bin: '', msg: '', wait: 0, timer: 0, busy: false });
}
const padShown = () => !(S.st.hidden || {}).open || H.flow === 'change' || H.mode === 'backup';
function padWait(sec) {
  clearInterval(H.timer); H.wait = sec; H.code = '';
  H.timer = setInterval(() => {
    H.wait = Math.max(0, H.wait - 1);
    if (!H.wait) { clearInterval(H.timer); H.msg = ''; }
    if (inHidden() && $('.vcard')) padDraw();
  }, 1000);
}
function padHtml() {
  const hs = S.st.hidden || {}, wait = H.wait > 0;
  let orb = 'lock', title = 'Hidden items', text = '', dots = 0, opt = 0, keypad = true, go = false, extra = '', foot = '', err = false;
  const flowTitle = { setup: 'Set up Hidden', change: 'Change your code', recover: 'Choose a new code' }[H.flow] || 'Hidden items';
  if (H.mode === 'unlock') {
    text = wait ? `Too many wrong tries. Try again in ${fmtDur(H.wait)}.` : H.msg || 'Enter your code';
    err = wait || !!H.msg; dots = hs.len || 6;
    foot = `<div class="vhint">You can also type the numbers on your keyboard</div><button class="linkbtn" data-pad="forgot">Forgot your code?</button>`;
  } else if (H.mode === 'choose') {
    const np = H.pending ? H.pending.length : 0;
    title = flowTitle; text = H.msg || 'Choose a code of 4 to 6 digits' + (np ? `. Then ${np === 1 ? 'your item' : `your ${np} items`} will be hidden.` : ''); err = /match|least/.test(H.msg); dots = 4; opt = 2; go = true;
    if (H.flow === 'setup') foot = '<div class="vhint">Hidden photos and videos move into a private place that only this code opens.</div>';
    if (H.flow !== 'setup' || H.pending) foot += '<button class="linkbtn" data-pad="cancel">Cancel</button>';
  } else if (H.mode === 'confirm') {
    title = flowTitle; text = 'Type the same code again'; dots = H.first.length;
    foot = '<button class="linkbtn" data-pad="restart">Start over</button>';
  } else if (H.mode === 'backup') {
    orb = 'key'; title = 'Your backup code'; keypad = false;
    extra = `<div class="bcode" id="bcode">${esc(H.backup)}</div>`
      + `<p>If you ever forget your code, this backup code is the only way back in. Write it down and keep it somewhere safe.</p>`
      + (H.flow === 'newbackup' ? '<p>Your old backup code no longer works.</p>' : '')
      + `<p class="err">If you lose both, your hidden items can't be opened in PixelParfait.</p>`
      + `<div class="vrow"><button class="btn" data-pad="copy">${ico('copy')}Copy</button><button class="btn primary" data-pad="written">${ico('check')}I wrote it down</button></div>`;
  } else if (H.mode === 'recover') {
    orb = 'key'; title = 'Use your backup code'; keypad = false;
    extra = `<p>Type the backup code you wrote down when you set up Hidden.</p>`
      + `<form id="binForm" class="vrow" style="width:100%"><input class="bin" id="bin" autocomplete="off" spellcheck="false" maxlength="24" placeholder="XXXX-XXXX-XXXX" aria-label="Backup code" value="${esc(H.bin)}">`
      + (wait ? `<p class="err" style="width:100%">Too many wrong tries. Try again in ${fmtDur(H.wait)}.</p>` : H.msg ? `<p class="err" style="width:100%">${esc(H.msg)}</p>` : '')
      + `<button type="button" class="btn" data-pad="back">Back</button><button class="btn primary"${wait ? ' disabled' : ''}>${ico('check')}Check</button></form>`;
  }
  let h = `<div class="vault"><div class="card vcard" id="pad"><div class="vorb">${ico(orb, 38)}</div><h2>${esc(title)}</h2>`;
  if (text) h += `<p class="${err ? 'err' : ''}" aria-live="polite">${esc(text)}</p>`;
  if (keypad) {
    const n = H.code.length, dis = wait || H.busy ? ' disabled' : '';
    h += '<div class="dots" aria-hidden="true">' + Array.from({ length: dots + opt }, (_, i) => `<i class="${i < n ? 'on' : ''}${i >= dots ? ' opt' : ''}"></i>`).join('') + '</div>';
    h += '<div class="keys">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<button class="key" data-key="${k}"${dis}>${k}</button>`).join('')
      + (go ? `<button class="key" data-key="del" aria-label="Delete a digit"${dis}>${ico('left', 22)}</button>` : '<span class="key blank"></span>')
      + `<button class="key" data-key="0"${dis}>0</button>`
      + (go ? `<button class="key go" data-key="ok"${dis || (n < 4 ? ' disabled' : '')}>Next</button>` : `<button class="key" data-key="del" aria-label="Delete a digit"${dis}>${ico('left', 22)}</button>`)
      + '</div>';
  }
  return h + extra + foot + '</div></div>';
}
function padDraw() { if (inHidden() && padShown()) { $('#content').innerHTML = padHtml(); padFocus(); } }
const padRefresh = () => { if (inHidden()) { renderHead(); renderItems(); } };
function padFocus() { const b = $('#bin'); if (b) b.focus(); }
function padKey(k, typed) {
  if (H.busy || H.wait > 0 || !['unlock', 'choose', 'confirm'].includes(H.mode)) return;
  if (typed) { Snd.play('click'); const b = $(`[data-key="${k}"]`); if (b) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120); } }
  if (k === 'del') { H.code = H.code.slice(0, -1); return padDots(); }
  if (k === 'ok') return void padSubmit().catch(fail);
  const max = H.mode === 'unlock' ? (S.st.hidden.len || 6) : H.mode === 'confirm' ? H.first.length : 6;
  if (H.code.length >= max) return;
  H.code += k; padDots();
  if (H.code.length === max) setTimeout(() => padSubmit().catch(fail), 140);   // let the last dot light up first
}
function padDots() {
  const n = H.code.length;
  $$('.dots i').forEach((d, i) => d.classList.toggle('on', i < n));
  const go = $('[data-key=ok]'); if (go) go.disabled = n < 4;
  if (H.msg && H.mode === 'unlock') { H.msg = ''; const p = $('.vcard p'); if (p) { p.textContent = 'Enter your code'; p.className = ''; } }
}
function padShake() { const d = $('.dots'); if (d && !REDUCED) { d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); } }
function padWrong(r, what) {
  H.code = '';
  if (r.wait) { padWait(r.wait); H.msg = ''; }
  else H.msg = `${what}${r.left > 0 ? ` ${r.left} ${r.left === 1 ? 'try' : 'tries'} left before a short wait.` : ''}`;
  padDraw(); padShake();
}
async function padSubmit() {
  if (H.busy) return;
  if (H.mode === 'choose') {
    if (H.code.length < 4) { H.msg = 'Use at least 4 digits.'; padDraw(); return padShake(); }
    Object.assign(H, { first: H.code, code: '', mode: 'confirm', msg: '' });
    return padDraw();
  }
  if (H.mode === 'confirm') {
    if (H.code !== H.first) { Object.assign(H, { mode: 'choose', code: '', first: '', msg: "The two codes didn't match. Choose your code again." }); padDraw(); return padShake(); }
    H.busy = true;
    try {
      if (H.flow === 'setup') {
        const r = await api('/api/hidden/setup', { code: H.code });
        Snd.play('unlock');
        Object.assign(H, { mode: 'backup', backup: r.backup, code: '' });
        await refreshState(); return renderItems();
      }
      if (H.flow === 'recover') {
        const r = await api('/api/hidden/recover', { backup: H.bin, code: H.code });
        if (!r.ok) { Object.assign(H, { mode: 'recover', flow: null, code: '' }); return padWrong(r, 'That backup code is not right.'); }
        Snd.play('unlock'); toast('Your new code is set. Your backup code stays the same.');
        return padDone();
      }
      if (H.flow === 'change') { await api('/api/hidden/change', { code: H.code }); Snd.play('unlock'); toast('Code changed'); return padDone(); }
    } finally { H.busy = false; }
    return;
  }
  if (H.mode === 'unlock') {
    H.busy = true;
    let r;
    try { r = await api('/api/hidden/unlock', { code: H.code }); } finally { H.busy = false; }
    if (r.ok) { Snd.play('unlock'); return padDone(); }
    padWrong(r, 'Wrong code.');
  }
}
async function padDone() {
  const pending = H.pending;
  padReset(); H.pending = null; H.from = null;
  await refreshState();
  if (pending && pending.length) await doHide(pending);
  await loadLibrary();
}
async function padAction(a) {
  if (a === 'forgot') { Object.assign(H, { mode: 'recover', msg: '', code: '' }); return padDraw(); }
  if (a === 'back') { const w = H.wait, t = H.timer; Object.assign(H, { mode: 'unlock', flow: null, msg: '', bin: '' }); H.wait = w; H.timer = t; return padDraw(); }
  if (a === 'restart') { Object.assign(H, { mode: 'choose', code: '', first: '', msg: '' }); return padDraw(); }
  if (a === 'copy') {
    try { await navigator.clipboard.writeText(H.backup); toast('Backup code copied'); }
    catch (e) { const r = document.createRange(); r.selectNodeContents($('#bcode')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Press Ctrl+C to copy it'); }
    return;
  }
  if (a === 'written') { if (H.flow === 'setup') return padDone(); padReset(); return loadLibrary(); }
  if (a === 'cancel') {
    const from = H.from; padReset(); H.pending = null; H.from = null;
    if (from && from.view === 'folders') { S.filter = from.filter; return openFolder(from.folder); }
    if (from) S.filter = from.filter;
    return loadLibrary();
  }
}
content.addEventListener('submit', async e => {
  if (e.target.id !== 'binForm') return;
  e.preventDefault();
  if (H.busy || H.wait > 0) return;
  H.bin = $('#bin').value.trim();
  if (H.bin.replace(/[^a-z0-9]/gi, '').length !== 12) { H.msg = 'A backup code has 12 letters and numbers, like ABCD-EFGH-JKLM.'; return padDraw(); }
  H.busy = true;
  try {
    const r = await api('/api/hidden/recover', { backup: H.bin });
    if (r.ok) { Object.assign(H, { flow: 'recover', mode: 'choose', code: '', msg: 'Backup code accepted. Now choose a new code of 4 to 6 digits.' }); Snd.play('click'); }
    else { H.busy = false; return padWrong(r, 'That backup code is not right.'); }
  } catch (err) { fail(err); } finally { H.busy = false; }
  padDraw();
});
content.addEventListener('input', e => { if (e.target.id === 'bin') H.bin = e.target.value; });
async function hiddenLeave() {               // leaving Hidden locks it again
  const hs = S.st && S.st.hidden;
  if (H.flow === 'setup' || H.pending) { padReset(); H.pending = null; H.from = null; }
  if (!hs || !hs.open) return;
  hs.open = false;
  if (H.flow) padReset();
  try { await api('/api/hidden/lock', {}); } catch (e) { /* app closing */ }
}
async function hiddenLock() {
  if (V.open) vClose(true, true);
  await api('/api/hidden/lock', {});
  Snd.play('switch'); padReset();
  await loadLibrary();
}
function hiddenCheck(hs) {
  const was = S.st.hidden && S.st.hidden.open;
  S.st.hidden = hs;
  if (was && !hs.open && S.view === 'settings') return void renderSettings();
  if (was && !hs.open && inHidden()) {
    if (V.open) vClose(true, true);
    padReset(); toast('Hidden locked itself after a few minutes without use');
    loadLibrary().catch(fail);
  }
}
let hTouch = 0;
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => {
  if (!(inHidden() || S.view === 'settings') || !(S.st && S.st.hidden && S.st.hidden.open) || Date.now() - hTouch < 20000) return;
  hTouch = Date.now();
  api('/api/hidden/touch', {}).then(hiddenCheck).catch(() => {});
}, true));
setInterval(() => {
  if (!(inHidden() || S.view === 'settings') || !(S.st && S.st.hidden && S.st.hidden.open)) return;
  const watching = V.open && isVid() && !vVid.paused;   // a long video counts as use
  api(watching ? '/api/hidden/touch' : '/api/hidden/status', watching ? {} : undefined).then(hiddenCheck).catch(() => {});
}, 10000);
async function doHide(paths, fromViewer) {
  if (!paths.length) return [];
  if (!(S.st.hidden || {}).set) {          // the first time: choose a code, then these get hidden
    if (V.open) vClose(true, true);
    const from = { view: S.view, filter: S.filter, folder: S.folder };
    padReset();
    S.filter = 'hidden'; S.q = ''; $('#search').value = '';
    Object.assign(H, { flow: 'setup', mode: 'choose', pending: paths, from });
    $$('.segb').forEach(b => b.classList.toggle('on', b.dataset.view === 'library'));
    await loadLibrary();
    return [];
  }
  try {
    Snd.play('hide');
    const r = await api('/api/hidden/hide', { paths });
    if (!fromViewer && r.done.length && !inHidden()) await removeFromList(r.done);
    await refreshState();
    if (r.errors.length) toast(r.errors[0], true);
    else if (r.done.length) toast(r.done.length > 1 ? `${r.done.length} items hidden` : 'Hidden. Find it under Hidden in the sidebar.');
    return r.done;
  } catch (e) { fail(e); return []; }
}
async function doUnhide(paths, fromViewer) {
  if (!paths.length) return [];
  try {
    const r = await api('/api/hidden/unhide', { paths });
    if (r.done.length) Snd.play('switch');
    if (!fromViewer && r.done.length) await removeFromList(r.done);
    await refreshState();
    if (r.errors.length) toast(r.errors[0], true);
    else if (r.done.length > 1) toast(`${r.done.length} items unhidden, back in their folders`);
    else if (r.done.length) toast(`Unhidden, back in ${baseName(dirName(r.restored[0])) || dirName(r.restored[0])}`);
    return r.done;
  } catch (e) { fail(e); if (/locked/i.test(e.message)) loadLibrary().catch(() => {}); return []; }
}

// Ctrl + scroll wheel, or Ctrl and + / - / 0, resizes the thumbnails of this page (never the window).
window.addEventListener('wheel', e => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  if (V.open || !pageKey() || S.view === 'settings') return;
  setPageSize(pageSize() + (e.deltaY < 0 ? 10 : -10));
}, { passive: false });
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || !['=', '+', '-', '_', '0'].includes(e.key)) return;
  e.preventDefault();
  if (V.open || !pageKey() || S.view === 'settings') return;
  setPageSize(e.key === '0' ? (S.st.settings.tile || 180) : pageSize() + (e.key === '-' || e.key === '_' ? -10 : 10));
}, true);

/* ------------------------------------------------------------ drag & drop */
document.addEventListener('dragstart', e => {
  const fc = e.target.closest && e.target.closest('.fcard[data-folder]');
  if (fc) {                                   // a folder card: the folder itself moves or copies
    S.drag = [fc.dataset.folder]; S.dragFolder = true;
  } else {
    const tile = e.target.closest && e.target.closest('.tile');
    if (!tile) { e.preventDefault(); return; }  // only tiles and folder cards can be dragged
    const it = S.items[+tile.dataset.i];
    if (!S.sel.has(it.p)) { S.anchor = +tile.dataset.i; setSel([it.p]); }
    S.drag = [...S.sel]; S.dragFolder = false;
  }
  S.dragKind = {};
  e.dataTransfer.effectAllowed = 'copyMove';
  e.dataTransfer.setData('text/plain', S.drag.join('\n'));
});
function dragEnd() { S.drag = null; S.dragOver = null; $$('.drop').forEach(d => d.classList.remove('drop')); const b = $('#dragbadge'); if (b) b.remove(); }
document.addEventListener('dragend', dragEnd);
// What dropping on this target would do, and whether it is allowed at all.
function dropPlan(t, e) {
  const [kind, ...rest] = t.dataset.drop.split(':'), val = rest.join(':');
  if (kind !== 'folder') return S.dragFolder ? null : { kind, val };
  const sep = S.st.sep || '/';
  if (S.drag.some(p => val === p || val.startsWith(p + sep))) return null;            // a folder never goes into itself
  if (!S.dragFolder && !e.ctrlKey && S.drag.every(p => dirName(p) === val)) return null; // already there
  let mode = e.ctrlKey ? 'copy' : e.shiftKey ? 'move' : null;
  if (!mode) {
    if (!(val in S.dragKind)) {
      S.dragKind[val] = 'move';
      api('/api/dropkind', { paths: S.drag.slice(0, 20), dest: val }).then(r => { S.dragKind[val] = r.mode; dragBadge(); }).catch(() => {});
    }
    mode = S.dragKind[val];
  }
  return { kind, val, mode };
}
// Inside a drive (a USB stick on Linux lives at /media/you/NAME), the path starts at the drive,
// shown by its name, and the sidebar opens under DRIVES instead of under Computer.
function driveOf(p) {
  const sep = S.st.sep || '/';
  return (S.st.drives || []).filter(d => p === d.path || p.startsWith(d.path.endsWith(sep) ? d.path : d.path + sep)).sort((a, b) => b.path.length - a.path.length)[0];
}
function driveCrumbs(cr) {
  const d = cr.length && driveOf(cr[cr.length - 1].path);
  if (!d) return cr;
  const k = cr.findIndex(c => c.path === d.path || c.path + (S.st.sep || '/') === d.path);
  return k < 0 ? cr : [{ ...cr[k], name: d.name }, ...cr.slice(k + 1)];
}
const placeName = p => { const d = (S.st.drives || []).find(x => x.path === p); return d ? d.name : p === S.st.home ? 'Home' : baseName(p) || p; };
function dragBadge() {
  const o = S.dragOver;
  let b = $('#dragbadge');
  const plan = S.drag && o && dropPlan(o.t, o);
  if (!plan) { if (b) b.hidden = true; return null; }
  if (!b) { b = document.createElement('div'); b.id = 'dragbadge'; b.className = 'dragbadge'; document.body.append(b); }
  const n = S.drag.length, what = S.dragFolder ? `"${baseName(S.drag[0])}"` : n === 1 ? '1 item' : n + ' items';
  const text = plan.kind === 'folder' ? `${plan.mode === 'copy' ? 'Copy' : 'Move'} ${what} to ${placeName(plan.val)}`
    : plan.kind === 'hidden' ? `Hide ${what}` : `Add ${what} to the album`;
  const html = `<span class="plus">${plan.kind === 'folder' && plan.mode !== 'copy' ? '→' : '+'}</span>${esc(text)}`;
  if (b.innerHTML !== html) b.innerHTML = html;
  b.hidden = false;
  b.style.left = Math.min(o.clientX + 18, innerWidth - b.offsetWidth - 8) + 'px';
  b.style.top = Math.min(o.clientY + 22, innerHeight - 44) + 'px';
  return plan;
}
document.addEventListener('dragover', e => {
  const t = S.drag && e.target.closest && e.target.closest('[data-drop]');
  $$('.drop').forEach(d => d !== t && d.classList.remove('drop'));
  S.dragOver = t ? { t, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, clientX: e.clientX, clientY: e.clientY } : null;
  const plan = dragBadge();
  if (!plan) return;
  e.preventDefault(); e.dataTransfer.dropEffect = plan.mode === 'copy' ? 'copy' : 'move'; t.classList.add('drop');
});
document.addEventListener('drop', e => {
  const t = S.drag && e.target.closest && e.target.closest('[data-drop]');
  const plan = t && dropPlan(t, e);
  if (!plan) return dragEnd();
  e.preventDefault();
  const paths = S.drag;
  dragEnd();
  if (plan.kind === 'folder') runJob(paths, plan.val, e.ctrlKey ? 'copy' : e.shiftKey ? 'move' : 'auto');
  else if (plan.kind === 'hidden') doHide(paths);
  else api('/api/album/add', { id: +plan.val, paths }).then(() => { Snd.play('click'); toast('Added to album'); return refreshState(); }).catch(fail);
});

/* ----------------------------------------------------------------- search */
let searchTimer = 0;
$('#search').addEventListener('input', e => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { S.q = e.target.value.trim(); if (V.open) vClose(true, true); reload(false).catch(fail); }, 260);
});

/* ----------------------------------------------------------------- viewer */
const V = { open: false, i: 0, z: 1, tx: 0, ty: 0, rot: 0, nw: 0, nh: 0, controls: true, details: false, slide: 0, mode: null, token: 0 };
const vImg = $('#vImg'), vVid = $('#vVid'), vStage = $('#vStage'), viewer = $('#viewer');
const cur = () => S.items[V.i];
const isVid = () => cur() && cur().k === 'video';

function vOpen(i, tile) {
  if (i < 0 || !S.items[i]) return;
  if (!restoring) Snd.play('open');
  V.open = true; V.i = i;
  $('#selbar').hidden = true;
  viewer.hidden = false; viewer.classList.add('in'); $('#body').classList.add('viewing'); document.documentElement.classList.add('vopen');
  setTimeout(() => viewer.classList.remove('in'), 260);
  vShow();
  pushNav();
  const src = tile && $('img', tile);
  if (src && !REDUCED && src.naturalWidth) {
    const from = tile.getBoundingClientRect(), st = vStage.getBoundingClientRect();
    const ar = src.naturalWidth / src.naturalHeight, w = Math.min(st.width, st.height * ar), h = w / ar;
    const g = src.cloneNode(); g.className = 'ghost';
    Object.assign(g.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' });
    document.body.append(g);
    const m = isVid() ? vVid : vImg; m.style.visibility = 'hidden';
    g.animate([{}, { left: st.left + (st.width - w) / 2 + 'px', top: st.top + (st.height - h) / 2 + 'px', width: w + 'px', height: h + 'px' }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' })
      .onfinish = () => { m.style.visibility = ''; g.remove(); };
  }
}
function vClose(quiet, hard) {
  if (!V.open) return;
  // A normal close is a step back in history, so Forward can reopen the viewer.
  if (!hard && !restoring) {
    const t = tabCur(), here = t && t.hist && t.hist[t.pos];
    if (here && here.viewer && t.pos > 0 && !t.hist[t.pos - 1].viewer) return void navTo(t.pos - 1);
  }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  vEndModes(); vStopSlide();
  vVid.pause(); vVid.removeAttribute('src'); vVid.load();
  V.open = false; viewer.hidden = true; $('#body').classList.remove('viewing'); document.documentElement.classList.remove('vopen');
  Cap.pump();
  modsHook('modsNotify', 'close');
  if (!quiet) Snd.play('switch');
  const it = cur(), tile = it && S.tiles[V.i];
  if (tile) { S.anchor = V.i; setSel([it.p]); tile.scrollIntoView({ block: 'nearest' }); if (!REDUCED) tile.animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.3,1.5,.5,1)' }); }
  updateSelBar();
}
function vHeader() {
  const it = cur(), hid = inHidden(), hb = $('#dHide');
  $('#vName').textContent = it.n;
  viewer.classList.toggle('hiddenmode', hid);
  hb.innerHTML = ico(hid ? 'eyeon' : 'eyeoff') + `<span class="t">${hid ? 'Unhide' : 'Hide'}</span>`;
  hb.dataset.tip = hid ? 'Unhide (H)' : 'Hide (H)'; hb.setAttribute('aria-label', hid ? 'Unhide' : 'Hide');
  const where = S.view === 'folders' ? (baseName(S.folder) || S.folder) : headTitle();
  $('#vCount').textContent = `${V.i + 1} of ${S.total.toLocaleString()} in ${where}`;
}
function vShow(dir) {
  const it = cur();
  if (!it) return vClose(true);
  const token = ++V.token;
  vEndModes();
  V.z = 1; V.tx = V.ty = 0; V.rot = 0;
  vHeader(); vSyncFav(); vFilm();
  if (!restoring) { const t = tabCur(), here = t && t.hist && t.hist[t.pos]; if (here && here.viewer && !inHidden()) { here.viewer = it.p; saveTabs(); } }
  $('#vMsg').hidden = true;
  viewer.classList.toggle('video', it.k === 'video');
  $('#vTransport').hidden = it.k !== 'video';
  vVid.pause();
  if (it.k === 'video') {
    vImg.hidden = true; vVid.hidden = false;
    Cap.hold(); V.retried = false;
    V.nw = 16; V.nh = 9; vLayout();
    vVid.src = fileUrl(it); vVid.playbackRate = 1;
    setSpeedUI(1); speedOpen(false); applyVol(); applyEnd();
    vVid.play().catch(() => {});
  } else {
    vVid.hidden = true; vVid.removeAttribute('src'); vVid.load();
    vImg.hidden = false; Cap.pump();
    const tile = S.tiles[V.i], th = tile && $('img', tile);
    if (th && th.naturalWidth) { V.nw = th.naturalWidth; V.nh = th.naturalHeight; vImg.src = th.src; vLayout(true); }
    const full = new Image();
    full.onload = () => { if (token !== V.token) return; V.nw = full.naturalWidth; V.nh = full.naturalHeight; vImg.src = full.src; vLayout(true); };
    full.onerror = () => { if (token === V.token) vMessage('This photo could not be shown.'); };
    full.src = fileUrl(it);
    if (dir && !REDUCED) { vImg.classList.remove('swap'); void vImg.offsetWidth; vImg.classList.add('swap'); }
  }
  if (V.details) vDetails();
  if (V.i > S.items.length - 8) loadMore();
  modsHook('modsNotify', 'open');
}
// Windows won't move, rename or delete a file while the window is still streaming it, so the viewer lets
// go of the video first, and loads it again (at the same moment) if it is still needed.
function vRelease(it) {
  if (!V.open || !isVid() || !vVid.getAttribute('src') || (it && cur() !== it)) return null;
  const state = { t: vVid.currentTime, playing: !vVid.paused };
  vVid.pause(); vVid.removeAttribute('src'); vVid.load();
  return state;
}
function vResume(state) {
  if (!state || !V.open || !isVid()) return;
  vShow(0);
  vVid.addEventListener('loadedmetadata', () => {
    try { vVid.currentTime = state.t; } catch (e) { /* not seekable yet */ }
    if (!state.playing) vVid.pause();
  }, { once: true });
}
function vMessage(text) {
  const it = cur();
  $('#vMsg').innerHTML = `<div>${esc(text)}</div><button class="btn" id="vExternal">${ico('open')}Open in another app</button>`;
  vVid.pause();   // the message covers the video, so it must not keep playing (and be heard) behind it
  $('#vMsg').hidden = false; vImg.hidden = true; vVid.hidden = true;
  $('#vExternal').onclick = () => api('/api/open', { path: it.p }).catch(fail);
}
// A video can fail while it is starting up and then play fine a moment later, so the first error is
// answered with a quiet second try. Only if that fails too does the message show. Both are noted in
// video-problems.log, so a video that keeps failing can be looked into.
vVid.addEventListener('error', () => {
  if (!V.open || !isVid() || !vVid.getAttribute('src')) return;
  const it = cur(), err = vVid.error || {}, name = it.p.split(/[\\/]/).pop();
  const note = what => fetch('/api/vlog', { method: 'POST', headers: { 'X-PP-Token': T, 'Content-Type': 'application/json' },
    body: JSON.stringify({ what, name, code: err.code || 0, msg: err.message || '' }) }).catch(() => {});
  if (!V.retried) {
    V.retried = true; note('retried');
    const token = V.token;
    setTimeout(() => {
      if (!V.open || V.token !== token || cur() !== it) return;
      vVid.src = fileUrl(it) + '&again=1'; vVid.play().catch(() => {});
    }, 400);
    return;
  }
  note('failed');
  vMessage('This video format cannot be played here.');
});
vVid.addEventListener('loadedmetadata', () => { if (vVid.videoWidth) { V.nw = vVid.videoWidth; V.nh = vVid.videoHeight; vLayout(); } });

function vLayout(placeOnly) {
  const m = isVid() ? vVid : vImg, sw = vStage.clientWidth, sh = vStage.clientHeight;
  if (!V.nw || !sw) return;
  const odd = V.rot % 180 !== 0, bw = odd ? V.nh : V.nw, bh = odd ? V.nw : V.nh;
  const fs = document.fullscreenElement === viewer, pad = fs ? 0 : 16;
  // Photos are never stretched past their real pixels (that is what made them look soft, most of all on
  // screens set to 125% or 150% scaling); only tiny images get a little boost. Zooming is still up to the user.
  const sharp = 1 / (window.devicePixelRatio || 1);
  const s = Math.min((sw - pad) / bw, (sh - pad) / bh, isVid() || S.st.settings.realSize === false ? Infinity : Math.max(sharp, 320 / Math.max(bw, bh)));
  const w = V.nw * s, h = V.nh * s;
  m.style.width = w + 'px'; m.style.height = h + 'px';
  V.bw = bw * s; V.bh = bh * s;
  vClampPan();
  m.style.transform = `translate(-50%,-50%) translate(${V.tx}px,${V.ty}px) scale(${V.z}) rotate(${V.rot}deg)`;
  m.classList.toggle('zoomed', V.z > 1);
}
function vClampPan() {
  const sw = vStage.clientWidth, sh = vStage.clientHeight;
  const mx = Math.max(0, (V.bw * V.z - sw) / 2), my = Math.max(0, (V.bh * V.z - sh) / 2);
  V.tx = clamp(V.tx, -mx, mx); V.ty = clamp(V.ty, -my, my);
}
new ResizeObserver(() => { if (V.open) { vLayout(); if (V.mode === 'crop') cropDraw(); } }).observe(vStage);

function vNav(d) {
  if (V.mode) return;
  const n = V.i + d;
  if (n < 0 || n >= S.items.length) { if (!REDUCED) (isVid() ? vVid : vImg).animate([{ translate: '0' }, { translate: (d * 18) + 'px 0' }, { translate: '0' }], { duration: 220 }); return; }
  V.i = n; vShow(d);
}
$('#vPrev').addEventListener('click', () => { vStopSlide(); vNav(-1); });
$('#vNext').addEventListener('click', () => { vStopSlide(); vNav(1); });
$('#vBack').addEventListener('click', () => vClose(true));
$('#vName').addEventListener('click', () => { if (!inHidden()) doRename(cur()); });

// zoom: wheel zooms at the pointer, drag pans, double-click toggles
vStage.addEventListener('wheel', e => {
  if (!V.mode && isVid()) return wheelVol(e);
  if (V.mode || isVid()) return;
  e.preventDefault();
  const r = vStage.getBoundingClientRect(), cx = e.clientX - r.left - r.width / 2, cy = e.clientY - r.top - r.height / 2;
  const nz = clamp(V.z * Math.exp(-e.deltaY * 0.0016), 1, 16);
  V.tx = cx - (cx - V.tx) * nz / V.z; V.ty = cy - (cy - V.ty) * nz / V.z; V.z = nz;
  if (nz === 1) V.tx = V.ty = 0;
  vLayout();
}, { passive: false });
let pan = null;
vStage.addEventListener('pointerdown', e => {
  if (V.mode || isVid() || e.button !== 0 || V.z <= 1 || e.target !== vImg) return;
  pan = { x: e.clientX, y: e.clientY, tx: V.tx, ty: V.ty }; vStage.setPointerCapture(e.pointerId); vImg.classList.add('panning');
});
vStage.addEventListener('pointermove', e => { if (pan) { V.tx = pan.tx + e.clientX - pan.x; V.ty = pan.ty + e.clientY - pan.y; vLayout(); } });
const endPan = () => { pan = null; vImg.classList.remove('panning'); };
vStage.addEventListener('pointerup', endPan); vStage.addEventListener('pointercancel', endPan);
vStage.addEventListener('dblclick', e => {
  if (V.mode || isVid()) { if (isVid() && !V.mode) vFullscreen(); return; }
  if (V.z > 1) { V.z = 1; V.tx = V.ty = 0; }
  else { const r = vStage.getBoundingClientRect(), cx = e.clientX - r.left - r.width / 2, cy = e.clientY - r.top - r.height / 2; V.z = 2.5; V.tx = -cx * 1.5; V.ty = -cy * 1.5; }
  vLayout();
});
vVid.addEventListener('click', () => { if (!V.mode) vVid.paused ? vVid.play().catch(() => {}) : vVid.pause(); });

function vFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else viewer.requestFullscreen().catch(() => toast('Full screen is not available here', true));
}
$('#vFull').addEventListener('click', vFullscreen);
document.addEventListener('fullscreenchange', () => { V.z = 1; V.tx = V.ty = 0; if (!isFs()) { V.barOff = false; const n = $('#fsNote'); if (n) n.hidden = true; } if (V.mode === 'trim') trimEnd(); if (V.mode === 'crop') cropEnd(); fsWake(); setTimeout(vLayout, 30); });
// In full screen the play bar shows while the mouse moves (or the video is paused) and fades away otherwise.
// The full-screen bar (Nov 26): only the bottom fifth of the screen calls it; it leaves 1 s after the mouse
// stops (even resting on it) while a video plays; the pointer hides on its own 1 s after it stops. B (or the
// bar's eye button) turns the bar off completely until B again or leaving full screen, for clean screenshots.
let fsTimer = 0, curTimer = 0;
const isFs = () => document.fullscreenElement === viewer;
function fsBusy() {            // never hide the bar under a held button, an open speed menu or the volume pop-up in use
  return Ptr.down || !$('.speed').hidden || $('#tVolWrap').matches(':hover') || $('#tVolWrap').classList.contains('show');
}
function fsWake() {
  clearTimeout(fsTimer);
  if (!isFs()) { viewer.classList.remove('idle', 'nocur'); return; }
  if (V.barOff) { viewer.classList.add('idle'); return; }
  viewer.classList.remove('idle');
  fsTimer = setTimeout(function hide() {
    if (!isFs() || V.barOff) return;
    if (!(isVid() && !vVid.paused)) return;                 // a paused video keeps its bar
    if (fsBusy()) { fsTimer = setTimeout(hide, 400); return; }
    viewer.classList.add('idle');
  }, 1000);
}
function fsPointer() {         // the pointer shows when it moves and hides again 1 s after it stops
  viewer.classList.remove('nocur'); clearTimeout(curTimer);
  if (isFs()) curTimer = setTimeout(() => { if (isFs() && !Ptr.down) viewer.classList.add('nocur'); }, 1000);
}
const Ptr = { down: false };
viewer.addEventListener('pointerdown', () => { Ptr.down = true; if (isFs() && !V.barOff && !viewer.classList.contains('idle')) fsWake(); });
addEventListener('pointerup', () => { Ptr.down = false; });
viewer.addEventListener('mousemove', e => {
  fsPointer();
  if (!isFs()) return;
  const onBar = !viewer.classList.contains('idle') && e.target.closest && e.target.closest('.vlow');
  if (e.clientY >= innerHeight * 0.8 || onBar) fsWake();
});
function fsNote(text) {        // a short message inside the full-screen view (the normal messages sit outside it)
  let n = $('#fsNote');
  if (!n) { n = document.createElement('div'); n.id = 'fsNote'; n.className = 'toast'; n.setAttribute('role', 'status'); viewer.append(n); }
  n.textContent = text; n.classList.remove('out'); n.hidden = false;
  clearTimeout(fsNote.t); fsNote.t = setTimeout(() => { n.classList.add('out'); setTimeout(() => { n.hidden = true; }, 320); }, 2200);
}
function fsBarToggle() {
  if (!isFs() || !isVid()) return;
  V.barOff = !V.barOff;
  if (V.barOff) { viewer.classList.add('idle', 'nocur'); clearTimeout(fsTimer); fsNote('Bar hidden. Press B to bring it back.'); }
  else { fsWake(); fsNote('Bar back.'); }
}
vVid.addEventListener('pause', fsWake); vVid.addEventListener('play', fsWake);
function vSkip(sec) {
  if (!isVid() || !isFinite(vVid.duration)) return;
  vVid.currentTime = clamp(vVid.currentTime + sec, 0, vVid.duration - 0.05); fsWake();
}
const skipSec = () => S.st.settings.skipSec || 10;
function applySkip() {
  const n = skipSec();
  $('#tBack').innerHTML = ico('skipb') + n; $('#tFwd').innerHTML = n + ico('skipf');
  $('#tBack').dataset.tip = `Back ${n} s (↓)`; $('#tFwd').dataset.tip = `Forward ${n} s (↑)`;
  $('#tBack').setAttribute('aria-label', `Back ${n} seconds`); $('#tFwd').setAttribute('aria-label', `Forward ${n} seconds`);
}
$('#tBack').addEventListener('click', () => vSkip(-skipSec()));
$('#tFwd').addEventListener('click', () => vSkip(skipSec()));
$('#tFull').addEventListener('click', vFullscreen);
$('#tHideBar').addEventListener('click', fsBarToggle);

function applyFilm(on) { V.controls = on; $('#vControls').setAttribute('aria-pressed', on); viewer.classList.toggle('nocontrols', !on); }
$('#vControls').addEventListener('click', () => { applyFilm(!V.controls); saveSettings({ film: V.controls }); if (V.open) vLayout(); });
$('#vDetailsBtn').addEventListener('click', e => { V.details = !V.details; e.currentTarget.setAttribute('aria-pressed', V.details); $('#vDetails').hidden = !V.details; if (V.details) vDetails(); });
async function vDetails() {
  if (!V.details || !cur()) return;
  const it = cur(), token = V.token;
  try {
    const d = await api('/api/details?p=' + enc(it.p));
    if (token !== V.token || !V.details) return;
    const kv = (k, v) => v ? `<div><div class="k">${k}</div><div class="v">${esc(v)}</div></div>` : '';
    const when = new Date(d.mtime * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    const hid = inHidden();
    // Outside Hidden the full path is shown with a Copy button. Hidden items never show it: their real
    // file names are meaningless and would only reveal where the vault is.
    const loc = hid ? kv('HIDDEN FROM', d.folder)
      : `<div><div class="k">LOCATION</div><div class="v vpath"><span>${esc(it.p).replace(/([\\/])/g, '$1<wbr>')}</span><button class="cp" id="vCopyPath" title="Copy path" aria-label="Copy path">${ico('copy')}</button></div></div>`;
    const tagRow = hid ? '' : `<div><div class="k">TAGS</div><div class="v tchips">${(d.tags || []).map(t => `<span class="tchip">${tagDot(t.color)}<button class="tn" data-tagopen="${t.id}" title="Show everything tagged ${esc(t.name)}">${esc(t.name)}</button><button class="tx" data-tagx="${t.id}" aria-label="Take ${esc(t.name)} off" title="Take it off">${ico('x', 11, 'stroke-width="3"')}</button></span>`).join('')}<button class="tchip add" id="vTagAdd" title="Add a tag (T)">${ico('plus', 12, 'stroke-width="3"')}Add tag</button></div></div>`;
    $('#vDetails').innerHTML = '<h2>Details</h2>' + kv('NAME', d.name) + loc + tagRow + kv(d.taken ? 'TAKEN' : 'DATE', d.taken || when)
      + kv('SIZE', fmtSize(d.size) + (d.width ? `, ${d.width} × ${d.height}` : '')) + (d.duration ? kv('LENGTH', fmtDur(d.duration)) : '')
      + (hid ? kv('HIDDEN ON', new Date(d.hidden * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })) : kv('ALBUMS', d.albums.join(', ') || 'None'))
      + (hid ? '' : `<div class="grow"></div>${it.k === 'image' ? `<button class="btn${(S.st.caps.wallpaper || {}).ok ? '' : ' off'}" id="vWall">${ico('image')}Set as wallpaper</button>` : ''}<button class="btn" id="vReveal">${ico('folder')}Show in folder</button><button class="btn" id="vSysReveal">${ico('open')}Show in file manager</button><button class="btn" id="vRen">${ico('edit')}Rename</button>`);
    if (!hid) {
      $('#vReveal').onclick = () => showInFolder(it).catch(fail);
      $('#vSysReveal').onclick = () => revealInFileManager(it);
      if ($('#vWall')) $('#vWall').onclick = () => wallDialog(it, d);
      $('#vCopyPath').onclick = () => copyText(it.p, 'Path copied');
      $('#vRen').onclick = () => doRename(it);
    }
    modsHook('modsDecorate', 'details');
  } catch (e) { $('#vDetails').innerHTML = '<h2>Details</h2><div class="v">Not available.</div>'; }
}
function vSyncFav(pop) {
  const it = cur(), b = $('#dFav');
  if (!it) return;
  b.innerHTML = `<span style="color:var(--pink)"${pop ? ' class="pop"' : ''}>${heartIco(16, it.f)}</span><span class="t">${it.f ? 'Favorited' : 'Favorite'}</span>`;
  b.setAttribute('aria-pressed', !!it.f);
  b.dataset.tip = it.f ? 'Unfavorite (F)' : 'Favorite (F)'; b.setAttribute('aria-label', it.f ? 'Unfavorite' : 'Favorite');
  if (pop && it.f) burst($('svg', b));
}
function vFilm() {
  const film = $('#vFilm'), n = S.items.length, span = 6;
  let a = Math.max(0, V.i - span), b = Math.min(n, a + span * 2 + 1); a = Math.max(0, b - span * 2 - 1);
  let h = '';
  for (let i = a; i < b; i++) h += `<button class="fthumb${i === V.i ? ' on' : ''}" data-i="${i}" data-snd="none" aria-label="${i === V.i ? 'Current item' : 'Go to ' + esc(S.items[i].n)}" style="background-image:url('${thumbUrl(S.items[i], 120)}')"></button>`;
  film.innerHTML = h;
}
$('#vFilm').addEventListener('click', e => { const b = e.target.closest('.fthumb'); if (b) { vStopSlide(); V.i = +b.dataset.i; vShow(1); } });
$('#dFav').addEventListener('click', () => doFavorite([cur()], !cur().f));
$('#dAlbum').addEventListener('click', e => pickAlbum([cur().p], e.currentTarget));
$('#dRotate').addEventListener('click', () => { V.rot = (V.rot + 90) % 360; V.z = 1; V.tx = V.ty = 0; vLayout(); });
$('#dTrash').addEventListener('click', vTrash);
async function vTrash() {
  const it = cur();
  if (!it || V.mode || V.busy) return;
  V.busy = true;
  try {
    const m = isVid() ? vVid : vImg;
    if (!REDUCED) { m.classList.add('drop'); m.style.transform += ' translateY(60px) scale(.6) rotate(6deg)'; }
    Snd.play('trash');
    const held = vRelease(it);
    const r = await api('/api/trash', { paths: [it.p] });
    if (!REDUCED) await sleep(180);
    m.classList.remove('drop');
    if (!r.done.length) { vLayout(); vResume(held); return toast(r.errors[0] || 'Could not move it to the Trash', true); }
    vDropCurrent(it);
    refreshState().catch(() => {});
  } catch (e) { fail(e); vLayout(); } finally { V.busy = false; }
}
function vDropCurrent(it) {         // the item left this list (trashed, hidden, unhidden): show the next one
  S.items.splice(V.i, 1); S.total--; S.sel.delete(it.p);
  renderItems(true);
  if (!S.items.length) vClose(true); else { V.i = Math.min(V.i, S.items.length - 1); vShow(1); }
}
$('#dHide').addEventListener('click', () => vHide());
async function vHide() {
  const it = cur();
  if (!it || V.mode || V.busy) return;
  if (!inHidden() && !(S.st.hidden || {}).set) return doHide([it.p]);   // first time: set up a code first
  V.busy = true;
  const m = isVid() ? vVid : vImg;
  try {
    if (!REDUCED) { m.classList.add('drop'); m.style.transform += ' scale(.25)'; m.style.opacity = '0'; }
    const held = vRelease(it);
    const done = inHidden() ? await doUnhide([it.p], true) : await doHide([it.p], true);
    if (!REDUCED) await sleep(180);
    m.classList.remove('drop'); m.style.opacity = '';
    if (!done.length) { vLayout(); return vResume(held); }
    vDropCurrent(it);
  } catch (e) { fail(e); m.style.opacity = ''; vLayout(); } finally { V.busy = false; }
}
function slideTip(on) { const b = $('#dSlide'); b.dataset.tip = on ? 'Stop slideshow' : 'Slideshow'; b.setAttribute('aria-label', b.dataset.tip); b.querySelector('svg').outerHTML = ico(on ? 'pause' : 'play'); }
function vStopSlide() { if (V.slide) { clearInterval(V.slide); V.slide = 0; $('#dSlide .t').textContent = 'Slideshow'; slideTip(false); applyEnd(); } }
$('#dSlide').addEventListener('click', () => {
  if (V.slide) return vStopSlide();
  $('#dSlide .t').textContent = 'Stop'; slideTip(true);
  V.slide = setInterval(() => { if (isVid() && !vVid.ended) return; if (V.i >= S.items.length - 1) return vStopSlide(); V.i++; vShow(1); }, (S.st.settings.slideSec || 3) * 1000);
  applyEnd();
});
function vEndModes() { if (V.mode === 'crop') cropEnd(); if (V.mode === 'trim') trimEnd(); }

/* ---------------------------------------------------------- video controls */
$('#tPlay').addEventListener('click', () => vVid.paused ? vVid.play().catch(() => {}) : vVid.pause());
function setSpeedUI(r) { $$('.speed .pill').forEach(p => p.classList.toggle('on', +p.dataset.speed === r)); $('#tSpeedV').textContent = r + 'x'; }
function speedOpen(on) { $('.speed').hidden = !on; $('#tSpeed').setAttribute('aria-expanded', on); $('.speedwrap').classList.toggle('open', on); }
$('#tSpeed').addEventListener('click', () => speedOpen($('.speed').hidden));
document.addEventListener('pointerdown', e => { if (!$('.speed').hidden && !e.target.closest('.speedwrap')) speedOpen(false); }, true);
// Video volume is the app's own, separate from the interface sounds, and remembered.
function applyVol() {
  const s = S.st.settings, v = s.videoVolume ?? 100, m = !!s.videoMuted || v === 0, b = $('#tMute');
  vVid.volume = clamp(v / 100, 0, 1); vVid.muted = m;
  $('#tVol').value = v;
  $('#tVolN').textContent = m ? 'Muted' : String(v); $('#tVolPop').classList.toggle('muted', m);
  b.innerHTML = ico(m ? 'mute' : 'speaker', 18);
  b.dataset.tip = m ? 'Unmute (M)' : 'Mute (M)'; b.setAttribute('aria-label', m ? 'Unmute' : 'Mute');
}
function setVol(patch) { saveSettings(patch); applyVol(); fsWake(); }
function toggleMute() {
  const s = S.st.settings;
  if (s.videoMuted || s.videoVolume === 0) setVol({ videoMuted: false, videoVolume: s.videoVolume || 50 }); else setVol({ videoMuted: true });
}
$('#tMute').addEventListener('click', toggleMute);
// The scroll wheel changes the video volume, 5 per notch: over the speaker and its pop-up, and over the video
// itself (photos keep wheel-to-zoom). Touchpads send many small scrolls; they are added up into whole notches.
const Wheel = { acc: 0, showT: 0 };
function wheelVol(e) {
  if (e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
  let step = 0;
  if (Math.abs(d) >= 40) { Wheel.acc = 0; step = Math.sign(d); }      // a mouse wheel click: one step, whatever size the system reports
  else {                                                                // touchpad: add the little scrolls up
    Wheel.acc += d;
    if (Math.abs(Wheel.acc) >= 50) { step = Math.sign(Wheel.acc); Wheel.acc -= step * 50; }
  }
  if (!step) return;
  const s = S.st.settings, from = s.videoMuted ? 0 : (s.videoVolume ?? 100);
  setVol({ videoVolume: clamp(from - step * 5, 0, 100), videoMuted: false });
  const w = $('#tVolWrap'); w.classList.add('show'); clearTimeout(Wheel.showT);
  Wheel.showT = setTimeout(() => w.classList.remove('show'), 1000);
}
$('#tVolWrap').addEventListener('wheel', wheelVol, { passive: false });
// after a mouse drag the slider lets go of focus, so the pop-up can close (Tab still reaches it from the keyboard)
$('#tVol').addEventListener('pointerup', () => setTimeout(() => $('#tVol').blur(), 0));
// What happens when a video ends: stop (default), loop it, or go on to the next video.
// Loop and auto-play next exclude each other; a running slideshow takes over from both.
function applyEnd() {
  const s = S.st.settings, loop = !!s.videoLoop, next = !!s.videoNext && !loop;
  vVid.loop = loop && !V.slide;
  const set = (b, on, name) => { b.setAttribute('aria-pressed', on); b.dataset.tip = `${name}: ${on ? 'on' : 'off'}`; };
  set($('#tLoop'), loop, 'Loop'); set($('#tNext'), next, 'Auto-play next');
}
$('#tLoop').addEventListener('click', () => { const on = !S.st.settings.videoLoop; saveSettings({ videoLoop: on, videoNext: on ? false : S.st.settings.videoNext }); applyEnd(); toast(on ? 'Loop on: this video repeats' : 'Loop off'); });
$('#tNext').addEventListener('click', () => { const on = !(S.st.settings.videoNext && !S.st.settings.videoLoop); saveSettings({ videoNext: on, videoLoop: on ? false : S.st.settings.videoLoop }); applyEnd(); toast(on ? 'Auto-play on: the next video starts when this one ends' : 'Auto-play off'); });
vVid.addEventListener('ended', async () => {
  if (!V.open || V.slide || V.mode || !S.st.settings.videoNext || S.st.settings.videoLoop) return;
  const from = V.i, find = () => S.items.findIndex((x, j) => j > from && x.k === 'video');
  let j = find();
  for (let k = 0; j < 0 && k < 20 && S.items.length < S.total; k++) { await loadMore(); j = find(); }
  if (!V.open || V.i !== from) return;
  if (j < 0) return toast('That was the last video here');
  V.i = j; vShow(1);
  toast('Playing next: ' + cur().n);
});
$('#tVol').addEventListener('input', e => setVol({ videoVolume: +e.target.value, videoMuted: false }));
const syncPlay = () => { $('#tPlay').innerHTML = ico(vVid.paused ? 'play' : 'pause', 20); };
vVid.addEventListener('play', syncPlay); vVid.addEventListener('pause', syncPlay);
vVid.addEventListener('timeupdate', () => {
  const d = vVid.duration || 0;
  if (V.mode === 'trim' && vVid.currentTime >= TR.b - 0.03 && !vVid.paused) { vVid.currentTime = TR.a; }
  $('#tTime').textContent = `${fmtDur(vVid.currentTime)} / ${fmtDur(d)}`;
  if (!$('#tSeek').matches(':active')) $('#tSeek').value = d ? vVid.currentTime / d * 1000 : 0;
});
$('#tSeek').addEventListener('input', e => { if (vVid.duration) vVid.currentTime = e.target.value / 1000 * vVid.duration; });
$('.speed').addEventListener('click', e => {
  const p = e.target.closest('[data-speed]');
  if (!p) return;
  vVid.playbackRate = +p.dataset.speed;
  setSpeedUI(+p.dataset.speed); speedOpen(false);
  if (V.mode === 'trim') trimDraw();
});
const TR = { a: 0, b: 0 };
$('#tTrim').addEventListener('click', () => V.mode === 'trim' ? trimEnd() : trimStart());
function trimStart() {
  const d = vVid.duration;
  if (!d || !isFinite(d)) return toast('The video is still loading', true);
  if (!S.st.caps.ffmpeg) return toast('Trimming needs ffmpeg installed on this computer', true);
  vStopSlide();
  V.mode = 'trim'; viewer.classList.add('editing');
  TR.a = 0; TR.b = d;
  $('#trimPanel').hidden = false;
  const it = cur(), n = 10;
  $('#trimFrames').innerHTML = Array.from({ length: n }, (_, k) => `<img alt="" src="/thumb?t=${T}&s=96&v=${Math.round(it.m)}&at=${(d * (k + 0.5) / n).toFixed(2)}&p=${enc(it.p)}">`).join('');
  trimDraw();
}
function trimEnd() { V.mode = null; viewer.classList.remove('editing'); $('#trimPanel').hidden = true; }
function trimDraw() {
  const d = vVid.duration || 1, la = TR.a / d * 100, lb = (1 - TR.b / d) * 100;
  $('#trimSel').style.left = la + '%'; $('#trimSel').style.right = lb + '%';
  $('#trimDimL').style.width = la + '%'; $('#trimDimR').style.width = lb + '%';
  $('#trimKeep').textContent = `Keep ${fmtDur(TR.a)} to ${fmtDur(TR.b)}`;
  const sp = vVid.playbackRate || 1;
  $('#trimLen').textContent = `New length ${fmtDur((TR.b - TR.a) / sp)}${sp !== 1 ? ` at ${sp}x` : ''}`;
}
let trimDrag = null;
$('#trimBar').addEventListener('pointerdown', e => {
  e.preventDefault();
  const th = e.target.closest('[data-th]'), d = vVid.duration || 1, r = $('#trimBar').getBoundingClientRect();
  const at = clamp((e.clientX - r.left) / r.width, 0, 1) * d;
  trimDrag = { which: th ? th.dataset.th : (e.target.closest('#trimSel') ? 'move' : (Math.abs(at - TR.a) < Math.abs(at - TR.b) ? 'a' : 'b')), x: e.clientX, a: TR.a, b: TR.b };
  $('#trimBar').setPointerCapture(e.pointerId);
  if (!th && trimDrag.which !== 'move') trimMove(e);
});
function trimMove(e) {
  if (!trimDrag) return;
  const d = vVid.duration || 1, r = $('#trimBar').getBoundingClientRect(), at = clamp((e.clientX - r.left) / r.width, 0, 1) * d, min = Math.min(0.3, d);
  if (trimDrag.which === 'a') { TR.a = clamp(at, 0, TR.b - min); vVid.currentTime = TR.a; }
  else if (trimDrag.which === 'b') { TR.b = clamp(at, TR.a + min, d); vVid.currentTime = Math.max(TR.a, TR.b - 0.05); }
  else { const len = trimDrag.b - trimDrag.a, a = clamp(trimDrag.a + (e.clientX - trimDrag.x) / r.width * d, 0, d - len); TR.a = a; TR.b = a + len; vVid.currentTime = TR.a; }
  trimDraw();
}
$('#trimBar').addEventListener('pointermove', trimMove);
$('#trimBar').addEventListener('pointerup', () => { trimDrag = null; });
$('#trimBar').addEventListener('pointercancel', () => { trimDrag = null; });
$('#trimBar').addEventListener('keydown', e => {
  const th = e.target.closest('[data-th]');
  if (!th || !/^Arrow(Left|Right)$/.test(e.key)) return;
  e.preventDefault(); e.stopPropagation();
  const d = vVid.duration || 1, step = (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1);
  if (th.dataset.th === 'a') TR.a = clamp(TR.a + step, 0, TR.b - 0.3); else TR.b = clamp(TR.b + step, TR.a + 0.3, d);
  trimDraw();
});
$('#trimCancel').addEventListener('click', trimEnd);
$('#trimSave').addEventListener('click', async e => {
  const it = cur(), btn = e.currentTarget;
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    const { job } = await api('/api/trim', { path: it.p, start: TR.a, end: TR.b, speed: vVid.playbackRate || 1 });
    let st;
    do { await sleep(500); st = await api('/api/job?id=' + job); } while (st.state === 'running');
    if (st.state !== 'done') throw new Error('The video could not be saved: ' + (st.error || 'unknown error'));
    Snd.play('favorite'); toast('Saved a new copy: ' + baseName(st.path));
    trimEnd(); await jumpTo(st.path);
  } catch (err) { fail(err); } finally { btn.disabled = false; btn.textContent = 'Save as new copy'; }
});
async function jumpTo(path) {
  const keep = cur() && cur().p;
  await reload(true);
  let i = S.items.findIndex(x => x.p === path);
  if (i < 0) i = S.items.findIndex(x => x.p === keep);
  if (i < 0) return vClose(true);
  while (S.shown <= i) appendTiles();
  V.i = i; $('#selbar').hidden = true; vShow(1);
}

/* ------------------------------------------------------------------- crop */
const C = { rot: 0, flip: false, ratio: null, x: 0.1, y: 0.1, w: 0.8, h: 0.8, cw: 0, ch: 0 };
$('#dCrop').addEventListener('click', () => {
  if (!S.st.caps.pil) return toast('Cropping needs the Pillow library. Run the installer to add it.', true);
  if (!vImg.naturalWidth) return;
  vStopSlide();
  V.mode = 'crop'; viewer.classList.add('editing');
  Object.assign(C, { rot: V.rot, flip: false, ratio: null, x: 0.1, y: 0.1, w: 0.8, h: 0.8 });
  V.z = 1; V.tx = V.ty = 0;
  vImg.hidden = true; $('#cropWrap').hidden = false; $('#cropBar').hidden = false;
  $$('#cropBar [data-ratio]').forEach(p => p.classList.toggle('on', p.dataset.ratio === 'free'));
  cropDraw();
});
function cropEnd() { V.mode = null; viewer.classList.remove('editing'); $('#cropWrap').hidden = true; $('#cropBar').hidden = true; vImg.hidden = false; vLayout(); }
function cropDraw() {
  const cv = $('#cropCanvas'), odd = C.rot % 180 !== 0, iw = vImg.naturalWidth, ih = vImg.naturalHeight, bw = odd ? ih : iw, bh = odd ? iw : ih;
  const s = Math.min((vStage.clientWidth - 30) / bw, (vStage.clientHeight - 30) / bh, 1);
  C.cw = Math.max(40, Math.round(bw * s)); C.ch = Math.max(40, Math.round(bh * s)); C.bw = bw; C.bh = bh;
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = C.cw * dpr; cv.height = C.ch * dpr; cv.style.width = C.cw + 'px'; cv.style.height = C.ch + 'px';
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.translate(C.cw / 2, C.ch / 2);
  if (C.flip) g.scale(-1, 1);
  g.rotate(C.rot * Math.PI / 180);
  g.drawImage(vImg, -iw * s / 2, -ih * s / 2, iw * s, ih * s);
  cropBox();
}
function cropBox() {
  const b = $('#cropBox');
  b.style.left = C.x * C.cw + 'px'; b.style.top = C.y * C.ch + 'px'; b.style.width = C.w * C.cw + 'px'; b.style.height = C.h * C.ch + 'px';
  $('#cropSize').textContent = `New size ${Math.round(C.w * C.bw)} × ${Math.round(C.h * C.bh)}`;
}
function cropFit(ratio) {
  C.ratio = ratio;
  if (ratio) {
    const full = C.cw / C.ch; let w = 0.86, h = 0.86;
    if (ratio > full) h = w * full / ratio; else w = h * ratio / full;
    Object.assign(C, { w, h, x: (1 - w) / 2, y: (1 - h) / 2 });
  }
  cropBox();
}
$('#cropBar').addEventListener('click', e => {
  const p = e.target.closest('[data-ratio]');
  if (p) { $$('#cropBar [data-ratio]').forEach(x => x.classList.toggle('on', x === p)); const r = p.dataset.ratio; cropFit(r === 'free' ? null : r === 'orig' ? C.cw / C.ch : +r); }
});
$('#cropRot').addEventListener('click', () => { C.rot = (C.rot + 90) % 360; cropDraw(); cropFit(C.ratio); });
$('#cropFlip').addEventListener('click', () => { C.flip = !C.flip; C.x = 1 - C.x - C.w; cropDraw(); });
$('#cropCancel').addEventListener('click', cropEnd);
let cropDrag = null;
$('#cropBox').addEventListener('pointerdown', e => {
  e.preventDefault();
  cropDrag = { h: e.target.dataset.h || 'move', px: e.clientX, py: e.clientY, x: C.x, y: C.y, w: C.w, h0: C.h };
  $('#cropBox').setPointerCapture(e.pointerId);
});
$('#cropBox').addEventListener('pointermove', e => {
  if (!cropDrag) return;
  const d = cropDrag, dx = (e.clientX - d.px) / C.cw, dy = (e.clientY - d.py) / C.ch, min = 0.05;
  if (d.h === 'move') { C.x = clamp(d.x + dx, 0, 1 - C.w); C.y = clamp(d.y + dy, 0, 1 - C.h); return cropBox(); }
  let l = d.x, t = d.y, r = d.x + d.w, b = d.y + d.h0;
  if (d.h.includes('w')) l = clamp(d.x + dx, 0, r - min);
  if (d.h.includes('e')) r = clamp(d.x + d.w + dx, l + min, 1);
  if (d.h.includes('n')) t = clamp(d.y + dy, 0, b - min);
  if (d.h.includes('s')) b = clamp(d.y + d.h0 + dy, t + min, 1);
  if (C.ratio) { // keep the shape: height follows width, anchored at the opposite corner
    const k = C.ratio * C.ch / C.cw; let w = r - l, h = w / k;
    const maxH = d.h.includes('n') ? d.y + d.h0 : 1 - d.y;
    if (h > maxH) { h = maxH; w = h * k; }
    if (d.h.includes('w')) l = r - w; else r = l + w;
    if (d.h.includes('n')) t = (d.y + d.h0) - h; else b = d.y + h;
    if (d.h.includes('n')) b = d.y + d.h0; else t = d.y;
  }
  Object.assign(C, { x: l, y: t, w: r - l, h: b - t }); cropBox();
});
$('#cropBox').addEventListener('pointerup', () => { cropDrag = null; });
$('#cropBox').addEventListener('pointercancel', () => { cropDrag = null; });
$('#cropSave').addEventListener('click', async e => {
  const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Saving…';
  try {
    const r = await api('/api/crop', { path: cur().p, x: C.x, y: C.y, w: C.w, h: C.h, rot: C.rot, flip: C.flip });
    Snd.play('favorite'); toast('Saved a new copy: ' + baseName(r.path));
    cropEnd(); await jumpTo(r.path);
  } catch (err) { fail(err); } finally { btn.disabled = false; btn.textContent = 'Save as new copy'; }
});

/* ------------------------------------------------------------------- keys */
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range';
  if (!$('#modal').hidden) { if (e.key === 'Escape' && askDone) askDone(null); return; }
  if ($('#wallModal')) return;   // the wallpaper window handles its own keys (Escape)
  if ($('#joinEd')) return;      // Make a video handles its own keys
  if ($('#modForm')) return;     // a mod's dialog handles its own keys
  if (!$('#menu').hidden && e.key === 'Escape') return closeMenu();
  if (typing) { if (e.key === 'Escape') { if (e.target.id === 'bin') return void padAction('back'); e.target.blur(); } return; }
  if (inHidden() && !V.open && $('.vcard')) {           // the code pad takes the keyboard
    if (/^[0-9]$/.test(e.key) && !e.ctrlKey && !e.altKey) { e.preventDefault(); return padKey(e.key, true); }
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); return padKey('del', true); }
    if (e.key === 'Enter' && H.mode === 'choose') { e.preventDefault(); return padKey('ok', true); }
    if (e.key === 'Escape' && H.mode === 'recover') { e.preventDefault(); return void padAction('back'); }
  }
  if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); return $('#search').focus(); }
  if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === 'h') {    // Hidden, even when it is not in the sidebar
    e.preventDefault(); if (V.open) vClose(true, true); S.filter = 'hidden'; return void setView('library').catch(fail);
  }
  const k = e.key;
  if (k === 'Backspace') { e.preventDefault(); if (V.mode === 'crop') return cropEnd(); if (V.mode === 'trim') return trimEnd(); return goBack(); }
  if (V.open) {
    if (k === 'Escape' && !$('.speed').hidden) { e.preventDefault(); return speedOpen(false); }
    if (k === 'Escape') { if (document.fullscreenElement) return; e.preventDefault(); if (V.mode === 'crop') return cropEnd(); if (V.mode === 'trim') return trimEnd(); return vClose(true); }
    if (V.mode) return;
    if (k === 'ArrowLeft') { e.preventDefault(); vStopSlide(); vNav(-1); }
    else if (k === 'ArrowRight') { e.preventDefault(); vStopSlide(); vNav(1); }
    else if (k === 'Delete') { e.preventDefault(); vTrash(); }
    else if (k === 'f' || k === 'F') { e.preventDefault(); doFavorite([cur()], !cur().f); }
    else if (k === 'Enter') { e.preventDefault(); vFullscreen(); }
    else if ((k === 'b' || k === 'B') && !e.ctrlKey && !e.altKey && !e.metaKey && isFs()) { e.preventDefault(); fsBarToggle(); }
    else if (k === ' ' && isVid()) { e.preventDefault(); vVid.paused ? vVid.play().catch(() => {}) : vVid.pause(); }
    else if ((k === 'j' || k === 'J') && isVid()) { e.preventDefault(); vSkip(-skipSec()); }
    else if ((k === 'm' || k === 'M') && isVid()) { e.preventDefault(); toggleMute(); }
    // Videos: Up / Down skip forward / back (J / L too); + / - change the volume
    else if ((k === 'ArrowUp' || k === 'ArrowDown') && isVid()) { e.preventDefault(); vSkip(k === 'ArrowUp' ? skipSec() : -skipSec()); }
    else if ((k === '+' || k === '=' || k === '-' || k === '_') && !e.ctrlKey && !e.metaKey && !e.altKey && isVid()) {
      e.preventDefault(); const up = k === '+' || k === '=';
      setVol({ videoVolume: clamp((S.st.settings.videoVolume ?? 100) + (up ? 10 : -10), 0, 100), videoMuted: false });
    }
    else if ((k === 'l' || k === 'L') && isVid()) { e.preventDefault(); vSkip(skipSec()); }
    else if (k === 'F2') { e.preventDefault(); if (!inHidden()) doRename(cur()); }
    else if ((e.ctrlKey || e.metaKey) && /^[cx]$/i.test(k) && !inHidden()) { e.preventDefault(); clipSet([cur().p], k.toLowerCase() === 'x'); }
    else if ((k === 'h' || k === 'H') && !e.ctrlKey) { e.preventDefault(); vHide(); }
    else if (k === 'i' || k === 'I') $('#vDetailsBtn').click();
    else if ((k === 't' || k === 'T') && !e.ctrlKey && !e.altKey && !e.metaKey && !inHidden()) { e.preventDefault(); tagsTileKey(); }
    return;
  }
  const items = selItems();
  if (k === 'Escape') clearSel();
  else if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'a') { e.preventDefault(); setSel(S.items.slice(0, S.shown).map(i => i.p)); }
  else if ((e.ctrlKey || e.metaKey) && /^[cx]$/i.test(k) && items.length && !inHidden() && !(S.filter === 'trash' && S.view === 'library')) { e.preventDefault(); clipSet(items.map(i => i.p), k.toLowerCase() === 'x'); }
  else if ((e.ctrlKey || e.metaKey) && /^v$/i.test(k) && !inHidden()) { e.preventDefault(); doPaste(); }
  else if (k === 'Delete' && items.length && !(S.filter === 'trash' && S.view === 'library')) { e.preventDefault(); doTrash(items.map(i => i.p)); }
  else if ((k === 'f' || k === 'F') && items.length && !e.ctrlKey) doFavorite(items, !items.every(i => i.f));
  else if (k === 'F2' && items.length === 1 && !inHidden()) { e.preventDefault(); doRename(items[0]); }
  else if ((k === 't' || k === 'T') && items.length && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); tagsTileKey(); }
  else if ((k === 'h' || k === 'H') && items.length && !e.ctrlKey && !(S.filter === 'trash' && S.view === 'library')) { e.preventDefault(); inHidden() ? doUnhide(items.map(i => i.p)) : doHide(items.map(i => i.p)); }
  else if (k === 'Enter' && items.length === 1 && !e.target.closest('button')) { e.preventDefault(); const i = S.items.indexOf(items[0]); vOpen(i, S.tiles[i]); }
  else if (/^Arrow/.test(k) && S.items.length && !e.target.closest('#side, #head')) {
    e.preventDefault();
    let i = S.anchor < 0 ? 0 : S.anchor;
    if (S.anchor >= 0) {
      const t = S.tiles[i], cols = t ? Math.max(1, Math.round(t.parentElement.clientWidth / (t.offsetWidth + 12))) : 1;
      i += k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : k === 'ArrowUp' ? -cols : cols;
    }
    i = clamp(i, 0, S.shown - 1);
    S.anchor = i; setSel([S.items[i].p]); S.tiles[i].scrollIntoView({ block: 'nearest' });
  }
});
content.addEventListener('keydown', e => { const t = e.target.closest('.tile'); if (t && e.target === t && e.key === ' ') { e.preventDefault(); t.click(); } });

/* ------------------------------------------------------------------ look */
function applyLook() {              // Settings > Appearance
  const s = S.st.settings, root = document.documentElement;
  REDUCED = SYS_REDUCED || !!s.reduceMotion;
  root.classList.toggle('reduce', !!s.reduceMotion);
  root.classList.toggle('names', !!s.names);
  root.style.setProperty('--tile', pageSize() + 'px');
  sideWidth(s.sideW);
}

/* ------------------------------------------------------------------ theme */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $('#themeKnob').innerHTML = theme === 'dark' ? ico('moonf', 16) : ico('sun', 16);
  $('#themeTrack').setAttribute('aria-label', `Theme switch, ${theme} now. Click a side or drag`);
}
const fx = $('#fx');
function sparkles(ox, oy, dark, ms) {
  if (REDUCED) return;
  const g = fx.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  fx.width = innerWidth * dpr; fx.height = innerHeight * dpr;
  const reach = Math.hypot(Math.max(ox, innerWidth - ox), Math.max(oy, innerHeight - oy));
  const ps = Array.from({ length: 70 }, () => { const a = Math.random() * Math.PI * 2, v = (0.35 + Math.random() * 0.75) * reach / (ms / 1000); return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.5 + Math.random() * 3, tw: Math.random() * 6 }; });
  const col = dark ? ['#ffffff', '#b9c8ff', '#7f9cff'] : ['#ffffff', '#ffe9a8', '#ffc266'];
  const t0 = performance.now(); let last = t0;
  (function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000), t = (now - t0) / ms; last = now;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    if (t >= 1) return;
    g.globalCompositeOperation = 'lighter';
    ps.forEach((p, i) => {
      const px = p.x, py = p.y; p.x += p.vx * dt; p.y += p.vy * dt;
      const al = (1 - t) * (0.55 + 0.45 * Math.sin(now / 60 + p.tw));
      g.strokeStyle = g.fillStyle = col[i % 3]; g.globalAlpha = al * 0.5; g.lineWidth = p.r * 0.8;
      g.beginPath(); g.moveTo(px - p.vx * 0.05, py - p.vy * 0.05); g.lineTo(p.x, p.y); g.stroke();
      g.globalAlpha = al; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
    });
    requestAnimationFrame(frame);
  })(t0);
}
let themeBusy = false, lastAnim = -1;
const sysDark = matchMedia('(prefers-color-scheme: dark)');
const sysTheme = () => sysDark.matches ? 'dark' : 'light';
sysDark.addEventListener('change', () => { if (S.st && S.st.settings.followSystem) setTheme(sysTheme()); });
function pickTheme(theme) {         // the switch in the top bar is a choice of its own: stop following the system
  if (S.st.settings.followSystem) { saveSettings({ followSystem: false }); if (S.view === 'settings') renderSettings(); }
  return setTheme(theme);
}
async function setTheme(theme, animate = true) {
  if (!S.st || theme === S.st.settings.theme || themeBusy) return;
  const done = () => { saveSettings({ theme }); if (S.view === 'settings') renderSettings(); };
  if (!animate || REDUCED || S.st.settings.themeAnim === false) { applyTheme(theme); return done(); }
  themeBusy = true;
  const k = (theme === 'dark' ? $('#themeMoon') : $('#themeSun')).getBoundingClientRect(), ox = k.left + k.width / 2, oy = k.top + k.height / 2;
  const root = document.documentElement, dark = theme === 'dark';
  // Each theme has its own animation: night spreads in for dark mode, the sun rises for light mode.
  const which = dark ? 0 : 1;
  try {
    if (which === 0 && document.startViewTransition) {         // Repaint: the new theme spreads out from the switch
      root.style.setProperty('--ox', ox + 'px'); root.style.setProperty('--oy', oy + 'px');
      root.classList.add('repaint');
      sparkles(ox, oy, dark, 1000);
      const vt = document.startViewTransition(() => applyTheme(theme));
      await vt.finished.catch(() => {});
      root.classList.remove('repaint');
    } else {                                                    // Glow fade: light rays, then the window fades through a tint
      const tint = $('#tint'), c = dark ? '127,156,255' : '255,214,120';
      tint.style.background = `repeating-conic-gradient(from 0deg at ${ox}px ${oy}px, rgba(${c},.0) 0deg 7deg, rgba(255,255,255,.22) 9deg 11deg, rgba(${c},0) 13deg 20deg), radial-gradient(circle at ${ox}px ${oy}px, rgba(255,255,255,.95) 0, rgba(${c},.92) 18%, rgba(${c},.78) 100%)`;
      sparkles(ox, oy, dark, 900);
      await tint.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 340, easing: 'ease-in', fill: 'forwards' }).finished;
      applyTheme(theme);
      await tint.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 560, easing: 'ease-out', fill: 'forwards' }).finished;
    }
  } catch (e) { applyTheme(theme); } finally { themeBusy = false; done(); }
}
$('#themeMoon').addEventListener('click', () => pickTheme('dark'));
$('#themeSun').addEventListener('click', () => pickTheme('light'));
(() => {
  const track = $('#themeTrack'), knob = $('#themeKnob'); let d = null;
  const travel = () => Math.max(8, track.clientWidth - knob.offsetWidth - 4);   // how far the knob slides (measured, so restyles keep working)
  track.addEventListener('pointerdown', e => { const t = travel(); d = { x: e.clientX, moved: false, t, start: S.st.settings.theme === 'dark' ? 0 : t }; track.setPointerCapture(e.pointerId); });
  track.addEventListener('pointermove', e => {
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 3) d.moved = true;
    if (d.moved) { knob.classList.add('drag'); d.pos = clamp(d.start + dx, 0, d.t); knob.style.transform = `translateX(${d.pos}px)`; }
  });
  const up = e => {
    if (!d) return;
    const r = track.getBoundingClientRect();
    const want = d.moved ? (d.pos < d.t / 2 ? 'dark' : 'light') : (e.clientX < r.left + r.width / 2 ? 'dark' : 'light');
    knob.classList.remove('drag'); knob.style.transform = ''; d = null;
    if (want !== S.st.settings.theme) { Snd.play('switch'); pickTheme(want); }
  };
  track.addEventListener('pointerup', up); track.addEventListener('pointercancel', () => { knob.classList.remove('drag'); knob.style.transform = ''; d = null; });
  track.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); Snd.play('switch'); pickTheme(S.st.settings.theme === 'dark' ? 'light' : 'dark'); } });
})();

/* ------------------------------------------------------------------- rest */
// The decoration rests 15 s after the last mouse or key use, and whenever another window is in use or this one
// is minimized. Any input wakes it at once.
const Rest = (() => {
  const root = document.documentElement;
  let timer = 0, last = 0;
  const sleep = () => { clearTimeout(timer); root.classList.add('rest'); };
  const wake = () => {
    const now = Date.now();
    if (now - last < 500 && !root.classList.contains('rest')) return;     // pointermove fires a lot: re-arm twice a second at most
    last = now; root.classList.remove('rest');
    clearTimeout(timer); timer = setTimeout(sleep, 15000);
  };
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, wake, { capture: true, passive: true });
  addEventListener('focus', wake);
  addEventListener('blur', sleep);
  document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()));
  if (document.hasFocus()) wake(); else sleep();
  return { wake, sleep };
})();

/* ------------------------------------------------------------------- boot */
let scanTimer = 0;
function pollScan() {
  clearTimeout(scanTimer);
  scanTimer = setTimeout(async () => {
    try {
      const was = S.st.scan.scanning, n = S.st.counts.all;
      S.st = await getState();
      renderHeadCount();
      if (S.view === 'settings' && S.setSec === 'library') renderSettings();
      if (S.view === 'library' && !V.open && !S.sel.size && (S.st.counts.all !== n && S.items.length < PAGE || was && !S.st.scan.scanning)) await loadLibrary(true);
      else if (S.view === 'library') renderSide();
      if (S.st.scan.scanning) pollScan();
    } catch (e) { /* app closing */ }
  }, 1200);
}
async function boot() {
  $$('[data-ico]').forEach(n => { n.outerHTML = ico(n.dataset.ico, n.closest('.tside, .round') ? 18 : 16); });
  S.st = await api('/api/state');
  S.pv = await api('/api/pageviews').catch(() => ({}));
  const set = S.st.settings;
  if (set.followSystem) set.theme = sysTheme();
  applyTheme(set.theme === 'dark' ? 'dark' : 'light');
  if (set.startMuted && !set.videoMuted) saveSettings({ videoMuted: true });
  applyLook(); applyFilm(set.film !== false); applySkip();
  Snd.loaded = Snd.init();
  setTimeout(() => Snd.openGate(), 6000);      // never wait longer than this for the mods (a slow disk, a broken pack)
  const savedTabs = Array.isArray(S.st.settings.tabs) ? S.st.settings.tabs.filter(t => t && (t.view === 'library' || t.view === 'folders') && typeof t.filter === 'string' || t && t.view === 'settings').slice(0, 12) : [];
  (savedTabs.length ? savedTabs : [{ view: 'library', filter: 'all' }]).forEach(t => tabAdd(t));
  const first = Tabs.list[clamp(S.st.settings.activeTab | 0, 0, Tabs.list.length - 1)];
  Tabs.active = first.id;
  Object.assign(S, { view: first.view, filter: first.filter, folder: first.folder, sort: first.sort });
  try { await setView(S.view); } catch (e) { S.filter = 'all'; first.view = 'library'; await setView('library'); }
  pollScan();
  setInterval(() => fetch('/api/ping').catch(() => {}), 20000);
  modsHook('loadMods');
  modsHook('openStagedMod');
  trapInit();
}
window.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
boot().catch(e => { document.body.insertAdjacentHTML('beforeend', `<div class="toast err" style="position:fixed;left:20px;top:20px;z-index:99">PixelParfait could not start: ${esc(e.message)}</div>`); });
