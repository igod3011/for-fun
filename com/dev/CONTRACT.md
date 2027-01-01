# Bảy giờ ăn cơm – module contract

Product: a private web app (claude.ai artifact; mostly an iPhone in the Claude app, portrait ~390x844, standing on the kitchen counter; also laptop). Choose dinner time, people, what is in the fridge -> a northern-Vietnamese family meal (savoury + vegetable + soup + rice); the scheduler (js/plan.js) interleaves the steps of all dishes
for ONE cook, so everything is hot at the same minute. While cooking the screen shows one big "now" step for the hands, running timers for pots, and the stage plays a little film of exactly that step. Used every evening by somebody with wet hands.
LOOK (must differ from our other 3D worlds: ../tet wood-and-clay, ../cua glossy clay, ../an ink comic, ../hk plastic, ../bia photoreal): FELT STOP-MOTION. Everything is needle-felted wool and stitched felt: fuzzy fibres at the silhouettes (shell fur or cards, cheap), visible stitches, buttons, yarn steam, yarn noodles, felt flames, thread as water;
animation on twos/threes at 12 fps with tiny frame jitter like a stop-motion film. Soft daylight-lamp kitchen, palette: oat #f1e6d2, moss #7c9a5e, tomato #d9533b, mustard #e0a83a, ink-blue #2d3a52. Warm, tactile, funny, appetising.
Plain classic scripts on `window.Com`, global THREE (r160 UMD). No modules, network, eval, remote assets. Visible text Vietnamese with full diacritics. Fonts from fonts/fonts.css (Coiny 400 display, Be Vietnam Pro 400/600/700).
Load order: vendor/three.min.js, js/base.js, js/kitchen.js, js/sound.js, js/mon.js, js/plan.js, js/store.js, js/app.js. js/base.js: C.VIEC (29 actions, with where and what film is seen), C.NL (38 ingredients in felt).

## js/kitchen.js (Com.Kitchen)
Com.Kitchen.create(canvas,{quality:'auto'}) -> kitchen { THREE, scene, camera, act({viec, nl:[C.NL ids], noi?:'chao'|'noi'|'noikho'|'xung', bep?:0|1|2, mon?}) plays the looping film of this step with two felt mittens (camera glides to the right place, previous film ends politely), idle() the cook waits, looks at the clock, taps fingers,
 stove([{so:0..2, noi, nl:[ids], viec, con:0..1 progress, gap:bool}|null,...]) what stands on the burners and in the rice cooker (so:'com') all the time, with simmer/boil states and a cooking-progress look, done(dish {ten, nl}) finished plate lands on the tray, tray([{ten,nl,loai}]) set all plates at once, cheer() the whole tray, family of felt chopsticks dance,
 pick(ids) fridge view: felt ingredients on shelves, chosen ones hop to the front: on('tap',('nl',id)), view('bep'|'tu'|'mam'), setHour(0..24) light in the window, setInsets({top,right,bottom,left}), on('tick',(dt,t)), start, pause, resize, stats, setQuality, snapshot(w,h)->Promise<Blob>, dispose }
## js/sound.js (Com.Sound) unlock(), setMuted(b), play(name), viec(id,{on}) loop of an action, stove(level 0..1, boil 0..1), music(bool), alarm(kind) gentle but clearly audible, duck()
## data/mon.json – recipes (researcher) -> js/mon.js by the lead
Rules: only touch your own files (your module + dev/<module>* + test/<module>*). Never commit, push, publish. No personal data or real brands (public repository).
Test through Playwright (require('playwright') works anywhere; args ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); deviceScaleFactor 1; every command < 60 s; own subfolder in the scratchpad, quote every path variable.
LOOK at your screenshots with Read, critique harshly, iterate until it is truly charming. iPhone WKWebView: WebGL2, 60 fps, ≤ 130 draw calls, ≤ 220k triangles on high, half on low; the screen stays on for an hour: keep the GPU cool (render at 12-24 fps when nothing glides, pause when hidden).
Sister projects (../tet, ../cua, ../an, ../bia/js/do-*.js) may be read and borrowed from, never edited.
