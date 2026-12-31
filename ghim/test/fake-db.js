'use strict';
/* Bản giả trung thành của capability db: đường dẫn chẵn/lẻ, snapshot đóng băng, exists là thuộc tính,
   limit tối đa 1000, update đòi tài liệu có sẵn, bù trễ ghi của chính mình, lỗi {code}. */
const SEG = /^[A-Za-z0-9_\-.~:@+]+$/;
const freeze = o => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const err = (code, message) => Object.assign(new Error(message || code), { code });
exports.err = err;
exports.makeDb = function (o) {
  o = Object.assign({ latency: 1, docs: {} }, o); const docs = new Map(Object.entries(o.docs).map(([k, v]) => [k, freeze(JSON.parse(JSON.stringify(v)))]));
  const L = new Set(), writing = new Set(); const S = { docs, writes: 0, reads: 0, overlap: 0, maxParallel: 0, listeners: L, failNext: [], failAll: null, log: [] };
  const wait = () => new Promise(r => setTimeout(r, o.latency));
  const parts = (p, even) => { const s = String(p).split('/'); if (s.some(x => !SEG.test(x) || x === '.' || x === '..')) throw new TypeError('bad path ' + p); if ((s.length % 2 === 0) !== even) throw new TypeError((even ? 'document' : 'collection') + ' path has ' + s.length + ' segments'); return s.join('/'); };
  const snap = (path, body, meta) => Object.freeze({ id: path.split('/').pop(), exists: body !== undefined, data: () => body, metadata: Object.freeze(Object.assign({ fromCache: false, hasPendingWrites: false }, meta)) });
  const fail = () => { if (S.failAll) throw err(S.failAll); const f = S.failNext.shift(); if (f) throw err(f); };
  const emit = m => { for (const l of Array.from(L)) l.fire(m); };
  const cmp = (a, b) => a === b ? 0 : a === undefined ? 1 : b === undefined ? -1 : a < b ? -1 : 1;
  async function write(path, fn, kind) {
    if (writing.has(path)) S.overlap++; writing.add(path); S.maxParallel = Math.max(S.maxParallel, writing.size);
    try { await wait(); fail(); fn(); S.writes++; S.log.push(kind + ' ' + path); emit(); } finally { writing.delete(path); }
  }
  const body = d => { if (!d || typeof d !== 'object' || Array.isArray(d)) throw err('invalid_argument'); const s = JSON.stringify(d); if (Buffer.byteLength(s) > 262144) throw err('invalid_argument', 'too big'); return freeze(JSON.parse(s)); };
  function docRef(path) {
    parts(path, true);
    return Object.freeze({ id: path.split('/').pop(), path, async get() { S.reads++; await wait(); fail(); return snap(path, docs.get(path)); },
      async set(d) { const b = body(d); return write(path, () => docs.set(path, b), 'set'); },
      async update(d) { const b = body(d); return write(path, () => { if (!docs.has(path)) throw err('invalid_argument'); docs.set(path, freeze(Object.assign({}, docs.get(path), b))); }, 'update'); },
      async delete() { return write(path, () => docs.delete(path), 'delete'); },
      onSnapshot(next, error) { return listen(() => snap(path, docs.get(path)), next, error); }, collection: p => coll(path + '/' + p) });
  }
  function listen(make, next, error) {
    let dead = false, last; const l = { fire() { if (dead) return; const s = make(); const k = JSON.stringify(s.docs ? s.docs.map(d => [d.id, d.data()]) : s.data() || null); if (k === last) return; last = k; next(s); }, kill(code) { if (dead) return; dead = true; L.delete(l); error && error(err(code)); } };
    L.add(l); if (o.cached) setTimeout(() => { if (!dead) next(Object.freeze(Object.assign({}, make(), { metadata: Object.freeze({ fromCache: true, hasPendingWrites: false }) }, make().docs ? { docs: [] } : {}))); }, 0);
    setTimeout(() => { if (S.failAll) l.kill(S.failAll); else l.fire(); }, o.latency); return () => { dead = true; L.delete(l); };
  }
  function query(path, q) {
    const run = () => {
      if (q.limit !== undefined && !(q.limit >= 1 && q.limit <= 1000)) throw err('invalid_argument');
      let r = Array.from(docs.keys()).filter(k => k.startsWith(path + '/') && k.slice(path.length + 1).indexOf('/') < 0).map(k => snap(k, docs.get(k)));
      for (const [f, op, v] of q.where) r = r.filter(s => { const x = s.data()[f]; if (x === undefined) return false; return op === '==' ? x === v : op === '<=' ? x <= v : op === '<' ? x < v : op === '>=' ? x >= v : op === '>' ? x > v : op === '!=' ? x !== v : false; });
      r.sort((a, b) => (q.order ? (a.data()[q.order[0]] === undefined || b.data()[q.order[0]] === undefined ? cmp(a.data()[q.order[0]], b.data()[q.order[0]]) : cmp(a.data()[q.order[0]], b.data()[q.order[0]]) * (q.order[1] === 'desc' ? -1 : 1)) : 0) || cmp(a.id, b.id));
      const total = r.length; if (q.limit) r = r.slice(0, q.limit); const meta = !q.limit && total > 1000 ? { fromCache: true, hasPendingWrites: false } : { fromCache: false, hasPendingWrites: false }; if (!q.limit) r = r.slice(0, 1000);
      return Object.freeze({ docs: Object.freeze(r), size: r.length, empty: !r.length, docChanges: () => [], metadata: Object.freeze(meta) });
    };
    return { where: (f, op, v) => query(path, Object.assign({}, q, { where: q.where.concat([[f, op, v]]) })), orderBy: (f, d) => query(path, Object.assign({}, q, { order: [f, d || 'asc'] })), limit: n => query(path, Object.assign({}, q, { limit: n })),
      async get() { S.reads++; await wait(); fail(); return run(); }, onSnapshot(next, error) { return listen(run, next, error); } };
  }
  function coll(path) { parts(path, false); return Object.freeze(Object.assign(query(path, { where: [] }), { path, doc: id => docRef(path + '/' + (id || Math.random().toString(36).slice(2))), async add(d) { const r = docRef(path + '/' + Math.random().toString(36).slice(2)); await r.set(d); return r; } })); }
  return Object.assign(S, { api: Object.freeze({ doc: docRef, collection: coll }), remoteSet: (p, b) => { docs.set(p, freeze(JSON.parse(JSON.stringify(b)))); emit(); }, remoteDelete: p => { docs.delete(p); emit(); }, kill: code => Array.from(L).forEach(l => l.kill(code)) });
};
exports.makeStorage = function (init) { const m = new Map(Object.entries(init || {})); return { get length() { return m.size; }, key: i => Array.from(m.keys())[i] ?? null, getItem: k => m.has(k) ? m.get(k) : null, setItem(k, v) { if (this.full && !m.has(k)) throw new Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, _m: m }; };
