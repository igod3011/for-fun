/* Cua.Split – reading typed bills, fair shares, who pays whom, VietQR. Cua.Store – the notebook. No page here. All money is whole đồng. */
(function (root) {
  const C = root.Cua = root.Cua || {}; if (typeof module !== 'undefined') require('./base.js');
  const BANKS = [["970436","Vietcombank"],["970418","BIDV"],["970415","VietinBank"],["970405","Agribank"],["970422","MB Bank"],["970407","Techcombank"],["970432","VPBank"],["970416","ACB"],["970423","TPBank"],["970403","Sacombank"],["970441","VIB"],["970425","ABBank"],["970409","Bac A Bank"],["970438","BAOVIET Bank"],["970454","BVBank"],["546034","CAKE"],["970446","Co-op Bank"],["970431","Eximbank"],["970437","HDBank"],["668888","Kasikornbank"],["970452","KienlongBank"],["970449","LPBank"],["971025","Ví MoMo"],["970426","MSB"],["970428","Nam A Bank"],["970419","NCB"],["970448","OCB"],["970414","OceanBank (nay là MBV)"],["970430","PG Bank"],["970412","PVcomBank"],["970400","SaigonBank"],["970429","SCB"],["970440","SeABank"],["970443","SHB"],["970424","Shinhan Bank"],["546035","Ubank"],["970427","VietABank"],["970433","VietBank"],["970406","Vikki Bank (Đông Á cũ)"]];
  /* "45k" "45.000" "45,000đ" "1tr2" "1,5 triệu" "320" (three digits or fewer mean thousands unless raw) */
  function money(s, raw) {
    s = String(s == null ? '' : s).toLowerCase().replace(/\s+/g, '').replace(/(vnđ|vnd|đồng|đ|₫|d)$/, ''); let m;
    if ((m = s.match(/^(\d+)(?:tr|triệu|trieu|m|củ|cu)(\d{1,3})$/))) return +m[1] * 1e6 + Math.round(+m[2] / 10 ** m[2].length * 1e6);
    if ((m = s.match(/^(\d+(?:[.,]\d{1,3})?)(k|nghìn|nghin|ngàn|ngan|n|tr|triệu|trieu|m|củ|cu)$/))) return Math.round(parseFloat(m[1].replace(',', '.')) * (/^(k|n)/.test(m[2]) ? 1e3 : 1e6));
    if (raw) { m = s.match(/^\d+(?:[.,]\d{3})*(?:[.,]\d{1,2})?$/); if (!m) return 0; const t = s.replace(/[.,](?=\d{3}(?:\D|$))/g, '').replace(',', '.'); return parseFloat(t) || 0; }
    if (!/^\d+(?:[.,]\d{3})*$/.test(s)) return 0; const n = parseInt(s.replace(/[.,]/g, ''), 10); return n > 0 && n < 1000 ? n * 1000 : n;
  }
  const NUM = '(?:\\d+(?:tr|triệu|củ)\\d{1,3}|\\d+(?:[.,]\\d{1,3})*\\s*(?:k|nghìn|ngàn|tr|triệu|củ)?)\\s*(?:đồng|vnđ|vnd|đ)?(?![\\p{L}\\d%])', DV = 'cốc|ly|chai|lon|đĩa|dĩa|bát|tô|phần|suất|xiên|con|cái|nồi|két|thùng|kg|lạng|ấm|hộp|gói|người|vại|tháp|quả|chiếc';
  /* typed lines -> {mon:[{ten,sl,gia}], phi:{vat,phucvu,giam,giamPt}, bo:[lines not understood]} ; gia = price of the whole line */
  function parse(text, raw) {
    const out = { mon: [], phi: {}, bo: [] }, low = s => s.toLowerCase();
    for (let l of String(text || '').normalize('NFC').split(/\n|;|,(?=\s)|,(?=[^\d\s])/)) {
      l = l.replace(/^[\s\-•*+]+/, '').replace(/[.\s]+$/, '').trim(); if (!l) continue; const f = low(l), pct = f.match(/(\d+(?:[.,]\d+)?)\s*%/);
      if (/^(tổng|tong|cộng|thành tiền|total)/.test(f)) { const m = f.match(new RegExp(NUM + '\\s*$', 'u')); if (m) out.tong = money(m[0], raw); continue; }
      if (/^(vat|thuế|thue)/.test(f) && pct) { out.phi.vat = +pct[1].replace(',', '.'); continue; }
      if (/^(phí phục vụ|phi phuc vu|phục vụ|service|phí dịch vụ)/.test(f) && pct) { out.phi.phucvu = +pct[1].replace(',', '.'); continue; }
      if (/^(giảm|giam|voucher|khuyến mãi|km|chiết khấu|trừ)/.test(f)) { if (pct) out.phi.giamPt = +pct[1].replace(',', '.'); else { const m = f.match(new RegExp(NUM + '\\s*$', 'u')); if (m) out.phi.giam = (out.phi.giam || 0) + money(m[0], raw); else out.bo.push(l); } continue; }
      let sl = 1, gia = 0, ten = l, unit = false, m;
      if ((m = ten.match(new RegExp('[=:]\\s*(' + NUM + ')\\s*$', 'iu')))) { gia = money(m[1], raw); ten = ten.slice(0, m.index).trim(); const x = ten.match(new RegExp('(\\d+)\\s*[x×*]\\s*' + NUM + '\\s*$', 'iu')); if (x) { sl = +x[1]; ten = ten.slice(0, x.index).trim(); } }
      else if ((m = ten.match(new RegExp('(\\d+)\\s*[x×*]\\s*(' + NUM + ')\\s*$', 'iu')))) { sl = +m[1]; gia = money(m[2], raw) * sl; ten = ten.slice(0, m.index).trim(); }
      else if ((m = ten.match(new RegExp('(' + NUM + ')\\s*(?:/|một|mỗi|1)\\s*(?:' + DV + ')\\s*$', 'iu')))) { gia = money(m[1], raw); unit = true; ten = ten.slice(0, m.index).trim(); }
      else if ((m = ten.match(new RegExp('(?:^|\\s)(' + NUM + ')\\s*$', 'iu')))) { gia = money(m[1], raw); ten = ten.slice(0, m.index).trim(); }
      ten = ten.replace(/\s*(giá|hết|mỗi|là|[-–:=])\s*$/i, ''); if (/\smỗi\s*(cốc|cái|người|đĩa|chai|lon)?$/i.test(ten)) { unit = true; ten = ten.replace(/\smỗi.*$/i, ''); }
      const q = ten.match(new RegExp('^(\\d{1,3})\\s*(?:x\\s+)?(?:(?:' + DV + ')\\s+)?(?=\\p{L})', 'iu')) || ten.match(new RegExp('\\s+x?\\s*(\\d{1,3})\\s*(?:' + DV + ')?$', 'iu')); if (q && sl === 1) { sl = Math.max(1, +q[1]); ten = (q.index === 0 ? ten.slice(q[0].length) : ten.slice(0, q.index)).trim(); }
      if (unit) gia *= sl; if (!ten || !gia || !/\p{L}/u.test(ten)) { out.bo.push(l); continue; } out.mon.push({ ten: ten[0].toUpperCase() + ten.slice(1), sl, gia });
    }
    return out;
  }
  /* cut a whole number in proportion to weights; the parts always add up; equal remainders go to earlier people, turned by `turn` so that it is not always the same one */
  function cut(total, w, step, turn) { step = step || 1; const n = w.length, S = w.reduce((a, b) => a + b, 0); if (!n || !(S > 0)) return w.map(() => 0); const sign = total < 0 ? -1 : 1, T = Math.round(Math.abs(total) / step), raw = w.map(x => T * x / S), out = raw.map(Math.floor); let rest = T - out.reduce((a, b) => a + b, 0); const ord = raw.map((x, i) => [x - Math.floor(x), (i + n - (turn || 0) % n) % n, i]).filter(x => w[x[2]] > 0).sort((a, b) => Math.abs(b[0] - a[0]) > 1e-9 ? b[0] - a[0] : a[1] - b[1]); for (let k = 0; rest > 0; k = (k + 1) % ord.length, rest--) out[ord[k][2]]++; return out.map(x => x * step * sign); }
  const eaters = (m, all) => { if (!m.ai) return all.map(id => [id, 1]); return Object.entries(m.ai).filter(([id, w]) => w > 0 && all.includes(id)); };
  /* one meal: b = {nguoi:[id], mon:[{ten,sl,gia,ai:null|{id:weight}}], phi:{vat,phucvu,giam,giamPt,them}, tra:{id:amount}, ty} -> what each one owes */
  function share(b) {
    const P = b.nguoi || [], own = {}, items = {}; P.forEach(id => { own[id] = 0; items[id] = []; }); let mon = 0; const mo = [];
    (b.mon || []).forEach((m, k) => { const e = eaters(m, P); mon += m.gia; if (!e.length) { mo.push(m.id || k); return; } const c = cut(m.gia, e.map(x => x[1]), 1, k); e.forEach((x, i) => { own[x[0]] += c[i]; items[x[0]].push([m.ten, c[i], m.id]); }); });
    const f = b.phi || {}, giam = Math.min(mon, Math.round((f.giam || 0) + mon * (f.giamPt || 0) / 100)), base = mon - giam, pv = Math.round(base * (f.phucvu || 0) / 100), vat = Math.round((base + pv) * (f.vat || 0) / 100), them = Math.round(f.them || 0), ty = b.ty > 0 ? b.ty : 1, tong = Math.round((base + pv + vat + them) * ty);
    const w = P.map(id => own[id]), any = w.some(x => x > 0), phan = {}, open = mo.length > 0; const paid = Object.values(b.tra || {}).reduce((a, x) => a + (x || 0), 0);
    // fees follow what was eaten; a flat extra (parking, tip) is shared by heads
    const prop = cut(Math.round((base + pv + vat) * ty), any ? w : P.map(() => 1)), flat = cut(tong - Math.round((base + pv + vat) * ty), P.map(() => 1)); P.forEach((id, i) => phan[id] = prop[i] + flat[i]);
    return { mon, giam, phucvu: pv, vat, them, tong, phan, items, chua: mo, open, paid, thieu: tong - paid };
  }
  /* balance over meals and paid-back money: plus = others owe this person */
  function balance(meals, backs) { const B = {}; const add = (id, n) => B[id] = (B[id] || 0) + n; for (const b of meals) { const s = share(b); if (!s.tong || s.open || s.paid !== s.tong) continue; for (const id in s.phan) add(id, -s.phan[id]); for (const id in b.tra) add(id, b.tra[id] || 0); } for (const x of backs || []) { add(x.tu, x.so); add(x.toi, -x.so); } return B; }
  /* fewest transfers: split people into the most groups that cancel out, then settle inside each */
  function settle(B, step) {
    let L = Object.entries(B).filter(x => Math.abs(x[1]) >= 1).map(x => [x[0], Math.round(x[1])]); if (step > 1) { L = L.map(([i, v]) => [i, Math.round(v / step) * step]).filter(x => x[1]); const d = L.reduce((a, x) => a + x[1], 0); if (d && L.length) { L.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])); const k = L.findIndex(x => x[1] > 0); L[k < 0 ? 0 : k][1] -= d; L = L.filter(x => x[1]); } }
    const n = L.length, groups = []; if (n && n <= 14) { const F = 1 << n, sum = new Array(F).fill(0), dp = new Int8Array(F), pre = new Int32Array(F); for (let m = 1; m < F; m++) { const l = 31 - Math.clz32(m); sum[m] = sum[m ^ 1 << l] + L[l][1]; let b = -1, p = 0; for (let i = 0; i < n; i++) if (m >> i & 1) { const q = dp[m ^ 1 << i]; if (q > b) { b = q; p = m ^ 1 << i; } } dp[m] = b + (sum[m] === 0 ? 1 : 0); pre[m] = p; } let m = F - 1, g = []; while (m) { g.push(L[31 - Math.clz32(m ^ pre[m])]); m = pre[m]; if (sum[m] === 0) { groups.push(g); g = []; } } if (g.length) groups.push(g); } else if (n) groups.push(L);
    const out = []; for (const g of groups) { const no = g.filter(x => x[1] < 0).map(x => [x[0], -x[1]]).sort((a, b) => b[1] - a[1]), co = g.filter(x => x[1] > 0).map(x => [...x]).sort((a, b) => b[1] - a[1]); let i = 0, j = 0; while (i < no.length && j < co.length) { const v = Math.min(no[i][1], co[j][1]); if (v > 0) out.push({ tu: no[i][0], toi: co[j][0], so: v }); no[i][1] -= v; co[j][1] -= v; if (!no[i][1]) i++; if (!co[j][1]) j++; } } return out.sort((a, b) => b.so - a.so);
  }
  /* VietQR (EMVCo + NAPAS 247, transfer to an account) */
  const crc = s => { let c = 0xffff; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let k = 0; k < 8; k++) c = (c & 0x8000 ? c << 1 ^ 0x1021 : c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); };
  const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v, ascii = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const soTk = s => String(s || '').replace(/[\s.\-]/g, '').toUpperCase(), okTk = t => !!t && BANKS.some(b => b[0] === t.bin) && /^[A-Z0-9]{5,19}$/.test(soTk(t.so));
  function vietqr({ bin, so, tien, nd }) { so = soTk(so); if (!okTk({ bin, so })) throw new Error('tk'); tien = Math.round(tien || 0); const s = tlv('00', '01') + tlv('01', tien ? '12' : '11') + tlv('38', tlv('00', 'A000000727') + tlv('01', tlv('00', bin) + tlv('01', so)) + tlv('02', 'QRIBFTTA')) + tlv('53', '704') + (tien ? tlv('54', String(tien)) : '') + tlv('58', 'VN') + (ascii(nd) ? tlv('62', tlv('08', ascii(nd).slice(0, 25).trim())) : '') + '6304'; return s + crc(s); }
  const dong = n => Math.round(n || 0).toLocaleString('vi') + 'đ', gon = n => { n = Math.round(n || 0); const a = Math.abs(n); return a >= 1e6 ? (n / 1e6).toLocaleString('vi', { maximumFractionDigits: 3 }) + ' triệu' : a >= 1000 && a % 1000 === 0 ? (n / 1000).toLocaleString('vi') + 'k' : n.toLocaleString('vi') + 'đ'; };
  /* notebook: documents <collection>/<id>; this device first, the shared database when there is one */
  const COL = ['ban', 'bua', 'tra', 'toi'], KEY = 'cuabill';
  function open(o) {
    o = o || {}; let ls = null; try { ls = o.storage || root.localStorage; ls.getItem(KEY); } catch { ls = null; } let box = { docs: {}, q: {} }; try { const v = JSON.parse(ls.getItem(KEY)); if (v && v.docs && v.q) box = v; } catch {}
    const subs = new Set(), busy = new Set(), clone = v => v == null ? null : JSON.parse(JSON.stringify(v)); let db = null, timer = 0, tries = 0, told = false; const save = () => { try { ls && ls.setItem(KEY, JSON.stringify(box)); } catch {} }, val = p => p in box.q ? box.q[p].v : box.docs[p] || null;
    const tell = why => { if (told) return; told = true; Promise.resolve().then(() => { told = false; subs.forEach(f => { try { f(why); } catch (e) { console.error(e); } }); }); };
    const st = { mode: 'local', error: null, onChange(f) { subs.add(f); return () => subs.delete(f); }, get: p => clone(val(p)), all(c) { const r = {}; for (const p of new Set(Object.keys(box.docs).concat(Object.keys(box.q)))) if (p.startsWith(c + '/')) { const v = val(p); if (v) r[p.slice(c.length + 1)] = clone(v); } return r; },
      set(p, v) { v = clone(v); if (JSON.stringify(val(p)) === JSON.stringify(v)) return; box.q[p] = { v, n: (box.q[p] ? box.q[p].n : 0) + 1 }; if (!db && !o.claude) local(p); save(); tell('sua'); pump(); }, patch(p, v) { const n = Object.assign({}, val(p) || {}, v); for (const k in n) if (n[k] === undefined || n[k] === null) delete n[k]; st.set(p, Object.keys(n).length ? n : null); }, id: () => 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), get pending() { return db ? Object.keys(box.q).length : 0; } };
    function local(p) { const e = box.q[p]; if (e.v === null) delete box.docs[p]; else box.docs[p] = e.v; delete box.q[p]; }
    async function pump() { if (!db || timer) return; for (const p of Object.keys(box.q)) { if (busy.has(p) || !box.q[p]) continue; busy.add(p); const e = box.q[p], n = e.n; try { const r = db.doc(p); if (e.v === null) await r.delete(); else await r.set(clone(e.v)); if (e.v === null) delete box.docs[p]; else box.docs[p] = e.v; if (box.q[p] && box.q[p].n === n) delete box.q[p]; tries = 0; st.error = null; save(); } catch (x) { st.error = x && x.code || 'loi'; if (['not_granted', 'revoked'].includes(st.error)) { db = null; st.mode = 'local'; tell('mat'); return; } if (tries < 7) timer = setTimeout(() => { timer = 0; pump(); }, 1500 * 2 ** tries++); return; } finally { busy.delete(p); } if (box.q[p]) return pump(); } }
    function attach(d) { db = d; st.mode = 'db'; const ok = new Set(); let done; const first = new Promise(r => done = r), got = c => { ok.add(c); if (ok.size === COL.length) done(); };
      for (const c of COL) d.collection(c).limit(1000).onSnapshot(s => { const cache = s.metadata && s.metadata.fromCache, seen = new Set(); s.docs.forEach(x => { const p = c + '/' + x.id; seen.add(p); if (!busy.has(p)) box.docs[p] = clone(x.data()); }); if (!cache) for (const p of Object.keys(box.docs)) if (p.startsWith(c + '/') && !seen.has(p) && !busy.has(p)) delete box.docs[p]; save(); tell('dongbo'); got(c); }, () => got(c)); pump(); return first; }
    let use; try { use = o.db !== undefined ? Promise.resolve(o.db) : o.claude && o.claude.use ? Promise.resolve(o.claude.use('db')) : Promise.resolve(null); } catch { use = Promise.resolve(null); }
    const wired = use.catch(() => null).then(d => d ? attach(d) : void 0); return Promise.race([wired, new Promise(r => setTimeout(r, o.timeoutMs || 3000))]).then(() => st);
  }
  C.Store = { open };
  C.Split = { BANKS, money, parse, cut, share, balance, settle, vietqr, crc, okTk, soTk, ascii, dong, gon };
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
