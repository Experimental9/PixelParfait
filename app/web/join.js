/* PixelParfait: Make a video (joining clips into one new video).
 *
 * Opened from the selection bar ("Make a video", with videos selected) or from the play bar ("Join").
 * Each clip keeps its own trim and speed; between clips there is a cut or a fade. Saving makes a new
 * file next to the first clip; the originals never change. The engine (joiner.py) does the work in the
 * background, with a progress card and Cancel, so you can keep browsing meanwhile.
 */
'use strict';

const JN = { clips: [], sel: 0, fade: false, sound: true, open: false, poll: 0, drag: null };
const JSPEEDS = [0.5, 1, 1.5, 2];
const JMAX = 100;
const jLen = c => Math.max(0, (c.end - c.start) / c.speed);
// Where each clip sits on the new video's timeline. A fade overlaps the end of one clip with the start
// of the next, so each clip starts its fade's length before the previous one ends.
function jPlan() {
  const segs = JN.clips.map(jLen);
  const fds = segs.map((sg, i) => JN.fade && i < segs.length - 1 ? Math.min(0.5, sg / 2, segs[i + 1] / 2) : 0);
  const starts = []; let t = 0;
  segs.forEach((sg, i) => { starts.push(t); t += sg - fds[i]; });
  return { segs, fds, starts, total: Math.max(0, t) };
}
const jTotal = () => jPlan().total;

async function joinOpen(items) {
  if (!S.st.caps.ffmpeg) return toast('Making a video needs ffmpeg. Run the installer to add it.', true);
  const vids = items.filter(it => it.k === 'video');
  if (!vids.length) return toast('Choose at least one video.', true);
  if (vids.length < items.length) toast('Photos were left out: only videos can be joined.');
  if (V.open) { vVid.pause(); }
  Object.assign(JN, { clips: [], sel: 0, fade: !!S.st.settings.joinFade, sound: S.st.settings.joinSound !== false, open: true });
  joinBuild();
  await joinAdd(vids.slice(0, JMAX));
  if (vids.length > JMAX) toast(`A video can be made from up to ${JMAX} clips; the first ${JMAX} were added.`, true);
}

async function joinAdd(items) {
  const room = JMAX - JN.clips.length;
  if (room <= 0) return toast(`A video can be made from up to ${JMAX} clips.`, true);
  const add = items.slice(0, room).map(it => ({ p: it.p, n: it.n, m: it.m, d: it.d || 0, start: 0, end: it.d || 0, speed: 1 }));
  JN.clips.push(...add);
  if (JN.clips.length === add.length) JN.sel = 0;
  joinRender();
  // lengths come from the engine (the library may not know them yet)
  await Promise.all(add.map(async c => {
    try {
      const d = await api('/api/details?p=' + enc(c.p));
      if (d.duration) { const whole = !c.end || c.end >= c.d; c.d = d.duration; if (whole) c.end = d.duration; }
    } catch (e) { /* shown as unknown length */ }
  }));
  joinRender(); jEdited();
}

function joinBuild() {
  $('#joinEd')?.remove();
  const ed = document.createElement('div');
  ed.id = 'joinEd'; ed.className = 'joined';
  ed.setAttribute('role', 'dialog'); ed.setAttribute('aria-modal', 'true'); ed.setAttribute('aria-labelledby', 'jTitle');
  ed.innerHTML = `<div class="card jpanel">
    <div class="jhead"><h2 id="jTitle">Make a video</h2><span class="jinfo" id="jInfo"></span><span class="grow"></span>
      <button class="btn" data-j="cancel">Cancel</button><button class="btn good" data-j="save">${ico('film')}Save as new video</button></div>
    <div class="jstage"><video id="jVidA" playsinline preload="auto"></video><video id="jVidB" playsinline preload="auto"></video></div>
    <div class="jline"><button class="round jplay" data-j="play" aria-label="Play the new video">${ico('play')}</button><span class="jtime" id="jTime">0:00 / 0:00</span>
      <div class="jbar" id="jLine" role="slider" tabindex="0" aria-label="Position in the new video"><div class="jsegs" id="jSegs"></div><b class="jph" id="jHead"></b></div></div>
    <div class="jtrim"><b id="jKeep"></b><div class="trimbar" id="jBar"><div class="frames" id="jFrames"></div><i class="dim l" id="jDimL"></i><i class="dim r" id="jDimR"></i>
      <div class="trimsel" id="jSel"><b class="th a" data-jth="a" role="slider" tabindex="0" aria-label="Start of the part to keep"></b><b class="th b" data-jth="b" role="slider" tabindex="0" aria-label="End of the part to keep"></b></div></div>
      <button class="btn lite" data-j="whole">Use the whole clip</button></div>
    <div class="jclips" id="jClips" aria-label="Clips, in order"></div>
    <div class="jopts">
      <span class="lab">Speed of this clip</span><div class="hseg" id="jSpeed" role="radiogroup" aria-label="Speed of this clip">${JSPEEDS.map(v => `<button role="radio" data-js="${v}">${v}×</button>`).join('')}</div>
      <span class="grow"></span>
      <span class="lab">Between clips</span><div class="hseg" id="jFade" role="radiogroup" aria-label="Between clips"><button role="radio" data-jf="0">Cut</button><button role="radio" data-jf="1">Fade</button></div>
      <button class="sw" id="jSound" role="switch" aria-label="Keep the sound"></button><span class="lab">Keep the sound</span>
    </div></div>`;
  document.body.append(ed);
  ed.addEventListener('click', joinClick);
  ed.addEventListener('pointerdown', joinPointer);
  ed.addEventListener('keydown', joinKeys);
  JP.vids = [$('#jVidA'), $('#jVidB')];
  JP.vids.forEach(v => v.addEventListener('error', () => { if (JP.playing) jPause(); }));
  Object.assign(JP, { act: 0, i: 0, t: 0, playing: false });
  document.body.classList.add('joining');
}

function joinClose() {
  jPause(); cancelAnimationFrame(JP.raf);
  JP.vids.forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); }); JP.vids = [];
  $('#joinEd')?.remove(); $('#jPick')?.remove();
  JN.open = false; document.body.classList.remove('joining');
}

function joinRender() {
  if (!JN.open) return;
  const n = JN.clips.length, c = JN.clips[JN.sel];
  $('#jInfo').textContent = `${n} clip${n === 1 ? '' : 's'} · new length ${fmtDur(jTotal())}`;
  $('#jClips').innerHTML = JN.clips.map((k, i) => `<div class="jclip${i === JN.sel ? ' on' : ''}" data-ci="${i}" tabindex="0" role="button" aria-label="Clip ${i + 1}: ${esc(k.n)}">
      <img alt="" src="${thumbUrl(k, 240)}" draggable="false"><span class="jsp">${k.speed}×</span>
      <button class="jx" data-jx="${i}" aria-label="Remove ${esc(k.n)}">${ico('x')}</button>
      ${i === JN.sel && n > 1 ? `<span class="jmv"><button data-jm="-1" aria-label="Move left"${i ? '' : ' disabled'}>‹</button><button data-jm="1" aria-label="Move right"${i < n - 1 ? '' : ' disabled'}>›</button></span>` : ''}
      <div class="jt"><span class="jn">${esc(k.n)}</span><span>${k.end ? fmtDur(jLen(k)) : '…'}</span></div></div>`
    + (i < n - 1 ? `<span class="jjoin" aria-hidden="true">${JN.fade ? '⟿' : '+'}</span>` : '')).join('')
    + (n < JMAX ? `<button class="jadd" data-j="add">${ico('plus')}<span>Add videos</span></button>` : '');
  $$('#jSpeed [data-js]').forEach(b => { const on = c && +b.dataset.js === c.speed; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  $$('#jFade [data-jf]').forEach(b => { const on = (b.dataset.jf === '1') === JN.fade; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  $('#jSound').classList.toggle('on', JN.sound); $('#jSound').setAttribute('aria-checked', JN.sound);
  $('[data-j=save]').disabled = !n || JN.clips.some(k => !k.end);
  joinTrimUI(); jLineUI();
}

function joinTrimUI() {
  const c = JN.clips[JN.sel], bar = $('#jBar');
  if (!c || !c.d) { $('#jKeep').textContent = c ? 'Reading the clip…' : 'No clips'; bar.style.visibility = 'hidden'; return; }
  const which = `Clip ${JN.sel + 1} of ${JN.clips.length}: `;
  bar.style.visibility = '';
  const a = c.start / c.d * 100, b = (1 - c.end / c.d) * 100;
  $('#jSel').style.left = a + '%'; $('#jSel').style.right = b + '%';
  $('#jDimL').style.width = a + '%'; $('#jDimR').style.width = b + '%';
  $('#jKeep').textContent = which + (c.start < 0.05 && c.end > c.d - 0.05 ? `whole, ${fmtDur(c.d)}` : `keep ${fmtDur(c.start)} to ${fmtDur(c.end)}`);
  const key = c.p + '|' + c.m;
  if (bar.dataset.key !== key) {
    bar.dataset.key = key;
    $('#jFrames').innerHTML = Array.from({ length: 8 }, (_, k) => `<img alt="" draggable="false" src="/thumb?t=${T}&s=96&v=${Math.round(c.m)}&at=${(Math.max(0.1, c.d - 0.6) * (k + 0.5) / 8).toFixed(2)}&p=${enc(c.p)}">`).join('');
  }
}

/* ---- the player: plays the whole new video, clip after clip, on two video players that take turns
 * (the next clip waits ready on the hidden one, so there is no gap; a fade blends the two). */
const JP = { vids: [], act: 0, i: 0, t: 0, playing: false, raf: 0, drag: false };
const jVol = () => S.st.settings.videoMuted ? 0 : (S.st.settings.videoVolume ?? 100) / 100;
function jLoad(el, i, local) {            // clip i on this player, `local` seconds into its kept part
  const c = JN.clips[i]; if (!c) return;
  el.dataset.ci = i;
  const at = c.start + Math.max(0, local) * c.speed;
  const go = () => { el.currentTime = Math.min(at, c.end - 0.01); el.playbackRate = c.speed; };
  if (el.dataset.p !== c.p) { el.dataset.p = c.p; el.src = fileUrl(c); el.addEventListener('loadedmetadata', go, { once: true }); }
  else if (el.readyState >= 1) go(); else el.addEventListener('loadedmetadata', go, { once: true });
  el.playbackRate = c.speed; el.muted = !JN.sound;
}
function jSeek(t, follow = true) {        // jump to t seconds into the new video
  const pl = jPlan(); if (!JN.clips.length || !JP.vids.length) return;
  t = clamp(t, 0, pl.total);
  let i = 0; while (i < pl.starts.length - 1 && pl.starts[i + 1] <= t) i++;
  const a = JP.vids[JP.act], b = JP.vids[1 - JP.act];
  b.pause(); a.pause();
  JP.i = i; JP.t = t;
  jLoad(a, i, t - pl.starts[i]);
  a.style.opacity = 1; b.style.opacity = 0; a.style.zIndex = 1; b.style.zIndex = 2;
  a.volume = jVol(); b.volume = 0;
  if (i + 1 < JN.clips.length) jLoad(b, i + 1, 0);
  if (follow && JN.sel !== i) { JN.sel = i; joinRender(); jScrollSel(); }
  jLineUI();
  if (JP.playing) a.play().catch(() => {});
}
function jPlay() {
  if (!JN.clips.length) return;
  const pl = jPlan();
  if (JP.t >= pl.total - 0.05) jSeek(0);
  JP.playing = true; JP.vids[JP.act].play().catch(() => {});
  $('.jplay').innerHTML = ico('pause'); $('.jplay').setAttribute('aria-label', 'Pause');
  cancelAnimationFrame(JP.raf); JP.raf = requestAnimationFrame(jTick);
}
function jPause() {
  JP.playing = false; JP.vids.forEach(v => v.pause());
  const b = $('.jplay'); if (b) { b.innerHTML = ico('play'); b.setAttribute('aria-label', 'Play the new video'); }
}
function jTick() {
  if (!JP.playing || !JN.open) return;
  const pl = jPlan(), i = JP.i, c = JN.clips[i], a = JP.vids[JP.act], b = JP.vids[1 - JP.act];
  if (!c) return jPause();
  const t = pl.starts[i] + (a.currentTime - c.start) / c.speed;
  JP.t = clamp(t, pl.starts[i], pl.total);
  const end = pl.starts[i] + pl.segs[i], next = i + 1 < JN.clips.length ? pl.starts[i + 1] : Infinity;
  if (t >= next - 0.03 && b.paused && +b.dataset.ci === i + 1) b.play().catch(() => {});      // the next clip begins
  if (t >= next && pl.fds[i] > 0) {                                                             // fading into it
    const k = clamp((t - next) / pl.fds[i], 0, 1);
    b.style.opacity = k; a.volume = jVol() * (1 - k); b.volume = jVol() * k;
  }
  if (t >= end - 0.03 || a.ended) {                                                             // this clip is over
    a.pause();
    if (i + 1 >= JN.clips.length) { JP.t = pl.total; jPause(); jLineUI(); return; }
    if (b.paused) b.play().catch(() => {});
    JP.act = 1 - JP.act; JP.i = i + 1;
    b.style.opacity = 1; b.style.zIndex = 1; b.volume = jVol(); a.style.opacity = 0; a.style.zIndex = 2;
    if (i + 2 < JN.clips.length) jLoad(a, i + 2, 0);
    JN.sel = i + 1; joinRender(); jScrollSel();
  }
  jLineUI();
  JP.raf = requestAnimationFrame(jTick);
}
function jLineUI() {
  if (!$('#jSegs')) return;
  const pl = jPlan(), tot = pl.total || 1;
  const key = JN.clips.map(c => c.p + c.start + c.end + c.speed).join('|') + JN.fade + JN.sel;
  if ($('#jSegs').dataset.key !== key) {
    $('#jSegs').dataset.key = key;
    $('#jSegs').innerHTML = JN.clips.map((c, i) => `<i class="jseg${i === JN.sel ? ' on' : ''}" style="left:${pl.starts[i] / tot * 100}%;width:${pl.segs[i] / tot * 100}%"><span>${i + 1}</span></i>`).join('');
  }
  $('#jHead').style.left = (JP.t / tot * 100) + '%';
  $('#jTime').textContent = `${fmtDur(JP.t)} / ${fmtDur(pl.total)}`;
  $('#jLine').setAttribute('aria-valuetext', `${fmtDur(JP.t)} of ${fmtDur(pl.total)}`);
}
function jScrollSel() { $(`#jClips [data-ci="${JN.sel}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
function jEdited() { const was = JP.playing; jPause(); jSeek(jPlan().starts[JN.sel] || 0, false); if (was) jPlay(); }
function joinPreview() { jSeek(jPlan().starts[JN.sel] || 0, false); }

function joinSelect(i) {
  JN.sel = clamp(i, 0, JN.clips.length - 1);
  joinRender(); jSeek(jPlan().starts[JN.sel] || 0, false); jScrollSel();
}

function joinMove(from, to) {
  if (to < 0 || to >= JN.clips.length || from === to) return;
  const [c] = JN.clips.splice(from, 1); JN.clips.splice(to, 0, c);
  JN.sel = to; joinRender(); jEdited();
  $(`#jClips [data-ci="${to}"]`)?.focus();
}

function joinClick(e) {
  const t = e.target;
  const x = t.closest('[data-jx]');
  if (x) {
    const i = +x.dataset.jx; JN.clips.splice(i, 1);
    if (JN.sel >= JN.clips.length) JN.sel = JN.clips.length - 1;
    if (JN.sel < 0) JN.sel = 0;
    joinRender(); jEdited(); return;
  }
  const m = t.closest('[data-jm]'); if (m) return joinMove(JN.sel, JN.sel + +m.dataset.jm);
  const ci = t.closest('[data-ci]'); if (ci) { if (+ci.dataset.ci !== JN.sel) joinSelect(+ci.dataset.ci); return; }
  const sp = t.closest('[data-js]');
  if (sp && JN.clips[JN.sel]) { JN.clips[JN.sel].speed = +sp.dataset.js; joinRender(); return jEdited(); }
  const f = t.closest('[data-jf]'); if (f) { JN.fade = f.dataset.jf === '1'; joinRender(); return jEdited(); }
  if (t.closest('#jSound')) { JN.sound = !JN.sound; JP.vids.forEach(v => { v.muted = !JN.sound; }); return joinRender(); }
  const b = t.closest('[data-j]'); if (!b) return;
  const act = b.dataset.j;
  if (act === 'cancel') return joinClose();
  if (act === 'play') return JP.playing ? jPause() : jPlay();
  if (act === 'whole') { const c = JN.clips[JN.sel]; if (c && c.d) { c.start = 0; c.end = c.d; joinRender(); jEdited(); } return; }
  if (act === 'add') return joinPicker();
  if (act === 'save') return joinSave(b);
}

function joinKeys(e) {
  if (e.target.closest('input')) return;
  if (e.key === ' ' && !e.target.closest('#jPick')) { e.preventDefault(); return JP.playing ? jPause() : jPlay(); }
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.target.closest('#jPick')) { e.preventDefault(); return jSeek(JP.t + (e.key === 'ArrowUp' ? skipSec() : -skipSec())); }
  if (e.target === $('#jLine') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); return jSeek(JP.t + (e.key === 'ArrowLeft' ? -1 : 1)); }
  const card = e.target.closest('[data-ci]');
  if (card && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); card.querySelector('[data-jx]').click(); return; }
  if (card && e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); return joinMove(JN.sel, JN.sel + (e.key === 'ArrowLeft' ? -1 : 1)); }
  if (card && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); joinSelect(JN.sel + (e.key === 'ArrowLeft' ? -1 : 1)); $(`#jClips [data-ci="${JN.sel}"]`)?.focus(); return; }
  const th = e.target.closest('[data-jth]');
  if (th && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault(); const c = JN.clips[JN.sel], step = e.key === 'ArrowLeft' ? -0.5 : 0.5;
    if (th.dataset.jth === 'a') c.start = clamp(c.start + step, 0, c.end - 0.2); else c.end = clamp(c.end + step, c.start + 0.2, c.d);
    joinRender(); jEdited();
  }
}

// Dragging: clips to reorder them, the trim handles to choose the part to keep.
function joinPointer(e) {
  if (e.button !== 0) return;
  const th = e.target.closest('[data-jth]');
  if (th) return joinTrimDrag(e, th.dataset.jth);
  if (e.target.closest('#jLine')) return jScrub(e);
  const card = e.target.closest('.jclip');
  if (!card || e.target.closest('button')) return;
  const from = +card.dataset.ci, x0 = e.clientX, row = $('#jClips');
  let moved = false, mark = null, to = from;
  const move = ev => {
    if (!moved && Math.abs(ev.clientX - x0) < 6) return;
    if (!moved) { moved = true; card.classList.add('jdrag'); mark = document.createElement('i'); mark.className = 'jmark'; row.append(mark); }
    card.style.transform = `translateX(${ev.clientX - x0}px)`;
    const cards = $$('.jclip', row).filter(c => c !== card);
    to = cards.filter(c => { const r = c.getBoundingClientRect(); return ev.clientX > r.left + r.width / 2; }).length;
    const ref = cards[to], rr = row.getBoundingClientRect();
    const left = ref ? ref.getBoundingClientRect().left - 8 : (cards.length ? cards.at(-1).getBoundingClientRect().right + 6 : rr.left);
    mark.style.left = (left - rr.left + row.scrollLeft) + 'px';
    const edge = 60;
    if (ev.clientX < rr.left + edge) row.scrollLeft -= 12; else if (ev.clientX > rr.right - edge) row.scrollLeft += 12;
  };
  const up = () => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
    if (!moved) return;
    mark?.remove(); card.classList.remove('jdrag'); card.style.transform = '';
    if (to !== from) joinMove(from, to); else joinRender();
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
}

function joinTrimDrag(e, which) {
  e.preventDefault();
  const c = JN.clips[JN.sel], bar = $('#jBar');
  if (!c || !c.d) return;
  jPause(); jSeek(jPlan().starts[JN.sel], false);
  const v = JP.vids[JP.act];
  const move = ev => {
    const r = bar.getBoundingClientRect(), t = clamp((ev.clientX - r.left) / r.width, 0, 1) * c.d;
    if (which === 'a') c.start = clamp(t, 0, c.end - 0.2); else c.end = clamp(t, c.start + 0.2, c.d);
    joinTrimUI(); jLineUI();
    $('#jInfo').textContent = `${JN.clips.length} clip${JN.clips.length === 1 ? '' : 's'} · new length ${fmtDur(jTotal())}`;
    if (v.readyState >= 1) v.currentTime = which === 'a' ? c.start : c.end;     // shows the frame under the handle
  };
  const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); joinRender(); jEdited(); };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
}

// The timeline of the whole new video: click or drag anywhere to jump there.
function jScrub(e) {
  e.preventDefault();
  const line = $('#jLine'), was = JP.playing;
  jPause();
  const at = ev => { const r = line.getBoundingClientRect(); jSeek(clamp((ev.clientX - r.left) / r.width, 0, 1) * jPlan().total); };
  at(e);
  const up = () => { window.removeEventListener('pointermove', at); window.removeEventListener('pointerup', up); if (was) jPlay(); };
  window.addEventListener('pointermove', at); window.addEventListener('pointerup', up);
}

// "Add videos": every video in the library, with search. Click to tick, then Add.
async function joinPicker() {
  const box = document.createElement('div');
  box.id = 'jPick';
  box.innerHTML = `<div class="card jpick" role="dialog" aria-modal="true" aria-labelledby="jpT"><div class="jhead"><h2 id="jpT">Add videos</h2>
    <input id="jpQ" type="search" placeholder="Search videos" autocomplete="off"><span class="grow"></span>
    <button class="btn" data-p="cancel">Cancel</button><button class="btn primary" data-p="ok" disabled>Add</button></div>
    <div class="jpgrid" id="jpGrid"></div></div>`;
  $('#joinEd').append(box);
  const picked = [];
  let items = [], total = 0, q = '', busy = false, gen = 0;
  const grid = $('#jpGrid'), okb = box.querySelector('[data-p=ok]');
  const draw = () => {
    grid.innerHTML = items.map((it, i) => { const k = picked.findIndex(p => p.p === it.p);
      return `<button class="jpitem${k >= 0 ? ' on' : ''}" data-pi="${i}" aria-pressed="${k >= 0}"><img alt="" src="${thumbUrl(it, 240)}" loading="lazy"><span class="jpn">${k >= 0 ? k + 1 : ''}</span><small>${esc(it.n)}${it.d ? ' · ' + fmtDur(it.d) : ''}</small></button>`; }).join('')
      || '<p class="jpnone">No videos found.</p>';
    okb.disabled = !picked.length; okb.textContent = picked.length ? `Add ${picked.length} video${picked.length === 1 ? '' : 's'}` : 'Add';
  };
  const load = async more => {
    if (busy || (more && items.length >= total)) return;
    busy = true; const g = ++gen;
    try {
      const data = await api(`/api/library?filter=videos&sort=new&q=${enc(q)}&offset=${more ? items.length : 0}&limit=120`);
      if (g !== gen) return;
      items = more ? items.concat(data.items) : data.items; total = data.total; draw();
    } catch (e) { fail(e); } finally { busy = false; }
  };
  grid.addEventListener('scroll', () => { if (grid.scrollTop + grid.clientHeight > grid.scrollHeight - 300) load(true); });
  let qt = 0;
  $('#jpQ').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { q = e.target.value.trim(); busy = false; load(false); }, 200); });
  const close = () => box.remove();
  box.addEventListener('click', e => {
    const it = e.target.closest('[data-pi]');
    if (it) { const v = items[+it.dataset.pi], k = picked.findIndex(p => p.p === v.p); k >= 0 ? picked.splice(k, 1) : picked.push(v); return draw(); }
    const b = e.target.closest('[data-p]'); if (!b) return;
    close();
    if (b.dataset.p === 'ok') { const at = JN.clips.length; joinAdd(picked).then(() => joinSelect(at)); }
  });
  box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
  box.addEventListener('pointerdown', e => { if (e.target === box) close(); });
  await load(false);
  $('#jpQ').focus();
}

async function joinSave(btn) {
  const clips = JN.clips.map(c => ({ path: c.p, start: c.start, end: c.end >= c.d - 0.05 ? null : c.end, speed: c.speed }));
  btn.disabled = true;
  try {
    await api('/api/join/start', { clips, fade: JN.fade, sound: JN.sound });
    saveSettings({ joinFade: JN.fade, joinSound: JN.sound });
    joinClose(); Snd.play('click');
    joinPoll();
  } catch (e) { btn.disabled = false; fail(e); }
}

// The progress card, bottom right, while the engine works. Browsing goes on meanwhile.
async function joinPoll() {
  clearTimeout(JN.poll);
  let st;
  try { st = await api('/api/join'); } catch (e) { st = { state: 'error', error: e.message }; }
  if (st.state === 'planning' || st.state === 'running') { joinCard(st); JN.poll = setTimeout(joinPoll, 700); return; }
  joinCard(null);
  if (st.state === 'done') {
    Snd.play('favorite'); toast('Saved the new video: ' + baseName(st.path));
    if (V.open) await jumpTo(st.path); else await reload(true);
  } else if (st.state === 'cancelled') toast('Cancelled. Nothing was saved.');
  else if (st.state === 'error') toast(st.error || 'The video could not be made.', true);
}
function joinCard(st) {
  let c = $('#joincard');
  if (!st) { if (c) c.remove(); return; }
  if (!c) {
    c = document.createElement('div'); c.id = 'joincard'; c.className = 'card jobcard'; c.setAttribute('role', 'status');
    document.body.append(c);
    c.addEventListener('click', e => { if (e.target.closest('#joinCancel')) { e.target.disabled = true; api('/api/join/cancel', {}).catch(fail); } });
  }
  const pct = st.state === 'running' ? st.pct || 0 : 0;
  const left = st.left == null ? '' : st.left < 60 ? ' · under a minute left' : ` · about ${Math.round(st.left / 60)} min left`;
  c.innerHTML = `<button class="lnk" id="joinCancel">Cancel</button><b>${st.state === 'planning' ? 'Getting the clips ready' : 'Making ' + esc(`"${st.name || ''}"`)}</b>`
    + `<div class="pbar"><i style="width:${pct.toFixed(1)}%"></i></div>`
    + `<small>${st.state === 'planning' ? esc(st.name || 'Reading the clips…') : `${Math.round(pct)}%${left}${st.quick ? ' · quick join, nothing re-encoded' : ''}`}</small>`;
}
// a join started before the window was reloaded is still shown
setTimeout(() => api('/api/join').then(st => { if (st.state === 'planning' || st.state === 'running') joinPoll(); }).catch(() => {}), 1500);
