# Lô tô đêm nay – module contract

Product: a private web app (claude.ai artifact; iPhone in the Claude app, portrait ~390x844, and a laptop or TV in the living room at Tết). The family plays lô tô: this device is the caller. It draws numbers 1-90 with a big show, shows a funny rhyme for somebody to read aloud, keeps the board, and checks a ticket when someone shouts "Kinh!". Family game, no money, no betting.
js/loto.js owns tickets and draws.
LOOK (must differ from our other worlds: wood house, clay, ink comic, felt, black-and-white cartoon, photoreal studio, pool, paper model, lacquer, embroidery): a travelling LÔ TÔ FAIRGROUND STAGE AT NIGHT (gánh lô tô hội chợ): hand-painted plywood stage front in hot pink, turquoise and sunflower yellow, hundreds of round chasing light bulbs, sequin curtain that shimmers in waves, tinsel garlands, paper stars, a big wire-mesh tumbler cage with 90 glossy numbered balls really tumbling, a chute, a neon crown, haze and light beams, a hint of dark field, ferris wheel lights and string lights behind. Joyful kitsch done with taste: rich blacks, glowing colour, bokeh. A sequined microphone on a stand (no person).
Plain classic scripts on `window.Loto`, global THREE (r160 UMD). No modules, network, eval, remote assets. Visible text Vietnamese with full diacritics.
Load order: vendor/three.min.js, js/loto.js, js/ho.js, js/san.js, js/sound.js, js/store.js, js/app.js.

## js/san.js (Loto.San)
Loto.San.create(canvas,{quality:'auto'}) -> san { THREE, scene, camera,
 reset(ra:[numbers already out]) cage holds the others (at most 90 balls, instanced, number atlas), instantly,
 quay(n,{ms}) -> Promise: the cage spins up, balls tumble, lights chase, ball n rolls out through the chute, flies to the camera and turns its number to us, big and perfectly legible; resolved when the number is readable (about 2.6 s by default; ms 900 for quick mode),
 cho(n|null) the ball n rests big on a velvet stand until the next draw (null: none),
 kinh({that:true|false}) true: everything bursts: confetti cannons, all bulbs, sequins gold, fireworks behind; false: a sad comic power cut: bulbs die one after another with a spark, then come back,
 nhip(0..1) excitement (light chase speed, cage idle turning) as somebody gets close to winning, idle show when nothing happens,
 on('tap',('cage'|'ball'|'stage')), setInsets({top,right,bottom,left}), start, pause, resize, stats, setQuality, dispose }
## js/sound.js (Loto.Sound) unlock(), setMuted(b), play(name) for trong (drum roll while the cage spins, about 2.2 s, pass {ms}), ra (ball out: cymbal and brass hit), bong (ball tumbling), kinh (grand fanfare, 5 s), hut (power-down and sad trombone-like slide), tick, pop, giay (ticket paper), den (bulb pings); nhac(bool, {muc:0..1}) ORIGINAL cheerful fairground band loop (accordion, tuba, brass, snare, guitar; a Vietnamese pentatonic touch), quieter under reading: duck(ms)
IMPORTANT: every spring or physics step stays stable with dt up to 0.1 s and after a 5 s pause; test slow frames and deviceScaleFactor 3. No flashing faster than 3 times a second over large areas (photosensitivity).
Rules: only touch your own files (your module + dev/<module>* + test/<module>*). Never commit, push, publish. No personal data, brands, currency (public repository). Save only working states; the page reads files live.
Fonts through fonts/fonts.css ("Be Vietnam Pro"; the lead may add a display face). Load faces with Vietnamese text before painting labels (document.fonts.load(font,'ệửủỏ')).
Test through Playwright (require('playwright') works anywhere; args ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); every command < 60 s; own subfolder in the scratchpad, quote every path variable, never use rm with a variable.
LOOK at your screenshots with Read, critique harshly, iterate. iPhone WKWebView: WebGL2, 60 fps, ≤ 80 draw calls, ≤ 200k triangles on high, half on low.
Sister projects (../dau, ../quay, ../nuoc, ../kim, ../rap) may be read and borrowed from, never edited.
