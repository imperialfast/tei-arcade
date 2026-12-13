// The fog: what the worm can see right now (a radius plus the four straight
// corridors out of it) and what it has ever seen (the permanent memory that
// fills the minimap).

export function newFog(size) {
  const seen = [];
  for (let y = 0; y < size; y += 1) seen.push(new Array(size).fill(false));
  return { seen };
}

/** Numeric key for a cell: row-major. */
export function cellKey(size, x, y) {
  return y * size + x;
}

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

/**
 * The cells visible now from (cx, cy): every cell within Chebyshev
 * distance radius, plus each of the four straight corridors, followed until
 * a wall closes the line or the corridor length runs out.
 */
export function visibleNow(cells, size, cx, cy, radius, corridor) {
  const out = new Set();
  for (let y = Math.max(0, cy - radius); y <= Math.min(size - 1, cy + radius); y += 1) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(size - 1, cx + radius); x += 1) {
      out.add(cellKey(size, x, y));
    }
  }
  for (let d = 0; d < 4; d += 1) {
    let x = cx;
    let y = cy;
    for (let i = 0; i < corridor; i += 1) {
      if (cells[y][x].walls[d]) break;
      x += DX[d];
      y += DY[d];
      if (x < 0 || y < 0 || x >= size || y >= size) break;
      out.add(cellKey(size, x, y));
    }
  }
  return out;
}

/** Merge a visibility set into the permanent memory. */
export function remember(fog2, vis) {
  const size = fog2.seen.length;
  for (const k of vis) {
    fog2.seen[Math.floor(k / size)][k % size] = true;
  }
}

/** Fraction of the maze the worm has ever seen, 0..1. */
export function seenFraction(fog2) {
  let n = 0;
  let total = 0;
  for (const row of fog2.seen) for (const v of row) { total += 1; if (v) n += 1; }
  return total === 0 ? 0 : n / total;
}
