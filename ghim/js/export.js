/* Bàn ghim – Ghim.Export : the board, frame by frame, into a finished MP4
 *
 *   Export.support(w, h, fps) -> Promise<{ok, mode, codec, video, audio, ext, why, canhbao}>
 *        mode 'nhanh': WebCodecs (every frame exact, any speed) · 'thuc': recorded while playing, takes as long as the film · null: impossible, see why
 *        video 'avc'|'vp9'|'av1'|..., audio 'aac'|'opus'|null; canhbao: a sentence for the person when the file is not the usual H.264 + AAC
 *   Export.run({board, film, audio, w, h, fps, bitrate, duration, onProgress, signal, mode, canvas}) -> Promise<Blob>   (blob.info = what was made)
 *        audio: AudioBuffer, or better the stream of Sound.mixer() (made while exporting: no big buffer), or null
 *        onProgress({buoc: 'chuanbi'|'hinh'|'dong', p: 0..1, khung, tong, con: seconds left|null, nhanh: x real time, bytes, an: tab hidden})
 *        Errors have Vietnamese messages; cancelling rejects with name 'AbortError'. The board gets its size, quality and time back.
 *   Export.frame(board, t, w, h, {type, q}) -> Promise<Blob>    PNG (or image/jpeg) for a thumbnail
 *   Export.wav(audio) -> Blob    the mix alone, 16 bit
 *
 * No animation frames and no timers in the loop (MessageChannel + encoder events), so a hidden tab goes on, only slower at the browser's will.
 */
(function (root) {
  'use strict';
  var G = root.Ghim = root.Ghim || {}, min = Math.min, max = Math.max, round = Math.round, ceil = Math.ceil, floor = Math.floor;
  function aborted() { return typeof DOMException !== 'undefined' ? new DOMException('Đã dừng xuất phim.', 'AbortError') : Object.assign(new Error('Đã dừng xuất phim.'), { name: 'AbortError' }); }
  function check(s) { if (s && s.aborted) throw aborted(); }
  function err(m, cause) { var e = new Error(m); if (cause) e.cause = cause; return e; }
  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function limit(p, ms, m) { var t; return Promise.race([p, new Promise(function (_, no) { t = setTimeout(function () { no(err(m)); }, ms); })]).finally(function () { clearTimeout(t); }); }
  function Pulse() { var c = new MessageChannel(), q = []; c.port1.onmessage = function () { var f = q.shift(); if (f) f(); }; this.next = function () { return new Promise(function (ok) { q.push(ok); c.port2.postMessage(0); }); }; this.end = function () { c.port1.close(); }; }

  /* ================================================================== what this browser can do */
  var LV = [[1620, 40500, '1e'], [3600, 108000, '1f'], [5120, 216000, '20'], [8192, 245760, '28'], [8704, 522240, '2a'], [22080, 589824, '32'], [36864, 983040, '33'], [36864, 2073600, '34']];
  function levels(w, h, fps) { var mb = ceil(w / 16) * ceil(h / 16), k = 0; while (k < LV.length - 1 && (mb > LV[k][0] || mb * fps > LV[k][1])) k++; var a = [LV[k][2]]; if (LV[k + 1]) a.push(LV[k + 1][2]); if (k < 6) a.push('33'); return a; }
  function candidates(w, h, fps) {
    var L = levels(w, h, fps), out = [], big = w * h > 921600;
    [['64', '00'], ['4d', '00'], ['42', 'e0'], ['42', '00']].forEach(function (p) { L.forEach(function (l) { out.push({ codec: 'avc1.' + p[0] + p[1] + l, video: 'avc' }); }); });
    out.push({ codec: 'vp09.00.' + (fps > 30 && big ? '41' : big ? '40' : '31') + '.08', video: 'vp9' }, { codec: 'av01.0.' + (fps > 30 && big ? '09' : big ? '08' : '05') + 'M.08', video: 'av1' });
    return out;
  }
  function bits(w, h, fps, video) { var b = w * h * fps * (fps > 30 ? 0.145 : 0.2) * (video === 'avc' ? 1 : 0.7); return round(max(2.5e6, min(b, 45e6)) / 1e5) * 1e5; }   // film grain is expensive: 12.4 Mbit/s for 1080p30
  function vconf(c, w, h, fps, rate, hw) { var o = { codec: c.codec, width: w, height: h, framerate: fps, bitrate: rate || bits(w, h, fps, c.video), bitrateMode: 'variable', latencyMode: 'quality', hardwareAcceleration: hw || 'no-preference' }; if (c.video === 'avc') o.avc = { format: 'avc' }; return o; }

  // the answer of isConfigSupported is a promise, not a proof: three real frames are
  async function tryEncoder(conf, needsDescription) {
    var c = document.createElement('canvas'); c.width = conf.width; c.height = conf.height; var x = c.getContext('2d'), got = [], meta = null, bad = null, e = new VideoEncoder({ output: function (k, m) { got.push(k.timestamp); if (m && m.decoderConfig) meta = m.decoderConfig; }, error: function (q) { bad = q; } });
    try { e.configure(conf); for (var i = 0; i < 3; i++) { x.fillStyle = ['#a33', '#3a3', '#33a'][i]; x.fillRect(0, 0, c.width, c.height); var f = new VideoFrame(c, { timestamp: i * 1e6 / conf.framerate, duration: 1e6 / conf.framerate }); e.encode(f, { keyFrame: i === 0 }); f.close(); } await limit(e.flush(), 9000, 'timeout'); } catch (q) { bad = bad || q; } finally { try { e.close(); } catch (q) {} c.width = c.height = 1; }
    return !bad && got.length === 3 && !!meta && (!needsDescription || !!meta.description) && got[0] < got[1] && got[1] < got[2];
  }
  async function pickVideo(w, h, fps, rate, not) {
    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
    var M = root.Mp4Muxer; if (!M) return null; var L = candidates(w, h, fps), tried = 0;
    for (var i = 0; i < L.length; i++) for (var hw of ['no-preference', 'prefer-software']) {
      var key = L[i].codec + hw; if (not && not[key]) continue; var conf = vconf(L[i], w, h, fps, rate, hw), s;
      try { s = await VideoEncoder.isConfigSupported(conf); if (!s.supported && conf.bitrateMode) { delete conf.bitrateMode; s = await VideoEncoder.isConfigSupported(conf); } } catch (e) { continue; } if (!s.supported) continue;
      if (tried++ > 8) return null; if (await tryEncoder(conf, L[i].video === 'avc')) return { conf: conf, video: L[i].video, key: key };
    }
    return null;
  }
  var audioPick = null;
  function pickAudio() { return audioPick || (audioPick = (async function () {
    if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return null; var L = [{ codec: 'mp4a.40.2', audio: 'aac', bitrate: 256000 }, { codec: 'mp4a.40.2', audio: 'aac', bitrate: 192000 }, { codec: 'mp4a.40.2', audio: 'aac', bitrate: 128000 }, { codec: 'opus', audio: 'opus', bitrate: 192000 }];
    for (var i = 0; i < L.length; i++) { var conf = { codec: L[i].codec, sampleRate: 48000, numberOfChannels: 2, bitrate: L[i].bitrate }; if (L[i].audio === 'aac') conf.aac = { format: 'aac' }; try { if (!(await AudioEncoder.isConfigSupported(conf)).supported) continue; var d = await priming(conf); if (d == null) continue; return { conf: conf, audio: L[i].audio, delay: d }; } catch (e) {} }
    return null;
  })()); }
  /* An encoder starts its stream with a little silence of its own (AAC: 1024-2112 samples), which a player that is not told about it plays: sound 20-45 ms late.
     A click is encoded and decoded again to see how much it is; the export then starts that much further into the sound. */
  async function priming(conf) {
    var out = [], meta = null, bad = null, N = 24000, at = 9000, e = new AudioEncoder({ output: function (c, m) { out.push(c); if (m && m.decoderConfig) meta = m.decoderConfig; }, error: function (q) { bad = q; } });
    try { e.configure(conf); var d = new Float32Array(N * 2); for (var i = 0; i < 96; i++) d[at + i] = d[N + at + i] = 0.9 * Math.sin(i * 0.5) * Math.exp(-i / 18); feed(e, d, N, 0); await limit(e.flush(), 6000, 'timeout'); } catch (q) { bad = bad || q; } finally { try { e.close(); } catch (q) {} }
    if (bad || !out.length || !meta) return null; if (typeof AudioDecoder === 'undefined') return 0;
    var got = [], n = 0, D = new AudioDecoder({ output: function (a) { var x = new Float32Array(a.numberOfFrames); a.copyTo(x, { planeIndex: 0, format: 'f32-planar' }); got.push(x); n += x.length; a.close(); }, error: function (q) { bad = q; } });
    try { D.configure(meta); out.forEach(function (c) { D.decode(c); }); await limit(D.flush(), 6000, 'timeout'); } catch (q) { bad = q; } finally { try { D.close(); } catch (q) {} } if (bad || !n) return 0;
    var best = 0, bi = -1, p = 0; got.forEach(function (x) { for (var i = 0; i < x.length; i++) if (Math.abs(x[i]) > best) { best = Math.abs(x[i]); bi = p + i; } p += x.length; }); var lag = bi - at - 3; return best > 0.1 && lag > -200 && lag < 4500 ? max(0, lag) : 0;
  }
  function feed(e, planar, n, from) { var a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: round(from / 48000 * 1e6), data: planar }); e.encode(a); a.close(); }

  function recorderType() {
    if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
    var L = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']; for (var i = 0; i < L.length; i++) try { if (MediaRecorder.isTypeSupported(L[i])) return L[i]; } catch (e) {} return null;
  }
  var known = {};
  function support(w, h, fps) {
    fps = fps || 30; var k = [w, h, fps].join(); return known[k] || (known[k] = probe(w, h, fps).catch(function (e) { delete known[k]; throw e; }));
  }
  async function probe(w, h, fps) {
    if (!(w > 0 && h > 0) || w % 2 || h % 2) return { ok: false, mode: null, why: 'Kích thước phim phải là số chẵn.' };
    var v = await pickVideo(w, h, fps), a = v && await pickAudio();
    if (v) {
      var r = { ok: true, mode: 'nhanh', codec: v.conf.codec, video: v.video, audio: a ? a.audio : null, ext: 'mp4', why: '', canhbao: '', _v: v, _a: a };
      if (v.video !== 'avc') r.canhbao = 'Trình duyệt này không ghi được H.264 nên phim dùng ' + v.video.toUpperCase() + '. YouTube nhận, nhưng CapCut hay QuickTime có thể không mở. Muốn chắc, hãy xuất bằng Chrome hoặc Edge bản mới.';
      else if (!a) r.canhbao = 'Trình duyệt này không ghi được âm thanh vào MP4: phim sẽ không có tiếng. Hãy xuất bằng Chrome hoặc Edge trên máy tính.';
      else if (a.audio !== 'aac') r.canhbao = 'Trình duyệt này không có bộ ghi AAC nên tiếng dùng Opus. Chrome phát được, một số phần mềm dựng phim thì không. Cần chắc ăn thì xuất bằng Chrome hoặc Edge trên Windows, Mac.';
      return r;
    }
    var t = recorderType(); if (t) return { ok: true, mode: 'thuc', codec: t, video: /avc1/.test(t) ? 'avc' : /vp9/.test(t) ? 'vp9' : 'vp8', audio: /mp4a/.test(t) ? 'aac' : 'opus', ext: /mp4/.test(t) ? 'mp4' : 'webm', why: typeof VideoEncoder === 'undefined' ? 'Trình duyệt không có WebCodecs.' : 'Không có bộ mã hoá nào nhận khung ' + w + '×' + h + '.', canhbao: 'Trình duyệt này chỉ ghi được bằng cách phát phim từ đầu đến cuối: mất đúng bằng độ dài phim, và phải để tab này mở. Chrome hoặc Edge trên máy tính sẽ nhanh và nét hơn.' };
    return { ok: false, mode: null, codec: null, video: null, audio: null, why: 'Trình duyệt này không cho trang web tạo tệp video. Bạn vẫn xem thử, lưu ảnh và tệp tiếng được; để xuất phim hãy mở trang bằng Chrome hoặc Edge trên máy tính.', canhbao: '' };
  }

  /* ================================================================== a file that grows on the browser's side, not in one array */
  function Sink(type) {
    var parts = [], small = [], n = 0, end = 0, CUT = 4 << 20, self = this;
    function pack() { if (!small.length) return; parts.push({ at: end - n, len: n, b: new Blob(small) }); small = []; n = 0; }
    this.bytes = 0;
    this.write = function (d, at) {
      if (at === end) { small.push(d.slice()); n += d.length; end += d.length; self.bytes = end; if (n >= CUT) pack(); return; }
      if (at > end) { var gap = at - end; while (gap > 0) { var z = new Uint8Array(min(gap, 1 << 20)); small.push(z); n += z.length; end += z.length; gap -= z.length; } return self.write(d, at); }
      // the header is written last, into room kept for it at the front
      pack(); var stop = at + d.length;
      for (var i = 0; i < parts.length && at < stop; i++) { var p = parts[i]; if (p.at + p.len <= at || p.at >= stop) continue; var a = max(at, p.at), b = min(stop, p.at + p.len); p.b = new Blob([p.b.slice(0, a - p.at), d.slice(a - at, b - at), p.b.slice(b - p.at)]); }
      if (stop > end) self.write(d.slice(end - at), end);
    };
    this.blob = function () { pack(); var b = new Blob(parts.map(function (p) { return p.b; }), { type: type }); parts = []; return b; };
    this.drop = function () { parts = []; small = []; };
  }

  /* ================================================================== RGB -> BT.709 studio range, on the graphics card
     Left to themselves browsers disagree (601 or 709, full or limited range) and editors then show the reds and the cork differently.
     One draw packs Y, U and V into an I420 image that is read back in one go. */
  function Yuv(w, h) {
    if (w % 8 || h % 4) throw err('cỡ lẻ'); var c = document.createElement('canvas'); c.width = w / 4; c.height = h * 1.5; var gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false, depth: false, preserveDrawingBuffer: false }); if (!gl) throw err('không có WebGL2');
    function sh(t, x) { var q = gl.createShader(t); gl.shaderSource(q, x); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw err(gl.getShaderInfoLog(q)); gl.attachShader(P, q); }
    var P = gl.createProgram(); sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}');
    sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp int;uniform highp sampler2D t;uniform ivec2 s;out vec4 o;' +
      'vec3 px(int x,int y){return texelFetch(t,ivec2(clamp(x,0,s.x-1),clamp(y,0,s.y-1)),0).rgb;}' +
      'float Y(int x,int y){return dot(px(x,y),vec3(.2126,.7152,.0722))*219./255.+16./255.;}' +
      'float C(int x,int y,bool v){vec3 c=(px(x-1,y)+px(x+1,y)+px(x-1,y+1)+px(x+1,y+1))*.125+(px(x,y)+px(x,y+1))*.25;float l=dot(c,vec3(.2126,.7152,.0722));return (v?(c.r-l)/1.5748:(c.b-l)/1.8556)*224./255.+128./255.;}' +
      'void main(){ivec2 p=ivec2(gl_FragCoord.xy);if(p.y<s.y){int x=p.x*4;o=vec4(Y(x,p.y),Y(x+1,p.y),Y(x+2,p.y),Y(x+3,p.y));return;}int r=p.y-s.y;bool v=r>=s.y/4;if(v)r-=s.y/4;' +
      'int b=p.x*4,k=b/(s.x/2);int x=(b-k*(s.x/2))*2,y=(r*2+k)*2;o=vec4(C(x,y,v),C(x+2,y,v),C(x+4,y,v),C(x+6,y,v));}');
    gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw err(gl.getProgramInfoLog(P)); gl.useProgram(P); gl.uniform2i(gl.getUniformLocation(P, 's'), w, h); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());[gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (f) { gl.texParameteri(gl.TEXTURE_2D, f, gl.NEAREST); }); gl.viewport(0, 0, w / 4, h * 1.5); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    var out = new Uint8Array(w * h * 1.5), SP = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };
    this.frame = function (src, ts, d) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, w / 4, h * 1.5, gl.RGBA, gl.UNSIGNED_BYTE, out); if (gl.isContextLost()) throw err('mất WebGL'); return new VideoFrame(out, { format: 'I420', codedWidth: w, codedHeight: h, timestamp: ts, duration: d, colorSpace: SP }); };
    this.end = function () { var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); c.width = c.height = 1; };
  }

  /* ================================================================== the board during an export */
  function canvasOf(o) { var c = o.canvas || o.board.canvas; if (!c) throw err('Không tìm thấy khung hình của bảng.'); return c; }
  async function borrow(o, w, h) {
    var b = o.board, was = b.stats ? b.stats() : {}, cv = canvasOf(o), lost = { is: false }, off = null, W = was.w || cv.width, H = was.h || cv.height;
    if (b.prepare && o.film) await b.prepare(o.film); if (b.highlight) b.highlight(null); if (b.quality) b.quality('dep'); b.size(w, h);
    if (b.on) off = b.on('lost', function () { lost.is = true; }); cv.addEventListener('webglcontextlost', set); function set() { lost.is = true; }
    return { canvas: cv, lost: lost, back: function () { cv.removeEventListener('webglcontextlost', set); if (typeof off === 'function') off(); try { if (b.quality && was.q) b.quality(was.q); b.size(W, H); if (o.at != null) b.seek(o.at); b.render(); } catch (e) {} } };
  }
  function audioSource(a) {
    if (!a) return null; if (a.read) return function (from, n) { if (from >= a.length) return [new Float32Array(n), new Float32Array(n)]; return a.read(from, n); };
    if (a.sampleRate !== 48000) throw err('Âm thanh phải ở 48 kHz.'); var l = a.getChannelData(0), r = a.numberOfChannels > 1 ? a.getChannelData(1) : l;
    return function (from, n) { var x = new Float32Array(n), y = new Float32Array(n); if (from < l.length) { x.set(l.subarray(from, min(l.length, from + n))); y.set(r.subarray(from, min(r.length, from + n))); } return [x, y]; };
  }

  var busy = false;
  async function run(o) {
    if (busy) throw err('Đang xuất một phim khác.'); busy = true; var lock = null;
    try {
      check(o.signal); var w = round(o.w || 1920), h = round(o.h || 1080), fps = o.fps || 30, dur = o.duration || (o.board.duration && o.board.duration()) || (o.audio && o.audio.length / 48000) || 0; if (!(dur > 0)) throw err('Phim chưa có cảnh nào.');
      say(o, { buoc: 'chuanbi', p: 0 }); var s = await support(w, h, fps); if (!s.ok) throw err(s.why); check(o.signal);
      try { if (root.navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); } catch (e) {}
      if (o.mode === 'thuc' || s.mode === 'thuc') { var t = s.mode === 'thuc' ? s.codec : recorderType(); if (!t) throw err('Trình duyệt này không ghi được khi đang phát.'); return await realtime(o, w, h, fps, dur, t); }
      var not = {}, v = s._v, last = null;
      for (var turn = 0; turn < 3 && v; turn++) {
        if (o.bitrate) v = { conf: Object.assign({}, v.conf, { bitrate: o.bitrate }), video: v.video, key: v.key };
        try { return await encode(o, w, h, fps, dur, v, s._a); } catch (e) { if (e.name === 'AbortError' || !e.encoder) throw e; last = e; not[v.key] = 1; v = await pickVideo(w, h, fps, o.bitrate, not); }   // a hardware encoder that gives up half-way: begin again with the next one
      }
      throw last || err('Bộ mã hoá video bị lỗi.');
    } finally { busy = false; if (lock) try { lock.release(); } catch (e) {} }
  }
  function say(o, q) { if (o.onProgress) try { o.onProgress(Object.assign({ p: 0, khung: 0, tong: 0, con: null, nhanh: null, bytes: 0, an: !!(root.document && document.hidden) }, q)); } catch (e) { console.error(e); } }

  async function encode(o, w, h, fps, dur, v, a) {
    var M = root.Mp4Muxer, N = max(1, round(dur * fps)), pull = audioSource(o.audio), bad = null, sink = new Sink('video/mp4'), pulse = new Pulse(), ve = null, ae = null, B = null, yuv = null; if (!a) pull = null;
    var total = pull ? round(N / fps * 48000) : 0, delay = pull ? a.delay : 0, step = pull && a.audio === 'aac' ? 1024 : 960, vN = 0, aT = 0, prevTs = -1, info = { codec: v.conf.codec, audio: pull ? a.audio : null, delay: delay, w: w, h: h, fps: fps, frames: N, duration: N / fps };
    function fail(e, enc) { if (!bad) { bad = e instanceof Error || e && e.message ? e : err(String(e)); if (enc) { var q = err('Bộ mã hoá video dừng giữa chừng (' + bad.message + ').', bad); q.encoder = true; bad = q; } } }
    try {
      var mux = new M.Muxer({
        target: new M.StreamTarget({ onData: function (d, at) { sink.write(d, at); } }), fastStart: { expectedVideoChunks: N, expectedAudioChunks: pull ? ceil((total + 4800) / step * (step === 960 ? 1.01 : 1)) + 12 : 0 }, firstTimestampBehavior: 'strict',
        video: { codec: v.video, width: w, height: h, frameRate: Number.isInteger(fps) ? fps : undefined }, audio: pull ? { codec: a.audio, numberOfChannels: 2, sampleRate: 48000 } : undefined
      });
      ve = new VideoEncoder({ error: function (e) { fail(e, true); }, output: function (c, m) { try {
        if (c.timestamp <= prevTs) throw err('khung hình bị đảo thứ tự'); prevTs = c.timestamp; var d = new Uint8Array(c.byteLength); c.copyTo(d); if (m && m.decoderConfig) { m = { decoderConfig: Object.assign({}, dconf(m.decoderConfig), { colorSpace: space(m.decoderConfig.colorSpace, info) }) }; }
        mux.addVideoChunkRaw(d, c.type, round(vN * 1e6 / fps), round(1e6 / fps), m); vN++; } catch (e) { fail(e, true); } } });
      ve.configure(v.conf);
      if (pull) { ae = new AudioEncoder({ error: function (e) { fail(err('Bộ mã hoá âm thanh bị lỗi (' + e.message + ').', e)); }, output: function (c, m) { try { var d = new Uint8Array(c.byteLength), n = a.audio === 'aac' ? 1024 : round((c.duration || 20000) * 0.048); c.copyTo(d); if (aT < total + 4800) mux.addAudioChunkRaw(d, 'key', aT / 48000 * 1e6, n / 48000 * 1e6, m); aT += n; } catch (e) { fail(e); } } }); ae.configure(a.conf); }
      B = await borrow(o, w, h); check(o.signal); try { yuv = new Yuv(w, h); } catch (e) { yuv = null; }
      var aPos = 0, t0 = performance.now(), mark = [], shown = 0, BLOCK = 9600;
      var feedTo = function (upto) { while (aPos < upto) { var n = min(BLOCK, total - aPos), p, k; if (n <= 0) break; if (n < 960) n = 960; p = pull(aPos + delay, n); k = new Float32Array(n * 2); k.set(p[0]); k.set(p[1], n); feed(ae, k, n, aPos); aPos += n; if (ae.encodeQueueSize > 60) break; } };
      for (var i = 0; i < N; i++) {
        check(o.signal); if (bad) throw bad; if (B.lost.is) throw err('Card đồ hoạ vừa ngắt kết nối với trang. Hãy đóng bớt tab rồi xuất lại.');
        o.board.seek(i / fps); o.board.render();
        var f = null, ts = round(i * 1e6 / fps), fd = round(1e6 / fps); if (yuv) try { f = yuv.frame(B.canvas, ts, fd); } catch (e) { if (i) throw err('Card đồ hoạ vừa ngắt kết nối với trang. Hãy đóng bớt tab rồi xuất lại.', e); yuv = null; }
        if (!f) try { f = new VideoFrame(B.canvas, { timestamp: ts, duration: fd, alpha: 'discard' }); } catch (e) { throw err('Không đọc được khung hình ' + i + ' của bảng.', e); }
        if (i === 0 && (B.canvas.width !== w || B.canvas.height !== h)) { f.close(); throw err('Bảng không vẽ được ở cỡ ' + w + '×' + h + ' (được ' + B.canvas.width + '×' + B.canvas.height + ').'); }
        try { ve.encode(f, { keyFrame: i % round(fps * 2) === 0 }); } catch (e) { fail(e, true); throw bad; } finally { f.close(); }
        if (pull) feedTo(min(total, round((i / fps + 1) * 48000)));
        // no more than a few raw frames waiting: 8 MB each
        var since = performance.now(), seen = vN; while (ve.encodeQueueSize > 3 && !bad) { check(o.signal); await settle(ve, pulse); if (vN !== seen) { seen = vN; since = performance.now(); } else if (performance.now() - since > 25000) { fail(err('không phản hồi'), true); } }
        await pulse.next();
        var now = performance.now(); mark.push(now); if (mark.length > 90) mark.shift();
        if (now - shown > 120 || i === N - 1) { shown = now; var per = mark.length > 5 ? (mark[mark.length - 1] - mark[0]) / (mark.length - 1) : null, avg = (now - t0) / (i + 1); say(o, { buoc: 'hinh', p: (i + 1) / N * 0.99, khung: i + 1, tong: N, con: per && i > 8 ? (0.5 * per + 0.5 * avg) * (N - i - 1) / 1000 + 0.3 : null, nhanh: 1000 / fps / avg, bytes: sink.bytes }); }
      }
      if (pull) while (aPos < total) { feedTo(total); if (bad) throw bad; check(o.signal); await pulse.next(); }
      say(o, { buoc: 'dong', p: 0.99, khung: N, tong: N, con: 0.5, bytes: sink.bytes });
      try { await limit(ve.flush(), 60000, 'không phản hồi'); } catch (e) { fail(e, true); } if (bad) throw bad; if (ae) await limit(ae.flush(), 20000, 'Bộ mã hoá âm thanh không phản hồi.'); if (bad) throw bad; check(o.signal);
      if (vN !== N) { fail(err('thiếu ' + (N - vN) + ' khung hình'), true); throw bad; }
      mux.finalize(); if (bad) throw bad; var blob = sink.blob(); info.bytes = blob.size; info.seconds = (performance.now() - t0) / 1000; blob.info = info; say(o, { buoc: 'dong', p: 1, khung: N, tong: N, con: 0, nhanh: dur / info.seconds, bytes: blob.size }); return blob;
    } catch (e) { sink.drop(); throw bad && e.name !== 'AbortError' ? bad : e; } finally { pulse.end();[ve, ae].forEach(function (x) { try { if (x && x.state !== 'closed') x.close(); } catch (e) {} }); if (yuv) yuv.end(); if (B) B.back(); }
  }
  function settle(e, pulse) { return new Promise(function (ok) { var done = false, t = setTimeout(go, 200); function go() { if (done) return; done = true; clearTimeout(t); e.removeEventListener('dequeue', go); ok(); } if ('ondequeue' in e) e.addEventListener('dequeue', go); else pulse.next().then(go); }); }
  function dconf(c) { var o = {}; ['codec', 'codedWidth', 'codedHeight', 'description', 'displayAspectWidth', 'displayAspectHeight'].forEach(function (k) { if (c[k] !== undefined) o[k] = c[k]; }); return o; }
  function space(c, info) { c = c || {}; var o = { primaries: c.primaries || 'bt709', transfer: c.transfer || 'bt709', matrix: c.matrix || 'bt709', fullRange: !!c.fullRange }; info.color = o; return o; }

  /* ================================================================== recorded while it plays */
  async function realtime(o, w, h, fps, dur, type) {
    var AC = root.AudioContext || root.webkitAudioContext, ctx = o.audio && AC ? new AC({ sampleRate: 48000 }) : null, pull = ctx ? audioSource(o.audio) : null, pulse = new Pulse(), B = await borrow(o, w, h), chunks = [], rec = null, bytes = 0, bad = null, stream = null;
    try {
      if (ctx && ctx.state !== 'running') await limit(ctx.resume(), 3000, 'Hãy bấm lại nút Xuất: trình duyệt chưa cho phát tiếng.');
      o.board.seek(0); o.board.render(); stream = B.canvas.captureStream(fps); var dest = null; if (ctx) { dest = ctx.createMediaStreamDestination(); dest.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); }); }
      rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: o.bitrate || bits(w, h, fps, 'avc'), audioBitsPerSecond: 192000 }); rec.ondataavailable = function (e) { if (e.data && e.data.size) { chunks.push(e.data); bytes += e.data.size; } }; rec.onerror = function (e) { bad = err('Trình duyệt dừng ghi hình.', e.error); };
      var stopped = new Promise(function (ok) { rec.onstop = ok; }); rec.start(1000);
      var clock = ctx ? function () { return ctx.currentTime; } : function () { return performance.now() / 1000; }, t0 = clock() + 0.15, aPos = 0, total = round(dur * 48000), lastF = -1, shown = 0, drops = 0, hid = false;
      for (;;) {
        check(o.signal); if (bad) throw bad; if (B.lost.is) throw err('Card đồ hoạ vừa ngắt kết nối với trang. Hãy đóng bớt tab rồi xuất lại.');
        var t = clock() - t0; if (t >= dur) break; if (document.hidden) hid = true;
        while (pull && aPos < total && aPos / 48000 < t + 1.5) { var n = min(24000, total - aPos), p = pull(aPos, n), b = ctx.createBuffer(2, n, 48000), s = ctx.createBufferSource(); b.getChannelData(0).set(p[0].subarray(0, n)); b.getChannelData(1).set(p[1].subarray(0, n)); s.buffer = b; s.connect(dest); s.start(max(t0 + aPos / 48000, ctx.currentTime)); aPos += n; }
        var k = max(0, floor(t * fps)); if (k !== lastF) { if (lastF >= 0 && k > lastF + 1) drops += k - lastF - 1; lastF = k; o.board.seek(k / fps); o.board.render(); }
        if (performance.now() - shown > 200) { shown = performance.now(); say(o, { buoc: 'hinh', p: max(0, t / dur) * 0.99, khung: k, tong: round(dur * fps), con: dur - t, nhanh: 1, bytes: bytes }); }
        await (document.hidden ? wait(50) : new Promise(function (ok) { setTimeout(ok, 3); }));
      }
      rec.stop(); await limit(stopped, 15000, 'Trình duyệt không trả tệp phim.'); if (!bytes) throw err('Trình duyệt không ghi được gì từ khung hình.');
      var out = new Blob(chunks, { type: type.split(';')[0] }); out.info = { codec: type, w: w, h: h, fps: fps, duration: dur, dropped: drops, hidden: hid, realtime: true, bytes: out.size }; say(o, { buoc: 'dong', p: 1, con: 0, nhanh: 1, bytes: out.size }); return out;
    } finally { pulse.end(); try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) {} if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); if (ctx) ctx.close().catch(function () {}); B.back(); }
  }

  /* ================================================================== stills and sound alone */
  async function frame(board, t, w, h, q) {
    q = q || {}; w = round(w || 1280); h = round(h || 720); var o = { board: board, canvas: q.canvas, at: q.at }, B = await borrow(o, w, h), c = document.createElement('canvas');
    try { board.seek(t); board.render(); c.width = w; c.height = h; c.getContext('2d', { alpha: false }).drawImage(B.canvas, 0, 0, w, h); } finally { B.back(); }
    return new Promise(function (ok, no) { c.toBlob(function (b) { c.width = c.height = 1; if (b) ok(b); else no(err('Không tạo được ảnh.')); }, q.type || 'image/png', q.q || 0.92); });
  }
  function wav(a) {
    var n = a.length, pull = audioSource(a), H = new DataView(new ArrayBuffer(44)), parts = [H.buffer]; function s(o, t) { for (var i = 0; i < t.length; i++) H.setUint8(o + i, t.charCodeAt(i)); }
    s(0, 'RIFF'); H.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); H.setUint32(16, 16, true); H.setUint16(20, 1, true); H.setUint16(22, 2, true); H.setUint32(24, 48000, true); H.setUint32(28, 192000, true); H.setUint16(32, 4, true); H.setUint16(34, 16, true); s(36, 'data'); H.setUint32(40, n * 4, true);
    var seed = 1; function tri() { seed = Math.imul(seed, 1103515245) + 12345 | 0; var x = (seed >>> 16 & 0x7fff) / 32768; seed = Math.imul(seed, 1103515245) + 12345 | 0; return x - (seed >>> 16 & 0x7fff) / 32768; }
    for (var at = 0; at < n; at += 480000) { var m = min(480000, n - at), p = pull(at, m), d = new Int16Array(m * 2); for (var i = 0; i < m; i++) { d[i * 2] = max(-32768, min(32767, round(p[0][i] * 32767 + tri()))); d[i * 2 + 1] = max(-32768, min(32767, round(p[1][i] * 32767 + tri()))); } parts.push(new Blob([d])); }
    return new Blob(parts, { type: 'audio/wav' });
  }
  G.Export = { support: support, run: run, frame: frame, wav: wav, bitrate: bits, _t: { Sink: Sink, levels: levels, candidates: candidates, reset: function () { known = {}; audioPick = null; }, priming: priming, recorderType: recorderType } };
})(typeof window !== 'undefined' ? window : globalThis);
