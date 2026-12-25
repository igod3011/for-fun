// play.js calls this to solve one observation picture the way a player would: by touch or mouse in the picture, wrong links first.
module.exports = async (p, cfg, { shot, look }) => {
  const touch = (await p.viewportSize()).width < 900, stage = p.locator('.qs-stage'), id = cfg.i.slice(2);
  const press = async (x, y) => { await stage.scrollIntoViewIfNeeded(); const b = await stage.boundingBox(), X = b.x + b.width * x / 100, Y = b.y + b.height * y / 100; const top = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest('.qs-stage')); }, [X, Y]); if (!top) throw Error(`${id}: điểm ${x},${y} bị che`); if (touch) await p.touchscreen.tap(X, Y); else await p.mouse.click(X, Y); await p.waitForTimeout(60); };
  const note = () => p.locator('.qs-note').innerText(), again = async () => { if (await p.locator('.qs [data-act=look]').count()) await p.click('.qs [data-act=look]'); };
  if (await p.locator('.qs-card').count() || !await p.locator('.qs [data-act=help]').count()) return; // opened a second time
  if (await stage.count() !== 1) throw Error(id + ': không có tranh');
  for (const s of cfg.plain || []) { await press(s.x, s.y); if (!(await note()).includes(s.t.slice(0, 20))) throw Error(`${id}: chỗ trống ${s.in} không đáp`); }
  await p.click('.qs [data-act=help]'); await p.waitForTimeout(700); await shot('kinh-goi-y-' + id, false);
  for (const s of cfg.spots) { await press(s.x, s.y); if (!(await note()).includes(s.l)) throw Error(`${id}: không thấy ${s.l}, chỉ có: ${await note()}`); if (s === cfg.spots[1]) { await p.waitForTimeout(700); await shot('kinh-thay-' + id, false); } }
  await p.click('.qs [data-act=think]'); await shot('kinh-suy-ra-' + id, false);
  const pick = async ids => { for (const b of await p.locator('.qs [data-pick][aria-pressed=true]').all()) await p.locator('.qs [data-pick][aria-pressed=true]').first().click(); for (const i of ids) await p.click(`.qs [data-pick="${i}"]`); };
  const opt = async (t, k) => p.locator(`.qs label:has(input[name="qs-${t.id}"][value="${k}"])`).click(), said = () => p.locator('.qs-fb').innerText();
  for (const [n, t] of cfg.thinks.entries()) {
    if (cfg.thinks.length > 1) await p.click(`.qs [data-at="${n}"]`);
    for (const [k] of t.opts) if (k !== t.ok) { await pick(t.by[0]); await opt(t, k); await p.click('.qs [data-act=link]'); const f = await said(); if (!f || /undefined/.test(f)) throw Error(`${id}: không có lời đáp cho ${k}`); }
    await shot(`kinh-sai-${id}-${n + 1}`);
    const off = Object.keys(t.why || {})[0]; if (off) { await pick([t.by[0][0], off]); await opt(t, t.ok); await p.click('.qs [data-act=link]'); if (!(await said()).includes(t.why[off].slice(0, 20))) throw Error(`${id}: ${off} không có lời đáp riêng`); }
    await pick(t.by[0]); await opt(t, t.ok); await p.click('.qs [data-act=link]'); await p.waitForTimeout(80); if (!await p.locator('.qs-card').count()) throw Error(`${id}: kết luận đúng không được nhận`);
  }
  await shot('kinh-xong-' + id); await look('quan sát ' + id); await again();
};
