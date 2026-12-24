# Data contract, version 1 (case 3 and case 4)

Plain CommonJS files in `ho-so/src/`. Same shapes as casefile-2. Everything marked NEW is optional, unless it says "required".
`node ho-so/build.js` packs them into `js/data.js` and writes `index.html`. A missing file or a half-written one is
replaced by placeholder content and named in the output, so the page can always be opened.

If your file is already written another way, leave it and tell the engineer: build.js is adapted, not your text.
The names in the examples are invented. No example is a hint about either case.

## 0. Words used everywhere

| Thing | Rule |
| --- | --- |
| id | small letters and digits, no accents: `aobay`, `sau1`. Conclusions `s1`…, questions `q1`…, showdown steps `f1`… |
| `needs` | a string or a list (ALL must hold). Each item: a card id (found), `ch3` (chapter 3 reached), NEW a question id `q4` (answered), NEW `x:sau5` (that statement was broken), NEW `!id` (NOT yet) |
| text | a string. `\n\n` starts a new paragraph, `*...*` is italic. Card `h` is HTML (see 1) |
| time | `'01:15'` as a string, or minutes from model.js `M()`. Hours before 12 belong to the next day |
| mood `m` | portraits have FOUR: `binh` calm, `canh` wary, `cai` arguing, `vo` broken. (case 2 names still work: `gan` = cai, `dong` = canh, `guc` = vo) |
| kind `k` | `vat` object, `giay` paper or picture, `loi` statement, `suy` the player's conclusion |
| "Sổ tay" | is the player's own notebook. No object in the story may be called that; say "cuốn sổ của ông A" |

Quotes: “ ”. The interface adds "đã ghi vào Sổ tay" by itself, never write it.

## 1. cards.js (designer), loikhai.js (testimony) → `{ cards }`

```js
{ id: 'aobay', k: 'vat', n: 'Cái áo mưa', src: 'Sau cánh cửa kho', i: 'v-aomua',
  h: `<p>Áo mưa xanh, còn ướt.</p>`,
  y: 'Có người ra ngoài lúc trời mưa.',   // end recap only
  key: 1,                                  // decisive
  opt: 1,                                  // nice to have, not counted as missed
  f: [{ t: 'wet', q: 'còn ướt' }] },       // solver facts, q quoted from h
{ id: 'sau1', k: 'loi', who: 'sau', n: 'Bà A: đêm qua bà làm gì', h: `<p>“Tui ngủ sớm.”</p>`, y: '…' },
{ id: 's1', k: 'suy', n: 'Không phải tai nạn', h: `<p>…</p>`, y: '…' },
```
cards.js may add the cards of loikhai.js itself (`...require('./loikhai.js').cards`) or not: build.js merges both, by id.
`ch`, `pl`, `ex` and other extra keys are allowed and are not shipped to the player. `f` is not shipped either.
`i` is a picture id from tranh.js. Any card may have one, papers too.

HTML inside `h`. Papers are real text, never text inside a picture. Ready-made looks:
```html
<div class="doc">            printed form, letterhead
<div class="doc typed">      typewriter or police report
<div class="doc hand">       handwriting
<div class="doc letter">     NEW letter on thin paper          <div class="doc news">   NEW newspaper cutting
<div class="doc phone">      NEW phone screen or text messages (<p class="me"> = right side)
  <h4>title</h4> <p>…</p> <p class="sig">signature line</p>
  <ol class="log"><li><b>19 giờ</b><span>…</span></li></ol>       rows: time or label, then text
  <table><tr><th>…</th><td>…</td></tr></table>                    at most 4 narrow columns (phone!)
  <del>struck out</del>  <mark>underlined by someone</mark>  <span class="tay">rubbed out</span>
</div>
```
No inline styles, no `<img>`, no links.

## 2. people.js (testimony) → `{ people }`

```js
{ id: 'sau', n: 'Bà A', x: 'bà', full: 'Nguyễn Thị A, 63 tuổi', role: 'Chủ nhà', bio: 'One or two sentences.',
  hello: 'What the player sees and hears on arriving.', m: 'canh',
  hi: [{ needs: 'x:sau5', a: 'A later greeting', m: 'vo' }],                  // NEW, the last one that holds wins
  topics: [
    { id: 't1', q: 'Đêm qua bà ở đâu?', a: 'Bà nghĩ một chút.', gives: ['sau1'], m: 'binh', needs: 'aobay' } ],
  breaks: [
    { on: 'sau1', with: ['aobay', 's2'], gives: ['sau2'], m: 'vo', a: 'Reaction.',
      as: { s2: 'Own reaction for this card, instead of a.' },
      near: { depbay: 'They argue back. Nothing changes.' } } ],
  holds: { sau1: ['solo', 's7'] },   // a real contradiction the player should keep for later
  show: { aobay: 'Reaction to a card put in front of them.', solo: { a: '…', m: 'cai' } },   // text, or NEW text with a mood
  near: { sau2: { solo: 'They argue back, for a statement without a break of its own.' } },     // NEW
  them: [{ needs: 'x:sau1', t: 'One more line in the profile, once needs holds.' }],            // NEW
  no: ['Two or more general replies.', '…'] }
```
- The statement card is printed in the conversation directly under `a`. So `a` never repeats it and never says "bà kể lại".
- Order of the answers when a card is put against a statement: break → `breaks[].near` → person `near` → `holds` → no link.
  Once a statement is broken, its `with` and `near` cards answer “Chuyện này hai bên đã nói rồi.”
  A pair without any link always gets the same words (a line of `no` plus one fixed sentence), for lies and true
  statements alike, so trying cards at random gives nothing away. edge.js tests this.
- `on` may appear in several breaks. The statements of one person are told apart by `who`.
- Every reply may only mention cards the player must already have (through `needs`, `on`, `with`, or the shown card).
- `x` is how the narrator says he/she: “bà”, “anh ta”, “cô”.

## 3. world.js (designer) → `{ scenes, chapters, questions, board, alibis, accuse }`

```js
// scenes. x, y = place on the map picture in percent, lab = side of the label: t b l r. sub = a room inside another place
{ id: 'khocui', n: 'Nhà kho', ch: 2, needs: 'q3', shut: 'Why the player cannot go there yet.', x: 85, y: 72, lab: 'b', sub: 0,
  intro: '…', alt: { needs: 'tukhuon', suffix: '-mo' },          // second picture c-khocui-mo once that holds
  spots: [
    { x: 30, y: 40, l: 'Cái võng', t: 'What you see.', g: ['vong'], needs: 'ch3',
      more: [{ l: 'Sờ thử lòng võng', needs: 'muadem', g: ['vongkho'], t: 'optional text' }] },
    { x: 60, y: 50, l: 'Mặt bàn viết', type: 'quan-sat', qs: 'banviet', t: '…', g: ['ban1'] } ] }     // NEW, see 8
```
Spot x, y are first guesses. The engineer places the final marks on the real pictures in tranh.js (`diem`), so nobody
has to edit world.js for that. Order of the spots is the order of the numbers.

```js
chapters: [{ n: 1, t: 'Tên chương', x: ['đoạn 1', 'đoạn 2'], g: ['khamnghiem'] }]
```
`g` (papers handed over at the start) stays here. `t` and `x` may come from doichat.js instead (see 5), which then wins.

```js
{ id: 'q4', ch: 2, after: 'q3', needs: 'aobay', n: 'The question?', p: 'What to think about, without the answer.',
  ans: { opts: [['do', 'Đổ khuôn'], ['lay', 'Lấy khuôn']], ok: ['lay'] },      // or opts: 'people'
  // or ans: { type: 'time', min: M('00:30'), max: M('02:30'), ok: [M('01:12'), M('01:30')] }, with early and late
  need: [['tukhuon'], ['ketgo', 'taybay']],     // each group needs its own card
  extra: ['sokhuon'],                            // allowed, not needed
  miss: ['reply when group 1 is missing', 'reply when group 2 is missing'],   // only heard after a RIGHT answer
  wrongs: { do: 'why this answer fails' }, wrongAns: 'for the others', early: '…', late: '…',
  g: ['s5'], done: 'What is now certain.', open: 3, openNeeds: ['q3'] }         // solving it opens chapter 3
```
A wrong answer never hears which answer or which card is right.

```js
board: { t0: '21:00', t1: '00:00', a: '22:05', b: '22:40', needs: 'q8', ch: 4, lock: '…', t: '…',
  legend: { s: 'khoảng giờ người đó khai', w: 'khoảng giờ cần xem' } }
alibis: [{ who: 'sau', ok: true, claim: 'Lời khai trong một câu.', seg: [['21:00', '22:30']], first: 'needs the true story first',
  claim2: ['sau2', 'the corrected claim'], need: [[…], […]], extra: […], miss: ['…', '…'], wrong: '…', done: '…' }]
```

The accusation. Case 2 keys (`who, places, means, ok, cards, before, mid, after, place, meansNo, whoNo, again`) still work.
NEW form, when the case asks other things than who, where, when, with what:
```js
accuse: { ch: 4, needs: ['q8', 'q9'], lock: '…', t: 'the introduction above the form',
  fields: [
    { id: 'who', l: 'Ai đã ra tay?', short: 'người ra tay', type: 'people', more: [['nguoila', 'Một người từ ngoài vào']], ok: 'sau' },
    { id: 'cach', l: 'Bằng cách nào?', short: 'cách ra tay', opts: [['a', '…'], ['b', '…']], ok: 'b' },
    { id: 'time', l: 'Lúc mấy giờ?', short: 'giờ', type: 'time', min: '21:00', max: '00:00', ok: ['22:10', '22:25'] } ],
  order: ['time', 'cach', 'who'],               // which mistake is answered first (default: as listed)
  cards: { noi: { l: 'Bằng chứng về nơi xảy ra', short: 'bằng chứng về nơi xảy ra', ok: ['aobay'], no: '“{c}” chưa cho biết …', nos: { solo: '…' } } } }
```

## 4. goiy.js (testimony) → `{ hints, sai }`

```js
hints: [{ until: 'aobay', h: ['points the way', 'clearer', 'says it outright'] }, …, { until: 'end', h: [...] }]
```
`until`: a card id, a question id, `x:sau5`, `alibi` (board finished) or `end`. The first unfinished line is the one offered.
```js
sai: {                                           // replies to a wrong accusation; field id → option id → text
  who: { ky: '…', nguoila: '…' }, cach: { a: '…' },
  time: { early: '{t} thì sớm quá. …', late: '{t} thì muộn quá. …' },   // {t} = the time the player chose
  again: 'said after every third wrong accusation' }
```
`*` as option id is the reply for every option without its own. A reply names why the CHOSEN answer fails, never the right one.

## 5. doichat.js (showdown) → `{ chapters, final, truth, ending }`

```js
chapters: [{ n: 1, t: 'Tên chương', x: ['…'] }, …],                       // NEW, opening and bridges
final: { t: 'Gian giữa, 3 giờ chiều', back: 'Quay lại gian giữa', cta: 'Nghe cô nói',      // NEW: heading, two buttons
  i: 'v-bancuoi',                                                          // picture for the last moment, optional
  intro: ['…'], last: 'after the last step',
  steps: [{ id: 'f1', m: 'cai', say: 'The culprit argues, in full sentences.', ask: 'What the player has to put on the table.',
    ok: ['aobay', 's3'], win: '…', opens: { s3: 'replaces the first paragraph of win' }, m2: 'canh',   // NEW m2: mood after win
    done: 'short settled line, small first letter unless it is a name',
    no: 'reply to any wrong card', nos: { depbay: 'own reply' } }] }
```
NEW, a step that needs two things at once: `need: [['aobay'], ['solo', 'bangca']]` instead of `ok`, and `half: 'reply when only one fits'`.
`nos` should cover every card a sensible player would try; a card that really proves the point belongs in `ok`.

```js
truth: { dead: 'thanh', deadLetter: 'T', dot: 'Chấm chữ T là ông Thạnh.',
  places: { ngo: [11, 88, 'Đầu ngõ'] },          // points of the map that are not scenes, or other coordinates for a scene
  at: { sau: [['21:00', 'nhatren'], ['22:10', 'lo']] },                     // who is where from when
  steps: [['21:50', 'What happened.']] }
ending: { t: 'Lời của …', confess: ['…'], epiT: 'Sau đêm ấy', epi: ['…'], source: { t: '…', x: ['…'] } }
```

## 6. tranh.js (engineer, from the designer's tranh.md) → `{ tranh, diem }`

Picture ids: `bia` cover, `bando` map, `c-<scene id>` (+ suffix), `p-<person id>`, `v-<name>`.
```js
tranh: { bia: { f: 'bia', alt: '…' }, 'c-khocui': { f: 'canh-04', alt: '…' }, 'p-sau': { f: 'nguoi-01', alt: '…' }, 'v-aomua': { f: 'vat-07', alt: '…' } },
diem: { 'c-khocui': [[30, 40], [60, 50]] }     // final marks in percent, in the order of the spots
```
Files in `images/`, JPEG, neutral names, because the player may open the folder. An id missing here gets the next free name.
The list of names after each build is in `ho-so/ten-anh.json`.

| Kind | Files | Size | Note |
| --- | --- | --- | --- |
| cover | `bia.jpg` | 1600 × 1067 | lower left third calm, the title stands there; on phones the middle is shown |
| map | `bando.jpg` | 1500 × 1000 | no lettering, names are added by the page |
| place | `canh-01.jpg` … | 1500 × 1000 | shown whole, so every hotspot must be visible and apart from the others |
| portrait | `nguoi-01-1.jpg` … `-4.jpg` | 800 × 1000 | 1 calm, 2 wary, 3 arguing, 4 broken; same face, clothes, crop, light |
| object | `vat-01.jpg` … | 1200 × 800 | subject in the middle, also readable at 160 px wide |

Any other proportion works too (the real size is read from the file). Under 350 KB each. No readable text in a picture.
Missing file: the page shows a quiet grey card with the name, and the game goes on.

`noi` in tranh.js: place of each scene on the map, `{ kho: [x, y, 'b', 'short name'] }`; it replaces x, y, lab from world.js.
`npm`-free thumbnails go to `images/nho/`, written by build.js (needs ImageMagick once). Do not edit that folder.

## 7. giaodien.js (engineer of the case) → the words and settings of the interface

Title, cover text, save key, helper (name, role, portrait id, sentences on the hint page), start of the day for the clock.
Colours and fonts are in `css/theme.css`. Nothing about the case is written in `js/app.js` or `css/style.css`.

## 8. Mounting point for close observation (case 4's js/quan-sat.js)

A spot with `type: 'quan-sat'` and `qs: '<id>'`. The data is whatever the module wants, in `src/quansat.js` →
`{ quansat: { '<id>': {...} } }`; it is packed and masked with the rest. If `js/quan-sat.js` (and `css/quan-sat.css`) exist,
build.js adds them to index.html. The module registers itself once:
```js
window.QUAN_SAT = {
  mount(box, cfg, api) { … return { unmount() {} }; }     // box: an empty <div>, cfg: quansat[qs]
};
```
| api | |
| --- | --- |
| `api.missing` in `pic()` | true when the file is not there yet |
| `api.state` | what was saved for this spot last time, or `{}` |
| `api.save(state)` | keeps it (plain JSON) |
| `api.give(['card1'])` | puts cards into the notebook, returns the new ones; the page shows them under the box |
| `api.has(id)` | card found, question answered, chapter reached (same words as `needs`) |
| `api.done()` | marks the spot as finished; its `g` cards are then given as well |
| `api.img(id, alt)` | HTML of a picture, with loading and placeholder |
| `api.pic(id)` | `{ src, w, h }` of a picture |
| `api.say(text)` | for screen readers |
| `api.zoom(id)` | opens the enlarged picture |
| `api.reduced` | true if the player asked for less motion |
| `api.clock(min)` / `api.mins('22:10')` | time text and minutes |

The spot counts as "chưa xem xong" on the map until `done()` was called. Without the module the spot acts like a plain one
(text `t`, cards `g`), so no case can get stuck. check.js counts the cards named in `cfg.gives` (a list) as reachable there.

The box takes the place of the scene picture (the wide column), and stays alive while cards are given. If mount() throws,
the player gets all cards of `gives` and `g`, and the game goes on. `ho-so/quan-sat-choi.js` (optional) exports
`async (page, cfg, { shot, look }) => {}`, which play.js calls to solve the picture.

## 9. soat.js (engineer) → word lists for check.js

`ten: [[/regex/, ['card', 'ch3']]]` a name and what must be known before anybody says it; `lo: { q3: /…/, 'ac-who': /…/,
truocCuoi: /…/ }` words a wrong answer must not contain; `khongKhop: [['statement', ['card', …]]]` pairs that may never be
called "no link"; `cam: [/…/]` words to avoid.

Commands: `node ho-so/build.js` · `node ho-so/check.js` (add `--thieu-anh` while pictures are missing) ·
`node ho-so/play.js <folder for screenshots>` · `node ho-so/edge.js`.
