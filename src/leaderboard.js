/**
 * BlindPing — Çevrimiçi Sıralama (Supabase REST, harici kütüphane yok)
 *
 * Tablolar:
 *   lvl:<id>            → kampanya bölümü (SEC-01..SEC-40)
 *   daily:<YYYY-MM-DD>  → Günlük Kaçış (TR saatine göre gün)
 * Sıralama: önce yıldız (çok → az), sonra süre (kısa → uzun).
 * Yıldızı sunucu yeniden hesaplar; her oyuncunun her tablodaki en iyi skoru tutulur.
 */

const SUPABASE_URL = 'https://iaojvakirzzbdcmjlcrb.supabase.co';
// Yayınlanabilir (public) anahtar — tarayıcıda kullanılmak üzere tasarlanmıştır.
const SUPABASE_KEY = 'sb_publishable_uoUxSuhC31VoV7Q_Bhj_VA_fZQWx9-J';

const CLIENT_KEY = 'blindping_client_id';
const NICK_KEY = 'blindping_nickname';
const TIMEOUT_MS = 6000;

function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // depolama kapalı olabilir
  }
}

function makeUuid() {
  if (crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

let memoryClientId = null;
export function getClientId() {
  let id = safeGet(CLIENT_KEY);
  if (!id) {
    id = memoryClientId || makeUuid();
    memoryClientId = id;
    safeSet(CLIENT_KEY, id);
  }
  return id;
}

export function getNickname() {
  return safeGet(NICK_KEY) || '';
}

export function setNickname(name) {
  const clean = String(name || '').trim().slice(0, 16);
  safeSet(NICK_KEY, clean);
  return clean;
}

export function boardKeyFor(level) {
  if (!level) return null;
  if (level.communityId) return `map:${level.communityId}`;
  if (level.isCustom) return null;
  if (level.isDaily) return `daily:${level.dateKey}`;
  if (typeof level.id === 'number') return `lvl:${level.id}`;
  return null;
}

async function request(path, options = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...options,
      signal: ctrl.signal,
      headers: {
        apikey: SUPABASE_KEY,
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const msg = (data && (data.message || data.hint)) || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/** Oyuncunun adını sunucuda değiştirir (eski skorları da günceller). Temizlenmiş adı döndürür. */
export async function renamePlayer(name) {
  return request('rpc/rename_player', {
    method: 'POST',
    body: JSON.stringify({ p_client_id: getClientId(), p_nickname: name }),
  });
}

/** İlk N skor */
export async function fetchTop(board, limit = 10) {
  const q = new URLSearchParams({
    select: 'nickname,stars,time_ms,deaths,pings',
    board: `eq.${board}`,
    order: 'stars.desc,time_ms.asc,created_at.asc',
    limit: String(limit),
  });
  return request(`scores?${q.toString()}`);
}

/** Skor gönder → { rank, stars, improved } */
export async function submitScore(board, { time, deaths, pings, parTime }) {
  const rows = await request('rpc/submit_score', {
    method: 'POST',
    body: JSON.stringify({
      p_board: board,
      p_client_id: getClientId(),
      p_nickname: getNickname(),
      p_time_ms: Math.max(3000, Math.round(time * 1000)),
      p_deaths: Math.min(999, deaths | 0),
      p_pings: Math.min(9999, pings | 0),
      p_par_s: Math.max(10, Math.min(board.startsWith('map:') ? 600 : 180, Math.round(parTime))),
    }),
  });
  return Array.isArray(rows) ? rows[0] : rows;
}

// ================= Topluluk Haritaları =================

function rpc(name, body) {
  return request(`rpc/${name}`, { method: 'POST', body: JSON.stringify(body) });
}

const MAP_COLUMNS = 'id,author,title,data,hunters,stalkers,has_doors,verify_ms,plays,likes,created_at';
const SORTS = {
  new: 'created_at.desc,id.desc',
  liked: 'likes.desc,created_at.desc,id.desc',
  played: 'plays.desc,created_at.desc,id.desc',
};

/** Topluluk haritaları listesi (sayfalı) */
export async function listMaps(sort = 'new', offset = 0, limit = 20) {
  const q = new URLSearchParams({
    select: MAP_COLUMNS,
    order: SORTS[sort] || SORTS.new,
    limit: String(limit),
    offset: String(offset),
  });
  return request(`maps?${q.toString()}`);
}

export async function getMap(id) {
  const q = new URLSearchParams({ select: MAP_COLUMNS, id: `eq.${Number(id)}` });
  const rows = await request(`maps?${q.toString()}`);
  return Array.isArray(rows) ? rows[0] || null : null;
}

export async function publishMap({ author, title, data, verifyMs }) {
  return rpc('publish_map', {
    p_client_id: getClientId(),
    p_author: author,
    p_title: title,
    p_data: data,
    p_verify_ms: Math.max(1000, Math.round(verifyMs)),
  });
}

export async function myMaps() {
  return rpc('my_maps', { p_client_id: getClientId() });
}

export async function deleteMyMap(mapId) {
  return rpc('delete_my_map', { p_map_id: Number(mapId), p_client_id: getClientId() });
}

export async function registerPlay(mapId) {
  return rpc('register_play', { p_map_id: Number(mapId), p_client_id: getClientId() });
}

export async function toggleLike(mapId) {
  const rows = await rpc('toggle_like', { p_map_id: Number(mapId), p_client_id: getClientId() });
  return Array.isArray(rows) ? rows[0] : rows;
}

export async function reportMap(mapId) {
  return rpc('report_map', { p_map_id: Number(mapId), p_client_id: getClientId() });
}

export async function mapStatus(mapId) {
  const rows = await rpc('map_status', { p_map_id: Number(mapId), p_client_id: getClientId() });
  return Array.isArray(rows) ? rows[0] : rows;
}

/** Haritanın oynanışı etkileyen kısmının parmak izi (ad / id hariç). Doğrulama bununla yapılır. */
export function mapFingerprint(lvl) {
  if (!lvl) return '';
  // Varsayılanlar normalize edilir; böylece kaydet/yükle döngüsü doğrulamayı bozmaz
  const n = (v) => Math.round(Number(v) || 0);
  const r = (a) => (a || []).map((o) => [n(o.x), n(o.y), n(o.w), n(o.h)]);
  return JSON.stringify([
    n(lvl.width), n(lvl.height), n(lvl.pebbles ?? 4), n(lvl.lures ?? 1),
    [n(lvl.spawn?.x), n(lvl.spawn?.y)], [n(lvl.exit?.x), n(lvl.exit?.y), n(lvl.exit?.r || 32)],
    r(lvl.walls), r(lvl.water), r(lvl.moss), r(lvl.hazards),
    (lvl.switches || []).map((o) => [n(o.x), n(o.y), String(o.doorId)]),
    (lvl.doors || []).map((o) => [String(o.id), n(o.x), n(o.y), n(o.w), n(o.h)]),
    (lvl.hunters || []).map((o) => [
      n(o.x), n(o.y), n(o.speed || 70), n(o.chaseSpeed || 180),
      (o.patrol && o.patrol.length ? o.patrol : [{ x: o.x, y: o.y }]).map((p) => [n(p.x), n(p.y)]),
    ]),
    (lvl.stalkers || []).map((o) => [n(o.x), n(o.y), n(o.speed || 185)]),
  ]);
}

/** Editör seviyesinden yalnızca paylaşılacak sade veriyi çıkarır (iç duvarlar). */
export function mapDataForUpload(lvl) {
  const rect = (o) => ({ x: Math.round(o.x), y: Math.round(o.y), w: Math.round(o.w), h: Math.round(o.h) });
  const pt = (o) => ({ x: Math.round(o.x), y: Math.round(o.y) });
  return {
    width: lvl.width,
    height: lvl.height,
    pebbles: lvl.pebbles ?? 4,
    lures: lvl.lures ?? 1,
    spawn: pt(lvl.spawn),
    exit: { ...pt(lvl.exit), r: lvl.exit.r || 32 },
    walls: (lvl.walls || []).map(rect),
    water: (lvl.water || []).map(rect),
    moss: (lvl.moss || []).map(rect),
    hazards: (lvl.hazards || []).map(rect),
    switches: (lvl.switches || []).map((s) => ({ id: s.id, ...pt(s), r: s.r || 24, doorId: s.doorId })),
    doors: (lvl.doors || []).map((d) => ({ id: d.id, ...rect(d) })),
    hunters: (lvl.hunters || []).map((h) => ({
      ...pt(h),
      speed: h.speed || 70,
      chaseSpeed: h.chaseSpeed || 180,
      patrol: (h.patrol || [{ x: h.x, y: h.y }]).map(pt),
    })),
    stalkers: (lvl.stalkers || []).map((st) => ({ ...pt(st), speed: st.speed || 185 })),
  };
}
