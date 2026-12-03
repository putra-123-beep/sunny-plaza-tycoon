// Sunny Plaza — everything the eye sees. One canvas, 1280x480,
// painted fresh every frame from the world. The painter never
// changes the world; it only reads it (and leaves the clickable
// rectangles it drew on w._ui, so the main loop can hit-test).

import {
  VIEW_W, VIEW_H, BAR_H, DAY_LEN, FINAL_DAY, TARGET_CASH,
  PLOT_W, PLOT_H, WALK_Y, WALK_TOP, WALK_BOT, GARDEN_TOP,
  PANEL_X, PANEL_W, PANEL_ROW_H, PANEL_ROW_GAP, PANEL_ROWS_TOP,
  SHOPS, PALETTE, shopDef, HIRE_FEE, DAILY_WAGE,
} from './config.js';
import {
  plotRect, doorOf, counterOf, queueSpotOf, openShops,
  shopPrice, shopById, queueOf, upgradeFee, totalPull,
} from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function money(n) {
  const v = Math.round(n);
  return (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US');
}

function text(ctx, s, x, y, size, color, weight = 'bold', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

// --- the plaza ----------------------------------------------------------

function drawGrass(ctx) {
  for (let gy = 0; gy < 12; gy++) {
    for (let gx = 0; gx < 32; gx++) {
      ctx.fillStyle = (gx + gy) % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(gx * 40, BAR_H + gy * 40, 40, 40);
    }
  }
}

function drawGarden(ctx, w) {
  ctx.fillStyle = '#7fb069';
  ctx.fillRect(0, GARDEN_TOP, VIEW_W, VIEW_H - GARDEN_TOP);
  // Fountain in the middle of the garden strip.
  ctx.fillStyle = '#8ecae6';
  ctx.beginPath();
  ctx.arc(480, 412, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#caf0f8';
  ctx.beginPath();
  ctx.arc(480, 412, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#023047';
  ctx.beginPath();
  ctx.arc(480, 412, 6, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'FOUNTAIN', 480, 462, 11, '#e9f5db', 'bold', 'center');
  // Trees and benches dotted along the strip.
  const trees = [90, 210, 700, 830, 1060, 1180];
  for (const tx of trees) {
    ctx.fillStyle = '#6a4c2f';
    ctx.fillRect(tx - 3, 396, 6, 26);
    ctx.fillStyle = '#2d6a4f';
    ctx.beginPath();
    ctx.arc(tx, 388, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(tx + 34, 408, 34, 6);
    ctx.fillRect(tx + 36, 414, 4, 10);
    ctx.fillRect(tx + 64, 414, 4, 10);
  }
}

function drawWalkway(ctx) {
  ctx.fillStyle = PALETTE.walkway;
  ctx.fillRect(0, WALK_TOP, VIEW_W, WALK_BOT - WALK_TOP);
  ctx.fillStyle = PALETTE.walkwayEdge;
  ctx.fillRect(0, WALK_TOP, VIEW_W, 3);
  ctx.fillRect(0, WALK_BOT - 3, VIEW_W, 3);
  // The street entrance, bottom-left of the walkway.
  ctx.fillStyle = PALETTE.road;
  ctx.fillRect(0, WALK_TOP, 14, WALK_BOT - WALK_TOP);
  text(ctx, '▼ ENTER', 8, WALK_TOP - 6, 10, PALETTE.dim, 'bold', 'left');
}

function drawPlots(ctx, w) {
  for (const plot of w.plots) {
    const shop = plot.shop ? shopById(w, plot.shop) : null;
    if (!shop) {
      ctx.fillStyle = PALETTE.emptyFill;
      ctx.strokeStyle = PALETTE.emptyEdge;
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2;
      roundRect(ctx, plot.x, plot.y, plot.w, plot.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, '+', plot.x + plot.w / 2, plot.y + plot.h / 2 + 8, 30, 'rgba(255,255,255,0.75)', 'bold', 'center');
      text(ctx, 'EMPTY PLOT', plot.x + plot.w / 2, plot.y + plot.h - 10, 10, 'rgba(255,255,255,0.8)', 'bold', 'center');
      continue;
    }
    drawShop(ctx, w, shop, plot);
  }
}

function drawShop(ctx, w, shop, plot) {
  const def = shopDef(shop.kind);
  const x = plot.x;
  const y = plot.y;
  // Body.
  ctx.fillStyle = def.color;
  roundRect(ctx, x, y, PLOT_W, PLOT_H, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Striped awning along the door side.
  const awnY = shop.row === 0 ? y + PLOT_H - 16 : y;
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + 4 + i * 15, awnY, 15, 14);
  }
  // Sign: name + what one shopper pays. Top-row shops wear the sign
  // above the door; bottom-row shops wear it below the door, so the
  // awning and the door never strike through the words.
  const signY = shop.row === 0 ? y + 22 : y + 58;
  const priceY = shop.row === 0 ? y + 40 : y + 76;
  text(ctx, def.name.toUpperCase(), x + PLOT_W / 2, signY, 13, '#fff', 'bold', 'center');
  text(ctx, `${money(shopPrice(w, shop))} / visitor`, x + PLOT_W / 2, priceY, 12, '#fff', 'bold', 'center');
  // Door.
  const door = doorOf(w, shop);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  const doorY = shop.row === 0 ? y + PLOT_H - 34 : y + 20;
  ctx.fillRect(door.x - 12, doorY, 24, 18);
  // Level star.
  if (shop.level > 1) {
    const starY = shop.row === 0 ? y + 58 : y + 94;
    text(ctx, '★ Lv 2', x + PLOT_W - 8, starY, 12, PALETTE.gold, 'bold', 'right');
  }
  // Queue dots: who is waiting at this till.
  const queue = queueOf(w, shop.id);
  queue.forEach((v, i) => {
    const spot = queueSpotOf(w, shop, i);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 3, 0, Math.PI * 2);
    ctx.fill();
  });
  if (!shop.open) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x, y, PLOT_W, PLOT_H, 8);
    ctx.fill();
    text(ctx, 'BUILDING…', x + PLOT_W / 2, y + PLOT_H / 2 - 4, 13, '#fff', 'bold', 'center');
    const pct = 1 - shop.buildLeft / 4;
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 16, y + PLOT_H / 2 + 8, (PLOT_W - 32) * pct, 6);
  }
}

function drawPeople(ctx, w) {
  // Shoppers.
  for (const v of w.visitors) {
    const jx = (v.id % 3) * 5 - 5;
    const body = v.mode === 'exit' && v.happy === false ? '#e53935' : '#37474f';
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(v.x + jx, v.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(v.x + jx, v.y - 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    const sel = w.selection && w.selection.kind === 'visitor' && w.selection.id === v.id;
    if (sel || v.mode === 'serve') {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      const label = `${v.name} · ${v.mode === 'serve' ? 'Being served' : v.mode === 'queue' ? 'In line' : 'Browsing'} · pays ${money(v.pay)}`;
      const tw = ctx.measureText(label).width;
      ctx.fillRect(v.x + jx - tw / 2 - 6, v.y - 34, tw + 12, 18);
      text(ctx, label, v.x + jx, v.y - 21, 11, '#fff', 'bold', 'center');
    } else if (v.mode !== 'queue') {
      // Queued shoppers stand shoulder to shoulder; a name over each
      // would print on the next head down. They stay anonymous in line.
      text(ctx, v.name, v.x + jx, v.y - 14, 10, 'rgba(255,255,255,0.9)', 'bold', 'center');
    }
  }
  // Crew, in caps, at the tills.
  for (const c of w.crew) {
    ctx.fillStyle = '#1565c0';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffeb3b';
    ctx.beginPath();
    ctx.arc(c.x, c.y - 4, 6, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(c.x - 6, c.y - 5, 12, 3);
    const sel = w.selection && w.selection.kind === 'crew' && w.selection.id === c.id;
    if (sel) text(ctx, c.name, c.x, c.y - 14, 10, '#fff', 'bold', 'center');
  }
  // Coin bursts.
  for (const coin of w.coins) {
    const a = Math.min(1, coin.t / 0.4);
    ctx.globalAlpha = a;
    text(ctx, `+${money(coin.amount)}`, coin.x, coin.y - (0.9 - coin.t) * 22, 13, PALETTE.gold, 'bold', 'center');
    ctx.globalAlpha = 1;
  }
}

// --- HUD, menu, panels --------------------------------------------------

function drawHud(ctx, w) {
  ctx.fillStyle = PALETTE.bar;
  ctx.fillRect(0, 0, VIEW_W, BAR_H);
  ctx.fillStyle = PALETTE.barEdge;
  ctx.fillRect(0, BAR_H - 2, VIEW_W, 2);
  text(ctx, `💰 ${money(w.cash)}`, 14, 27, 20, '#fff');
  text(ctx, `DAY ${w.day} / ${FINAL_DAY}`, 190, 27, 17, PALETTE.ink);
  // The day's clock.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(300, 14, 130, 10);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(300, 14, 130 * Math.min(1, w.clock / DAY_LEN), 10);
  // Goal progress.
  text(ctx, `GOAL ${money(TARGET_CASH)}`, 450, 27, 15, PALETTE.gold);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(570, 14, 130, 10);
  ctx.fillStyle = PALETTE.ok;
  ctx.fillRect(570, 14, 130 * Math.min(1, w.cash / TARGET_CASH), 10);
  // Today's trend, speed, served.
  text(ctx, `${w.trend.mark} ${w.trend.text}`, 730, 27, 15, PALETTE.ink);
  text(ctx, `${w.speed}×`, 920, 27, 15, PALETTE.ink);
  text(ctx, `Served ${w.today.served}`, 960, 27, 13, PALETTE.dim, 'bold', 'left');
  if (w.paused) text(ctx, '❚❚ PAUSED', 1120, 27, 15, PALETTE.alarm, 'bold', 'left');
}

function drawMenu(ctx, w) {
  const ui = (w._ui = w._ui || {});
  ui.menuRows = [];
  const x = PANEL_X;
  ctx.fillStyle = PALETTE.card;
  roundRect(ctx, x, 48, PANEL_W, 332, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cardEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'BUILD  —  press 1–5, click a plot', x + 14, 70, 13, PALETTE.ink);
  SHOPS.forEach((def, i) => {
    const y = PANEL_ROWS_TOP + i * (PANEL_ROW_H + PANEL_ROW_GAP);
    const afford = w.cash >= def.cost;
    const armed = w.armed === def.kind;
    ctx.fillStyle = armed ? 'rgba(255,213,79,0.25)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, x + 8, y, PANEL_W - 16, PANEL_ROW_H, 6);
    ctx.fill();
    if (armed) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.stroke();
    }
    ctx.fillStyle = def.color;
    ctx.fillRect(x + 16, y + 8, 26, 26);
    text(ctx, def.name, x + 50, y + 19, 13, '#fff');
    text(ctx, `${def.blurb} · upkeep ${money(def.upkeep)}/day`, x + 50, y + 35, 11, PALETTE.dim, 'normal');
    text(ctx, money(def.cost), x + PANEL_W - 16, y + 19, 14, afford ? PALETTE.gold : PALETTE.alarm, 'bold', 'right');
    text(ctx, `${money(def.price)}/visitor`, x + PANEL_W - 16, y + 35, 11, PALETTE.dim, 'normal', 'right');
    ui.menuRows.push({ kind: def.kind, x: x + 8, y, w: PANEL_W - 16, h: PANEL_ROW_H });
  });
  // Hire row.
  const hy = PANEL_ROWS_TOP + 5 * (PANEL_ROW_H + PANEL_ROW_GAP);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, x + 8, hy, PANEL_W - 16, PANEL_ROW_H, 6);
  ctx.fill();
  text(ctx, 'Hire staff', x + 50, hy + 19, 13, '#fff');
  text(ctx, `faster tills · ${money(DAILY_WAGE)}/day`, x + 50, hy + 35, 11, PALETTE.dim, 'normal');
  text(ctx, money(HIRE_FEE), x + PANEL_W - 16, hy + 19, 14, w.cash >= HIRE_FEE ? PALETTE.gold : PALETTE.alarm, 'bold', 'right');
  text(ctx, '[H]', x + PANEL_W - 16, hy + 35, 11, PALETTE.dim, 'normal', 'right');
  ui.hireRow = { x: x + 8, y: hy, w: PANEL_W - 16, h: PANEL_ROW_H };
  text(ctx, 'B menu · Space pause · U upgrade · M mute', x + 14, hy + 58, 11, PALETTE.dim, 'normal');
}

function drawInspect(ctx, w) {
  const sel = w.selection;
  if (!sel) return;
  const x = 14;
  const y = 356;
  ctx.fillStyle = PALETTE.card;
  roundRect(ctx, x, y, 330, 112, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cardEdge;
  ctx.stroke();
  if (sel.kind === 'visitor') {
    const v = w.visitors.find((o) => o.id === sel.id);
    if (!v) return;
    const shop = shopById(w, v.shopId);
    text(ctx, `👤 ${v.name}`, x + 14, y + 24, 15, '#fff');
    text(ctx, v.mode === 'serve' ? 'Being served' : v.mode === 'queue' ? 'Waiting in line' : v.mode === 'walk' ? 'Walking in' : 'Leaving', x + 14, y + 46, 12, PALETTE.ink, 'normal');
    text(ctx, `Headed to: ${shop ? shop.name : '—'}`, x + 14, y + 66, 12, PALETTE.ink, 'normal');
    text(ctx, `Pays ${money(v.pay)} at the till`, x + 14, y + 86, 12, PALETTE.gold);
  } else if (sel.kind === 'crew') {
    const c = w.crew.find((o) => o.id === sel.id);
    if (!c) return;
    const shop = shopById(w, c.shopId);
    text(ctx, `🧑‍🍳 ${c.name} — staff`, x + 14, y + 24, 15, '#fff');
    text(ctx, `Working: ${shop ? shop.name : '—'}`, x + 14, y + 46, 12, PALETTE.ink, 'normal');
    text(ctx, `Wage ${money(DAILY_WAGE)}/day · speeds the till +60%`, x + 14, y + 66, 12, PALETTE.ink, 'normal');
  } else if (sel.kind === 'shop') {
    const shop = shopById(w, sel.id);
    if (!shop) return;
    const def = shopDef(shop.kind);
    text(ctx, `${def.name}${shop.level > 1 ? ' ★ Lv 2' : ''}`, x + 14, y + 24, 15, '#fff');
    text(ctx, `Served ${shop.served} · earned ${money(shop.income)}`, x + 14, y + 46, 12, PALETTE.ink, 'normal');
    if (shop.level === 1) {
      text(ctx, `Upgrade (U): ${money(upgradeFee(shop))} → ${money(Math.round(def.price * 1.5))}/visitor`, x + 14, y + 66, 12, PALETTE.gold);
    } else {
      text(ctx, 'Fully upgraded', x + 14, y + 66, 12, PALETTE.gold);
    }
    text(ctx, `Upkeep ${money(def.upkeep)}/day`, x + 14, y + 86, 12, PALETTE.dim, 'normal');
  }
}

// --- screens ------------------------------------------------------------

function drawReport(ctx, w) {
  const r = w.report;
  if (!r) return;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 440;
  const y = 70;
  const rw = 400;
  const rh = 320;
  ctx.fillStyle = PALETTE.card;
  roundRect(ctx, x, y, rw, rh, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cardEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `DAY ${r.day} REPORT`, x + rw / 2, y + 36, 20, '#fff', 'bold', 'center');
  const rows = [
    ['Income', `+${money(r.income)}`, PALETTE.ok],
    ['Upkeep', `−${money(r.upkeep)}`, PALETTE.alarm],
    ['Wages', `−${money(r.wages)}`, PALETTE.alarm],
    ['Visitors served', `${r.served}`, PALETTE.ink],
    ['Walked away', `${r.walked}`, PALETTE.dim],
    ['Satisfaction', `${Math.round(r.sat * 100)}%`, PALETTE.ink],
  ];
  rows.forEach(([label, val, color], i) => {
    const ry = y + 66 + i * 26;
    text(ctx, label, x + 24, ry, 14, PALETTE.dim, 'normal');
    text(ctx, val, x + rw - 24, ry, 14, color, 'bold', 'right');
  });
  const profitColor = r.profit >= 0 ? PALETTE.ok : PALETTE.alarm;
  text(ctx, `PROFIT ${r.profit >= 0 ? '+' : ''}${money(r.profit)}`, x + rw / 2, y + 238, 22, profitColor, 'bold', 'center');
  text(ctx, `Cash now ${money(r.cash)}`, x + rw / 2, y + 266, 14, PALETTE.ink, 'normal', 'center');
  const btn = { x: x + 110, y: y + 278, w: 180, h: 30 };
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 6);
  ctx.fill();
  text(ctx, 'CONTINUE', btn.x + btn.w / 2, btn.y + 21, 15, '#1c2b1f', 'bold', 'center');
  (w._ui = w._ui || {}).continueBtn = btn;
}

function drawTitle(ctx, w) {
  ctx.fillStyle = 'rgba(10,20,12,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'SUNNY PLAZA', VIEW_W / 2, 130, 64, '#fff', 'bold', 'center');
  text(ctx, 'a tiny mall tycoon', VIEW_W / 2, 162, 20, PALETTE.gold, 'bold', 'center');
  text(ctx, 'Build shops on the plots. Serve the shoppers.', VIEW_W / 2, 205, 16, PALETTE.ink, 'normal', 'center');
  text(ctx, `Reach ${money(TARGET_CASH)} cash by the end of Day ${FINAL_DAY}.`, VIEW_W / 2, 230, 16, PALETTE.ink, 'normal', 'center');
  text(ctx, 'Mouse to build & inspect · 1–5 arm a shop · B menu · Space pause', VIEW_W / 2, 272, 14, PALETTE.dim, 'normal', 'center');
  text(ctx, 'U upgrade · H hire staff · ↑↓ speed · M mute', VIEW_W / 2, 294, 14, PALETTE.dim, 'normal', 'center');
  const blink = Math.floor(performance.now() / 500) % 2 === 0;
  if (blink) text(ctx, '— CLICK TO START —', VIEW_W / 2, 350, 22, PALETTE.gold, 'bold', 'center');
}

function drawEnd(ctx, w) {
  const r = w.result;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const won = r && r.won;
  text(ctx, won ? '🎉 PLAZA TYCOON!' : r && r.why === 'bankrupt' ? 'OUT OF BUSINESS' : 'SO CLOSE!', VIEW_W / 2, 170, 44, won ? PALETTE.gold : PALETTE.alarm, 'bold', 'center');
  text(
    ctx,
    won
      ? `You ended Day ${FINAL_DAY} with ${money(r.cash)} — the plaza thrives!`
      : r && r.why === 'bankrupt'
        ? `The plaza went broke at ${money(r.cash)}.`
        : `You ended Day ${FINAL_DAY} with ${money(r.cash)} — short of ${money(TARGET_CASH)}.`,
    VIEW_W / 2, 210, 16, PALETTE.ink, 'normal', 'center',
  );
  text(ctx, 'Press R to play again', VIEW_W / 2, 260, 15, PALETTE.dim, 'normal', 'center');
}

// --- frame --------------------------------------------------------------

export function draw(ctx, w) {
  w._ui = {};
  drawGrass(ctx);
  drawGarden(ctx, w);
  drawWalkway(ctx);
  drawPlots(ctx, w);
  drawPeople(ctx, w);
  if (w.screen === 'title') {
    drawTitle(ctx, w);
    return;
  }
  drawHud(ctx, w);
  if (w.screen === 'play' && w.menuOpen) drawMenu(ctx, w);
  drawInspect(ctx, w);
  if (w.screen === 'report') drawReport(ctx, w);
  if (w.screen === 'end') drawEnd(ctx, w);
}
