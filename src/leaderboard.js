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
  if (!level || level.isCustom) return null;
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
      p_par_s: Math.max(10, Math.min(180, Math.round(parTime))),
    }),
  });
  return Array.isArray(rows) ? rows[0] : rows;
}
