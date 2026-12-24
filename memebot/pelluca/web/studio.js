// Pelluca Meme Studio: asks /api/studio for names, a story and character specs, then draws the characters in the
// browser (SVG -> canvas) and lets people add captions. Uploaded pictures never leave the browser.
(function () {
  "use strict";
  var form = document.getElementById("stform");
  if (!form) return;
  var out = document.getElementById("st-out"), idea = document.getElementById("idea"), go = document.getElementById("go");
  var more = document.getElementById("more"), msg = document.getElementById("st-msg");
  var tone = "wholesome", style = "sticker", seed = 0, last = null, picked = null;
  var INK = "#15121F";

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function chips(id, set) {
    var box = document.getElementById(id);
    box.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      Array.prototype.forEach.call(box.children, function (c) { c.classList.toggle("on", c === b); c.setAttribute("aria-pressed", c === b); });
      set(b.dataset.v);
    });
  }
  chips("tones", function (v) { tone = v; });
  chips("styles", function (v) { style = v; if (last) drawImages(); });

  // ---------- character drawing (pure SVG strings) ----------
  function shade(hex, k) {           // k < 0 darker, > 0 lighter
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function f(c) { return Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k))); }
    return "#" + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
  }
  function S(st) { return st.stroke ? ' stroke="' + INK + '" stroke-width="' + st.sw + '" stroke-linejoin="round" stroke-linecap="round"' : ""; }

  function body(c, st) {
    var col = c.colour, dk = shade(col, -0.25), lt = shade(col, 0.45), s = S(st), o = "";
    switch (c.species) {
      case "frog":
        o += '<ellipse cx="256" cy="300" rx="150" ry="115" fill="' + col + '"' + s + "/>";
        o += '<circle cx="196" cy="200" r="48" fill="' + col + '"' + s + '/><circle cx="316" cy="200" r="48" fill="' + col + '"' + s + "/>";
        o += '<ellipse cx="256" cy="335" rx="95" ry="55" fill="' + lt + '"/>';
        return {svg: o, eyes: [[196, 200], [316, 200]], eyeR: 24, mouth: [256, 290], top: 118};
      case "cat":
        o += '<path d="M140 210 L150 90 L230 160 Z" fill="' + col + '"' + s + '/><path d="M372 210 L362 90 L282 160 Z" fill="' + col + '"' + s + "/>";
        o += '<path d="M152 175 L156 118 L200 158 Z" fill="' + lt + '"/><path d="M360 175 L356 118 L312 158 Z" fill="' + lt + '"/>';
        o += '<circle cx="256" cy="270" r="135" fill="' + col + '"' + s + "/>";
        o += '<path d="M120 290 h-50 M120 310 h-45 M392 290 h50 M392 310 h45" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>';
        return {svg: o, eyes: [[210, 255], [302, 255]], eyeR: 20, mouth: [256, 315], top: 140};
      case "dog":
        o += '<circle cx="256" cy="265" r="130" fill="' + col + '"' + s + "/>";
        o += '<ellipse cx="135" cy="250" rx="42" ry="85" fill="' + dk + '"' + s + ' transform="rotate(18 135 250)"/>';
        o += '<ellipse cx="377" cy="250" rx="42" ry="85" fill="' + dk + '"' + s + ' transform="rotate(-18 377 250)"/>';
        o += '<ellipse cx="256" cy="320" rx="70" ry="50" fill="' + lt + '"/><ellipse cx="256" cy="295" rx="20" ry="14" fill="' + INK + '"/>';
        return {svg: o, eyes: [[210, 245], [302, 245]], eyeR: 18, mouth: [256, 330], top: 138};
      case "bear":
        o += '<circle cx="160" cy="160" r="45" fill="' + col + '"' + s + '/><circle cx="352" cy="160" r="45" fill="' + col + '"' + s + "/>";
        o += '<circle cx="160" cy="160" r="22" fill="' + lt + '"/><circle cx="352" cy="160" r="22" fill="' + lt + '"/>';
        o += '<circle cx="256" cy="275" r="135" fill="' + col + '"' + s + "/>";
        o += '<ellipse cx="256" cy="320" rx="62" ry="45" fill="' + lt + '"/><ellipse cx="256" cy="300" rx="18" ry="12" fill="' + INK + '"/>';
        return {svg: o, eyes: [[208, 255], [304, 255]], eyeR: 16, mouth: [256, 335], top: 140};
      case "bunny":
        o += '<ellipse cx="205" cy="110" rx="32" ry="85" fill="' + col + '"' + s + '/><ellipse cx="307" cy="110" rx="32" ry="85" fill="' + col + '"' + s + "/>";
        o += '<ellipse cx="205" cy="115" rx="14" ry="58" fill="#F59BC8" opacity=".7"/><ellipse cx="307" cy="115" rx="14" ry="58" fill="#F59BC8" opacity=".7"/>';
        o += '<circle cx="256" cy="290" r="125" fill="' + col + '"' + s + "/>";
        return {svg: o, eyes: [[212, 275], [300, 275]], eyeR: 18, mouth: [256, 330], top: 40};
      case "hamster":
        o += '<circle cx="165" cy="185" r="32" fill="' + dk + '"' + s + '/><circle cx="347" cy="185" r="32" fill="' + dk + '"' + s + "/>";
        o += '<ellipse cx="256" cy="295" rx="160" ry="130" fill="' + col + '"' + s + "/>";
        o += '<ellipse cx="256" cy="345" rx="100" ry="65" fill="' + lt + '"/>';
        return {svg: o, eyes: [[205, 265], [307, 265]], eyeR: 15, mouth: [256, 318], top: 165};
      case "penguin":
        o += '<ellipse cx="256" cy="285" rx="135" ry="160" fill="' + col + '"' + s + "/>";
        o += '<ellipse cx="256" cy="320" rx="90" ry="115" fill="#F4F1EA"/>';
        o += '<path d="M230 300 L282 300 L256 330 Z" fill="#F5A35B"' + s + "/>";
        return {svg: o, eyes: [[218, 260], [294, 260]], eyeR: 17, mouth: [256, 350], top: 125, noMouth: true};
      case "duck":
        o += '<circle cx="256" cy="270" r="135" fill="' + col + '"' + s + "/>";
        o += '<ellipse cx="256" cy="320" rx="70" ry="30" fill="#F5A35B"' + s + "/>";
        return {svg: o, eyes: [[210, 245], [302, 245]], eyeR: 18, mouth: [256, 320], top: 135, noMouth: true};
      case "fish":
        o += '<path d="M370 270 L455 200 L445 340 Z" fill="' + dk + '"' + s + "/>";
        o += '<ellipse cx="236" cy="270" rx="165" ry="115" fill="' + col + '"' + s + "/>";
        o += '<path d="M220 165 Q260 120 300 170" fill="' + dk + '"' + s + "/>";
        return {svg: o, eyes: [[165, 245], [245, 245]], eyeR: 20, mouth: [195, 315], top: 155};
      case "ghost":
        o += '<path d="M116 420 L116 250 C116 160 180 115 256 115 C332 115 396 160 396 250 L396 420 L361 390 L326 420 L291 390 L256 420 L221 390 L186 420 L151 390 Z" fill="' + col + '" fill-opacity=".92"' + s + "/>";
        return {svg: o, eyes: [[210, 245], [302, 245]], eyeR: 20, mouth: [256, 315], top: 115};
      case "jelly":
        o += '<g stroke="' + col + '" stroke-width="16" stroke-linecap="round" fill="none"><path d="M190 300c-12 24 12 40 0 64s12 34 0 52"/><path d="M256 300c12 24-12 40 0 64s-12 30 0 48"/><path d="M322 300c-12 24 12 40 0 64s12 34 0 52"/></g>';
        o += '<path d="M106 300C106 200 176 140 256 140s150 60 150 160c-22 26-52 26-75 0-22 26-52 26-75 0-22 26-52 26-75 0-22 26-52 26-75 0Z" fill="' + col + '" fill-opacity=".55"' + (st.stroke ? s : ' stroke="' + col + '" stroke-width="10" stroke-linejoin="round"') + "/>";
        return {svg: o, eyes: [[215, 240], [297, 240]], eyeR: 19, mouth: [256, 278], top: 140};
      case "robot":
        o += '<path d="M256 140 V95" stroke="' + INK + '" stroke-width="8"/><circle cx="256" cy="88" r="16" fill="#F2766B"' + s + "/>";
        o += '<rect x="126" y="140" width="260" height="230" rx="44" fill="' + col + '"' + s + "/>";
        o += '<rect x="160" y="185" width="192" height="140" rx="26" fill="#12161F"/>';
        o += '<rect x="100" y="230" width="26" height="60" rx="10" fill="' + dk + '"' + s + '/><rect x="386" y="230" width="26" height="60" rx="10" fill="' + dk + '"' + s + "/>";
        return {svg: o, eyes: [[215, 245], [297, 245]], eyeR: 18, mouth: [256, 295], top: 80, screen: true};
      case "monkey":
        o += '<circle cx="125" cy="265" r="45" fill="' + col + '"' + s + '/><circle cx="387" cy="265" r="45" fill="' + col + '"' + s + "/>";
        o += '<circle cx="256" cy="265" r="135" fill="' + col + '"' + s + "/>";
        o += '<path d="M256 205 C320 180 360 250 330 300 C320 350 290 370 256 370 C222 370 192 350 182 300 C152 250 192 180 256 205 Z" fill="' + lt + '"/>';
        return {svg: o, eyes: [[218, 260], [294, 260]], eyeR: 16, mouth: [256, 325], top: 130};
      default:  // blob
        o += '<path d="M106 330 C96 230 160 150 256 150 C352 150 420 220 406 320 C396 400 330 420 256 420 C180 420 112 400 106 330 Z" fill="' + col + '"' + s + "/>";
        return {svg: o, eyes: [[210, 270], [302, 270]], eyeR: 20, mouth: [256, 335], top: 150};
    }
  }

  function face(c, b, st) {
    var o = "", e = b.eyes, r = b.eyeR, m = b.mouth, ink = b.screen ? "#8FE3D6" : INK;
    if (c.mood === "tired") {
      e.forEach(function (p) {
        o += '<path d="M' + (p[0] - r) + " " + p[1] + " Q" + p[0] + " " + (p[1] + r * 0.9) + " " + (p[0] + r) + " " + p[1] + '" fill="none" stroke="' + ink + '" stroke-width="7" stroke-linecap="round"/>';
        if (!b.screen) o += '<path d="M' + (p[0] - r * 0.8) + " " + (p[1] + r * 1.1) + " q" + r * 0.8 + " " + r * 0.5 + " " + r * 1.6 + ' 0" fill="none" stroke="' + shade(c.colour, -0.4) + '" stroke-width="4" stroke-linecap="round"/>';
      });
      if (!b.noMouth) o += '<path d="M' + (m[0] - 22) + " " + m[1] + " h44" + '" stroke="' + ink + '" stroke-width="7" stroke-linecap="round"/>';
      return o;
    }
    e.forEach(function (p, i) {
      var rr = c.mood === "derp" ? r * (i ? 1.25 : 0.8) : c.mood === "wild" ? r * 1.25 : r;
      if (!b.screen) o += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + rr + '" fill="#FBFAF7"' + (st.stroke ? ' stroke="' + INK + '" stroke-width="4"' : "") + "/>";
      var dx = c.mood === "derp" ? (i ? 6 : -6) : 2, dy = c.mood === "derp" ? (i ? -5 : 6) : 2;
      o += '<circle cx="' + (p[0] + dx) + '" cy="' + (p[1] + dy) + '" r="' + rr * 0.55 + '" fill="' + ink + '"/>';
      o += '<circle cx="' + (p[0] + dx - rr * 0.2) + '" cy="' + (p[1] + dy - rr * 0.25) + '" r="' + rr * 0.18 + '" fill="#fff"/>';
    });
    if (c.mood === "happy" && !b.screen) {
      o += '<ellipse cx="' + (e[0][0] - 12) + '" cy="' + (e[0][1] + r * 1.9) + '" rx="16" ry="9" fill="#F59BC8" opacity=".6"/>';
      o += '<ellipse cx="' + (e[1][0] + 12) + '" cy="' + (e[1][1] + r * 1.9) + '" rx="16" ry="9" fill="#F59BC8" opacity=".6"/>';
    }
    if (b.noMouth) return o;
    if (c.mood === "wild") o += '<path d="M' + (m[0] - 32) + " " + (m[1] - 8) + " h64 q0 44 -32 44 q-32 0 -32 -44 Z" + '" fill="' + ink + '"/><path d="M' + (m[0] - 16) + " " + (m[1] + 24) + " q16 -12 32 0" + '" fill="#F2766B"/>';
    else if (c.mood === "derp") o += '<path d="M' + (m[0] - 26) + " " + m[1] + " q26 22 52 -4" + '" fill="none" stroke="' + ink + '" stroke-width="7" stroke-linecap="round"/><path d="M' + (m[0] + 6) + " " + (m[1] + 8) + " q10 22 22 2" + '" fill="#F2766B"' + S(st) + "/>";
    else o += '<path d="M' + (m[0] - 26) + " " + m[1] + " q26 26 52 0" + '" fill="none" stroke="' + ink + '" stroke-width="7" stroke-linecap="round"/>';
    return o;
  }

  function hat(c, b, st) {
    var y = b.top, s = S(st);
    switch (c.hat) {
      case "chef": return '<rect x="196" y="' + (y - 30) + '" width="120" height="40" rx="8" fill="#FBFAF7"' + s + '/><path d="M190 ' + (y - 28) + " C150 " + (y - 70) + " 200 " + (y - 120) + " 236 " + (y - 92) + " C250 " + (y - 135) + " 300 " + (y - 128) + " 300 " + (y - 92) + " C345 " + (y - 112) + " 362 " + (y - 50) + " 322 " + (y - 28) + ' Z" fill="#FBFAF7"' + s + "/>";
      case "crown": return '<path d="M186 ' + (y + 6) + " L176 " + (y - 70) + " L218 " + (y - 30) + " L256 " + (y - 88) + " L294 " + (y - 30) + " L336 " + (y - 70) + " L326 " + (y + 6) + ' Z" fill="#F5D35B"' + s + '/><circle cx="256" cy="' + (y - 20) + '" r="10" fill="#F2766B"/>';
      case "nightcap": return '<path d="M170 ' + (y + 20) + " C190 " + (y - 70) + " 300 " + (y - 110) + " 400 " + (y - 30) + " C360 " + (y - 30) + " 340 " + (y - 10) + " 342 " + (y + 20) + ' Z" fill="#6BA8F2"' + s + '/><circle cx="404" cy="' + (y - 26) + '" r="20" fill="#FBFAF7"' + s + '/><rect x="160" y="' + (y + 6) + '" width="192" height="28" rx="14" fill="#FBFAF7"' + s + "/>";
      case "wizard": return '<path d="M176 ' + (y + 14) + " L262 " + (y - 150) + " L336 " + (y + 14) + ' Z" fill="#7B5CD6"' + s + '/><ellipse cx="256" cy="' + (y + 14) + '" rx="110" ry="20" fill="#7B5CD6"' + s + '/><path d="M246 ' + (y - 60) + " l6 12 13 2 -10 9 3 13 -12 -7 -12 7 3 -13 -10 -9 13 -2z" + '" fill="#F5D35B"/>';
      case "cowboy": return '<ellipse cx="256" cy="' + (y + 4) + '" rx="165" ry="30" fill="#8A5A3B"' + s + '/><path d="M186 ' + y + " C186 " + (y - 70) + " 230 " + (y - 85) + " 256 " + (y - 70) + " C282 " + (y - 85) + " 326 " + (y - 70) + " 326 " + y + ' Z" fill="#8A5A3B"' + s + '/><rect x="188" y="' + (y - 22) + '" width="136" height="16" fill="#3A2416"/>';
      case "party": return '<path d="M206 ' + (y + 14) + " L256 " + (y - 120) + " L306 " + (y + 14) + ' Z" fill="#F59BC8"' + s + '/><path d="M228 ' + (y - 40) + " L284 " + (y - 40) + " M216 " + (y - 10) + " L296 " + (y - 10) + '" stroke="#F5D35B" stroke-width="10"/><circle cx="256" cy="' + (y - 124) + '" r="14" fill="#F5D35B"' + s + "/>";
      case "hardhat": return '<path d="M166 ' + (y + 14) + " C166 " + (y - 80) + " 346 " + (y - 80) + " 346 " + (y + 14) + ' Z" fill="#F5D35B"' + s + '/><rect x="140" y="' + (y + 4) + '" width="232" height="22" rx="10" fill="#F5D35B"' + s + '/><rect x="246" y="' + (y - 62) + '" width="20" height="64" fill="#E2B93B"/>';
      case "beanie": return '<path d="M170 ' + (y + 24) + " C170 " + (y - 80) + " 342 " + (y - 80) + " 342 " + (y + 24) + ' Z" fill="#F2766B"' + s + '/><rect x="160" y="' + (y + 4) + '" width="192" height="36" rx="12" fill="#D85A50"' + s + '/><circle cx="256" cy="' + (y - 62) + '" r="22" fill="#FBFAF7"' + s + "/>";
    }
    return "";
  }

  function prop(c, st) {
    var s = S(st);
    switch (c.prop) {
      case "bowl": return '<g transform="translate(330 360)"><path d="M90 20 L150 -70 M110 20 L170 -60" stroke="#B58A63" stroke-width="9" stroke-linecap="round"/><path d="M0 10 h150 c0 60 -40 85 -75 85 s-75 -25 -75 -85z" fill="#F2766B"' + s + '/><path d="M10 10 c20 -20 40 10 60 -8 s40 12 70 -4" fill="none" stroke="#F5D35B" stroke-width="10"/></g>';
      case "cup": return '<g transform="translate(350 340)"><path d="M20 -15 q10 -20 0 -40 M50 -15 q10 -20 0 -40" stroke="#FBFAF7" stroke-width="6" fill="none" stroke-linecap="round" opacity=".7"/><rect x="0" y="0" width="85" height="100" rx="14" fill="#FBFAF7"' + s + '/><path d="M85 25 h18 a22 22 0 0 1 0 44 h-18" fill="none" stroke="' + INK + '" stroke-width="9"/><rect x="0" y="35" width="85" height="22" fill="#F2766B"/></g>';
      case "chart": return '<g transform="translate(330 330) rotate(-6)"><rect x="0" y="0" width="150" height="110" rx="12" fill="#12161F"' + s + '/><path d="M18 88 L50 70 L78 78 L104 40 L132 22" fill="none" stroke="#4ADE80" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>';
      case "coin": return '<g transform="translate(400 400)"><circle r="56" fill="#F5D35B"' + s + '/><circle r="38" fill="none" stroke="#E2B93B" stroke-width="8"/><path d="M-8 -16 h16 M-8 16 h16 M0 -24 v48" stroke="#B88A1B" stroke-width="8" stroke-linecap="round"/></g>';
      case "pizza": return '<g transform="translate(340 350) rotate(12)"><path d="M0 0 L130 0 L65 130 Z" fill="#F5D35B"' + s + '/><path d="M0 0 h130" stroke="#C9893B" stroke-width="20" stroke-linecap="round"/><circle cx="50" cy="35" r="12" fill="#F2766B"/><circle cx="82" cy="55" r="11" fill="#F2766B"/><circle cx="62" cy="85" r="9" fill="#F2766B"/></g>';
      case "book": return '<g transform="translate(340 360) rotate(-8)"><rect width="140" height="100" rx="8" fill="#6BA8F2"' + s + '/><path d="M70 0 v100" stroke="' + INK + '" stroke-width="6"/></g>';
      case "phone": return '<g transform="translate(370 330) rotate(10)"><rect width="78" height="140" rx="16" fill="#12161F"' + s + '/><rect x="10" y="16" width="58" height="100" rx="6" fill="#6BA8F2"/></g>';
      case "balloon": return '<g transform="translate(410 150)"><path d="M0 90 q-10 60 10 120 q10 40 -10 80" stroke="' + INK + '" stroke-width="4" fill="none"/><ellipse cx="0" cy="40" rx="48" ry="58" fill="#F2766B"' + s + "/></g>";
      case "moon": return '<g transform="translate(410 105)"><path d="M30 -48 a55 55 0 1 0 0 96 a44 44 0 1 1 0 -96z" fill="#F5D35B"' + s + "/></g>";
    }
    return "";
  }

  function svgFor(c, sty) {
    var st = {stroke: sty === "sticker" || sty === "pixel" || sty === "sketch", sw: sty === "pixel" ? 10 : sty === "sketch" ? 5 : 8};
    var b = body(c, st);
    var defs = '<defs><filter id="ol" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="14" result="d"/><feFlood flood-color="#FBFAF7"/><feComposite in2="d" operator="in" result="w"/><feMerge><feMergeNode in="w"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      '<filter id="sk"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="' + (c.seed + 3) + '"/><feDisplacementMap in="SourceGraphic" scale="9"/></filter>' +
      '<radialGradient id="hl" cx=".35" cy=".3" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="bg" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="' + shade(c.backdrop, 0.12) + '"/><stop offset="1" stop-color="' + c.backdrop + '"/></radialGradient></defs>';
    var bg = sty === "sketch" ? '<rect width="512" height="512" fill="#F3EEE3"/>' : '<rect width="512" height="512" fill="url(#bg)"/>';
    if (sty === "toy") bg += '<ellipse cx="256" cy="445" rx="160" ry="22" fill="#000" opacity=".35"/>';
    var ch = b.svg + face(c, b, st) + hat(c, b, st) + prop(c, st);
    if (sty === "toy") ch += '<ellipse cx="215" cy="245" rx="80" ry="55" fill="url(#hl)" opacity=".7"/>';
    var g = sty === "sticker" ? ' filter="url(#ol)"' : sty === "sketch" ? ' filter="url(#sk)"' : "";
    return '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">' + defs + bg +
      '<g' + g + '><g transform="rotate(' + c.tilt + ' 256 290) translate(26 26) scale(.9)">' + ch + "</g></g></svg>";
  }

  function loadImg(src) {
    return new Promise(function (ok, bad) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = bad; i.src = src; });
  }
  function render(c, sty) {               // -> Promise<canvas 512x512>
    return loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgFor(c, sty))).then(function (img) {
      var cv = document.createElement("canvas"); cv.width = cv.height = 512;
      var x = cv.getContext("2d");
      if (sty === "pixel") {
        var sm = document.createElement("canvas"); sm.width = sm.height = 72;
        sm.getContext("2d").drawImage(img, 0, 0, 72, 72);
        x.imageSmoothingEnabled = false; x.drawImage(sm, 0, 0, 512, 512);
      } else x.drawImage(img, 0, 0);
      return cv;
    });
  }

  // ---------- results ----------
  function message(t, bad) { msg.hidden = !t; msg.textContent = t || ""; msg.className = "st-msg" + (bad ? " bad" : ""); }

  function copyBtn(text) {
    var b = el("button", "copy mono", "copy"); b.type = "button";
    b.addEventListener("click", function () {
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { b.textContent = "copied"; setTimeout(function () { b.textContent = "copy"; }, 1200); });
    });
    return b;
  }

  function drawImages() {
    var grid = document.getElementById("st-tiles");
    grid.textContent = "";
    last.images.forEach(function (c, i) {
      var t = el("button", "tile pic"); t.type = "button"; t.setAttribute("aria-label", "Use image " + (i + 1) + " in the caption editor");
      grid.appendChild(t);
      render(c, style).then(function (cv) {
        t.appendChild(cv);
        t.addEventListener("click", function () { pick(cv); });
        if (i === 0 && !picked) pick(cv);
      });
    });
  }

  function draw(d) {
    last = d; picked = null;
    out.textContent = "";
    var nb = el("div", "box"); nb.appendChild(el("p", null, "NAMES"));
    var ul = el("ul", "names");
    d.names.forEach(function (n) {
      var li = el("li"); li.appendChild(el("b", null, n.name)); li.appendChild(el("span", "mono", "$" + n.ticker));
      li.appendChild(copyBtn(n.name + " ($" + n.ticker + ")")); ul.appendChild(li);
    });
    nb.appendChild(ul); out.appendChild(nb);
    var sb = el("div", "box"); sb.appendChild(el("p", null, "STORY"));
    var sp = el("div", "story");
    sp.appendChild(el("p", null, d.story.who)); sp.appendChild(el("p", null, d.story.joke));
    sp.appendChild(el("p", "line", "“" + d.story.line + "”"));
    sp.appendChild(copyBtn(d.story.who + " " + d.story.joke + " " + d.story.line));
    sb.appendChild(sp); out.appendChild(sb);
    var g = el("div", "tiles st-tiles"); g.id = "st-tiles"; out.appendChild(g);
    out.appendChild(editor(d));
    var note = el("div", "note"); note.appendChild(el("span", "mono tag", "NOTE"));
    note.appendChild(el("span", null, "Check any name on pump.fun and X before you use it: someone may already have it. Pelluca does not list, promote or endorse tokens, so do not say a coin is made or approved by Pelluca."));
    out.appendChild(note);
    drawImages();
  }

  // ---------- caption editor ----------
  var ed = null;
  function editor(d) {
    var box = el("div", "box editor"); box.appendChild(el("p", null, "CAPTION EDITOR · pick an image above or upload your own"));
    var wrap = el("div", "ed");
    var cv = el("canvas"); cv.width = cv.height = 640; cv.setAttribute("aria-label", "Meme preview");
    var side = el("div", "ed-side");
    var top = el("input"); top.placeholder = "Top text"; top.maxLength = 80;
    var bot = el("input"); bot.placeholder = "Bottom text"; bot.maxLength = 80;
    var cap = d.captions && d.captions[0];
    if (cap) { top.value = cap.top; bot.value = cap.bottom; }
    var sug = el("div", "chips");
    (d.captions || []).forEach(function (p) {
      var b = el("button", null, p.top + " / " + p.bottom); b.type = "button";
      b.addEventListener("click", function () { top.value = p.top; bot.value = p.bottom; paint(); }); sug.appendChild(b);
    });
    var up = el("label", "btn ghost small", "Upload image"); var file = el("input"); file.type = "file"; file.accept = "image/*"; file.hidden = true; up.appendChild(file);
    var dl = el("button", "btn primary", "Download PNG"); dl.type = "button";
    var ln = el("button", "btn ghost", "Launch this on pump.fun →"); ln.type = "button";
    side.appendChild(top); side.appendChild(bot); side.appendChild(sug); side.appendChild(up); side.appendChild(dl); side.appendChild(ln);
    ln.addEventListener("click", function () {
      var img = cv.toDataURL("image/png");
      if (img.length > 1300000) img = cv.toDataURL("image/jpeg", 0.88);       // launch images must be under 1 MB
      var n = (d.names && d.names[0]) || {name: "", ticker: ""};
      try {
        sessionStorage.setItem("pelluca-launch", JSON.stringify({name: n.name, symbol: n.ticker, image: img,
          description: [d.story.who, d.story.joke, d.story.line].join(" ")}));
      } catch (e) { /* storage full: the launch form still opens, without the image */ }
      location.href = "/launch";
    });
    side.appendChild(el("p", "fine mono", "Uploads stay in your browser. Do not use pictures of real people or other people's art."));
    wrap.appendChild(cv); wrap.appendChild(side); box.appendChild(wrap);
    ed = {cv: cv, top: top, bot: bot, src: null};
    [top, bot].forEach(function (i) { i.addEventListener("input", paint); });
    file.addEventListener("change", function () {
      var f = file.files[0];
      if (!f || !/^image\//.test(f.type)) return;
      var rd = new FileReader();
      rd.onload = function () { loadImg(rd.result).then(function (img) { ed.src = img; paint(); }); };
      rd.readAsDataURL(f);
    });
    dl.addEventListener("click", function () {
      var a = document.createElement("a"); a.download = "pelluca-meme.png"; a.href = cv.toDataURL("image/png"); a.click();
    });
    return box;
  }
  function pick(cv) { picked = cv; if (ed) { ed.src = cv; paint(); } }
  function lines(x, text, max) {
    var ws = text.split(/\s+/), out = [], cur = "";
    ws.forEach(function (w) { var t = cur ? cur + " " + w : w; if (x.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t; });
    if (cur) out.push(cur);
    return out;
  }
  function paint() {
    if (!ed || !ed.src) return;
    var cv = ed.cv, x = cv.getContext("2d"), W = cv.width, H = cv.height, s = ed.src;
    var sw = s.naturalWidth || s.width, sh = s.naturalHeight || s.height, k = Math.max(W / sw, H / sh);
    x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
    x.imageSmoothingEnabled = style !== "pixel" || s.tagName !== "CANVAS";
    x.drawImage(s, (W - sw * k) / 2, (H - sh * k) / 2, sw * k, sh * k);
    function block(text, fromTop) {
      text = (text || "").trim().toUpperCase();
      if (!text) return;
      var size = 58;
      x.font = "800 " + size + "px Impact, 'Arial Black', Geist, sans-serif";
      var ls = lines(x, text, W - 48);
      while (ls.length > 3 && size > 30) { size -= 6; x.font = "800 " + size + "px Impact, 'Arial Black', Geist, sans-serif"; ls = lines(x, text, W - 48); }
      x.textAlign = "center"; x.lineJoin = "round"; x.lineWidth = size / 7; x.strokeStyle = "#000"; x.fillStyle = "#fff";
      ls.forEach(function (l, i) {
        var y = fromTop ? 20 + size * (i + 0.85) : H - 24 - size * (ls.length - i - 0.85) - size * 0.15;
        x.strokeText(l, W / 2, y); x.fillText(l, W / 2, y);
      });
    }
    block(ed.top.value, true); block(ed.bot.value, false);
    x.font = "500 14px 'Geist Mono', monospace"; x.textAlign = "right"; x.fillStyle = "rgba(255,255,255,.55)";
    x.fillText("pelluca.com/studio", W - 10, H - 8);
  }

  // ---------- requests ----------
  function run(nextSeed) {
    var q = idea.value.trim();
    if (!q) { message("Type an idea first.", true); idea.focus(); return; }
    seed = nextSeed;
    go.disabled = more.disabled = true; message("Making it…");
    fetch("/api/studio?" + new URLSearchParams({idea: q, tone: tone, style: style, seed: seed}))
      .then(function (r) { return r.json().then(function (d) { return [r.status, d]; }); })
      .then(function (a) {
        if (a[0] !== 200 || a[1].error) return message(a[1].error || "Something went wrong. Try again.", true);
        message(""); draw(a[1]); more.hidden = false;
        history.replaceState(null, "", "/studio?" + new URLSearchParams({idea: q, tone: tone}));
      })
      .catch(function () { message("Could not reach Pelluca. Try again.", true); })
      .then(function () { go.disabled = more.disabled = false; });
  }
  form.addEventListener("submit", function (ev) { ev.preventDefault(); run(0); });
  more.addEventListener("click", function () { run(seed + 1); });
  document.querySelectorAll("[data-idea]").forEach(function (b) {
    b.addEventListener("click", function () { idea.value = b.dataset.idea; run(0); });
  });
  var p = new URLSearchParams(location.search);
  if (p.get("idea")) {
    idea.value = p.get("idea").slice(0, 200);
    var t = document.querySelector('#tones [data-v="' + p.get("tone") + '"]');
    if (t) t.click();
    run(0);
  }
})();
