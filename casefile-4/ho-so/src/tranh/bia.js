// Cover 1200x800: a desk at night, a lamp, a page being copied; the block and the moon in the window. The left side stays dark and calm.
const K = require('./kit'), { C, setSeed, R, f1, range, mix, dim, lit, lerp, poly, open, box, round, oval, path, rect, line, circ, ell, clip, g, nib, S, hat, dots, strokes, scrawl, wrap } = K, D = require('./do'), { at } = D, A = {};
setSeed(301);
A['bia'] = wrap(1200, 800, (() => {
  let s = rect(-5, -5, 1210, 810, '#161C33') + hat(box(-5, -5, 1210, 810), 1, 'a', .6);
  // the window: sky, moon three days before full, the block far off with one light
  const view = rect(0, 0, 1200, 600, '#2A3A62') + range(6).map(i => ell(640, 640, 700 - i * 70, 420 - i * 46, '#4A6190', 'opacity=".16"')).join('') + dots(300, 40, 800, 240, 50, '#E9E3C4', 1.4, .8) + circ(560, 150, 92, '#F3E6B8', 'opacity=".1"') + ell(560, 150, 47, 50, '#F6ECC6') + ell(575, 140, 10, 7, '#DCCB94', 'opacity=".6"') + ell(556, 172, 7, 5, '#DCCB94', 'opacity=".6"')
    + path('M300 470V420H350V404H410V430H470V410H520V470ZM960 470V400H1010V420H1100V470Z', '#1B2644') + S(box(610, 270, 330, 230), '#253154', { w: 2.6 }) + S('M610 270V246H650V270M900 270V246H940V270M740 270V240H806V270', '#253154', { w: 2.4 }) + range(4).map(r => range(8).map(i => rect(628 + i * 38, 288 + r * 52, 22, 26, r === 0 && i === 7 ? C.lamp : '#3A4A74')).join('') + line(`M610 ${322 + r * 52}h330`, '#1B2644', 4)).join('') + circ(905, 301, 34, C.lamp, 'opacity=".22"');
  s += S(box(380, 26, 640, 470), '#24443F', { w: 4, h: 2 }) + clip(box(404, 50, 592, 422), view) + nib(box(404, 50, 592, 422), 3) + line('M700 50V472M404 160H996', '#24443F', 16) + line('M692 50V472M708 50V472M404 152H996M404 168H996', C.ink, 2.4) + S(box(350, 492, 700, 22), '#2E534C', { w: 3.4 });
  // desk
  s += S(poly([-5, 566], [1205, 566], [1205, 805], [-5, 805]), '#4A3330', { w: 4, rim: 0 }) + strokes(0, 580, 1160, 210, 90, '#2A1E24', { len: 200, t: 2.4, o: .7 });
  // pool of light, lamp
  s += `<radialGradient id="den"><stop offset="0" stop-color="#FFE7A8" stop-opacity=".85"/><stop offset=".45" stop-color="#F6CB6C" stop-opacity=".5"/><stop offset="1" stop-color="#F6CB6C" stop-opacity="0"/></radialGradient>` + clip(box(-5, 566, 1210, 240), ell(800, 690, 470, 170, 'url(#den)')) + path('M962 330L560 690Q800 780 1060 700L1096 344Z', '#FFE7A8', 'opacity=".13"');
  s += ell(1080, 690, 92, 20, C.ink, 'opacity=".45"') + S(oval(1072, 676, 80, 21), '#1F4A44', { h: 1, w: 3.4 }) + line('M1072 670Q1120 520 1066 400Q1050 352 1030 330', C.ink, 18) + line('M1072 670Q1120 520 1066 400Q1050 352 1030 330', C.gold, 10) + ell(1024, 344, 84, 18, '#FFF3C4') + S('M940 342Q960 238 1040 246Q1116 256 1112 340Q1030 368 940 342Z', '#2F6B60', { h: 1, w: 3.6, c2: path('M960 340Q972 262 1030 252Q990 290 990 344Z', '#BFE0D0', 'opacity=".4"') });
  // the page, the pen, the ink; a pile of finished sheets
  s += path(poly([592, 640], [860, 612], [926, 760], [628, 796]), C.ink, 'opacity=".35" transform="translate(12 10)"') + S(poly([592, 640], [860, 612], [926, 760], [628, 796]), '#FBF3DA', { w: 3.4 }) + g('rotate(-6 640 660)', range(6).map(i => scrawl(634 + i * 4, 668 + i * 21, i === 5 ? 90 : 236, '#23406A', 1.7, 1.7)).join(''));
  s += at(1000, 772, 1.35, D.lomuc('#23406A', .5)) + line('M756 762L930 560', C.ink, 17) + line('M756 762L930 560', '#8C3A34', 11) + S('M764 742L734 786L776 756Z', C.steel, { w: 2.6 }) + line('M744 774l14 -16', C.ink, 2);
  return s + `<linearGradient id="toi"><stop offset="0" stop-color="#10152A" stop-opacity=".78"/><stop offset=".3" stop-color="#10152A" stop-opacity=".55"/><stop offset=".52" stop-color="#10152A" stop-opacity="0"/></linearGradient>` + rect(-5, -5, 1210, 810, 'url(#toi)'); })(), { k: 1.4, vig: .38, rough: 3 });
module.exports = A;
