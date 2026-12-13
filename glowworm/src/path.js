// Breadth-first search over the maze: the shortest path, the par (its
// length), and the full visitation order used to place the pickup.

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

/**
 * Shortest path from (sx, sy) to (tx, ty) as a list of [x, y] cells,
 * including both ends. Null when the target is unreachable (it never is
 * inside one maze, but the function stays honest about it).
 */
export function bfsPath(cells, size, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [[sx, sy]];
  const key = (x, y) => y * size + x;
  const prev = new Map();
  const queue = [[sx, sy]];
  const seen = new Set([key(sx, sy)]);
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    for (let d = 0; d < 4; d += 1) {
      if (cells[y][x].walls[d]) continue;
      const nx = x + DX[d];
      const ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const k = key(nx, ny);
      if (seen.has(k)) continue;
      seen.add(k);
      prev.set(k, key(x, y));
      if (nx === tx && ny === ty) {
        const out = [[tx, ty]];
        let cur = k;
        while (cur !== key(sx, sy)) {
          cur = prev.get(cur);
          out.push([cur % size, Math.floor(cur / size)]);
        }
        out.reverse();
        return out;
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

/** Par: the number of steps on the shortest start-to-exit path. */
export function parFor(cells, size) {
  const p = bfsPath(cells, size, 0, 0, size - 1, size - 1);
  return p ? p.length - 1 : 0;
}

/** Every cell in BFS visitation order from (sx, sy). */
export function bfsOrder(cells, size, sx, sy) {
  const order = [];
  const queue = [[sx, sy]];
  const seen = new Set([sy * size + sx]);
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    order.push([x, y]);
    for (let d = 0; d < 4; d += 1) {
      if (cells[y][x].walls[d]) continue;
      const nx = x + DX[d];
      const ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const k = ny * size + nx;
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push([nx, ny]);
    }
  }
  return order;
}
