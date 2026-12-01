/**
 * BlindPing — Visual Level Editor Engine
 * Grid-snapped drag-draw tools, Hunter patrol routing, Switch-Door auto-linking,
 * Undo stack (Ctrl+Z), and live A* solvability validation.
 */

import { clamp, dist, pointInRect, circleIntersectsRect, NavGrid } from './physics.js';

const GRID = 20;
const OUTER_T = 24;

function snap(v) {
  return Math.round(v / GRID) * GRID;
}

function makeOuterWalls(w, h) {
  return [
    { x: 0, y: 0, w, h: OUTER_T, isOuter: true },
    { x: 0, y: h - OUTER_T, w, h: OUTER_T, isOuter: true },
    { x: 0, y: OUTER_T, w: OUTER_T, h: h - OUTER_T * 2, isOuter: true },
    { x: w - OUTER_T, y: OUTER_T, w: OUTER_T, h: h - OUTER_T * 2, isOuter: true },
  ];
}

export function createBlankEditorLevel(width = 1160, height = 760) {
  return {
    id: `custom-${Date.now()}`,
    isCustom: true,
    code: 'ÖZEL',
    name: 'YENİ SEKTÖR',
    subtitle: 'Kendi tasarladığın karanlık labirent.',
    width,
    height,
    pebbles: 4,
    lures: 1,
    exitBeaconInterval: 5.8,
    spawn: { x: 100, y: snap(height / 2) },
    exit: { x: width - 100, y: snap(height / 2), r: 32 },
    walls: [], // Interior walls only; outer walls are auto-generated on export/play!
    water: [],
    moss: [],
    hazards: [],
    switches: [],
    doors: [],
    hunters: [],
    stalkers: [],
  };
}

/**
 * Strips outer boundary walls when loading an official level into the editor for remixing.
 */
export function cloneLevelForEditor(src) {
  const w = src.width || 1160;
  const h = src.height || 760;
  const isOuterWall = (rect) =>
    (rect.x === 0 && rect.y === 0 && rect.w === w) ||
    (rect.x === 0 && rect.y >= h - 30 && rect.w === w) ||
    (rect.x === 0 && rect.h >= h - 60) ||
    (rect.x >= w - 30 && rect.h >= h - 60);

  return {
    id: src.isCustom ? src.id : `custom-${Date.now()}`,
    isCustom: true,
    code: src.isCustom ? src.code : 'REMİX',
    name: src.isCustom ? src.name : `${src.name} (REMİX)`,
    subtitle: src.subtitle || 'Kendi tasarladığın karanlık labirent.',
    width: w,
    height: h,
    pebbles: src.pebbles ?? 4,
    lures: src.lures ?? 1,
    exitBeaconInterval: src.exitBeaconInterval ?? 5.8,
    spawn: { x: src.spawn.x, y: src.spawn.y },
    exit: { x: src.exit.x, y: src.exit.y, r: src.exit.r || 32 },
    walls: (src.walls || []).filter((rect) => !isOuterWall(rect)).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
    water: (src.water || []).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
    moss: (src.moss || []).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
    hazards: (src.hazards || []).map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
    switches: (src.switches || []).map((s) => ({ ...s, activated: false })),
    doors: (src.doors || []).map((d) => ({ ...d, open: false })),
    hunters: (src.hunters || []).map((ht) => ({
      x: ht.x,
      y: ht.y,
      speed: ht.speed || 70,
      chaseSpeed: ht.chaseSpeed || 180,
      patrol: (ht.patrol || [{ x: ht.x, y: ht.y }]).map((p) => ({ x: p.x, y: p.y })),
    })),
    stalkers: (src.stalkers || []).map((st) => ({ x: st.x, y: st.y, speed: st.speed || 185 })),
    // Topluluk paylaşımı: "kendin bitir" doğrulaması ve yayın kimliği korunur
    ...(src.isCustom && src.verified ? { verified: { ...src.verified } } : {}),
    ...(src.isCustom && src.publishedId ? { publishedId: src.publishedId } : {}),
  };
}

/**
 * Produces a complete playable level object (with outer boundary walls attached).
 */
export function buildPlayableLevel(editorLevel) {
  const w = editorLevel.width;
  const h = editorLevel.height;
  return {
    id: editorLevel.id,
    isCustom: true,
    code: editorLevel.code || 'ÖZEL',
    name: (editorLevel.name || 'YENİ SEKTÖR').toUpperCase(),
    subtitle: editorLevel.subtitle || 'Kendi tasarladığın karanlık labirent.',
    hintDesktop: 'WASD: Yürü  •  SHIFT: Sessiz  •  SPACE: Yankı  •  F: Taş  •  G: Kapsül',
    hintMobile: 'Özel sektörünü test ediyorsun!',
    width: w,
    height: h,
    pebbles: clamp(Number(editorLevel.pebbles ?? 4), 0, 12),
    lures: clamp(Number(editorLevel.lures ?? 1), 0, 6),
    exitBeaconInterval: 5.5,
    spawn: { x: editorLevel.spawn.x, y: editorLevel.spawn.y },
    exit: { x: editorLevel.exit.x, y: editorLevel.exit.y, r: editorLevel.exit.r || 32 },
    walls: [...makeOuterWalls(w, h).map(({ x, y, w: rw, h: rh }) => ({ x, y, w: rw, h: rh })), ...editorLevel.walls.map((r) => ({ ...r }))],
    water: editorLevel.water.map((r) => ({ ...r })),
    moss: editorLevel.moss.map((r) => ({ ...r })),
    hazards: editorLevel.hazards.map((r) => ({ ...r })),
    switches: editorLevel.switches.map((s) => ({ ...s, activated: false })),
    doors: editorLevel.doors.map((d) => ({ ...d, open: false })),
    hunters: editorLevel.hunters.map((ht) => ({
      x: ht.x,
      y: ht.y,
      speed: ht.speed || 70,
      chaseSpeed: ht.chaseSpeed || 180,
      patrol: ht.patrol && ht.patrol.length > 0 ? ht.patrol.map((p) => ({ ...p })) : [{ x: ht.x, y: ht.y }],
    })),
    stalkers: editorLevel.stalkers.map((st) => ({ x: st.x, y: st.y, speed: st.speed || 185 })),
  };
}

export class LevelEditor {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;

    this.active = false;
    this.level = createBlankEditorLevel();
    this.tool = 'wall'; // 'wall' | 'water' | 'moss' | 'hazard' | 'door' | 'switch' | 'hunter' | 'stalker' | 'spawn' | 'exit' | 'erase'
    this.selectedHunterIdx = -1;

    this.undoStack = [];
    this.dragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.dragCur = { x: 0, y: 0 };
    this.hoverWorld = { x: 0, y: 0 };

    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cam = { x: 580, y: 380, zoom: 0.78 };

    this.validation = { ok: true, message: 'Geçilebilir' };

    this._raf = null;
    this._bindPointerEvents();
  }

  open(levelToEdit = null) {
    if (levelToEdit) {
      this.level = cloneLevelForEditor(levelToEdit);
    }
    this.undoStack = [];
    this.selectedHunterIdx = -1;
    this.dragging = false;
    this.active = true;
    this.resize();
    this.validate();
    this._startLoop();
  }

  close() {
    this.active = false;
    this.dragging = false;
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = null;
    }
  }

  resize() {
    if (!this.active) return;
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.viewW * this.dpr);
    this.canvas.height = Math.floor(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;

    // Fit world cleanly with margin for top toolbar & left palette
    const leftPad = this.viewW > 760 ? 220 : 16;
    const topPad = 76;
    const bottomPad = 56;
    const rightPad = 24;
    const availW = Math.max(260, this.viewW - leftPad - rightPad);
    const availH = Math.max(220, this.viewH - topPad - bottomPad);
    this.cam.zoom = clamp(Math.min(availW / this.level.width, availH / this.level.height), 0.35, 1.05);
    this.cam.x = this.level.width / 2 - (leftPad - rightPad) / (2 * this.cam.zoom);
    this.cam.y = this.level.height / 2 - (topPad - bottomPad) / (2 * this.cam.zoom);
  }

  setTool(toolName) {
    this.tool = toolName;
    if (toolName !== 'hunter') {
      this.selectedHunterIdx = -1;
    }
    this.dragging = false;
    if (this.callbacks.onToolChange) this.callbacks.onToolChange(toolName);
  }

  setSize(width, height) {
    this._pushUndo();
    this.level.width = width;
    this.level.height = height;
    this.level.spawn.x = clamp(this.level.spawn.x, OUTER_T + 30, width - OUTER_T - 30);
    this.level.spawn.y = clamp(this.level.spawn.y, OUTER_T + 30, height - OUTER_T - 30);
    this.level.exit.x = clamp(this.level.exit.x, OUTER_T + 40, width - OUTER_T - 40);
    this.level.exit.y = clamp(this.level.exit.y, OUTER_T + 40, height - OUTER_T - 40);
    this.resize();
    this.validate();
  }

  clearInterior() {
    this._pushUndo();
    this.level.walls = [];
    this.level.water = [];
    this.level.moss = [];
    this.level.hazards = [];
    this.level.switches = [];
    this.level.doors = [];
    this.level.hunters = [];
    this.level.stalkers = [];
    this.selectedHunterIdx = -1;
    this.validate();
  }

  _pushUndo() {
    this.undoStack.push(JSON.stringify(this.level));
    if (this.undoStack.length > 40) this.undoStack.shift();
  }

  undo() {
    if (this.undoStack.length === 0) return false;
    this.level = JSON.parse(this.undoStack.pop());
    this.selectedHunterIdx = -1;
    this.resize();
    this.validate();
    if (this.callbacks.onLevelMutated) this.callbacks.onLevelMutated(this.level);
    return true;
  }

  validate() {
    const playable = buildPlayableLevel(this.level);
    const closedSolids = [...playable.walls, ...playable.doors];
    const openSolids = [...playable.walls];
    const hazards = playable.hazards;

    for (const r of closedSolids) {
      if (circleIntersectsRect(playable.spawn.x, playable.spawn.y, 13, r)) {
        return this._setValidation(false, 'Başlangıç bir duvarın içinde!');
      }
    }
    for (const h of hazards) {
      if (circleIntersectsRect(playable.spawn.x, playable.spawn.y, 13, h)) {
        return this._setValidation(false, 'Başlangıç tuzağın üstünde!');
      }
    }
    for (const r of openSolids) {
      if (circleIntersectsRect(playable.exit.x, playable.exit.y, 16, r)) {
        return this._setValidation(false, 'Çıkış bir duvarın içinde!');
      }
    }

    // Check A* path to every switch with doors closed
    const gridClosed = new NavGrid(playable.width, playable.height, 40);
    gridClosed.rebuild(closedSolids, hazards, 16);
    for (const sw of playable.switches) {
      const path = gridClosed.findPath(playable.spawn.x, playable.spawn.y, sw.x, sw.y);
      if (path.length < 2) {
        return this._setValidation(false, 'Bir sarı düğmeye ulaşılamıyor!');
      }
    }

    // Check A* path to exit with doors open (or closed if no switches)
    const gridExit = new NavGrid(playable.width, playable.height, 40);
    gridExit.rebuild(playable.switches.length > 0 ? openSolids : closedSolids, hazards, 16);
    const exitPath = gridExit.findPath(playable.spawn.x, playable.spawn.y, playable.exit.x, playable.exit.y);
    if (exitPath.length < 2) {
      return this._setValidation(false, 'Çıkışa giden geçerli bir yol yok!');
    }

    // Check unlinked doors
    for (const d of playable.doors) {
      const linked = playable.switches.some((s) => s.doorId === d.id);
      if (!linked) {
        return this._setValidation(false, 'Kilitli kapı için en az 1 Sarı Düğme koy!');
      }
    }

    return this._setValidation(true, `Geçilebilir (${playable.hunters.length} Avcı • ${playable.stalkers.length} Stalker)`);
  }

  _setValidation(ok, message) {
    this.validation = { ok, message };
    if (this.callbacks.onValidation) this.callbacks.onValidation(this.validation);
    return this.validation;
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.viewW / 2) / this.cam.zoom + this.cam.x,
      y: (sy - this.viewH / 2) / this.cam.zoom + this.cam.y,
    };
  }

  _isRectTool(t) {
    return t === 'wall' || t === 'water' || t === 'moss' || t === 'hazard' || t === 'door';
  }

  _bindPointerEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      const w = this.screenToWorld(e.clientX, e.clientY);
      if (w.x < 0 || w.y < 0 || w.x > this.level.width || w.y > this.level.height) return;

      // Right-click always erases cleanly!
      if (e.button === 2) {
        this._eraseAt(w.x, w.y);
        return;
      }

      const sx = clamp(snap(w.x), OUTER_T, this.level.width - OUTER_T);
      const sy = clamp(snap(w.y), OUTER_T, this.level.height - OUTER_T);

      if (this._isRectTool(this.tool)) {
        this.dragging = true;
        this.dragStart = { x: sx, y: sy };
        this.dragCur = { x: sx, y: sy };
      } else if (this.tool === 'erase') {
        this._eraseAt(w.x, w.y);
      } else if (this.tool === 'spawn') {
        this._pushUndo();
        this.level.spawn = { x: clamp(sx, OUTER_T + 20, this.level.width - OUTER_T - 20), y: clamp(sy, OUTER_T + 20, this.level.height - OUTER_T - 20) };
        this.validate();
      } else if (this.tool === 'exit') {
        this._pushUndo();
        this.level.exit = { x: clamp(sx, OUTER_T + 30, this.level.width - OUTER_T - 30), y: clamp(sy, OUTER_T + 30, this.level.height - OUTER_T - 30), r: 32 };
        this.validate();
      } else if (this.tool === 'stalker') {
        this._pushUndo();
        this.level.stalkers.push({ x: sx, y: sy, speed: 185 });
        this.validate();
      } else if (this.tool === 'switch') {
        this._pushUndo();
        const swId = `sw-${Date.now().toString(36)}`;
        // Auto-link to the first door without a switch, or latest door
        let targetDoor = this.level.doors.find((d) => !this.level.switches.some((s) => s.doorId === d.id));
        if (!targetDoor && this.level.doors.length > 0) {
          targetDoor = this.level.doors[this.level.doors.length - 1];
        }
        this.level.switches.push({
          id: swId,
          x: sx,
          y: sy,
          r: 24,
          doorId: targetDoor ? targetDoor.id : null,
          activated: false,
        });
        this.validate();
      } else if (this.tool === 'hunter') {
        // Clicking an existing Hunter selects it; clicking empty space either adds a patrol waypoint to selected Hunter or places a new Hunter!
        const hitIdx = this.level.hunters.findIndex((h) => dist(h.x, h.y, w.x, w.y) < 22);
        if (hitIdx !== -1) {
          this.selectedHunterIdx = this.selectedHunterIdx === hitIdx ? -1 : hitIdx;
        } else if (this.selectedHunterIdx !== -1 && this.level.hunters[this.selectedHunterIdx]) {
          this._pushUndo();
          this.level.hunters[this.selectedHunterIdx].patrol.push({ x: sx, y: sy });
          this.validate();
        } else {
          this._pushUndo();
          this.level.hunters.push({
            x: sx,
            y: sy,
            speed: 70,
            chaseSpeed: 180,
            patrol: [{ x: sx, y: sy }],
          });
          this.selectedHunterIdx = this.level.hunters.length - 1;
          this.validate();
        }
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.active) return;
      const w = this.screenToWorld(e.clientX, e.clientY);
      this.hoverWorld = {
        x: clamp(snap(w.x), OUTER_T, this.level.width - OUTER_T),
        y: clamp(snap(w.y), OUTER_T, this.level.height - OUTER_T),
      };
      if (this.dragging) {
        this.dragCur = { ...this.hoverWorld };
      }
    });

    window.addEventListener('pointerup', () => {
      if (!this.active || !this.dragging) return;
      this.dragging = false;
      const x = Math.min(this.dragStart.x, this.dragCur.x);
      const y = Math.min(this.dragStart.y, this.dragCur.y);
      let rw = Math.abs(this.dragCur.x - this.dragStart.x);
      let rh = Math.abs(this.dragCur.y - this.dragStart.y);

      // Single click stamps a sensible default size
      if (rw < GRID && rh < GRID) {
        if (this.tool === 'wall' || this.tool === 'door') {
          rw = 28;
          rh = 120;
        } else {
          rw = 100;
          rh = 100;
        }
      } else {
        rw = Math.max(rw, this.tool === 'wall' || this.tool === 'door' ? 24 : 40);
        rh = Math.max(rh, this.tool === 'wall' || this.tool === 'door' ? 24 : 40);
      }

      this._pushUndo();
      if (this.tool === 'wall') this.level.walls.push({ x, y, w: rw, h: rh });
      else if (this.tool === 'water') this.level.water.push({ x, y, w: rw, h: rh });
      else if (this.tool === 'moss') this.level.moss.push({ x, y, w: rw, h: rh });
      else if (this.tool === 'hazard') this.level.hazards.push({ x, y, w: rw, h: rh });
      else if (this.tool === 'door') {
        const doorId = `door-${Date.now().toString(36)}`;
        this.level.doors.push({ id: doorId, x, y, w: rw, h: rh, open: false });
        // Automatically bind any unlinked switch to this new door!
        const unlinkedSw = this.level.switches.find((s) => !s.doorId);
        if (unlinkedSw) unlinkedSw.doorId = doorId;
      }
      this.validate();
    });
  }

  _eraseAt(wx, wy) {
    // Check point entities first (stalkers, hunters, switches, waypoints)
    for (let i = this.level.stalkers.length - 1; i >= 0; i--) {
      if (dist(this.level.stalkers[i].x, this.level.stalkers[i].y, wx, wy) < 22) {
        this._pushUndo();
        this.level.stalkers.splice(i, 1);
        this.validate();
        return;
      }
    }
    for (let i = this.level.hunters.length - 1; i >= 0; i--) {
      const h = this.level.hunters[i];
      if (dist(h.x, h.y, wx, wy) < 22) {
        this._pushUndo();
        this.level.hunters.splice(i, 1);
        this.selectedHunterIdx = -1;
        this.validate();
        return;
      }
      // Or erase individual patrol waypoint
      for (let wi = h.patrol.length - 1; wi >= 1; wi--) {
        if (dist(h.patrol[wi].x, h.patrol[wi].y, wx, wy) < 16) {
          this._pushUndo();
          h.patrol.splice(wi, 1);
          this.validate();
          return;
        }
      }
    }
    for (let i = this.level.switches.length - 1; i >= 0; i--) {
      if (dist(this.level.switches[i].x, this.level.switches[i].y, wx, wy) < 26) {
        this._pushUndo();
        this.level.switches.splice(i, 1);
        this.validate();
        return;
      }
    }
    // Check rectangles (doors, walls, hazards, water, moss)
    const lists = [this.level.doors, this.level.walls, this.level.hazards, this.level.water, this.level.moss];
    for (const list of lists) {
      for (let i = list.length - 1; i >= 0; i--) {
        if (pointInRect(wx, wy, list[i])) {
          this._pushUndo();
          const removed = list.splice(i, 1)[0];
          // If a door was deleted, unlink switches pointing to it
          if (list === this.level.doors && removed.id) {
            this.level.switches.forEach((s) => {
              if (s.doorId === removed.id) s.doorId = null;
            });
          }
          this.validate();
          return;
        }
      }
    }
  }

  _startLoop() {
    const loop = () => {
      if (!this.active) return;
      this.render();
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Architectural dark blueprint backdrop
    ctx.fillStyle = '#06080d';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.save();
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-this.cam.x, -this.cam.y);

    const W = this.level.width;
    const H = this.level.height;

    // World playable dark floor
    ctx.fillStyle = '#0b0e16';
    ctx.fillRect(0, 0, W, H);

    // Subtle 20px / 100px CAD grid
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += GRID) {
      ctx.strokeStyle = x % 100 === 0 ? 'rgba(232,238,245,0.08)' : 'rgba(232,238,245,0.03)';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += GRID) {
      ctx.strokeStyle = y % 100 === 0 ? 'rgba(232,238,245,0.08)' : 'rgba(232,238,245,0.03)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Water zones
    for (const r of this.level.water) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 2;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }

    // Silent Moss zones
    for (const r of this.level.moss) {
      ctx.fillStyle = 'rgba(45, 212, 191, 0.18)';
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.setLineDash([]);
    }

    // Red Hazards
    for (const r of this.level.hazards) {
      ctx.fillStyle = 'rgba(255, 42, 75, 0.25)';
      ctx.strokeStyle = 'rgba(255, 42, 75, 0.92)';
      ctx.lineWidth = 2;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      // Cross hatch
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x + r.w, r.y + r.h);
      ctx.moveTo(r.x + r.w, r.y);
      ctx.lineTo(r.x, r.y + r.h);
      ctx.stroke();
    }

    // Outer boundary walls
    const outers = makeOuterWalls(W, H);
    ctx.fillStyle = 'rgba(232, 238, 245, 0.16)';
    ctx.strokeStyle = 'rgba(232, 238, 245, 0.45)';
    ctx.lineWidth = 2;
    for (const r of outers) {
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }

    // Interior walls
    ctx.fillStyle = 'rgba(232, 238, 245, 0.28)';
    ctx.strokeStyle = '#e8eef5';
    ctx.lineWidth = 2;
    for (const r of this.level.walls) {
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }

    // Sealed Doors
    for (const d of this.level.doors) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.26)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.4;
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.strokeRect(d.x, d.y, d.w, d.h);
    }

    // Switches & dashed link lines to their Doors
    for (const sw of this.level.switches) {
      const door = this.level.doors.find((d) => d.id === sw.doorId);
      if (door) {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(sw.x, sw.y);
        ctx.lineTo(door.x + door.w / 2, door.y + door.h / 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r || 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Hunters & Patrol Routes
    this.level.hunters.forEach((h, idx) => {
      const selected = idx === this.selectedHunterIdx;
      if (h.patrol && h.patrol.length > 1) {
        ctx.strokeStyle = selected ? 'rgba(255, 42, 75, 0.95)' : 'rgba(255, 42, 75, 0.55)';
        ctx.lineWidth = selected ? 2.4 : 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(h.patrol[0].x, h.patrol[0].y);
        for (let i = 1; i < h.patrol.length; i++) {
          ctx.lineTo(h.patrol[i].x, h.patrol[i].y);
        }
        ctx.lineTo(h.patrol[0].x, h.patrol[0].y);
        ctx.stroke();
        ctx.setLineDash([]);

        for (let i = 1; i < h.patrol.length; i++) {
          const wp = h.patrol[i];
          ctx.fillStyle = '#ff2a4b';
          ctx.beginPath();
          ctx.arc(wp.x, wp.y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Hunter body
      ctx.fillStyle = 'rgba(255, 42, 75, 0.35)';
      ctx.strokeStyle = selected ? '#ffffff' : '#ff2a4b';
      ctx.lineWidth = selected ? 3 : 2.2;
      ctx.beginPath();
      ctx.arc(h.x, h.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('A', h.x, h.y);
    });

    // Stalkers
    for (const st of this.level.stalkers) {
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.3)';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.4;
      ctx.fillRect(-13, -13, 26, 26);
      ctx.strokeRect(-13, -13, 26, 26);
      ctx.restore();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', st.x, st.y);
    }

    // Spawn marker
    ctx.fillStyle = 'rgba(232, 238, 245, 0.25)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(this.level.spawn.x, this.level.spawn.y, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SEN', this.level.spawn.x, this.level.spawn.y);

    // Exit portal marker
    ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(this.level.exit.x, this.level.exit.y, this.level.exit.r || 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ÇIKIŞ', this.level.exit.x, this.level.exit.y);

    // Live drag preview rectangle
    if (this.dragging && this._isRectTool(this.tool)) {
      const x = Math.min(this.dragStart.x, this.dragCur.x);
      const y = Math.min(this.dragStart.y, this.dragCur.y);
      const rw = Math.max(Math.abs(this.dragCur.x - this.dragStart.x), 24);
      const rh = Math.max(Math.abs(this.dragCur.y - this.dragStart.y), 24);

      const previewStroke =
        this.tool === 'water' ? '#38bdf8' :
        this.tool === 'moss' ? '#2dd4bf' :
        this.tool === 'hazard' ? '#ff2a4b' :
        this.tool === 'door' ? '#facc15' : '#ffffff';

      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.strokeStyle = previewStroke;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.fillRect(x, y, rw, rh);
      ctx.strokeRect(x, y, rw, rh);
      ctx.setLineDash([]);
    }

    // Hover snap reticle
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(this.hoverWorld.x, this.hoverWorld.y, 5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }
}
