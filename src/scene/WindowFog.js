import * as THREE from "three";
import { mulberry32 } from "./textures.js";

/**
 * Condensation as a material on the actual glass mesh:
 * the canvas is the glass fog's alpha map. A 3D raycast gives us a UV on the glass,
 * so wiping works from any camera angle and nothing is screen-space projected.
 */
export class WindowFog {
  constructor(fogMesh, { width, height, refog = true, resolution = 1024, onState } = {}) {
    this.mesh = fogMesh;
    this.mesh.material.depthWrite = false;
    this.mesh.material.side = THREE.DoubleSide;
    this.W = resolution;
    this.H = Math.round(resolution * (height / width));
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.ctx = this.canvas.getContext("2d");
    this.rng = mulberry32(1999);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.wrapS = this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.needsUpdate = true;
    this.mesh.material.map = this.texture;
    this.mesh.material.needsUpdate = true;

    this.active = false;
    this.mistProgress = 0;
    this.refogEnabled = refog;
    this.refogTimer = 0;
    this.dragging = false;
    this.radius = 0.052 * this.W;
    this.onState = onState || (() => {});
    this._fillFog();
  }

  _rgba(a, tint = [213, 223, 229]) {
    return `rgba(${tint[0]},${tint[1]},${tint[2]},${a})`;
  }

  _fillFog(alpha = 1) {
    const ctx = this.ctx;
    const { W, H } = this;
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, W, H);
    // dense base of breath-fog; alpha 0.62 means the city is still a rumour behind it
    ctx.fillStyle = this._rgba(0.52 * alpha, [207, 219, 226]);
    ctx.fillRect(0, 0, W, H);
    // uneven condensation: big soft islands, thicker at the lower edge
    const rng = mulberry32(Math.floor(this.rng() * 100000));
    for (let i = 0; i < 46; i++) {
      const x = rng() * W;
      const y = H * (0.25 + rng() * 0.75);
      const r = 90 + rng() * 260;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, this._rgba((0.08 + rng() * 0.12) * alpha, [232, 239, 241]));
      g.addColorStop(0.55, this._rgba((0.03 + rng() * 0.05) * alpha, [226, 236, 240]));
      g.addColorStop(1, this._rgba(0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // tiny droplet beads
    for (let i = 0; i < 240; i++) {
      const x = rng() * W;
      const y = rng() * H;
      const r = 1.2 + rng() * 3.2;
      ctx.fillStyle = this._rgba((0.08 + rng() * 0.16) * alpha, [240, 245, 244]);
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.8, r * 1.5, 0, 0, 7);
      ctx.fill();
      ctx.strokeStyle = this._rgba(0.1 * alpha, [96, 114, 124]);
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.arc(x - r * 0.2, y, r * 0.9, Math.PI * 0.9, Math.PI * 1.7);
      ctx.stroke();
    }
    // wispy breath trails
    for (let i = 0; i < 30; i++) {
      const x = rng() * W;
      const y = rng() * H;
      ctx.strokeStyle = this._rgba((0.03 + rng() * 0.05) * alpha, [241, 242, 234]);
      ctx.lineWidth = 10 + rng() * 26;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + (rng() - 0.5) * 180, y - 60 * rng(), x + (rng() - 0.5) * 240, y + 100 * rng(), x + (rng() - 0.5) * 260, y + 140 * rng());
      ctx.stroke();
    }
    ctx.restore();
    this.texture.needsUpdate = true;
  }

  enter() {
    this.active = true;
    this.mistProgress = 0;
    this.refogTimer = 0;
    this.dragging = false;
    this.mesh.visible = true;
    this.mesh.material.opacity = 0;
    this._fillFog();
    this.onState();
  }

  exit() {
    this.active = false;
    this.dragging = false;
    this.mesh.visible = false;
    this.mesh.material.opacity = 0;
    this.onState();
  }

  refogNow() {
    this._fillFog();
    this.mistProgress = 1;
    this.mesh.material.opacity = 1;
    this.refogTimer = 0;
    this.onState();
  }

  setRefog(enabled) {
    this.refogEnabled = !!enabled;
    this.onState();
  }

  update(dt) {
    if (!this.active) return;
    if (this.mistProgress < 1) {
      this.mistProgress = Math.min(1, this.mistProgress + dt / 2.6);
      this.mesh.material.opacity = this.mistProgress;
    }
    if (this.mistProgress > 0.9 && this.refogEnabled && !this.dragging) {
      this.refogTimer += dt;
      if (this.refogTimer > 1.35) {
        this.refogTimer = 0;
        this._slowRefog();
      }
    }
  }

  _slowRefog() {
    const ctx = this.ctx;
    const { W, H } = this;
    ctx.save();
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < 18; i++) {
      const x = this.rng() * W;
      const y = this.rng() * H;
      const r = 70 + this.rng() * 180;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, this._rgba(0.038, [224, 233, 236]));
      g.addColorStop(0.5, this._rgba(0.02, [219, 229, 234]));
      g.addColorStop(1, this._rgba(0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // fill very lightly so cleared spots return in about half a minute
    ctx.fillStyle = this._rgba(0.012, [211, 223, 230]);
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    this.texture.needsUpdate = true;
  }

  /** uv is the standard PlaneGeometry UV from THREE.Raycaster (v=0 bottom). */
  wipeFromUV(u, v, radius = this.radius) {
    if (!this.active || this.mistProgress < 0.22) return false;
    u = Math.min(1, Math.max(0, u));
    v = Math.min(1, Math.max(0, v));
    this._erase(u * this.W, (1 - v) * this.H, radius);
    this.texture.needsUpdate = true;
    return true;
  }

  wipeLine(a, b, radius = this.radius) {
    if (!a || !b) return;
    const ax = a.x * this.W;
    const ay = (1 - a.y) * this.H;
    const bx = b.x * this.W;
    const by = (1 - b.y) * this.H;
    const dist = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(dist / (radius * 0.5)));
    const now = performance.now();
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this._erase(ax + (bx - ax) * t, ay + (by - ay) * t, radius);
    }
    this.texture.needsUpdate = true;
  }

  _erase(x, y, radius) {
    const ctx = this.ctx;
    const { W, H } = this;
    // hand-wiped shape: a slightly irregular ellipse with a soft feathered rim
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 5; i++) {
      const ox = (this.rng() - 0.5) * radius * 0.36;
      const oy = (this.rng() - 0.5) * radius * 0.36;
      const r = radius * (0.74 + this.rng() * 0.32);
      const g = ctx.createRadialGradient(x + ox, y + oy, r * 0.25, x + ox, y + oy, r);
      g.addColorStop(0, "rgba(0,0,0,.95)");
      g.addColorStop(0.6, "rgba(0,0,0,.72)");
      g.addColorStop(0.86, "rgba(0,0,0,.22)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy, r * 1.05, r * 0.9, this.rng() * 2, 0, 7);
      ctx.fill();
    }
    // a couple of clear streaks
    if (Math.abs(x - W / 2) < W) {
      ctx.strokeStyle = "rgba(0,0,0,.28)";
      ctx.lineWidth = radius * 0.25;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - radius * 0.45, y + radius * 0.2);
      ctx.lineTo(x + radius * 0.4, y - radius * 0.22);
      ctx.stroke();
    }
    ctx.restore();
  }
}
