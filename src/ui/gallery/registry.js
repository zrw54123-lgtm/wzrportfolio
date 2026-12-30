/**
 * 画廊展示形式插件注册表
 * ------------------------
 * 一个展示形式只需要：{ id, label, description?, render(container, context) }。
 * 点击、全屏查看、键盘切换和 3D 镜头都不关心具体形式。
 * 新形式：在 styles/ 目录新建模块，在 styles/index.js 里 registerGalleryStyle(...)。
 */
const registry = new Map();

export function registerGalleryStyle(style) {
  if (!style || !style.id || typeof style.render !== "function") {
    throw new Error("Gallery style 需要 id 与 render(container, context)");
  }
  registry.set(style.id, style);
  return style;
}

export function getGalleryStyle(id) {
  return registry.get(id) || registry.get("grid") || [...registry.values()][0];
}

export function listGalleryStyles() {
  return [...registry.values()].map(({ id, label, description }) => ({ id, label, description }));
}

export function hasGalleryStyle(id) {
  return registry.has(id);
}
