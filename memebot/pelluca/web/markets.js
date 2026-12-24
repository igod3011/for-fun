// Pelluca Markets page: runs a check through /api/market and draws the report card. No trackers, no wallet code.
(function () {
  "use strict";
  var form = document.getElementById("mkform");
  var input = document.getElementById("q");
  var card = document.getElementById("mk-card");
  if (!form || !card) return;
  var VCLS = {"HIGH RULE RISK": "v-red", "READ THE RULES": "v-amber", "NO MAJOR FLAGS FOUND": "v-green"};
  var LV = {red: ["lv-red", "RED"], amber: ["lv-amber", "WATCH"], info: ["lv-info", "INFO"]};

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function message(text) { card.hidden = false; card.textContent = ""; card.appendChild(el("div", "msg", text)); }
  function cents(p) { return (p * 100).toFixed(1) + "¢"; }

  function draw(d) {
    card.hidden = false;
    card.textContent = "";
    if (!d.found) {
      if (!d.choices || !d.choices.length) return message("Market not found. Paste a polymarket.com or kalshi.com market link.");
      card.appendChild(el("div", "msg", "This event has several markets. Pick one:"));
      var ul = el("ul", "choices");
      d.choices.forEach(function (c) {
        var li = el("li"), a = el("a", null, c.question);
        a.href = "/markets?q=" + encodeURIComponent(c.slug);
        li.appendChild(a); ul.appendChild(li);
      });
      return card.appendChild(ul);
    }
    var bar = el("div", "bar mono"); bar.appendChild(el("span", null, "market")); bar.appendChild(el("span", null, "/"));
    bar.appendChild(el("span", null, d.venue || "polymarket")); card.appendChild(bar);
    var t = el("div", "title"); t.appendChild(el("b", null, d.question));
    t.appendChild(el("span", "verdict " + (VCLS[d.verdict] || "v-grey"), d.verdict)); card.appendChild(t);
    var st = el("div", "stats mono");
    (d.outcomes || []).forEach(function (o, i) {
      var p = (d.prices || [])[i];
      if (p == null) return;
      var x = el("div"); x.appendChild(el("span", null, o)); x.appendChild(el("strong", null, Math.round(p * 100) + "¢")); st.appendChild(x);
    });
    if (d.buy && d.buy["1000"] && d.buy["1000"][0] != null) {
      var y = el("div"); y.appendChild(el("span", null, "$1,000 buy avg")); y.appendChild(el("strong", null, cents(d.buy["1000"][0]))); st.appendChild(y);
    }
    card.appendChild(st);
    var ul = el("ul", "flags");
    (d.flags || []).forEach(function (f) {
      var li = el("li"), lv = LV[f.level] || LV.info;
      li.appendChild(el("span", "lv " + lv[0], lv[1])); li.appendChild(el("span", null, f.text)); ul.appendChild(li);
    });
    if (!d.flags || !d.flags.length) {
      var li = el("li"); li.appendChild(el("span", "lv lv-ok", "OK")); li.appendChild(el("span", null, "No rule wording, order book or holder pattern flagged.")); ul.appendChild(li);
    }
    card.appendChild(ul);
    if (d.kalshi && d.kalshi.url) {
      var k = el("div", "foot mono"), a = el("a", null, "Compare on Kalshi: " + d.kalshi.ticker);
      a.href = d.kalshi.url; a.rel = "noopener nofollow"; a.target = "_blank"; k.appendChild(a); card.appendChild(k);
    }
    var vname = d.venue === "kalshi" ? "Kalshi" : "Polymarket";
    card.appendChild(el("div", "foot mono", "Source: " + vname + " public API" + (d.source ? " · resolves on: " + d.source : "")));
    var w = el("div", "foot mono", "Holding this? Get alerts when the rules change: send /watch with this link to @PellucaCheckBot on Telegram.");
    card.appendChild(w);
  }

  function run(q) {
    message("Reading the market, order book and holders…");
    fetch("/api/market?q=" + encodeURIComponent(q), { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.error) return message(d.error);
        draw(d);
        if (history.replaceState) history.replaceState(null, "", "/markets?q=" + encodeURIComponent(q));
      })
      .catch(function () { message("Could not reach Pelluca right now. Try again in a minute."); });
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = input.value.trim();
    if (q) run(q);
  });
  var q0 = new URLSearchParams(location.search).get("q");
  if (q0) { input.value = q0; run(q0); }
})();
