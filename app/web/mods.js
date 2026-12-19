/* Mods, on the window side.
   Look packs: their style sheet and sounds are added to the window.
   Script mods: each runs in its own sandboxed frame (no access to this window, no network: see the
   security rules in pixelpret.py). Every request a mod makes arrives here and is checked against the
   permissions the user approved. Mod buttons and panels are drawn by PixelParfait from plain text, so a
   mod can never put its own code into this window. Mods never see or touch anything in Hidden.
   Uses the helpers in app.js, which is loaded first. */
'use strict';

const MODS = { info: null, recs: new Map(), safe: null, notice: false, looks: [], keyOwners: new Map() };
const MOD_ICONS = ['grid', 'image', 'video', 'heart', 'plus', 'folder', 'play', 'info', 'sun', 'moonf', 'refresh', 'eyeon', 'key',
  'copy', 'edit', 'check', 'x', 'search', 'rotate', 'flip', 'crop', 'scissors', 'film', 'dice', 'star', 'puzzle', 'left', 'right', 'speaker', 'sliders'];
const PERM_SHORT = { ui: 'Adds buttons and panels', photos: 'Sees the photos you are looking at', details: 'Reads photo details',
  pixels: 'Looks at the photos', copies: 'Saves edited copies', organize: 'Organizes photos', trash: 'Can send to the Trash' };
const PERM_ICON = { ui: 'grid', photos: 'image', details: 'info', pixels: 'eyeon', copies: 'copy', organize: 'folder', trash: 'trash' };
const NEEDS = {
  addButton: 'ui', removeButton: 'ui', addShortcut: 'ui', toast: 'ui', setPanel: 'ui', form: 'ui', formPreview: 'ui',
  view: 'photos', items: 'photos', current: 'photos', selection: 'photos', open: 'photos',
  details: 'details', pixels: 'pixels', saveCopy: 'copies',
  tags: 'photos', tag: 'organize', untag: 'organize',
  favorite: 'organize', addToAlbum: 'organize', rename: 'organize', renameAll: 'organize', move: 'organize', trash: 'trash',
  storeGet: null, storeSet: null,
};
Object.assign(ICONS, {
  puzzle: '<path d="M19.400 7.900c-.1.300.1.600.3.900l1.600 1.600c.900.900.900 2.500 0 3.400l-1.600 1.600a1 1 0 0 1-.800.300c-.500-.1-.800-.500-1-.900a2.500 2.500 0 1 0-3.200 3.200c.400.200.800.500.900 1a1 1 0 0 1-.300.800l-1.600 1.600c-.900.900-2.500.900-3.400 0l-1.600-1.600a1 1 0 0 0-.900-.300c-.500.1-.800.500-1 1a2.500 2.500 0 1 1-3.200-3.200c.500-.200.900-.500 1-1a1 1 0 0 0-.300-.900l-1.600-1.600c-.900-.900-.900-2.500 0-3.400l1.500-1.500c.200-.200.600-.400.900-.300.500.1.900.500 1.100 1a2.500 2.500 0 1 0 3.300-3.300c-.500-.200-.900-.500-1-1-.1-.300.1-.700.300-.900l1.500-1.500c.900-.900 2.500-.900 3.400 0l1.600 1.600c.200.200.600.400.900.300.500-.1.800-.500 1-1a2.500 2.500 0 1 1 3.200 3.200c-.500.200-.900.500-1 1z"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.200" fill="currentColor"/><circle cx="15" cy="15" r="1.200" fill="currentColor"/><circle cx="15" cy="9" r="1.200" fill="currentColor"/><circle cx="9" cy="15" r="1.200" fill="currentColor"/>',
  shield: '<path d="M12 3l8 3v6c0 4.500-3.400 8-8 9-4.600-1-8-4.500-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  star: '<path d="M12 3l2.700 5.600 6.100.900-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.900z"/>',
});
const nomodsParam = new URLSearchParams(location.search).get('nomods') === '1';

/* ---------------------------------------------------------------- loading */
async function rawPost(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'X-PP-Token': T, 'Content-Type': 'application/octet-stream' }, body });
  let j = {};
  try { j = await r.json(); } catch (e) { /* not json */ }
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j;
}
function unloadMods() {
  if (MODS.form) MODS.form.done(null);
  for (const rec of MODS.recs.values()) rec.frame.remove();
  MODS.recs.clear(); MODS.keyOwners.clear();
  MODS.looks.forEach(l => l.remove()); MODS.looks = [];
  document.documentElement.classList.remove('noscene');
  if (Snd.base) Snd.buf = { ...Snd.base };
}
// A look pack that changes the colours brings its own scenery, so the hills, clouds and sun step aside,
// unless the pack sets --scene: 1.
function sceneCheck(links) {
  const root = document.documentElement;
  if (!links.length) return root.classList.remove('noscene');
  Promise.all(links.map(l => l.sheet ? 1 : new Promise(r => { l.addEventListener('load', r, { once: true }); l.addEventListener('error', r, { once: true }); setTimeout(r, 3000); })))
    .then(() => root.classList.toggle('noscene', links.some(l => l.isConnected) && getComputedStyle(root).getPropertyValue('--scene').trim() !== '1'));
}
async function loadMods() {
  const info = MODS.info = await api('/api/mods');
  unloadMods();
  if (nomodsParam && !MODS.forced) MODS.safe = MODS.safe || { why: 'shortcut' };
  else if (!MODS.forced) MODS.safe = info.safe;
  if (MODS.safe) {
    MODS.notice = true; modsDecorateAll(); renderNotice();
    api('/api/mods/ready', {}).catch(() => {});
    Snd.loaded.then(() => Snd.openGate());
    return;
  }
  const on = info.mods.filter(m => m.on && !m.broken);
  await Snd.loaded;
  if (!Snd.base) Snd.base = { ...Snd.buf };
  // Look packs load in the order they were switched on: where two change the same thing, the last one wins.
  for (const m of on.filter(x => x.type === 'look').sort((a, b) => (a.onAt || 0) - (b.onAt || 0))) {
    if (m.style) {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = `/mod/${m.id}/${m.style}?v=${m.stamp}`; l.dataset.mod = m.id;
      document.head.append(l); MODS.looks.push(l);
    }
    for (const [k, v] of Object.entries(m.sounds || {})) {
      try {
        const data = await (await fetch(`/mod/${m.id}/${v}?v=${m.stamp}`)).arrayBuffer();
        if (Snd.ctx) Snd.buf[k] = await Snd.ctx.decodeAudioData(data);
      } catch (e) { modsLog(m.id, `Its sound "${v}" could not be played.`); }
    }
  }
  Snd.openGate();                             // the look packs' sounds are in: the startup chime may play now
  sceneCheck(MODS.looks);
  for (const m of on.filter(x => x.type === 'script')) {
    await api('/api/mods/loading', { id: m.id }).catch(() => {});
    await startFrame(m);
  }
  setTimeout(() => api('/api/mods/ready', {}).catch(() => {}), 1500);
  modsDecorateAll();
  for (const rec of MODS.recs.values()) if (rec.started) modsSendView(rec);
}
function startFrame(m) {
  return new Promise(resolve => {
    const f = document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-scripts');          // its own sealed world: no same origin, no popups, no navigation
    f.src = `/modframe/${m.id}?v=${m.stamp}`;
    f.title = m.name; f.tabIndex = -1;
    const rec = { m, frame: f, perms: new Set(m.permissions), buttons: new Map(), panel: null, started: false,
      errors: [], lastPong: Date.now(), t0: Date.now(), toasts: 0, done: resolve };
    MODS.recs.set(m.id, rec);
    setTimeout(resolve, 5000);
    $('#modframes').append(f);
  });
}
function modsLog(id, text) {
  const rec = MODS.recs.get(id);
  if (rec) rec.errors.push({ msg: text, line: 0, at: Date.now() });
}

/* ------------------------------------------------------------ the messages */
window.addEventListener('message', e => {
  let rec = null;
  for (const r of MODS.recs.values()) if (r.frame.contentWindow === e.source) rec = r;
  if (!rec) return;                       // not from one of our mod frames: ignored
  const m = e.data;
  if (!m || m.pp !== 1) return;
  if (m.started) { rec.started = true; rec.lastPong = Date.now(); rec.done(); toMod(rec, { event: 'ready' }); modsSendView(rec); return; }
  if (m.pong) { rec.lastPong = Date.now(); return; }
  if (m.error) return modError(rec, String(m.error).slice(0, 300), +m.line || 0, String(m.file || '').slice(0, 60));
  if (typeof m.call === 'string' && Number.isInteger(m.seq)) modCall(rec, m.call, Array.isArray(m.args) ? m.args : [], m.seq);
});
function toMod(rec, msg) { try { rec.frame.contentWindow.postMessage(Object.assign({ pp: 1 }, msg), '*'); } catch (e) { /* gone */ } }
async function modCall(rec, name, args, seq) {
  const reply = (ok, v) => toMod(rec, ok ? { seq, ok: true, result: v } : { seq, ok: false, error: String(v) });
  if (!Object.prototype.hasOwnProperty.call(NEEDS, name)) return reply(false, `PixelParfait has no "${name}".`);
  const need = NEEDS[name];
  if (need && !rec.perms.has(need)) return reply(false, `This mod does not have the "${need}" permission (${PERM_SHORT[need].toLowerCase()}). Add "${need}" to the permissions in its mod.json.`);
  try { reply(true, await MOD_API[name](rec, ...args)); } catch (err) { reply(false, err.message || err); }
}
async function modsTag(items, name, on) {
  const n = txt(name, 40).replace(/#/g, ' ').replace(/\s+/g, ' ').trim();
  if (!n) throw new Error('Give the tag a name.');
  let t = (S.st.tags || []).find(x => x.name.toLowerCase() === n.toLowerCase());
  const paths = items.map(i => i.p);
  if (!t && !on) return true;
  if (!t) { const r = await api('/api/tag/create', { name: n, paths }); t = { id: r.id }; }
  else await api(on ? '/api/tag/add' : '/api/tag/remove', { id: t.id, paths });
  for (const it of items) { const had = it.t || []; it.t = on ? (had.includes(t.id) ? had : [...had, t.id]) : had.filter(x => x !== t.id); }
  await refreshState();
  tagRepaint();
  if (S.view === 'library' && S.filter === 'tags') renderTags(true);
  return true;
}
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const slugId = v => { const s = String(v || '').toLowerCase(); if (!/^[a-z0-9][a-z0-9-]{0,29}$/.test(s)) throw new Error('Ids are lowercase letters, numbers and dashes.'); return s; };
// Mods only ever see and touch what is in view, and never anything from Hidden.
const modsCanSee = () => (S.view === 'library' || S.view === 'folders') && !inHidden() && !(S.view === 'library' && S.filter === 'trash');
const pub = it => ({ id: it.p, name: it.n, kind: it.k, date: it.m, size: it.s, duration: it.d || null, favorite: !!it.f, folder: dirName(it.p),
  tags: (it.t || []).map(id => (tagById(id) || {}).name).filter(Boolean) });
function visible(ids, one) {
  if (!modsCanSee()) throw new Error('Nothing is in view for mods here.');
  const list = one ? [ids] : ids;
  if (!Array.isArray(list) || !list.length || list.length > 500) throw new Error('Give a list of 1 to 500 photo ids.');
  const out = list.map(id => S.items.find(i => i.p === id));
  if (out.some(x => !x)) throw new Error('Mods can only work on photos that are in view.');
  return one ? out[0] : out;
}
const MOD_API = {
  addButton(rec, o) {
    o = o || {};
    const id = slugId(o.id), place = ['top', 'viewer', 'selection'].includes(o.place) ? o.place : 'top';
    if (!rec.buttons.has(id) && rec.buttons.size >= 6) throw new Error('A mod can add up to 6 buttons.');
    rec.buttons.set(id, { id, place, label: txt(o.label, 24) || id, tip: txt(o.tip, 80), icon: MOD_ICONS.includes(o.icon) ? o.icon : 'puzzle' });
    modsDecorateAll();
    return true;
  },
  removeButton(rec, id) { rec.buttons.delete(String(id)); modsDecorateAll(); return true; },
  addShortcut(rec, o) {
    o = o || {};
    const key = String(o.key || '').toLowerCase(), id = slugId(o.id);
    if (!/^[a-z0-9]$/.test(key)) throw new Error('Shortcuts are Alt plus one letter or number.');
    const owner = MODS.keyOwners.get(key);
    if (owner && owner.rec !== rec) throw new Error(`Alt+${key.toUpperCase()} is already used by "${owner.rec.m.name}".`);
    MODS.keyOwners.set(key, { rec, id });
    return `Alt+${key.toUpperCase()}`;
  },
  toast(rec, t) {
    const now = Date.now();
    if (now - (rec.lastToast || 0) < 800) throw new Error('Slow down: one message at a time.');
    rec.lastToast = now;
    toast(`${rec.m.name}: ${txt(t, 140)}`);
    return true;
  },
  setPanel(rec, p) {
    if (p == null) rec.panel = null;
    else {
      const rows = Array.isArray(p.rows) ? p.rows.slice(0, 12) : [];
      rec.panel = { title: txt(p.title, 40) || rec.m.name, rows: rows.map(r => [txt(r && r[0], 30), txt(r && r[1], 120)]) };
    }
    modsDecorate('details');
    return true;
  },
  view() {
    if (!modsCanSee()) return { view: S.view === 'settings' ? 'settings' : 'private', title: '', count: 0 };
    return { view: S.view, title: S.view === 'folders' ? S.folder : headTitle(), count: S.total };
  },
  async items(rec, f) {
    if (!modsCanSee()) return [];
    if (f && f.all) await modsLoadAll();          // the whole list in view, not only the part on screen
    let list = S.items;
    if (f && (f.kind === 'image' || f.kind === 'video')) list = list.filter(i => i.k === f.kind);
    return list.slice(0, 5000).map(pub);
  },
  current() { return V.open && modsCanSee() && cur() ? pub(cur()) : null; },
  selection() { return modsCanSee() ? selItems().map(pub) : []; },
  open(rec, id) {
    const it = visible(id, true), i = S.items.indexOf(it);
    while (S.shown <= i) appendTiles();
    if (V.open) { V.i = i; vShow(0); } else vOpen(i);
    return true;
  },
  async details(rec, id) {
    const it = visible(id, true);
    const d = await api('/api/details?p=' + enc(it.p));
    const keep = ['name', 'size', 'width', 'height', 'taken', 'duration', 'camera', 'lens', 'exposure', 'aperture', 'iso', 'kind'];
    return Object.fromEntries(keep.filter(k => d[k] != null).map(k => [k, d[k]]));
  },
  async pixels(rec, id, max, at) {
    const it = visible(id, true);
    max = Math.max(64, Math.min(4096, +max || 1024));
    if (it.k === 'video') {                 // a frame of a video: its cover, or the moment `at` (seconds; needs ffmpeg)
      const t = at == null ? null : Math.max(0, Math.min(+at || 0, Math.max(0, (it.d || 1e9) - 0.1)));
      if (t != null && !S.st.caps.ffmpeg) throw new Error('Frames from the middle of a video need ffmpeg. Without it, only the cover frame (no "at") can be read.');
      const r = await fetch(thumbUrl(it, Math.min(max, 1024)) + (t != null ? '&at=' + t.toFixed(2) : ''));
      if (!r.ok) throw new Error('That video could not be read.');
      return await r.blob();
    }
    const r = await fetch(max <= 1024 ? thumbUrl(it, max) : fileUrl(it));
    if (!r.ok) throw new Error('That photo could not be read.');
    return await r.blob();
  },
  async saveCopy(rec, id, blob, suffix) {
    const it = visible(id, true);
    if (!(blob instanceof Blob) || !blob.size || blob.size > 100 * 1024 * 1024) throw new Error('Give the edited picture as a Blob (PNG, JPEG or WebP), up to 100 MB.');
    const r = await rawPost(`/api/modcopy?p=${enc(it.p)}&suffix=${enc(txt(suffix, 20) || rec.m.id)}`, blob);
    await reload();
    toast(`${rec.m.name} saved a copy: ${baseName(r.path)}`);
    return { id: r.path, name: baseName(r.path) };
  },
  async favorite(rec, ids, on) { await doFavorite(visible(ids), !!on); return true; },
  async addToAlbum(rec, ids, name) {
    const items = visible(ids), n = txt(name, 40);
    if (!n) throw new Error('Give the album a name.');
    const a = S.st.albums.find(x => x.name.toLowerCase() === n.toLowerCase());
    if (a) await api('/api/album/add', { id: a.id, paths: items.map(i => i.p) });
    else await api('/api/album/create', { name: n, paths: items.map(i => i.p) });
    await refreshState();
    return true;
  },
  tags() { return (S.st.tags || []).map(t => ({ name: t.name, color: t.color, count: t.count })); },
  // Put a tag on photos and videos in view (made if it doesn't exist), or take it off. Tags are matched by
  // name in any letter case. Mods can't rename or delete tags: that stays with the user.
  async tag(rec, ids, name) { return modsTag(visible(ids), name, true); },
  async untag(rec, ids, name) { return modsTag(visible(ids), name, false); },
  async rename(rec, id, name) {
    const it = visible(id, true), n = txt(name, 120);
    if (!n || /[\\/:*?"<>|]/.test(n)) throw new Error('That is not a usable file name.');
    const r = await api('/api/rename', { path: it.p, name: n });
    await reload();
    return { id: r.path, name: baseName(r.path) };
  },
  // Many renames in one go, with one reload at the end. A name that is taken becomes "name (2)". Items
  // that trade names with each other (renaming a set again) first get temporary names, so none collide.
  async renameAll(rec, pairs) {
    if (!Array.isArray(pairs) || !pairs.length || pairs.length > 500) throw new Error('Give a list of 1 to 500 [id, new name] pairs.');
    const items = visible(pairs.map(p => Array.isArray(p) ? p[0] : null));
    const names = pairs.map(p => txt(p[1], 120));
    if (names.some(n => !n || /[\\/:*?"<>|]/.test(n))) throw new Error('One of the names is not a usable file name.');
    const ext = it => { const i = it.n.lastIndexOf('.'); return i > 0 ? it.n.slice(i).toLowerCase() : ''; };
    const finalName = (it, n) => n.toLowerCase().endsWith(ext(it)) ? n : n + ext(it);
    const taken = new Set(items.map(it => it.n.toLowerCase()));
    const clash = items.some((it, k) => { const f = finalName(it, names[k]).toLowerCase(); return f !== it.n.toLowerCase() && taken.has(f); });
    const out = [], errors = [];
    let paths = items.map(it => it.p);
    try {
      if (clash) {
        const tag = Date.now().toString(36);
        for (let k = 0; k < paths.length; k++) {
          const r = await api('/api/rename', { path: paths[k], name: `~pp-${tag}-${k}${ext(items[k])}`, free: true });
          paths[k] = r.path;
        }
      }
      for (let k = 0; k < paths.length; k++) {
        try {
          const r = await api('/api/rename', { path: paths[k], name: names[k], free: true });
          out.push({ from: items[k].p, id: r.path, name: baseName(r.path) });
        } catch (e) { errors.push(`${items[k].n}: ${e.message}`); out.push({ from: items[k].p, id: paths[k], name: baseName(paths[k]), error: e.message }); }
      }
    } finally { await reload(); }
    return { renamed: out.filter(o => !o.error).length, items: out, errors };
  },
  // A small dialog: up to 6 fields (text, switch, choice). While it is open, every change is sent to the mod
  // as the 'form' event, and the mod may answer with PP.formPreview(lines). Resolves to the values, or null.
  form(rec, spec) {
    if (MODS.form) throw new Error('Another dialog is already open.');
    spec = spec || {};
    const fields = (Array.isArray(spec.fields) ? spec.fields : []).slice(0, 6).map(f => {
      const id = slugId(f && f.id), type = ['text', 'switch', 'choice'].includes(f.type) ? f.type : 'text';
      const options = type === 'choice' ? (Array.isArray(f.options) ? f.options : []).slice(0, 6).map(o => txt(o, 20)).filter(Boolean) : [];
      let value = type === 'switch' ? !!f.value : type === 'choice' ? (options.includes(txt(f.value, 20)) ? txt(f.value, 20) : options[0]) : txt(f.value, 120);
      return { id, type, label: txt(f.label, 40) || id, options, value };
    });
    if (!fields.length) throw new Error('A dialog needs at least one field.');
    return modsFormOpen(rec, { title: txt(spec.title, 60) || rec.m.name, ok: txt(spec.ok, 24) || 'OK', note: txt(spec.note, 160), preview: !!spec.preview, fields });
  },
  formPreview(rec, lines) {
    if (!MODS.form || MODS.form.rec !== rec) return false;
    const box = $('#modForm .mfpv');
    if (box) box.innerHTML = (Array.isArray(lines) ? lines.slice(0, 8) : []).map(l => Array.isArray(l)
      ? `<div><s>${esc(txt(l[0], 80))}</s><b>${esc(txt(l[1], 120))}</b></div>` : `<div><b>${esc(txt(l, 160))}</b></div>`).join('');
    return true;
  },
  async move(rec, ids, folder) {
    const items = visible(ids);
    if (typeof folder !== 'string' || !folder) throw new Error('Give the folder to move to.');
    await doMove(items.map(i => i.p), folder);
    return true;
  },
  async trash(rec, ids) {
    const items = visible(ids);
    if (items.length > 200) throw new Error('Up to 200 at a time.');
    await doTrash(items.map(i => i.p));
    return true;
  },
  async storeGet(rec) { return (await api('/api/mods/data?id=' + enc(rec.m.id))).value; },
  async storeSet(rec, value) { await api('/api/mods/data', { id: rec.m.id, value }); return true; },
};

/* ------------------------------------------------- errors and the watchdog */
function modError(rec, msg, line, file) {
  const now = Date.now();
  rec.errors.push({ msg, line, file, at: now });
  const recent = rec.errors.filter(x => now - x.at < 60000).length;
  if (!rec.started || now - rec.t0 < 5000 || recent >= 10)
    modKill(rec, `It stopped working (an error${line ? ` on line ${line}` : ''}), so it was switched off.`);
  else api('/api/mods/error', { id: rec.m.id, message: `${msg}${line ? ` (line ${line})` : ''}`, off: false }).catch(() => {});
}
function modKill(rec, why) {
  rec.frame.remove();
  MODS.recs.delete(rec.m.id);
  for (const [k, o] of MODS.keyOwners) if (o.rec === rec) MODS.keyOwners.delete(k);
  modsDecorateAll();
  api('/api/mods/error', { id: rec.m.id, message: why, off: true }).catch(() => {});
  toast(`"${rec.m.name}" stopped working and was switched off.`, true);
  if (S.view === 'settings' && SET.sec === 'mods') modsSettingsLoad();
}
// A mod is only blamed for pings that went unanswered while PixelParfait itself was awake and on time.
// When the window was stuck, minimized (Chromium slows its timers down) or the computer slept, the
// clock starts again instead: that pause was not the mod's fault.
let modsWdLast = Date.now();
const modsWdReset = now => { for (const rec of MODS.recs.values()) rec.lastPong = now; };
document.addEventListener('visibilitychange', () => modsWdReset(Date.now()));
window.addEventListener('pageshow', () => modsWdReset(Date.now()));
document.addEventListener('resume', () => modsWdReset(Date.now()));
setInterval(() => {
  const now = Date.now(), late = now - modsWdLast > 6000;
  modsWdLast = now;
  if (late || document.hidden) modsWdReset(now);
  for (const rec of [...MODS.recs.values()]) {
    if (!rec.started) continue;
    if (now - rec.lastPong > 12000) modKill(rec, 'It stopped responding, so it was switched off.');
    else toMod(rec, { event: 'ping' });
  }
}, 3000);

/* -------------------------------------------------------- events for mods */
function modsSend(event, data, need = 'photos') {
  for (const rec of MODS.recs.values()) if (rec.started && (!need || rec.perms.has(need))) toMod(rec, { event, data });
}
function modsSendView(rec) {
  if (!rec.perms.has('photos')) return;
  toMod(rec, { event: 'view', data: MOD_API.view() });
}
function modsNotify(what) {
  if (!MODS.recs.size) return;
  if (what === 'view') { for (const rec of MODS.recs.values()) if (rec.started) modsSendView(rec); modsDecorateAll(); }
  else if (what === 'open') { const c = MOD_API.current(); if (c) modsSend('open', c); modsDecorate('viewer'); }
  else if (what === 'close') modsSend('close', null);
  else if (what === 'selection') { clearTimeout(MODS.selT); MODS.selT = setTimeout(() => modsSend('selection', MOD_API.selection()), 150); modsDecorate('selection'); }
}
document.addEventListener('keydown', e => {
  if (!e.altKey || e.ctrlKey || e.metaKey || !MODS.keyOwners.size) return;
  if (e.target.closest && e.target.closest('input, textarea, [contenteditable]')) return;
  const o = MODS.keyOwners.get(e.key.toLowerCase());
  if (!o || !MODS.recs.has(o.rec.m.id) || !modsCanSee()) return;
  e.preventDefault(); e.stopPropagation();
  toMod(o.rec, { event: 'shortcut', data: o.id });
}, true);

/* ------------------------------------------------- drawing mod buttons/panels */
function modsButtons(place) {
  if (!modsCanSee()) return '';
  let h = '';
  for (const rec of MODS.recs.values()) for (const b of rec.buttons.values()) if (b.place === place)
    h += `<button class="btn${place === 'viewer' ? ' lite' : ''} modbtn" data-mod="${esc(rec.m.id)}" data-mbtn="${esc(b.id)}" data-tip="${esc(b.tip || b.label)}" title="${esc(b.tip || b.label)}">${ico(b.icon)}<span class="t">${esc(b.label)}</span></button>`;
  return h;
}
// Loads the rest of the library list in view (up to 5,000), the same way scrolling down would.
async function modsLoadAll() {
  const gen = S.gen;
  while (S.view === 'library' && S.filter !== 'trash' && S.items.length < S.total && S.items.length < 5000) {
    const data = await api(`/api/library?filter=${enc(S.filter)}&sort=${S.sort}&q=${enc(S.q)}&offset=${S.items.length}&limit=${PAGE}`);
    if (gen !== S.gen) throw new Error('The view changed while loading. Try again.');
    if (!data.items.length) break;
    S.items.push(...data.items); S.total = data.total;
  }
}
function modsFormOpen(rec, spec) {
  return new Promise(resolve => {
    const box = document.createElement('div');
    box.id = 'modForm';
    box.innerHTML = `<div class="card dialog mform" role="dialog" aria-modal="true" aria-labelledby="mfT"><h2 id="mfT">${esc(spec.title)}</h2>`
      + spec.fields.map(f => f.type === 'text'
        ? `<label class="mfrow"><span>${esc(f.label)}</span><input data-f="${f.id}" type="text" maxlength="120" value="${esc(f.value)}" autocomplete="off"></label>`
        : f.type === 'switch'
        ? `<div class="mfrow mfinline"><span>${esc(f.label)}</span><button type="button" class="sw${f.value ? ' on' : ''}" role="switch" aria-checked="${f.value}" aria-label="${esc(f.label)}" data-f="${f.id}"></button></div>`
        : `<div class="mfrow mfinline"><span>${esc(f.label)}</span><div class="hseg" role="radiogroup" aria-label="${esc(f.label)}" data-f="${f.id}">${f.options.map(o => `<button type="button" role="radio" aria-checked="${o === f.value}" class="${o === f.value ? 'on' : ''}" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`).join('')
      + (spec.preview ? '<div class="mfpv" aria-live="polite"></div>' : '')
      + (spec.note ? `<small class="mfnote">${esc(spec.note)}</small>` : '')
      + `<div class="row"><button type="button" class="btn" data-mf="cancel">Cancel</button><button type="button" class="btn primary" data-mf="ok">${esc(spec.ok)}</button></div>`
      + `<div class="mfby">${ico('puzzle', 13)}${esc(rec.m.name)}</div></div>`;
    document.body.append(box);
    const values = () => Object.fromEntries(spec.fields.map(f => [f.id, f.value]));
    let t = 0;
    const changed = () => { clearTimeout(t); t = setTimeout(() => toMod(rec, { event: 'form', data: values() }), 120); };
    const done = v => { clearTimeout(t); box.remove(); MODS.form = null; document.removeEventListener('keydown', key, true); resolve(v); };
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); }
      else if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); done(values()); }
    };
    MODS.form = { rec, done };
    document.addEventListener('keydown', key, true);
    box.addEventListener('input', e => { const f = spec.fields.find(x => x.id === e.target.dataset.f); if (f) { f.value = e.target.value.slice(0, 120); changed(); } });
    box.addEventListener('click', e => {
      const sw = e.target.closest('.sw[data-f]');
      if (sw) { const f = spec.fields.find(x => x.id === sw.dataset.f); f.value = !f.value; sw.classList.toggle('on', f.value); sw.setAttribute('aria-checked', f.value); return changed(); }
      const o = e.target.closest('[data-o]');
      if (o) { const g = o.closest('[data-f]'), f = spec.fields.find(x => x.id === g.dataset.f); f.value = o.dataset.o;
        $$('[data-o]', g).forEach(b => { const on = b === o; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); return changed(); }
      const b = e.target.closest('[data-mf]'); if (b) done(b.dataset.mf === 'ok' ? values() : null);
    });
    box.addEventListener('pointerdown', e => { if (e.target === box) done(null); });
    changed();
    (box.querySelector('input') || box.querySelector('[data-mf=ok]')).focus();
  });
}
function modsDecorate(where) {
  if (where === 'head') {
    $$('#head .modbtns').forEach(n => n.remove());
    const h = modsButtons('top'), g = $('#head .grow');
    if (h && g && S.view !== 'settings') g.insertAdjacentHTML('afterend', `<span class="modbtns">${h}</span>`);
  } else if (where === 'viewer') {
    $$('#vDock .modbtn').forEach(n => n.remove());
    const h = modsButtons('viewer'), t = $('#dTrash');
    if (h && t && V.open) t.insertAdjacentHTML('beforebegin', h);
  } else if (where === 'selection') {
    const bar = $('#selbar');
    if (!bar) return;
    $$('.modbtn', bar).forEach(n => n.remove());
    const h = modsButtons('selection'), t = $('[data-act=trash]', bar);
    if (h && t) t.insertAdjacentHTML('beforebegin', h);
  } else if (where === 'details') {
    $$('#vDetails .modpanel').forEach(n => n.remove());
    const box = $('#vDetails');
    if (!box || !V.details || !modsCanSee()) return;
    const grow = $('#vDetails .grow');             // above Details' own buttons, so it's seen without scrolling
    for (const rec of MODS.recs.values()) if (rec.panel) {
      const h = `<div class="modpanel"><h3>${ico('puzzle', 14)}${esc(rec.panel.title)}</h3>`
        + rec.panel.rows.map(([k, v]) => `<div><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div></div>`).join('') + '</div>';
      if (grow) grow.insertAdjacentHTML('beforebegin', h); else box.insertAdjacentHTML('beforeend', h);
    }
  }
}
function modsDecorateAll() { ['head', 'viewer', 'selection', 'details'].forEach(modsDecorate); }
document.addEventListener('click', e => {
  const b = e.target.closest('.modbtn');
  if (!b) return;
  const rec = MODS.recs.get(b.dataset.mod);
  if (rec && modsCanSee()) toMod(rec, { event: 'button', data: b.dataset.mbtn });
});

/* ------------------------------------------------------ the safe start notice */
function renderNotice() {
  $$('#content .modnotice').forEach(n => n.remove());
  if (!MODS.notice || !MODS.safe || inHidden()) return;
  const s = MODS.safe;
  const text = s.why === 'crash'
    ? `<b>PixelParfait started without mods</b><small>"${esc(s.name || s.mod)}" stopped it from starting last time, so it was switched off. Your other mods can go back on.</small>`
    : '<b>PixelParfait started without mods</b><small>You used the "without mods" shortcut. Your mods are still installed.</small>';
  $('#content').insertAdjacentHTML('afterbegin', `<div class="card notice modnotice">${ico('warn', 22)}<div class="tx">${text}</div>`
    + `<button class="btn" data-mn="later">Not now</button><button class="btn primary" data-mn="on">${ico('puzzle')}${s.why === 'crash' ? 'Turn the others on' : 'Turn mods on'}</button></div>`);
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-mn]');
  if (!b) return;
  MODS.notice = false; renderNotice();
  if (b.dataset.mn === 'on') { MODS.forced = true; MODS.safe = null; await api('/api/mods/unsafe', {}); await loadMods(); toast('Mods are on'); }
});

/* ------------------------------------------------------------- installing */
function modIcon(m, size) {
  return m.icon ? `<img class="modic" src="${esc(m.icon)}" alt="" style="width:${size}px;height:${size}px">`
    : `<span class="modic orb" style="width:${size}px;height:${size}px">${ico('puzzle', Math.round(size * 0.55))}</span>`;
}
function permList(m, newOnes) {
  const fresh = new Set(newOnes || []);
  return `<h4>This mod can</h4><div class="can">` + m.permissions.map(p => `<div${fresh.has(p) ? ' class="new"' : ''}>${ico('check', 18)}${esc(MODS.info.perms[p])}${fresh.has(p) ? '<span class="badge script">New</span>' : ''}</div>`).join('')
    + `</div><h4>It can never</h4><div class="never">${MODS.info.never.map(t => `<div>${ico('x', 16)}${esc(t)}</div>`).join('')}</div>`;
}
function lookList(m) {
  const n = Object.keys(m.sounds || {}).length;
  return `<h4>What it changes</h4><div class="lookbox">${m.style ? `<span class="chip">${ico('sun', 13)}Colors and style</span>` : ''}${n ? `<span class="chip">${ico('speaker', 13)}${n} sound${n === 1 ? '' : 's'}</span>` : ''}</div>`
    + `<div class="never"><div class="safe">${ico('shield', 18)}A look pack has no code. It can't see or change your photos.</div></div>`;
}
function modCard(m, { title, okLabel, newOnes }) {
  return new Promise(resolve => {
    const w = document.createElement('div');
    w.className = 'instwrap';
    w.innerHTML = `<div class="card inst" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="top">${modIcon(m, 72)}<div>`
      + `<h2>${esc(m.name)}<span class="badge${m.type === 'script' ? ' script' : ''}">${m.type === 'script' ? 'Script' : 'Look &amp; sound'}</span></h2>`
      + `<div class="meta">Version ${esc(m.version)} · by ${esc(m.author)}${m.update ? ` · replaces version ${esc(m.oldVersion || '?')}` : ''}</div></div></div>`
      + (m.description ? `<p>${esc(m.description)}</p>` : '')
      + (m.type === 'script' ? (m.permissions.length ? permList(m, newOnes) : `<p>${ico('shield', 16)} It asks for no permissions.</p>`) : lookList(m))
      + `<div class="row"><button class="btn" data-ic="no">Cancel</button><button class="btn primary" data-ic="yes">${ico('check')}${esc(okLabel)}</button></div></div>`;
    document.body.append(w);
    const done = v => { w.remove(); document.removeEventListener('keydown', key, true); resolve(v); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } };
    document.addEventListener('keydown', key, true);
    w.addEventListener('click', e => { const b = e.target.closest('[data-ic]'); if (b) done(b.dataset.ic === 'yes'); else if (e.target === w) done(false); });
    $('[data-ic=yes]', w).focus();
  });
}
async function installModFile(file) {
  if (!/\.(ppmod|zip)$/i.test(file.name)) return toast('Mods are .ppmod files (or a .zip of a mod folder).', true);
  if (file.size > 60 * 1024 * 1024) return toast('That mod is too big (over 60 MB).', true);
  let m;
  try { m = await rawPost('/api/mods/inspect', await file.arrayBuffer()); } catch (e) { return toast(`That mod can't be installed: ${e.message}`, true); }
  return installStaged(m);
}
/* ------------------------------------- two look packs changing the same thing */
// Two packs that change the same sounds (or both change the colours) can't both be heard or seen: the one
// switched on last wins. Switching on (or installing) a pack that clashes asks first; if both are kept,
// each card says which one is used.
const SND_NAMES = { startup: 'startup', open: 'open', click: 'click', hover: 'hover', favorite: 'favorite', trash: 'trash', switch: 'switch', hide: 'hide', unlock: 'unlock' };
const lookOf = m => ({ style: !!m.style, sounds: Object.keys(m.sounds || {}) });
const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function packClashes(m, mods) {
  if (m.type !== 'look') return [];
  const a = lookOf(m);
  return mods.filter(o => o.id !== m.id && o.on && !o.broken && o.type === 'look').map(o => {
    const b = lookOf(o);
    return { o, style: a.style && b.style, sounds: a.sounds.filter(k => b.sounds.includes(k)) };
  }).filter(c => c.style || c.sounds.length);
}
function soundsText(keys) {
  if (keys.length >= 9) return 'all 9 sounds';
  if (keys.length <= 3) return `the ${andList(keys.map(k => SND_NAMES[k] || k))} sound${keys.length === 1 ? '' : 's'}`;
  return `${keys.length} of the same sounds`;
}
function askClash(m, clashes) {
  return new Promise(resolve => {
    const anyStyle = clashes.some(c => c.style), anySound = clashes.some(c => c.sounds.length);
    const sub = clashes.length > 1 ? 'Other packs are already on' : anyStyle && !anySound ? 'Another look pack is already on' : anySound && !anyStyle ? 'Another sound pack is already on' : 'Another pack is already on';
    const lines = clashes.map(c => `<b>${esc(c.o.name)}</b> already changes ${c.style && c.sounds.length ? `the colours and ${soundsText(c.sounds)}` : c.style ? 'the colours and style' : soundsText(c.sounds)}.`).join(' ');
    const only = anyStyle && anySound ? 'Only one of each can be used at a time.' : anyStyle ? 'Only one look can show at a time.' : 'Only one set can be heard at a time.';
    const names = andList(clashes.map(c => c.o.name));
    const w = document.createElement('div');
    w.className = 'instwrap';
    w.innerHTML = `<div class="card inst" id="clashCard" role="dialog" aria-modal="true" aria-label="Switch on ${esc(m.name)}?"><div class="top">${modIcon(m, 72)}<div><h2>Switch on ${esc(m.name)}?</h2>`
      + `<div class="meta">${sub}</div></div></div><p><span>${lines} ${only}</span></p>`
      + `<div class="row" style="flex-wrap:wrap"><button class="btn" data-cl="cancel">Cancel</button><button class="btn" data-cl="both">Keep both (${esc(m.name)} wins)</button>`
      + `<button class="btn primary" data-cl="instead">${ico('check')}Use ${esc(m.name)} instead</button></div>`
      + `<p style="margin:2px 0 0;font-size:12.5px;color:var(--ink2)"><span>"Use instead" switches ${esc(names)} off. You can switch ${clashes.length > 1 ? 'them' : 'it'} back on any time.</span></p></div>`;
    document.body.append(w);
    const done = v => { w.remove(); document.removeEventListener('keydown', key, true); resolve(v); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done('cancel'); } };
    document.addEventListener('keydown', key, true);
    w.addEventListener('click', e => { const b = e.target.closest('[data-cl]'); if (b) done(b.dataset.cl); else if (e.target === w) done('cancel'); });
    $('[data-cl=instead]', w).focus();
  });
}
// The lines on an on look pack's card: what of it is covered by packs switched on later, and what it covers.
function clashLines(m, mods) {
  if (m.type !== 'look' || !m.on) return '';
  const a = lookOf(m), on = mods.filter(o => o.id !== m.id && o.on && !o.broken && o.type === 'look');
  const later = on.filter(o => (o.onAt || 0) > (m.onAt || 0)), earlier = on.filter(o => (o.onAt || 0) <= (m.onAt || 0));
  let h = '';
  const lostSnd = a.sounds.filter(k => later.some(o => lookOf(o).sounds.includes(k)));
  const lostStyle = a.style && later.some(o => o.style);
  const by = later.filter(o => (lostStyle && o.style) || lookOf(o).sounds.some(k => lostSnd.includes(k)));
  if (by.length) {
    const parts = [lostStyle ? 'its colours' : '', lostSnd.length ? (lostSnd.length === a.sounds.length ? `all ${a.sounds.length} of its sound${a.sounds.length === 1 ? '' : 's'}` : `${lostSnd.length} of its ${a.sounds.length} sounds`) : ''].filter(Boolean);
    const allGone = (!a.style || lostStyle) && lostSnd.length === a.sounds.length;
    const pre = allGone ? (a.style && a.sounds.length ? 'Not used: ' : a.style ? 'Not seen: ' : 'Not heard: ') : '';
    h += `<div class="errline info clash">${ico(lostStyle && !lostSnd.length ? 'sun' : 'speaker', 15)}${pre}${esc(andList(by.map(o => o.name)))} ${by.length > 1 ? 'are' : 'is'} also on and replace${by.length > 1 ? '' : 's'} ${andList(parts)}.</div>`;
  }
  const wonSnd = earlier.filter(o => lookOf(o).sounds.some(k => a.sounds.includes(k))), wonStyle = a.style ? earlier.filter(o => o.style) : [];
  if (wonStyle.length || wonSnd.length) {
    const keys = a.sounds.filter(k => wonSnd.some(o => lookOf(o).sounds.includes(k)));
    const snd = keys.length > 3 && keys.length === a.sounds.length ? 'its sounds play' : keys.length <= 3 ? `its ${andList(keys.map(k => SND_NAMES[k] || k))} sound${keys.length === 1 ? ' plays' : 's play'}` : `${keys.length} of its sounds play`;
    const parts = [wonStyle.length ? `its colours are used instead of ${andList(wonStyle.map(o => o.name + "'s"))}` : '',
      wonSnd.length ? `${snd} instead of ${andList(wonSnd.map(o => o.name + "'s"))}` : ''].filter(Boolean);
    const line = parts.join(', and ');
    h += `<div class="errline info clash">${ico(wonStyle.length && !wonSnd.length ? 'sun' : 'speaker', 15)}${esc(line.charAt(0).toUpperCase() + line.slice(1))}.</div>`;
  }
  return h;
}
async function installStaged(m) {
  if (!MODS.info) MODS.info = await api('/api/mods');
  const wasOn = !!(MODS.info.mods.find(x => x.id === m.id) || {}).on;
  const ok = await modCard(m, { title: 'Install a mod', okLabel: m.update ? 'Update' : 'Install', newOnes: m.newPermissions });
  if (!ok) return api('/api/mods/discard', { token: m.token }).catch(() => {});
  try {
    await api('/api/mods/install', { token: m.token });
    Snd.play('unlock');
    toast(`"${m.name}" ${m.update ? 'updated' : 'installed'}`);
    if (!wasOn) {                               // it was just switched on: does it clash with a pack that is on?
      const info = MODS.info = await api('/api/mods'), me = info.mods.find(x => x.id === m.id);
      const clashes = me ? packClashes(me, info.mods) : [];
      if (clashes.length) {
        const pick = await askClash(me, clashes);
        if (pick === 'cancel') await api('/api/mods/set', { id: m.id, on: false });
        if (pick === 'instead') for (const c of clashes) await api('/api/mods/set', { id: c.o.id, on: false });
      }
    }
    await loadMods();
    if (S.view === 'settings' && SET.sec === 'mods') modsSettingsLoad();
  } catch (e) { fail(e); }
}
// A .ppmod opened from outside the window (double-click, or "Open with"): the engine has unpacked it
// already and the window's address says which one, or why it couldn't.
async function openStagedMod() {
  const q = new URLSearchParams(location.search), tok = q.get('mod'), err = q.get('moderr');
  if (tok === null && err === null) return;
  q.delete('mod'); q.delete('moderr');
  history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : ''));
  if (err !== null) return toast(err || "That mod can't be installed.", true);
  if (!/^[0-9a-f]{16}$/.test(tok)) return;
  let m;
  try { m = await api('/api/mods/staged', { token: tok }); } catch (e) { return toast(e.message, true); }
  return installStaged(m);
}
// Dragging a .ppmod onto the window
let dragDepth = 0;
const isFileDrag = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files') && !S.drag;
function dropzone(show) {
  let d = $('#dropzone');
  if (show && !d) {
    d = document.createElement('div'); d.id = 'dropzone'; d.className = 'dropzone';
    d.innerHTML = `<div class="orb">${ico('puzzle', 52)}</div><b>Drop to install the mod</b><span>.ppmod or .zip mod files</span>`;
    document.body.append(d);
  } else if (!show && d) d.remove();
}
document.addEventListener('dragenter', e => { if (isFileDrag(e)) { dragDepth++; dropzone(true); } });
document.addEventListener('dragleave', e => { if (isFileDrag(e) && --dragDepth <= 0) { dragDepth = 0; dropzone(false); } });
document.addEventListener('dragover', e => { if (isFileDrag(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
document.addEventListener('drop', e => {
  if (!isFileDrag(e)) return;
  e.preventDefault(); dragDepth = 0; dropzone(false);       // never let a dropped file open in place of the app
  const f = e.dataTransfer.files[0];
  if (f) installModFile(f);
});
// A mod that is still a plain folder (nothing zipped yet): pick the folder that holds mod.json.
async function pickModFolder() {
  const path = await pickFolder('Choose the mod\'s folder (the one with mod.json in it)');
  if (!path) return;
  let m;
  try { m = await api('/api/mods/folder', { path }); } catch (e) { return toast(`That mod can't be installed: ${e.message}`, true); }
  return installStaged(m);
}
function pickModFile() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.ppmod,.zip';
  inp.onchange = () => { if (inp.files[0]) installModFile(inp.files[0]); };
  inp.click();
}

/* ------------------------------------------------------- Settings > Mods */
async function modsSettingsLoad() {
  try { MODS.info = await api('/api/mods'); } catch (e) { return fail(e); }
  if (S.view === 'settings' && SET.sec === 'mods') renderSettings();
}
SECTIONS.mods = () => {
  const info = MODS.info;
  if (!info) { modsSettingsLoad(); return group('Your mods', srow('Loading…', '', '')); }
  const running = id => MODS.recs.has(id);
  const cards = info.mods.map(m => {
    if (m.broken) return `<div class="modcard bad">${modIcon(m, 58)}<div class="modbody"><div class="nm">${esc(m.name)}</div>`
      + `<div class="errline">${ico('warn', 15)}This mod has a problem: ${esc(m.broken)}</div></div><div class="modside"><button class="btn" data-mrem="${esc(m.id)}">Remove</button></div></div>`;
    const chips = m.type === 'script' ? m.permissions.map(p => `<span class="chip">${ico(PERM_ICON[p], 13)}${PERM_SHORT[p]}</span>`).join('')
      : (m.style ? `<span class="chip">${ico('sun', 13)}Colors and style</span>` : '') + (Object.keys(m.sounds || {}).length ? `<span class="chip">${ico('speaker', 13)}${Object.keys(m.sounds).length} sound${Object.keys(m.sounds).length === 1 ? '' : 's'}</span>` : '');
    const rec = MODS.recs.get(m.id), errs = info.dev && rec && rec.errors.length ? rec.errors.slice(-5) : [];
    return `<div class="modcard${m.error && !m.on ? ' bad' : ''}">${modIcon(m, 58)}<div class="modbody">`
      + `<div class="nm">${esc(m.name)}<span class="badge${m.type === 'script' ? ' script' : ''}">${m.type === 'script' ? 'Script' : 'Look &amp; sound'}</span></div>`
      + `<div class="meta">Version ${esc(m.version)} · by ${esc(m.author)}</div>${m.description ? `<p>${esc(m.description)}</p>` : ''}`
      + (chips ? `<div class="chips">${chips}</div>` : '')
      + (m.newPermissions.length && !m.on && m.approvedBefore ? `<div class="errline info">${ico('shield', 15)}It asks for new permissions. Switch it on to review them.</div>` : '')
      + (m.error && !m.on ? `<div class="errline">${ico('warn', 15)}${esc(m.error)}</div>` : '')
      + clashLines(m, info.mods)
      + (m.on && MODS.safe ? `<div class="errline info">${ico('warn', 15)}Not running: PixelParfait started without mods.</div>` : '')
      + errs.map(x => `<div class="errline dev">${esc(x.msg)}${x.line ? ` (line ${x.line}${x.file ? ` of ${esc(x.file)}` : ''})` : ''}</div>`).join('')
      + `</div><div class="modside">${sw('mod:' + m.id, !!m.on, `aria-label="${esc(m.name)}"`)}<button class="btn" data-mrem="${esc(m.id)}">Remove</button></div></div>`;
  }).join('') || `<div class="srow"><div class="tx"><small>No mods yet.</small></div></div>`;
  return group('Your mods', `<div class="modhead"><div class="tx"><small>Mods change how PixelParfait looks, sounds and works. To install one, double-click its .ppmod file or drag it onto the window.</small></div>`
      + `<button class="btn" data-mact="folder">${ico('folder')}Open mods folder</button><button class="btn" data-mact="fromfolder">${ico('folder')}Install from a folder</button><button class="btn primary" data-mact="install">${ico('plus')}Install a mod</button></div>${cards}`)
    + group('Safety', `<div class="safelist">${info.never.map(t => `<div>${ico('shield', 18)}Mods can never: ${esc(t.charAt(0).toLowerCase() + t.slice(1))}.</div>`).join('')}</div>`
      + srow('Ask me again when a mod wants more', 'If an update to a mod asks for new permissions, it stays off until you say yes.', sw('modsAsk', info.ask))
      + srow('Start without mods', 'If PixelParfait ever fails to start, it starts the next time with mods off and tells you which one. There is also a "PixelParfait (without mods)" shortcut.', ''))
    + group('For modders', srow('Developer mode', 'Adds a Reload mods button and shows mod errors in full.', sw('modsDev', info.dev))
      + (info.dev ? srow('Reload mods', 'Loads every mod again from the mods folder, after you change its files.', `<button class="btn" data-mact="reload">${ico('refresh')}Reload mods</button>`) : '')
      + srow('Modding guide', 'How to make look packs and script mods, with the two example mods to copy from.', `<button class="btn" data-mact="guide">${ico('open')}Open the guide</button>`));
};
SET_NAV.splice(SET_NAV.findIndex(x => x[0] === 'storage'), 0, ['mods', 'puzzle', 'Mods']);
$('#content').addEventListener('click', async e => {
  if (S.view !== 'settings' || SET.sec !== 'mods') return;
  const sw1 = e.target.closest('[data-sw]');
  try {
    if (sw1 && sw1.dataset.sw.startsWith('mod:')) {
      e.stopImmediatePropagation();
      const id = sw1.dataset.sw.slice(4), m = MODS.info.mods.find(x => x.id === id), on = !m.on;
      if (on && m.type === 'script' && m.newPermissions.length) {
        if (!await modCard(m, { title: 'Switch on', okLabel: 'Switch on', newOnes: m.approvedBefore ? m.newPermissions : [] })) return renderSettings();
        await api('/api/mods/set', { id, on: true, approve: true });
      } else {
        const clashes = on ? packClashes(m, MODS.info.mods) : [];
        if (clashes.length) {
          const pick = await askClash(m, clashes);
          if (pick === 'cancel') return renderSettings();
          if (pick === 'instead') for (const c of clashes) await api('/api/mods/set', { id: c.o.id, on: false });
        }
        await api('/api/mods/set', { id, on });
      }
      await loadMods(); return modsSettingsLoad();
    }
    if (sw1 && (sw1.dataset.sw === 'modsAsk' || sw1.dataset.sw === 'modsDev')) {
      e.stopImmediatePropagation();
      const k = sw1.dataset.sw === 'modsAsk' ? 'ask' : 'dev';
      await api('/api/mods/options', { [k]: !MODS.info[k] });
      return modsSettingsLoad();
    }
    const rem = e.target.closest('[data-mrem]');
    if (rem) {
      const id = rem.dataset.mrem, m = MODS.info.mods.find(x => x.id === id);
      await api('/api/mods/remove', { id });
      toast(`"${m ? m.name : id}" removed. It went to the Trash.`);
      await loadMods(); return modsSettingsLoad();
    }
    const a = e.target.closest('[data-mact]');
    if (!a) return;
    if (a.dataset.mact === 'install') pickModFile();
    else if (a.dataset.mact === 'fromfolder') await pickModFolder();
    else if (a.dataset.mact === 'folder') await api('/api/open', { path: MODS.info.folder });
    else if (a.dataset.mact === 'guide') await api('/api/open', { path: MODS.info.guide });
    else if (a.dataset.mact === 'reload') { MODS.forced = true; await loadMods(); await modsSettingsLoad(); toast('Mods reloaded'); }
  } catch (err) { fail(err); }
}, true);
