/* Stand-in Bia.Mat for the model bench only (used when js/mat.js is missing). */
(function () {
  if (window.Bia.Mat) return; const T = THREE, c = new Map();
  window.Bia.Mat = { tam: 1, names: [], get(name, o) {
    o = o || {}; const k = name + JSON.stringify(o); if (c.has(k)) return c.get(k);
    const metal = /gold|vang|brass|steel|thep|chrome|metal|iron|copper|alu/.test(name), glass = /glass|kinh/.test(name);
    const m = new T.MeshPhysicalMaterial({ color: o.color || '#cccccc', roughness: o.rough === undefined ? (metal ? .25 : .5) : o.rough, metalness: o.metal === undefined ? (metal ? 1 : 0) : o.metal });
    if (glass) { m.transparent = true; m.opacity = .35; m.roughness = .05; }
    if (/emis|screen/.test(name)) { m.emissive.set(o.color || '#fff'); m.emissiveIntensity = o.glow || 1.5; }
    if (o.clearcoat) m.clearcoat = o.clearcoat; c.set(k, m); return m; } };
})();
