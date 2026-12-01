/**
 * BlindPing — 2D Physics, Ray-Segment Reflection & Grid Pathfinding
 */

export const EPS = 1e-6;

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function distSq(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function normalize(x, y) {
  const len = Math.hypot(x, y);
  if (len < EPS) return { x: 0, y: 0 };
  return { x: x / len, y: y / len };
}

/**
 * Converts a rectangle { x, y, w, h, ... } into 4 outward-normal segments.
 */
export function rectToSegments(rect, kind = 'wall', meta = null) {
  const { x, y, w, h } = rect;
  return [
    { x1: x, y1: y, x2: x + w, y2: y, nx: 0, ny: -1, kind, meta },
    { x1: x + w, y1: y, x2: x + w, y2: y + h, nx: 1, ny: 0, kind, meta },
    { x1: x + w, y1: y + h, x2: x, y2: y + h, nx: 0, ny: 1, kind, meta },
    { x1: x, y1: y + h, x2: x, y2: y, nx: -1, ny: 0, kind, meta },
  ];
}

/**
 * Segment-segment intersection for moving ray (ax,ay)->(bx,by) against segment (cx,cy)->(dx,dy).
 * Returns t in [0, 1] along AB if intersecting, else null.
 */
export function intersectRaySegment(ax, ay, bx, by, cx, cy, dx, dy) {
  const rx = bx - ax;
  const ry = by - ay;
  const sx = dx - cx;
  const sy = dy - cy;

  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < EPS) return null;

  const qpx = cx - ax;
  const qpy = cy - ay;

  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * ry - qpy * rx) / denom;

  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return t;
  }
  return null;
}

/**
 * Ray-circle intersection for step (ax,ay)->(bx,by) against circle (cx,cy,r).
 * Returns earliest t in [0, 1] or null.
 */
export function intersectRayCircle(ax, ay, bx, by, cx, cy, r) {
  const dx = bx - ax;
  const dy = by - ay;
  const fx = ax - cx;
  const fy = ay - cy;

  const a = dx * dx + dy * dy;
  if (a < EPS) return null;

  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;

  let disc = b * b - 4 * a * c;
  if (disc < 0) return null;

  disc = Math.sqrt(disc);
  const t1 = (-b - disc) / (2 * a);
  const t2 = (-b + disc) / (2 * a);

  if (t1 >= 0 && t1 <= 1) return t1;
  if (t2 >= 0 && t2 <= 1) return t2;
  return null;
}

/**
 * Point inside rectangle check.
 */
export function pointInRect(px, py, rect) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

/**
 * Circle vs rectangle overlap check.
 */
export function circleIntersectsRect(cx, cy, r, rect) {
  const closestX = clamp(cx, rect.x, rect.x + rect.w);
  const closestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < r * r;
}

/**
 * Resolves circle collision against an array of solid AABB rects (2 passes for crisp corner sliding).
 */
export function resolveCircleWorld(entity, solidRects, worldW, worldH) {
  const r = entity.radius;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < solidRects.length; i++) {
      const rect = solidRects[i];
      const closestX = clamp(entity.x, rect.x, rect.x + rect.w);
      const closestY = clamp(entity.y, rect.y, rect.y + rect.h);
      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const dSq = dx * dx + dy * dy;

      if (dSq < r * r) {
        if (dSq > EPS) {
          const d = Math.sqrt(dSq);
          const overlap = r - d;
          entity.x += (dx / d) * overlap;
          entity.y += (dy / d) * overlap;
        } else {
          // Center is inside rect — push out along shallowest axis
          const left = entity.x - rect.x;
          const right = rect.x + rect.w - entity.x;
          const top = entity.y - rect.y;
          const bottom = rect.y + rect.h - entity.y;
          const m = Math.min(left, right, top, bottom);
          if (m === left) entity.x = rect.x - r;
          else if (m === right) entity.x = rect.x + rect.w + r;
          else if (m === top) entity.y = rect.y - r;
          else entity.y = rect.y + rect.h + r;
        }
      }
    }
    entity.x = clamp(entity.x, r + 4, worldW - r - 4);
    entity.y = clamp(entity.y, r + 4, worldH - r - 4);
  }
}

/**
 * Checks if direct line-of-sight between two points is unobstructed by solid segments.
 */
export function hasLineOfSight(ax, ay, bx, by, segments) {
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    const t = intersectRaySegment(ax, ay, bx, by, s.x1, s.y1, s.x2, s.y2);
    if (t !== null && t > 0.001 && t < 0.999) return false;
  }
  return true;
}

/**
 * Lightweight 2D Navigation Grid with A* pathfinding for Hunters.
 */
export class NavGrid {
  constructor(worldW, worldH, cellSize = 40) {
    this.worldW = worldW;
    this.worldH = worldH;
    this.cellSize = cellSize;
    this.cols = Math.ceil(worldW / cellSize);
    this.rows = Math.ceil(worldH / cellSize);
    this.blocked = new Uint8Array(this.cols * this.rows);
  }

  rebuild(solidRects, hazardRects = [], clearance = 14) {
    this.blocked.fill(0);
    for (let r = 0; r < this.rows; r++) {
      const cy = (r + 0.5) * this.cellSize;
      for (let c = 0; c < this.cols; c++) {
        const cx = (c + 0.5) * this.cellSize;
        let isBlocked = false;
        for (let i = 0; i < solidRects.length; i++) {
          if (circleIntersectsRect(cx, cy, clearance, solidRects[i])) {
            isBlocked = true;
            break;
          }
        }
        if (!isBlocked) {
          for (let i = 0; i < hazardRects.length; i++) {
            if (circleIntersectsRect(cx, cy, clearance * 0.7, hazardRects[i])) {
              isBlocked = true;
              break;
            }
          }
        }
        this.blocked[r * this.cols + c] = isBlocked ? 1 : 0;
      }
    }
  }

  worldToCell(x, y) {
    return {
      c: clamp(Math.floor(x / this.cellSize), 0, this.cols - 1),
      r: clamp(Math.floor(y / this.cellSize), 0, this.rows - 1),
    };
  }

  cellToWorld(c, r) {
    return {
      x: (c + 0.5) * this.cellSize,
      y: (r + 0.5) * this.cellSize,
    };
  }

  isWalkable(c, r) {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return false;
    return this.blocked[r * this.cols + c] === 0;
  }

  findNearestWalkable(c, r) {
    if (this.isWalkable(c, r)) return { c, r };
    for (let rad = 1; rad <= 4; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (this.isWalkable(c + dc, r + dr)) return { c: c + dc, r: r + dr };
        }
      }
    }
    return { c, r };
  }

  findPath(startX, startY, goalX, goalY) {
    const sRaw = this.worldToCell(startX, startY);
    const gRaw = this.worldToCell(goalX, goalY);
    const start = this.findNearestWalkable(sRaw.c, sRaw.r);
    const goal = this.findNearestWalkable(gRaw.c, gRaw.r);

    const total = this.cols * this.rows;
    const startIdx = start.r * this.cols + start.c;
    const goalIdx = goal.r * this.cols + goal.c;
    if (startIdx === goalIdx) return [{ x: goalX, y: goalY }];

    const gScore = new Float32Array(total).fill(Infinity);
    const fScore = new Float32Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);

    const open = [startIdx];
    inOpen[startIdx] = 1;
    gScore[startIdx] = 0;
    fScore[startIdx] = Math.hypot(goal.c - start.c, goal.r - start.r);

    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414],
    ];

    let iterations = 0;
    const maxIterations = 900;

    while (open.length > 0 && iterations++ < maxIterations) {
      // Pick lowest fScore in open list
      let bestPos = 0;
      let current = open[0];
      let bestF = fScore[current];
      for (let i = 1; i < open.length; i++) {
        const idx = open[i];
        if (fScore[idx] < bestF) {
          bestF = fScore[idx];
          current = idx;
          bestPos = i;
        }
      }

      if (current === goalIdx) {
        const pts = [];
        let cur = current;
        while (cur !== -1 && cur !== startIdx) {
          const cr = Math.floor(cur / this.cols);
          const cc = cur % this.cols;
          pts.push(this.cellToWorld(cc, cr));
          cur = cameFrom[cur];
        }
        pts.reverse();
        if (pts.length > 0) {
          pts[pts.length - 1] = { x: goalX, y: goalY };
        }
        return pts;
      }

      open[bestPos] = open[open.length - 1];
      open.pop();
      inOpen[current] = 0;
      closed[current] = 1;

      const cr = Math.floor(current / this.cols);
      const cc = current % this.cols;

      for (let i = 0; i < dirs.length; i++) {
        const [dc, dr, cost] = dirs[i];
        const nc = cc + dc;
        const nr = cr + dr;
        if (!this.isWalkable(nc, nr)) continue;

        // Prevent cutting tight diagonal wall corners
        if (dc !== 0 && dr !== 0) {
          if (!this.isWalkable(cc + dc, cr) || !this.isWalkable(cc, cr + dr)) {
            continue;
          }
        }

        const nIdx = nr * this.cols + nc;
        if (closed[nIdx]) continue;

        const tentativeG = gScore[current] + cost;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.hypot(goal.c - nc, goal.r - nr);
          if (!inOpen[nIdx]) {
            open.push(nIdx);
            inOpen[nIdx] = 1;
          }
        }
      }
    }

    return [{ x: goalX, y: goalY }];
  }
}
