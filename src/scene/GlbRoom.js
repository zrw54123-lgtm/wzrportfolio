import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OBJECT_DEFINITIONS, WINDOW } from "../config/scene.js";

/**
 * 可选 GLB 替换接口。
 * 约定：GLB 为 Y-up、以米为单位，原点与程序化客厅一致；
 * 可交互物件用节点名 OBJ_<id>（如 OBJ_computer）；动态屏幕可选节点 SCREEN_tv / SCREEN_computer。
 * 原程序化房间的所有 Mesh 会被隐藏，但灯光保留；窗户雾面会移动到 GLB 根节点下。
 * 若文件不可加载或节点缺失，由调用方捕获并回退到程序化客厅。
 */
export async function loadGlbRoom(url, { scene, room }) {
  if (!url) throw new Error("没有填写 GLB 文件地址");
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  const glbRoot = gltf.scene || gltf.scenes?.[0];
  if (!glbRoot) throw new Error("GLB 文件里没有场景");
  glbRoot.position.set(0, 0, 0);
  glbRoot.rotation.set(0, 0, 0);
  glbRoot.scale.set(1, 1, 1);
  glbRoot.name = "ROOM_GLB";

  // detach the fog plane from the procedural window group before hiding that room
  if (room.fogMesh?.parent) room.fogMesh.parent.remove(room.fogMesh);
  glbRoot.add(room.fogMesh);

  const interactives = new Map();
  const interactiveMeshes = [];
  const candidates = [];
  glbRoot.traverse((node) => {
    if (node.name && node.name.startsWith("OBJ_")) candidates.push(node);
  });

  for (const def of OBJECT_DEFINITIONS) {
    if (interactives.has(def.id)) continue;
    const exact = `OBJ_${def.id}`;
    const node = candidates.find((n) => n.name === exact)
      || candidates.find((n) => n.name.startsWith(`${exact}_`) || n.name.startsWith(`${exact}.`));
    if (!node) continue;
    interactives.set(def.id, node);
    node.traverse((o) => {
      if (o.isMesh) {
        o.userData.objectId = def.id;
        if (!interactiveMeshes.includes(o)) interactiveMeshes.push(o);
        if (o.material) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      }
    });
  }

  // If the GLB forgot a window group, leave an invisible click surface at the window opening.
  if (!interactives.has("window")) {
    const hit = new THREE.Mesh(
      new THREE.PlaneGeometry(WINDOW.width, WINDOW.yMax - WINDOW.yMin),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
    );
    hit.position.set(0, (WINDOW.yMin + WINDOW.yMax) / 2, WINDOW.z);
    hit.userData.objectId = "window";
    glbRoot.add(hit);
    interactives.set("window", hit);
    interactiveMeshes.push(hit);
  }
  room.fogMesh.userData.objectId = "window";
  room.fogMesh.userData.role = "fog";
  room.fogMesh.visible = false;

  // Reuse the live CRT canvases on nodes with the documented names when they exist.
  const useCanvas = (re, texture) => {
    glbRoot.traverse((o) => {
      if (!o.isMesh || !re.test(o.name || "")) return;
      const mat = new THREE.MeshBasicMaterial({ map: texture });
      mat.color.setScalar(1.08);
      o.material = mat;
      o.userData.screen = true;
    });
  };
  useCanvas(/^SCREEN_tv$/i, room.tvScreen.texture);
  useCanvas(/^SCREEN_computer$/i, room.computerScreen.texture);

  // Hide the generated meshes, but keep every light, light target and group transform.
  room.root.traverse((o) => {
    if (o.isMesh || o.isLine || o.isPoints || o.isSprite) o.visible = false;
  });

  scene.add(glbRoot);
  const missing = OBJECT_DEFINITIONS.map((d) => d.id).filter((id) => !interactives.has(id));
  console.info(`[GLB] loaded ${url} · interactive nodes: ${[...interactives.keys()].join(", ")}${missing.length ? " · missing: " + missing.join(", ") : ""}`);

  return {
    ...room,
    root: glbRoot,
    originalProceduralRoot: room.root,
    interactives,
    interactiveMeshes,
    proxies: [],
    glbLoaded: true,
    glbUrl: url,
    glbMissing: missing,
    // update + lamp are delegated to the procedural helpers but the original meshes stay hidden
    update: (t, info) => room.update(t, info),
    setLampLevel: (level, on) => room.setLampLevel(level, on),
  };
}
