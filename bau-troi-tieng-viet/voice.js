/* voice.js -> window.Tieng
 * A Vietnamese voice built from nothing: no recordings, no samples, no speech engine.
 * Klatt-style formant synthesis: LF glottal source -> cascade of vocal-tract resonances
 * (with nasal pole/zero pairs) + a parallel branch for friction noise, sample by sample.
 * Dialect: Northern, six tones, with the spelling contrasts tr/ch, s/x, r/d kept.
 * Works in a browser (window.Tieng) and in Node (module.exports), where render() is pure.
 */
(function (root) {
'use strict';
var SR = 24000, HOP = 48;                      // 2 ms control frames
/* global knobs; values were tuned by nghien-cuu/giong/chinh.py against an offline recogniser */
var NUM = { sang: 0.56, bw: 0.775, xat: 0.95, hoi: 1, muiBw: 100, murO: 0.77, murC: 0.77, vDai: 1.4, cDai: 1.05, oDai: 1.15, chuyen: 1.5, rd: 0.125,
  hutA: 0.62, vot: 1, nhip: 0.62, chan: 1.12, f1: 1.05, f2: 1.08, ton: 0.78, tonC: 1.1, noA: 0.6, rungX: 1, rungV: 0.75, xuong: 0.5, muiV: 0.125, kp: 0.65, ch: 0.79, luot: 0.8, luotF: 380, tatNg: 26, nga: 1, dot: 0 };

/* ---------- 1. Spelling -> phonemes ---------- */
var DAU = { '\u0300': 1, '\u0309': 2, '\u0303': 3, '\u0301': 4, '\u0323': 5 };
var TEN_THANH = ['ngang', 'huyền', 'hỏi', 'ngã', 'sắc', 'nặng'];
var PHU_AM = [['ngh', 'ŋ'], ['ng', 'ŋ'], ['nh', 'ɲ'], ['ch', 'tɕ'], ['tr', 'ʈʂ'], ['th', 'tʰ'], ['ph', 'f'], ['kh', 'x'],
  ['gh', 'ɣ'], ['gi', 'z'], ['qu', 'k'], ['b', 'ɓ'], ['đ', 'ɗ'], ['m', 'm'], ['n', 'n'], ['l', 'l'], ['v', 'v'], ['x', 's'],
  ['s', 'ʂ'], ['d', 'z'], ['r', 'ʐ'], ['g', 'ɣ'], ['h', 'h'], ['t', 't'], ['c', 'k'], ['k', 'k'], ['p', 'p'], ['q', 'k']];
var CUOI = { ng: 'ŋ', nh: 'ɲ', ch: 'c', m: 'm', n: 'n', p: 'p', t: 't', c: 'k', k: 'k' };
// vowel cluster -> [glide, nucleus, off-glide]
var VAN = {
  a: ',aː,', 'ă': ',a,', 'â': ',ə,', e: ',ɛ,', 'ê': ',e,', i: ',i,', y: ',i,', o: ',ɔ,', 'ô': ',o,', 'ơ': ',ɤ,', u: ',u,', 'ư': ',ɯ,',
  ia: ',iə,', 'iê': ',iə,', 'yê': ',iə,', ya: ',iə,', 'ưa': ',ɯə,', 'ươ': ',ɯə,', ua: ',uə,', 'uô': ',uə,', oo: ',ɔː,', 'ôô': ',oː,',
  ai: ',aː,j', ay: ',a,j', 'ây': ',ə,j', oi: ',ɔ,j', 'ôi': ',o,j', 'ơi': ',ɤ,j', ui: ',u,j', 'ưi': ',ɯ,j', 'uôi': ',uə,j', 'ươi': ',ɯə,j',
  ao: ',aː,w', au: ',a,w', 'âu': ',ə,w', eo: ',ɛ,w', 'êu': ',e,w', iu: ',i,w', 'ưu': ',ɯ,w', 'iêu': ',iə,w', 'yêu': ',iə,w', 'ươu': ',ɯə,w',
  oa: 'w,aː,', 'oă': 'w,a,', oe: 'w,ɛ,', 'uâ': 'w,ə,', 'uê': 'w,e,', uy: 'w,i,', 'uơ': 'w,ɤ,', 'uyê': 'w,iə,', uya: 'w,iə,', oai: 'w,aː,j',
  oay: 'w,a,j', 'uây': 'w,ə,j', oao: 'w,aː,w', oau: 'w,a,w', oeo: 'w,ɛ,w', uyu: 'w,i,w', 'uêu': 'w,e,w', 'uă': 'w,a,', 'uau': 'w,a,w'
};
var SO = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

function phanTich(chu) {
  var s = String(chu).toLowerCase().normalize('NFD'), t = 0, r = '';
  for (var i = 0; i < s.length; i++) { if (DAU[s[i]]) t = DAU[s[i]]; else r += s[i]; }
  r = r.normalize('NFC').replace(/[^a-zăâđêôơư]/g, '');
  if (!r) return null;
  var on = 'ʔ', van = r, g = '', q = false;
  for (i = 0; i < PHU_AM.length; i++) if (r.indexOf(PHU_AM[i][0]) === 0) {
    var w = PHU_AM[i][0];
    if (w === 'gi') { // gì, gìn, giếng: the i belongs to the rime
      var sau = r.slice(2);
      if (!sau || /^(n|m|p|t|c|ng|nh|ch|u)$/.test(sau) || sau[0] === 'ê') sau = 'i' + sau;
      van = sau;
    } else van = r.slice(w.length);
    on = PHU_AM[i][1]; q = w === 'qu'; break;
  }
  if (q && !van) { van = 'u'; q = false; }
  var m = /^([aăâeêioôơuưy]+)(ng|nh|ch|m|n|p|t|c|k)?$/.exec(van);
  if (!m) return null;
  var key = m[1], c = m[2] ? CUOI[m[2]] : '', p = VAN[key] || (q ? VAN['u' + key] : 0);   // quyu: the rime is uyu
  if (!p) return null;
  p = p.split(',');
  if (p[2] && c) return null;
  g = q ? 'w' : p[0]; var v = p[1];
  if (!c) c = p[2];
  if (v === 'ɔː' || v === 'oː') { /* oong, ôông: long, no lip closure */ }
  else if ((v === 'ɔ' || v === 'o' || v === 'u') && c === 'ŋ') c = 'ŋm';
  else if ((v === 'ɔ' || v === 'o' || v === 'u') && c === 'k') c = 'kp';
  if (v === 'aː' && (c === 'ɲ' || c === 'c')) v = 'ɛ̆';      // anh, ach
  return { on: on, g: g, v: v, c: c, t: t, chu: String(chu).normalize('NFC') };
}

/* ---------- 2. Phonetic tables (adult male tract; scaled by voice) ---------- */
var NGUYEN_AM = {
  'i': [290, 2280, 3000], 'e': [400, 2080, 2700], 'ɛ': [660, 1820, 2560], 'aː': [820, 1380, 2560], 'a': [770, 1430, 2560],
  'ɤ': [460, 1200, 2520], 'ə': [600, 1260, 2520], 'ɯ': [320, 1380, 2380], 'u': [320, 720, 2350], 'o': [430, 780, 2420],
  'ɔ': [610, 940, 2480], 'ɔː': [610, 940, 2480], 'oː': [430, 780, 2420],
  'A': [470, 1500, 2520], 'Ʌ': [480, 1300, 2500], 'O': [460, 1000, 2450],   // second halves of iə, ɯə, uə
  'ɛ̆': [730, 1640, 2540], 'I': [400, 2120, 2800], 'W': [360, 780, 2380], 'aw': [700, 1080, 2500], 'əw': [540, 960, 2450], 'uw': [370, 740, 2380]
};
var NGAN = { 'a': 1, 'ə': 1, 'ɛ̆': 1 };
// place of articulation: F1 at closure, [F2 locus, slope], [F3 locus, slope], transition ms
var CHO = {
  moi:  { f1: 230, f2: [720, 0.62], f3: [2150, 0.25], ms: 45 },
  rang: { f1: 240, f2: [1780, 0.36], f3: [2720, 0.2], ms: 55 },
  quat: { f1: 250, f2: [1700, 0.34], f3: [1950, 0.25], ms: 65 },
  ngac: { f1: 230, f2: [2350, 0.15], f3: [3050, 0.2], ms: 70 },
  mac:  { f1: 240, f2: null, f3: null, ms: 65 },
  hong: { f1: 0, f2: [0, 1], f3: [0, 1], ms: 10 }
};
function locus(cho, V) {
  var p = CHO[cho];
  if (cho === 'hong') return [V[0], V[1], V[2]];
  if (cho === 'mac') { // velar: follows the vowel, F2 and F3 pinch together
    var f2 = V[1] > 1700 ? 2250 + 0.1 * (V[1] - 2000) : 0.92 * V[1] + 280;
    return [p.f1, f2, Math.max(f2 + 280, V[1] > 1700 ? 2750 : 2150)];
  }
  return [p.f1, p.f2[0] + p.f2[1] * (V[1] - p.f2[0]), p.f3[0] + p.f3[1] * (V[2] - p.f3[0])];
}
/* friction noise: up to three band-pass peaks [Hz, bandwidth, gain] */
var ON_XAT = {
  s:  [[6300, 1700, 1.0], [8600, 2400, 0.9], [4600, 1500, 0.22]],
  sh: [[2750, 600, 0.9], [4100, 1100, 0.7], [5800, 2200, 0.3]],
  ch: [[3500, 800, 0.9], [4900, 1300, 0.9], [6900, 2200, 0.45]],
  f:  [[1500, 1800, 0.25], [4300, 4200, 0.45], [8200, 4500, 0.8]],
  th: [[4800, 2600, 0.7], [7400, 3000, 0.8], [1900, 900, 0.25]],
  p:  [[900, 1400, 1.0], [2200, 2400, 0.4], [4500, 4000, 0.2]],
  t:  [[4300, 2200, 1.0], [6800, 3000, 0.6], [2700, 900, 0.3]]
};
function xatMac(V) { var c = V[1] > 1700 ? 2350 : Math.max(1000, 0.92 * V[1] + 280); return [[c, 330, 1.0], [c * 1.95, 900, 0.32], [c * 3.1, 1800, 0.12]]; }

/* tones: semitones against the speaker's middle, at even steps through the voiced rime */
var THANH = [
  { st: [0.2, 0.3, 0.3, 0.2, 0.1, 0, -0.2, -0.4, -0.6], rd: [1.1, 1.2], d: 1 },
  { st: [-3.4, -4.1, -4.7, -5.2, -5.7, -6.2, -6.6, -7.0, -7.4], rd: [1.5, 1.95], d: 1.02, hoi: 0.055 },
  { st: [-2.2, -3.0, -4.4, -6.0, -7.5, -8.4, -8.2, -6.6, -4.4], rd: [1.2, 1.5], d: 1.06, day: [0.62, 0.45] },
  { st: [-0.6, -0.8, -1.4, -2.6, -4.0, 0.0, 4.2, 6.2, 7.0], rd: [0.95, 0.95], d: 1.04, gay: 0.47 },
  { st: [-0.8, -1.1, -1.2, -0.7, 0.4, 2.0, 3.9, 5.8, 7.2], rd: [1.0, 0.8], d: 0.96 },
  { st: [-2.6, -2.9, -3.3, -3.9, -4.7, -5.7, -6.8, -8.0, -9.0], rd: [1.0, 0.55], d: 0.66, tac: 1 }
];
var THANH_TAC = { // before p t k: short, no full contour
  4: { st: [1.4, 1.8, 2.4, 3.1, 3.9, 4.7, 5.4, 6.0, 6.4], rd: [0.95, 0.8], d: 1 },
  5: { st: [-3.0, -3.3, -3.7, -4.2, -4.8, -5.4, -6.0, -6.6, -7.0], rd: [1.05, 0.8], d: 1 }
};
function chonThanh(S) { return laTac(S.c) && THANH_TAC[S.t] || THANH[S.t]; }
function laTac(c) { return c === 'p' || c === 't' || c === 'k' || c === 'c' || c === 'kp'; }
function noiSuy(a, x) { x = Math.max(0, Math.min(1, x)) * (a.length - 1); var i = Math.min(a.length - 2, x | 0); return a[i] + (a[i + 1] - a[i]) * (x - i); }

var GIONG = {
  dem:  { f0: 172, k: 1.07, hoi: 0.012, rd: 0 },       // default: a warm, low, in-between voice
  nu:   { f0: 208, k: 1.15, hoi: 0.02, rd: 0.05 },
  nam:  { f0: 118, k: 1.0, hoi: 0.012, rd: -0.05 }
};

/* corrections to the tables above, found by nghien-cuu/giong/chinh.py (path -> value) */
var CHINH = {"NA.aː.1": 1546.0, "NA.a.1": 1602.0, "NA.ə.1": 1386.0, "NA.o.0": 395.6, "NA.Ʌ.0": 441.6, "NA.Ʌ.1": 1235.0, "NA.O.0": 423.2, "NA.W.1": 702.0, "NA.aw.1": 1134.0, "DAU.ɓ.ms": 105.6, "DAU.t.ms": 72.0, "DAU.k.a": 1.538, "DAU.tʰ.a": 0.81, "DAU.tɕ.a": 0.7425, "DAU.s.a": 0.325, "DAU.x.ms": 88.0, "DAU.h.a": 0.0595, "CUOI.ɲ.F.1": 1800.0, "XAT.ch.0.0": 4550.0, "NA.i.0": 310.0, "NA.i.1": 2200.0, "NA.ɛ.1": 2002.0, "DAU.l.F.1": 1400.0, "CHO.moi.f2.0": 600.0, "CHO.moi.f2.1": 0.5, "CHO.rang.f2.0": 1660.0, "XAT.sh.0.0": 3410.0, "THANH.1.hoi": 0.03, "DAU.t.vot": 10.0};
/* ---------- 3. Phonemes -> control tracks ---------- */
function Vet(v0, muot) { this.t = [0]; this.v = [v0]; this.m = muot; }
Vet.prototype.den = function (t, v) { // append a point; time never runs backwards
  var n = this.t.length; if (t < this.t[n - 1]) t = this.t[n - 1]; this.t.push(t); this.v.push(v); return this;
};
Vet.prototype.giu = function (t) { return this.den(t, this.v[this.v.length - 1]); };
Vet.prototype.trai = function (n) {
  var o = new Float32Array(n), j = 0, T = this.t, V = this.v, L = T.length;
  for (var i = 0; i < n; i++) {
    var x = i * HOP / SR; while (j < L - 1 && T[j + 1] <= x) j++;
    if (j >= L - 1) { o[i] = V[L - 1]; continue; }
    var u = (x - T[j]) / (T[j + 1] - T[j]); if (this.m) u = u * u * (3 - 2 * u);
    o[i] = V[j] + (V[j + 1] - V[j]) * u;
  }
  return o;
};
function banNhac() {
  return { st: new Vet(0, false), av: new Vet(0, true), rd: new Vet(1.1, true), ah: new Vet(0, true), af: new Vet(0, true),
    f1: new Vet(500, true), f2: new Vet(1450, true), f3: new Vet(2500, true), b1: new Vet(80, true),
    mui: new Vet(0, true), khong: new Vet(1500, true), gay: new Vet(0, true), kin: new Vet(0, true), xat: [], moc: [] };
}
function dat(B, t, F) { B.f1.den(t, F[0]); B.f2.den(t, F[1]); B.f3.den(t, F[2]); }
function giuF(B, t) { B.f1.giu(t); B.f2.giu(t); B.f3.giu(t); }

/* onset specs: place, manner, and times in ms */
var DAU_AM = {
  'ɓ': { c: 'moi', k: 'hut', ms: 88 }, 'ɗ': { c: 'rang', k: 'hut', ms: 82 },
  'p': { c: 'moi', k: 'tac', ms: 60, vot: 12, no: 'p', a: 0.5 }, 't': { c: 'rang', k: 'tac', ms: 60, vot: 14, no: 't', a: 0.55 },
  'k': { c: 'mac', k: 'tac', ms: 60, vot: 24, no: 'mac', a: 0.75 }, 'tʰ': { c: 'rang', k: 'tac', ms: 60, vot: 78, no: 't', a: 0.6, hoi: 0.2 },
  'tɕ': { c: 'ngac', k: 'tac', ms: 60, vot: 48, no: 'ch', a: 0.55, xat: 1 }, 'ʈʂ': { c: 'quat', k: 'tac', ms: 60, vot: 55, no: 'sh', a: 0.6, xat: 1 },
  'f': { c: 'moi', k: 'xat', ms: 105, no: 'f', a: 0.34 }, 's': { c: 'rang', k: 'xat', ms: 120, no: 's', a: 0.5 },
  'ʂ': { c: 'quat', k: 'xat', ms: 120, no: 'sh', a: 0.5 }, 'x': { c: 'mac', k: 'xat', ms: 110, no: 'mac', a: 0.62 },
  'h': { c: 'hong', k: 'hoi', ms: 85, a: 0.17 }, 'ʔ': { c: 'hong', k: 'khong', ms: 14 },
  'v': { c: 'moi', k: 'rung', ms: 75, no: 'f', a: 0.13, av: 0.42 }, 'z': { c: 'rang', k: 'rung', ms: 85, no: 's', a: 0.2, av: 0.34 },
  'ʐ': { c: 'quat', k: 'rung', ms: 80, no: 'sh', a: 0.13, av: 0.42 }, 'ɣ': { c: 'mac', k: 'rung', ms: 75, no: 'mac', a: 0.15, av: 0.45 },
  'l': { c: 'rang', k: 'ben', ms: 75, F: [330, 1250, 2750] },
  'm': { c: 'moi', k: 'mui', ms: 80, F: [260, 1050, 2200], z: 1050 }, 'n': { c: 'rang', k: 'mui', ms: 78, F: [260, 1500, 2550], z: 1700 },
  'ɲ': { c: 'ngac', k: 'mui', ms: 85, F: [260, 2050, 2900], z: 2500 }, 'ŋ': { c: 'mac', k: 'mui', ms: 80, F: [260, 1200, 2350], z: 3200 }
};
var CUOI_AM = {
  m: { c: 'moi', F: [260, 1000, 2200], z: 1000 }, n: { c: 'rang', F: [260, 1550, 2600], z: 1700 },
  'ɲ': { c: 'ngac', F: [260, 2100, 2900], z: 2500 }, 'ŋ': { c: 'mac', F: [260, 1250, 2350], z: 3200 }, 'ŋm': { c: 'moi', F: [250, 800, 2200], z: 1050 },
  p: { c: 'moi' }, t: { c: 'rang' }, c: { c: 'ngac' }, k: { c: 'mac' }, kp: { c: 'moi' }
};

var BANG = { NA: NGUYEN_AM, XAT: ON_XAT, DAU: DAU_AM, CUOI: CUOI_AM, CHO: CHO, THANH: THANH, TAC: THANH_TAC, GIONG: GIONG };
Object.keys(CHINH).forEach(function (k) { var p = k.split('.'), o = BANG, i; for (i = 0; i < p.length - 1; i++) o = o[p[i]]; o[p[i]] = CHINH[k]; });

/* nucleus + coda -> list of vowel targets with shares of the vowel's time */
function mucTieu(S) {
  var v = S.v, c = S.c;
  if (v === 'iə') return [['i', 0.45], ['A', 0.55]];
  if (v === 'ɯə') return [['ɯ', 0.42], ['Ʌ', 0.58]];
  if (v === 'uə') return [['u', 0.45], ['O', 0.55]];
  if (c === 'ŋm' || c === 'kp') {
    var kp = c === 'kp' ? NUM.kp : 0.45;
    return v === 'ɔ' ? [['aw', kp], ['W', 1 - kp]] : v === 'o' ? [['əw', kp + 0.05], ['W', 0.95 - kp]] : [['uw', 0.5], ['u', 0.5]];
  }
  if (c === 'ɲ' || c === 'c') return v === 'ɛ̆' ? [['ɛ̆', NUM.ch], ['I', 1 - NUM.ch]] : v === 'e' ? [['e', 0.6], ['I', 0.4]] : [[v, 1]];
  return [[v, 1]];
}

/* write one syllable into the tracks from time t0; returns its end. ctx: {nhip, cau, dau, cuoi, giua, stLech, not} */
function vietAm(B, S, t0, C) {
  var ms = 0.001, O = DAU_AM[S.on], V0 = NGUYEN_AM[S.g ? 'W' : mucTieu(S)[0][0]], n = C.nhip;
  var vui = mucTieu(S), T = chonThanh(S), tac = laTac(S.c), L = locus(O.c, V0), i;
  if (S.g) L[1] = O.c === 'moi' || O.c === 'hong' || O.c === 'mac' ? Math.min(L[1], 800) : 0.6 * L[1] + 0.4 * 800;
  var nP = 0.55 + 0.45 * n, dO = O.ms * ms * nP * NUM.oDai, tr = t0 + dO, vong = tr;     // tr: release; vong: voicing starts
  // --- onset
  B.gay.giu(t0).den(t0 + 0.012, 0); B.kin.giu(t0); B.ah.giu(t0); if (O.k !== 'mui') B.mui.giu(t0).den(t0 + 0.018, 0);
  if (O.k !== 'xat' && O.k !== 'rung') B.af.giu(t0).den(t0 + 0.004, 0);
  function xatDat(ten, t) { B.xat.push([t, ten === 'mac' ? xatMac(V0) : ON_XAT[ten]]); }
  if (O.k === 'tac') {
    B.av.den(t0 + 0.004, 0); B.kin.den(t0 + 0.005, 0); dat(B, t0 + dO * 0.7, L); giuF(B, tr);
    xatDat(O.no, tr - 0.006);
    vong = tr + O.vot * ms * (0.6 + 0.4 * n) * NUM.vot;
    B.af.den(tr - 0.0015, 0).den(tr, O.a * NUM.noA).den(tr + 0.006, O.a * NUM.noA * (O.xat ? 0.9 : 0.45));
    if (O.xat) B.af.giu(vong - 0.018).den(vong + 0.008, 0); else B.af.den(Math.min(vong, tr + 0.02), 0);
    if (O.hoi) B.ah.den(tr + 0.004, 0).den(tr + 0.018, O.hoi).giu(vong - 0.015).den(vong + 0.03, 0.012);
    else B.ah.den(tr, 0).den(tr + 0.006, 0.05).den(vong + 0.012, 0.0);
    B.av.den(vong - 0.002, 0).den(vong + 0.014, 0.95);
  } else if (O.k === 'hut') { // implosive: voicing swells through the closure
    dat(B, t0 + dO * 0.6, [190, L[1], L[2]]); giuF(B, tr - 0.003);
    B.kin.den(t0 + 0.01, 1).giu(tr - 0.004).den(tr + 0.006, 0);
    B.av.den(t0 + 0.012, 0.2).den(tr - 0.01, NUM.hutA).den(tr + 0.01, 1);
    xatDat(S.on === 'ɓ' ? 'p' : 't', tr - 0.006); B.af.den(tr - 0.002, 0).den(tr, 0.1).den(tr + 0.007, 0);
  } else if (O.k === 'xat') {
    B.av.den(t0 + 0.01, 0); xatDat(O.no, t0); dat(B, t0 + 0.03, L); giuF(B, tr);
    B.af.den(t0, 0).den(t0 + dO * 0.45, O.a).giu(tr - 0.016).den(tr + 0.008, 0);
    B.ah.den(tr - 0.02, 0).den(tr - 0.002, 0.045).den(tr + 0.02, 0); vong = tr + 0.002;
    B.av.den(vong, 0).den(vong + 0.018, 0.95);
  } else if (O.k === 'rung') {
    xatDat(O.no, t0); dat(B, t0 + 0.03, L); giuF(B, tr - 0.008);
    B.av.den(t0 + 0.022, O.av * NUM.rungV).giu(tr - 0.012).den(tr + 0.014, 0.97);
    B.af.den(t0, 0).den(t0 + 0.03, O.a * NUM.rungX).giu(tr - 0.018).den(tr + 0.006, 0);
  } else if (O.k === 'hoi') {
    B.av.den(t0 + 0.01, 0.0); dat(B, t0 + 0.02, V0); giuF(B, tr);
    B.ah.den(t0, 0).den(t0 + 0.03, O.a).giu(tr - 0.015).den(tr + 0.035, 0.01); vong = tr - 0.008;
    B.av.den(vong, 0).den(vong + 0.026, 0.97);
  } else if (O.k === 'mui' || O.k === 'ben') {
    var F = O.F.slice(); if (O.k === 'mui') F[1] = 0.7 * F[1] + 0.3 * L[1]; else F[1] += 0.15 * (V0[1] - 1300);
    dat(B, t0 + 0.022, F); giuF(B, tr - 0.007);
    if (O.k === 'mui') { B.khong.den(t0, O.z); B.mui.giu(t0).den(t0 + 0.014, 1).giu(tr - 0.004).den(tr + 0.03, 0.12).den(tr + 0.06, 0); }
    B.av.den(t0 + 0.024, O.k === 'mui' ? NUM.murO : 0.55).giu(tr - 0.008).den(tr + 0.012, 0.97);
  } else { // bare vowel: soft glottal onset
    dat(B, t0 + 0.004, V0); giuF(B, tr); vong = t0 + 0.004;
    if (C.cau) B.av.den(t0 + 0.01, 0.12);
    B.av.den(vong + 0.004, C.cau ? 0.12 : 0).den(vong + 0.026, 0.97);
  }
  if (O.k === 'mui' || O.k === 'ben' || O.k === 'rung' || O.k === 'hut') { var N = dat; if (O.k !== 'ben') N(B, tr, L); }
  // --- rime durations
  var ngan = NGAN[S.v], dV, dC = 0, q = n * (C.not ? 1 : T.d);
  if (tac) { dV = (ngan ? 105 : vui.length > 1 && S.v.length > 1 && S.v[1] === 'ə' ? 165 : 145) * (0.5 + 0.5 * n); if (C.not) dV *= n; }
  else if (!S.c) dV = 330 * q;
  else if (S.c === 'j' || S.c === 'w') { dV = (ngan ? 95 : 175) * q; dC = (ngan ? 215 : 150) * q; }
  else { dV = (ngan ? 105 : 185) * q; dC = (ngan ? 190 : 135) * q; }
  if (C.cau) { dV *= tac || S.c ? NUM.vDai : 1; dC *= NUM.cDai; }
  if (S.g) dV += 40 * nP;
  dV *= ms; dC *= ms;
  if (tac) dV += Math.max(0, (vong - tr) * 0.5);
  var ve = tr + dV + (tac ? 0 : Math.max(0, vong - tr) * 0.4), t = tr, tMs = CHO[O.c].ms * ms * nP * NUM.chuyen;
  // --- vowel targets
  if (S.g) { dat(B, tr + 0.02, V0); giuF(B, tr + 0.045 * nP); t = tr + 0.045 * nP; tMs = 0.075 * nP; }
  var Ac = CUOI_AM[S.c], dai = ve - t;
  var xuong = Ac ? Math.min(0.062 * (0.6 + 0.4 * n) * NUM.xuong, dai * 0.42) : 0, song = dai - xuong, luc = t;
  for (i = 0; i < vui.length; i++) {
    var P = NGUYEN_AM[vui[i][0]], het = luc + song * vui[i][1];
    var toi = i === 0 ? luc + Math.min(tMs, song * vui[i][1] * 0.6) : luc + Math.min(0.09, song * vui[i][1] * 0.7);
    dat(B, toi, P); if (het > toi) giuF(B, vui.length > 1 && i === 0 ? Math.max(toi, het - 0.02) : het); luc = het;
  }
  var Vc = NGUYEN_AM[vui[vui.length - 1][0]], tEnd = ve + dC;
  // --- coda
  if (Ac) {
    var Lc = locus(Ac.c, Vc);
    if (tac) {
      dat(B, ve, [Math.max(Lc[0], 0.55 * Vc[0]), Lc[1], Lc[2]]);
    } else {
      B.khong.den(ve - xuong, Ac.z); B.mui.den(ve - xuong - 0.03, 0).den(ve - 0.006, NUM.muiV).den(ve + 0.012, 1);
      dat(B, ve, Lc); dat(B, ve + 0.03, Ac.F); giuF(B, tEnd);
      B.mui.giu(tEnd);
    }
  } else if (S.c) {
    var G = S.c === 'j' ? [340, 2150, 2850] : [NUM.luotF, 800, 2400];
    if (S.c === 'j' && Vc[1] < 1000) G = [340, 2050, 2700];
    dat(B, ve + dC * 0.62, G); giuF(B, tEnd);
  } else giuF(B, tEnd);
  // --- tone: pitch, voice quality, amplitude
  var a = O.k === 'mui' || O.k === 'ben' || O.k === 'rung' || O.k === 'hut' ? tr - dO * 0.35 : vong, b = tEnd, len = b - a, N2 = 16;
  var bien = C.cau ? (C.cuoi ? NUM.tonC : NUM.ton) : 1, truoc = C.stCuoi, H = C.stLech || 0;
  function cao(x) {
    if (C.not) return noiSuy(C.not, x);
    var s = noiSuy(T.st, x);
    if (C.cau && S.t === 2 && x > 0.62) s = s + (noiSuy(T.st, 0.66) - s) * 0.55;   // the rise of hỏi is weak in running speech
    s = s * bien + H; if (truoc != null) s += (truoc - s) * 0.32 * Math.max(0, 1 - x * 3);
    return s;
  }
  B.st.den(t0, C.stCuoi != null ? C.stCuoi : cao(0)); B.st.den(a, cao(0));
  for (i = 1; i <= N2; i++) B.st.den(a + len * i / N2, cao(i / N2));
  C.stCuoi = cao(1);
  var hat = !!C.not, rd0 = T.rd[0], rd1 = T.rd[1]; if (hat) { rd0 = 1.1 + (rd0 - 1.1) * 0.6; rd1 = 1.15 + (rd1 - 1.15) * 0.45; }
  B.rd.den(a, rd0).den(a + len * 0.75, rd1);
  if (T.hoi) B.ah.giu(a + 0.04).den(a + len * 0.4, T.hoi).giu(b - 0.05).den(b, 0);
  var dinh = 1; // vowel level then ending
  if (T.gay && !tac) {
    var g0 = a + len * T.gay, w1 = Math.min(0.05, len * 0.13), sau = hat ? 0.55 : 0.1;
    B.av.giu(g0 - w1 * 1.3).den(g0 - w1 * 0.35, sau).giu(g0 + w1 * 0.45).den(g0 + w1 * 1.7, dinh);
    if (!hat) { B.gay.den(g0 - w1 * 1.5, 0).den(g0 - w1 * 0.7, 1).giu(g0 + w1 * 0.5).den(g0 + w1 * 1.4, 0); B.rd.v[B.rd.v.length - 1] = 0.9; }
  }
  if (T.day && !hat) B.gay.den(a + len * (T.day[0] - 0.14), 0).den(a + len * T.day[0], T.day[1]).den(a + len * (T.day[0] + 0.2), 0);
  if (tac) {
    B.av.giu(ve - NUM.tatNg * 0.001 + 0.004).den(ve + 0.004, 0); tEnd = ve + 0.004;
    B.kin.giu(tEnd); if (!C.cuoi) tEnd += 0.052 * nP; B.av.giu(tEnd);
  } else if (T.tac && !hat) {
    B.gay.den(a + len * 0.52, 0).den(a + len * 0.78, 1).giu(b);
    B.av.giu(a + len * 0.55).den(a + len * 0.86, 0.42).den(b, 0); tEnd = b; if (!C.cuoi) tEnd += 0.03 * nP; B.av.giu(tEnd);
  } else {
    var mCuoi = Ac ? NUM.murC : S.c ? NUM.luot : 0.92;
    if (Ac) B.av.giu(ve - 0.012).den(ve + 0.02, mCuoi); else B.av.giu(a + len * 0.45).den(b - (C.cuoi ? 0.09 : 0.03), mCuoi);
    if (C.cuoi) B.av.giu(b - 0.085).den(b, 0); else B.av.den(b, mCuoi * 0.8);
  }
  B.moc.push({ t0: t0, tr: tr, a: a, ve: ve, b: b, het: tEnd });
  return tEnd;
}

/* ---------- 4. Glottal source: LF model tables indexed by Rd ---------- */
var LF = null, LFN = 1024, RD0 = 0.4, RDB = 0.1, RDN = 24;
function lapLF() {
  LF = [];
  for (var r = 0; r < RDN; r++) {
    var Rd = RD0 + RDB * r, Ra = (-1 + 4.8 * Rd) / 100, Rk = (22.4 + 11.8 * Rd) / 100;
    var Rg = 1 / (4 * ((0.11 * Rd / (0.5 + 1.2 * Rk)) - Ra) / Rk), Tp = 1 / (2 * Rg), Te = Tp * (1 + Rk), Ta = Math.max(Ra, 0.004);
    if (Te > 0.94) { Te = 0.94; Tp = Te / (1 + Rk); }
    var e = 1 / Ta, k, w = Math.PI / Tp;
    for (k = 0; k < 40; k++) e = (1 - Math.exp(-e * (1 - Te))) / Ta;
    var ret = -(1 / (e * Ta)) * ((1 - Math.exp(-e * (1 - Te))) / e - (1 - Te) * Math.exp(-e * (1 - Te)));
    var lo = -60, hi = 120, al = 0;
    for (k = 0; k < 60; k++) { // zero net flow
      al = (lo + hi) / 2; var E0 = -1 / (Math.exp(al * Te) * Math.sin(w * Te));
      var I = E0 * (Math.exp(al * Te) * (al * Math.sin(w * Te) - w * Math.cos(w * Te)) + w) / (al * al + w * w);
      if (I + ret > 0) lo = al; else hi = al;
    }
    var o = new Float32Array(LFN + 1), en = 0; E0 = -1 / (Math.exp(al * Te) * Math.sin(w * Te));
    for (k = 0; k <= LFN; k++) {
      var x = k / LFN;
      o[k] = x < Te ? E0 * Math.exp(al * x) * Math.sin(w * x) : -(Math.exp(-e * (x - Te)) - Math.exp(-e * (1 - Te))) / (e * Ta);
    }
    LF.push({ w: o, te: Te, tp: Tp });
  }
}

/* ---------- 5. Tracks -> samples ---------- */
function tongHop(B, dai, G, hat) {
  if (!LF) lapLF();
  var n = Math.ceil(dai * SR), nf = Math.ceil(n / HOP) + 2, out = new Float32Array(n), k = G.k, i, j;
  var st = B.st.trai(nf), av = B.av.trai(nf), rd = B.rd.trai(nf), ah = B.ah.trai(nf), af = B.af.trai(nf), f1 = B.f1.trai(nf), f2 = B.f2.trai(nf),
    f3 = B.f3.trai(nf), mu = B.mui.trai(nf), kh = B.khong.trai(nf), ga = B.gay.trai(nf), ki = B.kin.trai(nf);
  var pi = Math.PI, seed = 20250101, NR = 9;
  function ran() { seed = (seed * 1664525 + 1013904223) | 0; return seed / 2147483648; }
  // cascade resonators: F1..F8 + nasal pole; coefficients ramp linearly inside a frame
  var A = new Float64Array(NR), Bb = new Float64Array(NR), Cc = new Float64Array(NR), y1 = new Float64Array(NR), y2 = new Float64Array(NR);
  var dA = new Float64Array(NR), dB = new Float64Array(NR), dC = new Float64Array(NR), F = new Float64Array(NR), W = new Float64Array(NR);
  var za = 1, zb = 0, zc = 0, x1 = 0, x2 = 0, qa = 1, qb = 0, qc = 0, u1 = 0, u2 = 0, pa = 1, pb = 0, pc = 0, p1 = 0, p2 = 0;
  var fb = [0, 0, 0].map(function () { return { b: 0, c: 0, a1: 0, a2: 0, x1: 0, x2: 0, y1: 0, y2: 0, z1: 0, z2: 0 }; }), xi = 0;
  var pha = 1, buoc = 0.007, bien = 0, tab = LF[7].w, te = 0.6, dem = 0, pav = 0, pah = 0, paf = 0, lp = 0, hp = 0, hpx = 0, chop = 0, kinY = 0, tr1 = 0;
  var fix = [[3500, 190], [4450, 260], [5500, 380], [6600, 550], [7900, 800]];
  for (var f = 0; f < nf - 1; f++) {
    var s0 = f * HOP; if (s0 >= n) break; var s1 = Math.min(n, s0 + HOP);
    var m = mu[f], lip = 1;
    F[0] = f1[f] * k * NUM.f1; F[1] = f2[f] * k * NUM.f2; F[2] = f3[f] * k; W[0] = 65 + 0.03 * f1[f] + 70 * m + 40 * ah[f] / 0.2; W[1] = 75 + 0.018 * f2[f] + 90 * m; W[2] = 120 + 0.02 * f3[f] + 110 * m;
    for (i = 0; i < 5; i++) { F[3 + i] = fix[i][0] * k; W[3 + i] = fix[i][1] * (1 + m); }
    if (F[2] > F[3] - 250) F[2] = F[3] - 250; if (F[1] > F[2] - 180) F[1] = F[2] - 180;
    F[8] = 275; W[8] = 100;
    for (i = 0; i < NR; i++) {
      var r = Math.exp(-pi * W[i] * NUM.bw / SR), c = -r * r, b = 2 * r * Math.cos(2 * pi * F[i] / SR), a = 1 - b - c;
      if (f === 0) { A[i] = a; Bb[i] = b; Cc[i] = c; dA[i] = dB[i] = dC[i] = 0; } else { dA[i] = (a - A[i]) / HOP; dB[i] = (b - Bb[i]) / HOP; dC[i] = (c - Cc[i]) / HOP; }
    }
    // nasal zero sits on the nasal pole (cancels) and moves up when the velum opens
    var zf = 275 + 215 * m, zw = 100 + 10 * m; r = Math.exp(-pi * zw / SR); zc = -r * r; zb = 2 * r * Math.cos(2 * pi * zf / SR); za = 1 / (1 - zb - zc); zb *= -za; zc *= -za;
    // side-cavity zero at the place of the nasal, with a wide pole at the same spot
    r = Math.exp(-pi * (420 - (420 - NUM.muiBw) * m) / SR); qc = -r * r; qb = 2 * r * Math.cos(2 * pi * kh[f] * k / SR); qa = 1 / (1 - qb - qc); qb *= -qa; qc *= -qa;
    r = Math.exp(-pi * 420 / SR); pc = -r * r; pb = 2 * r * Math.cos(2 * pi * kh[f] * k / SR); pa = 1 - pb - pc;
    while (xi < B.xat.length && B.xat[xi][0] <= s1 / SR) {
      var X = B.xat[xi++][1];
      for (i = 0; i < 3; i++) { var w0 = 2 * pi * Math.min(X[i][0] * (0.4 + 0.6 * k), 10800) / SR, al = Math.sin(w0) * Math.min(1.6, X[i][1] / X[i][0] / 1.1), d = 1 + al; fb[i].b = al / d * X[i][2]; fb[i].c = al / d; fb[i].a1 = 2 * Math.cos(w0) / d; fb[i].a2 = -(1 - al) / d; }
    }
    var v0 = av[f], v1 = av[f + 1], h0 = ah[f] + G.hoi * v0, h1 = ah[f + 1] + G.hoi * v1, q0 = af[f], q1 = af[f + 1], kk = ki[f], g = ga[f];
    for (var s = s0; s < s1; s++) {
      var u = (s - s0) / HOP, vv = v0 + (v1 - v0) * u;
      pha += buoc;
      if (pha >= 1) { // new glottal cycle
        pha -= 1; if (pha >= 1) pha = 0; dem++;
        var run = hat && !g ? Math.sin(2 * pi * 5.1 * s / SR) * 0.22 : 0;
        var hz = G.f0 * Math.pow(2, (st[f] + (st[f + 1] - st[f]) * u + run) / 12) * (1 + 0.006 * ran() + 0.007 * Math.sin(s / SR * 11.3) + 0.005 * Math.sin(s / SR * 29.1 + 1));
        if (g > 0.02) hz *= (1 - 0.42 * g) * (1 + g * (0.16 * (dem & 1 ? 1 : -1) + 0.1 * ran()));   // creak: slow, irregular, paired pulses
        if (hz < 38) hz = 38; buoc = hz / SR;
        var R = rd[f] + G.rd + NUM.rd; R = R + (0.55 - R) * g; var ri = Math.max(0, Math.min(RDN - 1, Math.round((R - RD0) / RDB)));
        tab = LF[ri].w; te = LF[ri].te; bien = 1 + 0.035 * ran() + (g > 0.02 ? g * (dem & 1 ? 0.12 : -0.35) : 0);
      }
      var tx = pha * LFN, ti = tx | 0, src = (tab[ti] + (tab[ti + 1] - tab[ti]) * (tx - ti)) * vv * bien;
      var no = ran(), mo = pha < te ? 1 : 0.35, x = src * 0.9 + no * NUM.hoi * (h0 + (h1 - h0) * u) * (vv > 0.05 ? mo : 1);
      if (kk > 0.001) { kinY += 0.055 * (x - kinY); x = x + (kinY * 1.6 - x) * kk; } else kinY = x;
      // antiresonators, then the cascade
      var y = za * x + zb * x1 + zc * x2; x2 = x1; x1 = x;
      x = qa * y + qb * u1 + qc * u2; u2 = u1; u1 = y;
      y = pa * x + pb * p1 + pc * p2; p2 = p1; p1 = y;
      for (i = NR - 1; i >= 0; i--) {
        A[i] += dA[i]; Bb[i] += dB[i]; Cc[i] += dC[i];
        x = A[i] * y + Bb[i] * y1[i] + Cc[i] * y2[i]; y2[i] = y1[i]; y1[i] = x; y = x;
      }
      x = y; y = y + NUM.sang * (y - tr1); tr1 = x;
      var fr = (q0 + (q1 - q0) * u) * NUM.xat;
      if (fr > 0.0005 || chop > 0) {
        chop = fr > 0.0005 ? 200 : chop - 1;
        var nz = ran() * fr * (vv > 0.2 ? 0.45 + 0.9 * (pha < te ? pha / te : 0) : 1), z = 0;
        for (i = 0; i < 3; i++) { var D = fb[i], o2 = D.b * (nz - D.x2) + D.a1 * D.y1 + D.a2 * D.y2; D.x2 = D.x1; D.x1 = nz; var o3 = D.c * (o2 - D.y2) + D.a1 * D.z1 + D.a2 * D.z2; D.y2 = D.y1; D.y1 = o2; D.z2 = D.z1; D.z1 = o3; z += o3; }
        y += z * 1.5;
      }
      hp = y - hpx + 0.992 * hp; hpx = y; out[s] = hp;
    }
  }
  return out;
}

/* gentle loudness normalisation: RMS over the louder half, then a soft knee, never above 0.94 */
function canBang(x, muc) {
  var w = 480, e = [], i, s, j;
  for (i = 0; i + w <= x.length; i += w) { s = 0; for (j = 0; j < w; j++) s += x[i + j] * x[i + j]; e.push(s / w); }
  var mx = Math.max.apply(null, e), t = 0, c = 0; for (i = 0; i < e.length; i++) if (e[i] > mx * 0.05) { t += e[i]; c++; }
  var g = muc / Math.sqrt(t / Math.max(1, c) + 1e-12), n = x.length;
  for (i = 0; i < n; i++) { var v = x[i] * g, a = Math.abs(v); if (a > 0.6) v = (v < 0 ? -1 : 1) * (0.6 + 0.34 * Math.tanh((a - 0.6) / 0.34)); x[i] = v; }
  var vao = Math.min(96, n), ra = Math.min(360, n); for (i = 0; i < vao; i++) x[i] *= i / vao; for (i = 0; i < ra; i++) x[n - 1 - i] *= i / ra;
  return x;
}

/* ---------- 6. Pure rendering ---------- */
function thanhSo(t) { return typeof t === 'string' ? Math.max(0, TEN_THANH.indexOf(t)) : t; }
/* ds: list of phoneme objects. Returns {x: Float32Array, sr, moc:[times]} */
function renderCau(ds, o) {
  o = o || {}; var G = Object.assign({}, GIONG[o.giong] || GIONG.dem); if (o.f0) G.f0 = o.f0;
  var B = banNhac(), nhieu = ds.length > 1, t = 0.012, nh = 1 / (o.nhanh || 1), C = { cau: nhieu, stCuoi: null }, i, N = ds.length;
  var nhac = o.hat ? giaiDieu(ds, o.viTri || 0) : null;
  for (i = 0; i < N; i++) {
    var cuoi = i === N - 1; C.cuoi = cuoi;
    C.nhip = (o.dur ? o.dur / 0.42 : nhieu ? (cuoi ? NUM.nhip * 1.4 : i % 2 ? NUM.nhip * NUM.chan : NUM.nhip) : 1) * nh;
    C.stLech = nhieu ? 0.8 - 2.0 * i / N : 0; C.not = null;
    if (nhac) { C.nhip = nhac[i].d * nh; C.not = nhac[i].st; }
    t = vietAm(B, ds[i], t, C);
  }
  var x = canBang(tongHop(B, t + 0.03, G, !!o.hat), o.muc || 0.16);
  return { x: x, sr: SR, moc: B.moc };
}
function render(p, tone, o) {
  if (typeof p === 'string') p = phanTich(p); if (!p) return new Float32Array(0);
  if (tone != null) p = Object.assign({}, p, { t: thanhSo(tone) });
  return renderCau([p], o).x;
}

/* ---------- 7. Singing: tones pick notes of a five-note scale ---------- */
var THANG = [-12, -10, -7, -5, -3, 0, 2, 5, 7, 9, 12];       // do re fa sol la, "xuân" colouring, 0 = middle
function giaiDieu(ds, vt) {
  var kq = [], N = ds.length, cu = 5;
  for (var i = 0; i < N; i++) {
    var S = ds[i], chan = i % 2 === 1, cuoi = i === N - 1, vong = ((vt + i * 3 + N) % 4), n;
    if (S.t === 0) n = [5, 6, 5, 7][vong]; else if (S.t === 1) n = [3, 2, 3, 4][vong]; else if (S.t === 2) n = 3; else if (S.t === 3) n = 6; else if (S.t === 4) n = [8, 7, 8, 9][vong]; else n = [2, 1, 2, 3][vong];
    if (cuoi && S.t === 0) n = 5; if (cuoi && S.t === 1) n = 3;
    if (n === cu && !cuoi && S.t < 2) n += n > 4 ? 1 : -1;
    var h = THANG[n], st;
    if (S.t === 2) st = [h, h - 0.5, h - 2, h - 2, h - 1.8, h, h + 2, h + 2, h + 2];
    else if (S.t === 3) st = [h, h, h - 1, h - 2, h, THANG[n + 2], THANG[n + 2], THANG[n + 2], THANG[n + 2]];
    else if (S.t === 4) st = [THANG[n - 1], THANG[n - 1] + 0.7, h, h, h, h, h, h, h];
    else if (S.t === 5) st = [h + 2, h + 1, h, h, h, h - 0.2, h - 0.6, h - 1.2, h - 2];
    else if (S.t === 1) st = [h + 1.6, h + 0.5, h, h, h, h, h, h - 0.1, h - 0.2];
    else st = [h - 0.4, h, h, h, h, h, h, h, h];
    kq.push({ st: st, d: cuoi ? 2.1 : chan ? 1.45 : 0.95, not: h }); cu = n;
  }
  return kq;
}

/* ---------- 8. Browser playback ---------- */
var ac = null, cong = null, dem = new Map(), dang = [], phien = 0;
function mo() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return ac; }
  var K = root.AudioContext || root.webkitAudioContext; if (!K) return null;
  ac = new K(); cong = noiDay(ac);
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function noiDay(ac) { // voice bus: a little warmth, a small room, a gentle limiter; returns its input
  var cong = ac.createGain(), ra = ac.createGain(); cong.gain.value = 0.9; ra.gain.value = 1.1;   // output level, measured in do-loa.html: peaks stay under 0.85
  var nen = ac.createDynamicsCompressor(); nen.threshold.value = -10; nen.ratio.value = 4; nen.attack.value = 0.004; nen.release.value = 0.2;
  var am = ac.createBiquadFilter(); am.type = 'highshelf'; am.frequency.value = 5200; am.gain.value = -2.5;
  var phong = ac.createConvolver(), uot = ac.createGain(), n = Math.round(ac.sampleRate * 1.5), ir = ac.createBuffer(2, n, ac.sampleRate);
  for (var c = 0; c < 2; c++) { // a small stone room: a few early echoes and a soft dark tail
    var d = ir.getChannelData(c), lp = 0, sd = 77 + c * 991;
    for (var i = 0; i < n; i++) {
      sd = (sd * 1664525 + 1013904223) | 0; var t = i / ac.sampleRate, z = sd / 2147483648;
      lp += (0.42 - 0.24 * Math.min(1, t)) * (z - lp); d[i] = lp * Math.exp(-t * 5.2) * Math.min(1, t / 0.018) * 0.9;
    }
    [[0.011, 0.5], [0.019, -0.36], [0.029, 0.3], [0.041, -0.22]].forEach(function (e, j) { d[Math.round((e[0] + c * 0.0017 * (j + 1)) * ac.sampleRate)] += e[1]; });
  }
  phong.buffer = ir; uot.gain.value = 0.42;
  cong.connect(am); am.connect(nen); cong.connect(phong); phong.connect(uot); uot.connect(nen); nen.connect(ra); ra.connect(ac.destination);
  return cong;
}
function chuCua(i) { return typeof i === 'number' ? (root.AM && root.AM.s[i] ? root.AM.s[i][0] : null) : i; }
function nho(khoa, f) {
  var b = dem.get(khoa); if (b) { dem.delete(khoa); dem.set(khoa, b); return b; }
  var r = f(); b = ac.createBuffer(1, Math.max(1, r.x.length), SR); b.getChannelData(0).set(r.x); b.moc = r.moc;
  dem.set(khoa, b); if (dem.size > 96) dem.delete(dem.keys().next().value); return b;
}
function phat(b, when, gain) {
  var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = gain == null ? 1 : gain; s.connect(g); g.connect(cong);
  var luc = Math.max(when || 0, ac.currentTime + 0.01); s.start(luc); var it = { s: s, g: g }; dang.push(it);
  s.onended = function () { var k = dang.indexOf(it); if (k >= 0) dang.splice(k, 1); g.disconnect(); }; return luc;
}
function noi(i, o) {
  o = o || {}; var c = chuCua(i), S = c && phanTich(c); if (!S || !mo()) return { end: 0 };
  var khoa = [S.on, S.g, S.v, S.c, S.t, o.giong || '', o.dur || '', o.f0 || ''].join('|');
  var b = nho(khoa, function () { return renderCau([S], o); }), luc = phat(b, o.when, o.gain);
  return { start: luc, end: luc + b.duration };
}
function tach(v) { // text or index list -> phrases of [{S, i, k}]
  var cau = [[]], k = 0;
  function them(S, i) { cau[cau.length - 1].push({ S: S, i: i, k: k }); }
  if (typeof v === 'number') v = [v];
  if (Array.isArray(v)) v.forEach(function (i) { var c = chuCua(i), S = c && phanTich(c); if (S) them(S, i); k++; });
  else String(v).normalize('NFC').replace(/\d/g, function (d) { return ' ' + SO[+d] + ' '; }).split(/([,.;:!?…\n]+)|[\s\-–—"'“”()]+/).forEach(function (w) {
    if (!w) return; if (/^[,.;:!?…\n]+$/.test(w)) { if (cau[cau.length - 1].length) { cau[cau.length - 1].nghi = /[,]/.test(w) ? 0.16 : 0.34; cau.push([]); } return; }
    var S = phanTich(w), i = root.AM && root.AM.tim ? root.AM.tim(w) : -1; if (S) them(S, i); k++;
  });
  var ra = []; cau.forEach(function (c) { while (c.length > 9) { var d = c.splice(0, c.length > 13 ? 8 : Math.ceil(c.length / 2)); d.nghi = 0.05; ra.push(d); } if (c.length) ra.push(c); });
  return ra;
}
function cau(v, o) {
  o = o || {}; if (!mo()) return Promise.resolve(); var ds = tach(v), ph = phien, luc = o.when || ac.currentTime + 0.06, j = 0, hen = [];
  return new Promise(function (xong) {
    function tiep() {
      if (ph !== phien) return xong();
      if (j >= ds.length) { var con = luc - ac.currentTime; return con > 0.03 ? setTimeout(tiep, Math.min(con * 1000, 120)) : xong(); }
      if (luc - ac.currentTime > 0.6) return setTimeout(tiep, 120);     // render only just ahead of the voice
      var c = ds[j], khoa = 'c|' + c.map(function (a) { return [a.S.on, a.S.g, a.S.v, a.S.c, a.S.t].join(''); }).join(' ') + [o.giong || '', o.nhanh || 1, o.hat ? 'h' + j % 4 : ''].join('|');
      var b = nho(khoa, function () { return renderCau(c.map(function (a) { return a.S; }), { giong: o.giong, nhanh: o.nhanh, hat: o.hat, viTri: j }); });
      var L = phat(b, luc, o.gain);
      if (o.onAm) c.forEach(function (a, q) { setTimeout(function () { if (ph === phien) o.onAm(a.k, a.i); }, Math.max(0, (L + b.moc[q].tr - ac.currentTime) * 1000)); });
      luc = L + b.duration + (c.nghi || 0) / (o.nhanh || 1); j++; tiep();
    }
    tiep();
  });
}
function tat() { phien++; dang.slice().forEach(function (d) { try { d.g.gain.setTargetAtTime(0, ac.currentTime, 0.015); d.s.stop(ac.currentTime + 0.08); } catch (e) {} }); }
/* pitch contour for drawing: n values in semitones (0 = middle of the voice); NaN inside the break of ngã */
function caoDo(i, n) {
  var c = chuCua(i), S = c && phanTich(c); n = n || 24; if (!S) return []; var T = chonThanh(S), r = [];
  for (var j = 0; j < n; j++) { var x = j / (n - 1); r.push(T.gay && Math.abs(x - T.gay) < 0.05 ? NaN : +noiSuy(T.st, x).toFixed(2)); }
  return r;
}

var Tieng = { NUM: NUM, bang: BANG, noi: noi, cau: cau, tat: tat, caoDo: caoDo, mo: mo, noiDay: noiDay, render: render, renderCau: renderCau, phanTich: phanTich, tach: tach, SR: SR, GIONG: GIONG,
  giaiDieu: function (v) { var d = []; tach(v).forEach(function (c, j) { giaiDieu(c.map(function (a) { return a.S; }), j).forEach(function (m) { d.push(m.not); }); }); return d; } };
if (typeof module !== 'undefined' && module.exports) module.exports = Tieng;
root.Tieng = Tieng;
})(typeof window !== 'undefined' ? window : globalThis);
