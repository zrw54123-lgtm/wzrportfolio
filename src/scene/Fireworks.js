import * as THREE from "three";
import { makeGlowTexture } from "./textures.js";

const PALETTES = [
  ["#ffd68d", "#ffe8ba", "#f3b064", "#fff3d5"],
  ["#ffb77a", "#ff8e66", "#ffd29b", "#ffe2be"],
  ["#b8d5ff", "#dfeaff", "#ffe3a4", "#90b7ef"],
  ["#fff0c2", "#ffcf85", "#e2b087", "#ffb573"],
];

function randomRange(rng, a, b) {
  return a + (b - a) * rng();
}

export class Fireworks {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = "FIREWORKS";
    this.root.position.z = 0;
    this.glowTex = makeGlowTexture(96, 0.26);
    this.shells = [];
    this.rockets = [];
    this.nextLaunch = 1.5;
    this.active = true;
    this.finaleUntil = 0;
    this.finaleStep = 0;
    this.time = 0;
    this.rng = Math.random;
    this.maxShells = options.maxShells ?? 5;
    this.onBurst = options.onBurst || null;
    this.scene.add(this.root);
  }

  _pickBurst() {
    const rng = this.rng;
    return {
      // favour the right half of the window, where the monitor doesn't block the sky
      x: randomRange(rng, 0.85, 3.1),
      y: randomRange(rng, 4.05, 4.75),
      z: randomRange(rng, -40, -50),
    };
  }

  launch(target = null) {
    if (this.shells.length + this.rockets.length >= this.maxShells) return false;
    const rng = this.rng;
    const burstAt = target || this._pickBurst();
    const start = new THREE.Vector3(burstAt.x + randomRange(rng, -1.3, 1.3), randomRange(rng, 1.4, 2.7), burstAt.z + randomRange(rng, 0.5, 2.0));
    const material = new THREE.SpriteMaterial({
      map: this.glowTex, color: "#ffdc9c", transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.copy(start);
    sprite.scale.setScalar(0.55);
    this.root.add(sprite);
    const palette = PALETTES[Math.floor(rng() * PALETTES.length)];
    this.rockets.push({
      sprite, start, end: new THREE.Vector3(burstAt.x, burstAt.y, burstAt.z),
      t: 0, duration: randomRange(rng, 0.8, 1.25), palette, size: randomRange(rng, 1.08, 1.46),
    });
    return true;
  }

  burstAt(position, palette = PALETTES[0], scale = 1) {
    const rng = this.rng;
    const count = 128 + Math.floor(rng() * 45);
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const baseColors = palette.map((c) => new THREE.Color(c));
    const maxSpeed = 3.15 * scale;

    for (let i = 0; i < count; i++) {
      // Fibonacci sphere with a bit of noise gives an even, round burst
      const y = 1 - (i / (count - 1)) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = i * 2.399963229728653 + rng() * 0.16;
      const speed = maxSpeed * (0.55 + rng() * 0.55) * (i < count * 0.16 ? 1.22 : 1);
      const dx = Math.cos(theta) * rad;
      const dz = Math.sin(theta) * rad;
      velocities[i * 3] = dx * speed;
      velocities[i * 3 + 1] = y * speed * 0.9 + 0.35;
      velocities[i * 3 + 2] = dz * speed * 0.9;
      positions[i * 3] = (rng() - 0.5) * 0.14;
      positions[i * 3 + 1] = (rng() - 0.5) * 0.14;
      positions[i * 3 + 2] = (rng() - 0.5) * 0.14;
      const c = baseColors[i % baseColors.length].clone();
      c.multiplyScalar(0.82 + rng() * 0.3);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      map: this.glowTex, size: 0.26 * scale, sizeAttenuation: true,
      vertexColors: true, transparent: true, opacity: 1, depthWrite: false,
      blending: THREE.AdditiveBlending, alphaTest: 0.01, fog: false,
    });
    const points = new THREE.Points(geometry, material);
    points.position.copy(position);
    points.frustumCulled = false;
    this.root.add(points);

    // brief illumination for rooftops and the room side of the window
    const flash = new THREE.PointLight(new THREE.Color(palette[0]), 1600, 95, 2);
    flash.position.set(position.x, position.y + 0.5, position.z + 1.5);
    this.root.add(flash);

    // a short, bright core flash in the first frames of the burst
    const coreMat = new THREE.SpriteMaterial({
      map: this.glowTex, color: palette[0], transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const core = new THREE.Sprite(coreMat);
    core.position.copy(position);
    core.scale.setScalar(2.1 * scale);
    core.userData.baseScale = 2.1 * scale;
    this.root.add(core);

    const shell = {
      points, material, geometry, velocities,
      position: position.clone(), age: 0, life: 2.25 + rng() * 0.9, flash, baseSize: 0.26 * scale,
      flashIntensity: 1600, gravity: 1.75, drag: 1.42, seed: rng() * 10, core,
    };
    this.shells.push(shell);
    // small inner bloom for depth
    if (rng() > 0.4 && scale < 1.18) this._sparkle(position, palette, rng, scale);
    if (this.onBurst) this.onBurst(position, palette, scale);
    return shell;
  }

  _sparkle(position, palette, rng, scale) {
    const n = 44;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const e = (rng() - 0.5) * 1.15;
      const r = 0.25 + rng() * 0.5 * scale;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = e * r;
      pos[i * 3 + 2] = Math.sin(a) * r;
      const c = new THREE.Color(palette[1 + (i % 2)]);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      map: this.glowTex, size: 0.12 * scale, sizeAttenuation: true, vertexColors: true,
      transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const pts = new THREE.Points(geometry, mat);
    pts.position.copy(position);
    this.root.add(pts);
    this.shells.push({
      points: pts, material: mat, geometry, velocities: new Float32Array(n * 3).fill(0),
      position: position.clone(), age: -0.28, life: 0.8 + rng() * 0.25, flash: null, flashIntensity: 0, baseSize: 0.12 * scale,
      gravity: 0, drag: 0, inner: true,
    });
  }

  triggerFinale(duration = 7.5) {
    this.finaleUntil = this.time + duration;
    this.finaleStep = 0;
  }

  update(t, dt) {
    this.time += dt;
    const safeDt = Math.min(dt, 0.06);
    // launch schedule
    if (this.active && this.time > this.nextLaunch) {
      this.launch();
      this.nextLaunch = this.time + randomRange(this.rng, 3.6, 6.4);
    }
    if (this.time < this.finaleUntil && this.time > this.nextLaunch) {
      this.finaleStep += 1;
      // rapid gold / red finale shells staggered around the main show
      this.launch({
        x: randomRange(this.rng, 0.7, 3.2),
        y: randomRange(this.rng, 4.05, 4.85),
        z: randomRange(this.rng, -40, -51),
      });
      this.launch({
        x: randomRange(this.rng, 0.7, 3.2),
        y: randomRange(this.rng, 4.05, 4.75),
        z: randomRange(this.rng, -42, -53),
      });
      this.nextLaunch = this.time + 0.75 + this.rng() * 0.45;
    }

    // rockets climb, then burst
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.t += safeDt;
      const u = Math.min(1, r.t / r.duration);
      const ease = 1 - Math.pow(1 - u, 2.2);
      r.sprite.position.lerpVectors(r.start, r.end, ease);
      r.sprite.material.opacity = 0.75 + Math.sin(t * 30 + i) * 0.16;
      const trail = 0.45 + u * 0.25;
      r.sprite.scale.setScalar(trail);
      if (u >= 1) {
        this.root.remove(r.sprite);
        r.sprite.material.dispose();
        this.burstAt(r.end, r.palette, r.size);
        this.rockets.splice(i, 1);
      }
    }

    // particles
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.age += safeDt;
      if (s.age < 0) {
        s.material.opacity = 0;
        continue;
      }
      const pos = s.geometry.attributes.position;
      const vel = s.velocities;
      const dragFactor = Math.exp(-s.drag * safeDt);
      for (let p = 0; p < pos.count; p++) {
        const ix = p * 3;
        vel[ix] *= dragFactor;
        vel[ix + 1] *= dragFactor;
        vel[ix + 2] *= dragFactor;
        vel[ix + 1] -= s.gravity * safeDt;
        pos.setXYZ(p, pos.getX(p) + vel[ix] * safeDt, pos.getY(p) + vel[ix + 1] * safeDt, pos.getZ(p) + vel[ix + 2] * safeDt);
      }
      pos.needsUpdate = true;
      const life = s.age / s.life;
      const fade = Math.max(0, 1 - life);
      // tiny sparkling twinkle in the last half of the burst
      const twinkle = life > 0.55 ? 0.72 + 0.28 * Math.sin(s.age * 25 + s.seed * 3 + i) : 1;
      s.material.opacity = Math.pow(fade, 1.25) * twinkle;
      s.material.size = (s.baseSize || 0.2) * (1 - life * 0.45);
      if (s.flash) {
        const fl = Math.max(0, 1 - s.age / 0.95);
        s.flash.intensity = s.flashIntensity * Math.pow(fl, 1.8);
        if (fl <= 0) s.flash.intensity = 0;
      }
      if (s.core) {
        const f = Math.max(0, 1 - s.age / 0.42);
        s.core.material.opacity = f * 0.8;
        s.core.scale.setScalar((s.core.userData.baseScale || 2.1) * (0.7 + s.age * 1.35));
        if (f <= 0) {
          this.root.remove(s.core);
          s.core.material.dispose();
          s.core = null;
        }
      }
      if (s.age > s.life) {
        this.root.remove(s.points);
        s.geometry.dispose();
        s.material.dispose();
        if (s.flash) {
          this.root.remove(s.flash);
          s.flash.dispose();
        }
        if (s.core) {
          this.root.remove(s.core);
          s.core.material.dispose();
        }
        this.shells.splice(i, 1);
      }
    }
  }

  /** deterministic helper used by tests / preview capture */
  burstNow(opts = {}) {
    return this.burstAt(new THREE.Vector3(opts.x ?? 2.0, opts.y ?? 4.4, opts.z ?? -47), opts.palette ?? PALETTES[0], opts.scale ?? 1.2);
  }
}
