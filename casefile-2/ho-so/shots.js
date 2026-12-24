// Screenshots of the drawn pictures, for looking at the art on its own.
// node ho-so/shots.js [outdir]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { A } = require('./src/art');
const out = process.argv[2] || path.join(__dirname, '../../.shots-art');

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage();
  const keys = process.argv[3] ? Object.keys(A).filter(k => k.includes(process.argv[3])) : Object.keys(A);
  for (const k of keys) {
    const m = A[k].match(/width="(\d+)" height="(\d+)"/);
    await p.setViewportSize({ width: +m[1], height: +m[2] });
    await p.setContent(`<body style="margin:0">${A[k]}</body>`);
    await p.screenshot({ path: path.join(out, k + '.png') });
  }
  await b.close();
  console.log(keys.length, 'pictures ->', out);
})();
