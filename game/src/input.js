// Keyboard + pointer, kept apart from the sim: this file only
// gathers what the player did, as one-shot flags the main loop
// drains once per frame. Nothing here knows about shops or money.

// Keys the game answers to. The loop reads them through drain().
const KEY_ACTIONS = {
  '1': 'arm-snack',
  '2': 'arm-coffee',
  '3': 'arm-bakery',
  '4': 'arm-toy',
  '5': 'arm-book',
  '6': 'arm-arcade',
  '7': 'arm-cinema',
  b: 'toggle-menu',
  B: 'toggle-menu',
  ' ': 'toggle-pause',
  ArrowUp: 'speed-up',
  ArrowDown: 'speed-down',
  u: 'upgrade',
  U: 'upgrade',
  h: 'hire',
  H: 'hire',
  r: 'hire',
  R: 'hire',
  k: 'restock',
  K: 'restock',
  t: 'cycle-tier',
  T: 'cycle-tier',
  l: 'toggle-ledger',
  L: 'toggle-ledger',
  v: 'arm-relocate',
  V: 'arm-relocate',
  m: 'toggle-mute',
  M: 'toggle-mute',
  Escape: 'cancel',
};

export function bindInput(canvas) {
  const clicks = [];
  const keys = [];

  canvas.addEventListener('pointerdown', (ev) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height),
      button: ev.button,
    });
  });

  window.addEventListener('keydown', (ev) => {
    const action = KEY_ACTIONS[ev.key];
    if (!action) return;
    // Space scrolls the page and arrows move it; the game owns them.
    if (ev.key === ' ' || ev.key.startsWith('Arrow')) ev.preventDefault();
    keys.push(action);
  });

  // The loop calls these once per frame; each event is seen once.
  return {
    drainClicks() {
      return clicks.splice(0, clicks.length);
    },
    drainKeys() {
      return keys.splice(0, keys.length);
    },
  };
}
