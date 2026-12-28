/* Pho.Store – cất các tầng nhà. db của artifact nếu có, localStorage nếu không. Không bao giờ tự ghi khi mở trang.
   Mỗi thay đổi chưa lên db nằm ở một khoá riêng 'pho:q:<id>' nên hai tab không đè nhau và tắt trang không mất. */
(function (root) {
  'use strict';
  const Pho = root.Pho = root.Pho || {};
  if (!Pho.Brain && typeof require === 'function' && typeof module !== 'undefined') require('./brain.js');
  const QP = 'pho:q:', MIRROR = 'pho:mirror', SET = 'pho:settings', SETQ = 'pho:settingsq', PAGE = 1000;
  const DEFAULTS = { street: '', muted: false };
  const GONE = new Set(['revoked', 'not_granted', 'capability_disabled', 'capability_removed']);
  const FATAL = new Set(['quota_exceeded', 'invalid_argument', 'transform_error']);
  const idOk = s => typeof s === 'string' && /^[A-Za-z0-9_\-.~:@+]{1,80}$/.test(s) && s !== '.' && s !== '..';
  let seq = 0;
  const newId = now => 'e' + now.toString(36) + (seq++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  const plain = v => JSON.parse(JSON.stringify(v));
  const byTime = (a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : (a.at - b.at) || (a.id < b.id ? -1 : 1);

  function open(opt) {
    opt = opt || {};
    const clean = x => { const e = Pho.Brain.normalizeEntry(x); if (!e) return null; if (!idOk(e.id)) return null; return e; };
    let ls = null; try { ls = opt.storage !== undefined ? opt.storage : root.localStorage; const k = 'pho:t'; ls.setItem(k, '1'); ls.removeItem(k); } catch (_) { ls = null; }
    const get = k => { try { return ls ? JSON.parse(ls.getItem(k)) : null; } catch (_) { return null; } };
    const put = (k, v) => { try { if (ls) { ls.setItem(k, JSON.stringify(v)); return true; } } catch (_) { /* đầy */ } return false; };
    const del = k => { try { if (ls) ls.removeItem(k); } catch (_) {} };
    const keys = () => { const a = []; try { for (let i = 0; ls && i < ls.length; i++) { const k = ls.key(i); if (k && k.startsWith(QP)) a.push(k); } } catch (_) {} return a; };
    const clock = opt.now || (() => Date.now()), delay = opt.backoffMs || 1000;

    const server = new Map();          // những gì db (hoặc bản sao cũ của nó) đang có
    const queue = new Map();           // id -> {op:'set'|'del', entry, v}
    const busy = new Set(), blocked = new Set();
    const fresh = new Map(), isFresh = (id, op) => { const f = fresh.get(id); if (!f) return false; if (Date.now() - f.t > 5000) { fresh.delete(id); return false; } return f.op === op; }; // vừa ghi xong: ảnh chụp cũ hơn không được xoá/hồi sinh
    const subs = new Set(); let db = null, unsub = [], ver = 0, tries = 0, timer = null, mirrorT = null, notifyT = false, list = [], closed = false;
    let serverSettings = null, settingsKnown = false, settingsBusy = false, settingsQ = get(SETQ) || null; if (settingsQ && typeof settingsQ !== 'object') settingsQ = null;
    const cachedSettings = get(SET);
    let readyRes; const firstSnap = new Promise(r => { readyRes = r; });

    const store = {
      mode: 'local', synced: false, persistent: !!ls, error: null, entries: list, settings: Object.assign({}, DEFAULTS, cachedSettings && typeof cachedSettings === 'object' ? cachedSettings : {}, settingsQ || {}),
      get pending() { return queue.size + (settingsQ ? 1 : 0); },
      onChange(fn) { subs.add(fn); return () => subs.delete(fn); },
      add(es, o) {
        const now = clock(), out = [];
        (Array.isArray(es) ? es : [es]).forEach((x, i) => { const e = clean(Object.assign({}, x, { id: x && idOk(x.id) && o && o.keepId ? x.id : newId(now), created: o && o.keepId && x.created ? x.created : now + i })); if (e) { enqueue(e.id, { op: 'set', entry: e }); out.push(plain(e)); } });
        changed('local'); kick(); return out;
      },
      update(id, patch) {
        const cur = current(id); if (!cur) return null; const p = plain(patch || {}); delete p.id; delete p.created;
        const e = clean(Object.assign({}, cur, p)); if (!e) return null;
        if (JSON.stringify(e) === JSON.stringify(cur)) return plain(cur);
        enqueue(id, { op: 'set', entry: e }); changed('local'); kick(); return plain(e);
      },
      remove(id) { const cur = current(id); if (!cur) return null; enqueue(id, { op: 'del' }); changed('local'); kick(); return plain(cur); },
      restore(entry) { const e = clean(entry); if (!e) return null; enqueue(e.id, { op: 'set', entry: e }); changed('local'); kick(); return plain(e); },
      setSettings(patch) {
        const p = plain(patch || {}); if (Object.keys(p).every(k => JSON.stringify(store.settings[k]) === JSON.stringify(p[k]))) return Promise.resolve(store.settings);
        settingsQ = Object.assign({}, settingsQ || {}, p); put(SETQ, settingsQ); mergeSettings(); changed('local'); kick(); return Promise.resolve(store.settings);
      },
      exportJSON() { return JSON.stringify({ app: 'pho', v: 1, exportedAt: new Date(clock()).toISOString(), settings: store.settings, entries: list }, null, 1); },
      importJSON(src) {
        let d; try { d = typeof src === 'string' ? JSON.parse(src) : src; } catch (_) { return { ok: false, added: 0, skipped: 0, error: 'File không đọc được.' }; }
        const arr = Array.isArray(d) ? d : d && Array.isArray(d.entries) ? d.entries : null; if (!arr) return { ok: false, added: 0, skipped: 0, error: 'File không phải của Phố.' };
        const sig = e => e.day + '|' + e.at + '|' + e.text, have = new Set(list.map(sig)); let added = 0, skipped = 0; const now = clock();
        arr.forEach((x, i) => { const e = x && clean(Object.assign({}, x, { id: idOk(x.id) ? x.id : newId(now) })); if (!e || current(e.id) || have.has(sig(e))) { skipped++; return; } have.add(sig(e)); enqueue(e.id, { op: 'set', entry: e }); added++; });
        if (d.settings && typeof d.settings === 'object' && !store.settings.street && typeof d.settings.street === 'string' && d.settings.street) store.setSettings({ street: d.settings.street.slice(0, 40) });
        if (added) { changed('local'); kick(); } return { ok: true, added, skipped };
      },
      flush() { blocked.clear(); tries = 0; clearTimeout(timer); timer = null; return pump(); },
      close() { closed = true; unsub.forEach(u => { try { u(); } catch (_) {} }); clearTimeout(timer); clearTimeout(mirrorT); if (onStore) root.removeEventListener('storage', onStore); },
    };

    const current = id => { const q = queue.get(id); return q ? (q.op === 'set' ? q.entry : null) : server.get(id) || null; };
    function enqueue(id, op) { op.v = ++ver; queue.set(id, op); blocked.delete(id); if (!put(QP + id, { op: op.op, entry: op.entry }) && ls) { del(MIRROR); if (!put(QP + id, { op: op.op, entry: op.entry })) store.persistent = false; } }
    function rebuild() {
      const m = new Map(server); queue.forEach((q, id) => { if (q.op === 'set') m.set(id, q.entry); else m.delete(id); });
      list = Array.from(m.values()).sort(byTime); store.entries = list;
    }
    function mergeSettings() { store.settings = Object.assign({}, DEFAULTS, serverSettings || (cachedSettings && typeof cachedSettings === 'object' ? cachedSettings : {}), settingsQ || {}); put(SET, store.settings); }
    function changed(why) {
      rebuild(); if (!mirrorT) { mirrorT = setTimeout(saveMirror, 300); if (mirrorT.unref) mirrorT.unref(); }
      if (notifyT) return; notifyT = true; Promise.resolve().then(() => { notifyT = false; if (!closed) subs.forEach(f => { try { f(store, why); } catch (e) { if (root.console) console.error(e); } }); });
    }
    function saveMirror() { mirrorT = null; if (server.size || get(MIRROR)) put(MIRROR, Array.from(server.values())); }

    // ── đẩy hàng chờ lên db: mỗi tài liệu một lần ghi, tối đa 4 tài liệu cùng lúc
    let pumping = null;
    function kick() { if (db && !timer) pump(); }
    function pump() { if (pumping) return pumping; if (!db || closed) return Promise.resolve(); pumping = run().catch(() => {}).then(() => { pumping = null; if (db && !timer && !closed && more()) pump(); }); return pumping; }
    const more = () => Array.from(queue.keys()).some(id => !blocked.has(id)) || !!(settingsQ && settingsKnown && !blocked.has('meta/settings'));
    async function run() {
      let retry = false;
      const work = async () => {
        for (;;) {
          if (!db || retry || closed) return; let id = null; for (const k of queue.keys()) if (!busy.has(k) && !blocked.has(k)) { id = k; break; } if (id === null) return;
          const q = queue.get(id); busy.add(id);
          try {
            const ref = db.collection('entries').doc(id); if (q.op === 'set') await ref.set(plain(q.entry)); else await ref.delete();
            if (q.op === 'set') server.set(id, q.entry); else server.delete(id);
            fresh.set(id, { op: q.op, t: Date.now() });
            const cur = queue.get(id); if (cur && cur.v === q.v) { queue.delete(id); del(QP + id); }
            tries = 0; store.error = blocked.size ? store.error : null; changed('sync');
          } catch (e) { retry = fail(e, id) || retry; } finally { busy.delete(id); }
        }
      };
      await Promise.all([work(), work(), work(), work()]);
      if (db && settingsQ && settingsKnown && !settingsBusy && !retry && !blocked.has('meta/settings')) {
        settingsBusy = true; const sent = settingsQ, body = Object.assign({}, serverSettings || {}, sent);
        try { await db.doc('meta/settings').set(plain(body)); serverSettings = body; if (settingsQ === sent) { settingsQ = null; del(SETQ); } mergeSettings(); changed('sync'); } catch (e) { retry = fail(e, 'meta/settings') || retry; } finally { settingsBusy = false; }
      }
      if (retry && db && !closed) { const w = Math.min(6e4, delay * Math.pow(2, tries++)) * (.75 + Math.random() * .5); clearTimeout(timer); timer = setTimeout(() => { timer = null; pump(); }, w); if (timer.unref) timer.unref(); }
    }
    function fail(e, id) { // true = nên thử lại
      const c = e && e.code || 'unavailable'; store.error = c;
      if (GONE.has(c)) { lost(); return false; }
      if (FATAL.has(c)) { blocked.add(id); changed('error'); return false; }
      changed('error'); return true;
    }
    function lost() { db = null; store.mode = 'local'; store.synced = false; unsub.forEach(u => { try { u(); } catch (_) {} }); unsub = []; changed('mode'); }

    // ── đọc từ db
    function attach(d) {
      if (closed || !d) return; db = d; store.mode = 'db'; let older = false, olderIds = null;
      const take = (snap, complete, oldest) => {
        const seen = new Set(); snap.docs.forEach(s => { if (!s || !s.exists) return; seen.add(s.id); if (isFresh(s.id, 'del')) return; let e = null; try { e = clean(Object.assign({}, s.data(), { id: s.id })); } catch (_) {} if (e) server.set(s.id, e); else server.delete(s.id); });
        if (!snap.metadata || !snap.metadata.fromCache) Array.from(server.keys()).forEach(id => { if (!seen.has(id) && !busy.has(id) && !isFresh(id, 'set') && (complete || server.get(id).day > oldest && oldest)) server.delete(id); });
        return seen;
      };
      const lastDay = docs => { for (let i = docs.length - 1; i >= 0; i--) { let v; try { v = docs[i].data().day; } catch (_) {} if (typeof v === 'string') return v; } return null; };
      const onErr = e => { const c = e && e.code; store.error = c || 'unavailable'; if (GONE.has(c)) return lost(); changed('error'); readyRes(); if (c === 'invalid_argument') return; const t = setTimeout(() => { if (db === d && !closed) subscribe(); }, Math.min(6e4, delay * 5)); if (t.unref) t.unref(); };
      let un = null;
      function subscribe() {
        if (un) { try { un(); } catch (_) {} unsub = unsub.filter(u => u !== un); }
        un = d.collection('entries').orderBy('day', 'desc').limit(PAGE).onSnapshot(snap => {
          if (closed || db !== d) return; const full = snap.docs.length >= PAGE, old = lastDay(snap.docs), cache = !!(snap.metadata && snap.metadata.fromCache);
          take(snap, !full, old); if (!cache) { if (full && !older) { older = true; pageOlder(old); } if (!full || older === 'done') store.synced = true; if (!store.error || !blocked.size) store.error = null; readyRes(); }
          changed('sync'); if (!cache) kick();
        }, onErr); unsub.push(un);
      }
      // hơn 1000 tầng: đọc lùi dần các trang cũ, mỗi trang chồng lên nhau một ngày
      async function pageOlder(day) {
        let cur = day, op = '<=', n = 0; const keep = new Set();
        try {
          while (cur && db === d && !closed && n++ < 60) {
            const s = await d.collection('entries').where('day', op, cur).orderBy('day', 'desc').limit(PAGE).get(); if (db !== d) return;
            s.docs.forEach(x => keep.add(x.id)); take(s, false, null); const o = lastDay(s.docs); changed('sync');
            if (s.docs.length < PAGE) { // đã tới đầu phố: thứ gì cũ hơn mà không thấy nữa là đã xoá ở máy khác
              if (!(s.metadata && s.metadata.fromCache)) Array.from(server.values()).forEach(e => { if (e.day < day && !keep.has(e.id) && !busy.has(e.id) && !isFresh(e.id, 'set')) server.delete(e.id); });
              older = 'done'; store.synced = true; changed('sync'); return;
            }
            if (o === cur) op = '<'; else op = '<='; cur = o;
          }
        } catch (e) { if (GONE.has(e && e.code)) return lost(); older = false; store.error = e && e.code || 'unavailable'; const t = setTimeout(() => { if (db === d && !closed && !older) { older = true; pageOlder(day); } }, delay * 5); if (t.unref) t.unref(); }
      }
      try {
        subscribe();
        unsub.push(d.doc('meta/settings').onSnapshot(s => { if (closed || db !== d) return; const cache = !!(s.metadata && s.metadata.fromCache); let v = null; try { v = s.exists ? s.data() : null; } catch (_) {} if (v || !cache) serverSettings = v && typeof v === 'object' ? plain(v) : null; if (!cache) settingsKnown = true; mergeSettings(); changed('settings'); if (!cache) kick(); }, () => {}));
        changed('mode');
      } catch (e) { store.error = e && e.code || 'unavailable'; lost(); }
    }

    // ── mở: bản lưu trên máy trước, db sau
    (get(MIRROR) || []).forEach && (get(MIRROR) || []).forEach(x => { const e = clean(x); if (e) server.set(e.id, e); });
    keys().forEach(k => { const q = get(k), id = k.slice(QP.length); if (!q || !idOk(id)) return; if (q.op === 'del') queue.set(id, { op: 'del', v: ++ver }); else { const e = clean(Object.assign({}, q.entry, { id })); if (e) queue.set(id, { op: 'set', entry: e, v: ++ver }); } });
    rebuild();
    let onStore = null;
    if (ls && typeof root.addEventListener === 'function' && opt.storage === undefined) { onStore = ev => { const k = ev.key; if (!k || !k.startsWith(QP) || !ev.newValue) return; const id = k.slice(QP.length); let q; try { q = JSON.parse(ev.newValue); } catch (_) { return; } if (!idOk(id) || !q) return; if (q.op === 'del') queue.set(id, { op: 'del', v: ++ver }); else { const e = clean(Object.assign({}, q.entry, { id })); if (!e) return; queue.set(id, { op: 'set', entry: e, v: ++ver }); } changed('sync'); kick(); }; root.addEventListener('storage', onStore); }

    const c = opt.claude; let got;
    try { got = opt.db !== undefined ? Promise.resolve(opt.db) : c && typeof c.use === 'function' ? Promise.resolve(c.use('db')) : Promise.resolve(null); } catch (_) { got = Promise.resolve(null); }
    const wired = got.then(d => { if (d) attach(d); else readyRes(); }, () => { readyRes(); });
    store.whenDb = wired;
    return new Promise(res => { let t = setTimeout(() => res(store), opt.timeoutMs == null ? 2500 : opt.timeoutMs); wired.then(() => firstSnap).then(() => { clearTimeout(t); res(store); }); });
  }
  Pho.Store = { open };
  if (typeof module !== 'undefined') module.exports = Pho.Store;
})(typeof window !== 'undefined' ? window : globalThis);
