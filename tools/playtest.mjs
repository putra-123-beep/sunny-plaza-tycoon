// Play Sunny Plaza for real, through the same keys and clicks a
// person would use, and check the game behaves: 31 checks, from
// the title screen to a hire on Day 2, with zero console errors.
// Usage: node tools/playtest.mjs [port] [chromePort]
// The play-test frame goes to tools/playtest-frame.jpg, never
// into screenshots/.

import { launchChrome, connectPage, evaluate, click, pressKey, screenshot, sleep, waitFor } from './cdp.mjs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const port = Number(process.argv[2] || '8080');
const chromePort = Number(process.argv[3] || '9334');

const checks = [];
function check(name, ok, detail = '') {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

const W = (expr) => `(() => { const w = window.__sunny.world; return (${expr}); })()`;

const { child } = await launchChrome(chromePort);
const errors = [];
try {
  const client = await connectPage(chromePort, `http://localhost:${port}/?seed=1`);
  client.on((msg) => {
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
    }
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
      errors.push(msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
    }
  });
  await sleep(1200);

  check('title screen shows', (await evaluate(client, W(`w.screen === 'title'`))) === true);
  await click(client, 640, 240);
  await sleep(300);
  check('click starts the game', (await evaluate(client, W(`w.screen === 'play'`))) === true);
  check('starts with $1000', (await evaluate(client, W('w.cash'))) === 1000);
  check('starts with 1 shop', (await evaluate(client, W('w.shops.length'))) === 1);
  check('starts with 1 staff', (await evaluate(client, W('w.crew.length'))) === 1);

  // Build three more shops on the top row, exact sticker prices.
  await pressKey(client, '1');
  check('key 1 arms the Snack Stand', (await evaluate(client, W(`w.armed === 'snack'`))) === true);
  await click(client, 188, 104);
  await sleep(200);
  check('Snack Stand placed for $100', (await evaluate(client, W('w.cash'))) === 900);
  await pressKey(client, '2');
  check('key 2 arms the Coffee Cart', (await evaluate(client, W(`w.armed === 'coffee'`))) === true);
  await click(client, 306, 104);
  await sleep(200);
  check('Coffee Cart placed for $250', (await evaluate(client, W('w.cash'))) === 650);
  await pressKey(client, '3');
  check('key 3 arms the Bakery', (await evaluate(client, W(`w.armed === 'bakery'`))) === true);
  await click(client, 424, 104);
  await sleep(200);
  check('Bakery placed for $350', (await evaluate(client, W('w.cash'))) === 300);

  await waitFor(client, `() => window.__sunny.world.shops.every((s) => s.open)`, 10000);
  check('all 4 shops open', (await evaluate(client, W('w.shops.filter((s) => s.open).length'))) === 4);

  // The new systems, through the same keys a player would use:
  // price tier, restock, ledger, relocation. Clear the floor first
  // so no sale lands in the middle of an exact-cash check.
  await click(client, 70, 104);
  await sleep(200);
  check('clicking a shop selects it', (await evaluate(client, W(`w.selection && w.selection.kind === 'shop'`))) === true);
  await evaluate(client, W(`(() => { w.visitors = []; w.spawnIn = 10; return true; })()`));
  await pressKey(client, 't');
  await sleep(200);
  check('T cycles the price tier', (await evaluate(client, W(`w.shops[0].tier === 'premium' && window.__sunny.shopPrice(w, w.shops[0]) >= 14`))) === true);
  await evaluate(client, W('w.shops[0].stock = 2'));
  const cashBeforeRestock = await evaluate(client, W('w.cash'));
  await pressKey(client, 'k');
  await sleep(200);
  const restocked = await evaluate(client, W(`({ cash: w.cash, stock: w.shops[0].stock })`));
  check('K restocks a low shelf', restocked.stock === 30 && restocked.cash === cashBeforeRestock - 112, `$${cashBeforeRestock} → $${restocked.cash}, stock ${restocked.stock}`);
  await pressKey(client, 'l');
  await sleep(200);
  check('L opens the ledger', (await evaluate(client, W('w.ledgerOpen'))) === true);
  await pressKey(client, 'l');
  await sleep(200);
  check('L closes the ledger', (await evaluate(client, W('w.ledgerOpen'))) === false);
  await pressKey(client, 'v');
  await sleep(200);
  check('V arms relocation', (await evaluate(client, W(`w.relocating === w.shops[0].id`))) === true);
  const cashBeforeMove = await evaluate(client, W('w.cash'));
  await click(client, 896, 104);
  await sleep(200);
  const moved = await evaluate(client, W(`({ plot: w.shops[0].plot, cash: w.cash })`));
  check('click moves the shop for $75', moved.plot === 7 && moved.cash === cashBeforeMove - 75, `plot ${moved.plot}, $${cashBeforeMove} → $${moved.cash}`);

  await pressKey(client, 'ArrowUp');
  await pressKey(client, 'ArrowUp');
  await pressKey(client, 'ArrowUp');
  check('ArrowUp 3x reaches 3x speed', (await evaluate(client, W('w.speed'))) === 3);

  // Day 1 ends on the report card.
  await waitFor(client, `() => window.__sunny.world.screen === 'report'`, 40000);
  check('Day 1 report opens', (await evaluate(client, W(`w.screen === 'report'`))) === true);
  const bal = await evaluate(client, W(`({ p: w.report.profit, i: w.report.income, u: w.report.upkeep, wg: w.report.wages, r: w.report.rent, rs: w.report.restock, c: w.report.cash, cash: w.cash })`));
  check('report balances', bal.p === bal.i - bal.u - bal.wg - bal.r - bal.rs && bal.c === bal.cash, `profit ${bal.p} = ${bal.i} - ${bal.u} - ${bal.wg} - ${bal.r} - ${bal.rs}`);
  const clockA = await evaluate(client, W('w.clock'));
  await sleep(1000);
  const clockB = await evaluate(client, W('w.clock'));
  check('report pauses the clock', clockA === clockB, `clock ${clockA} → ${clockB}`);

  const btn = await evaluate(client, W('w._ui.continueBtn'));
  await click(client, btn.x + btn.w / 2, btn.y + btn.h / 2);
  await sleep(300);
  check('Continue resumes play', (await evaluate(client, W(`w.screen === 'play'`))) === true);

  await waitFor(client, `() => window.__sunny.world.today.served > 0`, 20000);
  check('visitors get served', (await evaluate(client, W('w.today.served'))) > 0);
  check('income lands', (await evaluate(client, W('w.today.income'))) > 0);
  check('day advances to Day 2', (await evaluate(client, W('w.day'))) === 2);

  const cashBefore = await evaluate(client, W('w.cash'));
  const crewBefore = await evaluate(client, W('w.crew.length'));
  await pressKey(client, 'h');
  await sleep(200);
  const hired = await evaluate(client, W(`({ cash: w.cash, crew: w.crew.length })`));
  // Cash may also move by one sale landing inside the check window;
  // the hire itself is the $50 step and the crew count is exact.
  check('H hires for $50', hired.cash >= cashBefore - 50 && hired.cash <= cashBefore - 50 + 40 && hired.crew === crewBefore + 1, `$${cashBefore} → $${hired.cash}`);

  await waitFor(client, `() => window.__sunny.world.visitors.length > 0`, 15000);
  const v = await evaluate(client, W(`({ x: w.visitors[0].x, y: w.visitors[0].y })`));
  await click(client, v.x, v.y);
  await sleep(200);
  check('clicking a visitor selects them', (await evaluate(client, W(`w.selection && w.selection.kind === 'visitor'`))) === true);

  await pressKey(client, ' ');
  await sleep(200);
  check('Space pauses', (await evaluate(client, W('w.paused'))) === true);
  const pcA = await evaluate(client, W('w.clock'));
  await sleep(1000);
  const pcB = await evaluate(client, W('w.clock'));
  check('clock frozen while paused', pcA === pcB, `clock ${pcA} → ${pcB}`);
  await pressKey(client, ' ');
  await sleep(200);

  const menuBefore = await evaluate(client, W('w.menuOpen'));
  await pressKey(client, 'b');
  await sleep(200);
  const menuAfter = await evaluate(client, W('w.menuOpen'));
  check('B toggles the build menu', menuBefore === true && menuAfter === false);
  await pressKey(client, 'b');
  await sleep(200);

  await screenshot(client, join(here, 'playtest-frame.jpg'));
  check('zero console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await client.close();
} finally {
  child.kill();
}

const passed = checks.filter((c) => c.ok).length;
console.log(`\nPLAYTEST ${passed}/${checks.length}`);
process.exit(passed === checks.length ? 0 : 1);
