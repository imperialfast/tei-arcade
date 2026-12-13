// Maze generation: a recursive backtracker (a depth-first carving) gives a
// perfect maze with no loops; braiding then knocks a share of dead-end walls
// down so the deeper levels offer real route choices.

import { makeRng, pick } from './rng.js';

const N = 0, E = 1, S = 2, W = 3;
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const OPP = [S, W, N, E];

/** One cell: x, y, and four walls (true = a wall stands there). */
export function newCell(x, y) {
  return { x, y, walls: [true, true, true, true] };
}

/**
 * Build a perfect maze of size x size cells. The start is the top-left
 * corner, the exit the bottom-right corner; both are fixed so every run
 * reads the same way across levels.
 */
export function generateMaze(size, seed) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < size; y += 1) {
    cells.push([]);
    for (let x = 0; x < size; x += 1) cells[y].push(newCell(x, y));
  }
  const seen = Array.from({ length: size }, () => new Array(size).fill(false));
  const stack = [cells[0][0]];
  seen[0][0] = true;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (let d = 0; d < 4; d += 1) {
      const nx = cell.x + DX[d];
      const ny = cell.y + DY[d];
      if (nx >= 0 && ny >= 0 && nx < size && ny < size && !seen[ny][nx]) options.push(d);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = options[pick(rng, options.length)];
    const next = cells[cell.y + DY[d]][cell.x + DX[d]];
    cell.walls[d] = false;
    next.walls[OPP[d]] = false;
    seen[next.y][next.x] = true;
    stack.push(next);
  }
  return { cells, size };
}

/**
 * Knock a share of dead ends open so the maze gains loops. share is the
 * fraction of dead ends (cells with three walls) to open, in [0, 1).
 */
export function braid(maze, share, seed) {
  if (share <= 0) return maze;
  const { cells, size } = maze;
  const rng = makeRng((seed ^ 0x9e3779b9) >>> 0);
  // Corners: keep the outside frame solid, but make sure each corner stays
  // connected to the interior.
  for (const [cx, cy] of [[0, 0], [size - 1, 0], [0, size - 1], [size - 1, size - 1]]) {
    cells[cy][cx].walls[N] = cy === 0;
    cells[cy][cx].walls[S] = cy === size - 1;
    cells[cy][cx].walls[W] = cx === 0;
    cells[cy][cx].walls[E] = cx === size - 1;
  }
  const dead = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (cells[y][x].walls.filter(Boolean).length === 3) dead.push([x, y]);
    }
  }
  const open = Math.floor(dead.length * share);
  for (let i = 0; i < open; i += 1) {
    const j = Math.floor(rng() * (dead.length - i));
    const tmp = dead[i];
    dead[i] = dead[dead.length - 1 - i];
    dead[dead.length - 1 - i] = tmp;
    const cell = cells[dead[i][1]][dead[i][0]];
    const openable = [];
    for (let d = 0; d < 4; d += 1) {
      if (!cell.walls[d]) continue;
      const nx = cell.x + DX[d];
      const ny = cell.y + DY[d];
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      openable.push(d);
    }
    if (openable.length === 0) continue;
    const d = openable[Math.floor(rng() * openable.length)];
    cell.walls[d] = false;
    cells[cell.y + DY[d]][cell.x + DX[d]].walls[OPP[d]] = false;
  }
  return maze;
}

/** Is there an open passage from (x, y) in direction d? */
export function canMove(cells, size, x, y, d) {
  if (x < 0 || y < 0 || x >= size || y >= size) return false;
  return !cells[y][x].walls[d];
}

/** The open directions from a cell, as a list. */
export function openings(cells, size, x, y) {
  const out = [];
  for (let d = 0; d < 4; d += 1) if (canMove(cells, size, x, y, d)) out.push(d);
  return out;
}
