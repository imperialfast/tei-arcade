import { newWorld, startLevel, advanceScreen, tick, SCREEN_PLAY, SCREEN_DONE, SCREEN_CLEAR } from './glowworm/src/world.js';
import { bfsPath } from './glowworm/src/path.js';
import { setPath, press } from './glowworm/src/player.js';

function kick(p) {
  // start the glide on the first path cell (the game's tick only advances while moving)
  if (!p.moving && p.path.length > 0) {
    const [nx, ny] = p.path[0];
    const d = (nx === p.x + 1) ? 1 : (nx === p.x - 1) ? 3 : (ny === p.y + 1) ? 2 : 0;
    press(p, d);
  }
}

function run(seed) {
  const w = newWorld(seed);
  startLevel(w, 0);
  let guard = 0, viaPickup = false;
  while (w.screen !== SCREEN_CLEAR && guard++ < 400000) {
    if (w.screen !== SCREEN_PLAY) { advanceScreen(w); continue; }
    const p = w.player;
    if (!p.moving && (!p.path || p.path.length === 0)) {
      let path = null;
      if (!w.pickupTaken && w.pickup && !viaPickup) {
        const a = bfsPath(w.cells, w.size, p.x, p.y, w.pickup[0], w.pickup[1]);
        const b = bfsPath(w.cells, w.size, w.pickup[0], w.pickup[1], w.exit[0], w.exit[1]);
        if (a && b && a.length > 1 && b.length > 1) { path = a.concat(b.slice(1)); viaPickup = true; }
      }
      if (!path) path = bfsPath(w.cells, w.size, p.x, p.y, w.exit[0], w.exit[1]);
      if (path && path.length > 1) { setPath(p, path); kick(p); }
    }
    tick(w, 0.016, null);
  }
  if (w.screen !== SCREEN_CLEAR) return null;
  return { seed, totalSteps: w.totalSteps, score: Math.max(1, 2000 - w.totalSteps) };
}
const out = [];
for (let s = 7; s < 47; s++) { const r = run(s); if (r) out.push(r); }
out.sort((a, b) => b.score - a.score);
console.log(JSON.stringify(out));
