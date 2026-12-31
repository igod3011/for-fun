'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const S = require('../js/store.js'), { makeDb, makeStorage, err } = require('./fake-db.js');
const film = (ten, n) => ({ ten: ten || 'Thử', kho: '16:9', nhac: 'cang', canh: Array.from({ length: n || 2 }, (_, i) => ({ id: 'c' + (i + 1), loi: 'câu ' + i, tu: i * 5, den: i * 5 + 5, may: 'sat', mon: [{ id: 'c' + (i + 1) + 'm1', loai: 'giay', chu: 'tiền', mau: 'vang' }] })) });
const kv = () => { const m = new Map(); return { ben: true, m, get: async k => m.get(k), set: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); }, keys: async () => [...m.keys()] }; };
const O = x => Object.assign({ storage: makeStorage(), kv: kv(), db: null, assets: null, debounceMs: 10, backoffMs: 5, timeoutMs: 300 }, x), zz = ms => new Promise(r => setTimeout(r, ms));

test('normalize: chịu được rác, sửa id trùng', () => {
  for (const x of [null, 5, 'x', [], {}, { canh: 5 }]) assert.equal(S.normalize(x), null);
  const f = S.normalize({ canh: [null, { id: 'c1', mon: [{ loai: 'la' }, { loai: 'giay' }, null, { loai: '__proto__' }] }, { id: 'c1', tu: 9, den: 3, may: 'bay', mon: 'x' }] });
  assert.equal(f.canh.length, 2); assert.equal(f.canh[0].mon.length, 1); assert.equal(f.canh[0].mon[0].id, 'c1m1'); assert.notEqual(f.canh[1].id, 'c1'); assert.ok(f.canh[1].den > f.canh[1].tu); assert.equal(f.canh[1].may, 'sat'); assert.equal(f.kho, '16:9'); assert.equal(f.nhac, null);
});
test('trên máy: tạo, lưu trễ, mở lại, nhân bản, xoá, khôi phục', async () => {
  const o = O(), s = await S.open(o); assert.equal(s.mode, 'local'); assert.deepEqual(s.list(), []); assert.equal(o.storage.length, 0, 'mở trang không ghi gì');
  const f = s.create(film('Một', 3)); assert.ok(f.id); assert.equal(s.list()[0].soCanh, 3); assert.equal(s.list()[0].dai, 15);
  f.ten = 'Hai'; s.save(f); assert.equal((await s.get(f.id)).ten, 'Hai', 'đọc thấy ngay bản chưa ghi'); f.ten = 'Ba'; s.save(f); await zz(30); s.close();
  const t = await S.open(o); assert.equal((await t.get(f.id)).ten, 'Ba'); const d = await t.duplicate(f.id); assert.notEqual(d.id, f.id); assert.match(d.ten, /bản sao/); assert.equal(t.list().length, 2);
  await t.remove(f.id); assert.equal(t.list().length, 1); assert.equal(t.trash().length, 1); assert.ok(await t.get(f.id)); await t.restore(f.id); assert.equal(t.list().length, 2); assert.equal(t.purge(f.id), false, 'chưa vào thùng rác thì không xoá hẳn'); await t.remove(f.id); assert.equal(t.purge(f.id), true); assert.equal(await t.get(f.id), null); assert.equal(t.save({ x: 1 }), false); t.close();
});
test('đóng trang giữa lúc chờ lưu: không mất', async () => { const o = O({ debounceMs: 60000 }), s = await S.open(o), f = s.create(film()); f.ten = 'Vừa gõ'; s.save(f); s.close(); const t = await S.open(o); assert.equal((await t.get(f.id)).ten, 'Vừa gõ'); t.close(); });
test('db: lưu, gộp nhiều lần sửa, mở ở máy khác', async () => {
  const d = makeDb(), s = await S.open(O({ db: d.api })); assert.equal(s.mode, 'db'); assert.equal(d.writes, 0); const f = s.create(film('A')); await s.flush(); const w = d.writes; for (let i = 0; i < 20; i++) { f.ten = 'A' + i; s.save(f); } await zz(40); await s.flush(); assert.ok(d.writes - w <= 2, 'ghi ' + (d.writes - w)); assert.equal(d.overlap, 0); assert.equal(s.pending, 0);
  const t = await S.open(O({ db: d.api })); assert.equal((await t.get(f.id)).ten, 'A19'); assert.equal(t.list().length, 1); d.remoteDelete('phim/' + f.id); await zz(5); assert.equal(t.list().length, 0); s.close(); t.close();
});
test('phim lớn hơn 256 KB được chia và ghép lại nguyên vẹn', async () => {
  const d = makeDb(), s = await S.open(O({ db: d.api })), big = film('To', 900); big.canh.forEach(c => { c.loi = 'Tiền đã đi đâu về đâu? '.repeat(22); }); const f = s.create(big); assert.ok(await s.flush(), 'lỗi ' + s.error); const parts = [...d.docs.keys()].filter(k => k.startsWith('phim_phan/')); assert.ok(parts.length >= 2); assert.ok([...d.docs.values()].every(v => Buffer.byteLength(JSON.stringify(v)) <= 262144));
  const t = await S.open(O({ db: d.api })), g = await t.get(f.id); assert.equal(g.canh.length, 900); assert.equal(g.canh[899].loi, big.canh[899].loi); assert.equal(t.list()[0].soCanh, 900); g.canh = g.canh.slice(0, 3); t.save(g); await t.flush(); assert.equal([...d.docs.keys()].filter(k => k.startsWith('phim_phan/')).length, 0, 'dọn phần cũ'); s.close(); t.close();
});
test('mạng lỗi thì thử lại, mất quyền thì về máy, hết chỗ thì báo', async () => {
  const d = makeDb(), s = await S.open(O({ db: d.api })); d.failNext.push('unavailable', 'unavailable'); const f = s.create(film('L')); await zz(120); assert.equal(s.pending, 0); assert.ok(d.docs.has('phim/' + f.id)); d.failAll = 'quota_exceeded'; f.ten = 'Q'; s.save(f); await zz(40); assert.equal(s.error, 'quota_exceeded'); assert.equal((await s.get(f.id)).ten, 'Q'); d.failAll = null; await s.flush(); assert.equal(d.docs.get('phim/' + f.id).ten, 'Q'); assert.equal(s.error, null); d.failAll = 'revoked'; f.ten = 'R'; s.save(f); await zz(40); assert.equal(s.mode, 'local'); assert.equal((await s.get(f.id)).ten, 'R'); s.close();
});
test('hai máy cùng sửa: giữ cả hai bản', async () => {
  const d = makeDb(), a = await S.open(O({ db: d.api })), f = a.create(film('Gốc')); await a.flush(); const o = O({ db: d.api, debounceMs: 60000 }), b = await S.open(o), g = await b.get(f.id); const old = b.list()[0]; assert.equal(old.ten, 'Gốc');
  const store2 = O({ db: null, storage: o.storage }); b.close(); const off = await S.open(store2); g.ten = 'Sửa lúc mất mạng'; off.save(g); await off.flush(); off.close(); f.ten = 'Máy A sửa'; a.save(f); await a.flush(); const c = await S.open(O({ db: d.api, storage: o.storage })); await zz(20); await c.flush(); assert.deepEqual(c.list().map(x => x.ten).sort(), ['Máy A sửa', 'Sửa lúc mất mạng (bản sửa trên máy này)'].sort()); assert.ok(c.xungDot); a.close(); c.close();
});
test('hoàn tác 50 bước, gộp thao tác kéo', () => {
  let t = 0; const h = S.history({ n: 0 }, { now: () => t }); for (let i = 1; i <= 60; i++) { t += 5000; h.commit({ n: i }, 'bước ' + i); } assert.equal(h.size, 50); let k = 0; while (h.undo()) k++; assert.equal(k, 50); assert.equal(h.film.n, 10); assert.equal(h.canUndo, false); assert.equal(h.redo().n, 11); h.commit({ n: 99 }); assert.equal(h.canRedo, false);
  const z = h.size; for (let i = 0; i < 30; i++) { t += 16; h.commit({ n: 100 + i }, { gop: 'keo:c1m1' }); } assert.equal(h.size, z + 1); assert.equal(h.undo().n, 99); const s2 = h.size; h.commit({ n: 99 }); assert.equal(h.size, s2, 'không đổi thì không tính'); const f = h.film; f.n = 5; h.commit(f); assert.equal(h.undo().n, 99, 'sửa thẳng vào film vẫn hoàn tác được');
});
test('ảnh: lên assets nếu có, không thì giữ trên máy và đánh dấu', async () => {
  const png = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }); let n = 0; const as = { upload: async b => { if (n++ === 1) throw err('quota_exceeded'); return { id: 'as' + n, url: '/_blob/as' + n }; } }; const s = await S.open(O({ assets: as })); await zz(1); const a = await s.addPicture(png); assert.deepEqual(a, { id: 'as1', taiMay: false }); const b = await s.addPicture(png); assert.equal(b.taiMay, true); assert.ok(s.isLocal(b.id)); assert.equal((await s.picture(b.id)).size, 3); assert.equal(await s.picture('khong-co'), null); await assert.rejects(s.addPicture(null));
  const f = film(); f.canh[0].mon.push({ id: 'z', loai: 'anh', anh: b.id, chu: '' }); const up = await s.liftPictures(f); assert.match(up.canh[0].mon[1].anh, /^as/); s.close();
});
test('xuất / nhập JSON kèm ảnh', async () => {
  const s = await S.open(O()), p = await s.addPicture(new Blob([new Uint8Array([9, 8, 7])], { type: 'image/png' })), x = film('Xuất'); x.canh[0].mon.push({ id: 'c1m2', loai: 'anh', anh: p.id, chu: '' }); const f = s.create(x), j = await s.exportJSON(f.id, { anh: true }); const t = await S.open(O()), r = await t.importJSON(j); assert.equal(r.ok, true); assert.equal(r.thieuAnh, 0); assert.equal(r.phim.ten, 'Xuất'); const id = r.phim.canh[0].mon[1].anh; assert.deepEqual(new Uint8Array(await (await t.picture(id)).arrayBuffer()), new Uint8Array([9, 8, 7]));
  const j2 = await s.exportJSON(f.id), r2 = await (await S.open(O())).importJSON(j2); assert.equal(r2.thieuAnh, 1); for (const bad of ['{', '5', '[]', '{"a":1}']) { const q = await t.importJSON(bad); assert.equal(q.ok, false); assert.ok(q.loi); } assert.equal(await t.exportJSON('nope'), null);
});
test('bộ nhớ máy đầy: phim vẫn dùng được và báo lỗi', async () => { const st = makeStorage(), s = await S.open(O({ storage: st })); st.full = true; const f = s.create(film('Đầy')); assert.equal((await s.get(f.id)).ten, 'Đầy'); assert.equal(s.persistent, false); assert.equal(s.error, 'day'); s.close(); });
