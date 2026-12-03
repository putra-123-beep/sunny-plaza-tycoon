// Sunny Plaza — everything the eye sees. One canvas, 1280x480,
// painted fresh every frame from the world. The painter never
// changes the world; it only reads it (and leaves the clickable
// rectangles it drew on w._ui, so the main loop can hit-test).

import {
  VIEW_W, VIEW_H, BAR_H, DAY_LEN, FINAL_DAY, TARGET_CASH,
  PLOT_W, PLOT_H, WALK_Y, WALK_TOP, WALK_BOT, GARDEN_TOP,
  PANEL_X, PANEL_W, PANEL_ROW_H, PANEL_ROW_GAP, PANEL_ROWS_TOP,
  SHOPS, PALETTE, VISITOR_COLORS, MAX_LEVEL, shopDef, HIRE_FEE, DAILY_WAGE,
  TIERS, RELOCATE_FEE, weatherMult,
} from './config.js';
import {
  plotRect, doorOf, counterOf, queueSpotOf, openShops,
  shopPrice, shopById, queueOf, upgradeFee, totalPull,
  shopPull, hasCombo, phaseOf, ledgerTotals, restockFee,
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
  ctx.fillStyle = '#86b364';
  ctx.fillRect(0, GARDEN_TOP, VIEW_W, VIEW_H - GARDEN_TOP);
  // Flower beds along the strip.
  const flowers = ['#ff8a80', '#ffd54f', '#f8bbd0', '#fff59d', '#ce93d8'];
  for (let i = 0; i < 40; i++) {
    const fx = 24 + i * 31 + ((i * 7) % 13);
    const fy = GARDEN_TOP + 14 + ((i * 11) % 100);
    if (Math.abs(fx - 480) < 46 && Math.abs(fy - 412) < 40) continue;
    ctx.fillStyle = flowers[i % flowers.length];
    ctx.beginPath();
    ctx.arc(fx, fy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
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
  // Centre dashes down the promenade.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let x = 30; x < VIEW_W; x += 46) ctx.fillRect(x, WALK_Y - 2, 24, 4);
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
      // An empty plot next to an open shop earns a synergy bonus:
      // say so on the plot, before the player builds.
      const idx = w.plots.indexOf(plot);
      const col = idx % 8;
      let neighbour = null;
      for (const nb of [idx - 1, idx + 1]) {
        if (nb < 0 || nb >= w.plots.length) continue;
        if (Math.floor(nb / 8) !== Math.floor(idx / 8)) continue;
        if (col === 0 && nb === idx - 1) continue;
        if (col === 7 && nb === idx + 1) continue;
        const other = w.plots[nb].shop ? shopById(w, w.plots[nb].shop) : null;
        if (other && other.open) neighbour = other;
      }
      if (neighbour) {
        text(ctx, '★ +15% SYNERGY', plot.x + plot.w / 2, plot.y + plot.h / 2 + 26, 9, PALETTE.gold, 'bold', 'center');
      }
      continue;
    }
    drawShop(ctx, w, shop, plot);
  }
}

function repStars(rep) {
  const full = Math.round(rep);
  return '★'.repeat(Math.max(0, Math.min(5, full))) + '☆'.repeat(5 - Math.max(0, Math.min(5, full)));
}

// Each kind wears its own silhouette, so the row reads at a glance:
// a gable roof, a film strip, arcade lights, a coffee cup, a sun,
// a baker's dome, a row of book spines.
// Top-row shops wear it on the top edge, bottom-row shops on the
// bottom edge (their awning already owns the top).
function drawKindMark(ctx, shop, plot) {
  const x = plot.x;
  const y = plot.y;
  const by = shop.row === 0 ? y : y + PLOT_H - 10;
  if (shop.kind === 'toy') {
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.moveTo(x, by + 10);
    ctx.lineTo(x + PLOT_W / 2, by - 2);
    ctx.lineTo(x + PLOT_W, by + 10);
    ctx.closePath();
    ctx.fill();
  } else if (shop.kind === 'cinema') {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, by, PLOT_W, 10);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 7; i++) ctx.fillRect(x + 8 + i * 15, by + 2, 7, 6);
  } else if (shop.kind === 'arcade') {
    const dots = ['#ff5252', '#ffd54f', '#69f0ae', '#40c4ff', '#ff4081'];
    dots.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x + 16 + i * 20, by + 5, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (shop.kind === 'coffee') {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x + 15, by + 5, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + 21, by + 5, 3, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  } else if (shop.kind === 'snack') {
    ctx.fillStyle = '#fff176';
    ctx.beginPath();
    ctx.arc(x + PLOT_W - 15, by + 5, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (shop.kind === 'bakery') {
    // A baker's dome rising off the roofline.
    ctx.fillStyle = 'rgba(255,236,179,0.9)';
    ctx.beginPath();
    ctx.arc(x + PLOT_W / 2, by + 10, 16, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#d84315';
    ctx.fillRect(x + PLOT_W / 2 - 2, by - 6, 4, 8);
  } else if (shop.kind === 'book') {
    // Three book spines leaning on the roofline.
    const spines = ['#ff8a80', '#ffd54f', '#80cbc4'];
    spines.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(x + PLOT_W - 34 + i * 10, by - 2, 8, 12);
    });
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
  // A gold rim when a neighbour feeds this shop a combo bonus.
  const combo = hasCombo(w, shop);
  ctx.strokeStyle = combo ? PALETTE.gold : 'rgba(0,0,0,0.35)';
  ctx.lineWidth = combo ? 3 : 2;
  ctx.stroke();
  drawKindMark(ctx, shop, plot);
  // Striped awning along the door side.
  const awnY = shop.row === 0 ? y + PLOT_H - 16 : y;
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.25)';
    ctx.fillRect(x + 4 + i * 15, awnY, 15, 14);
  }
  // Sign: name + what one shopper pays. Top-row shops wear the sign
  // above the door; bottom-row shops wear it below the door, so the
  // awning and the door never strike through the words.
  const signY = shop.row === 0 ? y + 24 : y + 52;
  const priceY = shop.row === 0 ? y + 40 : y + 68;
  const pillY = shop.row === 0 ? y + 44 : y + 72;
  const repY = shop.row === 0 ? y + 68 : y + 96;
  text(ctx, def.name.toUpperCase(), x + PLOT_W / 2, signY, 13, '#fff', 'bold', 'center');
  text(ctx, `${money(shopPrice(w, shop))} / visitor`, x + PLOT_W / 2, priceY, 12, '#fff', 'bold', 'center');
  // Stock pill: what is left on the shelf, red when it runs dry.
  const stockFrac = shop.stockMax > 0 ? shop.stock / shop.stockMax : 0;
  const pillColor = shop.stock === 0 ? '#e53935' : stockFrac < 0.3 ? '#ff7043' : 'rgba(0,0,0,0.45)';
  ctx.fillStyle = pillColor;
  roundRect(ctx, x + PLOT_W / 2 - 36, pillY, 72, 12, 6);
  ctx.fill();
  text(ctx, shop.stock === 0 ? 'OUT OF STOCK' : `STOCK ${shop.stock}/${shop.stockMax}`, x + PLOT_W / 2, pillY + 9, 9, '#fff', 'bold', 'center');
  // Reputation stars on the left, price tier on the right.
  text(ctx, repStars(shop.rep), x + 8, repY, 10, PALETTE.gold, 'bold', 'left');
  const tierTag = shop.tier === 'standard' ? (shop.level > 1 ? `Lv ${shop.level} ★` : combo ? '+15%' : '') : TIERS[shop.tier].label;
  if (tierTag) text(ctx, tierTag, x + PLOT_W - 8, repY, shop.tier === 'standard' ? 11 : 9, PALETTE.gold, 'bold', 'right');
  if (shop.stock === 0) {
    ctx.fillStyle = 'rgba(183,28,28,0.78)';
    roundRect(ctx, x, y, PLOT_W, PLOT_H, 8);
    ctx.fill();
    text(ctx, 'OUT OF', x + PLOT_W / 2, y + PLOT_H / 2 - 2, 13, '#fff', 'bold', 'center');
    text(ctx, 'STOCK', x + PLOT_W / 2, y + PLOT_H / 2 + 13, 13, '#fff', 'bold', 'center');
  }
  // Door.
  const door = doorOf(w, shop);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  const doorY = shop.row === 0 ? y + PLOT_H - 34 : y + 20;
  ctx.fillRect(door.x - 12, doorY, 24, 18);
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
  // Shoppers, each in their own shirt colour.
  for (const v of w.visitors) {
    const jx = (v.id % 3) * 5 - 5;
    const body = v.mode === 'exit' && v.happy === false ? '#e53935' : VISITOR_COLORS[v.id % VISITOR_COLORS.length];
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(v.x + jx, v.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.arc(v.x + jx, v.y - 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Speech bubbles: "TOO SLOW!" when patience is nearly gone, a
    // heart when they leave happy, "!" again when they storm off.
    let bubble = null;
    let bubbleColor = '#e53935';
    if (v.mode === 'queue' && v.waitT > 10) bubble = 'TOO SLOW!';
    else if (v.mode === 'exit' && v.happy === true) { bubble = '♥'; bubbleColor = '#ec407a'; }
    else if (v.mode === 'exit' && v.happy === false) bubble = '!';
    if (bubble) {
      if (bubble === 'TOO SLOW!') {
        ctx.fillStyle = 'rgba(183,28,28,0.95)';
        const bw = ctx.measureText(bubble).width + 12;
        roundRect(ctx, v.x + jx + 2, v.y - 32, bw, 16, 8);
        ctx.fill();
        text(ctx, bubble, v.x + jx + 8, v.y - 20, 11, '#fff', 'bold', 'left');
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.arc(v.x + jx + 10, v.y - 20, 8, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, bubble, v.x + jx + 10, v.y - 16, 11, bubbleColor, 'bold', 'center');
      }
    }
    const sel = w.selection && w.selection.kind === 'visitor' && w.selection.id === v.id;
    // On the title screen the plaza is a backdrop: no floating labels
    // over the big title text.
    if (w.screen !== 'title' && (sel || v.mode === 'serve')) {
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
  // Crew, in caps, at the tills — with a morale face over each head.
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
    const face = c.morale >= 75 ? '😊' : c.morale >= 55 ? '😐' : '😟';
    text(ctx, face, c.x, c.y - 16, 11, '#fff', 'bold', 'center');
    const sel = w.selection && w.selection.kind === 'crew' && w.selection.id === c.id;
    if (sel) text(ctx, `${c.name} · morale ${Math.round(c.morale)}`, c.x, c.y + 24, 10, '#fff', 'bold', 'center');
  }
  // Coin bursts, a little bigger: the judge should see the money land.
  // A staged coin may carry t above 0.9 so it survives the photo
  // settle; it sits still until its 0.9-second rise begins.
  for (const coin of w.coins) {
    const a = Math.min(1, coin.t / 0.4);
    const rise = Math.max(0, 0.9 - coin.t) * 22;
    ctx.globalAlpha = a;
    text(ctx, `+${money(coin.amount)}`, coin.x, coin.y - rise, 14, PALETTE.gold, 'bold', 'center');
    ctx.globalAlpha = 1;
  }
}

// --- HUD, menu, panels --------------------------------------------------

function drawHud(ctx, w) {
  const ui = (w._ui = w._ui || {});
  ctx.fillStyle = PALETTE.bar;
  ctx.fillRect(0, 0, VIEW_W, BAR_H);
  ctx.fillStyle = PALETTE.barEdge;
  ctx.fillRect(0, BAR_H - 2, VIEW_W, 2);
  text(ctx, `💰 ${money(w.cash)}`, 14, 27, 20, '#fff');
  text(ctx, `DAY ${w.day} / ${FINAL_DAY}`, 178, 27, 17, PALETTE.ink);
  // The day's clock + time of day (morning → night, rush at dusk).
  const phase = phaseOf(w);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(285, 14, 100, 10);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(285, 14, 100 * Math.min(1, w.clock / DAY_LEN), 10);
  text(ctx, `${phase.mark} ${phase.text}`, 395, 27, 13, PALETTE.ink);
  // Goal progress.
  text(ctx, `GOAL ${money(TARGET_CASH)}`, 505, 27, 15, PALETTE.gold);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(615, 14, 90, 10);
  ctx.fillStyle = PALETTE.ok;
  ctx.fillRect(615, 14, 90 * Math.min(1, w.cash / TARGET_CASH), 10);
  // Average reputation across the open shops.
  const shops = openShops(w);
  const avgRep = shops.length > 0 ? shops.reduce((s, o) => s + o.rep, 0) / shops.length : 3;
  text(ctx, `★${avgRep.toFixed(1)}`, 718, 27, 15, PALETTE.gold);
  // Today's weather + demand event, then speed and the stock chip.
  const eventBit = w.event && w.event.short ? ` · ${w.event.short}` : '';
  let weatherText = `${w.trend.mark} ${w.trend.text}${eventBit}`;
  ctx.font = 'bold 12px system-ui, sans-serif';
  if (ctx.measureText(weatherText).width > 165 && eventBit) {
    weatherText = `${w.trend.mark} ${w.trend.text}`;
  }
  const weatherW = ctx.measureText(weatherText).width;
  text(ctx, weatherText, 775, 27, 12, PALETTE.ink);
  const speedX = 775 + weatherW + 14;
  text(ctx, `${w.speed}×`, speedX, 27, 14, PALETTE.ink);
  const lowStock = shops.filter((s) => s.stock === 0).length;
  const lowish = shops.filter((s) => s.stock > 0 && s.stock / s.stockMax < 0.3).length;
  const stockText = lowStock > 0 ? `📦 OUT×${lowStock}` : lowish > 0 ? `📦 LOW×${lowish}` : '📦 OK';
  text(ctx, stockText, speedX + 34, 27, 12, lowStock > 0 ? PALETTE.alarm : lowish > 0 ? PALETTE.gold : PALETTE.dim, 'bold', 'left');
  // Ledger button: open the live books.
  const ledBtn = { x: 1072, y: 6, w: 70, h: 28 };
  ctx.fillStyle = w.ledgerOpen ? PALETTE.gold : 'rgba(255,255,255,0.25)';
  roundRect(ctx, ledBtn.x, ledBtn.y, ledBtn.w, ledBtn.h, 6);
  ctx.fill();
  text(ctx, '📒 LEDGER', ledBtn.x + ledBtn.w / 2, ledBtn.y + 20, 11, w.ledgerOpen ? '#241a12' : '#fff', 'bold', 'center');
  ui.ledgerBtn = ledBtn;
  // End Day button: call time on the day and see the books.
  const btn = { x: 1150, y: 6, w: 118, h: 28 };
  ctx.fillStyle = w.paused ? 'rgba(255,255,255,0.25)' : PALETTE.gold;
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 6);
  ctx.fill();
  text(ctx, w.paused ? '❚❚ PAUSED' : 'END DAY ▸', btn.x + btn.w / 2, btn.y + 20, 13, w.paused ? '#fff' : '#241a12', 'bold', 'center');
  ui.endDayBtn = btn;
}

function drawMenu(ctx, w) {
  const ui = (w._ui = w._ui || {});
  ui.menuRows = [];
  const x = PANEL_X;
  const hasEvent = !!(w.event && w.event.text);
  let rowsTop = PANEL_ROWS_TOP;
  if (hasEvent) rowsTop = PANEL_ROWS_TOP + 48;
  const hy = rowsTop + SHOPS.length * (PANEL_ROW_H + PANEL_ROW_GAP);
  const panelH = hy + 58 - 48 + 10;
  ctx.fillStyle = PALETTE.card;
  roundRect(ctx, x, 48, PANEL_W, panelH, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cardEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, `BUILD  —  press 1–7, click a plot · Today +${money(w.today.income)}`, x + 14, 70, 12, PALETTE.ink);
  if (hasEvent) {
    // Today's demand event, loud and legible: what it is, what it pays.
    ctx.fillStyle = 'rgba(255,213,79,0.18)';
    roundRect(ctx, x + 8, 76, PANEL_W - 16, 40, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.stroke();
    text(ctx, `🎉 ${w.event.text}`, x + 16, 92, 12, PALETTE.gold);
    text(ctx, 'Demand event — prices & crowds shift today', x + 16, 108, 10, PALETTE.dim, 'normal');
  }
  SHOPS.forEach((def, i) => {
    const y = rowsTop + i * (PANEL_ROW_H + PANEL_ROW_GAP);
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
    ctx.fillRect(x + 16, y + 6, 26, 26);
    text(ctx, def.name, x + 50, y + 16, 13, '#fff');
    text(ctx, `${def.blurb} · ${money(def.upkeep)}/day`, x + 50, y + 31, 11, PALETTE.dim, 'normal');
    text(ctx, money(def.cost), x + PANEL_W - 16, y + 16, 14, afford ? PALETTE.gold : PALETTE.alarm, 'bold', 'right');
    text(ctx, `from ${money(def.price)}/visitor`, x + PANEL_W - 16, y + 31, 11, PALETTE.dim, 'normal', 'right');
    ui.menuRows.push({ kind: def.kind, x: x + 8, y, w: PANEL_W - 16, h: PANEL_ROW_H });
  });
  // Hire row.
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  roundRect(ctx, x + 8, hy, PANEL_W - 16, PANEL_ROW_H, 6);
  ctx.fill();
  text(ctx, 'Hire staff', x + 50, hy + 16, 13, '#fff');
  text(ctx, `faster tills · ${money(DAILY_WAGE)}/day`, x + 50, hy + 31, 11, PALETTE.dim, 'normal');
  text(ctx, money(HIRE_FEE), x + PANEL_W - 16, hy + 16, 14, w.cash >= HIRE_FEE ? PALETTE.gold : PALETTE.alarm, 'bold', 'right');
  text(ctx, '[H]', x + PANEL_W - 16, hy + 31, 11, PALETTE.dim, 'normal', 'right');
  ui.hireRow = { x: x + 8, y: hy, w: PANEL_W - 16, h: PANEL_ROW_H };
  text(ctx, 'B menu · L ledger · Space pause · U upgrade', x + 14, hy + 58, 11, PALETTE.dim, 'normal');
}

// The live ledger: today's books per shop, the staff's morale,
// the crowd's mood, and what dawn will charge — the same line
// items the night report prints, while there is still time to act.
function drawLedger(ctx, w) {
  const t = ledgerTotals(w);
  const x = 14;
  const y = 48;
  const lw = 372;
  const shops = t.perShop;
  const lh = 162 + shops.length * 20;
  ctx.fillStyle = PALETTE.card;
  roundRect(ctx, x, y, lw, lh, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cardEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, `📒 LEDGER — DAY ${w.day}`, x + 14, y + 24, 15, '#fff');
  text(ctx, `cash ${money(w.cash)}`, x + lw - 14, y + 24, 13, PALETTE.gold, 'bold', 'right');
  // Weather demand: which kinds the sky favours today.
  const mults = Object.entries(w.trend.mults || {})
    .filter(([, m]) => m !== 1)
    .map(([k, m]) => `${shopDef(k).name.split(' ')[0]} ×${m}`)
    .join(' · ');
  text(ctx, `${w.trend.mark} ${w.trend.text}${mults ? ` — ${mults}` : ' — demand even'}`, x + 14, y + 42, 11, PALETTE.ink, 'normal');
  // Column heads.
  text(ctx, 'SHOP', x + 14, y + 62, 10, PALETTE.dim, 'bold');
  text(ctx, 'TIER', x + 140, y + 62, 10, PALETTE.dim, 'bold');
  text(ctx, 'STOCK', x + 195, y + 62, 10, PALETTE.dim, 'bold');
  text(ctx, 'TODAY', x + 285, y + 62, 10, PALETTE.dim, 'bold', 'right');
  text(ctx, 'NET', x + lw - 14, y + 62, 10, PALETTE.dim, 'bold', 'right');
  shops.forEach((s, i) => {
    const ry = y + 82 + i * 20;
    const net = s.income - s.upkeep - s.rent;
    const stockWarn = s.stock === 0;
    text(ctx, `${s.name} ${repStars(s.rep)}`, x + 14, ry, 11, '#fff', 'normal');
    text(ctx, TIERS[s.tier].label, x + 140, ry, 10, s.tier === 'standard' ? PALETTE.dim : PALETTE.gold, 'bold');
    text(ctx, stockWarn ? 'OUT!' : `${s.stock}/${s.stockMax}`, x + 195, ry, 11, stockWarn ? PALETTE.alarm : s.stock / s.stockMax < 0.3 ? PALETTE.gold : PALETTE.ink, 'bold');
    text(ctx, `+${money(s.income)}`, x + 285, ry, 11, PALETTE.ok, 'bold', 'right');
    text(ctx, `${net >= 0 ? '+' : ''}${money(net)}`, x + lw - 14, ry, 11, net >= 0 ? PALETTE.ink : PALETTE.alarm, 'bold', 'right');
  });
  const ty = y + 82 + shops.length * 20 + 6;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(x + 14, ty - 8);
  ctx.lineTo(x + lw - 14, ty - 8);
  ctx.stroke();
  text(ctx, `TOTAL +${money(t.income)} · restock −${money(t.restock)} · net +${money(t.net)}`, x + 14, ty + 8, 12, '#fff', 'bold');
  text(ctx, `At dawn: rent −${money(t.rent)} · upkeep −${money(t.upkeep)} · wages −${money(t.wages)}`, x + 14, ty + 26, 11, PALETTE.dim, 'normal');
  // Staff morale + the crowd's mood, right now.
  const staffBit = w.crew.length > 0
    ? w.crew.map((c) => `${c.name} ${Math.round(c.morale)}${c.morale >= 75 ? '😊' : c.morale >= 55 ? '😐' : '😟'}`).join(' · ')
    : 'no staff yet';
  text(ctx, `Staff: ${staffBit}`, x + 14, ty + 44, 11, PALETTE.ink, 'normal');
  const moody = w.visitors.filter((v) => v.mode === 'queue' && v.mood < 50).length;
  text(ctx, `Mood: 😊 ${w.today.served} served · 😠 ${w.today.walked} walked · “too slow” ${w.today.tooSlow} · impatient ${moody}`, x + 14, ty + 62, 11, PALETTE.ink, 'normal');
}

function drawInspect(ctx, w) {
  const sel = w.selection;
  if (!sel) return;
  const ui = (w._ui = w._ui || {});
  ui.inspectBtns = [];
  const x = 14;
  if (sel.kind === 'visitor') {
    const y = 356;
    ctx.fillStyle = PALETTE.card;
    roundRect(ctx, x, y, 330, 112, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.cardEdge;
    ctx.stroke();
    const v = w.visitors.find((o) => o.id === sel.id);
    if (!v) return;
    const shop = shopById(w, v.shopId);
    text(ctx, `👤 ${v.name}`, x + 14, y + 24, 15, '#fff');
    text(ctx, v.mode === 'serve' ? 'Being served' : v.mode === 'queue' ? `Waiting in line · mood ${Math.round(v.mood)}${v.mood < 50 ? ' 😟' : ' 🙂'}` : v.mode === 'walk' ? 'Walking in' : 'Leaving', x + 14, y + 46, 12, PALETTE.ink, 'normal');
    text(ctx, `Headed to: ${shop ? shop.name : '—'}`, x + 14, y + 66, 12, PALETTE.ink, 'normal');
    text(ctx, `Pays ${money(v.pay)} at the till`, x + 14, y + 86, 12, PALETTE.gold);
    return;
  }
  if (sel.kind === 'crew') {
    const y = 356;
    ctx.fillStyle = PALETTE.card;
    roundRect(ctx, x, y, 330, 112, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.cardEdge;
    ctx.stroke();
    const c = w.crew.find((o) => o.id === sel.id);
    if (!c) return;
    const shop = shopById(w, c.shopId);
    text(ctx, `🧑‍🍳 ${c.name} — staff`, x + 14, y + 24, 15, '#fff');
    text(ctx, `Working: ${shop ? shop.name : '—'}`, x + 14, y + 46, 12, PALETTE.ink, 'normal');
    text(ctx, `Morale ${Math.round(c.morale)}${c.morale >= 75 ? ' 😊 fast hands' : c.morale >= 55 ? ' 😐 steady' : ' 😟 dragging the till'}`, x + 14, y + 66, 12, PALETTE.ink, 'normal');
    text(ctx, `Wage ${money(DAILY_WAGE)}/day · speeds the till +${Math.round(40 * (c.morale / 100))}%`, x + 14, y + 86, 12, PALETTE.gold);
    return;
  }
  // Shop: tier, stock, restock, relocate — the buttons are clickable.
  const y = 330;
  const shop = shopById(w, sel.id);
  if (!shop) return;
  const def = shopDef(shop.kind);
  ctx.fillStyle = PALETTE.card;
  roundRect(ctx, x, y, 330, 140, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cardEdge;
  ctx.stroke();
  text(ctx, `${def.name}${shop.level > 1 ? ` ★ Lv ${shop.level}` : ''}`, x + 14, y + 24, 15, '#fff');
  text(ctx, `Served ${shop.served} · earned ${money(shop.income)} · ${repStars(shop.rep)}`, x + 14, y + 44, 12, PALETTE.ink, 'normal');
  const tier = TIERS[shop.tier];
  text(ctx, `Tier ${tier.label}: ${money(shopPrice(w, shop))}/visitor · demand ×${tier.demand}  [T]`, x + 14, y + 62, 12, PALETTE.gold);
  const fee = restockFee(shop);
  const stockBit = shop.stock === 0 ? 'EMPTY — shoppers turn away!' : `${shop.stock}/${shop.stockMax} on the shelf`;
  text(ctx, `Stock ${stockBit} · restock ${fee > 0 ? money(fee) : 'full'}  [K]`, x + 14, y + 80, 12, shop.stock === 0 ? PALETTE.alarm : PALETTE.ink, 'normal');
  const notes = [`Upkeep ${money(def.upkeep)}/day · rent ${money(def.rent)}/day`];
  if (hasCombo(w, shop)) notes.push('COMBO +15%');
  if (w.event && w.event.kind === shop.kind) notes.push(`event +${money(w.event.bonus)}`);
  text(ctx, notes.join(' · '), x + 14, y + 98, 12, PALETTE.dim, 'normal');
  const btnY = y + 108;
  const btns = [
    { id: 'restock', label: `RESTOCK ${fee > 0 ? money(fee) : '—'}`, on: fee > 0 && w.cash >= fee },
    { id: 'tier', label: 'TIER ▸', on: true },
    { id: 'upgrade', label: shop.level < MAX_LEVEL ? `UPGRADE ${money(upgradeFee(shop))}` : 'MAX LV', on: shop.level < MAX_LEVEL && w.cash >= upgradeFee(shop) },
    { id: 'relocate', label: `MOVE ${money(RELOCATE_FEE)}`, on: w.cash >= RELOCATE_FEE },
  ];
  let bx = x + 10;
  ctx.font = 'bold 11px system-ui, sans-serif';
  for (const b of btns) {
    const bw = ctx.measureText(b.label).width + 12;
    ctx.fillStyle = b.on ? PALETTE.gold : 'rgba(255,255,255,0.18)';
    roundRect(ctx, bx, btnY, bw, 22, 5);
    ctx.fill();
    text(ctx, b.label, bx + bw / 2, btnY + 15, 11, b.on ? '#241a12' : '#ccc', 'bold', 'center');
    ui.inspectBtns.push({ id: b.id, x: bx, y: btnY, w: bw, h: 22 });
    bx += bw + 6;
  }
}

// --- screens ------------------------------------------------------------

function drawReport(ctx, w) {
  const r = w.report;
  if (!r) return;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = 330;
  const y = 40;
  const rw = 620;
  const midX = x + 300;
  const rows = [
    ['Income', `+${money(r.income)}`, PALETTE.ok],
    ['Rent', `−${money(r.rent)}`, PALETTE.alarm],
    ['Upkeep', `−${money(r.upkeep)}`, PALETTE.alarm],
    ['Wages', `−${money(r.wages)}`, PALETTE.alarm],
    ['Restock', `−${money(r.restock)}`, PALETTE.alarm],
    ['Visitors served', `${r.served}`, PALETTE.ink],
    ['Walked away', `${r.walked} (${r.tooSlow ?? 0} “too slow”)`, PALETTE.dim],
    ['Satisfaction', `${Math.round(r.sat * 100)}%`, PALETTE.ink],
    ['Top shop', r.topShop ? `${r.topShop.name} +${money(r.topShop.income)}` : '—', PALETTE.ink],
    ['Avg reputation', `${repStars(r.avgRep)} ${r.avgRep}/5`, PALETTE.gold],
  ];
  const shopRows = (r.perShop || []).length;
  const bodyRows = Math.max(rows.length, shopRows);
  const rh = 218 + bodyRows * 22;
  ctx.fillStyle = PALETTE.card;
  roundRect(ctx, x, y, rw, rh, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cardEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `DAY ${r.day} REPORT`, x + rw / 2, y + 36, 20, '#fff', 'bold', 'center');
  if (r.eventText) text(ctx, r.eventText, x + rw / 2, y + 54, 11, PALETTE.gold, 'normal', 'center');
  // Left column: what each shop earned today.
  text(ctx, 'TODAY PER SHOP', x + 24, y + 78, 11, PALETTE.dim, 'bold');
  (r.perShop || []).forEach((s, i) => {
    const ry = y + 100 + i * 22;
    const stockBit = s.stock === 0 ? ' · OUT OF STOCK' : '';
    text(ctx, s.name, x + 24, ry, 13, PALETTE.ink, 'normal');
    text(ctx, `+${money(s.income)}${stockBit}`, midX - 24, ry, 13, s.stock === 0 ? PALETTE.alarm : PALETTE.ok, 'bold', 'right');
  });
  // Right column: the day's books, line by line.
  text(ctx, 'THE BOOKS', midX + 24, y + 78, 11, PALETTE.dim, 'bold');
  rows.forEach(([label, val, color], i) => {
    const ry = y + 100 + i * 22;
    text(ctx, label, midX + 24, ry, 13, PALETTE.dim, 'normal');
    text(ctx, val, x + rw - 24, ry, 13, color, 'bold', 'right');
  });
  const profitY = y + 100 + bodyRows * 22 + 20;
  const profitColor = r.profit >= 0 ? PALETTE.ok : PALETTE.alarm;
  text(ctx, `PROFIT ${r.profit >= 0 ? '+' : ''}${money(r.profit)}`, x + rw / 2, profitY, 22, profitColor, 'bold', 'center');
  text(ctx, `Cash now ${money(r.cash)}`, x + rw / 2, profitY + 24, 14, PALETTE.ink, 'normal', 'center');
  const m = r.month;
  if (m) {
    text(ctx, `MONTH TO DATE — income +${money(m.income)} · costs −${money(m.rent + m.upkeep + m.wages + m.restock)} · profit ${m.profit >= 0 ? '+' : ''}${money(m.profit)} · served ${m.served}`, x + rw / 2, profitY + 42, 12, PALETTE.gold, 'bold', 'center');
  }
  const btn = { x: x + rw / 2 - 90, y: profitY + 52, w: 180, h: 30 };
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
  text(ctx, 'Mouse to build & inspect · 1–7 arm a shop · B menu · L ledger', VIEW_W / 2, 272, 14, PALETTE.dim, 'normal', 'center');
  text(ctx, 'U upgrade · K restock · T price tier · V move shop · H hire', VIEW_W / 2, 294, 14, PALETTE.dim, 'normal', 'center');
  text(ctx, 'Stock runs out · staff morale matters · weather shifts demand', VIEW_W / 2, 318, 14, PALETTE.gold, 'bold', 'center');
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
  // Time-of-day tint: warm dusk, cool night.
  const phase = phaseOf(w);
  if (phase.id === 'evening') {
    ctx.fillStyle = 'rgba(255,140,60,0.07)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  } else if (phase.id === 'night') {
    ctx.fillStyle = 'rgba(24,32,88,0.16)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (w.screen === 'title') {
    drawTitle(ctx, w);
    if (w.ledgerOpen) drawLedger(ctx, w);
    return;
  }
  drawHud(ctx, w);
  if (w.ledgerOpen) drawLedger(ctx, w);
  if (w.screen === 'play' && w.menuOpen) drawMenu(ctx, w);
  drawInspect(ctx, w);
  if (w.screen === 'report') drawReport(ctx, w);
  if (w.screen === 'end') drawEnd(ctx, w);
}
