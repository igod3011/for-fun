// Packs src/ into ../js/data.js and writes ../index.html. The text is masked, so a casual look at the source gives
// nothing away. Shapes: hop-dong.md.   node ho-so/build.js          the case
//                                       node ho-so/build.js --mau    the invented sample case (engine tests)
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), note = [], bad = [];
const FILES = ['cards', 'people', 'world', 'loikhai', 'goiy', 'doichat', 'giaodien'];

// ---------- content: the case, or the sample when something is not written yet
function load(dir) {
  const o = {};
  for (const f of [...FILES, 'tranh', 'quansat']) {
    const p = path.join(dir, f + '.js'); if (!fs.existsSync(p)) { if (f !== 'tranh' && f !== 'quansat') note.push(`chưa có ${f}.js`); continue; }
    try { o[f] = require(p); } catch (e) { bad.push(`${f}.js: ${e.message.split('\n')[0]}`); }
  }
  return o;
}
const mau = process.argv.includes('--mau');
let src = load(path.join(__dirname, mau ? 'mau' : 'src')), sample = mau;
const need = ['cards', 'people', 'world', 'loikhai', 'giaodien'];
if (!mau && !src.doichat && src.world) { // the showdown is written last; a stand-in lets everything else be tried
  const w = src.world.scenes[0].id, some = src.cards.cards[0].id;
  src.doichat = { final: { intro: ['(Màn đối mặt chưa viết.)'], last: '(chưa viết)', steps: [{ id: 'f1', say: '(chưa viết)', ask: '(chưa viết)', ok: [some], win: '(chưa viết)', done: '(chưa viết)', no: '(chưa viết)' }] }, truth: { at: { [src.people.people[0].id]: [['22:00', w]] }, steps: [['22:00', '(chưa viết)']] }, ending: { t: '(chưa viết)', confess: ['(chưa viết)'], epi: ['(chưa viết)'], source: { t: '(chưa viết)', x: ['(chưa viết)'] } } };
}
if (!mau && (bad.length || need.some(f => !src[f]))) {
  console.log('CHƯA ĐỦ NỘI DUNG, dùng vụ mẫu:', [...note, ...bad].join('; ')); src = load(path.join(__dirname, 'mau')); sample = true;
}
// measurements on the finished pictures (src/dat.js) win over the first guesses
const dat = path.join(__dirname, 'src/dat.js'), DAT = !sample && fs.existsSync(dat) ? require(dat) : {};
const { ui } = src.giaodien, W = src.world, C = src.doichat, G = src.goiy || {}, day = ui.day === undefined ? 12 : ui.day;
const mins = s => { if (typeof s !== 'string') return s; const [h, m] = s.split(':').map(Number); return (h < day ? h + 24 : h) * 60 + m; };
const list = x => x === undefined ? [] : Array.isArray(x) ? x : [x];

// ---------- cards: both files, one entry per id, the solver's notes stay at home
const byId = new Map(); for (const c of [...src.cards.cards, ...((src.loikhai || {}).cards || [])]) byId.set(c.id, c);
const cards = [...byId.values()].map(({ id, k, n, h, y, key, opt, i, src, who }) => ({ id, k, n, h, y, key, opt, i, src, who }));
for (const c of cards) if (!c.i && (DAT.the || {})[c.id]) c.i = DAT.the[c.id];
const people = src.people.people;

// ---------- pictures
const T = src.tranh || {}, dirImg = path.join(root, 'images'), want = {}, named = { ...(T.tranh || {}) };
for (const k in DAT.tranh || {}) if (!named[k] && named[DAT.tranh[k]]) named[k] = named[DAT.tranh[k]];
const ask = id => { if (id) want[id] = 1; };
ask('bia'); if (!ui.map) ask('bando');
const noi = { ...T.noi, ...DAT.noi }, diem = { ...T.diem, ...DAT.diem };
for (const c of cards) ask(c.i);
const scenes = W.scenes.map(s => { const o = { ...s, i: s.i || 'c-' + s.id }; if (noi[s.id]) { [o.x, o.y, o.lab, o.short] = noi[s.id]; o.sub = undefined; } ask(o.i); if (s.alt) { o.i2 = o.i + s.alt.suffix; ask(o.i2); } const d = diem[o.i]; o.spots = s.spots.map((p, i) => d && d[i] ? { ...p, x: d[i][0], y: d[i][1] } : p); return o; });
const portraits = [...people.map(p => 'p-' + p.id), ui.helper.p, ...(T.nguoi || [])];
const last = C.final.i || DAT.cuoi; if (last) ask(last);
const quansat = (src.quansat || {}).quansat;
for (const k in quansat || {}) for (const s of [...quansat[k].spots, ...(quansat[k].plain || [])]) { const m = ((DAT.qs || {})[k] || {})[s.id || s.in]; if (m) [s.x, s.y, s.r] = m; }
for (const q of Object.values(quansat || {})) JSON.stringify(q, (k, v) => { if ((k === 'i' || k === 'anh') && typeof v === 'string') ask(v); return v; });
const taken = new Set(Object.values(named).map(x => x.f)), next = pre => { for (let n = 1; ; n++) { const f = `${pre}-${String(n).padStart(2, '0')}`; if (!taken.has(f)) { taken.add(f); return f; } } };
const kind = id => id === 'bia' || id === 'bando' ? null : { c: 'canh', p: 'nguoi', v: 'vat' }[id.split('-')[0]] || 'vat';
for (const id of [...Object.keys(want), ...portraits]) if (!named[id]) named[id] = { f: kind(id) ? next(kind(id)) : id };
for (const k in DAT.alt || {}) if (named[k] && !named[k].alt) named[k] = { ...named[k], alt: DAT.alt[k] };
const jpeg = f => { const b = fs.readFileSync(f); for (let i = 2; i < b.length;) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); } throw Error('không đọc được cỡ ảnh ' + f); };
const exts = ['.jpg', '.jpeg', '.png', '.webp'], sizeOf = f => /\.jpe?g$/.test(f) ? jpeg(f) : /\.png$/.test(f) ? [fs.readFileSync(f).readUInt32BE(16), fs.readFileSync(f).readUInt32BE(20)] : [3, 2];
const pic = {}, lost = [], names = {};
const small = path.join(dirImg, 'nho'); let canThumb = !process.argv.includes('--khong-anh-nho');
function add(id, base, alt, w, h) {
  names[id] = base; const e = exts.find(x => fs.existsSync(path.join(dirImg, base + x)));
  if (!e) { pic[id] = { x: 1, w, h, a: alt || '' }; lost.push(base); return; }
  const f = path.join(dirImg, base + e), s = sizeOf(f), p = pic[id] = { f: base + e, w: s[0], h: s[1], a: alt || '' };
  if (kind(id) === null || kind(id) === 'canh') return;
  const t = path.join(small, base + '.jpg');
  if (canThumb && (!fs.existsSync(t) || fs.statSync(t).mtimeMs < fs.statSync(f).mtimeMs)) try { fs.mkdirSync(small, { recursive: true }); execFileSync('convert', [f, '-resize', '320x320', '-strip', '-quality', '78', t], { stdio: 'ignore' }); } catch (x) { canThumb = false; note.push('không có ImageMagick, dùng ảnh lớn làm ảnh nhỏ'); }
  if (fs.existsSync(t)) p.t = 'nho/' + base + '.jpg';
}
for (const id in want) add(id, named[id].f, named[id].alt, 3, 2);
for (const id of new Set(portraits)) for (const m of [1, 2, 3, 4]) add(id + '-' + m, named[id].f + '-' + m, named[id].alt, 9, 11);
if (sample) for (const id in pic) if (T.tranh && !T.tranh[id] && !/^p-/.test(id)) pic[id] = { x: 1, w: pic[id].w, h: pic[id].h, a: '' };

// ---------- the accusation, case 2 form or the new one
const A = W.accuse, sai = G.sai || {};
function accusation() {
  let fields = A.fields, order = A.order;
  if (!fields) {
    const t = A.time || {}, ok = A.ok.time.map(mins);
    fields = [{ id: 'who', l: 'Ai đã ra tay?', short: 'người ra tay', type: 'people', more: A.who, ok: A.ok.who, no: A.whoNo },
      { id: 'place', l: 'Ở đâu?', short: 'nơi xảy ra', opts: A.places, ok: A.ok.place, no: { '*': (A.place || '').replace('{p}', '{c}') } },
      { id: 'time', l: 'Lúc mấy giờ?', short: 'giờ', type: 'time', min: t.min || ok[0] - 90, max: t.max || ok[1] + 90, ok, early: A.mid, late: A.after },
      { id: 'means', l: 'Vết thương do vật gì gây ra?', short: 'vật gây ra vết thương', opts: A.means, ok: A.ok.means, no: { '*': A.meansNo } }].filter(f => f.type || f.opts);
    order = order || ['time', 'place', 'means', 'who'].filter(i => fields.some(f => f.id === i));
  }
  fields = fields.map(f => { const n = sai[f.id] || {}; return f.type === 'time' ? { ...f, min: mins(f.min), max: mins(f.max), ok: f.ok.map(mins), early: n.early || f.early, late: n.late || f.late, nos: (n.nos || f.nos || []).map(z => ({ ...z, to: mins(z.to) })) } : { ...f, no: { ...(typeof f.no === 'string' ? { '*': f.no } : f.no), ...(typeof n === 'string' ? { '*': n } : n) } }; });
  const cs = {}; // a field and a proof may carry the same id in world.js; on the form they are two different things
  for (const k in A.cards) cs[fields.some(f => f.id === k) ? 'bang-' + k : k] = { ...A.cards[k], ...(sai.cards && sai.cards[k] || {}) };
  return { ch: A.ch || W.chapters.length, needs: A.needs, lock: A.lock, locks: A.locks, t: A.t || 'Biết tên thôi thì chưa đủ. Bạn phải trả lời hết các câu dưới đây và đưa ra bằng chứng. Sau đó người bị buộc tội sẽ cãi lại từng câu, và bạn trả lời bằng vật chứng.', fields, order: order || fields.map(f => f.id), cards: cs, again: sai.again || A.again };
}

// ---------- everything the page needs
const chapters = W.chapters.map(c => { const o = (C.chapters || []).find(x => x.n === c.n) || {}; return { n: c.n, t: o.t || c.t, x: o.x || c.x || [], g: c.g || o.g || [] }; });
const questions = W.questions.map(q => q.ans && q.ans.type === 'time' ? { ...q, ans: { ...q.ans, min: mins(q.ans.min), max: mins(q.ans.max), ok: q.ans.ok.map(mins) } } : q);
const final = { t: ui.words.finalT || 'Đối mặt', back: 'Quay lại đối mặt', cta: 'Nghe người đó nói', ...C.final, i: last };
const fix = p => ({ ...p, topics: p.topics || [], breaks: p.breaks || [], no: p.no && p.no.length ? p.no : ['“Cái này tôi không biết.”'] });
const data = { ui, cards, people: people.map(fix), scenes, chapters, questions, board: { ch: W.chapters.length, ...W.board }, alibis: W.alibis, accuse: accusation(), hints: G.hints || W.hints, final, truth: DAT.truth ? { ...C.truth, places: { ...C.truth.places, ...DAT.truth } } : C.truth, ending: C.ending, pic, quansat };
if (!data.hints) { data.hints = [{ until: 'end', h: ['…', '…', '…'] }]; note.push('chưa có gợi ý'); }
const key = 'vu-' + ui.slot, buf = Buffer.from(JSON.stringify(data)); for (let i = 0; i < buf.length; i++) buf[i] ^= key.charCodeAt(i % key.length) ^ (i * 31 & 255);
const out = mau ? path.join(process.argv[process.argv.indexOf('--mau') + 1] || path.join(__dirname, '../../.shots-mau')) : root;
if (mau) for (const d of ['js', 'css', 'fonts', 'images']) { fs.mkdirSync(path.join(out, d), { recursive: true }); fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true }); }
fs.writeFileSync(path.join(out, 'js/data.js'), `window.HO_SO=${JSON.stringify([key, buf.toString('base64')])};\n`);

// ---------- the page itself
const qs = fs.existsSync(path.join(root, 'js/quan-sat.js')) && data.quansat, qcss = qs && fs.existsSync(path.join(root, 'css/quan-sat.css'));
const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<title>${attr(ui.title)}</title>
<meta name="description" content="${attr(ui.about)}">
<meta name="theme-color" content="${ui.color}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(ui.icon)}">
<link rel="stylesheet" href="css/style.css">
${qcss ? '<link rel="stylesheet" href="css/quan-sat.css">\n' : ''}<link rel="stylesheet" href="css/theme.css">
</head>
<body>
<a class="skip" href="#main">Tới nội dung chính</a>
<div id="app"><p class="boot">Đang mở hồ sơ…</p></div>
<div id="live" class="sr" aria-live="polite"></div>
<noscript><p class="boot">Trò chơi cần bật JavaScript.</p></noscript>
<script src="js/data.js"></script>
${qs ? '<script src="js/quan-sat.js"></script>\n' : ''}<script src="js/app.js"></script>
</body>
</html>
`);
if (!mau) fs.writeFileSync(path.join(__dirname, 'ten-anh.json'), JSON.stringify(names, null, 1) + '\n');
console.log(sample ? 'VỤ MẪU' : ui.title, '| data.js', Math.round(buf.length * 4 / 3 / 1024), 'KB |', cards.length, 'thẻ |', Object.keys(pic).length - lost.length, 'ảnh có,', lost.length, 'ảnh thiếu' + (lost.length ? ': ' + lost.slice(0, 40).join(' ') : ''));
if (note.length && !sample) console.log('Ghi chú:', note.join('; '));
module.exports = { data, sample, lost, bad };
