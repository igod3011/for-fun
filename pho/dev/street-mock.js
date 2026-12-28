/* Only for dev/street.html: sample lots, and a crude Pho.House when house.js is missing. */
(function () {
  const Pho = window.Pho, D = Pho.DIM, types = Object.keys(Pho.TYPES);
  const S = { lam: ['HỌP SÁNG', 'XONG BÁO CÁO'], an: ['BÚN CHẢ', 'PHỞ BÒ', 'CƠM RANG'], caphe: ['CÀ PHÊ TRỨNG'], tap: ['CHẠY 5 CÂY', 'CẦU LÔNG'], hoc: ['HỌC TIẾNG ANH'], ban: ['BIA HƠI'], yeu: ['XEM PHIM'], giadinh: ['GỌI CHO MẸ'], di: ['ĐI HẢI PHÒNG'], mua: ['GIÀY MỚI'], khoe: ['NGỦ SỚM'], nghi: ['NẰM KHÔNG'], choi: ['XEM BÓNG'], tao: ['VẼ TRANH'], viecnha: ['LAU NHÀ'], khac: ['MƯA CẢ NGÀY'] };
  const p2 = n => String(n).padStart(2, '0');
  Pho.sampleLots = function (n, endEmpty) {
    const lots = [], end = new Date(2026, 11, 28), T = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'], R = Pho.rng('mau' + n); let d = new Date(end), i = 0;
    while (lots.length < n) {
      const day = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()), k = n - 1 - i, gap = i > 3 && i !== 6 && (R() < .06 || n === 14 && (i === 4 || i === 8 || i === 9)), days = gap ? 2 + Math.floor(R() * 5) : 1, f = i === 1 ? 5 : i === 6 ? 8 : 1 + Math.floor(R() * R() * 6), sad = i >= 11 && i <= 14 || Math.sin(k * .21) < -.93, joy = i >= 19 && i <= 23;
      const entries = []; if (!gap) for (let j = 0; j < f; j++) { const t = types[Math.floor(R() * types.length)]; entries.push({ id: day + '_' + j, day, at: +d + j * 1e6, text: 'mẫu', type: t, mood: sad ? -2 : joy ? 2 : 0, sign: S[t][Math.floor(R() * S[t].length)], props: Pho.PROPS.filter(() => R() < .07).slice(0, 3), key: null, keyLabel: null, who: [], amount: null }); }
      const today = i === 0; lots.unshift({ id: 'L' + day, kind: today && endEmpty ? 'empty' : gap ? 'gap' : 'house', day, label: T[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1), entries: today && endEmpty ? [] : entries, days: gap ? days : undefined, today }); d.setDate(d.getDate() - days); i++;
    }
    return lots;
  };
  if (Pho.House) return;
  const box = new THREE.BoxGeometry(1, 1, 1);
  Pho.House = { warm: () => Promise.resolve(), build(lot, o) {
    o = o || {}; const g = new THREE.Group(), floors = [], glow = []; let y = .16, drop = null; const add = (p, w, h, d, x, yy, z, c, e) => { const m = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color: c, emissive: e || 0 })); m.scale.set(w, h, d); m.position.set(x, yy, z); p.add(m); if (e) glow.push(m.material); return m; };
    lot.entries.forEach((e, k) => { const T = Pho.TYPES[e.type], h = k ? D.FLOOR : D.GROUND; let p = g; if (e.id === o.dropId) { p = drop = new THREE.Group(); g.add(drop); } add(p, 4.3, h, 9, 0, y + h / 2, -4.5, T.wall); add(p, 3, 1.8, .1, 0, y + 1.3, .03, '#333', T.glow); add(p, 3.8, .6, .15, 0, y + h - .5, .1, T.sign, T.sign); add(p, 4.3, .12, .8, 0, y + .06, .4, '#ddd'); floors.push({ entryId: e.id, y, h }); y += h; });
    if (lot.entries.length) add(drop || g, 4.4, .4, 9, 0, y + .2, -4.5, '#a14a30'); else add(g, 4.3, 2, .15, 0, 1, -.2, '#7f9296');
    let n = 0, l = 1; const ap = () => glow.forEach(m => { m.emissiveIntensity = n * l * 1.3; });
    return { group: g, height: y + .6, floors, drop, setNight(v) { n = v; ap(); }, setLit(v) { l = v; ap(); }, update() { }, dispose() { } };
  } };
  Pho.House.mock = true;
})();
