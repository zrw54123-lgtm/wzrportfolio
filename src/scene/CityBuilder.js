import * as THREE from "three";
import {
  mulberry32, paintCanvas, canvasTexture, makeFacadeTexture, makeGlowTexture, makeSnowTexture,
  makeStreetGlowTexture,
} from "./textures.js";

const STREET_Y = -7;

const BUILDINGS = [
  { x: -6.6, z: -12.5, w: 8.8, d: 7.6, h: 10.6, cols: 6, tint: "#747b77", balcony: true, water: false },
  { x: 6.7, z: -14.2, w: 9.2, d: 8.5, h: 11.2, cols: 6, tint: "#7e7b6d", balcony: true, water: true },
  { x: -5.7, z: -24.5, w: 8.0, d: 8.0, h: 11.7, cols: 5, tint: "#6a7273", balcony: true, water: false },
  { x: 5.5, z: -26.5, w: 8.0, d: 8.5, h: 10.0, cols: 5, tint: "#7d786c", balcony: false, water: true },
  { x: -11.8, z: -25.0, w: 8.0, d: 8.0, h: 13.0, cols: 5, tint: "#616d70", balcony: false, water: false },
  { x: 11.3, z: -29.0, w: 8.0, d: 8.0, h: 12.0, cols: 5, tint: "#73756d", balcony: false, water: false },
  { x: -6.4, z: -36.5, w: 6.6, d: 8.0, h: 11.5, cols: 4, tint: "#6d7573", balcony: true, water: true },
  { x: 6.2, z: -38.5, w: 7.0, d: 8.0, h: 12.0, cols: 4, tint: "#7a786f", balcony: false, water: false },
  { x: -12.2, z: -41.0, w: 8.5, d: 8.0, h: 13.0, cols: 5, tint: "#637074", balcony: false, water: false },
  { x: 12.5, z: -43.0, w: 9.0, d: 9.0, h: 14.0, cols: 6, tint: "#71736c", balcony: false, water: true },
  { x: -6.7, z: -51.0, w: 7.2, d: 8.0, h: 11.6, cols: 4, tint: "#687174", balcony: false, water: false },
  { x: 6.0, z: -53.0, w: 7.2, d: 9.0, h: 12.2, cols: 4, tint: "#7a776f", balcony: false, water: false },
  { x: -9.8, z: -56.0, w: 8.0, d: 8.0, h: 15.0, cols: 5, tint: "#5e6d70", balcony: false, water: false },
  { x: 10.2, z: -58.0, w: 8.5, d: 9.0, h: 15.5, cols: 5, tint: "#71756f", balcony: false, water: true },
  { x: -16.5, z: -66.0, w: 9.0, d: 9.0, h: 16.0, cols: 4, tint: "#56676c", balcony: false, water: false },
  { x: 16.0, z: -67.0, w: 9.0, d: 9.0, h: 17.0, cols: 4, tint: "#5c6c70", balcony: false, water: false },
];

const LAMPS = [
  { x: -1.95, z: -10.5, side: 1 },
  { x: 1.9, z: -17.2, side: -1 },
  { x: -1.85, z: -25.8, side: 1 },
  { x: 1.75, z: -35.0, side: -1 },
  { x: -1.65, z: -46.0, side: 1 },
  { x: 1.55, z: -57.0, side: -1 },
];

const SIGNS = [
  { x: 3.65, z: -14.2 + 4.3, y: STREET_Y + 4.1, text: "录 像 厅", bg: "#7b2b25", fg: "#e9c27c", w: 2.2, h: 0.66 },
  { x: -4.2, z: -24.5 + 4.05, y: STREET_Y + 4.5, text: "新 华 书 店", bg: "#243f48", fg: "#e5d4b2", w: 2.5, h: 0.64 },
  { x: 3.5, z: -26.5 + 4.3, y: STREET_Y + 4.0, text: "小 卖 部", bg: "#c8a058", fg: "#5e3326", w: 1.9, h: 0.6 },
  { x: -3.7, z: -36.5 + 4.05, y: STREET_Y + 4.4, text: "理 发", bg: "#7f332b", fg: "#ecd4a7", w: 1.3, h: 0.62 },
  { x: 3.4, z: -39 + 4.05, y: STREET_Y + 4.8, text: "千 禧 商 店", bg: "#314a50", fg: "#f0cf92", w: 2.4, h: 0.64 },
];

function makeSkyTexture(cityColor) {
  const rng = mulberry32(2000);
  return canvasTexture(
    paintCanvas(1024, 512, (ctx, w, h) => {
      const base = new THREE.Color(cityColor || "#1b2732");
      const top = base.clone().multiplyScalar(0.82).getStyle();
      const mid = base.clone().multiplyScalar(1.18).getStyle();
      const bottom = base.clone().lerp(new THREE.Color("#736558"), 0.46).getStyle();
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, top);
      g.addColorStop(0.55, mid);
      g.addColorStop(0.86, bottom);
      g.addColorStop(1, "#4a4741");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // a pale breath of city haze near the horizon
      const haze = ctx.createRadialGradient(w * 0.55, h * 0.72, 20, w * 0.55, h * 0.72, w * 0.55);
      haze.addColorStop(0, "rgba(133,112,91,.24)");
      haze.addColorStop(0.55, "rgba(82,88,99,.1)");
      haze.addColorStop(1, "rgba(60,75,90,0)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, w, h);
      // clouds of snow haze
      for (let i = 0; i < 28; i++) {
        const x = rng() * w;
        const y = rng() * h * 0.75;
        const rx = 80 + rng() * 190;
        const ry = 15 + rng() * 45;
        const cg = ctx.createRadialGradient(x, y, 0, x, y, rx);
        cg.addColorStop(0, `rgba(103,118,132,${0.035 + rng() * 0.06})`);
        cg.addColorStop(1, "rgba(70,80,92,0)");
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, 7);
        ctx.fill();
        ctx.restore();
      }
      // a few muted stars behind the haze
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = `rgba(223,218,197,${0.12 + rng() * 0.3})`;
        ctx.beginPath();
        ctx.arc(rng() * w, rng() * h * 0.55, rng() * 1.2 + 0.3, 0, 7);
        ctx.fill();
      }
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 2 }
  );
}

function makeSignTexture(text, bg, fg) {
  return canvasTexture(
    paintCanvas(512, 128, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(240,215,168,.35)";
      ctx.lineWidth = 5;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = fg;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = 'bold 68px "KaiTi", "FangSong", serif';
      ctx.fillText(text, w / 2, h / 2 + 3);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

function makeAsphaltTexture() {
  const rng = mulberry32(18);
  return canvasTexture(
    paintCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#242a2c";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rng() > 0.5 ? "rgba(199,184,152,.055)" : "rgba(0,0,0,.14)";
        ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 4, 1 + rng() * 3);
      }
    }),
    { repeat: [5, 8] }
  );
}

export class CityBuilder {
  constructor(scene, palette = {}) {
    this.scene = scene;
    this.palette = palette;
    this.root = new THREE.Group();
    this.root.name = "CITY_OUTSIDE";
    this.snow = null;
    this.snowSpeed = new Float32Array(0);
    this.updateables = [];
    this.roofClutter = [];
    this.skyColor = palette.city || "#1b2732";
  }

  build() {
    this.scene.add(this.root);
    this._sky();
    this._street();
    this._buildings();
    this._distantSkyline();
    this._wires();
    this._streetLights();
    this._signs();
    this._snow();
    return {
      root: this.root,
      update: (t, dt) => this.update(t, dt),
      streetY: STREET_Y,
      lampPositions: LAMPS,
      bounds: { minX: -35, maxX: 35, minZ: -105, maxZ: -4 },
    };
  }

  _sky() {
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 82),
      new THREE.MeshBasicMaterial({ map: makeSkyTexture(this.skyColor), fog: false, depthWrite: false })
    );
    sky.position.set(0, 24, -112);
    sky.renderOrder = -10;
    this.root.add(sky);
  }

  _street() {
    const street = new THREE.Mesh(
      new THREE.PlaneGeometry(100, 128),
      new THREE.MeshStandardMaterial({ map: makeAsphaltTexture(), color: 0xb9b7ae, roughness: 0.72, metalness: 0.05 })
    );
    street.rotation.x = -Math.PI / 2;
    street.position.set(0, STREET_Y, -59);
    street.receiveShadow = false;
    this.root.add(street);
    // wet lane reflections below each street lamp
    const glowTex = makeStreetGlowTexture();
    for (const l of LAMPS) {
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.6, 12),
        new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.56, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffc58a })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(l.x * 0.7, STREET_Y + 0.025, l.z + 2.0);
      this.root.add(glow);
    }
    // a pale worn line down the middle
    for (let i = 0; i < 18; i++) {
      const dash = new THREE.Mesh(
        new THREE.PlaneGeometry(0.1, 1.8),
        new THREE.MeshBasicMaterial({ color: 0x9c927b, transparent: true, opacity: 0.28 })
      );
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0.1, STREET_Y + 0.03, -9 - i * 5.4);
      this.root.add(dash);
    }
  }

  _buildings() {
    const rng = mulberry32(1999);
    this.roofMat = new THREE.MeshStandardMaterial({ color: 0x2c3334, roughness: 0.94 });
    this.concreteMat = new THREE.MeshStandardMaterial({ color: 0x616b6d, roughness: 0.96 });
    this.waterMat = new THREE.MeshStandardMaterial({ color: 0x4c5659, roughness: 0.88, metalness: 0.15 });

    BUILDINGS.forEach((b, index) => {
      const floors = Math.max(3, Math.round(b.h / 3.0));
      const seed = 31 + index * 17;
      const tex = makeFacadeTexture(seed, {
        floors, cols: 4, litChance: index < 5 ? 0.34 : index < 10 ? 0.28 : 0.22,
        tint: b.tint, balconies: !!b.balcony,
      });
      const sideMat = new THREE.MeshStandardMaterial({
        map: tex.map, emissiveMap: tex.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.2,
        roughness: 0.96, color: 0xffffff,
      });
      const topMat = this.roofMat;
      const building = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), [sideMat, sideMat, topMat, topMat, sideMat, sideMat]);
      building.position.set(b.x, STREET_Y + b.h / 2, b.z);
      building.castShadow = false;
      building.receiveShadow = false;
      building.userData.cityBuilding = true;
      this.root.add(building);

      const roofY = STREET_Y + b.h;
      this._roof(b, roofY, seed);
    });
  }

  _roof(b, roofY, seed) {
    const rng = mulberry32(seed + 7);
    // parapet slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.18, 0.17, b.d + 0.18), this.roofMat);
    slab.position.set(b.x, roofY + 0.06, b.z);
    this.root.add(slab);
    // roof stairwell box
    const sx = b.x + (rng() - 0.5) * b.w * 0.35;
    const sz = b.z - (rng() - 0.5) * b.d * 0.35;
    const sw = Math.min(2.2, b.w * 0.27);
    const sd = Math.min(2.2, b.d * 0.3);
    const sh = 1.1 + rng() * 0.7;
    const box = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), this.concreteMat);
    box.position.set(sx, roofY + sh / 2 + 0.14, sz);
    this.root.add(box);
    // small dark doorway to the roof
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.9), new THREE.MeshBasicMaterial({ color: 0x151b1e }));
    door.position.set(sx, roofY + 0.62, sz + sd / 2 + 0.012);
    this.root.add(door);

    // cistern / solar water tank
    if (b.water) {
      const wx = b.x - b.w * 0.28 + rng() * 0.3;
      const wz = b.z - b.d * 0.12 + (rng() - 0.5) * 0.7;
      const tank = new THREE.Group();
      tank.position.set(wx, roofY + 0.3, wz);
      this.root.add(tank);
      for (const [lx, lz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.08), this.waterMat);
        leg.position.set(lx, 0.5, lz);
        tank.add(leg);
      }
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.72, 1.05, 14), this.waterMat);
      barrel.position.y = 1.48;
      tank.add(barrel);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.34, 14), this.waterMat);
      cap.position.y = 2.17;
      tank.add(cap);
      // a little ladder
      for (let l = 0; l < 5; l++) {
        const rung = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.035, 0.035), this.waterMat);
        rung.position.set(0.85, 0.54 + l * 0.25, 0);
        tank.add(rung);
      }
    }

    // television antennas
    const ax = b.x + b.w * 0.34 * (rng() > 0.5 ? 1 : -1);
    const az = b.z - b.d * 0.2;
    const points = [];
    const poleH = 2.0 + rng() * 2.2;
    points.push([ax, roofY, az], [ax, roofY + poleH, az]);
    for (let k = 0; k < 3; k++) {
      const yy = roofY + poleH - 0.1 - k * 0.34;
      const span = 0.55 + k * 0.22;
      points.push([ax - span, yy, az], [ax + span, yy, az]);
    }
    points.push([ax, roofY + poleH - 0.2, az], [ax - 0.45, roofY + poleH + 0.3, az], [ax, roofY + poleH - 0.2, az], [ax + 0.45, roofY + poleH + 0.3, az]);
    const geom = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const lines = new THREE.LineSegments(geom, new THREE.LineBasicMaterial({ color: 0x1d2529, transparent: true, opacity: 0.9, fog: true }));
    this.root.add(lines);

    // occasional tiny lit utility light on a roof
    if (rng() > 0.55) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xe6b06a }));
      bulb.position.set(b.x + (rng() - 0.5) * b.w * 0.5, roofY + 0.45, b.z + b.d / 2 + 0.03);
      this.root.add(bulb);
    }
  }

  _distantSkyline() {
    const rng = mulberry32(2049);
    const data = [
      [-22, -78, 2.8, 14, 18, 24], [-14, -84, 2.4, 12, 16, 22], [-6, -88, 2.2, 12, 14, 22],
      [2, -91, 2.6, 15, 18, 27], [10, -86, 2.8, 15, 16, 24], [19, -80, 3.2, 15, 18, 23],
      [26, -73, 3.2, 14, 18, 20], [-29, -72, 2.6, 14, 16, 19],
    ];
    data.forEach(([x, z, floors, w, d, h], i) => {
      const ft = makeFacadeTexture(500 + i * 11, { floors: 10, cols: 4, litChance: 0.08, tint: i % 2 ? "#3a484e" : "#414c50" });
      const mat = new THREE.MeshStandardMaterial({ map: ft.map, emissiveMap: ft.emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 1 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, STREET_Y + h / 2, z);
      this.root.add(m);
    });
  }

  _wires() {
    const rng = mulberry32(303);
    const wireMat = new THREE.LineBasicMaterial({ color: 0x131b20, transparent: true, opacity: 0.93 });
    const addWire = (x1, y1, z1, x2, y2, z2, sag) => {
      const pts = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const x = x1 + (x2 - x1) * t;
        const y = y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * sag;
        const z = z1 + (z2 - z1) * t;
        pts.push(new THREE.Vector3(x, y, z));
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat);
      this.root.add(line);
    };
    const spans = [
      [-11, STREET_Y + 8.6, -12.7, 11, STREET_Y + 8.1, -14.4, 1.3],
      [-10, STREET_Y + 8.6, -12.7, -9, STREET_Y + 9.4, -25, 1.5],
      [9, STREET_Y + 8.6, -14.5, 9, STREET_Y + 8.1, -27, 1.8],
      [-9, STREET_Y + 9.4, -25, 9, STREET_Y + 9.4, -28, 1.5],
      [-8, STREET_Y + 10, -25, 8, STREET_Y + 10, -39, 1.8],
      [-12, STREET_Y + 11, -38, 12, STREET_Y + 11.5, -43, 2.0],
      [-8, STREET_Y + 11, -37, 7, STREET_Y + 12.5, -53, 2.2],
      [-7, STREET_Y + 12, -49, 8, STREET_Y + 13, -58, 1.8],
    ];
    for (const s of spans) {
      addWire(s[0], s[1], s[2], s[3], s[4], s[5], s[6]);
      addWire(s[0] + 0.15, s[1] - 0.35, s[2], s[3] + 0.15, s[4] - 0.35, s[5], s[6] * 1.2);
    }
    // crossbars near the first pole
    const geom = new THREE.BufferGeometry().setFromPoints(
      [[-2.4, STREET_Y + 8.0, -10.5], [-1.4, STREET_Y + 8.0, -10.5], [-0.2, STREET_Y + 8.0, -10.5], [0.8, STREET_Y + 8.0, -10.5]].map((p) => new THREE.Vector3(...p))
    );
    this.root.add(new THREE.LineSegments(geom, wireMat));
  }

  _streetLights() {
    const glowTex = makeGlowTexture(128, 0.28);
    this.lamps = [];
    LAMPS.forEach((l, i) => {
      const g = new THREE.Group();
      g.position.set(l.x, STREET_Y, l.z);
      this.root.add(g);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x2d373a, roughness: 0.75, metalness: 0.25 });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 5.9, 8), poleMat);
      pole.position.y = 2.95;
      g.add(pole);
      // curved arm over the street
      const arm = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 6, 18, Math.PI / 2), poleMat);
      arm.rotation.set(0, l.side > 0 ? 0 : Math.PI, 0);
      arm.position.set(l.side * -0.9, 5.9, 0);
      g.add(arm);
      const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.24), poleMat);
      lampHead.position.set(l.side * -0.92, 6.42, 0);
      g.add(lampHead);
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd38b });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), bulbMat);
      bulb.scale.set(1.3, 0.55, 0.8);
      bulb.position.set(l.side * -0.92, 6.35, 0);
      g.add(bulb);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: 0xffc07a, transparent: true, opacity: 0.74, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      }));
      glow.position.set(l.side * -0.92, 6.34, 0.05);
      glow.scale.set(3.2, 3.2, 1);
      g.add(glow);
      if (i < 3) {
        const light = new THREE.PointLight(0xffbf79, 28, 16, 2);
        light.position.set(l.side * -0.92, 6.1, 0.2);
        g.add(light);
      }
      this.lamps.push({ group: g, glow, bulb, index: i });
    });
  }

  _signs() {
    SIGNS.forEach((s, i) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(s.w, s.h),
        new THREE.MeshBasicMaterial({ map: makeSignTexture(s.text, s.bg, s.fg), toneMapped: true })
      );
      m.position.set(s.x, s.y, s.z + 0.02);
      this.root.add(m);
      // tiny awning frame underneath
      const bar = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.16, 0.035, 0.07), new THREE.MeshBasicMaterial({ color: 0x161b1c }));
      bar.position.set(s.x, s.y - s.h / 2 - 0.035, s.z + 0.05);
      this.root.add(bar);
    });
  }

  _snow() {
    const count = 950;
    const rng = mulberry32(88);
    const positions = new Float32Array(count * 3);
    const speed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const z = -5 - rng() * 62;
      const spread = 4 + (-z) * 0.34;
      positions[i * 3] = (rng() - 0.5) * spread * 2;
      positions[i * 3 + 1] = -2 + rng() * 15;
      positions[i * 3 + 2] = z;
      speed[i] = 0.3 + rng() * 0.7;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      map: makeSnowTexture(), color: 0xdde8ef, size: 0.16, sizeAttenuation: true,
      transparent: true, opacity: 0.58, depthWrite: false, alphaTest: 0.02, fog: true,
    });
    this.snow = new THREE.Points(geometry, material);
    this.snow.frustumCulled = false;
    this.snow.userData.role = "snow";
    this.snowSpeed = speed;
    this.root.add(this.snow);
  }

  update(t, dt) {
    if (this.snow) {
      const pos = this.snow.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - this.snowSpeed[i] * dt * 0.65;
        let x = pos.getX(i) + Math.sin(t * 0.45 + i * 1.7) * dt * 0.08;
        if (y < -5) {
          y = 12 + (i % 7) * 0.3;
          x = (Math.sin(i * 12.77) * 0.5) * (4 + i % 18);
        }
        pos.setY(i, y);
        pos.setX(i, x);
      }
      pos.needsUpdate = true;
    }
    for (const l of this.lamps) {
      l.glow.material.opacity = 0.68 + Math.sin(t * 1.7 + l.index * 2.1) * 0.055 + Math.sin(t * 13 + l.index) * 0.012;
    }
  }
}

export { STREET_Y };
