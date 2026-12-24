(() => {
'use strict';
// ---------- data
const raw = atob(window.HO_SO), key = 'ben-chua-2007', bytes = new Uint8Array(raw.length);
for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i) ^ key.charCodeAt(i % key.length) ^ (i * 31 & 255);
const D = JSON.parse(new TextDecoder().decode(bytes));
const by = (a, k = 'id') => Object.fromEntries(a.map(x => [x[k], x]));
const card = by(D.cards), person = by(D.people), scene = by(D.scenes), quest = by(D.questions), ally = by(D.alibis, 'who');
const kinds = { vat: 'Vật chứng', giay: 'Giấy tờ', loi: 'Lời khai', suy: 'Suy luận' };
const TITLE = 'Đêm thứ ba của lò';
const $ = (s, r = document) => r.querySelector(s), app = $('#app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const paras = t => (Array.isArray(t) ? t : t.split('\n\n')).map(p => `<p>${p.replace(/\*(.+?)\*/g, '<i>$1</i>')}</p>`).join('');
const clock = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const mins = s => { const [h, m] = s.split(':').map(Number); return (h < 12 ? h + 24 : h) * 60 + m; };
const say = t => { const l = $('#live'); l.textContent = ''; setTimeout(() => l.textContent = t, 60); };

// ---------- save
const SLOT = 'benchua.v2'; let canSave = true;
const blank = () => ({ v: 2, on: 0, ch: 0, cards: [], fresh: [], spots: {}, more: {}, asked: {}, broke: {}, q: {}, pins: {}, ans: {}, tries: 0, miss: {}, al: {}, apins: {}, hints: {}, hintN: 0, acc: 0, form: {}, fin: -1, end: -1, note: '' });
let S = blank();
try { const t = localStorage.getItem(SLOT); if (t) { const o = JSON.parse(t); if (o && o.v === 2) S = Object.assign(blank(), o); } localStorage.removeItem('benchua.v1'); } catch (e) { S = blank(); try { localStorage.removeItem(SLOT); } catch (e2) { canSave = false; } }
const save = () => { try { localStorage.setItem(SLOT, JSON.stringify(S)); canSave = true; } catch (e) { canSave = false; } };
const has = id => S.cards.includes(id);
const met = n => !n || (Array.isArray(n) ? n : [n]).every(x => /^ch\d$/.test(x) ? S.ch >= +x[2] : has(x));
const give = ids => { const got = []; for (const id of ids || []) if (card[id] && !has(id)) { S.cards.push(id); if (card[id].k === 'vat' || card[id].k === 'giay') S.fresh.push(id); got.push(id); } save(); return got; };

// ---------- pictures: drawn art unless the owner lists a replacement file
const swap = {}; for (const f of (Array.isArray(window.ANH_THAY) ? window.ANH_THAY : [])) swap[String(f).replace(/\.\w+$/, '')] = 'images/' + f;
const drawn = {}; const src = id => drawn[id] || (drawn[id] = 'data:image/svg+xml,' + encodeURIComponent(D.art[id]));
const img = (id, alt = '', o = '') => `<img src="${swap[id] ? esc(swap[id]) : src(id)}" data-art="${id}" alt="${esc(alt)}" ${o}>`;
// thumbnails are too small for the labels inside a drawing, so they get a copy without them
const bare = {}; const small = id => swap[id] ? img(id) : `<img src="${bare[id] || (bare[id] = 'data:image/svg+xml,' + encodeURIComponent(D.art[id].replace(/<g class="nhan">.*?<\/g>/g, '')))}" data-art="${id}" alt="">`;
document.addEventListener('error', e => { const t = e.target; if (t.dataset && t.dataset.art && swap[t.dataset.art]) { delete swap[t.dataset.art]; t.src = src(t.dataset.art); } }, true);
// a portrait in one of six moods
const face = (who, mood, alt, o) => { const p = person[who] || { i: D.man }; return img(p.i + '-' + (D.moods[mood] || D.moods.binh), alt || (p.n ? 'Chân dung ' + p.n : ''), o); };
const icon = { giay: '<path d="M8 4h11l6 6v18H8zM19 4v6h6M12 15h9M12 19h9M12 23h6"/>', suy: '<path d="M6 8h8v7H6zM18 18h8v7h-8zM14 12l4 9"/>', loi: '<path d="M5 6h22v15H15l-6 6v-6H5z"/>', vat: '<circle cx="14" cy="14" r="8"/><path d="M20 20l7 7"/>' };
const thumb = c => c.who ? `<span class="ph" style="padding:0">${face(c.who, 'binh', '')}</span>` : c.i && c.k === 'vat' ? small(c.i) : `<span class="ph ${c.k}" style="padding:0"><svg viewBox="0 0 32 32" aria-hidden="true">${icon[c.k]}</svg></span>`;

// ---------- views
let view = 'cover', arg = null, ui = {};
const nav = [['map', 'Bản đồ', '<path d="M3 7l9-3 8 3 9-3v21l-9 3-8-3-9 3zM12 4v21M20 7v21"/>'], ['folk', 'Người', '<circle cx="11" cy="10" r="5"/><path d="M2 27c0-7 4-10 9-10s9 3 9 10M21 6a5 5 0 010 9M24 18c4 1 6 4 6 9"/>'], ['notes', 'Sổ tay', '<path d="M7 4h18v25H7zM11 4v25M15 11h7M15 16h7"/>'], ['think', 'Suy luận', '<circle cx="8" cy="8" r="4"/><circle cx="25" cy="13" r="4"/><circle cx="12" cy="25" r="4"/><path d="M12 9l9 3M10 12l1 9M15 22l7-6"/>'], ['hint', 'Chú Mẫn', '<path d="M4 5h24v17H16l-7 6v-6H4zM13 11a3 3 0 113 3v2M16 19v.2"/>']];
const parentOf = { map: 'map', scene: 'map', folk: 'folk', talk: 'folk', notes: 'notes', think: 'think', hint: 'hint', final: 'think' };
const askable = q => q.ch <= S.ch && (!q.after || S.q[q.after]), openQs = () => D.questions.filter(q => askable(q) && !S.q[q.id]);
const shown = (s, i) => met(s.spots[i].needs);
// what is still untouched at spot i: 'all' = never looked, 'new' = something changed since, '' = nothing
const pend = (s, i) => !shown(s, i) ? '' : !S.spots[s.id + i] ? 'all' : (s.spots[i].more || []).some((m, j) => met(m.needs) && !S.more[s.id + i + '.' + j]) ? 'new' : '';
// where a card came from, for grouping
const origin = {}; for (const s of D.scenes) for (const p of s.spots) for (const id of [...(p.g || []), ...(p.more || []).flatMap(m => m.g)]) origin[id] = s.n;
for (const c of D.cards) if (c.who) origin[c.id] = 'Lời khai: ' + person[c.who].n; else if (c.k === 'suy') origin[c.id] = 'Suy luận của bạn'; else if (!origin[c.id]) origin[c.id] = 'Giấy tờ nhận thêm';
const order = [...D.scenes.map(s => s.n), 'Giấy tờ nhận thêm', ...D.people.map(p => 'Lời khai: ' + p.n), 'Suy luận của bạn'];
const groups = list => order.map(n => [n, list.filter(c => origin[c.id] === n)]).filter(g => g[1].length);
const flat = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const find = (list, q) => { const w = flat(q).split(/\s+/).filter(Boolean); return !w.length ? list : list.filter(c => { const t = flat(c.n + ' ' + origin[c.id] + ' ' + c.h.replace(/<[^>]+>/g, ' ')); return w.every(x => t.includes(x)); }); };
const shell = html => `<div class="shell"><header class="top"><b>${TITLE}</b><span>Chương ${S.ch}: ${D.chapters[S.ch - 1].t}</span></header>
${canSave ? '' : '<p class="warn">Trình duyệt không cho lưu. Bạn vẫn chơi được, nhưng đóng trang là mất ván này.</p>'}
<main id="main" tabindex="-1">${html}</main>
<nav class="nav" aria-label="Mục chính">${nav.map(([id, l, p]) => `<button data-go="${id}" ${parentOf[view] === id ? 'aria-current="page"' : ''}><svg viewBox="0 0 32 32" aria-hidden="true">${p}</svg>${l}${id === 'notes' && S.fresh.length ? `<span class="badge" aria-label="${S.fresh.length} mục mới">${S.fresh.length}</span>` : ''}</button>`).join('')}</nav></div>`;

const V = {
  cover: () => `<div class="cover">${img('bia', 'Miệng lò gốm đang cháy trong đêm, một người đứng quay lưng nhìn vào lửa')}<div class="ember" aria-hidden="true"></div><main class="in" id="main" tabindex="-1"><p class="kick">Bến Chùa, tháng 7 năm 2007</p><h1>${TITLE}</h1><p>Một lò gốm đốt củi ba ngày đêm. Đêm thứ ba, ông thợ cả chết dưới giàn phơi. Cả xưởng đều thức, và ai cũng nói mình ở chỗ khác.</p>
<div class="row">${S.on ? `<button class="btn go" data-act="resume">Chơi tiếp</button><button class="btn" data-act="ask-reset">Chơi lại từ đầu</button>` : '<button class="btn go" data-act="start">Vào xưởng</button>'}</div>${canSave ? '' : '<p style="margin:1rem 0 0">Trình duyệt này không cho lưu. Đóng trang là mất ván đang chơi.</p>'}</main></div>`,

  chapter: () => { const c = D.chapters[S.ch - 1]; return `<main class="page" id="main" tabindex="-1"><div><p class="no">Chương ${c.n}</p><h1>${c.t}</h1><div class="read">${paras(c.x)}</div>${(c.g || []).length ? `<h2 style="margin-top:1.6rem">Giấy tờ mới trong Sổ tay</h2>${c.g.map(gotCard).join('')}` : ''}${S.ch === 1 ? '<p class="read" style="margin-top:1.4rem">Bạn tự chọn nơi để xem, người để hỏi. Tìm được gì thì Sổ tay ghi lại hết. Muốn ghép các đầu mối với nhau thì vào mục Suy luận. Bí thì hỏi chú Mẫn.</p>' : ''}<button class="btn" data-go="map">${S.ch === 1 ? 'Bước vào xưởng' : 'Tiếp tục'}</button></div></main>`; },

  map: () => {
    const left = (s, k) => s.spots.filter((p, i) => k ? pend(s, i) === k : pend(s, i)).length, open = s => S.ch >= s.ch;
    const tell = s => !open(s) ? 'chưa có lý do tới' : [left(s, 'all') && `còn ${left(s, 'all')} chỗ chưa xem`, left(s, 'new') && '<b class="new">có thứ mới</b>'].filter(Boolean).join(', ') || 'đã xem hết';
    const mark = s => { const l = D.scenes.filter(x => x.x === s.x && x.y === s.y && open(x)), done = open(s) && l.every(x => !left(x)), fresh = l.some(x => left(x, 'new')); return `<button class="place ${s.lab} ${done ? 'done' : ''} ${fresh ? 'fresh' : ''} ${open(s) ? '' : 'shut'}" style="left:${s.x}%;top:${s.y}%" data-scene="${s.id}" aria-label="${esc(s.n)}${open(s) ? fresh ? ', có thứ mới' : '' : ', chưa có lý do tới'}"><i></i><b aria-hidden="true">${s.n}</b></button>`; };
    return shell(`<div class="split"><div class="chart"><div>${img('bando', 'Sơ đồ xưởng gốm Hữu Thành: nhà trên bên trái, sân phơi ở giữa, buồng khuôn phía trên, lò bầu và nhà kho củi bên phải, hố tro cạnh bờ sông phía trên bên phải, ngõ ra đường cái ở góc dưới bên trái')}${D.scenes.filter(s => !s.sub).map(mark).join('')}</div></div>
<div>${duelNote()}<h1>Đi đâu?</h1><ul class="list" style="margin-top:.8rem">${D.scenes.filter(s => open(s) || !s.sub).map(s => `<li><button class="${s.sub ? 'sub' : ''}" data-scene="${s.id}"><b>${s.n}</b><small>${tell(s)}</small></button></li>`).join('')}</ul></div></div>`);
  },

  scene: () => {
    const s = scene[arg], cur = ui.spot, sp = s.spots[cur];
    const got = ids => (ids || []).filter(has).map(id => evid(id, (ui.just || []).includes(id))).join('');
    return shell(`<div class="head"><h1>${s.n}</h1><button class="btn" data-go="map">Về bản đồ</button></div><div class="split"><div class="scene">${img(s.alt && met(s.alt.needs) ? s.i2 : s.i, s.n)}${s.spots.map((p, i) => !shown(s, i) ? '' : `<button class="spot ${S.spots[s.id + i] ? 'done' : ''} ${pend(s, i) === 'new' ? 'fresh' : ''} ${p.x > 70 ? 'er' : p.x < 24 ? 'el' : ''}" style="left:${p.x}%;top:${p.y}%" data-spot="${i}" aria-pressed="${cur === i}" aria-label="${esc(p.l)}${pend(s, i) === 'new' ? ', có thứ mới' : ''}"><i>${s.spots.slice(0, i).filter((_, k) => shown(s, k)).length + 1}</i><span aria-hidden="true">${p.l}</span></button>`).join('')}</div>
<div id="panel" tabindex="-1">${sp ? `<h2>${sp.l}</h2><div class="read" style="margin-top:.5rem">${paras(sp.t)}</div>${got(sp.g)}${(sp.more || []).map((m, j) => !met(m.needs) ? '' : S.more[s.id + cur + '.' + j] ? got(m.g) : `<button class="btn" style="margin:.8rem .6rem 0 0" data-more="${j}">${m.l}</button>`).join('')}<p style="margin-top:.9rem"><button class="link" data-spot="-1">Nhìn lại cả cảnh</button></p>` : `<div class="read">${paras(s.intro)}</div><ul class="list" style="margin-top:1rem">${s.spots.map((p, i) => !shown(s, i) ? '' : `<li><button data-spot="${i}"><b>${s.spots.slice(0, i).filter((_, k) => shown(s, k)).length + 1}. ${S.spots[s.id + i] ? p.l : 'Chưa xem'}</b><small>${{ all: '', new: '<b class="new">có thứ mới</b>', '': 'đã xem' }[pend(s, i)]}</small></button></li>`).join('')}</ul>`}</div></div>`);
  },

  folk: () => shell(`<h1>Hỏi chuyện</h1><p class="muted" style="margin:.4rem 0 1.1rem">Chọn người muốn gặp. Có đầu mối mới thì quay lại, họ sẽ nói thêm.</p><div class="folk">${D.people.map(p => { const n = p.topics.filter(t => met(t.needs) && !S.asked[p.id + t.id]).length; return `<button data-talk="${p.id}">${face(p.id, p.m, '')}<div><b>${p.n}</b><small>${p.role}</small>${n ? `<small class="new"><b style="font:inherit;font-weight:700">${n} câu chưa hỏi</b></small>` : ''}</div></button>`; }).join('')}</div>`),

  talk: () => {
    const p = person[arg], ts = p.topics.filter(t => met(t.needs)), st = S.cards.map(i => card[i]).filter(c => c.who === p.id), sayin = ui.say || { a: p.hello, m: p.m };
    return shell(`<div class="talk"><div class="who">${face(p.id, sayin.m || p.m)}<div><h1>${p.n}</h1><p class="muted">${p.role}</p><p style="margin-top:.3rem">${p.bio}</p></div></div><div>
<div class="say" id="panel" tabindex="-1">${sayin.q ? `<p class="asked">${sayin.q}</p>` : ''}<div class="read">${paras(sayin.a)}</div>${(sayin.got || []).map(id => card[id].who ? stmt(id) : evid(id, true)).join('')}</div>
<div class="row" style="margin-top:1rem"><button class="btn" data-act="show">Đưa vật chứng</button><button class="btn go" data-act="break" ${st.length ? '' : 'disabled'}>Đối chất lời khai</button></div>
<h2 style="margin-top:1.4rem">Hỏi</h2><ul class="asks" style="margin-top:.5rem">${ts.map(t => `<li><button data-topic="${t.id}" class="${S.asked[p.id + t.id] ? 'old' : ''}"><i></i>${t.q}${S.asked[p.id + t.id] ? '<span class="sr"> (đã hỏi)</span>' : ''}</button></li>`).join('')}</ul>
<p style="margin-top:1rem"><button class="link" data-go="folk">Gặp người khác</button></p></div></div>`);
  },

  notes: () => {
    const f = ui.f || 'all';
    return shell(`<h1>Sổ tay</h1><div class="tabs" role="tablist">${[['all', 'Tất cả'], ...Object.entries(kinds), ['mine', 'Ghi chú của tôi']].map(([k, l]) => `<button role="tab" aria-selected="${f === k}" data-f="${k}">${l}${k === 'mine' ? '' : ` (${k === 'all' ? S.cards.length : S.cards.filter(i => card[i].k === k).length})`}</button>`).join('')}</div>
${f === 'mine' ? `<label for="note">Viết gì tùy bạn, tự lưu.</label><textarea id="note" style="margin-top:.5rem">${esc(S.note)}</textarea>` : S.cards.length ? `<input type="search" class="search" id="nq" placeholder="Tìm trong Sổ tay" aria-label="Tìm trong Sổ tay" value="${esc(ui.nq || '')}"><div id="nlist">${noteList()}</div>` : '<p class="read">Chưa có gì ở đây. Bắt đầu từ bản đồ: chọn một nơi rồi xem từng chỗ.</p>'}`);
  },

  think: () => {
    const t = ui.t || 'q', tabs = [['q', 'Câu hỏi'], ...(S.ch >= 4 ? [['al', 'Bảng giờ'], ['ac', 'Buộc tội']] : [])];
    return shell(`<h1>Suy luận</h1><div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${t === k}" data-t="${k}">${l}</button>`).join('')}</div>${{ q: thinkQ, al: thinkAl, ac: thinkAc }[t]()}`);
  },

  hint: () => {
    const h = nextHint(), lv = h ? S.hints[h.until] || 0 : 3, max = h ? h.h.length : 0;
    return shell(`<div class="talk"><div class="who">${img(D.man + '-' + D.moods.binh, 'Chân dung chú Mẫn')}<div><h1>Chú Mẫn</h1><p class="muted">Công an viên xã Bến Chùa</p><p style="margin-top:.3rem">Người trong ấp, biết từng nhà từng lối. Hôm nay chú đi cùng bạn.</p></div></div><div><div class="say" id="panel" tabindex="-1"><div class="read">${!h ? '<p>“Tới đây thì cán bộ hơn tui rồi. Cứ vào Buộc tội mà làm.”</p>' : lv ? h.h.slice(0, lv).map((x, i) => `<p>${i === max - 1 ? '<b>Thôi tui nói thẳng.</b> ' : ''}${x}</p>`).join('') : '<p>“Cán bộ bí hả? Để tui gợi, từ xa tới gần. Lần đầu tui chỉ hướng thôi. Tới lần cuối thì tui nói gần hết, mà nói rồi thì mất vui.”</p>'}</div></div>
<div class="row" style="margin-top:1rem">${h && lv < max ? `<button class="btn go" data-act="hint">${lv === max - 1 ? 'Nhờ chú nói thẳng' : ['Nhờ chú chỉ hướng', 'Nhờ chú nói rõ hơn'][lv]}</button>` : '<p class="muted">Bước này chú Mẫn nói hết rồi. Làm xong thì chú gợi tiếp bước sau.</p>'}</div>
<h2 style="margin-top:1.6rem">Tình hình</h2><p style="margin-top:.4rem">Đã trả lời ${Object.keys(S.q).length}/${D.questions.filter(askable).length} câu hỏi đã mở. Đã xem ${D.scenes.filter(s => s.ch <= S.ch).reduce((n, s) => n + s.spots.filter((_, i) => S.spots[s.id + i]).length, 0)}/${D.scenes.filter(s => s.ch <= S.ch).reduce((n, s) => n + s.spots.filter((_, i) => shown(s, i)).length, 0)} chỗ. Đã nhờ chú Mẫn ${S.hintN} lần.</p>
<p style="margin-top:1.4rem"><button class="link" data-act="cover">Về màn hình đầu</button></p></div></div>`);
  },

  final: () => {
    const F = D.accuse.final, st = F.steps[S.fin], m = ui.fb, who = D.accuse.ok.who;
    const settled = F.steps.slice(0, S.fin).map(x => `<li>${x.done[0].toUpperCase() + x.done.slice(1)}.</li>`).join('');
    if (!st) return shell(`<div class="final"><h1>Nhà trên, 3 giờ chiều</h1><div class="duel" id="panel" tabindex="-1">${face(who, 'guc')}<div class="said read">${m ? paras(m.t) : ''}${paras(F.last)}</div></div><div class="scene" style="margin-top:1.2rem">${img(F.i, 'Bàn nước giữa nhà trên, lúc chiều')}</div><p style="margin-top:1.4rem"><button class="btn go" data-act="end">Nghe anh ta nói</button></p></div>`);
    return shell(`<div class="final"><h1>Nhà trên, 3 giờ chiều</h1>${S.fin === 0 && !m ? `<div class="read" style="margin-top:1rem">${paras(F.intro)}</div>` : ''}${m ? (m.good ? `<div class="read" style="margin-top:1rem">${paras(m.t)}</div>` : `<div class="fb">${paras(m.t)}</div>`) : ''}
<div class="duel" id="panel" tabindex="-1">${face(who, st.m)}<div class="said read">${paras(st.say)}</div></div>
<p class="ask">${st.ask}</p><div class="row" style="margin-top:.8rem"><button class="btn go" data-act="answer">Chọn vật chứng</button><button class="btn" data-go="map">Tạm dừng, tìm thêm</button><button class="btn" data-act="withdraw">Rút lời buộc tội</button></div>
<p class="muted" style="margin-top:1rem">Bước ${S.fin + 1} trên ${F.steps.length}. Tạm dừng thì lúc quay lại vẫn ở bước này.</p>
${settled ? `<div class="settled"><h2 style="font-size:1.1rem">Đã chứng minh</h2><ul style="margin-top:.4rem">${settled}</ul></div>` : ''}</div>`);
  },
  ending: () => endingView(),
};
// the showdown can be left at any step; this line brings the player back to it
function duelNote() { return S.fin < 0 ? '' : `<div class="duelnote"><p>Đang dở cuộc đối mặt, bước ${Math.min(S.fin + 1, D.accuse.final.steps.length)} trên ${D.accuse.final.steps.length}.</p><button class="btn go" data-go="final">Quay lại nhà trên</button></div>`; }
function noteList() {
  const f = ui.f || 'all', list = find(S.cards.map(i => card[i]).filter(c => f === 'all' || c.k === f).reverse(), ui.nq || ''), fresh = list.filter(c => S.fresh.includes(c.id));
  const grid = l => `<ul class="cards">${l.map(c => `<li><button data-card="${c.id}">${thumb(c)}<span>${c.n}<small class="${S.fresh.includes(c.id) ? 'new' : ''}">${S.fresh.includes(c.id) ? 'Mới, chưa đọc' : kinds[c.k]}</small></span></button></li>`).join('')}</ul>`;
  return !list.length ? '<p class="read">Không có mục nào khớp.</p>' : (fresh.length ? `<h2 class="gh">Chưa đọc<small>${fresh.length}</small></h2>${grid(fresh)}` : '') + groups(list.filter(c => !fresh.includes(c))).map(([n, l]) => `<h2 class="gh">${n}<small>${l.length}</small></h2>${grid(l)}`).join('');
}
// a statement is read where it is spoken; the notebook keeps a copy
const stmt = id => { S.fresh = S.fresh.filter(x => x !== id); return `<div class="stmt read stack">${card[id].h}</div><p class="kept">Đã ghi vào Sổ tay: ${card[id].n}</p>`; };
const gotCard = id => { const c = card[id]; return `<button class="gotcard" data-card="${id}">${thumb(c)}<span><b>${c.n}</b><small>${kinds[c.k]}, đã ghi vào Sổ tay. Bấm để đọc.</small></span></button>`; };
const body = c => `${c.i ? img(c.i, c.n) : ''}<div class="read stack">${c.h}</div>`;
const evid = (id, open) => { const c = card[id]; if (open) S.fresh = S.fresh.filter(x => x !== id); return `<details class="evid" data-ev="${id}" ${open ? 'open' : ''}><summary>${c.n}</summary><div class="ebody">${body(c)}<p class="muted" style="margin-top:.7rem">${kinds[c.k]}, đã ghi vào Sổ tay.</p></div></details>`; };

// ---------- questions
const pinRow = (list, act, quiet) => `<div class="pins">${list.map(id => `<span class="pin"><button data-card="${id}">${card[id].n}</button><button class="del" data-unpin="${id}" data-in="${act}" aria-label="Gỡ ${esc(card[id].n)}">×</button></span>`).join('')}<button class="${quiet ? 'addpin' : 'btn'}" data-pin="${act}">${list.length ? 'Ghim thêm' : 'Ghim đầu mối'}</button></div>`;
const timeBox = (id, a, v) => `<div class="time"><div class="row"><button class="step" data-step="-10" data-for="${id}" aria-label="Lùi 10 phút">−10</button><button class="step" data-step="-1" data-for="${id}" aria-label="Lùi 1 phút">−1</button><output for="r-${id}" id="o-${id}">${clock(v)}</output><button class="step" data-step="1" data-for="${id}" aria-label="Tới 1 phút">+1</button><button class="step" data-step="10" data-for="${id}" aria-label="Tới 10 phút">+10</button></div><input type="range" id="r-${id}" data-range="${id}" min="${a.min}" max="${a.max}" value="${v}" aria-label="Giờ" aria-valuetext="${clock(v)}"></div>`;
const radios = (n, opts, v) => `<div class="opts" role="radiogroup">${opts.map(([k, l]) => `<label><input type="radio" name="${n}" value="${k}" ${v === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
const folkOpts = () => D.people.map(p => [p.id, p.n]);
function thinkQ() {
  const qs = D.questions.filter(askable), solved = qs.filter(q => S.q[q.id]);
  const cur = ui.q === undefined ? (openQs()[0] || {}).id : ui.q;
  const one = q => {
    const ok = S.q[q.id], op = cur === q.id, pins = S.pins[q.id] || [], a = q.ans;
    return `<section class="q ${ok ? 'ok' : ''}" id="q-${q.id}"><button data-q="${q.id}" aria-expanded="${op}">${q.n}<small>${ok ? 'Đã rõ' : 'Chưa rõ'}</small></button>${op ? `<div class="bd">${ok ? `<div class="read"><p>${q.done}</p></div>${pinList(pins)}` : `<p class="read">${q.p}</p>${a && a.type === 'time' ? timeBox(q.id, a, S.ans[q.id] || a.min) : a ? radios(q.id, a.opts === 'people' ? folkOpts() : a.opts, S.ans[q.id]) : ''}${pinRow(pins, 'q:' + q.id)}${ui.fbq === q.id && ui.fb ? `<div class="fb" role="alert">${paras(ui.fb)}</div>` : ''}<button class="btn go" data-try="${q.id}">Trả lời</button>`}</div>` : ''}</section>`;
  };
  return (solved.length ? '' : '<p class="read" style="margin-bottom:1rem">Mỗi câu hỏi cần một câu trả lời, kèm đầu mối làm chứng. Chọn câu trả lời, ghim đầu mối từ Sổ tay, rồi bấm Trả lời.</p>') + openQs().map(one).join('') + (solved.length ? `<details class="solved" ${ui.solved || solved.some(q => q.id === cur) ? 'open' : ''}><summary>Đã rõ (${solved.length})</summary>${solved.map(one).join('')}</details>` : '') + (openQs().length ? '' : S.ch < 4 ? '<p class="read">Chưa có câu hỏi mới.</p>' : `<p class="read">Bạn đã trả lời hết các câu hỏi. ${S.fin >= 0 ? '' : 'Giờ thì xem <button class="link" data-t="al">Bảng giờ</button>, hoặc sang <button class="link" data-t="ac">Buộc tội</button>.'}</p>${duelNote()}`);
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
  if (odd.length > 1 || (odd.length && pins.length > 4)) return `Chú Mẫn gãi đầu. “Có ${odd.length} thứ cán bộ ghim mà tui không thấy dính gì tới câu này. Bỏ bớt đi cho chắc.”`;
  return '';
}
// the answer is judged before the evidence, and a wrong answer never hears about the right one
function wrongText(q, v) {
  const a = q.ans; if (a.type === 'time') return v < a.ok[0] ? q.early : v > a.ok[1] ? q.late : '';
  return a.ok.includes(v) ? '' : (q.wrongs && q.wrongs[v]) || q.wrongAns;
}
function tryQ(id) {
  const q = quest[id], pins = S.pins[id] || [], a = q.ans; let v = S.ans[id]; if (a.type === 'time' && v === undefined) v = a.min;
  const fb = v === undefined ? 'Bạn chưa chọn câu trả lời.' : !pins.length ? NOPIN : wrongText(q, v) || judge(q, pins);
  if (fb) { S.tries++; ui.fb = fb; ui.fbq = id; save(); return draw('.fb'); }
  S.q[id] = 1; give(q.g); ui.fb = null; ui.q = id;
  const next = Math.max(...D.questions.filter(x => x.open && S.q[x.id] && (x.openNeeds || []).every(n => S.q[n])).map(x => x.open), S.ch);
  save(); say('Đúng. ' + q.done);
  popup('Lập luận chắc', `<div class="read"><p>${q.done}</p></div>${q.g.map(stmt).join('')}`, next > S.ch ? 'Đi tiếp' : 'Đóng', () => { if (next > S.ch) openChapter(next); else draw(); });
  draw();
}
const openChapter = n => { S.ch = n; give(D.chapters[n - 1].g); save(); go('chapter'); };

// ---------- alibi board
const T0 = mins(D.board.t0), T1 = mins(D.board.t1), pc = m => (Math.min(T1, Math.max(T0, m)) - T0) / (T1 - T0) * 100;
const scaleMarks = () => { const out = []; for (let m = T0; m <= T1; m += (T1 - T0) / 5) out.push(clock(Math.round(m))); return out; };
function thinkAl() {
  if (!S.q[D.board.needs]) return `<p class="read">${D.board.lock}</p><p style="margin-top:1rem"><button class="btn go" data-t="q">Về các câu hỏi</button></p>`;
  const n = D.alibis.filter(a => S.al[a.who]).length;
  return `<p class="read">${D.board.t}</p><p class="read" style="margin-top:.6rem">Ghim đầu mối cho từng người, rồi bấm Tin được hoặc Không tin được.</p>
<div class="legend"><span><i class="s"></i>${D.board.legend.s}</span><span><i class="w"></i>${D.board.legend.w}</span></div><p class="muted" style="margin:.5rem 0 1rem">Đã xét ${n}/${D.alibis.length} người.</p>` + D.alibis.map(a => {
    const p = person[a.who], r = S.al[a.who], pins = S.apins[a.who] || [], cl = a.claim2 && has(a.claim2[0]) ? 'Đã khai lại: ' + a.claim2[1] : a.claim;
    return `<section class="ally ${r ? (a.ok ? 'ok' : 'no') : ''}" id="al-${a.who}"><div class="hd">${face(a.who, r ? (a.ok ? 'binh' : 'vo') : 'canh', '')}<div><h3>${p.n}</h3><p>${cl}</p></div>${r ? `<span class="stamp ${a.ok ? 'ok' : 'no'}">${a.ok ? 'Tin được' : 'Không tin được'}</span>` : ''}</div>
<div class="bar" aria-hidden="true">${a.seg.map(([x, y]) => `<span class="s" style="left:${pc(mins(x))}%;width:${pc(mins(y)) - pc(mins(x))}%"></span>`).join('')}<span class="w" style="left:${pc(mins(D.board.a))}%;width:${pc(mins(D.board.b)) - pc(mins(D.board.a))}%"></span></div><div class="scale" aria-hidden="true">${scaleMarks().map(x => `<span>${x}</span>`).join('')}</div>
${r ? `<p class="read" style="margin-top:.5rem">${a.done}</p>` : `<div class="act">${pinRow(pins, 'a:' + a.who, 1)}${ui.fbq === a.who && ui.fb ? `<div class="fb" role="alert">${paras(ui.fb)}</div>` : ''}<div class="row"><button class="btn" data-al="1" data-who="${a.who}">Tin được</button><button class="btn" data-al="0" data-who="${a.who}">Không tin được</button></div></div>`}</section>`;
  }).join('');
}
function tryAl(who, v) {
  const a = ally[who], pins = S.apins[who] || []; let fb = '';
  if (a.first && !has(a.claim2[0])) fb = a.first;
  fb = fb || judge(a, pins);
  if (!fb && v !== a.ok) fb = a.wrong;
  if (fb) { S.tries++; ui.fb = fb; ui.fbq = who; save(); return draw('#al-' + who + ' .fb'); }
  S.al[who] = 1; ui.fb = null; save(); say(a.done); draw('#al-' + who);
}

// ---------- accusation
function thinkAc() {
  const f = S.form, A = D.accuse, sel = k => f[k] ? `<div class="pins"><span class="pin"><button data-card="${f[k]}">${card[f[k]].n}</button></span><button class="btn" data-fpick="${k}">Đổi</button></div>` : `<div class="pins"><button class="btn" data-fpick="${k}">Chọn từ Sổ tay</button></div>`;
  if (S.fin >= 0) return `${duelNote()}<p style="margin-top:1rem"><button class="btn" data-act="withdraw">Rút lời buộc tội</button></p>`;
  const shut = !A.needs.every(n => S.q[n]) ? [A.lock, 'q', 'Về các câu hỏi'] : !D.alibis.every(a => S.al[a.who]) ? [A.lock2, 'al', 'Mở Bảng giờ'] : 0;
  if (shut) return `<p class="read">${shut[0]}</p><p style="margin-top:1rem"><button class="btn go" data-t="${shut[1]}">${shut[2]}</button></p>`;
  return `<p class="read">Biết tên thôi thì chưa đủ. Bạn phải nói được ở đâu, lúc nào, vết thương do vật gì gây ra, và đưa ra hai bằng chứng. Sau đó người bị buộc tội sẽ cãi lại từng câu, và bạn trả lời bằng vật chứng.</p>
<div class="field" style="margin-top:1rem"><h3>Ai đã ra tay?</h3>${radios('who', [...D.people.map(p => [p.id, p.n]), ...A.who], f.who)}</div>
<div class="field"><h3>Ở đâu?</h3>${radios('place', A.places, f.place)}</div>
<div class="field"><h3>Lúc mấy giờ?</h3>${timeBox('acc', { min: mins('23:30'), max: mins('03:00') }, f.time || mins('23:30'))}</div>
<div class="field"><h3>Vết thương sau gáy do vật gì gây ra?</h3>${radios('means', A.means, f.means)}</div>
${Object.entries(A.cards).map(([k, c]) => `<div class="field"><h3>${c.l}</h3>${sel(k)}</div>`).join('')}
${ui.fb ? `<div class="fb" role="alert"><p><b>Chỗ còn hở</b></p>${paras(ui.fb)}</div>` : ''}<button class="btn go" data-act="accuse">Buộc tội</button>${S.acc ? `<p class="muted" style="margin-top:.8rem">Đã buộc tội sai ${S.acc} lần.</p>` : ''}`;
}
function accuse() {
  const f = S.form, A = D.accuse, t = f.time || mins('23:30'), lost = ['who', 'place', 'means', ...Object.keys(A.cards)].filter(k => !f[k]);
  if (lost.length) { ui.fb = 'Lời buộc tội còn thiếu: ' + lost.map(k => ({ who: 'người ra tay', place: 'nơi xảy ra', means: 'vật gây ra vết thương' }[k] || A.cards[k].short)).join('; ') + '.'; return draw('.fb'); }
  let fb = ''; const fill = s => s.replace('{t}', clock(t));
  if (t < mins('01:00')) fb = fill(A.before); else if (t < A.ok.time[0]) fb = fill(A.mid);
  else if (f.place !== A.ok.place) fb = A.place.replace('{p}', A.places.find(x => x[0] === f.place)[1]);
  else if (t > A.ok.time[1]) fb = fill(A.after);
  else if (f.means !== A.ok.means) fb = A.meansNo;
  else if (f.who !== A.ok.who) fb = A.whoNo[f.who];
  else for (const k in A.cards) if (!A.cards[k].ok.includes(f[k])) { const c = A.cards[k]; fb = c.nos && c.nos[f[k]] || c.no.replace('{c}', card[f[k]].n); break; }
  if (fb) { if (++S.acc % 3 === 0) { for (const k in A.cards) delete f[k]; fb += '\n\n' + A.again; } ui.fb = fb; save(); return draw('.fb'); }
  S.fin = 0; ui.fb = null; save(); go('final');
}

// ---------- hints
// during the showdown chú Mẫn helps with the step the player is on
function nextHint() { const st = S.fin >= 0 && D.accuse.final.steps[S.fin]; if (st) return { until: st.id, h: st.h }; const ok = u => u === 'end' ? false : u === 'alibi' ? D.alibis.every(a => S.al[a.who]) : quest[u] ? S.q[u] : has(u); return D.hints.find(h => !ok(h.until)); }

// ---------- ending
const spotAt = { ngo: [11, 88] }; for (const s of D.scenes) spotAt[s.id] = [s.x, s.y];
const placeNames = () => [...D.scenes.filter(s => !s.sub).map(s => [s.id, s.id === 'hotro' ? 'Hố tro' : s.n]), ['ngo', 'Đầu ngõ']].map(([k, n]) => `<b class="pname" style="left:${spotAt[k][0]}%;top:${spotAt[k][1] - 10}%">${n}</b>`).join('');
const around = [[0, 0], [-8.6, 0], [8.6, 0], [-4.3, 10], [4.3, 10], [-12.9, 10], [12.9, 10]], row = [[0, 0], [8.6, 0], [17.2, 0], [4.3, 10], [12.9, 10]];
function endingView() {
  const E = D.ending, n = S.end, wrap = (h, body, b) => `<main class="page" id="main" tabindex="-1" style="place-items:start center"><div style="width:min(44rem,100%)"><h1>${h}</h1>${body}${b}</div></main>`, nextB = l => `<button class="btn" data-act="end-next">${l}</button>`;
  if (n === 0) return wrap(E.t, `<div class="read">${paras(E.confess)}</div>`, nextB('Dựng lại đêm ấy'));
  if (n === 1) {
    const st = D.truth.steps, i = ui.i || 0, at = w => { let p = 'nhatren'; for (const [t, pl] of D.truth.at[w]) if (mins(t) <= mins(st[i][0])) p = pl; return p; };
    const cnt = {}, dots = Object.keys(D.truth.at).map(w => { const p = at(w), k = cnt[p] = (cnt[p] || 0) + 1; const [x, y] = spotAt[p], [dx, dy] = p === 'nhatren' ? around[k - 1] : [row[k - 1][0] * (x > 50 ? -1 : 1), row[k - 1][1]]; return `<span class="dot ${!person[w] ? 'v' : ''}" data-w="${w}" style="left:${x + dx}%;top:${y + dy}%">${!person[w] ? 'B' : face(w, 'binh', person[w].n)}</span>`; }).join('');
    return shell2(`<h1>Dựng lại đêm ấy</h1><div class="split" style="margin-top:1rem"><div class="chart"><div>${img('bando', 'Sơ đồ xưởng với vị trí từng người')}${placeNames()}${dots}</div></div><div><p style="font:900 2.5rem/1 var(--read);font-variant-numeric:tabular-nums">${st[i][0]}</p><p class="read" id="panel" tabindex="-1" style="margin:.7rem 0 1rem;min-height:9rem">${st[i][1]}</p><div class="row"><button class="btn" data-rep="-1" ${i ? '' : 'disabled'}>Lùi</button>${i < st.length - 1 ? '<button class="btn go" data-rep="1">Tiếp</button>' : '<button class="btn go" data-act="end-next">Sau đêm ấy</button>'}<span class="muted">${i + 1}/${st.length}</span></div><p class="muted" style="margin-top:1rem">${E.dot}</p></div></div>`);
  }
  if (n === 2) return wrap('Sau đêm ấy', `<div class="read">${paras(E.epi)}</div>`, nextB('Xem lại các đầu mối'));
  const all = D.cards.filter(c => c.k !== 'suy' && c.y), seen = all.filter(c => has(c.id)), miss = all.filter(c => !has(c.id) && !c.opt), li = c => `<li><h3>${c.n}</h3>${c.key ? '<span class="stamp ok">Then chốt</span>' : '<span></span>'}<p>${c.y}</p></li>`;
  return shell2(`<h1>Các đầu mối</h1><div class="stats"><p><b>${seen.length}</b>/${seen.length + miss.length} đầu mối đã thấy</p><p><b>${S.acc}</b> lần buộc tội sai</p><p><b>${S.tries}</b> lần thử chưa đúng</p><p><b>${S.hintN}</b> lần nhờ chú Mẫn</p></div>
${miss.length ? `<h2>Bạn đã bỏ sót</h2><ul class="ledger" style="margin:.6rem 0 2rem">${miss.map(li).join('')}</ul>` : '<p class="read" style="margin-bottom:1.5rem">Bạn không bỏ sót đầu mối nào.</p>'}<h2>Bạn đã thấy</h2><ul class="ledger" style="margin-top:.6rem">${seen.map(li).join('')}</ul>
<section class="note"><h2>${E.source.t}</h2><div class="read" style="margin-top:.7rem">${paras(E.source.x)}</div></section>
<div class="row" style="margin-top:1.6rem"><button class="btn" data-act="end-back">Xem lại đêm ấy</button><button class="btn" data-act="ask-reset">Chơi lại từ đầu</button></div>`);
}
const shell2 = h => `<div><header class="top"><b>${TITLE}</b><span>Hồ sơ đã khép</span></header><main id="main" tabindex="-1">${h}</main></div>`;

// ---------- draw
function draw(focus) {
  const old = view === 'ending' && S.end === 1 ? [...document.querySelectorAll('.dot')].map(d => [d.dataset.w, d.style.left, d.style.top]) : [];
  const tab = $('.tabs'), sx = tab ? tab.scrollLeft : 0;
  app.innerHTML = V[view]();
  if ($('.tabs')) $('.tabs').scrollLeft = sx;
  if (old.length) { const now = new Map([...document.querySelectorAll('.dot')].map(d => [d.dataset.w, d])); for (const [w, l, t] of old) { const d = now.get(w); if (!d) continue; const nl = d.style.left, nt = d.style.top; d.style.transition = 'none'; d.style.left = l; d.style.top = t; d.offsetWidth; d.style.transition = ''; d.style.left = nl; d.style.top = nt; } }
  for (const e of app.querySelectorAll('.evid')) e.addEventListener('toggle', () => { const id = e.dataset.ev; if (e.open && S.fresh.includes(id)) { S.fresh = S.fresh.filter(x => x !== id); save(); const b = $('.nav .badge'); if (b) S.fresh.length ? b.textContent = S.fresh.length : b.remove(); } });
  if (focus) { const e = $(focus); if (e) { if (!e.hasAttribute('tabindex')) e.tabIndex = -1; e.focus({ preventScroll: true }); const r = e.getBoundingClientRect(), low = innerWidth < 960 ? 76 : 0; if (r.top < 0 || r.bottom > innerHeight - low) e.scrollIntoView({ block: r.height > innerHeight * .7 ? 'start' : 'center' }); } }
}
function go(v, a = null, keep) { view = v; arg = a; ui = keep || {}; draw(); scrollTo(0, 0); const m = $('#main'); if (m) m.focus({ preventScroll: true }); }

// ---------- dialogs
function dialog(title, body, foot = '', onclose) {
  const d = document.createElement('dialog'); d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="dhead"><h2>${title}</h2><button class="x" data-close aria-label="Đóng">×</button></div><div class="dbody">${body}</div>${foot ? `<div class="dfoot">${foot}</div>` : ''}`;
  const back = document.activeElement; document.body.append(d);
  d.addEventListener('close', () => { d.remove(); if (onclose) onclose(d.returnValue); else if (back && back.isConnected) back.focus({ preventScroll: true }); });
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(''); });
  d.showModal(); d.scrollTop = 0; return d;
}
const popup = (t, b, l, fn) => { const d = dialog(t, b, `<span></span><button class="btn go" data-ok>${l}</button>`, fn); d.querySelector('[data-ok]').onclick = () => d.close('ok'); d.querySelector('[data-ok]').focus(); };
function readCard(id) {
  const c = card[id]; S.fresh = S.fresh.filter(x => x !== id); save();
  dialog(c.n, `${body(c)}<p class="muted" style="margin-top:1rem">${c.who ? 'Lời khai của ' + person[c.who].full : kinds[c.k] + (c.src ? '. ' + c.src : '')}</p>`, '', () => { if (view === 'notes' && !$('dialog')) { const y = scrollY; draw(); scrollTo(0, y); const b = $(`[data-card="${id}"]`); if (b) b.focus({ preventScroll: true }); } });
}
let pickMode = 'by';
function pickCards({ title, note = '', max = 5, chosen = [], filter, cta, done }) {
  let sel = [...chosen], q = ''; const all = S.cards.map(i => card[i]).filter(c => !filter || filter(c)), short = all.length <= 10, used = new Set(D.questions.filter(x => S.q[x.id]).flatMap(x => S.pins[x.id] || []));
  const open = new Set(all.filter(c => sel.includes(c.id)).map(c => origin[c.id]));
  const d = dialog(title, `${note ? `<p style="margin-bottom:.8rem">${note}</p>` : ''}${short ? '' : '<input type="search" class="search" placeholder="Tìm theo tên hoặc nội dung" aria-label="Tìm đầu mối"><div class="tabs"></div>'}<div class="pick"></div>`, `<span id="cnt" aria-live="polite"></span><button class="btn go" data-ok>${cta}</button>`, v => { if (v === 'ok') done(sel); });
  const item = c => `<li><button class="p" data-sel="${c.id}" aria-pressed="${sel.includes(c.id)}">${thumb(c)}<b>${c.n}<small>${sel.includes(c.id) ? 'Đang chọn' : kinds[c.k] + (used.has(c.id) ? ', đã dùng' : '')}</small></b></button><button class="rd" data-rd="${c.id}" aria-label="Đọc ${esc(c.n)}">Đọc</button></li>`;
  const paint = () => {
    const st = d.scrollTop, list = find([...all].reverse(), q), tabs = d.querySelector('.tabs');
    if (tabs) tabs.innerHTML = [['by', 'Theo nơi và người'], ['new', 'Mới nhất']].map(([k, l]) => `<button aria-selected="${pickMode === k}" data-pm="${k}">${l}</button>`).join('');
    d.querySelector('.pick').innerHTML = !list.length ? '<p class="read">Không có đầu mối nào khớp.</p>' : short || q || pickMode === 'new' ? `<ul>${list.map(item).join('')}</ul>` : groups(list).map(([n, l]) => { const k = l.filter(c => sel.includes(c.id)).length; return `<section><button class="grp" data-grp="${esc(n)}" aria-expanded="${open.has(n)}">${n}<small>${k ? `chọn ${k} / ` : ''}${l.length}</small></button>${open.has(n) ? `<ul>${l.map(item).join('')}</ul>` : ''}</section>`; }).join('');
    d.querySelector('#cnt').textContent = max > 1 ? `Đang chọn ${sel.length}/${max}` : sel.length ? card[sel[0]].n : ''; d.querySelector('[data-ok]').disabled = !sel.length && max === 1; d.scrollTop = st;
  };
  d.addEventListener('input', e => { if (e.target.type === 'search') { q = e.target.value; paint(); } });
  d.addEventListener('click', e => {
    const s = e.target.closest('[data-sel]'), r = e.target.closest('[data-rd]'), m = e.target.closest('[data-pm]'), g = e.target.closest('[data-grp]');
    if (e.target.closest('[data-ok]')) return d.close('ok');
    if (r) { e.stopPropagation(); return readCard(r.dataset.rd); }
    if (m) { pickMode = m.dataset.pm; paint(); d.querySelector(`[data-pm="${pickMode}"]`).focus(); }
    if (g) { const n = g.dataset.grp; open.has(n) ? open.delete(n) : open.add(n); paint(); d.querySelector(`[data-grp="${CSS.escape(n)}"]`).focus({ preventScroll: true }); }
    if (s) { const id = s.dataset.sel; if (sel.includes(id)) sel = sel.filter(x => x !== id); else if (max === 1) sel = [id]; else if (sel.length < max) sel.push(id); else { d.querySelector('#cnt').textContent = `Tối đa ${max}. Bỏ bớt một thứ đã.`; return; } paint(); d.querySelector(`[data-sel="${id}"]`).focus({ preventScroll: true }); }
  });
  paint();
}

// ---------- talking
const speak = o => { ui.say = o; draw('#panel'); };
let noI = 0;
function showTo(id) {
  const p = person[arg], c = card[id], t = p.show && p.show[id];
  const br = p.breaks.find(b => b.with.includes(id) && has(b.on) && !S.broke[p.id + b.on]);
  const nudge = '\n\nChú Mẫn ghé tai bạn: “Đưa ra không vậy thì họ lảng đi, cán bộ. Phải bấm Đối chất, đặt nó cạnh đúng câu họ đã khai.”';
  if (t) return speak({ q: `Bạn đưa ra: ${c.n}`, a: t + (br ? nudge : ''), m: br ? 'canh' : p.m });
  if (br) return speak({ q: `Bạn đưa ra: ${c.n}`, a: `${p.n} nhìn rất lâu, rồi trả lại mà không nói gì.` + nudge, m: 'canh' });
  speak({ q: `Bạn đưa ra: ${c.n}`, a: p.no[noI++ % p.no.length], m: p.m });
}
// Four kinds of reply: the statement breaks; they argue back; the two really clash but it is too early to say so; no link at all
function confront() {
  const p = person[arg];
  pickCards({ title: 'Đối chất: câu nào?', note: `Chọn câu ${p.n} đã khai mà bạn không tin.`, max: 1, filter: c => c.who === p.id, cta: 'Tiếp', done: ([st]) => pickCards({ title: 'Bằng gì?', note: `“${card[st].n}”. Chọn đầu mối cho thấy câu này sai.`, max: 1, filter: c => c.who !== p.id, cta: 'Đặt lên bàn', done: ([ev]) => {
    const b = p.breaks.find(x => x.on === st), q = `Bạn đặt “${card[ev].n}” cạnh câu “${card[st].n}”`, done = b && S.broke[p.id + st];
    if (done) return speak({ q, m: p.m, a: `Chuyện này ${p.x} đã nói thêm rồi. Muốn bắt bẻ thì phải nhắm vào lời khai mới.` });
    if (b && b.with.includes(ev)) { S.broke[p.id + st] = 1; give(b.gives); return speak({ q, a: b.as && b.as[ev] || b.a, m: b.m, got: b.gives }); }
    S.tries++; save();
    if (b && b.near && b.near[ev]) return speak({ q, a: b.near[ev], m: 'canh' });
    if (p.holds && (p.holds[st] || []).includes(ev)) return speak({ q: `Bạn định đặt “${card[ev].n}” cạnh câu “${card[st].n}”`, m: p.m, a: `Hai thứ này đúng là không khớp nhau. Nhưng nói ra lúc này thì ${p.x} kịp nghĩ cách chối. Bạn giữ lại đã.` });
    // one answer for every statement, true or false: a random card must never tell which ones are lies
    speak({ q, m: p.m, a: p.no[noI++ % p.no.length] + '\n\nThứ này không làm câu ấy sai.' });
  } }) });
}

// ---------- events
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.go) return go(d.go);
  if (d.scene) { const s = scene[d.scene]; if (S.ch < s.ch) return popup(s.n, `<div class="read"><p>${s.shut || 'Bạn chưa có lý do gì để tới đó.'}</p></div>`, 'Để sau'); return go('scene', d.scene); }
  if (d.spot !== undefined) { const i = +d.spot; if (i < 0) { ui.spot = undefined; return draw('#panel'); } const s = scene[arg]; ui.spot = i; const first = !S.spots[s.id + i]; S.spots[s.id + i] = 1; give(s.spots[i].g); ui.just = first || (s.spots[i].g || []).length === 1 ? s.spots[i].g || [] : []; draw('#panel'); return save(); }
  if (d.more !== undefined) { const s = scene[arg], k = s.id + ui.spot + '.' + d.more; S.more[k] = 1; const g = s.spots[ui.spot].more[+d.more].g; give(g); ui.just = g; draw(`[data-ev="${g[0]}"]`); return save(); }
  if (d.card) return readCard(d.card);
  if (d.talk) return go('talk', d.talk);
  if (d.topic) { const p = person[arg], t = p.topics.find(x => x.id === d.topic); S.asked[p.id + t.id] = 1; give(t.gives); speak({ q: t.q, a: t.a, m: t.m, got: t.gives }); return save(); }
  if (d.f) { ui.f = d.f; return draw(`[data-f="${d.f}"]`); }
  if (d.t) { ui = { t: d.t }; return draw(`[data-t="${d.t}"]`); }
  if (d.q) { const was = b.getAttribute('aria-expanded') === 'true'; ui.q = was ? null : d.q; ui.fb = null; return draw(`[data-q="${d.q}"]`); }
  if (d.pin) { const [t, id] = d.pin.split(':'), box = t === 'q' ? S.pins : S.apins; return pickCards({ title: 'Ghim đầu mối', note: t === 'q' ? quest[id].n : `${person[id].n}: ${ally[id].claim}`, chosen: box[id] || [], cta: 'Ghim', done: s => { box[id] = s; save(); if (ui.fbq === id) ui.fb = null; if (t === 'q') ui.q = id; draw(`[data-pin="${d.pin}"]`); } }); }
  if (d.unpin) { const [t, id] = d.in.split(':'), box = t === 'q' ? S.pins : S.apins; box[id] = box[id].filter(x => x !== d.unpin); save(); return draw(`[data-pin="${d.in}"]`); }
  if (d.step) { const r = $('#r-' + d.for); r.value = +r.value + +d.step; return setTime(r); }
  if (d.try) return tryQ(d.try);
  if (d.al) return tryAl(d.who, d.al === '1');
  if (d.fpick) return pickCards({ title: D.accuse.cards[d.fpick].l, max: 1, chosen: S.form[d.fpick] ? [S.form[d.fpick]] : [], cta: 'Chọn', done: s => { S.form[d.fpick] = s[0]; ui.fb = null; save(); draw(`[data-fpick="${d.fpick}"]`); } });
  if (d.rep) { ui.i = (ui.i || 0) + +d.rep; return draw('#panel'); }
  const act = {
    start() { S = blank(); S.on = 1; S.ch = 1; give(D.chapters[0].g); save(); go('chapter'); },
    resume() { S.end >= 0 ? go('ending') : S.fin >= 0 ? go('final') : go(S.ch ? 'map' : 'chapter'); },
    'ask-reset'() { popup('Chơi lại từ đầu?', '<p class="read">Mọi thứ đã tìm được trong ván này sẽ mất.</p>', 'Xóa và chơi lại', v => { if (v === 'ok') act.start(); }); },
    cover() { go('cover'); },
    show() { pickCards({ title: 'Đưa ra cho xem', note: 'Đưa một thứ để xem họ nói gì. Muốn bắt bẻ một câu khai thì dùng Đối chất.', max: 1, cta: 'Đưa', filter: c => c.who !== arg, done: s => showTo(s[0]) }); },
    break() { confront(); },
    hint() { const h = nextHint(); if (!h) return; S.hints[h.until] = (S.hints[h.until] || 0) + 1; S.hintN++; save(); draw('#panel'); },
    accuse() { accuse(); },
    withdraw() { popup('Rút lời buộc tội?', '<p class="read">Phiếu buộc tội vẫn giữ nguyên để bạn sửa. Nhưng lần sau phải đối mặt lại từ bước 1.</p>', 'Rút lời', v => { if (v !== 'ok') return; S.fin = -1; ui = { t: 'ac' }; save(); view = 'think'; draw('#main'); scrollTo(0, 0); }); },
    answer() { const st = D.accuse.final.steps[S.fin]; pickCards({ title: st.ask, max: 1, cta: 'Đặt lên bàn', done: ([id]) => { if (st.ok.includes(id)) { S.fin++; ui.fb = { good: 1, t: st.opens && st.opens[id] ? [st.opens[id], ...st.win.split('\n\n').slice(1)].join('\n\n') : st.win }; } else { S.tries++; ui.fb = { t: (st.nos && st.nos[id]) || st.no }; } save(); draw('#panel'); } }); },
    end() { S.end = 0; save(); go('ending'); }, 'end-next'() { S.end++; save(); go('ending'); }, 'end-back'() { S.end = 1; save(); go('ending'); },
  };
  if (d.act) act[d.act]();
});
function setTime(r) { const id = r.dataset.range, v = +r.value; $('#o-' + id).textContent = clock(v); r.setAttribute('aria-valuetext', clock(v)); if (id === 'acc') S.form.time = v; else S.ans[id] = v; save(); }
app.addEventListener('input', e => { const t = e.target; if (t.dataset.range) setTime(t); if (t.id === 'nq') { ui.nq = t.value; $('#nlist').innerHTML = noteList(); } if (t.id === 'note') { S.note = t.value; save(); } });
app.addEventListener('change', e => { const t = e.target; if (t.type !== 'radio') return; if (t.name === 'who' || t.name === 'place' || t.name === 'means') S.form[t.name] = t.value; else S.ans[t.name] = t.value; save(); });
document.addEventListener('click', e => { const c = e.target.closest('dialog [data-card]'); if (c) { e.stopPropagation(); readCard(c.dataset.card); } });
document.addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || $('dialog') || /TEXTAREA|INPUT/.test(e.target.tagName) || !S.on || !parentOf[view]) return; const n = nav[+e.key - 1]; if (n) go(n[0]); });
draw();
})();
