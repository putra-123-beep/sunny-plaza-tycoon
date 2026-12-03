# Sunny Plaza — a tiny mall tycoon

[![Make the best tycoon game](https://make.fun/badge/best-tycoon-game-20261203-0400.svg)](https://make.fun/c/best-tycoon-game-20261203-0400)
[![Rank](https://make.fun/badge/best-tycoon-game-20261203-0400/putra-123-beep/sunny-plaza-tycoon/rank.svg)](https://make.fun/c/best-tycoon-game-20261203-0400)
[![Reward](https://make.fun/badge/best-tycoon-game-20261203-0400/putra-123-beep/sunny-plaza-tycoon/reward.svg)](https://make.fun/c/best-tycoon-game-20261203-0400)

Run a small open-air shopping plaza for 10 days. One Snack Stand and
one member of staff (Rina) are already there; you build shops on the
16 plots facing the central promenade, hire staff to speed up the
tills, and try to reach **$2,500 cash by the end of Day 10**.

- **Shops:** Snack Stand $100, Coffee Cart $250, Bakery $350,
  Toy Shop $450, Bookshop $550, Arcade $650, Cinema $950 — each
  with its own price, service time, upkeep, rent and shelf stock.
  Press **U** on a shop to upgrade it to Lv 2, **T** to cycle its
  price tier (Budget / Standard / Premium), **K** to restock its
  shelf, **V** then click an empty plot to move it for $75.
- **Shoppers:** named visitors walk in, queue (3 + 1 being served),
  pay at the till with a coin burst, and leave happy — or storm off
  if the queue is full, they wait longer than 14 seconds, or the
  shelf is empty. An impatient shopper warns "TOO SLOW!" first.
- **Staff:** hire for $50 + $25/day (max 6); each one at a till
  speeds its service, but only as far as their morale allows —
  served shoppers lift morale, walk-aways wear it down.
- **Days:** a 45-second day at 1x. Each day has weather — Sunny,
  Cloudy, Rainy, Street festival, Sale day — that shifts demand
  per kind of shop, and at dawn the Day Report shows income, rent,
  upkeep, wages, restock and profit per shop, plus the month to
  date. Press **L** any time for the live ledger.
- **Controls:** mouse to build/select/inspect, **1–7** arm a shop,
  **B** menu, **L** ledger, **Space** pause, **↑/↓** speed 1x/2x/3x,
  **U** upgrade, **K** restock, **T** price tier, **V** move shop,
  **H** hire, **M** mute, **Esc** cancel, **R** restart.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files, and the
sounds are synthesized with the Web Audio API.

## Self-test

Open `http://localhost:8080/?selftest=1` — twenty-six checks run the sim
headless, including a manager that plays all ten days and wins.

## Screenshots

Staged with `node tools/shoot.mjs 8080` (see `shots.json`); played
for real with `node tools/playtest.mjs 8080`.

Built for [make.fun — Make the best tycoon game](https://make.fun/c/best-tycoon-game-20261203-0400).
