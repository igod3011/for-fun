// Packs src/ into ../js/data.js. The text is masked so that a casual look at the source shows nothing.
const fs = require('fs'), path = require('path');
const { cards, tide } = require('./src/cards'), { people } = require('./src/people'), world = require('./src/world'), { A } = require('./src/art');
// neutral picture names
const name = {}; let n = { c: 0, p: 0, v: 0 }; const pre = { c: 'canh', p: 'nguoi', v: 'vat' };
for (const k of Object.keys(A).sort((a, b) => a.split('').reverse().join('') < b.split('').reverse().join('') ? -1 : 1)) { const t = k.split('-')[0]; name[k] = n[t] === undefined ? k : `${pre[t]}-${String(++n[t]).padStart(2, '0')}`; }
const art = {}; for (const k in A) art[name[k]] = A[k].replace(/\n/g, '');
for (const c of cards) if (c.i && c.i !== 'chart') { if (!name[c.i]) throw Error('no picture ' + c.i); c.i = name[c.i]; }
for (const s of world.scenes) { s.i = name['c-' + s.id]; if (!s.i) throw Error('no scene ' + s.id); }
for (const p of people) p.i = name['p-' + p.id];
const late = Object.entries(require('./src/prompts').latePrompts).map(([k, v]) => { if (!name[k]) throw Error(k); return [name[k], v]; }).sort();
const data = { cards, tide, people, ...world, nhan: name['p-nhan'], art };
const key = Buffer.from('hon-lang-1996'), buf = Buffer.from(JSON.stringify(data));
for (let i = 0; i < buf.length; i++) buf[i] ^= key[i % key.length] ^ (i * 31 & 255);
fs.writeFileSync(path.join(__dirname, '../js/data.js'), `window.HO_SO="${buf.toString('base64')}";\n`);
fs.writeFileSync(path.join(__dirname, 'loi-nhac-vat-chung.md'), '# Lời nhắc vẽ tranh vật chứng (LỘ LỜI GIẢI)\n\nDán đoạn phong cách chung trong `../HUONG-DAN-ANH.md` trước, rồi thêm một trong các mô tả dưới đây.\n\n' + late.map(([k, t]) => `**\`${k}\`**\n> ${t}.\n`).join('\n'));
fs.writeFileSync(path.join(__dirname, 'ten-anh.json'), JSON.stringify(name, null, 1));
console.log('data.js', Math.round(buf.length * 4 / 3 / 1024), 'KB,', cards.length, 'cards');
