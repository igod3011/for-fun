/* Screenshots for biomes-south.js.
   node dev/biomes-south-shot.js protos out.png [night] name,name,...      contact sheet, one row per proto
   node dev/biomes-south-shot.js sweep [WxH]                               budgets and scatter times per biome, page errors
   real engine frames: node dev/world-shot.js <out> sheet=x a:km=1530,h=19.2,size=l ... */
const { chromium } = require('playwright'), path = require('path'), R = path.join(__dirname, '..');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
(async () => {
  const [mode, out, ...a] = process.argv.slice(2), b = await chromium.launch({ args: ARGS });
  if (mode === 'protos') {
    const night = a[0] === 'night' && !!a.shift(), p = await b.newPage({ viewport: { width: 1400, height: 1000 } }); p.on('pageerror', e => console.log('ERR', e.message));
    await p.setContent('<body style="margin:0;background:#888">'); for (const f of ['vendor/three.min.js', 'js/route.js', 'js/biomes-south.js']) await p.addScriptTag({ path: path.join(R, f) });
    const info = await p.evaluate(([names, night]) => {
      const T = THREE, P = Tau.SouthProtos, N = names[0] === 'all' ? Object.keys(P) : names, cols = Math.ceil(Math.sqrt(N.length * 1.4)), rows = Math.ceil(N.length / cols), W = 1400, H = 1000, info = [];
      const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); document.body.appendChild(r.domElement); r.setScissorTest(true);
      const mat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { n: { value: night ? 1 : 0 } }, vertexShader: 'attribute vec3 color;attribute float glow;varying vec3 c;varying vec3 nn;varying float g;void main(){c=color;g=glow;nn=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float n;varying vec3 c;varying vec3 nn;varying float g;void main(){vec3 N=normalize(nn);float l=max(0.,dot(N,normalize(vec3(-.5,.8,.6))));vec3 a=c*(vec3(.42,.47,.55)+vec3(.75,.66,.5)*l);a=mix(a,a*vec3(.1,.13,.22)+c*g*1.1,n);gl_FragColor=vec4(a,1.);}' });
      N.forEach((name, k) => {
        const pr = P[name], sc = new T.Scene(); sc.background = new T.Color(night ? '#0d1524' : '#c5d6dc'); let x = 0, h = 0, tr = []; const nv = Math.min(pr.variants, N.length > 14 || names[0] === 'all' ? 1 : 4);
        for (let v = 0; v < nv; v++) { const g = pr.build(T, Tau.rng(name + v), v); g.computeBoundingBox(); const bb = g.boundingBox; if (!g.attributes.glow) g.setAttribute('glow', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1)); const m = new T.Mesh(g, mat); m.position.x = x - bb.min.x; x += (bb.max.x - bb.min.x) * 1.06; h = Math.max(h, bb.max.y); tr.push(g.attributes.position.count / 3); sc.add(m); }
        info.push(name + ' ' + tr.join('/')); const w = W / cols, hh = H / rows, i = k % cols, j = Math.floor(k / cols), as = w / hh, half = Math.max(h * .56, x / 2 / as * 1.04), cam = new T.OrthographicCamera(-half * as, half * as, half, -half, -900, 900); cam.position.set(x / 2, h * .5, 0); cam.rotation.set(-.14, -.12, 0, 'YXZ');
        r.setViewport(i * w, H - (j + 1) * hh, w, hh); r.setScissor(i * w, H - (j + 1) * hh, w, hh); r.render(sc, cam); const d = document.createElement('div'); d.textContent = name; d.style.cssText = `position:absolute;left:${i * w + 3}px;top:${j * hh}px;font:11px sans-serif;color:${night ? '#fff' : '#000'}`; document.body.appendChild(d);
      }); return info;
    }, [a[0].split(','), night]); console.log(info.join(' | ')); await p.screenshot({ path: out });
  }
  if (mode === 'sweep') {
    const [w, h] = (out || '1280x800').split('x').map(Number), b2 = await chromium.launch({ args: [...ARGS, '--allow-file-access-from-files'] }), p = await b2.newPage({ viewport: { width: w, height: h } }); let bad = 0; p.on('pageerror', e => { bad++; console.log('ERR', e.message); }); p.on('console', m => { if (m.type() === 'error' || /no proto/.test(m.text())) { bad++; console.log(m.text().slice(0, 300)); } });
    await p.goto('file://' + path.join(R, 'dev/world.html') + '?manual=1&km=790&h=9'); await p.waitForFunction('window.ready');
    console.log(await p.evaluate(() => { const o=[];for(const seg of Tau.SEGMENTS){if(seg.from<784)continue;const b=Tau.Biomes[seg.id];let np=0;for(const k in b.protos)np+=b.protos[k].variants;let puts=0,cells=0,worst=0,tot=0;const f=b.scatter;const o1=[];b.scatter=(c,a)=>{const t=performance.now();f(c,{put:(...q)=>{puts++;return a.put(...q)},ground:a.ground});const d=performance.now()-t;tot+=d;cells++;o1.push(d)};let mt=0,mc=0,mk=0,mm=0,mi=0,vis=0;for(let i=0;i<14;i++){const k=seg.from+(seg.to-seg.from)*(i+.5)/14;world.setKm(k);world.advance(300,6);const s=world.stats();if(s.tris>mt){mt=s.tris;mk=k}mc=Math.max(mc,s.calls);mm=Math.max(mm,s.movers);mi=Math.max(mi,s.instances);} b.scatter=f;o1.sort((x,y)=>x-y);o.push(seg.id.padEnd(10)+' protos '+Object.keys(b.protos).length+' variants '+np+' puts/cell '+(puts/cells).toFixed(0)+' ms avg '+(tot/cells).toFixed(2)+' p95 '+o1[o1.length*.95|0].toFixed(2)+' max '+o1[o1.length-1].toFixed(2)+' | max tris '+mt+' @'+mk.toFixed(1)+' calls '+mc+' inst '+mi+' movers '+mm)}return o.join('\n') })); console.log('errors:', bad); await b2.close();
  }
  await b.close();
})().catch(e => { console.log(e); process.exit(1); });
