// The four pictures for close observation. 768x512 or 512x768, rendered 2.4 times bigger. diem = where every detail ended up, in percent.
const K = require('./kit'), { C, setSeed, R, f1, range, mix, dim, lit, lerp, poly, open, box, round, oval, curve, path, rect, line, circ, ell, clip, g, nib, S, hat, shade, dots, strokes, rows, cols, cam, serif, scrawl, bars, wrap } = K;
const D = require('./do'), { at } = D, A = {};

// ---------------- 1. the teacher's desk, from above and a little in front
setSeed(211);
A['v-banviet'] = wrap(768, 512, (() => {
  let s = rect(-5, -5, 780, 90, '#7DA294') + hat(box(-5, -5, 780, 90), 1) + S(poly([-5, 74], [773, 74], [773, 520], [-5, 520]), '#B17F52', { w: 3, rim: 0 }) + strokes(0, 90, 720, 400, 90, '#7A5030', { len: 130, t: 1.5, o: .4 }) + line('M-5 210H773M-5 352H773', '#7A5030', 2, 'opacity=".6"') + path('M250 74H560L330 520H-5V300Z', '#FFE9B0', 'opacity=".22"');
  // tray, lined with a cloth: four cups, two bare rings (front row right side), all six pressed into the cloth
  // wet ring where something round stood
  s += ell(78, 240, 40, 30, '#7A4A2A', 'opacity=".35"') + line(oval(78, 240, 40, 30), '#6B3F22', 7, 'opacity=".85"') + line('M42 228Q50 212 72 210M98 266Q112 260 116 248', '#F6EBD0', 3.4) + ell(118, 280, 7, 4, '#6B3F22', 'opacity=".6"') + ell(38, 286, 5, 3, '#6B3F22', 'opacity=".6"');
  s += g('translate(78 150) scale(.84)', D.khay());
  // violet ink, open, dip pen beside it
  s += at(376, 226, 1.12, D.lomuc('#6A3FA0', .7, 1)) + circ(330, 236, 4, '#6A3FA0') + at(384, 262, .66, D.but('#8C4A36'), -3) + circ(343, 270, 3.4, '#6A3FA0');
  // exercise books
  s += g('translate(136 -4) scale(.86)', (() => { let s = '';
  s += path(poly([360, 268], [560, 250], [580, 390], [372, 410]), C.ink, 'opacity=".22" transform="translate(9 11)"') + [3, 2, 1].map(i => g(`translate(${i * 2.6} ${i * 5})`, S(poly([360, 262], [556, 246], [574, 380], [370, 398]), ['', '#D98A6A', '#8FB0C0', '#E3C46C'][i], { w: 2 }))).join('');
  { const a = [360, 260], b = [556, 244], c = [574, 378], d = [370, 396], m = lerp(a, b, .5), n = lerp(d, c, .5); s += S(poly(a, b, c, d), '#FBF7EA', { w: 2.6 }) + rows(a, b, c, d, 17, '#8FA9D0', 1.1) + cols(a, b, c, d, 25, '#8FA9D0', 1.1) + cols(lerp(a, b, .06), lerp(a, b, .94), lerp(d, c, .94), lerp(d, c, .06), 2, 'none') + line(open(m, n), C.ink, 2.4) + line(open(lerp(a, b, .08), lerp(d, c, .08)), '#C1564A', 1.6) + g('rotate(-4.6 380 284)', range(5).map(i => scrawl(382, 288 + i * 15.6, i === 4 ? 40 : 70, '#6A3FA0', 1.05, 1.8)).join('')); }
  return s; })());
  // receipt under a pebble
  s += g('translate(-266 54) rotate(4 660 330) scale(.92) translate(56 32)', path(poly([596, 268], [736, 280], [726, 408], [586, 394]), C.ink, 'opacity=".2" transform="translate(6 7)"') + S(poly([596, 264], [736, 276], [726, 404], [586, 390]), '#F2D9B8', { w: 2.4 }) + g('rotate(5 660 330)', line('M610 290H720', C.red, 4) + range(5).map(i => `<path d="M612 ${308 + i * 14}H716" stroke="#B99A78" stroke-width="1.4" stroke-dasharray="2 3"/>` + scrawl(616, 306 + i * 14, i % 2 ? 60 : 84, C.blue, .8, 1.8)).join('')) + ell(674, 392, 38, 10, C.ink, 'opacity=".25"') + S('M630 382Q624 352 650 340Q684 332 704 352Q716 376 700 388Q662 400 630 382Z', '#8E9499', { w: 2.8, h: 1 }) + path('M642 368Q644 350 664 346Q650 358 652 372Z', '#FFFFFF', 'opacity=".6"') + dots(640, 350, 60, 34, 14, '#5F666C', 1.8, .7));
  // folded round spectacles on a cloth
  s += path(poly([466, 366], [622, 356], [636, 446], [474, 456]), C.ink, 'opacity=".2" transform="translate(6 7)"') + S(poly([466, 366], [622, 356], [636, 446], [474, 456]), '#C9D6D2', { w: 2.2, h: 0 }) + line('M476 376L614 366M480 444L626 434', '#7F9A94', 2, 'stroke-dasharray="6 5"') + g('translate(550 408)', g('translate(5 6)', line(oval(-32, 0, 26, 20) + oval(32, 0, 26, 20), C.ink, 6, 'opacity=".22"')) + ell(-32, 0, 26, 20, '#EAF4F4', 'opacity=".7"') + ell(32, 0, 26, 20, '#EAF4F4', 'opacity=".7"') + line(oval(-32, 0, 26, 20) + oval(32, 0, 26, 20) + 'M-7 -5Q0 -12 7 -5M-57 -4Q-68 -10 -62 -20L50 -28M57 -4Q68 -10 62 -20L-44 -33', C.ink, 6) + line('M-46 -8q6 -7 13 -7M18 -8q6 -7 13 -7', '#FFFFFF', 3.4));
  // plain: a peach branch in bud
  s += at(690, 268, 1.1, ell(10, 0, 36, 8, C.ink, 'opacity=".25"') + line('M0 -60Q-8 -100 -30 -130M-14 -98Q-2 -116 2 -142M2 -60Q14 -96 34 -116M20 -92Q36 -94 44 -84', C.ink, 6) + line('M0 -60Q-8 -100 -30 -130M-14 -98Q-2 -116 2 -142M2 -60Q14 -96 34 -116M20 -92Q36 -94 44 -84', '#6B452C', 3.4) + [[-30, -132], [-22, -114], [2, -144], [-4, -122], [34, -118], [24, -104], [45, -84], [8, -84], [-10, -88]].map(([x, y]) => S(oval(x, y, 5.4, 7), '#E27A94', { w: 1.8, rim: 0 }) + path(`M${x - 4} ${y + 5}q4 5 8 0q-4 -4 -8 0Z`, '#5E7F4E')).join('') + S('M-22 -62H22Q30 -30 26 -6Q0 8 -26 -6Q-30 -30 -22 -62Z', '#F1EFE4', { w: 2.6, h: 1, c2: line('M-30 -46Q0 -38 30 -46M-30 -16Q0 -8 30 -16', '#4A6FA5', 3) }));
  return s; })(), { vig: .12 });

// ---------------- 2. the dressmaker standing behind her cutting table, right hand raised
setSeed(223);
A['v-taythoa'] = wrap(512, 768, (() => { const N = require('./nguoi'), J = '#5E9468', sk = '#EFCBA8';
  let s = rect(-5, -5, 522, 540, '#D3C6D6') + S(box(-5, 330, 522, 210), '#8878A0', { h: 1 }) + path('M-5 -5H190L60 334H-5Z', '#F4EBDC', 'opacity=".5"') + S(box(376, 24, 116, 150), C.green2, { h: 1 }) + S(box(386, 34, 96, 130), '#C9DBE0') + line('M434 34v130M386 74h96', C.green2, 7) + line(range(5).map(i => `M${402 + i * 16} 34v130`).join(''), C.iron, 2);
  s += [[24, '#C9405A'], [84, '#4F7A9A']].map(([x, c]) => S(`M${x} -5h50v250q-26 12 -50 0Z`, c, { h: 1 }) + line(`M${x + 16} 0v244M${x + 34} 0v244`, dim(c, .3), 2)).join('');
  s += g('translate(112 -8) scale(.8)', N.dau('p-thoa', 'binh'));
  const arm = (d, w = 74) => line(d, C.ink, w + 7) + line(d, J, w) + line(d, '#3A6646', w - 8, 'stroke-dasharray="1.6 9" stroke-linecap="butt" opacity=".45"');
  s += S('M116 560Q104 380 128 330Q148 292 214 262Q256 300 298 262Q364 292 384 330Q408 380 396 560Z', J, { w: 3.2, c2: line(range(23).map(i => `M${106 + i * 13} 262` + range(27).map(() => 'l5 5l-5 6').join('')).join(''), '#3A6646', 1.7, 'opacity=".5"') + hat('M290 262H420V560H310Z', 2) }) + S('M206 250Q256 296 306 250L318 270Q284 318 256 318Q228 318 194 270Z', lit(J, .12), { w: 2.8, h: 1 }) + line('M256 318V540', '#2F5A3C', 3) + [350, 396, 442, 488].map(y => S(oval(264, y, 6), '#EDE4CC', { w: 1.8 })).join('');
  // tape round the neck, both ends level
  const tp = d => line(d, C.ink, 25) + line(d, '#F2D25A', 19) + line(d, C.ink, 8, 'stroke-dasharray="2 10" transform="translate(-6 0)"');
  s += tp('M210 262Q188 300 194 392') + tp('M302 262Q324 300 318 392') + [194, 318].map(x => S(box(x - 11, 388, 22, 9), C.steel, { w: 2 })).join('');
  // left arm goes down behind the covered thing, right arm bent up
  s += arm('M372 334Q412 400 408 500', 66) + arm('M138 336Q84 400 100 474', 70) + arm('M100 474Q140 524 194 520', 52) + g('translate(212 506) rotate(-4)', S(box(-31, -14, 62, 26), lit(J, .14), { w: 2.6, h: 1 }));
  // five pins in a row on the lapel
  s += range(5).map(i => line(`M${334 + i * 10} 354l-3 -34`, C.ink, 3.6) + line(`M${334 + i * 10} 354l-3 -34`, '#DCE4E6', 2) + circ(331 + i * 10, 318, 4.6, '#F7F3E6', `stroke="${C.ink}" stroke-width="1.6"`)).join('');
  // the hand, palm to us, tips of fore and middle finger black with the print showing
  s += g('translate(214 456) scale(1.12) rotate(4)', S('M-28 34Q-38 4 -30 -20L30 -22Q36 6 24 34Z', sk, { w: 2.8, rim: .1 })
    + [[-23, -16, 44, -12, 0], [-8, -22, 56, -4, 0], [8, -22, 60, 3, 1], [23, -18, 52, 11, 1]].map(([x, y, L, a, st]) => g(`translate(${x} ${y}) rotate(${a})`, S(`M-8 8L-7.6 ${-L + 8}Q0 ${-L - 5} 7.6 ${-L + 8}L8 8Z`, sk, { w: 2.6, rim: .08, c2: line(`M-6 ${-L * .4}h12M-6 ${-L * .68}h12`, '#B98A70', 1.6) + (st ? path(`M-10 ${-L + 20}Q0 ${-L + 25} 10 ${-L + 19}V${-L - 8}H-10Z`, '#23263A') + line(`M-4 ${-L + 15}q4 -7 8 0M-5 ${-L + 10}q5 -8 10 0M-3 ${-L + 4}q3 -5 6 0`, '#9A9CB4', 1.3) : '') }))).join('')
    + S('M22 24Q46 14 52 -8Q56 -20 48 -24Q40 -26 36 -14Q30 -2 18 0Z', sk, { w: 2.6, rim: .08 }) + path('M-26 30Q-34 4 -27 -14L26 -16Q32 6 22 30Z', sk) + path('M14 22Q32 16 40 0L24 2Z', sk) + line('M-22 2Q0 -6 24 0M-20 14Q-2 4 6 -10M16 24Q4 12 8 -4', '#B98A70', 1.8));
  // the table
  s += S(poly([-5, 530], [517, 530], [517, 775], [-5, 775]), '#B17F52', { w: 3, rim: 0 }) + strokes(0, 540, 480, 220, 44, '#7A5030', { len: 110, t: 1.5, o: .45 });
  s += at(420, 546, 1.72, D.khan(1));
  // silk, and under it the edge of a thin black shiny sheet
  s += ell(96, 648, 120, 12, C.ink, 'opacity=".22"') + S('M52 598L196 612L186 664L40 648Z', '#1E1F33', { w: 2.6 }) + path('M70 624L184 635L181 650L66 638Z', '#6F74A8', 'opacity=".75"') + path('M150 612L172 614L160 660L138 657Z', '#C9CCE8', 'opacity=".55"') + S('M-5 580Q0 560 20 560H130Q148 562 146 580L142 612Q70 620 -5 608Z', '#C9405A', { h: 1 }) + S('M-5 552Q0 534 18 534H124Q142 536 140 552L138 580Q66 588 -5 580Z', '#E0B95A', { h: 1 }) + line('M20 566Q80 572 138 566M14 540Q74 546 132 540', '#FFF3D0', 2.4, 'opacity=".7"');
  // chalk beside the scissors
  s += path(poly([268, 622], [326, 612], [338, 638], [278, 650]), C.ink, 'opacity=".22" transform="translate(5 6)"') + S(poly([268, 620], [326, 610], [338, 636], [278, 648]), '#FBF8F0', { w: 2.6, h: 0 }) + line('M280 630l40 -7', '#CFCBC0', 3) + dots(262, 646, 80, 14, 22, '#FFFFFF', 2, .8);
  s += g('translate(-4 -16)', line('M396 740L486 690M388 700L484 732', C.ink, 12) + line('M396 740L486 690M388 700L484 732', C.steel, 7) + line(oval(376, 750, 18, 12) + oval(370, 696, 18, 12), C.ink, 10) + line(oval(376, 750, 18, 12) + oval(370, 696, 18, 12), C.red, 5));
  return s; })(), { vig: .12 });

// ---------------- 3. the west door from the stair side
setSeed(236);
A['v-cuatay'] = wrap(768, 512, (() => { const rust = '#8E5236', W = [], w = '#F1F0E6';
  let s = rect(-5, -5, 780, 530, '#8F8A78') + hat(box(-5, -5, 780, 530), 2) + ell(390, 230, 420, 270, '#E8D49C', 'opacity=".5"') + dots(0, 0, 768, 420, 90, '#6A664E', 2, .4) + line('M60 60l16 30l-8 24l18 40M700 370l14 -26l22 -6', '#5F5A44', 2.4);
  s += S(box(170, 10, 392, 420), C.iron, { h: 1, w: 3 }) + S(box(186, 26, 360, 404), rust, { w: 3, h: 1, c2: strokes(186, 26, 340, 390, 90, '#5E301E', { len: 14, ang: 2.4, t: 3.4, o: .55 }) + dots(186, 26, 360, 404, 120, '#C98A5A', 2.6, .5) + range(4).map(i => ell(R(220, 520), R(60, 400), R(18, 40), R(12, 26), '#6E3A24', 'opacity=".3"')).join('') });
  s += [200, 366, 530].map(x => [42, 412].map(y => circ(x, y, 5, '#5E301E', `stroke="${C.ink}" stroke-width="1.8"`)).join('')).join('');
  // hinges at the left, the lower one freshly scraped
  const hinge = (y, br) => S(box(162, y - 26, 96, 52), '#7A4630', { w: 2.8, h: 1 }) + S(round(152, y - 34, 26, 68, 6), '#6A3E2C', { w: 2.8, h: 1 }) + [204, 238].map(x => circ(x, y, 6, '#4A2A1E', `stroke="${C.ink}" stroke-width="2"`)).join('') + (br ? path(`M154 ${y - 13}Q165 ${y - 19} 177 ${y - 13}V${y - 3}Q165 ${y - 9} 154 ${y - 3}ZM154 ${y + 8}Q165 ${y + 2} 177 ${y + 8}V${y + 18}Q165 ${y + 12} 154 ${y + 18}Z`, '#F4F7F5', `stroke="${C.steel}" stroke-width="1.4"`) + line(`M182 ${y - 22}q12 22 2 44`, '#FFFFFF', 4) + line(`M192 ${y - 14}q9 14 2 28`, '#E7C9A8', 3) + [[150, 40], [166, 46], [176, 38]].map(([a, b]) => S(oval(a, y + b, 4, 2.4), '#B5673C', { w: 1.2, rim: 0 })).join('') : '');
  s += hinge(158, 0) + hinge(318, 1);
  // cobweb across the gap between door and wall, upper left: cut along the gap
  { const o = [186, 10], L = [[104, 14], [106, 58], [124, 96], [146, 122]], Q = [[290, 14], [280, 62], [258, 104], [226, 128]], ar = (E, k) => line(E.map(e => open(o, e)).join(''), w, 2.2) + [.34, .52, .7, .86, 1].map(t => { const p = E.map(e => lerp(o, e, t)); return line(range(3).map(i => { const m = lerp(p[i], p[i + 1], .5), z = lerp(m, o, .12); return `M${pts2(p[i])}Q${pts2(z)} ${pts2(p[i + 1])}`; }).join(''), w, 1.8); }).join('');
    s += path(poly([96, 0], [300, 0], [270, 120], [186, 140], [110, 120]), C.ink, 'opacity=".16"') + g('translate(-14 4)', ar(L)) + g('translate(8 0)', ar(Q)) + line('M150 122q6 16 0 30M168 60q-8 10 2 22M206 70q8 14 0 26M222 128q8 12 2 26', w, 1.7) + line('M182 12V136', C.ink, 7, 'opacity=".75"'); }
  // staple in the wall at the right, hasp from it to the door, padlock hanging at the door edge
  s += S(box(600, 214, 64, 84), '#7E858A', { w: 2.8, h: 1 }) + [[612, 228], [652, 228], [612, 284], [652, 284]].map(([x, y]) => circ(x, y, 5, '#C9CFD2', `stroke="${C.ink}" stroke-width="2"`) + line(`M${x - 3} ${y}h6`, C.ink, 1.6)).join('') + S(box(494, 240, 128, 30), '#7E5A48', { w: 2.8, h: 1 }) + line(oval(632, 255, 15, 19), C.ink, 13) + line(oval(632, 255, 15, 19), '#AEB6BA', 7) + S(round(494, 232, 28, 22, 6), '#5A4038', { w: 2.4 });
  s += at(508, 340, .98, D.khoa('#8A5636')) + dots(466, 268, 84, 70, 26, '#C97A44', 2.2, .7) + path('M508 280Q534 279 534 302Q534 322 517 328Q518 350 514 366Q508 374 504 366Q503 340 500 328Q482 322 482 302Q483 279 508 280Z', '#1C1410', 'opacity=".78"') + circ(508, 299, 9, '#050406') + path('M503.500 301H512.500L516 323H500Z', '#050406') + line('M490 296Q492 288 500 285M527 308q1 7 -5 11', '#FFF6D8', 3.6, 'opacity=".95"') + S('M509 372q-7 12 0 17q7 -5 0 -17Z', '#3A2A20', { w: 1.6, rim: 0 });
  // old notice, its writing gone, one corner loose
  s += S(poly([318, 120], [430, 114], [436, 218], [404, 224], [392, 214], [324, 222]), '#DCCDA0', { w: 2.4, c2: ell(350, 194, 36, 20, '#B9975A', 'opacity=".4"') }) + range(5).map(i => line(`M334 ${142 + i * 14}h${i === 4 ? 36 : 80 - (i % 2) * 18}`, '#A8946A', 3.4, 'stroke-dasharray="16 7" opacity=".7"')).join('') + path('M430 114L404 120L434 148Z', '#F6ECCB', `stroke="${C.ink}" stroke-width="2"`);
  // step thick with dust, an arc swept by the opening door
  s += S(poly([-5, 430], [773, 430], [773, 520], [-5, 520]), '#8E8A7E', { w: 3 }) + path(poly([-5, 434], [773, 434], [773, 520], [-5, 520]), '#D9D2BC') + dots(0, 438, 768, 70, 260, '#A79E84', 2.4, .8) + path('M456 433H546Q516 492 330 508Q300 508 288 498Q430 486 456 433Z', '#6B6862') + hat('M456 433H546Q516 492 330 508Q300 508 288 498Q430 486 456 433Z', 1) + line('M546 434Q516 494 330 509', '#FBF7E8', 5) + line('M456 434Q430 486 288 498', '#EFE8D2', 3.4) + line('M-5 430H773', C.ink, 3);
  return s; })(), { vig: .3 });
function pts2(p) { return f1(p[0]) + ' ' + f1(p[1]); }

// ---------------- 4. the accountant's room from the inside, seen whole
setSeed(249);
A['v-phongloc'] = wrap(768, 512, (() => {
  let s = rect(-5, -5, 780, 330, '#D8CDA2') + S(box(-5, 170, 780, 190), '#6E8C94', { h: 0 }) + S(poly([-5, 356], [773, 356], [773, 520], [-5, 520]), '#B17A5E', { w: 2.6 }) + line('M250 356L170 520M410 356L400 520M570 356L640 520M-5 402H773M-5 456H773', '#7A4E3C', 1.8, 'opacity=".55"') + dots(0, 0, 768, 160, 40, '#A8975E', 1.8, .4);
  // tiled cooking ledge inside the room, the gloves drying on it against the wall, a paraffin stove beside them
  s += S(box(-5, 92, 208, 146), '#E9E4D0', { h: 0, c2: line(range(9).map(i => `M${-5 + i * 26} 92v146`).join('') + range(6).map(i => `M-5 ${92 + i * 26}h208`).join(''), '#A9B7B0', 1.6) }) + S(box(-5, 262, 200, 106), '#C9C4B2', { w: 2.8, h: 1 }) + S(box(22, 282, 76, 82), '#8E6244', { w: 2.4, h: 1 }) + S(box(104, 282, 76, 82), '#8E6244', { w: 2.4, h: 1 }) + circ(88, 322, 4, C.ink) + circ(114, 322, 4, C.ink) + S(box(-5, 236, 214, 28), '#B9BDB2', { w: 2.8 });
  s += (() => { const G = D.gang({ stain: 1 }); return ell(80, 240, 70, 6, C.ink, 'opacity=".25"') + g('translate(40 198) rotate(-6) scale(.35)', G.trai) + g('translate(106 198) rotate(6) scale(.35)', G.phai); })();
  s += at(174, 240, .5, S('M-34 0V-34H34V0Z', '#4F7A9A', { h: 1 }) + S('M-26 -34L-22 -62H22L26 -34Z', C.iron, { h: 1 }) + circ(0, -18, 6, C.gold) + S('M-40 -64H40L36 -112H-36Z', '#AEB6BA', { h: 1 }) + S('M-40 -112H40L30 -124H-30Z', '#C9CDD0') + circ(0, -130, 7, C.ink) + line('M-40 -96h-14M40 -96h14', C.ink, 7));
  // window with the dead plant, photograph of two young men at a window
  s += S(box(236, 24, 140, 128), C.green2, { h: 1 }) + S(box(246, 34, 120, 108), '#D9E4E6') + line('M306 34v108M246 68h120', C.green2, 6) + line(range(6).map(i => `M${263 + i * 17} 34v108`).join(''), C.iron, 2) + S(box(224, 150, 166, 13), lit(C.green2, .3)) + at(268, 152, .84, D.chau(1));
  s += S(box(590, 40, 112, 92), C.wood2, { w: 2.8, h: 1 }) + S(box(600, 50, 92, 72), '#D8CDB4', { w: 1.8 }) + S(box(630, 54, 32, 36), '#9FB0B4', { w: 1.8 }) + line('M646 54v36', '#5F6F78', 2.4) + [-1, 1].map(k => S(`M${646 + k * 21 - 17} 121q0 -28 17 -30q17 2 17 30Z`, k < 0 ? '#6F665A' : '#8E8576', { w: 2 }) + S(oval(646 + k * 21, 79, 10.5, 12.5), '#CDB494', { w: 2 }) + path(`M${646 + k * 21 - 11} 78q0 -15 11 -15q11 0 11 15q-5 -8 -11 -8q-6 0 -11 8Z`, '#3A3438') + (k > 0 ? line(oval(662, 80, 4) + oval(672, 80, 4), C.ink, 1.6) : '')).join('');
  // radio on a cupboard behind the table
  s += S(box(414, 216, 130, 146), '#8E6244', { h: 1 }) + S(box(424, 232, 110, 120), lit('#8E6244', .1), { w: 2 }) + line('M479 232v120', C.ink, 2.4) + circ(472, 292, 4, C.ink) + circ(486, 292, 4, C.ink) + S(box(408, 206, 142, 12), lit('#8E6244', .2)) + at(476, 206, .6, D.dai());
  // newspapers standing in order at the right, a stretch gone
  s += at(658, 384, .84, g('scale(1 1.12)', D.kebao()));
  // table with the chessboard in the middle, the pad at its left, score sheets under its near edge
  s += shade(poly([190, 508], [540, 508], [566, 520], [170, 520]), .3) + S(poly([196, 248], [500, 248], [556, 442], [140, 442]), '#B17F52', { w: 3, rim: .1, c2: strokes(150, 250, 380, 190, 34, '#7A5030', { len: 110, t: 1.6, o: .45 }) }) + S(poly([140, 442], [556, 442], [556, 466], [140, 466]), '#8E6244', { w: 3, h: 1 }) + S(box(154, 466, 24, 60), '#8E6244', { h: 1 }) + S(box(518, 466, 24, 60), '#8E6244', { h: 1 });
  s += path(poly([222, 270], [302, 270], [300, 366], [192, 366]), C.ink, 'opacity=".25" transform="translate(7 8)"') + S(poly([224, 252], [304, 252], [303, 278], [218, 278]), '#5F7F8E', { w: 2.4, h: 1 }) + S(poly([218, 276], [303, 276], [301, 366], [194, 366]), '#5F7F8E', { w: 2.4 }) + S(poly([219, 272], [303, 272], [300, 358], [198, 358]), '#F1E8CE', { w: 2.4 }) + range(9).map(i => S(`M${222 + i * 9} 271q3 -6 5 0l-1 7h-4Z`, '#EFE4C6', { w: 1.3, rim: 0 })).join('') + line('M228 290H258M225 298H246', C.ink, 3) + line('M276 290H296', C.red, 5) + line(range(4).map(i => `M${220 - i * 4} ${310 + i * 11}H${294 - i * .4}`).join('') + 'M242 306L232 350M274 306L268 350', '#7F8E92', 1.6);
  s += [[392, 384, 6], [402, 380, 2], [412, 378, -3]].map(([x, y, a], i) => g(`translate(${x} ${y}) rotate(${a})`, S(poly([-34, -34], [34, -34], [40, 34], [-40, 34]), ['#D9CBA4', '#E6DAB8', '#F1E8CE'][i], { w: 2.2 }) + (i === 2 ? line(range(4).map(k => `M-26 ${-4 + k * 9}h14M-4 ${-4 + k * 9}h14M18 ${-4 + k * 9}h12`).join(''), C.ink, 2.2) : ''))).join('');
  s += path(poly([330, 256], [470, 256], [490, 360], [320, 360]), C.ink, 'opacity=".22" transform="translate(6 7)"') + D.banco([332, 254], [468, 254], [488, 356], [318, 356], 1, 8) + line('M210 404L262 394', C.ink, 7) + line('M210 404L262 394', C.gold, 4);
  return s; })(), { vig: .12 });
module.exports = A;
Object.defineProperty(A, 'diem', { enumerable: false, value: {
  'v-banviet': { phich: [10.2, 47, 6], khay: [31, 62.5, 9], muc: [49.5, 38.5, 5.5], vo: [70.5, 51, 7.5], phieu: [51.5, 73.5, 7], kinh: [71.6, 79.5, 7], '(plain) hoa': [90, 36, 7] },
  'v-taythoa': { tay: [46.5, 51, 7.5], thuoc: [38, 40, 6.5], kim: [68.5, 43.8, 6.5], may: [82, 65, 10], than: [31, 83, 8], phan: [59, 82, 6] },
  'v-cuatay': { mang: [24, 12, 8], giay: [49.5, 33, 7], dau: [66, 60, 6], khoen: [82.3, 50, 6], banle: [22.3, 62, 6], bui: [56, 92, 8] },
  'v-phongloc': { gang: [9.8, 39.5, 8], phieu: [33, 62, 6.5], to: [53.4, 74.5, 6], dai: [62, 33, 7], bao: [85.7, 59, 8], '(plain) banco': [52, 58, 5.5] },
} });
