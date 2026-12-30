/**
 * 感官与保护设置集中在这里，方便之后只改一个文件。
 * 新增开场 / 灯光 / 防保存的参数都在此；内容文字仍由管理后台 data/content.json 管理。
 */
export const EXPERIENCE_CONFIG = {
  title: "昨日的明天",
  titleEn: "YESTERDAY'S TOMORROW",

  // 写实时空隧道开场（Three.js，独立 WebGL 画布，不占用客厅场景）
  intro: {
    enabled: true,
    minDuration: 3.4,       // 即使客厅提前加载好，也让隧道至少播放这么久（秒）
    exitDuration: 1.15,     // 进入客厅前的加速 / 白光转场（秒）
    fastExitDuration: 0.3,  // 点「跳过开场」后的转场（秒）
    skipLabel: "跳过开场",
    maxPixelRatio: 1.5,
    starCount: 900,          // 星点数量
    streakCount: 150,        // 近景星轨数量
    ringCount: 30,           // 扭曲隧道光环数量
    length: 150,             // 隧道深度（世界单位）
    speed: 15,               // 穿梭基础速度
    curve: 0.62,             // 隧道中线扭曲幅度
    twist: 0.05,             // 光环旋转 / 空间扭曲强度
    glow: 1.18,              // 中心柔光强度
    palette: ["#f1d2a0", "#c8a77a", "#829dae", "#9785b4", "#d79a6a"],
  },

  // 柔和的暖光、自然阴影、木质反光
  lighting: {
    exposure: 1.04,
    ambient: { color: 0xe6d3b4, intensity: 0.25 },
    hemi: { sky: 0x889aae, ground: 0x4a332b, intensity: 0.32 },
    window: { color: 0x86a4c8, intensity: 0.23 },
    fill: { color: 0xffd1a0, intensity: 0.25 },
    warmBounce: { color: 0xffc38a, intensity: 3.2, distance: 5.6, position: [-1.9, 1.5, 1.35] },
    warmRim: { color: 0xffd6a5, intensity: 1.8, distance: 5.0, position: [2.1, 1.65, 2.3] },
    pendant: { color: 0xffcb95, intensity: 41, angle: 1.14, penumbra: 0.94 },
    shadow: { mapSize: 2048, bias: -0.00045, normalBias: 0.028, radius: 3.5 },
    roughness: { floor: 0.5, wood: 0.65, woodLight: 0.68, woodDark: 0.72 },
  },

  // 只在公开客厅页生效；后台管理不受影响。浏览器无法真正阻止截图/录屏/查看已加载素材。
  protection: {
    enabled: true,
    disableTextCopy: true,
    disableImageSave: true,
    disableVideoDownload: true,
  },
};
