import * as THREE from "three";
import { loadBootContent, watchContent } from "./content/store.js";
import { CAMERA, WINDOW } from "./config/scene.js";
import { RoomBuilder } from "./scene/RoomBuilder.js";
import { CityBuilder } from "./scene/CityBuilder.js";
import { Fireworks } from "./scene/Fireworks.js";
import { WindowFog } from "./scene/WindowFog.js";
import { loadGlbRoom } from "./scene/GlbRoom.js";
import { CameraRig } from "./scene/CameraRig.js";
import { PostFX } from "./effects/PostFX.js";
import { AudioEngine } from "./audio/AudioEngine.js";
import { SiteUI } from "./ui/SiteUI.js";
import { InteractionController } from "./core/InteractionController.js";
import { VirtualClock } from "./core/VirtualClock.js";
import { EXPERIENCE_CONFIG } from "./config/experience.js";
import { IntroSequence } from "./effects/IntroSequence.js";

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

async function boot() {
  const boot = await loadBootContent();
  const content = boot.content;
  const backendMode = boot.mode === "server";
  const siteTitle = String(content.meta?.title || EXPERIENCE_CONFIG.title).trim() || EXPERIENCE_CONFIG.title;
  const siteTitleEn = String(content.meta?.titleEn || EXPERIENCE_CONFIG.titleEn).trim();
  document.title = `${siteTitle} · 1999 客厅`;
  for (const el of document.querySelectorAll(".brand-cn, #loading-title")) el.textContent = siteTitle;
  for (const el of document.querySelectorAll(".brand-en")) el.textContent = siteTitleEn;
  document.querySelector(".brand")?.setAttribute("aria-label", `${siteTitle} · 回到客厅`);
  const canvas = document.getElementById("scene-canvas");
  const appRoot = document.getElementById("app");
  let controller = null;
  let rig = null;

  const callbacks = {
    onObject: (id) => controller?.trigger(id),
    onCloseContent: () => controller?.closeFocus(),
    onReset: () => controller?.resetView(),
    onMoveLateral: (direction) => {
      if (rig?.mode === "room") rig.moveBy(direction * 0.16, 0);
    },
    onZoom: (factor) => {
      if (rig?.mode === "room") rig.setZoom(factor, true);
    },
    onWindowRefog: () => controller?.refogNow(),
    onWindowToggleRefog: () => controller?.toggleRefog(),
    onWindowBack: () => controller?.closeFocus(),
    onLampToggle: () => controller?.toggleLamp(),
    onLampBrightness: (value) => controller?.setLampBrightness(value),
  };

  const audio = new AudioEngine(content.audio || {});
  const ui = new SiteUI({ content, audio, callbacks, backendMode });
  ui.setLoading(6, "");
  const intro = EXPERIENCE_CONFIG.intro.enabled
    ? new IntroSequence({ canvas: document.getElementById("intro-canvas"), skipButton: document.getElementById("btn-skip-intro"), flash: document.getElementById("intro-flash") })
    : null;
  intro?.start();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
  } catch (error) {
    console.error(error);
    intro?.skip();
    ui.setLoading(100, "这个浏览器没有可用的 WebGL，无法进入 3D 客厅。");
    ui.toast("请开启浏览器硬件加速，或换用较新的 Chrome / Edge / Safari。", 8000);
    return;
  }

  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches;
  const maxPixelRatio = coarse ? 1.5 : 1.7;
  const targetPixelRatio = () => Math.min(window.devicePixelRatio || 1, maxPixelRatio);
  renderer.setPixelRatio(targetPixelRatio());
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPERIENCE_CONFIG.lighting.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = true;

  // Portrait phones use a wider vertical FOV, and a roomier window framing. Content panels become full-screen on narrow screens.
  const bootAspect = window.innerWidth / window.innerHeight;
  if (bootAspect < 0.82) {
    CAMERA.initial.fov = 60;
    CAMERA.focus.window = { position: [0, 1.56, 1.0], target: [0, 1.58, -3.05], fov: 64, label: "窗户" };
    for (const preset of Object.values(CAMERA.focus)) preset.fov = Math.max(preset.fov, 50);
  }

  const scene = new THREE.Scene();
  const palette = content.model?.palette || {};
  const cityColor = new THREE.Color(palette.city || "#1b2732");
  scene.background = new THREE.Color("#090b0e");
  scene.fog = new THREE.FogExp2(cityColor.clone().multiplyScalar(0.56), 0.0155);

  const camera = new THREE.PerspectiveCamera(CAMERA.initial.fov, window.innerWidth / window.innerHeight, 0.035, 190);
  camera.position.set(...CAMERA.initial.position);
  camera.lookAt(...CAMERA.initial.target);

  ui.setLoading(18, "");
  await nextFrame();
  const roomBuilder = new RoomBuilder(scene, content);
  let room = roomBuilder.build();
  let glbNotice = "";
  const glbUrl = String(content.model?.glbUrl || "").trim();
  if (content.model?.source === "glb" && glbUrl) {
    ui.setLoading(52, "");
    try {
      room = await loadGlbRoom(glbUrl, { scene, room });
    } catch (error) {
      console.warn("[GLB] 加载失败，使用程序化客厅：", error);
      glbNotice = "GLB 客厅加载失败，已回退到程序化客厅。请检查文件路径与节点名。";
    }
    await nextFrame();
  }

  ui.setLoading(42, "");
  await nextFrame();
  const cityBuilder = new CityBuilder(scene, palette);
  const city = cityBuilder.build();
  const fireworks = new Fireworks(scene, {});

  ui.setLoading(64, "");
  await nextFrame();
  const fog = new WindowFog(room.fogMesh, {
    width: WINDOW.width - 0.055,
    height: WINDOW.yMax - WINDOW.yMin - 0.035,
    refog: content.ui?.fogRefog !== false,
  });

  rig = new CameraRig(camera);
  rig.onModeChange = (mode) => {
    ui.setMode(mode);
    if (mode === "room") {
      if (controller) controller.windowFocus = false;
      ui.showWindowDock(false);
      canvas.classList.remove("cursor-wipe");
    }
  };

  ui.setLoading(80, "");
  await nextFrame();
  const postfx = new PostFX(renderer, scene, camera);
  postfx.setSize(window.innerWidth, window.innerHeight, targetPixelRatio());
  postfx.setVHS(content.ui?.vhs !== false);

  controller = new InteractionController({
    canvas, camera, rig, room, fog, audio, ui, postfx, content, fireworks,
  });
  fog.onState = () => {
    if (controller) ui.showWindowDock(controller.windowFocus, { refog: fog.refogEnabled, active: controller.windowFocus });
  };

  ui.setLoading(92, "");
  await nextFrame();

  const vclock = new VirtualClock(content.scene?.time || {}, {
    onTick: (state) => ui.updateClock(state),
    onMidnight: () => {
      fireworks.triggerFinale(8.5);
      ui.toast("2000 年到了。窗外放起了烟花。", 6600);
    },
  });

  const clock = new THREE.Clock();
  let elapsed = 0;
  let firstFrame = true;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    rig.update(dt);
    city.update(elapsed, dt);
    fog.update(dt);
    fireworks.update(elapsed, dt);
    const vc = vclock.state;
    room.update(elapsed, {
      countdown: vc?.countdown || "00:01:40",
      reached: vc?.reached || false,
    });
    postfx.update(elapsed);
    postfx.render(dt);
    if (firstFrame) firstFrame = false;
    requestAnimationFrame(frame);
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(targetPixelRatio());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    postfx.setSize(w, h, targetPixelRatio());
  }
  window.addEventListener("resize", resize);
  // keep the scene sharp when a window is dragged to another monitor
  window.addEventListener("orientationchange", () => setTimeout(resize, 250));

  // first render + start clock, then raise the curtain
  rig.update(0);
  postfx.update(0);
  room.update(0, { countdown: "00:01:40" });
  postfx.render(0.016);
  await nextFrame();
  postfx.render(0.016);
  // Hold the room behind the tunnel until the opening has played for its minimum
  // duration (or the guest presses 跳过开场), then fade from the light into the room.
  intro?.noteRoomReady();
  if (intro) await intro.finished;
  vclock.start(0);
  ui.setMode("room");
  ui.finishLoading();
  setTimeout(() => {
    window.__ROOM_INTRO_DONE__ = true;
    window.__ROOM_FIRST_FRAME__ = true;
  }, 980);
  // Attempt ambient autoplay once; if the browser blocks it, SiteUI shows the small "开启声音" gate.
  audio.tryAutoplay().then(() => ui.updateAudio(audio.getState())).catch(() => {});
  requestAnimationFrame(frame);

  // live content updates from the admin tab
  watchContent(() => window.location.reload(), { server: backendMode });

  // friendly, minimal debug surface for local preview & automated tests
  window.__roomDebug = {
    content, scene, camera, renderer, rig, roomBuilder, room, cityBuilder, city, fireworks, fog, audio, ui, controller, postfx, vclock,
    ready: true,
    backendMode,
    model: room.glbLoaded ? "glb" : "procedural",
    projectObject(id) {
      const group = room.interactives.get(id);
      if (!group) return null;
      const box = new THREE.Box3().setFromObject(group);
      const center = box.getCenter(new THREE.Vector3());
      const projected = center.clone().project(camera);
      return {
        x: (projected.x + 1) / 2 * window.innerWidth,
        y: (-projected.y + 1) / 2 * window.innerHeight,
        center: center.toArray(),
      };
    },
    snapshot() {
      return {
        ready: true,
        mode: rig.mode,
        view: {
          position: camera.position.toArray(),
          fov: camera.fov,
          target: rig.view.target.toArray(),
        },
        panel: ui.currentPanel?.kind || null,
        target: ui.currentPanel?.target || null,
        gallery: ui.currentGallery?.id || null,
        hovered: controller.hoveredId,
        windowFocus: controller.windowFocus,
        fog: { active: fog.active, progress: fog.mistProgress, refog: fog.refogEnabled },
        audio: audio.getState(),
        lamp: controller.lamp,
        fireworks: { shells: fireworks.shells.length, rockets: fireworks.rockets.length },
        clock: vclock.state,
      };
    },
  };

  setTimeout(() => {
    if (glbNotice) ui.toast(glbNotice, 5600);
    setTimeout(() => {
      if (rig?.mode === "room" && !ui.currentPanel) {
        ui.toast("拖一拖看向别处，点击旧电脑、电视、照片或窗子。", 4400);
      }
    }, glbNotice ? 5600 : 0);
  }, 1200);
}

boot().catch((error) => {
  console.error("[昨日的明天] 启动失败：", error);
  const status = document.getElementById("loading-status");
  if (status) {
    status.textContent = `没能进入客厅：${error?.message || error}`;
    status.style.color = "#e3aa8d";
  }
});
