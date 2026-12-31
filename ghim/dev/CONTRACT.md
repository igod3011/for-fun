# Bàn ghim – module contract

Product: a private web tool (claude.ai artifact; used mainly on a laptop, also usable on a phone) for a person who makes faceless explainer videos about money and tech.
They paste a narration script, or an .srt with the voice-over audio file. The tool turns it into a film in ONE visual language: a real-looking CORK INVESTIGATION BOARD in 3D:
ransom-note cut-out numbers, newspaper clippings with a yellow marker swiping the line being read, photos, stamps CONFIRMED / CLAIMED / UNKNOWN slamming down, red string,
timelines, maps, bars made of cash. The camera glides without a cut from pin to pin across one large board and at the end pulls back to reveal the whole case.
The user edits scenes, swaps things, drops in own pictures, and exports a finished 1080p MP4 (16:9 or 9:16) with voice, paper/marker/stamp sounds and music. It must look like a
high-end documentary title sequence (tactile paper, real light, depth of field feel, film grain), never like a slide template.
Interface text is Vietnamese; film text is whatever language the script has (mostly English), all Vietnamese diacritics must render too.
Plain classic scripts on `window.Ghim`, global THREE (r160 UMD). No modules, network requests, eval, remote assets. Fonts: fonts/fonts.css (Anton, Oswald 600, Alfa Slab One, Playfair Display 800, Special Elite, Courier Prime 400/700, Permanent Marker, Be Vietnam Pro 400/600/700; some lack the Vietnamese subset: fall back sensibly per string).
Load order: vendor/three.min.js, vendor/mp4-muxer.js (global Mp4Muxer), js/base.js, js/items.js, js/board.js, js/sound.js, js/export.js, js/brain.js, js/store.js, js/app.js.

## Film (plain JSON, saved)
Phim { id, ten, kho: '16:9'|'9:16', canh: [Canh], nhac: 'tram'|'cang'|'nhe'|null, giong: null | {ten, dai (s)}, taiSao?: string }
Canh { id, loi: narration text, tu: start s, den: end s, may: key of G.MAY, mon: [Mon] (1..4) }
Mon { id, loai: key of G.LOAI, ...fields of that kind (see base.js), tre: seconds after the scene starts when it lands (default 0.15 + 0.6*i), noi?: id of an earlier Mon anywhere in the film to join with red string, khoanh?: true (hand-drawn red circle after it lands), vt?: {x,y,rot,s} manual offset from the automatic place }
assets: Map id -> ImageBitmap/HTMLImageElement for `anh` fields.

EVERYTHING IS A PURE FUNCTION OF TIME: seek(t) must give the identical picture whenever called with the same film and t (no Date.now, Math.random, accumulated state): the exporter renders frame by frame, slower than real time.

## js/items.js (Ghim.Items)
Ghim.Items.build(mon, {THREE, assets, seed, quality}) -> { group: THREE.Group (centre at origin, lying in the xy plane facing +z, bottom on z=0; real thickness/curl/shadow-casting paper; units: 1 = 10 cm on the board), w, h, pin: {x,y}|null, seek(tLocal, dur) (tLocal = seconds since it landed; negative = not there yet: group.visible=false), anchors: {center, ...}, dispose(), landing: 'tha'|'dap'|'truot'|'viet' (how it arrives; the board animates the drop using it unless `self:true`), sounds: [{at, name}] }
Ghim.Items.ready() -> Promise (fonts, atlases). Ghim.Items.thumb(mon, size) -> canvas (for the editor).
## js/board.js (Ghim.Board)
Ghim.Board.create(canvas) -> board { setFilm(film, assets) (diffs, cheap for small edits), size(w,h) (render size in pixels, any), seek(t), render() (draws the current time to the canvas synchronously), duration(), sceneAt(t), layout() (places of all things), pick(x,y)->{canh, mon}|null, highlight(monId|null), events() -> [{t, name, gain?}] sound events of the whole film, on('lost'|'ready'), quality(q: 'nhanh'|'dep'), dispose() }
## js/sound.js (Ghim.Sound)
bank(ctx) -> Promise; mix({film, events, voice: AudioBuffer|null, music, rate}) -> Promise<AudioBuffer> (offline, stereo 48k, voice at about -14 LUFS, music ducked); live player: play(film,...at), stop(), time(); decode(file)->AudioBuffer; align(text beats, AudioBuffer) -> [{tu, den}] (find pauses and match sentence lengths when there is no .srt)
## js/export.js (Ghim.Export)
support(w,h,fps) -> Promise<{ok, codec, audio, why}>; run({board, film, audio: AudioBuffer, w, h, fps, bitrate, onProgress, signal}) -> Promise<Blob>; frame(board,t,w,h) -> Promise<Blob png>
## js/brain.js (Ghim.Brain), js/store.js (Ghim.Store): see brief.

Rules: only touch your own files (your module + dev/<module>* + test/<module>* + data you own). Never commit, push, publish. Public repository: no personal data, no names of the user's channels.
Test via Playwright (require('playwright') works anywhere; args ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']; serve over http://127.0.0.1 for a secure context); each command < 60 s; use your own subfolder in the scratchpad.
LOOK at your screenshots with Read, critique like a documentary art director, iterate until it is really good. `../pho`, `../tau`, `../hk` are finished sister projects: borrow, never edit.
