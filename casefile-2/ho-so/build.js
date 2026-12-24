// Packs src/ into ../js/data.js. The text is masked, so a casual look at the source gives nothing away.
const fs = require('fs'), path = require('path');
const { cards } = require('./src/cards'), { people } = require('./src/people'), world = require('./src/world');
const { A, MOODS } = require('./src/art'), P = require('./src/prompts');

// neutral picture names: canh-NN (places), nguoi-NN-M (portraits, M = expression), vat-NN (things)
const MO = {}; MOODS.forEach((m, i) => MO[m] = String(i + 1));
const name = {}; const n = { c: 0, p: 0, v: 0 }; const pre = { c: 'canh', p: 'nguoi', v: 'vat' };
const base = {};
for (const k of Object.keys(A).sort()) {
  const t = k.split('-')[0];
  if (t === 'p') { const who = k.slice(0, k.lastIndexOf('-')), mood = k.slice(k.lastIndexOf('-') + 1); if (!base[who]) base[who] = `nguoi-${String(++n.p).padStart(2, '0')}`; name[k] = `${base[who]}-${MO[mood]}`; }
  else name[k] = pre[t] ? `${pre[t]}-${String(++n[t]).padStart(2, '0')}` : k;
}
const art = {}; for (const k in A) art[name[k]] = A[k].replace(/\n/g, '');
for (const c of cards) if (c.i) { if (!name[c.i]) throw Error('no picture ' + c.i); c.i = name[c.i]; }
for (const s of world.scenes) { s.i = name['c-' + s.id]; if (s.alt) s.i2 = name['c-' + s.id + s.alt.suffix]; if (!s.i || (s.alt && !s.i2)) throw Error('no scene picture ' + s.id); }
world.accuse.final.i = name['v-bancuoi'];
for (const p of people) { p.i = base['p-' + p.id]; if (!p.i) throw Error('no portrait ' + p.id); }

const data = { cards, people, ...world, moods: MO, man: base['p-man'], art };
const key = Buffer.from('ben-chua-2007'), buf = Buffer.from(JSON.stringify(data));
for (let i = 0; i < buf.length; i++) buf[i] ^= key[i % key.length] ^ (i * 31 & 255);
fs.writeFileSync(path.join(__dirname, '../js/data.js'), `window.HO_SO="${buf.toString('base64')}";\n`);

// the public guide: style, places, portraits. Nothing here says what happened.
const list = (o, fn) => Object.entries(o).map(([k, v]) => fn(name[k] || k, v)).sort().join('\n');
fs.writeFileSync(path.join(__dirname, '../HUONG-DAN-ANH.md'), `# Thay tranh bằng ảnh của bạn

Tranh trong trò chơi được vẽ sẵn bằng mã, mở ra là chơi được ngay. Nếu muốn thay bằng ảnh do Gemini
(hoặc công cụ khác) tạo ra thì làm ba bước:

1. Tạo ảnh theo đúng tên file bên dưới, ví dụ \`canh-01.png\`, \`nguoi-03-2.jpg\`.
2. Chép chúng vào thư mục \`images/\`.
3. Mở \`images/danh-sach.js\` và thêm tên file vào danh sách.

Thiếu file nào thì trò chơi dùng tranh vẽ sẵn của file đó, nên bạn có thể thay dần từng tấm.

## Đoạn mô tả phong cách (dán trước mọi lời nhắc)

> ${P.style.split('\n').join('\n> ')}

## Kích thước

| Loại | Tên file | Kích thước |
| --- | --- | --- |
| Bìa | \`bia\` | 1200 × 800 |
| Sơ đồ xưởng | \`bando\` | 800 × 560 |
| Cảnh | \`canh-01\` … | 800 × 560 |
| Chân dung | \`nguoi-01-1\` … | 360 × 440 |
| Vật chứng | \`vat-01\` … | 480 × 320 |

## Bìa và sơ đồ

**\`bia\`**
> Miệng một lò gốm đốt củi đang cháy trong đêm, nhìn chếch từ bên hông. Một người đứng quay lưng về phía người xem, nhìn vào lửa. Củi chất thành đống bên cạnh, khói bốc lên bầu trời đầy sao.

**\`bando\`**
> Sơ đồ một xưởng gốm ven sông nhìn từ trên cao, vẽ tay. Sông chảy ngang hết mép trên. Buồng khuôn ở phía trên, hơi lệch trái. Hố tro nằm trên bờ, phía trên bên phải, cạnh bến đò. Nhà trên ở bên trái, sân phơi ở giữa phía dưới, lò bầu ở bên phải, nhà kho củi ở dưới lò. Một cái hiên lợp mái nối nhà trên, buồng khuôn và lò. Một lối đất chạy từ sau buồng khuôn, qua hố tro, vòng xuống sân phơi. Ngõ đất ra đường cái ở góc dưới bên trái.

## Cảnh

${list(P.scenes, (k, v) => `**\`${k}\`**\n> ${v}.\n`)}
Lời nhắc cho \`${name['c-buongkhuon-mo']}\` nằm trong \`ho-so/loi-nhac-vat-chung.md\`, đọc sau khi đã chơi xong.

## Chân dung

Mỗi người có sáu vẻ mặt. Giữ nguyên khuôn mặt, quần áo và ánh sáng giữa sáu tấm, chỉ đổi vẻ mặt:

${Object.entries(P.moods).map(([k, v]) => `- \`…-${MO[k]}\`: ${v}`).join('\n')}

${Object.entries(P.people).map(([k, v]) => `**\`${base[k]}-1\` … \`${base[k]}-6\`**\n> ${v}, ${P.moods.binh}.\n`).sort().join('\n')}
## Vật chứng

Lời nhắc cho tranh vật chứng nằm trong \`ho-so/loi-nhac-vat-chung.md\`, vì đọc nó là lộ mất các đầu mối.
`);

// the spoiler half
fs.writeFileSync(path.join(__dirname, 'loi-nhac-vat-chung.md'), `# Lời nhắc vẽ tranh vật chứng (LỘ ĐẦU MỐI)

Dán đoạn mô tả phong cách trong \`../HUONG-DAN-ANH.md\` trước, rồi thêm một trong các mô tả dưới đây. Khổ 480 × 320, riêng tranh cảnh là 800 × 560.

${list(P.latePrompts, (k, v) => `**\`${k}\`**\n> ${v}.\n`)}`);
fs.writeFileSync(path.join(__dirname, 'ten-anh.json'), JSON.stringify(name, null, 1));
console.log('data.js', Math.round(buf.length * 4 / 3 / 1024), 'KB,', cards.length, 'cards,', Object.keys(art).length, 'pictures');
