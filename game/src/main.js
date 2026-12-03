// Sunny Plaza — boot, the fixed-step loop, and the screens.
// The loop runs the sim at 60 ticks a second, drains the player's
// clicks and keys, paints the frame, and keeps a plain-text status
// line fresh for screen readers (and for the play-test to read).

import { VIEW_W, VIEW_H, TICK, DAY_LEN, FINAL_DAY, TARGET_CASH, TRENDS, EVENTS, shopDef, phaseAt } from './config.js';
import {
  createWorld, startGame, stepWorld, tryBuild, tryHire, tryUpgrade,
  continueDay, restartWorld, shopById, plotIndexAt, stateHash, shopPrice, endDay,
  tryRestock, tryCycleTier, tryRelocate, restockFee, shopPull, shopService, ledgerTotals,
} from './world.js';
import { draw } from './render.js';
import { sfx } from './audio.js';
import { bindInput } from './input.js';
import { applyShot, runManager } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot') || '';
const selftest = params.get('selftest') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const testEl = document.getElementById('selftest');

const world = createWorld(seed);
const input = bindInput(canvas);

// What the play-test and the screenshot tool read.
window.__sunny = { world, runManager, applyShot, stateHash, shopPrice, tryRestock, tryCycleTier, tryRelocate, restockFee };

if (shotName) applyShot(world, shotName);

function playEventSounds() {
  for (const ev of world.events) {
    if (ev.type === 'pay') sfx.coin();
    else if (ev.type === 'place') sfx.place();
    else if (ev.type === 'open') sfx.open();
    else if (ev.type === 'angry') sfx.angry();
    else if (ev.type === 'dawn') sfx.dawn();
  }
  world.events.length = 0;
}

function refreshStatus() {
  const w = world;
  const sel = w.selection
    ? w.selection.kind === 'shop'
      ? `selected ${shopById(w, w.selection.id)?.name || ''}`
      : `selected ${w.selection.kind}`
    : 'nothing selected';
  statusEl.textContent =
    `Sunny Plaza — Cash $${Math.round(w.cash)} · Day ${w.day}/${FINAL_DAY} · ` +
    `Goal $${TARGET_CASH} · ${w.trend.text}${w.event && w.event.short ? ` · ${w.event.short}` : ''} · speed ${w.speed}x · ` +
    `${w.shops.length} shops · ${w.crew.length} staff · served ${w.today.served} · ` +
    `screen ${w.screen}${w.paused ? ' · paused' : ''} · ${sel}`;
}

function hitMenuRow(x, y) {
  const ui = world._ui || {};
  if (!world.menuOpen || !ui.menuRows) return null;
  for (const row of ui.menuRows) {
    if (x >= row.x && x < row.x + row.w && y >= row.y && y < row.y + row.h) return row.kind;
  }
  if (ui.hireRow) {
    const r = ui.hireRow;
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return 'hire';
  }
  return null;
}

function handleClick(x, y) {
  const w = world;
  sfx.unlock();
  if (w.screen === 'title') {
    startGame(w);
    return;
  }
  if (w.screen === 'report') {
    const btn = (w._ui || {}).continueBtn;
    if (btn && x >= btn.x && x < btn.x + btn.w && y >= btn.y && y < btn.y + btn.h) {
      continueDay(w);
    }
    return;
  }
  if (w.screen === 'end' || w.screen !== 'play') return;

  const endBtn = (w._ui || {}).endDayBtn;
  if (endBtn && x >= endBtn.x && x < endBtn.x + endBtn.w && y >= endBtn.y && y < endBtn.y + endBtn.h) {
    endDay(w);
    return;
  }
  const ledgerBtn = (w._ui || {}).ledgerBtn;
  if (ledgerBtn && x >= ledgerBtn.x && x < ledgerBtn.x + ledgerBtn.w && y >= ledgerBtn.y && y < ledgerBtn.y + ledgerBtn.h) {
    w.ledgerOpen = !w.ledgerOpen;
    return;
  }
  const menuHit = hitMenuRow(x, y);
  if (menuHit) {
    if (menuHit === 'hire') tryHire(w);
    else w.armed = menuHit;
    return;
  }
  // The inspect panel's buttons: restock, tier, upgrade, move.
  const btns = (w._ui || {}).inspectBtns || [];
  for (const b of btns) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) {
      if (w.selection && w.selection.kind === 'shop') {
        if (b.id === 'restock') tryRestock(w, w.selection.id);
        else if (b.id === 'tier') tryCycleTier(w, w.selection.id);
        else if (b.id === 'upgrade') tryUpgrade(w, w.selection.id);
        else if (b.id === 'relocate') w.relocating = w.selection.id;
      }
      return;
    }
  }
  const plotIdx = plotIndexAt(w, x, y);
  if (plotIdx >= 0) {
    const plot = w.plots[plotIdx];
    if (w.relocating) {
      tryRelocate(w, w.relocating, plotIdx);
    } else if (w.armed) {
      tryBuild(w, w.armed, plotIdx);
    } else if (plot.shop) {
      w.selection = { kind: 'shop', id: plot.shop };
    } else {
      w.selection = null;
    }
    return;
  }
  // A shopper near the click gets inspected.
  let best = null;
  let bestD = 18;
  for (const v of w.visitors) {
    const d = Math.hypot(v.x - x, v.y - y);
    if (d < bestD) {
      bestD = d;
      best = v;
    }
  }
  if (best) {
    w.selection = { kind: 'visitor', id: best.id };
    return;
  }
  for (const c of w.crew) {
    if (Math.hypot(c.x - x, c.y - y) < 16) {
      w.selection = { kind: 'crew', id: c.id };
      return;
    }
  }
  w.selection = null;
}

function handleKey(action) {
  const w = world;
  if (action === 'toggle-mute') {
    sfx.setMuted(!sfx.isMuted());
    return;
  }
  if (action === 'hire') {
    if (w.screen === 'end') {
      restartWorld(w);
      sfx.win();
    } else if (w.screen === 'play') {
      tryHire(w);
    }
    return;
  }
  if (w.screen !== 'play') return;
  switch (action) {
    case 'arm-snack': w.armed = 'snack'; break;
    case 'arm-coffee': w.armed = 'coffee'; break;
    case 'arm-bakery': w.armed = 'bakery'; break;
    case 'arm-toy': w.armed = 'toy'; break;
    case 'arm-book': w.armed = 'book'; break;
    case 'arm-arcade': w.armed = 'arcade'; break;
    case 'arm-cinema': w.armed = 'cinema'; break;
    case 'toggle-menu': w.menuOpen = !w.menuOpen; break;
    case 'toggle-ledger': w.ledgerOpen = !w.ledgerOpen; break;
    case 'toggle-pause': w.paused = !w.paused; break;
    case 'speed-up': w.speed = Math.min(3, w.speed + 1); break;
    case 'speed-down': w.speed = Math.max(1, w.speed - 1); break;
    case 'upgrade':
      if (w.selection && w.selection.kind === 'shop') tryUpgrade(w, w.selection.id);
      break;
    case 'restock':
      if (w.selection && w.selection.kind === 'shop') tryRestock(w, w.selection.id);
      break;
    case 'cycle-tier':
      if (w.selection && w.selection.kind === 'shop') tryCycleTier(w, w.selection.id);
      break;
    case 'arm-relocate':
      if (w.selection && w.selection.kind === 'shop') w.relocating = w.selection.id;
      break;
    case 'cancel':
      w.armed = null;
      w.selection = null;
      w.relocating = null;
      break;
    default:
      break;
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - frame.last) / 1000 || 0);
  frame.last = now;
  frame.acc += dt;
  while (frame.acc >= TICK) {
    stepWorld(world, TICK);
    frame.acc -= TICK;
  }
  for (const click of input.drainClicks()) handleClick(click.x, click.y);
  for (const key of input.drainKeys()) handleKey(key);
  playEventSounds();
  draw(ctx, world);
  refreshStatus();
  requestAnimationFrame(frame);
}
frame.last = 0;
frame.acc = 0;

// --- self-test (?selftest=1) --------------------------------------------
// Twenty-six checks that run the sim headless and print PASS/FAIL lines
// into the page and the console. No canvas, no waiting: ten game
// days step through in a blink.

function stepFor(w, seconds) {
  const n = Math.ceil(seconds / TICK);
  for (let i = 0; i < n; i++) stepWorld(w, TICK);
}

function stepUntil(w, pred, maxSeconds = 120) {
  const n = Math.ceil(maxSeconds / TICK);
  for (let i = 0; i < n; i++) {
    if (pred(w)) return true;
    stepWorld(w, TICK);
  }
  return pred(w);
}

const TESTS = [
  ['fresh state', () => {
    const w = createWorld(1);
    return w.cash === 1000 && w.shops.length === 1 && w.shops[0].kind === 'snack'
      && w.shops[0].open && w.crew.length === 1 && w.day === 1 && w.screen === 'title';
  }],
  ['visitors pay', () => {
    const w = createWorld(1);
    startGame(w);
    stepFor(w, 25);
    return w.today.served >= 1 && w.cash === 1000 + w.today.income && w.cash > 1000;
  }],
  ['build pays and opens', () => {
    const w = createWorld(1);
    startGame(w);
    const shop = tryBuild(w, 'coffee', 1);
    if (!shop || w.cash !== 750) return false;
    stepFor(w, 5);
    return shop.open === true;
  }],
  ['upgrade raises price', () => {
    const w = createWorld(1);
    startGame(w);
    const snack = w.shops[0];
    if (shopPrice(w, snack) !== 10) return false;
    if (!tryUpgrade(w, snack.id)) return false;
    return w.cash === 940 && shopPrice(w, snack) === 15 && snack.level === 2;
  }],
  ['hire', () => {
    const w = createWorld(1);
    startGame(w);
    const m = tryHire(w);
    return !!m && w.cash === 950 && w.crew.length === 2;
  }],
  ['day report balances', () => {
    const w = createWorld(1);
    startGame(w);
    // Step to the tick that crosses dawn, remembering the books.
    let before = null;
    for (let i = 0; i < Math.ceil(60 / TICK); i++) {
      if (w.screen === 'report') break;
      if (w.clock + TICK >= DAY_LEN && w.screen === 'play') {
        before = { cash: w.cash, income: w.today.income };
      }
      stepWorld(w, TICK);
    }
    if (!before || !w.report) return false;
    const r = w.report;
    return r.cash === before.cash + (r.income - before.income) - r.upkeep - r.wages - r.rent
      && r.profit === r.income - r.upkeep - r.wages - r.rent - r.restock;
  }],
  ['trend valid', () => {
    const w = createWorld(7);
    const ok = (t) => TRENDS.some((tr) => tr.id === t.id);
    if (!ok(w.trend)) return false;
    startGame(w);
    stepUntil(w, (o) => o.screen === 'report');
    return ok(w.trend);
  }],
  ['impatient visitor leaves angry', () => {
    const w = createWorld(1);
    startGame(w);
    const shop = w.shops[0];
    shop.serving = 999999;
    shop.serveLeft = 100;
    const v = {
      id: 999, name: 'Test', x: 100, y: 200, shopId: shop.id,
      mode: 'queue', waitT: 99, arrivedAt: 0, pay: 10, happy: null,
    };
    w.visitors.push(v);
    stepFor(w, 0.5);
    return w.today.walked >= 1 && v.mode === 'exit' && v.happy === false;
  }],
  ['determinism', () => {
    const a = createWorld(5);
    const b = createWorld(5);
    startGame(a);
    startGame(b);
    stepFor(a, 30);
    stepFor(b, 30);
    return stateHash(a) === stateHash(b);
  }],
  ['manager wins', () => {
    const r = runManager(1);
    return r.won === true && r.cash >= TARGET_CASH;
  }],
  ['bankruptcy', () => {
    const w = createWorld(1);
    startGame(w);
    w.cash = 5;
    w.spawnIn = 1e9; // no shoppers, no income: the dawn books kill it
    stepUntil(w, (o) => o.screen === 'end', 60);
    return !!w.result && w.result.won === false && w.result.why === 'bankrupt';
  }],
  ['no NaN', () => {
    const w = createWorld(3);
    startGame(w);
    stepFor(w, 95);
    const nums = [w.cash, w.clock, ...w.visitors.flatMap((v) => [v.x, v.y]), ...w.crew.flatMap((c) => [c.x, c.y])];
    return nums.every((n) => Number.isFinite(n));
  }],
  ['combo bonus raises price', () => {
    const w = createWorld(1);
    startGame(w);
    const coffee = tryBuild(w, 'coffee', 1);
    const toy = tryBuild(w, 'toy', 2);
    if (!coffee || !toy) return false;
    stepFor(w, 5);
    // Neighbours on the same row: the toy's $30 base is worth ≥$33.
    return coffee.open && toy.open && shopPrice(w, toy) >= 33;
  }],
  ['event bonus pays extra', () => {
    const w = createWorld(1);
    startGame(w);
    w.event = EVENTS.find((e) => e.id === 'toy-craze');
    const toy = tryBuild(w, 'toy', 8); // far corner, no combo neighbour
    if (!toy) return false;
    stepFor(w, 5);
    return shopPrice(w, toy) === 38;
  }],
  ['reputation moves with service', () => {
    const w = createWorld(1);
    startGame(w);
    const shop = w.shops[0];
    shop.serving = 999999;
    shop.serveLeft = 100;
    const v = {
      id: 999, name: 'Test', x: 100, y: 200, shopId: shop.id,
      mode: 'queue', waitT: 99, arrivedAt: 0, pay: 10, happy: null,
    };
    w.visitors.push(v);
    stepFor(w, 0.5);
    if (!(w.today.walked >= 1 && shop.rep < 3)) return false;
    // And a served shopper lifts it back up.
    shop.serving = null;
    shop.serveLeft = 0;
    stepUntil(w, (o) => o.today.served >= 1, 60);
    return shop.rep > 2.8;
  }],
  ['phases shift the crowd', () => {
    return phaseAt(0).id === 'morning' && phaseAt(25).mult === 1.3
      && phaseAt(40).mult === 0.6 && phaseAt(40).mult < phaseAt(25).mult;
  }],
  ['upgrade to level 3', () => {
    const w = createWorld(1);
    startGame(w);
    w.event = EVENTS[0]; // no event: the price must be exactly level math
    const snack = w.shops[0];
    if (!tryUpgrade(w, snack.id) || !tryUpgrade(w, snack.id)) return false;
    if (snack.level !== 3 || shopPrice(w, snack) !== 20) return false;
    return tryUpgrade(w, snack.id) === false; // max level, no fourth
  }],
  ['end day skips to dawn', () => {
    const w = createWorld(1);
    startGame(w);
    if (!endDay(w)) return false;
    stepFor(w, 0.5);
    return w.screen === 'report' && !!w.report;
  }],
  ['stock depletes and blocks sales', () => {
    const w = createWorld(1);
    startGame(w);
    const shop = w.shops[0];
    shop.stock = 0;
    stepFor(w, 20);
    return shop.income === 0 && w.today.walked >= 1 && w.today.served === 0;
  }],
  ['restock costs and refills', () => {
    const w = createWorld(1);
    startGame(w);
    const shop = w.shops[0];
    shop.stock = 2;
    if (restockFee(shop) !== 112) return false;
    if (!tryRestock(w, shop.id)) return false;
    return shop.stock === 30 && w.cash === 1000 - 112 && w.today.restock === 112;
  }],
  ['tier changes price and pull', () => {
    const w = createWorld(1);
    startGame(w);
    const shop = w.shops[0];
    if (shopPrice(w, shop) !== 10) return false;
    if (tryCycleTier(w, shop.id) !== 'premium') return false;
    if (shopPrice(w, shop) !== 14) return false;
    const premiumPull = shopPull(w, shop);
    if (tryCycleTier(w, shop.id) !== 'budget') return false;
    return shopPrice(w, shop) === 8 && shopPull(w, shop) > premiumPull;
  }],
  ['morale slows a tired till', () => {
    const w = createWorld(1);
    startGame(w);
    const shop = w.shops[0];
    const fresh = (() => { w.crew[0].morale = 100; return shopService(w, shop); })();
    const mid = (() => { w.crew[0].morale = 80; return shopService(w, shop); })();
    const tired = (() => { w.crew[0].morale = 40; return shopService(w, shop); })();
    return fresh < mid && mid < tired;
  }],
  ['relocate moves shop for a fee', () => {
    const w = createWorld(1);
    startGame(w);
    const shop = w.shops[0];
    if (!tryRelocate(w, shop.id, 5)) return false;
    return w.cash === 925 && shop.plot === 5 && shop.row === 0
      && w.plots[0].shop === null && w.plots[5].shop === shop.id;
  }],
  ['report has rent, restock and month lines', () => {
    const w = createWorld(1);
    startGame(w);
    stepUntil(w, (o) => o.screen === 'report', 60);
    const r = w.report;
    return !!r && r.rent > 0 && typeof r.restock === 'number' && !!r.month
      && r.month.income === r.income
      && r.profit === r.income - r.upkeep - r.wages - r.rent - r.restock
      && Array.isArray(r.perShop) && r.perShop.length >= 1;
  }],
  ['weather shifts demand', () => {
    const w = createWorld(1);
    startGame(w);
    const shop = w.shops[0];
    w.trend = TRENDS.find((t) => t.id === 'sunny');
    const sunnyPull = shopPull(w, shop);
    w.trend = TRENDS.find((t) => t.id === 'rainy');
    const rainyPull = shopPull(w, shop);
    return Math.abs(sunnyPull - 1.25) < 0.01 && Math.abs(rainyPull - 0.8) < 0.01 && sunnyPull > rainyPull;
  }],
  ['ledger totals balance', () => {
    const w = createWorld(1);
    startGame(w);
    stepFor(w, 30);
    const t = ledgerTotals(w);
    const sumShopIncome = t.perShop.reduce((s, o) => s + o.income, 0);
    return t.income === w.today.income && sumShopIncome === w.today.income
      && t.net === t.income - t.restock && t.dawnCosts === t.rent + t.upkeep + t.wages;
  }],
];

function runSelfTest() {
  const lines = [];
  let pass = 0;
  for (const [name, fn] of TESTS) {
    let ok = false;
    let note = '';
    try {
      ok = fn() === true;
    } catch (err) {
      note = ` (${err.message})`;
    }
    if (ok) pass++;
    lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}${note}`);
  }
  const mgr = runManager(1);
  lines.push(`manager: ${mgr.won ? 'WINS' : 'loses'} with $${mgr.cash} (goal $${TARGET_CASH})`);
  lines.push(`SELFTEST ${pass}/${TESTS.length}`);
  const out = lines.join('\n');
  console.log(out);
  if (testEl) testEl.textContent = out;
  document.title = `SELFTEST ${pass}/${TESTS.length}`;
  return { pass, total: TESTS.length, manager: mgr };
}

if (selftest) {
  runSelfTest();
} else {
  requestAnimationFrame(frame);
}
