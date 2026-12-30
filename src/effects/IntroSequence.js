import * as THREE from "three";
import { EXPERIENCE_CONFIG } from "../config/experience.js";

/**
 * 「昨日的明天」开场：一条有纵深的时空隧道。
 * - 椭圆光环 / 暗纹tube向镜头涌来（真实透视和遮挡）
 * - 三层星点 + 近景星轨有不同速度（视差）
 * - 光环的位置与旋转沿深度变化（空间扭曲）
 * - 叠加 Additive 星光与远端柔光（光晕）
 *
 * 所有可调数字在 src/config/experience.js → intro。
 * 这是一个独立的小 WebGL 画布，放在加载层里；只负责开场，不进入主场景。
 */
export class IntroSequence {
  constructor({ canvas, skipButton, flash } = {}) {
    this.config = EXPERIENCE_CONFIG.intro;
    this.canvas = canvas;
    this.skipButton = skipButton;
    this.flash = flash || document.getElementById("intro-flash");
    this.introLayer = canvas?.closest(".intro-layer") || null;
    this.roomReady = false;
    this.skipped = false;
    this.exiting = false;
    this._resolved = false;
    this._started = false;
    this._raf = 0;
    this._exitTimer = 0;
    this._t0 = 0;
    this._exitStart = 0;
    this._exitDur = this.config.exitDuration;
    this._reduced = !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    this.finished = new Promise((resolve) => { this._resolveFinished = resolve; });
    this._onSkipClick = () => this.skip();
    this._onResize = () => this._resize();
  }

  start() {
    if (this._started) return;
    this._started = true;
    if (!this.canvas) { this._finish(); return; }
    this.skipButton?.removeAttribute("hidden");
    if (this.skipButton) {
      this.skipButton.textContent = this.config.skipLabel || "跳过开场";
      this.skipButton.addEventListener("click", this._onSkipClick);
    }
    try {
      this._setup();
    } catch (error) {
      console.warn("[intro] 时空隧道无法启动，使用普通加载画面。", error);
      this.introLayer?.classList.add("is-skipped");
      this._finish();
      return;
    }
    this._t0 = performance.now();
    window.addEventListener("resize", this._onResize);
    this._raf = requestAnimationFrame((now) => this._loop(now));
  }

  /** main 在客厅第一帧渲染好之后调用。 */
  noteRoomReady() {
    this.roomReady = true;
    this._maybeExit();
  }

  skip() {
    if (this._resolved) return;
    this.skipped = true;
    this.skipButton?.setAttribute("hidden", "");
    this.introLayer?.classList.add("is-skipped");
    if (this.roomReady) this._maybeExit();
  }

  _maybeExit() {
    if (!this.roomReady || this.exiting || this._resolved) return;
    if (this.skipped) { this._beginExit(true); return; }
    const elapsed = (performance.now() - this._t0) / 1000;
    const wait = Math.max(0, (this._reduced ? Math.min(1.1, this.config.minDuration) : this.config.minDuration) - elapsed);
    if (wait > 0) {
      clearTimeout(this._exitTimer);
      this._exitTimer = setTimeout(() => this._maybeExit(), wait * 1000);
      return;
    }
    this._beginExit(false);
  }

  _beginExit(fast = false) {
    if (this.exiting || this._resolved) return;
    this.exiting = true;
    this._exitStart = performance.now();
    this._exitDur = fast || this._reduced ? (this.config.fastExitDuration || 0.3) : this.config.exitDuration;
    this.skipButton?.setAttribute("hidden", "");
    clearTimeout(this._exitTimer);
    this._exitTimer = setTimeout(() => this._finish(), this._exitDur * 1000 + 30);
  }

  _finish() {
    if (this._resolved) return;
    this._resolved = true;
    clearTimeout(this._exitTimer);
    cancelAnimationFrame(this._raf);
    if (this.flash) this.flash.style.opacity = "0";
    this.skipButton?.removeEventListener("click", this._onSkipClick);
    window.removeEventListener("resize", this._onResize);
    try { this.renderer?.dispose(); this.renderer?.forceContextLoss?.(); } catch { /* already gone */ }
    this.renderer = null;
    this._resolveFinished();
  }

  _resize() {
    if (!this.renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _glowTexture(center = "rgba(255,241,214,1)", mid = "rgba(236,203,148,.42)", edge = "rgba(190,150,96,0)") {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, center); g.addColorStop(0.22, center); g.addColorStop(0.5, mid); g.addColorStop(1, edge);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  }

  _setup() {
    const cfg = this.config;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio || 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.28;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040609);
    this.camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.05, 420);
    this.camera.position.set(0, 0, 0.2);

    const glows = [
      this._glowTexture("rgba(255,244,220,1)", "rgba(238,197,135,.36)", "rgba(130,90,52,0)"),
      this._glowTexture("rgba(208,228,255,1)", "rgba(117,150,192,.26)", "rgba(26,48,80,0)"),
      this._glowTexture("rgba(255,216,173,1)", "rgba(168,107,73,.26)", "rgba(78,38,24,0)"),
    ];
    this._textures = glows;
    this._starTex = this._glowTexture("rgba(255,255,255,1)", "rgba(255,255,255,.55)", "rgba(255,255,255,0)");
    this._textures.push(this._starTex);
    this._random = mulberry32(20000101);

    const L = cfg.length;
    const palette = (cfg.palette || ["#f1d2a0", "#c8a77a", "#829dae", "#9785b4", "#d79a6a"]).map((c) => new THREE.Color(c));

    // dark tunnel skin: a soft blue-umber tube gives body to the rings
    const tunnelGeo = new THREE.CylinderGeometry(3.15, 2.3, L, 48, 24, true);
    const tunnelMat = new THREE.MeshBasicMaterial({ color: 0x1b2636, transparent: true, opacity: 0.56, side: THREE.BackSide, depthWrite: false, fog: false });
    const tunnel = new THREE.Mesh(tunnelGeo, tunnelMat);
    tunnel.rotation.x = Math.PI / 2;
    tunnel.position.z = -L / 2 + 2;
    tunnel.renderOrder = -1;
    this.scene.add(tunnel);
    this._tunnel = tunnel;

    // tunnel rings: alternating thin / bold torus geometry, additive soft glow
    const ringGeos = [new THREE.TorusGeometry(1, 0.014, 6, 72), new THREE.TorusGeometry(1, 0.032, 6, 64)];
    this._ringGeos = ringGeos;
    this._ringMats = [];
    this._rings = [];
    for (let i = 0; i < cfg.ringCount; i++) {
      const big = i % 7 === 0;
      const col = palette[(i * 3 + Math.floor(this._random() * 2)) % palette.length];
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: big ? 0.55 : 0.17 + this._random() * 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const mesh = new THREE.Mesh(ringGeos[big ? 1 : 0], mat);
      const baseZ = 3 - i * (L / cfg.ringCount) - this._random() * 1.4;
      mesh.position.set(0, 0, baseZ);
      mesh.scale.set(1.9 + this._random() * 1.05, 1.35 + this._random() * 0.62, 1);
      mesh.userData = {
        rot: this._random() * Math.PI * 2,
        spin: (this._random() - 0.5) * 0.9,
        phase: this._random() * Math.PI * 2,
        speed: 0.8 + this._random() * 0.42,
        sx: mesh.scale.x, sy: mesh.scale.y,
        sx2: mesh.scale.x + 0.05 + this._random() * 0.05,
      };
      this._ringMats.push(mat);
      this._rings.push(mesh);
      this.scene.add(mesh);
    }

    // stars: three depth layers, each with different point size & speed = parallax
    this._starSets = [];
    const layers = [
      { n: Math.round(cfg.starCount * 0.46), size: 0.145, speed: 0.62, spread: 9.5 },
      { n: Math.round(cfg.starCount * 0.34), size: 0.095, speed: 1.0, spread: 7.0 },
      { n: Math.max(20, cfg.starCount - Math.round(cfg.starCount * 0.80)), size: 0.07, speed: 1.6, spread: 5.8 },
    ];
    for (const layer of layers) {
      const pos = new Float32Array(layer.n * 3);
      const colors = new Float32Array(layer.n * 3);
      const speeds = new Float32Array(layer.n);
      for (let i = 0; i < layer.n; i++) {
        const a = this._random() * Math.PI * 2;
        const r = 1.35 + Math.pow(this._random(), 0.62) * layer.spread;
        pos[i * 3] = Math.cos(a) * r;
        pos[i * 3 + 1] = Math.sin(a) * r * 0.72;
        pos[i * 3 + 2] = 2 - this._random() * L;
        speeds[i] = layer.speed * (0.72 + this._random() * 0.58);
        const col = palette[(i * 7 + Math.floor(this._random() * 2)) % palette.length];
        colors[i * 3] = col.r; colors[i * 3 + 1] = col.g; colors[i * 3 + 2] = col.b;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.PointsMaterial({ size: layer.size, map: this._starTex, vertexColors: true, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false });
      const points = new THREE.Points(geo, mat);
      this.scene.add(points);
      this._starSets.push({ points, speed: speeds, spread: layer.spread, layer });
    }

    // speed streaks close to camera
    this._streakCount = cfg.streakCount || 120;
    const sPos = new Float32Array(this._streakCount * 6);
    const sColors = new Float32Array(this._streakCount * 6);
    this._streaks = [];
    for (let i = 0; i < this._streakCount; i++) {
      const a = this._random() * Math.PI * 2;
      const r = 1.2 + this._random() * 4.2;
      const col = palette[(i * 2 + 1) % palette.length];
      this._streaks.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.7, z: 1 - this._random() * L, len: 0.4 + this._random() * 2.3, speed: 1.2 + this._random() * 0.7 });
      sColors.set([col.r, col.g, col.b, col.r, col.g, col.b], i * 6);
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
    sGeo.setAttribute("color", new THREE.BufferAttribute(sColors, 3));
    this._streakGeo = sGeo;
    const sMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this._streakLines = new THREE.LineSegments(sGeo, sMat);
    this.scene.add(this._streakLines);

    // soft ambient light blooms at the end of the tunnel
    this._glowSprites = [];
    const glowDefs = [
      { z: -76, x: 0, y: 0.4, scale: 46, color: 0xffd39c, opacity: 0.2 },
      { z: -112, x: -6, y: -3, scale: 34, color: 0x6f7fa8, opacity: 0.15 },
      { z: -36, x: 4.5, y: 2.2, scale: 16, color: 0xffbe82, opacity: 0.22 },
      { z: -82, x: -14, y: 7, scale: 19, color: 0xce9f7e, opacity: 0.16 },
    ];
    glowDefs.forEach((def, i) => {
      const mat = new THREE.SpriteMaterial({ map: glows[i % 2], color: def.color, transparent: true, opacity: Math.min(1, def.opacity * (cfg.glow || 1)), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(def.x, def.y, def.z);
      sprite.scale.setScalar(def.scale);
      sprite.userData = { baseOpacity: Math.min(1, def.opacity * (cfg.glow || 1)), phase: i * 1.7 };
      this._glowSprites.push(sprite);
      this.scene.add(sprite);
    });
    this._clock = new THREE.Clock();
  }

  _loop(now) {
    if (this._resolved) return;
    const cfg = this.config;
    const dt = Math.min(this._clock.getDelta(), 0.05);
    const elapsed = (now - this._t0) / 1000;
    let speedMul = this._reduced ? 0.34 : 1;
    if (this.exiting) {
      const p = Math.max(0, Math.min(1, (now - this._exitStart) / (this._exitDur * 1000)));
      speedMul = 1 + p * p * (this._reduced ? 2.2 : 8.5);
      if (this.flash) this.flash.style.opacity = String(Math.pow(p, 1.45) * 0.9);
    }
    const dtSpeed = dt * cfg.speed * speedMul;
    const L = cfg.length;

    for (const ring of this._rings) {
      const u = ring.userData;
      ring.position.z += dtSpeed * u.speed;
      if (ring.position.z > 3.8) ring.position.z -= L;
      const depth = Math.max(0, 3 - ring.position.z);
      const q = Math.min(1, depth / 48);
      const bend = cfg.curve;
      ring.position.x = Math.sin(depth * 0.047 + elapsed * 0.36 + u.phase * 0.31) * bend * (0.38 + q * 0.72);
      ring.position.y = Math.cos(depth * 0.036 + elapsed * 0.23 + u.phase) * bend * 0.66 * (0.3 + q * 0.62);
      ring.rotation.z = u.rot + elapsed * cfg.twist * u.spin + depth * 0.008;
      const swell = 1 + Math.sin(elapsed * 0.55 + u.phase) * 0.045;
      ring.scale.set(u.sx2 * swell, u.sy * swell, 1);
    }
    this._tunnel.rotation.z = elapsed * 0.018;

    for (const set of this._starSets) {
      const arr = set.points.geometry.attributes.position.array;
      for (let i = 0; i < set.speed.length; i++) {
        arr[i * 3 + 2] += dtSpeed * set.speed[i];
        if (arr[i * 3 + 2] > 3.8) {
          arr[i * 3 + 2] -= L;
          const a = this._random() * Math.PI * 2;
          const r = 1.35 + Math.pow(this._random(), 0.62) * set.layer.spread;
          arr[i * 3] = Math.cos(a) * r; arr[i * 3 + 1] = Math.sin(a) * r * 0.72;
        }
      }
      set.points.geometry.attributes.position.needsUpdate = true;
      set.points.rotation.z = Math.sin(elapsed * 0.09 + set.layer.speed) * 0.045;
    }

    const sarr = this._streakGeo.attributes.position.array;
    for (let i = 0; i < this._streaks.length; i++) {
      const s = this._streaks[i];
      s.z += dtSpeed * s.speed;
      if (s.z > 3.5) { s.z -= L; s.x *= -(0.78 + this._random() * 0.32); s.y *= -(0.78 + this._random() * 0.32); }
      const len = Math.min(5.5, s.len * (0.55 + speedMul * 0.5));
      sarr[i * 6] = s.x; sarr[i * 6 + 1] = s.y; sarr[i * 6 + 2] = s.z;
      sarr[i * 6 + 3] = s.x; sarr[i * 6 + 4] = s.y; sarr[i * 6 + 5] = s.z - len;
    }
    this._streakGeo.attributes.position.needsUpdate = true;

    for (const sp of this._glowSprites) {
      sp.material.opacity = sp.userData.baseOpacity * (0.82 + 0.18 * Math.sin(elapsed * 0.42 + sp.userData.phase));
    }
    // gentle camera sway + breathing; exit pushes forward
    this.camera.position.x = Math.sin(elapsed * 0.19) * 0.3;
    this.camera.position.y = Math.cos(elapsed * 0.15) * 0.13;
    this.camera.rotation.z = Math.sin(elapsed * 0.14) * 0.035 + (this.exiting ? (now - this._exitStart) / 1000 * 0.018 : 0);
    this.camera.fov = 68 + Math.sin(elapsed * 0.23) * 1.3;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    this._raf = requestAnimationFrame((t) => this._loop(t));
  }
}

function mulberry32(seed) {
  return function random() {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
