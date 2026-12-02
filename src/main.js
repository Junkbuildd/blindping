/**
 * BlindPing — Main App Controller, Input Wiring, Persistence & App Store Unlock Flow
 */

import { SoundEngine, FOOTSTEP_PRESETS } from './audio.js?v=38';
import { BlindPingEngine } from './engine.js?v=38';
import { CAMPAIGN_LEVELS, CHAPTER_META } from './levels.js?v=38';
import { generateDailyLevel, getTodayDateKey } from './daily.js?v=38';
import { LevelEditor, createBlankEditorLevel, buildPlayableLevel } from './editor.js?v=38';
import { getParTime } from './par.js?v=38';
import {
  boardKeyFor,
  fetchTop,
  submitScore,
  getNickname,
  setNickname,
  renamePlayer,
  listMaps,
  getMap,
  publishMap,
  myMaps,
  deleteMyMap,
  registerPlay,
  toggleLike,
  reportMap,
  mapStatus,
  mapFingerprint,
  mapDataForUpload,
} from './leaderboard.js?v=38';

const STORAGE_KEY = 'blindping_save_v1';

function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { unlockedPro: false, completed: {}, bestTimes: {}, dailyBest: {}, customLevels: [], footstepStyle: 'A', footstepStyleUserSet: false };
    const parsed = JSON.parse(raw);
    const userSet = Boolean(parsed.footstepStyleUserSet);
    return {
      unlockedPro: Boolean(parsed.unlockedPro),
      completed: parsed.completed || {},
      bestTimes: parsed.bestTimes || {},
      dailyBest: parsed.dailyBest || {},
      customLevels: Array.isArray(parsed.customLevels) ? parsed.customLevels : [],
      footstepStyle: userSet && parsed.footstepStyle ? parsed.footstepStyle : 'A',
      footstepStyleUserSet: userSet,
    };
  } catch {
    return { unlockedPro: false, completed: {}, bestTimes: {}, dailyBest: {}, customLevels: [], footstepStyle: 'A', footstepStyleUserSet: false };
  }
}

function writeSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

const QUIET_PING_LIMIT = 4;
let currentParTime = 60;

function formatPar(sec) {
  const mins = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function renderClearGoals(goals, parTime) {
  const el = document.getElementById('clearGoals');
  if (!el) return;
  const items = [
    [goals.time, `Hedef süre ≤ ${formatPar(parTime)}`],
    [goals.noDeath, 'Hiç ölmeden'],
    [goals.quiet, `En fazla ${QUIET_PING_LIMIT} yankı`],
  ];
  el.innerHTML = items
    .map(([ok, text]) => `<li class="${ok ? 'goal-ok' : 'goal-miss'}"><span>${ok ? '★' : '☆'}</span>${text}</li>`)
    .join('');
}

// --- Çevrimiçi Sıralama paneli (bitiş ekranı) ---
let lbToken = 0;
let lbPending = null;

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function renderLbList(rows, myName, myRank) {
  const list = document.getElementById('lbList');
  if (!list) return;
  if (!rows || rows.length === 0) {
    list.innerHTML = '<li class="lb-empty">Henüz skor yok — ilk sen ol!</li>';
    return;
  }
  list.innerHTML = rows
    .map((r, i) => {
      const mine = myRank === i + 1 && r.nickname === myName;
      return `<li class="${mine ? 'lb-me' : ''}"><span class="lb-pos">${i + 1}</span><span class="lb-name">${escapeHtml(r.nickname)}</span><span class="lb-stars">${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}</span><span class="lb-time">${formatTime(r.time_ms / 1000)}</span></li>`;
    })
    .join('');
}

async function runLeaderboard(board, result, token) {
  const status = document.getElementById('lbStatus');
  const nickForm = document.getElementById('lbNickForm');
  let nick = getNickname();
  if (nick.length < 2) {
    // Güvenlik ağı: ad hiç seçilmediyse otomatik bir ad ver, skor kaybolmasın
    nick = setNickname(suggestNickname());
    refreshPlayerChip();
  }
  if (nick.length < 2) {
    lbPending = { board, result, token };
    nickForm.classList.remove('hidden');
    status.textContent = 'Skorunu göndermek için takma ad gir';
    try {
      const rows = await fetchTop(board, 10);
      if (token === lbToken) renderLbList(rows, '', null);
    } catch {
      if (token === lbToken) status.textContent = 'Sıralamaya bağlanılamadı';
    }
    return;
  }
  nickForm.classList.add('hidden');
  status.textContent = 'Gönderiliyor…';
  try {
    const res = await submitScore(board, result);
    const rows = await fetchTop(board, 10);
    if (token !== lbToken) return;
    const rank = res ? Number(res.rank) : null;
    status.textContent = rank
      ? `${res.improved ? 'Yeni en iyin! ' : ''}Sıran: ${rank}. (${escapeHtml(nick)})`
      : '';
    renderLbList(rows, nick, rank);
  } catch (err) {
    if (token !== lbToken) return;
    const msg = err && err.message ? err.message : '';
    status.textContent = `Sıralamaya gönderilemedi${msg ? `: ${msg}` : ''}`;
    if (/takma ad/i.test(msg)) {
      // Ad reddedildi (ör. uygunsuz kelime): adı değiştirip tekrar gönderebilsin
      lbPending = { board, result, token };
      nickForm.classList.remove('hidden');
      document.getElementById('lbNickInput').value = '';
    }
  }
}

function showLeaderboard(board, result) {
  const panel = document.getElementById('lbPanel');
  if (!panel) return;
  lbToken++;
  lbPending = null;
  document.getElementById('lbList').innerHTML = '';
  document.getElementById('lbNickForm').classList.add('hidden');
  if (!board) {
    panel.classList.add('hidden');
    return;
  }
  panel.classList.remove('hidden');
  document.getElementById('lbTitle').textContent = board.startsWith('daily:')
    ? 'GÜNÜN SIRALAMASI'
    : board.startsWith('map:')
      ? 'HARİTA SIRALAMASI'
      : 'BÖLÜM SIRALAMASI';
  runLeaderboard(board, result, lbToken);
}

document.getElementById('lbNickForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('lbNickInput');
  const name = setNickname(input.value);
  if (name.length < 2) {
    document.getElementById('lbStatus').textContent = 'Takma ad en az 2 karakter olmalı';
    return;
  }
  refreshPlayerChip();
  input.blur();
  if (lbPending && lbPending.token === lbToken) {
    runLeaderboard(lbPending.board, lbPending.result, lbToken);
    lbPending = null;
  }
});

function formatTime(sec) {
  // Ondalık hatasını önlemek için önce onda birlere çevir (14.2 → 142, 00:14.1 değil 00:14.2)
  const totalTenths = Math.floor(Math.max(0, sec) * 10 + 1e-6);
  const mins = Math.floor(totalTenths / 600);
  const whole = Math.floor((totalTenths % 600) / 10);
  const tenths = totalTenths % 10;
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

// DOM References
const canvas = document.getElementById('gameCanvas');
const menuOverlay = document.getElementById('menuOverlay');
const levelsModal = document.getElementById('levelsModal');
const unlockModal = document.getElementById('unlockModal');
const clearModal = document.getElementById('clearModal');
const gameHud = document.getElementById('gameHud');
const desktopHints = document.getElementById('desktopHints');
const touchControls = document.getElementById('touchControls');

const btnPlay = document.getElementById('btnPlay');
const btnPlayLabel = document.getElementById('btnPlayLabel');
const btnLevels = document.getElementById('btnLevels');
const rankingModal = document.getElementById('rankingModal');
const communityModal = document.getElementById('communityModal');
const shareModal = document.getElementById('shareModal');
const nameModal = document.getElementById('nameModal');
const btnDaily = document.getElementById('btnDaily');
const btnOpenEditor = document.getElementById('btnOpenEditor');
const dailyLockIcon = document.getElementById('dailyLockIcon');
const btnUnlockBanner = document.getElementById('btnUnlockBanner');
const proStatusText = document.getElementById('proStatusText');

const chapterTabs = document.getElementById('chapterTabs');
const levelsGrid = document.getElementById('levelsGrid');
const btnCloseLevels = document.getElementById('btnCloseLevels');
const btnLevelsPro = document.getElementById('btnLevelsPro');
const levelsProTitle = document.getElementById('levelsProTitle');
const levelsProSub = document.getElementById('levelsProSub');

const btnCloseUnlock = document.getElementById('btnCloseUnlock');
const btnConfirmUnlock = document.getElementById('btnConfirmUnlock');
const unlockCtaText = document.getElementById('unlockCtaText');

const btnBackMenu = document.getElementById('btnBackMenu');
const btnReturnEditor = document.getElementById('btnReturnEditor');
const btnSoundStyle = document.getElementById('btnSoundStyle');
const btnRestart = document.getElementById('btnRestart');
const btnMute = document.getElementById('btnMute');
const btnToggleTouch = document.getElementById('btnToggleTouch');
const soundPickerRow = document.getElementById('soundPickerRow');
const soundStyleLabel = document.getElementById('soundStyleLabel');

// Visual Level Editor DOM References
const editorUi = document.getElementById('editorUi');
const edBtnBack = document.getElementById('edBtnBack');
const edNameInput = document.getElementById('edNameInput');
const edValidation = document.getElementById('edValidation');
const edBtnUndo = document.getElementById('edBtnUndo');
const edBtnClear = document.getElementById('edBtnClear');
const edBtnExport = document.getElementById('edBtnExport');
const edBtnSave = document.getElementById('edBtnSave');
const edBtnTest = document.getElementById('edBtnTest');
const edToolsGrid = document.getElementById('edToolsGrid');
const edSizeSelect = document.getElementById('edSizeSelect');
const edPebblesInput = document.getElementById('edPebblesInput');
const edLuresInput = document.getElementById('edLuresInput');
const edLoadSelect = document.getElementById('edLoadSelect');
const edBtnNew = document.getElementById('edBtnNew');
const edTipBar = document.getElementById('edTipBar');
const edToast = document.getElementById('edToast');

const hudCode = document.getElementById('hudCode');
const hudName = document.getElementById('hudName');
const hudTimer = document.getElementById('hudTimer');
const hudMoss = document.getElementById('hudMoss');
const hudSwitches = document.getElementById('hudSwitches');
const hudSwitchText = document.getElementById('hudSwitchText');
const hudLures = document.getElementById('hudLures');
const hudLureCount = document.getElementById('hudLureCount');
const hudPebbles = document.getElementById('hudPebbles');
const hudHeart = document.getElementById('hudHeart');
const hudBpm = document.getElementById('hudBpm');

const levelBanner = document.getElementById('levelBanner');
const bannerCode = document.getElementById('bannerCode');
const bannerTitle = document.getElementById('bannerTitle');
const bannerSub = document.getElementById('bannerSub');
const deathBanner = document.getElementById('deathBanner');
const deathReason = document.getElementById('deathReason');

const clearEyebrow = document.getElementById('clearEyebrow');
const clearTitle = document.getElementById('clearTitle');
const statTime = document.getElementById('statTime');
const statPings = document.getElementById('statPings');
const statDeaths = document.getElementById('statDeaths');
const clearRank = document.getElementById('clearRank');
const dailyBestNote = document.getElementById('dailyBestNote');
const btnNextLevel = document.getElementById('btnNextLevel');
const btnReplayLevel = document.getElementById('btnReplayLevel');
const btnClearMenu = document.getElementById('btnClearMenu');

const touchPing = document.getElementById('touchPing');
const touchDirPing = document.getElementById('touchDirPing');
const touchPebble = document.getElementById('touchPebble');
const touchPebbleCount = document.getElementById('touchPebbleCount');
const touchLure = document.getElementById('touchLure');
const touchLureCount = document.getElementById('touchLureCount');
const touchBreath = document.getElementById('touchBreath');

// App State
const save = loadSave();
const audio = new SoundEngine();
audio.setFootstepStyle(save.footstepStyle);

let previewWalkTimers = [];
function selectFootstepStyle(styleId, playPreview = true, userInitiated = false) {
  audio.init();
  audio.setFootstepStyle(styleId);
  save.footstepStyle = styleId;
  if (userInitiated) save.footstepStyleUserSet = true;
  writeSave(save);

  const preset = FOOTSTEP_PRESETS.find((p) => p.id === styleId) || FOOTSTEP_PRESETS[0];
  soundStyleLabel.textContent = preset.label;
  btnSoundStyle.textContent = `🎵 ${preset.id}`;
  btnSoundStyle.title = `Adım Sesi: ${preset.label} (Değiştirmek için tıkla)`;

  soundPickerRow.querySelectorAll('.sound-chip').forEach((ch) => {
    ch.classList.toggle('active', ch.dataset.style === styleId);
  });

  if (playPreview) {
    previewWalkTimers.forEach((t) => clearTimeout(t));
    previewWalkTimers = [];
    // Play a crisp 3-step stereo walk preview right away!
    for (let i = 0; i < 3; i++) {
      previewWalkTimers.push(setTimeout(() => audio.playFootstep(false, false, i % 2), i * 290));
    }
  }
}

function initSoundPicker() {
  soundPickerRow.innerHTML = '';
  FOOTSTEP_PRESETS.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `sound-chip ${p.id === save.footstepStyle ? 'active' : ''}`;
    btn.dataset.style = p.id;
    btn.textContent = p.id;
    btn.title = p.label;
    btn.addEventListener('click', () => selectFootstepStyle(p.id, true, true));
    soundPickerRow.appendChild(btn);
  });
  selectFootstepStyle(save.footstepStyle, false, false);
}

btnSoundStyle.addEventListener('click', () => {
  const idx = FOOTSTEP_PRESETS.findIndex((p) => p.id === audio.footstepStyle);
  const next = FOOTSTEP_PRESETS[(idx + 1) % FOOTSTEP_PRESETS.length];
  selectFootstepStyle(next.id, true, true);
  btnSoundStyle.blur();
});
let currentLevelIndex = 0;
let menuContinueIndex = 0;
let activeChapterTab = 1;
let playingDaily = false;
let playingCustomLevel = null;
let testingFromEditor = false;
let bannerTimeout = null;
let deathTimeout = null;
let toastTimeout = null;
let joystickTouchId = null;
let forceTouchUI = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

function showOverlay(el) {
  [menuOverlay, levelsModal, unlockModal, clearModal, rankingModal, communityModal, shareModal, nameModal].forEach((o) => {
    if (o && o !== el) o.classList.remove('visible');
  });
  if (el) el.classList.add('visible');
}

function hideAllOverlays() {
  [menuOverlay, levelsModal, unlockModal, clearModal, rankingModal, communityModal, shareModal, nameModal].forEach((o) => o && o.classList.remove('visible'));
}

function updateTouchVisibility(inGame) {
  if (inGame && forceTouchUI) {
    touchControls.classList.remove('hidden');
  } else {
    touchControls.classList.add('hidden');
  }
}

function refreshMenuUI() {
  // Determine next unfinished level for primary CTA
  let nextIdx = 0;
  for (let i = 0; i < CAMPAIGN_LEVELS.length; i++) {
    if (!save.completed[CAMPAIGN_LEVELS[i].id]) {
      nextIdx = i;
      break;
    }
    if (i === CAMPAIGN_LEVELS.length - 1) nextIdx = 0;
  }
  menuContinueIndex = nextIdx;
  const lvl = CAMPAIGN_LEVELS[nextIdx];
  const anyDone = Object.keys(save.completed).length > 0;
  btnPlayLabel.textContent = anyDone
    ? `DEVAM ET — ${lvl.code}`
    : `OYNA — ${lvl.code}`;

  if (save.unlockedPro) {
    dailyLockIcon.textContent = '★';
    btnDaily.classList.add('unlocked');
    btnUnlockBanner.classList.add('unlocked');
    proStatusText.textContent = '✓ Tam Sürüm Aktif — Tüm 40 Sektör & Günlük Kaçış Açık';
    unlockCtaText.textContent = 'TÜM 40 SEKTÖR AÇIK — GÜNLÜK KAÇIŞA BAŞLA →';
  } else {
    dailyLockIcon.textContent = '🔒';
    btnDaily.classList.remove('unlocked');
    btnUnlockBanner.classList.remove('unlocked');
    proStatusText.textContent = 'Tam Sürüm • $2.99 Tek Seferlik (40 Sektör • Abonelik Yok)';
    unlockCtaText.textContent = 'PROTOTİP ÖNİZLEME: TÜM 40 SEKTÖRÜ ÜCRETSİZ AÇ →';
  }
}

/** Tam sürüm kilidi: Bölüm 1–2 ücretsiz, 3–5 tam sürümle açılır. */
function isLevelPaidFor(lvl) {
  const ch = lvl.chapter || 1;
  return ch <= 2 || save.unlockedPro;
}

/** Sıra kilidi: bir sektör, ancak bir öncekini bitirdiysen açılır (bitirdiklerin hep açık kalır). */
function isLevelReached(lvl) {
  const idx = CAMPAIGN_LEVELS.findIndex((l) => l.id === lvl.id);
  if (idx <= 0) return true;
  if (save.completed[lvl.id]) return true;
  return Boolean(save.completed[CAMPAIGN_LEVELS[idx - 1].id]);
}

function isLevelUnlocked(lvl) {
  return isLevelPaidFor(lvl) && isLevelReached(lvl);
}

function renderLevelsGrid() {
  chapterTabs.innerHTML = '';
  levelsGrid.innerHTML = '';

  // Update footer banner inside Level Select modal
  if (save.unlockedPro) {
    levelsProTitle.textContent = '✓ Tam Sürüm Aktif — Tüm 40 Sektör Açık';
    levelsProSub.textContent = '5 Bölüm (SEC-01 → SEC-40) ve Günlük Kaçış sınırsız oynanabilir.';
    btnLevelsPro.textContent = 'GÜNLÜK';
  } else {
    levelsProTitle.textContent = 'Bölüm 3–5 (SEC-13 → SEC-40) + Günlük Kaçış';
    levelsProSub.textContent = 'Tek seferlik $2.99 ile tüm 40 sektör sonsuza dek açılır.';
    btnLevelsPro.textContent = 'İNCELE';
  }

  // Build Chapter Tabs
  const tabDefs = CHAPTER_META.map((m) => ({
    key: m.id,
    label: `${!m.free && !save.unlockedPro ? '🔒 ' : ''}${m.short}`,
    locked: !m.free && !save.unlockedPro,
  }));
  if (save.customLevels.length > 0) {
    tabDefs.push({ key: 'custom', label: `★ ÖZEL (${save.customLevels.length})`, locked: false });
  } else if (activeChapterTab === 'custom') {
    activeChapterTab = 1;
  }

  tabDefs.forEach((td) => {
    const tBtn = document.createElement('button');
    tBtn.className = `chapter-tab ${td.locked ? 'locked' : ''} ${activeChapterTab === td.key ? 'active' : ''}`;
    tBtn.textContent = td.label;
    tBtn.addEventListener('click', () => {
      activeChapterTab = td.key;
      renderLevelsGrid();
    });
    chapterTabs.appendChild(tBtn);
  });

  // Render active tab contents
  if (activeChapterTab === 'custom') {
    const customSec = document.createElement('div');
    const heading = document.createElement('div');
    heading.className = 'chapter-heading';
    heading.innerHTML = `<span>ÖZEL SEKTÖRLERİM (${save.customLevels.length})</span><span style="color: var(--moss)">EDİTÖR</span>`;
    customSec.appendChild(heading);

    const grid = document.createElement('div');
    grid.className = 'levels-grid';

    save.customLevels.forEach((clvl, cIdx) => {
      const card = document.createElement('div');
      card.className = `level-tile ${save.completed[clvl.id] ? 'completed' : ''}`;
      card.innerHTML = `
        <div class="level-tile-top">
          <span>ÖZEL-${String(cIdx + 1).padStart(2, '0')}</span>
          <span>
            <button class="level-tile-delete" data-action="edit" title="Editörde Düzenle">✎</button>
            <button class="level-tile-delete" data-action="del" title="Sil">✕</button>
          </span>
        </div>
        <div class="level-tile-name">${clvl.name}</div>
      `;
      card.addEventListener('click', (e) => {
        const actBtn = e.target.closest('button[data-action]');
        if (actBtn) {
          e.stopPropagation();
          if (actBtn.dataset.action === 'edit') {
            openEditor(clvl);
          } else if (actBtn.dataset.action === 'del') {
            save.customLevels.splice(cIdx, 1);
            writeSave(save);
            renderLevelsGrid();
            refreshEditorLoadDropdown();
          }
          return;
        }
        audio.init();
        startCustomLevel(buildPlayableLevel(clvl), false);
      });
      grid.appendChild(card);
    });

    customSec.appendChild(grid);
    levelsGrid.appendChild(customSec);
    return;
  }

  const meta = CHAPTER_META.find((m) => m.id === activeChapterTab) || CHAPTER_META[0];
  const chLevels = CAMPAIGN_LEVELS.filter((l) => (l.chapter || 1) === meta.id);
  const doneCount = chLevels.filter((l) => save.completed[l.id]).length;
  const chapterLocked = !meta.free && !save.unlockedPro;

  const section = document.createElement('div');
  const heading = document.createElement('div');
  heading.className = 'chapter-heading';
  heading.innerHTML = `<span>${meta.title} (${doneCount}/${chLevels.length})</span><span class="${meta.id >= 2 ? 'badge-ch2' : ''}">${meta.tag}</span>`;
  section.appendChild(heading);

  if (chapterLocked) {
    const banner = document.createElement('div');
    banner.className = 'chapter-unlock-banner';
    banner.innerHTML = `<span>🔒 ${meta.title} — Tam Sürüm ($2.99) ile açılır.</span>`;
    const uBtn = document.createElement('button');
    uBtn.className = 'btn btn-amber-sm';
    uBtn.textContent = 'PROTOTİP: ÜCRETSİZ AÇ';
    uBtn.addEventListener('click', () => {
      audio.init();
      save.unlockedPro = true;
      writeSave(save);
      refreshMenuUI();
      renderLevelsGrid();
    });
    banner.appendChild(uBtn);
    section.appendChild(banner);
  }

  const grid = document.createElement('div');
  grid.className = 'levels-grid';

  chLevels.forEach((lvl) => {
    const idx = CAMPAIGN_LEVELS.findIndex((item) => item.id === lvl.id);
    const done = Boolean(save.completed[lvl.id]);
    const best = save.bestTimes[lvl.id];
    const paid = isLevelPaidFor(lvl);
    const reached = isLevelReached(lvl);
    const unlocked = paid && reached;
    const prevLvl = idx > 0 ? CAMPAIGN_LEVELS[idx - 1] : null;
    const btn = document.createElement('button');
    btn.className = `level-tile ${done ? 'completed' : ''} ${!unlocked ? 'locked' : ''}`;
    const badge = !paid
      ? '🔒 TAM SÜRÜM'
      : !reached
        ? '🔒 KİLİTLİ'
        : done
          ? '✓ GEÇİLDİ'
          : `${(lvl.hunters || []).length}A • ${(lvl.stalkers || []).length}S`;
    btn.innerHTML = `
      <div class="level-tile-top">
        <span>${lvl.code}</span>
        <span>${badge}</span>
      </div>
      <div class="level-tile-name">${lvl.name}</div>
      ${best ? `<div class="level-tile-best">En iyi: ${formatTime(best)}</div>` : ''}
      ${paid && !reached && prevLvl ? `<div class="level-tile-lockhint">Önce ${prevLvl.code} bitmeli</div>` : ''}
    `;
    btn.addEventListener('click', () => {
      audio.init();
      if (!paid) {
        showOverlay(unlockModal);
        return;
      }
      if (!reached) {
        btn.classList.remove('shake');
        void btn.offsetWidth;
        btn.classList.add('shake');
        return;
      }
      startCampaignLevel(idx);
    });
    grid.appendChild(btn);
  });

  section.appendChild(grid);
  levelsGrid.appendChild(section);
}

function showLevelBanner(lvl) {
  clearTimeout(bannerTimeout);
  bannerCode.textContent = lvl.code;
  bannerTitle.textContent = lvl.name;
  bannerSub.textContent = lvl.subtitle;
  levelBanner.classList.remove('hidden');
  requestAnimationFrame(() => levelBanner.classList.add('show'));

  bannerTimeout = setTimeout(() => {
    levelBanner.classList.remove('show');
    setTimeout(() => levelBanner.classList.add('hidden'), 460);
  }, 3400);
}

// Engine Initialization
const engine = new BlindPingEngine(canvas, audio, {
  onLevelStart(lvl) {
    currentParTime = getParTime(lvl);
    hudCode.textContent = lvl.code;
    hudName.textContent = lvl.name;
    deathBanner.classList.add('hidden');
    showLevelBanner(lvl);
  },

  onHudUpdate(state) {
    hudTimer.textContent = `${formatTime(state.time)} / ${formatPar(currentParTime)}`;
    hudTimer.classList.toggle('over-par', state.time > currentParTime);
    hudTimer.classList.toggle('waiting', !state.timerStarted);
    hudTimer.title = state.timerStarted ? '' : 'Süre ilk hareketinle başlar';
    hudPebbles.textContent = String(state.pebbles);
    touchPebbleCount.textContent = String(state.pebbles);
    hudBpm.textContent = String(state.bpm);
    hudHeart.classList.toggle('danger', state.danger > 0.25);

    hudMoss.classList.toggle('hidden', !state.inMoss);

    if (state.luresMax > 0) {
      hudLures.classList.remove('hidden');
      hudLureCount.textContent = String(state.lures);
      touchLure.classList.remove('hidden');
      touchLureCount.textContent = String(state.lures);
    } else {
      hudLures.classList.add('hidden');
      touchLure.classList.add('hidden');
    }

    if (state.switchesTotal > 0) {
      hudSwitches.classList.remove('hidden');
      hudSwitchText.textContent = `${state.switchesDone}/${state.switchesTotal}`;
    } else {
      hudSwitches.classList.add('hidden');
    }
  },

  onPlayerDeath(reason) {
    clearTimeout(deathTimeout);
    deathReason.textContent =
      reason === 'TUZAK' ? 'KIZIL TUZAK' : reason === 'STALKER' ? 'STALKER YAKALADI' : 'DUYULDU';
    deathBanner.classList.remove('hidden');
    deathTimeout = setTimeout(() => {
      deathBanner.classList.add('hidden');
    }, 900);
  },

  onLevelClear(result) {
    const { level, time, deaths, pings } = result;
    statTime.textContent = formatTime(time);
    statPings.textContent = String(pings);
    statDeaths.textContent = String(deaths);

    // Derece: 3 hedef — süre, ölümsüz, sessiz. Her biri 1 yıldız (en az 1).
    const parTime = getParTime(level);
    const goals = {
      time: time <= parTime,
      noDeath: deaths === 0,
      quiet: pings <= QUIET_PING_LIMIT,
    };
    const stars = Math.max(1, Number(goals.time) + Number(goals.noDeath) + Number(goals.quiet));
    const rankName = stars === 3 ? 'SAF GÖLGE' : stars === 2 ? 'HAYALET' : 'KURTULDU';
    clearRank.textContent = `DERECE: ${rankName} ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
    renderClearGoals(goals, parTime);
    showLeaderboard(testingFromEditor ? null : boardKeyFor(level), { time, deaths, pings, parTime });

    document.getElementById('cmActions').classList.add('hidden');
    if (testingFromEditor) {
      // "Kendin bitir" doğrulaması: bu haritayı (şimdiki haliyle) paylaşmaya izin ver
      if (editor.level) {
        editor.level.verified = { fp: mapFingerprint(editor.level), ms: Math.round(time * 1000) };
      }
      clearEyebrow.textContent = `EDİTÖR TESTİ • ${level.name}`;
      clearTitle.textContent = 'HARİTA TESTİ BAŞARILI!';
      dailyBestNote.classList.add('hidden');
      btnNextLevel.textContent = '← EDİTÖRE DÖN';
    } else if (level.communityId) {
      clearEyebrow.textContent = `TOPLULUK • ${level.name}`;
      clearTitle.textContent = 'KAÇIŞ BAŞARILI';
      dailyBestNote.classList.add('hidden');
      btnNextLevel.textContent = '🌍 TOPLULUĞA DÖN';
      showCommunityActions(level);
    } else if (level.isCustom) {
      save.completed[level.id] = true;
      writeSave(save);
      clearEyebrow.textContent = `ÖZEL SEKTÖR • ${level.name}`;
      clearTitle.textContent = 'KAÇIŞ BAŞARILI';
      dailyBestNote.classList.add('hidden');
      btnNextLevel.textContent = 'TEKRAR OYNA →';
    } else if (level.isDaily) {
      const prevBest = save.dailyBest[level.dateKey];
      const isNewRecord = !prevBest || time < prevBest;
      if (isNewRecord) {
        save.dailyBest[level.dateKey] = time;
        writeSave(save);
      }
      clearEyebrow.textContent = `GÜNLÜK KAÇIŞ • ${level.dateKey}`;
      clearTitle.textContent = isNewRecord ? 'YENİ GÜN REKORU!' : 'GÜNLÜK KAÇIŞ TAMAM!';
      dailyBestNote.textContent = `Bugünkü en iyi süren: ${formatTime(save.dailyBest[level.dateKey])}`;
      dailyBestNote.classList.remove('hidden');
      btnNextLevel.textContent = 'YENİDEN YARIŞ →';
    } else {
      save.completed[level.id] = true;
      if (!save.bestTimes[level.id] || time < save.bestTimes[level.id]) {
        save.bestTimes[level.id] = time;
      }
      writeSave(save);

      clearEyebrow.textContent = `${level.code} • ${level.name}`;
      clearTitle.textContent = 'KAÇIŞ BAŞARILI';
      dailyBestNote.classList.add('hidden');

      const clearedIdx = CAMPAIGN_LEVELS.findIndex((l) => l.id === level.id);
      if (clearedIdx !== -1) currentLevelIndex = clearedIdx;

      const nextLvl = CAMPAIGN_LEVELS[currentLevelIndex + 1];
      const hasNext = Boolean(nextLvl);
      btnNextLevel.textContent = hasNext
        ? isLevelUnlocked(nextLvl)
          ? `SONRAKİ: ${nextLvl.code} →`
          : `TAM SÜRÜMÜ AÇ (${nextLvl.code}–SEC-40) →`
        : 'BÜYÜK FİNAL TAMAM! GÜNLÜK KAÇIŞ →';
    }

    refreshMenuUI();
    showOverlay(clearModal);
  },
});

function releaseFocusAndInputs() {
  if (document.activeElement && typeof document.activeElement.blur === 'function') {
    document.activeElement.blur();
  }
  engine.keys.clear();
  engine.holdingBreathBtn = false;
  engine.touchMove.active = false;
  engine.touchMove.dx = 0;
  engine.touchMove.dy = 0;
  joystickTouchId = null;
}

function startCampaignLevel(index) {
  releaseFocusAndInputs();
  currentLevelIndex = index;
  playingDaily = false;
  playingCustomLevel = null;
  testingFromEditor = false;
  btnReturnEditor.classList.add('hidden');
  hideAllOverlays();
  editorUi.classList.add('hidden');
  gameHud.classList.remove('hidden');
  desktopHints.classList.remove('hidden');
  updateTouchVisibility(true);
  engine.loadLevel(CAMPAIGN_LEVELS[index], true);
}

function startDailyRun() {
  releaseFocusAndInputs();
  playingDaily = true;
  playingCustomLevel = null;
  testingFromEditor = false;
  btnReturnEditor.classList.add('hidden');
  hideAllOverlays();
  editorUi.classList.add('hidden');
  gameHud.classList.remove('hidden');
  desktopHints.classList.remove('hidden');
  updateTouchVisibility(true);
  const dailyLvl = generateDailyLevel(getTodayDateKey());
  engine.loadLevel(dailyLvl, true);
}

function startCustomLevel(playableLevel, fromEditor = false) {
  releaseFocusAndInputs();
  playingDaily = false;
  playingCustomLevel = playableLevel;
  testingFromEditor = fromEditor;
  btnReturnEditor.classList.toggle('hidden', !fromEditor);
  hideAllOverlays();
  editorUi.classList.add('hidden');
  gameHud.classList.remove('hidden');
  desktopHints.classList.remove('hidden');
  updateTouchVisibility(true);
  engine.loadLevel(playableLevel, true);
}

function goToMenu() {
  if (editor.active) {
    editor.close();
    editorUi.classList.add('hidden');
    engine.start();
  }
  testingFromEditor = false;
  playingCustomLevel = null;
  btnReturnEditor.classList.add('hidden');
  gameHud.classList.add('hidden');
  desktopHints.classList.add('hidden');
  levelBanner.classList.add('hidden');
  deathBanner.classList.add('hidden');
  updateTouchVisibility(false);
  engine.enterMenu();
  refreshMenuUI();
  showOverlay(menuOverlay);
}

// --- Menu & Modal Button Events ---

btnPlay.addEventListener('click', () => {
  audio.init();
  const lvl = CAMPAIGN_LEVELS[menuContinueIndex];
  if (lvl && !isLevelPaidFor(lvl)) {
    showOverlay(unlockModal);
    return;
  }
  startCampaignLevel(menuContinueIndex);
});

btnLevels.addEventListener('click', () => {
  audio.init();
  renderLevelsGrid();
  showOverlay(levelsModal);
});

btnCloseLevels.addEventListener('click', () => showOverlay(menuOverlay));

// --- Ana menü: Sıralama ekranı ---
const rk = {
  tab: 'daily',
  chapter: 1,
  levelId: 1,
  token: 0,
};

function chapterOfLevel(id) {
  const meta = CHAPTER_META.find((m) => {
    const [a, b] = m.range.split(/[–-]/).map(Number);
    return id >= a && id <= b;
  });
  return meta ? meta.id : 1;
}

function rkStars(n) {
  return `<span class="rk-stars">${'★'.repeat(n)}<span class="rk-stars-off">${'★'.repeat(3 - n)}</span></span>`;
}

function renderRkPicker() {
  const chEl = document.getElementById('rkChapters');
  const lvEl = document.getElementById('rkLevels');
  chEl.innerHTML = CHAPTER_META.map(
    (m) => `<button class="rk-chip ${m.id === rk.chapter ? 'active' : ''}" data-ch="${m.id}">B${m.id}</button>`
  ).join('');
  const lvls = CAMPAIGN_LEVELS.filter((l) => chapterOfLevel(l.id) === rk.chapter);
  lvEl.innerHTML = lvls
    .map((l) => {
      const done = save.completed[l.id];
      return `<button class="rk-lvl ${l.id === rk.levelId ? 'active' : ''} ${done ? 'done' : ''}" data-lvl="${l.id}" title="${escapeHtml(l.name)}">${String(l.id).padStart(2, '0')}</button>`;
    })
    .join('');
}

function currentRkBoard() {
  if (rk.tab === 'daily') {
    const day = getTodayDateKey();
    return { key: `daily:${day}`, code: 'GÜNÜN LABİRENTİ', name: day.split('-').reverse().join('.'), best: save.dailyBest[day] };
  }
  const lvl = CAMPAIGN_LEVELS.find((l) => l.id === rk.levelId) || CAMPAIGN_LEVELS[0];
  return { key: `lvl:${lvl.id}`, code: lvl.code, name: lvl.name, best: save.bestTimes[lvl.id] };
}

async function loadRanking() {
  const board = currentRkBoard();
  const token = ++rk.token;
  const nick = getNickname();
  const podium = document.getElementById('rkPodium');
  const list = document.getElementById('rkList');
  const empty = document.getElementById('rkEmpty');
  const status = document.getElementById('rkStatus');
  const mine = document.getElementById('rkMine');

  document.getElementById('rkBoardCode').textContent = board.code;
  document.getElementById('rkBoardName').textContent = board.name;
  podium.innerHTML = '';
  list.innerHTML = '';
  empty.classList.add('hidden');
  status.textContent = 'Yükleniyor…';

  if (board.best) {
    mine.classList.remove('hidden');
    mine.innerHTML = `<span>Senin en iyin${nick ? ` · <b>${escapeHtml(nick)}</b>` : ''}</span><strong>${formatTime(board.best)}</strong>`;
  } else {
    mine.classList.add('hidden');
  }

  try {
    const rows = await fetchTop(board.key, 10);
    if (token !== rk.token) return;
    status.textContent = '';
    if (!rows || rows.length === 0) {
      empty.classList.remove('hidden');
      return;
    }
    const isMe = (r) => nick && r.nickname === nick;
    // Kürsü: 2. — 1. — 3.
    const order = [1, 0, 2].filter((i) => rows[i]);
    podium.innerHTML = order
      .map((i) => {
        const r = rows[i];
        const medal = ['🥇', '🥈', '🥉'][i];
        return `<div class="rk-pod rk-pod-${i + 1} ${isMe(r) ? 'me' : ''}">
          <div class="rk-medal">${medal}</div>
          <div class="rk-pod-name">${escapeHtml(r.nickname)}</div>
          ${rkStars(r.stars)}
          <div class="rk-pod-time">${formatTime(r.time_ms / 1000)}</div>
          <div class="rk-pod-base">${i + 1}</div>
        </div>`;
      })
      .join('');
    list.innerHTML = rows
      .slice(3)
      .map(
        (r, k) => `<li class="${isMe(r) ? 'me' : ''}"><span class="rk-pos">${k + 4}</span><span class="rk-player">${escapeHtml(r.nickname)}</span>${rkStars(r.stars)}<span class="rk-time">${formatTime(r.time_ms / 1000)}</span></li>`
      )
      .join('');
  } catch {
    if (token === rk.token) status.textContent = 'Sıralamaya bağlanılamadı. İnternet bağlantını kontrol et.';
  }
}

function setRkTab(tab) {
  rk.tab = tab;
  document.querySelectorAll('.rk-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  document.getElementById('rkPicker').classList.toggle('hidden', tab !== 'levels');
  if (tab === 'levels') renderRkPicker();
  loadRanking();
}

document.querySelectorAll('.rk-tab').forEach((b) => b.addEventListener('click', () => setRkTab(b.dataset.tab)));
document.getElementById('rkChapters').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-ch]');
  if (!btn) return;
  rk.chapter = Number(btn.dataset.ch);
  const first = CAMPAIGN_LEVELS.find((l) => chapterOfLevel(l.id) === rk.chapter);
  if (first) rk.levelId = first.id;
  renderRkPicker();
  loadRanking();
});
document.getElementById('rkLevels').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-lvl]');
  if (!btn) return;
  rk.levelId = Number(btn.dataset.lvl);
  renderRkPicker();
  loadRanking();
});

document.getElementById('btnRanking').addEventListener('click', () => {
  audio.init();
  // Bölümler sekmesi son oynanan bölümden açılsın
  const cur = CAMPAIGN_LEVELS[currentLevelIndex];
  if (cur) {
    rk.levelId = cur.id;
    rk.chapter = chapterOfLevel(cur.id);
  }
  showOverlay(rankingModal);
  setRkTab(rk.tab);
});
document.getElementById('btnCloseRanking').addEventListener('click', () => showOverlay(menuOverlay));
btnLevelsPro.addEventListener('click', () => {
  if (save.unlockedPro) startDailyRun();
  else showOverlay(unlockModal);
});

btnDaily.addEventListener('click', () => {
  audio.init();
  if (save.unlockedPro) {
    startDailyRun();
  } else {
    showOverlay(unlockModal);
  }
});

btnUnlockBanner.addEventListener('click', () => {
  audio.init();
  showOverlay(unlockModal);
});

btnCloseUnlock.addEventListener('click', () => {
  if (engine.mode === 'menu') showOverlay(menuOverlay);
  else showOverlay(clearModal);
});

btnConfirmUnlock.addEventListener('click', () => {
  audio.init();
  save.unlockedPro = true;
  writeSave(save);
  refreshMenuUI();
  startDailyRun();
});

btnBackMenu.addEventListener('click', goToMenu);
btnReturnEditor.addEventListener('click', () => returnToEditor());

btnRestart.addEventListener('click', () => {
  audio.init();
  if (playingDaily) startDailyRun();
  else if (playingCustomLevel) engine.loadLevel(playingCustomLevel, true);
  else engine.loadLevel(CAMPAIGN_LEVELS[currentLevelIndex], true);
});

btnMute.addEventListener('click', () => {
  audio.init();
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
});

btnToggleTouch.addEventListener('click', () => {
  forceTouchUI = !forceTouchUI;
  updateTouchVisibility(engine.mode !== 'menu');
});

btnNextLevel.addEventListener('click', () => {
  audio.init();
  if (testingFromEditor) {
    returnToEditor();
  } else if (playingCustomLevel && playingCustomLevel.communityId) {
    goToMenu();
    openCommunity();
  } else if (playingCustomLevel) {
    startCustomLevel(playingCustomLevel, false);
  } else if (playingDaily) {
    startDailyRun();
  } else if (currentLevelIndex < CAMPAIGN_LEVELS.length - 1) {
    const nextLvl = CAMPAIGN_LEVELS[currentLevelIndex + 1];
    if (isLevelUnlocked(nextLvl)) startCampaignLevel(currentLevelIndex + 1);
    else if (!isLevelPaidFor(nextLvl)) showOverlay(unlockModal);
    else goToMenu();
  } else if (save.unlockedPro) {
    startDailyRun();
  } else {
    showOverlay(unlockModal);
  }
});

btnReplayLevel.addEventListener('click', () => {
  audio.init();
  if (playingDaily) startDailyRun();
  else if (playingCustomLevel) startCustomLevel(playingCustomLevel, testingFromEditor);
  else startCampaignLevel(currentLevelIndex);
});

btnClearMenu.addEventListener('click', () => {
  if (testingFromEditor) returnToEditor();
  else goToMenu();
});

// --- Visual Level Editor Controller ---

const TOOL_TIPS = {
  wall: 'Sürükleyerek duvar çiz • Sağ tık = Silgi • Ctrl+Z = Geri Al',
  water: 'Sürükleyerek yüksek ses çıkaran Su Havuzu ekle',
  moss: 'Sürükleyerek sesi tamamen yutan Sessiz Yosun ekle',
  hazard: 'Sürükleyerek ölümcül Kırmızı Tuzak ekle',
  door: 'Sürükleyerek Kilitli Kapı çiz (Sarı Düğmeye otomatik bağlanır)',
  switch: 'Tıklayarak Sarı Düğme koy (en yakın kilitsiz kapıya otomatik bağlanır)',
  hunter: 'Tıkla: Avcı ekle • Boşluğa tekrar tıkla: Devriye rotası çiz • Avcıya tıkla: Seçimi bitir',
  stalker: 'Tıklayarak sadece sesle hareket eden Stalker ekle',
  spawn: 'Tıklayarak oyuncu başlangıç noktasını taşı',
  exit: 'Tıklayarak Yeşil Çıkış kapısını taşı',
  erase: 'Herhangi bir duvar, bölge, yaratık veya devriye noktasına tıklayarak sil',
};

function showEditorToast(msg) {
  clearTimeout(toastTimeout);
  edToast.textContent = msg;
  edToast.classList.remove('hidden');
  toastTimeout = setTimeout(() => edToast.classList.add('hidden'), 2400);
}

function syncEditorInputs(lvl) {
  edNameInput.value = lvl.name || 'YENİ SEKTÖR';
  edPebblesInput.value = String(lvl.pebbles ?? 4);
  edLuresInput.value = String(lvl.lures ?? 1);
  const sizeVal = `${lvl.width}x${lvl.height}`;
  if ([...edSizeSelect.options].some((o) => o.value === sizeVal)) {
    edSizeSelect.value = sizeVal;
  }
}

function refreshEditorLoadDropdown() {
  edLoadSelect.innerHTML = '<option value="">— Harita Yükle / Remixle —</option>';

  if (save.customLevels.length > 0) {
    const grp = document.createElement('optgroup');
    grp.label = 'Özel Sektörlerim';
    save.customLevels.forEach((cl, idx) => {
      const opt = document.createElement('option');
      opt.value = `custom:${idx}`;
      opt.textContent = `★ ${cl.name}`;
      grp.appendChild(opt);
    });
    edLoadSelect.appendChild(grp);
  }

  const officialGrp = document.createElement('optgroup');
  officialGrp.label = 'Resmi Bölümler (Remixle)';
  CAMPAIGN_LEVELS.forEach((lvl, idx) => {
    const opt = document.createElement('option');
    opt.value = `official:${idx}`;
    opt.textContent = `${lvl.code} — ${lvl.name}`;
    officialGrp.appendChild(opt);
  });
  edLoadSelect.appendChild(officialGrp);
}

const editor = new LevelEditor(canvas, {
  onValidation(v) {
    edValidation.textContent = v.ok ? `✓ ${v.message}` : `⚠ ${v.message}`;
    edValidation.className = `ed-valid ${v.ok ? 'ok' : 'err'}`;
  },
  onToolChange(t) {
    edToolsGrid.querySelectorAll('.ed-tool').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === t);
    });
    edTipBar.textContent = TOOL_TIPS[t] || TOOL_TIPS.wall;
  },
  onLevelMutated(lvl) {
    syncEditorInputs(lvl);
    refreshShareState();
  },
});

function openEditor(levelToLoad = null) {
  audio.init();
  hideAllOverlays();
  gameHud.classList.add('hidden');
  desktopHints.classList.add('hidden');
  levelBanner.classList.add('hidden');
  deathBanner.classList.add('hidden');
  updateTouchVisibility(false);

  engine.stop();
  editorUi.classList.remove('hidden');
  editor.open(levelToLoad);
  syncEditorInputs(editor.level);
  refreshEditorLoadDropdown();
  refreshShareState();
}

function returnToEditor() {
  testingFromEditor = false;
  hideAllOverlays();
  gameHud.classList.add('hidden');
  desktopHints.classList.add('hidden');
  levelBanner.classList.add('hidden');
  deathBanner.classList.add('hidden');
  btnReturnEditor.classList.add('hidden');
  updateTouchVisibility(false);

  engine.stop();
  editorUi.classList.remove('hidden');
  editor.open(null); // Keep current in-progress map!
  syncEditorInputs(editor.level);
  refreshShareState();
}

btnOpenEditor.addEventListener('click', () => openEditor(null));
edBtnBack.addEventListener('click', goToMenu);

edToolsGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('.ed-tool');
  if (!btn) return;
  editor.setTool(btn.dataset.tool);
});

edNameInput.addEventListener('input', () => {
  editor.level.name = edNameInput.value.trim().toUpperCase() || 'YENİ SEKTÖR';
});

edSizeSelect.addEventListener('change', () => {
  const [w, h] = edSizeSelect.value.split('x').map(Number);
  if (w && h) editor.setSize(w, h);
});

edPebblesInput.addEventListener('change', () => {
  editor.level.pebbles = Math.max(0, Math.min(10, Number(edPebblesInput.value) || 0));
});

edLuresInput.addEventListener('change', () => {
  editor.level.lures = Math.max(0, Math.min(5, Number(edLuresInput.value) || 0));
});

edBtnUndo.addEventListener('click', () => {
  if (!editor.undo()) showEditorToast('Geri alınacak işlem yok.');
});

edBtnClear.addEventListener('click', () => {
  editor.clearInterior();
  showEditorToast('İçerik temizlendi (Ctrl+Z ile geri alabilirsin)');
});

edBtnNew.addEventListener('click', () => {
  editor.open(createBlankEditorLevel());
  syncEditorInputs(editor.level);
  refreshShareState();
  edLoadSelect.value = '';
  showEditorToast('Yeni boş sektör oluşturuldu.');
});

edLoadSelect.addEventListener('change', () => {
  const val = edLoadSelect.value;
  if (!val) return;
  const [kind, idxStr] = val.split(':');
  const idx = Number(idxStr);
  if (kind === 'custom' && save.customLevels[idx]) {
    editor.open(save.customLevels[idx]);
    syncEditorInputs(editor.level);
    refreshShareState();
    showEditorToast(`Yüklendi: ${editor.level.name}`);
  } else if (kind === 'official' && CAMPAIGN_LEVELS[idx]) {
    editor.open(CAMPAIGN_LEVELS[idx]);
    syncEditorInputs(editor.level);
    refreshShareState();
    showEditorToast(`Remix için yüklendi: ${CAMPAIGN_LEVELS[idx].code}`);
  }
});

edBtnSave.addEventListener('click', () => {
  editor.level.name = edNameInput.value.trim().toUpperCase() || 'YENİ SEKTÖR';
  const snapshot = JSON.parse(JSON.stringify(editor.level));
  const existingIdx = save.customLevels.findIndex((c) => c.id === snapshot.id);
  if (existingIdx !== -1) {
    save.customLevels[existingIdx] = snapshot;
  } else {
    save.customLevels.push(snapshot);
  }
  writeSave(save);
  refreshEditorLoadDropdown();
  showEditorToast(`"${snapshot.name}" Özel Sektörlerime kaydedildi!`);
});

edBtnExport.addEventListener('click', async () => {
  const playable = buildPlayableLevel(editor.level);
  const text = JSON.stringify(playable, null, 2);
  try {
    await navigator.clipboard.writeText(text);
    showEditorToast('Harita JSON kodu panoya kopyalandı!');
  } catch {
    showEditorToast('Kopyalama için tarayıcı izni gerekiyor.');
  }
});

edBtnTest.addEventListener('click', () => {
  const v = editor.validate();
  if (!v.ok) {
    showEditorToast(`Test edilemez: ${v.message}`);
    return;
  }
  editor.level.name = edNameInput.value.trim().toUpperCase() || 'YENİ SEKTÖR';
  const playable = buildPlayableLevel(editor.level);
  editor.close();
  engine.start();
  startCustomLevel(playable, true);
});

// ================= TOPLULUK HARİTALARI =================

const edBtnShare = document.getElementById('edBtnShare');

function isEditorVerified() {
  const lvl = editor.level;
  return Boolean(lvl && lvl.verified && lvl.verified.fp === mapFingerprint(lvl));
}

function refreshShareState() {
  if (!edBtnShare) return;
  const ok = isEditorVerified();
  edBtnShare.classList.toggle('ready', ok);
  edBtnShare.title = ok ? 'Haritayı toplulukla paylaş' : 'Paylaşmak için önce ▶ TEST ET ile haritayı kendin bitir';
}

/** Küçük harita önizlemesi çizer (editör verisi: iç duvarlar + dış çerçeve). */
function drawMapThumb(cv, d) {
  const ctx = cv.getContext('2d');
  const W = cv.width;
  const H = cv.height;
  ctx.fillStyle = '#05060a';
  ctx.fillRect(0, 0, W, H);
  if (!d || !d.width) return;
  const sc = Math.min(W / d.width, H / d.height);
  const ox = (W - d.width * sc) / 2;
  const oy = (H - d.height * sc) / 2;
  const R = (r, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(ox + r.x * sc, oy + r.y * sc, Math.max(1, r.w * sc), Math.max(1, r.h * sc));
  };
  (d.water || []).forEach((r) => R(r, 'rgba(56,140,220,0.55)'));
  (d.moss || []).forEach((r) => R(r, 'rgba(45,180,140,0.5)'));
  (d.walls || []).forEach((r) => R(r, '#b8bec8'));
  (d.hazards || []).forEach((r) => R(r, '#e0344f'));
  (d.doors || []).forEach((r) => R(r, '#f2b42a'));
  ctx.strokeStyle = '#b8bec8';
  ctx.lineWidth = Math.max(1.5, 22 * sc);
  ctx.strokeRect(ox + 11 * sc, oy + 11 * sc, d.width * sc - 22 * sc, d.height * sc - 22 * sc);
  const dot = (p, r, col) => {
    if (!p) return;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(ox + p.x * sc, oy + p.y * sc, r, 0, Math.PI * 2);
    ctx.fill();
  };
  (d.switches || []).forEach((p) => dot(p, 2.5, '#fcd34d'));
  (d.hunters || []).forEach((p) => dot(p, 3, '#ff4d6a'));
  (d.stalkers || []).forEach((p) => dot(p, 3, '#fb923c'));
  dot(d.spawn, 3.5, '#ffffff');
  dot(d.exit, 4, '#4ade80');
}

function formatAgo(iso) {
  const sec = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (sec < 60) return 'az önce';
  if (sec < 3600) return `${Math.floor(sec / 60)} dk önce`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} sa önce`;
  if (sec < 86400 * 30) return `${Math.floor(sec / 86400)} gün önce`;
  return new Date(iso).toLocaleDateString('tr-TR');
}

// ---- Paylaşma penceresi ----
const shareTitle = document.getElementById('shareTitle');
const shareAuthor = document.getElementById('shareAuthor');
const shareStatus = document.getElementById('shareStatus');
const shareSubmit = document.getElementById('shareSubmit');
let sharePublishedId = null;

function openShareModal() {
  if (!isEditorVerified()) {
    showEditorToast('Paylaşmak için önce ▶ TEST ET ile haritayı kendin bitir.');
    return;
  }
  const v = editor.validate();
  if (!v.ok) {
    showEditorToast(`Paylaşılamaz: ${v.message}`);
    return;
  }
  sharePublishedId = null;
  shareTitle.value = (edNameInput.value.trim() || editor.level.name || '').slice(0, 26);
  shareAuthor.value = getNickname();
  shareStatus.textContent = '';
  shareStatus.className = 'share-status';
  shareSubmit.disabled = false;
  shareSubmit.textContent = 'YAYINLA';
  document.getElementById('shareVerified').textContent = `✓ Sen bitirdin: ${formatTime(editor.level.verified.ms / 1000)}`;
  drawMapThumb(document.getElementById('shareThumb'), mapDataForUpload(editor.level));
  showOverlay(shareModal);
  setTimeout(() => shareTitle.focus(), 50);
}

function closeShareModal() {
  shareModal.classList.remove('visible');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

edBtnShare.addEventListener('click', openShareModal);
// Çizim, silme, geri alma vb. her editör etkileşiminden sonra PAYLAŞ durumunu güncelle
['pointerup', 'mouseup', 'touchend', 'keyup', 'click', 'change'].forEach((evt) =>
  editorUi.addEventListener(evt, () => setTimeout(refreshShareState, 0))
);
canvas.addEventListener('pointerup', () => editor.active && setTimeout(refreshShareState, 0));
window.addEventListener('keyup', () => editor.active && setTimeout(refreshShareState, 0));
document.getElementById('btnCloseShare').addEventListener('click', closeShareModal);

document.getElementById('shareForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sharePublishedId) {
    // Yayınlandıktan sonra düğme "Topluluğa git" olur
    goToMenu();
    openCommunity('new');
    return;
  }
  const title = shareTitle.value.trim().toLocaleUpperCase('tr-TR');
  const author = shareAuthor.value.trim();
  if (title.length < 3) {
    shareStatus.textContent = 'Harita adı en az 3 karakter olmalı.';
    shareStatus.className = 'share-status err';
    return;
  }
  if (author.length < 2) {
    shareStatus.textContent = 'Takma ad en az 2 karakter olmalı.';
    shareStatus.className = 'share-status err';
    return;
  }
  if (!isEditorVerified()) {
    shareStatus.textContent = 'Harita değişmiş; önce tekrar TEST ET ile bitir.';
    shareStatus.className = 'share-status err';
    return;
  }
  shareSubmit.disabled = true;
  shareSubmit.textContent = 'YAYINLANIYOR…';
  shareStatus.textContent = '';
  try {
    if (!getNickname()) setNickname(author);
    const id = await publishMap({
      author,
      title,
      data: mapDataForUpload(editor.level),
      verifyMs: editor.level.verified.ms,
    });
    sharePublishedId = id;
    // Yerel olarak da sakla
    editor.level.name = title;
    editor.level.publishedId = id;
    const snapshot = JSON.parse(JSON.stringify(editor.level));
    const existingIdx = save.customLevels.findIndex((c) => c.id === snapshot.id);
    if (existingIdx !== -1) save.customLevels[existingIdx] = snapshot;
    else save.customLevels.push(snapshot);
    writeSave(save);
    refreshEditorLoadDropdown();
    edNameInput.value = title;
    shareStatus.textContent = `🎉 Yayınlandı! "${title}" artık Topluluk Haritaları'nda.`;
    shareStatus.className = 'share-status ok';
    shareSubmit.disabled = false;
    shareSubmit.textContent = 'TOPLULUĞA GİT →';
  } catch (err) {
    shareSubmit.disabled = false;
    shareSubmit.textContent = 'YAYINLA';
    shareStatus.textContent = `Yayınlanamadı: ${err && err.message ? err.message : 'bağlantı hatası'}`;
    shareStatus.className = 'share-status err';
  }
});

// ---- Topluluk ekranı ----
const cmGrid = document.getElementById('cmGrid');
const cmEmpty = document.getElementById('cmEmpty');
const cmStatus = document.getElementById('cmStatus');
const cmMore = document.getElementById('cmMore');
const CM_PAGE = 12;
const cm = { tab: 'new', offset: 0, token: 0, done: false };

function cmBadges(row) {
  const parts = [];
  if (row.hunters) parts.push(`<span title="Avcı">🔴 ${row.hunters}</span>`);
  if (row.stalkers) parts.push(`<span title="Stalker">🟠 ${row.stalkers}</span>`);
  if (row.has_doors) parts.push('<span title="Kapı-düğme bulmacası">🚪</span>');
  return parts.join('');
}

function renderCommunityCards(rows, append) {
  if (!append) cmGrid.innerHTML = '';
  rows.forEach((row) => {
    const card = document.createElement('button');
    card.className = 'cm-card';
    card.type = 'button';
    card.innerHTML = `
      <canvas class="cm-thumb" width="320" height="200"></canvas>
      <div class="cm-card-body">
        <div class="cm-card-title">${escapeHtml(row.title)}</div>
        <div class="cm-card-author">${escapeHtml(row.author)} • ${formatAgo(row.created_at)}</div>
        <div class="cm-card-meta">
          <span>👍 ${row.likes}</span><span>▶ ${row.plays}</span>${cmBadges(row)}
        </div>
      </div>`;
    drawMapThumb(card.querySelector('canvas'), row.data);
    card.addEventListener('click', () => startCommunityMap(row));
    cmGrid.appendChild(card);
  });
}

function renderMyMaps(rows) {
  cmGrid.innerHTML = '';
  rows.forEach((row) => {
    const item = document.createElement('div');
    item.className = `cm-mine ${row.hidden ? 'is-hidden' : ''}`;
    item.innerHTML = `
      <div class="cm-mine-info">
        <div class="cm-card-title">${escapeHtml(row.title)}</div>
        <div class="cm-card-meta"><span>👍 ${row.likes}</span><span>▶ ${row.plays}</span><span>${formatAgo(row.created_at)}</span>
        ${row.hidden ? '<span class="cm-hidden-tag">Bildirimler nedeniyle gizlendi</span>' : ''}</div>
      </div>
      <div class="cm-mine-btns">
        ${row.hidden ? '' : '<button class="cm-mini-btn" data-act="play">▶ Oyna</button>'}
        <button class="cm-mini-btn danger" data-act="del">🗑 Sil</button>
      </div>`;
    item.querySelector('[data-act="play"]')?.addEventListener('click', async () => {
      cmStatus.textContent = 'Yükleniyor…';
      try {
        const full = await getMap(row.id);
        if (full) startCommunityMap(full);
        else cmStatus.textContent = 'Harita bulunamadı.';
      } catch {
        cmStatus.textContent = 'Bağlanılamadı.';
      }
    });
    const del = item.querySelector('[data-act="del"]');
    del.addEventListener('click', async () => {
      if (!del.classList.contains('confirm')) {
        del.classList.add('confirm');
        del.textContent = 'Emin misin? Sil';
        setTimeout(() => {
          del.classList.remove('confirm');
          del.textContent = '🗑 Sil';
        }, 3500);
        return;
      }
      del.disabled = true;
      try {
        await deleteMyMap(row.id);
        item.remove();
        if (!cmGrid.children.length) showCmEmpty('mine');
      } catch (err) {
        del.disabled = false;
        cmStatus.textContent = `Silinemedi: ${err?.message || 'bağlantı hatası'}`;
      }
    });
    cmGrid.appendChild(item);
  });
}

function showCmEmpty(tab) {
  cmEmpty.classList.remove('hidden');
  document.getElementById('cmEmptyTitle').textContent = tab === 'mine' ? 'Henüz harita paylaşmadın' : 'Henüz harita yok';
  document.getElementById('cmEmptySub').textContent =
    "Bölüm Editörü'nde bir harita yap, ▶ TEST ET ile bitir ve 🌍 PAYLAŞ'a bas.";
}

async function loadCommunity(append = false) {
  const token = ++cm.token;
  if (!append) {
    cm.offset = 0;
    cm.done = false;
    cmGrid.innerHTML = '';
  }
  cmEmpty.classList.add('hidden');
  cmMore.classList.add('hidden');
  cmStatus.textContent = 'Yükleniyor…';
  cmGrid.classList.toggle('cm-list-mode', cm.tab === 'mine');
  try {
    if (cm.tab === 'mine') {
      const rows = await myMaps();
      if (token !== cm.token) return;
      cmStatus.textContent = '';
      if (!rows || !rows.length) showCmEmpty('mine');
      else renderMyMaps(rows);
      return;
    }
    const rows = await listMaps(cm.tab, cm.offset, CM_PAGE);
    if (token !== cm.token) return;
    cmStatus.textContent = '';
    if (!append && (!rows || rows.length === 0)) {
      showCmEmpty(cm.tab);
      return;
    }
    renderCommunityCards(rows, append);
    cm.offset += rows.length;
    cm.done = rows.length < CM_PAGE;
    cmMore.classList.toggle('hidden', cm.done);
  } catch {
    if (token === cm.token) cmStatus.textContent = 'Topluluğa bağlanılamadı. İnternet bağlantını kontrol et.';
  }
}

function openCommunity(tab = cm.tab) {
  audio.init();
  cm.tab = tab;
  document.querySelectorAll('[data-cm]').forEach((b) => b.classList.toggle('active', b.dataset.cm === tab));
  showOverlay(communityModal);
  loadCommunity(false);
}

document.querySelectorAll('[data-cm]').forEach((b) =>
  b.addEventListener('click', () => {
    cm.tab = b.dataset.cm;
    document.querySelectorAll('[data-cm]').forEach((x) => x.classList.toggle('active', x === b));
    loadCommunity(false);
  })
);
cmMore.addEventListener('click', () => loadCommunity(true));
document.getElementById('btnCommunity').addEventListener('click', () => openCommunity());
document.getElementById('btnCloseCommunity').addEventListener('click', () => showOverlay(menuOverlay));

function startCommunityMap(row) {
  const title = String(row.title || 'TOPLULUK HARİTASI').toLocaleUpperCase('tr-TR');
  const lvl = buildPlayableLevel({
    ...row.data,
    id: `map-${row.id}`,
    code: 'TOPLULUK',
    name: title,
    subtitle: `Tasarlayan: ${row.author}`,
  });
  lvl.name = title;
  lvl.communityId = row.id;
  lvl.communityAuthor = row.author;
  lvl.hintMobile = `Tasarlayan: ${row.author}`;
  registerPlay(row.id).catch(() => {});
  startCustomLevel(lvl, false);
}

// ---- Bitiş ekranı: beğen / bildir ----
const cmLikeBtn = document.getElementById('cmLikeBtn');
const cmLikeCount = document.getElementById('cmLikeCount');
const cmReportBtn = document.getElementById('cmReportBtn');
let cmCurrentMapId = null;

async function showCommunityActions(level) {
  cmCurrentMapId = level.communityId;
  const box = document.getElementById('cmActions');
  box.classList.remove('hidden');
  document.getElementById('cmAuthor').innerHTML = `Tasarlayan: <b>${escapeHtml(level.communityAuthor || '?')}</b>`;
  cmLikeBtn.disabled = true;
  cmLikeBtn.classList.remove('liked');
  cmReportBtn.disabled = false;
  cmReportBtn.textContent = '⚑ Bildir';
  cmReportBtn.classList.remove('confirm');
  cmLikeCount.textContent = '…';
  try {
    const [st, full] = await Promise.all([mapStatus(level.communityId), getMap(level.communityId)]);
    if (cmCurrentMapId !== level.communityId) return;
    cmLikeCount.textContent = String(full ? full.likes : 0);
    cmLikeBtn.classList.toggle('liked', Boolean(st && st.liked));
    if (st && st.mine) {
      cmLikeBtn.disabled = true;
      cmLikeBtn.title = 'Kendi haritan';
      cmReportBtn.disabled = true;
    } else {
      cmLikeBtn.disabled = false;
      cmLikeBtn.title = st && st.liked ? 'Beğeniyi geri al' : 'Bu haritayı beğen';
    }
    if (st && st.reported) {
      cmReportBtn.disabled = true;
      cmReportBtn.textContent = '⚑ Bildirildi';
    }
  } catch {
    cmLikeCount.textContent = '?';
  }
}

cmLikeBtn.addEventListener('click', async () => {
  if (!cmCurrentMapId) return;
  cmLikeBtn.disabled = true;
  try {
    const res = await toggleLike(cmCurrentMapId);
    cmLikeCount.textContent = String(res.likes);
    cmLikeBtn.classList.toggle('liked', Boolean(res.liked));
    cmLikeBtn.title = res.liked ? 'Beğeniyi geri al' : 'Bu haritayı beğen';
  } catch (err) {
    cmLikeBtn.title = err?.message || 'Beğenilemedi';
  } finally {
    cmLikeBtn.disabled = false;
  }
});

cmReportBtn.addEventListener('click', async () => {
  if (!cmCurrentMapId) return;
  if (!cmReportBtn.classList.contains('confirm')) {
    cmReportBtn.classList.add('confirm');
    cmReportBtn.textContent = 'Uygunsuz mu? Onayla';
    return;
  }
  cmReportBtn.disabled = true;
  try {
    await reportMap(cmCurrentMapId);
    cmReportBtn.textContent = '⚑ Bildirildi, teşekkürler';
  } catch (err) {
    cmReportBtn.textContent = err?.message || 'Bildirilemedi';
  }
});

// ================= OYUNCU ADI (ilk açılış penceresi) =================
const NAME_WORDS = ['Gölge', 'Yankı', 'Sessiz', 'Fısıltı', 'Baykuş', 'Yarasa', 'Sonar', 'Hayalet', 'Karanlık', 'Kedi', 'Tilki', 'Kurt', 'Sis', 'Gece'];

function suggestNickname() {
  const w = NAME_WORDS[Math.floor(Math.random() * NAME_WORDS.length)];
  const n = String(Math.floor(1000 + Math.random() * 9000));
  return `${w}-${n}`;
}

const nameInput = document.getElementById('nameInput');
const nameStatus = document.getElementById('nameStatus');
const nameSubmit = document.getElementById('nameSubmit');
let nameModalReturn = null;

function refreshPlayerChip() {
  const label = document.getElementById('playerNameLabel');
  if (label) label.textContent = getNickname() || 'Adını seç';
}

function openNameModal(isFirst) {
  const current = getNickname();
  document.getElementById('nameModalTitle').textContent = isFirst ? 'Sıralamada görünecek adın?' : 'Adını değiştir';
  document.getElementById('nameModalSub').textContent = isFirst
    ? 'Bitirdiğin her bölüm bu adla sıralamaya girer. Sonra menüden değiştirebilirsin.'
    : 'Eski skorların da yeni adınla görünür.';
  nameSubmit.textContent = isFirst ? 'BAŞLA →' : 'KAYDET';
  nameInput.value = current || suggestNickname();
  nameStatus.textContent = '';
  nameStatus.className = 'name-status';
  nameSubmit.disabled = false;
  nameModalReturn = isFirst ? 'first' : 'menu';
  showOverlay(nameModal);
  setTimeout(() => {
    nameInput.focus();
    nameInput.select();
  }, 60);
}

document.getElementById('nameDice').addEventListener('click', () => {
  nameInput.value = suggestNickname();
  nameStatus.textContent = '';
  nameInput.focus();
});

document.getElementById('nameForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  audio.init();
  let name = nameInput.value.trim();
  if (name.length < 2) name = suggestNickname();
  const prev = getNickname();
  nameSubmit.disabled = true;
  try {
    // Sunucuda filtreden geçir; eski skorlar varsa yeni adla güncellenir
    name = (await renamePlayer(name)) || name;
  } catch (err) {
    const msg = err && err.message ? err.message : '';
    if (/takma ad/i.test(msg)) {
      nameStatus.textContent = msg;
      nameStatus.className = 'name-status err';
      nameSubmit.disabled = false;
      return;
    }
    // Bağlantı yoksa yine de yerelde kaydet, skor gönderilirken sunucu kontrol eder
  }
  setNickname(name);
  refreshPlayerChip();
  nameInput.blur();
  nameSubmit.disabled = false;
  if (nameModalReturn === 'menu' && prev && prev !== name) {
    nameStatus.textContent = '';
  }
  showOverlay(menuOverlay);
});

document.getElementById('btnPlayerName').addEventListener('click', () => openNameModal(false));

// --- Keyboard Controls ---

window.addEventListener('keydown', (e) => {
  // Editor keyboard shortcuts (do not intercept typing inside name/number inputs)
  if (editor.active) {
    if (shareModal.classList.contains('visible')) {
      if (e.code === 'Escape') closeShareModal();
      return;
    }
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
      e.preventDefault();
      editor.undo();
      return;
    }
    if (e.code === 'Escape') {
      if (editor.selectedHunterIdx !== -1) {
        editor.selectedHunterIdx = -1;
      } else {
        goToMenu();
      }
    }
    return;
  }

  // Sıralama takma adı vb. yazı alanlarına yazarken oyun tuşlarını yakalama
  {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  }

  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }

  audio.init();
  engine.keys.add(e.code);

  if (e.code === 'Escape') {
    if (testingFromEditor && (engine.mode === 'playing' || engine.mode === 'dead')) {
      returnToEditor();
    } else if (engine.mode === 'playing' || engine.mode === 'dead') {
      goToMenu();
    } else if (levelsModal.classList.contains('visible') || unlockModal.classList.contains('visible')) {
      showOverlay(menuOverlay);
    }
    return;
  }

  if (e.code === 'KeyM') {
    audio.init();
    const muted = audio.toggleMute();
    btnMute.textContent = muted ? '🔇' : '🔊';
    return;
  }

  if (engine.mode !== 'playing') return;

  if (e.code === 'Space') {
    engine.triggerSonarClap();
  } else if (e.code === 'KeyE') {
    engine.triggerDirectionalSonar();
  } else if (e.code === 'KeyF') {
    engine.throwPebble(engine.mouseWorld.x, engine.mouseWorld.y);
  } else if (e.code === 'KeyG') {
    engine.throwLure(engine.mouseWorld.x, engine.mouseWorld.y);
  } else if (e.code === 'KeyR') {
    if (playingDaily) startDailyRun();
    else if (playingCustomLevel) engine.loadLevel(playingCustomLevel, true);
    else engine.loadLevel(CAMPAIGN_LEVELS[currentLevelIndex], true);
  }
});

window.addEventListener('keyup', (e) => {
  engine.keys.delete(e.code);
});

window.addEventListener('blur', () => {
  releaseFocusAndInputs();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) releaseFocusAndInputs();
});

// --- Mouse Controls (Desktop Aim, Pebble Throw, Directional Sonar & Menu Echo) ---

window.addEventListener('mousemove', (e) => {
  engine.mouseScreen.x = e.clientX;
  engine.mouseScreen.y = e.clientY;
});

canvas.addEventListener('mousedown', (e) => {
  if (editor.active) return;
  audio.init();
  if (engine.mode === 'menu') {
    engine.emitMenuEcho(e.clientX, e.clientY);
    audio.playSonarClap(false);
    return;
  }
  if (engine.mode !== 'playing') return;

  engine.mouseScreen.x = e.clientX;
  engine.mouseScreen.y = e.clientY;
  const wx = (e.clientX - engine.viewW / 2) / engine.cam.zoom + engine.cam.x;
  const wy = (e.clientY - engine.viewH / 2) / engine.cam.zoom + engine.cam.y;

  if (e.button === 0) {
    // Left click throws pebble toward cursor (or pings if out of pebbles)
    if (engine.player && engine.player.pebblesLeft > 0) {
      engine.throwPebble(wx, wy);
    } else {
      engine.triggerDirectionalSonar(Math.atan2(wy - engine.player.y, wx - engine.player.x));
    }
  } else if (e.button === 2) {
    // Right click sends directional sonar cone
    const ang = Math.atan2(wy - engine.player.y, wx - engine.player.x);
    engine.triggerDirectionalSonar(ang);
  }
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Clicking background of menu overlay also emits interactive echoes!
menuOverlay.addEventListener('mousedown', (e) => {
  if (e.target === menuOverlay) {
    audio.init();
    engine.emitMenuEcho(e.clientX, e.clientY);
    audio.playSonarClap(false);
  }
});

// --- Mobile Touch Virtual Joystick & Action Buttons ---

canvas.addEventListener(
  'touchstart',
  (e) => {
    if (editor.active) return;
    audio.init();
    if (engine.mode === 'menu') {
      const t = e.changedTouches[0];
      engine.emitMenuEcho(t.clientX, t.clientY);
      return;
    }
    if (engine.mode !== 'playing') return;

    forceTouchUI = true;
    updateTouchVisibility(true);

    for (const t of e.changedTouches) {
      if (joystickTouchId === null) {
        joystickTouchId = t.identifier;
        engine.touchMove.active = true;
        engine.touchMove.originX = t.clientX;
        engine.touchMove.originY = t.clientY;
        engine.touchMove.curX = t.clientX;
        engine.touchMove.curY = t.clientY;
        engine.touchMove.dx = 0;
        engine.touchMove.dy = 0;
      }
    }
  },
  { passive: true }
);

canvas.addEventListener(
  'touchmove',
  (e) => {
    if (joystickTouchId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joystickTouchId) {
        const dx = t.clientX - engine.touchMove.originX;
        const dy = t.clientY - engine.touchMove.originY;
        const maxR = 46;
        const mag = Math.hypot(dx, dy);
        const clampedMag = Math.min(mag, maxR);
        const ang = Math.atan2(dy, dx);
        engine.touchMove.curX = engine.touchMove.originX + Math.cos(ang) * clampedMag;
        engine.touchMove.curY = engine.touchMove.originY + Math.sin(ang) * clampedMag;
        engine.touchMove.dx = mag > 4 ? (Math.cos(ang) * clampedMag) / maxR : 0;
        engine.touchMove.dy = mag > 4 ? (Math.sin(ang) * clampedMag) / maxR : 0;
      }
    }
  },
  { passive: true }
);

const endJoystick = (e) => {
  for (const t of e.changedTouches) {
    if (t.identifier === joystickTouchId) {
      joystickTouchId = null;
      engine.touchMove.active = false;
      engine.touchMove.dx = 0;
      engine.touchMove.dy = 0;
    }
  }
};
canvas.addEventListener('touchend', endJoystick, { passive: true });
canvas.addEventListener('touchcancel', endJoystick, { passive: true });

// Touch Action Buttons
const bindTap = (el, fn) => {
  el.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    el.classList.add('active');
    fn();
  });
  el.addEventListener('touchend', () => el.classList.remove('active'));
  el.addEventListener('mousedown', (e) => {
    e.stopPropagation();
    fn();
  });
};

bindTap(touchPing, () => engine.triggerSonarClap());
bindTap(touchDirPing, () => engine.triggerDirectionalSonar());
bindTap(touchPebble, () => engine.throwPebble());
bindTap(touchLure, () => engine.throwLure());

const startBreath = (e) => {
  e.preventDefault();
  e.stopPropagation();
  touchBreath.classList.add('active');
  engine.holdingBreathBtn = true;
};
const stopBreath = () => {
  touchBreath.classList.remove('active');
  engine.holdingBreathBtn = false;
};
touchBreath.addEventListener('touchstart', startBreath);
touchBreath.addEventListener('touchend', stopBreath);
touchBreath.addEventListener('touchcancel', stopBreath);
touchBreath.addEventListener('mousedown', startBreath);
window.addEventListener('mouseup', stopBreath);

// --- Resize & Boot ---
window.addEventListener('resize', () => {
  if (editor.active) editor.resize();
  else engine.resize();
});

initSoundPicker();
refreshMenuUI();
refreshPlayerChip();
engine.enterMenu();
engine.start();
if (getNickname().length < 2) openNameModal(true);
