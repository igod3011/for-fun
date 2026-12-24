// SPOILERS in places. Every picture is drawn here and packed at build time.
// Style: woodcut ink line, flat warm fills, stipple grain. Kiln palette, not the sea palette of the first game.
const C = { ink: '#241A13', soot: '#120D0A', brick: '#8C4A33', clay: '#B2502F', rust: '#6E3522', ember: '#E07A28', glow: '#F7C551',
  plaster: '#F1EADB', bone: '#DCD0B8', ash: '#9AA089', moss: '#5E7352', pine: '#2F4133', river: '#5F8079', deep: '#3A5A58',
  sky: '#CDB89A', dawn: '#EFD9B4', wood: '#8A6238', dark: '#4A3322', tin: '#8E9499', steel: '#5E6A6B',
  skin: '#E3BC93', skin2: '#A9754F', blood: '#7B2B20', paper: '#FBF6E8' };

let seed = 7;
const R = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
const f1 = n => Math.round(n * 10) / 10;
const rect = (x, y, w, h, c, o = '') => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${c}" ${o}/>`;
const path = (d, c, o = '') => `<path d="${d}" fill="${c}" ${o}/>`;
const line = (d, c, w = 3, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
const circ = (x, y, r, c, o = '') => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}" ${o}/>`;
const ell = (x, y, a, b, c, o = '') => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(a)}" ry="${f1(b)}" fill="${c}" ${o}/>`;
const txt = (x, y, s, size, c = C.ink, o = '') => `<text x="${x}" y="${y}" font-family="Georgia,'Times New Roman',serif" font-size="${size}" fill="${c}" ${o}>${s}</text>`;
let clipN = 0;
const clip = (d, inner) => { const id = 'k' + (++clipN); return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`; };

// --- the signature texture of this set: stipple grain and short brush hatching
const grain = (x, y, w, h, n, c, { r = 2.1, o = .55 } = {}) => { let s = ''; for (let i = 0; i < n; i++) s += `<circle cx="${f1(R(x, x + w))}" cy="${f1(R(y, y + h))}" r="${f1(R(r * .35, r))}"/>`; return `<g fill="${c}" opacity="${o}">${s}</g>`; };
const hatch = (x, y, w, h, n, c, { len = 34, ang = .5, t = 1.8, o = .6 } = {}) => { let d = ''; for (let i = 0; i < n; i++) { const L = R(len * .45, len), px = R(x, x + w), py = R(y, y + h), ex = px + L, ey = py + L * ang; d += `M${f1(px)} ${f1(py)}Q${f1((px + ex) / 2)} ${f1((py + ey) / 2 - R(t))} ${f1(ex)} ${f1(ey)}`; } return line(d, c, t, `opacity="${o}"`); };
const wrap = (w, h, body, rough = 2.4) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs><filter id="w" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".021" numOctaves="3" seed="9"/><feDisplacementMap in="SourceGraphic" scale="${rough}"/></filter></defs><g filter="url(#w)">${body}</g></svg>`;

// --- reusable pieces of this world
const smoke = (x, y, s, c = '#BDBBA8', o = .5) => { let d = `M${x} ${y}`; let cx = x, cy = y; for (let i = 0; i < 7; i++) { cx += R(-26, 26) * s; cy -= R(26, 44) * s; d += `Q${f1(cx + 18 * s)} ${f1(cy + 16 * s)} ${f1(cx)} ${f1(cy)}`; } return line(d, c, 16 * s, `opacity="${o}"`); };
const tinRoof = (x, y, w, h, c = C.tin, sh = '#5F686C') => { let s = path(`M${x} ${y + h}L${x + w * .08} ${y}L${x + w} ${y}L${x + w * .92} ${y + h}Z`, c); let g = ''; for (let i = 0; i <= w; i += 26) g += `M${f1(x + w * .08 + i * .92)} ${f1(y)}L${f1(x + i)} ${f1(y + h)}`; return s + line(g, sh, 2, 'opacity=".8"'); };
const brickWall = (x, y, w, h, c = C.brick) => rect(x, y, w, h, c) + clip(`M${x} ${y}h${w}v${h}h${-w}Z`, (() => { let g = ''; for (let r = 0, yy = y; yy < y + h; yy += 19, r++) { g += `M${x} ${f1(yy)}h${w}`; for (let xx = x + (r % 2) * 22; xx < x + w; xx += 44) g += `M${f1(xx)} ${f1(yy)}v19`; } return line(g, '#6B3626', 1.6, 'opacity=".7"'); })());
// a tall stoneware jar
const jar = (x, y, s, c = '#6B5440', hi = '#8E7152') => `<g transform="translate(${x} ${y}) scale(${s})">` + path('M-34 -60Q-46 -10 -30 44Q0 58 30 44Q46 -10 34 -60Q0 -74 -34 -60Z', c) + clip('M-34 -60Q-46 -10 -30 44Q0 58 30 44Q46 -10 34 -60Q0 -74 -34 -60Z', rect(6, -80, 50, 150, hi) + grain(-34, -60, 70, 110, 40, C.soot, { r: 2, o: .3 })) + ell(0, -62, 35, 10, '#3A2C20') + ell(0, -62, 27, 7, c) + line('M-34 -60Q-46 -10 -30 44Q0 58 30 44Q46 -10 34 -60', C.ink, 3) + '</g>';
// a drying rack of boards
const rack = (x, y, s, { fallen = false, ware = true } = {}) => { let b = ''; for (let i = 0; i < 4; i++) { const yy = -i * 34; b += rect(-70, yy - 8, 140, 9, C.wood) + line(`M-70 ${yy - 8}h140`, C.dark, 2); if (ware) for (let k = 0; k < 4; k++) b += ell(-52 + k * 35, yy - 12, 11, 5, C.bone) + line(`M${-63 + k * 35} ${yy - 12}q11 7 22 0`, C.dark, 1.6); }
  b += rect(-72, -112, 8, 116, C.dark) + rect(64, -112, 8, 116, C.dark);
  return `<g transform="translate(${x} ${y}) scale(${s})${fallen ? ' rotate(-68)' : ''}">${b}</g>`; };

const A = {};

// ---------------- COVER 1200x800: the kiln at night, mouth open
seed = 11;
A['bia'] = wrap(1200, 800, (() => {
  const dome = (x, y, r) => `M${x - r} ${y}Q${x - r} ${y - r * .95} ${x} ${y - r * .95}Q${x + r} ${y - r * .95} ${x + r} ${y}Z`;
  const kiln = [[700, 640, 210], [930, 610, 240], [1160, 580, 260]];
  return rect(-5, -5, 1210, 810, '#15110D') + grain(0, 0, 1200, 560, 130, '#2B2217', { r: 3, o: .45 })
    + [...Array(30)].map(() => circ(R(1200), R(300), R(.8, 2.2), '#E8DCBC')).join('')
    + smoke(905, 390, 1.7, '#4A4338', .4) + smoke(1030, 370, 1.2, '#3E382E', .35)
    // the glow in the air above the mouth
    + smoke(640, 470, 1.1, C.ember, .07)
    + path('M-5 560Q240 536 560 556Q860 574 1205 540L1205 805L-5 805Z', '#1E1812')
    // the kiln: three chambers climbing away to the right
    + kiln.map(([x, y, r]) => path(dome(x, y, r), '#3B2A20')
      + clip(dome(x, y, r), grain(x - r, y - r, r * 2, r, 90, '#60452F', { r: 3, o: .4 })
        + hatch(x - r, y - r, r * 2, r, 22, '#140E0A', { len: 56, ang: .9, t: 2, o: .45 })
        + path(`M${x - r} ${y}Q${x - r} ${y - r * .95} ${x} ${y - r * .95}L${x} ${y}Z`, C.ember, 'opacity=".12"'))
      + line(dome(x, y, r), C.soot, 5)).join('')
    + rect(-5, 640, 1210, 170, '#241B14') + grain(0, 640, 1200, 165, 160, '#3A2C20', { r: 3, o: .45 })
    // the mouth of the first chamber, wide open
    + path('M560 648L560 520Q640 440 720 520L720 648Z', C.soot)
    + path('M576 648L576 530Q640 462 704 530L704 648Z', '#A8361A')
    + path('M588 648L588 542Q640 486 692 542L692 648Z', C.ember)
    + path('M604 648L604 560Q640 516 676 560L676 648Z', C.glow)
    + clip('M576 648L576 530Q640 462 704 530L704 648Z',
      path('M600 648q6 -60 22 -84q-4 44 14 56q12 -24 6 -52q22 34 18 80Z', '#FFF3CE')
      + grain(576, 470, 130, 180, 60, '#FFF6DC', { r: 4, o: .6 }))
    + line('M560 648L560 520Q640 440 720 520L720 648', '#0E0A07', 6)
    + path('M528 648L752 648L784 700L496 700Z', '#2E231A')
    // light thrown forward on the yard
    + path('M496 690L980 790L60 800L140 700Z', C.ember, 'opacity=".16"')
    // sparks
    + [...Array(22)].map(() => circ(R(540, 760), R(320, 620), R(1, 3), C.glow, `opacity="${f1(R(.35, .9))}"`)).join('')
    // firewood stacked where the light reaches
    + [...Array(12)].map((_, i) => { const x = 170 + (i % 4) * 60, y = 660 + Math.floor(i / 4) * 28;
      return rect(x, y, 56, 24, i % 2 ? '#5A422A' : '#44301C') + line(`M${x} ${y + 12}h56`, C.soot, 2) + ell(x + 56, y + 12, 7, 12, '#6E5234'); }).join('')
    // the man at the mouth, his back to us, his edge caught by the fire
    + path('M372 800Q362 672 414 656Q406 612 442 610Q478 612 470 656Q522 672 512 800Z', '#0D0906')
    + line('M470 652q30 14 34 60M442 612q20 2 26 20', C.ember, 5, 'opacity=".55"')
    + line('M414 656q28 -14 56 0', '#2B2117', 3);
})());

// ---------------- MAP 800x560: the compound from above
seed = 17;
A['bando'] = wrap(800, 560,
  rect(-5, -5, 810, 570, '#E6D9BC') + grain(0, 0, 800, 560, 260, '#C9B893', { r: 2.6, o: .5 })
  // river along the top right, lane bottom left
  + path('M800 40L560 92Q430 118 470 170Q520 214 700 206L800 196L800 40Z', C.river)
  + clip('M800 40L560 92Q430 118 470 170Q520 214 700 206L800 196L800 40Z', hatch(430, 40, 380, 180, 40, '#8FB0A6', { len: 60, ang: .1, t: 2, o: .5 }))
  + line('M800 40L560 92Q430 118 470 170Q520 214 700 206L800 196', C.deep, 3)
  + path('M120 560L150 470Q170 420 120 360L60 330L0 336L0 560Z', '#D9C8A4')
  + line('M150 470Q170 420 120 360L40 332', '#A08A63', 3, 'stroke-dasharray="12 9"')
  // field edges
  + hatch(540, 300, 250, 240, 40, C.moss, { len: 40, ang: .7, t: 2, o: .45 })
  + [[90, 300, 160, 130, 'nhà trên'], [300, 128, 150, 100, 'buồng khuôn'], [300, 330, 240, 150, 'sân phơi'], [600, 230, 150, 110, 'lò bầu'], [640, 380, 130, 90, 'kho củi']].map(([x, y, w, h], i) =>
    (i === 2 ? rect(x, y, w, h, '#E9DDC2') + grain(x, y, w, h, 120, '#C6B291', { r: 2, o: .6 }) + [0, 1, 2, 3].map(k => rect(x + 18, y + 20 + k * 34, w - 36, 9, C.wood)).join('')
      : tinRoof(x, y, w, h, i === 3 ? '#6B4A33' : C.tin, '#5A5F60')) + line(`M${x} ${y + h}h${w}`, C.ink, 2.5)).join('')
  // kiln chambers on the roof of the kiln shed
  + [0, 1, 2].map(i => ell(636 + i * 42, 286 - i * 10, 22, 16, '#8A5B3C') + line(`M${614 + i * 42} ${286 - i * 10}q22 -22 44 0`, C.soot, 2)).join('')
  + circ(700, 180, 18, '#5A5042') + txt(690, 186, '~', 26, '#E6D9BC')
  + ell(690, 150, 34, 12, '#6E6450') + txt(664, 156, 'hố tro', 15, '#E6D9BC')
  + path('M726 300L762 326L742 352', 'none')
  + line('M250 380L300 380M540 390L600 300M460 228L440 330M170 350L300 400M700 336L690 380', '#A08A63', 3, 'stroke-dasharray="9 7"')
  + txt(24, 540, 'ra đường cái', 17, '#6B5B3F', 'font-style="italic"') + txt(610, 40, 'sông', 19, '#3A5A58', 'font-style="italic"'));

// ---------------- SCENES 800x560
const dawnSky = (h) => rect(-5, -5, 810, h + 10, C.dawn) + [0, 1, 2, 3, 4].map(i => rect(-5, -5, 810, h * (1 - i / 5) * .9, C.sky, `opacity="${.1 + i * .04}"`)).join('') + hatch(0, 10, 800, h - 20, 26, '#BCA583', { len: 90, ang: .05, t: 2.6, o: .35 }) + grain(0, 0, 800, h, 60, '#E9D7B6', { r: 3, o: .5 });

seed = 23;
A['c-sanphoi'] = wrap(800, 560,
  dawnSky(190) + path('M-5 150Q180 120 360 150Q560 182 805 140L805 230L-5 230Z', C.pine)
  + hatch(0, 130, 800, 90, 40, '#445A45', { len: 50, ang: .3, t: 2.4, o: .6 })
  + rect(-5, 205, 810, 365, '#DCCBA8') + grain(0, 212, 800, 350, 420, '#BFA77F', { r: 2.4, o: .55 })
  // the shed at the left
  + tinRoof(-40, 150, 300, 70) + rect(-5, 214, 20, 150, C.dark) + rect(214, 214, 18, 140, C.dark) + rect(-5, 220, 240, 10, C.dark)
  + rect(10, 300, 180, 16, C.wood) + rect(16, 316, 168, 10, C.dark) + path('M24 326l0 40M170 326l0 40', 'none') + line('M24 326v40M170 326v40', C.dark, 7)
  + path('M30 290q40 -14 80 0', 'none') + ell(96, 352, 40, 12, '#6E6450')
  // racks: three standing, one down
  + rack(640, 330, 1.05, { fallen: false }) + rack(470, 316, .95) + rack(300, 306, .85)
  + `<g transform="translate(430 470) rotate(-72)">${rect(-74, -120, 150, 12, C.wood) + rect(-74, -84, 150, 10, C.wood) + rect(-74, -48, 150, 10, C.wood) + rect(-80, -126, 10, 124, C.dark) + rect(68, -126, 10, 124, C.dark)}</g>`
  // the body: a shape under a cloth, with the police line
  + path('M250 492Q330 470 430 480Q470 486 486 500L250 516Z', '#CFC3AB') + line('M250 492Q330 470 430 480Q470 486 486 500', C.ink, 3)
  + grain(252, 474, 230, 40, 60, '#A99B82', { r: 2, o: .5 })
  + line('M120 430L140 360M640 418L648 348M140 364Q400 400 648 352', C.clay, 3)
  + [...Array(7)].map((_, i) => ell(150 + i * 26, 424 + R(-6, 6), 12, 5, C.bone) + line(`M${139 + i * 26} ${424}q11 7 22 0`, C.dark, 1.5)).join('')
  // the single wheel track across the sand
  + line('M770 520Q560 492 300 470', '#A89272', 7, 'opacity=".9"') + line('M770 524Q560 496 300 474', '#CBB690', 3)
  + [...Array(8)].map((_, i) => ell(320 + i * 58, 476 + i * 5.6, 5, 3, '#8E7A5C')).join('')
  + smoke(700, 170, 1.1, '#9A9684', .4));

seed = 31;
A['c-nhatren'] = wrap(800, 560,
  dawnSky(150) + rect(-5, 120, 810, 450, '#C9B693') + grain(0, 128, 800, 430, 300, '#AD9770', { r: 2.4, o: .5 })
  + tinRoof(-60, 40, 920, 90, '#7B4F38', '#4F3222')
  + rect(-5, 128, 810, 14, C.dark)
  // three bays: wall, open front room, kitchen side
  + brickWall(-5, 142, 300, 300, '#9A6A4A') + rect(295, 142, 26, 300, C.dark) + rect(540, 142, 24, 300, C.dark) + rect(780, 142, 26, 300, C.dark)
  + rect(321, 142, 219, 300, '#4A3C30') + grain(325, 146, 210, 290, 90, '#6B5A48', { r: 2.6, o: .5 })
  + rect(564, 142, 216, 300, '#5A4A3A') + grain(568, 146, 208, 290, 80, '#786450', { r: 2.6, o: .45 })
  // altar glimpse in the middle bay
  + rect(360, 250, 140, 90, C.dark) + rect(372, 262, 116, 66, '#2A211A') + circ(430, 294, 22, C.glow, 'opacity=".55"') + rect(420, 236, 20, 16, C.clay)
  // the roster on the post
  + rect(206, 170, 76, 100, C.paper, 'transform="rotate(-2 244 220)"') + [0, 1, 2, 3, 4, 5].map(i => line(`M214 ${188 + i * 15}h60`, '#9A8E74', 2)).join('') + line('M214 180h60M244 180v84', '#6B5B3F', 2)
  // tea table in the open bay
  + path('M352 400L512 400L528 428L336 428Z', C.dark) + line('M344 428l-6 72M520 428l6 72', C.dark, 9)
  + [372, 410, 448, 486].map((x, i) => ell(x, 408 - (i % 2) * 6, 13, 6, C.bone) + ell(x, 405 - (i % 2) * 6, 9, 3.5, '#8E7152')).join('')
  + rect(458, 372, 26, 34, C.tin) + path('M462 372q10 -14 20 0Z', C.steel)
  + rect(390, 380, 10, 26, '#C9B693') + path('M388 380q7 -16 14 0Z', C.glow)
  // the guest room door and a pair of shoes on the step
  + rect(600, 200, 120, 200, '#3A2E24') + line('M660 200v200', '#241A13', 3) + circ(648, 306, 5, C.glow)
  + rect(-5, 442, 810, 40, '#B3A88D') + line('M-5 442h810', C.ink, 3)
  + [[214, 468], [252, 464], [290, 470], [328, 464], [366, 470], [404, 466], [442, 470]].map(([x, y], i) => path(`M${x} ${y}q16 -6 30 -2q4 1 3 6q-1 5 -5 6q-16 3 -28 -1Z`, i === 0 ? '#3A2E24' : ['#6E6450', '#8A7A5E', '#5A4A36'][i % 3]) + line(`M${x + 6} ${y + 2}q8 -6 18 -3`, '#2A211A', 2)).join('')
  + rect(-5, 482, 810, 90, '#9C8A66') + grain(0, 486, 800, 84, 120, '#7E6C4C', { r: 2.4, o: .5 })
  // the lane running from the yard out to the road
  + path('M452 482L566 482L742 560L286 560Z', '#B5A484') + grain(300, 490, 430, 70, 90, '#C7B897', { r: 2.6, o: .5 })
  + line('M478 486L358 558M540 486L676 558', '#9A8A68', 3)
  // the dog on its rope behind the kitchen, and the rain jar
  + path('M676 506q26 -34 56 -14q14 -28 30 -2l8 32l-94 8Z', '#4A3322')
  + circ(770 - 12, 492, 14, '#4A3322') + path('M752 480l-8 -16l16 6Z', '#4A3322') + circ(764, 490, 3, C.paper)
  + line('M700 512l-44 -26', '#8A7A5E', 3) + line('M688 520q-18 22 -40 24', '#4A3322', 4)
  + path('M604 512L598 456Q636 444 674 456L668 512Z', '#6E6450') + ell(636, 456, 37, 11, '#8A8070') + ell(636, 458, 28, 7, '#3E4A4C')
  + line('M598 456Q636 444 674 456', C.ink, 2.5));

seed = 41;
A['c-lo'] = wrap(800, 560,
  rect(-5, -5, 810, 570, '#241B14') + grain(0, 0, 800, 300, 90, '#3E2F22', { r: 3, o: .5 })
  + tinRoof(-50, 10, 900, 74, '#55504A', '#33302C') + rect(-5, 78, 810, 12, C.soot)
  + rect(-5, 400, 810, 170, '#3A2C20') + grain(0, 406, 800, 160, 200, '#52402F', { r: 2.6, o: .5 })
  // three chambers rising to the right
  + [[170, 420, 120], [370, 392, 140], [600, 356, 160]].map(([x, y, r], i) => {
      const d = `M${x - r} ${y + 46}Q${x - r} ${y - r * .8} ${x} ${y - r * .82}Q${x + r} ${y - r * .8} ${x + r} ${y + 46}Z`;
      return path(d, '#5A3B28') + clip(d, grain(x - r, y - r, r * 2, r * 1.9, 70, '#7A5236', { r: 3, o: .45 }) + hatch(x - r, y - r * .8, r * 2, r * 1.7, 20, C.soot, { len: 44, ang: .9, t: 2, o: .45 })) + line(d, C.soot, 4)
        + rect(x - 18, y - r * .62, 36, 30, C.soot) + (i ? rect(x - 12, y - r * .62 + 6, 24, 18, C.ember) : '');
    }).join('')
  // fire mouth at the left, open, with the log book on a nail
  + path('M64 468L64 400Q122 356 180 400L180 468Z', C.soot)
  + path('M80 468L80 412Q122 378 164 412L164 468Z', C.ember) + path('M92 468L92 424Q122 398 152 424L152 468Z', C.glow)
  + clip('M80 468L80 412Q122 378 164 412L164 468Z', grain(80, 380, 84, 90, 40, '#FFF2C6', { r: 4, o: .7 }))
  + path('M40 468L204 468L222 500L22 500Z', '#2E231A') + path('M204 480L420 540L30 556L24 486Z', C.ember, 'opacity=".18"')
  + rect(206, 300, 70, 92, C.paper, 'transform="rotate(4 240 346)"') + [0, 1, 2, 3, 4, 5].map(i => line(`M214 ${318 + i * 13}h54`, '#9A8E74', 2)).join('')
  + line('M240 296v-14', C.steel, 3) + circ(240, 282, 5, C.steel)
  // firewood stacked in tens
  + [...Array(12)].map((_, i) => { const x = 20 + (i % 4) * 58, y = 232 + Math.floor(i / 4) * 30; return rect(x, y, 54, 26, i % 2 ? '#6B4F32' : '#53391F') + line(`M${x} ${y + 13}h54`, C.soot, 2) + line(`M${x + 26} ${y}v26`, C.soot, 1.6); }).join('')
  // peep hole in the rear chamber, glowing
  + circ(600, 300, 13, C.glow) + circ(600, 300, 20, 'none', `stroke="${C.soot}" stroke-width="5"`) + path('M620 294l34 -12l-4 26Z', C.glow, 'opacity=".5"')
  // blower and its switch box
  + rect(640, 452, 80, 56, C.steel) + circ(680, 480, 18, '#3A4344') + line('M680 480l12 -14', C.tin, 3) + rect(716, 466, 40, 10, C.soot)
  + rect(742, 390, 40, 54, '#4A3322') + line('M762 404v26', C.tin, 5) + circ(762, 436, 5, C.clay)
  + smoke(380, 230, 1.2, '#55504A', .4));

// the cupboard is shut until the player has opened it
const mouldRoom = open => { seed = 53; return wrap(800, 560,
  brickWall(-5, -5, 810, 400, '#A2735A') + rect(-5, -5, 810, 30, C.dark)
  + rect(-5, 390, 810, 180, '#B9B2A2') + grain(0, 396, 800, 170, 220, '#99937F', { r: 2.2, o: .45 })
  + tinRoof(-40, -30, 900, 60, '#6E7478', '#464B4E')
  // window with dawn light
  + rect(300, 60, 150, 120, C.dark) + rect(312, 72, 126, 96, C.dawn) + line('M375 72v96M312 120h126', C.dark, 5)
  // the settling tank, left
  + path('M20 400L20 246L300 246L300 400Z', '#8E8778') + clip('M20 400L20 246L300 246L300 400Z', grain(20, 246, 280, 154, 90, '#6E6A5C', { r: 2.6, o: .5 }))
  + rect(14, 232, 292, 20, '#B6AE9C') + rect(14, 228, 292, 7, C.steel)
  + path('M34 252L288 252L288 330Q160 348 34 330Z', '#9A8E6E') + hatch(40, 256, 244, 70, 20, '#B5A98A', { len: 50, ang: .1, t: 2, o: .5 })
  + line('M14 232h292', C.ink, 3)
  // the drain down the middle of the floor
  + path('M250 560L330 404L470 404L560 560Z', '#7E7868') + [...Array(11)].map((_, i) => line(`M${338 + i * 12 - i * .4} ${410 + i * 14}L${462 + i * 8.6} ${410 + i * 14}`, '#4A4A42', 7)).join('')
  + line('M250 560L330 404M470 404L560 560', C.ink, 3)
  // plaster bucket on the pouring bench
  + rect(672, 330, 128, 20, C.wood) + line('M690 350v80M784 350v80', C.dark, 9)
  + path('M706 330L694 236L794 236L782 330Z', '#3E6B7A') + ell(744, 236, 50, 13, '#5A8A99') + ell(744, 240, 42, 9, C.plaster)
  + line('M706 330L694 236M794 236L782 330', C.ink, 2.5)
  // sacks of plaster in the corner
  + path('M152 524L140 414Q192 398 246 414L238 524Z', C.bone) + line('M140 414Q192 398 246 414', C.ink, 2.5) + path('M158 414q36 -11 72 0l-7 -18l-59 0Z', '#C9BC9E')
  + grain(142, 418, 100, 104, 50, '#C2B69A', { r: 2.4, o: .45 })
  + path('M62 524L54 448Q96 436 138 448L132 524Z', '#C7B68E') + line('M54 448Q96 436 138 448', C.ink, 2.5)
  + grain(56, 450, 82, 72, 40, '#A8966E', { r: 2.2, o: .5 })
  // the mold cabinet at the back right
  + (!open ? '<g data-tt="dong">' + rect(452, 96, 210, 300, '#6B4F32') + [462, 560].map(x => rect(x, 108, 92, 276, C.wood) + rect(x + 12, 124, 68, 110, '#7A5630') + rect(x + 12, 252, 68, 116, '#7A5630') + line(`M${x} 108h92v276h-92Z`, C.soot, 3)).join('') + rect(538, 236, 38, 30, C.steel) + circ(557, 248, 5, C.soot) + line('M557 250v9', C.soot, 4) + '</g>'
  : '<g data-tt="mo">' + rect(452, 96, 210, 300, '#6B4F32') + rect(464, 108, 186, 276, '#4A3322')
  + [0, 1, 2, 3].map(r => [0, 1, 2].map(c2 => { const k = r * 3 + c2 + 1;
    return rect(470 + c2 * 62, 114 + r * 68, 56, 62, k === 9 ? '#3E3226' : '#8A7A5E')
      + (k === 9 ? '' : ell(498 + c2 * 62, 145 + r * 68, 20, 14, C.plaster) + ell(498 + c2 * 62, 148 + r * 68, 13, 8, '#D8CDB4'))
      + txt(474 + c2 * 62, 128 + r * 68, k, 13, C.paper); }).join('')).join('')
  + '</g>')
  // hose coiled on a hook, water tap
  + circ(92, 150, 34, 'none', `stroke="#4A6B4A" stroke-width="12"`) + circ(92, 150, 20, 'none', `stroke="#4A6B4A" stroke-width="12"`)
  + line('M92 184l6 60', '#4A6B4A', 10) + rect(80, 244, 28, 18, C.steel)
  + grain(0, 400, 800, 160, 100, C.plaster, { r: 2.4, o: .35 })); };
A['c-buongkhuon'] = mouldRoom(false); A['c-buongkhuon-mo'] = mouldRoom(true);

seed = 61;
A['c-khocui'] = wrap(800, 560,
  rect(-5, -5, 810, 570, '#2E2419') + grain(0, 0, 800, 560, 160, '#453526', { r: 3, o: .45 })
  + tinRoof(-40, -20, 900, 70, '#6E6155', '#3E372F')
  + [0, 1, 2].map(i => rect(-5 + i * 300, 50, 16, 420, C.dark)).join('')
  + rect(-5, 430, 810, 140, '#3E3024') + grain(0, 436, 800, 130, 150, '#58442F', { r: 2.6, o: .5 })
  // daylight through the open doorway, right
  + path('M800 50L640 50L640 470L800 470Z', '#4A3C2C') + path('M784 66L656 66L656 456L784 456Z', C.dawn, 'opacity=".75"')
  + path('M656 456L784 456L800 520L640 520Z', C.dawn, 'opacity=".25"')
  // hooks and the raincoat behind the door
  + rect(28, 120, 180, 10, C.dark) + [60, 110, 160].map(x => line(`M${x} 130v14`, C.steel, 4)).join('')
  + path('M60 144Q44 150 40 210L52 252L52 340L120 340L120 252L132 210Q128 150 110 144Q86 134 60 144Z', '#3E6B55')
  + clip('M60 144Q44 150 40 210L52 252L52 340L120 340L120 252L132 210Q128 150 110 144Q86 134 60 144Z', hatch(40, 150, 94, 190, 16, '#2A4A3A', { len: 50, ang: 1, t: 2, o: .6 }))
  + line('M60 144Q44 150 40 210L52 252L52 340L120 340L120 252L132 210Q128 150 110 144', C.soot, 3) + path('M70 140q16 -16 32 0Z', '#2A4A3A')
  + ell(150, 200, 24, 16, '#A8906A') + ell(150, 196, 24, 14, '#C2A87C')
  // the hammock by the door
  + line('M196 196L520 214', '#3A6B7A', 4) + path('M196 196Q358 360 520 214Q360 300 196 196Z', '#3A6B7A')
  + clip('M196 196Q358 360 520 214Q360 300 196 196Z', hatch(196, 196, 330, 150, 26, '#2A4F5C', { len: 40, ang: .4, t: 2, o: .6 }))
  + line('M196 196Q358 360 520 214', C.soot, 3)
  + grain(420, 250, 110, 70, 50, '#7A8C8E', { r: 2.6, o: .5 })
  // the clay pile under sacking
  + path('M60 430Q120 306 240 310Q350 316 390 430Z', '#6B5A44') + clip('M60 430Q120 306 240 310Q350 316 390 430Z', hatch(60, 310, 330, 120, 34, '#4A3C2C', { len: 44, ang: .5, t: 2.4, o: .6 }))
  + line('M60 430Q120 306 240 310Q350 316 390 430', C.soot, 3)
  // the wheelbarrow, right, washed clean
  + path('M470 400L620 390L640 448L492 458Z', C.tin) + clip('M470 400L620 390L640 448L492 458Z', grain(470, 390, 170, 70, 40, '#C6CCCE', { r: 2.4, o: .5 }))
  + line('M470 400L620 390L640 448L492 458Z', C.soot, 3) + line('M640 420l44 -30M498 452l-24 44', C.steel, 7)
  + circ(520, 490, 30, '#3A3330') + circ(520, 490, 12, C.steel) + line('M494 478l-24 -18', C.steel, 5)
  // stacked spare firewood
  + [...Array(8)].map((_, i) => { const x = 300 + (i % 2) * 58, y = 212 + Math.floor(i / 2) * 28; return rect(x, y, 54, 24, i % 2 ? '#6B4F32' : '#53391F') + line(`M${x} ${y + 12}h54`, C.soot, 2); }).join(''));

seed = 71;
A['c-phongbay'] = wrap(800, 560,
  rect(-5, -5, 810, 420, '#B5A286') + grain(0, 0, 800, 420, 200, '#96836A', { r: 2.4, o: .5 })
  + rect(-5, 400, 810, 170, '#7E6B52') + [430, 468, 516].map(y => line(`M-5 ${y}h810`, '#5A4A36', 3)).join('') + grain(0, 404, 800, 160, 140, '#96836A', { r: 2.4, o: .45 })
  + rect(-5, -5, 810, 26, C.dark)
  // window, left
  + rect(40, 70, 130, 130, C.dark) + rect(52, 82, 106, 106, C.dawn) + line('M105 82v106M52 135h106', C.dark, 5)
  // the bamboo bed: headboard, mat, pillow, and the dark space underneath
  + rect(140, 296, 290, 104, '#3A2E24', 'opacity=".22"')
  + rect(110, 206, 18, 56, '#8A6B42') + [0, 1, 2].map(i => line(`M${119 + i * 9} 212v44`, '#A8865A', 4)).join('')
  + rect(120, 250, 330, 24, '#C2A87C') + clip('M120 250h330v24h-330Z', hatch(120, 250, 330, 24, 20, '#9A8056', { len: 26, ang: 0, t: 2, o: .6 }))
  + rect(124, 240, 322, 11, '#D8C89A') + clip('M124 240h322v11h-322Z', hatch(124, 240, 322, 11, 24, '#B09A68', { len: 14, ang: 0, t: 1.6, o: .7 }))
  + line('M136 274v126M430 274v126', '#8A6B42', 10) + line('M120 250h330', C.ink, 3) + line('M124 240h322', C.ink, 2)
  + path('M152 240L150 214Q150 204 164 203L256 198Q268 198 268 208L270 240Z', C.paper)
  + line('M150 214Q150 204 164 203L256 198Q268 198 268 208', C.ink, 2.5) + line('M160 236q54 -14 102 -6', '#C2B89C', 2.5)
  + grain(152, 204, 116, 36, 26, '#D6CCB2', { r: 2, o: .5 })
  + path('M300 240L298 218L404 214L408 240Z', '#8A9A86') + line('M298 218L404 214', C.ink, 2) + line('M302 228L406 224', '#6E7E6A', 2.5)
  // things under the bed
  + path('M300 400L296 350L372 346L378 400Z', '#C9BC9E', 'transform="rotate(-4 338 374)"') + line('M296 350L372 346', '#8A7A5E', 2.5)
  + [[200, 380], [240, 386]].map(([x, y]) => ell(x, y, 22, 12, '#6E6450') + line(`M${x - 22} ${y}q22 14 44 0`, C.dark, 2)).join('')
  // the tool table, standing against the wall
  + rect(452, 226, 268, 18, C.wood) + line('M472 244v158M700 244v158', C.dark, 8) + line('M452 226h268', C.ink, 2.5)
  + [492, 520, 548].map((x, i) => line(`M${x} 226l0 -${38 + i * 8}`, C.steel, 4) + path(`M${x - 5} ${188 - i * 8}l10 0l-5 -16Z`, C.steel)).join('')
  + ell(624, 216, 44, 13, '#8A7A5E') + ell(624, 210, 44, 11, '#A8966E') + line('M580 216q44 17 88 0', C.dark, 2)
  + rect(452, 192, 54, 30, C.bone) + [0, 1, 2].map(i => rect(458 + i * 16, 198, 10, 18, [C.clay, C.moss, C.glow][i])).join('')
  // the trunk, in front of the table
  + rect(584, 272, 216, 134, '#6B4F32') + rect(596, 284, 192, 110, '#4A3322') + rect(584, 316, 216, 16, C.steel) + rect(674, 332, 36, 26, C.steel) + line('M584 272h216', C.ink, 3));

seed = 83;
A['c-phonggiay'] = wrap(800, 560,
  rect(-5, -5, 810, 400, '#CFC3A8') + grain(0, 0, 800, 400, 180, '#AFA287', { r: 2.4, o: .5 })
  + rect(-5, 380, 810, 190, '#8A7A5E') + grain(0, 386, 800, 180, 160, '#6E6048', { r: 2.4, o: .45 })
  + rect(-5, -5, 810, 24, C.dark) + rect(-5, 370, 810, 14, C.dark)
  // framed photograph on the wall
  + rect(560, 60, 180, 150, C.dark) + rect(574, 74, 152, 122, '#9A947F')
  + rect(574, 74, 152, 122, '#9A947F') + grain(576, 76, 148, 118, 60, '#BDB69E', { r: 2.2, o: .5 })
  + path('M618 196L614 140Q650 130 686 140L682 196Z', '#6E6450') + ell(650, 138, 36, 10, '#8A7A5E')
  + path('M600 196q14 -46 30 -42l-4 42Z', '#3E3328')
  // the desk
  + rect(60, 250, 420, 26, C.wood) + clip('M60 250h420v26h-420Z', hatch(60, 250, 420, 26, 24, '#6B5134', { len: 30, ang: 0, t: 2, o: .5 }))
  + rect(74, 276, 392, 130, '#6B5134') + line('M60 250h420', C.ink, 3)
  + [0, 1, 2].map(i => rect(90, 290 + i * 40, 360, 32, '#5A4228') + rect(250, 298 + i * 40, 40, 14, C.steel)).join('')
  // ledgers on the desk
  + path('M150 250L146 198L270 194L276 250Z', '#8A4A33') + line('M146 198L270 194', C.ink, 2.5) + rect(152, 206, 110, 12, C.bone)
  + path('M300 250L298 212L394 208L398 250Z', '#4A5A6B') + line('M298 212L394 208', C.ink, 2.5)
  // an open ledger with columns
  + path('M470 406L740 396L760 452L488 462Z', C.paper) + line('M470 406L740 396L760 452L488 462Z', C.ink, 2.5)
  + [0, 1, 2, 3].map(i => line(`M496 ${418 + i * 11}L744 ${409 + i * 11}`, '#A89A7C', 2)).join('') + line('M610 400v58', '#A89A7C', 2)
  // table fan
  + circ(600, 300, 48, '#4A5A5C') + circ(600, 300, 40, '#2E3A3C') + [0, 1, 2].map(i => path(`M600 300L${600 + 34 * Math.cos(i * 2.1)} ${300 + 34 * Math.sin(i * 2.1)}L${600 + 30 * Math.cos(i * 2.1 + .8)} ${300 + 30 * Math.sin(i * 2.1 + .8)}Z`, C.tin)).join('') + rect(588, 348, 24, 40, '#4A5A5C') + ell(600, 390, 34, 10, '#3E4A4C'));

seed = 97;
A['c-hotro'] = wrap(800, 560,
  dawnSky(150)
  // the far bank, across the river
  + path('M-5 118Q180 96 360 126Q540 156 805 112L805 196L-5 196Z', C.pine)
  + hatch(0, 104, 800, 88, 34, '#445A45', { len: 44, ang: .3, t: 2.4, o: .55 })
  // the river, a band across the middle
  + rect(-5, 186, 810, 152, C.river)
  + hatch(0, 192, 800, 142, 40, '#8FB0A6', { len: 72, ang: .04, t: 2.2, o: .45 })
  + line('M-5 190h810', C.deep, 3)
  // the near bank, wet where the water has risen
  + path('M-5 560L-5 330Q220 346 430 330Q620 316 805 332L805 560Z', '#7E7466')
  + clip('M-5 560L-5 330Q220 346 430 330Q620 316 805 332L805 560Z', grain(0, 326, 800, 240, 300, '#948972', { r: 2.6, o: .5 }))
  + path('M-5 356L-5 330Q220 346 430 330Q620 316 805 332L805 356Q600 340 420 354Q220 370 -5 356Z', '#5E5848')
  + line('M-5 330Q220 346 430 330Q620 316 805 332', C.ink, 3)
  // the ash pit, foreground
  + ell(270, 462, 232, 104, '#6E6A5E')
  + clip('M38 462a232 104 0 1 0 464 0a232 104 0 1 0 -464 0', grain(40, 360, 460, 206, 260, '#8A8778', { r: 3, o: .5 }) + hatch(40, 380, 460, 180, 26, '#4A4A42', { len: 46, ang: .35, t: 2, o: .35 }))
  + ell(270, 462, 232, 104, 'none', `stroke="${C.ink}" stroke-width="3"`)
  + ell(270, 450, 206, 88, 'none', `stroke="#5A5648" stroke-width="2.5" stroke-dasharray="14 10"`)
  // ash raked loose near the rim, on the kiln side
  + grain(120, 372, 170, 72, 110, '#C2BCA6', { r: 3.4, o: .7 })
  + grain(150, 384, 110, 48, 50, '#8E8878', { r: 2.6, o: .6 })
  // the landing: planks out over the water, two boats tied up
  + path('M604 344L688 268L712 272L636 348Z', C.wood)
  + [0, 1, 2, 3, 4].map(i => line(`M${614 + i * 18} ${336 - i * 16}l22 4`, '#6B5134', 3)).join('')
  + line('M612 338v34M690 272v26', C.dark, 7)
  + path('M700 252Q752 236 792 254Q764 284 724 284Q702 272 700 252Z', '#3E5A4A') + line('M700 252Q752 236 792 254', C.plaster, 3.5)
  + path('M736 246l2 -26l34 12l-34 10Z', C.bone)
  + path('M560 282Q616 266 658 284Q630 312 590 312Q564 300 560 282Z', '#4A4238') + line('M560 282Q616 266 658 284', C.plaster, 3.5)
  // the kiln's back wall at the left edge, and the path trodden down to the pit
  + path('M-5 348L-5 164L124 164Q164 256 142 348Z', '#5A3B28')
  + clip('M-5 348L-5 164L124 164Q164 256 142 348Z', grain(0, 164, 150, 184, 50, '#7A5236', { r: 2.8, o: .45 }))
  + line('M124 164Q164 256 142 348', C.soot, 4) + smoke(76, 154, 1, '#9A9684', .4)
  + path('M132 352Q180 384 206 420L160 420Q130 384 108 352Z', '#9A9078')
  + grain(110, 352, 100, 70, 40, '#B0A68C', { r: 2.4, o: .5 }));

// ---------------- PORTRAITS 360x440, six expressions each
// calm, guarded, alarmed, broken, angry, crushed. bi / bo = inner / outer end of the brow, minus is up
const MOODS = ['binh', 'canh', 'dong', 'vo', 'gan', 'guc'];
const MO = {
  binh: { lid: 0, py: 0, bi: 0, bo: 0, bw: 0, tilt: 0, sweat: 0 },
  canh: { lid: 6, py: 0, bi: 4, bo: -2, bw: 1, tilt: -2, sweat: 0 },
  dong: { lid: -5, py: -2, bi: -11, bo: 4, bw: 1, tilt: -3, sweat: 1 },
  vo: { lid: 8, py: 4, bi: -10, bo: 6, bw: -.5, tilt: 4, sweat: 0 },
  gan: { lid: 2, py: 0, bi: 13, bo: -7, bw: 3, tilt: -3, sweat: 0, flush: 1 },
  guc: { lid: 15, py: 9, bi: -12, bo: 7, bw: -.5, tilt: 7, sweat: 0, tear: 1 },
};
const mouths = {
  binh: (x, y, c) => line(`M${x - 26} ${y}Q${x} ${y + 7} ${x + 26} ${y - 1}`, c, 5),
  canh: (x, y, c) => line(`M${x - 25} ${y + 1}L${x + 25} ${y - 2}`, c, 5.5) + line(`M${x - 25} ${y + 1}q4 -5 8 -3M${x + 25} ${y - 2}q-4 -5 -8 -3`, c, 3, 'opacity=".7"'),
  dong: (x, y, c) => path(`M${x - 24} ${y - 2}Q${x} ${y + 4} ${x + 24} ${y - 3}Q${x} ${y + 20} ${x - 24} ${y - 2}Z`, '#5A1F18') + line(`M${x - 24} ${y - 2}Q${x} ${y + 4} ${x + 24} ${y - 3}`, c, 4),
  // teeth shut, corners pulled down
  gan: (x, y, c) => path(`M${x - 27} ${y + 3}Q${x} ${y - 8} ${x + 27} ${y + 2}Q${x} ${y + 9} ${x - 27} ${y + 3}Z`, '#F0E4D0') + line(`M${x - 14} ${y - 3}v7M${x} ${y - 4}v9M${x + 14} ${y - 3}v7`, '#9A7A5E', 1.8) + line(`M${x - 28} ${y + 4}Q${x} ${y - 9} ${x + 28} ${y + 3}Q${x} ${y + 10} ${x - 28} ${y + 4}`, c, 4) + line(`M${x - 34} ${y + 10}l7 -7M${x + 34} ${y + 9}l-7 -7`, c, 3),
  guc: (x, y, c) => line(`M${x - 22} ${y + 6}Q${x} ${y - 7} ${x + 22} ${y + 5}`, c, 5) + line(`M${x - 12} ${y + 15}q12 5 24 0`, c, 2.4, 'opacity=".6"'),
  vo: (x, y, c) => path(`M${x - 17} ${y + 2}Q${x} ${y - 2} ${x + 17} ${y + 1}Q${x} ${y + 16} ${x - 17} ${y + 2}Z`, '#4A1A14') + line(`M${x - 22} ${y - 2}q6 6 12 5M${x + 22} ${y - 3}q-6 6 -12 5`, c, 3, 'opacity=".8"'),
};

// o: skin, sh (shade), hi (light), bg, bg2, hair, jaw, cheek, chin, crown, body, hairBack, hairFront, over, lines, look, age
// Light falls from the upper left, so the modelling is the same on every face of the set.
const person = (o, mood) => {
  seed = o.s + MOODS.indexOf(mood) * 13;
  const m = MO[mood], { skin = C.skin, sh = C.skin2, hi = '#F2D7B2', bg = C.ash, bg2 = C.bone, hair = C.soot } = o;
  const jaw = o.jaw || 66, cheek = o.cheek || 84, chin = o.chin || 304, crown = o.crown || 92;
  const ey = (o.ey || 194) + m.py, ex = o.ex || 36, look = o.look || 0, age = o.age || 0;
  const cx = 180;
  const head = `M${cx - cheek} 168Q${cx - cheek - 3} ${crown} ${cx} ${crown - 10}Q${cx + cheek + 3} ${crown} ${cx + cheek} 168Q${cx + cheek + 2} 232 ${cx + jaw} 262Q${cx + 30} ${chin + 8} ${cx} ${chin + 8}Q${cx - 30} ${chin + 8} ${cx - jaw} 262Q${cx - cheek - 2} 232 ${cx - cheek} 168Z`;
  // lit plane on the left, form shadow down the right cheek and under the jaw
  const lit = `M${cx - cheek - 10} 146Q${cx - cheek * .5} ${crown - 10} ${cx - 6} ${crown + 18}Q${cx - 16} ${ey + 8} ${cx - 42} ${ey + 44}Q${cx - 64} ${ey + 30} ${cx - cheek - 10} ${ey - 26}Z`;
  const shade = `M${cx + 6} ${crown - 16}Q${cx + cheek * .62} ${crown + 32} ${cx + cheek * .5} 198Q${cx + cheek * .34} 238 ${cx + jaw * .72} 272Q${cx + 22} ${chin + 2} ${cx - 8} ${chin + 10}L${cx + cheek + 12} ${chin + 10}L${cx + cheek + 12} ${crown - 34}Z`;
  const core = `M${cx + cheek * .72} ${crown + 24}Q${cx + cheek * .99} 178 ${cx + cheek * .82} 234Q${cx + cheek * .7} 266 ${cx + jaw * .9} 286L${cx + cheek + 12} 286L${cx + cheek + 12} ${crown + 10}Z`;
  const eye = x => {
    if (m.lid >= 13) return ell(x, ey + 2, 22, 11, sh, 'opacity=".22"') + line(`M${x - 21} ${ey}Q${x} ${ey + 13} ${x + 21} ${ey - 1}`, C.soot, 5) + line(`M${x - 17} ${ey + 14}Q${x} ${ey + 20} ${x + 17} ${ey + 13}`, '#9A6A48', 2.2, 'opacity=".7"') + line(`M${x - 13} ${ey + 7}l-3 6M${x + 13} ${ey + 6}l3 6`, C.soot, 2.4);
    const op = 15 - m.lid, lidTop = `M${x - 21} ${ey + 1}Q${x} ${ey - op - 1} ${x + 21} ${ey}`;
    const ball = `M${x - 20} ${ey}Q${x} ${ey - op} ${x + 20} ${ey}Q${x} ${ey + 11 - m.lid * .3} ${x - 20} ${ey}Z`;
    const iy = ey - 1 + (mood === 'vo' ? 4 : mood === 'dong' ? -1 : 0);
    return path(ball, '#F2EBDC')
      + clip(ball, ell(x, ey - op - 4, 24, 12, sh, 'opacity=".3"')
        + circ(x + look, iy, 8.6, '#33200F') + circ(x + look, iy, 3.6, C.soot) + circ(x + look - 2.8, iy - 3.2, 1.9, C.paper)
        + circ(x + look, iy, 8.6, 'none', `stroke="${C.soot}" stroke-width="1.6" opacity=".6"`))
      + line(lidTop, C.soot, 4.6) + line(`M${x + 12} ${ey - op * .52}q8 2 10 5`, C.soot, 3.4)
      + line(`M${x - 17} ${ey + 11}Q${x} ${ey + 15} ${x + 17} ${ey + 10}`, '#9A6A48', 2.4)
      + line(`M${x - 19} ${ey - op - 5}Q${x} ${ey - op - 12} ${x + 19} ${ey - op - 6}`, '#9A6A48', 2, 'opacity=".55"')
      + (mood === 'vo' || age >= .5 ? line(`M${x - 16} ${ey + 17}Q${x} ${ey + 22} ${x + 16} ${ey + 16}`, '#9A6A48', 2.2, 'opacity=".7"') : '')
      + (age >= .5 ? line(`M${x + (x > cx ? 24 : -24)} ${ey + 2}l${x > cx ? 9 : -9} -6M${x + (x > cx ? 24 : -24)} ${ey + 8}l${x > cx ? 10 : -10} 1`, '#9A6A48', 1.8, 'opacity=".5"') : '');
  };
  const brow = (x, d) => line(`M${x - 23 * d} ${ey - 26 + (d > 0 ? m.bo : m.bi)}Q${x} ${ey - 37 + (m.bi + m.bo) / 2} ${x + 23 * d} ${ey - 27 + (d > 0 ? m.bi : m.bo)}`, o.browc || hair, (o.bw || 7) + m.bw);
  const nose = path(`M${cx + 2} ${ey + 8}Q${cx + 11} ${ey + 30} ${cx + 16} ${ey + 43}Q${cx + 6} ${ey + 51} ${cx - 7} ${ey + 46}Q${cx + 7} ${ey + 40} ${cx + 6} ${ey + 22}Z`, sh, 'opacity=".22"')
    + line(`M${cx + 3} ${ey + 4}Q${cx + 9} ${ey + 30} ${cx + 13} ${ey + 42}Q${cx + 3} ${ey + 51} ${cx - 10} ${ey + 44}`, '#8A5B3C', 3.8)
    + (mood === 'dong' ? line(`M${cx + 14} ${ey + 44}q6 -4 7 -10M${cx - 11} ${ey + 46}q-6 -4 -7 -10`, '#8A5B3C', 2.6) : '');
  const my = ey + 74;
  const tense = mood === 'canh' || mood === 'dong' ? line(`M${cx - 40} ${my - 12}q-8 14 -4 26M${cx + 40} ${my - 13}q8 14 4 26`, '#8A5B3C', 2.6, 'opacity=".75"') : '';
  const old = (age ? line(`M${cx - 34} ${my - 20}q-10 16 -6 32M${cx + 34} ${my - 21}q10 16 6 32`, '#9A6A48', 2.6, `opacity="${(.16 + age * .46).toFixed(2)}"`) : '')
    + (age >= .5 ? line(`M${cx - 38} ${crown + 64}q38 -11 76 -1M${cx - 34} ${crown + 78}q34 -9 68 0`, '#9A6A48', 2.2, `opacity="${(.1 + age * .3).toFixed(2)}"`) : '');
  const sweat = m.sweat ? [[cx - cheek + 16, 150], [cx + cheek - 22, 176], [cx + cheek - 12, 134]].map(([x, y]) => path(`M${x} ${y}q7 10 0 18q-7 -8 0 -18Z`, '#CFE2E6', 'opacity=".9"')).join('') : '';
  const red = m.flush ? ell(cx - 50, ey + 34, 30, 20, C.clay, 'opacity=".34"') + ell(cx + 50, ey + 34, 30, 20, C.clay, 'opacity=".34"') + ell(cx, crown + 40, 60, 24, C.clay, 'opacity=".16"') + line(`M${cx - 7} ${ey - 24}l3 14M${cx + 8} ${ey - 25}l-3 14`, '#8A5B3C', 3) : '';
  const tears = m.tear ? [-1, 1].map(d => line(`M${cx + d * (ex + 4)} ${ey + 16}q${d * 5} 22 ${d * 2} 46`, '#CFE2E6', 4.5, 'opacity=".9"')).join('') : '';
  const face = path(head, skin)
    + clip(head, path(lit, hi, 'opacity=".42"') + path(shade, sh, 'opacity=".26"') + path(core, sh, 'opacity=".14"')
      + ell(cx - ex, ey - 7, 25, 13, sh, 'opacity=".12"') + ell(cx + ex, ey - 7, 25, 13, sh, 'opacity=".16"')
      + ell(cx, my + 15, 15, 6, sh, 'opacity=".16"') + (o.faceIn || '') + red)
    + eye(cx - ex) + eye(cx + ex) + brow(cx - ex, -1) + brow(cx + ex, 1) + nose + mouths[mood](cx, my, C.blood) + tense + old + (o.lines || '') + sweat + tears
    + line(head, C.soot, 3.4);
  const ear = d => ell(cx + d * (cheek + 2), 206, 12, 22, d < 0 ? skin : sh) + line(`M${cx + d * (cheek + 2)} 196q${d * 5} 8 0 16`, '#9A6A48', 2, 'opacity=".6"');
  return wrap(360, 440,
    rect(-5, -5, 370, 450, bg) + ell(180, 250, 168, 196, bg2, 'opacity=".34"') + grain(0, 0, 360, 440, 130, bg2, { r: 3, o: .45 }) + grain(0, 300, 360, 140, 50, C.soot, { r: 2.6, o: .12 }) + (o.back || '')
    + `<g transform="rotate(${m.tilt} 180 330)">`
    + (o.hairBack || '')
    + path(`M${cx - 38} 262L${cx - 40} 344L${cx + 40} 344L${cx + 38} 262Z`, skin)
    + path(`M${cx - 38} 268Q${cx} ${chin + 30} ${cx + 38} 268L${cx + 40} 344L${cx - 40} 344Z`, sh, 'opacity=".55"')
    + (m.flush ? path(`M${cx - 38} 268Q${cx} ${chin + 30} ${cx + 38} 268L${cx + 40} 344L${cx - 40} 344Z`, C.clay, 'opacity=".5"') : '')
    + (o.body || '')
    + ear(-1) + ear(1)
    + face + (o.hairFront || '') + (o.over || '')
    + '</g>', 2.2);
};
const shoulders = (c, sh2) => path('M16 452Q22 356 104 336L140 322Q180 368 220 322L256 336Q338 356 344 452Z', c)
  + clip('M16 452Q22 356 104 336L140 322Q180 368 220 322L256 336Q338 356 344 452Z',
    path('M180 330Q240 336 268 452L344 452Q338 356 256 336L220 322Q200 352 180 330Z', C.soot, 'opacity=".22"')
    + hatch(16, 330, 330, 120, 16, sh2 || C.soot, { len: 46, ang: .7, t: 2.2, o: .3 }));

const FOLK = {
  'p-sau': { s: 5, age: 1, skin: '#D9B188', sh: '#A2714A', bg: '#8A8F74', bg2: '#B2B596', jaw: 58, cheek: 78, chin: 300, browc: '#4A4038', bw: 6, look: -1,
    body: shoulders('#3A3A44', '#5A5A66') + path('M140 322Q180 372 220 322L232 332Q180 394 128 332Z', '#D6CDBA') + line('M136 330Q180 380 224 330', '#9A9284', 2.6),
    hairBack: path('M92 214Q68 78 180 72Q292 78 268 214Q280 280 248 294Q260 226 252 182L108 182Q100 226 112 294Q80 280 92 214Z', '#2A2622'),
    hairFront: (d => path(d, '#2A2622') + clip(d, hatch(104, 86, 152, 46, 16, '#6E655A', { len: 54, ang: .12, t: 2, o: .5 })) + line('M180 104v44', '#8A8276', 2, 'opacity=".5"'))('M102 198Q98 104 180 98Q262 104 258 198Q246 142 212 134Q180 152 148 134Q114 142 102 198Z'),
    lines: line('M128 212Q144 220 160 212M200 212Q216 220 232 212', '#A8714A', 2.6, 'opacity=".55"') },
  'p-chuong': { s: 12, age: 0.2, skin: '#DDB289', sh: '#A2714A', bg: '#6E7F86', bg2: '#9AADB2', jaw: 70, cheek: 86, chin: 310, bw: 8,
    body: shoulders('#3E4A52', '#232C32') + path('M140 322L180 372L138 400L108 338Z', '#E6E0CE') + path('M220 322L180 372L222 400L252 338Z', '#C6C0AE') + rect(262, 382, 8, 54, C.glow) + rect(276, 376, 8, 58, '#3E6B55'),
    hairFront: path('M98 186Q86 86 190 80Q278 86 266 186Q258 140 244 128Q192 134 142 106Q116 132 98 186Z', '#1C1812') + clip('M98 186Q86 86 190 80Q278 86 266 186Q258 140 244 128Q192 134 142 106Q116 132 98 186Z', hatch(120, 88, 128, 36, 12, '#5A5047', { len: 70, ang: .18, t: 2, o: .5 })),
    lines: line('M132 232q8 8 20 8M208 240q12 0 20 -8', '#8A5B3C', 2.4, 'opacity=".6"') },
  'p-tam': { s: 8, age: 0.6, skin: '#C08354', sh: '#8A5631', bg: '#8A6B4A', bg2: '#B59070', jaw: 72, cheek: 88, chin: 306, browc: '#2A2218', bw: 9, look: 1,
    body: shoulders('#4A5A42', '#2A3A28') + path('M140 322Q180 366 220 322L228 330Q180 386 132 330Z', '#9A4A34'),
    hairFront: path('M96 180Q84 92 180 84Q276 92 264 180Q250 120 180 116Q110 120 96 180Z', '#2A2218') + clip('M96 180Q84 92 180 84Q276 92 264 180Q250 120 180 116Q110 120 96 180Z', hatch(110, 92, 140, 34, 16, '#8A8072', { len: 48, ang: -.2, t: 2.2, o: .6 })),
    lines: line('M104 222q14 6 26 -2M230 220q-14 6 -26 -2M124 250Q116 268 124 284M236 250Q244 268 236 284M118 140Q180 128 242 140', '#7A4A28', 3, 'opacity=".7"') },
  'p-tham': { s: 9, age: 0.15, skin: '#E0B98F', sh: '#AB7B52', bg: '#7E8A6E', bg2: '#AAB592', jaw: 58, cheek: 78, chin: 296, bw: 6,
    body: shoulders('#6B4F6B', '#3E2E3E') + path('M140 322L180 366L142 392L112 334Z', '#E6D9BC') + path('M220 322L180 366L218 392L248 334Z', '#CFC3A8'),
    hairBack: ell(270, 178, 40, 37, '#241E18') + line('M270 178m-26 0a26 26 0 1 0 52 0a26 26 0 1 0 -52 0', '#4A4038', 2.4, 'opacity=".6"')
      + path('M100 206Q84 84 180 80Q276 84 262 168Q250 132 180 126Q112 132 100 206Z', '#241E18'),
    hairFront: (d => path(d, '#241E18') + clip(d, hatch(104, 82, 152, 56, 11, '#6B5F52', { len: 72, ang: .62, t: 2, o: .55 })))('M100 200Q92 100 180 94Q268 100 260 200Q252 150 244 140Q180 128 116 140Q108 150 100 200Z')
      + line('M118 142Q180 122 242 142', '#6B5F52', 2.4, 'opacity=".5"') },
  'p-nghia': { s: 14, skin: '#DFB184', sh: '#A2714A', bg: '#A89670', bg2: '#C9BA94', jaw: 54, cheek: 76, chin: 294, bw: 6, look: 2,
    body: shoulders('#5A6B7A', '#36414A') + path('M140 322Q180 368 220 322L212 436L148 436Z', '#E6E0CE'),
    hairFront: path('M98 192Q78 80 172 74Q200 54 230 78Q286 92 264 194Q256 150 234 132Q216 156 184 132Q172 160 142 138Q124 162 98 192Z', '#15120E') + clip('M98 192Q78 80 172 74Q200 54 230 78Q286 92 264 194Q256 150 234 132Q216 156 184 132Q172 160 142 138Q124 162 98 192Z', hatch(120, 84, 124, 44, 14, '#4A433A', { len: 46, ang: -.35, t: 2.2, o: .5 })) },
  'p-ky': { s: 10, age: 0.5, skin: '#D9B894', sh: '#A2795A', bg: '#6B6B7A', bg2: '#9A9AAA', jaw: 64, cheek: 82, chin: 302, bw: 6,
    body: shoulders('#D6D0C2', '#9A947F') + path('M140 322L180 366L146 402L112 336Z', '#F4EFE2') + path('M220 322L180 366L214 402L248 336Z', '#DCD6C6') + line('M126 336Q118 396 152 424M234 336Q242 396 208 424', C.soot, 5) + path('M164 368l32 0l-4 40l-24 0Z', '#6B2A28'),
    hairFront: path('M100 180Q92 94 180 88Q268 94 260 180Q244 128 180 122Q116 128 100 180Z', '#4A4440') + clip('M100 180Q92 94 180 88Q268 94 260 180Q244 128 180 122Q116 128 100 180Z', hatch(112, 92, 136, 32, 18, '#C2BDB2', { len: 50, ang: .1, t: 2.2, o: .65 })),
    over: `<g fill="none" stroke="${C.soot}" stroke-width="5"><rect x="118" y="174" width="52" height="40" rx="13"/><rect x="190" y="174" width="52" height="40" rx="13"/><path d="M170 186q10 -6 20 0M118 186l-22 -5M242 186l22 -5"/></g><g fill="#F7C551" opacity=".5"><rect x="120" y="176" width="48" height="12"/><rect x="192" y="176" width="48" height="12"/></g>` },
  'p-lua': { s: 11, age: 0.2, skin: '#E2BC94', sh: '#AB7F58', bg: '#8A7A86', bg2: '#B2A4AE', jaw: 56, cheek: 77, chin: 294, bw: 5,
    body: shoulders('#2E3A3E', '#4A5A5E') + path('M140 322Q180 366 220 322L230 330Q180 392 130 330Z', '#E6E0CE'),
    hairBack: path('M92 216Q74 74 180 70Q286 74 268 216L256 300L104 300Z', '#1C1813'),
    hairFront: path('M102 198Q98 100 180 94Q262 100 258 198Q244 134 208 120Q150 112 124 148Q108 168 102 198Z', '#1C1813')
      + path('M104 240q-14 62 6 112l34 -6q-22 -48 -12 -100Z', '#1C1813')
      + [0, 1, 2].map(i => line(`M${110 - i * 2} ${270 + i * 26}q16 10 32 4`, '#4A4038', 2.4, 'opacity=".55"')).join('')
      + path('M246 232q16 50 2 86l-14 -10q10 -36 0 -70Z', '#1C1813') },
  'p-man': { s: 15, age: 0.6, skin: '#D9A775', sh: '#A2714A', bg: '#6B7A5A', bg2: '#9AAA86', jaw: 68, cheek: 84, chin: 302, bw: 7,
    body: shoulders('#3E5236', '#243220') + path('M140 322L180 366L144 396L110 334Z', '#4A6B3E') + path('M220 322L180 366L216 396L250 334Z', '#36512C') + rect(104, 356, 30, 12, C.clay) + rect(226, 356, 30, 12, C.clay),
    hairFront: path('M94 178Q86 86 180 80Q274 86 266 178Q180 136 94 178Z', '#3E5236') + path('M86 180Q180 134 274 180L262 196Q180 158 98 196Z', C.soot) + circ(180, 112, 13, C.clay) + path('M180 102l4 8l8 0l-6 6l2 8l-8 -5l-8 5l2 -8l-6 -6l8 0Z', C.glow),
    lines: line('M110 228q16 6 28 -2M222 226q-16 6 -28 -2', '#8A5B3C', 2.4, 'opacity=".55"') },
  'p-bay': { s: 6, age: 1, skin: '#C9966A', sh: '#8E5F3C', bg: '#7A7A6B', bg2: '#A8A896', jaw: 66, cheek: 82, chin: 306, browc: '#D6D0C2', bw: 8, look: 0,
    body: shoulders('#5A4A3A', '#362C22') + path('M140 322Q180 366 220 322L228 330Q180 386 132 330Z', '#8A7A5E'),
    hairFront: path('M96 182Q88 94 180 88Q272 94 264 182Q248 128 180 124Q112 128 96 182Z', '#D6D0C2') + clip('M96 182Q88 94 180 88Q272 94 264 182Q248 128 180 124Q112 128 96 182Z', hatch(110, 96, 140, 34, 18, '#8A8478', { len: 50, ang: .1, t: 2, o: .6 })),
    lines: line('M104 224q14 6 26 -2M230 222q-14 6 -26 -2M122 248Q114 268 122 286M238 248Q246 268 238 286M116 146Q180 134 244 146M122 164Q180 152 238 164', '#8A5B3C', 2.8, 'opacity=".7"') },
};
for (const k in FOLK) for (const m of MOODS) A[k + '-' + m] = person(FOLK[k], m);

// ---------------- ITEMS 480x320
const item = (bg, body) => wrap(480, 320, rect(-5, -5, 490, 330, bg) + grain(0, 0, 480, 320, 90, C.paper, { r: 2.6, o: .3 }) + body, 2);
const IT = (id, s, bg, fn) => { seed = s; A['v-' + id] = item(bg, fn()); };
// labels belong to the redrawn pictures (see the label rules in ../check.js); the first versions below go without
const tag = () => '';
const arrow = (d) => line(d, C.clay, 4) + '';

IT('aobay', 21, '#8A8F74', () => path('M150 60Q240 30 330 60L352 120L318 136L322 280Q240 300 158 280L162 136L128 120Z', '#6B4F32')
  + clip('M150 60Q240 30 330 60L352 120L318 136L322 280Q240 300 158 280L162 136L128 120Z', hatch(130, 60, 230, 230, 30, '#4A3322', { len: 50, ang: .9, t: 2, o: .5 }))
  + path('M196 62Q240 118 284 62Q240 86 196 62Z', '#4A3322')
  + path('M172 110Q250 96 300 128Q310 186 286 214Q220 226 180 196Q164 150 172 110Z', C.plaster)
  + clip('M172 110Q250 96 300 128Q310 186 286 214Q220 226 180 196Q164 150 172 110Z', [...Array(9)].map((_, i) => rect(170 + i * 16, 100, 7, 130, '#C2BCA8')).join(''))
  + line('M172 110Q250 96 300 128Q310 186 286 214Q220 226 180 196Q164 150 172 110Z', '#9A947F', 3)
  + line('M150 60Q240 30 330 60L352 120L318 136L322 280Q240 300 158 280L162 136L128 120Z', C.soot, 3)
  + tag(24, 36, 'vai trái') + line('M100 60L176 120', C.clay, 4) + tag(330, 250, '2 phân', 100) + line('M330 262L306 222', C.clay, 4));

IT('taybay', 22, '#A8A896', () => [0, 1].map(k => `<g transform="translate(${90 + k * 190} 60)">`
  + path('M0 120Q-10 60 20 24Q44 0 70 18Q96 0 110 30Q130 70 118 130Q110 180 60 186Q14 180 0 120Z', C.skin)
  + clip('M0 120Q-10 60 20 24Q44 0 70 18Q96 0 110 30Q130 70 118 130Q110 180 60 186Q14 180 0 120Z', hatch(0, 20, 120, 160, 14, '#B98A62', { len: 30, ang: 1.1, t: 1.8, o: .4 }))
  + [14, 44, 74, 102].map((x, i) => path(`M${x} ${30 - (i === 0 || i === 3 ? -10 : 0)}q7 -16 14 0l0 30l-14 0Z`, C.plaster)).join('')
  + line('M0 120Q-10 60 20 24Q44 0 70 18Q96 0 110 30Q130 70 118 130Q110 180 60 186Q14 180 0 120Z', C.soot, 3)
  + line('M26 196L96 196M26 206L96 206', '#7A3B30', 9, 'opacity=".55"')
  + '</g>').join('') + tag(28, 250, 'kẽ móng: thạch cao', 240) + tag(300, 24, 'vệt bầm', 110));

IT('depbay', 23, '#9AA089', () => `<g transform="translate(240 170) rotate(-6)">`
  + path('M-150 -40Q-60 -60 60 -52Q150 -46 150 0Q150 44 50 50Q-70 56 -150 36Q-170 0 -150 -40Z', '#4A4A42')
  + clip('M-150 -40Q-60 -60 60 -52Q150 -46 150 0Q150 44 50 50Q-70 56 -150 36Q-170 0 -150 -40Z', grain(-150, -60, 300, 120, 160, C.plaster, { r: 3.6, o: .85 }))
  + line('M-150 -40Q-60 -60 60 -52Q150 -46 150 0Q150 44 50 50Q-70 56 -150 36Q-170 0 -150 -40Z', C.soot, 3.4)
  + line('M-96 -46L-96 42M-30 -50L-30 46M36 -52L36 48', '#2E2E28', 4)
  + '</g>' + tag(24, 34, 'kẽ đế: thạch cao trắng', 270) + tag(260, 264, 'không có hạt cát nào', 200));

IT('chiabay', 24, '#8A8F74', () => path('M110 170L300 150L300 190L110 206Z', C.steel)
  + path('M300 142L360 134Q392 170 360 206L300 198Z', C.steel) + circ(352 - 10, 170, 14, '#8A8F74')
  + path('M110 206L96 230L74 226L84 186L110 170Z', C.steel) + rect(118, 196, 14, 26, '#8A8F74') + rect(148, 198, 14, 22, '#8A8F74')
  + line('M110 170L300 150L300 190L110 206Z', C.soot, 3)
  + line('M96 230Q70 280 110 290Q150 296 140 262', '#8A6238', 6)
  + tag(24, 36, 'chìa thợ cả', 160));

IT('gianphoi', 25, '#B5A286', () => `<g transform="translate(250 180) rotate(-64)">`
  + [0, 1, 2, 3].map(i => rect(-130, -i * 54 - 14, 260, 16, C.wood) + line(`M-130 ${-i * 54 - 14}h260`, C.dark, 2.4) + [0, 1, 2, 3, 4].map(k => ell(-104 + k * 52, -i * 54 - 20, 16, 7, C.bone)).join('')).join('')
  + rect(-136, -186, 14, 200, C.dark) + rect(122, -186, 14, 200, C.dark) + '</g>'
  + path('M78 268q40 -24 70 -4', 'none') + line('M60 286q60 -34 120 -8', C.clay, 4)
  + tag(24, 36, 'chân gãy bật ra trước', 260) + tag(250, 262, 'mép ván: đất sét, không có máu', 220));

IT('catsan', 26, '#C9B693', () => rect(40, 120, 400, 160, '#DCCBA8') + grain(44, 124, 392, 152, 500, '#BFA77F', { r: 2.6, o: .6 })
  + path('M160 160Q230 150 300 162L306 250Q230 262 156 250Z', '#C2AC85') + line('M160 160Q230 150 300 162L306 250Q230 262 156 250Z', '#8E7A5C', 2.4, 'stroke-dasharray="10 8"')
  + grain(170, 170, 126, 72, 90, '#D6C3A2', { r: 2.2, o: .7 })
  + line('M300 120L330 72M330 72L420 72', C.clay, 4) + tag(300, 40, 'khoét sâu 4 phân: vẫn sạch', 170).replace('font-size="21"', 'font-size="15"')
  + tag(24, 36, 'cát ngay dưới đầu', 200));

IT('vetbanh', 27, '#C9B693', () => rect(0, 150, 480, 170, '#DCCBA8') + grain(0, 154, 480, 162, 420, '#BFA77F', { r: 2.4, o: .55 })
  + path('M0 250Q160 214 480 196L480 216Q170 236 10 272Z', '#A89272') + line('M0 254Q160 218 480 200', '#CBB690', 3)
  + [...Array(9)].map((_, i) => ell(40 + i * 50, 246 - i * 5.6, 7, 4, '#7E6A4C')).join('')
  + path('M0 300Q180 262 480 240L480 252Q180 276 0 312Z', '#C2AC85', 'opacity=".7"')
  + tag(24, 40, 'vệt đi vào: sâu', 190) + tag(280, 92, 'vệt đi ra: nông', 180) + line('M120 76L150 140M370 128L420 190', C.clay, 4));

IT('beloc', 28, '#A2735A', () => rect(40, 150, 400, 170, '#8E8778') + grain(44, 154, 392, 160, 120, '#6E6A5C', { r: 2.6, o: .5 })
  + rect(30, 118, 420, 34, '#B6AE9C') + rect(30, 110, 420, 12, C.steel) + line('M30 110h420', C.soot, 3)
  + path('M60 152L420 152L420 230Q240 254 60 230Z', '#9A8E6E') + hatch(66, 158, 348, 66, 22, '#B5A98A', { len: 50, ang: .1, t: 2, o: .5 })
  + path('M150 110Q230 100 320 112', 'none') + line('M150 116Q236 104 318 118', C.paper, 9)
  + path('M300 104l30 -6l2 10l-30 6Z', '#5A1F18')
  + line('M322 84q26 -14 44 2', '#DCD0B8', 3)
  + tag(24, 34, 'mép lau sạch một vệt', 240) + tag(300, 266, 'thanh sắt: cạnh thẳng 9 phân', 170).replace('font-size="21"', 'font-size="14"'));

IT('ranh', 29, '#99937F', () => rect(0, 60, 480, 260, '#B9B2A2') + grain(0, 64, 480, 252, 200, '#99937F', { r: 2.4, o: .5 })
  + path('M120 320L170 90L310 90L360 320Z', '#7E7868')
  + [...Array(12)].map((_, i) => { const t = i / 11, x1 = 170 - 50 * t * 0, y = 96 + i * 19; const l = 168 - (y - 96) * .26, r2 = 312 + (y - 96) * .26; return rect(l, y, r2 - l, 11, '#4A4A42') + rect(l, y + 11, r2 - l, 8, '#B6AE9C'); }).join('')
  + line('M120 320L170 90M310 90L360 320', C.soot, 3)
  + path('M190 300Q240 288 300 300L320 320L170 320Z', C.plaster) + grain(192, 292, 120, 28, 40, '#DCD0B8', { r: 2.4, o: .7 })
  + tag(16, 34, 'vạch cách vạch 2 phân', 250) + tag(286, 36, 'hồ mới, dưới còn mềm', 180).replace('font-size="21"', 'font-size="15"'));

IT('thungho', 30, '#6B7F86', () => path('M150 280L120 90L360 90L330 280Z', '#3E6B7A')
  + clip('M150 280L120 90L360 90L330 280Z', hatch(120, 90, 240, 190, 18, '#2A4F5C', { len: 50, ang: 1, t: 2.2, o: .5 }))
  + ell(240, 90, 120, 26, '#5A8A99')
  + path('M124 112Q240 150 356 104L344 190Q240 220 142 196Z', C.plaster) + line('M124 112Q240 150 356 104', '#C2BCA8', 3)
  + clip('M124 112Q240 150 356 104L344 190Q240 220 142 196Z', grain(124, 104, 232, 120, 90, '#DCD0B8', { r: 3, o: .5 }))
  + line('M150 280L120 90L360 90L330 280Z', C.soot, 3)
  + path('M330 96q30 10 26 30l-18 4q-4 -16 -16 -22Z', C.plaster)
  + [0, 1, 2, 3, 4].map(i => path(`M${336 + i * 7} ${104 + i * 3}q8 20 2 40`, 'none')).join('')
  + line('M352 110q10 22 4 44M344 108q10 22 4 44M336 108q10 22 4 44', '#C2BCA8', 5)
  + tag(20, 300, 'mặt hồ đông nghiêng một bên', 280).replace('font-size="21"', 'font-size="17"')
  + tag(300, 40, 'vết bàn tay', 140));

IT('baothachcao', 31, '#A2735A', () => path('M40 290L28 150Q110 130 190 150L178 290Z', '#C7B68E')
  + clip('M40 290L28 150Q110 130 190 150L178 290Z', grain(28, 140, 162, 150, 90, '#A8966E', { r: 2.6, o: .6 }))
  + line('M28 150Q110 130 190 150', C.ink, 3) + path('M46 152q62 -14 126 0l-10 -22l-106 0Z', '#B5A268')
  + path('M290 290L280 130Q370 110 455 130L446 290Z', C.bone)
  + clip('M290 290L280 130Q370 110 455 130L446 290Z', grain(280, 120, 175, 160, 70, C.plaster, { r: 2.6, o: .7 }))
  + line('M280 130Q370 110 455 130', C.ink, 3) + line('M292 134L446 124', C.soot, 3, 'stroke-dasharray="14 8"')
  + path('M300 300Q370 286 440 300L450 320L290 320Z', C.plaster) + grain(302, 290, 140, 30, 50, '#FFFBF0', { r: 2.6, o: .8 })
  + tag(20, 60, 'bao cũ: ngả vàng', 200) + tag(280, 56, 'bao mới: trắng tinh', 190).replace('font-size="21"', 'font-size="18"'));

IT('tukhuon', 32, '#6B4F32', () => rect(40, 20, 400, 290, '#4A3322')
  + [0, 1, 2, 3].map(r => [0, 1, 2].map(c2 => { const x = 56 + c2 * 128, y = 34 + r * 70, miss = (r === 2 && c2 === 2); return rect(x, y, 118, 64, '#8A7A5E') + (miss ? grain(x + 6, y + 6, 106, 52, 40, '#6B5F4A', { r: 2.4, o: .5 }) : ell(x + 59, y + 34, 42, 24, C.plaster) + ell(x + 59, y + 32, 32, 17, '#DCD0B8')) + txt(x + 6, y + 18, r * 3 + c2 + 7, 15, C.paper, 'font-weight="bold"'); }).join('')).join('')
  + line('M40 20h400v290h-400Z', C.soot, 4)
  + tag(286, 170, 'ngăn 9: trống', 150) + tag(24, 318, 'ba cái nằm đè lên vệt bụi', 270).replace('font-size="21"', 'font-size="16"'));

IT('dauchanho', 33, '#99937F', () => rect(20, 40, 440, 260, '#C2BCA8') + grain(24, 44, 432, 252, 220, C.plaster, { r: 2.8, o: .5 })
  + `<g transform="translate(300 170) rotate(8)">` + path('M-110 -56Q-40 -74 50 -66Q116 -60 116 -6Q116 42 36 50Q-46 58 -110 42Q-130 -6 -110 -56Z', '#9A947F')
  + clip('M-110 -56Q-40 -74 50 -66Q116 -60 116 -6Q116 42 36 50Q-46 58 -110 42Q-130 -6 -110 -56Z', hatch(-110, -70, 230, 130, 40, '#7E7868', { len: 24, ang: .8, t: 2.2, o: .6 }))
  + line('M-110 -56Q-40 -74 50 -66Q116 -60 116 -6Q116 42 36 50Q-46 58 -110 42Q-130 -6 -110 -56Z', C.soot, 3)
  + rect(-70, -40, 36, 36, '#6E6A5C') + line('M-70 -40h36v36h-36Z', C.soot, 3)
  + '</g>'
  + `<g transform="translate(120 230) rotate(-10) scale(.62)">` + path('M-110 -56Q-40 -74 50 -66Q116 -60 116 -6Q116 42 36 50Q-46 58 -110 42Q-130 -6 -110 -56Z', '#A8A290') + line('M-110 -56Q-40 -74 50 -66Q116 -60 116 -6Q116 42 36 50Q-46 58 -110 42Q-130 -6 -110 -56Z', C.soot, 4) + '</g>'
  + tag(240, 36, 'cỡ 42, quai vá hình vuông', 230).replace('font-size="21"', 'font-size="16"')
  + tag(20, 286, 'vệt kéo lê của ông Bảy', 180).replace('font-size="21"', 'font-size="16"'));

IT('voinuoc', 34, '#99937F', () => circ(220, 150, 70, 'none', `stroke="#4A6B4A" stroke-width="26"`) + circ(220, 150, 40, 'none', `stroke="#4A6B4A" stroke-width="26"`)
  + line('M290 150q50 20 40 90', '#4A6B4A', 22) + rect(300, 246, 60, 36, C.steel)
  + circ(120, 70, 22, C.steel) + rect(108, 70, 24, 40, C.steel)
  + [0, 1, 2].map(i => ell(338 + i * 4, 292 + i * 14, 5, 8, '#8FB0A6')).join('')
  + tag(24, 300, 'van mở hé', 150));

IT('xerua', 35, '#6E6155', () => path('M60 150L380 130L420 230L100 254Z', C.tin)
  + clip('M60 150L380 130L420 230L100 254Z', grain(60, 130, 360, 124, 90, '#C6CCCE', { r: 2.6, o: .5 }))
  + line('M60 150L380 130L420 230L100 254Z', C.soot, 3.4)
  + line('M420 180l50 -36M104 246l-30 50', C.steel, 10)
  + circ(150, 286, 36, '#3A3330') + circ(150, 286, 14, C.steel) + path('M114 276l-6 -16l18 4Z', '#3A3330')
  + path('M100 254L420 230', 'none') + line('M104 248L416 226', C.plaster, 6)
  + path('M398 136q16 10 18 26', 'none') + line('M396 138q18 10 20 28', '#DCD0B8', 4)
  + tag(24, 50, 'khe mép: thạch cao trắng', 250).replace('font-size="21"', 'font-size="17"')
  + tag(300, 274, 'lốp sứt một chỗ', 170).replace('font-size="21"', 'font-size="16"'));

IT('ketgo', 36, '#4A3322', () => path('M80 100L400 90L410 250L90 266Z', C.wood)
  + clip('M80 100L400 90L410 250L90 266Z', hatch(80, 90, 330, 176, 26, '#6B5134', { len: 60, ang: .1, t: 2.4, o: .5 }))
  + line('M80 100L400 90L410 250L90 266Z', C.soot, 3.4)
  + path('M100 118q86 -8 176 -4', 'none')
  + [...Array(14)].map((_, i) => line(`M${106 + i * 21} ${124 + R(-6, 6)}q14 -10 28 2`, C.glow, 3, 'opacity=".7"')).join('')
  + grain(100, 116, 290, 50, 120, C.plaster, { r: 2.8, o: .7 })
  + [[180, 132], [250, 142]].map(([x, y]) => path(`M${x} ${y}l26 -4l4 16l-26 4Z`, '#DCD0B8') + line(`M${x} ${y}l26 -4l4 16l-26 4Z`, '#9A947F', 2)).join('')
  + [70, 416].map((x, i) => path(`M${x} ${130 + i * -6}q-20 24 0 48l16 -4q-14 -20 0 -40Z`, C.steel)).join('')
  + tag(24, 292, 'hai tay nắm cách nhau một gang rưỡi', 300).replace('font-size="21"', 'font-size="15"'));

// a rubber cage sandal seen from above: wide round toe at the left, waist, heel at the right
const SOLE = 'M-138 -2Q-140 -44 -92 -56Q-40 -66 6 -56Q52 -46 66 -30Q80 -14 104 -8Q132 0 132 20Q132 42 104 48Q66 54 24 50Q-24 46 -70 46Q-124 46 -134 22Q-140 10 -138 -2Z';
const sandal = (patch) => path(SOLE, '#201F1B', 'transform="translate(0 12)"')
  + path(SOLE, '#44443C')
  + clip(SOLE, hatch(-140, -66, 280, 120, 26, '#5E5E52', { len: 24, ang: .9, t: 2.2, o: .55 })
    + path('M-138 -2Q-140 -44 -92 -56Q-40 -66 6 -56Q52 -46 66 -30L20 -18Q-60 -14 -138 -2Z', '#5A5A4E', 'opacity=".7"'))
  + line(SOLE, C.soot, 3.4)
  // the cage: a toe band, two cross straps and a heel strap
  + line('M-112 -38Q-92 -58 -56 -56Q-24 -54 -14 -34', '#23231E', 9)
  + line('M-66 -52Q-48 -16 -74 38', '#23231E', 8)
  + line('M-6 -48Q6 -8 -16 46', '#23231E', 8)
  + line('M58 -28Q74 8 48 48', '#23231E', 8)
  + line('M104 -6Q126 14 106 44', '#23231E', 7)
  + (patch === 'vuong' ? rect(-92 - 20, -14, 38, 38, '#15150F') + line('M-112 -14h38v38h-38Z', '#7E7E6E', 2.6)
    : line('M-114 -8q14 -10 24 4q10 14 24 4q14 -10 22 6', '#9AA0A6', 6));

IT('depchuong', 37, '#8A8F74', () => `<g transform="translate(240 160) rotate(-4)">${sandal('vuong')}</g>`
  + grain(140, 200, 200, 40, 70, C.plaster, { r: 2.6, o: .55 })
  + tag(24, 40, 'cỡ 42, vá miếng ruột xe', 240).replace('font-size="21"', 'font-size="17"')
  + tag(250, 272, 'kẽ đế: thạch cao trắng', 210).replace('font-size="21"', 'font-size="16"'));

IT('deptam', 38, '#8A6B4A', () => `<g transform="translate(240 160) rotate(5)">${sandal('kem')}</g>`
  + grain(120, 190, 240, 50, 90, '#6B5134', { r: 2.8, o: .55 })
  + tag(24, 40, 'cỡ 42, vá bằng kẽm xoắn', 250).replace('font-size="21"', 'font-size="17"'));

IT('depky', 39, '#6B6B7A', () => `<g transform="translate(240 170) rotate(-5)">`
  + path('M-140 -20Q-80 -60 10 -52Q110 -44 140 0Q150 34 60 42Q-60 50 -130 34Q-152 10 -140 -20Z', '#2A2622')
  + clip('M-140 -20Q-80 -60 10 -52Q110 -44 140 0Q150 34 60 42Q-60 50 -130 34Q-152 10 -140 -20Z', hatch(-140, -56, 290, 100, 24, '#4A4440', { len: 40, ang: .5, t: 2.2, o: .6 }))
  + line('M-140 -20Q-80 -60 10 -52Q110 -44 140 0Q150 34 60 42Q-60 50 -130 34Q-152 10 -140 -20Z', C.soot, 3.4)
  + line('M-40 -44Q0 -20 20 -40', '#6E6860', 4)
  + path('M90 -30q40 10 50 30l-16 10q-14 -22 -44 -28Z', '#C7B68E') + grain(80, -34, 70, 46, 40, '#A8966E', { r: 2.4, o: .7 })
  + '</g>' + tag(24, 40, 'giày da cỡ 40', 180) + tag(250, 272, 'thạch cao ngả vàng, đã khô bụi', 210).replace('font-size="21"', 'font-size="14"'));

IT('manhkhuon', 40, '#6E6A5E', () => path('M110 240Q90 130 180 92Q300 60 390 120Q420 200 380 250Q250 284 110 240Z', C.plaster)
  + clip('M110 240Q90 130 180 92Q300 60 390 120Q420 200 380 250Q250 284 110 240Z', grain(100, 70, 330, 220, 120, '#C7B68E', { r: 3, o: .5 }))
  + line('M110 240Q90 130 180 92Q300 60 390 120Q420 200 380 250Q250 284 110 240Z', C.soot, 3.4)
  + ell(250, 170, 110, 62, '#C2BCA8') + ell(250, 170, 96, 52, '#DCD0B8')
  + line('M168 150Q250 130 330 156', '#9A947F', 9) + line('M168 150Q250 130 330 156', '#B5A98A', 4)
  + line('M196 250L186 286M330 254L344 290', C.soot, 3)
  + txt(368, 230, '9', 46, C.clay, 'font-weight="bold"')
  + tag(24, 40, 'vết nứt đã vá, lõm xuống', 260).replace('font-size="21"', 'font-size="17"') + line('M150 74L214 142', C.clay, 4));

IT('hungam', 41, '#5E7352', () => [0, 1, 2].map(i => jar(96 + i * 150, 230, 1.08 - i * .06, i === 1 ? '#5A4434' : '#6B5440')).join('')
  + ell(246, 170, 36, 11, '#3A2C20')
  + path('M196 120Q246 104 296 120Q290 166 246 174Q202 166 196 120Z', '#6B4F32')
  + clip('M196 120Q246 104 296 120Q290 166 246 174Q202 166 196 120Z', hatch(196, 104, 100, 70, 14, '#4A3322', { len: 30, ang: .6, t: 2, o: .6 }))
  + line('M196 120Q246 104 296 120Q290 166 246 174Q202 166 196 120Z', C.soot, 3)
  + line('M224 136Q246 128 268 140', '#A8966E', 5)
  + tag(240, 64, 'gân nổi trong lòng tô', 220).replace('font-size="21"', 'font-size="16"') + line('M300 96L276 130', C.clay, 4)
  + tag(20, 284, 'bùn sông, muối, nước trà', 240).replace('font-size="21"', 'font-size="16"'));

IT('benso', 42, '#5F8079', () => rect(-5, 160, 490, 170, C.river) + hatch(0, 164, 480, 160, 50, '#8FB0A6', { len: 60, ang: .1, t: 2.2, o: .5 })
  + path('M0 150L300 130L310 166L10 190Z', C.wood) + [0, 1, 2, 3].map(i => line(`M${40 + i * 70} ${150 - i * 3}v40`, C.dark, 9)).join('')
  + path('M140 250Q280 216 440 246Q412 302 300 310Q190 302 140 250Z', '#3E5A4A')
  + clip('M140 250Q280 216 440 246Q412 302 300 310Q190 302 140 250Z', hatch(140, 230, 300, 80, 20, '#2A4034', { len: 50, ang: .2, t: 2.2, o: .5 }))
  + line('M140 250Q280 216 440 246', C.plaster, 4)
  + rect(250, 196, 70, 54, C.wood) + line('M250 214h70M285 196v54', C.dark, 3) + rect(246, 188, 78, 12, C.clay)
  + line('M196 250q-20 -40 -60 -44', '#6B5134', 5)
  + tag(24, 40, 'dây còn thắt nút', 190));

IT('tomau', 43, '#B5A286', () => path('M120 200Q240 170 360 200Q344 268 240 282Q136 268 120 200Z', '#6B4F32')
  + clip('M120 200Q240 170 360 200Q344 268 240 282Q136 268 120 200Z', hatch(120, 170, 240, 112, 20, '#4A3322', { len: 40, ang: .5, t: 2, o: .55 }))
  + ell(240, 200, 120, 34, '#8A6238') + ell(240, 200, 104, 27, '#6B4F32')
  + line('M186 206Q240 192 294 210', '#C2A87C', 7) + line('M186 206Q240 192 294 210', '#DCD0B8', 3)
  + line('M120 200Q240 170 360 200Q344 268 240 282Q136 268 120 200Z', C.soot, 3)
  + [...Array(10)].map((_, i) => path(`M${150 + i * 20} 240q8 -14 18 -2`, 'none')).join('')
  + line('M150 244q10 -12 20 0M190 248q10 -12 20 0M230 250q10 -12 20 0M270 248q10 -12 20 0M310 242q10 -12 20 0', '#C2A87C', 3)
  + path('M60 90L190 70L196 110L66 132Z', C.paper, 'transform="rotate(-6 128 100)"') + txt(78, 108, 'ra lò 4/7', 24, C.ink, 'font-style="italic"')
  + tag(280, 92, 'gân nổi', 120) + line('M300 128L272 190', C.clay, 4));

IT('con7', 44, '#2E2419', () => circ(240, 170, 130, C.soot) + circ(240, 170, 112, '#3A1E10')
  + clip('M240 58a112 112 0 1 0 1 0Z', rect(110, 60, 270, 230, C.ember) + grain(120, 70, 250, 210, 70, C.glow, { r: 4, o: .6 }))
  + [[180, 250, 1], [240, 250, .55], [300, 250, .1]].map(([x, y, fall]) => `<g transform="translate(${x} ${y}) rotate(${fall * 70})">${path('M-16 0L16 0L4 -84L-4 -84Z', '#6B3522') + line('M-16 0L16 0L4 -84L-4 -84Z', C.soot, 3)}</g>`).join('')
  + [180, 240, 300].map((x, i) => txt(x - 8, 278, [5, 7, 9][i], 22, C.glow, 'font-weight="bold"')).join('')
  + circ(240, 170, 130, 'none', `stroke="${C.soot}" stroke-width="14"`)
  + tag(24, 40, 'côn 7 còn đứng', 190));

IT('demcui', 45, '#3E3024', () => [...Array(15)].map((_, i) => { const x = 40 + (i % 5) * 84, y = 90 + Math.floor(i / 5) * 72; return rect(x, y, 78, 62, i % 2 ? '#6B4F32' : '#53391F') + line(`M${x} ${y + 20}h78M${x} ${y + 42}h78`, C.soot, 2.4) + line(`M${x + 39} ${y}v62`, C.soot, 2) + path(`M${x + 30} ${y}q10 -8 20 0`, 'none') + line(`M${x + 28} ${y + 10}h24`, '#9AA089', 4); }).join('')
  + tag(24, 36, 'xếp mười bó một chồng', 240).replace('font-size="21"', 'font-size="16"')
  + tag(250, 290, 'sổ bảo còn 44 — đếm được 48', 220).replace('font-size="21"', 'font-size="15"'));

IT('vongnghia', 46, '#2E2419', () => line('M20 90L460 110', '#3A6B7A', 5)
  + path('M20 90Q240 280 460 110Q240 220 20 90Z', '#3A6B7A')
  + clip('M20 90Q240 280 460 110Q240 220 20 90Z', hatch(20, 90, 440, 150, 30, '#2A4F5C', { len: 44, ang: .4, t: 2.2, o: .6 }) + grain(30, 140, 150, 90, 90, '#7A8C8E', { r: 3, o: .6 }))
  + line('M20 90Q240 280 460 110', C.soot, 3.4)
  + [[300, 180], [330, 190]].map(([x, y]) => path(`M${x} ${y}l22 -6l4 10l-22 6Z`, C.bone)).join('')
  + grain(340, 150, 90, 50, 50, '#8A7A5E', { r: 2.4, o: .6 })
  + tag(24, 266, 'đầu võng phía cửa: ướt', 230).replace('font-size="21"', 'font-size="16"')
  + tag(280, 40, 'mạt vỏ cây', 150));

IT('aomua', 47, '#4A3C2C', () => path('M160 60Q240 40 320 60Q350 120 340 200L326 300L154 300L140 200Q130 120 160 60Z', '#3E6B55')
  + clip('M160 60Q240 40 320 60Q350 120 340 200L326 300L154 300L140 200Q130 120 160 60Z', hatch(140, 60, 210, 240, 22, '#2A4A3A', { len: 60, ang: 1, t: 2.4, o: .55 }))
  + path('M196 58q44 -30 88 0Z', '#2A4A3A')
  + line('M160 60Q240 40 320 60Q350 120 340 200L326 300L154 300L140 200Q130 120 160 60Z', C.soot, 3.4)
  + line('M240 50L240 300', C.soot, 2.4)
  + [[208, 150], [226, 186], [196, 210], [234, 236]].map(([x, y]) => circ(x, y, 6, C.plaster)).join('')
  + tag(24, 40, 'mặt trong còn ẩm', 200) + tag(270, 266, 'đốm thạch cao trắng', 190).replace('font-size="21"', 'font-size="16"'));

IT('bantra', 48, '#8A7A5E', () => path('M30 200L450 180L470 262L10 286Z', C.wood)
  + clip('M30 200L450 180L470 262L10 286Z', hatch(30, 180, 440, 106, 30, '#6B5134', { len: 50, ang: .1, t: 2.2, o: .5 }))
  + line('M30 200L450 180L470 262L10 286Z', C.soot, 3)
  + [110, 190, 270].map((x, i) => ell(x, 196 - (i % 2) * 8, 30, 13, C.bone) + ell(x, 192 - (i % 2) * 8, 22, 9, '#8A7A5E') + line(`M${x - 30} ${196 - (i % 2) * 8}q30 16 60 0`, C.dark, 2.4)).join('')
  + rect(330, 120, 66, 76, C.tin) + path('M336 120q30 -22 54 0Z', C.steel) + rect(352, 104, 22, 16, C.clay)
  + rect(60, 120, 24, 60, '#C9B693') + path('M58 120q14 -30 28 0Z', C.glow) + circ(72, 104, 10, C.glow, 'opacity=".5"')
  + `<g transform="translate(430 230)">${[...Array(16)].map((_, i) => { const a = i / 16 * 6.283, r = 10 + i * 1.6; return circ(Math.cos(a) * r, Math.sin(a) * r * .5, 2.6, i > 10 ? '#8A7A5E' : C.soot); }).join('')}</g>`
  + tag(300, 290, 'nhang muỗi: hơn một vòng rưỡi', 180).replace('font-size="21"', 'font-size="13"'));

IT('tododang', 49, '#8A7A5E', () => ell(240, 180, 130, 70, C.brick));
IT('bancuoi', 50, '#8A7A5E', () => rect(100, 100, 280, 140, C.wood));

// redrawn pictures live in files of their own and replace the ones above by key
const kit = { A, C, MOODS, FOLK, R, f1, rect, path, line, circ, ell, txt, clip, grain, hatch, wrap, smoke, item, tag, person, setSeed: n => { seed = n; } };
for (const f of ['art-vat.js', 'art-canh.js']) if (require('fs').existsSync(__dirname + '/' + f)) Object.assign(A, require('./' + f)(kit));

module.exports = { A, MOODS, FOLK };
