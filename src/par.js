/**
 * BlindPing — Hedef Süre (Par Time) Hesaplayıcı
 *
 * Her bölüm için, oyuncunun doğuştan çıkışa (gerekli düğmelere uğrayarak)
 * gidebileceği en kısa yolu ince bir ızgarada BFS ile bulur ve bunu
 * yürüme hızına bölerek bir hedef süre üretir. Gizlenme/bekleme payı eklenir.
 * Kampanya, günlük ve editör haritalarında otomatik çalışır.
 */

const PLAYER_RADIUS = 13;
const WALK_SPEED = 146; // engine.js -> baseSpeed (koşmadan normal yürüyüş)
const CELL = 8;
const STEALTH_FACTOR = 1.6; // düşmanlardan saklanma, bekleme, yön bulma payı
const BASE_BUFFER = 8; // sn — bölüm başı yön bulma / ilk yankı
const PER_SWITCH_BUFFER = 3; // sn — her düğme için ek pay

const cache = new Map();

function hitRect(cx, cy, r, q) {
  const nx = Math.max(q.x, Math.min(cx, q.x + q.w));
  const ny = Math.max(q.y, Math.min(cy, q.y + q.h));
  return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
}

function buildGrid(level) {
  const cols = Math.ceil(level.width / CELL);
  const rows = Math.ceil(level.height / CELL);
  const free = new Uint8Array(cols * rows);
  const walls = level.walls || [];
  const hazards = level.hazards || [];
  for (let r = 0; r < rows; r++) {
    const y = r * CELL + CELL / 2;
    for (let c = 0; c < cols; c++) {
      const x = c * CELL + CELL / 2;
      let ok = x >= PLAYER_RADIUS && y >= PLAYER_RADIUS && x <= level.width - PLAYER_RADIUS && y <= level.height - PLAYER_RADIUS;
      if (ok) for (const w of walls) if (hitRect(x, y, PLAYER_RADIUS, w)) { ok = false; break; }
      if (ok) for (const h of hazards) if (hitRect(x, y, PLAYER_RADIUS * 0.6, h)) { ok = false; break; }
      free[r * cols + c] = ok ? 1 : 0;
    }
  }
  return { cols, rows, free };
}

/** BFS (8 yönlü) — başlangıçtan tüm hücrelere mesafe (piksel) */
function distanceField(grid, level, openDoors, sx, sy) {
  const { cols, rows, free } = grid;
  const doors = (level.doors || []).filter((d) => !openDoors.has(d.id));
  const passable = (i) => {
    if (!free[i]) return false;
    if (!doors.length) return true;
    const x = (i % cols) * CELL + CELL / 2;
    const y = Math.floor(i / cols) * CELL + CELL / 2;
    for (const d of doors) if (hitRect(x, y, PLAYER_RADIUS, d)) return false;
    return true;
  };
  const dist = new Float32Array(cols * rows).fill(Infinity);
  let sc = Math.min(cols - 1, Math.max(0, Math.floor(sx / CELL)));
  let sr = Math.min(rows - 1, Math.max(0, Math.floor(sy / CELL)));
  const start = sr * cols + sc;
  dist[start] = 0;
  // Dijkstra-benzeri basit kova kuyruğu (ağırlıklar 1 ve √2)
  const queue = [start];
  let head = 0;
  const steps = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
  ];
  while (head < queue.length) {
    const i = queue[head++];
    const c = i % cols;
    const r = Math.floor(i / cols);
    for (const [dc, dr, w] of steps) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const ni = nr * cols + nc;
      const nd = dist[i] + w * CELL;
      if (nd >= dist[ni] - 0.01) continue;
      if (!passable(ni)) continue;
      if (dc && dr && (!passable(r * cols + nc) || !passable(nr * cols + c))) continue;
      dist[ni] = nd;
      queue.push(ni);
    }
  }
  return dist;
}

function distTo(grid, dist, x, y, radius) {
  const { cols, rows } = grid;
  const reach = radius + PLAYER_RADIUS;
  let best = Infinity;
  const c0 = Math.max(0, Math.floor((x - reach) / CELL));
  const c1 = Math.min(cols - 1, Math.floor((x + reach) / CELL));
  const r0 = Math.max(0, Math.floor((y - reach) / CELL));
  const r1 = Math.min(rows - 1, Math.floor((y + reach) / CELL));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const cx = c * CELL + CELL / 2;
      const cy = r * CELL + CELL / 2;
      if ((cx - x) ** 2 + (cy - y) ** 2 > reach * reach) continue;
      const d = dist[r * cols + c];
      if (d < best) best = d;
    }
  }
  return best;
}

/**
 * Bölümün toplam en kısa rota uzunluğu (px).
 * Açılmamış kapılar engel sayılır; erişilebilen en yakın düğmeye gidilir,
 * kapı açılır, çıkışa ulaşılabilene kadar tekrarlanır (açgözlü yaklaşım).
 */
export function computeRouteLength(level) {
  const grid = buildGrid(level);
  const openDoors = new Set();
  const pending = [...(level.switches || [])];
  let px = level.spawn.x;
  let py = level.spawn.y;
  let total = 0;
  let switchesUsed = 0;

  for (let guard = 0; guard < 32; guard++) {
    const field = distanceField(grid, level, openDoors, px, py);
    const exitR = level.exit.r || 30;
    const toExit = distTo(grid, field, level.exit.x, level.exit.y, exitR * 0.6);
    if (Number.isFinite(toExit)) {
      return { length: total + toExit, switches: switchesUsed };
    }
    // Çıkış kapalı: en yakın erişilebilir düğmeye git
    let bestIdx = -1;
    let bestD = Infinity;
    pending.forEach((sw, idx) => {
      const d = distTo(grid, field, sw.x, sw.y, (sw.r || 20) * 0.8);
      if (d < bestD) {
        bestD = d;
        bestIdx = idx;
      }
    });
    if (bestIdx === -1 || !Number.isFinite(bestD)) break;
    const sw = pending.splice(bestIdx, 1)[0];
    total += bestD;
    switchesUsed++;
    openDoors.add(sw.doorId);
    px = sw.x;
    py = sw.y;
  }
  // Rota bulunamadı (ör. özel mekanik) — düz mesafeye düş
  const straight = Math.hypot(level.exit.x - level.spawn.x, level.exit.y - level.spawn.y);
  return { length: straight * 1.8, switches: (level.switches || []).length };
}

/** Hedef süre (sn), 5 sn'ye yukarı yuvarlanmış. Bölümde `parTime` varsa onu kullanır. */
export function getParTime(level) {
  if (level && typeof level.parTime === 'number') return level.parTime;
  const key = level.isDaily ? `daily:${level.dateKey}` : level.isCustom ? null : `lvl:${level.id}`;
  if (key && cache.has(key)) return cache.get(key);

  let par;
  try {
    const { length, switches } = computeRouteLength(level);
    const raw = (length / WALK_SPEED) * STEALTH_FACTOR + BASE_BUFFER + switches * PER_SWITCH_BUFFER;
    par = Math.max(10, Math.ceil(raw / 5) * 5);
  } catch {
    par = 60;
  }
  if (key) cache.set(key, par);
  return par;
}
