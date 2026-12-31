/* Hk.Plan – pure sums: which ride, what time, how much. No page, no map. */
(function (root) {
  const Hk = root.Hk = root.Hk || {};
  if (typeof require === 'function' && typeof module !== 'undefined') { require('./base.js'); require('./data.js'); }
  const D = () => Hk.DATA, G = id => Hk.GEO[id];
  const km = (a, b) => { const p = Math.PI / 180, x = G(a), y = G(b), s = Math.sin((y[0] - x[0]) * p / 2) ** 2 + Math.cos(x[0] * p) * Math.cos(y[0] * p) * Math.sin((y[1] - x[1]) * p / 2) ** 2; return 12742 * Math.asin(Math.sqrt(s)); };
  const LEVEL = ['tk', 'vua', 'tot'], ISLES = ['lamma', 'cheungchau'], SOUTH = ['stanley', 'oceanpark', 'dragon', 'sheko', 'peak'], LANTAU = ['phat', 'taio'], NORTH = ['bentst', 'saotst', 'tst', 'jordan', 'temple', 'mongkok', 'ssp', 'wts', 'chilin', 'choihung', 'westk', 'kaitak', 'lionrock'];
  const weekend = d => { const w = d.getDay(); return w === 0 || w === 6; };
  /* one hop, or several when a change of vehicle is part of the fun */
  function hop(from, to, lv, wk) {
    const c = D().CHANG, r = c[from + '>' + to + '/' + LEVEL[lv]] || c[from + '>' + to]; if (r) return { tu: from, toi: to, bang: r[0], phut: r[1], gia: wk && r[3] != null ? r[3] : r[2], chac: true };
    const d = km(from, to); if (d < 1.1) return { tu: from, toi: to, bang: 'dibo', phut: Math.max(5, Math.round(d * 16 / 5) * 5), gia: 0, chac: false };
    const south = SOUTH.includes(from) || SOUTH.includes(to), sea = NORTH.includes(from) !== NORTH.includes(to);
    if (south) return { tu: from, toi: to, bang: d > 9 ? 'taxi' : 'bus', phut: Math.min(75, Math.round((18 + d * 4) / 5) * 5), gia: d > 9 ? Math.round(29 + d * 12) : 13, chac: false };
    return { tu: from, toi: to, bang: 'mtr', phut: Math.min(85, Math.round((9 + d * 2.1) / 5) * 5), gia: Math.round((5.5 + d * .75 + (sea ? 4 : 0)) * 2) / 2, chac: false };
  }
  function legs(from, to, lv, wk) {
    if (from === to) return []; const known = D().CHANG[from + '>' + to] || D().CHANG[from + '>' + to + '/' + LEVEL[lv]], via = (...p) => { const o = []; for (let i = 1; i < p.length; i++) if (p[i] !== p[i - 1]) o.push(hop(p[i - 1], p[i], lv, wk)); return o; };
    if (known) return [hop(from, to, lv, wk)];
    if (from === 'hanoi' || to === 'hanoi') return from === 'hanoi' ? via('hanoi', 'hkg', to) : via(from, 'hkg', 'hanoi');
    if (LANTAU.includes(from) && !LANTAU.includes(to)) return via(from, 'tungchung', to); if (LANTAU.includes(to) && !LANTAU.includes(from)) return via(from, 'tungchung', to);
    if (ISLES.includes(from)) return via(from, 'bencentral').concat(to === 'bencentral' ? [] : legs('bencentral', to, lv, wk)); if (ISLES.includes(to)) return legs(from, 'bencentral', lv, wk).concat(via('bencentral', to));
    if (to === 'peak' && from !== 'gatram') return legs(from, 'gatram', lv, wk).concat(via('gatram', 'peak')); if (from === 'peak' && to !== 'gatram') return via('peak', 'gatram').concat(legs('gatram', to, lv, wk));
    return [hop(from, to, lv, wk)];
  }
  const add = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d + n); };
  const isoOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const mins = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; }, clock = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.round(m) % 60).padStart(2, '0');
  /* state: { cua: window id, nguoi, muc: [bay, phong, an, choi], ngay: [[place ids] x5] } */
  function day(st, i) {
    const d = D(), n = d.NGAY[i], date = add(st.cua, i), wk = weekend(date), lv = st.muc[3], stops = []; let t = mins(n.gio), at = n.tu;
    const list = st.ngay[i]; const go = to => { const l = legs(at, to, lv, wk); for (const x of l) { x.di = clock(t); t += x.phut; if (x.bang === 'maybay') t += x.toi === 'hkg' ? 60 : -60; x.den = clock(t); } at = to; return l; };
    list.forEach((id, k) => { const l = go(id), p = d.DIEM[id]; let stay = p.phut; if (i === 0 && id === 'hkg') stay = 60; if (id === 'tungchung' && list[k + 1] === 'mongkok') stay = 5; if ((id === 'bencentral' || id === 'bentst') && k > 5) stay = id === 'bentst' ? 30 : 10; if (i === 4 && id === 'tst') stay = 30; if (i === 4 && id === 'hkg') stay = Math.max(75, 1015 - t); const s = { id, k, chang: l, den: clock(t), denPhut: t, o: stay, gia: id === 'disney' && lv < 2 ? p.gia[[0, 5, 6].includes(date.getDay()) ? 1 : 0] : p.gia[lv] }; t += stay; s.roi = clock(t); stops.push(s); });
    const ve = go(n.ve); return { i, date, iso: isoOf(date), wk, ten: n.ten, y: n.y, mua: n.mua, tu: n.tu, gio: n.gio, stops, ve, xong: clock(t), xongPhut: t };
  }
  const days = st => D().NGAY.map((_, i) => day(st, i));
  /* what looks wrong with a day the person has rearranged */
  function warn(dy) {
    const o = [], d = D(), w = dy.date.getDay(), has = id => dy.stops.find(s => s.id === id), flight = dy.ve.find(x => x.bang === 'maybay');
    if (dy.i === 4 && flight && dy.stops.some(s => s.id === 'hkg' && s.denPhut > 920)) o.push('Lịch này ra sân bay hơi muộn cho chuyến 16:55. Bớt một chỗ nhé.');
    else if (dy.i < 4 && dy.xongPhut > 24 * 60) o.push('Về tới khách sạn sau nửa đêm, hơi tham rồi đó.');
    if (has('westk') && w === 1) o.push('Bảo tàng M+ nghỉ thứ Hai.');
    const s = has('soho'); if (s && s.denPhut < mins('10:30')) o.push('Thang cuốn Soho chạy chiều xuống tới 10:00, sau 10:30 mới chở lên.');
    const x = has('wts'); if (x && x.denPhut > mins('16:00')) o.push('Đền Wong Tai Sin đóng cửa 16:30.');
    const c = has('chilin'); if (c && c.denPhut > mins('16:15')) o.push('Chùa Chi Lin đóng cửa 16:30, vườn thì mở tới tối.');
    const b = has('phat'); if (b && b.denPhut > mins('16:45')) o.push('Tượng Phật Lớn đóng lúc 17:30.');
    for (const [a, z, t] of d.LE) if (dy.iso >= a && dy.iso <= z) o.push(t + '.');
    return o;
  }
  /* cost for one person, in đồng */
  function cost(st) {
    const g = D().GIA, [b, p, a, c] = st.muc, ty = g.ty, all = days(st), n = Math.max(1, st.nguoi), rooms = Math.ceil(n / 2);
    let di = 0, choi = 0; for (const x of all) { for (const s of x.stops) { choi += s.gia; for (const l of s.chang) di += l.gia; } for (const l of x.ve) di += l.gia; }
    const rows = [['bay', 'Vé bay khứ hồi', g.bay[b]], ['phong', 'Phòng 4 đêm', g.phong[p] * 4 * rooms / n * ty], ['an', 'Ăn 5 ngày', g.an[a] * 5 * ty], ['choi', 'Vé vào cửa', choi * ty], ['di', 'Đi lại ở Hồng Kông', (di + g.octopus) * ty], ['giay', 'Visa, bảo hiểm, eSIM', g.visa * ty + g.baohiem[b] + g.esim[b]], ['nha', 'Ra vào Nội Bài', g.noibai[b]]].map(([id, ten, so]) => ({ id, ten, so: Math.round(so / 1000) * 1000 }));
    const sum = rows.reduce((q, r) => q + r.so, 0); return { rows, tong: sum, tu: Math.round(sum * .88 / 1e5) * 1e5, den: Math.round(sum * 1.15 / 1e5) * 1e5, diHKD: Math.round(di), choiHKD: choi, phong: rooms };
  }
  const start = () => ({ cua: D().CUA[0].id, nguoi: 2, muc: [1, 1, 1, 1], ngay: D().NGAY.map(n => n.diem.slice()) });
  /* anything stored earlier or elsewhere must still open */
  function clean(s) { const z = start(); if (!s || typeof s !== 'object') return z; if (D().CUA.some(c => c.id === s.cua)) z.cua = s.cua; if (s.nguoi >= 1 && s.nguoi <= 8) z.nguoi = Math.round(s.nguoi); if (Array.isArray(s.muc)) z.muc = z.muc.map((v, i) => [0, 1, 2].includes(s.muc[i]) ? s.muc[i] : v); if (Array.isArray(s.ngay) && s.ngay.length === 5) z.ngay = z.ngay.map((v, i) => Array.isArray(s.ngay[i]) ? s.ngay[i].filter(id => D().DIEM[id]).filter((id, k, a) => id !== a[k - 1]).slice(0, 14) : v); return z; }
  /* the itinerary in English, for the visa file */
  const EN = { hkg: 'Hong Kong International Airport', tst: 'Tsim Sha Tsui (hotel)', saotst: 'Avenue of Stars', bentst: 'Star Ferry, Tsim Sha Tsui Pier', bencentral: 'Central Pier', temple: 'Temple Street Night Market', disney: 'Hong Kong Disneyland', tungchung: 'Tung Chung', phat: 'Ngong Ping, Tian Tan Buddha', taio: 'Tai O fishing village', mongkok: 'Mong Kok markets', central: 'Central', soho: 'Mid-Levels Escalator, Tai Kwun', sheungwan: 'Sheung Wan', causeway: 'Causeway Bay', monster: 'Quarry Bay', gatram: 'Peak Tram Lower Terminus', peak: 'The Peak', wts: 'Wong Tai Sin Temple', chilin: 'Chi Lin Nunnery, Nan Lian Garden', choihung: 'Choi Hung', ssp: 'Sham Shui Po', jordan: 'Jordan', westk: 'M+ Museum, West Kowloon', kaitak: 'Kai Tak', lionrock: 'Lion Rock Country Park', stanley: 'Stanley', dragon: "Dragon's Back trail", sheko: 'Shek O', lamma: 'Lamma Island', cheungchau: 'Cheung Chau' };
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], WDE = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const english = st => 'TRAVEL ITINERARY: HONG KONG, 5 DAYS 4 NIGHTS\n\n' + days(st).map(x => 'Day ' + (x.i + 1) + ', ' + WDE[x.date.getDay()] + ' ' + x.date.getDate() + ' ' + MON[x.date.getMonth()] + ' ' + x.date.getFullYear() + '\n' + (x.tu === 'hanoi' ? '- ' + x.gio + ' Depart Hanoi (HAN) for Hong Kong (HKG)\n' : '') + x.stops.filter((s, k, a) => !['gatram', 'tungchung', 'bentst', 'bencentral'].includes(s.id) && a.findIndex(q => q.id === s.id) === k).map(s => '- ' + s.den + ' ' + EN[s.id]).join('\n') + (x.ve.some(l => l.toi === 'hanoi') ? '\n- Return flight Hong Kong (HKG) to Hanoi (HAN)' : '\n- Overnight in Tsim Sha Tsui, Hong Kong')).join('\n\n') + '\n';
  Hk.Plan = { km, hop, legs, day, days, warn, cost, start, clean, english, add, iso: isoOf, EN };
  if (typeof module !== 'undefined') module.exports = Hk;
})(typeof window !== 'undefined' ? window : globalThis);
