/* The PixelParfait mod API, as a script mod sees it. This runs inside the mod's sealed frame: the frame
   has no access to the window, the internet or your files. Everything goes through PixelParfait, which
   checks the mod's permissions first. See MODDING.txt for the full guide. */
(() => {
  'use strict';
  let seq = 0;
  const waiting = new Map(), handlers = {};
  const send = msg => parent.postMessage(Object.assign({ pp: 1 }, msg), '*');
  const call = (name, ...args) => new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { resolve, reject });
    send({ call: name, args, seq: id });
  });
  const report = (err, line) => send({ error: String((err && err.message) || err || 'Unknown error').slice(0, 300), line: line || (err && err.line) || 0 });
  window.addEventListener('error', e => send({ error: String(e.message).slice(0, 300), line: e.lineno || 0, file: String(e.filename || '').split('/').pop().split('?')[0] }));
  window.addEventListener('unhandledrejection', e => report(e.reason));
  window.addEventListener('message', e => {
    if (e.source !== parent) return;
    const m = e.data;
    if (!m || m.pp !== 1) return;
    if (m.seq) {
      const w = waiting.get(m.seq);
      if (!w) return;
      waiting.delete(m.seq);
      if (m.ok) w.resolve(m.result); else w.reject(new Error(m.error));
    } else if (m.event === 'ping') send({ pong: 1 });
    else if (m.event) {
      for (const f of handlers[m.event] || []) {
        try { const r = f(m.data); if (r && typeof r.catch === 'function') r.catch(err => report(err)); } catch (err) { report(err); }
      }
    }
  });
  const PP = Object.freeze({
    /** Events: 'ready', 'button' (id), 'shortcut' (id), 'view', 'open' (item), 'close', 'selection' (items), 'form' (values). */
    on(event, fn) { if (typeof fn === 'function') (handlers[event] = handlers[event] || []).push(fn); },
    // ui
    addButton: o => call('addButton', o),
    removeButton: id => call('removeButton', id),
    addShortcut: o => call('addShortcut', o),
    toast: text => call('toast', text),
    setPanel: panel => call('setPanel', panel),
    form: spec => call('form', spec),
    formPreview: lines => call('formPreview', lines),
    // photos
    view: () => call('view'),
    items: filter => call('items', filter || {}),
    current: () => call('current'),
    selection: () => call('selection'),
    open: id => call('open', id),
    // details, pixels, copies
    details: id => call('details', id),
    pixels: (id, maxSize, at) => call('pixels', id, maxSize, at),
    saveCopy: (id, blob, suffix) => call('saveCopy', id, blob, suffix),
    // organize, trash
    favorite: (ids, on) => call('favorite', ids, on),
    addToAlbum: (ids, album) => call('addToAlbum', ids, album),
    tags: () => call('tags'),
    tag: (ids, name) => call('tag', ids, name),
    untag: (ids, name) => call('untag', ids, name),
    rename: (id, name) => call('rename', id, name),
    renameAll: pairs => call('renameAll', pairs),
    move: (ids, folder) => call('move', ids, folder),
    trash: ids => call('trash', ids),
    // a little storage of its own (up to 64 KB)
    store: Object.freeze({ get: () => call('storeGet'), set: value => call('storeSet', value) }),
    _started() { send({ started: 1 }); },
  });
  Object.defineProperty(window, 'PP', { value: PP, writable: false, configurable: false });
})();
