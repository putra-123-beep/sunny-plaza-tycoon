// Sunny Plaza — staged scenes for the screenshots, and the
// manager: a simple auto-player the self-test uses to prove the
// plaza can actually reach its goal.

import {
  TICK, DAY_LEN, FINAL_DAY, TARGET_CASH, FOLK_NAMES,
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

// The plaza as it looks mid-morning on Day 2: four shops open,
// the build menu up, the till already ringing.
function stageBuild(w) {
  startGame(w);
  w.day = 2;
  w.clock = 20;
  // Staging money: buy the four shops first, then set the till to
  // the number the screenshot shows.
  w.cash = 5000;
  w.today.served = 12;
  w.today.income = 360;
  placeOpen(w, 'coffee', 1);
  placeOpen(w, 'toy', 2);
  placeOpen(w, 'arcade', 8);
  w.cash = 298;
  w.menuOpen = true;
  w.armed = 'toy';
}

// Day 2 again, but now the camera is on the shoppers: a queue at
// the Toy Shop, Eko at the till, staff on the floor.
function stageCustomers(w) {
  stageBuild(w);
  w.menuOpen = false;
  const toy = w.shops.find((s) => s.kind === 'toy');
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
  w.cash = 551;
  w.report = {
    day: 2,
    income: 526,
    upkeep: 50,
    wages: 75,
    profit: 401,
    served: 29,
    walked: 2,
    sat: 0.93,
    cash: 551,
  };
  w.screen = 'report';
}

export function applyShot(w, name) {
  if (name === 'title') return; // the world already opens on it
  if (name === 'build') stageBuild(w);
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
