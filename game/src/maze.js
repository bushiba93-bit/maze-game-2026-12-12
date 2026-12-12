// Maze growing and route-finding. A recursive-backtracker carves the hedge,
// a braid pass knocks a few extra loops through it (so a wrong turn can be
// escaped, at a price in time), and breadth-first search answers every
// "how far / which way" question the keeper, sentinels and click-to-walk ask.

export const WALL = 1;
export const FLOOR = 0;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function cellKey(x, y) { return x + ',' + y; }

export function growMaze(cols, rows, braid, rng) {
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(WALL));
  const stack = [[1, 1]];
  grid[1][1] = FLOOR;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx * 2;
      const ny = cy + dy * 2;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === WALL) {
        options.push([nx, ny, dx, dy]);
      }
    }
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = rng.pick(options);
    grid[cy + dy][cx + dx] = FLOOR;
    grid[ny][nx] = FLOOR;
    stack.push([nx, ny]);
  }
  // Braid: open some dead ends into loops so chases have escape routes.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== FLOOR) continue;
      const walls = DIRS.filter(([dx, dy]) => grid[y + dy][x + dx] === WALL);
      if (walls.length === 3 && rng.chance(braid * 4)) {
        const [dx, dy] = rng.pick(walls.filter(([wx, wy]) =>
          x + wx * 2 > 0 && y + wy * 2 > 0 && x + wx * 2 < cols - 1 && y + wy * 2 < rows - 1));
        if (dx !== undefined) grid[y + dy][x + dx] = FLOOR;
      }
    }
  }
  return grid;
}

export function isFloor(grid, x, y) {
  return y >= 0 && x >= 0 && y < grid.length && x < grid[0].length && grid[y][x] === FLOOR;
}

export function floorCells(grid) {
  const cells = [];
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[0].length; x++) {
      if (grid[y][x] === FLOOR) cells.push({ x, y });
    }
  }
  return cells;
}

export function deadEnds(grid) {
  return floorCells(grid).filter(({ x, y }) =>
    DIRS.filter(([dx, dy]) => isFloor(grid, x + dx, y + dy)).length === 1);
}

// Breadth-first distances from one cell; Infinity where the hedge blocks.
export function distanceMap(grid, sx, sy) {
  const rows = grid.length;
  const cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(Infinity));
  if (!isFloor(grid, sx, sy)) return dist;
  dist[sy][sx] = 0;
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (isFloor(grid, nx, ny) && dist[ny][nx] === Infinity) {
        dist[ny][nx] = dist[y][x] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

// Shortest cell path from (sx,sy) to (tx,ty), excluding the start cell.
export function findPath(grid, sx, sy, tx, ty) {
  if (!isFloor(grid, tx, ty) || (sx === tx && sy === ty)) return [];
  const rows = grid.length;
  const cols = grid[0].length;
  const prev = new Map();
  const seen = Array.from({ length: rows }, () => new Array(cols).fill(false));
  seen[sy][sx] = true;
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (isFloor(grid, nx, ny) && !seen[ny][nx]) {
        seen[ny][nx] = true;
        prev.set(cellKey(nx, ny), [x, y]);
        queue.push([nx, ny]);
      }
    }
  }
  if (!seen[ty][tx]) return [];
  const path = [];
  let cur = [tx, ty];
  while (!(cur[0] === sx && cur[1] === sy)) {
    path.push({ x: cur[0], y: cur[1] });
    cur = prev.get(cellKey(cur[0], cur[1]));
    if (!cur) return [];
  }
  return path.reverse();
}

// The floor cell farthest (by walking distance) from a point: where the
// exit gate earns its keep.
export function farthestCell(grid, sx, sy, taken) {
  const dist = distanceMap(grid, sx, sy);
  let best = { x: sx, y: sy };
  let bestDist = -1;
  for (const cell of floorCells(grid)) {
    if (taken.has(cellKey(cell.x, cell.y))) continue;
    if (dist[cell.y][cell.x] > bestDist) {
      bestDist = dist[cell.y][cell.x];
      best = cell;
    }
  }
  return best;
}

// Pick spread-out prize spots: far from the start and far from each other,
// preferring dead ends so a key always sits at the end of a real detour.
export function spreadSpots(grid, start, count, taken, rng, preferDeadEnds) {
  const dist = distanceMap(grid, start.x, start.y);
  let pool = floorCells(grid).filter((c) =>
    !taken.has(cellKey(c.x, c.y)) && dist[c.y][c.x] >= 6);
  if (preferDeadEnds) {
    const ends = deadEnds(grid).filter((c) =>
      !taken.has(cellKey(c.x, c.y)) && dist[c.y][c.x] >= 6);
    if (ends.length >= count) pool = ends;
  }
  pool = rng.shuffle(pool).sort((a, b) => dist[b.y][b.x] - dist[a.y][a.x]);
  const chosen = [];
  for (const cell of pool) {
    if (chosen.length >= count) break;
    const farEnough = chosen.every((c) =>
      Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) >= 6);
    if (farEnough) chosen.push(cell);
  }
  for (const cell of pool) {
    if (chosen.length >= count) break;
    if (!chosen.includes(cell)) chosen.push(cell);
  }
  return chosen;
}
