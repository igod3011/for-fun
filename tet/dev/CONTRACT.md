# Nhà có Tết – module contract

Product: a private web app (claude.ai artifact; mostly an iPhone in the Claude app, portrait ~390x844; also laptop) that helps a Vietnamese family get ready for Tết Đinh Mùi (mồng 1 = Sat 6 Feb 2027;
the lunar year ends on 29 Chạp, there is no 30 Tết). The stage is ONE 3D HOUSE in cutaway like a doll's house: a typical Hanoi family home (living room with altar above, kitchen, stairs, front yard with gate and alley, bedroom upstairs).
On day 1 it is dusty, messy, grey: cobwebs, a dead bulb, a pile of old stuff, a sleepy cat. Every chore the family ticks changes the house for real with a small funny scene. By giao thừa it glows red and gold,
the bánh chưng pot steams, family fills the rooms, and at the real midnight fireworks burst over the roofs. People should smile and feel homesick.
Around it the app keeps: chores by date, lì xì list, gifts, visiting plan for mồng 1-3, feast menu with shopping list, greetings, total money.
Look: storybook warmth, rich detail, soft light, hand-made miniature (clay/wood/paper) – NOT the plastic toy look of the sister project ../hk and not photoreal. Palette: aged wood, moss green, faded yellow walls -> lacquer red, gold, peach-blossom pink. Humour from recognition:
hardwood salon set nobody finds comfortable, giant wall clock, giấy khen on the wall, plastic-covered remote, father with a ladder, mother shouting instructions, a teenager on the phone, the rooster that knows what is coming, the neighbour singing karaoke.
Plain classic scripts on `window.Tet`, global THREE (r160 UMD). No modules, network, eval, remote assets. Visible text Vietnamese with full diacritics. Fonts from fonts/fonts.css (Phudu 700/800, Be Vietnam Pro 400/600/700, Pattaya).
Load order: vendor/three.min.js, js/base.js, js/house.js, js/folk.js, js/sound.js, js/data.js, js/plan.js, js/app.js. js/base.js has the lunar calendar and T.CANH: every change the house can show.

## js/house.js (Tet.House) – set, light, camera, all CANH changes
Tet.House.create(canvas,{quality:'auto'}) -> house { THREE, scene, camera, set(state) (state = {canhId: true,...}: jump to that state at once), play(id,{on:true}) -> Promise (animated change 2-4 s, camera glides there, props appear with charm; on:false undoes), focus(roomOrCanhId|null,{ms}), rooms: ['toannha','phongkhach','bantho','bep','san','phongngu','ngo'],
 spots: {name: {pos:Vector3, yaw, room}} (at least 24 named places where people can stand/sit: 'ghe1..3','bep','thang','san','cong','chieu1..6','giuong','cua','bantho','tivi'...), walk(a,b)->points along a sensible way,
 setHour(0..24,{ms}), setDay({chap?:number days before mồng 1 (0 = mồng 1), hour}) , fireworks(bool), setInsets({top,right,bottom,left}), on('tap', id) (canh id, room or object), on('tick',(dt,t)), pop(id) wiggle, start, pause, resize, stats, setQuality, snapshot(w,h)->Promise<Blob>, dispose }
User can drag to look around a little, pinch to zoom, tap things.
## js/folk.js (Tet.Folk) – the family, animals, small comedy
Tet.Folk.create(house) -> folk { setFamily([{id, vai:'ong'|'ba'|'bo'|'me'|'anh'|'chi'|'em'|'chau'|'khach', ten}]), scene(canhId) -> Promise (the comic act that belongs to a chore, plays together with house.play), idle(progress 0..1), say(id|vai, text, ms), gather('tatnien'|'chuc'|'giaothua'|null), update(dt,t), dispose }
## js/sound.js (Tet.Sound) unlock(), setMuted(b), play(name), scene(canhId), ambience({hour, progress, chap}), music(bool), duck()
## js/data.js built by the lead from research/*.json. js/plan.js: pure logic by the lead.
Rules: only touch your own files (your module + dev/<module>* + test/<module>*). Never commit, push, publish. No personal data (public repository).
Test through Playwright (require('playwright') works anywhere; args ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); deviceScaleFactor 1; every command < 60 s; own subfolder in the scratchpad, quote every path variable.
LOOK at your screenshots with Read, critique harshly, iterate until it is truly lovely. iPhone WKWebView: WebGL2, 60 fps, ≤ 130 draw calls, ≤ 240k triangles on high, half on low.
`../pho`, `../tau`, `../hk` are finished sister projects (houses, people, items such as food, sound, quality control): borrow code freely, never edit.
