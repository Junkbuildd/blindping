/**
 * BlindPing v2 — Pro Spatial Binaural (HRTF) Web Audio Engine
 * Features:
 *  - True 3D HRTF PannerNode spatialization (front/back/left/right + distance rolloff)
 *  - Real Acoustic Wall Occlusion (muffled lowpass behind stone walls, razor sharp in LOS)
 *  - Geometry-Driven Early Reflections (hear corridor width & room size on sonar & steps)
 *  - Breath-Hold Submerged Focus Filter + soft exhale
 *  - Ethereal 3D Exit Beacon shimmer
 *  - Zero-latency dry footstep path (presets A–G, default A)
 */

import { clamp } from './physics.js';

export const FOOTSTEP_PRESETS = [
  { id: 'A', label: 'A • Radar Mikro-Tık' },
  { id: 'B', label: 'B • Cam Damla Sonar' },
  { id: 'C', label: 'C • Sonar + Kuru Tık' },
  { id: 'D', label: 'D • Akustik Sensör' },
  { id: 'E', label: 'E • Koyu Taş Blok' },
  { id: 'F', label: 'F • Derin Kristal Ping' },
  { id: 'G', label: 'G • Sinematik Taş' },
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.worldFilter = null;
    this.dryGain = null;
    this.echoSend = null;
    this.delayL = null;
    this.delayR = null;
    this.noiseBuffer = null;
    this.droneOsc = null;
    this.droneGain = null;
    this.muted = false;
    this.breathActive = false;
    this.footstepStyle = 'A';
    this.initialized = false;
  }

  setFootstepStyle(styleId) {
    if (FOOTSTEP_PRESETS.some((p) => p.id === styleId)) {
      this.footstepStyle = styleId;
    }
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx({ latencyHint: 'interactive' });

    // Configure 3D AudioListener facing UP (-Z on screen)
    const listener = this.ctx.listener;
    if (listener) {
      if (listener.positionX) {
        listener.positionX.value = 0;
        listener.positionY.value = 0;
        listener.positionZ.value = 0;
        listener.forwardX.value = 0;
        listener.forwardY.value = 0;
        listener.forwardZ.value = -1;
        listener.upX.value = 0;
        listener.upY.value = 1;
        listener.upZ.value = 0;
      } else if (listener.setPosition && listener.setOrientation) {
        listener.setPosition(0, 0, 0);
        listener.setOrientation(0, 0, -1, 0, 1, 0);
      }
    }

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.9;
    this.masterGain.connect(this.ctx.destination);

    // Master Breath-Hold Submerged Focus Filter (wide open 18kHz normally -> 480Hz while holding breath)
    this.worldFilter = this.ctx.createBiquadFilter();
    this.worldFilter.type = 'lowpass';
    this.worldFilter.frequency.value = 18000;
    this.worldFilter.Q.value = 0.7;
    this.worldFilter.connect(this.masterGain);

    // Direct zero-latency dry bus
    this.dryGain = this.ctx.createGain();
    this.dryGain.gain.value = 0.92;
    this.dryGain.connect(this.worldFilter);

    // Lightweight stereo cavern echo (zero FFT buffering latency — only for big acoustic events)
    this.delayL = this.ctx.createDelay(0.6);
    this.delayR = this.ctx.createDelay(0.6);
    this.delayL.delayTime.value = 0.135;
    this.delayR.delayTime.value = 0.185;

    const fbL = this.ctx.createGain();
    const fbR = this.ctx.createGain();
    fbL.gain.value = 0.34;
    fbR.gain.value = 0.31;

    const damp = this.ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 1350;

    this.echoSend = this.ctx.createGain();
    this.echoSend.gain.value = 0.32;

    const panL = this.ctx.createStereoPanner();
    const panR = this.ctx.createStereoPanner();
    panL.pan.value = -0.68;
    panR.pan.value = 0.68;

    this.echoSend.connect(damp);
    damp.connect(this.delayL);
    damp.connect(this.delayR);

    this.delayL.connect(fbL);
    fbL.connect(this.delayR);
    this.delayR.connect(fbR);
    fbR.connect(this.delayL);

    this.delayL.connect(panL);
    this.delayR.connect(panR);
    panL.connect(this.worldFilter);
    panR.connect(this.worldFilter);

    this.noiseBuffer = this._createNoiseBuffer(1.0);
    this._startAmbientDrone();
    this.initialized = true;
  }

  setMuted(mute) {
    this.muted = Boolean(mute);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Smoothly muffles ambient/world audio while player holds breath (C / Ctrl / NEFES).
   */
  setBreathHold(active) {
    if (!this.ctx || !this.worldFilter) return;
    if (this.breathActive === active) return;
    this.breathActive = active;
    const now = this.ctx.currentTime;
    this.worldFilter.frequency.setTargetAtTime(active ? 520 : 18000, now, active ? 0.09 : 0.14);
    if (this.droneGain) {
      this.droneGain.gain.setTargetAtTime(active ? 0.018 : 0.042, now, 0.12);
    }
  }

  _createNoiseBuffer(durationSec) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _startAmbientDrone() {
    if (!this.ctx) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.value = 45;
    osc2.type = 'triangle';
    osc2.frequency.value = 45.55; // Subtle slow dark beating

    filter.type = 'lowpass';
    filter.frequency.value = 105;

    gain.gain.value = 0.042;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.worldFilter);

    osc1.start();
    osc2.start();
    this.droneOsc = [osc1, osc2];
    this.droneGain = gain;
  }

  /**
   * Creates a 3D HRTF binaural spatial bus with optional real acoustic Wall Occlusion.
   */
  _createSpatialBus(x, y, lx, ly, maxDist = 780, sendEcho = 0.75, occluded = false) {
    const input = this.ctx.createGain();
    let chainEnd = input;

    // Wall occlusion low-pass muffling when a stone wall blocks line-of-sight!
    if (occluded) {
      const occFilter = this.ctx.createBiquadFilter();
      occFilter.type = 'lowpass';
      occFilter.frequency.value = 390;
      occFilter.Q.value = 0.85;
      chainEnd.connect(occFilter);
      chainEnd = occFilter;
    }

    if (typeof x === 'number' && typeof lx === 'number') {
      const dx = x - lx;
      const dy = y - ly;
      const d = Math.hypot(dx, dy);

      // True 3D HRTF Panner (front/back/left/right + organic head-shadow filtering)
      const panner = this.ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 1.4;
      panner.maxDistance = 14;
      panner.rolloffFactor = 1.15;

      const px = clamp(dx / 85, -12, 12);
      const pz = clamp(dy / 85, -12, 12);
      if (panner.positionX) {
        panner.positionX.value = px;
        panner.positionY.value = 0;
        panner.positionZ.value = pz;
      } else if (panner.setPosition) {
        panner.setPosition(px, 0, pz);
      }

      // Smooth extra attenuation curve so distant enemies fade naturally to silence
      const distGain = clamp(1 - d / maxDist, 0.03, 1);
      input.gain.value = distGain * (occluded ? 0.62 : 1.0);

      chainEnd.connect(panner);
      panner.connect(this.dryGain);

      if (sendEcho > 0) {
        const revSend = this.ctx.createGain();
        revSend.gain.value = sendEcho * (occluded ? 0.55 : 1.0);
        panner.connect(revSend);
        revSend.connect(this.echoSend);
      }
    } else {
      input.gain.value = occluded ? 0.65 : 1.0;
      chainEnd.connect(this.dryGain);
      if (sendEcho > 0) {
        const revSend = this.ctx.createGain();
        revSend.gain.value = sendEcho;
        chainEnd.connect(revSend);
        revSend.connect(this.echoSend);
      }
    }

    return input;
  }

  playFootstep(isWater = false, isCreep = false, parity = 0, roomInfo = null) {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

    const now = this.ctx.currentTime;
    // Dry stone footsteps stay crisp (0 long tail); Water gets subtle cavern shimmer
    const echoAmount = isWater ? 0.24 : 0;
    const bus = this._createSpatialBus(null, null, null, null, 700, echoAmount, false);

    // Subtle left/right foot stereo placement
    const footPan = this.ctx.createStereoPanner();
    footPan.pan.value = parity ? 0.14 : -0.14;
    footPan.connect(bus);

    if (isWater) {
      const peak = isCreep ? 0.13 : 0.26;

      // 1. Soft water slosh
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920 + parity * 140, now);
      bp.frequency.exponentialRampToValueAtTime(320, now + 0.18);
      bp.Q.value = 1.45;

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.014);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.20);

      src.connect(bp); bp.connect(env); env.connect(footPan);
      src.start(now); src.stop(now + 0.22);

      // 2. Soft low water displacement body
      const body = this.ctx.createOscillator();
      const bodyEnv = this.ctx.createGain();
      body.type = 'sine';
      body.frequency.setValueAtTime(135 + parity * 18, now);
      body.frequency.exponentialRampToValueAtTime(52, now + 0.075);
      bodyEnv.gain.setValueAtTime(peak * 0.42, now);
      bodyEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      body.connect(bodyEnv); bodyEnv.connect(footPan);
      body.start(now); body.stop(now + 0.095);

      // 3. Delicate water droplet micro-bloop
      const drop = this.ctx.createOscillator();
      const dropEnv = this.ctx.createGain();
      drop.type = 'sine';
      const dStart = now + 0.036;
      const f0 = 580 + Math.random() * 140;
      drop.frequency.setValueAtTime(f0, dStart);
      drop.frequency.exponentialRampToValueAtTime(f0 * 1.72, dStart + 0.055);
      dropEnv.gain.setValueAtTime(0.001, dStart);
      dropEnv.gain.linearRampToValueAtTime(peak * 0.22, dStart + 0.008);
      dropEnv.gain.exponentialRampToValueAtTime(0.001, dStart + 0.068);
      drop.connect(dropEnv); dropEnv.connect(footPan);
      drop.start(dStart); drop.stop(dStart + 0.075);
      return;
    }

    const cm = isCreep ? 0.38 : 1.0;
    const jitter = (Math.random() - 0.5) * 10;
    const id = this.footstepStyle || 'A';

    if (id === 'A') {
      // A. Radar Micro-Tick (refined studio polish: crisp 18ms sonar click + warm velvet sub)
      const click = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      click.type = 'sine';
      click.frequency.setValueAtTime((parity ? 1480 : 1320) + jitter, now);
      click.frequency.exponentialRampToValueAtTime(340, now + 0.016);
      cg.gain.setValueAtTime(0.24 * cm, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
      click.connect(cg); cg.connect(footPan);
      click.start(now); click.stop(now + 0.024);

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(parity ? 118 : 104, now);
      sub.frequency.exponentialRampToValueAtTime(52, now + 0.04);
      sg.gain.setValueAtTime(0.24 * cm, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      sub.connect(sg); sg.connect(footPan);
      sub.start(now); sub.stop(now + 0.05);
    } else if (id === 'B') {
      const drop = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      drop.type = 'sine';
      const f0 = parity ? 520 : 440;
      drop.frequency.setValueAtTime(f0 + jitter * 0.5, now);
      drop.frequency.exponentialRampToValueAtTime(f0 * 1.42, now + 0.032);
      dg.gain.setValueAtTime(0.22 * cm, now);
      dg.gain.exponentialRampToValueAtTime(0.001, now + 0.044);
      drop.connect(dg); dg.connect(footPan);
      drop.start(now); drop.stop(now + 0.05);

      const body = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      body.type = 'sine';
      body.frequency.setValueAtTime(110, now);
      body.frequency.exponentialRampToValueAtTime(54, now + 0.036);
      bg.gain.setValueAtTime(0.18 * cm, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
      body.connect(bg); bg.connect(footPan);
      body.start(now); body.stop(now + 0.048);
    } else if (id === 'C') {
      const tick = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      tick.type = 'sine';
      tick.frequency.setValueAtTime((parity ? 720 : 620) + jitter, now);
      tick.frequency.exponentialRampToValueAtTime(220, now + 0.02);
      tg.gain.setValueAtTime(0.28 * cm, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      tick.connect(tg); tg.connect(footPan);
      tick.start(now); tick.stop(now + 0.03);

      const ping = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(parity ? 960 : 860, now);
      ping.frequency.exponentialRampToValueAtTime(parity ? 760 : 680, now + 0.042);
      pg.gain.setValueAtTime(0.10 * cm, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
      ping.connect(pg); pg.connect(footPan);
      ping.start(now); ping.stop(now + 0.054);

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(102, now);
      sub.frequency.exponentialRampToValueAtTime(48, now + 0.046);
      sg.gain.setValueAtTime(0.24 * cm, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
      sub.connect(sg); sg.connect(footPan);
      sub.start(now); sub.stop(now + 0.058);
    } else if (id === 'D') {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((parity ? 3200 : 2750) + jitter * 12, now);
      bp.Q.value = 5.5;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.36 * cm, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
      n.connect(bp); bp.connect(ng); ng.connect(footPan);
      n.start(now); n.stop(now + 0.022);

      const click = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      click.type = 'triangle';
      click.frequency.setValueAtTime(parity ? 920 : 820, now);
      click.frequency.exponentialRampToValueAtTime(140, now + 0.018);
      cg.gain.setValueAtTime(0.18 * cm, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
      click.connect(cg); cg.connect(footPan);
      click.start(now); click.stop(now + 0.026);
    } else if (id === 'E') {
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const g1 = this.ctx.createGain();
      const g2 = this.ctx.createGain();
      const base = (parity ? 465 : 415) + jitter * 0.6;
      o1.type = 'sine';
      o1.frequency.setValueAtTime(base, now);
      o1.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.03);
      g1.gain.setValueAtTime(0.30 * cm, now);
      g1.gain.exponentialRampToValueAtTime(0.001, now + 0.036);

      o2.type = 'sine';
      o2.frequency.setValueAtTime(base * 2.42, now);
      g2.gain.setValueAtTime(0.10 * cm, now);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

      o1.connect(g1); g1.connect(footPan);
      o2.connect(g2); g2.connect(footPan);
      o1.start(now); o2.start(now);
      o1.stop(now + 0.042); o2.stop(now + 0.024);
    } else if (id === 'F') {
      const f1 = parity ? 392 : 349.23;
      const f2 = f1 * 1.498;
      [
        { f: f1, vol: 0.22, dur: 0.056 },
        { f: f2, vol: 0.09, dur: 0.04 },
        { f: 96, vol: 0.24, dur: 0.048 },
      ].forEach((layer) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(layer.f, now);
        if (layer.f < 120) o.frequency.exponentialRampToValueAtTime(48, now + layer.dur);
        g.gain.setValueAtTime(layer.vol * cm, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + layer.dur);
        o.connect(g); g.connect(footPan);
        o.start(now); o.stop(now + layer.dur + 0.008);
      });
    } else {
      // G. Cinematic Dark Stone (crisp tactile stone tap + subtle dry grit, 44ms total)
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((parity ? 1750 : 1480) + jitter * 6, now);
      bp.frequency.exponentialRampToValueAtTime(680, now + 0.036);
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.24 * cm, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      n.connect(bp); bp.connect(ng); ng.connect(footPan);
      n.start(now); n.stop(now + 0.044);

      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(parity ? 138 : 122, now);
      sub.frequency.exponentialRampToValueAtTime(44, now + 0.042);
      sg.gain.setValueAtTime(0.24 * cm, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.046);
      sub.connect(sg); sg.connect(footPan);
      sub.start(now); sub.stop(now + 0.052);
    }

    // Subtle single micro wall-sense reflection (finishes inside 58ms -> ZERO trail on stop, yet you hear nearby left/right walls!)
    if (!isCreep && roomInfo && roomInfo.nearestDist && roomInfo.nearestDist < 220) {
      const d = roomInfo.nearestDist;
      const refDelay = clamp(d / 4800, 0.016, 0.042);
      const refVol = clamp(1 - d / 240, 0.08, 0.42) * 0.13;
      const tRef = now + refDelay;

      const rPan = this.ctx.createStereoPanner();
      rPan.pan.value = clamp(roomInfo.nearestPan || 0, -0.85, 0.85);
      rPan.connect(this.dryGain);

      const rOsc = this.ctx.createOscillator();
      const rGain = this.ctx.createGain();
      rOsc.type = 'sine';
      rOsc.frequency.setValueAtTime(parity ? 980 : 880, tRef);
      rOsc.frequency.exponentialRampToValueAtTime(420, tRef + 0.016);
      rGain.gain.setValueAtTime(refVol, tRef);
      rGain.gain.exponentialRampToValueAtTime(0.001, tRef + 0.018);
      rOsc.connect(rGain); rGain.connect(rPan);
      rOsc.start(tRef); rOsc.stop(tRef + 0.022);
    }
  }

  /**
   * Sonar Clap / Directional Beam with TRUE geometry-measured Early Reflections off real surrounding walls!
   */
  playSonarClap(isDirectional = false, reflections = null) {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(null, null, null, null, 800, 0.72, false);

    // Sharp acoustic snap
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isDirectional ? 2100 : 1450, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.09);
    bp.Q.value = isDirectional ? 3.2 : 1.4;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(isDirectional ? 0.34 : 0.44, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    noise.connect(bp); bp.connect(env); env.connect(bus);
    noise.start(now); noise.stop(now + 0.13);

    // Eerie sonar ping resonance
    const ping = this.ctx.createOscillator();
    const pingEnv = this.ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(isDirectional ? 1180 : 740, now);
    ping.frequency.exponentialRampToValueAtTime(isDirectional ? 920 : 540, now + 0.24);

    pingEnv.gain.setValueAtTime(0.001, now);
    pingEnv.gain.linearRampToValueAtTime(isDirectional ? 0.15 : 0.11, now + 0.008);
    pingEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    ping.connect(pingEnv); pingEnv.connect(bus);
    ping.start(now); ping.stop(now + 0.28);

    // Real geometry-driven Early Reflections from actual surrounding walls!
    if (Array.isArray(reflections) && reflections.length > 0) {
      const top = reflections.slice(0, 4);
      for (const hit of top) {
        const delaySec = clamp(hit.dist / 1650, 0.026, 0.22);
        const atten = clamp(1 - hit.dist / 680, 0.12, 0.85);
        const t = now + delaySec;

        const rBus = this._createSpatialBus(hit.x, hit.y, hit.ox, hit.oy, 760, 0, false);

        const rNoise = this.ctx.createBufferSource();
        rNoise.buffer = this.noiseBuffer;
        const rBp = this.ctx.createBiquadFilter();
        rBp.type = 'bandpass';
        rBp.frequency.value = isDirectional ? 1400 : 980;
        rBp.Q.value = 2.6;

        const rEnv = this.ctx.createGain();
        rEnv.gain.setValueAtTime(0.001, t);
        rEnv.gain.linearRampToValueAtTime(0.16 * atten, t + 0.006);
        rEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

        rNoise.connect(rBp); rBp.connect(rEnv); rEnv.connect(rBus);
        rNoise.start(t); rNoise.stop(t + 0.1);

        const rTone = this.ctx.createOscillator();
        const rtEnv = this.ctx.createGain();
        rTone.type = 'sine';
        rTone.frequency.setValueAtTime(isDirectional ? 860 : 580, t);
        rTone.frequency.exponentialRampToValueAtTime(isDirectional ? 690 : 440, t + 0.12);
        rtEnv.gain.setValueAtTime(0.001, t);
        rtEnv.gain.linearRampToValueAtTime(0.055 * atten, t + 0.01);
        rtEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.14);

        rTone.connect(rtEnv); rtEnv.connect(rBus);
        rTone.start(t); rTone.stop(t + 0.15);
      }
    }
  }

  playPebbleThrow() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(null, null, null, null, 700, 0.15, false);
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.07);
    bp.Q.value = 3;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    noise.connect(bp); bp.connect(env); env.connect(bus);
    noise.start(now); noise.stop(now + 0.1);
  }

  playPebbleImpact(x, y, lx, ly, occluded = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(x, y, lx, ly, 920, 0.85, occluded);

    const hits = [
      { delay: 0, freq: 2450, vol: 0.38 },
      { delay: 0.075, freq: 2950, vol: 0.2 },
    ];
    for (const h of hits) {
      const t = now + h.delay;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(h.freq, t);
      osc.frequency.exponentialRampToValueAtTime(850, t + 0.035);

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(h.vol, t + 0.003);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.045);

      osc.connect(env); env.connect(bus);
      osc.start(t); osc.stop(t + 0.055);
    }
  }

  playHeartbeat(intensity = 0.5) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = 0.08 + intensity * 0.24;

    const pulse = (offset, freq, gainPeak) => {
      const t = now + offset;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.11);

      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(gainPeak, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

      osc.connect(env); env.connect(this.masterGain);
      osc.start(t); osc.stop(t + 0.15);
    };

    pulse(0, 62, vol);
    pulse(0.145, 50, vol * 0.72);
  }

  playBreathRelease() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.24);
    bp.Q.value = 1.6;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.085, now + 0.04);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    noise.connect(bp); bp.connect(env); env.connect(this.masterGain);
    noise.start(now); noise.stop(now + 0.28);
  }

  playBreathGasp() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(null, null, null, null, 700, 0.7, false);
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(650, now);
    bp.frequency.linearRampToValueAtTime(1400, now + 0.2);
    bp.Q.value = 1.8;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.32, now + 0.05);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    noise.connect(bp); bp.connect(env); env.connect(bus);
    noise.start(now); noise.stop(now + 0.36);
  }

  playExitBeacon(x, y, lx, ly, occluded = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(x, y, lx, ly, 1250, 0.5, occluded);

    // Whisper-soft crystalline harmonic beacon guiding player subtly in 3D space
    const freqs = [587.33, 880]; // D5 + A5 ethereal fifth
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      const t = now + idx * 0.05;
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.03, t + 0.06);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(env); env.connect(bus);
      osc.start(t); osc.stop(t + 0.7);
    });
  }

  playSwitch(x, y, lx, ly, occluded = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(x, y, lx, ly, 950, 0.95, occluded);

    const freqs = [523.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      const t = now + idx * 0.045;
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.16 / (idx + 1), t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(env); env.connect(bus);
      osc.start(t); osc.stop(t + 0.6);
    });
  }

  playDoorUnlock(x, y, lx, ly, occluded = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(x, y, lx, ly, 1200, 1.0, occluded);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);
    lp.frequency.linearRampToValueAtTime(90, now + 0.55);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.35, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    noise.connect(lp); lp.connect(env); env.connect(bus);
    noise.start(now); noise.stop(now + 0.65);
  }

  playHunterStep(x, y, lx, ly, isChasing = false, occluded = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(x, y, lx, ly, 860, 0.55, occluded);

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = isChasing ? 320 : 185;

    osc.frequency.setValueAtTime(isChasing ? 82 : 60, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 0.14);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(isChasing ? 0.36 : 0.21, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(lp); lp.connect(env); env.connect(bus);
    osc.start(now); osc.stop(now + 0.19);

    // Subtle sharp claw scrape ONLY audible when unobstructed (snaps crystal clear around corners!)
    if (!occluded) {
      const scrape = this.ctx.createBufferSource();
      scrape.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = isChasing ? 2100 : 1500;
      hp.Q.value = 2.4;
      const se = this.ctx.createGain();
      se.gain.setValueAtTime(isChasing ? 0.12 : 0.055, now);
      se.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      scrape.connect(hp); hp.connect(se); se.connect(bus);
      scrape.start(now); scrape.stop(now + 0.05);
    }
  }

  playHunterAlert(x, y, lx, ly, occluded = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(x, y, lx, ly, 1100, 1.0, occluded);

    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const env = this.ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(420, now);
    carrier.frequency.exponentialRampToValueAtTime(980, now + 0.12);
    carrier.frequency.exponentialRampToValueAtTime(290, now + 0.45);

    mod.type = 'square';
    mod.frequency.setValueAtTime(58, now);
    modGain.gain.setValueAtTime(240, now);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1200, now);
    bp.Q.value = 2.0;

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.32, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    mod.connect(modGain); modGain.connect(carrier.frequency);
    carrier.connect(bp); bp.connect(env); env.connect(bus);

    carrier.start(now); mod.start(now);
    carrier.stop(now + 0.5); mod.stop(now + 0.5);
  }

  playDeath() {
    if (!this.ctx || this.muted) return;
    this.setBreathHold(false);
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(null, null, null, null, 800, 0.75, false);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + 0.45);

    const nEnv = this.ctx.createGain();
    nEnv.gain.setValueAtTime(0.45, now);
    nEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    noise.connect(lp); lp.connect(nEnv); nEnv.connect(bus);
    noise.start(now); noise.stop(now + 0.5);

    const sub = this.ctx.createOscillator();
    const sEnv = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    sEnv.gain.setValueAtTime(0.38, now);
    sEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    sub.connect(sEnv); sEnv.connect(bus);
    sub.start(now); sub.stop(now + 0.6);
  }

  playLevelClear() {
    if (!this.ctx || this.muted) return;
    this.setBreathHold(false);
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(null, null, null, null, 800, 1.0, false);

    const notes = [293.66, 440, 554.37, 659.25];
    notes.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      const t = now + idx * 0.07;
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(0.14, t + 0.08);
      env.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      osc.connect(env); env.connect(bus);
      osc.start(t); osc.stop(t + 1.2);
    });
  }

  playMossStep() {
    // Silent Moss is true dead silence
  }

  playStalkerTwitch(x, y, lx, ly, occluded = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(x, y, lx, ly, 900, 0.7, occluded);

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650, now);
    bp.frequency.exponentialRampToValueAtTime(620, now + 0.16);
    bp.Q.value = 4.2;

    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.16);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.26, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(bp); bp.connect(env); env.connect(bus);
    osc.start(now); osc.stop(now + 0.21);
  }

  playLureBeep(x, y, lx, ly, pulseIndex = 0, occluded = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const bus = this._createSpatialBus(x, y, lx, ly, 1020, 0.85, occluded);

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    const f = 920 + pulseIndex * 110;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.78, now + 0.22);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(env); env.connect(bus);
    osc.start(now); osc.stop(now + 0.28);
  }
}
