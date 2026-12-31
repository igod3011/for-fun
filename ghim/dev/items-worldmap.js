/* Bakes js/worldmap.js from world-atlas countries-50m (Natural Earth, public domain).
   node dev/items-worldmap.js <countries-50m.json>  (needs topojson-client, -server, -simplify, world-countries on NODE_PATH) */
const fs = require('fs'), tj = require('topojson-client'), ts = require('topojson-simplify'), sv = require('topojson-server');
const t = JSON.parse(fs.readFileSync(process.argv[2])), wc = require('world-countries');
const iso = {}; wc.forEach(c => iso[c.ccn3] = c.cca2);
const G = t.objects.countries.geometries, by = {};
const byName = { Kosovo: 'XK', Somaliland: 'SO', 'N. Cyprus': 'CY', 'Indian Ocean Ter.': 'CX', 'Siachen Glacier': '__' };
const polys = g => g.type === 'Polygon' ? [g.arcs] : g.arcs;
G.forEach(g => { const id = iso[g.id] || byName[g.properties.name] || '__'; (by[id] = by[id] || []).push(...polys(g).map(arcs => ({ type: 'Polygon', arcs }))); });
const inside = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
// Crimea as in the UN map: part of Ukraine
by.RU = by.RU.filter(p => { const r = tj.feature(t, p).geometry.coordinates[0]; if (r.length < 2000 && inside(r, 34.2, 45.2)) { by.UA.push(p); console.log('Crimea -> UA', r.length); return false; } return true; });
const geoms = Object.keys(by).filter(k => k !== 'AQ').map(id => Object.assign(tj.mergeArcs(t, by[id]), { id }));
let T = { type: 'Topology', arcs: t.arcs, transform: t.transform, objects: { c: { type: 'GeometryCollection', geometries: geoms } } };
T = ts.presimplify(T); T = ts.simplify(T, 0.006); 
const SMALL = 0.02;
const out = {}; let n = 0;
const big = {}; 
tj.feature(T, T.objects.c).features.forEach(f => {
  const ps = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  let rings = ps.map(p => { const r = p[0].map(q => q.slice()); for (let i = 1; i < r.length; i++) { while (r[i][0] - r[i - 1][0] > 180) r[i][0] -= 360; while (r[i][0] - r[i - 1][0] < -180) r[i][0] += 360; } 
    let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return { r, a: Math.abs(a / 2) }; }).sort((a, b) => b.a - a.a);
  rings = rings.filter((x, i) => i < 3 || x.a > SMALL).filter(x => x.r.length > 3);
  // no foreign claims drawn inside the two Vietnamese archipelagos
  if (f.id !== 'VN') rings = rings.filter(x => { const [X, Y] = x.r[0]; return !((X > 110.8 && X < 113.2 && Y > 15.3 && Y < 17.4) || (X > 111 && X < 116.6 && Y > 7 && Y < 12)); });
  let R = rings.map(({ r }) => { let px = 0, py = 0; const o = []; r.slice(0, -1).forEach(([x, y]) => { const X = Math.round(x * 20), Y = Math.round(y * 20); if (o.length && X === px && Y === py) return; o.push(X - px, Y - py); px = X; py = Y; n++; }); return o; }).filter(o => o.length >= 6);
  // holes of enclaves (LS, SM, VA) are simply drawn over
  if (!R.length) { const [x, y] = ps[0][0][0]; const X = Math.round(x * 20), Y = Math.round(y * 20); R = [[X, Y, 1, 0, 0, 1]]; }
  out[f.id] = R;
});
const HS = [[112.33, 16.83], [112.73, 16.67], [111.6, 16.45], [111.75, 16.5], [111.2, 15.78], [112.35, 16.95], [111.62, 16.52]];   // Phu Lam, Linh Con, Hoang Sa ...
const TS = [[111.92, 8.64], [114.33, 11.43], [114.29, 11.05], [114.37, 10.38], [113.83, 9.9], [114.48, 10.73], [112.92, 8.87], [115.8, 10.73], [113.3, 9.55], [111.67, 8.1], [114.36, 10.18], [112.23, 8.85]];
const s = `/* World map for Ghim.Items. Shapes: Natural Earth 1:50m (public domain) via world-atlas, simplified. ISO-2 -> outer rings, delta coded, 1 unit = 0.05 degree.
   Hoang Sa and Truong Sa belong to Viet Nam and are always drawn (quandao). Baked by dev/items-worldmap.js */
(function(r){const G=r.Ghim=r.Ghim||{};G.WORLD={k:0.05,c:${JSON.stringify(out)},quandao:{HS:{ten:'Hoàng Sa',en:'Hoang Sa (Paracel Is.)',o:${JSON.stringify(HS)}},TS:{ten:'Trường Sa',en:'Truong Sa (Spratly Is.)',o:${JSON.stringify(TS)}}}};if(typeof module!=='undefined')module.exports=G;})(typeof window!=='undefined'?window:globalThis);
`;
fs.writeFileSync(__dirname + '/../js/worldmap.js', s); console.log(Object.keys(out).length, 'countries', n, 'points', s.length, 'bytes');
