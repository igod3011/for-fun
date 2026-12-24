# Close observation (quan sát): contract, version 1

One picture, one magnifying glass, a few small details, then conclusions tied to those details.
Files: `js/quan-sat.js`, `css/quan-sat.css`. Test: `node ho-so/quan-sat.test.js`. All names in the examples are invented.

What the player does:
1. **Look.** They move the glass (finger, mouse, arrow keys). Letting go, clicking or Enter looks closely at what is under it.
   Each detail gives a name and one plain description. A counter shows how many are left. After a while without a find, or on
   request, an area of the picture is lit; asked again, the light gets narrower. Help costs nothing.
2. **Suy ra.** When all details are seen, they pick 2 or 3 of them and one conclusion, and tie them together.
   A right link becomes a conclusion card (`k: 'suy'`) in the notebook.

## 1. Data (designer): `ho-so/src/quansat.js` → `{ quansat: { '<id>': {...} } }`

```js
khach: {
  n: 'Người khách ngoài hiên',                       // heading, short
  i: 'v-khach',                                      // picture id from tranh.js
  alt: 'Một người đàn ông đứng ngoài hiên.',         // what the whole picture shows, for people who cannot see it. No detail in here
  t: 'Người khách đứng im. Bạn có vài phút để nhìn.',// one or two sentences to begin with
  gives: ['s21', 's22'],                             // every card that can come out of here (check.js needs it)
  help: 40,                                          // optional: seconds before an area lights up by itself
  zoom: 2.4,                                         // optional: strength of the glass, 2 to 3
  open: 5,                                           // optional: "Suy ra" opens after this many details (default: all of them)
  spots: [
    { id: 'got', x: 54, y: 93, r: 6,                 // centre in % of width and of height, radius in % of the WIDTH
      in: 'Chiếc giày bên phải tranh',               // the part of the picture, neutral, for screen readers
      l: 'Đất trên gót giày',                        // name of the detail, 2 to 5 words
      t: 'Gót giày bám đất vàng, còn ướt. Mũi giày thì sạch.',
      i: 'v-khach-got',                              // optional: a close-up picture (square), shown inside the glass
      g: ['datvang'] } ],                            // optional: object cards given as soon as it is seen
  plain: [                                           // optional: places where nothing is wrong, with their own answer
    { x: 51, y: 21, r: 8, in: 'Khuôn mặt', t: 'Người khách nhìn lại bạn, không nói gì.' } ],
  thinks: [
    { id: 'duong', q: 'Sáng nay người khách tới đây bằng đường nào?', p: 'optional sentence under the question',
      opts: [['xe', 'Đi xe khách tới tận cửa'], ['ruong', 'Đi bộ qua chỗ đất ngập nước'], ['nha', 'Ở sẵn trong nhà từ tối qua']],
      ok: 'ruong',
      by: [['got', 'ong'], ['got', 'gay']],          // every set of 2 or 3 details that proves it. An extra detail does no harm
      why: { muc: 'Mực đã khô trên tay không cho biết người khách đi đường nào.' },      // see below
      wrongs: { xe: 'Người xuống xe trước cửa thì không ướt tới bắp chân.',              // one for every wrong conclusion
                nha: { ong: 'answer when this detail was chosen', '*': 'answer otherwise' } },
      miss: 'Gót giày và cây gậy còn hiểu theo nhiều cách.',                             // see below
      help: ['got', 'ong'],                          // optional: details named by "Gợi ý" (default: the first set in by)
      g: 's21', n: 'Đi bộ qua chỗ ngập nước', done: 'What is now certain, as on the card.' } ]
}
```

Rules for the texts:
- `l` and `t` say only what is SEEN: colour, place, wet or dry, how many. Never what it means, never a guess.
- 4 to 7 details, 1 or 2 questions, 3 or 4 conclusions each. Some details should serve no question or the other question.
- Answers to a failed link come in this order, so that they never tell which part was right:
  1. a chosen detail that is in no set of `by`: its `why` ("this does not help with this question, because…"). It is the same
     text whether the conclusion was right or wrong. Needed for every detail outside `by`.
  2. all details fit the question but the conclusion is wrong: `wrongs`. Names what in the details speaks against it.
  3. the conclusion is right but the chosen details are not a full set: `miss`. Must sound like the other answers: talk about the
     details, never “gần đúng”, never “còn thiếu một chi tiết”.
- No answer names or paraphrases the right conclusion.

`require('./js/quan-sat.js').kiem(data, cardIds)` returns the list of mistakes (missing answers, details too close together,
unknown ids…). `check.js` should call it for every entry, with `w` and `h` of the real picture added.

## 2. Picture (artist)

| | |
| --- | --- |
| Size | one person: 1024 × 1536 (upright). A room or a table: 1536 × 1024. An object: 1024 × 1024 or 1536 × 1024. Bigger is welcome: the glass enlarges 2.4 times. Up to 600 KB for these pictures |
| Whole picture | is always shown, never cropped. Even light, no strong blur: every detail must be readable |
| A detail | at least 5 % of the picture width, clearly drawn, and the ONLY odd thing in its area |
| Distance | centres of two details at least 16 % of the width apart in an upright picture, 13 % in a wide one |
| Edge | centre at least 4 % away from the edge |
| Close-up (optional) | square, at least 512 × 512, same colours and light as in the big picture. Worth drawing when the detail came out weak |
| Text | no readable writing in the picture |

If a detail does not come out in the big picture, tell the designer: the description must match what is drawn, or the
close-up `i` has to carry it. Final `x`, `y`, `r` are measured on the finished picture by the engineer
(`diem` in tranh.js works as for scenes; or simply corrected numbers in quansat.js by the designer).

## 3. Mounting (engine)

With the shared engine nothing has to be done: the file registers `window.QUAN_SAT.mount(box, cfg, api)` as described in
casefile-3/ho-so/hop-dong.md, section 8. It uses `api.state, save, give, done, pic, say, reduced`.

- Load `css/quan-sat.css` before `css/theme.css`, and `js/quan-sat.js` before `js/app.js`.
- Give the box the full width of the page. From 860 px box width the picture stands left and the text right; below that,
  one column. The box needs at least 8 px of space on both sides.
- A sticky bar at the top: set `--qs-dinh` to its height plus a little, and `--qs-che` to all the height above and below the
  picture that is not the picture (default 9rem). A fixed bar at the bottom: `scroll-padding-bottom` on html.
- Do not redraw the page inside `give()` or `done()`: the player is still reading the card. Redraw when they leave.

Without the engine:
```js
const g = QuanSat.mo(el, data, {
  luu: 'key',                         // key of localStorage, or { doc: () => state | null, ghi: state => {} }
  xong: r => {},                      // { id, the: card id, chiTiet: [detail ids], het: true when everything is done }
  thay: spot => {},                   // a detail was seen for the first time
  anh: id => ({ src, w, h }),         // picture id → picture. Default: the id is the address
  noi: text => {}, tinh: false });    // screen reader line of the page; true = less motion
g.trangThai(); g.dong();              // current state; remove everything
```
State: `{ v: 1, seen: [], done: { thinkId: [detail ids] }, tried: {}, hint: {}, mode: 'look' | 'think', at: 0 }`. `xong` is not
called again when a saved state is opened.

## 4. Look (theme.css)

All colours and fonts are variables, with neutral defaults. Set them on `:root` or on the box:

| Variable | For |
| --- | --- |
| `--qs-muc`, `--qs-muc2` | text, quieter text |
| `--qs-giay`, `--qs-nen`, `--qs-vien` | sheet, ground under empty places, lines |
| `--qs-nhan`, `--qs-chutrennhan` | main button and focus ring, text on it |
| `--qs-chi`, `--qs-tot`, `--qs-sang` | the thread between details, "done", light of the glass |
| `--qs-dong1`, `-dong2`, `-dong3`, `--qs-can1`, `--qs-can2` | metal rim light / middle / dark, handle light / dark |
| `--qs-toi` | darkness around a lit area (rgba) |
| `--qs-chu`, `--qs-doc`, `--qs-tuade`, `--qs-dam` | interface font, reading font, heading font, heading weight |
| `--qs-khung`, `--qs-bo`, `--qs-nutbo`, `--qs-nutvien` | box-shadow and corner of the picture, corner and border of buttons |

Every sentence of the interface can be replaced through `data.chu` (keys: see `CHU` at the top of the module).
