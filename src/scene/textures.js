import * as THREE from "three";

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTexture(canvas, options = {}) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = options.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.wrapS = options.wrapS ?? THREE.RepeatWrapping;
  texture.wrapT = options.wrapT ?? THREE.RepeatWrapping;
  if (options.repeat) texture.repeat.set(options.repeat[0], options.repeat[1]);
  if (options.offset) texture.offset.set(options.offset[0], options.offset[1]);
  texture.anisotropy = options.anisotropy ?? 4;
  texture.needsUpdate = true;
  return texture;
}

export function paintCanvas(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  draw(ctx, width, height);
  return canvas;
}

export function loadTexture(url, options = {}) {
  const loader = new THREE.TextureLoader();
  const texture = loader.load(url, options.onLoad, undefined, options.onError);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export function makeWoodTexture(options = {}) {
  const size = options.size ?? 512;
  const planks = options.planks ?? 5;
  const base = options.base ?? "#c8b08d";
  const dark = options.dark ?? "#8a6e52";
  const light = options.light ?? "#e1cca9";
  const vertical = options.vertical ?? false;
  const rng = mulberry32(options.seed ?? 12);
  return canvasTexture(
    paintCanvas(size, size, (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      const pw = (vertical ? w : h) / planks;
      for (let i = 0; i < planks; i++) {
        const shade = Math.floor(rng() * 22 - 11);
        ctx.fillStyle = shade > 0 ? `rgba(255,238,205,${shade / 155})` : `rgba(45,25,12,${-shade / 145})`;
        if (vertical) ctx.fillRect(i * pw, 0, pw, h);
        else ctx.fillRect(0, i * pw, w, pw);

        // long grain strokes
        const strokes = options.strokes ?? 30;
        for (let s = 0; s < strokes; s++) {
          const across = (i + rng()) * pw;
          const length = h * (0.25 + rng() * 0.75);
          const start = rng() * h * 0.5;
          ctx.beginPath();
          ctx.strokeStyle = rng() > 0.42 ? dark : light;
          ctx.globalAlpha = 0.055 + rng() * 0.11;
          ctx.lineWidth = 0.7 + rng() * 1.4;
          if (vertical) {
            ctx.moveTo(across, start);
            ctx.bezierCurveTo(across + rng() * 6 - 3, start + length * 0.35, across + rng() * 8 - 4, start + length * 0.7, across + rng() * 4 - 2, start + length);
          } else {
            ctx.moveTo(start, across);
            ctx.bezierCurveTo(start + length * 0.35, across + rng() * 6 - 3, start + length * 0.7, across + rng() * 8 - 4, start + length, across + rng() * 4 - 2);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // plank joints
        ctx.fillStyle = "rgba(34,22,13,.36)";
        if (vertical) ctx.fillRect(i * pw - 1, 0, 2, h);
        else ctx.fillRect(0, i * pw - 1, w, 2);
        // a knot or two
        if (rng() > 0.45) {
          const kx = (i + 0.25 + rng() * 0.5) * pw;
          const ky = rng() * h;
          ctx.save();
          ctx.translate(vertical ? kx : ky, vertical ? ky : kx);
          ctx.scale(vertical ? 0.5 : 1, vertical ? 1 : 0.5);
          ctx.strokeStyle = "rgba(60,37,20,.28)";
          ctx.lineWidth = 1.5;
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            ctx.ellipse(0, 0, 4 + k * 3.2, 9 + k * 5.5, rng() * 0.3, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }
        // butt joint on some planks
        if (rng() > 0.55) {
          const cut = (i + 0.2 + rng() * 0.6) * pw;
          ctx.fillStyle = "rgba(34,22,13,.3)";
          if (vertical) ctx.fillRect(cut - 1, rng() * h * 0.6, 2, 100 + rng() * 160);
          else ctx.fillRect(rng() * w * 0.6, cut - 1, 100 + rng() * 160, 2);
        }
      }
    }),
    { repeat: options.repeat ?? [1, 1], anisotropy: options.anisotropy ?? 8 }
  );
}

export function makeWallpaperTexture(options = {}) {
  const rng = mulberry32(options.seed ?? 414);
  return canvasTexture(
    paintCanvas(384, 384, (ctx, w, h) => {
      ctx.fillStyle = "#e4dbcc";
      ctx.fillRect(0, 0, w, h);
      // tiny plaster specks
      for (let i = 0; i < 700; i++) {
        ctx.fillStyle = rng() > 0.5 ? "rgba(90,74,56,.035)" : "rgba(255,248,230,.05)";
        const r = 1 + rng() * 3.2;
        ctx.beginPath();
        ctx.arc(rng() * w, rng() * h, r, 0, 7);
        ctx.fill();
      }
      // a barely-there vintage wallpaper motif
      ctx.strokeStyle = "rgba(132,112,85,.115)";
      ctx.lineWidth = 1.1;
      for (let y = 32; y < h; y += 64) {
        for (let x = 32 + (Math.floor(y / 64) % 2) * 32; x < w; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, y - 11);
          ctx.quadraticCurveTo(x + 9, y - 3, x, y + 8);
          ctx.quadraticCurveTo(x - 9, y - 3, x, y - 11);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(x, y + 1, 2.3, 0, 7);
          ctx.stroke();
        }
      }
      // faint horizontal seams
      for (let y = 96; y < h; y += 96) {
        ctx.fillStyle = "rgba(90,73,52,.035)";
        ctx.fillRect(0, y, w, 1);
      }
    }),
    { repeat: options.repeat ?? [2.4, 1.8] }
  );
}

export function makePlaidTexture(options = {}) {
  const base = options.base ?? "#b9c0bc";
  return canvasTexture(
    paintCanvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      const bands = ["rgba(45,58,64,.21)", "rgba(213,204,184,.22)", "rgba(33,44,48,.12)"];
      for (let i = 0; i < 4; i++) {
        const y = 18 + i * 64;
        ctx.fillStyle = bands[i % 3];
        ctx.fillRect(0, y, w, 16 + (i % 2) * 8);
        ctx.fillRect(y, 0, 16 + (i % 2) * 8, h);
      }
      ctx.strokeStyle = "rgba(232,223,201,.35)";
      ctx.setLineDash([2, 5]);
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 42 + i * 64);
        ctx.lineTo(w, 42 + i * 64);
        ctx.moveTo(42 + i * 64, 0);
        ctx.lineTo(42 + i * 64, h);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }),
    { repeat: options.repeat ?? [2, 2] }
  );
}

export function makeCurtainTexture(options = {}) {
  const rng = mulberry32(223);
  return canvasTexture(
    paintCanvas(256, 512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, "#b7ac94");
      grad.addColorStop(0.15, "#d9cfb9");
      grad.addColorStop(0.34, "#b7ab93");
      grad.addColorStop(0.52, "#d8ceb7");
      grad.addColorStop(0.76, "#b8ab92");
      grad.addColorStop(1, "#d4c8b0");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // small faded botanical print
      for (let y = 28; y < h; y += 72) {
        for (let x = 26 + ((y / 72) % 2) * 36; x < w; x += 72) {
          ctx.strokeStyle = `rgba(102,94,82,${0.12 + rng() * 0.08})`;
          ctx.fillStyle = `rgba(108,101,87,.09)`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(x, y + 20);
          ctx.bezierCurveTo(x - 6, y + 8, x - 5, y - 7, x, y - 15);
          ctx.stroke();
          for (let k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.ellipse(x - 7 + k * 7, y + 2 - k * 5, 5, 2.5, k * 0.7 - 0.5, 0, 7);
            ctx.fill();
          }
        }
      }
      // subtle vertical shading from folds
      for (let x = 0; x < w; x += 32) {
        const g = ctx.createLinearGradient(x, 0, x + 32, 0);
        g.addColorStop(0, "rgba(30,23,16,.1)");
        g.addColorStop(0.45, "rgba(255,245,223,.05)");
        g.addColorStop(1, "rgba(30,23,16,.08)");
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 32, h);
      }
    }),
    { repeat: options.repeat ?? [1, 1] }
  );
}

export function makeRugTexture() {
  return canvasTexture(
    paintCanvas(1200, 800, (ctx, w, h) => {
      ctx.fillStyle = "#3a2527";
      ctx.fillRect(0, 0, w, h);
      // outer border bands
      const bands = [
        [22, "#6c302d", 26],
        [52, "#c0a070", 8],
        [64, "#52292c", 38],
        [106, "#b58d60", 5],
      ];
      for (const [inset, color, line] of bands) {
        ctx.strokeStyle = color;
        ctx.lineWidth = line;
        ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
      }
      // border rosettes
      for (let x = 90; x < w - 70; x += 56) {
        for (const y of [82, h - 82]) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = "rgba(25,19,24,.6)";
          ctx.fillRect(-7, -7, 14, 14);
          ctx.strokeStyle = "#b7996b";
          ctx.lineWidth = 2;
          ctx.strokeRect(-7, -7, 14, 14);
          ctx.restore();
          for (const yy of [146, h - 146]) {
            if (x % 112 < 56) continue;
            ctx.strokeStyle = "rgba(179,151,108,.55)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x, yy - 14);
            ctx.lineTo(x + 14, yy);
            ctx.lineTo(x, yy + 14);
            ctx.lineTo(x - 14, yy);
            ctx.closePath();
            ctx.stroke();
          }
        }
      }
      for (let y = 90; y < h - 70; y += 56) {
        for (const x of [82, w - 82]) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = "rgba(25,19,24,.6)";
          ctx.fillRect(-7, -7, 14, 14);
          ctx.strokeStyle = "#b7996b";
          ctx.lineWidth = 2;
          ctx.strokeRect(-7, -7, 14, 14);
          ctx.restore();
        }
      }
      // field
      ctx.fillStyle = "#512c2d";
      ctx.fillRect(144, 144, w - 288, h - 288);
      // field lattice
      ctx.save();
      ctx.beginPath();
      ctx.rect(146, 146, w - 292, h - 292);
      ctx.clip();
      ctx.strokeStyle = "rgba(196,168,120,.25)";
      ctx.lineWidth = 2;
      for (let x = 160; x < w; x += 58) {
        ctx.beginPath();
        ctx.moveTo(x, 140);
        ctx.lineTo(x + 380, h - 140);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, 140);
        ctx.lineTo(x - 380, h - 140);
        ctx.stroke();
      }
      // corner ornaments
      for (const [cx, cy] of [[230, 230], [w - 230, 230], [230, h - 230], [w - 230, h - 230]]) {
        ctx.strokeStyle = "rgba(203,174,125,.55)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, 26, 0, Math.PI * 2);
        ctx.stroke();
        for (let a = 0; a < 8; a++) {
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a * 0.785) * 29, cy + Math.sin(a * 0.785) * 29);
          ctx.lineTo(cx + Math.cos(a * 0.785) * 44, cy + Math.sin(a * 0.785) * 44);
          ctx.stroke();
        }
      }
      ctx.restore();
      // central medallion
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.fillStyle = "#342226";
      ctx.strokeStyle = "#c5a274";
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = i % 2 ? 172 : 236;
        const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
        const x = Math.cos(a) * r * 1.35;
        const y = Math.sin(a) * r * 0.85;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.scale(1.3, 0.82);
      ctx.fillStyle = "#6f3e36";
      ctx.strokeStyle = "#b89263";
      ctx.lineWidth = 4;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 70, Math.sin(a) * 70, 44, 17, a, 0, 7);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = "#b7996b";
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = i % 2 ? 30 : 58;
        const a = (i / 16) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // pile grain
      const rng = mulberry32(5);
      for (let i = 0; i < 6000; i++) {
        ctx.fillStyle = rng() > 0.5 ? "rgba(255,236,202,.035)" : "rgba(0,0,0,.045)";
        ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
      }
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 8 }
  );
}

/**
 * Facade texture for a single old residential block.
 * Returns albedo + emissive canvas maps (windows only glow in the emissive map).
 */
export function makeFacadeTexture(seed, options = {}) {
  const floors = options.floors ?? 6;
  const cols = options.cols ?? 6;
  const litChance = options.litChance ?? 0.28;
  const rng = mulberry32(seed);
  const concrete = options.tint ?? ["#747874", "#7e7b6e", "#666e70", "#817b6f", "#6d726d"][seed % 5];
  const W = 256;
  const H = 512;
  const albedo = paintCanvas(W, H, (ctx) => {
    ctx.fillStyle = concrete;
    ctx.fillRect(0, 0, W, H);
    // aged concrete patches
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = rng() > 0.55 ? "rgba(232,223,193,.035)" : "rgba(15,22,25,.045)";
      ctx.fillRect(rng() * W, rng() * H, 4 + rng() * 40, 2 + rng() * 45);
    }
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = "rgba(18,21,20,.07)";
      ctx.fillRect(rng() * W, 0, 2 + rng() * 5, H * (0.25 + rng() * 0.75));
    }
  });
  const emit = paintCanvas(W, H, (ctx) => {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
  });
  const a = albedo.getContext("2d");
  const e = emit.getContext("2d");
  const top = 18;
  const bottomPad = 12;
  const usable = H - top - bottomPad;
  const cellW = W / cols;
  const cellH = usable / floors;
  e.fillStyle = "#000";
  // pilasters
  a.fillStyle = "rgba(26,30,29,.18)";
  a.fillRect(0, 0, 5, H);
  a.fillRect(W - 5, 0, 5, H);
  a.fillStyle = "rgba(220,212,190,.08)";
  a.fillRect(6, 0, 2, H);
  a.fillStyle = "rgba(19,22,20,.35)";
  a.fillRect(0, 0, W, top * 0.55);
  for (let f = 0; f < floors; f++) {
    const y = top + f * cellH;
    // old cornice / slab line
    a.fillStyle = "rgba(28,31,29,.25)";
    a.fillRect(0, y, W, 2);
    a.fillStyle = "rgba(230,221,195,.045)";
    a.fillRect(0, y + 2, W, 2);
    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + cellW * 0.2;
      const wy = y + cellH * 0.2;
      const ww = cellW * 0.6;
      const wh = cellH * 0.52;
      const lit = rng() < litChance;
      // frame
      a.fillStyle = "#3e4646";
      a.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      // glass
      if (lit) {
        const g = a.createLinearGradient(0, wy, 0, wy + wh);
        g.addColorStop(0, "#ffd98e");
        g.addColorStop(0.58, "#efb75f");
        g.addColorStop(1, "#bd7c3f");
        a.fillStyle = g;
        a.fillRect(wx, wy, ww, wh);
        // curtains / things inside silhouettes
        if (rng() > 0.5) {
          a.fillStyle = "rgba(95,56,35,.24)";
          a.fillRect(wx, wy, ww * (0.14 + rng() * 0.12), wh);
        }
        if (rng() > 0.55) {
          a.fillStyle = "rgba(77,49,34,.26)";
          a.fillRect(wx + ww * 0.34, wy + wh * 0.42, ww * 0.24, wh * 0.58);
          a.beginPath();
          a.arc(wx + ww * 0.46, wy + wh * 0.43, ww * 0.12, 0, 7);
          a.fill();
        }
        const ge = e.createLinearGradient(0, wy, 0, wy + wh);
        ge.addColorStop(0, "#ffeacc");
        ge.addColorStop(0.45, "#ffc273");
        ge.addColorStop(1, "#df8b42");
        e.fillStyle = ge;
        e.fillRect(wx, wy, ww, wh);
        // emissive mullions
        e.fillStyle = "#241b14";
        e.fillRect(wx + ww * 0.49, wy, ww * 0.055, wh);
        e.fillRect(wx, wy + wh * 0.46, ww, wh * 0.055);
      } else {
        const g = a.createLinearGradient(0, wy, ww, wy + wh);
        g.addColorStop(0, "#32424a");
        g.addColorStop(0.55, "#1e2a30");
        g.addColorStop(1, "#2e3e45");
        a.fillStyle = g;
        a.fillRect(wx, wy, ww, wh);
        if (rng() > 0.6) {
          a.fillStyle = "rgba(173,184,178,.06)";
          a.fillRect(wx, wy, ww * 0.45, wh * 0.5);
        }
      }
      // mullions + sill
      a.fillStyle = "#272f31";
      a.fillRect(wx + ww * 0.48, wy, Math.max(2, ww * 0.055), wh);
      a.fillRect(wx, wy + wh * 0.46, ww, Math.max(2, wh * 0.055));
      a.fillStyle = "rgba(222,213,189,.2)";
      a.fillRect(wx - 4, wy + wh + 4, ww + 8, 2.2);
      // AC box on some dark windows
      if (!lit && rng() > 0.82) {
        a.fillStyle = "#72766f";
        a.fillRect(wx + ww * 0.72, wy + wh * 0.62, ww * 0.42, wh * 0.3);
        a.fillStyle = "#2d3434";
        a.fillRect(wx + ww * 0.76, wy + wh * 0.68, ww * 0.32, wh * 0.16);
      }
    }
    // balcony rails on some floors (near buildings)
    if (options.balconies && (f === 1 || f === floors - 2) && rng() > 0.25) {
      a.fillStyle = "rgba(28,35,36,.46)";
      a.fillRect(6, y + cellH * 0.8, W - 12, 2.2);
      for (let x = 10; x < W - 8; x += 9) {
        a.fillRect(x, y + cellH * 0.77, 1.2, cellH * 0.13);
      }
      a.fillStyle = "rgba(39,43,40,.35)";
      a.fillRect(8, y + cellH * 0.87, W - 16, 3);
    }
  }
  a.fillStyle = "rgba(18,22,22,.5)";
  a.fillRect(0, H - 10, W, 10);
  const map = canvasTexture(albedo, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  const emissiveMap = canvasTexture(emit, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  return { map, emissiveMap };
}

export function makeFuTexture() {
  return canvasTexture(
    paintCanvas(512, 512, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(Math.PI / 4);
      const s = 165;
      ctx.fillStyle = "#913127";
      ctx.fillRect(-s, -s, s * 2, s * 2);
      ctx.strokeStyle = "#d8ad6c";
      ctx.lineWidth = 12;
      ctx.strokeRect(-s + 18, -s + 18, s * 2 - 36, s * 2 - 36);
      ctx.lineWidth = 3;
      ctx.strokeRect(-s + 34, -s + 34, s * 2 - 68, s * 2 - 68);
      // corner bats / geometric gold ornament
      ctx.fillStyle = "rgba(216,173,108,.65)";
      for (const [x, y] of [[-s + 52, -s + 52], [s - 52, -s + 52], [-s + 52, s - 52], [s - 52, s - 52]]) {
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, 7);
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = "#e0b877";
      ctx.font = 'bold 245px "KaiTi", "STKaiti", "SimSun", serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("福", w / 2, h / 2 + 14);
      ctx.fillStyle = "rgba(255,231,180,.36)";
      ctx.font = 'bold 238px "KaiTi", "STKaiti", serif';
      ctx.fillText("福", w / 2 - 4, h / 2 + 9);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

export function makeCoupletTexture(text, scroll = false) {
  const vertical = !scroll;
  const W = vertical ? 220 : 900;
  const H = vertical ? 940 : 220;
  return canvasTexture(
    paintCanvas(W, H, (ctx, w, h) => {
      ctx.fillStyle = "#8d2d22";
      ctx.fillRect(0, 0, w, h);
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "rgba(255,187,106,.13)");
      g.addColorStop(0.48, "rgba(40,8,6,.08)");
      g.addColorStop(1, "rgba(255,180,95,.08)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(225,177,100,.6)";
      ctx.lineWidth = 4;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      const chars = [...text];
      const size = vertical ? 128 : 112;
      ctx.font = `bold ${size}px "KaiTi", "STKaiti", "FangSong", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#e2b775";
      if (vertical) {
        const step = (h - 90) / chars.length;
        chars.forEach((ch, i) => ctx.fillText(ch, w / 2, 54 + step * (i + 0.5)));
      } else {
        const step = (w - 80) / chars.length;
        chars.forEach((ch, i) => ctx.fillText(ch, 46 + step * (i + 0.5), h / 2 + 4));
      }
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

export function makeLandscapeTexture(seed = 1, title = "故园冬雪") {
  const rng = mulberry32(seed * 977 + 1);
  return canvasTexture(
    paintCanvas(640, 480, (ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#d9c8a8");
      sky.addColorStop(0.58, "#b8b19e");
      sky.addColorStop(1, "#7f7e72");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      // distant mountains in ink wash layers
      for (let layer = 0; layer < 4; layer++) {
        ctx.beginPath();
        ctx.moveTo(0, h);
        let y = 230 + layer * 34;
        for (let x = 0; x <= w; x += 26) {
          y += (rng() - 0.5) * 36;
          y = Math.max(150 + layer * 30, Math.min(410, y));
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = ["rgba(94,111,111,.45)", "rgba(71,91,89,.55)", "rgba(53,72,69,.7)", "rgba(32,46,45,.85)"][layer];
        ctx.fill();
      }
      // a pale river
      ctx.fillStyle = "rgba(205,199,172,.32)";
      ctx.beginPath();
      ctx.moveTo(290, 480);
      ctx.bezierCurveTo(260, 400, 370, 360, 350, 300);
      ctx.lineTo(390, 310);
      ctx.bezierCurveTo(430, 380, 320, 420, 380, 480);
      ctx.closePath();
      ctx.fill();
      // bare winter tree
      const drawBranch = (x, y, len, angle, depth) => {
        if (depth === 0) return;
        const nx = x + Math.cos(angle) * len;
        const ny = y + Math.sin(angle) * len;
        ctx.strokeStyle = `rgba(35,31,26,${0.38 + depth * 0.1})`;
        ctx.lineWidth = depth * 0.9;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        drawBranch(nx, ny, len * 0.68, angle - 0.38 - rng() * 0.22, depth - 1);
        drawBranch(nx, ny, len * 0.62, angle + 0.3 + rng() * 0.22, depth - 1);
      };
      drawBranch(455, 435, 58, -1.55, 6);
      drawBranch(112, 438, 46, -1.62, 5);
      // small snow-roofed house
      ctx.fillStyle = "#3f3a34";
      ctx.fillRect(140, 352, 82, 55);
      ctx.fillStyle = "#d7ccb8";
      ctx.beginPath();
      ctx.moveTo(128, 354);
      ctx.lineTo(182, 318);
      ctx.lineTo(238, 354);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(243,203,127,.84)";
      ctx.fillRect(158, 370, 18, 17);
      ctx.fillRect(190, 370, 18, 17);
      // snow flecks
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = `rgba(242,236,220,${0.2 + rng() * 0.35})`;
        ctx.beginPath();
        ctx.arc(rng() * w, rng() * h * 0.8, rng() * 1.8 + 0.5, 0, 7);
        ctx.fill();
      }
      // title + red seal
      ctx.fillStyle = "rgba(43,39,33,.8)";
      ctx.font = '600 26px "KaiTi", "FangSong", serif';
      ctx.textAlign = "left";
      ctx.fillText(title, 34, 46);
      ctx.fillStyle = "#933427";
      ctx.fillRect(w - 64, h - 68, 32, 32);
      ctx.fillStyle = "#e1c58f";
      ctx.font = 'bold 18px "KaiTi", serif';
      ctx.textAlign = "center";
      ctx.fillText("千", w - 48, h - 54);
      ctx.fillText("禧", w - 48, h - 38);
      // aged paper vignette
      const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, w * 0.72);
      v.addColorStop(0, "rgba(0,0,0,0)");
      v.addColorStop(1, "rgba(35,23,13,.3)");
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, w, h);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

export function makeCalendarTexture() {
  return canvasTexture(
    paintCanvas(520, 780, (ctx, w, h) => {
      ctx.fillStyle = "#efe2c8";
      ctx.fillRect(0, 0, w, h);
      // top red picture band
      ctx.fillStyle = "#6e2620";
      ctx.fillRect(0, 0, w, 350);
      const g = ctx.createLinearGradient(0, 0, w, 350);
      g.addColorStop(0, "rgba(222,159,88,.44)");
      g.addColorStop(0.6, "rgba(57,17,14,.15)");
      g.addColorStop(1, "rgba(12,9,7,.3)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, 350);
      // simple fireworks on top band
      const rng = mulberry32(2000);
      ctx.strokeStyle = "rgba(238,198,126,.75)";
      ctx.lineWidth = 2;
      for (const [cx, cy, r] of [[118, 135, 72], [390, 105, 46], [278, 260, 35]]) {
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * Math.PI * 2 + rng() * 0.1;
          const rr = r * (0.5 + rng() * 0.6);
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r * 0.22, cy + Math.sin(a) * r * 0.22);
          ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
          ctx.stroke();
        }
      }
      ctx.fillStyle = "#f0d49a";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = 'bold 128px "KaiTi", "STKaiti", "FangSong", serif';
      ctx.fillText("2000", w / 2, 208);
      ctx.font = '30px "KaiTi", "FangSong", serif';
      ctx.fillStyle = "rgba(240,212,154,.86)";
      ctx.fillText("千 禧 年 · 恭 贺 新 禧", w / 2, 318);
      // month header
      ctx.fillStyle = "#8d2d22";
      ctx.font = 'bold 34px "KaiTi", serif';
      ctx.textAlign = "left";
      ctx.fillText("十二月", 34, 396);
      ctx.fillStyle = "#6c5a45";
      ctx.font = '22px "SimSun", serif';
      ctx.textAlign = "right";
      ctx.fillText("1999 / 12", w - 34, 394);
      // weekday row
      const week = ["日", "一", "二", "三", "四", "五", "六"];
      const start = 106; // left
      const cw = (w - 2 * start) / 7;
      ctx.font = '20px "SimSun", serif';
      ctx.textAlign = "center";
      week.forEach((d, i) => {
        ctx.fillStyle = i === 0 || i === 6 ? "#a04937" : "#766650";
        ctx.fillText(d, start + cw * (i + 0.5), 446);
      });
      ctx.fillStyle = "rgba(117,91,62,.45)";
      ctx.fillRect(start, 462, w - start * 2, 2);
      // Dec 1 1999 is Wednesday (day index 3)
      const first = 3;
      const total = 31;
      ctx.font = 'bold 33px "SimSun", serif';
      for (let d = 1; d <= total; d++) {
        const idx = first + d - 1;
        const row = Math.floor(idx / 7);
        const col = idx % 7;
        const x = start + cw * (col + 0.5);
        const y = 498 + row * 43;
        if (d === 31) {
          ctx.fillStyle = "#9c3025";
          ctx.beginPath();
          ctx.arc(x, y - 3, 24, 0, 7);
          ctx.fill();
          ctx.fillStyle = "#f6e7c8";
        } else {
          ctx.fillStyle = col === 0 || col === 6 ? "#9b5a4a" : "#514638";
        }
        ctx.fillText(String(d), x, y);
      }
      // lunar notes, tiny
      ctx.font = '17px "SimSun", serif';
      ctx.fillStyle = "#796853";
      ctx.textAlign = "left";
      ctx.fillText("农历己卯年 · 冬月", 38, 734);
      ctx.textAlign = "right";
      ctx.fillText("宜 团聚 / 忌 熬夜", w - 38, 734);
      ctx.strokeStyle = "rgba(119,86,53,.4)";
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 14, w - 28, h - 28);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

export function makeAlbumCoverTexture() {
  return canvasTexture(
    paintCanvas(512, 420, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#853a2d");
      g.addColorStop(0.45, "#632b24");
      g.addColorStop(1, "#3c1c1a");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // cloth texture
      const rng = mulberry32(42);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rng() > 0.5 ? "rgba(255,212,151,.045)" : "rgba(20,8,6,.07)";
        ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 2, 1 + rng() * 2);
      }
      ctx.strokeStyle = "rgba(227,185,126,.62)";
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, w - 48, h - 48);
      ctx.lineWidth = 1;
      ctx.strokeRect(36, 36, w - 72, h - 72);
      ctx.fillStyle = "#ead0a2";
      ctx.textAlign = "center";
      ctx.font = 'bold 72px "KaiTi", "STKaiti", serif';
      ctx.fillText("灯火可亲", w / 2, 200);
      ctx.font = '25px "Consolas", monospace';
      ctx.fillStyle = "rgba(234,208,162,.82)";
      ctx.fillText("1999  ·  家庭相册  ·  NO. 04", w / 2, 266);
      ctx.font = '25px "KaiTi", serif';
      ctx.fillText("留 给 二 十 一 世 纪", w / 2, 330);
      ctx.strokeStyle = "rgba(234,208,162,.36)";
      ctx.beginPath();
      ctx.moveTo(w / 2 - 90, 300);
      ctx.lineTo(w / 2 + 90, 300);
      ctx.stroke();
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

export function makeBookCoverTexture() {
  return canvasTexture(
    paintCanvas(380, 512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#32443e");
      g.addColorStop(0.45, "#22352f");
      g.addColorStop(1, "#17231f");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(203,169,108,.5)";
      ctx.lineWidth = 2;
      ctx.strokeRect(16, 16, w - 32, h - 32);
      ctx.fillStyle = "#d6b883";
      ctx.textAlign = "center";
      ctx.font = 'bold 53px "KaiTi", serif';
      ctx.fillText("去往", w / 2, 150);
      ctx.fillText("2000", w / 2, 225);
      ctx.font = '36px "KaiTi", serif';
      ctx.fillText("的 路 上", w / 2, 285);
      ctx.strokeStyle = "rgba(214,184,131,.35)";
      ctx.beginPath();
      ctx.moveTo(94, 318);
      ctx.lineTo(w - 94, 318);
      ctx.stroke();
      ctx.fillStyle = "rgba(214,184,131,.72)";
      ctx.font = '18px "SimSun", serif';
      ctx.fillText("林 默 · 随 笔 集", w / 2, 368);
      ctx.font = '15px "Consolas", monospace';
      ctx.fillText("WINTER  1999", w / 2, 406);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

export function makeHandkerchiefTexture() {
  return canvasTexture(
    paintCanvas(512, 512, (ctx, w, h) => {
      ctx.fillStyle = "#e4dbc8";
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(99);
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = rng() > 0.5 ? "rgba(255,255,240,.1)" : "rgba(98,80,60,.035)";
        ctx.fillRect(rng() * w, rng() * h, 2, 1 + rng() * 2);
      }
      ctx.strokeStyle = "rgba(146,112,82,.5)";
      ctx.lineWidth = 5;
      ctx.strokeRect(30, 30, w - 60, h - 60);
      ctx.lineWidth = 2;
      ctx.strokeRect(42, 42, w - 84, h - 84);
      // tiny scalloped stitches
      ctx.strokeStyle = "rgba(158,64,50,.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 7]);
      ctx.strokeRect(55, 55, w - 110, h - 110);
      ctx.setLineDash([]);
      // embroidered plum branch
      ctx.strokeStyle = "#6f4036";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(140, 430);
      ctx.bezierCurveTo(190, 350, 250, 330, 350, 186);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(244, 318);
      ctx.bezierCurveTo(290, 305, 320, 270, 342, 254);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(205, 378);
      ctx.bezierCurveTo(170, 330, 160, 300, 168, 260);
      ctx.stroke();
      const blossoms = [[182, 330], [222, 285], [276, 250], [326, 220], [356, 180], [244, 214], [164, 260], [306, 286], [282, 184]];
      for (const [x, y] of blossoms) {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          ctx.fillStyle = i % 2 ? "rgba(155,57,45,.85)" : "rgba(184,78,61,.84)";
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(a) * 11, y + Math.sin(a) * 11, 10, 6, a, 0, 7);
          ctx.fill();
        }
        ctx.fillStyle = "#d9b672";
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, 7);
        ctx.fill();
      }
      // two small initials
      ctx.fillStyle = "rgba(128,56,45,.72)";
      ctx.font = 'italic 28px "KaiTi", serif';
      ctx.textAlign = "center";
      ctx.fillText("千 禧", 390, 408);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

export function makeGlowTexture(size = 128, soft = 0.34) {
  return canvasTexture(
    paintCanvas(size, size, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(soft, "rgba(255,255,255,.82)");
      g.addColorStop(0.7, "rgba(255,255,255,.24)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

export function makeSnowTexture() {
  return canvasTexture(
    paintCanvas(64, 64, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(245,248,248,1)");
      g.addColorStop(0.35, "rgba(235,240,240,.86)");
      g.addColorStop(1, "rgba(235,240,240,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

export function makeStreetGlowTexture() {
  return canvasTexture(
    paintCanvas(128, 256, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h * 0.35, 2, w / 2, h * 0.35, w * 0.7);
      g.addColorStop(0, "rgba(255,206,128,.8)");
      g.addColorStop(0.4, "rgba(243,168,84,.33)");
      g.addColorStop(1, "rgba(243,168,84,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}
