// Sunny Plaza — staged scenes for the screenshots, and the
// manager: a simple auto-player the self-test uses to prove the
// plaza can actually reach its goal.

import {
  TICK, DAY_LEN, FINAL_DAY, TARGET_CASH, FOLK_NAMES, WALK_Y,
} from './config.js';
import {
  createWorld, startGame, stepWorld, tryBuild, tryHire, tryUpgrade,
  shopById, openShops, queueSpotOf, counterOf, shopPrice, continueDay,
  tryRestock, restockFee,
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
// in the evening rush — shops open, shoppers everywhere, tills ringing,
// and the live ledger open so the depth is visible at a glance.
function stageTitle(w) {
  startGame(w);
  w.day = 4;
  w.clock = 24;
  w.cash = 5000;
  w.today.served = 18;
  w.today.happy = 16;
  w.today.walked = 2;
  w.today.tooSlow = 3;
  w.today.income = 540;
  w.event = { id: 'rush', text: 'Weekend Rush! +25% visitors', short: 'Weekend Rush!', mult: 1.25, kind: null, bonus: 0 };
  w.trend = { id: 'festival', text: 'Street festival', mult: 1.5, mark: '🎉' };
  placeUpgraded(w, 'toy', 2, 2);
  placeOpen(w, 'coffee', 1);
  placeOpen(w, 'arcade', 3);
  placeOpen(w, 'bakery', 4);
  placeOpen(w, 'cinema', 9);
  placeOpen(w, 'snack', 10);
  placeOpen(w, 'book', 11);
  const toy = w.shops.find((s) => s.kind === 'toy');
  const cinema = w.shops.find((s) => s.kind === 'cinema');
  const book = w.shops.find((s) => s.kind === 'book');
  const bakery = w.shops.find((s) => s.kind === 'bakery');
  // Visible systems, not just code: a premium cinema, a toy shop
  // low on stock, a bookshop that ran dry.
  cinema.tier = 'premium';
  toy.stock = 4;
  book.stock = 0;
  bakery.stock = 9;
  // Today's takings per shop add up to the ledger total ($540).
  const takings = { toy: 180, cinema: 140, arcade: 90, coffee: 60, snack: 40, bakery: 30, book: 0 };
  for (const s of w.shops) s.todayIncome = takings[s.kind] || 0;
  w.cash = 1480;
  w.menuOpen = false;
  w.ledgerOpen = true;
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
  w.coins.push({ x: cspot.x, y: cspot.y - 14, amount: shopPrice(w, cinema), t: 5 });
  // A second pair of hands at the toy till.
  const dika = {
    id: w.nextId++, name: 'Dika', x: spot.x + 20, y: spot.y, shopId: toy.id, arrived: true, morale: 88,
  };
  w.crew.push(dika);
  w.screen = 'title';
}

// The plaza as it looks on the evening of Day 4: seven shops open,
// one upgraded, the build menu up, the till already ringing, and
// empty plots next to open shops showing their synergy bonus.
function stageBuild(w) {
  startGame(w);
  w.day = 4;
  w.clock = 24;
  w.cash = 5000;
  w.today.served = 18;
  w.today.happy = 16;
  w.today.walked = 2;
  w.today.tooSlow = 1;
  w.today.income = 540;
  w.event = { id: 'rush', text: 'Weekend Rush! +25% visitors', short: 'Weekend Rush!', mult: 1.25, kind: null, bonus: 0 };
  w.trend = { id: 'festival', text: 'Street festival', mult: 1.5, mark: '🎉' };
  placeUpgraded(w, 'toy', 2, 2);
  placeOpen(w, 'coffee', 1);
  placeOpen(w, 'arcade', 3);
  placeOpen(w, 'bakery', 4);
  placeOpen(w, 'cinema', 9);
  placeOpen(w, 'snack', 10);
  placeOpen(w, 'book', 11);
  const toy = w.shops.find((s) => s.kind === 'toy');
  const cinema = w.shops.find((s) => s.kind === 'cinema');
  const bakery = w.shops.find((s) => s.kind === 'bakery');
  toy.stock = 6;
  bakery.stock = 9;
  const takings = { toy: 180, cinema: 140, arcade: 90, coffee: 60, snack: 40, bakery: 30, book: 0 };
  for (const s of w.shops) s.todayIncome = takings[s.kind] || 0;
  w.cash = 1480;
  w.menuOpen = true;
  w.armed = 'toy';
  addWalker(w, 'Budi', 350, toy.id);
  addWalker(w, 'Sari', 620, cinema.id);
  addWalker(w, 'Maya', 820, toy.id);
  const spot = counterOf(w, toy);
  w.coins.push({ x: spot.x, y: spot.y - 14, amount: shopPrice(w, toy), t: 5 });
}

// Day 4 again, but now the camera is on the shoppers: queues at two
// tills, Eko at the toy till, one shopper already past patience
// ("TOO SLOW!"), one storming off, staff on the floor, a crowd
// strolling — and the toy shop selected so its tier, stock, restock
// and move buttons show.
function stageCustomers(w) {
  stageBuild(w);
  w.menuOpen = false;
  const toy = w.shops.find((s) => s.kind === 'toy');
  const cinema = w.shops.find((s) => s.kind === 'cinema');
  const book = w.shops.find((s) => s.kind === 'book');
  if (!toy) return;
  toy.tier = 'premium';
  toy.stock = 5;
  if (book) book.stock = 0;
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
      waitT: i === 0 ? 12 : 2 + i,
      arrivedAt: i,
      pay: shopPrice(w, toy),
      happy: null,
      mood: i === 0 ? 28 : 90 - i * 6,
      warned: i === 0,
    });
  });
  const spot = counterOf(w, toy);
  const eko = {
    id: w.nextId++, name: 'Eko',
    x: spot.x,
    y: spot.y,
    shopId: toy.id,
    mode: 'serve',
    waitT: 0,
    arrivedAt: 99,
    pay: shopPrice(w, toy),
    happy: null,
    mood: 95,
    warned: false,
  };
  w.visitors.push(eko);
  toy.serving = eko.id;
  toy.serveLeft = 2.5;
  w.selection = { kind: 'shop', id: toy.id };
  // A queue at the cinema too, and a happy shopper heading home.
  if (cinema) {
    ['Lestari', 'Fajar'].forEach((name, i) => {
      const cspot = queueSpotOf(w, cinema, i);
      w.visitors.push({
        id: w.nextId++, name, x: cspot.x, y: cspot.y, shopId: cinema.id,
        mode: 'queue', waitT: 4 + i, arrivedAt: 10 + i, pay: shopPrice(w, cinema), happy: null,
        mood: 80 - i * 8, warned: false,
      });
    });
  }
  w.visitors.push({
    id: w.nextId++, name: 'Wulan', x: 300, y: WALK_Y, shopId: toy.id,
    mode: 'exit', waitT: 0, arrivedAt: 50, pay: 30, happy: true,
    mood: 100, warned: false,
  });
  // One shopper storming off after the bookshop ran dry.
  w.visitors.push({
    id: w.nextId++, name: 'Hadi', x: 700, y: WALK_Y, shopId: book ? book.id : toy.id,
    mode: 'exit', waitT: 0, arrivedAt: 51, pay: 26, happy: false,
    mood: 10, warned: true,
  });
  // Staff on the floor: a cheerful Dika and a tired Rina.
  const dika = {
    id: w.nextId++, name: 'Dika',
    x: spot.x + 20,
    y: spot.y,
    shopId: toy.id,
    arrived: true,
    morale: 88,
  };
  w.crew.push(dika);
  const rina = w.crew.find((c) => c.name === 'Rina');
  if (rina) {
    rina.morale = 62;
    rina.shopId = toy.id;
  }
  // A coin burst over the cinema till, clear of the inspect panel.
  if (cinema) {
    const cspot = counterOf(w, cinema);
    w.coins.push({ x: cspot.x, y: cspot.y - 14, amount: shopPrice(w, cinema), t: 5 });
  }
}

// The dawn books: a real report card, numbers that add up.
function stageProfit(w) {
  stageBuild(w);
  w.cash = 1970;
  // The HUD behind the modal must agree with the report card.
  w.today.served = 34;
  w.today.happy = 31;
  w.today.walked = 3;
  w.today.tooSlow = 3;
  w.today.income = 640;
  w.today.restock = 96;
  w.month = { income: 2140, rent: 210, upkeep: 260, wages: 300, restock: 540, profit: 830, served: 96, walked: 9 };
  w.report = {
    day: 4,
    income: 640,
    upkeep: 75,
    wages: 75,
    rent: 58,
    restock: 96,
    profit: 336,
    served: 34,
    walked: 3,
    happy: 31,
    tooSlow: 3,
    sat: 0.91,
    cash: 1970,
    eventText: 'Weekend Rush! +25% visitors',
    topShop: { name: 'Toy Shop', income: 210 },
    avgRep: 4.2,
    perShop: [
      { name: 'Toy Shop', income: 210, stock: 6, stockMax: 20 },
      { name: 'Cinema', income: 150, stock: 11, stockMax: 24 },
      { name: 'Arcade', income: 110, stock: 22, stockMax: 40 },
      { name: 'Coffee Cart', income: 80, stock: 14, stockMax: 25 },
      { name: 'Snack Stand', income: 50, stock: 21, stockMax: 30 },
      { name: 'Bakery', income: 40, stock: 9, stockMax: 28 },
      { name: 'Bookshop', income: 0, stock: 0, stockMax: 18 },
    ],
    month: { ...w.month },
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
// build, hire once the till is warm, upgrade once it is hot, restock
// before a shelf runs dry, and stop expanding after Day 5 — a shop
// raised on Day 7 never pays for itself by Day 10.
const BUILD_ORDER = ['coffee', 'bakery', 'toy', 'book', 'arcade', 'cinema'];
const BUILD_COSTS = { coffee: 250, bakery: 350, toy: 450, book: 550, arcade: 650, cinema: 950 };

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
        const def = BUILD_COSTS[kind];
        if (w.cash - def < 250) continue;
        const free = w.plots.findIndex((p) => p.shop === null);
        if (free === -1) break;
        if (tryBuild(w, kind, free)) break;
      }
    }
    // Restock any shelf under 40% before it costs a sale — but
    // never spend the last $150 doing it.
    for (const shop of openShops(w)) {
      if (shop.stock < shop.stockMax * 0.4 && w.cash - restockFee(shop) > 150) {
        tryRestock(w, shop.id);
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
