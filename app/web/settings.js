/* PixelParfait settings page. Every control saves at once and takes effect straight away.
   Uses the helpers in app.js (S, api, ico, saveSettings, ...), which is loaded first. */
'use strict';

const SET_NAV = [['appearance', 'sun', 'Appearance'], ['sounds', 'speaker', 'Sounds'], ['library', 'folder', 'Library'],
  ['viewer', 'play', 'Viewer & video'], ['hidden', 'eyeoff', 'Hidden'], ['storage', 'disk', 'Storage'],
  ['keys', 'kbd', 'Keyboard shortcuts'], ['about', 'info', 'About']];
// Which chip draws the window: the graphics card, the one built into the processor, or the processor itself
// (no graphics card at all, the hottest). Read once from WebGL.
let DRAWER = null;
function drawer() {
  if (DRAWER) return DRAWER;
  let raw = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    raw = gl ? String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : '';
  } catch (e) { raw = ''; }
  const soft = !raw || /llvmpipe|swiftshader|software|softpipe/i.test(raw);
  let name = raw.replace(/^ANGLE \(/, '').replace(/\)$/, '').split(',').map(x => x.trim()).filter(x => x && !/^(OpenGL|Vulkan|Direct3D|D3D)/i.test(x) && !/^vs_|ps_/.test(x)).slice(-1)[0] || raw;
  name = name.replace(/\s*\((radeonsi|LLVM|DRM)[^)]*\)/gi, '').replace(/\s*\(0x[0-9a-f]+\)/gi, '').trim();
  DRAWER = { soft, name: soft ? 'The processor (no graphics card)' : name || 'Unknown', raw };
  return DRAWER;
}
function drawerNote() {
  if (drawer().soft) return 'No graphics card is being used, so the processor draws everything and runs hotter. On Linux, try starting PixelParfait with "Run with dedicated GPU".';
  return /radeon\(tm\) graphics|radeon graphics|intel|uhd|iris|vega \d|integrated/i.test(drawer().raw) && !/rx\s?\d|arc a|geforce|rtx|gtx/i.test(drawer().raw)
    ? 'This is the graphics chip inside the processor, so drawing warms the processor. If your PC has a separate graphics card, starting PixelParfait with "Run with dedicated GPU" keeps it cooler.'
    : 'The graphics card does the drawing, which keeps the processor cool.';
}
const SND_LIST = [['startup', 'Startup chime', 'two-step chime'], ['open', 'Open photo or video', 'soft swell, warm chord'],
  ['click', 'Select and click', 'marble knock'], ['hover', 'Hover', 'low soft thud, very quiet'], ['favorite', 'Favorite', 'quick run up'],
  ['trash', 'Trash', 'bubble drop'], ['switch', 'Switch view', 'air and note'], ['hide', 'Hide', 'pocket swoosh'], ['unlock', 'Unlock Hidden', 'rising notes']];
const SET = { sec: 'appearance', storage: null, backup: '', changing: false, msg: '', hmsg: '' };
Object.defineProperty(S, 'setSec', { get: () => SET.sec });

const setOn = (key, dflt) => { const v = S.st.settings[key]; return v === undefined ? dflt : !!v; };
const sw = (key, on, extra = '') => `<button class="sw${on ? ' on' : ''}" role="switch" aria-checked="${on}" data-sw="${key}" ${extra}><span class="sr">${on ? 'On' : 'Off'}</span></button>`;
const srow = (title, desc, ctrl, id = '') => `<div class="srow"${id ? ` id="${id}"` : ''}><div class="tx"><b>${title}</b>${desc ? `<small>${desc}</small>` : ''}</div>${ctrl}</div>`;
const seg = (key, opts, cur) => `<div class="hseg" role="radiogroup" data-seg="${key}">` + opts.map(([v, l]) => `<button role="radio" aria-checked="${String(v) === String(cur)}" class="${String(v) === String(cur) ? 'on' : ''}" data-v="${v}">${l}</button>`).join('') + '</div>';
const group = (title, body) => `<div class="card sgroup"><h3>${title}</h3>${body}</div>`;
const note = t => `<div class="note">${t}</div>`;
const fmtBytes = n => n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + ' MB' : (n / 1073741824).toFixed(1) + ' GB';

const SECTIONS = {
  appearance() {
    const s = S.st.settings, mode = s.followSystem ? 'system' : (s.theme === 'dark' ? 'dark' : 'light');
    return group('Theme',
      srow('Light or dark', 'Follow system matches Windows or Linux and changes with it.', seg('theme', [['light', 'Light'], ['dark', 'Dark'], ['system', 'Follow system']], mode))
      + srow('Theme animations', 'Night spreads in for dark mode, the sun rises for light mode.', sw('themeAnim', setOn('themeAnim', true))))
      + group('Motion',
        srow('Reduce motion', 'Turns off zooms, drops and other movement everywhere. Good for slower PCs.', sw('reduceMotion', setOn('reduceMotion', false))))
      + group('Grid',
        srow('Default thumbnail size', 'Every folder and page remembers its own size and sort order. Pages you haven\'t changed start at this size, sorted Newest first. Ctrl + scroll wheel resizes a page quickly.', `<input type="range" min="110" max="320" value="${s.tile || 180}" data-range="tile" aria-label="Default thumbnail size">`)
        + srow('Forget each page\'s size and sort', 'Every page goes back to the default size and Newest first.', `<button class="btn" id="pvReset">${ico('refresh')}Reset all pages</button>`)
        + srow('Show names under thumbnails', '', sw('names', setOn('names', false)))
        + srow('Group by month', 'The "November 2026" headings when sorting by date.', sw('groups', setOn('groups', true))));
  },
  sounds() {
    const s = S.st.settings, off = s.sndOff || [];
    return group('Interface sounds',
      srow('Volume', 'Separate from the volume of videos.', `<input type="range" min="0" max="100" value="${s.volume}" data-range="volume" aria-label="Interface volume">`)
      + srow('All interface sounds', 'The same as the speaker button in the sidebar.', sw('muted', !s.muted)))
      + group('Each sound', SND_LIST.map(([k, n, d]) => srow(n, d,
        `<button class="play" data-hear="${k}" data-snd="none" aria-label="Play ${n}">${ico('play', 14)}</button>` + sw('snd:' + k, !off.includes(k), `aria-label="${n}"`))).join(''))
      + note('Left and Right in the viewer never make a sound.');
  },
  library() {
    const st = SET.storage, places = st ? st.places : null, s = S.st.settings, scan = S.st.scan, c = S.st.counts;
    const list = places ? places.map(p => `<div class="fl${p.here ? '' : ' gone'}">${ico('folder', 18)}<span>${esc(p.name)}</span><small>${esc(p.kind === 'home' ? p.path : p.kind === 'drive' ? (p.here ? 'plugged-in drive' : 'not plugged in') : p.path)}</small><span class="grow"></span>`
      + (p.kind === 'extra' ? `<button class="btn" data-unextra="${esc(p.path)}">Remove</button>` : '') + sw('place', p.on, `data-path="${esc(p.path)}" aria-label="Look in ${esc(p.name)}"`) + '</div>').join('') : '<div class="fl">Loading…</div>';
    const skips = (s.skip || []).map(p => `<div class="fl">${ico('folder', 18)}<span>${esc(p)}</span><span class="grow"></span><button class="btn" data-unskip="${esc(p)}">Remove</button></div>`).join('');
    const last = scan.scanning ? `Looking now… ${scan.found.toLocaleString()} found so far.`
      : scan.last ? `Last look: ${new Date(scan.last * 1000).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}. ${c.photos.toLocaleString()} photos and ${c.videos.toLocaleString()} videos.` : '';
    return group('Folders PixelParfait looks in', `<div class="srow"><div class="flist">${list}</div></div>` + srow('', 'Switching a place off takes its photos out of the Library. Their favorites and albums are kept for when you switch it back on.', `<button class="btn" data-sact="addroot">${ico('plus')}Add a folder</button>`))
      + group('Folders to skip', (skips ? `<div class="srow"><div class="flist">${skips}</div></div>` : '')
        + srow('', 'Photos and videos in skipped folders stay out of the Library. You can still open them from Folders.', `<button class="btn" data-sact="addskip">${ico('plus')}Skip a folder</button>`))
      + group('Scanning', srow('Look for new photos and videos now', last, `<button class="btn primary" data-sact="scan"${scan.scanning ? ' disabled' : ''}>${ico('refresh')}${scan.scanning ? 'Looking…' : 'Scan now'}</button>`)
        + srow('Look again every time PixelParfait starts', 'When off, use Scan now after adding photos from outside the app.', sw('scanOnStart', setOn('scanOnStart', true))));
  },
  viewer() {
    const s = S.st.settings, end = s.videoLoop ? 'loop' : s.videoNext ? 'next' : 'stop';
    return group('Photos',
      srow('Slideshow speed', 'How long each photo stays on screen.', seg('slideSec', [[2, '2 s'], [3, '3 s'], [5, '5 s'], [8, '8 s']], s.slideSec || 3))
      + srow('Show the filmstrip', 'The row of thumbnails under the photo. The film button in the viewer does the same.', sw('film', setOn('film', true)))
      + srow('Open photos at their real size', 'Small photos stay sharp instead of being stretched. Turn off to fill the window.', sw('realSize', setOn('realSize', true))))
      + group('Videos',
        srow('When a video ends', 'The same as the Loop and Auto-play buttons on the play bar.', seg('videoEnd', [['stop', 'Stop'], ['loop', 'Loop'], ['next', 'Play next']], end))
        + srow('Start videos muted', 'Every time PixelParfait starts.', sw('startMuted', setOn('startMuted', false)))
        + srow('Video volume', 'The same as the volume on the play bar.', `<input type="range" min="0" max="100" value="${s.videoVolume == null ? 80 : s.videoVolume}" data-range="videoVolume" aria-label="Video volume">`)
        + srow('Skip buttons jump', 'The buttons beside play, and the ↓ ↑ keys (J and L work too).', seg('skipSec', [[5, '5 s'], [10, '10 s'], [30, '30 s']], s.skipSec || 10))
        + (S.st.caps.win ? '' : srow('Use the graphics card for videos', 'Smoother videos and a cooler, quieter PC. Changes take effect the next time PixelParfait starts. Turn off if videos show a black or green picture.', sw('gpuVideo', setOn('gpuVideo', true))))
        + srow('Drawing the window with', drawerNote(), `<b class="gpuname">${esc(drawer().name)}</b>`));
  },
  hidden() {
    const hs = S.st.hidden || {};
    if (!hs.set) return group('Hidden', srow('Hidden is not set up yet', 'Hide something, or open Hidden, to choose a code.', `<button class="btn primary" data-sact="gohidden">${ico('eyeoff')}Set up Hidden</button>`));
    if (!hs.open) return group('Your code first', `<form class="srow" id="setUnlock"><div class="tx"><b>Enter your Hidden code</b><small>${SET.hmsg ? `<span class="err">${esc(SET.hmsg)}</span>` : 'These settings ask for your code first.'}</small></div>`
      + `<input class="bin pin" id="setCode" type="password" inputmode="numeric" autocomplete="off" maxlength="6" aria-label="Hidden code"${hs.wait ? ' disabled' : ''}><button class="btn primary"${hs.wait ? ' disabled' : ''}>${ico('unlock')}Unlock</button></form>`)
      + `<div class="dim" aria-hidden="true">${group('Your code', srow('Change code', '', '') + srow('New backup code', '', '')) + group('Locking', srow('Lock after', '', ''))}</div>`;
    const change = SET.changing
      ? `<form class="srow" id="setChange"><div class="tx"><b>New code</b><small>${SET.msg ? `<span class="err">${esc(SET.msg)}</span>` : '4 to 6 digits, typed twice.'}</small></div>`
        + `<input class="bin pin" id="setNew1" type="password" inputmode="numeric" autocomplete="off" maxlength="6" aria-label="New code"><input class="bin pin" id="setNew2" type="password" inputmode="numeric" autocomplete="off" maxlength="6" aria-label="New code again">`
        + `<button type="button" class="btn" data-sact="nochange">Cancel</button><button class="btn primary">Save</button></form>`
      : srow('Change code', 'A new code of 4 to 6 digits. Your backup code stays the same.', `<button class="btn" data-sact="change">${ico('key')}Change code</button>`);
    const backup = SET.backup
      ? `<div class="srow"><div class="tx"><b>Your new backup code</b><small>Write it down. The old one no longer works.</small></div><span class="bcode small">${esc(SET.backup)}</span><button class="btn" data-sact="copyb">${ico('copy')}Copy</button><button class="btn primary" data-sact="doneb">${ico('check')}I wrote it down</button></div>`
      : srow('New backup code', 'Makes a new backup code. The old one stops working.', `<button class="btn" data-sact="newbackup">${ico('refresh')}Make a new one</button>`);
    return group('Your code', change + backup)
      + group('Locking', srow('Lock after', 'Without use. Hidden always locks when you leave it and when the app closes.', seg('autolock', [[60, '1 min'], [300, '5 min'], [900, '15 min']], hs.autolock || 300)))
      + group('Sidebar', srow('Show Hidden in the sidebar', 'When off, Hidden is only reached with Ctrl+H, so nobody sees it is there.', sw('hiddenSide', setOn('hiddenSide', true))))
      + `<div class="note">Hidden stays unlocked while you are on this page, and locks again when you leave it.</div>`;
  },
  storage() {
    const st = SET.storage;
    if (!st) return group('Previews', srow('Thumbnail previews', 'Measuring…', ''));
    const pct = Math.min(100, Math.max(2, st.thumbs / 1073741824 * 100));
    return group('Previews', srow('Thumbnail previews', `${fmtBytes(st.thumbs)} on this PC. They are made again when needed, so clearing them is safe.`,
      `<div class="meter" title="${fmtBytes(st.thumbs)} of 1 GB"><i style="width:${pct}%"></i></div><button class="btn" data-sact="clear">Clear</button>`))
      + group('Where things are kept', `<div class="srow"><div class="flist">`
        + `<div class="fl">${ico('folder', 18)}<span>Favorites, albums and settings</span><span class="grow"></span><small>${esc(st.config)}</small><button class="btn" data-open="${esc(st.config)}">Open</button></div>`
        + `<div class="fl">${ico('folder', 18)}<span>Previews</span><span class="grow"></span><small>${esc(st.cache)}</small><button class="btn" data-open="${esc(st.cache)}">Open</button></div>`
        + '</div></div>' + note('Hidden items are kept with your settings. Never delete that folder while anything is hidden.'));
  },
  keys() {
    const n = S.st.settings.skipSec || 10;
    const grid = rows => '<div class="kgrid">' + rows.map(([a, k]) => `<div><span>${a}</span><kbd>${k}</kbd></div>`).join('') + '</div>';
    return group('Library', grid([['Open', 'Enter'], ['Select all', 'Ctrl+A'], ['Favorite', 'F'], ['Hide', 'H'], ['Rename', 'F2'], ['Trash', 'Delete'],
      ['Search', 'Ctrl+F'], ['Go back', 'Backspace'], ['Hidden', 'Ctrl+H'], ['Clear selection', 'Esc'],
      ['Copy', 'Ctrl+C'], ['Cut', 'Ctrl+X'], ['Paste into this folder', 'Ctrl+V'], ['Bigger / smaller', 'Ctrl+scroll'],
      ['Drag to copy', 'Ctrl+drag'], ['Drag to move', 'Shift+drag']]))
      + group('Viewer', grid([['Previous / next', '← →'], ['Favorite', 'F'], ['Hide', 'H'], ['Trash', 'Delete'], ['Full screen', 'Enter'], ['Hide the full-screen bar', 'B'], ['Details', 'I'], ['Back', 'Esc'], ['Rename', 'F2']]))
      + group('Videos', grid([['Play / pause', 'Space'], [`Back / forward ${n} s`, '↓  ↑'], ['Also back / forward', 'J  L'], ['Volume down / up', '−  +'], ['Mute', 'M']]));
  },
  about() {
    return `<div class="card about"><img src="/static/logo.svg" alt=""><h2>PixelParfait</h2><div class="ver">Version ${esc(S.st.version || '1.0')}${S.st.build && S.st.build !== S.st.version ? ` · Build ${esc(S.st.build)}` : ''}</div>`
      + `<div class="by">by 009Yann · <span lang="ja">009ヤンン</span></div><p>A photo and video gallery for Windows and Linux.</p></div>`
      + group('Also by 009Yann', `<div class="srow also"><img class="appic" src="/static/nebulanest.png" alt=""><div class="tx"><b>NebulaNest</b><small>An atmospheric, CRT-infused virtual desktop sanctuary that blends Y2K anime aesthetics, an interactive companion, and original retro arcade games.</small></div></div>`)
      + `<div class="card sgroup credits"><h3>Credits</h3>`
      + srow('Idea, design and direction', '', '<b>009Yann · <span lang="ja">009ヤンン</span></b>')
      + srow('Code', 'Written with Claude, an AI assistant by Anthropic, under 009Yann\'s direction', '')
      + srow('Built with', 'Python, Chromium, Pillow and ffmpeg', '')
      + srow('Sounds', 'Made for PixelParfait', '')
      + srow('Icons', 'Drawn for PixelParfait, some based on Lucide (ISC License)', '')
      + srow('Font', 'Nunito by Vernon Adams and the Nunito Project Authors (SIL Open Font License)', '')
      + srow('License', 'Free and open source, under the MIT License (LICENSE.txt)', '') + '</div>';
  },
};

async function openSettings(sec) {
  await hiddenLeave();
  if (V.open) vClose(true, true);
  ++S.gen;
  if (sec) SET.sec = sec;
  Object.assign(S, { view: 'settings', fdata: null, items: [], total: 0 });
  clearSel();
  Object.assign(SET, { backup: '', changing: false, msg: '', hmsg: '' });
  await refreshState();
  renderSettings();
  $('#scroll').scrollTop = 0;
  tabSave(); renderTabs(); pushNav();
  loadStorage();
  if (SET.sec === 'mods' && typeof modsSettingsLoad === 'function') modsSettingsLoad();
  modsHook('modsNotify', 'view');
}
async function loadStorage() {
  try { SET.storage = await api('/api/storage'); if (S.view === 'settings' && (SET.sec === 'storage' || SET.sec === 'library')) renderSettings(); } catch (e) { /* closing */ }
}
function renderSettings() {
  if (S.view !== 'settings') return;
  const sc = $('#scroll'), keep = sc.scrollTop, focus = document.activeElement && document.activeElement.closest('#setBody') ? document.activeElement.id : null;
  $('#head').innerHTML = '<h1>Settings</h1>';
  const nav = SET_NAV.map(([k, i, l]) => `<button class="${k === SET.sec ? 'on' : ''}" data-sec="${k}" data-snd="switch" aria-current="${k === SET.sec ? 'page' : 'false'}">${ico(i, 17)}${l}</button>`).join('');
  $('#content').innerHTML = `<div class="set"><nav class="card setnav" aria-label="Settings sections">${nav}</nav><div class="setbody" id="setBody">${SECTIONS[SET.sec]()}</div></div>`;
  sc.scrollTop = keep;
  if (focus && $('#' + focus)) $('#' + focus).focus();
  updateSelBar();
  modsHook('renderNotice');
}

// ---- what each control does
function setSwitch(key, on, btn) {
  const s = S.st.settings;
  if (key === 'muted') { saveSettings({ muted: !on }); renderSide(); }
  else if (key.startsWith('snd:')) {
    const k = key.slice(4), off = new Set(s.sndOff || []);
    on ? off.delete(k) : off.add(k);
    saveSettings({ sndOff: [...off] });
  } else if (key === 'place') {
    const p = btn.dataset.path, off = new Set(s.rootsOff || []);
    on ? off.delete(p) : off.add(p);
    saveSettings({ rootsOff: [...off] }); afterPlaces();
  } else {
    saveSettings({ [key]: on });
    if (['reduceMotion', 'names'].includes(key)) applyLook();
    if (key === 'film') applyFilm(on);
    if (key === 'hiddenSide') renderSide();
    if (key === 'gpuVideo') toast('Close and reopen PixelParfait for this to take effect.');
  }
}
function setSeg(key, v) {
  if (key === 'theme') {
    if (v === 'system') { saveSettings({ followSystem: true }); setTheme(sysTheme()); }
    else { saveSettings({ followSystem: false }); setTheme(v); }
  } else if (key === 'videoEnd') saveSettings({ videoLoop: v === 'loop', videoNext: v === 'next' });
  else if (key === 'autolock') return api('/api/hidden/autolock', { seconds: +v }).then(hs => { S.st.hidden = hs; renderSettings(); }).catch(fail);
  else { saveSettings({ [key]: +v }); if (key === 'skipSec') applySkip(); }
  renderSettings();
}
function afterPlaces() {          // the engine looks through the folders again; show it happening
  renderSettings();
  setTimeout(async () => { await loadStorage(); pollScan(); }, 700);
}

const setContent = $('#content');
setContent.addEventListener('click', async e => {
  if (S.view !== 'settings') return;
  const t = e.target;
  const sec = t.closest('[data-sec]');
  if (sec) { SET.sec = sec.dataset.sec; Object.assign(SET, { backup: '', changing: false, msg: '' }); renderSettings(); $('#scroll').scrollTop = 0; if (SET.sec === 'storage' || SET.sec === 'library') loadStorage(); if (SET.sec === 'mods') modsSettingsLoad(); return; }
  const b = t.closest('[data-sw]');
  if (b) { const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); setSwitch(b.dataset.sw, on, b); return; }
  const sg = t.closest('.hseg[data-seg] button');
  if (sg) return void setSeg(sg.parentElement.dataset.seg, sg.dataset.v);
  const hear = t.closest('[data-hear]');
  if (hear) return void Snd.play(hear.dataset.hear, true);
  if (t.closest('#pvReset')) {
    await api('/api/pageviews/reset', {}); S.pv = {}; applyLook(); Snd.play('click');
    return toast('Every page is back to the default size and sort.');
  }
  const op = t.closest('[data-open]');
  if (op) return void api('/api/open', { path: op.dataset.open }).catch(fail);
  const ux = t.closest('[data-unextra]');
  if (ux) {
    const p = ux.dataset.unextra, s = S.st.settings;
    saveSettings({ rootsExtra: (s.rootsExtra || []).filter(x => x !== p), rootsOff: (s.rootsOff || []).filter(x => x !== p) });
    if (SET.storage) SET.storage.places = SET.storage.places.filter(x => x.path !== p);
    return afterPlaces();
  }
  const us = t.closest('[data-unskip]');
  if (us) { saveSettings({ skip: (S.st.settings.skip || []).filter(x => x !== us.dataset.unskip) }); return afterPlaces(); }
  const a = t.closest('[data-sact]');
  if (!a) return;
  try {
    switch (a.dataset.sact) {
      case 'addroot': {
        const p = await pickFolder('Add a folder to the Library');
        if (!p) return;
        const s = S.st.settings;
        saveSettings({ rootsExtra: [...new Set([...(s.rootsExtra || []), p])], rootsOff: (s.rootsOff || []).filter(x => x !== p), skip: (s.skip || []).filter(x => x !== p) });
        toast('Added. Looking through it now.');
        return afterPlaces();
      }
      case 'addskip': {
        const p = await pickFolder('Skip a folder');
        if (!p) return;
        saveSettings({ skip: [...new Set([...(S.st.settings.skip || []), p])] });
        toast('Skipped. Its photos leave the Library; favorites are kept.');
        return afterPlaces();
      }
      case 'scan': await api('/api/scan', {}); S.st.scan.scanning = true; S.st.scan.found = 0; renderSettings(); return pollScan();
      case 'gohidden': S.filter = 'hidden'; return setView('library');
      case 'change': SET.changing = true; SET.msg = ''; renderSettings(); return $('#setNew1').focus();
      case 'nochange': SET.changing = false; return renderSettings();
      case 'newbackup': { const r = await api('/api/hidden/newbackup', {}); SET.backup = r.backup; Snd.play('unlock'); return renderSettings(); }
      case 'copyb': try { await navigator.clipboard.writeText(SET.backup); toast('Backup code copied'); } catch (err) { toast('Select the code and press Ctrl+C'); } return;
      case 'doneb': SET.backup = ''; return renderSettings();
      case 'clear': SET.storage = await api('/api/storage/clear', {}); toast('Previews cleared. They come back as you browse.'); return renderSettings();
    }
  } catch (err) { fail(err); }
});
setContent.addEventListener('input', e => {
  if (S.view !== 'settings') return;
  const r = e.target.closest('[data-range]');
  if (!r) return;
  const k = r.dataset.range, v = +r.value;
  saveSettings({ [k]: v });
  if (k === 'tile') applyLook();
  if (k === 'volume') { const side = $('#vol'); if (side) side.value = v; }
  if (k === 'videoVolume' && typeof applyVol === 'function') applyVol();
});
setContent.addEventListener('change', e => { if (S.view === 'settings' && e.target.dataset.range === 'volume') Snd.play('click'); });
setContent.addEventListener('submit', async e => {
  if (S.view !== 'settings') return;
  e.preventDefault();
  try {
    if (e.target.id === 'setUnlock') {
      const r = await api('/api/hidden/unlock', { code: $('#setCode').value });
      if (r.ok) { Snd.play('unlock'); SET.hmsg = ''; await refreshState(); return renderSettings(); }
      SET.hmsg = r.wait ? `Too many wrong tries. Try again in ${fmtDur(r.wait)}.` : `Wrong code.${r.left ? ` ${r.left} ${r.left === 1 ? 'try' : 'tries'} left before a short wait.` : ''}`;
      await refreshState(); renderSettings();
      if (r.wait) setTimeout(() => { SET.hmsg = ''; refreshState().then(renderSettings); }, r.wait * 1000 + 300);
      const c = $('#setCode'); if (c && !c.disabled) c.focus();
    } else if (e.target.id === 'setChange') {
      const a = $('#setNew1').value, b = $('#setNew2').value;
      if (!/^[0-9]{4,6}$/.test(a)) { SET.msg = 'Use 4 to 6 digits.'; return renderSettings(); }
      if (a !== b) { SET.msg = "The two codes didn't match."; return renderSettings(); }
      await api('/api/hidden/change', { code: a });
      Object.assign(SET, { changing: false, msg: '' }); Snd.play('unlock'); toast('Code changed');
      renderSettings();
    }
  } catch (err) { fail(err); }
});

// ---- choosing a folder (Add a folder, Skip a folder)
function pickFolder(title) {
  return new Promise(resolve => {
    const m = document.createElement('div');
    m.id = 'pickModal'; m.className = 'pickwrap';
    m.innerHTML = `<div class="card picker" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2>`
      + `<div class="proots"></div><div class="ppath"></div><div class="plist" tabindex="-1"></div>`
      + `<div class="row"><button class="btn" data-pk="cancel">Cancel</button><button class="btn primary" data-pk="ok">${ico('check')}Choose this folder</button></div></div>`;
    document.body.appendChild(m);
    let cur = null;
    const done = v => { m.remove(); document.removeEventListener('keydown', key, true); resolve(v); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); } };
    document.addEventListener('keydown', key, true);
    $('.proots', m).innerHTML = S.st.roots.map(r => `<button class="btn lite" data-go="${esc(r.path)}">${ico(r.path === S.st.home ? 'grid' : 'folder')}${esc(r.name)}</button>`).join('');
    const go = async path => {
      try {
        const d = await api('/api/folder?path=' + enc(path));
        cur = d.path;
        $('.ppath', m).innerHTML = (d.parent ? `<button class="btn lite" data-go="${esc(d.parent)}">${ico('left')}Up</button>` : '') + `<span>${esc(d.path)}</span>`;
        $('.plist', m).innerHTML = d.dirs.length ? d.dirs.map(x => `<button class="prow" data-go="${esc(x.path)}">${ico('folder', 18)}<span>${esc(x.name)}</span>${ico('right', 14)}</button>`).join('') : '<div class="pempty">No folders inside. You can still choose this one.</div>';
        $('.plist', m).scrollTop = 0;
      } catch (e) { fail(e); }
    };
    m.addEventListener('click', e => {
      const g = e.target.closest('[data-go]');
      if (g) return void go(g.dataset.go);
      const k = e.target.closest('[data-pk]');
      if (k) done(k.dataset.pk === 'ok' ? cur : null);
      else if (e.target === m) done(null);
    });
    go(S.st.home);
  });
}
