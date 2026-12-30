/**
 * 场景与交互配置
 * ----------------
 * 改镜头、改绑定，不用碰建模和点击系统。
 * 所有物件 id 都是稳定的；物件组在 3D 场景中用同名 id 注册。
 */
export const ROOM = {
  width: 6.5,
  height: 2.7,
  depth: 6.1,
  zFront: 3.05,
  zBack: -3.05,
};

export const WINDOW = {
  x: 0,
  yMin: 0.94,
  yMax: 2.27,
  width: 2.46,
  z: -3.025,
  fogZ: -2.985,
};

export const CAMERA = {
  initial: { position: [0.25, 1.58, 5.35], target: [0.0, 1.13, -1.05], fov: 42 },
  limits: {
    yaw: [-0.3, 0.3],
    pitch: [-0.065, 0.065],
    dolly: [0.8, 1.3],
    moveX: [-0.6, 0.6],
    moveZ: [-0.35, 0.35],
    windowYaw: [-0.14, 0.14],
    windowPitch: [-0.08, 0.08],
  },
  focus: {
    computer: { position: [-0.48, 1.36, -0.48], target: [0.17, 1.25, -2.38], fov: 34, label: "电脑" },
    tv: { position: [0.85, 1.45, 0.35], target: [2.55, 1.27, -0.82], fov: 32, label: "电视" },
    photo: { position: [-0.84, 1.23, -0.16], target: [-1.42, 0.91, -1.45], fov: 29, label: "照片" },
    calendar: { position: [0.74, 1.65, -0.55], target: [2.56, 1.76, -2.84], fov: 29, label: "挂历" },
    album: { position: [-0.9, 1.85, 1.85], target: [0.0, 0.64, 0.82], fov: 33, label: "相册" },
    handkerchief: { position: [0.0, 1.85, 1.85], target: [0.46, 0.62, 0.55], fov: 32, label: "手帕" },
    books: { position: [0.55, 1.85, 1.85], target: [0.93, 0.67, 0.52], fov: 32, label: "书" },
    window: { position: [0.0, 1.56, -0.04], target: [0.0, 1.57, -3.05], fov: 34, label: "窗户" },
    mural: { position: [-0.55, 1.62, -0.25], target: [-1.84, 1.84, -3.12], fov: 30, label: "壁画" },
    shelfBooks: { position: [1.25, 1.98, -0.4], target: [2.95, 2.09, -1.05], fov: 30, label: "书架画册" },
    wallGallery: { position: [-0.4, 1.82, -0.3], target: [-3.05, 1.96, -1.17], fov: 30, label: "挂画" },
  },
};

/** ids that exist in the procedural room. 新增物件时在这里加一行即可被后台识别。 */
export const OBJECT_DEFINITIONS = [
  { id: "computer", label: "旧电脑" },
  { id: "tv", label: "显像管电视" },
  { id: "photo", label: "桌上的照片" },
  { id: "calendar", label: "2000 年挂历" },
  { id: "album", label: "茶几上的相册" },
  { id: "handkerchief", label: "手帕" },
  { id: "books", label: "手边的书" },
  { id: "speaker", label: "录音机" },
  { id: "deskLamp", label: "台灯" },
  { id: "window", label: "起雾的窗" },
  { id: "mural", label: "墙上的壁画" },
  { id: "shelfBooks", label: "书架上的画册" },
  { id: "wallGallery", label: "左墙的挂画" },
];

/** 点击系统只认 action 名称；新增动作只需在 InteractionController.actions 注册一个处理器。 */
export const ACTION_TYPES = [
  { id: "profile", label: "打开个人简介", targetKind: "none" },
  { id: "tv", label: "打开电视内容", targetKind: "none" },
  { id: "gallery", label: "打开摄影作品集", targetKind: "gallery" },
  { id: "essays", label: "打开随笔/文字", targetKind: "none" },
  { id: "audio", label: "切换环境声音", targetKind: "none" },
  { id: "lamp", label: "切换台灯", targetKind: "none" },
  { id: "window", label: "靠近窗户 / 擦雾", targetKind: "none" },
];

/** 展示形式插件由这个注册表提供。新增形式时：在 ui/gallery/styles 下新增组件并注册。 */
export const GALLERY_STYLE_OPTIONS = [
  { id: "grid", label: "网格 · Grid" },
  { id: "ribbon", label: "横向画廊 · Ribbon" },
  { id: "scatter", label: "桌面铺图 · Scatter" },
  { id: "narrative", label: "图文叙事 · Narrative" },
];

/** 在 3D 场景中的可点击表面之外，悬停/点击都到这些 id 上。 */
export const HOVER_PULSE = 0.9;

/** 调试 / 测试用：暴露最小状态。 */
export const SCENE_VERSION = "1.0.0";
