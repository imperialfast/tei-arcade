// Level building: one maze per level index, braided by the level's share,
// with the pickup placed at the 45% mark of the BFS order from the start.

import { LEVELS } from './config.js';
import { generateMaze, braid } from './maze.js';
import { parFor, bfsOrder } from './path.js';

export function buildLevel(i, seed) {
  const spec = LEVELS[i];
  const maze = generateMaze(spec.size, (seed + 7919 * (i + 1)) >>> 0);
  braid(maze, spec.braid, (seed + 104729 * (i + 1)) >>> 0);
  const par = parFor(maze.cells, maze.size);
  const order = bfsOrder(maze.cells, maze.size, 0, 0);
  const exit = [maze.size - 1, maze.size - 1];
  // The pickup sits near the 45% mark of the BFS order, but never on the
  // start cell or the exit (stepping on the exit must end the level, not
  // hand out a second pickup).
  const blocked = (c) =>
    (c[0] === 0 && c[1] === 0) || (c[0] === exit[0] && c[1] === exit[1]);
  let pickIdx = Math.max(1, Math.floor(order.length * 0.45));
  let guard = 0;
  while (blocked(order[pickIdx]) && guard < order.length) {
    pickIdx = (pickIdx + 1) % order.length;
    guard += 1;
  }
  const pickup = order[pickIdx];
  return { cells: maze.cells, size: maze.size, par, pickup, exit };
}
