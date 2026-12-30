import * as THREE from "three";
import { canvasTexture, paintCanvas, mulberry32 } from "./textures.js";

/** CRT 电视：一台在 1999 年最后两分钟里播放倒计时的“千禧频道”。 */
export function createTvScreen() {
  const canvas = paintCanvas(640, 480, (ctx) => {
    ctx.fillStyle = "#0d1727";
    ctx.fillRect(0, 0, 640, 480);
  });
  const texture = canvasTexture(canvas, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  let last = -1;
  let lastScene = -1;

  function draw(t, info = {}) {
    if (t - last < 0.11) return;
    last = t;
    const ctx = canvas.getContext("2d");
    const w = 640;
    const h = 480;
    const scene = Math.floor(t / 9) % 3;
    lastScene = scene;
    ctx.save();
    // base gradient
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#091120");
    bg.addColorStop(0.48, "#192d55");
    bg.addColorStop(1, "#0d1727");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // soft horizontal jitter / tape wobble
    const wobble = Math.sin(t * 37) > 0.985 ? 3 : 0;
    ctx.translate(wobble, 0);

    if (scene === 0) {
      // a stylised lit skyline at the bottom of the screen
      const rng = mulberry32(1999);
      for (let i = 0; i < 15; i++) {
        const bw = 22 + rng() * 54;
        const bh = 34 + rng() * 96;
        const x = i * 43 - 10;
        ctx.fillStyle = `rgba(6,11,20,${0.72 + rng() * 0.2})`;
        ctx.fillRect(x, h - bh - 18, bw, bh);
        for (let k = 0; k < 5; k++) {
          if (rng() > 0.45) {
            ctx.fillStyle = `rgba(247,190,99,${0.35 + rng() * 0.4})`;
            ctx.fillRect(x + 6 + rng() * (bw - 13), h - bh - 10 + rng() * (bh - 18), 4, 5);
          }
        }
      }
      // glow behind the year
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.47, 12, w * 0.5, h * 0.47, 260);
      glow.addColorStop(0, "rgba(112,164,242,.38)");
      glow.addColorStop(0.45, "rgba(51,95,165,.2)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // fireworks on the CRT
      for (let f = 0; f < 4; f++) {
        const cx = [110, 498, 560, 195][f];
        const cy = [184, 156, 290, 135][f];
        const life = (t * 0.42 + f * 0.31) % 1;
        ctx.globalAlpha = Math.max(0, 1 - life) * 0.86;
        const r = 14 + life * (62 + f * 12);
        ctx.strokeStyle = f % 2 ? "#f3c986" : "#d5e3ff";
        ctx.lineWidth = 2.2;
        for (let i = 0; i < 28; i++) {
          const a = (i / 28) * Math.PI * 2 + f * 0.32;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r * 0.18, cy + Math.sin(a) * r * 0.18);
          ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * (r * 0.76));
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // large 2000
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.save();
      ctx.shadowColor = "rgba(255,213,139,.92)";
      ctx.shadowBlur = 34;
      const gold = ctx.createLinearGradient(0, h * 0.28, 0, h * 0.65);
      gold.addColorStop(0, "#fff1cf");
      gold.addColorStop(0.36, "#ffd183");
      gold.addColorStop(0.72, "#f3a75f");
      gold.addColorStop(1, "#e28552");
      ctx.fillStyle = gold;
      ctx.font = '700 176px Georgia, "Times New Roman", serif';
      ctx.fillText("2000", w / 2, h * 0.48);
      ctx.restore();

      ctx.fillStyle = "rgba(236,223,196,.9)";
      ctx.font = '24px "KaiTi", "FangSong", serif';
      ctx.fillText("千 禧 年 · 我 们 来 了", w / 2, h * 0.7);

      // top channel mark
      ctx.textAlign = "left";
      ctx.font = 'bold 24px "Microsoft YaHei", sans-serif';
      ctx.fillStyle = "#ead4ab";
      ctx.fillText("千禧频道", 32, 34);
      ctx.fillStyle = "#b54332";
      ctx.fillRect(170, 17, 80, 26);
      ctx.fillStyle = "#f4e5cb";
      ctx.font = 'bold 16px "Consolas", monospace';
      ctx.fillText("SPECIAL", 177, 30);
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(236,223,196,.58)";
      ctx.font = '18px "Consolas", monospace';
      ctx.fillText("1999.12.31", w - 30, 31);

      // ticker
      ctx.fillStyle = "rgba(4,9,16,.66)";
      ctx.fillRect(0, h - 54, w, 54);
      ctx.fillStyle = "#e9cc9a";
      ctx.font = '21px "Microsoft YaHei", sans-serif';
      ctx.textAlign = "left";
      ctx.fillText("世纪交替特别报道   ·   距离 2000 年还有  ", 28, h - 24);
      ctx.fillStyle = "#ffe4a4";
      ctx.font = 'bold 26px "Consolas", monospace';
      ctx.fillText(info.countdown || "00:01:40", 447, h - 23);
    } else if (scene === 1) {
      // "tonight's programme": simple image-and-title card
      ctx.fillStyle = "#0f1a2c";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,194,113,.9)";
      ctx.fillRect(44, 95, 8, 300);
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(229,205,165,.78)";
      ctx.font = '24px "Consolas", monospace';
      ctx.fillText("PLAY ▶ REC · CH. 2000", 74, 82);
      ctx.fillStyle = "#f1dcba";
      ctx.font = 'bold 62px "KaiTi", "FangSong", serif';
      ctx.fillText("昨日的明天", 76, 232);
      ctx.fillStyle = "rgba(234,214,180,.6)";
      ctx.font = '20px "Consolas", monospace';
      ctx.fillText("YESTERDAY'S TOMORROW  /  1999", 78, 386);
      // right: the window with the city lights
      ctx.fillStyle = "#1d2a37";
      ctx.fillRect(405, 140, 190, 185);
      ctx.strokeStyle = "#775d43";
      ctx.lineWidth = 10;
      ctx.strokeRect(405, 140, 190, 185);
      ctx.beginPath();
      ctx.moveTo(500, 140);
      ctx.lineTo(500, 325);
      ctx.stroke();
      const rng = mulberry32(7);
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = rng() > 0.38 ? "rgba(247,190,99,.69)" : "rgba(28,41,54,.9)";
        ctx.fillRect(418 + rng() * 154, 175 + rng() * 127, 7, 8);
      }
    } else {
      // late-night colour bars / test card, glitchy and quiet
      const cols = ["#b6b9a6", "#b4aa63", "#7d9d9b", "#5b8c6f", "#906f7e", "#ad705b", "#557099", "#373b43"];
      cols.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect((i * w) / 8, 0, w / 8 + 1, h * 0.72);
      });
      ctx.fillStyle = "#151a21";
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      ctx.fillStyle = "#ddcfb6";
      ctx.textAlign = "center";
      ctx.font = '600 34px "KaiTi", serif';
      ctx.fillText("信 号 测 试", w / 2, h * 0.82);
      ctx.font = '18px "Consolas", monospace';
      ctx.fillStyle = "rgba(224,213,189,.68)";
      ctx.fillText("PLEASE STAND BY  ·  1999.12.31", w / 2, h * 0.88);
      ctx.fillStyle = "#f3dfb7";
      ctx.fillRect(w / 2 - 130, 66, 260, 40);
      ctx.fillStyle = "#2a211a";
      ctx.font = 'bold 20px "Microsoft YaHei", sans-serif';
      ctx.fillText("距 2000 年 还有 " + (info.countdown || "00:01:40"), w / 2, 93);
    }

    // scanlines + tiny noise for all scenes
    ctx.fillStyle = "rgba(0,0,0,.17)";
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.3);
    const rng2 = mulberry32(Math.floor(t * 6) + 13);
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = `rgba(235,241,255,${0.018 + rng2() * 0.035})`;
      ctx.fillRect(rng2() * w, rng2() * h, 2 + rng2() * 26, 1);
    }
    // vignette
    const v = ctx.createRadialGradient(w / 2, h / 2, 150, w / 2, h / 2, 430);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,.55)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    texture.needsUpdate = true;
  }

  draw(0, { countdown: "00:01:40" });
  return { canvas, texture, draw };
}

/** 老电脑的“千禧桌面”：一扇记事本窗口，放着个人简介。 */
export function createComputerScreen(profile = {}) {
  const canvas = paintCanvas(640, 480, (ctx) => {
    ctx.fillStyle = "#0d3d52";
    ctx.fillRect(0, 0, 640, 480);
  });
  const texture = canvasTexture(canvas, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  const ctx = canvas.getContext("2d");
  const w = 640;
  const h = 480;

  // wallpaper: teal with subtle grid
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#12374e");
  bg.addColorStop(0.55, "#19536b");
  bg.addColorStop(1, "#0a2535");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(190,231,232,.045)";
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  // desktop icons
  const icons = [
    ["我的电脑", "▣", 42, 42],
    ["网上邻居", "▤", 42, 118],
    ["回收站", "▥", 42, 194],
    ["千禧夜.txt", "▦", 42, 274],
  ];
  for (const [label, glyph, x, y] of icons) {
    ctx.fillStyle = "rgba(235,223,193,.86)";
    ctx.font = '34px "SimSun", serif';
    ctx.textAlign = "center";
    ctx.fillText(glyph, x + 24, y + 30);
    ctx.fillStyle = "#e9e2ca";
    ctx.font = '16px "SimSun", serif';
    ctx.fillText(label, x + 26, y + 56);
  }
  // window
  const wx = 145;
  const wy = 44;
  const ww = 430;
  const wh = 310;
  ctx.fillStyle = "rgba(0,0,0,.28)";
  ctx.fillRect(wx + 6, wy + 6, ww, wh);
  ctx.fillStyle = "#ece5d2";
  ctx.fillRect(wx, wy, ww, wh);
  const title = ctx.createLinearGradient(wx, wy, wx + ww, wy);
  title.addColorStop(0, "#183c58");
  title.addColorStop(1, "#2c6482");
  ctx.fillStyle = title;
  ctx.fillRect(wx, wy, ww, 32);
  ctx.fillStyle = "#f2ead5";
  ctx.font = 'bold 16px "SimSun", serif';
  ctx.textAlign = "left";
  ctx.fillText("关于我.txt - 记事本", wx + 10, wy + 22);
  ctx.fillStyle = "#c6bca8";
  ctx.fillRect(wx + ww - 42, wy + 4, 24, 23);
  ctx.fillStyle = "#31312f";
  ctx.fillText("×", wx + ww - 32, wy + 22);
  ctx.fillStyle = "#f1e9d8";
  ctx.fillRect(wx + 12, wy + 46, ww - 24, wh - 68);
  ctx.fillStyle = "#302d28";
  ctx.font = 'bold 22px "SimSun", serif';
  ctx.fillText((profile.name || "林默") + "  /  " + (profile.latin || "LIN MO"), wx + 26, wy + 82);
  ctx.fillStyle = "#7e5b3c";
  ctx.font = '15px "KaiTi", serif';
  ctx.fillText(profile.title || "在世纪末，给未来留一盏灯。", wx + 26, wy + 110);
  ctx.fillStyle = "#514b40";
  ctx.font = '16px/1.6 "SimSun", serif';
  const lines = (profile.bio || []).join("").match(/.{1,25}/g) || ["这里是一份个人简介。", "打开电脑，慢慢读完。"];
  lines.slice(0, 8).forEach((line, i) => {
    ctx.fillText(line, wx + 26, wy + 146 + i * 23);
  });
  ctx.fillStyle = "#a5382b";
  ctx.font = '14px "SimSun", serif';
  ctx.fillText("—— 1999.12.31  23:58", wx + 26, wy + wh - 32);
  // taskbar
  ctx.fillStyle = "#d1c8b6";
  ctx.fillRect(0, h - 36, w, 36);
  ctx.fillStyle = "#e7e0cf";
  ctx.fillRect(6, h - 31, 78, 27);
  ctx.fillStyle = "#26241f";
  ctx.font = 'bold 16px "SimSun", serif';
  ctx.textAlign = "left";
  ctx.fillText("开始", 18, h - 12);
  ctx.fillRect(w - 94, h - 33, 90, 30);
  ctx.fillStyle = "#312e28";
  ctx.font = '15px "Consolas", monospace';
  ctx.fillText("23:58", w - 80, h - 12);
  // scanlines
  ctx.fillStyle = "rgba(0,0,0,.11)";
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.2);
  texture.needsUpdate = true;
  return { canvas, texture };
}

export function makeKeyboardTexture() {
  return canvasTexture(
    paintCanvas(512, 176, (ctx, w, h) => {
      ctx.fillStyle = "#d7cdba";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#4d473d";
      for (let r = 0; r < 5; r++) {
        const n = r === 4 ? 5 : 14;
        const y = 12 + r * 31;
        for (let c = 0; c < n; c++) {
          const kw = c === n - 1 && r === 4 ? 200 : 28;
          let x;
          if (r === 4) x = c === 0 ? 12 : c === 1 ? 62 : c === 2 ? 112 : c === 3 ? 162 : 240;
          else x = 12 + c * 34 + (r === 2 ? 5 : 0);
          ctx.fillStyle = "#bfb5a2";
          ctx.fillRect(x, y, kw, 24);
          ctx.fillStyle = "rgba(35,29,23,.52)";
          ctx.fillRect(x, y + 21, kw, 3);
          ctx.fillStyle = "rgba(248,240,220,.58)";
          ctx.fillRect(x + 2, y + 2, kw - 4, 2);
        }
      }
      ctx.fillStyle = "rgba(55,44,31,.14)";
      ctx.fillRect(0, h - 16, w, 16);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

export function makeNewspaperTexture() {
  return canvasTexture(
    paintCanvas(560, 380, (ctx, w, h) => {
      ctx.fillStyle = "#d6c7aa";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#2e2a24";
      ctx.textAlign = "center";
      ctx.font = 'bold 51px "SimSun", serif';
      ctx.fillText("旧 城 晚 报", w / 2, 62);
      ctx.font = '16px "SimSun", serif';
      ctx.fillStyle = "#5c4e3d";
      ctx.fillText("1999 年 12 月 31 日  星期五  农历己卯年冬月廿四  第 1999 期", w / 2, 86);
      ctx.fillStyle = "#594b3a";
      ctx.fillRect(20, 98, w - 40, 2);
      ctx.textAlign = "left";
      ctx.font = 'bold 34px "SimSun", serif';
      ctx.fillStyle = "#2e2922";
      ctx.fillText("迎接新世纪", 24, 147);
      ctx.font = '16px "SimSun", serif';
      ctx.fillText("千禧年倒计时特别报道", 26, 172);
      ctx.fillStyle = "#b43f30";
      ctx.fillRect(22, 188, 210, 112);
      ctx.fillStyle = "#e9cf9c";
      ctx.font = 'bold 64px "Georgia", serif';
      ctx.textAlign = "center";
      ctx.fillText("2000", 126, 259);
      ctx.font = '18px "KaiTi", serif';
      ctx.fillText("新千年 · 新希望", 126, 286);
      ctx.textAlign = "left";
      ctx.fillStyle = "#5d5040";
      for (let col = 0; col < 2; col++) {
        const x = 256 + col * 142;
        for (let row = 0; row < 10; row++) {
          const lw = 86 + ((row * 37 + col * 11) % 40);
          ctx.fillRect(x, 190 + row * 17, lw, 2.1);
        }
      }
      for (let row = 0; row < 7; row++) {
        ctx.fillRect(24, 314 + row * 9, 500 - (row % 3) * 55, 1.5);
      }
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

export function makeLaceTexture() {
  return canvasTexture(
    paintCanvas(256, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(231,222,201,.86)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "destination-out";
      for (let y = 8; y < h; y += 16) {
        for (let x = 8; x < w; x += 16) {
          ctx.beginPath();
          ctx.arc(x + (Math.floor(y / 16) % 2) * 8, y, 4.2, 0, 7);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "rgba(255,246,225,.55)";
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, w - 20, h - 20);
    }),
    { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}
