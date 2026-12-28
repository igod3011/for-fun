# Phố – module contract

Product: a private daily app (claude.ai artifact, opened mostly on an iPhone, portrait ~390x844). The user says ONE sentence
("trưa ăn bún chả với Hùng"). A Hanoi tube house (nhà ống) for that day grows by ONE FLOOR in 3D before their eyes.
Every day is a house, every sentence a floor. Swipe along the street = move through your life. Ask "lần cuối cắt tóc khi nào?"
and the whole street goes dark except the houses that answer, and the camera flies there. The ward loudspeaker (loa phường)
reads a tiny bulletin. Bad days have rain above that part of the street. No reading, no forms, no dashboards.
Visual target: a beautiful stylised Hanoi old street, rich at dusk/night (lit windows, wet road reflections, tangled power lines,
xe máy, signboards). It must look like a studio-made indie game, not a tech demo. Warm, humorous, specific to Hanoi.

Plain classic scripts (no modules, bundlers, no network requests, no eval). Everything hangs off `window.Pho`. `THREE` is global (r160 UMD, vendor/three.min.js).
All identifiers in code may be English; all visible words are Vietnamese with full diacritics, plain and natural.
Units: metres. Street runs along +x (x grows with time). Facade plane is z=0 facing +z (to the camera). Sidewalk z 0..3 at y=0.16. Road z 3..11, y=0.
House i sits with its centre at x = i*Pho.DIM.LOT, body from z=-9 to z=0. See js/types.js for DIM, TYPES (palette), PROPS, rng.

Load order: vendor/three.min.js, js/types.js, js/house.js, js/life.js, js/street.js, js/brain.js, js/store.js, js/sound.js, js/app.js

## Data
Entry { id:string, day:'YYYY-MM-DD' (local), at:ms, text:string (their words), type: key of TYPES, mood:-2..2, sign:string (1-18 chars, for the signboard, e.g. 'BÚN CHẢ HÙNG'),
        props: subset of PROPS (0-3), key:string|null (habit slug, 'cat-toc'), keyLabel:string|null ('Cắt tóc'), who:string[], amount:number|null (VND) }
Lot   { id:string, kind:'house'|'gap'|'empty', day:'YYYY-MM-DD', label:string ('T2 28/12'), entries:Entry[] (oldest first = ground floor), days?:number (gap: how many quiet days), today?:boolean }
  'empty' = today, nothing said yet: an empty plot with a corrugated-iron fence, banana tree, brick pile, inviting. 'gap' = one narrow alley/wall lot standing for n quiet days.

## js/house.js  (Pho.House)
Pho.House.build(lot, {dropId?:entryId}) -> House
 House { group:THREE.Group (origin at lot centre x, y=0,z=0), height:number, floors:[{entryId,y,h}], drop:THREE.Group|null (if dropId: the new floor plus the roof, so the street can animate it down),
   setNight(n 0..1), setLit(k 0..1) (1 = normal windows; 0 = all windows dark, for the search spotlight), update(t seconds), dispose() }
 Pho.House.warm() -> Promise (fonts ready etc.)
 Budget: <= 10 draw calls and <= 2 canvas textures (<=512x1024 each side of colour/emissive) per house; share materials/geometries; build() < 12 ms typical on desktop.
## js/life.js  (Pho.Life)
Pho.Life.create(THREE, scene, {quality}) -> { update(dt,t,env), dispose() }   env = {camX, night 0..1, rain 0..1, hour, minX, maxX}
 Motorbikes, xích lô, street vendors with quang gánh, cats, birds on wires, lanterns, people... pooled around camX. <= 40 draw calls total, use instancing.
## js/street.js (Pho.Street)
Pho.Street.create(canvas, {onFocus(lot,index), onTap(lot,entryId|null), quality:'auto'}) -> street
 street.setLots(lots, {keepFocus}) ; street.focus(index|lotId, {animate, ms}) ; street.focusIndex() ; street.build(lot, entryId) -> Promise (replace that lot, drop the new floor with dust, bounce, camera shake; resolves when settled)
 street.spotlight(ids|null)  (array of lot ids: night falls, everything goes dark but these) ; street.overview(bool) (camera rises: the whole year as a lit city in month rows, tap a house to dive to it)
 street.setHour(h|null) (null = real local clock) ; street.snapshot(w,h) -> Promise<Blob> ; street.pause(bool) ; street.resize() ; street.stats() ; street.on('tick', fn)
 Virtualised: only houses near the camera exist. Supports 1..1500 lots.
## js/brain.js (Pho.Brain) , js/store.js (Pho.Store) – see agent brief
## js/sound.js (Pho.Sound) all synthesised with WebAudio, starts only after a user gesture.
 Pho.Sound.unlock(); .setMuted(b); .ambience({night,rain,hour}); .play(name) name in 'gach','roi','xong','loa','chuong','coi','go','chon','den'

Rules: only touch your own files (your module + dev/<module>*.html/js + test/<module>*). Never commit or push. Never publish. No personal data anywhere: this repository is public.
Test in Chromium through Playwright (preinstalled: require('playwright') works from any directory; chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']})). Load via file:// or a tiny static server on a free port.
LOOK at your screenshots with the Read tool, critique hard, iterate until it is truly beautiful / right. deviceScaleFactor 1 for your own checks.
iPhone Safari/WKWebView is the target: WebGL2, no exotic extensions, keep memory low.
