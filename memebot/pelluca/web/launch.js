// Pelluca Launch: create a pump.fun token signed by the visitor's own wallet (Phantom, Solflare or any wallet that
// injects the same window provider). The new mint's secret key is made here, used for one signature and dropped.
// The server (launch.py) only publishes metadata and relays PumpPortal's unsigned transaction.
(function () {
  "use strict";
  var form = document.getElementById("lform");
  if (!form) return;
  var PUMP = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";
  var $ = function (id) { return document.getElementById(id); };
  var msg = $("lmsg"), go = $("go"), connectBtn = $("connect"), result = $("result");
  var wallet = null, owner = null, image = null;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function say(t, bad) { msg.hidden = !t; msg.textContent = t || ""; msg.className = "st-msg" + (bad ? " bad" : ""); }
  function provider() {
    var p = (window.phantom && window.phantom.solana) || window.solflare || window.solana;
    return p && typeof p.connect === "function" ? p : null;
  }
  function short(a) { return a.slice(0, 4) + "…" + a.slice(-4); }
  function ready() { go.disabled = !(owner && $("ok1").checked && $("ok2").checked); }
  ["ok1", "ok2"].forEach(function (id) { $(id).addEventListener("change", ready); });

  // ---------- image ----------
  function setImage(blob) {
    if (!blob) return;
    if (!/^image\/(png|jpeg|gif|webp)$/.test(blob.type)) return say("Image must be PNG, JPG, GIF or WebP.", true);
    if (blob.size > 1000000) return say("Image must be under 1 MB.", true);
    image = blob; say("");
    var rd = new FileReader();
    rd.onload = function () { $("pic").src = rd.result; $("pic").hidden = false; $("pic-hint").hidden = true; };
    rd.readAsDataURL(blob);
  }
  $("image").addEventListener("change", function () { setImage($("image").files[0]); });
  $("symbol").addEventListener("input", function () { var s = $("symbol"); s.value = s.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });

  // From Meme Studio: name, ticker, story and the captioned image travel in sessionStorage (never to the server).
  try {
    var pre = JSON.parse(sessionStorage.getItem("pelluca-launch") || "null");
    if (pre) {
      sessionStorage.removeItem("pelluca-launch");
      $("name").value = (pre.name || "").slice(0, 32); $("symbol").value = (pre.symbol || "").slice(0, 10);
      $("description").value = (pre.description || "").slice(0, 500);
      var m = /^data:(image\/(?:png|jpeg));base64,(.+)$/.exec(pre.image || "");
      if (m) setImage(new Blob([b64bytes(m[2])], {type: m[1]}));
    }
  } catch (e) { /* ignore */ }

  // ---------- wallet ----------
  connectBtn.addEventListener("click", function () {
    var p = provider();
    if (!p) { say("No Solana wallet found. Install Phantom (phantom.com) or open this page in your wallet's browser.", true); return; }
    p.connect().then(function (r) {
      wallet = p; owner = (r && r.publicKey ? r.publicKey : p.publicKey).toString();
      connectBtn.textContent = "Wallet " + short(owner); connectBtn.disabled = true; ready(); say("");
    }).catch(function () { say("Wallet connection was cancelled.", true); });
  });

  // ---------- launch ----------
  function post(url, body, json) {
    return fetch(url, json ? {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)}
                           : {method: "POST", body: body})
      .then(function (r) { return r.json().then(function (d) { if (r.status !== 200) throw new Error(d.error || "Request failed."); return d; }); });
  }
  function b64bytes(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }

  function checkTx(tx, mint) {
    // The wallet will simulate and show the transaction too; this refuses anything that is not a pump.fun create
    // paid by the connected wallet for the mint made in this tab.
    var keys = tx.message.staticAccountKeys.map(function (k) { return k.toBase58(); });
    if (keys[0] !== owner) throw new Error("The transaction is not paid by your wallet. Stopped.");
    if (keys.indexOf(mint) < 0 || keys.indexOf(PUMP) < 0) throw new Error("The transaction does not create this token on pump.fun. Stopped.");
    if (tx.message.header.numRequiredSignatures !== 2) throw new Error("Unexpected signers in the transaction. Stopped.");
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!window.solanaWeb3) return say("The page did not finish loading. Reload and try again.", true);
    if (!owner) return say("Connect your wallet first.", true);
    if (!image) return say("Add an image.", true);
    var W = window.solanaWeb3, mintKp = W.Keypair.generate(), mint = mintKp.publicKey.toBase58();
    var meta = {name: $("name").value.trim(), symbol: $("symbol").value.trim(), description: $("description").value.trim(),
                twitter: $("twitter").value.trim(), telegram: $("telegram").value.trim(), website: $("website").value.trim()};
    var fd = new FormData();
    Object.keys(meta).forEach(function (k) { fd.append(k, meta[k]); });
    fd.append("mint", mint); fd.append("image", image, "image");
    go.disabled = true; say("Publishing metadata…");
    post("/api/launch/meta", fd, false)
      .then(function (m) {
        say("Building the transaction…");
        var body = Object.assign({}, meta, {owner: owner, mint: mint, uri: m.uri, amount: $("amount").value || "0"});
        return post("/api/launch/tx", body, true);
      })
      .then(function (d) {
        var tx = W.VersionedTransaction.deserialize(b64bytes(d.tx));
        checkTx(tx, mint);
        tx.sign([mintKp]);
        say("Approve the transaction in your wallet…");
        return wallet.signAndSendTransaction(tx);
      })
      .then(function (r) {
        var sig = r && (r.signature || r);
        mintKp = null;
        post("/api/launch/done", {mint: mint, sig: String(sig), symbol: meta.symbol}, true).catch(function () {});
        say(""); done(mint, String(sig), meta); loadRecent();
      })
      .catch(function (e) {
        mintKp = null;
        var m = e && e.message ? e.message : "Launch failed.";
        if (/reject|cancel|denied/i.test(m)) m = "You cancelled in your wallet. Nothing was sent.";
        say(m + " You can try again.", true); ready();
      });
  });

  function done(mint, sig, meta) {
    result.hidden = false; result.textContent = "";
    result.appendChild(el("p", null, "LAUNCHED"));
    var d = el("div", "story");
    d.appendChild(el("p", null, meta.name + " ($" + meta.symbol + ") was sent to Solana. It can take a few seconds to appear on pump.fun."));
    d.appendChild(el("p", "mono", mint));
    var links = el("div", "chips");
    [["Open on pump.fun", "https://pump.fun/coin/" + mint], ["Transaction on Solscan", "https://solscan.io/tx/" + sig],
     ["Check it on Pelluca", "/?ca=" + mint]].forEach(function (l) {
      var a = el("a", "btn ghost small", l[0]); a.href = l[1]; if (l[1][0] !== "/") { a.target = "_blank"; a.rel = "noopener nofollow"; }
      links.appendChild(a);
    });
    d.appendChild(links); result.appendChild(d);
    result.scrollIntoView({behavior: "smooth", block: "start"});
  }

  function loadRecent() {
    fetch("/api/launch/recent").then(function (r) { return r.json(); }).then(function (d) {
      var ul = $("recent"); if (!d.launches || !d.launches.length) return;
      ul.textContent = "";
      d.launches.forEach(function (x) {
        var li = el("li"); li.appendChild(el("b", null, "$" + (x.symbol || "?")));
        var a = el("a", "mono", short(x.mint)); a.href = "/?ca=" + x.mint; li.appendChild(a);
        var p = el("a", "copy", "pump.fun ↗"); p.href = "https://pump.fun/coin/" + x.mint; p.target = "_blank"; p.rel = "noopener nofollow"; li.appendChild(p);
        ul.appendChild(li);
      });
    }).catch(function () {});
  }
  loadRecent();
})();
