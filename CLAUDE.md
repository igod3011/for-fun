# CLAUDE.md

This repo's active project is `memebot/`: a Solana memecoin research pipeline and a 24/7 PAPER-trading bot
controlled over Telegram. Read `memebot/PROJECT.md` first (architecture, data schema, how to evaluate, go/no-go
gates for real money); numbers and history are in `memebot/RESULTS.md`. The strategy research track (Research
Engine: every hypothesis tried and its verdict) is in `memebot/research/SCOREBOARD.md` and `PHASE1_AUDIT.md`;
`python -m memebot.research.run` re-scores every registered hypothesis (`research/hypotheses.py`) against one set of
gates (`research/score.py`) and rewrites `research/RANKING.md`. New ideas go in as a registered hypothesis with its
kill criterion and the number of variants tried, never as an ad-hoc script. The engine never trades.

## Hard rules
- **Paper only.** Do not add real order execution, wallet handling or private-key code unless the user explicitly asks
  AND the gates in `memebot/PROJECT.md` section 7 are met. Never ask the user to paste keys/tokens into chat; secrets
  live only in environment variables (`HELIUS_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`).
- **Stdlib only** for `memebot/` runtime code (bot, collector, store, rpc, helius, report, healthcheck, quote_check):
  it must run on the user's Windows machine and a Linux VPS with no `pip install`. `ml/train_rug_model.py` is the
  exception.
- **Returns are what the pool would really pay** (`bot/amm.py` on real reserves), never the last trade price.
  pump.fun-migrated pools price on `(real SOL + virtual SOL) x tokens`; the virtual reserve is PER POOL (read
  on-chain: `helius_reg.virt_sol`, `Position.virt_sol`), `PUMP_VIRTUAL_SOL` is only a fallback. Swap fee is 1.2%
  (measured with `quote_check`); re-measure before trusting any new number.
- **No look-ahead.** Only use information available at decision time. Past mistakes: filtering on collection-time
  liquidity (fake +250%), "top pools" lists, first candle = pool-init price, stop losses filled at the stop level
  inside a candle (fake +3%).
- **Evaluate walk-forward with confidence intervals** (`ml/entry_timing.py --grid --bot-filter`, `ml/rc_rules.py`).
  A rule is kept only if it beats its absence on the SAME data, in both time halves. Report uncertainty honestly.
- **Helius credits are scarce** (free plan, 1M/month; DAS = 10 credits per 1000 accounts). Everything that the free
  public RPC can answer goes there (`rpc.py`); DAS only for canonical pump.fun pools.
- **Data files are append-only** (`store.py`): never rewrite `cohort.jsonl` in place; the collector is running.
- Untrusted downloads (pickles, archives) are never loaded directly; see `ml/melt_data.py`.

## Workflow
- Tests: `python -m unittest discover -s memebot/tests -t .` (all must pass). Commit only when green.
- The collector runs each pass as a fresh subprocess: edits to `collect.py`, `store.py`, `rpc.py`, `helius.py`,
  `bot/intel.py` are LIVE within 2 minutes. The daemon itself and the bot only change when the user restarts them
  (`memebot\restart_collector.bat`, `memebot\start_bot.bat`) in a window that has the env vars.
- The folder is a git checkout of `igod3011/for-fun`, branch `claude/mql5-market-product-5p7wht`. The user's
  Command Prompt has no `git`; data files are gitignored.
- User-facing messages and docs are in Vietnamese; code, comments and commit messages in English. The user works
  mainly on the Windows PC (Command Prompt: `python`, `set VAR=...`; folder
  `C:\Users\PC1433\memebot\for-fun-claude-mql5-market-product-5p7wht`, holds the cohort data) and sometimes on a
  MacBook (Terminal: `python3`, `export VAR=...`). Ask which machine when it matters. Give one copyable
  command at a time, with how to check it worked. Full status + paste-ready prompt: `memebot/PROMPT_CLAUDE_CODE.md`.
- Weekly evaluation: the `weekly-eval` skill.

## Key entry points
`collector_daemon.py` → `collect.py` → `store.py` (`cohort.jsonl`, `cohort.fills.jsonl`, `cohort.snaps.jsonl`) · `report.py` ·
`healthcheck.py` · `quote_check.py` · `ml/entry_timing.py` · `ml/rc_rules.py` · `ml/select_model.py` ·
`ml/wallet_scores.py` · `bot/runner.py` (uses `strategy.py`, `paper.py`, `intel.py`, `telegram.py`, `config.py`).
Pelluca (public, read-only product bot, English): `pelluca/bot.py` (/check, /watch; env `PELLUCA_BOT_TOKEN`) ·
`pelluca/check.py` · `pelluca/chain.py` (PumpSwap layout, getProgramAccounts by mint/creator) · `pelluca/watch.py` ·
`pelluca/drain_eval.py` · `pelluca/dev.py` (/dev: creator wallet, pump.fun launches via bonding-curve PDA, drained graduations) · `pelluca/markets.py` (Pelluca Markets /market + /markets page: Polymarket gamma/clob/data-api, clarifications, keyword rules screen) · `pelluca/kalshi.py` (Kalshi market check + cross-venue match) · `pelluca/market_watch.py` (/watch for markets: clarification/rule edits, UMA, price, new wallets) · `pelluca/track.py` (recent-rugs board: checks append to `pelluca_seen.jsonl`, the web process tracks pools) · `pelluca/studio.py` (Meme Studio: names/tickers/story/character specs from word lists, no paid API; drawn in `web/studio.js`) · `pelluca/launch.py` (pelluca.com/launch: pump.fun token creation, non-custodial: mint keypair made in the browser, PumpPortal Local Transaction API builds the unsigned tx, user's wallet signs; metadata on Pinata if `PINATA_JWT` else served at /m/; ToS §7) · `pelluca/web.py` (pelluca.com: static `pelluca/web/` + `/api/check`, limits in `pelluca/limits.py`) · deploy in `pelluca/deploy/`. Paid product data: chain + DexScreener only (no RugCheck,
no GeckoTerminal keyless: their terms do not cover it).

## Project tracking (Notion)
The user follows progress in Notion page "Pelluca: Quản lý dự án"
(https://app.notion.com/p/41b5b058739681c687ced7b24c9279da). After every completed task or meaningful update,
update Notion in the same turn (Vietnamese text):
- Tasks `collection://41b5b058-7396-8117-8cd7-000b8bbbb6d1`: set "Trạng thái" (Chưa làm/Đang làm/Bị chặn/Xong) and
  "Hoàn thành ngày"; add new tasks with Giai đoạn, Mảng, Tuần, Hạn.
- Nhật ký cập nhật `collection://41b5b058-7396-813f-9926-000b2b106e52`: one row per update (Ngày, Loại, Tóm tắt,
  Việc liên quan, Link).
- KPI `collection://41b5b058-7396-81fc-b942-000bafce522b`: refresh "Hiện tại", "Đạt", "Đo lần cuối" after measurements.
- Chi phí `collection://41b5b058-7396-817c-a600-000b0d1181dc`: record actual spend.
