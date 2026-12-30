import * as THREE from "three";
import { ROOM, WINDOW } from "../config/scene.js";
import { EXPERIENCE_CONFIG } from "../config/experience.js";
import {
  box, rbox, cyl, sphere, torus, plane, tube,
} from "./meshes.js";
import {
  mulberry32, canvasTexture, paintCanvas, makeWoodTexture, makeWallpaperTexture,
  makePlaidTexture, makeCurtainTexture, makeRugTexture, makeFuTexture,
  makeCoupletTexture, makeLandscapeTexture, makeCalendarTexture, makeAlbumCoverTexture,
  makeBookCoverTexture, makeHandkerchiefTexture, loadTexture,
} from "./textures.js";
import {
  createTvScreen, createComputerScreen, makeKeyboardTexture, makeNewspaperTexture, makeLaceTexture,
} from "./screens.js";

const PI = Math.PI;

function makeKnotTexture() {
  return canvasTexture(
    paintCanvas(240, 560, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const red = "#9f2f25";
      ctx.strokeStyle = red;
      ctx.fillStyle = red;
      ctx.lineWidth = 15;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(w / 2, 8);
      ctx.lineTo(w / 2, 68);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(w / 2, 46, 17, 0, 7);
      ctx.stroke();
      // diamond lattice
      ctx.save();
      ctx.translate(w / 2, 176);
      ctx.rotate(PI / 4);
      ctx.strokeRect(-64, -64, 128, 128);
      ctx.lineWidth = 9;
      ctx.strokeRect(-45, -45, 90, 90);
      ctx.restore();
      // loops
      ctx.lineWidth = 12;
      for (const [dx, dy] of [[-72, -10], [72, -10], [-60, 80], [60, 80]]) {
        ctx.beginPath();
        ctx.ellipse(w / 2 + dx, 170 + dy, 25, 42, dx > 0 ? 0.5 : -0.5, 0, 7);
        ctx.stroke();
      }
      // bead + tassel
      ctx.fillStyle = "#c79d5b";
      ctx.beginPath();
      ctx.arc(w / 2, 306, 18, 0, 7);
      ctx.fill();
      ctx.fillStyle = red;
      ctx.fillRect(w / 2 - 16, 326, 32, 160);
      for (let i = -2; i <= 2; i++) {
        ctx.strokeStyle = "rgba(105,23,18,.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w / 2 + i * 6, 340);
        ctx.lineTo(w / 2 + i * 7, 500);
        ctx.stroke();
      }
      ctx.strokeStyle = "#d2a45f";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 19, 345);
      ctx.lineTo(w / 2 + 19, 345);
      ctx.stroke();
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

function mix(hexA, hexB, t) {
  return new THREE.Color(hexA).lerp(new THREE.Color(hexB), t);
}

export class RoomBuilder {
  constructor(scene, content) {
    this.scene = scene;
    this.content = content;
    this.palette = content.model?.palette ?? {};
    this.root = new THREE.Group();
    this.root.name = "ROOM_PROCEDURAL";
    this.interactives = new Map();
    this.interactiveMeshes = [];
    this.proxies = [];
    this.mats = {};
    this.tex = {};
    this.lights = {};
    this.lampOn = content.lights?.lampDefaultOn ?? true;
    this.lampLevel = content.lights?.lampDefaultBrightness ?? 0.82;
    this._proxyMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });
  }

  color(key, fallback = "#8a8a8a") {
    try {
      return new THREE.Color(this.palette[key] || fallback);
    } catch {
      return new THREE.Color(fallback);
    }
  }

  _interactive(id) {
    const group = new THREE.Group();
    group.name = `OBJ_${id}`;
    group.userData.objectId = id;
    this.root.add(group);
    this.interactives.set(id, group);
    return group;
  }

  _register(id, group) {
    group.userData.objectId = id;
    group.traverse((o) => {
      if (o.isMesh) {
        o.userData.objectId = id;
        this.interactiveMeshes.push(o);
        if (o.userData.noOutline) this.proxies.push(o);
      }
    });
  }

  _hitProxy(group, size, pos) {
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), this._proxyMaterial);
    proxy.position.set(pos[0], pos[1], pos[2]);
    proxy.userData.noOutline = true;
    proxy.userData.isHitProxy = true;
    proxy.castShadow = false;
    proxy.receiveShadow = false;
    group.add(proxy);
    return proxy;
  }

  _buildMaterials() {
    const wallpaper = makeWallpaperTexture({ repeat: [2.4, 1.8] });
    const floorWood = makeWoodTexture({ seed: 11, planks: 7, vertical: true, repeat: [3.4, 3.6] });
    const wood = makeWoodTexture({ seed: 7, planks: 4, vertical: true });
    const woodDark = makeWoodTexture({ seed: 17, planks: 3, vertical: true, base: "#b79c7d" });
    const plaid = makePlaidTexture({ repeat: [1.6, 1.6] });
    const curtainTex = makeCurtainTexture({ repeat: [1, 1] });
    this.tex = { wallpaper, floorWood, wood, woodDark, plaid, curtainTex };

    const M = THREE.MeshStandardMaterial;
    this.mats = {
      wall: new M({ map: wallpaper, color: this.color("wall", "#c4b59d"), roughness: 0.96 }),
      wallDark: new M({ color: this.color("wall", "#c4b59d").clone().multiplyScalar(0.72), roughness: 0.96 }),
      ceiling: new M({ color: this.color("wall", "#c4b59d").clone().multiplyScalar(0.84), roughness: 0.98 }),
    floor: new M({ map: floorWood, color: this.color("floor", "#8a6142"), roughness: EXPERIENCE_CONFIG.lighting.roughness.floor }),
    wood: new M({ map: wood, color: this.color("wood", "#7b543a"), roughness: EXPERIENCE_CONFIG.lighting.roughness.wood }),
    woodLight: new M({ map: wood, color: mix(this.color("wood", "#7b543a"), "#e4bf8b", 0.3), roughness: EXPERIENCE_CONFIG.lighting.roughness.woodLight }),
    woodDark: new M({ map: woodDark, color: this.color("woodDark", "#473126"), roughness: EXPERIENCE_CONFIG.lighting.roughness.woodDark }),
      rug: new M({ map: makeRugTexture(), roughness: 0.98 }),
      sofa: new M({ map: plaid, color: this.color("sofa", "#68787b"), roughness: 0.95 }),
      sofaLight: new M({ map: plaid, color: this.color("sofaLight", "#8a9794"), roughness: 0.96 }),
      cushion: new M({ color: this.color("cushion", "#865146"), roughness: 0.94 }),
      cushionOlive: new M({ color: "#787254", roughness: 0.96 }),
      blanket: new M({ map: plaid, color: "#c4bca8", roughness: 0.98 }),
      curtain: new M({ map: curtainTex, color: this.color("curtain", "#958b77"), roughness: 0.96, side: THREE.DoubleSide }),
      accent: new M({ color: this.color("accent", "#983e31"), roughness: 0.82 }),
      accentDark: new M({ color: "#5e251e", roughness: 0.86 }),
      gold: new M({ color: this.color("gold", "#d0a468"), roughness: 0.48, metalness: 0.45 }),
      brass: new M({ color: "#b48c54", roughness: 0.35, metalness: 0.7 }),
      metal: new M({ color: "#76736a", roughness: 0.42, metalness: 0.55 }),
      metalDark: new M({ color: "#2e2e2b", roughness: 0.52, metalness: 0.4 }),
      black: new M({ color: "#171614", roughness: 0.78 }),
      charcoal: new M({ color: "#2b2b29", roughness: 0.74 }),
      wheel: new M({ color: "#393a38", roughness: 0.63 }),
      paper: new M({ color: "#e5dcc6", roughness: 0.92 }),
      paperDark: new M({ color: "#c1b394", roughness: 0.94 }),
      ceramic: new M({ color: "#d5d1c3", roughness: 0.25 }),
      ceramicBlue: new M({ color: "#a7b5b2", roughness: 0.32 }),
      ceramicGreen: new M({ color: "#98a497", roughness: 0.32 }),
      beigePlastic: new M({ color: "#bfb39e", roughness: 0.62 }),
      beigeDark: new M({ color: "#9b917f", roughness: 0.65 }),
      tvBezel: new M({ color: "#2c2c2a", roughness: 0.52, metalness: 0.15 }),
      tvBody: new M({ color: "#252523", roughness: 0.72 }),
      orange: new M({ color: "#dc9140", roughness: 0.7 }),
      orangeLight: new M({ color: "#e8a54e", roughness: 0.68 }),
      leaf: new M({ color: "#435642", roughness: 0.9, side: THREE.DoubleSide }),
      leafLight: new M({ color: "#617057", roughness: 0.9, side: THREE.DoubleSide }),
      leafDark: new M({ color: "#2c3d33", roughness: 0.92, side: THREE.DoubleSide }),
      soil: new M({ color: "#2f2620", roughness: 1 }),
      pot: new M({ color: "#897c6b", roughness: 0.82 }),
      potRed: new M({ color: "#8a3b2e", roughness: 0.75 }),
      bookGreen: new M({ color: "#35463d", roughness: 0.84 }),
      bookBrown: new M({ color: "#65463a", roughness: 0.84 }),
      bookMustard: new M({ color: "#91794f", roughness: 0.86 }),
      bookBlue: new M({ color: "#3e4c5d", roughness: 0.84 }),
      bookRed: new M({ color: "#7f4035", roughness: 0.84 }),
      slate: new M({ color: "#4c4f4e", roughness: 0.9 }),
      white: new M({ color: "#e0d7c3", roughness: 0.8 }),
      candle: new M({ color: "#e6d4af", roughness: 0.7 }),
    };
    this.mats.glass = new THREE.MeshPhysicalMaterial({
      color: 0x91a8b7, transparent: true, opacity: 0.13, roughness: 0.06, metalness: 0,
      depthWrite: false, side: THREE.DoubleSide,
    });
    this.mats.lampShade = new M({
      color: this.color("lampShade", "#f2d8a4"), roughness: 0.87, side: THREE.DoubleSide,
      emissive: new THREE.Color("#ffd28d"), emissiveIntensity: 0.95,
      transparent: true, opacity: 0.95,
    });
    this.mats.lampBulb = new M({
      color: "#fff0c9", roughness: 0.4,
      emissive: new THREE.Color("#ffd18a"), emissiveIntensity: 3,
    });
    this.mats.pendantShade = new M({
      color: "#e1cba4", roughness: 0.86, side: THREE.DoubleSide,
      emissive: new THREE.Color("#ffd092"), emissiveIntensity: 0.5,
    });
    this.mats.pendantBulb = new M({
      color: "#fff2cf", roughness: 0.4,
      emissive: new THREE.Color("#ffd18e"), emissiveIntensity: 1.9,
    });
    this.mats.redGlow = new M({
      color: "#8f2b23", roughness: 0.82,
      emissive: new THREE.Color("#7e1e16"), emissiveIntensity: 0.35,
    });
  }

  colors(color) {
    return color;
  }

  _buildShell() {
    const g = new THREE.Group();
    g.name = "RoomShell";
    this.root.add(g);
    const zMid = (ROOM.zFront + ROOM.zBack) / 2;
    plane(g, this.mats.floor, [ROOM.width, ROOM.depth], [0, 0, zMid], { rotation: [-PI / 2, 0, 0], cast: false, receive: true, name: "floor" });
    plane(g, this.mats.rug, [3.05, 1.98], [0.03, 0.012, 0.64], { rotation: [-PI / 2, 0, 0.022], cast: false, receive: true, name: "rug" });

    const wallBackZ = ROOM.zBack - 0.06;
    // back wall around the window opening
    const sideW = (ROOM.width / 2 - WINDOW.width / 2 - 0.02);
    box(g, this.mats.wall, [sideW, ROOM.height, 0.12], [-(ROOM.width / 2) + sideW / 2, ROOM.height / 2, wallBackZ], { cast: false, receive: true });
    box(g, this.mats.wall, [sideW, ROOM.height, 0.12], [ROOM.width / 2 - sideW / 2, ROOM.height / 2, wallBackZ], { cast: false, receive: true });
    box(g, this.mats.wall, [WINDOW.width + 0.04, WINDOW.yMin, 0.12], [0, WINDOW.yMin / 2, wallBackZ], { cast: false, receive: true });
    const topH = ROOM.height - WINDOW.yMax;
    box(g, this.mats.wall, [WINDOW.width + 0.04, topH, 0.12], [0, WINDOW.yMax + topH / 2, wallBackZ], { cast: false, receive: true });

    // side walls
    box(g, this.mats.wall, [0.12, ROOM.height, ROOM.depth], [-ROOM.width / 2 - 0.06, ROOM.height / 2, zMid], { cast: false, receive: true });
    box(g, this.mats.wall, [0.12, ROOM.height, ROOM.depth], [ROOM.width / 2 + 0.06, ROOM.height / 2, zMid], { cast: false, receive: true });
    // ceiling and front beam
    plane(g, this.mats.ceiling, [ROOM.width, ROOM.depth], [0, ROOM.height, zMid], { rotation: [PI / 2, 0, 0], cast: false, receive: true });
    box(g, this.mats.woodDark, [ROOM.width + 0.24, 0.17, 0.16], [0, ROOM.height - 0.02, ROOM.zFront + 0.02], { cast: false, receive: true });

    // baseboards, chair rail, crown moulding
    const trim = this.mats.woodDark;
    box(g, trim, [ROOM.width, 0.12, 0.035], [0, 0.06, -3.022], { cast: false, receive: true });
    box(g, trim, [0.035, 0.12, ROOM.depth], [-3.222, 0.06, zMid], { cast: false, receive: true });
    box(g, trim, [0.035, 0.12, ROOM.depth], [3.222, 0.06, zMid], { cast: false, receive: true });
    box(g, trim, [ROOM.width, 0.045, 0.03], [0, 0.895, -3.022], { cast: false, receive: true });
    box(g, trim, [0.03, 0.045, ROOM.depth], [-3.223, 0.895, zMid], { cast: false, receive: true });
    box(g, trim, [0.03, 0.045, ROOM.depth], [3.223, 0.895, zMid], { cast: false, receive: true });
    box(g, trim, [ROOM.width, 0.055, 0.045], [0, 2.63, -3.02], { cast: false, receive: true });
    box(g, trim, [0.045, 0.055, ROOM.depth], [-3.215, 2.63, zMid], { cast: false, receive: true });
    box(g, trim, [0.045, 0.055, ROOM.depth], [3.215, 2.63, zMid], { cast: false, receive: true });

    // window frame / sill / curtains
    const wg = this._interactive("window");
    const yCenter = (WINDOW.yMin + WINDOW.yMax) / 2;
    plane(wg, this.mats.glass, [WINDOW.width, WINDOW.yMax - WINDOW.yMin], [0, yCenter, WINDOW.z - 0.012], { cast: false, receive: false });
    // outer frame
    box(wg, this.mats.woodDark, [WINDOW.width + 0.16, 0.085, 0.12], [0, WINDOW.yMax + 0.03, -3.0], { receive: true });
    box(wg, this.mats.woodDark, [WINDOW.width + 0.16, 0.07, 0.12], [0, WINDOW.yMin - 0.03, -3.0], { receive: true });
    box(wg, this.mats.woodDark, [0.085, WINDOW.yMax - WINDOW.yMin + 0.1, 0.12], [-WINDOW.width / 2 - 0.025, yCenter, -3.0], { receive: true });
    box(wg, this.mats.woodDark, [0.085, WINDOW.yMax - WINDOW.yMin + 0.1, 0.12], [WINDOW.width / 2 + 0.025, yCenter, -3.0], { receive: true });
    box(wg, this.mats.woodDark, [0.052, WINDOW.yMax - WINDOW.yMin + 0.04, 0.1], [0, yCenter, -2.997], { receive: true });
    // sill
    rbox(wg, this.mats.woodLight, [WINDOW.width + 0.28, 0.055, 0.28], 0.012, [0, WINDOW.yMin - 0.015, -2.93], { receive: true });
    // fog plane (WindowFog owns its material)
    const fogMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 1, toneMapped: true });
    this.fogMesh = plane(wg, fogMaterial, [WINDOW.width - 0.055, WINDOW.yMax - WINDOW.yMin - 0.035], [0, yCenter, WINDOW.fogZ], { cast: false, receive: false, name: "window_fog" });
    this.fogMesh.userData.role = "fog";
    this.fogMesh.visible = false;
    this.fogMesh.renderOrder = 6;
    // a tiny paper cut snowflake / cup on the sill
    cyl(wg, this.mats.ceramicBlue, 0.035, 0.028, 0.06, [-0.84, WINDOW.yMin + 0.035, -2.87], { receive: true });

    // curtains: slightly wavy cloth panels
    const curtainShape = (width, height, phase) => {
      const geo = new THREE.PlaneGeometry(width, height, 18, 1);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        p.setZ(i, Math.sin((x / width) * Math.PI * 7 + phase) * 0.04 + Math.sin(y * 2.2 + x * 5) * 0.008);
      }
      geo.computeVertexNormals();
      return geo;
    };
    for (const [x, phase] of [[-1.4, 0.2], [1.4, 1.8]]) {
      const mesh = new THREE.Mesh(curtainShape(0.58, 1.52, phase), this.mats.curtain);
      mesh.position.set(x, 1.63, -2.895);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      wg.add(mesh);
    }
    // curtain rod
    cyl(wg, this.mats.woodDark, 0.022, 0.022, 3.42, [0, 2.45, -2.89], { rotation: [0, 0, PI / 2], segments: 14 });
    sphere(wg, this.mats.brass, 0.055, [-1.73, 2.45, -2.89], { scale: [1, 1, 0.7] });
    sphere(wg, this.mats.brass, 0.055, [1.73, 2.45, -2.89], { scale: [1, 1, 0.7] });
    // rings
    for (const x of [-1.63, -1.5, -1.29, -1.18, 1.18, 1.29, 1.51, 1.63]) {
      torus(wg, this.mats.brass, 0.033, 0.006, [x, 2.43, -2.9], { rotation: [0, 0, 0] });
    }
    this._register("window", wg);

    // thin dark threshold on the open front edge (keeps the diorama feeling intentional)
    box(g, this.mats.woodDark, [ROOM.width, 0.035, 0.14], [0, 0.016, ROOM.zFront - 0.02], { receive: true });
  }

  _addPainting(parent, texture, w, h, pos, rot = [0, 0, 0], thickness = 0.045) {
    const fg = new THREE.Group();
    fg.position.set(pos[0], pos[1], pos[2]);
    fg.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(fg);
    box(fg, this.mats.woodDark, [w, h, 0.026], [0, 0, -0.005], { receive: true });
    plane(fg, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.84 }), [w - 0.095, h - 0.095], [0, 0, 0.011], { cast: false, receive: true });
    const t = thickness;
    box(fg, this.mats.woodDark, [w + 0.02, t, 0.04], [0, h / 2 - t / 2 + 0.005, 0.022], { receive: true });
    box(fg, this.mats.woodDark, [w + 0.02, t, 0.04], [0, -h / 2 + t / 2 - 0.005, 0.022], { receive: true });
    box(fg, this.mats.woodDark, [t, h, 0.04], [-w / 2 + t / 2 - 0.005, 0, 0.022], { receive: true });
    box(fg, this.mats.woodDark, [t, h, 0.04], [w / 2 - t / 2 + 0.005, 0, 0.022], { receive: true });
    // little brass title plate
    box(fg, this.mats.brass, [0.12, 0.018, 0.012], [0, -h / 2 + t + 0.035, 0.045], { receive: true });
    return fg;
  }

  _wallDecor() {
    const g = new THREE.Group();
    g.name = "WallDecor";
    this.root.add(g);
    const zWall = ROOM.zBack + 0.012;

    // ---- wall mural (interactive; texture and linked gallery are configurable) ----
    const muralGallery = (this.content.galleries || []).find((gallery) => gallery.id === "mural");
    let muralSrc = String(muralGallery?.muralTexture || "assets/murals/millennium-mural.jpg");
    if (!/^(https?:|data:image\/|assets\/|\.\/|\.\.\/)/i.test(muralSrc)) muralSrc = "assets/murals/millennium-mural.jpg";
    const mural = this._interactive("mural");
    mural.position.set(-2.27, 1.84, zWall + 0.012);
    box(mural, this.mats.woodDark, [1.075, 0.81, 0.025], [0, 0, -0.013], { receive: true });
    const muralMat = new THREE.MeshStandardMaterial({ map: loadTexture(muralSrc), roughness: 0.9, metalness: 0 });
    plane(mural, muralMat, [0.98, 0.70], [0, 0, 0.006], { cast: false, receive: true });
    const mt = 0.055;
    box(mural, this.mats.woodDark, [1.11, mt, 0.045], [0, 0.405 - mt / 2 + 0.004, 0.024], { receive: true });
    box(mural, this.mats.woodDark, [1.11, mt, 0.045], [0, -0.405 + mt / 2 - 0.004, 0.024], { receive: true });
    box(mural, this.mats.woodDark, [mt, 0.76, 0.045], [-0.555 + mt / 2 - 0.004, 0, 0.024], { receive: true });
    box(mural, this.mats.woodDark, [mt, 0.76, 0.045], [0.555 - mt / 2 + 0.004, 0, 0.024], { receive: true });
    box(mural, this.mats.brass, [0.12, 0.018, 0.012], [0, -0.448, 0.045], { receive: true });
    this._hitProxy(mural, [1.2, 0.92, 0.22], [0, 0, 0.06]);
    this._register("mural", mural);

    // Three small landscapes on the left wall. The middle one ("窗前") is an interactive
    // gallery entrance; the other two stay as ordinary decoration.
    let wallGallery = null;
    for (let i = 0; i < 3; i++) {
      const z = -0.82 + i * 0.68;
      const texture = makeLandscapeTexture(10 + i, ["晚归", "窗前", "旧桥"][i]);
      if (i === 0) {
        wallGallery = this._interactive("wallGallery");
        this._addPainting(wallGallery, texture, 0.43, 0.36, [-3.235, 1.94 + (i % 2) * 0.05, z], [0, PI / 2, 0], 0.03);
      } else {
        this._addPainting(g, texture, 0.43, 0.36, [-3.235, 1.94 + (i % 2) * 0.05, z], [0, PI / 2, 0], 0.03);
      }
    }
    if (wallGallery) {
      this._hitProxy(wallGallery, [0.18, 0.5, 0.56], [-3.2, 1.94, -0.82]);
      this._register("wallGallery", wallGallery);
    }

    // spring couplets + horizontal scroll
    const coupletMat = (text) => new THREE.MeshStandardMaterial({ map: makeCoupletTexture(text), roughness: 0.9, emissive: new THREE.Color("#32150d"), emissiveIntensity: 0.35 });
    plane(g, coupletMat("千禧临门添瑞气"), [0.145, 1.34], [-1.48, 1.65, zWall + 0.003], { cast: false });
    plane(g, coupletMat("一元复始万象新"), [0.145, 1.34], [1.48, 1.65, zWall + 0.003], { cast: false });
    plane(g, coupletMat("万象更新"), [0.86, 0.145], [0, 2.43, zWall + 0.003], { cast: false });

    // wall calendar (interactive)
    const cal = this._interactive("calendar");
    cal.position.set(1.86, 1.83, zWall + 0.02);
    box(cal, this.mats.woodDark, [0.53, 0.79, 0.022], [0, 0, -0.009], { receive: true });
    plane(cal, new THREE.MeshStandardMaterial({ map: makeCalendarTexture(), roughness: 0.85 }), [0.5, 0.75], [0, 0, 0.004], { cast: false, receive: true });
    // nail + string
    sphere(cal, this.mats.brass, 0.012, [0, 0.405, 0.01]);
    box(cal, this.mats.metal, [0.002, 0.13, 0.004], [-0.035, 0.42, 0.0], { rotation: [0, 0, -0.55], cast: false });
    box(cal, this.mats.metal, [0.002, 0.13, 0.004], [0.035, 0.42, 0.0], { rotation: [0, 0, 0.55], cast: false });
    this._hitProxy(cal, [0.6, 0.86, 0.18], [0, 0, 0.03]);
    this._register("calendar", cal);

    // Chinese knots
    const knotMat = new THREE.MeshBasicMaterial({ map: makeKnotTexture(), transparent: true, alphaTest: 0.08 });
    plane(g, knotMat, [0.22, 0.51], [-1.66, 2.14, zWall + 0.012], { cast: false });
    plane(g, knotMat.clone(), [0.22, 0.51], [2.58, 2.12, zWall + 0.012], { cast: false });
    const knotRight = new THREE.Group();
    knotRight.position.set(3.224, 1.95, 0.88);
    knotRight.rotation.y = -PI / 2;
    g.add(knotRight);
    plane(knotRight, knotMat.clone(), [0.21, 0.49], [0, 0, 0.004], { cast: false });

    // a small photo / postcard pinned near the desk
    const postcard = new THREE.Group();
    postcard.position.set(-2.95, 1.45, -2.45);
    postcard.rotation.y = PI / 2 + 0.12;
    g.add(postcard);
    plane(postcard, new THREE.MeshStandardMaterial({ map: loadTexture("assets/photos/old-town-03.jpg"), roughness: 0.86 }), [0.25, 0.16], [0, 0, 0.012], { cast: false });

    // red "福" diamond on the near-left door
    const fuMat = new THREE.MeshBasicMaterial({ map: makeFuTexture(), transparent: true, alphaTest: 0.1 });
    plane(g, fuMat, [0.57, 0.57], [-3.232, 1.74, 2.25], { rotation: [0, PI / 2, 0], cast: false });
  }

  _ceilingLamp() {
    const g = new THREE.Group();
    g.name = "PendantLamp";
    g.position.set(0, 0, -0.45);
    this.root.add(g);
    cyl(g, this.mats.woodDark, 0.075, 0.085, 0.035, [0, 2.68, 0], { cast: false });
    cyl(g, this.mats.black, 0.009, 0.009, 0.31, [0, 2.51, 0], { segments: 8, cast: false });
    cyl(g, this.mats.metalDark, 0.042, 0.056, 0.045, [0, 2.35, 0], { segments: 20, cast: false });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.29, 0.22, 36, 1, true), this.mats.pendantShade);
    shade.position.set(0, 2.24, 0);
    shade.castShadow = false;
    shade.receiveShadow = false;
    g.add(shade);
    const rim = torus(g, this.mats.woodDark, 0.29, 0.01, [0, 2.127, 0], { rotation: [PI / 2, 0, 0] });
    rim.castShadow = false;
    sphere(g, this.mats.pendantBulb, 0.048, [0, 2.165, 0], { widthSegments: 14, heightSegments: 10, cast: false });

    const LM = EXPERIENCE_CONFIG.lighting;
    const spot = new THREE.SpotLight(LM.pendant.color, LM.pendant.intensity, 11, LM.pendant.angle, LM.pendant.penumbra, 2);
    spot.position.set(0, 2.44, -0.45);
    spot.target.position.set(0, 0.2, -0.5);
    spot.castShadow = true;
    const coarsePointer = window.matchMedia?.("(pointer: coarse)")?.matches;
    const shadowSize = coarsePointer ? Math.min(1024, LM.shadow.mapSize) : LM.shadow.mapSize;
    spot.shadow.mapSize.set(shadowSize, shadowSize);
    spot.shadow.bias = LM.shadow.bias;
    spot.shadow.normalBias = LM.shadow.normalBias;
    spot.shadow.radius = LM.shadow.radius;
    this.root.add(spot);
    this.root.add(spot.target);
    this.lights.pendant = spot;
  }

  _door() {
    const g = new THREE.Group();
    g.name = "Door";
    g.position.set(-3.232, 1.03, 2.28);
    g.rotation.y = PI / 2;
    this.root.add(g);
    // door slab
    box(g, this.mats.woodDark, [0.96, 2.04, 0.05], [0, 0, 0.03], { receive: true });
    // inset panels
    for (const [cy, h] of [[0.46, 0.66], [-0.3, 0.74]]) {
      box(g, this.mats.woodDark, [0.7, h, 0.014], [0, cy, 0.062], { receive: true });
      box(g, this.mats.wood, [0.62, h - 0.1, 0.012], [0, cy, 0.072], { receive: true });
    }
    // frame
    box(g, this.mats.woodDark, [1.1, 0.075, 0.07], [0, 1.065, 0.055], { receive: true });
    box(g, this.mats.woodDark, [0.075, 2.14, 0.07], [-0.53, 0.0, 0.055], { receive: true });
    box(g, this.mats.woodDark, [0.075, 2.14, 0.07], [0.53, 0.0, 0.055], { receive: true });
    // knob + escutcheon
    cyl(g, this.mats.brass, 0.035, 0.035, 0.03, [0.39, -0.07, 0.1], { rotation: [PI / 2, 0, 0], segments: 20 });
    sphere(g, this.mats.brass, 0.045, [0.39, -0.07, 0.125]);
    box(g, this.mats.brass, [0.055, 0.16, 0.012], [0.39, -0.07, 0.064], { receive: true });
    // yellowed note tucked under the door
    plane(g, new THREE.MeshStandardMaterial({ color: "#d5c7a6", roughness: 0.95 }), [0.17, 0.21], [0.16, 1.36, 0.07], { rotation: [0, 0, 0.05], cast: false });
  }

  _lanterns() {
    const positions = [[-2.72, 2.15, -2.38], [2.72, 2.15, -2.38]];
    for (const [x, y, z] of positions) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      this.root.add(g);
      cyl(g, this.mats.black, 0.005, 0.005, 0.34, [0, 0.29, 0], { segments: 6, cast: false });
      cyl(g, this.mats.brass, 0.07, 0.085, 0.038, [0, 0.14, 0], { segments: 20, cast: false });
      const body = sphere(g, this.mats.redGlow, 0.17, [0, 0.0, 0], { widthSegments: 22, heightSegments: 14, cast: false });
      body.scale.set(1, 0.86, 1);
      // subtle ribs
      for (let i = 0; i < 6; i++) {
        const rib = torus(g, this.mats.accentDark, 0.168, 0.004, [0, 0, 0], { rotation: [0, (i * PI) / 6, 0] });
        rib.scale.set(1, 0.86, 1);
        rib.castShadow = false;
      }
      cyl(g, this.mats.brass, 0.075, 0.06, 0.035, [0, -0.14, 0], { segments: 20, cast: false });
      cyl(g, this.mats.accent, 0.018, 0.024, 0.21, [0, -0.27, 0], { segments: 10, cast: false });
      // tassel strands
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * PI * 2;
        cyl(g, this.mats.accent, 0.003, 0.003, 0.16, [Math.cos(a) * 0.02, -0.34, Math.sin(a) * 0.02], { segments: 5, cast: false });
      }
    }
  }

  _plants() {
    // tall plant by the door / sofa, built from real leaf meshes
    const g = new THREE.Group();
    g.name = "FloorPlant";
    g.position.set(-2.87, 0, 1.62);
    this.root.add(g);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.36, 28), this.mats.pot);
    pot.position.set(0, 0.18, 0);
    pot.castShadow = true;
    pot.receiveShadow = true;
    g.add(pot);
    cyl(g, this.mats.pot, 0.28, 0.26, 0.055, [0, 0.365, 0], { segments: 28 });
    cyl(g, this.mats.soil, 0.235, 0.235, 0.018, [0, 0.392, 0], { segments: 28, cast: false });
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.bezierCurveTo(0.11, 0.12, 0.16, 0.4, 0.02, 0.72);
    leafShape.bezierCurveTo(-0.12, 0.44, -0.1, 0.18, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
    // midrib crease
    const rng = mulberry32(22);
    for (let i = 0; i < 17; i++) {
      const angle = (i / 17) * PI * 2 * 1.38 + rng() * 0.4;
      const height = 0.68 + rng() * 0.56;
      const reach = 0.26 + rng() * 0.34;
      const leaf = new THREE.Mesh(leafGeo, i % 4 === 0 ? this.mats.leafLight : i % 3 === 0 ? this.mats.leafDark : this.mats.leaf);
      leaf.position.set(Math.cos(angle) * 0.06, height, Math.sin(angle) * 0.06);
      leaf.rotation.set(0.1 + rng() * 0.4, -angle + PI / 2, (angle > PI ? -1 : 1) * (0.35 + rng() * 0.55));
      leaf.scale.setScalar(reach * 1.35);
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      g.add(leaf);
      // stem from the pot
      tube(g, this.mats.leafDark, [
        [Math.cos(angle) * 0.03, 0.39, Math.sin(angle) * 0.03],
        [Math.cos(angle) * 0.14, height * 0.68, Math.sin(angle) * 0.14],
        [Math.cos(angle) * 0.06, height, Math.sin(angle) * 0.06],
      ], 0.007, [0, 0, 0], { segments: 10, radialSegments: 5, cast: false });
    }
  }

  build() {
    this.scene.add(this.root);
    this._buildMaterials();
    this._buildShell();
    this._ceilingLamp();
    this._wallDecor();
    this._door();
    this._lanterns();
    this._buildSofa();
    this._buildCoffeeTable();
    this._buildSideTable();
    this._buildDesk();
    this._buildTvUnit();
    this._buildShelf();
    this._plants();

    // soft global fill so shadows never go to pure black
    const LM = EXPERIENCE_CONFIG.lighting;
    this.lights.ambient = new THREE.AmbientLight(LM.ambient.color, LM.ambient.intensity);
    this.lights.hemi = new THREE.HemisphereLight(LM.hemi.sky, LM.hemi.ground, LM.hemi.intensity);
    this.lights.window = new THREE.DirectionalLight(LM.window.color, LM.window.intensity);
    this.lights.window.position.set(-1.8, 3.0, -6.0);
    this.lights.window.target.position.set(0.2, 1.0, 0.2);
    this.lights.fill = new THREE.DirectionalLight(LM.fill.color, LM.fill.intensity);
    this.lights.fill.position.set(2.8, 4.8, 5.5);
    this.lights.fill.target.position.set(0, 0.8, -1.5);
    // soft warm bounce lights make the wood sheen and the room feel inhabited
    this.lights.warmBounce = new THREE.PointLight(LM.warmBounce.color, LM.warmBounce.intensity, LM.warmBounce.distance, 2);
    this.lights.warmBounce.position.set(...LM.warmBounce.position);
    this.lights.warmRim = new THREE.PointLight(LM.warmRim.color, LM.warmRim.intensity, LM.warmRim.distance, 2);
    this.lights.warmRim.position.set(...LM.warmRim.position);
    this.scene.add(
      this.lights.ambient, this.lights.hemi, this.lights.window, this.lights.window.target,
      this.lights.fill, this.lights.fill.target, this.lights.warmBounce, this.lights.warmRim,
    );

    this.setLampLevel(this.lampLevel, this.lampOn);
    return {
      root: this.root,
      interactives: this.interactives,
      interactiveMeshes: this.interactiveMeshes,
      proxies: this.proxies,
      fogMesh: this.fogMesh,
      lights: this.lights,
      mats: this.mats,
      tvScreen: this.tvScreen,
      computerScreen: this.computerScreen,
      update: (t, info) => this.update(t, info),
      setLampLevel: (level, on = this.lampOn) => this.setLampLevel(level, on),
    };
  }

  setLampLevel(level, on = this.lampOn) {
    this.lampLevel = Math.max(0, Math.min(1.5, Number(level) || 0));
    this.lampOn = !!on;
    const effective = this.lampOn ? this.lampLevel : 0;
    if (this.lights.lamp) this.lights.lamp.intensity = 6.6 * effective;
    if (this.mats.lampShade) {
      this.mats.lampShade.emissiveIntensity = 0.05 + effective * 0.92;
      this.mats.lampShade.opacity = 0.82 + 0.18 * Math.min(1, effective);
    }
    if (this.mats.lampBulb) this.mats.lampBulb.emissiveIntensity = 0.1 + effective * 2.4;
  }

  update(t, info = {}) {
    if (this.tvScreen) this.tvScreen.draw(t, info);
  }

  // ---------- furniture ----------

  _buildSofa() {
    const g = new THREE.Group();
    g.name = "Sofa";
    g.position.set(-2.72, 0, 0.16);
    this.root.add(g);
    // legs
    for (const [x, z] of [[-0.34, -1.03], [0.28, -1.03], [-0.34, 1.03], [0.28, 1.03]]) {
      box(g, this.mats.woodDark, [0.075, 0.16, 0.075], [x, 0.08, z]);
    }
    rbox(g, this.mats.sofa, [0.94, 0.28, 2.42], 0.08, [-0.06, 0.3, 0], { segments: 4 });
    rbox(g, this.mats.sofa, [0.26, 0.64, 2.42], 0.09, [-0.51, 0.75, 0], { segments: 4 });
    // armrests
    for (const z of [-1.22, 1.22]) rbox(g, this.mats.sofa, [0.9, 0.34, 0.2], 0.08, [-0.06, 0.65, z], { segments: 4 });
    // seat cushions
    for (const z of [-0.79, 0, 0.79]) rbox(g, this.mats.sofaLight, [0.76, 0.19, 0.75], 0.06, [0.13, 0.53, z], { segments: 4 });
    // back cushions
    for (const z of [-0.79, 0, 0.79]) {
      rbox(g, this.mats.sofaLight, [0.17, 0.51, 0.72], 0.06, [-0.32, 0.83, z], { rotation: [0, 0, 0.13], segments: 4 });
    }
    // throw cushions
    rbox(g, this.mats.cushion, [0.18, 0.45, 0.46], 0.09, [-0.13, 0.87, -0.78], { rotation: [0.2, 0.1, -0.11], segments: 4 });
    rbox(g, this.mats.cushionOlive, [0.17, 0.41, 0.43], 0.085, [-0.14, 0.82, 0.5], { rotation: [-0.16, -0.16, 0.1], segments: 4 });
    // knit throw over the near arm and seat
    rbox(g, this.mats.blanket, [0.58, 0.035, 0.52], 0.02, [0.23, 0.645, 0.72], { rotation: [0.05, 0, 0.02] });
    rbox(g, this.mats.blanket, [0.035, 0.34, 0.5], 0.016, [0.515, 0.47, 0.72], { rotation: [0.03, 0, 0.03] });
    // lace runner along the backrest top
    const lace = new THREE.MeshBasicMaterial({ map: makeLaceTexture(), transparent: true, opacity: 0.86, side: THREE.DoubleSide });
    const laceTop = plane(g, lace, [0.44, 0.19], [-0.5, 1.083, 0.36], { rotation: [-PI / 2, 0, 0], cast: false });
    laceTop.renderOrder = 2;
  }

  _buildCoffeeTable() {
    const g = new THREE.Group();
    g.name = "CoffeeTable";
    g.position.set(0, 0, 0.81);
    this.root.add(g);
    rbox(g, this.mats.wood, [1.7, 0.085, 0.94], 0.028, [0, 0.535, 0], { segments: 3 });
    for (const [x, z] of [[-0.74, -0.37], [0.74, -0.37], [-0.74, 0.37], [0.74, 0.37]]) {
      box(g, this.mats.woodDark, [0.082, 0.49, 0.082], [x, 0.245, z]);
    }
    box(g, this.mats.wood, [1.45, 0.04, 0.74], [0, 0.17, 0], { receive: true });
    // keepsakes on the lower shelf
    box(g, this.mats.paperDark, [0.4, 0.035, 0.3], [-0.32, 0.208, 0], { rotation: [0, 0.07, 0] });
    box(g, this.mats.bookBlue, [0.36, 0.04, 0.27], [-0.3, 0.245, 0.01], { rotation: [0, -0.05, 0] });
    rbox(g, this.mats.pot, [0.38, 0.19, 0.3], 0.04, [0.36, 0.29, 0.02]);
    // basket-ish box
    box(g, this.mats.wicker || this.mats.woodLight, [0.39, 0.2, 0.31], [0.36, 0.29, 0.02], { receive: true });

    const top = 0.585;
    // bowl of oranges
    const bowlG = new THREE.Group();
    bowlG.position.set(0.10, top, 0.15);
    g.add(bowlG);
    const bowlMat = this.mats.ceramicBlue;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.11, 0.09, 28, 1, true), bowlMat);
    bowl.material = bowlMat.clone();
    bowl.material.side = THREE.DoubleSide;
    bowl.position.y = 0.05;
    bowl.castShadow = true;
    bowlG.add(bowl);
    cyl(bowlG, bowlMat, 0.12, 0.11, 0.014, [0, 0.008, 0], { segments: 28 });
    const orangePositions = [[0, 0.105, 0], [0.095, 0.105, 0.04], [-0.09, 0.105, 0.025], [0.03, 0.105, -0.1], [-0.04, 0.105, 0.095], [0.025, 0.19, 0.01]];
    orangePositions.forEach((p, i) => sphere(bowlG, i % 2 ? this.mats.orange : this.mats.orangeLight, 0.063, p, { widthSegments: 20, heightSegments: 14 }));
    // a leaves sprig behind the oranges
    const sprig = new THREE.Group();
    sprig.position.set(0.08, 0.18, -0.05);
    bowlG.add(sprig);
    for (let i = 0; i < 4; i++) {
      const leaf = plane(sprig, this.mats.leafDark, [0.06, 0.14], [i * 0.025 - 0.04, 0.09, i * 0.012 - 0.03], { rotation: [0.15, i * 0.4, 0.5 - i * 0.23], cast: false });
      leaf.material = this.mats.leafDark;
    }

    // red snack box
    rbox(g, this.mats.accent, [0.18, 0.055, 0.12], 0.012, [-0.55, top + 0.028, 0.21], { rotation: [0, 0.12, 0] });
    // little red paper label
    plane(g, new THREE.MeshBasicMaterial({ color: "#d7b377" }), [0.1, 0.025], [-0.55, top + 0.058, 0.21], { rotation: [-PI / 2, 0.12, 0], cast: false });

    // cups
    this._cup(g, [0.14, top, 0.15], 0.05, 0.075);
    this._cup(g, [0.62, top, 0.075], 0.05, 0.075);
    // teapot-ish small jug
    cyl(g, this.mats.ceramic, 0.065, 0.08, 0.12, [0.45, top + 0.06, 0.15], { segments: 24 });
    torus(g, this.mats.ceramic, 0.055, 0.012, [0.56, top + 0.075, 0.15], { rotation: [0, 0, -0.3] });
    cyl(g, this.mats.ceramic, 0.022, 0.04, 0.07, [0.39, top + 0.16, 0.15], { rotation: [0, 0, -0.45], segments: 16 });

    // folded newspaper and remote
    plane(g, new THREE.MeshStandardMaterial({ map: makeNewspaperTexture(), roughness: 0.93 }), [0.36, 0.245], [0.43, top + 0.006, 0.29], { rotation: [-PI / 2, 0, -0.11], cast: false });
    rbox(g, this.mats.charcoal, [0.06, 0.018, 0.21], 0.02, [0.68, top + 0.012, 0.24], { rotation: [0, 0.22, 0] });
    for (let i = 0; i < 5; i++) {
      rbox(g, this.mats.beigeDark, [0.016, 0.008, 0.014], 0.003, [0.681, top + 0.024, 0.16 + i * 0.035], { rotation: [0, 0.22, 0], cast: false });
    }
    box(g, this.mats.beigePlastic, [0.1, 0.02, 0.12], [-0.15, top + 0.01, 0.29], { rotation: [0, -0.3, 0] });
    this._buildAlbum();
    this._buildHandkerchief();
    this._buildBooks();
  }

  _cup(parent, pos, r = 0.045, h = 0.07) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    parent.add(g);
    const mat = this.mats.ceramic.clone();
    mat.side = THREE.DoubleSide;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.82, h, 24, 1, true), mat);
    cup.position.y = h / 2;
    cup.castShadow = true;
    g.add(cup);
    cyl(g, mat, r * 0.82, r * 0.82, 0.008, [0, 0.005, 0], { segments: 24, cast: false });
    // dark tea surface
    cyl(g, this.mats.woodDark, r * 0.8, r * 0.8, 0.004, [0, h - 0.012, 0], { segments: 20, cast: false });
    torus(g, this.mats.ceramic, r * 0.52, 0.007, [r + 0.022, h * 0.54, 0], { rotation: [0, 0, -PI / 2], arc: PI * 1.35, cast: false });
  }

  _buildAlbum() {
    const g = this._interactive("album");
    g.position.set(-0.47, 0.59, 0.66);
    g.rotation.y = -0.13;
    rbox(g, this.mats.accentDark, [0.38, 0.022, 0.295], 0.006, [0, 0.011, 0]);
    box(g, this.mats.paper, [0.355, 0.028, 0.27], [0, 0.034, 0], { cast: false });
    box(g, this.mats.paperDark, [0.357, 0.006, 0.272], [0, 0.049, 0], { cast: false });
    plane(g, new THREE.MeshStandardMaterial({ map: makeAlbumCoverTexture(), roughness: 0.86 }), [0.38, 0.295], [0, 0.055, 0], { rotation: [-PI / 2, 0, 0], cast: false, receive: true });
    // brass corners
    for (const [x, z] of [[-0.166, -0.125], [0.166, -0.125], [-0.166, 0.125], [0.166, 0.125]]) {
      box(g, this.mats.brass, [0.036, 0.009, 0.036], [x, 0.057, z], { cast: false });
    }
    this._hitProxy(g, [0.46, 0.14, 0.38], [0, 0.05, 0]);
    this._register("album", g);
  }

  _buildHandkerchief() {
    const g = this._interactive("handkerchief");
    g.position.set(0.0, 0.588, 0.55);
    g.rotation.y = 0.17;
    const geo = new THREE.PlaneGeometry(0.36, 0.26, 14, 10);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      p.setZ(i, Math.sin(x * 28) * 0.013 + Math.cos(y * 34 + x * 12) * 0.009 + (x > 0 ? 0.006 : -0.004));
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: makeHandkerchiefTexture(), color: "#bbb3a3", roughness: 0.97, side: THREE.DoubleSide }));
    mesh.rotation.x = -PI / 2;
    mesh.position.y = 0.012;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    // a folded triangle from the same cloth
    const foldGeo = new THREE.PlaneGeometry(0.17, 0.15, 6, 6);
    const fp = foldGeo.attributes.position;
    for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 55) * 0.009);
    foldGeo.computeVertexNormals();
    const fold = new THREE.Mesh(foldGeo, new THREE.MeshStandardMaterial({ map: makeHandkerchiefTexture(), color: "#b6ae9e", roughness: 0.97, side: THREE.DoubleSide }));
    fold.rotation.set(-PI / 2, 0, 0.26);
    fold.position.set(0.09, 0.022, -0.02);
    fold.castShadow = true;
    g.add(fold);
    this._hitProxy(g, [0.44, 0.08, 0.33], [0, 0.03, 0]);
    this._register("handkerchief", g);
  }

  _buildBooks() {
    const g = this._interactive("books");
    g.position.set(0.48, 0.59, 0.55);
    // book one
    const b1 = new THREE.Group();
    b1.rotation.y = -0.05;
    g.add(b1);
    rbox(b1, this.mats.bookGreen, [0.34, 0.018, 0.25], 0.004, [0, 0.01, 0]);
    box(b1, this.mats.paper, [0.315, 0.037, 0.228], [0, 0.037, 0], { cast: false });
    rbox(b1, this.mats.bookGreen, [0.34, 0.018, 0.25], 0.004, [0, 0.065, 0]);
    plane(b1, new THREE.MeshStandardMaterial({ map: makeBookCoverTexture(), roughness: 0.86 }), [0.34, 0.25], [0, 0.075, 0], { rotation: [-PI / 2, 0, 0], cast: false });
    // book two, a smaller reddish volume
    const b2 = new THREE.Group();
    b2.position.set(0.02, 0.045, 0.01);
    b2.rotation.y = 0.18;
    g.add(b2);
    rbox(b2, this.mats.bookRed, [0.29, 0.016, 0.215], 0.004, [0, 0.058, 0]);
    box(b2, this.mats.paper, [0.27, 0.028, 0.195], [0, 0.078, 0], { cast: false });
    rbox(b2, this.mats.bookRed, [0.29, 0.016, 0.215], 0.004, [0, 0.1, 0]);
    plane(b2, new THREE.MeshBasicMaterial({ color: "#d5b47f" }), [0.12, 0.028], [0, 0.109, 0], { rotation: [-PI / 2, 0.18, 0], cast: false });
    box(g, this.mats.gold, [0.018, 0.007, 0.16], [-0.05, 0.105, 0.17], { rotation: [0.01, 0.35, 0], cast: false });
    this._hitProxy(g, [0.42, 0.16, 0.32], [0, 0.08, 0]);
    this._register("books", g);
  }

  _buildSideTable() {
    const g = new THREE.Group();
    g.name = "SideTable";
    g.position.set(-1.98, 0, -1.48);
    this.root.add(g);
    rbox(g, this.mats.wood, [0.68, 0.055, 0.56], 0.018, [0, 0.655, 0], { segments: 3 });
    for (const [x, z] of [[-0.27, -0.2], [0.27, -0.2], [-0.27, 0.2], [0.27, 0.2]]) {
      box(g, this.mats.woodDark, [0.06, 0.63, 0.06], [x, 0.315, z]);
    }
    box(g, this.mats.wood, [0.54, 0.035, 0.42], [0, 0.21, 0], { receive: true });
    // cassette tapes on the lower shelf
    for (let i = 0; i < 4; i++) {
      rbox(g, i % 2 ? this.mats.charcoal : this.mats.beigeDark, [0.11, 0.018, 0.07], 0.007, [-0.18 + i * 0.12, 0.24, 0.02], { rotation: [0, 0.07 * (i - 1), 0] });
    }
    // small candle on the table
    cyl(g, this.mats.brass, 0.055, 0.065, 0.018, [-1.96, 0.696, -1.24], { segments: 24 });
    cyl(g, this.mats.candle, 0.032, 0.036, 0.15, [-1.96, 0.775, -1.24], { segments: 20 });

    // ---- photo frame (interactive) ----
    const photo = this._interactive("photo");
    photo.position.set(-1.79, 0.684, -1.4);
    photo.rotation.set(-0.1, 0.31, 0);
    // stand
    box(photo, this.mats.woodDark, [0.045, 0.2, 0.016], [0, 0.1, -0.075], { rotation: [0.32, 0, 0] });
    rbox(photo, this.mats.woodDark, [0.28, 0.235, 0.024], 0.008, [0, 0.125, 0]);
    box(photo, this.mats.paperDark, [0.24, 0.195, 0.006], [0, 0.132, 0.0135], { cast: false });
    const photoMat = new THREE.MeshStandardMaterial({ map: loadTexture("assets/photos/old-town-01.jpg"), roughness: 0.82 });
    plane(photo, photoMat, [0.215, 0.145], [0, 0.136, 0.018], { cast: false });
    // thin brass inner trim
    box(photo, this.mats.brass, [0.235, 0.012, 0.012], [0, 0.254, 0.02], { cast: false });
    box(photo, this.mats.brass, [0.235, 0.012, 0.012], [0, 0.022, 0.02], { cast: false });
    this._hitProxy(photo, [0.32, 0.3, 0.14], [0, 0.125, 0.015]);
    this._register("photo", photo);

    // ---- table lamp (interactive) ----
    const lamp = this._interactive("deskLamp");
    lamp.position.set(-2.12, 0.686, -1.49);
    cyl(lamp, this.mats.brass, 0.045, 0.098, 0.035, [0, 0.0175, 0], { segments: 28 });
    cyl(lamp, this.mats.brass, 0.012, 0.015, 0.43, [0, 0.25, 0], { segments: 14 });
    sphere(lamp, this.mats.brass, 0.034, [0, 0.16, 0]);
    cyl(lamp, this.mats.brass, 0.045, 0.055, 0.03, [0, 0.465, 0], { segments: 20 });
    // shade: slightly flared, open cylinder
    const shadeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.205, 0.25, 36, 1, true), this.mats.lampShade);
    shadeMesh.position.set(0, 0.59, 0);
    shadeMesh.castShadow = false;
    shadeMesh.receiveShadow = false;
    lamp.add(shadeMesh);
    const rim = torus(lamp, this.mats.brass, 0.204, 0.008, [0, 0.465, 0], { rotation: [PI / 2, 0, 0], cast: false });
    rim.castShadow = false;
    sphere(lamp, this.mats.lampBulb, 0.056, [0, 0.56, 0], { widthSegments: 16, heightSegments: 12, cast: false });
    // soft glow sprite at the bulb
    const glowMat = new THREE.MeshBasicMaterial({ color: "#ffd399", transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    plane(lamp, glowMat, [0.5, 0.5], [0, 0.6, 0.13], { cast: false, receive: false });
    const light = new THREE.PointLight(0xffc27b, 8.5, 4.6, 2);
    light.position.set(0, 0.59, 0.02);
    lamp.add(light);
    this.lights.lamp = light;
    this._hitProxy(lamp, [0.42, 0.86, 0.42], [0, 0.43, 0]);
    this._register("deskLamp", lamp);
  }

  _buildDesk() {
    const g = new THREE.Group();
    g.name = "Desk";
    g.position.set(0, 0, 0);
    this.root.add(g);
    const topY = 0.84;
    rbox(g, this.mats.wood, [1.95, 0.065, 0.64], 0.022, [0, 0.805, -2.39], { segments: 3 });
    box(g, this.mats.woodDark, [1.75, 0.085, 0.035], [0, 0.735, -2.085], { receive: true });
    // left legs
    box(g, this.mats.woodDark, [0.075, 0.8, 0.075], [-0.89, 0.4, -2.11]);
    box(g, this.mats.woodDark, [0.075, 0.8, 0.075], [-0.89, 0.4, -2.67]);
    // right drawer pedestal
    box(g, this.mats.woodDark, [0.5, 0.66, 0.57], [0.66, 0.41, -2.39]);
    for (let i = 0; i < 3; i++) {
      rbox(g, this.mats.wood, [0.43, 0.17, 0.028], 0.01, [0.66, 0.64 - i * 0.205, -2.09], { segments: 2 });
      rbox(g, this.mats.brass, [0.11, 0.016, 0.022], 0.006, [0.66, 0.65 - i * 0.205, -2.065]);
    }
    // small items on desk
    // pen cup
    cyl(g, this.mats.ceramicGreen, 0.045, 0.04, 0.1, [-0.82, topY + 0.05, -2.2], { segments: 20 });
    for (let i = 0; i < 3; i++) {
      cyl(g, i === 1 ? this.mats.accent : this.mats.black, 0.006, 0.007, 0.18, [-0.84 + i * 0.02, topY + 0.14, -2.2 + i * 0.012], { rotation: [0.08 * (i - 1), 0, 0.09 * (i - 1)], segments: 8, cast: false });
    }
    // papers on the right, partly under vase
    plane(g, new THREE.MeshStandardMaterial({ map: makeNewsletterPaper(), roughness: 0.92 }), [0.3, 0.22], [0.32, topY + 0.004, -2.2], { rotation: [-PI / 2, 0, 0.09], cast: false });
    // flower vase and plum branches
    const vase = new THREE.Group();
    vase.position.set(0.86, topY, -2.61);
    g.add(vase);
    const vmat = this.mats.ceramicGreen;
    const lathe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.24, 24), vmat);
    lathe.position.y = 0.12;
    lathe.castShadow = true;
    vase.add(lathe);
    cyl(vase, this.mats.gold, 0.05, 0.055, 0.02, [0, 0.225, 0], { segments: 20, cast: false });
    const rng = mulberry32(37);
    for (let b = 0; b < 3; b++) {
      const pts = [[0, 0.22, 0]];
      let px = 0;
      let py = 0.22;
      let pz = 0;
      for (let i = 1; i <= 4; i++) {
        px += (b - 1) * 0.075 + (rng() - 0.5) * 0.09;
        py += 0.16 + rng() * 0.08;
        pz += (rng() - 0.5) * 0.08;
        pts.push([px, py, pz]);
      }
      tube(vase, this.mats.woodDark, pts, 0.006, [0, 0, 0], { segments: 20, radialSegments: 5 });
      for (let k = 0; k < 4; k++) {
        const p = pts[1 + Math.floor(rng() * 4)];
        const blossom = sphere(vase, this.mats.cushion, 0.016 + rng() * 0.008, [p[0] + (rng() - 0.5) * 0.07, p[1] + (rng() - 0.5) * 0.08, p[2] + (rng() - 0.5) * 0.07], { widthSegments: 10, heightSegments: 8, cast: false });
        blossom.material = this.mats.cushion;
      }
    }
    // tea tin
    cyl(g, this.mats.accent, 0.045, 0.045, 0.105, [-0.56, topY + 0.052, -2.6], { segments: 20 });
    cyl(g, this.mats.gold, 0.046, 0.046, 0.008, [-0.56, topY + 0.108, -2.6], { segments: 20, cast: false });

    // chair, tucked under the desk
    const chair = new THREE.Group();
    chair.position.set(-0.18, 0, -1.79);
    g.add(chair);
    rbox(chair, this.mats.woodDark, [0.43, 0.055, 0.43], 0.025, [0, 0.48, 0], { segments: 3 });
    for (const [x, z] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) {
      box(chair, this.mats.woodDark, [0.05, 0.47, 0.05], [x, 0.235, z]);
    }
    box(chair, this.mats.woodDark, [0.43, 0.055, 0.055], [0, 0.925, 0.2], { receive: true });
    for (const x of [-0.17, 0.17]) {
      box(chair, this.mats.woodDark, [0.05, 0.47, 0.05], [x, 0.71, 0.2]);
      box(chair, this.mats.woodDark, [0.035, 0.47, 0.035], [x * 0.65, 0.7, 0.21], { rotation: [0.05, 0, 0] });
    }
    box(chair, this.mats.woodDark, [0.34, 0.13, 0.032], [0, 0.82, 0.2], { receive: true });
    box(chair, this.mats.cushionOlive, [0.37, 0.035, 0.36], [0, 0.52, 0], { receive: true });

    this._buildComputer();
  }

  _buildComputer() {
    const g = this._interactive("computer");
    g.position.set(-0.24, 0.838, -2.52);
    // CRT stand and body
    rbox(g, this.mats.beigeDark, [0.33, 0.035, 0.27], 0.012, [0, 0.018, 0.0], { segments: 2 });
    rbox(g, this.mats.beigeDark, [0.18, 0.075, 0.18], 0.02, [0, 0.06, -0.01], { segments: 2 });
    rbox(g, this.mats.beigePlastic, [0.6, 0.47, 0.42], 0.055, [0, 0.335, -0.04], { segments: 4 });
    rbox(g, this.mats.beigePlastic, [0.63, 0.5, 0.045], 0.025, [0, 0.335, 0.185], { segments: 3 });
    // vents on the top
    for (let i = 0; i < 7; i++) box(g, this.mats.beigeDark, [0.05, 0.005, 0.012], [-0.2 + i * 0.065, 0.573, -0.06], { cast: false });
    // screen
    this.computerScreen = createComputerScreen(this.content.profile || {});
    const screen = plane(g, new THREE.MeshBasicMaterial({ map: this.computerScreen.texture }), [0.455, 0.335], [-0.035, 0.35, 0.211], { cast: false, receive: false });
    screen.material.color.setScalar(1.08);
    // power LED
    sphere(g, new THREE.MeshBasicMaterial({ color: "#86c980" }), 0.011, [0.255, 0.15, 0.211], { widthSegments: 10, heightSegments: 8, cast: false });
    // power button
    rbox(g, this.mats.beigeDark, [0.05, 0.022, 0.02], 0.005, [0.245, 0.2, 0.21], { segments: 2, cast: false });
    // keyboard
    rbox(g, this.mats.beigePlastic, [0.54, 0.024, 0.195], 0.01, [0, 0.012, 0.345], { segments: 2 });
    plane(g, new THREE.MeshStandardMaterial({ map: makeKeyboardTexture(), roughness: 0.8 }), [0.5, 0.165], [0, 0.025, 0.343], { rotation: [-PI / 2, 0, 0], cast: false, receive: true });
    // mouse + cable
    const mouse = sphere(g, this.mats.beigePlastic, 0.05, [0.385, 0.022, 0.36], { scale: [0.75, 0.42, 1.15], widthSegments: 16, heightSegments: 10 });
    mouse.castShadow = true;
    tube(g, this.mats.black, [[0.385, 0.026, 0.39], [0.38, 0.03, 0.45], [0.3, 0.03, 0.43], [0.28, 0.035, 0.3]], 0.004, [0, 0, 0], { segments: 18, radialSegments: 5, cast: false });
    // floppy disk
    box(g, this.mats.bookBlue, [0.1, 0.008, 0.095], [-0.46, 0.008, 0.27], { rotation: [0, 0.16, 0], cast: false });
    box(g, this.mats.white, [0.06, 0.009, 0.04], [-0.46, 0.012, 0.256], { rotation: [0, 0.16, 0], cast: false });
    // blue screen glow
    const glow = new THREE.PointLight(0x6e9be0, 1.2, 2.7, 2);
    glow.position.set(0, 0.36, 0.5);
    g.add(glow);
    this.lights.computer = glow;
    this._hitProxy(g, [0.74, 0.78, 0.84], [0.08, 0.38, 0.2]);
    this._register("computer", g);
  }

  _buildTvUnit() {
    const cab = new THREE.Group();
    cab.name = "TvCabinet";
    this.root.add(cab);
    // cabinet body
    rbox(cab, this.mats.wood, [0.68, 0.65, 1.96], 0.025, [2.8, 0.4, -0.68], { segments: 3 });
    rbox(cab, this.mats.woodLight, [0.75, 0.055, 2.04], 0.018, [2.79, 0.74, -0.68], { segments: 3 });
    for (const z of [-1.56, 0.12]) {
      for (const x of [2.58, 3.06]) box(cab, this.mats.woodDark, [0.085, 0.12, 0.085], [x, 0.06, z]);
    }
    // doors and handles
    for (const [zc, w] of [[-1.16, 0.8], [-0.26, 0.8]]) {
      rbox(cab, this.mats.woodDark, [0.03, 0.54, w], 0.012, [2.45, 0.39, zc], { segments: 2 });
      rbox(cab, this.mats.wood, [0.018, 0.44, w - 0.1], 0.01, [2.43, 0.39, zc], { segments: 2 });
      rbox(cab, this.mats.brass, [0.022, 0.035, 0.11], 0.008, [2.416, 0.49, zc + (zc < -0.5 ? 0.27 : -0.27)]);
    }
    // open cubby with tapes and books
    box(cab, this.mats.woodDark, [0.02, 0.54, 0.36], [2.45, 0.39, 0.09], { cast: false });
    for (let i = 0; i < 5; i++) box(cab, i % 2 ? this.mats.paper : this.mats.charcoal, [0.02, 0.2 + (i % 3) * 0.03, 0.045], [2.455, 0.38, 0.0 + i * 0.04]);
    rbox(cab, this.mats.bookGreen, [0.3, 0.045, 0.12], 0.01, [2.57, 0.69, -0.63], { rotation: [0, 0.06, 0] });

    // ---- TV ----
    const tv = this._interactive("tv");
    tv.position.set(2.47, 0.768, -0.97);
    tv.rotation.y = -1.03;
    rbox(tv, this.mats.black, [0.72, 0.05, 0.37], 0.02, [0, 0.025, 0.04], { segments: 2 });
    rbox(tv, this.mats.tvBody, [0.85, 0.61, 0.5], 0.06, [0, 0.36, -0.04], { segments: 4 });
    rbox(tv, this.mats.tvBezel, [0.88, 0.64, 0.055], 0.035, [0, 0.36, 0.18], { segments: 3 });
    // inset dark screen border
    rbox(tv, this.mats.black, [0.635, 0.478, 0.025], 0.025, [-0.075, 0.365, 0.199], { segments: 3, cast: false });
    this.tvScreen = createTvScreen();
    const tvScreenMat = new THREE.MeshBasicMaterial({ map: this.tvScreen.texture });
    tvScreenMat.color.setScalar(1.1);
    const screen = plane(tv, tvScreenMat, [0.575, 0.425], [-0.075, 0.365, 0.216], { cast: false, receive: false });
    // right control strip
    box(tv, this.mats.tvBezel, [0.17, 0.49, 0.014], [0.31, 0.36, 0.212], { cast: false });
    for (const y of [0.52, 0.42]) {
      cyl(tv, this.mats.charcoal, 0.021, 0.023, 0.02, [0.31, y, 0.225], { rotation: [PI / 2, 0, 0], segments: 18, cast: false });
      cyl(tv, this.mats.metal, 0.009, 0.009, 0.024, [0.31, y, 0.23], { rotation: [PI / 2, 0, 0], segments: 12, cast: false });
    }
    // speaker grille slots
    for (let i = 0; i < 6; i++) {
      box(tv, this.mats.black, [0.11, 0.008, 0.008], [0.31, 0.345 - i * 0.022, 0.222], { cast: false });
    }
    sphere(tv, new THREE.MeshBasicMaterial({ color: "#cf5942" }), 0.008, [0.362, 0.175, 0.222], { widthSegments: 10, heightSegments: 8, cast: false });
    // little brand badge
    box(tv, this.mats.brass, [0.09, 0.014, 0.008], [-0.075, 0.63, 0.212], { cast: false });
    // antenna
    tube(tv, this.mats.metalDark, [[-0.12, 0.66, -0.15], [-0.23, 0.82, -0.22], [-0.35, 1.0, -0.25]], 0.006, [0, 0, 0], { segments: 12, radialSegments: 5 });
    tube(tv, this.mats.metalDark, [[0.12, 0.66, -0.15], [0.23, 0.82, -0.22], [0.35, 1.0, -0.25]], 0.006, [0, 0, 0], { segments: 12, radialSegments: 5 });
    // lace doily on top
    plane(tv, new THREE.MeshBasicMaterial({ map: makeLaceTexture(), transparent: true, opacity: 0.9, side: THREE.DoubleSide }), [0.38, 0.25], [0, 0.673, -0.07], { rotation: [-PI / 2, 0, 0.06], cast: false });
    // TV's blue glow
    const tvGlow = new THREE.PointLight(0x6f9fe8, 3.4, 3.5, 2);
    tvGlow.position.set(-0.06, 0.39, 0.56);
    tv.add(tvGlow);
    this.lights.tv = tvGlow;
    this._hitProxy(tv, [1.05, 0.86, 0.75], [0, 0.37, 0.12]);
    this._register("tv", tv);

    // ---- stereo recorder / speaker (interactive) ----
    const sp = this._interactive("speaker");
    sp.position.set(2.4, 0.77, 0.03);
    sp.rotation.y = -1.02;
    rbox(sp, this.mats.charcoal, [0.56, 0.29, 0.17], 0.035, [0, 0.16, 0], { segments: 4 });
    rbox(sp, this.mats.wheel, [0.57, 0.035, 0.18], 0.018, [0, 0.315, 0], { segments: 3 });
    // speakers
    for (const x of [-0.185, 0.185]) {
      cyl(sp, this.mats.black, 0.1, 0.1, 0.02, [x, 0.155, 0.088], { rotation: [PI / 2, 0, 0], segments: 32, cast: false });
      torus(sp, this.mats.metalDark, 0.088, 0.012, [x, 0.155, 0.1], { rotation: [0, 0, 0], cast: false });
      cyl(sp, this.mats.charcoal, 0.056, 0.056, 0.018, [x, 0.155, 0.104], { rotation: [PI / 2, 0, 0], segments: 24, cast: false });
      cyl(sp, this.mats.wheel, 0.018, 0.018, 0.02, [x, 0.155, 0.11], { rotation: [PI / 2, 0, 0], segments: 16, cast: false });
    }
    // cassette window
    rbox(sp, this.mats.black, [0.18, 0.09, 0.014], 0.008, [0, 0.2, 0.09], { segments: 2, cast: false });
    rbox(sp, this.mats.beigeDark, [0.125, 0.06, 0.012], 0.006, [0, 0.2, 0.099], { segments: 2, cast: false });
    for (const x of [-0.037, 0.037]) cyl(sp, this.mats.black, 0.018, 0.018, 0.012, [x, 0.2, 0.108], { rotation: [PI / 2, 0, 0], segments: 16, cast: false });
    // buttons row
    for (let i = 0; i < 6; i++) {
      rbox(sp, i === 0 ? this.mats.accent : this.mats.beigeDark, [0.036, 0.025, 0.014], 0.004, [-0.13 + i * 0.052, 0.1, 0.091], { segments: 2, cast: false });
    }
    // handle
    torus(sp, this.mats.metalDark, 0.18, 0.013, [0, 0.35, 0], { rotation: [0, 0, 0], arc: PI, cast: false });
    // little LED
    sphere(sp, new THREE.MeshBasicMaterial({ color: "#df6748" }), 0.008, [-0.245, 0.285, 0.09], { widthSegments: 8, heightSegments: 6, cast: false });
    this._hitProxy(sp, [0.62, 0.44, 0.3], [0, 0.2, 0.02]);
    this._register("speaker", sp);

    // small branch vase on the cabinet
    const vase = new THREE.Group();
    vase.position.set(2.93, 0.77, -1.55);
    this.root.add(vase);
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.065, 0.2, 20), this.mats.ceramicBlue);
    v.position.y = 0.1;
    v.castShadow = true;
    vase.add(v);
    const rng = mulberry32(77);
    for (let b = 0; b < 2; b++) {
      const pts = [];
      for (let i = 0; i <= 4; i++) pts.push([(i / 4) * (b ? 0.16 : -0.1) + (rng() - 0.5) * 0.05, 0.18 + i * 0.12, (rng() - 0.5) * 0.09]);
      tube(vase, this.mats.woodDark, pts, 0.005, [0, 0, 0], { segments: 16, radialSegments: 5, cast: false });
      for (let k = 0; k < 3; k++) sphere(vase, this.mats.cushion, 0.017, [pts[2 + k % 2][0] + (rng() - 0.5) * 0.07, pts[2 + k % 2][1] + rng() * 0.12, pts[2 + k % 2][2]], { widthSegments: 8, heightSegments: 6, cast: false });
    }
  }

  _buildShelf() {
    const g = new THREE.Group();
    g.name = "WallShelf";
    this.root.add(g);
    rbox(g, this.mats.wood, [0.27, 0.035, 1.95], 0.012, [3.075, 2.14, -0.66], { segments: 2 });
    for (const z of [-1.36, -0.66, 0.04]) {
      box(g, this.mats.woodDark, [0.22, 0.045, 0.045], [3.09, 2.02, z]);
      tube(g, this.mats.woodDark, [[3.18, 1.95, z], [3.12, 2.0, z], [3.0, 2.125, z]], 0.02, [0, 0, 0], { segments: 4, radialSegments: 4 });
    }
    // row of books
    const bookMats = [this.mats.bookGreen, this.mats.bookMustard, this.mats.bookRed, this.mats.bookBrown, this.mats.bookBlue, this.mats.paperDark, this.mats.bookGreen, this.mats.bookMustard];
    const heights = [0.3, 0.26, 0.33, 0.28, 0.31, 0.25, 0.29, 0.32];
    let z = -1.23;
    bookMats.forEach((m, i) => {
      box(g, m, [0.18, heights[i], 0.055], [3.065, 2.16 + heights[i] / 2, z]);
      box(g, this.mats.paper, [0.165, 0.012, 0.046], [3.06, 2.16 + heights[i] - 0.01, z], { cast: false });
      z += 0.073 + (i === 3 ? 0.03 : 0);
    });
    // small stack lying flat — an extra interactive gallery entrance ("书架上的画册")
    const shelfBooks = this._interactive("shelfBooks");
    for (let i = 0; i < 3; i++) rbox(shelfBooks, i % 2 ? this.mats.bookBrown : this.mats.bookBlue, [0.18, 0.032, 0.25], 0.008, [3.065, 2.18 + i * 0.035, -1.42]);
    this._hitProxy(shelfBooks, [0.30, 0.19, 0.33], [3.065, 2.232, -1.42]);
    this._register("shelfBooks", shelfBooks);
    // small framed picture
    const frame = new THREE.Group();
    frame.position.set(2.94, 2.3, 0.07);
    frame.rotation.y = -PI / 2;
    g.add(frame);
    rbox(frame, this.mats.woodDark, [0.21, 0.16, 0.02], 0.006, [0, 0, 0]);
    plane(frame, new THREE.MeshStandardMaterial({ map: loadTexture("assets/photos/home-03.jpg"), roughness: 0.88 }), [0.16, 0.11], [0, 0, 0.012], { cast: false });
    box(frame, this.mats.woodDark, [0.24, 0.12, 0.03], [0, -0.11, 0], { rotation: [0, 0, 0], cast: false });
    // trailing pothos
    const potG = new THREE.Group();
    potG.position.set(3.02, 2.16, 0.2);
    g.add(potG);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.13, 20), this.mats.potRed);
    pot.position.y = 0.065;
    pot.castShadow = true;
    potG.add(pot);
    cyl(potG, this.mats.soil, 0.084, 0.084, 0.01, [0, 0.134, 0], { segments: 20, cast: false });
    const rng = mulberry32(13);
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const side = i % 3 === 0 ? -1 : 1;
      const leaf = sphere(potG, i % 2 ? this.mats.leaf : this.mats.leafLight, 0.055, [side * (0.04 + t * 0.14 + rng() * 0.04), 0.16 + rng() * 0.24 - (i > 7 ? t * 0.42 : 0), (rng() - 0.5) * 0.25 + (i > 7 ? -t * 0.44 : 0)], { widthSegments: 10, heightSegments: 8, scale: [1.05, 0.45, 0.72], cast: true });
      leaf.rotation.set(rng() * 0.6 - 0.3, rng() * 3, rng() * 0.8 - 0.4);
    }
    // a small round clock
    const clock = new THREE.Group();
    clock.position.set(3.19, 2.42, -0.92);
    clock.rotation.y = -PI / 2;
    g.add(clock);
    const rim = torus(clock, this.mats.woodDark, 0.115, 0.018, [0, 0, 0.012], { tubularSegments: 40 });
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.108, 36), new THREE.MeshStandardMaterial({ map: makeClockFace(), roughness: 0.83 }));
    face.position.z = 0.015;
    clock.add(face);
    box(clock, this.mats.black, [0.007, 0.072, 0.008], [0, 0.032, 0.03], { rotation: [0, 0, 0.24], cast: false });
    box(clock, this.mats.black, [0.006, 0.085, 0.008], [0.019, 0.02, 0.032], { rotation: [0, 0, -1.09], cast: false });
    sphere(clock, this.mats.brass, 0.012, [0, 0, 0.034], { widthSegments: 10, heightSegments: 8, cast: false });
  }
}

function makeNewsletterPaper() {
  return canvasTexture(
    paintCanvas(512, 380, (ctx, w, h) => {
      ctx.fillStyle = "#e4dbc5";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#3e3730";
      ctx.font = 'bold 34px "SimSun", serif';
      ctx.fillText("千禧年前要做的事", 30, 58);
      ctx.fillStyle = "#77634d";
      ctx.font = '17px "KaiTi", serif';
      ctx.fillText("1. 给老朋友写一封信。", 34, 104);
      ctx.fillText("2. 把胶卷拿去冲印。", 34, 140);
      ctx.fillText("3. 学会用鼠标画画。", 34, 176);
      ctx.fillText("4. 零点的时候，记得许愿。", 34, 212);
      ctx.fillStyle = "#a63b2c";
      ctx.font = '25px "KaiTi", serif';
      ctx.fillText("—— 林默，1999.12.31", 34, 272);
      ctx.fillStyle = "#a2927c";
      for (let i = 0; i < 7; i++) ctx.fillRect(34, 300 + i * 9, 390 - i * 29, 2);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

function makeClockFace() {
  return canvasTexture(
    paintCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#e4d9c1";
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 124, 0, 7);
      ctx.fill();
      ctx.strokeStyle = "#5f5141";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 118, 0, 7);
      ctx.stroke();
      ctx.fillStyle = "#4e4337";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = 'bold 24px "Georgia", serif';
      for (let i = 1; i <= 12; i++) {
        const a = (i / 12) * PI * 2 - PI / 2;
        ctx.fillText(String(i), w / 2 + Math.cos(a) * 92, h / 2 + Math.sin(a) * 92);
      }
      for (let i = 0; i < 60; i++) {
        if (i % 5 === 0) continue;
        const a = (i / 60) * PI * 2;
        ctx.fillStyle = "rgba(70,59,46,.55)";
        ctx.beginPath();
        ctx.arc(w / 2 + Math.cos(a) * 104, h / 2 + Math.sin(a) * 104, 2, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = "#7d2d24";
      ctx.font = 'italic 17px "KaiTi", serif';
      ctx.fillText("千禧", w / 2, h / 2 + 42);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}
