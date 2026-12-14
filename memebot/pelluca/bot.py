"""Pelluca public Telegram bot (English, read-only): /check, /dev and /watch for anyone who messages it.

  set PELLUCA_BOT_TOKEN=...            (a NEW bot from @BotFather, not the paper bot's token)
  python -m memebot.pelluca.bot        # run forever
  python -m memebot.pelluca.bot --once # answer pending messages + one watch pass, then exit (smoke test)

Limits per chat (limits.py): CHECKS_PER_HOUR and CHECKS_PER_DAY checks, watch.MAX_PER_CHAT watched tokens and
market_watch.MAX_PER_CHAT watched prediction markets. Watched pools are read every POLL_S seconds with one
getMultipleAccounts call per 100 pools (free public RPC); watched markets every market_watch.POLL_S seconds.
"""
import os
import sys
import threading
import time
import traceback
from html import escape

from ..bot.telegram import Telegram
from . import chain, check, dev, kalshi, market_watch, markets, track
from .limits import FREE_PER_DAY, FREE_PER_HOUR, RateLimit
from .watch import DROP, MAX_PER_CHAT, WINDOW_MIN, Watches

CHECKS_PER_HOUR = FREE_PER_HOUR
CHECKS_PER_DAY = FREE_PER_DAY
POLL_S = 30
WORKERS = 4               # chats served in parallel; a /check takes 10-40 s on the free public RPC

HELP = ("Pelluca checks Solana tokens before you buy.\n\n"
        "/check <CA> - risk report for a token (or just paste the address)\n"
        "/dev <CA> - who created it and what happened to their other launches\n"
        "/market <Polymarket or Kalshi link> - rule, order book, holder and cross-venue risks before you bet\n"
        f"/watch <CA> - alert me if its liquidity drops {DROP:.0%} within {WINDOW_MIN} min\n"
        "/watch <market link> - alert me when its rules are clarified or edited, a resolution is proposed or "
        "disputed, the price jumps or new wallets pile in\n"
        "/unwatch <CA or market link> - stop watching\n"
        "/list - what you watch\n"
        "/terms - terms of service\n"
        "/help - this message\n\n"
        "Read-only: Pelluca never asks for your wallet, seed phrase or keys. Not financial advice. "
        "18+ only. By using Pelluca you accept the /terms.")

TERMS_URL = "https://pelluca.com/terms"
TERMS = ("<b>Pelluca terms, in short</b>\n"
         "• Information only, not financial advice. Memecoins are extremely risky; you can lose everything.\n"
         "• You must be 18+ and not in a sanctioned country.\n"
         "• Read-only: we never hold funds or ask for your seed phrase or keys. Anyone who does is a scammer.\n"
         "• Data (Solana chain, DexScreener) can be late or wrong; alerts are best effort.\n"
         "• Payments are in SOL and cannot be reversed; pay the exact invoice before it expires.\n"
         "• We store only your chat ID, the tokens you check or watch, and payment records.\n\n"
         f"Full terms: {TERMS_URL}")


class PellucaBot:
    def __init__(self, tg, watches, gather=check.cached_gather, balances=chain.token_balances, clock=time.time,
                 dev_gather=dev.cached_gather, record=None, market_gather=markets.cached_gather, mwatch=None):
        self.tg, self.w, self.gather, self.balances, self.clock = tg, watches, gather, balances, clock
        self.dev_gather, self.record = dev_gather, record or (lambda f: None)
        self.market_gather = market_gather
        self.mw = mwatch if mwatch is not None else market_watch.MarketWatches(None, gather=market_gather)
        self.limit = RateLimit(CHECKS_PER_HOUR, CHECKS_PER_DAY, clock=clock)
        self.lock = threading.Lock()

    def say(self, chat, text, html=True):
        try:
            self.tg.send_to(chat, text, html)
        except Exception as e:
            if html:
                import re
                return self.say(chat, re.sub(r"<[^>]+>", "", text), html=False)
            print("telegram send failed:", e, flush=True)

    def is_lookup(self, text):
        """True when the message will trigger a slow chain lookup (/check, /watch or a bare address)."""
        parts = text.split()
        if not parts:
            return False
        if chain.is_address(parts[0]):
            return True
        cmd = parts[0].split("@")[0].lower()
        if cmd in ("/market", "/watch") and len(parts) > 1 and markets.any_ref(parts[1]) \
                and not chain.is_address(parts[1]):
            return True
        return cmd in ("/check", "/watch", "/dev") and len(parts) > 1 and chain.is_address(parts[1])

    def serve(self, chat, text):
        """Answer one message; slow lookups get an immediate 'checking' note first."""
        try:
            if self.is_lookup(text):
                self.say(chat, "🔎 Checking on-chain data… this takes 10-40 seconds.", html=False)
            self.say(chat, self.handle(chat, text))
        except Exception as e:
            print("handle failed:", type(e).__name__, e, flush=True)
            self.say(chat, "Sorry, the check failed (network). Please try again in a minute.", html=False)

    def allowed(self, chat):
        """None if the chat may run a check now, else 'hour' or 'day' (the limit it hit)."""
        return self.limit.take(chat)

    def handle(self, chat, text):
        """Returns the reply (HTML) for one message."""
        parts = text.split()
        cmd = parts[0].split("@")[0].lower() if parts else ""
        arg = parts[1] if len(parts) > 1 else ""
        if parts and chain.is_address(parts[0]):           # a bare pasted address (case matters: no .lower())
            cmd, arg = "/check", parts[0]
        if cmd in ("/start", "/help"):
            return HELP
        if cmd == "/terms":
            return TERMS
        if cmd == "/list":
            ws, ms = self.w.of(chat), self.mw.of(chat)
            if not ws and not ms:
                return "You are not watching anything. Use /watch <CA> or /watch <market link>."
            return "Watching:\n" + "\n".join(
                [f"• {escape(str(v.get('name') or '?'))} <code>{m}</code>" for m, v in ws.items()] +
                [f"• 📊 {escape(str(v.get('question') or r))}\n  /unwatch {escape(r)}" for r, v in ms.items()])
        if cmd == "/market" and not markets.any_ref(arg):
            return "Send it like this: /market <polymarket.com or kalshi.com market link>"
        if cmd == "/unwatch" and not chain.is_address(arg) and markets.any_ref(arg):
            key = self.market_key(chat, arg)
            return "Stopped watching that market." if key and self.mw.remove(chat, key) else \
                "You were not watching that market."
        if cmd == "/watch" and not chain.is_address(arg) and markets.any_ref(arg):
            return self.watch_market(chat, arg)
        if cmd in ("/check", "/watch", "/unwatch", "/dev") and not chain.is_address(arg):
            return f"Send it like this: {cmd} <token contract address>"
        if cmd == "/unwatch":
            return "Stopped watching." if self.w.remove(chat, arg) else "You were not watching that token."
        if cmd in ("/check", "/watch", "/dev", "/market"):
            hit = self.allowed(chat)
            if hit == "hour":
                return f"Limit reached ({CHECKS_PER_HOUR} checks per hour). Try again later."
            if hit == "day":
                return f"Daily limit reached ({CHECKS_PER_DAY} checks per day). Try again tomorrow."
            if cmd == "/market":
                return markets.render(self.market_gather(arg))
            if cmd == "/dev":
                return dev.render(self.dev_gather(arg))
            f = self.gather(arg)
            self.record(f)                                  # feeds the recent-rugs board (track.py)
            report = check.render(f)
            if cmd == "/check":
                return report
            if not f.get("pool"):
                return report
            name = (f.get("dex") or {}).get("name")
            with self.lock:
                ok = self.w.add(chat, arg, f["pool"], f["sol_acc"], name)
            if not ok:
                return f"You already watch {MAX_PER_CHAT} tokens. /unwatch one first."
            return report + f"\n\n👁 Watching. I will alert you if the pool loses {DROP:.0%} of its SOL within {WINDOW_MIN} min."
        return "Unknown command.\n\n" + HELP

    def market_key(self, chat, arg):
        """The stored key of a watched market that `arg` (a link or slug) names, or None."""
        tick = kalshi.parse_ref(arg)
        ev, mk = markets.parse_ref(arg)
        for key in self.mw.of(chat):
            if key in (arg, mk, ev) or (tick and key.endswith("/" + tick.lower())):
                return key
        return None

    def watch_market(self, chat, arg):
        hit = self.allowed(chat)
        if hit:
            return "Limit reached. Try again later."
        f = self.market_gather(arg)
        report = markets.render(f)
        if not f.get("question"):
            return report
        if f.get("closed"):
            return report + "\n\nThis market is closed, so there is nothing to watch."
        key = ("https://kalshi.com/markets/" + str(f["slug"]).lower()) if f.get("venue") == "kalshi" else f["slug"]
        with self.lock:
            ok = self.mw.add(chat, key, f, self.clock())
        if not ok:
            return report + f"\n\nYou already watch {market_watch.MAX_PER_CHAT} markets. /unwatch one first."
        return report + ("\n\n👁 Watching this market. I will alert you when its rules are clarified or edited, a "
                         "resolution is proposed or disputed, the Yes price moves "
                         f"{market_watch.PRICE_MOVE * 100:.0f}¢ or new wallets pile in.")

    def market_pass(self):
        with self.lock:
            alerts = self.mw.step(self.clock())
        icon = {"red": "⛔", "amber": "⚠️", "info": "ℹ️"}
        for chat, ref, question, items in alerts:
            self.say(chat, f"🚨 <b>{escape(str(question or 'Market'))}</b>\n" +
                     "\n".join(icon[lvl] + " " + escape(t) for lvl, t in items) +
                     f"\n\nFull check: /market {escape(ref)}")
        return len(alerts)

    def watch_pass(self):
        accs = self.w.accounts()
        if not accs:
            return 0
        bal = self.balances(accs)
        with self.lock:
            alerts = self.w.step(bal, self.clock())
        for chat, mint, w, text in alerts:
            self.say(chat, f"🚨 <b>{escape(str(w.get('name') or 'Token'))}</b>: {escape(text)}\nCA: <code>{mint}</code>\n"
                           "Check it now: /check " + mint)
        return len(alerts)

    def telegram_loop(self):
        slots = threading.BoundedSemaphore(WORKERS)

        def run(chat, text):
            try:
                self.serve(chat, text)
            finally:
                slots.release()
        while True:
            try:
                for chat, text in self.tg.poll():
                    slots.acquire()                     # at most WORKERS lookups at once; others wait their turn
                    threading.Thread(target=run, args=(chat, text), daemon=True).start()
            except Exception as e:
                print("telegram poll failed:", e, flush=True)
                time.sleep(5)


def main():
    tok = os.environ.get("PELLUCA_BOT_TOKEN")
    if not tok:
        sys.exit("set PELLUCA_BOT_TOKEN first (a new bot from @BotFather)")
    kalshi.INDEX.auto = True
    bot = PellucaBot(Telegram(tok), Watches(os.environ.get("PELLUCA_WATCH_FILE", "pelluca_watch.json")),
                     record=track.record,
                     mwatch=market_watch.MarketWatches(os.environ.get("PELLUCA_MARKET_WATCH_FILE",
                                                                      "pelluca_market_watch.json")))
    if "--once" in sys.argv:
        for chat, text in bot.tg.poll(timeout=1):
            bot.say(chat, bot.handle(chat, text))
        print("watch alerts:", bot.watch_pass(), "market alerts:", bot.market_pass())
        return
    threading.Thread(target=bot.telegram_loop, daemon=True).start()

    def market_loop():
        while True:
            try:
                bot.market_pass()
            except Exception:
                traceback.print_exc()
            time.sleep(market_watch.POLL_S)
    threading.Thread(target=market_loop, daemon=True).start()
    print("Pelluca bot running", flush=True)
    while True:
        try:
            bot.watch_pass()
        except Exception:
            traceback.print_exc()
        time.sleep(POLL_S)


if __name__ == "__main__":
    main()
