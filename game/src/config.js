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

// The build menu lives in the right-hand strip.
export const PANEL_X = 980;
export const PANEL_W = 300;
export const PANEL_ROW_H = 44;
export const PANEL_ROW_GAP = 4;
export const PANEL_ROWS_TOP = 76;

// One trend per day, drawn from the seeded dice.
export const TRENDS = [
  { id: 'sunny', text: 'Sunny day', mult: 1.2, mark: '☀' },
  { id: 'cloudy', text: 'Cloudy', mult: 1.0, mark: '☁' },
  { id: 'rainy', text: 'Rainy', mult: 0.7, mark: '☂' },
  { id: 'festival', text: 'Street festival', mult: 1.5, mark: '🎉' },
  { id: 'sale', text: 'Sale day', mult: 1.3, mark: '🏷' },
];

// The five shops. cost = build price, price = what one shopper pays,
// service = seconds at the till, upkeep = paid every dawn,
// pull = how strongly the shop draws shoppers in.
export const SHOPS = [
  {
    kind: 'snack',
    name: 'Snack Stand',
    cost: 100,
    price: 10,
    service: 3.0,
    upkeep: 5,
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
    pull: 2,
    color: '#8d6e63',
    blurb: 'Hot drinks',
    hotkey: '2',
  },
  {
    kind: 'toy',
    name: 'Toy Shop',
    cost: 450,
    price: 30,
    service: 6.0,
    upkeep: 15,
    pull: 3,
    color: '#ef5350',
    blurb: 'Toys & gifts',
    hotkey: '3',
  },
  {
    kind: 'arcade',
    name: 'Arcade',
    cost: 650,
    price: 22,
    service: 5.0,
    upkeep: 20,
    pull: 3,
    color: '#7e57c2',
    blurb: 'Games & fun',
    hotkey: '4',
  },
  {
    kind: 'cinema',
    name: 'Cinema',
    cost: 950,
    price: 38,
    service: 8.0,
    upkeep: 30,
    pull: 4,
    color: '#26a69a',
    blurb: 'Movies nightly',
    hotkey: '5',
  },
];

// Level 2: pay ~60% of the build price, charge 50% more,
// serve 25% faster, pull one extra shopper in.
export const UPGRADE_FEE_MULT = 0.6;
export const UPGRADE_PRICE_MULT = 1.5;
export const UPGRADE_SPEED_MULT = 0.75;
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

// The look of the place.
export const PALETTE = {
  grassA: '#b8d89a',
  grassB: '#a9cf88',
  walkway: '#e8d9b0',
  walkwayEdge: '#c9b078',
  road: '#8d9ba5',
  bar: '#1c2b1f',
  barEdge: '#3a5c40',
  card: 'rgba(22, 34, 24, 0.94)',
  cardEdge: '#4a7c44',
  ink: '#f1f8e9',
  dim: '#b9c9a8',
  gold: '#ffd54f',
  alarm: '#ff7043',
  ok: '#81c784',
  emptyFill: 'rgba(255, 255, 255, 0.16)',
  emptyEdge: 'rgba(255, 255, 255, 0.55)',
};

export function shopDef(kind) {
  return SHOPS.find((s) => s.kind === kind);
}

export function trendById(id) {
  return TRENDS.find((t) => t.id === id);
}
