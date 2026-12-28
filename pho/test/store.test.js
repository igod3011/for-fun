'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
require('../js/types.js'); require('../js/brain.js'); const Store = require('../js/store.js'); const { makeDb, makeStorage, err } = require('./fake-db.js');
const Pho = globalThis.Pho, sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 3000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('quá giờ: ' + f); await sleep(3); } };
const claude = (db, ms = 0) => ({ use: async n => { if (ms) await sleep(ms); return n === 'db' ? db : null; } });
const E = (text, day = '2026-12-28', h = 12) => Object.assign(Pho.Brain.localUnderstand(text, { now: new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8), h) })[0], { day });
const doc = (text, day, x) => Object.assign(E(text, day), x);
const mk = (o) => Store.open(Object.assign({ timeoutMs: 400, backoffMs: 5 }, o));

test('không có db: chạy bằng localStorage, mở lại còn nguyên', async () => {
  const st = makeStorage(); let s = await mk({ claude: claude(null), storage: st }); assert.equal(s.mode, 'local'); assert.equal(s.persistent, true); assert.equal(s.entries.length, 0);
  const [a] = s.add([E('ăn phở')]); assert.match(a.id, /^e/); assert.equal(s.entries.length, 1); assert.equal((await s.setSettings({ street: 'Hàng Gà' })).street, 'Hàng Gà'); s.close();
  s = await mk({ claude: claude(null), storage: st }); assert.equal(s.entries.length, 1); assert.equal(s.entries[0].text, 'ăn phở'); assert.equal(s.settings.street, 'Hàng Gà'); assert.equal(s.settings.muted, false);
  s.remove(a.id); s.close(); s = await mk({ claude: claude(null), storage: st }); assert.equal(s.entries.length, 0);
});
test('localStorage ném lỗi hoặc không có: vẫn dùng được trong phiên', async () => {
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); }, key() {}, length: 0 };
  const s = await mk({ claude: undefined, storage: bad }); assert.equal(s.persistent, false); s.add(E('cắt tóc')); assert.equal(s.entries.length, 1); const s2 = await mk({ claude: { use() { throw new Error('no'); } }, storage: null }); s2.add(E('a')); assert.equal(s2.entries.length, 1);
  const s3 = await mk({ claude: { use: () => Promise.reject(err('not_granted')) }, storage: null }); assert.equal(s3.mode, 'local');
});
test('mở trang không bao giờ ghi', async () => { const db = makeDb(); const s = await mk({ claude: claude(db.api), storage: makeStorage() }); await sleep(40); assert.equal(db.writes, 0); assert.equal(s.mode, 'db'); assert.equal(s.synced, true); assert.equal(s.pending, 0); s.close(); });
test('thêm, sửa, xoá, hoàn tác trên db', async () => {
  const db = makeDb(), st = makeStorage(), s = await mk({ claude: claude(db.api), storage: st }); let calls = 0; const off = s.onChange(() => calls++);
  const r = s.add([E('sáng cà phê'), E('trưa ăn phở')]); assert.equal(r.length, 2); assert.notEqual(r[0].id, r[1].id); assert.equal(s.entries.length, 2, 'lạc quan: có ngay'); assert.equal(s.pending, 2);
  await until(() => s.pending === 0); assert.ok(calls > 0); assert.equal(db.docs.size, 2); assert.deepEqual(db.docs.get('entries/' + r[0].id).text, 'sáng cà phê'); assert.equal([...st._m.keys()].filter(k => k.startsWith('pho:q:')).length, 0);
  s.update(r[0].id, { sign: 'cà phê lan', mood: 9, type: 'bay' }); assert.equal(s.entries.find(e => e.id === r[0].id).sign, 'CÀ PHÊ LAN'); await until(() => s.pending === 0); const d = db.docs.get('entries/' + r[0].id); assert.equal(d.mood, 2); assert.equal(d.type, 'khac'); assert.equal(d.text, 'sáng cà phê');
  const gone = s.remove(r[1].id); assert.equal(s.entries.length, 1); await until(() => s.pending === 0); assert.equal(db.docs.size, 1); s.restore(gone); assert.equal(s.entries.length, 2); await until(() => s.pending === 0); assert.equal(db.docs.size, 2); assert.equal(db.docs.get('entries/' + r[1].id).text, 'trưa ăn phở');
  assert.equal(s.update('khong-co', { mood: 1 }), null); assert.equal(s.remove('khong-co'), null); const w = db.writes; s.update(r[0].id, { mood: 2 }); await sleep(15); assert.equal(db.writes, w, 'không đổi thì không ghi'); off(); const c = calls; s.add(E('x y')); await sleep(5); assert.equal(calls, c); s.close();
});
test('mỗi tài liệu một lần ghi, tối đa 4 song song, bản cuối thắng', async () => {
  const db = makeDb({ latency: 8 }), s = await mk({ claude: claude(db.api), storage: makeStorage() }); const [a] = s.add(E('gym')); for (let i = -2; i <= 2; i++) { s.update(a.id, { mood: i }); await sleep(3); } s.add(Array.from({ length: 20 }, (_, i) => E('phở ' + i)));
  await until(() => s.pending === 0); assert.equal(db.overlap, 0); assert.ok(db.maxParallel <= 4); assert.equal(db.docs.get('entries/' + a.id).mood, 2); assert.equal(db.docs.size, 21); s.close();
});
test('lỗi tạm thời: thử lại rồi xong, hàng chờ sống qua lần mở lại', async () => {
  const db = makeDb(), st = makeStorage(); let s = await mk({ claude: claude(db.api), storage: st }); db.failNext.push('unavailable', 'resource_exhausted', 'unavailable'); s.add(E('đá bóng')); await until(() => s.pending === 0); assert.equal(db.docs.size, 1);
  db.failAll = 'unavailable'; s.add(E('bơi')); await sleep(30); assert.equal(s.pending, 1); assert.equal(s.error, 'unavailable'); assert.equal(s.entries.length, 2); s.close();
  db.failAll = null; s = await mk({ claude: claude(db.api), storage: st }); assert.equal(s.entries.length, 2); await until(() => s.pending === 0); assert.equal(db.docs.size, 2); assert.equal(s.error, null); s.close();
});
test('hết chỗ: không thử lặp vô hạn, không mất chữ', async () => { const db = makeDb(), s = await mk({ claude: claude(db.api), storage: makeStorage() }); db.failAll = 'quota_exceeded'; s.add(E('nhậu')); await sleep(60); assert.equal(s.error, 'quota_exceeded'); assert.equal(s.pending, 1); assert.equal(s.entries.length, 1); db.failAll = null; await s.flush(); await until(() => s.pending === 0); assert.equal(db.docs.size, 1); s.close(); });
test('bị thu quyền giữa chừng: về máy, dữ liệu còn', async () => { const db = makeDb({ docs: { 'entries/a': doc('ăn phở', '2026-12-01') } }), s = await mk({ claude: claude(db.api), storage: makeStorage() }); assert.equal(s.entries.length, 1); db.kill('revoked'); await sleep(5); assert.equal(s.mode, 'local'); assert.equal(s.entries.length, 1); s.add(E('chè')); assert.equal(s.entries.length, 2); assert.equal(s.pending, 1); s.close(); });
test('máy khác thêm / sửa / xoá thì thấy ngay', async () => { const db = makeDb(), s = await mk({ claude: claude(db.api), storage: makeStorage() }); db.remoteSet('entries/z1', doc('cắt tóc', '2026-12-05')); await until(() => s.entries.length === 1); db.remoteSet('entries/z1', doc('cắt tóc', '2026-12-05', { sign: 'TÓC MỚI' })); await until(() => s.entries[0].sign === 'TÓC MỚI'); db.remoteDelete('entries/z1'); await until(() => s.entries.length === 0); db.remoteSet('meta/settings', { street: 'Hàng Bạc' }); await until(() => s.settings.street === 'Hàng Bạc'); s.close(); });
test('tài liệu hỏng: bỏ qua hoặc vá, không sập, không xoá của người ta', async () => {
  const db = makeDb({ docs: { 'entries/ok': doc('phở', '2026-12-02'), 'entries/b1': {}, 'entries/b2': { day: '2026-13-44', text: 'x' }, 'entries/b3': { day: '2026-12-03', text: 'chỉ có chữ' }, 'entries/b4': { day: '2026-12-04', text: 5, at: 'x' }, 'entries/b5': { day: '2026-12-05', text: 'lạ', type: '__proto__', mood: 'NaN', props: 'mua', who: [1, 'Lan'], amount: '5', sign: { a: 1 }, key: {}, at: null } } });
  const s = await mk({ claude: claude(db.api), storage: makeStorage() }); assert.deepEqual(s.entries.map(e => e.id), ['ok', 'b3', 'b5']); const x = s.entries[2]; assert.equal(x.type, 'khac'); assert.equal(x.mood, 0); assert.deepEqual(x.props, []); assert.deepEqual(x.who, ['Lan']); assert.equal(x.amount, null); assert.equal(x.key, null); assert.ok(x.sign.length); assert.equal(Pho.Brain.dayOf(x.at), '2026-12-05'); assert.equal(db.docs.size, 6); assert.equal(db.writes, 0); assert.throws(() => db.api.doc('meta/settings/x'), TypeError); s.close();
});
test('db đến muộn: bắt đầu trên máy rồi gộp lên, không trùng không mất', async () => {
  const db = makeDb({ docs: { 'entries/cu': doc('về quê', '2026-11-01'), 'meta/settings': { street: 'Hàng Cũ', muted: true } } }), st = makeStorage(); const s = await mk({ claude: claude(db.api, 80), storage: st, timeoutMs: 10 }); assert.equal(s.mode, 'local'); const [a] = s.add([E('ăn phở'), E('nhậu')]); s.setSettings({ street: 'Hàng Mới' }); s.remove(a.id); assert.equal(s.entries.length, 1);
  await until(() => s.mode === 'db' && s.pending === 0); assert.deepEqual(s.entries.map(e => e.text), ['về quê', 'nhậu']); assert.equal(db.docs.get('meta/settings').street, 'Hàng Mới'); assert.equal(db.docs.get('meta/settings').muted, true, 'cài đặt khác trên db không bị đè'); assert.equal(s.settings.muted, true); assert.equal([...db.docs.keys()].filter(k => k.startsWith('entries/')).length, 2); s.close();
});
test('ảnh chụp từ bộ nhớ đệm trống không làm mất dữ liệu', async () => { const st = makeStorage({ 'pho:mirror': JSON.stringify([doc('phở', '2026-12-01', { id: 'm1' })]) }), db = makeDb({ cached: true, latency: 30, docs: { 'entries/m1': doc('phở', '2026-12-01') } }); const seen = []; const s = await mk({ claude: claude(db.api), storage: st }); s.onChange(x => seen.push(x.entries.length)); await sleep(60); assert.ok(seen.every(n => n === 1)); assert.equal(s.entries.length, 1); assert.equal(db.writes, 0); s.close(); });
test('xoá ở máy khác lúc mình tắt trang: bản sao cũ cũng mất theo', async () => { const st = makeStorage({ 'pho:mirror': JSON.stringify([doc('phở', '2026-12-01', { id: 'm1' }), doc('bún', '2026-12-02', { id: 'm2' })]) }), db = makeDb({ docs: { 'entries/m2': doc('bún', '2026-12-02') } }), s = await mk({ claude: claude(db.api), storage: st }); assert.deepEqual(s.entries.map(e => e.id), ['m2']); s.close(); });
test('hàng nghìn tầng: đọc theo trang, đủ và không trùng', async () => {
  const docs = {}, B = Pho.Brain._; for (let i = 0; i < 3456; i++) docs['entries/k' + i] = { day: B.fromNum(B.num('2026-12-28') - (i / 4 | 0)), at: i, text: 'câu ' + i, sign: 'PHỞ', type: 'an', mood: 0, props: [], who: [], key: null, keyLabel: null, amount: null };
  const db = makeDb({ docs }), s = await mk({ claude: claude(db.api), storage: makeStorage(), timeoutMs: 4000 }); await until(() => s.synced && s.entries.length === 3456, 6000); assert.equal(new Set(s.entries.map(e => e.id)).size, 3456); db.remoteDelete('entries/k3'); await until(() => s.entries.length === 3455); assert.ok(db.reads <= 6); s.close();
});
test('hơn 1000 tầng cùng một ngày cũng không kẹt', async () => { const docs = {}; for (let i = 0; i < 1500; i++) docs['entries/k' + i] = { day: i < 1200 ? '2026-12-20' : '2026-12-01', at: i, text: 'c' + i, sign: 'A' }; const db = makeDb({ docs }), s = await mk({ claude: claude(db.api), storage: makeStorage(), timeoutMs: 1000 }); await until(() => s.synced); assert.ok(s.entries.length >= 1300); assert.ok(db.reads < 10); s.close(); });
test('xuất rồi nhập', async () => {
  const s = await mk({ claude: claude(null), storage: makeStorage() }); s.add([E('ăn phở'), E('cắt tóc', '2026-12-05')]); s.setSettings({ street: 'Hàng Đào' }); const j = s.exportJSON(); assert.equal(s.importJSON(j).added, 0); const t = await mk({ claude: claude(null), storage: makeStorage() }); const r = t.importJSON(j); assert.equal(r.added, 2); assert.equal(t.settings.street, 'Hàng Đào'); assert.deepEqual(t.entries, s.entries); assert.equal(t.importJSON('hỏng{').ok, false); assert.equal(t.importJSON('{"a":1}').ok, false); assert.deepEqual(t.importJSON(JSON.stringify([{ id: '../x', day: '2026-01-01', text: 'lạ' }, null, 7, { day: 'x' }])), { ok: true, added: 1, skipped: 3 });
});
test('localStorage đầy: vẫn giữ trong phiên', async () => { const st = makeStorage(), s = await mk({ claude: claude(null), storage: st }); st.full = true; s.add(E('phở')); assert.equal(s.entries.length, 1); assert.equal(s.persistent, false); });
