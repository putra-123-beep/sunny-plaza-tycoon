// Sunny Plaza — the rules. No drawing here, no sound, no DOM:
// a world is plain data, and every rule is a function on it, so the
// self-test can run ten days in a blink without a canvas.

import {
  VIEW_W, VIEW_H, TICK, DAY_LEN, FINAL_DAY, OPENING_CASH, TARGET_CASH,
  HIRE_FEE, DAILY_WAGE, STAFF_CAP, QUEUE_CAP, LOSE_PATIENCE_AFTER,
  STROLL_SPEED, CONSTRUCT_SECONDS, PLOT_W, PLOT_H, PLOT_GAP, PLOT_X0,
  PLOT_Y0, PLOT_COLS, PLOT_ROWS, WALK_Y, WALK_BOT, GARDEN_TOP,
  TRENDS, SHOPS, PHASES, EVENTS, COMBO_BONUS, MAX_LEVEL,
  REP_START, REP_SERVED, REP_WALKED, REP_PULL_PER_STAR,
  UPGRADE_FEE_MULT, UPGRADE_PRICE_MULT,
  UPGRADE_SPEED_MULT, UPGRADE_PULL_BONUS, STAFF_SPEEDUP,
  PULL_PER_POINT, ARRIVAL_GAP, FOLK_NAMES, CREW_NAMES,
  shopDef, phaseAt,
} from './config.js';
import { makeDice, pickWeighted, hashSnapshot } from './random.js';

// --- geometry -----------------------------------------------------------

// Row 0 sits above the walkway, row 1 below it; the garden strip
// runs along the bottom of the canvas.
export function plotRect(col, row) {
  const x = PLOT_X0 + col * (PLOT_W + PLOT_GAP);
  const y = row === 0 ? PLOT_Y0 : WALK_BOT + PLOT_GAP;
  return { x, y, w: PLOT_W, h: PLOT_H };
}

export function plotIndexAt(w, x, y) {
  for (let i = 0; i < w.plots.length; i++) {
    const p = w.plots[i];
    if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return i;
  }
  return -1;
}

// Where a shop's door meets the walkway: top-row doors open down,
// bottom-row doors open up.
export function doorOf(w, shop) {
  const p = w.plots[shop.plot];
  const cx = p.x + p.w / 2;
  return shop.row === 0 ? { x: cx, y: p.y + p.h } : { x: cx, y: p.y };
}

// Where a shopper stands while the till rings them up.
export function counterOf(w, shop) {
  const d = doorOf(w, shop);
  return shop.row === 0 ? { x: d.x, y: d.y - 10 } : { x: d.x, y: d.y + 10 };
}

// Where the n-th shopper in a queue waits, counting from the door.
export function queueSpotOf(w, shop, n) {
  const d = doorOf(w, shop);
  const step = 22;
  return shop.row === 0
    ? { x: d.x, y: d.y + 14 + n * step }
    : { x: d.x, y: d.y - 14 - n * step };
}

// --- world --------------------------------------------------------------

export function createWorld(seed = 1) {
  const dice = makeDice(seed);
  const plots = [];
  for (let row = 0; row < PLOT_ROWS; row++) {
    for (let col = 0; col < PLOT_COLS; col++) {
      const r = plotRect(col, row);
      plots.push({ col, row, x: r.x, y: r.y, w: r.w, h: r.h, shop: null });
    }
  }
  const w = {
    seed,
    dice,
    cash: OPENING_CASH,
    day: 1,
    clock: 0,
    speed: 1,
    paused: false,
    screen: 'title',
    trend: TRENDS[Math.floor(dice() * TRENDS.length)],
    event: pickEvent(dice),
    plots,
    shops: [],
    visitors: [],
    crew: [],
    spawnIn: 2.5,
    nextId: 1,
    today: freshDayStats(),
    prevSat: 1,
    report: null,
    result: null,
    armed: null,
    menuOpen: true,
    selection: null,
    coins: [],
    events: [],
    over: false,
  };
  // Day one starts with a Snack Stand and Rina already on the till.
  const snack = addShop(w, 'snack', 0, true);
  snack.open = true;
  snack.buildLeft = 0;
  addCrew(w, 'Rina', snack.id, true);
  return w;
}

function freshDayStats() {
  return { income: 0, served: 0, walked: 0, happy: 0 };
}

// ~45% of days have no event; the rest split across the five events.
function pickEvent(dice) {
  if (dice() < 0.45) return EVENTS[0];
  return EVENTS[1 + Math.floor(dice() * (EVENTS.length - 1))];
}

export function phaseOf(w) {
  return phaseAt(w.clock);
}

// Two open shops side by side on the same row feed each other.
export function hasCombo(w, shop) {
  const idx = shop.plot;
  const col = idx % PLOT_COLS;
  for (const nb of [idx - 1, idx + 1]) {
    if (nb < 0 || nb >= w.plots.length) continue;
    if (Math.floor(nb / PLOT_COLS) !== Math.floor(idx / PLOT_COLS)) continue;
    if (col === 0 && nb === idx - 1) continue;
    if (col === PLOT_COLS - 1 && nb === idx + 1) continue;
    const other = w.plots[nb].shop ? shopById(w, w.plots[nb].shop) : null;
    if (other && other.open) return true;
  }
  return false;
}

// How strongly one open shop pulls shoppers in: its kind, its level,
// and its reputation (4+ stars pull extra, under 3 they drift away).
export function shopPull(w, shop) {
  const def = shopDef(shop.kind);
  return def.pull + (shop.level - 1) * UPGRADE_PULL_BONUS
    + (shop.rep - REP_START) * REP_PULL_PER_STAR;
}

function addShop(w, kind, plotIdx, free) {
  const def = shopDef(kind);
  const plot = w.plots[plotIdx];
  const shop = {
    id: w.nextId++,
    kind,
    name: def.name,
    plot: plotIdx,
    row: plot.row,
    level: 1,
    rep: REP_START,
    buildLeft: free ? 0 : CONSTRUCT_SECONDS,
    open: !!free,
    serving: null,
    serveLeft: 0,
    served: 0,
    income: 0,
  };
  plot.shop = shop.id;
  w.shops.push(shop);
  return shop;
}

function addCrew(w, name, shopId, placed) {
  const member = {
    id: w.nextId++,
    name,
    x: placed ? counterOf(w, shopById(w, shopId)).x + 20 : -16,
    y: placed ? counterOf(w, shopById(w, shopId)).y : WALK_Y,
    shopId,
    arrived: !!placed,
  };
  w.crew.push(member);
  return member;
}

export function shopById(w, id) {
  return w.shops.find((s) => s.id === id) || null;
}

export function openShops(w) {
  return w.shops.filter((s) => s.open);
}

export function totalPull(w) {
  let pull = 0;
  for (const s of openShops(w)) pull += shopPull(w, s);
  return pull;
}

export function shopPrice(w, shop) {
  const base = shopDef(shop.kind).price;
  let price = Math.round(base * UPGRADE_PRICE_MULT[shop.level - 1]);
  if (w.event && w.event.kind === shop.kind) price += w.event.bonus;
  if (hasCombo(w, shop)) price = Math.round(price * (1 + COMBO_BONUS));
  return price;
}

export function shopService(w, shop) {
  const base = shopDef(shop.kind).service;
  const level = UPGRADE_SPEED_MULT[shop.level - 1];
  const hands = w.crew.filter((c) => c.shopId === shop.id && c.arrived).length;
  return (base * level) / (1 + STAFF_SPEEDUP * hands);
}

export function upgradeFee(shop) {
  return Math.round(shopDef(shop.kind).cost * UPGRADE_FEE_MULT);
}

// --- player actions -----------------------------------------------------

export function startGame(w) {
  if (w.screen !== 'title') return false;
  w.screen = 'play';
  w.events.push({ type: 'start' });
  return true;
}

export function tryBuild(w, kind, plotIdx) {
  if (w.screen !== 'play' || w.paused) return null;
  const def = shopDef(kind);
  if (!def) return null;
  const plot = w.plots[plotIdx];
  if (!plot || plot.shop !== null) return null;
  if (w.cash < def.cost) return null;
  w.cash -= def.cost;
  const shop = addShop(w, kind, plotIdx, false);
  w.armed = null;
  w.events.push({ type: 'place', shopId: shop.id });
  return shop;
}

export function tryUpgrade(w, shopId) {
  if (w.screen !== 'play' || w.paused) return false;
  const shop = shopById(w, shopId);
  if (!shop || !shop.open || shop.level >= MAX_LEVEL) return false;
  const fee = upgradeFee(shop);
  if (w.cash < fee) return false;
  w.cash -= fee;
  shop.level += 1;
  w.events.push({ type: 'upgrade', shopId });
  return true;
}

export function tryHire(w) {
  if (w.screen !== 'play' || w.paused) return null;
  if (w.cash < HIRE_FEE || w.crew.length >= STAFF_CAP) return null;
  w.cash -= HIRE_FEE;
  const name = CREW_NAMES[w.crew.length] || FOLK_NAMES[(w.crew.length * 7) % FOLK_NAMES.length];
  const member = addCrew(w, name, busiestShop(w).id, false);
  w.events.push({ type: 'hire', crewId: member.id });
  return member;
}

export function busiestShop(w) {
  const open = openShops(w);
  if (open.length === 0) return w.shops[0];
  let best = open[0];
  let bestN = -1;
  for (const s of open) {
    const n = queueOf(w, s.id).length + (s.serving ? 1 : 0);
    if (n > bestN) {
      bestN = n;
      best = s;
    }
  }
  return best;
}

export function queueOf(w, shopId) {
  return w.visitors
    .filter((v) => v.shopId === shopId && v.mode === 'queue')
    .sort((a, b) => a.arrivedAt - b.arrivedAt);
}

export function continueDay(w) {
  if (w.screen !== 'report') return false;
  w.screen = 'play';
  w.report = null;
  return true;
}

export function restartWorld(w) {
  const fresh = createWorld(w.seed);
  for (const key of Object.keys(fresh)) w[key] = fresh[key];
  w.screen = 'play';
}

// --- visitors -----------------------------------------------------------

function arrivalGap(w) {
  const pull = totalPull(w);
  const sat = 1.25 - 0.5 * w.prevSat;
  const phase = phaseOf(w).mult;
  const event = w.event ? w.event.mult : 1;
  return (ARRIVAL_GAP / (1 + PULL_PER_POINT * pull) / w.trend.mult / phase / event) * sat;
}

export function spawnVisitor(w) {
  const open = openShops(w);
  if (open.length === 0) return null;
  const shop = pickWeighted(w.dice, open, (s) => shopPull(w, s));
  const name = FOLK_NAMES[Math.floor(w.dice() * FOLK_NAMES.length)];
  const v = {
    id: w.nextId++,
    name,
    x: -16,
    y: WALK_Y,
    shopId: shop.id,
    mode: 'walk',
    waitT: 0,
    arrivedAt: w.clock + w.day * 1000 + w.nextId,
    pay: shopPrice(w, shop),
    happy: null,
  };
  w.visitors.push(v);
  return v;
}

function stepToward(v, tx, ty, dt) {
  const dx = tx - v.x;
  const dy = ty - v.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.5) {
    v.x = tx;
    v.y = ty;
    return true;
  }
  const step = Math.min(dist, STROLL_SPEED * dt);
  v.x += (dx / dist) * step;
  v.y += (dy / dist) * step;
  return step >= dist - 0.01;
}

function sendHome(w, v, happy) {
  v.mode = 'exit';
  v.happy = happy;
  v.waitT = 0;
  if (happy === false) {
    const shop = shopById(w, v.shopId);
    if (shop) shop.rep = Math.max(0, shop.rep - REP_WALKED);
  }
}

// Skip to dawn: the player calls time on the day.
export function endDay(w) {
  if (w.screen !== 'play' || w.paused) return false;
  w.clock = DAY_LEN;
  return true;
}

// --- the tick -----------------------------------------------------------

export function stepWorld(w, dt) {
  if (w.screen !== 'play' || w.paused || w.over) return;
  const gdt = dt * w.speed;
  w.clock += gdt;

  // Construction finishes.
  for (const shop of w.shops) {
    if (!shop.open && shop.buildLeft > 0) {
      shop.buildLeft -= gdt;
      if (shop.buildLeft <= 0) {
        shop.open = true;
        shop.buildLeft = 0;
        w.events.push({ type: 'open', shopId: shop.id });
      }
    }
  }

  // New shoppers wander in off the street.
  w.spawnIn -= gdt;
  if (w.spawnIn <= 0) {
    spawnVisitor(w);
    w.spawnIn = arrivalGap(w);
  }

  // Staff drift toward the shop that needs them most.
  for (const member of w.crew) {
    const target = busiestShop(w);
    if (target && member.shopId !== target.id) member.shopId = target.id;
    const shop = shopById(w, member.shopId);
    if (!shop) continue;
    const spot = counterOf(w, shop);
    const tx = spot.x + 20;
    const ty = spot.y;
    if (Math.hypot(tx - member.x, ty - member.y) > 4) {
      member.arrived = stepToward(member, tx, ty, gdt);
    } else {
      member.arrived = true;
    }
  }

  // Shoppers: walk in, queue, get served, leave.
  for (const v of [...w.visitors]) {
    if (v.mode === 'walk') {
      const shop = shopById(w, v.shopId);
      if (!shop || !shop.open) {
        sendHome(w, v, false);
        continue;
      }
      const queue = queueOf(w, shop.id);
      const spot = queueSpotOf(w, shop, queue.length);
      if (stepToward(v, spot.x, spot.y, gdt)) {
        if (queue.length >= QUEUE_CAP) {
          // No room: they turn around on the spot, annoyed.
          w.today.walked++;
          sendHome(w, v, false);
          w.events.push({ type: 'angry', visitorId: v.id });
        } else {
          v.mode = 'queue';
          v.waitT = 0;
        }
      }
    } else if (v.mode === 'queue') {
      v.waitT += gdt;
      if (v.waitT > LOSE_PATIENCE_AFTER) {
        w.today.walked++;
        sendHome(w, v, false);
        w.events.push({ type: 'angry', visitorId: v.id });
      }
    } else if (v.mode === 'exit') {
      if (stepToward(v, -24, WALK_Y, gdt)) {
        w.visitors = w.visitors.filter((o) => o.id !== v.id);
      }
    }
  }

  // Tills: take the next shopper in line, ring them up, take the money.
  for (const shop of openShops(w)) {
    if (shop.serving) {
      const v = w.visitors.find((o) => o.id === shop.serving);
      shop.serveLeft -= gdt;
      if (!v || shop.serveLeft <= 0) {
        if (v) {
          const amount = shopPrice(w, shop);
          w.cash += amount;
          w.today.income += amount;
          w.today.served++;
          w.today.happy++;
          shop.served++;
          shop.income += amount;
          shop.rep = Math.min(5, shop.rep + REP_SERVED);
          const spot = counterOf(w, shop);
          w.coins.push({ x: spot.x, y: spot.y - 14, amount, t: 0.9 });
          sendHome(w, v, true);
          w.events.push({ type: 'pay', visitorId: v.id, amount });
        }
        shop.serving = null;
        shop.serveLeft = 0;
      }
    }
    if (!shop.serving) {
      const queue = queueOf(w, shop.id);
      if (queue.length > 0) {
        const next = queue[0];
        next.mode = 'serve';
        const spot = counterOf(w, shop);
        next.x = spot.x;
        next.y = spot.y;
        shop.serving = next.id;
        shop.serveLeft = shopService(w, shop);
      }
    }
  }

  // Coin bursts fade.
  for (const c of w.coins) c.t -= gdt;
  w.coins = w.coins.filter((c) => c.t > 0);

  if (w.clock >= DAY_LEN) dawn(w);
}

function dawn(w) {
  const upkeep = openShops(w).reduce((sum, s) => sum + shopDef(s.kind).upkeep, 0);
  const wages = DAILY_WAGE * w.crew.length;
  const profit = w.today.income - upkeep - wages;
  w.cash -= upkeep + wages;
  const total = w.today.served + w.today.walked;
  const sat = total > 0 ? w.today.served / total : 1;
  w.prevSat = sat;
  const top = [...openShops(w)].sort((a, b) => b.income - a.income)[0] || null;
  const avgRep = openShops(w).length > 0
    ? openShops(w).reduce((sum, s) => sum + s.rep, 0) / openShops(w).length
    : REP_START;
  w.report = {
    day: w.day,
    income: w.today.income,
    upkeep,
    wages,
    profit,
    served: w.today.served,
    walked: w.today.walked,
    happy: w.today.happy,
    sat,
    cash: w.cash,
    eventText: w.event ? w.event.text : '',
    topShop: top ? { name: top.name, income: top.income } : null,
    avgRep: Math.round(avgRep * 10) / 10,
  };
  w.events.push({ type: 'dawn', day: w.day });
  if (w.cash < 0) {
    w.result = { won: false, cash: w.cash, why: 'bankrupt' };
    w.screen = 'end';
    w.over = true;
    return;
  }
  if (w.day >= FINAL_DAY) {
    const won = w.cash >= TARGET_CASH;
    w.result = { won, cash: w.cash, why: won ? 'goal' : 'short' };
    w.screen = 'end';
    w.over = true;
    return;
  }
  w.day++;
  w.clock = 0;
  w.trend = TRENDS[Math.floor(w.dice() * TRENDS.length)];
  w.event = pickEvent(w.dice);
  w.today = freshDayStats();
  w.spawnIn = 1.5;
  w.screen = 'report';
}

// --- snapshots ----------------------------------------------------------

export function snapshotWorld(w) {
  const snap = {
    cash: Math.round(w.cash * 100) / 100,
    day: w.day,
    clock: Math.round(w.clock * 1000) / 1000,
    screen: w.screen,
    trend: w.trend.id,
    shops: w.shops.map((s) => ({
      kind: s.kind,
      plot: s.plot,
      level: s.level,
      rep: Math.round(s.rep * 100) / 100,
      open: s.open,
      served: s.served,
      income: s.income,
    })),
    event: w.event ? w.event.id : 'none',
    phase: phaseOf(w).id,
    visitors: w.visitors.map((v) => ({
      name: v.name,
      x: Math.round(v.x * 10) / 10,
      y: Math.round(v.y * 10) / 10,
      mode: v.mode,
      shop: v.shopId,
    })),
    crew: w.crew.map((c) => ({
      name: c.name,
      x: Math.round(c.x),
      y: Math.round(c.y),
      shop: c.shopId,
    })),
    today: w.today,
  };
  return JSON.stringify(snap);
}

export function stateHash(w) {
  return hashSnapshot(snapshotWorld(w));
}

export { TICK, VIEW_W, VIEW_H };
