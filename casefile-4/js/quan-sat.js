/* Close observation: a picture, a magnifying glass, and conclusions tied to what was seen.
   Contract: ho-so/quan-sat.md. No dependencies.
   Browser: QuanSat.mo(el, data, { luu, xong, thay, anh, noi }) and window.QUAN_SAT.mount(box, cfg, api) for the engine.
   Node:    require('./quan-sat.js').kiem(data) returns the list of problems in the data. */
(function (root) {
'use strict';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const paras = t => (Array.isArray(t) ? t : String(t || '').split('\n\n')).filter(Boolean).map(p => `<p>${esc(p).replace(/\*(.+?)\*/g, '<i>$1</i>')}</p>`).join('');
const lower = s => s ? s[0].toLowerCase() + s.slice(1) : s;
const MIN_R = 24;            // px, half of the smallest touch area (48 px)
const PHONE_W = 358, PHONE_H = 390;   // the smallest stage the pictures are checked against

// every sentence of the interface; data.chu may replace any of them
const CHU = {
  touch: 'Kéo kính lúp trên tranh. Thấy chỗ nào đáng chú ý thì nhấc tay lên, hoặc chạm thẳng vào chỗ đó.',
  mouse: 'Đưa kính lúp trên tranh. Thấy chỗ nào đáng chú ý thì bấm chuột.',
  keys: 'Phím mũi tên đưa kính lúp đi, giữ Shift để đi nhanh. Enter để nhìn kỹ. Phím G để xin gợi ý.',
  none: ['Chỗ này không có gì đáng chú ý.', 'Bạn nhìn kỹ, nhưng không thấy gì khác thường.', 'Ở đây mọi vật đều bình thường.'],
  warm: 'Gần đây có một chỗ đáng nhìn. Nhích kính lúp thêm chút nữa.',
  left: n => n ? `Còn ${n} chi tiết` : 'Đã thấy đủ',
  all: 'Bạn đã thấy đủ chi tiết trong tranh. Giờ hãy suy ra.',
  help: 'Gợi ý', think: 'Suy ra', look: 'Nhìn lại tranh',
  light1: 'Hãy nhìn quanh vùng sáng.', light2: 'Hãy nhìn đúng giữa vùng sáng.',
  tray: 'Chi tiết đã thấy', empty: 'chưa thấy',
  step: (i, n) => `Suy luận ${i} trên ${n}`,
  pick: 'Chọn 2 hoặc 3 chi tiết', opt: 'Chọn một kết luận', link: 'Nối lại',
  hole: 'Chi tiết', holeEnd: 'Kết luận',
  max: 'Chỉ nối được nhiều nhất 3 chi tiết. Hãy bỏ bớt một chi tiết trước.',
  no: 'Chưa nối được', yes: 'Nối được rồi', noWhy: l => `“${l}” không giúp trả lời câu hỏi này.`,
  miss: 'Những chi tiết bạn chọn chưa đủ để nói chắc điều gì.',
  tried: n => `đã thử ${n} lần`, unseen: n => `Trong tranh còn ${n} chi tiết bạn chưa thấy.`,
  start: l => `Hãy bắt đầu từ chi tiết “${l}”.`, both: l => `Hãy nối những chi tiết này: ${l}.`,
  next: 'Câu tiếp theo', noted: 'Đã ghi vào Sổ tay', end: 'Bạn đã suy ra hết từ bức tranh này.',
};

let serial = 0;
const blank = () => ({ v: 1, seen: [], done: {}, tried: {}, hint: {}, mode: 'look', at: 0 });
const ids = a => a.map(x => x.id);
const needed = t => [...new Set(t.by.flat())];

// ---------- judging a link: details first, then the conclusion, so that a reply never tells which part was right
function judge(t, picked, opt) {
  if (opt === t.ok && t.by.some(set => set.every(id => picked.includes(id)))) return { ok: true };
  const off = picked.filter(id => !needed(t).includes(id));
  if (off.length) return { ok: false, off };
  if (opt !== t.ok) {
    const w = (t.wrongs || {})[opt];
    if (w && typeof w === 'object') return { ok: false, text: w[picked.find(id => w[id])] || w['*'] };
    return { ok: false, text: w };
  }
  return { ok: false, text: t.miss };
}

// ---------- check of the data (used by ho-so/check.js and by the test)
function kiem(d, cardIds) {
  const bad = [], say = m => bad.push(`${d.n || 'quan sát'}: ${m}`);
  if (!d.i) say('thiếu tranh (i)'); if (!d.alt) say('thiếu alt'); if (!d.n) say('thiếu tên (n)');
  const S = d.spots || [], T = d.thinks || [], known = new Set(ids(S));
  if (S.length < 3 || S.length > 8) say(`${S.length} chi tiết, nên từ 3 tới 8`);
  if (known.size !== S.length) say('trùng id chi tiết');
  if (!T.length) say('chưa có câu suy luận nào');
  const w = d.w || 3, h = d.h || 2, W = Math.min(PHONE_W, PHONE_H * w / h), H = W * h / w;
  for (const s of [...S, ...(d.plain || [])]) {
    const name = s.id || s.in;
    if (!(s.x >= 0 && s.x <= 100 && s.y >= 0 && s.y <= 100)) say(`${name}: x, y phải là phần trăm`);
    if (!s.t) say(`${name}: thiếu t`); if (!s.in) say(`${name}: thiếu tên vùng (in)`);
  }
  S.forEach((a, i) => {
    if (!a.l) say(`${a.id}: thiếu tên chi tiết (l)`);
    for (const b of S.slice(i + 1)) { const far = Math.hypot((a.x - b.x) / 100 * W, (a.y - b.y) / 100 * H); if (far < 44) say(`${a.id} và ${b.id} cách nhau ${Math.round(far)} px trên điện thoại, cần ít nhất 44`); }
  });
  for (const t of T) {
    const opts = (t.opts || []).map(o => o[0]), use = needed(t);
    if (!t.q) say(`${t.id}: thiếu câu hỏi (q)`);
    if (opts.length < 3) say(`${t.id}: cần ít nhất 3 kết luận`);
    if (!opts.includes(t.ok)) say(`${t.id}: ok không nằm trong opts`);
    for (const set of t.by) { if (set.length < 2 || set.length > 3) say(`${t.id}: mỗi nhóm trong by cần 2 hoặc 3 chi tiết`); for (const id of set) if (!known.has(id)) say(`${t.id}: không có chi tiết ${id}`); }
    for (const o of opts) if (o !== t.ok && !(t.wrongs || {})[o]) say(`${t.id}: thiếu lời đáp cho kết luận sai ${o}`);
    for (const s of S) if (!use.includes(s.id) && !(t.why || {})[s.id]) say(`${t.id}: thiếu why cho chi tiết ${s.id}`);
    const pairs = use.flatMap((a, i) => use.slice(i + 1).map(b => [a, b]));
    if (!t.miss && pairs.some(p => !judge(t, p, t.ok).ok)) say(`${t.id}: thiếu miss`);
    if (!t.g) say(`${t.id}: thiếu thẻ (g)`); else if (cardIds && !cardIds.has(t.g)) say(`${t.id}: không có thẻ ${t.g}`);
    if (!t.n || !t.done) say(`${t.id}: thiếu n hoặc done`);
  }
  const out = [...S.flatMap(s => s.g || []), ...T.map(t => t.g).filter(Boolean)].sort().join();
  if (d.gives && [...d.gives].sort().join() !== out) say(`gives phải là đúng các thẻ: ${out}`);
  return bad;
}

// ---------- the game
function mo(el, data, opt = {}) {
  const C = Object.assign({}, CHU, data.chu), spots = data.spots, thinks = data.thinks || [], plain = data.plain || [];
  const spot = Object.fromEntries(spots.map(s => [s.id, s]));
  const picOf = id => { const p = opt.anh ? opt.anh(id) : id; return typeof p === 'string' ? { src: p } : p; };
  const pic = picOf(data.i), pw = data.w || pic.w || 3, ph = data.h || pic.h || 2;
  const calm = () => opt.tinh || root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const zoom = data.zoom || 2.4, wait = (data.help || 40) * 1000;

  // saved state: a key of localStorage, or { doc, ghi }
  const box = typeof opt.luu === 'string' ? { doc: () => { try { return JSON.parse(localStorage.getItem(opt.luu)); } catch (e) { return null; } }, ghi: s => { try { localStorage.setItem(opt.luu, JSON.stringify(s)); } catch (e) { /* private mode */ } } } : opt.luu || {};
  const old = box.doc && box.doc(), st = Object.assign(blank(), old && old.v === 1 ? JSON.parse(JSON.stringify(old)) : null);
  st.seen = st.seen.filter(id => spot[id]);
  for (const k of Object.keys(st.done)) if (!thinks.some(t => t.id === k)) delete st.done[k];
  st.at = clamp(st.at, 0, Math.max(0, thinks.length - 1));
  const save = () => { if (box.ghi) box.ghi(JSON.parse(JSON.stringify(st))); };
  const left = () => spots.filter(s => !st.seen.includes(s.id));
  const enough = () => st.seen.length >= Math.min(data.open || spots.length, spots.length);
  const allDone = () => thinks.every(t => st.done[t.id]);
  if (!enough()) st.mode = 'look';

  const key = 'qs-keys-' + ++serial;
  let dead = false, W = 0, H = 0, D = 0, rect = null, raf = 0, quiet = 0, last = 'mouse', nothing = 0;
  const pos = { x: 50, y: 50 }, aim = { x: 50, y: 50 };     // the point looked at, in percent
  let tilt = 0, over = null, since = 0, glow = false, light = null, level = 0, picked = [], choice = null, fb = null, talk = null;

  el.innerHTML = `<section class="qs" aria-label="${esc(data.n)}"><div class="qs-in">
<header class="qs-head"><h2 tabindex="-1">${esc(data.n)}</h2><p class="qs-count"></p></header>
<div class="qs-stage" tabindex="0" role="application" aria-label="${esc(data.alt)}" aria-describedby="${key}">
<div class="qs-pic"><img src="${esc(pic.src)}" alt="" draggable="false"><div class="qs-light"></div></div>
<svg class="qs-thread" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke"/></svg>
<div class="qs-pins" aria-hidden="true"></div>
<div class="qs-glass" aria-hidden="true"><i class="qs-stem"></i><div class="qs-lens"><img class="qs-big" src="${esc(pic.src)}" alt="" draggable="false"><img class="qs-near" alt="" draggable="false"></div><i class="qs-rim"></i><svg class="qs-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" pathLength="100"/></svg></div></div>
<p class="qs-sr" id="${key}">${esc(C.keys)}</p>
<div class="qs-side"></div></div><div class="qs-live qs-sr" aria-live="polite"></div></section>`;
  const $ = s => el.querySelector(s);
  const ui = { root: $('.qs'), count: $('.qs-count'), stage: $('.qs-stage'), light: $('.qs-light'), pins: $('.qs-pins'), glass: $('.qs-glass'), lens: $('.qs-lens'), big: $('.qs-big'), near: $('.qs-near'), thread: $('.qs-thread path'), side: $('.qs-side'), live: $('.qs-live'), head: $('.qs-head h2') };
  ui.root.style.setProperty('--qs-r', pw / ph);
  ui.root.style.setProperty('--qs-img', `url("${full(pic.src)}")`);
  function full(src) { return new URL(src, document.baseURI).href.replace(/"/g, '%22'); }   // a relative address in a variable would be read from the folder of the stylesheet
  const speak = t => { if (opt.noi) return opt.noi(t); ui.live.textContent = ''; setTimeout(() => { if (!dead) ui.live.textContent = t; }, 40); };

  // a round cut-out of the picture around a detail
  const crop = (s, cls = '') => {
    if (s.i) return `<i class="qs-crop ${cls}" style="background:url('${esc(picOf(s.i).src).replace(/'/g, '%27')}') center/cover"></i>`;
    const half = clamp((s.r || 6) * 1.35, 6, 16) / 100, bx = 1 / (2 * half), by = bx * ph / pw;
    const at = (c, b) => b <= 1 ? 50 : clamp((c / 100 * b - .5) / (b - 1), 0, 1) * 100;
    return `<i class="qs-crop ${cls}" style="background-size:${(bx * 100).toFixed(1)}% auto;background-position:${at(s.x, bx).toFixed(2)}% ${at(s.y, by).toFixed(2)}%"></i>`;
  };

  // ---- the glass
  const reach = s => Math.max(MIN_R, (s.r || 6) / 100 * W);
  const dist = (s, p) => Math.hypot((s.x - p.x) / 100 * W, (s.y - p.y) / 100 * H);
  const hit = (p, list) => list.map(s => [dist(s, p) / reach(s), s]).filter(a => a[0] <= 1).sort((a, b) => a[0] - b[0]).map(a => a[1])[0] || null;
  function measure() {
    const r = ui.stage.getBoundingClientRect(); if (!r.width) return;
    W = r.width; H = r.height; D = Math.min(W * .5, clamp(W * .34, 124, 216));
    ui.glass.style.width = ui.glass.style.height = D + 'px';
    ui.big.style.width = W * zoom + 'px'; ui.big.style.height = H * zoom + 'px';
    const host = ui.root.getBoundingClientRect(); rect = { l: r.left - host.left, r: host.right - r.right };
    draw(); thread();
  }
  function draw() {
    if (!W) return;
    const x = pos.x / 100 * W, y = pos.y / 100 * H;
    // near the side of the screen the glass stays visible and shows the point under it, off centre by a little
    const gx = clamp(x, D / 2 - Math.min(D / 2, rect.l + 8), W - D / 2 + Math.min(D / 2, rect.r + 8));
    ui.glass.style.transform = `translate(${(gx - D / 2).toFixed(1)}px,${(y - D / 2).toFixed(1)}px)`;
    ui.big.style.transform = `translate(${(D / 2 - x * zoom).toFixed(1)}px,${(D / 2 - y * zoom).toFixed(1)}px)`;
    ui.glass.style.setProperty('--qs-tilt', tilt.toFixed(1) + 'deg');
  }
  function frame(now) {
    raf = 0; if (dead) return;
    const k = calm() ? 1 : last === 'mouse' ? .42 : .26, dx = aim.x - pos.x, dy = aim.y - pos.y;
    pos.x += dx * k; pos.y += dy * k;
    const want = (pos.x / 100 - .5) * 46 - (last === 'mouse' ? 22 : 0); tilt += (want - tilt) * (calm() ? 1 : .2);
    const moving = Math.hypot(dx / 100 * W, dy / 100 * H) > .4;
    if (!moving) { pos.x = aim.x; pos.y = aim.y; }
    // resting on something not seen yet: the rim warms up
    const s = hit(pos, left());
    if (s !== over) { over = s; since = now; }
    const warm = !!over && now - since > 480; if (warm !== glow) { glow = warm; ui.glass.classList.toggle('warm', warm); }
    draw();
    if (moving || (over && !glow) || Math.abs(want - tilt) > .3) wake();
  }
  const wake = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
  function look(x, y) { aim.x = clamp(x, 0, 100); aim.y = clamp(y, 0, 100); if (close && dist(close, aim) > reach(close)) closeup(null); wake(); }
  // a separate close-up picture, shown inside the glass while it rests on the detail
  let close = null; function closeup(s) { close = s && s.i ? s : null; if (close) ui.near.src = picOf(s.i).src; ui.near.classList.toggle('on', !!close); }

  // ---- what the player finds
  function examine(quietly) {
    const p = { x: aim.x, y: aim.y }, fresh = hit(p, left());
    if (fresh) return found(fresh);
    const seen = hit(p, spots); if (seen) return tell({ s: seen });
    const dull = hit(p, plain); if (dull) return tell({ t: dull.t, h: dull.in });
    if (quietly) return;
    const near = left().some(s => dist(s, p) < reach(s) * 1.9);
    tell({ t: near ? C.warm : C.none[nothing++ % C.none.length] });
  }
  function found(s) {
    st.seen.push(s.id); save(); quiet = Date.now(); over = null; glow = false; ui.glass.classList.remove('warm'); shine(null);
    aim.x = s.x; aim.y = s.y; wake();
    closeup(s);
    if (opt.thay) opt.thay(s);
    pins(); tell({ s, fresh: true });
    if (!left().length) { const b = ui.side.querySelector('.qs-row'); if (b) b.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); }
    if (!calm()) {
      ui.glass.classList.remove('sweep'); void ui.glass.offsetWidth; ui.glass.classList.add('sweep');
      const slot = ui.side.querySelector(`[data-see="${s.id}"]`), from = ui.lens.getBoundingClientRect();
      if (slot && slot.animate) { const to = slot.getBoundingClientRect(); slot.animate([{ transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px,${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})`, opacity: .2, zIndex: 5 }, { transform: 'none', opacity: 1, zIndex: 5 }], { duration: 620, delay: 260, fill: 'backwards', easing: 'cubic-bezier(.3,.8,.3,1)' }); }
    }
    if (!thinks.length && !left().length && opt.xong) opt.xong({ id: null, the: null, chiTiet: [], het: true });
  }
  function tell(what) {
    talk = what; if (st.mode === 'look') side();
    const s = what.s; speak(s ? `${s.l}. ${s.t} ${C.left(left().length)}.` : `${what.h ? what.h + '. ' : ''}${what.t}`);
  }
  function pins() {
    ui.count.textContent = C.left(left().length);
    ui.pins.innerHTML = st.seen.map(id => { const s = spot[id]; return `<i style="left:${s.x}%;top:${s.y}%" class="${picked.includes(id) && st.mode === 'think' ? 'on' : ''}" data-pin="${id}"></i>`; }).join('');
    thread();
  }
  // the red thread between the chosen details, on the picture itself
  function thread() {
    const list = st.mode === 'think' ? (thinks[st.at] && st.done[thinks[st.at].id]) || picked : [];
    ui.thread.setAttribute('d', list.map((id, i) => `${i ? 'L' : 'M'}${spot[id].x} ${spot[id].y}`).join(''));
  }
  function shine(s) {
    light = s; ui.light.classList.toggle('on', !!s); if (!s) { level = 0; return; }
    const r = reach(s) * (level > 1 ? 1.15 : 2.1);
    ui.light.style.background = `radial-gradient(circle ${(r * 1.5).toFixed(0)}px at ${s.x}% ${s.y}%,transparent 58%,var(--qs-toi,rgba(12,14,18,.56)) 100%)`;
  }
  function help(asked) {
    const s = light || left()[0]; if (!s) return;
    level = light && asked ? 2 : Math.max(level, 1); quiet = Date.now(); shine(s);
    const dx = (s.x - aim.x) / 100 * W, dy = (s.y - aim.y) / 100 * H;
    const way = [Math.abs(dy) > 40 && (dy < 0 ? 'phía trên' : 'phía dưới'), Math.abs(dx) > 40 && (dx < 0 ? 'bên trái' : 'bên phải')].filter(Boolean).join(' ');
    let t = level > 1 ? C.light2 : C.light1;
    if (last === 'keys') { if (level > 1) { look(s.x, s.y); t = `Kính lúp đã tới vùng: ${lower(s.in || s.l)}. Bấm Enter để nhìn kỹ.`; } else t += way ? ` Vùng đó ở ${way} kính lúp.` : ''; }
    tell({ t, h: C.help });
  }
  const clock = setInterval(() => {
    if (document.hidden || st.mode !== 'look' || !left().length || light) { if (!light) quiet = Date.now(); return; }
    if (Date.now() - quiet > wait) help(false);
  }, 1000);
  quiet = Date.now();

  // ---- the panel under or beside the picture
  function tray() {
    const now = talk && talk.s && talk.s.id;
    return `<ul class="qs-tray" aria-label="${C.tray}">${st.seen.map(id => `<li><button type="button" data-see="${id}" ${id === now ? 'aria-current="true"' : ''} aria-label="${esc(spot[id].l)}">${crop(spot[id])}</button></li>`).join('')}${left().map(() => `<li><span class="qs-hole"><span class="qs-sr">${C.empty}</span></span></li>`).join('')}</ul>`;
  }
  function side() {
    ui.root.dataset.mode = st.mode; ui.stage.tabIndex = st.mode === 'look' ? 0 : -1;
    if (st.mode === 'think') return think();
    const w = talk, done = !left().length;
    const note = !w ? paras(data.t) + `<p class="qs-how">${esc(C[last === 'keys' ? 'keys' : last === 'touch' || root.matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'])}</p>`
      : w.s ? `<h3>${esc(w.s.l)}</h3>${paras(w.s.t)}` : `${w.h ? `<h3>${esc(w.h)}</h3>` : ''}${paras(w.t)}`;
    ui.side.innerHTML = `${tray()}<div class="qs-note ${w && w.fresh ? 'fresh' : ''}">${note}${done && thinks.length && !allDone() ? `<p class="qs-how">${esc(C.all)}</p>` : ''}</div>
<div class="qs-row">${thinks.length && enough() ? `<button type="button" class="qs-btn go" data-act="think">${C.think}</button>` : ''}${done ? '' : `<button type="button" class="qs-btn" data-act="help">${C.help}</button>`}</div>`;
    if (w) w.fresh = false;
  }

  // ---- linking details to a conclusion
  const strip = (list, end, taut) => `<div class="qs-strip ${taut ? 'taut' : ''}" aria-hidden="true"><span class="qs-knots">${[0, 1, 2].map(i => list[i] ? crop(spot[list[i]]) : i < 2 ? `<i class="qs-crop none"></i>` : '').join('')}</span><span class="qs-end ${end ? '' : 'none'}">${esc(end || C.holeEnd)}</span></div>`;
  function think() {
    const t = thinks[st.at], ok = st.done[t.id], text = o => (t.opts.find(x => x[0] === o) || [])[1], tries = st.tried[t.id] || {}, lit = st.hint[t.id] ? (t.help || t.by[0]).slice(0, st.hint[t.id] > 1 ? 3 : 1) : [];
    const tabs = thinks.length > 1 ? `<div class="qs-tabs" role="group" aria-label="${C.step(st.at + 1, thinks.length)}">${thinks.map((x, i) => `<button type="button" data-at="${i}" ${i === st.at ? 'aria-current="true"' : ''}>Câu ${i + 1}${st.done[x.id] ? '<span class="qs-tick"> xong</span>' : ''}</button>`).join('')}</div>` : '';
    const backBtn = `<button type="button" class="qs-btn" data-act="look">${C.look}</button>`;
    if (ok) {
      const next = thinks.findIndex(x => !st.done[x.id]);
      ui.side.innerHTML = `${tabs}<h2 class="qs-q" tabindex="-1">${esc(t.q)}</h2>${strip(ok, text(t.ok), true)}<div class="qs-card ${fb && fb.ok ? 'fresh' : ''}"><p class="qs-stamp">${C.noted}</p><h3>${esc(t.n)}</h3>${paras(t.done)}</div>${next < 0 ? `<p class="qs-how">${esc(C.end)}</p>` : ''}<div class="qs-row">${next < 0 ? '' : `<button type="button" class="qs-btn go" data-at="${next}">${C.next}</button>`}${backBtn}</div>`;
    } else {
      const lastPick = picked[picked.length - 1];
      ui.side.innerHTML = `${tabs}<h2 class="qs-q" tabindex="-1">${esc(t.q)}</h2>${t.p ? paras(t.p) : ''}
<fieldset><legend>${C.pick}</legend><div class="qs-picks">${st.seen.map(id => `<button type="button" data-pick="${id}" aria-pressed="${picked.includes(id)}" class="${lit.includes(id) ? 'lit' : ''}">${crop(spot[id])}<span>${esc(spot[id].l)}</span></button>`).join('')}</div>${lastPick ? `<p class="qs-said">${esc(spot[lastPick].t)}</p>` : ''}</fieldset>
<fieldset><legend>${C.opt}</legend><div class="qs-opts">${t.opts.map(([k, l]) => `<label><input type="radio" name="qs-${esc(t.id)}" value="${esc(k)}" ${choice === k ? 'checked' : ''}><span>${esc(l)}${tries[k] ? `<small>${C.tried(tries[k])}</small>` : ''}</span></label>`).join('')}</div></fieldset>
${strip(picked, choice && text(choice))}
${fb ? `<div class="qs-fb ${fb.hint ? 'hint' : ''}"><h3>${esc(fb.h)}</h3>${paras(fb.t)}</div>` : ''}
<div class="qs-row"><button type="button" class="qs-btn go" data-act="link" ${picked.length > 1 && choice ? '' : 'disabled'}>${C.link}</button>${(st.hint[t.id] || 0) < 2 ? `<button type="button" class="qs-btn" data-act="hint">${C.help}</button>` : ''}${backBtn}</div>`;
    }
    pins();
  }
  function say(h, t, extra) { fb = Object.assign({ h, t }, extra); side(); const f = ui.side.querySelector('.qs-fb'); if (f) f.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); speak(`${h}. ${[].concat(t).join(' ')}`); }
  function pick(id) {
    const i = picked.indexOf(id);
    if (i >= 0) picked.splice(i, 1); else if (picked.length > 2) return say(C.pick, C.max, { hint: 1 }); else picked.push(id);
    fb = null; keep(`[data-pick="${id}"]`); speak(i >= 0 ? `Đã bỏ: ${spot[id].l}` : `Đã chọn: ${spot[id].l}. ${spot[id].t}`);
  }
  // redraw the panel without losing the keyboard focus
  function keep(sel) { side(); const b = ui.side.querySelector(sel); if (b) b.focus({ preventScroll: true }); }
  function link() {
    const t = thinks[st.at], r = judge(t, picked, choice);
    if (!r.ok) {
      const n = st.tried[t.id] = st.tried[t.id] || {}; n[choice] = (n[choice] || 0) + 1; save();
      const lines = r.off ? r.off.map(id => (t.why || {})[id] || C.noWhy(spot[id].l)) : [r.text || C.miss];
      if (left().length) lines.push(C.unseen(left().length));
      say(C.no, lines); const s = ui.side.querySelector('.qs-strip'); if (s && !calm()) s.classList.add('slack');
      return keepFocus();
    }
    st.done[t.id] = picked.slice(); picked = []; choice = null; fb = { ok: true }; save(); side(); fb = null;
    focusTop();
    if (opt.xong) opt.xong({ id: t.id, the: t.g, chiTiet: st.done[t.id], het: allDone() && !left().length });
    speak(`${C.yes}. ${t.n}. ${[].concat(t.done).join(' ')} ${C.noted}.`);
  }
  const keepFocus = () => { const b = ui.side.querySelector('[data-act="link"]'); if (b) b.focus({ preventScroll: true }); };
  const focusTop = () => { const h = ui.side.querySelector('.qs-q') || ui.head; h.focus({ preventScroll: true }); const r = ui.root.getBoundingClientRect(); if (r.top < 0 || r.top > root.innerHeight * .6) ui.root.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }); };
  function mode(m, at) { st.mode = m; if (at != null) st.at = at; else if (m === 'think' && st.done[thinks[st.at].id]) { const n = thinks.findIndex(t => !st.done[t.id]); if (n >= 0) st.at = n; } picked = []; choice = null; fb = null; talk = null; shine(null); save(); side(); pins(); measure(); focusTop(); }

  // ---- input
  const at = e => { const r = ui.stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / W * 100, y: (e.clientY - r.top) / H * 100, px: e.clientX - r.left, py: e.clientY - r.top }; };
  // the glass is held by its handle: it floats above the finger, and comes closer near the lower edge so that every corner can be reached
  function lift(p) {
    const L = D / 2 + 34, a = (.5 - clamp(p.px / W, 0, 1)) * 46 * Math.PI / 180;
    const k = 1 - .5 * clamp((p.py - (H - L)) / L, 0, 1);
    return { x: (p.px + L * k * -Math.sin(a) * .9) / W * 100, y: (p.py - L * k * Math.cos(a)) / H * 100 };
  }
  let hold = null, timer = 0;
  const on = (t, n, f, o) => t.addEventListener(n, f, o);
  on(ui.stage, 'pointerdown', e => {
    if (!e.isPrimary || st.mode !== 'look') return;
    last = e.pointerType === 'mouse' ? 'mouse' : 'touch'; if (e.button) return;
    const p = at(e); hold = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false, p };
    try { ui.stage.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ }
    if (last === 'touch') timer = setTimeout(() => { if (hold && !hold.drag) { hold.drag = true; const q = lift(hold.p); look(q.x, q.y); } }, 220);
    else look(p.x, p.y);
  });
  on(ui.stage, 'pointermove', e => {
    if (!e.isPrimary || st.mode !== 'look') return;
    const p = at(e);
    if (e.pointerType === 'mouse') { last = 'mouse'; if (W && p.x > -4 && p.x < 104 && p.y > -4 && p.y < 104) look(p.x, p.y); return; }
    if (!hold || hold.id !== e.pointerId) return;
    hold.p = p; if (!hold.drag && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 7) hold.drag = true;
    if (hold.drag) { const q = lift(p); look(q.x, q.y); }
  });
  const drop = e => {
    clearTimeout(timer); if (!hold || hold.id !== e.pointerId) return; const h = hold; hold = null;
    if (e.type !== 'pointerup' || st.mode !== 'look') return;
    if (h.drag) return examine(true);                       // letting go looks closely at what is under the glass
    const p = at(e); look(p.x, p.y); examine(false);        // a tap or a click
  };
  on(ui.stage, 'pointerup', drop); on(ui.stage, 'pointercancel', drop);
  on(ui.stage, 'touchmove', e => { if (st.mode === 'look') e.preventDefault(); }, { passive: false });
  on(ui.stage, 'contextmenu', e => e.preventDefault());
  on(ui.stage, 'click', e => { if (st.mode !== 'think' || st.done[thinks[st.at].id]) return; const s = hit(at(e), st.seen.map(id => spot[id])); if (s) pick(s.id); });
  on(ui.stage, 'keydown', e => {
    if (st.mode !== 'look' || e.ctrlKey || e.metaKey || e.altKey) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], k = e.shiftKey ? 3 : 1;
    if (d) { last = 'keys'; const step = 26; look(aim.x + d[0] * k * step / W * 100, aim.y + d[1] * k * step / H * 100); area(); }
    else if (e.key === 'Enter' || e.key === ' ') { last = 'keys'; pos.x = aim.x; pos.y = aim.y; examine(false); }
    else if (e.key === 'g' || e.key === 'G') { last = 'keys'; help(true); } else return;
    e.preventDefault();
  });
  // for screen readers: the name of the part of the picture under the glass
  let named = null; function area() { const s = hit(aim, [...spots, ...plain]); if (s !== named) { named = s; if (s && s.in) speak(s.in); } }
  on(ui.root, 'click', e => {
    const b = e.target.closest('button'); if (!b || !ui.side.contains(b)) return; const d = b.dataset;
    if (d.see) { const s = spot[d.see]; talk = { s }; look(s.x, s.y); closeup(s); keep(`[data-see="${d.see}"]`); speak(`${s.l}. ${s.t}`); }
    else if (d.pick) pick(d.pick);
    else if (d.at != null) mode('think', +d.at);
    else if (d.act === 'help') { if (e.detail === 0) last = 'keys'; help(true); if (last === 'keys') ui.stage.focus({ preventScroll: true }); }
    else if (d.act === 'think') mode('think');
    else if (d.act === 'look') mode('look');
    else if (d.act === 'link') link();
    else if (d.act === 'hint') { const t = thinks[st.at], n = st.hint[t.id] = Math.min(2, (st.hint[t.id] || 0) + 1); save(); const h = (t.help || t.by[0]).slice(0, 3); say(C.help, n > 1 ? C.both(h.map(id => '“' + spot[id].l + '”').join(', ')) : C.start(spot[h[0]].l), { hint: 1 }); }
  });
  on(ui.root, 'change', e => { if (e.target.type === 'radio') { choice = e.target.value; fb = null; keep(`input[value="${choice}"]`); } });

  // ---- start
  const rest = [[50, 46], [62, 60], [38, 62], [74, 34], [26, 30], [50, 12]];
  const size = new ResizeObserver(() => { if (!dead) measure(); }); size.observe(ui.root); size.observe(ui.stage);
  side(); pins(); measure();
  const free = rest.find(([x, y]) => !hit({ x, y }, spots)) || rest[0]; aim.x = free[0]; aim.y = free[1];
  if (calm()) { pos.x = aim.x; pos.y = aim.y; } else { pos.x = 96; pos.y = 94; } last = 'intro'; wake();

  return {
    dong() { dead = true; clearInterval(clock); clearTimeout(timer); cancelAnimationFrame(raf); size.disconnect(); el.innerHTML = ''; },
    trangThai: () => JSON.parse(JSON.stringify(st)),
  };
}

const QuanSat = { mo, kiem, judge };
if (typeof module !== 'undefined' && module.exports) module.exports = QuanSat;
if (root.document) {
  root.QuanSat = QuanSat;
  // the socket of the shared engine (hop-dong.md, section 8)
  root.QUAN_SAT = {
    mount(box, cfg, api) {
      const had = api.state && api.state.v === 1 ? api.state : null;
      const game = mo(box, cfg, {
        luu: { doc: () => had, ghi: s => api.save(s) }, anh: id => api.pic(id), noi: t => api.say(t), tinh: api.reduced,
        thay: s => { if (s.g && s.g.length) api.give(s.g); },
        // the card is already open in here, so the copy under the box stays folded
        xong: r => { if (r.the) { api.give([r.the]); for (const d of document.querySelectorAll('#qsgot details')) d.open = false; } if (r.het) api.done(); },
      });
      // the page has just moved to its text panel: bring the picture back into view
      requestAnimationFrame(() => { const q = box.querySelector('.qs'); if (q) q.scrollIntoView({ block: 'start', behavior: 'instant' }); });
      return { unmount: () => game.dong() };
    },
  };
}
})(typeof window !== 'undefined' ? window : globalThis);
