# Cưa bill – module contract

Product: a private web app (claude.ai artifact; mostly an iPhone in the Claude app, portrait ~390x844; also laptop) to split a bill among friends after a Hanoi street-side beer night, used every week. Photo of the receipt or typed lines become dishes that drop on the table;
tap a dish, tap the friends who ate it, their chopsticks shoot out to it; at the end everybody gets a share and a VietQR code. The stage is ONE 3D scene: a low steel/plastic table with tiny plastic stools on a Hanoi pavement at night: wet tiles, a tangle of cables, a shutter with painted ads, a banyan trunk,
a string of bulbs, green and pink neon spill, parked motorbikes, distant passing headlights, steam. Look: bold, juicy, slightly exaggerated cinematic toy-clay ("night market claymation") with rich night light; food must make people hungry. Different from the sister projects ../hk (bright plastic toy) and ../tet (storybook house).
Palette: deep ink night #141a2e, bulb yellow #ffd23f, neon green #2fe08a, hot pink #ff4f8b, steel blue table. Humour from recognition: the one who goes to the toilet when the bill comes, the one who takes photos before anyone may eat, the one who asks for more ice, the drunk who hugs everybody, the cat under the table.
Plain classic scripts on `window.Cua`, global THREE (r160 UMD). No modules, network, eval, remote assets. Visible text Vietnamese with full diacritics. Fonts from fonts/fonts.css (Dela Gothic One 400, Be Vietnam Pro 400/600/700).
Load order: vendor/three.min.js, vendor/qrcode.js, js/base.js, js/table.js, js/friends.js, js/sound.js, js/split.js, js/app.js. js/base.js: C.MON (26 kinds of things on the table), C.MAU (12 shirt colours), C.rng.

## js/table.js (Cua.Table) – set, light, camera, food
Cua.Table.create(canvas,{quality:'auto'}) -> table { THREE, scene, camera,
 setSeats(n 1..12) (table grows from square to long; stools appear), seat(i) -> {pos:Vector3 on the ground, yaw, seatY, edge:Vector3 at the table edge in front},
 setItems([{id, ten, kind, sl (quantity), tone:0..1 (0 nobody chosen yet -> pulsing outline, 1 done)}],{animate}) diffed by id: new things DROP on the table with a bounce, clink and splash, removed ones are lifted away; any number up to 40 stays readable (stack, smaller plates, second tier, crate of beer under the table for sl > 6); each has a small paper flag with its name only when focused,
 dish(id) -> {pos:Vector3 top centre, r}, focus(id|{seat:i}|null,{ms}) glide camera (dish hero close-up with the friends still visible / a friend / whole table), pop(id), finish() plates get empty and dirty, bones, crumpled tissues, empty glasses; the receipt scroll rolls out across the table; reset(),
 bill(on) long curling paper receipt, money(fromSeat,toSeat,{amount}) -> Promise: banknotes/phone beam fly between two people,
 setHour(0..24), setInsets({top,right,bottom,left}), on('tap', (type:'mon'|'nguoi'|'canh', id)), registerPick(object3D,type,id) for friends.js, on('tick',(dt,t)), lit(material), start, pause, resize, stats, setQuality, snapshot(w,h)->Promise<Blob>, dispose }
User can drag to turn a little and pinch.
## js/friends.js (Cua.Friends)
Cua.Friends.create(table) -> friends { set([{id, ten, mau, kieu?:0..15}]) up to 12, sit in seats in order, stable looks from id; choose(dishId, [personId...]) chopsticks (or hand/glass for drinks) of exactly these people stretch to the dish and hold, others lean back; choose(null); eat(personId,dishId); act(personId, 'quenvi'|'toilet'|'chupanh'|'omnhau'|'tra'|'nhantien'|'soc'|'vui'|'ngu'|'canly') -> Promise; react(personId, amount share 0..1); toast() everybody clinks "Dô!"; say(id,text,ms); idle(level 0..1 drunkenness); name tags small and crisp; pos(id); update(dt,t); dispose }
## js/sound.js (Cua.Sound) unlock(), setMuted(b), play(name), drop(kind), ambience({hour,level}), music(bool), duck(), prepare(name)
## js/split.js pure logic + VietQR + storage, js/app.js page: by the lead.
Rules: only touch your own files (your module + dev/<module>* + test/<module>*). Never commit, push, publish. No personal data or real brands (public repository; invented labels are fun).
Test through Playwright (require('playwright') works anywhere; args ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); deviceScaleFactor 1; every command < 60 s; own subfolder in the scratchpad, quote every path variable.
LOOK at your screenshots with Read, critique harshly, iterate until it is truly lovely. iPhone WKWebView: WebGL2, 60 fps, ≤ 130 draw calls, ≤ 220k triangles on high, half on low.
`../tet` (house.js, folk.js, sound.js), `../hk`, `../tau`, `../pho` are finished sister projects: borrow code freely (quality control, picking, rigs, bubbles, food, audio engine), never edit.
