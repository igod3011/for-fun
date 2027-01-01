# Tiền như nước – module contract

Product: a private web app (claude.ai artifact; mostly an iPhone in the Claude app, portrait ~390x844; also laptop). Ten numbers once (salary, rent, food, debts, goals) and your money becomes water in a machine: salary gushes in on payday, bills are taps that open on their day, food is a steady drip, a debt is a dark drain with a clog that shrinks, goals are vessels that fill, the cushion is a red line on the main tank.
Scrub or play 18 months: you SEE the day the tank runs dry and the month the Hong Kong vessel is full. js/flow.js computes everything.
LOOK (must differ from our other worlds: wood house, clay, ink comic, felt, black-and-white cartoon, photoreal studio): SUNLIT SWIMMING-POOL MACHINE. White glazed square tiles with cobalt-blue grout lines and a few hand-painted azulejo-like tiles, thick clear glass vessels, enamelled pipes in lemon yellow #ffd53d, coral #ff6f52 and cobalt #1d4fd8, chrome valves, turquoise water #18c4c9 with dancing caustics on tiles and walls, hard Mediterranean noon light and crisp blue shadows; a flat 1960s California-poster clarity. Cheerful, precise, tactile, refreshing. Water must be the star: convincing level, slosh, waterfalls, splashes, foam, drips, refraction of the tiles behind, caustics.
A tiny rubber duck floats on the main tank (mood: sunglasses when rich, life ring when low, stranded on the dry floor when empty).
Plain classic scripts on `window.Nuoc`, global THREE (r160 UMD). No modules, network, eval, remote assets. Visible text Vietnamese with full diacritics. Fonts from fonts/fonts.css (display font chosen by the lead, Be Vietnam Pro 400/600/700).
Load order: vendor/three.min.js, js/flow.js, js/machine.js, js/sound.js, js/store.js, js/app.js.

## js/machine.js (Nuoc.Machine)
Nuoc.Machine.create(canvas,{quality:'auto'}) -> machine { THREE, scene, camera,
 build({vao:[{id,ten}] up to 4 inlets at the top, ra:[{id,ten,mau}] up to 10 taps, muc:[{id,ten}] up to 5 goal vessels, no:[{id,ten}] up to 3 drains}) lays the machine out for any numbers, short enamel name plates; called again when things change (animated),
 level({vi:0..1.2 main tank, dem:0..1 cushion line, am:bool (below zero: cracked dry floor, duck stranded), muc:{id:0..1}, no:{id:0..1 remaining}}, {ms}) eased with slosh,
 pulse([{id, luc:0..1}],{speed}) the inlets, taps, drains or vessels that flow now, strength by amount; drip({id:rate 0..1}) steady small flows,
 focus(id|'be'|null,{ms}) , pop(id), celebrate(id) a vessel is full: fountain, bell, confetti of droplets; warn(bool) red lamp turns,
 day(0..1) light of the day for fast months passing (sun sweep), speed(x) 0 pause .. 40 fast, setHour(0..24),
 setInsets({top,right,bottom,left}), on('tap',(id)), on('tick',(dt,t)), start, pause, resize, stats, setQuality, snapshot(w,h)->Promise<Blob>, dispose }
## js/sound.js (Nuoc.Sound) unlock(), setMuted(b), play(name), flow({vao:0..1, ra:0..1, muc:0..1, can:0..1 dryness}), music(bool), duck()
IMPORTANT for all motion code: every spring or integration must stay stable with dt up to 0.1 s and after a 5 s pause (substeps or implicit); test it with slow frames and deviceScaleFactor 3.
Rules: only touch your own files (your module + dev/<module>* + test/<module>*). Never commit, push, publish. No personal data, real brands or currency artwork (public repository).
Test through Playwright (require('playwright') works anywhere; args ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); every command < 60 s; own subfolder in the scratchpad, quote every path variable, never use rm with a variable.
LOOK at your screenshots with Read, critique harshly, iterate until it is truly refreshing. iPhone WKWebView: WebGL2, 60 fps, ≤ 90 draw calls, ≤ 200k triangles on high, half on low.
Sister projects (../an, ../cua, ../com, ../bia) may be read and borrowed from, never edited.
