/**
 * BlindPing — Deterministic Seeded Daily Procedural Labyrinth Generator (v2)
 *
 * - Gün, Türkiye saatine (Europe/Istanbul, UTC+3) göre belirlenir: dünyanın her
 *   yerindeki oyuncu aynı anda aynı labirenti oynar; yeni harita TR saatiyle 00:00'da gelir.
 * - Her gün farklı iskelet: ızgara boyutu, hücre boyu, doğuş köşesi ve çıkış konumu değişir.
 * - Haftanın gününe göre zorluk: Pazartesi en kolay → Pazar en zor
 *   (avcı / stalker / tuzak sayısı, ekstra geçit oranı, kapı sayısı).
 * - Kapı–düğme bulmacası: Kapılar, doğuştan çıkışa giden TEK yol üzerine konur ve
 *   o kapının iki yakası arasında başka geçit açılmaz → düğmeye uğramadan çıkış imkânsız.
 *   Düğmeler kapının "önündeki" bölgede, mümkün olduğunca uzak bir köşeye saklanır.
 */

const TR_OFFSET_MS = 3 * 60 * 60 * 1000; // Türkiye 2016'dan beri sabit UTC+3 (yaz saati yok)
const WEEKDAY_NAMES = ['PAZARTESİ', 'SALI', 'ÇARŞAMBA', 'PERŞEMBE', 'CUMA', 'CUMARTESİ', 'PAZAR'];

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bugünün tarihi, Türkiye saatine göre (YYYY-MM-DD). Cihazın saat diliminden bağımsız. */
export function getTodayDateKey(now = new Date()) {
  const tr = new Date(now.getTime() + TR_OFFSET_MS);
  const y = tr.getUTCFullYear();
  const m = String(tr.getUTCMonth() + 1).padStart(2, '0');
  const d = String(tr.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Türkiye saatiyle bir sonraki günlük haritaya kalan süre (ms). */
export function msUntilNextDaily(now = new Date()) {
  const tr = new Date(now.getTime() + TR_OFFSET_MS);
  const nextMidnightTr = Date.UTC(tr.getUTCFullYear(), tr.getUTCMonth(), tr.getUTCDate() + 1);
  return nextMidnightTr - tr.getTime();
}

/** 0 = Pazartesi … 6 = Pazar */
function weekdayIndex(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const js = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Pazar
  return (js + 6) % 7;
}

// Haftanın gününe göre zorluk tablosu (Pzt → Paz)
const DIFFICULTY = [
  { hunters: [1, 1], stalkers: [0, 1], hazards: 2, extra: 0.3, doors: [1, 1], chase: 174 },
  { hunters: [1, 1], stalkers: [1, 1], hazards: 2, extra: 0.28, doors: [1, 1], chase: 176 },
  { hunters: [1, 2], stalkers: [1, 1], hazards: 3, extra: 0.26, doors: [1, 1], chase: 178 },
  { hunters: [2, 2], stalkers: [1, 2], hazards: 3, extra: 0.25, doors: [1, 2], chase: 180 },
  { hunters: [2, 2], stalkers: [1, 2], hazards: 4, extra: 0.24, doors: [1, 2], chase: 182 },
  { hunters: [2, 3], stalkers: [2, 2], hazards: 4, extra: 0.22, doors: [2, 2], chase: 184 },
  { hunters: [3, 3], stalkers: [2, 3], hazards: 5, extra: 0.2, doors: [2, 2], chase: 186 },
];

export function generateDailyLevel(dateKey = getTodayDateKey()) {
  const rng = mulberry32(hashString(`BLINDPING-DAILY-V2-${dateKey}`));
  const ri = (min, max) => min + Math.floor(rng() * (max - min + 1)); // [min, max]
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const dayIdx = weekdayIndex(dateKey);
  const diff = DIFFICULTY[dayIdx];

  // ---- 1) Değişken iskelet ----
  const cols = ri(6, 9);
  const rows = ri(4, 6);
  const cell = rows === 6 ? ri(138, 142) : ri(140, 148); // harita en fazla ~1380×900
  const wallT = 22;
  const pad = 24;
  const width = cols * cell + pad * 2;
  const height = rows * cell + pad * 2;
  const N = cols * rows;
  const idx = (c, r) => r * cols + c;
  const colOf = (i) => i % cols;
  const rowOf = (i) => Math.floor(i / cols);

  // Kenar kümesi: "a-b" (a<b) açık geçit
  const open = new Set();
  const edgeKey = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const neighborsOf = (i) => {
    const c = colOf(i);
    const r = rowOf(i);
    const out = [];
    if (c > 0) out.push(idx(c - 1, r));
    if (c < cols - 1) out.push(idx(c + 1, r));
    if (r > 0) out.push(idx(c, r - 1));
    if (r < rows - 1) out.push(idx(c, r + 1));
    return out;
  };

  // Doğuş: rastgele köşe (%70) ya da rastgele kenar hücresi (%30)
  let spawnCell;
  if (rng() < 0.7) {
    spawnCell = pick([idx(0, 0), idx(cols - 1, 0), idx(0, rows - 1), idx(cols - 1, rows - 1)]);
  } else {
    const border = [];
    for (let i = 0; i < N; i++) {
      const c = colOf(i);
      const r = rowOf(i);
      if (c === 0 || r === 0 || c === cols - 1 || r === rows - 1) border.push(i);
    }
    spawnCell = pick(border);
  }

  // Rastgele DFS yayılım ağacı (tam bağlantı garantisi)
  const treeAdj = Array.from({ length: N }, () => []);
  {
    const visited = new Uint8Array(N);
    const stack = [spawnCell];
    visited[spawnCell] = 1;
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const cand = neighborsOf(cur).filter((n) => !visited[n]);
      if (!cand.length) {
        stack.pop();
        continue;
      }
      const nxt = pick(cand);
      visited[nxt] = 1;
      open.add(edgeKey(cur, nxt));
      treeAdj[cur].push(nxt);
      treeAdj[nxt].push(cur);
      stack.push(nxt);
    }
  }

  // Ağaç üzerinde doğuştan BFS (ebeveyn + mesafe)
  const treeDist = new Int32Array(N).fill(-1);
  const parent = new Int32Array(N).fill(-1);
  {
    const q = [spawnCell];
    treeDist[spawnCell] = 0;
    for (let h = 0; h < q.length; h++) {
      const u = q[h];
      for (const v of treeAdj[u]) {
        if (treeDist[v] === -1) {
          treeDist[v] = treeDist[u] + 1;
          parent[v] = u;
          q.push(v);
        }
      }
    }
  }

  // Çıkış: doğuşa ağaç-mesafesi en uzak %25'lik dilimden rastgele bir hücre
  const maxD = Math.max(...treeDist);
  const exitCands = [];
  for (let i = 0; i < N; i++) if (treeDist[i] >= Math.ceil(maxD * 0.75) && i !== spawnCell) exitCands.push(i);
  const exitCell = pick(exitCands);

  // Doğuş → çıkış tek yolu (ağaçta)
  const path = [];
  for (let u = exitCell; u !== -1; u = parent[u]) path.push(u);
  path.reverse(); // path[0] = spawn, path[P-1] = exit
  const P = path.length;

  // ---- 2) Kapılar: yol üzerindeki kesim kenarları ----
  let doorCount = ri(diff.doors[0], diff.doors[1]);
  // Kapılar doğuşa ve çıkışa bitişik olmasın; her bölgede en az 2 hücre kalsın
  const maxDoorsByLen = Math.max(0, Math.floor((P - 3) / 3));
  doorCount = Math.min(doorCount, maxDoorsByLen);
  const cutPositions = []; // kesilen kenar: path[k] — path[k+1]
  if (doorCount > 0) {
    for (let d = 0; d < doorCount; d++) {
      const lo = Math.max(2, Math.floor((P - 1) * ((d + 0.55) / (doorCount + 0.6))) - 1);
      const hi = Math.min(P - 3, lo + 2);
      let k = ri(lo, Math.max(lo, hi));
      if (cutPositions.length && k <= cutPositions[cutPositions.length - 1] + 1) {
        k = cutPositions[cutPositions.length - 1] + 2;
      }
      if (k <= P - 3) cutPositions.push(k);
    }
  }
  const cutEdges = new Set(cutPositions.map((k) => edgeKey(path[k], path[k + 1])));

  // Bölge etiketleri: ağaçtan kesim kenarları çıkarılınca oluşan parçalar
  const region = new Int32Array(N).fill(-1);
  {
    const seeds = [path[0], ...cutPositions.map((k) => path[k + 1])];
    seeds.forEach((s, rIdx) => {
      const q = [s];
      region[s] = rIdx;
      for (let h = 0; h < q.length; h++) {
        const u = q[h];
        for (const v of treeAdj[u]) {
          if (region[v] !== -1 || cutEdges.has(edgeKey(u, v))) continue;
          region[v] = rIdx;
          q.push(v);
        }
      }
    });
  }

  // Ekstra geçitler (döngüler) — yalnızca aynı bölge içinde (kapıyı baypas etmesin)
  for (let i = 0; i < N; i++) {
    for (const j of neighborsOf(i)) {
      if (j <= i) continue;
      const k = edgeKey(i, j);
      if (open.has(k)) continue;
      if (region[i] !== region[j]) continue;
      if (rng() < diff.extra) open.add(k);
    }
  }

  // Son graf: açık kenarlar (kesim kenarları dahil — kapılar orada duruyor)
  const adj = Array.from({ length: N }, () => []);
  for (const k of open) {
    const [a, b] = k.split('-').map(Number);
    adj[a].push(b);
    adj[b].push(a);
  }
  const bfsFrom = (src, blockCuts) => {
    const dist = new Int32Array(N).fill(-1);
    const q = [src];
    dist[src] = 0;
    for (let h = 0; h < q.length; h++) {
      const u = q[h];
      for (const v of adj[u]) {
        if (dist[v] !== -1) continue;
        if (blockCuts && cutEdges.has(edgeKey(u, v))) continue;
        dist[v] = dist[u] + 1;
        q.push(v);
      }
    }
    return dist;
  };
  const distSpawn = bfsFrom(spawnCell, false);

  // ---- 3) Duvar dikdörtgenleri ----
  const walls = [
    { x: 0, y: 0, w: width, h: pad },
    { x: 0, y: height - pad, w: width, h: pad },
    { x: 0, y: pad, w: pad, h: height - pad * 2 },
    { x: width - pad, y: pad, w: pad, h: height - pad * 2 },
  ];
  const vEdgeRect = (c, r) => ({ x: pad + (c + 1) * cell - wallT / 2, y: pad + r * cell - wallT / 2, w: wallT, h: cell + wallT });
  const hEdgeRect = (c, r) => ({ x: pad + c * cell - wallT / 2, y: pad + (r + 1) * cell - wallT / 2, w: cell + wallT, h: wallT });
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = idx(c, r);
      if (c < cols - 1 && !open.has(edgeKey(i, idx(c + 1, r)))) walls.push(vEdgeRect(c, r));
      if (r < rows - 1 && !open.has(edgeKey(i, idx(c, r + 1)))) walls.push(hEdgeRect(c, r));
    }
  }

  const center = (i) => ({ x: pad + (colOf(i) + 0.5) * cell, y: pad + (rowOf(i) + 0.5) * cell });
  const sp0 = center(spawnCell);
  const used = new Set([spawnCell, exitCell]);

  // ---- 4) Kapı ve düğmeler ----
  const doors = [];
  const switches = [];
  cutPositions.forEach((k, dIdx) => {
    const a = path[k];
    const b = path[k + 1];
    const ca = colOf(a);
    const rA = rowOf(a);
    const cb = colOf(b);
    const rB = rowOf(b);
    // Kapı, iki hücre arasındaki geçidi tamamen kapatır (köşelere kadar)
    let rect;
    if (rA === rB) rect = vEdgeRect(Math.min(ca, cb), rA);
    else rect = hEdgeRect(ca, Math.min(rA, rB));
    const doorId = `daily-door-${dIdx + 1}`;
    doors.push({ id: doorId, x: rect.x + 1, y: rect.y + 1, w: rect.w - 2, h: rect.h - 2, open: false });

    // Düğme: kapının önündeki bölgede (bölge dIdx), kapıya uzak, doğuş/çıkış dışında
    const fromDoor = bfsFrom(a, true);
    const cands = [];
    for (let i = 0; i < N; i++) {
      if (region[i] !== dIdx || used.has(i) || i === a) continue;
      if (fromDoor[i] < 0) continue;
      cands.push(i);
    }
    let swCell = a;
    if (cands.length) {
      cands.sort((x, y) => fromDoor[y] - fromDoor[x]);
      const top = cands.slice(0, Math.max(1, Math.ceil(cands.length * 0.4)));
      swCell = pick(top);
    }
    used.add(swCell);
    used.add(a);
    used.add(b);
    const sc = center(swCell);
    switches.push({ id: `daily-sw-${dIdx + 1}`, x: sc.x, y: sc.y, r: 24, doorId, activated: false });
  });

  // Yardımcı: boş hücre seç (filtre ile)
  const freeCells = (filter) => {
    const out = [];
    for (let i = 0; i < N; i++) if (!used.has(i) && filter(i)) out.push(i);
    return shuffle(out);
  };
  const degree = (i) => adj[i].length;

  // ---- 5) Yosun sığınakları: çıkmaz sokaklara (devriye yollarını tıkamasın) ----
  const moss = [];
  const mossCount = dayIdx <= 2 ? 3 : 2;
  const mossCells = [
    ...freeCells((i) => degree(i) === 1 && distSpawn[i] >= 1),
    ...freeCells((i) => degree(i) === 2 && distSpawn[i] >= 2),
  ];
  for (const i of mossCells) {
    if (moss.length >= mossCount) break;
    if (used.has(i)) continue;
    used.add(i);
    const p = center(i);
    moss.push({ x: p.x - 46, y: p.y - 46, w: 92, h: 92 });
  }

  // ---- 6) Avcılar: doğuştan en az 4 hücre uzakta, devriye kendi bölgesinde ----
  const hunters = [];
  const hunterCount = ri(diff.hunters[0], diff.hunters[1]);
  const regionCells = (rIdx) => {
    const out = [];
    for (let i = 0; i < N; i++) if (region[i] === rIdx) out.push(i);
    return out;
  };
  const farFromSpawn = (i) => {
    const p = center(i);
    return Math.hypot(p.x - sp0.x, p.y - sp0.y) >= cell * 3.2; // duvar arkasında bile yakın olmasın
  };
  const hunterStarts = freeCells((i) => distSpawn[i] >= 4 && farFromSpawn(i));
  // Önce çıkışa yakın bölgeler (kapı arkası) tercih edilir
  hunterStarts.sort((x, y) => region[y] - region[x] || distSpawn[y] - distSpawn[x]);
  const takenStarts = new Set();
  for (const start of hunterStarts) {
    if (hunters.length >= hunterCount) break;
    if (takenStarts.has(start)) continue;
    // Başka avcıya çok yakın olmasın
    const tooClose = hunters.some((h) => Math.hypot(h.x - center(start).x, h.y - center(start).y) < cell * 2);
    if (tooClose) continue;
    const same = regionCells(region[start]).filter((i) => i !== start && !moss.some((m) => {
      const p = center(i);
      return p.x > m.x && p.x < m.x + m.w && p.y > m.y && p.y < m.y + m.h;
    }));
    const local = bfsFrom(start, true);
    const patrolCands = same.filter((i) => local[i] >= 2 && distSpawn[i] >= 3 && Math.hypot(center(i).x - sp0.x, center(i).y - sp0.y) >= cell * 2.2);
    shuffle(patrolCands);
    const patrolCells = [start, ...patrolCands.slice(0, rng() < 0.5 ? 1 : 2)];
    takenStarts.add(start);
    used.add(start);
    const p0 = center(start);
    hunters.push({
      x: p0.x,
      y: p0.y,
      speed: 72,
      chaseSpeed: diff.chase,
      patrol: patrolCells.map(center),
    });
  }

  // ---- 7) Stalker heykelleri: yol üzerinde ya da kenarında, doğuştan uzak ----
  const stalkers = [];
  const stalkerCount = ri(diff.stalkers[0], diff.stalkers[1]);
  const pathSet = new Set(path);
  const stCells = [
    ...freeCells((i) => pathSet.has(i) && distSpawn[i] >= 4),
    ...freeCells((i) => !pathSet.has(i) && distSpawn[i] >= 4),
  ];
  for (const i of stCells) {
    if (stalkers.length >= stalkerCount) break;
    if (used.has(i)) continue;
    used.add(i);
    const p = center(i);
    stalkers.push({ x: p.x, y: p.y, speed: 186 });
  }

  // ---- 8) Su birikintileri (gürültülü) ----
  const water = [];
  const waterCount = ri(1, 3);
  for (const i of freeCells((i) => distSpawn[i] >= 2)) {
    if (water.length >= waterCount) break;
    used.add(i);
    const p = center(i);
    const w = ri(76, 96);
    water.push({ x: p.x - w / 2, y: p.y - w / 2, w, h: w });
  }

  // ---- 9) Tuzaklar: hücre köşelerine sıkıştırılmış, her zaman geçiş payı bırakır ----
  const hazards = [];
  for (const i of freeCells((i) => distSpawn[i] >= 2)) {
    if (hazards.length >= diff.hazards) break;
    used.add(i);
    const p = center(i);
    const ox = rng() < 0.5 ? -30 : 30;
    const oy = rng() < 0.5 ? -30 : 30;
    hazards.push({ x: p.x + ox - 17, y: p.y + oy - 17, w: 34, h: 34 });
  }

  const sp = center(spawnCell);
  const ex = center(exitCell);
  const doorText = doors.length === 0 ? '' : doors.length === 1 ? ' • 1 kilitli kapı' : ` • ${doors.length} kilitli kapı`;

  return {
    id: 'daily',
    isDaily: true,
    dateKey,
    weekday: dayIdx,
    code: `GÜN-${dateKey.slice(5)}`,
    name: `GÜNLÜK KAÇIŞ (${dateKey})`,
    subtitle: `${WEEKDAY_NAMES[dayIdx]} • Zorluk ${dayIdx + 1}/7${doorText}. Bugün herkes aynı labirentte (TR saatiyle 00:00'da yenilenir).`,
    hintDesktop: 'SPACE: Yankı  •  F / Sol Tık: Taş  •  G: Kapsül  •  SHIFT: Sessiz  •  C: Nefes',
    hintMobile: 'Günün labirentinden en hızlı şekilde kaç!',
    width,
    height,
    pebbles: 4,
    lures: hunters.length >= 2 ? 2 : 1,
    exitBeaconInterval: 6.0,
    spawn: { x: sp.x, y: sp.y },
    exit: { x: ex.x, y: ex.y, r: 30 },
    walls,
    water,
    moss,
    hazards,
    switches,
    doors,
    hunters,
    stalkers,
  };
}
