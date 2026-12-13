// The worm: a position in cell units that glides between cells. Keyboard
// presses queue a direction (one buffered step); a mouse click queues the
// whole auto-walk path instead. Reaching a cell counts a step, wakes the fog,
// and tests the pickup and the exit.

import { canMove } from './maze.js';
import { KEY_TO_DIR } from './config.js';

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W

/** Fresh player at the start cell. cellsRef/sizeRef are set by the world. */
export function newPlayer(cx, cy) {
  return {
    x: cx, y: cy,          // current cell
    px: cx, py: cy,        // glide position, in cell units
    moving: false,         // gliding between cells?
    fromX: cx, fromY: cy,  // glide origin
    toX: cx, toY: cy,      // glide target
    t: 0,                  // glide progress 0..1
    queue: [],             // pending key steps
    path: [],              // pending auto-walk steps
    steps: 0,              // cells entered since level start
    cellsRef: null, sizeRef: 0,
  };
}

/** Ask the player to walk through the given path cells ([x, y] list). */
export function setPath(p, path) {
  p.path = path.slice(1); // first cell is where the player stands
}

/** Ask the player to step in one direction: a number 0..3 or U/R/D/L. */
export function press(p, d) {
  if (typeof d === 'string') d = KEY_TO_DIR[d];
  if (d === undefined) return;
  if (p.moving) {
    if (p.queue.length === 0) p.queue.push(d);
    return;
  }
  stepTo(p, d);
}

function stepTo(p, d) {
  const [dx, dy] = DIRS[d];
  if (!canMove(p.cellsRef, p.sizeRef, p.x, p.y, d)) return false;
  p.moving = true;
  p.fromX = p.px; p.fromY = p.py;
  p.toX = p.x + dx; p.toY = p.y + dy;
  p.t = 0;
  return true;
}

/** Advance the glide by dt seconds; returns true when a cell was entered. */
export function advance(p, dt, secondsPerCell) {
  if (!p.moving) {
    // A queued auto-walk path starts on its own: peek (do not consume) the
    // first cell, the arrival branch below shifts it once we land.
    if (p.path.length > 0) {
      const d0 = dirBetween(p.x, p.y, p.path[0][0], p.path[0][1]);
      if (d0 === null || !stepTo(p, d0)) { p.path = []; return false; }
    } else {
      return false;
    }
  }
  p.t += dt / secondsPerCell;
  if (p.t < 1) {
    const e = easeOut(p.t);
    p.px = p.fromX + (p.toX - p.fromX) * e;
    p.py = p.fromY + (p.toY - p.fromY) * e;
    return false;
  }
  // Arrived at the target cell.
  p.x = p.toX; p.y = p.toY;
  p.px = p.x; p.py = p.y;
  p.moving = false;
  p.t = 0;
  p.steps += 1;
  // Next step: the auto-walk path wins, then the queued key press.
  if (p.path.length > 0) {
    const [nx, ny] = p.path.shift();
    const d = dirBetween(p.x, p.y, nx, ny);
    if (d !== null && !stepTo(p, d)) { p.path = []; return true; }
  } else if (p.queue.length > 0) {
    const d = p.queue.shift();
    if (!stepTo(p, d)) { p.queue = []; return true; }
  }
  return true;
}

function easeOut(t) { return 1 - (1 - t) * (1 - t); }

function dirBetween(x, y, nx, ny) {
  if (nx === x + 1 && ny === y) return 1;
  if (nx === x - 1 && ny === y) return 3;
  if (ny === y + 1 && nx === x) return 2;
  if (ny === y - 1 && nx === x) return 0;
  return null;
}
