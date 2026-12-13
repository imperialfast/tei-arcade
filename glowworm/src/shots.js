// The shot director: deterministic playthroughs used by main.js in shot mode.
// Every shot is fully reproducible from (scene, seed): same maze, same walk,
// same frame clock. The autopilot presses keys through the normal tick path,
// so the screenshots show exactly what a player would see.

import { newWorld, startLevel, revealAround, tick, autoWalk, advanceScreen, SCREEN_CLEAR, SCREEN_TITLE, SCREEN_DONE } from './world.js';
import { bfsPath, bfsOrder } from './path.js';
import { canMove } from './maze.js';

const DIR_BY_VEC = { '0,-1': 'U', '1,0': 'R', '0,1': 'D', '-1,0': 'L' };
const DIR_INDEX = { '0,-1': 0, '1,0': 1, '0,1': 2, '-1,0': 3 }; // N E S W

/**
 * Run the world until the player rests on the given cell (or the budget runs
 * out). Feeds keys through tick() like a human would.
 */
function walkTo(w, tx, ty, budget) {
  let n = 0;
  while (n < budget) {
    n += 1;
    const x = w.player.x;
    const y = w.player.y;
    if (x === tx && y === ty) return n;
    const vec = (tx - x) + ',' + (ty - y);
    if (!canMove(w.cells, w.size, x, y, DIR_INDEX[vec])) return n; // should not happen on a path
    // Press only when at rest, so the one-step buffer never queues an extra
    // cell and the walk stays exactly on the path.
    if (!w.player.moving) tick(w, 0.05, DIR_BY_VEC[vec]);
    tick(w, 0.05, null);
  }
  return n;
}

/** Follow a list of [x,y] waypoints one step at a time. */
function followPath(w, path, from, to, budget) {
  let n = 0;
  for (let i = from; i < to && n < budget; i += 1) {
    const [tx, ty] = path[i];
    n += walkTo(w, tx, ty, budget - n);
  }
  return n;
}

/**
 * Build a finished world for a scene:
 *   start    title screen (logo over a dim preview maze)
 *   preview  level 2, partway in, mouse auto-walk preview shown
 *   play     level 3, standing just before the ghost-light pickup (orb lit)
 *   end      level 3, cleared: full map revealed + rating panel
 */
export function stageShot(scene, seed) {
  const w = newWorld(seed);
  if (scene === 'start') {
    return w; // newWorld already sits on the title over level 0
  }

  if (scene === 'play') {
    startLevel(w, 2);
    revealAround(w);
    const order = bfsOrder(w.cells, w.size, 0, 0);
    const pk = w.pickup;
    // Walk to the cell just before the pickup along the shortest path, so
    // the orb sits in the light, uncollected.
    const idx = order.findIndex((c) => c[0] === pk[0] && c[1] === pk[1]);
    const stop = order[idx - 1];
    const path = bfsPath(w.cells, w.size, 0, 0, stop[0], stop[1]);
    followPath(w, path, 0, path.length, 4000);
    tick(w, 0.05, null);
    return w;
  }

  if (scene === 'preview') {
    startLevel(w, 1);
    revealAround(w);
    const path = bfsPath(w.cells, w.size, 0, 0, w.exit[0], w.exit[1]);
    const part = Math.max(2, Math.floor(path.length * 0.3));
    followPath(w, path, 0, part, 4000);
    const target = path[Math.min(part + 8, path.length - 1)];
    autoWalk(w, target[0], target[1]);
    tick(w, 0.05, null);
    return w;
  }

  if (scene === 'end') {
    // The full run: all five mazes autopiloted from the title, ending on the
    // ALL CLEAR panel with the whole final map lit up.
    let guard = 0;
    while (guard < 60000 && w.screen !== SCREEN_CLEAR) {
      guard += 1;
      if (w.screen === SCREEN_TITLE || w.screen === SCREEN_DONE) {
        advanceScreen(w);
        continue;
      }
      if (w.player.x === w.exit[0] && w.player.y === w.exit[1]) {
        tick(w, 0.05, null);
        continue;
      }
      const path = bfsPath(w.cells, w.size, w.player.x, w.player.y, w.exit[0], w.exit[1]);
      if (!path || path.length < 2) { forceFinish(w); continue; }
      const nx = path[1];
      if (!w.player.moving) {
        tick(w, 0.05, DIR_BY_VEC[(nx[0] - w.player.x) + ',' + (nx[1] - w.player.y)]);
      }
      tick(w, 0.05, null);
    }
    if (w.screen !== SCREEN_CLEAR) throw new Error('full run did not reach ALL CLEAR');
    revealAll(w); // the whole map, remembered
    return w;
  }

  throw new Error('unknown scene ' + scene);
}

function forceFinish(w) {
  let n = 0;
  while (n < 4000 && w.screen === 'play') {
    n += 1;
    if (w.player.x === w.exit[0] && w.player.y === w.exit[1]) { tick(w, 0.05, null); break; }
    const path = bfsPath(w.cells, w.size, w.player.x, w.player.y, w.exit[0], w.exit[1]);
    if (!path || path.length < 2) break;
    const [tx, ty] = path[1];
    const vec = (tx - w.player.x) + ',' + (ty - w.player.y);
    if (!w.player.moving) tick(w, 0.05, DIR_BY_VEC[vec]);
    tick(w, 0.05, null);
  }
}

function revealAll(w) {
  for (let y = 0; y < w.size; y += 1)
    for (let x = 0; x < w.size; x += 1)
      w.fog.seen[y][x] = true;
}
