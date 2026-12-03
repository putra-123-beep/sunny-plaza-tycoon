// Sunny Plaza — staged scenes for the screenshots, and the
// manager: a simple auto-player the self-test uses to prove the
// plaza can actually reach its goal.

import {
  TICK, DAY_LEN, FINAL_DAY, TARGET_CASH, FOLK_NAMES, WALK_Y,
} from './config.js';
import {
  createWorld, startGame, stepWorld, tryBuild, tryHire, tryUpgrade,
  shopById, openShops, queueSpotOf, counterOf, shopPrice, continueDay,
} from './world.js';

// Open a shop on a plot right now, skipping the build timer:
// a staged scene is a photograph, not a playthrough.
function placeOpen(w, kind, plotIdx) {
  const shop = tryBuild(w, kind, plotIdx);
  if (shop) {
    shop.open = true;
    shop.buildLeft = 0;
  }
  return shop;
}

function placeUpgraded(w, kind, plotIdx, level) {
  const shop = placeOpen(w, kind, plotIdx);
  if (shop) {
    shop.level = level;
    shop.rep = 3 + (level - 1) * 0.6;
    shop.served = 14 + level * 6;
    shop.income = shop.served * 20;
  }
  return shop;
}

// A few shoppers strolling the promenade, headed for named shops.
function addWalker(w, name, x, shopId) {
  w.visitors.push({
    id: w.nextId++,
    name,
    x,
    y: WALK_Y + ((w.nextId * 13) % 24) - 12,
    shopId,
    mode: 'walk',
    waitT: 0,
    arrivedAt: w.nextId,
    pay: shopId ? shopPrice(w, shopById(w, shopId)) : 10,
    happy: null,
  });
}

// The title screen's backdrop: a plaza already thriving on Day 4
// in the evening rush — shops open, shoppers everywhere, tills ringing.
function stageTitle(w) {
  startGame(w);
  w.day = 4;
  w.clock = 24;
  w.cash = 5000;
  w.today.served = 18;
  w.today.happy = 16;
  w.today.walked = 2;
  w.today.income = 540;
  w.event = { id: 'rush', text: 'Weekend Rush! +25% visitors', short: 'Weekend Rush!', mult: 1.25, kind: null, bonus: 0 };
  w.trend = { id: 'festival', text: 'Street festival', mult: 1.5, mark: '🎉' };
  placeUpgraded(w, 'toy', 2, 2);
  placeOpen(w, 'coffee', 1);
  placeOpen(w, 'arcade', 3);
  placeOpen(w, 'cinema', 9);
  placeOpen(w, 'snack', 10);
  const toy = w.shops.find((s) => s.kind === 'toy');
  const cinema = w.shops.find((s) => s.kind === 'cinema');
  w.cash = 1480;
  w.menuOpen = false;
  addWalker(w, 'Budi', 220, toy.id);
  addWalker(w, 'Sari', 350, cinema.id);
  addWalker(w, 'Dewi', 480, toy.id);
  addWalker(w, 'Agus', 610, cinema.id);
  addWalker(w, 'Maya', 740, toy.id);
  addWalker(w, 'Putri', 860, cinema.id);
  addWalker(w, 'Dedi', 120, toy.id);
  addWalker(w, 'Nia', 940, cinema.id);
  // A queue at the cinema, one shopper at the toy till.
  ['Lestari', 'Fajar'].forEach((name, i) => {
    const spot = queueSpotOf(w, cinema, i);
    w.visitors.push({
      id: w.nextId++, name, x: spot.x, y: spot.y, shopId: cinema.id,
      mode: 'queue', waitT: 3 + i, arrivedAt: i, pay: shopPrice(w, cinema), happy: null,
    });
  });
  const spot = counterOf(w, toy);
  const eko = {
    id: w.nextId++, name: 'Eko', x: spot.x, y: spot.y, shopId: toy.id,
    mode: 'serve', waitT: 0, arrivedAt: 99, pay: shopPrice(w, toy), happy: null,
  };
  w.visitors.push(eko);
  toy.serving = eko.id;
  toy.serveLeft = 2.5;
  // The coin burst sits at the cinema till, clear of the big title.
  const cspot = counterOf(w, cinema);
  w.coins.push({ x: cspot.x, y: cspot.y - 14, amount: shopPrice(w, cinema), t: 0.9 });
  // A second pair of hands at the toy till.
  const dika = {
    id: w.nextId++, name: 'Dika', x: spot.x + 20, y: spot.y, shopId: toy.id, arrived: true,
  };
  w.crew.push(dika);
  w.screen = 'title';
}

// The plaza as it looks on the evening of Day 4: six shops open,
// one upgraded, the build menu up, the till already ringing.
function stageBuild(w) {
  startGame(w);
  w.day = 4;
  w.clock = 24;
  w.cash = 5000;
  w.today.served = 18;
  w.today.happy = 16;
  w.today.walked = 2;
  w.today.income = 540;
  w.event = { id: 'rush', text: 'Weekend Rush! +25% visitors', short: 'Weekend Rush!', mult: 1.25, kind: null, bonus: 0 };
  w.trend = { id: 'festival', text: 'Street festival', mult: 1.5, mark: '🎉' };
  placeUpgraded(w, 'toy', 2, 2);
  placeOpen(w, 'coffee', 1);
  placeOpen(w, 'arcade', 3);
  placeOpen(w, 'cinema', 9);
  placeOpen(w, 'snack', 10);
  const toy = w.shops.find((s) => s.kind === 'toy');
  const cinema = w.shops.find((s) => s.kind === 'cinema');
  w.cash = 1480;
  w.menuOpen = true;
  w.armed = 'toy';
  addWalker(w, 'Budi', 350, toy.id);
  addWalker(w, 'Sari', 620, cinema.id);
  addWalker(w, 'Maya', 820, toy.id);
  const spot = counterOf(w, toy);
  w.coins.push({ x: spot.x, y: spot.y - 14, amount: shopPrice(w, toy), t: 0.9 });
}

// Day 4 again, but now the camera is on the shoppers: queues at two
// tills, Eko at the toy till, staff on the floor, a crowd strolling.
function stageCustomers(w) {
  stageBuild(w);
  w.menuOpen = false;
  const toy = w.shops.find((s) => s.kind === 'toy');
  const cinema = w.shops.find((s) => s.kind === 'cinema');
  if (!toy) return;
  const names = ['Sari', 'Dewi', 'Agus'];
  names.forEach((name, i) => {
    const spot = queueSpotOf(w, toy, i);
    w.visitors.push({
      id: w.nextId++,
      name,
      x: spot.x,
      y: spot.y,
      shopId: toy.id,
      mode: 'queue',
      waitT: 2 + i,
      arrivedAt: i,
      pay: shopPrice(w, toy),
      happy: null,
    });
  });
  const spot = counterOf(w, toy);
  const eko = {
    id: w.nextId++,
    name: 'Eko',
    x: spot.x,
    y: spot.y,
    shopId: toy.id,
    mode: 'serve',
    waitT: 0,
    arrivedAt: 99,
    pay: shopPrice(w, toy),
    happy: null,
  };
  w.visitors.push(eko);
  toy.serving = eko.id;
  toy.serveLeft = 2.5;
  w.selection = { kind: 'visitor', id: eko.id };
  // A queue at the cinema too, and a happy shopper heading home.
  if (cinema) {
    ['Lestari', 'Fajar'].forEach((name, i) => {
      const cspot = queueSpotOf(w, cinema, i);
      w.visitors.push({
        id: w.nextId++, name, x: cspot.x, y: cspot.y, shopId: cinema.id,
        mode: 'queue', waitT: 4 + i, arrivedAt: 10 + i, pay: shopPrice(w, cinema), happy: null,
      });
    });
  }
  w.visitors.push({
    id: w.nextId++, name: 'Wulan', x: 300, y: WALK_Y, shopId: toy.id,
    mode: 'exit', waitT: 0, arrivedAt: 50, pay: 30, happy: true,
  });
  // A second pair of hands at the Toy Shop's till.
  const dika = {
    id: w.nextId++,
    name: 'Dika',
    x: spot.x + 20,
    y: spot.y,
    shopId: toy.id,
    arrived: true,
  };
  w.crew.push(dika);
}

// The dawn books: a real report card, numbers that add up.
function stageProfit(w) {
  stageBuild(w);
  w.cash = 1970;
  // The HUD behind the modal must agree with the report card.
  w.today.served = 34;
  w.today.happy = 31;
  w.today.walked = 3;
  w.today.income = 640;
  w.report = {
    day: 4,
    income: 640,
    upkeep: 75,
    wages: 75,
    profit: 490,
    served: 34,
    walked: 3,
    happy: 31,
    sat: 0.91,
    cash: 1970,
    eventText: 'Weekend Rush! +25% visitors',
    topShop: { name: 'Toy Shop', income: 210 },
    avgRep: 4.2,
  };
  w.screen = 'report';
}

export function applyShot(w, name) {
  if (name === 'title') stageTitle(w);
  else if (name === 'build') stageBuild(w);
  else if (name === 'customers') stageCustomers(w);
  else if (name === 'profit') stageProfit(w);
}

// --- the manager --------------------------------------------------------

// Plays the plaza the careful way: keep a $250 cushion after every
// build, hire once the till is warm, upgrade once it is hot, and
// stop expanding after Day 5 — a shop raised on Day 7 never pays
// for itself by Day 10.
const BUILD_ORDER = ['coffee', 'toy', 'arcade', 'cinema'];

export function runManager(seed = 1) {
  const w = createWorld(seed);
  startGame(w);
  let guard = 0;
  // One upgrade all game: the highest-earning till, once the plaza
  // can afford it. Upgrades pay for themselves, but only just.
  let upgraded = false;
  while (!w.over && guard < 60 * 60 * 12) {
    if (w.screen === 'report') continueDay(w);
    stepWorld(w, TICK);
    guard++;
    // Think twice a second, in game time.
    if (guard % 30 !== 0) continue;
    if (w.screen !== 'play') continue;
    if (w.day <= 5) {
      for (const kind of BUILD_ORDER) {
        if (w.shops.some((s) => s.kind === kind)) continue;
        const def = { coffee: 250, toy: 450, arcade: 650, cinema: 950 }[kind];
        if (w.cash - def < 250) continue;
        const free = w.plots.findIndex((p) => p.shop === null);
        if (free === -1) break;
        if (tryBuild(w, kind, free)) break;
      }
    }
    if (w.cash > 800 && w.crew.length < 3) tryHire(w);
    if (w.cash > 1400 && !upgraded) {
      const open = openShops(w).filter((s) => s.level === 1);
      open.sort((a, b) => b.income - a.income);
      if (open.length > 0 && tryUpgrade(w, open[0].id)) upgraded = true;
    }
  }
  return {
    cash: Math.round(w.cash),
    won: !!(w.result && w.result.won),
    day: w.day,
    screen: w.screen,
    shops: w.shops.length,
    served: w.shops.reduce((n, s) => n + s.served, 0),
  };
}
