# Rạp thử – module contract

Product: a private web app (claude.ai artifact; mostly an iPhone in the Claude app, portrait ~390x844; also laptop). Paste a video script, a pitch or a long post (Vietnamese or English). One hundred simulated viewers sit in a little cinema and listen; js/crowd.js decides for each viewer how interested they are after every sentence and when they get up and leave.
The writer SEES which sentence loses people, reads why, mends it, and plays again. It is a model of editing rules, and the page says so.
LOOK (must differ from our other worlds): 1930s RUBBER-HOSE CARTOON, black and white film: round heads, pie-cut eyes, white gloves, noodle arms and legs, bouncing on the beat; silver-gelatin greys, film grain, gate weave, vignette, iris transitions, title cards. ATTENTION IS COLOUR: a delighted viewer glows in hand-tinted two-strip colour (coral #e8604a, teal #2c9a94, butter #f3c65b, skin tints), a bored one drains to grey, sags, yawns, looks at the phone; leaving = gets up, squeezes past knees, walks out through the door with a slam of light. When everybody loves it the whole hall blooms in colour. That contrast must read at 390 px at a glance.
We look FROM THE SCREEN at the audience (100 seats in rising rows, balcony with two hecklers), lit by the flicker of the projector beam above them; red velvet curtains that are grey until the show is good.
Plain classic scripts on `window.Rap`, global THREE (r160 UMD). No modules, network, eval, remote assets. Visible text Vietnamese with full diacritics. Fonts from fonts/fonts.css (Lobster 400 title cards, Bevan 400 figures, Be Vietnam Pro 400/600/700).
Load order: vendor/three.min.js, js/crowd.js, js/hall.js, js/sound.js, js/store.js, js/app.js.

## js/hall.js (Rap.Hall)
Rap.Hall.create(canvas,{quality:'auto'}) -> hall { THREE, scene, camera,
 seat([{i, loai}]) 100 viewers of 8 kinds (Rap.Crowd.AI: luot, an, khotinh, tomo, met, tre, gia, me: recognisable props: phone, noodle bowl, monocle and notebook, question-mark hair, loosened tie, cap and slingshot, newspaper and beret, baby), everybody back in the hall instantly or with an iris,
 mood([x0..x99]) attention 0..1 or -1 (gone); eased; drives colour and acting; react({kieu:'cuoi'|'giatminh'|'ngap'|'vaiu'|'votay'|'xi'|'nghieng', ai:[ids]|ratio}) burst of an acting beat; leave([ids],{fast}) they stand up and go (many at once must look like a funny exodus); back([ids]) undo while scrubbing,
 say(id,text,ms) title-card style speech balloon; spot(id|null) follow-spot; beam(0..1) projector flicker, curtain(0..1), house(0..1) house lights, focus('ca'|'gan'|id|null,{ms}), iris(open:bool)->Promise, finale(share 0..1) standing ovation / polite clap / tumbleweed,
 setInsets({top,right,bottom,left}), on('tap',(id)), on('tick',(dt,t)), start, pause, resize, stats, setQuality, snapshot(w,h)->Promise<Blob>, dispose }
## js/sound.js (Rap.Sound) unlock(), setMuted(b), play(name), crowd({n: people still there 0..1, mood 0..1}), projector(bool), music(bool|'mo'|'phim'|'ket'), duck()
Rules: only touch your own files (your module + dev/<module>* + test/<module>*). Never commit, push, publish. No personal data, no existing cartoon characters or brands (public repository).
Test through Playwright (require('playwright') works anywhere; args ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); deviceScaleFactor 1; every command < 60 s; own subfolder in the scratchpad, quote every path variable.
LOOK at your screenshots with Read, critique harshly, iterate until it is truly delightful. iPhone WKWebView: WebGL2, 60 fps, ≤ 60 draw calls, ≤ 220k triangles on high, half on low (instancing / one skinned batch, see ../cua/js/friends.js and ../an/js/cast.js).
Sister projects (../cua, ../an, ../tet, ../com) may be read and borrowed from, never edited.
