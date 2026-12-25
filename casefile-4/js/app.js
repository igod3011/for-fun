(() => {
'use strict';
// One engine for every case. All words, pictures and settings of a case come from js/data.js (built from ho-so/src/).

// ---------- data
const [KEY, PACK] = window.HO_SO, raw = atob(PACK), bytes = new Uint8Array(raw.length);
for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i) ^ KEY.charCodeAt(i % KEY.length) ^ (i * 31 & 255);
const D = JSON.parse(new TextDecoder().decode(bytes)), U = D.ui, H = U.helper;
const by = (a, k = 'id') => Object.fromEntries(a.map(x => [x[k], x]));
const card = by(D.cards), person = by(D.people), scene = by(D.scenes), quest = by(D.questions), ally = by(D.alibis, 'who');
const kinds = { vat: 'Vật chứng', giay: 'Giấy tờ', loi: 'Lời khai', suy: 'Suy luận' };
const LAST = D.chapters.length;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], app = $('#app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const paras = t => (Array.isArray(t) ? t : String(t || '').split('\n\n')).filter(Boolean).map(p => `<p>${p.replace(/\*(.+?)\*/g, '<i>$1</i>')}</p>`).join('');
const cap = s => s[0].toUpperCase() + s.slice(1);
const clock = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const mins = s => { if (typeof s === 'number') return s; const [h, m] = s.split(':').map(Number); return (h < U.day ? h + 24 : h) * 60 + m; };
const say = t => { const l = $('#live'); l.textContent = ''; setTimeout(() => l.textContent = String(t).replace(/<[^>]+>/g, ' '), 60); };
const calm = matchMedia('(prefers-reduced-motion:reduce)');

// ---------- save
const VER = 1; let canSave = true;
const blank = () => ({ v: VER, on: 0, ch: 0, cards: [], fresh: [], spots: {}, more: {}, qs: {}, asked: {}, broke: {}, q: {}, pins: {}, ans: {}, tries: 0, al: {}, apins: {}, hints: {}, hintN: 0, acc: 0, form: {}, fin: -1, finM: '', end: -1, note: '' });
let S = blank();
try {
  const t = localStorage.getItem(U.slot);
  if (t) { const o = JSON.parse(t); if (o && o.v === VER && Array.isArray(o.cards)) S = Object.assign(blank(), o); }
} catch (e) { S = blank(); try { localStorage.removeItem(U.slot); } catch (e2) { canSave = false; } }
S.cards = S.cards.filter(c => card[c]); S.fresh = S.fresh.filter(c => card[c]);
const save = () => { try { localStorage.setItem(U.slot, JSON.stringify(S)); canSave = true; } catch (e) { canSave = false; } };
if (canSave) save();

// ---------- conditions
const has = id => S.cards.includes(id);
const cond = x => x[0] === '!' ? !cond(x.slice(1)) : /^ch\d+$/.test(x) ? S.ch >= +x.slice(2) : x === 'alibi' ? D.alibis.every(a => S.al[a.who]) : x.startsWith('x:') ? !!S.broke[x.slice(2)] : quest[x] ? !!S.q[x] : has(x);
const met = n => !n || (Array.isArray(n) ? n : [n]).every(cond);
const give = ids => { const got = []; for (const id of ids || []) if (card[id] && !has(id)) { S.cards.push(id); if (card[id].k === 'vat' || card[id].k === 'giay') S.fresh.push(id); got.push(id); } save(); return got; };

// ---------- pictures
const pic = id => D.pic[id] || { x: 1, w: 3, h: 2, a: '' }, gone = new Set();
const file = (p, small) => 'images/' + (small && p.t ? p.t : p.f);
const blankPic = (p, name, small) => `<span class="nopic" style="aspect-ratio:${p.w}/${p.h}" ${small ? 'aria-hidden="true"' : `role="img" aria-label="${esc(name)}"`}>${small ? '' : `<span>${name}</span>`}</span>`;
// o.small = thumbnail, o.now = not lazy, o.name = what the placeholder says
const img = (id, alt = '', o = {}) => { const p = pic(id), f = file(p, o.small); return p.x || gone.has(f) ? blankPic(p, o.name || alt, o.small) : `<img src="${f}" width="${p.w}" height="${p.h}" alt="${esc(alt)}" ${o.now ? '' : 'loading="lazy"'} decoding="async" data-name="${esc(o.small ? '' : o.name || alt)}">`; };
document.addEventListener('error', e => {
  const t = e.target; if (!t || t.tagName !== 'IMG') return; const f = t.getAttribute('src'); gone.add(f);
  const big = Object.values(D.pic).find(p => p.t && 'images/' + p.t === f);
  if (big && !gone.has('images/' + big.f)) { t.src = 'images/' + big.f; return; }
  const d = document.createElement('div'); d.innerHTML = blankPic({ w: t.getAttribute('width') || 3, h: t.getAttribute('height') || 2 }, t.dataset.name || '', !t.dataset.name); t.replaceWith(d.firstChild);
}, true);
const zoomable = (id, name) => pic(id).x ? img(id, name) : `<button class="zoom" data-zoom="${id}" aria-label="Phóng to: ${esc(name)}">${img(id, pic(id).a || name, { name })}<i aria-hidden="true"><svg viewBox="0 0 32 32"><circle cx="14" cy="14" r="8"/><path d="M20 20l8 8M10 14h8M14 10v8"/></svg></i></button>`;
// portraits come in four moods
const MOOD = { binh: 1, canh: 2, cai: 3, vo: 4, dong: 2, gan: 3, guc: 4 };
const faceId = (base, mood) => { const want = base + '-' + (MOOD[mood] || 1); return pic(want).x ? base + '-1' : want; };
const face = (who, mood, alt, o = {}) => img(faceId('p-' + who, mood), alt === undefined && person[who] ? 'Chân dung ' + person[who].n : alt || '', { name: person[who] ? person[who].n : '', ...o });
const warm = who => { for (const m of [1, 2, 3, 4]) { const p = pic(`p-${who}-${m}`); if (!p.x) new Image().src = file(p); } };
const icon = { giay: '<path d="M8 4h11l6 6v18H8zM19 4v6h6M12 15h9M12 19h9M12 23h6"/>', suy: '<path d="M16 4a8 8 0 014.6 14.5c-.9.7-1.4 1.6-1.4 2.7v1.3h-6.4v-1.3c0-1.1-.5-2-1.4-2.7A8 8 0 0116 4zM13 26h6M14 29h4"/>', loi: '<path d="M5 6h22v15H15l-6 6v-6H5z"/>', vat: '<circle cx="14" cy="14" r="8"/><path d="M20 20l7 7"/>' };
const thumb = c => c.who ? `<span class="ph face">${face(c.who, 'binh', '', { small: 1, name: '' })}</span>` : c.i && !pic(c.i).x ? `<span class="ph">${img(c.i, '', { small: 1 })}</span>` : `<span class="ph ${c.k}"><svg viewBox="0 0 32 32" aria-hidden="true">${icon[c.k]}</svg></span>`;

// ---------- what is open
let view = 'cover', arg = null, ui = {};
const nav = [['map', 'Bản đồ', '<path d="M3 7l9-3 8 3 9-3v21l-9 3-8-3-9 3zM12 4v21M20 7v21"/>'], ['folk', 'Người', '<circle cx="11" cy="10" r="5"/><path d="M2 27c0-7 4-10 9-10s9 3 9 10M21 6a5 5 0 010 9M24 18c4 1 6 4 6 9"/>'], ['notes', 'Sổ tay', '<path d="M7 4h18v25H7zM11 4v25M15 11h7M15 16h7"/>'], ['think', 'Suy luận', '<circle cx="8" cy="8" r="4"/><circle cx="25" cy="13" r="4"/><circle cx="12" cy="25" r="4"/><path d="M12 9l9 3M10 12l1 9M15 22l7-6"/>'], ['hint', H.tab, '<path d="M4 5h24v17H16l-7 6v-6H4zM13 11a3 3 0 113 3v2M16 19v.2"/>']];
const parentOf = { map: 'map', scene: 'map', folk: 'folk', talk: 'folk', notes: 'notes', think: 'think', hint: 'hint', final: 'think' };
const openS = s => S.ch >= s.ch && met(s.needs);
const askable = q => q.ch <= S.ch && met(q.needs) && (!q.after || S.q[q.after]), openQs = () => D.questions.filter(q => askable(q) && !S.q[q.id]);
const shown = (s, i) => met(s.spots[i].needs), key = (s, i) => s.id + '.' + i;
const watching = p => p.type === 'quan-sat' && window.QUAN_SAT && D.quansat && D.quansat[p.qs];
const moreOpen = (s, i) => (s.spots[i].more || []).some((m, j) => met(m.needs) && !S.more[key(s, i) + '.' + j]);
// spot i: 'all' = never looked, 'new' = something left to do there, '' = nothing
const pend = (s, i) => !shown(s, i) ? '' : !S.spots[key(s, i)] ? 'all' : moreOpen(s, i) || (watching(s.spots[i]) && !(S.qs[key(s, i)] || {}).done) ? 'new' : '';
const newTopics = p => p.topics.filter(t => met(t.needs) && !S.asked[p.id + '.' + t.id]);
// a chapter opens when its question is solved together with openNeeds
const due = () => D.questions.some(q => q.open === S.ch + 1 && S.q[q.id] && (q.openNeeds || []).every(n => S.q[n]));

// everything that waits for the player, so that an action can say what it has opened elsewhere
const waiting = () => {
  const o = new Map();
  for (const s of D.scenes) if (openS(s)) s.spots.forEach((p, i) => { if (!shown(s, i)) return; if (!S.spots[key(s, i)]) o.set('s' + key(s, i), 'scene:' + s.id); (p.more || []).forEach((m, j) => { if (met(m.needs) && !S.more[key(s, i) + '.' + j]) o.set('m' + key(s, i) + '.' + j, 'scene:' + s.id); }); });
  for (const p of D.people) for (const t of newTopics(p)) o.set('t' + p.id + '.' + t.id, 'talk:' + p.id);
  for (const q of openQs()) o.set('q' + q.id, 'think');
  return o;
};
const opening = fn => { const a = waiting(); const r = fn(); const here = view === 'scene' || view === 'talk' ? view + ':' + arg : view; ui.opened = [...new Set([...waiting()].filter(([k]) => !a.has(k)).map(x => x[1]))].filter(x => x !== here); return r; };
const openedNote = () => !(ui.opened || []).length ? '' : `<div class="opened"><p>${U.words.opened}</p><div class="row">${ui.opened.map(x => { const [v, a] = x.split(':'); return `<button class="chip" ${v === 'scene' ? `data-scene="${a}"` : v === 'talk' ? `data-talk="${a}"` : 'data-go="think"'}>${v === 'scene' ? scene[a].n : v === 'talk' ? person[a].n : 'Suy luận'}</button>`; }).join('')}</div></div>`;

// where a card came from, for grouping
const origin = {}; for (const s of D.scenes) for (const p of s.spots) for (const id of [...(p.g || []), ...(p.more || []).flatMap(m => m.g || []), ...(p.qs && D.quansat && D.quansat[p.qs] && D.quansat[p.qs].gives || [])]) origin[id] = s.n;
for (const c of D.cards) if (c.who) origin[c.id] = 'Lời khai: ' + person[c.who].n; else if (c.k === 'suy') origin[c.id] = 'Suy luận của bạn'; else if (!origin[c.id]) origin[c.id] = 'Giấy tờ nhận thêm';
const order = [...new Set([...D.scenes.map(s => s.n), 'Giấy tờ nhận thêm', ...D.people.map(p => 'Lời khai: ' + p.n), 'Suy luận của bạn'])];
const groups = list => order.map(n => [n, list.filter(c => origin[c.id] === n)]).filter(g => g[1].length);
const flat = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const find = (list, q) => { const w = flat(q).split(/\s+/).filter(Boolean); return !w.length ? list : list.filter(c => { const t = flat(c.n + ' ' + origin[c.id] + ' ' + c.h.replace(/<[^>]+>/g, ' ')); return w.every(x => t.includes(x)); }); };

// ---------- frame
const shell = html => `<div class="shell"><header class="top"><b>${U.title}</b><span>Chương ${S.ch}: ${D.chapters[S.ch - 1].t}</span></header>
<nav class="nav" aria-label="Mục chính">${nav.map(([id, l, p]) => `<button data-go="${id}" ${parentOf[view] === id ? 'aria-current="page"' : ''}><svg viewBox="0 0 32 32" aria-hidden="true">${p}</svg><span>${l}</span>${id === 'notes' ? badge() : ''}</button>`).join('')}</nav>
${canSave ? '' : `<p class="warn">Trình duyệt không cho lưu. Bạn vẫn chơi được, nhưng đóng trang là mất ván này.</p>`}
<main id="main" tabindex="-1">${html}</main></div>`;
const badge = () => S.fresh.length ? `<span class="badge" aria-label="${S.fresh.length} mục chưa đọc">${S.fresh.length}</span>` : '';
const fixBadge = () => { const b = $('.nav [data-go=notes]'); if (!b) return; const o = $('.badge', b); if (o) o.remove(); b.insertAdjacentHTML('beforeend', badge()); };
const shut = h => `<div class="shell"><header class="top"><b>${U.title}</b><span>Hồ sơ đã khép</span></header><main id="main" tabindex="-1">${h}</main></div>`;
const page = (no, h, body, foot) => `<main class="page" id="main" tabindex="-1" style="--ch:${S.ch || 1}"><div class="sheet">${no ? `<p class="no">${no}</p>` : ''}<h1>${h}</h1>${body}<div class="row foot">${foot}</div></div></main>`;

const V = {
  cover: () => `<div class="cover">${img('bia', pic('bia').a, { now: 1, name: '' })}<main class="in" id="main" tabindex="-1"><p class="kick">${U.kick}</p><h1>${U.title}</h1><p>${U.blurb}</p>
<div class="row">${S.on ? `<button class="btn go" data-act="resume">Chơi tiếp</button><button class="btn" data-act="ask-reset">Chơi lại từ đầu</button>` : `<button class="btn go" data-act="start">${U.start}</button>`}</div>${canSave ? '' : '<p class="tiny">Trình duyệt đang chặn lưu trữ, ván chơi sẽ không được giữ lại.</p>'}</main></div>`,

  chapter: () => { const c = D.chapters[S.ch - 1]; return page('Chương ' + c.n, c.t, `<div class="read">${paras(c.x)}</div>${(c.g || []).length ? `<h2>Giấy tờ mới trong Sổ tay</h2>${c.g.map(gotCard).join('')}` : ''}${S.ch === 1 ? `<p class="read how">${U.how}</p>` : ''}`, `<button class="btn go" data-go="map">${S.ch === 1 ? U.enter : 'Tiếp tục'}</button>`); },

  map: () => {
    const left = (s, k) => s.spots.filter((p, i) => k ? pend(s, i) === k : pend(s, i)).length;
    const tell = s => !openS(s) ? U.words.closed : [left(s, 'all') && `còn ${left(s, 'all')} chỗ chưa xem`, left(s, 'new') && '<b class="new">có thứ mới</b>'].filter(Boolean).join(', ') || 'đã xem hết';
    const mark = s => { const l = D.scenes.filter(x => x.x === s.x && x.y === s.y && openS(x)), done = openS(s) && l.every(x => !left(x)), fresh = l.some(x => left(x, 'new')); return `<button class="place ${s.lab || 'b'} ${done ? 'done' : ''} ${fresh ? 'fresh' : ''} ${openS(s) ? '' : 'shut'}" style="--x:${s.x};--y:${s.y}" data-scene="${s.id}" aria-label="${esc(s.n)}${openS(s) ? fresh ? ', có thứ mới' : '' : ', ' + U.words.closed}"><i></i><b aria-hidden="true">${s.short || s.n}</b></button>`; };
    return shell(`${duelNote()}<div class="split"><div class="chart ${turn()}"><div>${mapPic()}${(U.mapNames || []).map(([x, y, n]) => `<b class="pname" aria-hidden="true" style="--x:${x};--y:${y}">${n}</b>`).join('')}${D.scenes.filter(s => !s.sub).map(mark).join('')}</div>${mapNote()}</div>
<section class="panel"><h1>${U.words.where}</h1><ul class="list">${D.scenes.filter(s => openS(s) || !s.sub).map(s => `<li><button class="${s.sub ? 'sub' : ''}" data-scene="${s.id}"><b>${s.n}</b><small>${tell(s)}</small></button></li>`).join('')}</ul></section></div>`);
  },

  scene: () => {
    const s = scene[arg], cur = ui.spot, sp = s.spots[cur], id = s.alt && met(s.alt.needs) ? s.i2 : s.i, watch = sp && watching(sp);
    const got = ids => (ids || []).filter(has).map(x => evid(x, (ui.just || []).includes(x))).join(''), no = i => s.spots.slice(0, i).filter((_, k) => shown(s, k)).length + 1;
    const left = watch ? `<div class="watch" id="qs" data-key="${key(s, cur)}"></div>` : `<div class="scene">${img(id, pic(id).a || s.n, { now: 1, name: s.n })}${s.spots.map((p, i) => !shown(s, i) ? '' : `<button class="spot ${S.spots[key(s, i)] ? 'done' : ''} ${pend(s, i) === 'new' ? 'fresh' : ''} ${p.x > 66 ? 'er' : p.x < 34 ? 'el' : ''} ${p.y < 20 ? 'eb' : ''}" style="left:${p.x}%;top:${p.y}%" data-spot="${i}" aria-pressed="${cur === i}" aria-label="${esc(p.l)}${pend(s, i) === 'new' ? ', có thứ mới' : ''}"><i>${no(i)}</i><span aria-hidden="true">${p.l}</span></button>`).join('')}${pic(id).x ? '' : `<button class="big" data-zoom="${id}" aria-label="Phóng to cả cảnh"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="14" cy="14" r="8"/><path d="M20 20l8 8M10 14h8M14 10v8"/></svg></button>`}</div>`;
    const more = sp ? (sp.more || []).map((m, j) => { if (!met(m.needs)) return ''; const k = key(s, cur) + '.' + j; return S.more[k] ? `${m.t ? `<div class="read">${paras(m.t)}</div>` : ''}${got(m.g)}` : `<button class="btn act" data-more="${j}">${m.l}</button>`; }).join('') : '';
    return shell(`<div class="head"><h1>${s.n}</h1><button class="btn" data-go="map">Về bản đồ</button></div><div class="split">${left}
<section class="panel" id="panel" tabindex="-1">${sp ? `<h2>${sp.l}</h2><div class="read">${paras(sp.t)}</div>${watch ? '<div id="qsgot"></div>' : got(sp.g)}${more}${openedNote()}<p class="end"><button class="link" data-spot="-1">Nhìn lại cả cảnh</button></p>` : `<div class="read">${paras(s.intro)}</div><ul class="list">${s.spots.map((p, i) => !shown(s, i) ? '' : `<li><button data-spot="${i}"><b><i class="num">${no(i)}</i>${S.spots[key(s, i)] ? p.l : 'Chưa xem'}</b><small>${{ all: '', new: '<b class="new">có thứ mới</b>', '': 'đã xem' }[pend(s, i)]}</small></button></li>`).join('')}</ul>`}</section></div>`);
  },

  folk: () => shell(`<h1>Hỏi chuyện</h1><p class="lead">Chọn người muốn gặp. Có đầu mối mới thì quay lại, họ sẽ nói thêm.</p><div class="folk">${D.people.map(p => { const n = newTopics(p).length; return `<button data-talk="${p.id}">${face(p.id, rest(p), '')}<span class="cap"><b>${p.n}</b><small>${p.role}</small>${n ? `<small class="new">${n} câu chưa hỏi</small>` : ''}</span></button>`; }).join('')}</div>`),

  talk: () => {
    const p = person[arg], ts = p.topics.filter(t => met(t.needs)), st = S.cards.some(i => card[i].who === p.id), hi = [...(p.hi || [])].reverse().find(x => met(x.needs)), now = ui.say || { a: hi ? hi.a : p.hello, m: hi && hi.m || rest(p) };
    return shell(`<div class="talk"><div class="who">${face(p.id, now.m, undefined, { now: 1 })}<div><h1>${p.n}</h1><p>${p.role}</p><p class="bio">${p.bio}</p>${(p.them || []).filter(x => met(x.needs)).map(x => `<p class="bio">${x.t}</p>`).join('')}</div></div><div>
<div class="say panel" id="panel" tabindex="-1">${now.q ? `<p class="asked">${now.q}</p>` : ''}<div class="read">${paras(now.a)}</div>${(now.got || []).map(id => card[id].who ? stmt(id) : evid(id, true)).join('')}${openedNote()}</div>
<div class="row two"><button class="btn" data-act="show">Đưa vật chứng</button><button class="btn go" data-act="break" ${st ? '' : 'disabled'}>Đối chất lời khai</button></div>
<section class="panel"><h2>Hỏi</h2><ul class="asks">${ts.map(t => `<li><button data-topic="${t.id}" class="${S.asked[p.id + '.' + t.id] ? 'old' : ''}"><i></i>${t.q}${S.asked[p.id + '.' + t.id] ? '<span class="sr"> (đã hỏi)</span>' : ''}</button></li>`).join('')}</ul></section>
<p class="end"><button class="link" data-go="folk">Gặp người khác</button></p></div></div>`);
  },

  notes: () => {
    const f = ui.f || 'all';
    return shell(`<h1>Sổ tay</h1><div class="tabs">${[['all', 'Tất cả'], ...Object.entries(kinds), ['mine', 'Ghi chú của tôi']].map(([k, l]) => `<button aria-pressed="${f === k}" data-f="${k}">${l}${k === 'mine' ? '' : ` <small>${k === 'all' ? S.cards.length : S.cards.filter(i => card[i].k === k).length}</small>`}</button>`).join('')}</div>
${f === 'mine' ? `<section class="panel"><label for="note">Viết gì tùy bạn, tự lưu.</label><textarea id="note">${esc(S.note)}</textarea></section>` : S.cards.length ? `<input type="search" class="search" id="nq" placeholder="Tìm trong Sổ tay" aria-label="Tìm trong Sổ tay" value="${esc(ui.nq || '')}"><div id="nlist">${noteList()}</div>` : '<p class="read panel">Chưa có gì ở đây. Bắt đầu từ bản đồ: chọn một nơi rồi xem từng chỗ.</p>'}`);
  },

  think: () => {
    const t = ui.t || 'q', tabs = [['q', 'Câu hỏi'], ...(S.ch >= D.board.ch ? [['al', 'Bảng giờ']] : []), ...(S.ch >= D.accuse.ch ? [['ac', 'Buộc tội']] : [])];
    return shell(`<h1>Suy luận</h1><div class="tabs">${tabs.length > 1 ? tabs.map(([k, l]) => `<button aria-pressed="${t === k}" data-t="${k}">${l}</button>`).join('') : ''}</div>${{ q: thinkQ, al: thinkAl, ac: thinkAc }[t]()}`);
  },

  hint: () => {
    const h = nextHint(), lv = h ? S.hints[h.until] || 0 : 3, open = D.scenes.filter(openS), sum = f => open.reduce((n, s) => n + s.spots.filter((_, i) => f(s, i)).length, 0);
    return shell(`<div class="talk"><div class="who">${img(faceId(H.p, 'binh'), 'Chân dung ' + H.n, { now: 1, name: H.n })}<div><h1>${H.n}</h1><p>${H.role}</p><p class="bio">${H.bio}</p></div></div><div><div class="say panel" id="panel" tabindex="-1"><div class="read">${!h ? paras(H.done) : lv ? h.h.slice(0, lv).map((x, i) => paras(i === 2 ? `<b>${H.third}</b> ` + x : x)).join('') : paras(H.first)}</div></div>
<div class="row two">${h && lv < 3 ? `<button class="btn go" data-act="hint">${H.ask[lv]}</button>` : `<p>${h ? H.spent : ''}</p>`}</div>
<section class="panel"><h2>Tình hình</h2><p>Đã trả lời ${Object.keys(S.q).length}/${D.questions.filter(askable).length} câu hỏi đã mở. Đã xem ${sum((s, i) => S.spots[key(s, i)] && shown(s, i))}/${sum(shown)} chỗ. Đã ${H.count} ${S.hintN} lần.</p></section>
<p class="end"><button class="link" data-act="cover">Về màn hình đầu</button></p></div></div>`);
  },

  final: () => {
    const F = D.final, st = F.steps[S.fin], m = ui.fb, who = culprit();
    const settled = F.steps.slice(0, S.fin).map(x => `<li>${cap(x.done)}.</li>`).join('');
    if (!st) return shell(`<div class="final"><h1>${F.t}</h1><div class="duel">${face(who, 'vo', undefined, { now: 1 })}<div class="said panel read" id="panel" tabindex="-1">${m ? paras(m.t) : ''}${paras(F.last)}</div></div>${F.i ? `<div class="scene still">${img(F.i, pic(F.i).a, { name: F.t, now: 1 })}</div>` : ''}<div class="row two"><button class="btn go" data-act="end">${F.cta}</button></div></div>`);
    return shell(`<div class="final"><h1>${F.t}</h1><div id="panel" tabindex="-1">${S.fin === 0 && !m ? `<div class="read panel">${paras(F.intro)}</div>` : ''}${m ? (m.good ? `<div class="read panel won">${paras(m.t)}</div>` : `<div class="fb" role="alert">${paras(m.t)}</div>`) : ''}</div>
<div class="duel">${face(who, m && !m.good ? 'cai' : st.m || 'cai', undefined, { now: 1 })}<div class="said panel read">${paras(st.say)}</div></div>
<p class="ask">${st.ask}</p><div class="row two"><button class="btn go" data-act="answer">Chọn vật chứng</button><button class="btn" data-go="map">Tạm dừng, tìm thêm</button><button class="btn" data-act="withdraw">Rút lời buộc tội</button></div>
<p class="step-no"><i style="--p:${S.fin / F.steps.length}"></i>Bước ${S.fin + 1} trên ${F.steps.length}. Tạm dừng thì lúc quay lại vẫn ở bước này.</p>
${settled ? `<section class="panel settled"><h2>Đã chứng minh</h2><ul>${settled}</ul></section>` : ''}</div>`);
  },
  ending: () => endingView(),
};
const mapPic = end => U.map ? `<div class="plan" role="img" aria-label="${esc(U.mapAlt)}">${end && U.mapEnd || U.map}</div>` : img('bando', U.mapAlt, { now: 1, name: '' });
const turn = () => U.map && U.turn ? 'turn' : '';
const mapNote = () => U.mapNote ? `<p class="mnote wide">${U.mapNote}</p><p class="mnote tall">${U.mapNoteTall || U.mapNote}</p>` : '';
const culprit = () => D.accuse.fields.find(f => f.type === 'people').ok;
// the face somebody goes back to: calm at first, then the mood of the last statement of theirs that broke
const rest = p => S.mood && S.mood[p.id] || p.m || 'binh';
// the showdown can be left at any step; this line brings the player back to it
const duelNote = () => S.fin < 0 ? '' : `<div class="duelnote panel"><p>Đang dở cuộc đối mặt, bước ${Math.min(S.fin + 1, D.final.steps.length)} trên ${D.final.steps.length}.</p><button class="btn go" data-go="final">${D.final.back}</button></div>`;
function noteList() {
  const f = ui.f || 'all', list = find(S.cards.map(i => card[i]).filter(c => f === 'all' || c.k === f).reverse(), ui.nq || ''), fresh = list.filter(c => S.fresh.includes(c.id));
  const grid = l => `<ul class="cards">${l.map(c => `<li><button data-card="${c.id}">${thumb(c)}<span class="cap"><b>${c.n}</b><small class="${S.fresh.includes(c.id) ? 'new' : ''}">${S.fresh.includes(c.id) ? 'Mới, chưa đọc' : kinds[c.k]}</small></span></button></li>`).join('')}</ul>`;
  return !list.length ? '<p class="read panel">Không có mục nào khớp.</p>' : (fresh.length ? `<h2 class="gh">Chưa đọc<small>${fresh.length}</small></h2>${grid(fresh)}` : '') + groups(list.filter(c => !fresh.includes(c))).map(([n, l]) => `<h2 class="gh">${n}<small>${l.length}</small></h2>${grid(l)}`).join('');
}
const seen = id => { if (S.fresh.includes(id)) { S.fresh = S.fresh.filter(x => x !== id); save(); } };
// a statement is read where it is spoken; the notebook keeps a copy
const stmt = id => `<div class="stmt read stack">${card[id].h}</div><p class="kept">Đã ghi vào Sổ tay: ${card[id].n}</p>`;
const gotCard = id => { const c = card[id]; return `<button class="gotcard" data-card="${id}">${thumb(c)}<span><b>${c.n}</b><small>${kinds[c.k]}. Bấm để đọc.</small></span></button>`; };
const body = c => `${c.i ? zoomable(c.i, c.n) : ''}<div class="read stack">${c.h}</div>`;
const evid = (id, open) => { const c = card[id]; if (open) seen(id); return `<details class="evid" data-ev="${id}" ${open ? 'open' : ''}><summary>${c.n}</summary><div class="ebody">${body(c)}<p class="kept">${kinds[c.k]}, đã ghi vào Sổ tay.</p></div></details>`; };

// ---------- questions
const pinRow = (list, act, quiet) => `<div class="pins">${list.map(id => `<span class="pin"><button data-card="${id}">${card[id].n}</button><button class="del" data-unpin="${id}" data-in="${act}" aria-label="Gỡ ${esc(card[id].n)}">×</button></span>`).join('')}<button class="${quiet ? 'addpin' : 'btn'}" data-pin="${act}">${list.length ? 'Ghim thêm' : 'Ghim đầu mối'}</button></div>`;
const timeBox = (id, a, v) => `<div class="time"><div class="row"><button class="step" data-step="-10" data-for="${id}" aria-label="Lùi 10 phút">−10</button><button class="step" data-step="-1" data-for="${id}" aria-label="Lùi 1 phút">−1</button><output for="r-${id}" id="o-${id}">${clock(v)}</output><button class="step" data-step="1" data-for="${id}" aria-label="Tới 1 phút">+1</button><button class="step" data-step="10" data-for="${id}" aria-label="Tới 10 phút">+10</button></div><input type="range" id="r-${id}" data-range="${id}" min="${a.min}" max="${a.max}" value="${v}" aria-label="Giờ" aria-valuetext="${clock(v)}"></div>`;
const radios = (n, opts, v) => `<div class="opts" role="radiogroup">${opts.map(([k, l]) => `<label><input type="radio" name="${n}" value="${k}" ${v === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
const folkOpts = () => D.people.map(p => [p.id, p.n]);
const fbox = (id, title) => ui.fb && ui.fbq === id ? `<div class="fb" role="alert">${title ? `<p><b>${title}</b></p>` : ''}${paras(ui.fb)}</div>` : '';
function thinkQ() {
  const qs = D.questions.filter(askable), solved = qs.filter(q => S.q[q.id]), todo = openQs();
  const cur = ui.q === undefined ? (todo[0] || {}).id : ui.q;
  const one = q => {
    const ok = S.q[q.id], op = cur === q.id, pins = S.pins[q.id] || [], a = q.ans;
    return `<section class="q ${ok ? 'ok' : ''}" id="q-${q.id}"><button data-q="${q.id}" aria-expanded="${op}"><b>${q.n}</b><small>${ok ? 'Đã rõ' : 'Chưa rõ'}</small></button>${op ? `<div class="bd">${ok ? `<div class="read"><p>${q.done}</p></div>${pinList(pins)}` : `<p class="read">${q.p}</p>${a.type === 'time' ? timeBox(q.id, a, S.ans[q.id] || a.min) : radios(q.id, a.opts === 'people' ? folkOpts() : a.opts, S.ans[q.id])}${pinRow(pins, 'q:' + q.id)}${fbox(q.id)}<button class="btn go" data-try="${q.id}">Trả lời</button>`}</div>` : ''}</section>`;
  };
  return (solved.length ? '' : '<p class="lead">Mỗi câu hỏi cần một câu trả lời, kèm đầu mối làm chứng. Chọn câu trả lời, ghim đầu mối từ Sổ tay, rồi bấm Trả lời.</p>') + todo.map(one).join('')
    + (todo.length ? '' : S.ch < D.accuse.ch ? '<p class="read panel">Chưa có câu hỏi mới. Đi xem thêm và hỏi thêm.</p>' : `<div class="read panel"><p>Bạn đã trả lời hết các câu hỏi. ${S.fin >= 0 ? '' : 'Giờ thì xem <button class="link" data-t="al">Bảng giờ</button>, hoặc sang <button class="link" data-t="ac">Buộc tội</button>.'}</p></div>${duelNote()}`)
    + (solved.length ? `<details class="solved" ${ui.solved || solved.some(q => q.id === cur) ? 'open' : ''}><summary>Đã rõ (${solved.length})</summary>${solved.map(one).join('')}</details>` : '');
}
const pinList = pins => pins.length ? `<div class="pins">${pins.map(id => `<span class="pin"><button data-card="${id}">${card[id].n}</button></span>`).join('')}</div>` : '';
// every group needs its own card
const covers = (need, pins, i = 0, used = []) => i === need.length || need[i].some(c => pins.includes(c) && !used.includes(c) && covers(need, pins, i + 1, [...used, c]));
const NOPIN = 'Bạn chưa ghim đầu mối nào. Trả lời mà không có đầu mối thì mới chỉ là đoán.';
function judge(o, pins) {
  if (!pins.length) return NOPIN;
  const known = new Set([...o.need.flat(), ...(o.extra || [])]), odd = pins.filter(p => !known.has(p));
  const miss = o.need.findIndex((g, i) => !covers(o.need.slice(0, i + 1), pins));
  if (miss >= 0) return o.miss[Math.min(miss, o.miss.length - 1)];
  if (odd.length > 1 || (odd.length && pins.length > 4)) return H.odd.replace('{n}', odd.length);
  return '';
}
// the answer is judged before the evidence, and a wrong answer never hears about the right one
function wrongText(q, v) {
  const a = q.ans; if (a.type === 'time') return v < a.ok[0] ? q.early : v > a.ok[1] ? q.late : '';
  return a.ok.includes(v) ? '' : (q.wrongs && q.wrongs[v]) || q.wrongAns;
}
function tryQ(id) {
  const q = quest[id], pins = S.pins[id] || [], a = q.ans; let v = S.ans[id]; if (a.type === 'time' && v === undefined) v = a.min;
  if (S.q[id]) return;
  const fb = v === undefined ? 'Bạn chưa chọn câu trả lời.' : !pins.length ? NOPIN : wrongText(q, v) || judge(q, pins);
  if (fb) { S.tries++; ui.fb = fb; ui.fbq = id; save(); return draw('.fb'); }
  S.ans[id] = v; opening(() => { S.q[id] = 1; give(q.g); }); ui.fb = null; ui.q = id; save(); say('Đúng. ' + q.done);
  const next = due(), op = ui.opened; draw(); ui.opened = op;
  popup('Lập luận chắc', `<div class="read"><p>${q.done}</p></div>${(q.g || []).map(stmt).join('')}${next ? '' : openedNote()}`, next ? 'Đi tiếp' : 'Đóng', () => { ui.opened = null; if (due()) openChapter(); else { ui.q = undefined; ui.solved = 0; draw('#main'); } });
}
const openChapter = () => { S.ch++; give(D.chapters[S.ch - 1].g); save(); go('chapter'); };

// ---------- alibi board
const T0 = mins(D.board.t0), T1 = mins(D.board.t1), pc = m => (Math.min(T1, Math.max(T0, m)) - T0) / (T1 - T0) * 100;
const scaleMarks = () => { const n = D.board.marks || 5, out = []; for (let i = 0; i <= n; i++) out.push(clock(Math.round(T0 + (T1 - T0) * i / n))); return out; };
const boardOpen = () => met(D.board.needs);
function thinkAl() {
  if (!boardOpen()) return `<div class="panel"><p class="read">${D.board.lock}</p></div><p class="end"><button class="btn go" data-t="q">Về các câu hỏi</button></p>`;
  const n = D.alibis.filter(a => S.al[a.who]).length;
  return `<div class="panel"><p class="read">${D.board.t}</p><p class="read">Ghim đầu mối cho từng người, rồi nói lời khai của họ tin được hay không.</p>
<div class="legend"><span><i class="s"></i>${D.board.legend.s}</span><span><i class="w"></i>${D.board.legend.w}</span></div><p>Đã xét ${n}/${D.alibis.length} người.</p></div>` + D.alibis.map(a => {
    const p = person[a.who], r = S.al[a.who], pins = S.apins[a.who] || [], cl = a.claim2 && has(a.claim2[0]) ? 'Đã khai lại: ' + a.claim2[1] : a.claim, seg = a.claim2 && a.claim2[2] && has(a.claim2[0]) ? a.claim2[2] : a.seg;
    return `<section class="ally panel ${r ? (a.ok ? 'ok' : 'no') : ''}" id="al-${a.who}"><div class="hd">${face(a.who, r && !a.ok ? 'canh' : 'binh', '', { small: 1 })}<div><h3>${p.n}</h3><p>${cl}</p></div>${r ? `<span class="stamp ${a.ok ? 'ok' : 'no'}">${a.ok ? 'Tin được' : 'Không tin được'}</span>` : ''}</div>
<div class="bar" aria-hidden="true">${(seg || []).map(([x, y]) => `<span class="s" style="left:${pc(mins(x))}%;width:${pc(mins(y)) - pc(mins(x))}%"></span>`).join('')}<span class="w" style="left:${pc(mins(D.board.a))}%;width:${pc(mins(D.board.b)) - pc(mins(D.board.a))}%"></span></div><div class="scale" aria-hidden="true">${scaleMarks().map(x => `<span>${x}</span>`).join('')}</div>
${r ? `<p class="read">${a.done}</p>${pinList(pins)}` : `${pinRow(pins, 'a:' + a.who, 1)}${fbox(a.who)}<div class="row two"><button class="btn" data-al="1" data-who="${a.who}">Tin được</button><button class="btn" data-al="0" data-who="${a.who}">Không tin được</button></div>`}</section>`;
  }).join('');
}
function tryAl(who, v) {
  const a = ally[who], pins = S.apins[who] || []; if (S.al[who]) return;
  let fb = ''; if (a.first && a.claim2 && !has(a.claim2[0])) fb = a.first;
  fb = fb || (!pins.length ? NOPIN : v !== a.ok ? a.wrong : judge(a, pins));
  if (fb) { S.tries++; ui.fb = fb; ui.fbq = who; save(); return draw('#al-' + who + ' .fb'); }
  S.al[who] = 1; ui.fb = null; save(); say(a.done); draw('#al-' + who);
}

// ---------- accusation
const fopts = f => f.type === 'people' ? [...folkOpts(), ...(f.more || [])] : f.opts;
function thinkAc() {
  const f = S.form, A = D.accuse, sel = k => f[k] && card[f[k]] ? `<div class="pins"><span class="pin"><button data-card="${f[k]}">${card[f[k]].n}</button></span><button class="btn" data-fpick="${k}">Đổi</button></div>` : `<div class="pins"><button class="btn" data-fpick="${k}">Chọn từ Sổ tay</button></div>`;
  if (S.fin >= 0) return `${duelNote()}<p class="end"><button class="btn" data-act="withdraw">Rút lời buộc tội</button></p>`;
  if (!met(A.needs)) return `<div class="panel"><p class="read">${((A.locks || []).find(l => met(A.needs.filter(n => !A.locks.some(k => k[0] === n))) && !cond(l[0])) || [0, A.lock])[1]}</p></div><p class="end"><button class="btn go" data-t="q">Về các câu hỏi</button></p>`;
  return `<div class="panel"><p class="read">${A.t}</p>
${A.fields.map(x => `<div class="field"><h3>${x.l}</h3>${x.type === 'time' ? timeBox('acc-' + x.id, x, f[x.id] || x.min) : radios('acc-' + x.id, fopts(x), f[x.id])}</div>`).join('')}
${Object.entries(A.cards).map(([k, c]) => `<div class="field"><h3>${c.l}</h3>${sel(k)}</div>`).join('')}
${fbox('acc', 'Chỗ còn hở')}<button class="btn go" data-act="accuse">Buộc tội</button>${S.acc ? `<p class="kept">Đã buộc tội sai ${S.acc} lần.</p>` : ''}</div>`;
}
function accuse() {
  const f = S.form, A = D.accuse, lost = [...A.fields.filter(x => x.type !== 'time' && !f[x.id]).map(x => x.short), ...Object.keys(A.cards).filter(k => !f[k]).map(k => A.cards[k].short)];
  const tell = t => { ui.fb = t; ui.fbq = 'acc'; save(); draw('.fb'); };
  if (S.fin >= 0) return; if (lost.length) return tell('Lời buộc tội còn thiếu: ' + lost.join('; ') + '.');
  let fb = '';
  for (const id of A.order) {
    const x = A.fields.find(y => y.id === id), v = f[id] === undefined && x.type === 'time' ? x.min : f[id];
    if (x.type === 'time') { if (v < x.ok[0] || v > x.ok[1]) { const n = (x.nos || []).find(z => v <= z.to); fb = (n ? n.t : v < x.ok[0] ? x.early : x.late).replace('{t}', clock(v)); } }
    else if (v !== x.ok) { const o = fopts(x).find(z => z[0] === v); fb = (x.no[v] || x.no['*']).replace('{c}', o ? o[1] : ''); }
    if (fb) break;
  }
  if (!fb) for (const k in A.cards) if (!A.cards[k].ok.includes(f[k])) { const c = A.cards[k]; fb = (c.nos && c.nos[f[k]] || c.no).replace('{c}', card[f[k]].n); break; }
  if (fb) { if (++S.acc % 3 === 0) { for (const k in A.cards) delete f[k]; fb += '\n\n' + A.again; } return tell(fb); }
  S.fin = 0; ui.fb = null; save(); go('final');
}

// ---------- hints
const hintDone = u => u === 'end' ? S.fin >= 0 : cond(u);
const nextHint = () => D.hints.find(h => !hintDone(h.until));

// ---------- ending
const T = D.truth, spotAt = {}; for (const s of D.scenes) spotAt[s.id] = [s.x, s.y, s.short || s.n]; for (const k in T.places || {}) spotAt[k] = [T.places[k][0], T.places[k][1], T.places[k][2] || (spotAt[k] || [])[2]];
const used = new Set(Object.values(T.at).flat().map(x => x[1]));
const placeNames = () => [...used].filter(k => spotAt[k]).map(k => `<b class="pname" style="--x:${spotAt[k][0]};--y:${spotAt[k][1]};--dy:-16">${spotAt[k][2] || ''}</b>`).join('');
const slot = k => [[0, -36, 36][k % 3], 12 + Math.floor(k / 3) * 36]; // pixels: rows of three under the name
function endingView() {
  const E = D.ending, n = S.end, nextB = l => `<button class="btn go" data-act="end-next">${l}</button>`;
  if (n === 0) return page('', E.t, `<div class="duel">${face(culprit(), 'vo', undefined, { now: 1 })}<div class="read">${paras(E.confess.slice(0, 2))}</div></div><div class="read">${paras(E.confess.slice(2))}</div>`, nextB(E.next1 || 'Dựng lại đêm ấy'));
  if (n === 1) {
    const st = T.steps, i = Math.min(ui.i || 0, st.length - 1), at = w => { let p = T.at[w][0][1]; for (const [t, pl] of T.at[w]) if (mins(t) <= mins(st[i][0])) p = pl; return p; };
    const cnt = {}, dots = Object.keys(T.at).map(w => { const p = at(w); if (!spotAt[p]) return ''; const [x, y] = spotAt[p], [dx, dy] = slot(cnt[p] = p in cnt ? cnt[p] + 1 : 0); return `<span class="dot ${!person[w] ? 'v' : ''}" data-w="${w}" style="--x:${x};--y:${y};--dx:${dx};--dy:${dy}">${!person[w] ? T.deadLetter : face(w, 'binh', person[w].n, { small: 1 })}</span>`; }).join('');
    return shut(`<h1>${E.next1 || 'Dựng lại đêm ấy'}</h1><div class="split"><div class="chart recap ${turn()}"><div>${mapPic(1)}${placeNames()}${dots}</div></div><section class="panel"><p class="bigclock">${clock(mins(st[i][0]))}</p><p class="read stepx" id="panel" tabindex="-1">${st[i][1]}</p><div class="row"><button class="btn" data-rep="-1" ${i ? '' : 'disabled'}>Lùi</button>${i < st.length - 1 ? '<button class="btn go" data-rep="1">Tiếp</button>' : `<button class="btn go" data-act="end-next">${E.epiT || 'Sau đêm ấy'}</button>`}<span>${i + 1}/${st.length}</span></div><p class="kept">${T.dot || E.dot || ''}</p></section></div>`);
  }
  if (n === 2) return page('', E.epiT || 'Sau đêm ấy', `<div class="read">${paras(E.epi)}</div>`, nextB('Xem lại các đầu mối'));
  const all = D.cards.filter(c => c.k !== 'suy' && c.y), seenC = all.filter(c => has(c.id)), miss = all.filter(c => !has(c.id) && !c.opt), li = c => `<li><h3>${c.n}</h3>${c.key ? '<span class="stamp ok">Then chốt</span>' : ''}<p>${c.y}</p></li>`;
  return shut(`<h1>Các đầu mối</h1><ul class="stats"><li><b>${seenC.length}</b>/${seenC.length + miss.length} đầu mối đã thấy</li><li><b>${S.acc}</b> lần buộc tội sai</li><li><b>${S.tries}</b> lần thử chưa đúng</li><li><b>${S.hintN}</b> lần ${H.count}</li></ul>
${miss.length ? `<h2>Bạn đã bỏ sót</h2><ul class="ledger panel">${miss.map(li).join('')}</ul>` : '<p class="read panel">Bạn không bỏ sót đầu mối nào.</p>'}<h2>Bạn đã thấy</h2><ul class="ledger panel">${seenC.map(li).join('')}</ul>
<section class="note"><h2>${E.source.t}</h2><div class="read">${paras(E.source.x)}</div></section>
<div class="row two"><button class="btn" data-act="end-back">Xem lại bản dựng</button><button class="btn" data-act="ask-reset">Chơi lại từ đầu</button></div>`);
}

// ---------- draw
let live = null; // the running observation module
function unwatch() { if (live) { try { live.h && live.h.unmount && live.h.unmount(); } catch (e) { console.error(e); } live = null; } }
function draw(focus) {
  const old = new Map(); for (const i of $$('img', app)) { const s = i.getAttribute('src'); old.set(s, [...(old.get(s) || []), i]); }
  const dots = new Map($$('.dot', app).map(d => [d.dataset.w, d.getAttribute('style')])), tab = $('.tabs'), sx = tab ? tab.scrollLeft : 0, box = live && live.box;
  const t = document.createElement('template'); t.innerHTML = V[view]();
  // pictures already on the page are moved, not loaded again, so nothing blinks
  for (const n of $$('img', t.content)) { const o = (old.get(n.getAttribute('src')) || []).shift(); if (o && o.complete && o.naturalWidth) { for (const a of ['alt', 'class', 'width', 'height', 'data-name']) n.hasAttribute(a) ? o.setAttribute(a, n.getAttribute(a)) : o.removeAttribute(a); n.replaceWith(o); } }
  const qs = $('#qs', t.content); if (qs && live && live.key === qs.dataset.key) qs.replaceWith(box); else unwatch();
  app.replaceChildren(t.content);
  if ($('.tabs')) $('.tabs').scrollLeft = sx;
  for (const d of $$('.dot', app)) { const o = dots.get(d.dataset.w); if (!o) continue; const now = d.getAttribute('style'); d.setAttribute('style', o + ';transition:none'); d.offsetWidth; d.setAttribute('style', now); }
  for (const e of $$('.evid', app)) e.addEventListener('toggle', () => { if (e.open) { seen(e.dataset.ev); fixBadge(); } });
  fixBadge(); if ($('#qs') && !live) watch();
  if (focus) { const e = $(focus); if (e) { if (!e.hasAttribute('tabindex') && !/^(BUTTON|INPUT)$/.test(e.tagName)) e.tabIndex = -1; e.focus({ preventScroll: true }); reveal(e); } }
}
// scroll only if needed, and never under the bars
function reveal(e) { const r = e.getBoundingClientRect(), top = innerWidth >= 960 ? 104 : 8, low = innerWidth < 960 ? 84 : 12, h = innerHeight - top - low; if (r.top < top || r.bottom > innerHeight - low) scrollTo({ top: scrollY + (r.height > h * .8 ? r.top - top : r.top - top - (h - r.height) / 2), behavior: 'instant' }); }

// close observation (js/quan-sat.js, see ho-so/hop-dong.md section 8)
function watch() {
  const box = $('#qs'), s = scene[arg], i = ui.spot, sp = s.spots[i], k = key(s, i), st = () => S.qs[k] = S.qs[k] || { state: {} };
  const paint = just => { const g = $('#qsgot'); if (g) g.innerHTML = [...(D.quansat[sp.qs].gives || []), ...(sp.g || [])].filter((x, n, a) => has(x) && a.indexOf(x) === n).map(x => evid(x, just.includes(x))).join('') + openedNote(); fixBadge(); };
  const add = ids => { const got = opening(() => give(ids)); paint(got); if (got.length) say('Đã ghi vào Sổ tay: ' + got.map(x => card[x].n).join(', ')); return got; };
  live = { key: k, box, h: null };
  const api = { state: st().state, save: x => { st().state = x; save(); }, give: add, has: cond, done: () => { if (!st().done) { st().done = 1; save(); add(sp.g || []); } }, img: (id, alt) => img(id, alt, { now: 1 }), pic: id => ({ src: file(pic(id)), w: pic(id).w, h: pic(id).h, missing: !!pic(id).x }), say, zoom, reduced: calm.matches, clock, mins };
  try { live.h = window.QUAN_SAT.mount(box, D.quansat[sp.qs], api) || {}; paint([]); }
  catch (e) { console.error(e); live = null; opening(() => give([...(D.quansat[sp.qs].gives || []), ...(sp.g || [])])); st().done = 1; save(); box.remove(); paint([]); }
}

// ---------- moving about; the browser's back button works
const okView = (v, a) => v === 'cover' || (S.on && S.ch && (S.end >= 0 ? v === 'ending' : v === 'scene' ? scene[a] && openS(scene[a]) : v === 'talk' ? person[a] : v === 'final' ? S.fin >= 0 : v === 'chapter' || parentOf[v]));
const mark = fn => { try { fn(); } catch (e) { /* no history in this frame */ } };
let shownOnce = 0, movedAt = 0;
function show(v, a, keep, y = 0) { movedAt = Date.now(); view = v; arg = a; ui = keep || {}; if (v === 'talk') warm(a); if (v === 'final') warm(culprit()); draw(); scrollTo(0, y); const m = $('#main'); if (m && shownOnce) m.focus({ preventScroll: true }); shownOnce = 1; document.title = v === 'cover' ? U.title : `${{ scene: a && scene[a] && scene[a].n, talk: a && person[a] && person[a].n, final: 'Đối mặt', ending: 'Kết', chapter: 'Chương ' + S.ch }[v] || nav.find(n => n[0] === v)[1]} | ${U.title}`; }
function go(v, a = null, keep) {
  if (v !== 'cover' && S.on && S.end < 0 && due()) return openChapter();
  if (!okView(v, a)) v = 'map', a = null;
  if (v === 'ending') a = S.end;
  mark(() => { history.replaceState({ v: view, a: arg, y: scrollY }, ''); history.pushState({ v, a, y: 0 }, ''); });
  show(v, a, keep);
}
addEventListener('popstate', e => {
  const open = $$('dialog[open]'); if (open.length) { mark(() => history.pushState({ v: view, a: arg, y: scrollY }, '')); return open.pop().close(''); }
  let { v, a, y } = e.state || { v: 'cover' }; if (S.end >= 0 && v === 'ending') { S.end = Math.min(3, Math.max(0, a || 0)); save(); }
  if (!okView(v, a)) { v = S.end >= 0 ? 'ending' : S.on && S.ch ? 'map' : 'cover'; a = v === 'ending' ? S.end : null; }
  show(v, a, null, y || 0);
});
const resume = () => S.end >= 0 ? go('ending') : S.fin >= 0 ? go('final') : go(S.ch ? 'map' : 'chapter');

// ---------- dialogs
function dialog(title, inner, foot = '', onclose, cls = '') {
  const d = document.createElement('dialog'); d.setAttribute('aria-label', title); d.className = cls;
  d.innerHTML = `<div class="dhead"><h2>${title}</h2><button class="x" data-close aria-label="Đóng">×</button></div><div class="dbody">${inner}</div>${foot ? `<div class="dfoot">${foot}</div>` : ''}`;
  const back = document.activeElement; document.body.append(d);
  d.addEventListener('close', () => { d.remove(); if (onclose) onclose(d.returnValue); else if (back && back.isConnected) back.focus({ preventScroll: true }); }, { once: true });
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(''); });
  d.showModal(); d.scrollTop = 0; return d;
}
const popup = (t, b, l, fn) => { const d = dialog(t, b, `<span></span><button class="btn go" data-ok>${l}</button>`, fn), ok = $('[data-ok]', d); ok.onclick = () => d.close('ok'); ok.focus({ preventScroll: true }); return d; };
function readCard(id) {
  const c = card[id]; seen(id);
  dialog(c.n, `${body(c)}<p class="kept">${c.who ? 'Lời khai của ' + person[c.who].full : kinds[c.k] + (c.src ? '. ' + c.src : '')}</p>`, '', () => { if ($('dialog')) return; if (view === 'notes') { const y = scrollY; draw(); scrollTo(0, y); } else fixBadge(); const b = $(`[data-card="${id}"]`); if (b) b.focus({ preventScroll: true }); });
}
// enlarged picture: fit, then two steps closer; drag or scroll to move
function zoom(id) {
  const p = pic(id), name = p.a || U.title; let k = 0; const sizes = [1, 1.8, 3];
  const d = dialog('Xem gần', `<div class="zoombox" tabindex="0" aria-label="${esc(name)}">${img(id, name, { now: 1 })}</div>`, `<button class="btn" data-z="-1">Nhỏ lại</button><button class="btn" data-z="1">Phóng to</button>`, null, 'full');
  const box = $('.zoombox', d), im = $('img', d); if (!im) return;
  const fit = () => { const r = Math.min(box.clientWidth / p.w, box.clientHeight / p.h); return [p.w * r, p.h * r]; };
  const set = (n, fx = .5, fy = .5) => { k = Math.max(0, Math.min(2, n)); const [w, h] = fit(); im.style.width = w * sizes[k] + 'px'; im.style.height = h * sizes[k] + 'px'; box.classList.toggle('in', k > 0); box.scrollLeft = w * sizes[k] * fx - box.clientWidth / 2; box.scrollTop = h * sizes[k] * fy - box.clientHeight / 2; $$('[data-z]', d).forEach(b => b.disabled = +b.dataset.z < 0 ? k === 0 : k === 2); };
  const mid = () => [(box.scrollLeft + box.clientWidth / 2) / im.offsetWidth, (box.scrollTop + box.clientHeight / 2) / im.offsetHeight];
  let from = null, moved = 0;
  box.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { from = [e.clientX, e.clientY, box.scrollLeft, box.scrollTop]; moved = 0; e.preventDefault(); } });
  box.addEventListener('pointermove', e => { if (!from) return; const x = e.clientX - from[0], y = e.clientY - from[1]; moved = Math.max(moved, Math.abs(x) + Math.abs(y)); box.scrollLeft = from[2] - x; box.scrollTop = from[3] - y; });
  addEventListener('pointerup', () => from = null);
  im.addEventListener('click', e => { if (moved > 6) return; const r = im.getBoundingClientRect(); set(k === 2 ? 0 : k + 1, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });
  d.addEventListener('click', e => { const z = e.target.closest('[data-z]'); if (z) set(k + +z.dataset.z, ...mid()); });
  d.addEventListener('keydown', e => { if (e.key === '+' || e.key === '=') set(k + 1, ...mid()); if (e.key === '-') set(k - 1, ...mid()); });
  const re = () => box.isConnected ? set(k) : removeEventListener('resize', re); addEventListener('resize', re);
  set(0); box.focus({ preventScroll: true });
}
let pickMode = 'by';
function pickCards({ title, note = '', max = 5, chosen = [], filter, cta, done }) {
  let sel = chosen.filter(has), q = ''; const all = S.cards.map(i => card[i]).filter(c => !filter || filter(c)), short = all.length <= 10, spent = new Set(D.questions.filter(x => S.q[x.id]).flatMap(x => S.pins[x.id] || []));
  const open = new Set(all.filter(c => sel.includes(c.id)).map(c => origin[c.id]));
  const d = dialog(title, `${note ? `<p class="pnote">${note}</p>` : ''}${short ? '' : '<input type="search" class="search" placeholder="Tìm theo tên hoặc nội dung" aria-label="Tìm đầu mối"><div class="tabs"></div>'}<div class="pick"></div>`, `<span id="cnt" aria-live="polite"></span><button class="btn go" data-ok>${cta}</button>`, v => { if (v === 'ok') done(sel); });
  const item = c => `<li><button class="p" data-sel="${c.id}" aria-pressed="${sel.includes(c.id)}">${thumb(c)}<span class="cap"><b>${c.n}</b><small>${sel.includes(c.id) ? 'Đang chọn' : kinds[c.k] + (spent.has(c.id) ? ', đã dùng' : '')}</small></span></button><button class="rd" data-rd="${c.id}" aria-label="Đọc ${esc(c.n)}">Đọc</button></li>`;
  const paint = () => {
    const st = d.scrollTop, list = find([...all].reverse(), q), tabs = $('.tabs', d);
    if (tabs) tabs.innerHTML = [['by', 'Theo nơi và người'], ['new', 'Mới nhất']].map(([k, l]) => `<button aria-pressed="${pickMode === k}" data-pm="${k}">${l}</button>`).join('');
    $('.pick', d).innerHTML = !list.length ? '<p class="read">Không có đầu mối nào khớp.</p>' : short || q || pickMode === 'new' ? `<ul>${list.map(item).join('')}</ul>` : groups(list).map(([n, l]) => { const k = l.filter(c => sel.includes(c.id)).length; return `<section><button class="grp" data-grp="${esc(n)}" aria-expanded="${open.has(n)}">${n}<small>${k ? `chọn ${k} / ` : ''}${l.length}</small></button>${open.has(n) ? `<ul>${l.map(item).join('')}</ul>` : ''}</section>`; }).join('');
    $('#cnt', d).textContent = max > 1 ? `Đang chọn ${sel.length}/${max}` : sel.length ? card[sel[0]].n : ''; $('[data-ok]', d).disabled = !sel.length && max === 1; d.scrollTop = st;
  };
  d.addEventListener('input', e => { if (e.target.type === 'search') { q = e.target.value; paint(); } });
  d.addEventListener('click', e => {
    const s = e.target.closest('[data-sel]'), r = e.target.closest('[data-rd]'), m = e.target.closest('[data-pm]'), g = e.target.closest('[data-grp]');
    if (e.target.closest('[data-ok]')) return d.close('ok');
    if (r) { e.stopPropagation(); return readCard(r.dataset.rd); }
    if (m) { pickMode = m.dataset.pm; paint(); $(`[data-pm="${pickMode}"]`, d).focus(); }
    if (g) { const n = g.dataset.grp; open.has(n) ? open.delete(n) : open.add(n); paint(); $(`[data-grp="${CSS.escape(n)}"]`, d).focus({ preventScroll: true }); }
    if (s) { const id = s.dataset.sel; if (sel.includes(id)) sel = sel.filter(x => x !== id); else if (max === 1) sel = [id]; else if (sel.length < max) sel.push(id); else { $('#cnt', d).textContent = `Tối đa ${max}. Bỏ bớt một mục đã.`; return; } paint(); $(`[data-sel="${id}"]`, d).focus({ preventScroll: true }); }
  });
  paint();
}

// ---------- talking
const speak = o => { ui.say = o; draw('#panel'); };
const text = r => typeof r === 'string' ? { a: r } : r;
let noI = 0; const shrug = p => p.no[noI++ % p.no.length];
const liveBreaks = p => p.breaks.map((b, i) => ({ ...b, k: b.on + '#' + i })).filter(b => !S.broke[b.k]);
function showTo(id) {
  const p = person[arg], c = card[id], t = p.show && p.show[id] && text(p.show[id]), q = `Bạn đưa ra: ${c.n}`;
  const br = liveBreaks(p).find(b => b.with.includes(id) && has(b.on)); ui.opened = null;
  if (t) return speak({ q, a: t.a + (br ? '\n\n' + H.nudge : ''), m: t.m || (br ? 'canh' : rest(p)) });
  if (br) return speak({ q, a: `${p.n} nhìn rất lâu, rồi trả lại mà không nói gì.\n\n${H.nudge}`, m: 'canh' });
  speak({ q, a: shrug(p), m: rest(p) });
}
const SAID = 'Câu khai này đã đối chất xong rồi, không cần đặt thêm gì nữa.';
// four kinds of reply: the statement breaks; they argue back; the two really clash but it is too early to say so; no link at all
function confront() {
  const p = person[arg];
  pickCards({ title: 'Đối chất: câu nào?', note: `Chọn câu ${p.n} đã khai mà bạn không tin.`, max: 1, filter: c => c.who === p.id, cta: 'Tiếp', done: ([st]) => pickCards({ title: 'Bằng gì?', note: `“${card[st].n}”. Chọn đầu mối cho thấy câu này sai.`, max: 1, filter: c => c.id !== st, cta: 'Đặt lên bàn', done: ([ev]) => {
    const q = `Bạn đặt “${card[ev].n}” cạnh câu “${card[st].n}”`, all = p.breaks.map((b, i) => ({ ...b, k: b.on + '#' + i })).filter(b => b.on === st), hit = all.find(b => b.with.includes(ev)), left = all.filter(b => !S.broke[b.k]); ui.opened = null;
    if (hit && S.broke[hit.k]) return speak({ q, m: rest(p), a: SAID });
    if (hit) { const got = opening(() => { S.broke[hit.k] = S.broke[st] = 1; (S.mood = S.mood || {})[p.id] = hit.after || (hit.m === 'cai' ? 'canh' : hit.m || 'canh'); give(hit.gives); return hit.gives; }); save(); return speak({ q, a: hit.as && hit.as[ev] || hit.a, m: hit.m || 'canh', got }); }
    S.tries++; save();
    // the same words for every pair without a link, so that trying cards at random never tells which statements are lies
    const near = left.map(b => b.near && b.near[ev]).find(Boolean) || !(all.length > left.length && all.some(b => b.near && b.near[ev])) && ((p.near || {})[st] || {})[ev]; if (near) return speak({ q, m: 'cai', ...text(near) });
    if (all.some(b => S.broke[b.k] && b.near && b.near[ev])) return speak({ q, m: rest(p), a: SAID });
    if (p.holds && (p.holds[st] || []).includes(ev)) return speak({ q: `Bạn định đặt “${card[ev].n}” cạnh câu “${card[st].n}”`, m: rest(p), a: U.words.hold.replace('{x}', p.x) });
    speak({ q, m: rest(p), a: shrug(p) + '\n\n' + U.words.nolink });
  } }) });
}

// ---------- events
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || b.closest('.watch')) return;
  if (e.detail > 1 && Date.now() - movedAt < 450) return; // the second half of a double click must not press whatever the new page has there
  const d = b.dataset;
  if (d.go) return go(d.go);
  if (d.zoom) return zoom(d.zoom);
  if (d.scene) { const s = scene[d.scene]; if (!openS(s)) return popup(s.n, `<div class="read"><p>${s.shut || U.words.shut}</p></div>`, 'Để sau'); return go('scene', d.scene); }
  if (d.spot !== undefined) {
    const i = +d.spot; ui.opened = null; if (i < 0) { ui.spot = undefined; return draw('.split'); }
    const s = scene[arg], sp = s.spots[i], k = key(s, i), first = !S.spots[k]; ui.spot = i;
    opening(() => { S.spots[k] = 1; if (!watching(sp)) give(sp.g); }); ui.just = first || (sp.g || []).length === 1 ? sp.g || [] : []; save(); return draw('#panel');
  }
  if (d.more !== undefined) { const s = scene[arg], k = key(s, ui.spot) + '.' + d.more, g = s.spots[ui.spot].more[+d.more].g || []; opening(() => { S.more[k] = 1; give(g); }); ui.just = g; save(); return draw(g.length ? `[data-ev="${g[0]}"]` : '#panel'); }
  if (d.card) return readCard(d.card);
  if (d.talk) return go('talk', d.talk);
  if (d.topic) { const p = person[arg], t = p.topics.find(x => x.id === d.topic); opening(() => { S.asked[p.id + '.' + t.id] = 1; give(t.gives); }); (t.gives || []).forEach(seen); save(); return speak({ q: t.q, a: t.a, m: t.m || rest(p), got: t.gives }); }
  if (d.f) { ui.f = d.f; return draw(`[data-f="${d.f}"]`); }
  if (d.t) { ui = { t: d.t }; return draw(`[data-t="${d.t}"]`); }
  if (d.q) { const was = b.getAttribute('aria-expanded') === 'true'; ui.solved = $('.solved') && $('.solved').open; ui.q = was ? null : d.q; ui.fb = null; return draw(`[data-q="${d.q}"]`); }
  if (d.pin) { const [t, id] = d.pin.split(':'), box = t === 'q' ? S.pins : S.apins; return pickCards({ title: 'Ghim đầu mối', note: t === 'q' ? quest[id].n : `${person[id].n}: ${ally[id].claim}`, chosen: box[id] || [], cta: 'Ghim', done: s => { box[id] = s; save(); if (ui.fbq === id) ui.fb = null; if (t === 'q') ui.q = id; draw(`[data-pin="${d.pin}"]`); } }); }
  if (d.unpin) { const [t, id] = d.in.split(':'), box = t === 'q' ? S.pins : S.apins; box[id] = box[id].filter(x => x !== d.unpin); save(); return draw(`[data-pin="${d.in}"]`); }
  if (d.step) { const r = document.getElementById('r-' + d.for); r.value = +r.value + +d.step; return setTime(r); }
  if (d.try) return tryQ(d.try);
  if (d.al) return tryAl(d.who, d.al === '1');
  if (d.fpick) return pickCards({ title: D.accuse.cards[d.fpick].l, max: 1, chosen: S.form[d.fpick] ? [S.form[d.fpick]] : [], cta: 'Chọn', done: s => { S.form[d.fpick] = s[0]; ui.fb = null; save(); draw(`[data-fpick="${d.fpick}"]`); } });
  if (d.rep) { ui.i = Math.max(0, Math.min(T.steps.length - 1, (ui.i || 0) + +d.rep)); return draw('#panel'); }
  const act = {
    start() { S = blank(); S.on = 1; S.ch = 1; give(D.chapters[0].g); save(); go('chapter'); },
    resume,
    'ask-reset'() { popup('Chơi lại từ đầu?', '<p class="read">Mọi thứ đã tìm được trong ván này sẽ mất.</p>', 'Xóa và chơi lại', v => { if (v === 'ok') act.start(); }); },
    cover() { go('cover'); },
    show() { pickCards({ title: 'Đưa ra cho xem', note: 'Đưa một món để xem họ nói gì. Muốn bắt bẻ một câu khai thì dùng Đối chất.', max: 1, cta: 'Đưa', filter: c => c.who !== arg, done: s => showTo(s[0]) }); },
    break() { confront(); },
    hint() { const h = nextHint(); if (!h || (S.hints[h.until] || 0) > 2) return; S.hints[h.until] = (S.hints[h.until] || 0) + 1; S.hintN++; save(); draw('#panel'); },
    accuse,
    withdraw() { popup('Rút lời buộc tội?', '<p class="read">Phiếu buộc tội vẫn giữ nguyên để bạn sửa. Nhưng lần sau phải đối mặt lại từ bước 1.</p>', 'Rút lời', v => { if (v !== 'ok') return; S.fin = -1; save(); go('think', null, { t: 'ac' }); }); },
    answer() {
      const st = D.final.steps[S.fin], two = st.need && st.need.length;
      pickCards({ title: st.ask, max: two || 1, cta: 'Đặt lên bàn', done: sel => {
        const ok = two ? covers(st.need, sel) : st.ok.includes(sel[0]), id = sel[0], open = sel.map(x => st.opens && st.opens[x]).find(Boolean);
        if (ok) { S.fin++; ui.fb = { good: 1, t: open ? [open, ...st.win.split('\n\n').slice(1)].join('\n\n') : st.win }; }
        else { S.tries++; const half = two && st.half && st.need.some(g => g.some(x => sel.includes(x))); ui.fb = { t: half ? st.half : (sel.map(x => st.nos && st.nos[x]).find(Boolean)) || st.no }; }
        save(); draw('#panel');
      } });
    },
    end() { S.end = 0; save(); go('ending'); }, 'end-next'() { S.end = Math.min(3, S.end + 1); save(); go('ending'); }, 'end-back'() { S.end = 1; save(); go('ending'); },
  };
  if (d.act && act[d.act]) act[d.act]();
});
function setTime(r) { const id = r.dataset.range, v = +r.value; document.getElementById('o-' + id).textContent = clock(v); r.setAttribute('aria-valuetext', clock(v)); if (id.startsWith('acc-')) S.form[id.slice(4)] = v; else S.ans[id] = v; save(); }
app.addEventListener('input', e => { const t = e.target; if (t.dataset.range) setTime(t); if (t.id === 'nq') { ui.nq = t.value; $('#nlist').innerHTML = noteList(); } if (t.id === 'note') { S.note = t.value; save(); } });
app.addEventListener('change', e => { const t = e.target; if (t.type !== 'radio') return; if (t.name.startsWith('acc-')) S.form[t.name.slice(4)] = t.value; else S.ans[t.name] = t.value; save(); });
document.addEventListener('click', e => { const c = e.target.closest('dialog [data-card]'), z = e.target.closest('dialog [data-zoom]'), o = e.target.closest('dialog .opened button'); if (c) { e.stopPropagation(); readCard(c.dataset.card); } else if (z) zoom(z.dataset.zoom); else if (o) { const x = o.dataset; $$('dialog[open]').forEach(d => d.close('')); x.scene ? go('scene', x.scene) : x.talk ? go('talk', x.talk) : go('think'); } });
document.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || $('dialog') || /TEXTAREA|INPUT/.test(e.target.tagName) || e.target.closest('.watch') || !S.on || !parentOf[view]) return; const n = nav[+e.key - 1]; if (n) go(n[0]); });

// after a reload the player lands where they were
{ const h = history.state; let v = 'cover', a = null; if (h && h.v && h.v !== 'cover' && okView(h.v, h.a)) { v = h.v; a = v === 'ending' ? S.end : h.a; } if (v !== 'cover' && S.end < 0 && due()) openChapter(); else show(v, a, null, 0); }
})();
