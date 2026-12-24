// Pelluca recent rugs page: reads /api/rugs and fills the table. No trackers, no wallet code.
(function () {
  "use strict";
  var rows = document.getElementById("rug-rows");
  var stats = document.getElementById("rug-stats");
  if (!rows) return;
  var VCLS = {"HIGH RISK": "v-red", "ELEVATED RISK": "v-amber", "NO MAJOR FLAGS FOUND": "v-green"};

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function short(a) { return a.slice(0, 4) + "…" + a.slice(-4); }
  function ago(t) {
    var m = Math.max(0, Math.round((Date.now() / 1000 - t) / 60));
    return m < 60 ? m + " min ago" : m < 2880 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " days ago";
  }
  function dur(m) { return m < 60 ? m + " min" : m < 2880 ? Math.round(m / 60) + " h" : Math.round(m / 1440) + " days"; }
  function stat(label, value) {
    var d = el("div"); d.appendChild(el("span", null, label)); d.appendChild(el("strong", null, value)); return d;
  }
  function one(text) {
    rows.textContent = "";
    var tr = el("tr"), td = el("td", null, text); td.colSpan = 4; tr.appendChild(td); rows.appendChild(tr);
  }

  function draw(d) {
    var s = d.stats || {};
    stats.textContent = "";
    stats.appendChild(stat("collapsed, last 7 days", String(s.rugs_7d || 0)));
    stats.appendChild(stat("flagged HIGH RISK before", s.rugs_7d ? Math.round(100 * s.flagged_high_risk_7d / s.rugs_7d) + "%" : "–"));
    stats.appendChild(stat("tokens being tracked", String(s.tracked || 0)));
    if (!d.rugs || !d.rugs.length) return one("No collapses among checked tokens in the last 48 hours.");
    rows.textContent = "";
    d.rugs.forEach(function (r) {
      var tr = el("tr");
      var t = el("td"); t.appendChild(el("b", null, r.name || short(r.mint)));
      var a = el("a", "addr", short(r.mint)); a.href = "/?ca=" + encodeURIComponent(r.mint); t.appendChild(a);
      if (r.source === "scan") t.appendChild(el("span", "why", "found by Pelluca's scan"));
      var v = el("td"); v.appendChild(el("span", "verdict " + (VCLS[r.verdict_at_check] || "v-grey"), r.verdict_at_check));
      if (r.reasons && r.reasons.length) v.appendChild(el("span", "why", r.reasons[0]));
      var w = el("td", "mono", ago(r.checked_at) + " → " + dur(r.minutes_to_rug) + " later");
      var p = el("td", "mono", r.peak_sol.toFixed(1) + " → " + r.sol_now.toFixed(1));
      [t, v, w, p].forEach(function (c) { tr.appendChild(c); });
      rows.appendChild(tr);
    });
  }

  fetch("/api/rugs").then(function (r) { return r.json(); }).then(draw)
    .catch(function () { one("Could not load the board right now. Try again in a minute."); });
})();
