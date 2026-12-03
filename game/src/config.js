// Sunny Plaza — every tuning number in one place.
// The sim (world.js) and the painter (render.js) both read from here,
// so a balance tweak never has to be made in two files at once.

export const VIEW_W = 1280;
export const VIEW_H = 480;
export const BAR_H = 40;
export const TICK = 1 / 60;

// A day lasts 45 seconds at 1x speed. Ten days, then the books close.
export const DAY_LEN = 45;
export const FINAL_DAY = 10;
export const OPENING_CASH = 1000;
export const TARGET_CASH = 2500;

// Staff: $50 to hire, $25 a day each, six at most.
export const HIRE_FEE = 50;
export const DAILY_WAGE = 25;
export const STAFF_CAP = 6;

// Moving a shop to another plot costs $75 and keeps its level,
// reputation and stock — but the till is closed while it moves.
export const RELOCATE_FEE = 75;

// Staff morale: starts at 80, drifts with the day's service.
// A happy till serves fast; a tired one drags. Each hand at a
// till speeds it by STAFF_SPEEDUP scaled by that hand's morale.
export const MORALE_START = 80;
export const MORALE_MIN = 35;
export const MORALE_MAX = 100;
export const MORALE_PER_SERVED = 0.4;
export const MORALE_PER_WALKED = 2;

// Queues and patience.
export const QUEUE_CAP = 3;
export const LOSE_PATIENCE_AFTER = 14;
export const STROLL_SPEED = 72;
export const CONSTRUCT_SECONDS = 4;

// The plaza: two rows of eight plots facing the middle walkway.
// Doors on the top row open downward, doors on the bottom row upward;
// shoppers stroll the walkway and never walk through a shop.
export const PLOT_W = 112;
export const PLOT_H = 104;
export const PLOT_GAP = 6;
export const PLOT_X0 = 14;
export const PLOT_Y0 = 52;
export const PLOT_COLS = 8;
export const PLOT_ROWS = 2;
export const WALK_Y = 196;
export const WALK_TOP = 162;
export const WALK_BOT = 230;
export const GARDEN_TOP = 350;

// Price tiers: what a shop charges, and how the crowd reacts.
// Budget is cheap and busy, Premium charges more to fewer shoppers.
export const TIERS = {
  budget: { label: 'BUDGET', mult: 0.8, demand: 1.3 },
  standard: { label: 'STANDARD', mult: 1, demand: 1 },
  premium: { label: 'PREMIUM', mult: 1.4, demand: 0.7 },
};
export const TIER_ORDER = ['budget', 'standard', 'premium'];

// The build menu lives in the right-hand strip.
export const PANEL_X = 980;
export const PANEL_W = 300;
export const PANEL_ROW_H = 38;
export const PANEL_ROW_GAP = 2;
export const PANEL_ROWS_TOP = 76;

// One day runs Morning → Afternoon → Evening → Night; each phase
// changes how many shoppers wander in (evening rush, quiet night)
// and tints the plaza. Phases average out to ~1.0 over a full day.
export const PHASES = [
  { id: 'morning', text: 'Morning', mark: '☀', mult: 1.0 },
  { id: 'afternoon', text: 'Afternoon', mark: '🌤', mult: 1.1 },
  { id: 'evening', text: 'Evening rush', mark: '🌇', mult: 1.3 },
  { id: 'night', text: 'Night', mark: '🌙', mult: 0.6 },
];

export function phaseAt(clock) {
  const i = Math.min(PHASES.length - 1, Math.floor((clock / DAY_LEN) * PHASES.length));
  return PHASES[i];
}

// One demand event per day, drawn from the seeded dice. A price
// event pays extra at one kind of shop; a rush event brings more
// shoppers to every till. Shown in the HUD, the build menu and the
// day report — never a hidden number.
export const EVENTS = [
  { id: 'none', text: '', short: '', mult: 1, kind: null, bonus: 0 },
  { id: 'rush', text: 'Weekend Rush! +25% visitors', short: 'Weekend Rush!', mult: 1.25, kind: null, bonus: 0 },
  { id: 'toy-craze', text: 'Toy Craze! Toy Shop +$8/visitor', short: 'Toy Craze!', mult: 1, kind: 'toy', bonus: 8 },
  { id: 'coffee-morning', text: 'Coffee Morning! Coffee Cart +$5/visitor', short: 'Coffee Morning!', mult: 1, kind: 'coffee', bonus: 5 },
  { id: 'movie-night', text: 'Movie Night! Cinema +$6/visitor', short: 'Movie Night!', mult: 1, kind: 'cinema', bonus: 6 },
  { id: 'snack-rush', text: 'Snack Rush! Snack Stand +$4/visitor', short: 'Snack Rush!', mult: 1, kind: 'snack', bonus: 4 },
];

// Two open shops side by side feed each other: +15% on what a
// shopper pays at either of them. The tag shows on the shop.
export const COMBO_BONUS = 0.15;

// Reputation: every shop starts at 3 stars. A served shopper adds
// a little, a walked-away shopper costs a lot; 4+ stars pull extra
// shoppers in, under 3 they drift away.
export const REP_START = 3;
export const REP_SERVED = 0.03;
export const REP_WALKED = 0.2;
export const REP_PULL_PER_STAR = 0.25;
export const TRENDS = [
  { id: 'sunny', text: 'Sunny day', mult: 1.2, mark: '☀', mults: { snack: 1.25, coffee: 1.1, bakery: 1.1, toy: 1, book: 0.9, arcade: 0.9, cinema: 0.8 } },
  { id: 'cloudy', text: 'Cloudy', mult: 1.0, mark: '☁', mults: {} },
  { id: 'rainy', text: 'Rainy', mult: 0.7, mark: '☂', mults: { snack: 0.8, coffee: 1.3, bakery: 1, toy: 1.1, book: 1.2, arcade: 1.2, cinema: 1.4 } },
  { id: 'festival', text: 'Street festival', mult: 1.5, mark: '🎉', mults: { snack: 1.2, coffee: 1.2, bakery: 1.2, toy: 1.2, book: 1.1, arcade: 1.2, cinema: 1.1 } },
  { id: 'sale', text: 'Sale day', mult: 1.3, mark: '🏷', mults: { snack: 1.2, coffee: 1, bakery: 1.1, toy: 1.4, book: 1.3, arcade: 1.1, cinema: 1 } },
];

// Weather demand for one kind of shop: 1 when the day is neutral.
export function weatherMult(trend, kind) {
  return (trend && trend.mults && trend.mults[kind]) || 1;
}

// The seven shops. cost = build price, price = what one shopper pays,
// service = seconds at the till, upkeep = paid every dawn,
// rent = paid every dawn, stockMax = units on the shelf,
// restock = what one unit costs to buy back in,
// pull = how strongly the shop draws shoppers in.
export const SHOPS = [
  {
    kind: 'snack',
    name: 'Snack Stand',
    cost: 100,
    price: 10,
    service: 3.0,
    upkeep: 5,
    rent: 5,
    stockMax: 30,
    restock: 4,
    pull: 1,
    color: '#f9a825',
    blurb: 'Cheap eats',
    hotkey: '1',
  },
  {
    kind: 'coffee',
    name: 'Coffee Cart',
    cost: 250,
    price: 17,
    service: 4.0,
    upkeep: 10,
    rent: 8,
    stockMax: 25,
    restock: 6,
    pull: 2,
    color: '#8d6e63',
    blurb: 'Hot drinks',
    hotkey: '2',
  },
  {
    kind: 'bakery',
    name: 'Bakery',
    cost: 350,
    price: 14,
    service: 4.0,
    upkeep: 12,
    rent: 9,
    stockMax: 28,
    restock: 5,
    pull: 2,
    color: '#d84315',
    blurb: 'Fresh bread',
    hotkey: '3',
  },
  {
    kind: 'toy',
    name: 'Toy Shop',
    cost: 450,
    price: 30,
    service: 6.0,
    upkeep: 15,
    rent: 12,
    stockMax: 20,
    restock: 11,
    pull: 3,
    color: '#ef5350',
    blurb: 'Toys & gifts',
    hotkey: '4',
  },
  {
    kind: 'book',
    name: 'Bookshop',
    cost: 550,
    price: 26,
    service: 5.0,
    upkeep: 18,
    rent: 11,
    stockMax: 18,
    restock: 9,
    pull: 3,
    color: '#5e35b1',
    blurb: 'Books & comics',
    hotkey: '5',
  },
  {
    kind: 'arcade',
    name: 'Arcade',
    cost: 650,
    price: 22,
    service: 5.0,
    upkeep: 20,
    rent: 14,
    stockMax: 40,
    restock: 8,
    pull: 3,
    color: '#7e57c2',
    blurb: 'Games & fun',
    hotkey: '6',
  },
  {
    kind: 'cinema',
    name: 'Cinema',
    cost: 950,
    price: 38,
    service: 8.0,
    upkeep: 30,
    rent: 18,
    stockMax: 24,
    restock: 13,
    pull: 4,
    color: '#26a69a',
    blurb: 'Movies nightly',
    hotkey: '7',
  },
];

// Levels: pay ~60% of the build price per level, charge more,
// serve faster, pull one extra shopper in per level. Max Lv 3.
export const MAX_LEVEL = 3;
export const UPGRADE_FEE_MULT = 0.6;
export const UPGRADE_PRICE_MULT = [1, 1.5, 2];
export const UPGRADE_SPEED_MULT = [1, 0.75, 0.6];
export const UPGRADE_PULL_BONUS = 1;

// Each member of staff at a till speeds its service by this much.
export const STAFF_SPEEDUP = 0.4;

// Shoppers arrive faster when the plaza pulls them in: every point of
// pull shortens the gap between arrivals by this fraction.
export const PULL_PER_POINT = 0.18;
// Base gap between shoppers, before pull and the day's trend.
export const ARRIVAL_GAP = 5.5;

// Folks who might wander in.
export const FOLK_NAMES = [
  'Budi', 'Sari', 'Dewi', 'Agus', 'Rina', 'Joko', 'Maya', 'Putri', 'Dedi',
  'Lestari', 'Fajar', 'Nia', 'Bambang', 'Ratna', 'Eko', 'Wulan', 'Hadi',
  'Sinta', 'Yudi', 'Tania', 'Andi', 'Lina', 'Rudi', 'Ayu', 'Doni',
];
export const CREW_NAMES = ['Rina', 'Dika', 'Lestari', 'Jaka', 'Maya', 'Bimo'];

// Shoppers wear their own colours, so a crowd reads as a crowd.
export const VISITOR_COLORS = [
  '#37474f', '#6a1b9a', '#c62828', '#1565c0', '#2e7d32',
  '#e65100', '#00838f', '#ad1457', '#5d4037', '#4527a0',
];

// The look of the place: warm terracotta plaza, not a green grid.
export const PALETTE = {
  grassA: '#cfc07a',
  grassB: '#c2b26e',
  walkway: '#eecfa5',
  walkwayEdge: '#c9a06a',
  road: '#8d9ba5',
  bar: '#241a12',
  barEdge: '#6b4a2f',
  card: 'rgba(32, 24, 16, 0.94)',
  cardEdge: '#a97c50',
  ink: '#fdf3e3',
  dim: '#d8c49a',
  gold: '#ffd54f',
  alarm: '#ff7043',
  ok: '#81c784',
  emptyFill: 'rgba(255, 244, 214, 0.20)',
  emptyEdge: 'rgba(255, 244, 214, 0.65)',
};

export function shopDef(kind) {
  return SHOPS.find((s) => s.kind === kind);
}

export function trendById(id) {
  return TRENDS.find((t) => t.id === id);
}
