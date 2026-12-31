# Hồng Kông 5N4Đ – module contract

Product: a private interactive trip planner (claude.ai artifact; phone 390x844 in the Claude iOS app AND laptop) for a Vietnamese traveller: Hà Nội – Hong Kong, 5 days 4 nights, April/May 2027.
The stage is a 3D TOY DIORAMA of Hong Kong on a table: chunky, bright, tactile, funny (think wooden/vinyl toys + pop-up city), by day candy-bright, by night neon.
Tap a stop in the itinerary: our little traveller hops on the right vehicle (plane, Star Ferry, ding ding tram, Peak Tram, MTR, cable car, bus, taxi, on foot) and rides there along the true way with gags;
the camera follows; the landmark pops up and does something silly. Content (visa steps, costs, places, food, Disneyland plan) lives in a sheet under (phone) or beside (laptop) the diorama.
Plain classic scripts on `window.Hk`, global THREE (r160 UMD). No modules, network, eval, remote assets. Visible text Vietnamese, full diacritics. Fonts by Google Fonts in the page ('Baloo 2' 600/700/800 display, 'Be Vietnam Pro' text); canvas text must wait for document.fonts and fall back.
Load order: vendor/three.min.js, js/base.js, js/map.js, js/ride.js, js/sfx.js, js/data.js, js/app.js. js/base.js has GEO (ids with lat/lng) and VEHICLES.
No trademark characters or logos (no mouse ears, no Disney castle copy: a generic fairy-tale castle with fireworks and a big-wheel; no airline or MTR logos; generic red taxi, green-white ferry, green tram are fine).

## js/map.js (Hk.Map)
Hk.Map.create(canvas,{quality:'auto'}) -> map { THREE, scene, camera, pos(id)->Vector3 (ground point of a GEO id on the toy map; hanoi/macau sit on small islands/cards at the edge of the table), project(lat,lng)->{x,z}, groundY(x,z), path(vehicleId, fromId, toId)->THREE.Curve3-like {getPointAt(u,out), getTangentAt(u,out), length, kind segments} following tracks/roads/water of the toy world,
 setHour(0..24, {ms}), setRain(0..1), focus(id|{ids}|null,{ms}) , follow(object3D|null), setInsets({top,right,bottom,left}) px covered by UI, pop(id) (landmark squash-bounce + its gag), mark([{id, n, state:'xong'|'dang'|'toi'}]) numbered pins of the day, route([ids])/route(null) dotted line of the day, on('tap', id), on('tick',(dt,t)), start(), pause(b), resize(), stats(), setQuality(q), snapshot(w,h), dispose() }
User can orbit/pan/zoom gently (one finger pan, pinch zoom, two-finger or drag-right orbit; limits so that it never gets lost), tap landmarks and pins.
## js/ride.js (Hk.Ride)
Hk.Ride.create(map, sfx) -> ride { go(vehicleId, fromId, toId, {speed, onSay}) -> Promise (skippable: skip()), place(id) (stand there idle), say(text, ms) (speech bubble in the 3D world or DOM callback), emote('vui'|'met'|'doi'|'wow'|'lanh'|'so'|'no'|'chup'), legs([{by,from,to}]) , update(dt,t), busy, stop(), dispose() }
## js/sfx.js (Hk.Sfx) unlock(), setMuted(b), play(name), loop(vehicleId|null), music(bool), duck()
Rules: only touch your own files (your module + dev/<module>* + test/<module>*). Never commit, push, publish. No personal data (public repository).
Test through Playwright (require('playwright') works anywhere; args ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); deviceScaleFactor 1; every command < 60 s. Use your own subfolder in the scratchpad.
LOOK at your screenshots with Read, critique harshly, iterate until truly delightful. iPhone WKWebView: WebGL2, 60 fps, ≤ 140 draw calls, ≤ 260k triangles on high, half on low.
`../pho/js/*.js` and `../tau/js/*.js` are finished sister projects by the same studio (street engine, people, trains, reflections, sound): borrow freely, never edit.
