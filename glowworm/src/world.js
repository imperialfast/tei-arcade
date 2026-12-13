// The whole game state and its one tick: screens (title, play, level done,
// all clear), the level, the worm, the fog, the clock, the pickup and the
// rating. Everything the renderer needs is read off this object.

import { LEVELS, LIGHT, GHOST_LIGHT, MOVE } from './config.js';
import { buildLevel } from './levels.js';
import { newPlayer, advance, press, setPath } from './player.js';
import { newFog, visibleNow, remember } from './fog.js';
import { bfsPath } from './path.js';
import { makeRng, pick } from './rng.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_DONE = 'done';
export const SCREEN_CLEAR = 'clear';

/** Fresh world: a seed picks every maze, the title screen shows first. */
export function newWorld(seed) {
  const w = {
    seed,
    screen: SCREEN_TITLE,
    level: 0,
    cells: null, size: 0, par: 0, exit: [0, 0], pickup: null, pickupTaken: false,
    player: null, fog: null,
    time: 0,          // seconds since this level started
    totalTime: 0,     // seconds across all finished levels
    totalSteps: 0,
    ghost: 0,         // seconds of ghost light left
    doneInfo: null,   // { time, steps, par, rating }
    clear: false,
    trail: [],        // recent glide positions for the light trail
    pathPreview: [],  // auto-walk path the mouse set, for drawing
  };
  startLevel(w, 0);
  w.screen = SCREEN_TITLE; // the first frame is the title, not a run
  return w;
}

export function startLevel(w, i) {
  w.level = i;
  const lv = buildLevel(i, w.seed);
  w.cells = lv.cells; w.size = lv.size; w.par = lv.par;
  w.exit = lv.exit; w.pickup = lv.pickup; w.pickupTaken = false;
  w.player = newPlayer(0, 0);
  w.player.cellsRef = w.cells;
  w.player.sizeRef = w.size;
  w.fog = newFog(w.size);
  revealAround(w);
  w.time = 0;
  w.ghost = 0;
  w.doneInfo = null;
  w.trail = [];
  w.pathPreview = [];
  w.screen = SCREEN_PLAY;
}

export function revealAround(w) {
  const p = w.player;
  const radius = w.ghost > 0 ? w.size : LIGHT.radius;
  const vis = visibleNow(w.cells, w.size, Math.round(p.px), Math.round(p.py), radius, radius >= w.size ? 0 : LIGHT.corridor);
  remember(w.fog, vis);
}

/** Rate a finished run: steps against par. */
export function rating(steps, par) {
  if (par === 0) return 'S';
  const r = steps / par;
  if (r <= 1.05) return 'S';
  if (r <= 1.3) return 'A';
  if (r <= 1.7) return 'B';
  return 'C';
}

/**
 * One tick. keyPress: a direction pressed this tick (a number 0..3 or
 * U/R/D/L; the player's buffer handles the rest). Returns nothing; mutates
 * in place so the renderer sees the result.
 */
export function tick(w, dt, keyPress) {
  if (w.screen !== SCREEN_PLAY) return;
  w.time += dt;
  if (w.ghost > 0) w.ghost = Math.max(0, w.ghost - dt);
  if (keyPress !== null && keyPress !== undefined) press(w.player, keyPress);
  const entered = advance(w.player, dt, MOVE.secondsPerCell);
  if (entered) onCellEntered(w);
  revealAround(w);
  // The trail keeps the last few glide positions for the renderer.
  w.trail.push([w.player.px, w.player.py]);
  if (w.trail.length > 6) w.trail.shift();
}

function onCellEntered(w) {
  const p = w.player;
  if (!w.pickupTaken && w.pickup && p.x === w.pickup[0] && p.y === w.pickup[1]) {
    w.pickupTaken = true;
    w.ghost = GHOST_LIGHT.seconds;
    return;
  }
  if (p.x === w.exit[0] && p.y === w.exit[1]) finishLevel(w);
}

export function finishLevel(w) {
  w.doneInfo = {
    time: w.time,
    steps: w.player.steps,
    par: w.par,
    rating: rating(w.player.steps, w.par),
  };
  w.totalTime += w.time;
  w.totalSteps += w.player.steps;
  w.clear = w.level + 1 >= LEVELS.length;
  w.screen = w.clear ? SCREEN_CLEAR : SCREEN_DONE;
}

/** From done: next level. From clear: back to the title with fresh mazes. */
export function advanceScreen(w) {
  if (w.screen === SCREEN_DONE) startLevel(w, w.level + 1);
  else if (w.screen === SCREEN_CLEAR) { w.seed = (w.seed * 16807) % 2147483647; startLevel(w, 0); w.screen = SCREEN_TITLE; }
  else if (w.screen === SCREEN_TITLE) startLevel(w, 0);
}

/**
 * Mouse auto-walk: from the worm's cell to the clicked cell, if it is inside
 * the board and reachable. Sets the path and the preview the renderer draws.
 */
export function autoWalk(w, tx, ty) {
  if (w.screen !== SCREEN_PLAY) return false;
  const p = w.player;
  if (tx < 0 || ty < 0 || tx >= w.size || ty >= w.size) return false;
  const path = bfsPath(w.cells, w.size, p.x, p.y, tx, ty);
  if (!path || path.length < 2) return false;
  setPath(p, path);
  w.pathPreview = path.slice(1);
  return true;
}

/** Cancel the auto-walk (pressing a direction takes over). */
export function clearPath(w) {
  w.player.path = [];
  w.pathPreview = [];
}
