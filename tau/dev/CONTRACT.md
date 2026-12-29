# Tàu – module contract

Product "Ghế cửa sổ": a private daily web page (claude.ai artifact; iPhone in the Claude app, portrait ~390x844, or a second screen / laptop beside the work).
A focus timer that is a seat by the window on the North–South train of Vietnam. The user types what they will work on, picks 25/50/90 minutes, the train
leaves; the view outside is Vietnam rolling by at the true pace (50 km/h average, 1,726 km ≈ 35 h of focus for the whole country) and in the true order
(js/route.js: STATIONS, SEGMENTS, FEATURES by km), at the real local hour. On arrival: station, 5-minute break, a stamped ticket, the station's specialty stays on the little table.
It is LOOKED AT FOR AN HOUR from the corner of the eye: calm, hypnotic, gorgeous, never repeating noticeably, nostalgic. Think of a hand-made animated film
(warm light, layered depth, haze, long shadows, glowing windows at night). Everything recognisably Vietnamese and right for that province. No text to read.

Plain classic scripts on `window.Tau`, global `THREE` (r160 UMD, vendor/three.min.js). No modules, network, eval, remote assets. Visible text Vietnamese with full diacritics.
Load order: vendor/three.min.js, js/route.js, js/world.js, js/biomes-north.js, js/biomes-south.js, js/cabin.js, js/station.js, js/sound.js, js/store.js, js/app.js.

## Coordinates
Metres. The passenger faces EAST on a SOUTHBOUND train: the camera looks to -z, +x is the direction of travel (to the right of the picture), so scenery slides to the LEFT. The sea is on this side. y up; rail level y=0,
camera at y≈2.3, z=0; window glass at z≈-0.9; the train's outer wall z=-1.4; ballast shoulder to z=-3.2. s = km*1000 is the position along the track. The world is rebased: x = s - S (S = the train's s, a double kept in JS), so shaders never see big numbers.
Depth bands: near z -3.5..-15, mid -15..-120, far -120..-900, horizon beyond (backdrop). Real motion: at 14 m/s near things rush by; design near things sparse and soft, mid/far rich.

## js/world.js (Tau.World) – engine
Tau.World.create(canvas,{quality:'auto'}) -> world { THREE, scene, camera, setKm(km), km(), setSpeed(0..1.4 of 14 m/s; eases), setHour(h|null = local clock), setWeather({rain 0..1, cloud 0..1, fog 0..1}|null = own gentle programme seeded by day & region),
 env (live: {km, S, speed, hour, night 0..1, rain, cloud, wind, tunnel 0..1, bridge 0..1, sun:Vector3, sunColor, sky colours, fog}), start(), pause(b), resize(), setInsets, on('tick',(dt,t,env)), on('feature',f) (entering/leaving bridge, tunnel, station), stats(), setQuality(q), snapshot(w,h)->Promise<Blob>, dispose(), advance(ms,frames) for tests }
It owns the renderer, sky/sun/moon/stars/clouds, light, haze, rain, terrain strips, water, far relief, instancing pools, bridges, tunnels, ballast/second track/telegraph poles & wires, and calls the biome packs:
Tau.Biomes = { [id]: Biome }. js/biomes-*.js only register data and functions there (they are loaded after world.js; world reads them lazily).
Biome {
  id,
  protos: { name: { build(THREE, rng) -> BufferGeometry (indexed or not; attributes position, normal, color (sRGB-ish painted, baked AO), optional `glow` float 0..1 = emits at night, optional `sway` float 0..1 = moves in the wind), variants?: n (build called n times), max?: instances alive, billboard?: false } },
  ground(s, z, out)  // out.h height in m, out.c [r,g,b] 0..1 base colour, out.wet 0..1 (1 = mirror water at height out.w: paddy, river, sea), out.w water level. Must be cheap, continuous, deterministic. World has already flattened z > -3.4.
  scatter(cell, api) // called once per 40 m cell of track: cell {s0, len:40, seed, rng(), k: weight 0..1 of this biome in a transition (thin out by it)}
                     // api.put(protoName, s, z, {y (default: ground), rot, scale, sx, sy, tint:[r,g,b], variant, phase}) ; api.ground(s,z) -> {h,...}
                     // place near/mid/far things in one go; expected 20-120 puts per cell, near ones sparse
  far: { relief: [{z:-900..-6000, height(s) -> m, color:[r,g,b], rough}] }   // up to 3 layered ridge silhouettes (0 = none; sea horizon when sea:true)
  sea?: true, sky?: {tint:[r,g,b], haze:0..1}, weather?: {rain: chance 0..1, cloud}, night?: {glow:[r,g,b], strength}   // city glow etc.
  moments?: [{ every: km (average), run(s, api, rng) }]   // rare sights: a buffalo boy flying a kite, a wedding, fishing boats with lamps
}
Shared helpers world.js exports for the packs (Tau.Kit): paint(geom,color,{ao,noise,top}), merge([...]), box, cyl, cone, blob(r,seed), plane, tube, leafCard..., roof, tree kits (tre/bamboo, chuối, cau, dừa, phi lao, xà cừ), noise1(s,scale,seed), noise2(s,z,scale,seed), smooth, lerpColor. World's author publishes js/world.js with Kit FIRST (within ~10 minutes), so the others can start on it; until then use small local helpers.
## js/cabin.js (Tau.Cabin)
Tau.Cabin.create(world) -> cabin { group, update(dt,t,env), addItem(quaId,{animate}), setItems([quaId]), setTicket({viec, phut, tu, den}|null), punch(), lamp(0..1), knock(id) , pick(x,y)->id|null, setFrame({portrait}) , dispose() }  The carriage interior around the window.
## js/station.js (Tau.Station)
Tau.Station.create(world) -> { prepare(station, s), update(dt,t,env), dispose() }  platform, sign, vendors where the train stops.
## js/sound.js (Tau.Sound)
unlock(), setMuted, isMuted, update(env) per frame, play(cue), duck(ms).

Rules: only touch your own files (your module + dev/<module>* + test/<module>*). Never commit, push, publish. No personal data (public repository).
Test through Playwright (preinstalled; require('playwright') works anywhere; args ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); deviceScaleFactor 1. Keep every command under ~60-90 s; split runs.
LOOK at your screenshots with Read, critique harshly, iterate until truly beautiful. Target iPhone WKWebView: WebGL2, 60 fps, low memory, no exotic extensions.
`../pho/js/*.js` is a finished sister project (Hanoi houses, street engine, people, sound): borrow techniques and code freely, never edit it.
Budget for the whole frame on 'high': ≤ 160 draw calls, ≤ 350k triangles; 'low' half of it.

## Tau.Kit reference + how to preview a biome
All colours: '#rrggbb' or [r,g,b] in sRGB 0..1. All kit geometry is non-indexed, stands on y=0, front towards the train = +z, has position/normal/color/glow/sway. rng = function 0..1.
- numbers: `clamp lerp smooth(a,b,v)`; `noise1(s,scale,seed) noise2(s,z,scale,seed) fbm1(...,oct) fbm2(...,oct)` → −1..1, scale = metres per bump; `hash1(i,seed) hash2(i,j,seed)` → 0..1; `col lerpColor(a,b,t[,out]) shade(c,k) vary(c,rng,amount)`
- options `o` on every primitive: `x y z rx ry rz s|sx sy sz` placement, `ao` 0..1 dark foot, `noise` 0..1 per-face variation, `grad` colour at its top, `top` colour of faces looking up, `glow` 0..1 lit at night, `sway` 0..1 wind (grows with height; `swayFlat:true` = same everywhere), `leafy:true` ragged leaf edge + light through (closed blobs of foliage only)
- `box(w,h,d,c,o) cyl(r0,r1,h,c,o{seg,caps}) cone(r,h,c,o{seg}) blob(r,seed,c,o{det 0|1,flat,lump}) plane(w,h,c,o)` upright card, `slab(w,d,c,o)` lying flat, `raw(positions,c,o)`, `tube([[x,y,z]..],r,c,o{r2,sides})`, `leafCard(len,w,c,o{droop,rise,seg,fold,tear})` grows along +x, `roof(w,d,h,c,o{over,hip,curve})` ridge along x, eaves at y=0, `gable(d,h,c,o)`
- `paint(geom,c,o) at(geom,x,y,z,o) merge([...nested ok]) clone(geom) norm(geom)`
- plants (rng,o): `cay` broadleaf, `xaCu` big, `tre` bamboo, `chuoi` banana, `cau` areca, `dua` coconut, `phiLao` casuarina, `buiCo` tuft, `bui` bush. o: h, color, light, n …
- people and things (rng,o): `nha{w,d,h,floors,wall,roof:'gable'|'hip'|'flat'|'ton',roofColor}` house with lit windows, `nguoi{pose:'dung'|'cui'|'ngoi',non,ao,quan}`, `xeMay{nguoi,sau}`
Budget per instance: things beyond z −120 ≤ 60 triangles (use det:0), mid ≤ 250, near ≤ 500. Keep a biome ≤ 16 protos and ≤ 26 proto×variants: each variant is one draw call.
**Preview (works now):** `node dev/world-shot.js <outDir> name:km=30,h=6 name2:km=780,h=17.7,size=l` → PNG per shot. Keys: `km h rain cloud fog speed(0..1.4) q=low|medium|high size=p|l|WxH date=2026-06-15 adv=ms strip=8,every=120` (filmstrip), `only=<biomeId>` (your biome everywhere). First args `sheet=all cols=6` put all shots on one contact sheet. Live: open `dev/world.html?km=30&h=6`.
**Exact engine behaviour biome authors need:**
- `api.put(name, s, z, o)`: s is ABSOLUTE metres (`cell.s0 + rng()*40`), z negative. o: `y` (default: ground or water surface), `rot` (yaw; +x of the model turns towards the train at −π/2), `scale sx sy tint variant phase`, `lamp:true` = its `glow` is lit all night (otherwise each thing has its own bedtime: villages dark after 23 h), `v:` m/s along the line = it moves by itself (motorbikes on a road, birds; ≤ 40 alive), `blink:true` = its glow blinks slowly all night (mast lights), `water:true` = may stand in the river under a bridge, `force:true` = skip all clearing. Returns false if the engine dropped it.
- The engine itself drops puts: z > −3.5, on level-crossing roads, z > −27 at stations, z > −9.5 along passing loops, in tunnel hills (z > −14); telegraph poles stand at z −8.4 every 40 m, wires 5–6.6 m high. In a transition world picks for every put/field one of the two biomes: do NOT thin out by `k` yourselves.
- proto options: `variants`, `max`, `shadow:false` (flat or tiny things; default: things > 0.5 m get a soft ground shadow). Water reflects everything > 0.9 m tall. Models are welded by the engine.
- glow colour = the painted colour made bright: warm brown/yellow panes → warm windows, a red box with glow → red lamp.
- `ground`: sampled every 0.8 m (z > −14), 1.6 m (−74), 6.4 m (−280), 25.6 m (−900): keep paddy bunds ≥ 1.2 m wide and drop small patterns beyond −280 or they alias. Rows are denser near the train. `out.wet > 0.5` needs `out.w`; shore lines appear where h crosses w, so let h go smoothly under w. `out.sea` 0..1 (default 1 for wet ground in `sea:true` biomes, else 0) switches waves/foam/glitter: set 0 for a lagoon or pond. Sea level: keep w within one biome constant; reflections use the most common level in view.
- biome.sky {tint, haze 0..1 (.35 default; .1 crystal, .8 thick)}, weather {rain, cloud 0..1}, night {glow:[r,g,b], strength 0..1}, wind (extra 0..1).
**For cabin.js / station.js:** add the interior to `world.carriage` (it sways; camera is its child) if it should lean with the train, or to `world.scene` if it does its own sway. `world.scene` has a hemisphere + directional light that follow the sky, so Standard/Lambert materials work; tone mapping and bloom are done afterwards for the whole picture. The alpha channel carries the motion blur: for every TRANSPARENT material of yours call `world.noBlur(material)`; opaque interior things may write alpha 1 or, as cabin.js does, 2 = "never smeared and never smears". `world.xOf(s,z)` = x now; `world.makeMesh(kitGeometry)` = mesh with the outside shader (fog, glow at night, blur; set `mesh.position.x = world.xOf(s,z)` every tick, add to `world.outside`). At stations ground is flat, h = −0.32, |s − station| < 125 m, z > −26, and free of biome things. `world.setStops([s, ...])` (metres) names the stops that really get a yard (call it with start and destination BEFORE they come into view, i.e. when a trip is planned); all other halts then stay ordinary countryside. Until it is called every halt has an empty yard. Camera: portrait fov 58°, landscape ~46°, no pitch, horizon moved by lens shift (setInsets({top,bottom,left,right}) in CSS px keeps the view centred in the free area).
- Optional geometry attribute `spin` (vec3: hub x, hub y, rad/s) turns those vertices about the model's z axis (wind turbines). `Kit.merge` drops it: set it on the finished geometry. `api.hour`, `api.month` = local time when the cell was scattered. The engine puts no level crossings of its own in saigon and bienhoa.
- `soft` protos: `{ soft:'may'|'khoi'|'suong', max }` without `build` = camera-facing puffs lit by the sky: a cloud wreath ~70 m wide (dawn, rain, overcast), rising straw smoke (late afternoon, faint in the morning), spray (always). `scale sx sy tint phase y` work as usual.
- `Tau.thang` (month, 1..12.99) overrides the month everywhere in the engine; `opts.date` sets it when it is empty.
