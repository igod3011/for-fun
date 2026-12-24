// Shared by check.js, play.js and edge.js: the packed data as the page sees it, and a machine that plays by the rules.
const fs = require('fs'), path = require('path');
const read = dir => { const [k, b] = JSON.parse(fs.readFileSync(path.join(dir, 'js/data.js'), 'utf8').replace(/^window\.HO_SO=/, '').replace(/;\s*$/, '')); const buf = Buffer.from(b, 'base64'); for (let i = 0; i < buf.length; i++) buf[i] ^= k.charCodeAt(i % k.length) ^ (i * 31 & 255); return JSON.parse(buf.toString()); };
const covers = (need, pins, i = 0, used = []) => i === need.length || need[i].some(c => pins.has(c) && !used.includes(c) && covers(need, pins, i + 1, [...used, c]));
const list = x => x === undefined || x === null ? [] : Array.isArray(x) ? x : [x];

// a game without a page. ban = cards that are never found (what can happen without them?)
class Game {
  constructor(D, ban = new Set()) { this.D = D; this.ban = ban; this.c = new Set(); this.done = new Set(); this.q = new Set(); this.x = new Set(); this.al = new Set(); this.ch = 0; this.next(); }
  add(ids) { for (const i of list(ids)) if (!this.ban.has(i)) this.c.add(i); }
  next() { this.ch++; this.add(this.D.chapters[this.ch - 1].g); }
  one(x) { return x[0] === '!' ? !this.one(x.slice(1)) : /^ch\d+$/.test(x) ? this.ch >= +x.slice(2) : x === 'alibi' ? this.D.alibis.every(a => this.al.has(a.who)) : x.startsWith('x:') ? this.x.has(x.slice(2)) : this.D.questions.some(q => q.id === x) ? this.q.has(x) : this.c.has(x); }
  met(n) { return list(n).every(x => this.one(x)); }
  // everything that can be done now and has not been done
  acts() {
    const D = this.D, o = [], put = (k, fn) => { if (!this.done.has(k)) o.push([k, fn]); };
    for (const s of D.scenes) if (this.ch >= s.ch && this.met(s.needs)) s.spots.forEach((p, i) => { if (!this.met(p.needs)) return; const k = `${s.id}.${i}`; put(k, () => { this.add(p.g); const w = p.qs && D.quansat && D.quansat[p.qs]; if (w) this.add(w.gives); }); if (this.done.has(k)) (p.more || []).forEach((m, j) => { if (this.met(m.needs)) put(`${k}.${j}`, () => this.add(m.g)); }); });
    for (const p of D.people) { for (const t of p.topics) if (this.met(t.needs)) put(`${p.id}/${t.id}`, () => this.add(t.gives)); p.breaks.forEach((b, i) => { if (this.c.has(b.on) && b.with.some(w => this.c.has(w))) put(`${p.id}:${b.on}#${i}`, () => { this.x.add(b.on); this.add(b.gives); }); }); }
    for (const q of D.questions) if (q.ch <= this.ch && this.met(q.needs) && (!q.after || this.q.has(q.after)) && covers(q.need, this.c)) put('?' + q.id, () => { this.q.add(q.id); this.add(q.g); });
    if (this.ch >= D.board.ch && this.met(D.board.needs)) for (const a of D.alibis) if (!(a.first && a.claim2 && !this.c.has(a.claim2[0])) && covers(a.need, this.c)) put('@' + a.who, () => this.al.add(a.who));
    return o;
  }
  do([k, fn]) { this.done.add(k); fn(); while (this.D.questions.some(q => q.open === this.ch + 1 && this.q.has(q.id) && list(q.openNeeds).every(n => this.q.has(n)))) this.next(); }
  all() { for (let a; (a = this.acts()).length;) a.forEach(x => this.do(x)); return this; }
  random(rnd) { for (let a; (a = this.acts()).length;) this.do(a[Math.floor(rnd() * a.length)]); return this; }
  finished() { const D = this.D; return this.ch === D.chapters.length && this.q.size === D.questions.length && D.alibis.every(a => this.al.has(a.who)) && this.met(D.accuse.needs) && Object.values(D.accuse.cards).every(c => c.ok.some(i => this.c.has(i))) && D.final.steps.every(s => s.need ? covers(s.need, this.c) : s.ok.some(i => this.c.has(i))); }
}
module.exports = { read, covers, list, Game, root: path.join(__dirname, '..') };
