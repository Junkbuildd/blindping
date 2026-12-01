/**
 * BlindPing — Core Echolocation Simulation, Hunter AI & Canvas Renderer
 */

import {
  clamp,
  dist,
  normalize,
  rectToSegments,
  intersectRaySegment,
  intersectRayCircle,
  pointInRect,
  circleIntersectsRect,
  resolveCircleWorld,
  hasLineOfSight,
  NavGrid,
} from './physics.js';

const COLORS = {
  white: [232, 238, 245],
  water: [56, 189, 248],
  amber: [250, 204, 21],
  emerald: [74, 222, 128],
  red: [255, 42, 75],
  violet: [192, 132, 252],
  moss: [45, 212, 191],
  stalker: [251, 146, 60],
  lure: [232, 121, 249],
};

function rgba(key, alpha) {
  const c = COLORS[key] || COLORS.white;
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

export class BlindPingEngine {
  constructor(canvas, audio, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.audio = audio;
    this.callbacks = callbacks;

    this.mode = 'menu'; // 'menu' | 'playing' | 'dead' | 'cleared' | 'paused'
    this.level = null;

    // World derived geometry
    this.solidRects = [];
    this.solidSegments = [];
    this.navGrid = null;
    this.patrolGrid = null;

    // Entities & simulation pools
    this.player = null;
    this.hunters = [];
    this.stalkers = [];
    this.rays = [];
    this.traces = [];
    this.footprints = [];
    this.pebbles = [];
    this.activeLures = [];
    this.ringPulses = [];
    this.dust = [];
    this.wavefronts = [];
    this.sparks = [];
    this.afterimages = [];
    this.glitchTimer = 0;

    // Input state
    this.keys = new Set();
    this.mouseScreen = { x: 0, y: 0 };
    this.mouseWorld = { x: 0, y: 0 };
    this.aimAngle = 0;
    this.touchMove = { active: false, dx: 0, dy: 0, originX: 0, originY: 0, curX: 0, curY: 0 };
    this.holdingBreathBtn = false;

    // Timers & camera
    this.elapsed = 0;
    this.levelTime = 0;
    this.deathTimer = 0;
    this.clearTimer = 0;
    this.exitBeaconTimer = 0;
    this.heartbeatTimer = 0;
    this.heartbeatPulse = 0;
    this.bpm = 64;
    this.dangerLevel = 0;
    this.shake = 0;
    this.deathCount = 0;
    this.pingsUsed = 0;

    // Camera transform
    this.cam = { x: 480, y: 320, zoom: 1 };
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Menu ambient demo walls
    this._setupMenuScene();

    this._raf = null;
    this._lastTime = 0;
  }

  _setupMenuScene() {
    this.menuWalls = [
      { x: -340, y: -220, w: 680, h: 16 },
      { x: -340, y: 204, w: 680, h: 16 },
      { x: -340, y: -204, w: 16, h: 408 },
      { x: 324, y: -204, w: 16, h: 408 },
      { x: -160, y: -90, w: 18, h: 180 },
      { x: 142, y: -90, w: 18, h: 180 },
    ];
    this.menuSegments = [];
    for (const w of this.menuWalls) {
      this.menuSegments.push(...rectToSegments(w, 'wall'));
    }
    this.menuPingTimer = 0.6;
  }

  resize() {
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.viewW * this.dpr);
    this.canvas.height = Math.floor(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
  }

  start() {
    this.resize();
    this._lastTime = performance.now();
    const tick = (now) => {
      const rawDt = (now - this._lastTime) / 1000;
      this._lastTime = now;
      const dt = Math.min(rawDt, 0.05);
      this.update(dt);
      this.render();
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  stop() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  _seedDust(minX, minY, maxX, maxY, count = 95) {
    this.dust = [];
    for (let i = 0; i < count; i++) {
      this.dust.push({
        x: minX + Math.random() * (maxX - minX),
        y: minY + Math.random() * (maxY - minY),
        vx: (Math.random() - 0.5) * 9,
        vy: (Math.random() - 0.5) * 9,
        size: 1.0 + Math.random() * 1.4,
        glow: 0,
        color: 'white',
      });
    }
  }

  enterMenu() {
    this.mode = 'menu';
    this.audio.setBreathHold(false);
    this.rays = [];
    this.traces = [];
    this.ringPulses = [];
    this.wavefronts = [];
    this.sparks = [];
    this.afterimages = [];
    this.glitchTimer = 0;
    this._seedDust(-360, -240, 360, 240, 70);
    this.cam = { x: 0, y: 0, zoom: Math.min(this.viewW / 860, this.viewH / 580, 1.15) };
  }

  _isOccluded(x, y) {
    if (!this.player || !this.solidSegments) return false;
    return !hasLineOfSight(this.player.x, this.player.y, x, y, this.solidSegments);
  }

  _probeWallReflections(ox, oy, angles, maxRange = 640) {
    const hits = [];
    for (let aIdx = 0; aIdx < angles.length; aIdx++) {
      const ang = angles[aIdx];
      const ex = ox + Math.cos(ang) * maxRange;
      const ey = oy + Math.sin(ang) * maxRange;
      let bestT = null;
      for (let s = 0; s < this.solidSegments.length; s++) {
        const seg = this.solidSegments[s];
        const t = intersectRaySegment(ox, oy, ex, ey, seg.x1, seg.y1, seg.x2, seg.y2);
        if (t !== null && (bestT === null || t < bestT)) {
          bestT = t;
        }
      }
      if (bestT !== null) {
        const hx = ox + (ex - ox) * bestT;
        const hy = oy + (ey - oy) * bestT;
        hits.push({ x: hx, y: hy, ox, oy, dist: bestT * maxRange });
      }
    }
    hits.sort((a, b) => a.dist - b.dist);
    let nearestDist = null;
    let nearestPan = 0;
    if (hits.length > 0) {
      nearestDist = hits[0].dist;
      nearestPan = clamp((hits[0].x - ox) / 200, -0.85, 0.85);
    }
    return { hits, nearestDist, nearestPan };
  }

  loadLevel(levelTemplate, resetDeaths = true) {
    // Deep clone mutable elements
    this.level = {
      ...levelTemplate,
      walls: levelTemplate.walls.map((w) => ({ ...w })),
      water: (levelTemplate.water || []).map((w) => ({ ...w })),
      moss: (levelTemplate.moss || []).map((m) => ({ ...m })),
      hazards: (levelTemplate.hazards || []).map((h) => ({ ...h })),
      switches: (levelTemplate.switches || []).map((s) => ({ ...s, activated: false })),
      doors: (levelTemplate.doors || []).map((d) => ({ ...d, open: false })),
      hunters: (levelTemplate.hunters || []).map((h) => ({ ...h })),
      stalkers: (levelTemplate.stalkers || []).map((st) => ({ ...st })),
      exit: { ...levelTemplate.exit },
      spawn: { ...levelTemplate.spawn },
    };

    this.player = {
      x: this.level.spawn.x,
      y: this.level.spawn.y,
      radius: 13,
      angle: 0,
      stepDist: 0,
      wasMoving: false,
      stepCooldown: 0,
      footParity: 0,
      inWater: false,
      inMoss: false,
      wetStepsLeft: 0,
      creeping: false,
      pebblesLeft: this.level.pebbles ?? 3,
      luresLeft: this.level.lures ?? 0,
      pingCooldown: 0,
      dirPingCooldown: 0,
      pebbleCooldown: 0,
      lureCooldown: 0,
      breath: 1.0,
      holdingBreath: false,
      breathHeldSec: 0,
      breathLocked: false,
      breathLockTimer: 0,
      heartLeakCounter: 0,
    };
    this.audio.setBreathHold(false);

    this.hunters = this.level.hunters.map((h, idx) => ({
      id: idx,
      x: h.x,
      y: h.y,
      radius: 15,
      speed: h.speed || 68,
      chaseSpeed: h.chaseSpeed || 176,
      patrol: h.patrol && h.patrol.length > 0 ? h.patrol.map((p) => ({ ...p })) : [{ x: h.x, y: h.y }],
      patrolIndex: 0,
      state: 'patrol', // 'patrol' | 'investigate' | 'chase' | 'search'
      target: null,
      path: [],
      repathTimer: 0,
      searchTimer: 0,
      alertFreezeTimer: 0,
      chaseMomentum: 0,
      stuckTimer: 0,
      lastCheckX: h.x,
      lastCheckY: h.y,
      stepTimer: 0.4 + idx * 0.3,
      revealAlpha: 0,
      alertCooldown: 0,
      angle: 0,
    }));

    this.stalkers = this.level.stalkers.map((st, idx) => ({
      id: idx,
      x: st.x,
      y: st.y,
      radius: 15,
      surgeSpeed: st.speed || 185,
      surgeTimer: 0,
      surgeCooldown: 0,
      target: null,
      path: [],
      revealAlpha: 0,
      twitchCooldown: 0,
      afterimageTimer: 0,
      angle: 0,
    }));

    this.rays = [];
    this.traces = [];
    this.footprints = [];
    this.pebbles = [];
    this.activeLures = [];
    this.ringPulses = [];
    this.wavefronts = [];
    this.sparks = [];
    this.afterimages = [];
    this.glitchTimer = 0;
    this._seedDust(28, 28, this.level.width - 28, this.level.height - 28, 95);
    this.keys.clear();
    this.holdingBreathBtn = false;
    this.touchMove.active = false;
    this.touchMove.dx = 0;
    this.touchMove.dy = 0;

    this.levelTime = 0;
    this.timerStarted = false; // süre, oyuncunun ilk eyleminde başlar
    this.deathTimer = 0;
    this.clearTimer = 0;
    this.exitBeaconTimer = 1.6;
    this.heartbeatTimer = 0.8;
    this.heartbeatPulse = 0;
    this.dangerLevel = 0;
    this.bpm = 64;
    this.shake = 0;
    this.pingsUsed = 0;
    if (resetDeaths) this.deathCount = 0;

    this.navGrid = new NavGrid(this.level.width, this.level.height, 40);
    this.patrolGrid = new NavGrid(this.level.width, this.level.height, 40);
    this._rebuildGeometry();

    this.mode = 'playing';
    this._updateCamera(1);

    // Emit an immediate soft awakening ripple so player sees their immediate surroundings
    this.emitWave(this.player.x, this.player.y, {
      count: 64,
      speed: 350,
      life: 1.25,
      bounces: 2,
      color: 'white',
      sourceKind: 'world', // Doesn't unfairly alert monsters on spawn
      alertStrength: 0,
      lineWidth: 2.2,
    });
    this.ringPulses.push({ x: this.player.x, y: this.player.y, r: 8, maxR: 95, color: 'white', alpha: 0.6 });

    if (this.callbacks.onLevelStart) {
      this.callbacks.onLevelStart(this.level);
    }
    this._emitHud();
  }

  _rebuildGeometry() {
    this.solidRects = [];
    this.solidSegments = [];

    for (const w of this.level.walls) {
      this.solidRects.push(w);
      this.solidSegments.push(...rectToSegments(w, 'wall'));
    }
    for (const d of this.level.doors) {
      if (!d.open) {
        this.solidRects.push(d);
        this.solidSegments.push(...rectToSegments(d, 'door', d));
      }
    }
    this.navGrid.rebuild(this.solidRects, this.level.hazards, 18);
    // Blind Hunters instinctively avoid Silent Moss during patrol (it blinds their echolocation!)
    this.patrolGrid.rebuild(this.solidRects, [...this.level.hazards, ...this.level.moss], 18);
  }

  // --- Player Actions ---

  /** Oyuncunun ilk eylemi (hareket, yankı, taş, kapsül, nefes) süreyi başlatır. */
  _markPlayerAction() {
    if (!this.timerStarted && this.mode === 'playing') this.timerStarted = true;
  }

  triggerSonarClap() {
    if (this.mode !== 'playing' || !this.player) return;
    if (this.player.pingCooldown > 0) return;
    this._markPlayerAction();

    this.audio.init();
    const probe = this._probeWallReflections(
      this.player.x,
      this.player.y,
      [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5, Math.PI * 0.25, -Math.PI * 0.75],
      640
    );
    this.audio.playSonarClap(false, probe.hits);
    this.player.pingCooldown = 0.65;
    this.pingsUsed++;
    this.shake = Math.max(this.shake, 4);

    this.emitWave(this.player.x, this.player.y, {
      count: 84,
      speed: 420,
      life: 1.65,
      bounces: 3,
      color: 'white',
      sourceKind: 'player',
      alertStrength: 1.0,
      lineWidth: 2.3,
    });
    this.ringPulses.push({
      x: this.player.x,
      y: this.player.y,
      r: 10,
      maxR: 130,
      color: 'white',
      alpha: 0.72,
    });
    this._emitHud();
  }

  triggerDirectionalSonar(angleOverride = null) {
    if (this.mode !== 'playing' || !this.player) return;
    if (this.player.dirPingCooldown > 0) return;
    this._markPlayerAction();

    const angle = angleOverride !== null ? angleOverride : this.aimAngle;
    this.audio.init();
    const probe = this._probeWallReflections(
      this.player.x,
      this.player.y,
      [angle, angle - 0.2, angle + 0.2],
      680
    );
    this.audio.playSonarClap(true, probe.hits);
    this.player.dirPingCooldown = 0.55;
    this.pingsUsed++;

    this.emitWave(this.player.x, this.player.y, {
      count: 26,
      speed: 480,
      life: 1.55,
      bounces: 3,
      color: 'white',
      sourceKind: 'player',
      alertStrength: 0.75,
      angleCenter: angle,
      spread: 0.66, // ~38 deg tight beam
      lineWidth: 2.3,
    });
    this._emitHud();
  }

  throwPebble(targetWorldX = null, targetWorldY = null) {
    if (this.mode !== 'playing' || !this.player) return;
    if (this.player.pebblesLeft <= 0 || this.player.pebbleCooldown > 0) return;
    this._markPlayerAction();

    this.audio.init();
    this.audio.playPebbleThrow();
    this.player.pebblesLeft--;
    this.player.pebbleCooldown = 0.45;

    let angle = this.aimAngle;
    let maxDist = 290;

    if (targetWorldX !== null && targetWorldY !== null) {
      const dx = targetWorldX - this.player.x;
      const dy = targetWorldY - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d > 10) {
        angle = Math.atan2(dy, dx);
        maxDist = clamp(d, 75, 360);
      }
    }

    const speed = 470;
    this.pebbles.push({
      x: this.player.x + Math.cos(angle) * 14,
      y: this.player.y + Math.sin(angle) * 14,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      distTraveled: 0,
      maxDist,
      isLure: false,
      trail: [],
    });

    this._emitHud();
  }

  throwLure(targetWorldX = null, targetWorldY = null) {
    if (this.mode !== 'playing' || !this.player) return;
    if (this.player.luresLeft <= 0 || this.player.lureCooldown > 0) return;
    this._markPlayerAction();

    this.audio.init();
    this.audio.playPebbleThrow();
    this.player.luresLeft--;
    this.player.lureCooldown = 0.65;

    let angle = this.aimAngle;
    let maxDist = 270;

    if (targetWorldX !== null && targetWorldY !== null) {
      const dx = targetWorldX - this.player.x;
      const dy = targetWorldY - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d > 10) {
        angle = Math.atan2(dy, dx);
        maxDist = clamp(d, 70, 340);
      }
    }

    const speed = 420;
    this.pebbles.push({
      x: this.player.x + Math.cos(angle) * 14,
      y: this.player.y + Math.sin(angle) * 14,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      distTraveled: 0,
      maxDist,
      isLure: true,
      trail: [],
    });

    this._emitHud();
  }

  emitMenuEcho(screenX, screenY) {
    const wx = (screenX - this.viewW / 2) / this.cam.zoom + this.cam.x;
    const wy = (screenY - this.viewH / 2) / this.cam.zoom + this.cam.y;
    this.emitWave(wx, wy, {
      count: 54,
      speed: 320,
      life: 1.4,
      bounces: 2,
      color: 'white',
      sourceKind: 'world',
      alertStrength: 0,
      lineWidth: 1.8,
    });
    this.ringPulses.push({ x: wx, y: wy, r: 6, maxR: 85, color: 'white', alpha: 0.45 });
  }

  emitWave(x, y, opts = {}) {
    const {
      count = 36,
      speed = 340,
      life = 1.0,
      bounces = 2,
      color = 'white',
      sourceKind = 'player',
      alertStrength = 0.5,
      angleCenter = 0,
      spread = Math.PI * 2,
      lineWidth = 2,
    } = opts;

    const fullCircle = spread >= Math.PI * 2 - 0.01;
    const startAngle = fullCircle ? Math.random() * Math.PI * 2 : angleCenter - spread / 2;

    // Register lightweight volumetric acoustic wavefront to illuminate floating dust motes in the dark!
    if (this.wavefronts.length < 18) {
      this.wavefronts.push({
        x,
        y,
        r: 4,
        maxR: Math.min(speed * life * 0.92, 540),
        speed,
        color,
        fullCircle,
        angleCenter,
        halfSpread: spread * 0.55,
      });
    }

    for (let i = 0; i < count; i++) {
      const frac = fullCircle ? i / count : count === 1 ? 0.5 : i / (count - 1);
      const a = startAngle + frac * spread + (Math.random() - 0.5) * 0.015;
      this.rays.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        speed,
        life,
        maxLife: life,
        bouncesLeft: bounces,
        color,
        sourceKind,
        originX: x,
        originY: y,
        alertStrength,
        lineWidth,
        trail: [{ x, y }],
      });
    }
  }

  _addTrace(x1, y1, x2, y2, color, life = 5.0, width = 2.2) {
    // Cap trace count for steady 60fps
    if (this.traces.length > 900) {
      this.traces.splice(0, 60);
    }
    this.traces.push({ x1, y1, x2, y2, color, life, maxLife: life, width });
  }

  // --- Update Loop ---

  update(dt) {
    this.elapsed += dt;
    this.shake = Math.max(0, this.shake - dt * 24);
    this.glitchTimer = Math.max(0, this.glitchTimer - dt);
    this.heartbeatPulse = Math.max(0, this.heartbeatPulse - dt * 3.2);

    if (this.mode === 'menu') {
      this._updateMenu(dt);
      return;
    }

    if (this.mode === 'paused') return;

    this._updateRays(dt, this.solidSegments);
    this._updateTraces(dt);
    this._updateRingPulses(dt);
    this._updateFootprints(dt);
    this._updateVfx(dt, 28, 28, this.level.width - 28, this.level.height - 28);

    if (this.mode === 'dead') {
      this.deathTimer -= dt;
      if (this.deathTimer <= 0) {
        this.loadLevel(this.level, false);
      }
      return;
    }

    if (this.mode === 'cleared') {
      this.clearTimer += dt;
      return;
    }

    // Active gameplay — süre ancak oyuncu ilk hareketini/eylemini yaptığında akmaya başlar
    if (this.timerStarted) this.levelTime += dt;
    this._updatePlayer(dt);
    this._updatePebbles(dt);
    this._updateActiveLures(dt);
    this._updateHunters(dt);
    this._updateStalkers(dt);
    this._updateExitBeacon(dt);
    this._updateHeartbeat(dt);
    this._updateCamera(dt * 6);
    this._emitHud();
  }

  _updateMenu(dt) {
    this.cam.zoom = Math.min(this.viewW / 860, this.viewH / 580, 1.15);
    this.menuPingTimer -= dt;
    if (this.menuPingTimer <= 0) {
      this.menuPingTimer = 2.6;
      const rx = (Math.random() - 0.5) * 420;
      const ry = (Math.random() - 0.5) * 240;
      this.emitWave(rx, ry, {
        count: 44,
        speed: 260,
        life: 1.5,
        bounces: 2,
        color: Math.random() < 0.18 ? 'red' : 'white',
        sourceKind: 'world',
        alertStrength: 0,
        lineWidth: 1.6,
      });
      this.ringPulses.push({ x: rx, y: ry, r: 4, maxR: 70, color: 'white', alpha: 0.35 });
    }
    this._updateRays(dt, this.menuSegments, true);
    this._updateTraces(dt);
    this._updateRingPulses(dt);
    this._updateVfx(dt, -360, -240, 360, 240);
  }

  _updatePlayer(dt) {
    const p = this.player;
    p.pingCooldown = Math.max(0, p.pingCooldown - dt);
    p.dirPingCooldown = Math.max(0, p.dirPingCooldown - dt);
    p.pebbleCooldown = Math.max(0, p.pebbleCooldown - dt);
    p.lureCooldown = Math.max(0, p.lureCooldown - dt);

    // Input vector from keyboard or touch joystick
    let ix = 0;
    let iy = 0;
    let creep = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

    if (this.touchMove.active) {
      ix = this.touchMove.dx;
      iy = this.touchMove.dy;
      const mag = Math.hypot(ix, iy);
      if (mag > 0.08 && mag < 0.48) {
        creep = true;
      }
    }

    const inputMag = Math.hypot(ix, iy);
    if (inputMag > 0.05) this._markPlayerAction();
    if (inputMag > 1) {
      ix /= inputMag;
      iy /= inputMag;
    }

    // Hold breath logic
    const wantsBreath =
      this.keys.has('KeyC') ||
      this.keys.has('ControlLeft') ||
      this.keys.has('ControlRight') ||
      this.holdingBreathBtn;

    if (p.breathLocked) {
      p.holdingBreath = false;
      p.breathHeldSec = 0;
      this.audio.setBreathHold(false);
      p.breathLockTimer -= dt;
      p.breath = clamp(p.breath + dt * 0.28, 0, 1);
      if (p.breathLockTimer <= 0) p.breathLocked = false;
    } else if (wantsBreath && p.breath > 0) {
      this._markPlayerAction();
      p.holdingBreath = true;
      p.breathHeldSec += dt;
      this.audio.setBreathHold(true);
      p.breath = Math.max(0, p.breath - dt / 3.6);
      if (p.breath <= 0) {
        // Out of breath -> GASP!
        p.holdingBreath = false;
        p.breathHeldSec = 0;
        this.audio.setBreathHold(false);
        p.breathLocked = true;
        p.breathLockTimer = 2.4;
        this.audio.playBreathGasp();
        this.shake = Math.max(this.shake, 5);
        this.emitWave(p.x, p.y, {
          count: 48,
          speed: 350,
          life: 1.2,
          bounces: 2,
          color: 'white',
          sourceKind: 'player',
          alertStrength: 0.92,
          lineWidth: 2.1,
        });
      }
    } else {
      if (p.holdingBreath && p.breathHeldSec > 0.55) {
        this.audio.playBreathRelease();
      }
      p.holdingBreath = false;
      p.breathHeldSec = 0;
      this.audio.setBreathHold(false);
      p.breath = clamp(p.breath + dt * 0.34, 0, 1);
    }

    // Check water & silent moss status
    p.inWater = false;
    for (const w of this.level.water) {
      if (pointInRect(p.x, p.y, w)) {
        p.inWater = true;
        break;
      }
    }
    p.inMoss = false;
    for (const m of this.level.moss) {
      if (pointInRect(p.x, p.y, m)) {
        p.inMoss = true;
        break;
      }
    }

    p.creeping = creep;
    const baseSpeed = creep ? 82 : 146;
    const waterMul = p.inWater ? 0.68 : 1.0;
    const breathMul = p.holdingBreath ? 0.86 : 1.0;
    const moveSpeed = baseSpeed * waterMul * breathMul;

    const prevX = p.x;
    const prevY = p.y;

    if (inputMag > 0.08) {
      p.x += ix * moveSpeed * dt;
      p.y += iy * moveSpeed * dt;
      p.angle = Math.atan2(iy, ix);
      if (this.touchMove.active) {
        this.aimAngle = p.angle;
      }
    }

    resolveCircleWorld(p, this.solidRects, this.level.width, this.level.height);

    // Update desktop aim angle toward mouse
    if (!this.touchMove.active) {
      this.mouseWorld.x = (this.mouseScreen.x - this.viewW / 2) / this.cam.zoom + this.cam.x;
      this.mouseWorld.y = (this.mouseScreen.y - this.viewH / 2) / this.cam.zoom + this.cam.y;
      const dx = this.mouseWorld.x - p.x;
      const dy = this.mouseWorld.y - p.y;
      if (dx * dx + dy * dy > 16) {
        this.aimAngle = Math.atan2(dy, dx);
      }
    }

    // Footstep generation — 0ms instant first step when starting to move, crisp silence when stopping!
    const moved = dist(prevX, prevY, p.x, p.y);
    const stride = creep ? 42 : 54;
    p.stepCooldown = Math.max(0, p.stepCooldown - dt);

    let triggerStep = false;
    const isMovingNow = moved > 0.2 && inputMag > 0.08;

    if (!isMovingNow) {
      p.wasMoving = false;
      p.stepDist = 0;
    } else {
      if (!p.wasMoving && p.stepCooldown <= 0) {
        // Exact frame player begins walking -> trigger first footstep immediately (0ms delay!)
        triggerStep = true;
        p.stepDist = 0;
        p.stepCooldown = 0.22;
      } else {
        p.stepDist += moved;
        if (p.stepDist >= stride) {
          p.stepDist -= stride;
          triggerStep = true;
          p.stepCooldown = 0.18;
        }
      }
      p.wasMoving = true;
    }

    if (triggerStep) {
      p.footParity = 1 - p.footParity;

      const sideSign = p.footParity ? 1 : -1;
      const perpX = -Math.sin(p.angle) * 6 * sideSign;
      const perpY = Math.cos(p.angle) * 6 * sideSign;
      const footX = p.x + perpX;
      const footY = p.y + perpY;

      if (p.inWater) {
        p.wetStepsLeft = 3;
      }
      const isWetPrint = p.inWater || (!p.inMoss && p.wetStepsLeft > 0);
      if (!p.inWater && !p.inMoss && p.wetStepsLeft > 0) {
        p.wetStepsLeft--;
      }

      this.footprints.push({
        x: footX,
        y: footY,
        angle: p.angle,
        parity: p.footParity,
        color: isWetPrint ? 'water' : p.inMoss ? 'moss' : 'white',
        life: isWetPrint ? 3.2 : 2.8,
        maxLife: isWetPrint ? 3.2 : 2.8,
      });

      if (p.inMoss) {
        // Silent Moss = TRUE DEAD SILENCE (no footstep sound, zero acoustic alert, tiny faint visual trace only!)
        this.emitWave(footX, footY, {
          count: 8,
          speed: 145,
          life: 0.28,
          bounces: 0,
          color: 'moss',
          sourceKind: 'world',
          alertStrength: 0,
          lineWidth: 1.3,
        });
      } else {
        const roomProbe = !p.inWater && !creep
          ? this._probeWallReflections(footX, footY, [0, Math.PI], 230)
          : null;
        this.audio.playFootstep(p.inWater, creep, p.footParity, roomProbe);

        if (p.inWater) {
          this.emitWave(footX, footY, {
            count: creep ? 24 : 50,
            speed: creep ? 255 : 375,
            life: creep ? 0.88 : 1.4,
            bounces: creep ? 1 : 2,
            color: 'water',
            sourceKind: 'player',
            alertStrength: creep ? 0.42 : 1.0,
            lineWidth: creep ? 1.8 : 2.3,
          });
          // Staggered concentric water ripples for lush fluid look
          this.ringPulses.push(
            { x: footX, y: footY, r: 4, maxR: creep ? 45 : 72, color: 'water', alpha: creep ? 0.5 : 0.85 },
            { x: footX, y: footY, r: 10, maxR: creep ? 68 : 118, color: 'water', alpha: creep ? 0.36 : 0.62 }
          );
          if (!creep) {
            this.ringPulses.push({ x: footX, y: footY, r: 16, maxR: 152, color: 'water', alpha: 0.4 });
          }
        } else if (creep) {
          this.emitWave(footX, footY, {
            count: 14,
            speed: 195,
            life: 0.56,
            bounces: 1,
            color: 'white',
            sourceKind: 'player',
            alertStrength: 0.05,
            lineWidth: 1.4,
          });
          this.ringPulses.push({
            x: footX,
            y: footY,
            r: 3,
            maxR: 22,
            color: 'white',
            alpha: 0.24,
          });
        } else {
          this.emitWave(footX, footY, {
            count: 36,
            speed: 320,
            life: 1.08,
            bounces: 2,
            color: 'white',
            sourceKind: 'player',
            alertStrength: 0.52,
            lineWidth: 1.9,
          });
          // Tight visual contact ring right at the landing boot for crisp audio-visual sync
          this.ringPulses.push({
            x: footX,
            y: footY,
            r: 4,
            maxR: 38,
            color: 'white',
            alpha: 0.38,
          });
        }
      }
    }

    // Check lethal red hazards
    for (const h of this.level.hazards) {
      if (circleIntersectsRect(p.x, p.y, p.radius - 3, h)) {
        this._killPlayer('TUZAK');
        return;
      }
    }

    // Check amber switches
    for (const sw of this.level.switches) {
      if (!sw.activated && dist(p.x, p.y, sw.x, sw.y) < sw.r + p.radius) {
        sw.activated = true;
        this.audio.playSwitch(sw.x, sw.y, p.x, p.y);
        this.shake = Math.max(this.shake, 5);

        // Loud amber switch wave (alerts Hunters!)
        this.emitWave(sw.x, sw.y, {
          count: 52,
          speed: 370,
          life: 1.4,
          bounces: 2,
          color: 'amber',
          sourceKind: 'player',
          alertStrength: 0.95,
          lineWidth: 2.3,
        });
        this.ringPulses.push({ x: sw.x, y: sw.y, r: 10, maxR: 120, color: 'amber', alpha: 0.85 });

        // Open linked door + emit resonant wave from door so player sees/hears it unlock!
        const door = this.level.doors.find((d) => d.id === sw.doorId);
        if (door && !door.open) {
          door.open = true;
          this._rebuildGeometry();
          const dx = door.x + door.w / 2;
          const dy = door.y + door.h / 2;
          this.audio.playDoorUnlock(dx, dy, p.x, p.y, this._isOccluded(dx, dy));
          this.emitWave(dx, dy, {
            count: 44,
            speed: 350,
            life: 1.35,
            bounces: 2,
            color: 'emerald',
            sourceKind: 'world',
            alertStrength: 0,
            lineWidth: 2.2,
          });
          this.ringPulses.push({ x: dx, y: dy, r: 10, maxR: 130, color: 'emerald', alpha: 0.85 });
        }
      }
    }

    // Check exit portal
    if (dist(p.x, p.y, this.level.exit.x, this.level.exit.y) < this.level.exit.r + p.radius - 4) {
      this._clearLevel();
    }
  }

  _updatePebbles(dt) {
    for (let i = this.pebbles.length - 1; i >= 0; i--) {
      const pb = this.pebbles[i];
      const stepX = pb.vx * dt;
      const stepY = pb.vy * dt;
      const nx = pb.x + stepX;
      const ny = pb.y + stepY;

      let hitT = null;
      let hitSeg = null;
      for (let s = 0; s < this.solidSegments.length; s++) {
        const seg = this.solidSegments[s];
        const t = intersectRaySegment(pb.x, pb.y, nx, ny, seg.x1, seg.y1, seg.x2, seg.y2);
        if (t !== null && (hitT === null || t < hitT)) {
          hitT = t;
          hitSeg = seg;
        }
      }

      pb.trail.push({ x: pb.x, y: pb.y });
      if (pb.trail.length > 7) pb.trail.shift();

      let landed = false;
      if (hitT !== null) {
        pb.x = pb.x + stepX * hitT + hitSeg.nx * 3;
        pb.y = pb.y + stepY * hitT + hitSeg.ny * 3;
        landed = true;
      } else {
        pb.x = nx;
        pb.y = ny;
        pb.distTraveled += Math.hypot(stepX, stepY);
        if (pb.distTraveled >= pb.maxDist) landed = true;
      }

      if (landed) {
        let onMoss = false;
        for (const m of this.level.moss) {
          if (pointInRect(pb.x, pb.y, m)) {
            onMoss = true;
            break;
          }
        }

        if (pb.isLure) {
          this.activeLures.push({
            x: pb.x,
            y: pb.y,
            pulsesLeft: 3,
            pulseIndex: 0,
            timer: 0, // Fires first pulse immediately!
            onMoss,
          });
        } else if (onMoss) {
          // Pebble muffled on moss!
          this.audio.playMossStep();
          this.emitWave(pb.x, pb.y, {
            count: 14,
            speed: 170,
            life: 0.45,
            bounces: 1,
            color: 'moss',
            sourceKind: 'pebble',
            alertStrength: 0.12,
            lineWidth: 1.5,
          });
        } else {
          this.audio.playPebbleImpact(pb.x, pb.y, this.player.x, this.player.y, this._isOccluded(pb.x, pb.y));
          this.emitWave(pb.x, pb.y, {
            count: 58,
            speed: 380,
            life: 1.5,
            bounces: 3,
            color: 'violet',
            sourceKind: 'pebble',
            alertStrength: 1.0,
            lineWidth: 2.2,
          });
          this.ringPulses.push({ x: pb.x, y: pb.y, r: 6, maxR: 115, color: 'violet', alpha: 0.85 });
        }
        this.pebbles.splice(i, 1);
      }
    }
  }

  _updateActiveLures(dt) {
    for (let i = this.activeLures.length - 1; i >= 0; i--) {
      const lure = this.activeLures[i];
      lure.timer -= dt;
      if (lure.timer <= 0) {
        lure.pulsesLeft--;
        lure.timer = 1.4;
        const mul = lure.onMoss ? 0.55 : 1.0;
        this.audio.playLureBeep(lure.x, lure.y, this.player.x, this.player.y, lure.pulseIndex, this._isOccluded(lure.x, lure.y));
        this.emitWave(lure.x, lure.y, {
          count: 56,
          speed: 390 * mul,
          life: 1.55 * mul,
          bounces: 3,
          color: 'lure',
          sourceKind: 'pebble',
          alertStrength: 1.0 * mul,
          lineWidth: 2.3,
        });
        this.ringPulses.push({ x: lure.x, y: lure.y, r: 8, maxR: 125 * mul, color: 'lure', alpha: 0.9 });
        lure.pulseIndex++;

        // Acoustic diffraction: loud pulsing beacon reliably pulls Hunters within hearing range even around thick pillars
        const hearRadius = 360 * mul;
        for (const hunter of this.hunters) {
          if (dist(hunter.x, hunter.y, lure.x, lure.y) <= hearRadius) {
            this._alertHunter(hunter, lure.x, lure.y, 'pebble');
          }
        }

        if (lure.pulsesLeft <= 0) {
          this.activeLures.splice(i, 1);
        }
      }
    }
  }

  _alertHunter(hunter, soundX, soundY, sourceKind) {
    const dPlayer = dist(hunter.x, hunter.y, this.player.x, this.player.y);

    // Pebble decoys strongly distract Hunters (even mid-chase if not right on top of player!)
    if (sourceKind === 'pebble' && dPlayer > 72) {
      hunter.state = 'investigate';
      hunter.target = { x: soundX, y: soundY };
      hunter.path = this.navGrid.findPath(hunter.x, hunter.y, soundX, soundY);
      hunter.repathTimer = 0.45;
      hunter.searchTimer = 3.2;
      hunter.revealAlpha = Math.max(hunter.revealAlpha, 0.95);
      if (hunter.alertCooldown <= 0) {
        hunter.alertCooldown = 1.6;
        hunter.alertFreezeTimer = 0.28;
        this.audio.playHunterAlert(hunter.x, hunter.y, this.player.x, this.player.y, this._isOccluded(hunter.x, hunter.y));
      }
      return;
    }

    if (hunter.state === 'chase') {
      // Update chase target & path around walls if line of sight is broken
      hunter.target = { x: soundX, y: soundY };
      if (hasLineOfSight(hunter.x, hunter.y, soundX, soundY, this.solidSegments)) {
        hunter.path = [{ x: soundX, y: soundY }];
      } else {
        hunter.path = this.navGrid.findPath(hunter.x, hunter.y, soundX, soundY);
      }
      hunter.repathTimer = 0.35;
      return;
    }

    const wasCalm = hunter.state === 'patrol' || hunter.state === 'search';
    hunter.state = 'investigate';
    hunter.target = { x: soundX, y: soundY };
    hunter.path = this.navGrid.findPath(hunter.x, hunter.y, soundX, soundY);
    hunter.repathTimer = 0.45;
    hunter.searchTimer = 2.4;
    hunter.revealAlpha = Math.max(hunter.revealAlpha, 0.9);

    if (wasCalm && hunter.alertCooldown <= 0) {
      hunter.alertCooldown = 2.2;
      hunter.alertFreezeTimer = 0.35; // Brief shriek telegraph before charging
      hunter.chaseMomentum = 0;
      this.glitchTimer = Math.max(this.glitchTimer, 0.24);
      this.audio.playHunterAlert(hunter.x, hunter.y, this.player.x, this.player.y, this._isOccluded(hunter.x, hunter.y));
      this.shake = Math.max(this.shake, 6);
      this.emitWave(hunter.x, hunter.y, {
        count: 34,
        speed: 340,
        life: 0.95,
        bounces: 2,
        color: 'red',
        sourceKind: 'hunter',
        alertStrength: 0,
        lineWidth: 2.4,
      });
      this.ringPulses.push({ x: hunter.x, y: hunter.y, r: 10, maxR: 110, color: 'red', alpha: 0.85 });
    }
  }

  _updateHunters(dt) {
    const p = this.player;
    let minDist = Infinity;

    for (const h of this.hunters) {
      h.revealAlpha = Math.max(0, h.revealAlpha - dt * 1.25);
      h.alertCooldown = Math.max(0, h.alertCooldown - dt);
      h.repathTimer -= dt;

      const dToPlayer = dist(h.x, h.y, p.x, p.y);
      if (dToPlayer < minDist) minDist = dToPlayer;

      // Shriek telegraph pause before sprinting
      if (h.alertFreezeTimer > 0) {
        h.alertFreezeTimer -= dt;
        h.revealAlpha = Math.max(h.revealAlpha, 0.85);
        continue;
      }

      // Close-range direct sense (Silent Moss is a true acoustic sanctuary — zero passive detection!)
      const senseDist = p.inMoss ? 0 : p.holdingBreath ? 36 : p.creeping ? 54 : 94;
      if (senseDist > 0 && dToPlayer < senseDist && hasLineOfSight(h.x, h.y, p.x, p.y, this.solidSegments)) {
        if (h.state !== 'chase') {
          if (h.alertCooldown <= 0) {
            h.alertCooldown = 2.0;
            h.alertFreezeTimer = 0.32;
            this.audio.playHunterAlert(h.x, h.y, p.x, p.y);
            this.shake = Math.max(this.shake, 6);
          }
          h.state = 'chase';
          h.revealAlpha = 1.0;
        }
        h.target = { x: p.x, y: p.y };
        h.path = [{ x: p.x, y: p.y }];
      }

      let moveSpeed = h.speed;
      let goal = null;

      if (h.state === 'chase') {
        // Predator momentum: ramps from 0.76x to 1.0x chaseSpeed over ~1.25s of pursuit
        h.chaseMomentum = clamp(h.chaseMomentum + dt / 1.25, 0, 1);
        moveSpeed = h.chaseSpeed * (0.76 + 0.24 * h.chaseMomentum);
        if (h.target) {
          if (hasLineOfSight(h.x, h.y, h.target.x, h.target.y, this.solidSegments)) {
            h.path = [{ x: h.target.x, y: h.target.y }];
          } else if (h.repathTimer <= 0 || h.path.length === 0) {
            h.path = this.navGrid.findPath(h.x, h.y, h.target.x, h.target.y);
            h.repathTimer = 0.35;
          }
          if (h.path.length > 0) {
            goal = h.path[0];
            if (dist(h.x, h.y, goal.x, goal.y) < 20) {
              h.path.shift();
              goal = h.path[0] || h.target;
            }
          } else {
            goal = h.target;
          }
          if (dist(h.x, h.y, h.target.x, h.target.y) < 28) {
            h.state = 'search';
            h.searchTimer = 2.0;
            h.chaseMomentum = 0;
            h.path = [];
          }
        }
      } else if (h.state === 'investigate') {
        h.chaseMomentum = clamp(h.chaseMomentum + dt / 1.5, 0, 1);
        moveSpeed = h.chaseSpeed * (0.72 + 0.24 * h.chaseMomentum);
        if (h.target && (h.repathTimer <= 0 || h.path.length === 0)) {
          if (hasLineOfSight(h.x, h.y, h.target.x, h.target.y, this.solidSegments)) {
            h.path = [{ x: h.target.x, y: h.target.y }];
          } else {
            h.path = this.navGrid.findPath(h.x, h.y, h.target.x, h.target.y);
          }
          h.repathTimer = 0.45;
        }
        if (h.path.length > 0) {
          goal = h.path[0];
          if (dist(h.x, h.y, goal.x, goal.y) < 20) {
            h.path.shift();
            goal = h.path[0] || h.target;
          }
        }
        if (h.target && dist(h.x, h.y, h.target.x, h.target.y) < 28) {
          h.state = 'search';
          h.searchTimer = 2.2;
          h.chaseMomentum = 0;
          h.path = [];
        }
      } else if (h.state === 'search') {
        moveSpeed = 0;
        h.chaseMomentum = 0;
        h.stuckTimer = 0;
        h.searchTimer -= dt;
        if (h.searchTimer <= 0) {
          h.state = 'patrol';
          const wp = h.patrol[h.patrolIndex];
          h.path = this.patrolGrid.findPath(h.x, h.y, wp.x, wp.y);
        }
      } else {
        // Patrol — routes around Silent Moss sanctuaries so calm Hunters never blindly stomp hiding players
        h.chaseMomentum = 0;
        const wp = h.patrol[h.patrolIndex];
        if (h.path.length === 0) {
          const wpInMoss = this.level.moss.some((m) => pointInRect(wp.x, wp.y, m));
          if (!wpInMoss && hasLineOfSight(h.x, h.y, wp.x, wp.y, this.solidSegments) && this.level.moss.length === 0) {
            goal = wp;
          } else {
            h.path = this.patrolGrid.findPath(h.x, h.y, wp.x, wp.y);
            goal = h.path[0] || wp;
          }
        } else {
          goal = h.path[0];
          if (dist(h.x, h.y, goal.x, goal.y) < 22) {
            h.path.shift();
            goal = h.path[0] || wp;
          }
        }
        const wpDist = dist(h.x, h.y, wp.x, wp.y);
        if (wpDist < 28 || (h.path.length === 0 && wpDist < 90)) {
          h.patrolIndex = (h.patrolIndex + 1) % h.patrol.length;
          h.path = [];
        }
      }

      if (goal && moveSpeed > 0) {
        const dir = normalize(goal.x - h.x, goal.y - h.y);
        h.x += dir.x * moveSpeed * dt;
        h.y += dir.y * moveSpeed * dt;
        h.angle = Math.atan2(dir.y, dir.x);
        const collisionRects =
          h.state === 'patrol' && this.level.moss.length > 0
            ? [...this.solidRects, ...this.level.moss]
            : this.solidRects;
        resolveCircleWorld(h, collisionRects, this.level.width, this.level.height);

        // Anti-stuck safeguard: if Hunter barely moved for 0.65s, cleanly abandon unreachable corner target
        h.stuckTimer += dt;
        if (h.stuckTimer >= 0.65) {
          const movedSince = dist(h.x, h.y, h.lastCheckX, h.lastCheckY);
          h.lastCheckX = h.x;
          h.lastCheckY = h.y;
          h.stuckTimer = 0;
          if (movedSince < 10) {
            if (h.state === 'chase' || h.state === 'investigate') {
              h.state = 'search';
              h.searchTimer = 1.6;
              h.chaseMomentum = 0;
              h.path = [];
            } else if (h.state === 'patrol') {
              h.patrolIndex = (h.patrolIndex + 1) % h.patrol.length;
              h.path = [];
            }
          }
        }
      } else {
        h.stuckTimer = 0;
        h.lastCheckX = h.x;
        h.lastCheckY = h.y;
      }

      // Hunter acoustic footsteps / menace pulses
      h.stepTimer -= dt;
      const isHot = h.state === 'chase' || h.state === 'investigate';
      if (h.stepTimer <= 0) {
        h.stepTimer = isHot ? 0.28 : h.state === 'search' ? 0.72 : 0.85;
        this.audio.playHunterStep(h.x, h.y, p.x, p.y, isHot, this._isOccluded(h.x, h.y));
        this.emitWave(h.x, h.y, {
          count: isHot ? 18 : 10,
          speed: isHot ? 260 : 185,
          life: isHot ? 0.56 : 0.44,
          bounces: 1,
          color: 'red',
          sourceKind: 'hunter',
          alertStrength: 0,
          lineWidth: isHot ? 2.1 : 1.5,
        });
        if (isHot) {
          h.revealAlpha = Math.max(h.revealAlpha, 0.45);
        }
      }

      // Player caught check!
      if (dist(h.x, h.y, p.x, p.y) < h.radius + p.radius - 3) {
        this._killPlayer('AVCI');
        return;
      }
    }

    this.dangerLevel = minDist < Infinity ? clamp(1 - minDist / 390, 0, 1) : 0;
  }

  _triggerStalker(st, soundX, soundY, energy) {
    // Prevent reflected rays from the same echo from double-resetting a Stalker's surge!
    st.revealAlpha = 1.0;
    if (st.surgeCooldown > 0) return;

    // Bounded surge proportional to sound energy:
    // normal step (~0.32 energy) -> ~0.26s (~48px lunge), loud clap (~0.85 energy) -> ~0.42s (~78px lunge)
    const burst = clamp(0.16 + energy * 0.30, 0.2, 0.42);
    st.surgeTimer = burst;
    st.surgeCooldown = 1.25;
    st.target = { x: soundX, y: soundY };
    st.path = this.navGrid.findPath(st.x, st.y, soundX, soundY);

    if (st.twitchCooldown <= 0) {
      st.twitchCooldown = 0.42;
      this.audio.playStalkerTwitch(st.x, st.y, this.player.x, this.player.y, this._isOccluded(st.x, st.y));
      this.emitWave(st.x, st.y, {
        count: 14,
        speed: 230,
        life: 0.48,
        bounces: 1,
        color: 'stalker',
        sourceKind: 'hunter',
        alertStrength: 0,
        lineWidth: 2.0,
      });
    }
  }

  _updateStalkers(dt) {
    const p = this.player;
    for (const st of this.stalkers) {
      st.revealAlpha = Math.max(0, st.revealAlpha - dt * 1.15);
      st.twitchCooldown = Math.max(0, st.twitchCooldown - dt);
      st.surgeCooldown = Math.max(0, st.surgeCooldown - dt);

      const dToPlayer = dist(st.x, st.y, p.x, p.y);
      const stDanger = clamp(1 - dToPlayer / 270, 0, 1) * 0.85;
      if (stDanger > this.dangerLevel) this.dangerLevel = stDanger;

      // Stalker ONLY moves while surgeTimer > 0 (triggered by audible sound!)
      if (st.surgeTimer > 0 && st.target) {
        st.surgeTimer = Math.max(0, st.surgeTimer - dt);
        st.revealAlpha = Math.max(st.revealAlpha, 0.88);

        let goal = st.path.length > 0 ? st.path[0] : st.target;
        if (st.path.length > 0 && dist(st.x, st.y, goal.x, goal.y) < 16) {
          st.path.shift();
          goal = st.path.length > 0 ? st.path[0] : st.target;
        }
        if (dist(st.x, st.y, st.target.x, st.target.y) < 16) {
          st.surgeTimer = 0;
        } else {
          const dir = normalize(goal.x - st.x, goal.y - st.y);
          st.x += dir.x * st.surgeSpeed * dt;
          st.y += dir.y * st.surgeSpeed * dt;
          st.angle = Math.atan2(dir.y, dir.x);
          resolveCircleWorld(st, this.solidRects, this.level.width, this.level.height);

          // Drop ghostly orange-crimson afterimage trails during Stalker surge!
          st.afterimageTimer -= dt;
          if (st.afterimageTimer <= 0) {
            st.afterimageTimer = 0.045;
            this.afterimages.push({
              x: st.x,
              y: st.y,
              angle: st.angle,
              radius: st.radius,
              kind: 'stalker',
              life: 0.34,
              maxLife: 0.34,
            });
          }
        }
      }

      if (dist(st.x, st.y, p.x, p.y) < st.radius + p.radius - 3) {
        this._killPlayer('STALKER');
        return;
      }
    }
  }

  _updateHeartbeat(dt) {
    const p = this.player;
    this.bpm = Math.round(64 + this.dangerLevel * 92);
    const interval = 60 / this.bpm;

    this.heartbeatTimer -= dt;
    if (this.heartbeatTimer <= 0) {
      this.heartbeatTimer = interval;
      if (this.dangerLevel > 0.14) {
        this.heartbeatPulse = 0.4 + this.dangerLevel * 0.6;
        if (!p.holdingBreath) {
          this.audio.playHeartbeat(this.dangerLevel);
          // Extreme panic leaks subtle sound ONLY outside Silent Moss sanctuaries!
          if (this.dangerLevel > 0.58 && !p.inMoss) {
            p.heartLeakCounter++;
            if (p.heartLeakCounter >= 2) {
              p.heartLeakCounter = 0;
              this.emitWave(p.x, p.y, {
                count: 14,
                speed: 210,
                life: 0.55,
                bounces: 1,
                color: 'red',
                sourceKind: 'player',
                alertStrength: 0.36,
                lineWidth: 1.5,
              });
            }
          }
        }
      }
    }
  }

  _updateExitBeacon(dt) {
    if (!this.level.exitBeaconInterval) return;
    this.exitBeaconTimer -= dt;
    if (this.exitBeaconTimer <= 0) {
      this.exitBeaconTimer = this.level.exitBeaconInterval;
      const ex = this.level.exit;
      if (this.player) {
        this.audio.playExitBeacon(ex.x, ex.y, this.player.x, this.player.y, this._isOccluded(ex.x, ex.y));
      }
      this.emitWave(ex.x, ex.y, {
        count: 18,
        speed: 205,
        life: 0.72,
        bounces: 1,
        color: 'emerald',
        sourceKind: 'world',
        alertStrength: 0,
        lineWidth: 1.6,
      });
      this.ringPulses.push({ x: ex.x, y: ex.y, r: 8, maxR: 58, color: 'emerald', alpha: 0.55 });

      // Also emit a gentle amber guide pulse from unactivated switches so players know where to head
      for (const sw of this.level.switches) {
        if (!sw.activated) {
          this.emitWave(sw.x, sw.y, {
            count: 14,
            speed: 175,
            life: 0.62,
            bounces: 1,
            color: 'amber',
            sourceKind: 'world',
            alertStrength: 0,
            lineWidth: 1.6,
          });
          this.ringPulses.push({ x: sw.x, y: sw.y, r: 6, maxR: 48, color: 'amber', alpha: 0.55 });
        }
      }
    }
  }

  _updateRays(dt, segments, isMenu = false) {
    for (let i = this.rays.length - 1; i >= 0; i--) {
      const r = this.rays[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rays.splice(i, 1);
        continue;
      }

      const nx = r.x + r.vx * dt;
      const ny = r.y + r.vy * dt;

      // Check solid wall/door collision
      let bestT = null;
      let hitSeg = null;
      for (let s = 0; s < segments.length; s++) {
        const seg = segments[s];
        const t = intersectRaySegment(r.x, r.y, nx, ny, seg.x1, seg.y1, seg.x2, seg.y2);
        if (t !== null && (bestT === null || t < bestT)) {
          bestT = t;
          hitSeg = seg;
        }
      }

      const endX = bestT !== null ? r.x + (nx - r.x) * bestT : nx;
      const endY = bestT !== null ? r.y + (ny - r.y) * bestT : ny;

      // Interact with world features along ray segment (only in gameplay)
      if (!isMenu && this.level) {
        // Hazards (crimson glint)
        for (const h of this.level.hazards) {
          if (pointInRect(endX, endY, h)) {
            r.color = 'red';
            this._addTrace(endX - 5, endY - 5, endX + 5, endY + 5, 'red', 2.4, 2.2);
            this._addTrace(endX + 5, endY - 5, endX - 5, endY + 5, 'red', 2.4, 2.2);
          }
        }

        // Water shimmer
        for (const w of this.level.water) {
          if (pointInRect(endX, endY, w) && r.color === 'white') {
            r.color = 'water';
            if (Math.random() < 0.25) {
              this._addTrace(endX - 4, endY, endX + 4, endY, 'water', 2.4, 1.5);
            }
          }
        }

        // Silent Moss sound absorption (drains sound wave quickly & reveals muted teal edge)
        for (const m of this.level.moss) {
          if (pointInRect(endX, endY, m)) {
            r.life -= dt * 2.1;
            if (r.color === 'white') r.color = 'moss';
            if (Math.random() < 0.22) {
              this._addTrace(endX - 5, endY - 2, endX + 5, endY + 2, 'moss', 3.4, 1.6);
            }
            break;
          }
        }

        // Switches
        for (const sw of this.level.switches) {
          if (!sw.activated && intersectRayCircle(r.x, r.y, endX, endY, sw.x, sw.y, sw.r + 4) !== null) {
            r.color = 'amber';
            this._addTrace(sw.x - 12, sw.y, sw.x + 12, sw.y, 'amber', 3.4, 2.5);
            this._addTrace(sw.x, sw.y - 12, sw.x, sw.y + 12, 'amber', 3.4, 2.5);
          }
        }

        // Exit portal
        const ex = this.level.exit;
        if (intersectRayCircle(r.x, r.y, endX, endY, ex.x, ex.y, ex.r + 6) !== null) {
          r.color = 'emerald';
          const s = 14;
          this._addTrace(ex.x, ex.y - s, ex.x + s, ex.y, 'emerald', 3.2, 2.3);
          this._addTrace(ex.x + s, ex.y, ex.x, ex.y + s, 'emerald', 3.2, 2.3);
          this._addTrace(ex.x, ex.y + s, ex.x - s, ex.y, 'emerald', 3.2, 2.3);
          this._addTrace(ex.x - s, ex.y, ex.x, ex.y - s, 'emerald', 3.2, 2.3);
        }

        // Hunters & Stalkers — acoustic detection & terrifying silhouette glints!
        if (r.sourceKind === 'player' || r.sourceKind === 'pebble') {
          const energy = (r.life / r.maxLife) * r.alertStrength;
          for (const hunter of this.hunters) {
            const ht = intersectRayCircle(r.x, r.y, endX, endY, hunter.x, hunter.y, hunter.radius + 12);
            if (ht !== null) {
              r.color = 'red';
              hunter.revealAlpha = Math.max(hunter.revealAlpha, 0.9);
              if (energy > 0.21) {
                this._alertHunter(hunter, r.originX, r.originY, r.sourceKind);
              }
            }
          }
          for (const st of this.stalkers) {
            const stHit = intersectRayCircle(r.x, r.y, endX, endY, st.x, st.y, st.radius + 12);
            if (stHit !== null) {
              r.color = 'stalker';
              st.revealAlpha = Math.max(st.revealAlpha, 0.92);
              if (energy > 0.20) {
                this._triggerStalker(st, r.originX, r.originY, energy);
              }
            }
          }
        }
      }

      if (bestT !== null && hitSeg) {
        const hx = endX + hitSeg.nx * 0.6;
        const hy = endY + hitSeg.ny * 0.6;
        r.trail.push({ x: hx, y: hy });

        // Deposit Mind-Trace micro-segment along the hit wall!
        const traceColor = hitSeg.kind === 'door' ? 'amber' : r.color === 'red' ? 'red' : 'white';
        const halfLen = 18;
        // Clamp trace to segment endpoints
        const segLen = Math.hypot(hitSeg.x2 - hitSeg.x1, hitSeg.y2 - hitSeg.y1);
        const proj = ((hx - hitSeg.x1) * (hitSeg.x2 - hitSeg.x1) + (hy - hitSeg.y1) * (hitSeg.y2 - hitSeg.y1)) / (segLen * segLen || 1);
        const p1 = clamp(proj - halfLen / (segLen || 1), 0, 1);
        const p2 = clamp(proj + halfLen / (segLen || 1), 0, 1);
        const sx1 = hitSeg.x1 + (hitSeg.x2 - hitSeg.x1) * p1;
        const sy1 = hitSeg.y1 + (hitSeg.y2 - hitSeg.y1) * p1;
        const sx2 = hitSeg.x1 + (hitSeg.x2 - hitSeg.x1) * p2;
        const sy2 = hitSeg.y1 + (hitSeg.y2 - hitSeg.y1) * p2;
        if (!isMenu) {
          this._addTrace(sx1, sy1, sx2, sy2, traceColor, hitSeg.kind === 'door' ? 6.0 : 5.2, hitSeg.kind === 'door' ? 3.0 : 2.3);
        } else {
          this._addTrace(sx1, sy1, sx2, sy2, traceColor, 2.4, 1.7);
        }

        // Crisp acoustic wall-impact pinpoint spark (1-in-3 rays for sleek shimmer without clutter)
        if (this.sparks.length < 110 && Math.random() < 0.34) {
          const spAng = Math.atan2(hitSeg.ny, hitSeg.nx) + (Math.random() - 0.5) * 1.4;
          const spSpd = 28 + Math.random() * 56;
          this.sparks.push({
            x: hx,
            y: hy,
            vx: Math.cos(spAng) * spSpd,
            vy: Math.sin(spAng) * spSpd,
            color: traceColor,
            life: 0.22 + Math.random() * 0.12,
            maxLife: 0.34,
          });
        }

        if (hitSeg.kind === 'door') {
          r.color = 'amber';
        }

        if (r.bouncesLeft > 0) {
          r.bouncesLeft--;
          const dot = r.vx * hitSeg.nx + r.vy * hitSeg.ny;
          r.vx = (r.vx - 2 * dot * hitSeg.nx) * 0.92;
          r.vy = (r.vy - 2 * dot * hitSeg.ny) * 0.92;
          r.x = hx;
          r.y = hy;
          r.life *= 0.82;
        } else {
          this.rays.splice(i, 1);
          continue;
        }
      } else {
        r.x = nx;
        r.y = ny;
        r.trail.push({ x: nx, y: ny });
      }

      if (r.trail.length > 9) {
        r.trail.shift();
      }
    }
  }

  _updateTraces(dt) {
    for (let i = this.traces.length - 1; i >= 0; i--) {
      this.traces[i].life -= dt;
      if (this.traces[i].life <= 0) {
        this.traces.splice(i, 1);
      }
    }
  }

  _updateRingPulses(dt) {
    for (let i = this.ringPulses.length - 1; i >= 0; i--) {
      const rp = this.ringPulses[i];
      rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 6.5) + dt * 35;
      rp.alpha -= dt * 1.1;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) {
        this.ringPulses.splice(i, 1);
      }
    }
  }

  _updateFootprints(dt) {
    for (let i = this.footprints.length - 1; i >= 0; i--) {
      this.footprints[i].life -= dt;
      if (this.footprints[i].life <= 0) {
        this.footprints.splice(i, 1);
      }
    }
  }

  _updateVfx(dt, minX, minY, maxX, maxY) {
    // Expand volumetric acoustic wavefronts & illuminate floating dark dust motes as sound sweeps past
    for (let i = this.wavefronts.length - 1; i >= 0; i--) {
      const wf = this.wavefronts[i];
      wf.r += wf.speed * dt;
      if (wf.r >= wf.maxR) {
        this.wavefronts.splice(i, 1);
      }
    }

    for (let i = 0; i < this.dust.length; i++) {
      const d = this.dust[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.x < minX) d.x = maxX;
      else if (d.x > maxX) d.x = minX;
      if (d.y < minY) d.y = maxY;
      else if (d.y > maxY) d.y = minY;
      d.glow = Math.max(0, d.glow - dt * 2.1);

      for (let w = 0; w < this.wavefronts.length; w++) {
        const wf = this.wavefronts[w];
        const dx = d.x - wf.x;
        const dy = d.y - wf.y;
        const dd = Math.hypot(dx, dy);
        if (Math.abs(dd - wf.r) < 22) {
          let inside = wf.fullCircle;
          if (!inside) {
            let diff = Math.atan2(dy, dx) - wf.angleCenter;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            inside = Math.abs(diff) <= wf.halfSpread;
          }
          if (inside) {
            const strength = clamp(1 - wf.r / wf.maxR, 0.2, 1);
            if (strength > d.glow) {
              d.glow = strength;
              d.color = wf.color;
            }
          }
        }
      }
    }

    // Update impact sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.9;
      sp.vy *= 0.9;
      sp.life -= dt;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }

    // Update Stalker / Hunter ghostly afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }
  }

  _killPlayer(reason) {
    if (this.mode !== 'playing') return;
    this.mode = 'dead';
    this.deathTimer = 0.95;
    this.deathCount++;
    this.shake = 16;
    this.glitchTimer = 0.45;
    this.audio.playDeath();

    this.emitWave(this.player.x, this.player.y, {
      count: 68,
      speed: 420,
      life: 0.9,
      bounces: 2,
      color: 'red',
      sourceKind: 'world',
      alertStrength: 0,
      lineWidth: 2.8,
    });
    this.ringPulses.push({ x: this.player.x, y: this.player.y, r: 8, maxR: 180, color: 'red', alpha: 0.95 });

    if (this.callbacks.onPlayerDeath) {
      this.callbacks.onPlayerDeath(reason, this.deathCount);
    }
  }

  _clearLevel() {
    if (this.mode !== 'playing') return;
    this.mode = 'cleared';
    this.clearTimer = 0;
    this.audio.playLevelClear();

    const ex = this.level.exit;
    this.emitWave(ex.x, ex.y, {
      count: 72,
      speed: 380,
      life: 1.5,
      bounces: 2,
      color: 'emerald',
      sourceKind: 'world',
      alertStrength: 0,
      lineWidth: 2.5,
    });
    this.ringPulses.push({ x: ex.x, y: ex.y, r: 10, maxR: 220, color: 'emerald', alpha: 0.95 });

    if (this.callbacks.onLevelClear) {
      this.callbacks.onLevelClear({
        level: this.level,
        time: this.levelTime,
        deaths: this.deathCount,
        pings: this.pingsUsed,
      });
    }
  }

  _updateCamera(lerpFactor) {
    if (!this.level || !this.player) return;
    const fitZoomX = (this.viewW - 56) / this.level.width;
    const fitZoomY = (this.viewH - 180) / this.level.height;
    const fitZoom = Math.min(fitZoomX, fitZoomY);

    // On mobile/small screens, zoom in comfortably around the player so corridors feel crisp & legible
    const minPlayableZoom = this.viewW < 760 ? 0.88 : 0.68;
    const targetZoom = clamp(Math.max(fitZoom, minPlayableZoom), 0.52, 1.08);
    this.cam.zoom += (targetZoom - this.cam.zoom) * Math.min(1, lerpFactor);

    const visibleW = this.viewW / this.cam.zoom;
    const visibleH = this.viewH / this.cam.zoom;

    let targetX = this.level.width / 2;
    let targetY = this.level.height / 2 - 6;

    if (visibleW < this.level.width) {
      targetX = clamp(this.player.x, visibleW / 2 - 20, this.level.width - visibleW / 2 + 20);
    } else {
      // Subtle organic drift toward player
      targetX = this.level.width / 2 + (this.player.x - this.level.width / 2) * 0.12;
    }

    if (visibleH < this.level.height) {
      targetY = clamp(this.player.y, visibleH / 2 - 55, this.level.height - visibleH / 2 + 65);
    } else {
      targetY = this.level.height / 2 - 6 + (this.player.y - this.level.height / 2) * 0.12;
    }

    this.cam.x += (targetX - this.cam.x) * Math.min(1, lerpFactor);
    this.cam.y += (targetY - this.cam.y) * Math.min(1, lerpFactor);
  }

  _emitHud() {
    if (this.callbacks.onHudUpdate && this.player && this.level) {
      this.callbacks.onHudUpdate({
        time: this.levelTime,
        timerStarted: this.timerStarted,
        bpm: this.bpm,
        danger: this.dangerLevel,
        pebbles: this.player.pebblesLeft,
        lures: this.player.luresLeft,
        luresMax: this.level.lures || 0,
        inMoss: this.player.inMoss,
        breath: this.player.breath,
        holdingBreath: this.player.holdingBreath,
        breathLocked: this.player.breathLocked,
        creeping: this.player.creeping,
        switchesTotal: this.level.switches.length,
        switchesDone: this.level.switches.filter((s) => s.activated).length,
      });
    }
  }

  // --- Rendering ---

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Pitch-black void
    ctx.fillStyle = '#030306';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Apply camera & screen shake
    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;

    ctx.save();
    ctx.translate(this.viewW / 2 + shakeX, this.viewH / 2 + shakeY);
    ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    // 0. Acoustic-reactive floating dust motes (invisible in silence; glow softly as sound sweeps over!)
    for (let i = 0; i < this.dust.length; i++) {
      const d = this.dust[i];
      if (d.glow <= 0.03) continue;
      ctx.fillStyle = rgba(d.color, d.glow * 0.58);
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 1. Mind-Trace wall/hazard memory glints
    ctx.lineCap = 'round';
    for (let i = 0; i < this.traces.length; i++) {
      const tr = this.traces[i];
      const frac = clamp(tr.life / tr.maxLife, 0, 1);
      const alpha = Math.pow(frac, 1.35) * (tr.color === 'white' ? 0.62 : 0.84);
      ctx.strokeStyle = rgba(tr.color, alpha);
      ctx.lineWidth = tr.width;
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(tr.x2, tr.y2);
      ctx.stroke();
    }

    // 2. Minimalist two-part boot footprints (distinct heel + curved forefoot sole silhouette!)
    for (let i = 0; i < this.footprints.length; i++) {
      const fp = this.footprints[i];
      const alpha = (fp.life / fp.maxLife) * 0.68;
      ctx.save();
      ctx.translate(fp.x, fp.y);
      ctx.rotate(fp.angle);
      if (fp.parity) ctx.scale(1, -1);
      ctx.fillStyle = rgba(fp.color, alpha);
      // Forefoot pad
      ctx.beginPath();
      ctx.ellipse(2.4, 0.25, 3.6, 2.25, 0.12, 0, Math.PI * 2);
      ctx.fill();
      // Heel pad
      ctx.beginPath();
      ctx.ellipse(-3.2, -0.15, 2.1, 1.8, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Expanding ring pulses
    for (let i = 0; i < this.ringPulses.length; i++) {
      const rp = this.ringPulses[i];
      ctx.strokeStyle = rgba(rp.color, rp.alpha * 0.58);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Active bouncing sound rays + luminous impact sparks (additive optical bloom!)
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.rays.length; i++) {
      const r = this.rays[i];
      const tr = r.trail;
      if (tr.length < 2) continue;
      const baseAlpha = clamp(r.life / r.maxLife, 0, 1);

      for (let j = 1; j < tr.length; j++) {
        const segAlpha = (j / tr.length) * baseAlpha * 0.92;
        ctx.strokeStyle = rgba(r.color, segAlpha);
        ctx.lineWidth = r.lineWidth * (0.4 + 0.6 * (j / tr.length));
        ctx.beginPath();
        ctx.moveTo(tr[j - 1].x, tr[j - 1].y);
        ctx.lineTo(tr[j].x, tr[j].y);
        ctx.stroke();
      }

      // Bright photon tip
      const head = tr[tr.length - 1];
      ctx.fillStyle = rgba(r.color, baseAlpha);
      ctx.beginPath();
      ctx.arc(head.x, head.y, r.lineWidth * 0.76, 0, Math.PI * 2);
      ctx.fill();
    }

    // Luminous wall-impact pinpoint sparks
    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      const sa = clamp(sp.life / sp.maxLife, 0, 1);
      ctx.fillStyle = rgba(sp.color, sa * 0.95);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 1.6 * sa + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    // 5. Gameplay entities (Exit glow, switches, pebbles, Hunter silhouettes, Player)
    if (this.mode !== 'menu' && this.level && this.player) {
      this._renderGameplayEntities(ctx);
    }

    ctx.restore();

    // 6. Screen-space atmospheric vignette & heartbeat crimson danger border
    this._renderOverlayVignette(ctx);

    // 7. Virtual touch joystick indicator (when active on touch screens)
    if (this.touchMove.active && this.mode === 'playing') {
      this._renderTouchJoystick(ctx);
    }

    ctx.restore();
  }

  _drawBloom(ctx, x, y, r, color, alpha) {
    if (alpha <= 0.01) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, alpha));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  _renderGameplayEntities(ctx) {
    const p = this.player;

    // Subtle Silent Moss sanctuary outline when player is nearby or standing inside
    for (const m of this.level.moss) {
      const cx = m.x + m.w / 2;
      const cy = m.y + m.h / 2;
      const dM = dist(p.x, p.y, cx, cy) - Math.max(m.w, m.h) * 0.55;
      if (dM < 90 || pointInRect(p.x, p.y, m)) {
        const a = pointInRect(p.x, p.y, m) ? 0.34 : clamp(1 - dM / 90, 0, 1) * 0.24;
        ctx.fillStyle = rgba('moss', a * 0.36);
        ctx.strokeStyle = rgba('moss', a);
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 6]);
        ctx.fillRect(m.x, m.y, m.w, m.h);
        ctx.strokeRect(m.x, m.y, m.w, m.h);
        ctx.setLineDash([]);
      }
    }

    // Subtle proximity danger shimmer on Red Hazards so players never suffer cheap blind trap deaths
    for (const hz of this.level.hazards) {
      const cx = hz.x + hz.w / 2;
      const cy = hz.y + hz.h / 2;
      const dHz = dist(p.x, p.y, cx, cy) - Math.max(hz.w, hz.h) * 0.45;
      if (dHz < 105) {
        const a = clamp(1 - dHz / 105, 0, 1) * (0.45 + 0.2 * Math.sin(this.elapsed * 6));
        ctx.strokeStyle = rgba('red', a);
        ctx.fillStyle = rgba('red', a * 0.16);
        ctx.lineWidth = 1.8;
        ctx.strokeRect(hz.x, hz.y, hz.w, hz.h);
        ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
      }
    }

    // Soft radial bloom & proximity glow on Exit when player gets close
    const ex = this.level.exit;
    const dExit = dist(p.x, p.y, ex.x, ex.y);
    const exitBreath = 0.72 + 0.28 * Math.sin(this.elapsed * 3.8);
    if (dExit < 220 || this.mode === 'cleared') {
      const glow = this.mode === 'cleared' ? 1 : clamp(1 - dExit / 220, 0, 1);
      this._drawBloom(ctx, ex.x, ex.y, ex.r * 2.4, 'emerald', glow * exitBreath * 0.32);

      ctx.strokeStyle = rgba('emerald', glow * exitBreath * 0.92);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, ex.r * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = rgba('emerald', glow * 0.16);
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, ex.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Activated switches show faint emerald check ring
    for (const sw of this.level.switches) {
      if (sw.activated) {
        ctx.strokeStyle = rgba('emerald', 0.32);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r * 0.7, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Flying pebbles & lures
    for (const pb of this.pebbles) {
      const col = pb.isLure ? 'lure' : 'violet';
      if (pb.trail.length > 1) {
        ctx.strokeStyle = rgba(col, 0.5);
        ctx.lineWidth = pb.isLure ? 2.0 : 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pb.trail[0].x, pb.trail[0].y);
        for (let k = 1; k < pb.trail.length; k++) {
          ctx.lineTo(pb.trail[k].x, pb.trail[k].y);
        }
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = rgba(col, 0.95);
      ctx.beginPath();
      ctx.arc(pb.x, pb.y, pb.isLure ? 4.6 : 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active deployed Timed Pulse Lures with soft fuchsia optical bloom
    for (const lure of this.activeLures) {
      const blink = 0.55 + 0.45 * Math.sin(this.elapsed * 14);
      this._drawBloom(ctx, lure.x, lure.y, 34, 'lure', blink * 0.36);
      ctx.strokeStyle = rgba('lure', blink);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lure.x, lure.y, 9, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = rgba('lure', 0.95);
      ctx.beginPath();
      ctx.arc(lure.x, lure.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ghostly Stalker surge afterimages
    for (let i = 0; i < this.afterimages.length; i++) {
      const ai = this.afterimages[i];
      const frac = clamp(ai.life / ai.maxLife, 0, 1);
      ctx.save();
      ctx.translate(ai.x, ai.y);
      ctx.rotate(ai.angle + Math.PI / 4);
      const s = ai.radius * (0.9 + 0.25 * (1 - frac));
      ctx.strokeStyle = rgba('stalker', frac * 0.48);
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-s * 0.72, -s * 0.72, s * 1.44, s * 1.44);
      ctx.restore();
    }

    // Stalkers — eerie orange-crimson double-diamond (moves ONLY on sound; faint proximity glimmer when frozen!)
    for (const st of this.stalkers) {
      const dSt = dist(p.x, p.y, st.x, st.y);
      const proxAlpha = dSt < 95 && hasLineOfSight(st.x, st.y, p.x, p.y, this.solidSegments)
        ? clamp(1 - dSt / 95, 0, 1) * 0.48
        : 0;
      const a = Math.max(st.revealAlpha, proxAlpha);
      if (a > 0.02) {
        const moving = st.surgeTimer > 0;
        this._drawBloom(ctx, st.x, st.y, moving ? 48 : 34, 'stalker', a * (moving ? 0.34 : 0.18));
        ctx.save();
        ctx.translate(st.x, st.y);
        ctx.rotate(st.angle + Math.PI / 4);
        const s = st.radius + (moving ? 4 : 0);

        ctx.strokeStyle = rgba('stalker', a * 0.95);
        ctx.fillStyle = rgba('stalker', a * (moving ? 0.28 : 0.1));
        ctx.lineWidth = moving ? 2.6 : 1.8;
        ctx.strokeRect(-s * 0.72, -s * 0.72, s * 1.44, s * 1.44);
        ctx.fillRect(-s * 0.72, -s * 0.72, s * 1.44, s * 1.44);

        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = rgba('red', a * 0.85);
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-s * 0.46, -s * 0.46, s * 0.92, s * 0.92);

        ctx.fillStyle = rgba(moving ? 'red' : 'stalker', a);
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Hunter crimson silhouettes with predatory radial bloom
    for (const h of this.hunters) {
      if (h.revealAlpha > 0.02) {
        const a = h.revealAlpha;
        const hot = h.state === 'chase' || h.state === 'investigate';
        this._drawBloom(ctx, h.x, h.y, hot ? 56 : 38, 'red', a * (hot ? 0.38 : 0.22));
        ctx.save();
        ctx.translate(h.x, h.y);
        ctx.rotate(h.angle);

        // Jagged predatory silhouette
        ctx.strokeStyle = rgba('red', a * 0.95);
        ctx.fillStyle = rgba('red', a * 0.22);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        const spikes = 7;
        for (let k = 0; k < spikes * 2; k++) {
          const ang = (k / (spikes * 2)) * Math.PI * 2;
          const rad = k % 2 === 0 ? h.radius + 5 : h.radius - 5;
          const px = Math.cos(ang) * rad;
          const py = Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Piercing inner core
        ctx.fillStyle = rgba('red', a);
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Player minimalist presence (always softly visible so you never lose track of yourself)
    if (this.mode !== 'dead') {
      // Directional aim reticle pip
      const aimX = p.x + Math.cos(this.aimAngle) * 26;
      const aimY = p.y + Math.sin(this.aimAngle) * 26;
      ctx.fillStyle = rgba('white', 0.42);
      ctx.beginPath();
      ctx.arc(aimX, aimY, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Player center marker
      const coreColor = p.inMoss ? 'moss' : p.holdingBreath ? 'water' : p.inWater ? 'water' : 'white';
      ctx.strokeStyle = rgba(coreColor, p.creeping ? 0.55 : 0.9);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = rgba(coreColor, 0.9);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Breath gauge radial arc around player when holding breath or recovering
      if (p.holdingBreath || p.breath < 0.98) {
        const arcColor = p.breathLocked ? 'red' : 'water';
        ctx.strokeStyle = rgba(arcColor, 0.72);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.breath);
        ctx.stroke();
      }
    }
  }

  _renderOverlayVignette(ctx) {
    const grad = ctx.createRadialGradient(
      this.viewW / 2,
      this.viewH / 2,
      Math.min(this.viewW, this.viewH) * 0.25,
      this.viewW / 2,
      this.viewH / 2,
      Math.max(this.viewW, this.viewH) * 0.74
    );
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Breath-hold cold submerged vignette tint
    if (this.mode === 'playing' && this.player && this.player.holdingBreath) {
      const bGrad = ctx.createRadialGradient(
        this.viewW / 2,
        this.viewH / 2,
        Math.min(this.viewW, this.viewH) * 0.34,
        this.viewW / 2,
        this.viewH / 2,
        Math.max(this.viewW, this.viewH) * 0.72
      );
      bGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      bGrad.addColorStop(1, 'rgba(56, 189, 248, 0.16)');
      ctx.fillStyle = bGrad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // Heartbeat crimson danger edge pulse
    if (this.mode === 'playing' && (this.dangerLevel > 0.12 || this.heartbeatPulse > 0.05)) {
      const redAlpha = clamp(this.dangerLevel * 0.22 + this.heartbeatPulse * 0.26, 0, 0.45);
      const rGrad = ctx.createRadialGradient(
        this.viewW / 2,
        this.viewH / 2,
        Math.min(this.viewW, this.viewH) * 0.32,
        this.viewW / 2,
        this.viewH / 2,
        Math.max(this.viewW, this.viewH) * 0.72
      );
      rGrad.addColorStop(0, 'rgba(255, 42, 75, 0)');
      rGrad.addColorStop(1, `rgba(255, 42, 75, ${redAlpha.toFixed(3)})`);
      ctx.fillStyle = rGrad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // Brief chromatic acoustic-shock glitch bands on Hunter shriek or death
    if (this.glitchTimer > 0) {
      const gAlpha = clamp(this.glitchTimer * 1.4, 0, 0.32);
      for (let b = 0; b < 4; b++) {
        const y = Math.random() * this.viewH;
        const bh = 2 + Math.random() * 6;
        ctx.fillStyle = b % 2 === 0 ? `rgba(255, 42, 75, ${gAlpha.toFixed(3)})` : `rgba(56, 189, 248, ${(gAlpha * 0.5).toFixed(3)})`;
        ctx.fillRect(0, y, this.viewW, bh);
      }
    }

    // Death crimson flash
    if (this.mode === 'dead') {
      const alpha = clamp(this.deathTimer * 0.55, 0, 0.52);
      ctx.fillStyle = `rgba(255, 24, 58, ${alpha.toFixed(3)})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  _renderTouchJoystick(ctx) {
    const tm = this.touchMove;
    ctx.strokeStyle = 'rgba(232, 238, 245, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tm.originX, tm.originY, 46, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(232, 238, 245, 0.55)';
    ctx.beginPath();
    ctx.arc(tm.curX, tm.curY, 16, 0, Math.PI * 2);
    ctx.fill();
  }
}
