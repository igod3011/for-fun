/* Ghim.Store – cất phim và ảnh. db + assets của artifact nếu có; nếu không thì trên máy này (localStorage cho phim, IndexedDB cho ảnh).
   Mở trang không bao giờ tự ghi. Mỗi phim chưa lên db nằm ở khoá riêng 'ghim:q:<id>' nên tắt trang không mất, hai tab không đè nhau. */
(function (root) {
  'use strict';
  const Ghim = root.Ghim = root.Ghim || {};
  if (!Ghim.LOAI && typeof require === 'function' && typeof module !== 'undefined') require('./base.js');
  const QP = 'ghim:q:', MP = 'ghim:m:', LIMIT = 240000, STEPS = 50, DAY = 864e5;
  const GONE = new Set(['revoked', 'not_granted', 'capability_disabled', 'capability_removed']), FATAL = new Set(['quota_exceeded', 'invalid_argument', 'transform_error']);
  const idOk = s => typeof s === 'string' && /^[A-Za-z0-9_-]{1,60}$/.test(s), plain = v => JSON.parse(JSON.stringify(v));
  const bytes = s => { let n = 0; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); n += c < 128 ? 1 : c < 2048 ? 2 : c >= 0xd800 && c < 0xdc00 ? (i++, 4) : 3; } return n; };
  let seq = 0; const newId = (p, now) => p + now.toString(36) + (seq++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 6).padEnd(4, '0');
  const later = (f, t) => { const h = setTimeout(f, t); if (h && h.unref) h.unref(); return h; };

  /* làm sạch một phim từ bên ngoài (db, file nhập): giữ đúng khung, bỏ cảnh hỏng, không bao giờ ném lỗi */
  function normalize(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x) || !Array.isArray(x.canh)) return null; let p; try { p = plain(x); } catch (_) { return null; }
    const f = Object.assign({}, p, { id: idOk(p.id) ? p.id : '', ten: String(p.ten || 'Phim chưa đặt tên').slice(0, 120), kho: p.kho === '9:16' ? '9:16' : '16:9', nhac: ['tram', 'cang', 'nhe'].includes(p.nhac) ? p.nhac : null, giong: p.giong && typeof p.giong === 'object' ? p.giong : null }); const ids = new Set(), mids = new Set(); let t = 0;
    f.canh = p.canh.filter(c => c && typeof c === 'object').slice(0, 2000).map((c, i) => {
      let id = idOk(c.id) && !ids.has(c.id) ? c.id : ''; if (!id) { let k = i + 1; while (ids.has('c' + k)) k++; id = 'c' + k; } ids.add(id); const tu = isFinite(c.tu) && c.tu !== null ? Math.max(0, +c.tu) : t, den = isFinite(c.den) && +c.den > tu ? +c.den : tu + 5; t = den;
      return Object.assign({}, c, { id, loi: String(c.loi || ''), tu, den, may: c.may in Ghim.MAY ? c.may : 'sat', mon: (Array.isArray(c.mon) ? c.mon : []).filter(m => m && typeof m === 'object' && Object.prototype.hasOwnProperty.call(Ghim.LOAI, m.loai)).slice(0, 6).map((m, k) => { let mid = idOk(m.id) && !mids.has(m.id) ? m.id : ''; if (!mid) { let q = k + 1; while (mids.has(id + 'm' + q)) q++; mid = id + 'm' + q; } mids.add(mid); return Object.assign({}, m, { id: mid }); }) });
    }); return f;
  }
  const headOf = (f, now) => ({ id: f.id, ten: f.ten, kho: f.kho, soCanh: f.canh.length || f.phan && f.soCanh || 0, dai: f.phan && !f.canh.length ? f.dai || 0 : f.canh.length ? Math.round(f.canh[f.canh.length - 1].den * 100) / 100 : 0, sua: f.sua || now, tao: f.tao || now, xoa: f.xoa || 0 });
  // phim lớn hơn một tài liệu: tách cảnh thành nhiều phần
  function pack(f) {
    const { canh, ...rest } = f, all = JSON.stringify(f); if (bytes(all) <= LIMIT) return { head: Object.assign({}, rest, { canh, phan: 0 }), parts: [] }; const parts = []; let cur = [], n = 0; canh.forEach(c => { const b = bytes(JSON.stringify(c)) + 1; if (b > LIMIT) throw Object.assign(new Error('Một cảnh quá lớn'), { code: 'invalid_argument' }); if (n + b > LIMIT) { parts.push(cur); cur = []; n = 0; } cur.push(c); n += b; }); if (cur.length) parts.push(cur); return { head: Object.assign({}, rest, { canh: [], phan: parts.length, soCanh: canh.length, dai: canh[canh.length - 1].den }), parts };
  }

  /* hoàn tác / làm lại: 50 bước; các lần sửa liên tiếp cùng nhãn `gop` (kéo chuột, gõ chữ) tính là một bước */
  function history(film, o) {
    o = o || {}; const max = o.max || STEPS, now = o.now || (() => Date.now()); let cur = JSON.stringify(film), back = [], fwd = [], tag = null, at = 0; const subs = new Set(), tell = why => subs.forEach(f => { try { f(h.film, why); } catch (e) { if (root.console) console.error(e); } });
    const h = { film: JSON.parse(cur), get canUndo() { return back.length > 0; }, get canRedo() { return fwd.length > 0; }, get size() { return back.length; }, get nhan() { return back.length ? back[back.length - 1].nhan : ''; }, onChange(f) { subs.add(f); return () => subs.delete(f); },
      commit(film2, x) { x = typeof x === 'string' ? { nhan: x } : x || {}; const s = JSON.stringify(film2); if (s === cur) return h.film; const t = now(); if (!(x.gop && x.gop === tag && t - at < (x.trong || 1200) && back.length)) { back.push({ s: cur, nhan: x.nhan || '' }); if (back.length > max) back.shift(); } fwd = []; cur = s; tag = x.gop || null; at = t; h.film = JSON.parse(cur); tell('sua'); return h.film; },
      undo() { if (!back.length) return null; const b = back.pop(); fwd.push({ s: cur, nhan: b.nhan }); cur = b.s; tag = null; h.film = JSON.parse(cur); tell('lui'); return h.film; },
      redo() { if (!fwd.length) return null; const b = fwd.pop(); back.push({ s: cur, nhan: b.nhan }); cur = b.s; tag = null; h.film = JSON.parse(cur); tell('toi'); return h.film; },
      reset(f) { cur = JSON.stringify(f); back = []; fwd = []; tag = null; h.film = JSON.parse(cur); tell('moi'); return h.film; } }; return h;
  }

  /* kho ảnh trên máy: IndexedDB, không có thì trong bộ nhớ */
  function idbKv(name) {
    if (typeof indexedDB === 'undefined') return null; let p = null; const open = () => p || (p = new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); p = null; }; ok(r.result); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); }).catch(e => { p = null; throw e; }));
    const tx = (mode, f) => open().then(d => new Promise((ok, no) => { const t = d.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = () => ok(q.result); t.onabort = t.onerror = () => no(t.error || q.error); })); return { ben: true, get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)), keys: () => tx('readonly', s => s.getAllKeys()) };
  }
  const memKv = () => { const m = new Map(); return { ben: false, get: async k => m.get(k), set: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); }, keys: async () => Array.from(m.keys()) }; };

  function open(opt) {
    opt = opt || {}; let ls = null; try { ls = opt.storage !== undefined ? opt.storage : root.localStorage; ls.setItem('ghim:t', '1'); ls.removeItem('ghim:t'); } catch (_) { ls = null; } const get = k => { try { return ls ? JSON.parse(ls.getItem(k)) : null; } catch (_) { return null; } }, del = k => { try { if (ls) ls.removeItem(k); } catch (_) {} };
    const keys = pre => { const a = []; try { for (let i = 0; ls && i < ls.length; i++) { const k = ls.key(i); if (k && k.startsWith(pre)) a.push(k); } } catch (_) {} return a; };
    const clock = opt.now || (() => Date.now()), wait = opt.debounceMs == null ? 900 : opt.debounceMs, delay = opt.backoffMs || 1000, me = newId('w', clock()); let kv = opt.kv || null; if (!kv) { try { kv = idbKv('ghim'); } catch (_) {} } kv = kv || memKv(); const mem = memKv();
    const server = new Map(), queue = new Map(), base = new Map(), blocked = new Set(), busy = new Set(), timers = new Map(), dirty = new Map(), subs = new Set(), fresh = new Map(), urls = new Map();
    let db = null, assets = null, unsub = null, ver = 0, tries = 0, retryT = null, pumping = null, closed = false, notify = false, readyRes; const first = new Promise(r => { readyRes = r; });
    // ghi vào máy; đầy thì bỏ bớt bản sao của các phim đã nằm an toàn trên db
    function put(k, v) { if (!ls) return false; const s = JSON.stringify(v); for (;;) { try { ls.setItem(k, s); return true; } catch (_) { const m = store.mode === 'db' ? keys(MP).filter(x => x !== k) : []; if (!m.length) return false; del(m[0]); } } }

    const store = {
      mode: 'local', synced: false, error: null, persistent: !!ls, get anhBen() { return !!assets || !!kv.ben; }, get pending() { return queue.size + dirty.size; }, get saving() { return busy.size > 0; }, onChange(f) { subs.add(f); return () => subs.delete(f); },
      list(o) { return all().filter(f => !!f.xoa === !!(o && o.daXoa)).map(f => headOf(f, 0)).sort((a, b) => b.sua - a.sua || (a.id < b.id ? 1 : -1)); }, trash() { return store.list({ daXoa: true }); },
      async get(id) { const f = current(id); if (!f) return null; if (!f.phan || f.canh.length) return normalize(f); return loadParts(f); },
      create(film) { const now = clock(), f = normalize(Object.assign({ canh: [] }, film)); f.id = idOk(f.id) && !current(f.id) ? f.id : newId('p', now); f.tao = now; f.sua = now; delete f.xoa; enqueue(f); return plain(f); },
      // lưu có trễ: gọi thoải mái sau mỗi lần sửa; bản mới nhất luôn được ghi vào máy sau tối đa `debounceMs`
      save(film) { const f = normalize(film); if (!f || !f.id) return false; const old = current(f.id); f.tao = old && old.tao || f.tao || clock(); f.sua = clock(); if (old && old.xoa) f.xoa = old.xoa; else delete f.xoa; dirty.set(f.id, f); if (!timers.has(f.id)) timers.set(f.id, later(() => settle(f.id), wait)); changed('sua'); return true; },
      async flush() { Array.from(dirty.keys()).forEach(settle); blocked.clear(); tries = 0; clearTimeout(retryT); retryT = null; await pump(); return !queue.size && !dirty.size; },
      async duplicate(id, ten) { const f = await store.get(id); if (!f) return null; delete f.id; delete f.may_; delete f.ban; delete f.pv; f.ten = (ten || f.ten + ' (bản sao)').slice(0, 120); return store.create(f); },
      async rename(id, ten) { const f = await store.get(id); if (!f || !String(ten || '').trim()) return false; f.ten = String(ten).trim().slice(0, 120); return store.save(f); },
      async remove(id) { settle(id); const f = await store.get(id); if (!f) return false; f.xoa = clock(); enqueue(f); return true; },
      async restore(id) { const f = await store.get(id); if (!f) return false; f.xoa = 0; f.sua = clock(); enqueue(f); return true; },
      purge(id) { const f = current(id); if (!f || !f.xoa) return false; dirty.delete(id); set(id, { op: 'del', phan: f.phan || 0, pv: f.pv }); changed('xoa'); kick(); return true; },
      get cu() { return store.trash().filter(f => clock() - f.xoa > 30 * DAY).map(f => f.id); },
      async exportJSON(id, o) { const f = await store.get(id); if (!f) return null; const out = { app: 'ghim', v: 1, luc: new Date(clock()).toISOString(), phim: f, anh: {} }; if (o && o.anh) for (const a of picturesOf(f)) { const b = await store.picture(a); if (b) out.anh[a] = await toData(b); } return JSON.stringify(out); },
      async importJSON(src) {
        let d; try { d = typeof src === 'string' ? JSON.parse(src.replace(/^\ufeff/, '')) : src; } catch (_) { return { ok: false, loi: 'File không đọc được.' }; } const f = normalize(d && d.phim || d); if (!f) return { ok: false, loi: 'File này không phải phim của Bàn ghim.' }; const map = {}; let thieu = 0; const pics = d.anh && typeof d.anh === 'object' ? d.anh : {};
        for (const a of picturesOf(f)) { const b = typeof pics[a] === 'string' ? fromData(pics[a]) : null; if (b) { try { map[a] = (await store.addPicture(b)).id; continue; } catch (_) { /* tính là thiếu */ } } else if (await store.picture(a)) continue; thieu++; } f.canh.forEach(c => c.mon.forEach(m => { if (m.anh && map[m.anh]) m.anh = map[m.anh]; })); delete f.id; delete f.may_; delete f.ban; delete f.pv; return { ok: true, phim: store.create(f), thieuAnh: thieu };
      },
      // ảnh: {id, taiMay} – taiMay = chỉ nằm trên máy này, máy khác mở phim sẽ không thấy
      async addPicture(blob) { if (!blob || !blob.size && !blob.length) throw Object.assign(new Error('Ảnh trống'), { code: 'invalid_argument' }); if (assets) { try { const r = await assets.upload(blob); kv.set('a:' + r.id, blob).catch(() => {}); return { id: r.id, taiMay: false }; } catch (e) { store.error = e && e.code || 'unavailable'; if (GONE.has(store.error)) assets = null; if (store.error === 'unsupported_type') throw e; } } const id = 'local-' + newId('a', clock()); let tam = !kv.ben; try { await kv.set('a:' + id, blob); } catch (_) { await mem.set('a:' + id, blob); tam = true; } return { id, taiMay: true, tam }; },
      isLocal: id => /^local-/.test(id),
      async picture(id) { if (typeof id !== 'string' || !id) return null; for (const k of [kv, mem]) { try { const b = await k.get('a:' + id); if (b) return b; } catch (_) {} } if (store.isLocal(id) || !/^[\w.-]+$/.test(id)) return null; try { const f = opt.fetch || (typeof fetch === 'function' && root.document ? root.fetch.bind(root) : null); if (!f) return null; const r = await f('/_blob/' + id); if (!r.ok) return null; const b = await r.blob(); kv.set('a:' + id, b).catch(() => {}); return b; } catch (_) { return null; } },
      async pictureUrl(id) { if (urls.has(id)) return urls.get(id); const b = await store.picture(id); if (b && typeof URL !== 'undefined' && URL.createObjectURL) { const u = URL.createObjectURL(b); urls.set(id, u); return u; } return null; },
      // tải ảnh của cả phim thành ImageBitmap cho Items/Board; trả {assets: Map, thieu: [id]}
      async loadAssets(film) { const m = new Map(), thieu = []; await Promise.all(picturesOf(film).map(async id => { const b = await store.picture(id); if (!b) { thieu.push(id); return; } try { m.set(id, typeof createImageBitmap === 'function' ? await createImageBitmap(b) : b); } catch (_) { thieu.push(id); } })); return { assets: m, thieu }; },
      // ảnh đang nằm riêng trên máy: đẩy lên khi đã có quyền; trả phim mới nếu có thay đổi
      async liftPictures(film) { if (!assets) return null; const p = plain(film), map = {}; for (const id of picturesOf(p).filter(store.isLocal)) { const b = await store.picture(id); if (!b) continue; const r = await store.addPicture(b); if (!r.taiMay) map[id] = r.id; } if (!Object.keys(map).length) return null; p.canh.forEach(c => c.mon.forEach(m => { if (map[m.anh]) m.anh = map[m.anh]; })); return p; },
      history, close() { Array.from(dirty.keys()).forEach(settle); closed = true; if (unsub) { try { unsub(); } catch (_) {} } clearTimeout(retryT); timers.forEach(clearTimeout); urls.forEach(u => { try { URL.revokeObjectURL(u); } catch (_) {} }); if (onHide) { root.removeEventListener('pagehide', onHide); root.document.removeEventListener('visibilitychange', onHide); } }
    };
    const picturesOf = f => Array.from(new Set(f.canh.flatMap(c => c.mon.map(m => m.anh)).filter(a => typeof a === 'string' && a)));
    const toData = async b => { const u = new Uint8Array(b.arrayBuffer ? await b.arrayBuffer() : b); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return 'data:' + (b.type || 'image/png') + ';base64,' + btoa(s); };
    const fromData = s => { const m = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([A-Za-z0-9+/=\s]+)$/.exec(s); if (!m) return null; try { const r = atob(m[2]), u = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return new Blob([u], { type: m[1] }); } catch (_) { return null; } };
    const current = id => { if (dirty.has(id)) return dirty.get(id); const q = queue.get(id); return q ? (q.op === 'set' ? q.film : null) : server.get(id) || null; };
    const all = () => { const s = new Set([...server.keys(), ...queue.keys(), ...dirty.keys()]); return Array.from(s).map(current).filter(Boolean); };
    function set(id, q) { q.v = ++ver; if (!base.has(id)) { const s = server.get(id); base.set(id, s ? s.ban || 0 : 0); } queue.set(id, q); blocked.delete(id); if (!put(QP + id, { op: q.op, film: q.film, phan: q.phan, base: base.get(id) })) { store.persistent = false; if (store.mode !== 'db') store.error = 'day'; } }
    function enqueue(f) { clearTimeout(timers.get(f.id)); timers.delete(f.id); dirty.delete(f.id); set(f.id, { op: 'set', film: f }); changed('sua'); kick(); }
    function settle(id) { clearTimeout(timers.get(id)); timers.delete(id); const f = dirty.get(id); if (f) enqueue(f); }
    function changed(why) { if (notify) return; notify = true; Promise.resolve().then(() => { notify = false; if (!closed) subs.forEach(f => { try { f(store, why); } catch (e) { if (root.console) console.error(e); } }); }); }
    async function loadParts(f) { const out = []; for (let i = 0; i < f.phan; i++) { let s = null; if (db) { try { s = await db.collection('phim_phan').doc(f.id + '.' + f.pv + '.' + i).get(); } catch (e) { store.error = e && e.code || 'unavailable'; } } const c = s && s.exists ? s.data().canh : null; if (!c) { store.error = 'thieuphan'; return null; } out.push(...plain(c)); } return normalize(Object.assign({}, f, { canh: out, phan: 0 })); }

    // ── đẩy lên db: từng phim một, mỗi tài liệu một lần ghi
    const kick = () => { if (db && !retryT) pump(); }, more = () => Array.from(queue.keys()).some(id => !blocked.has(id));
    function pump() { if (pumping) return pumping; if (!db || closed) return Promise.resolve(); pumping = run().catch(() => {}).then(() => { pumping = null; if (db && !retryT && !closed && more()) return pump(); }); return pumping; }
    async function run() {
      for (;;) {
        const id = Array.from(queue.keys()).find(k => !blocked.has(k)); if (id === undefined || !db || closed) return; const q = queue.get(id); busy.add(id);
        try {
          const old = server.get(id), col = db.collection('phim'), pc = db.collection('phim_phan'); const parts = async (n, pv) => { for (let i = 0; i < (n || 0); i++) { try { await pc.doc(id + '.' + pv + '.' + i).delete(); } catch (_) { /* rác vô hại */ } } };
          if (q.op === 'del') { await col.doc(id).delete(); await parts(q.phan, q.pv); server.delete(id); fresh.set(id, { op: 'del', t: Date.now() }); }
          else {
            // máy khác vừa sửa phim này sau lần cuối ta đọc: giữ cả hai, bản của ta thành bản sao
            if (old && (old.ban || 0) !== (base.get(id) || 0) && old.may_ !== me) { const c = Object.assign(plain(q.film), { id: newId('p', clock()), ten: (q.film.ten + ' (bản sửa trên máy này)').slice(0, 120) }); if (queue.get(id) === q) { queue.delete(id); del(QP + id); base.delete(id); } set(c.id, { op: 'set', film: c }); store.xungDot = { cu: id, moi: c.id }; changed('xungdot'); continue; }
            const p = pack(q.film), ban = (old && old.ban || 0) + 1, pv = me + ban; for (let i = 0; i < p.parts.length; i++) await pc.doc(id + '.' + pv + '.' + i).set({ canh: p.parts[i] }); const body = Object.assign({}, p.head, { ban, may_: me }, p.parts.length ? { pv } : {}); await col.doc(id).set(plain(body)); server.set(id, body); fresh.set(id, { op: 'set', t: Date.now(), ban }); if (old && old.phan) await parts(old.phan, old.pv);
          }
          const cur = queue.get(id), ban = server.get(id) ? server.get(id).ban : 0; if (cur && cur.v === q.v) { queue.delete(id); base.delete(id); del(QP + id); mirror(id); } else { base.set(id, ban); if (cur) put(QP + id, { op: cur.op, film: cur.film, phan: cur.phan, base: ban }); } tries = 0; if (!blocked.size) store.error = null; changed('luu');
        } catch (e) {
          const c = e && e.code || 'unavailable'; store.error = c; if (GONE.has(c)) { lost(); return; } if (FATAL.has(c)) { blocked.add(id); changed('loi'); continue; } changed('loi'); retryT = later(() => { retryT = null; pump(); }, Math.min(6e4, delay * Math.pow(2, tries++)) * (.75 + Math.random() * .5)); return;
        } finally { busy.delete(id); }
      }
    }
    function mirror(id) { const f = server.get(id); if (f && !f.phan) put(MP + id, f); else del(MP + id); }
    function lost() { db = null; store.mode = 'local'; store.synced = false; if (unsub) { try { unsub(); } catch (_) {} unsub = null; } changed('mode'); }
    function attach(d) {
      if (closed || !d) return; db = d; store.mode = 'db'; const err = e => { store.error = e && e.code || 'unavailable'; readyRes(); if (GONE.has(store.error)) return lost(); changed('loi'); later(() => { if (db === d && !closed) sub(); }, delay * 5); };
      const sub = () => { if (unsub) { try { unsub(); } catch (_) {} } try { unsub = d.collection('phim').orderBy('sua', 'desc').limit(1000).onSnapshot(s => {
        if (closed || db !== d) return; const cache = !!(s.metadata && s.metadata.fromCache), seen = new Set(); s.docs.forEach(x => { let v = null; try { v = x.exists ? x.data() : null; } catch (_) {} const fr = fresh.get(x.id), young = fr && Date.now() - fr.t < 5000; if (young && fr.op === 'del') return; seen.add(x.id); const f = v && normalize(Object.assign({}, v, { id: x.id })); if (!f) return; if (young && (f.ban || 0) < fr.ban) return; server.set(x.id, f); if (!queue.has(x.id)) mirror(x.id); });
        if (!cache) { server.forEach((_, id) => { const fr = fresh.get(id); if (!seen.has(id) && !busy.has(id) && !(fr && fr.op === 'set' && Date.now() - fr.t < 5000) && s.docs.length < 1000) { server.delete(id); del(MP + id); } }); store.synced = true; if (!blocked.size) store.error = null; readyRes(); kick(); } changed('dongbo');
      }, err); } catch (e) { err(e); } }; sub(); changed('mode');
    }
    // ── mở: bản trên máy trước, db sau
    keys(MP).forEach(k => { const f = normalize(get(k)); if (f && f.id) server.set(f.id, f); });
    keys(QP).forEach(k => { const q = get(k), id = k.slice(QP.length); if (!q || !idOk(id)) return; const f = q.op === 'set' ? normalize(Object.assign({}, q.film, { id })) : null; if (q.op === 'del' || f) { queue.set(id, { op: q.op, film: f, phan: q.phan, v: ++ver }); base.set(id, q.base || 0); } });
    let onHide = null; if (root.document && root.addEventListener) { onHide = () => { if (!root.document.hidden && root.document.visibilityState !== 'hidden') return; Array.from(dirty.keys()).forEach(settle); }; const hide = onHide; onHide = e => { if (e && e.type === 'pagehide') Array.from(dirty.keys()).forEach(settle); else hide(); }; root.addEventListener('pagehide', onHide); root.document.addEventListener('visibilitychange', onHide); }
    const use = n => { try { return opt[n] !== undefined ? Promise.resolve(opt[n]) : opt.claude && typeof opt.claude.use === 'function' ? Promise.resolve(opt.claude.use(n)).catch(() => null) : Promise.resolve(null); } catch (_) { return Promise.resolve(null); } };
    use('assets').then(a => { if (a && typeof a.upload === 'function') { assets = a; changed('mode'); } }); store.whenDb = use('db').then(d => { if (d) attach(d); else readyRes(); }, () => readyRes());
    return new Promise(res => { const t = setTimeout(() => res(store), opt.timeoutMs == null ? 2500 : opt.timeoutMs); store.whenDb.then(() => first).then(() => { clearTimeout(t); res(store); }); });
  }
  Ghim.Store = { open, history, normalize, pack };
  if (typeof module !== 'undefined') module.exports = Ghim.Store;
})(typeof window !== 'undefined' ? window : globalThis);
