/* Tags (Nov 23 2026). A photo or video can have any number of tags; albums still exist beside them.
   Sidebar: TAGS > All tags opens the Tags page (like All albums). Opening a tag shows everything with
   it; "+ or…" in the header adds another tag, and then everything with ANY of them shows (Ctrl+click
   on the Tags page picks several at once). Hidden items never show. Thumbnails show the first tag's
   name (+ how many more). Tag with the Tag button on the selection bar, T, or Details' "+ Add tag". */
const TAG_COLORS = [['#ffa43a', 'Orange'], ['#3fb8f0', 'Sky blue'], ['#f0679a', 'Pink'], ['#5cc85a', 'Green'], ['#a98be0', 'Purple'],
  ['#f2c94c', 'Yellow'], ['#2ec4b6', 'Teal'], ['#ef5b5b', 'Red'], ['#8f9bc4', 'Slate'], ['#c08457', 'Brown']];
const TSORTS = { name: 'Name A to Z', namez: 'Name Z to A', most: 'Most items', used: 'Recently used' };
const TG = { pick: new Set() };                       // tags Ctrl+clicked on the Tags page
const tagById = id => (S.st.tags || []).find(t => t.id === id);
const tagIds = f => String(f || '').startsWith('tags:') ? f.slice(5).split(',').map(Number).filter(Boolean) : [];
const tagSort = () => TSORTS[S.st.settings.tagSort] ? S.st.settings.tagSort : 'name';
const tagColor = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#8f9bc4';
const tagDot = (c, s = 10) => `<i class="tdot" style="background:${tagColor(c)};width:${s}px;height:${s}px"></i>`;
const tagByName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
function tagTitle(f) {
  const names = tagIds(f).map(id => (tagById(id) || {}).name).filter(Boolean);
  return names.length ? names.join(' or ') : 'Tag';
}

/* ---------------------------------------------------------------- tiles */
function tagPill(it) {
  const list = (it.t || []).map(tagById).filter(Boolean);
  if (!list.length) return '';
  const more = list.length - 1;
  return `<span class="tpill" title="${esc(list.map(t => t.name).join(', '))}">${tagDot(list[0].color, 9)}<b>${esc(list[0].name)}</b>${more ? `<span>+${more}</span>` : ''}</span>`;
}
function tagRepaint() {                               // after tags change: every tile's pill again
  S.tiles.forEach((tile, i) => {
    const it = S.items[i];
    if (!it) return;
    const old = $('.tpill', tile);
    if (old) old.remove();
    const h = tagPill(it);
    if (h) $('.ck', tile).insertAdjacentHTML('beforebegin', h);
  });
}

/* ------------------------------------------------------------ Tags page */
function renderTags(keepScroll) {
  const sc = $('#scroll'), top = sc.scrollTop, content = $('#content');
  S.tiles = []; S.shown = 0; S.lastGroup = null; S.grid = null;
  const by = { name: tagByName, namez: (a, b) => tagByName(b, a), most: (a, b) => b.count - a.count || tagByName(a, b),
    used: (a, b) => b.used - a.used || tagByName(a, b) }[tagSort()];
  const q = (S.q || '').toLowerCase().replace(/^#/, '');
  const all = S.st.tags || [], list = all.filter(t => !q || t.name.toLowerCase().includes(q)).sort(by);
  for (const id of [...TG.pick]) if (!tagById(id)) TG.pick.delete(id);
  const cover = t => {
    const c = t.covers || [];
    if (c.length >= 4) return `<span class="col">${c.map(p => `<img alt="" loading="lazy" src="${thumbUrl({ p, m: 0 }, 240)}">`).join('')}</span>`;
    if (c.length) return `<span class="col one"><img alt="" loading="lazy" src="${thumbUrl({ p: c[0], m: 0 }, 360)}"></span>`;
    return `<span class="col none" style="color:${tagColor(t.color)}">${ico('tag', 44)}</span>`;
  };
  const cards = list.map(t => `<button class="acard tcard${TG.pick.has(t.id) ? ' pick' : ''}" data-tagid="${t.id}" data-snd="switch" title="${esc(t.name)}" aria-pressed="${TG.pick.has(t.id)}">`
    + `${cover(t)}<span class="nm">${tagDot(t.color, 11)}${esc(t.name)}</span><span class="ct">${t.count.toLocaleString()} item${t.count === 1 ? '' : 's'}</span>`
    + `<span class="tpk">${ico('check', 14, 'stroke-width="3"')}</span></button>`).join('');
  const newCard = q ? '' : `<button class="acard newc" id="tagNewCard"><span class="plus">${ico('plus', 30)}</span><b>New tag</b></button>`;
  let note = '';
  if (q && !list.length) note = `<div class="empty">No tag is called "${esc(S.q)}".</div>`;
  else if (!all.length) note = '<div class="empty">No tags yet. Select photos or videos and choose Tag (or press T).</div>';
  else note = '<div class="tnote">Click a tag to see everything with it. Ctrl+click to pick several, then Show together.</div>';
  content.innerHTML = note + `<div class="group"><div class="algrid">${newCard}${cards}</div></div>`;
  sc.scrollTop = keepScroll ? top : 0;
  updateSelBar();
}
function tagsHead() {                                 // the Tags page's header buttons
  const n = TG.pick.size;
  return `<button class="btn" id="tagSortBtn">${TSORTS[tagSort()]}</button><label for="size">Size</label><input id="size" type="range" min="110" max="320" value="${pageSize()}">`
    + (n ? `<button class="btn" id="tagPickClear">Clear</button><button class="btn primary" id="tagShowBtn">${ico('tag')}Show ${n} together</button>`
      : `<button class="btn primary" id="tagNewBtn">${ico('plus')}New tag</button>`);
}
function tagViewHead() {                              // inside one or more tags: Tags › summer × or beach × + or…
  const ids = tagIds(S.filter).filter(tagById);
  return `<button class="btn" id="upTags" aria-label="All tags" title="All tags" data-snd="switch">${ico('left')}</button><div class="crumbs">`
    + `<button class="crumb" data-filter="tags" data-snd="switch">Tags</button><span class="sepi">${ico('right', 14)}</span></div><span class="tchips hchips">`
    + ids.map((id, i) => { const t = tagById(id); return `${i ? '<span class="tor">or</span>' : ''}<span class="tchip">${tagDot(t.color)}<button class="tn" data-tagonly="${id}" title="Show only ${esc(t.name)}">${esc(t.name)}</button>`
      + (ids.length > 1 ? `<button class="tx" data-tagdrop="${id}" aria-label="Take ${esc(t.name)} out" title="Take it out">${ico('x', 11, 'stroke-width="3"')}</button>` : '') + '</span>'; }).join('')
    + `<button class="tchip add" id="tagOr" title="Also show photos and videos with another tag">${ico('plus', 12, 'stroke-width="3"')}or…</button></span>`;
}
function tagOpen(ids) {
  TG.pick.clear();
  S.filter = 'tags:' + [...new Set(ids)].join(',');
  if (V.open) vClose(true, true);
  return setView('library');
}
function tagMenu(id, x, y, withOpen) {
  const t = tagById(id);
  if (!t) return;
  showMenu(x, y, [
    ...(withOpen ? [{ label: 'Open', icon: 'open', act: () => tagOpen([id]) }] : []),
    { label: 'Open in new tab', icon: 'plus', act: () => tabOpen({ view: 'library', filter: 'tags:' + id }, false) },
    '-',
    { label: 'Rename tag', icon: 'edit', act: async () => {
      const n = await ask('Rename tag', t.name, 'Rename');
      if (!n) return;
      await api('/api/tag/rename', { id, name: n }); await tagsChanged();
    } },
    { label: 'Change color', html: tagDot(t.color, 13), act: () => tagColorMenu(id, x, y) },
    '-',
    { label: 'Delete tag (photos stay)', icon: 'trash', danger: true, act: () => tagDelete(id) },
  ]);
}
function tagColorMenu(id, x, y) {
  const t = tagById(id);
  if (!t) return;
  const set = async c => { await api('/api/tag/color', { id, color: c }); await tagsChanged(); };
  showMenu(x, y, [{ cap: `COLOUR OF "${t.name.toUpperCase()}"` },
    ...TAG_COLORS.map(([c, name]) => ({ label: name + (c === t.color ? '  ✓' : ''), html: tagDot(c, 13), act: () => set(c) })),
    '-',
    { label: 'Any colour…', icon: 'sliders', act: () => {
      const inp = document.createElement('input');
      inp.type = 'color'; inp.value = tagColor(t.color);
      inp.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:1px;height:1px;opacity:0`;
      document.body.append(inp);
      inp.onchange = () => { set(inp.value).catch(fail); inp.remove(); };
      inp.onblur = () => setTimeout(() => inp.remove(), 500);
      inp.click();
    } }]);
}
async function tagDelete(id) {
  const t = tagById(id);
  if (!t) return;
  await api('/api/tag/delete', { id });
  const without = f => { if (!String(f).startsWith('tags:')) return f; const ids = tagIds(f).filter(x => x !== id); return ids.length ? 'tags:' + ids.join(',') : 'tags'; };
  S.filter = without(S.filter);
  for (const tab of Tabs.list) if (tab.id !== Tabs.active) tab.filter = without(tab.filter);
  for (const it of S.items) if (it.t) it.t = it.t.filter(x => x !== id);
  TG.pick.delete(id);
  await tagsChanged(true);
  toast(`Tag "${t.name}" deleted. The photos and videos themselves were not touched.`);
}
// After a tag was made, renamed, recoloured or deleted: the sidebar, the page, the pills, tabs, Details.
async function tagsChanged(reload) {
  await refreshState();
  if (S.view === 'library' && S.filter === 'tags') { renderHead(); renderTags(true); }
  else if (reload && S.view === 'library' && S.filter.startsWith('tags:')) await loadLibrary(true);
  else { if (S.view === 'library' && S.filter.startsWith('tags:')) renderHead(); tagRepaint(); }
  renderTabs();
  if (V.open) vDetails();
}
async function tagNew(paths = []) {
  const n = await ask('Name the new tag', '', 'Create');
  if (!n) return;
  const r = await api('/api/tag/create', { name: n, paths });
  for (const it of S.items) if (paths.includes(it.p)) it.t = [...(it.t || []), r.id];
  await tagsChanged();
  toast(paths.length ? `Tagged "${n}"` : `Tag "${n}" created`);
  return r.id;
}

/* ------------------------------------------------------- the Tag picker */
// ✓ = on every selected item, – = on some. Clicking a tag puts it on all of them, or takes it off
// all of them when every one has it. The picker stays open, so several tags can be set in a row.
async function pickTag(paths, anchor, x, y) {
  if (!paths.length) return;
  const have = (await api('/api/tag/of', { paths })).tags;
  for (const p of paths) have[p] = have[p] || [];
  const m = $('#menu');
  m.innerHTML = `<input class="apin" type="search" placeholder="Find or make a tag…" aria-label="Find or make a tag" autocomplete="off"><div class="aplist" role="menu"></div>`;
  m.classList.add('apick', 'tpick');
  const inp = $('.apin', m), list = $('.aplist', m);
  let shown = [];
  const onAll = t => paths.every(p => have[p].includes(t.id)), onSome = t => !onAll(t) && paths.some(p => have[p].includes(t.id));
  const row = (t, i) => `<button class="mi ar" role="menuitemcheckbox" aria-checked="${onAll(t) ? 'true' : onSome(t) ? 'mixed' : 'false'}" data-i="${i}">${tagDot(t.color, 12)}<span>${esc(t.name)}</span><small>${t.count}</small>`
    + `<b class="mk">${onAll(t) ? '✓' : onSome(t) ? '–' : ''}</b></button>`;
  const draw = () => {
    const q = inp.value.trim().toLowerCase().replace(/^#/, ''), tags = (S.st.tags || []).slice().sort(tagByName);
    let h = '';
    if (q) {
      shown = tags.filter(t => t.name.toLowerCase().includes(q));
      h = shown.length ? '<div class="mcap">MATCHES</div>' + shown.map(row).join('') : '';
      if (!tags.some(t => t.name.toLowerCase() === q)) h += `<hr><button class="mi" data-new="1">${ico('plus')}<span>New tag "${esc(inp.value.trim().replace(/^#/, ''))}"</span><span class="kb">Enter</span></button>`;
    } else {
      const all = tags.filter(onAll), some = tags.filter(onSome), rest = tags.filter(t => !onAll(t) && !onSome(t));
      shown = [...all, ...some, ...rest];
      const n = paths.length, cap = (c, arr, off) => arr.length ? `<div class="mcap">${c}</div>` + arr.map((t, i) => row(t, i + off)).join('') : '';
      h = cap(n === 1 ? 'ON THIS ONE' : `ON ALL ${n}`, all, 0) + cap('ON SOME', some, all.length) + cap(all.length || some.length ? 'ALL TAGS' : 'TAGS', rest, all.length + some.length);
      if (!tags.length) h = '<div class="apnone">No tags yet. Type a name and press Enter.</div>';
      h += `<hr><button class="mi" data-new="1">${ico('plus')}<span>New tag…</span></button>`;
    }
    list.innerHTML = h;
  };
  const after = async () => {
    for (const it of S.items) if (have[it.p]) it.t = have[it.p].slice();
    if (V.open && cur() && have[cur().p]) cur().t = have[cur().p].slice();
    await refreshState(); tagRepaint(); if (V.open) vDetails();
    if (S.view === 'library' && S.filter.startsWith('tags:')) renderHead();
    if (!m.hidden) { const keep = list.scrollTop; draw(); list.scrollTop = keep; }
  };
  const toggle = async t => {
    const off = onAll(t);
    await api(off ? '/api/tag/remove' : '/api/tag/add', { id: t.id, paths });
    for (const p of paths) have[p] = off ? have[p].filter(x => x !== t.id) : have[p].includes(t.id) ? have[p] : [...have[p], t.id];
    Snd.play('click');
    toast(off ? `Took "${t.name}" off` : `Tagged "${t.name}"`);
    await after();
  };
  const make = async name => {
    const r = await api('/api/tag/create', { name, paths });
    for (const p of paths) have[p] = [...have[p], r.id];
    inp.value = ''; Snd.play('favorite'); toast(`Tagged "${name}"`);
    await after(); inp.focus();
  };
  draw();
  m.hidden = false;
  if (anchor) { const r = anchor.getBoundingClientRect(); x = r.left; y = r.top - 8 - m.offsetHeight; if (y < 8) y = r.bottom + 8; }
  if (x == null) { x = innerWidth / 2 - m.offsetWidth / 2; y = innerHeight / 3 - 60; }
  m.style.left = clamp(x, 8, innerWidth - m.offsetWidth - 8) + 'px';
  m.style.top = clamp(y, 8, innerHeight - m.offsetHeight - 8) + 'px';
  inp.focus();
  inp.oninput = draw;
  inp.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const q = inp.value.trim().replace(/^#/, '');
      if (!q) return;
      const exact = (S.st.tags || []).find(t => t.name.toLowerCase() === q.toLowerCase());
      if (exact || shown.length) { toggle(exact || shown[0]).then(() => { inp.value = ''; draw(); }).catch(fail); }
      else make(q).catch(fail);
    }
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
    if (b.dataset.new) {
      const q = inp.value.trim().replace(/^#/, '');
      if (q) return void make(q).catch(fail);
      closeMenu(); return void tagNew(paths).catch(fail);
    }
    const t = shown[+b.dataset.i];
    if (t) toggle(t).catch(fail);
  };
}
// "+ or…" in a tag's header: pick another tag to show alongside.
function pickOrTag(anchor) {
  const ids = tagIds(S.filter), rest = (S.st.tags || []).filter(t => !ids.includes(t.id)).sort(tagByName);
  const r = anchor.getBoundingClientRect();
  if (!rest.length) return toast('There are no other tags yet.');
  showMenu(r.left, r.bottom + 6, [{ cap: 'ALSO SHOW' }, ...rest.map(t => ({ label: `${t.name}  (${t.count})`, html: tagDot(t.color, 12), act: () => tagOpen([...ids, t.id]) }))]);
}
function tagsTileKey() {                              // T on the grid or in the viewer
  if (V.open) { const it = cur(); if (it && !inHidden()) pickTag([it.p], V.details ? $('#vTagAdd') : null).catch(fail); return; }
  const items = selItems();
  if (!items.length || inHidden() || (S.view === 'library' && S.filter === 'trash')) return;
  pickTag(items.map(i => i.p), $('#selbar [data-act=tag]')).catch(fail);
}

/* -------------------------------------------------- clicks on tag things */
document.addEventListener('click', e => {
  const b = e.target.closest('#content .tcard, #tagNewCard, #head #upTags, #head [data-tagonly], #head [data-tagdrop], #head #tagOr, #head #tagNewBtn, #head #tagShowBtn, #head #tagPickClear, #head #tagSortBtn, #vDetails [data-tagopen], #vDetails [data-tagx], #vDetails #vTagAdd');
  if (!b) return;
  e.stopPropagation();
  if (b.id === 'tagNewCard' || b.id === 'tagNewBtn') return void tagNew([]).catch(fail);
  if (b.id === 'upTags') { S.filter = 'tags'; return void loadLibrary().catch(fail); }
  if (b.id === 'tagOr') return pickOrTag(b);
  if (b.id === 'tagShowBtn') return void tagOpen([...TG.pick]).catch(fail);
  if (b.id === 'tagPickClear') { TG.pick.clear(); renderHead(); return renderTags(true); }
  if (b.id === 'tagSortBtn') {
    const r = b.getBoundingClientRect();
    return showMenu(r.left, r.bottom + 6, Object.entries(TSORTS).map(([k, label]) => ({ label, icon: k === tagSort() ? 'check' : 'right',
      act: () => { saveSettings({ tagSort: k }); renderHead(); renderTags(); } })));
  }
  if (b.dataset.tagonly) return void tagOpen([+b.dataset.tagonly]).catch(fail);
  if (b.dataset.tagdrop) return void tagOpen(tagIds(S.filter).filter(x => x !== +b.dataset.tagdrop)).catch(fail);
  if (b.dataset.tagopen) return void tagOpen([+b.dataset.tagopen]).catch(fail);
  if (b.dataset.tagx) {
    const it = cur(), id = +b.dataset.tagx;
    return void api('/api/tag/remove', { id, paths: [it.p] }).then(async () => {
      it.t = (it.t || []).filter(x => x !== id);
      const t = tagById(id); toast(`Took "${t ? t.name : 'the tag'}" off`);
      await refreshState(); tagRepaint(); vDetails();
    }).catch(fail);
  }
  if (b.id === 'vTagAdd') return void pickTag([cur().p], b).catch(fail);
  if (b.classList.contains('tcard')) {
    const id = +b.dataset.tagid;
    if (e.ctrlKey || e.metaKey) {
      TG.pick.has(id) ? TG.pick.delete(id) : TG.pick.add(id);
      b.classList.toggle('pick', TG.pick.has(id)); b.setAttribute('aria-pressed', TG.pick.has(id));
      return renderHead();
    }
    return void tagOpen([id]).catch(fail);
  }
}, true);
document.addEventListener('contextmenu', e => {
  const c = e.target.closest('#content .tcard, #head [data-tagonly], #vDetails [data-tagopen]');
  if (!c) return;
  e.preventDefault(); e.stopPropagation();
  tagMenu(+(c.dataset.tagid || c.dataset.tagonly || c.dataset.tagopen), e.clientX, e.clientY, !c.dataset.tagonly);
}, true);
