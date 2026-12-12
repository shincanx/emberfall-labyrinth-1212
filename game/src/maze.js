// Maze generation and pathfinding. The grid is cells with walls between them:
// wall[x][y] is a bitmask N=1 E=2 S=4 W=8 of the walls still standing.

export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opposite: 4, name: "north" },
  { dx: 1, dy: 0, bit: 2, opposite: 8, name: "east" },
  { dx: 0, dy: 1, bit: 4, opposite: 1, name: "south" },
  { dx: -1, dy: 0, bit: 8, opposite: 2, name: "west" },
];

export const cellKey = (x, y) => x + "," + y;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;

export function generateMaze(cols, rows, rng, braidChance) {
  const walls = Array.from({ length: cols }, () => new Array(rows).fill(15));
  const visited = Array.from({ length: cols }, () => new Array(rows).fill(false));
  const stack = [{ x: 0, y: rows - 1 }];
  visited[0][rows - 1] = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[nx][ny];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = rng.pick(options);
    const nx = cur.x + d.dx, ny = cur.y + d.dy;
    walls[cur.x][cur.y] &= ~d.bit;
    walls[nx][ny] &= ~d.opposite;
    visited[nx][ny] = true;
    stack.push({ x: nx, y: ny });
  }
  // Braiding knocks out extra walls so loops exist: a chase can be shaken,
  // and a wrong turn is a detour instead of a dead sentence.
  let loops = 0;
  for (let x = 0; x < cols; x++) {
    for (let y = 0; y < rows; y++) {
      for (const d of [DIRS[1], DIRS[2]]) {
        const nx = x + d.dx, ny = y + d.dy;
        if (nx >= cols || ny >= rows) continue;
        if ((walls[x][y] & d.bit) && rng.chance(braidChance)) {
          walls[x][y] &= ~d.bit;
          walls[nx][ny] &= ~d.opposite;
          loops++;
        }
      }
    }
  }
  return { cols, rows, walls, loops };
}

export function openNeighbours(maze, x, y) {
  const out = [];
  for (const d of DIRS) {
    if (maze.walls[x][y] & d.bit) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (inBounds(maze, nx, ny)) out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

// Breadth-first distances from one cell to everywhere (Infinity where sealed).
export function distanceField(maze, sx, sy) {
  const dist = Array.from({ length: maze.cols }, () => new Array(maze.rows).fill(Infinity));
  const queue = [{ x: sx, y: sy }];
  dist[sx][sy] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      if (dist[n.x][n.y] === Infinity) {
        dist[n.x][n.y] = dist[cur.x][cur.y] + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

// Shortest cell path from start to goal, inclusive, or null.
export function findPath(maze, sx, sy, gx, gy) {
  if (sx === gx && sy === gy) return [{ x: sx, y: sy }];
  const prev = new Map([[cellKey(sx, sy), null]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      const k = cellKey(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      if (n.x === gx && n.y === gy) {
        const path = [n];
        let p = cur;
        while (p) { path.push(p); p = prev.get(cellKey(p.x, p.y)); }
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}

export function deadEnds(maze) {
  const out = [];
  for (let x = 0; x < maze.cols; x++)
    for (let y = 0; y < maze.rows; y++)
      if (openNeighbours(maze, x, y).length === 1) out.push({ x, y });
  return out;
}

// Pick spread-out cells at least minDist (in maze steps) from an anchor,
// preferring dead ends so treasure rewards exploring the wrong turns.
export function scatterCells(maze, rng, count, anchor, minDist, taken) {
  const dist = distanceField(maze, anchor.x, anchor.y);
  const ends = rng.shuffle(deadEnds(maze).filter((c) => dist[c.x][c.y] >= minDist && !taken.has(cellKey(c.x, c.y))));
  const rest = [];
  for (let x = 0; x < maze.cols; x++)
    for (let y = 0; y < maze.rows; y++)
      if (dist[x][y] >= minDist && !taken.has(cellKey(x, y))) rest.push({ x, y });
  rng.shuffle(rest);
  const picked = [];
  for (const pool of [ends, rest]) {
    for (const c of pool) {
      if (picked.length >= count) return picked;
      if (taken.has(cellKey(c.x, c.y))) continue;
      if (picked.some((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < 3)) continue;
      picked.push(c);
      taken.add(cellKey(c.x, c.y));
    }
  }
  return picked;
}
