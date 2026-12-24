// The map: the survey drawing of the upper floor, exactly as the player receives it. Geometry from tranh.md.
// wide = street on the left. tall = the same drawing turned a quarter to the right, for phones.
// Units: 100 x 60 for the drawing, plus a strip for the ground floor. View box 0 -3 100 76.
const X0 = 0, Y0 = -3, W = 100, H = 76;
const ink = '#17333A', soft = '#6C8A82', wall = '#D9A441', paper = '#FCF4E1';
const r = (x1, y1, x2, y2, o = '') => `<rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" ${o}/>`;
const l = (x1, y1, x2, y2, o = '') => `<path d="M${x1} ${y1}L${x2} ${y2}" ${o}/>`;
const gap = (x1, y1, x2, y2) => l(x1, y1, x2, y2, `stroke="${paper}" stroke-width="1.5" stroke-linecap="butt"`);
const swing = d => `<path d="${d}" stroke-width=".3"/>`;
const jar = (x, y) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#E7DDC2" stroke-width=".35"/><circle cx="${x}" cy="${y}" r="1.5" stroke-width=".3"/>`;
const flower = [[57, -1], [59, .6], [61.4, -.6], [63.2, 1], [60.4, 2.2], [57.8, 2.4], [65, -.4], [55.4, .8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#D4577A" stroke="none"/>`).join('');
const plan = `
<g fill="none" stroke="${ink}" stroke-width=".4" stroke-linejoin="round" stroke-linecap="round">
${r(-1, -4, 1.6, 75, `fill="#E9DFC4" stroke="none"`)}
${r(48, 0, 72, 60, `fill="#EFD9A6" stroke="none"`)}
<g stroke="#D8BC7E" stroke-width=".25">${[6, 12, 18, 24, 30, 36, 42, 48, 54].map(y => l(48, y, 72, y)).join('')}${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => l(51 + (i % 2) * 3, i * 6, 51 + (i % 2) * 3, i * 6 + 6) + l(57 + (i % 2) * 3, i * 6, 57 + (i % 2) * 3, i * 6 + 6) + l(63 + (i % 2) * 3, i * 6, 63 + (i % 2) * 3, i * 6 + 6)).join('')}</g>
<g stroke-width=".9" fill="${paper}">${r(4, 6, 44, 54)}${r(76, 12, 96, 48)}</g>
<g stroke-width=".6">${l(48, 0, 72, 0)}${l(48, 60, 72, 60)}</g>
<g fill="#F3E4C6" stroke-width=".45">${r(44, 6, 48, 54)}${r(72, 6, 76, 54)}</g>
<g stroke-width=".25" stroke="${soft}">${[9, 12, 15, 18, 21, 24, 27, 33, 36, 39, 42, 45, 48, 51].map(y => l(44, y, 48, y) + l(72, y, 76, y)).join('')}</g>
<g stroke-width="1">${l(48, 6, 48, 28)}${l(48, 32, 48, 54)}${l(72, 6, 72, 28)}${l(72, 32, 72, 54)}</g>
<g stroke-width=".7">${l(4, 22, 18, 22)}${l(18, 6, 18, 22)}${l(18, 22, 30, 22)}${l(30, 6, 30, 22)}${l(30, 22, 44, 22)}${l(4, 38, 30, 38)}${l(18, 38, 18, 54)}${l(30, 38, 44, 38)}${l(30, 38, 30, 54)}</g>
${gap(12.5, 22, 16.5, 22)}${gap(22, 22, 26, 22)}${gap(33, 22, 36.5, 22)}${gap(12.5, 38, 16.5, 38)}${gap(33, 38, 36.5, 38)}${gap(44, 11.5, 44, 15.5)}${gap(44, 44.5, 44, 48.5)}${gap(44, 28, 44, 32)}${gap(76, 28, 76, 32)}
${swing('M12.500 22v-4a4 4 0 014 4')}${swing('M22 22v-4a4 4 0 014 4')}${swing('M33 22v-3.500a3.500 3.500 0 013.500 3.500')}${swing('M12.500 38v4a4 4 0 004-4')}${swing('M33 38v3.500a3.500 3.500 0 003.500-3.500')}${swing('M76 28h4a4 4 0 01-4 4')}
<g stroke-width=".35">${r(8, 26, 14, 34)}${[27, 28, 29, 30, 31, 32, 33].map(y => l(8, y, 14, y)).join('')}<path d="M11 33.300V27.200m-.9 1.100l.9-1.100.9 1.100"/></g>
<g stroke-width=".35">${r(22, 28, 25, 31)}${l(22, 28, 25, 31)}${l(25, 28, 22, 31)}</g>
${[[18, 26], [18, 34], [30, 26], [30, 34]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".7" fill="${ink}" stroke="none"/>`).join('')}
${r(20, 40, 28, 52, `stroke-width=".3" stroke-dasharray="1 .8"`)}
<g fill="#E7DDC2" stroke-width=".35">${jar(52, 8)}${jar(68, 8)}${jar(52, 52)}${jar(68, 52)}${r(56, 3, 64, 6)}${r(56, 54, 64, 57)}</g>
${flower}
<path d="M76 16v8" stroke="${soft}" stroke-width="1.500"/>
<g fill="#E7DDC2" stroke-width=".35">${r(80, 12.6, 92, 18)}<path d="M89 12.600v5.400"/>${r(77, 12.6, 79.4, 15.4)}${r(92.6, 14, 95.4, 20)}${r(82, 44, 88, 47.4)}<path d="M85 44v3.400"/>${r(91, 43, 95, 47)}</g>
<g stroke-width=".7">${r(4, 60, 44, 71, `fill="${paper}"`)}</g><g stroke-width=".35">${r(8, 62.5, 14, 68.5)}${[63.5, 64.5, 65.5, 66.5, 67.5].map(y => l(8, y, 14, y)).join('')}<path d="M44 63.500v4" stroke="${paper}" stroke-width="1.500"/></g>
<path d="M4 57.200h40m0-.8v1.600M4 56.400v1.600" stroke-width=".25" stroke="${soft}"/>
<path d="M48.300 57.200h23.400M48.300 56.400v1.600m23.400-1.600v1.600" stroke-width=".25" stroke="${soft}"/>
</g>`;
// only in the replay after the case is closed
const stage = `<rect x="50" y="24" width="20" height="12" fill="#C58B66" stroke="${ink}" stroke-width=".5"/>${[27, 30, 33].map(y => `<path d="M50 ${y}h20" stroke="${ink}" stroke-width=".25"/>`).join('')}`;
const pack = extra => `<svg class="wide" viewBox="${X0} ${Y0} ${W} ${H}" aria-hidden="true">${plan}${extra}</svg><svg class="tall" viewBox="0 0 ${H} ${W}" aria-hidden="true"><g transform="translate(${H + Y0} 0) rotate(90)">${plan}${extra}</g></svg>`;
// drawing units to percent of the picture
const at = (x, y) => [+((x - X0) / W * 100).toFixed(2), +((y - Y0) / H * 100).toFixed(2)];
module.exports = { map: pack('').replace(/\n/g, ''), mapEnd: pack(stage).replace(/\n/g, ''), at };
