import { registerGalleryStyle } from "../registry.js";
import grid from "./grid.js";
import ribbon from "./ribbon.js";
import scatter from "./scatter.js";
import narrative from "./narrative.js";

let loaded = false;

/** Importing this module installs the built-in gallery presentation plugins. */
export function registerBuiltinGalleryStyles() {
  if (loaded) return;
  loaded = true;
  [grid, ribbon, scatter, narrative].forEach(registerGalleryStyle);
}

registerBuiltinGalleryStyles();

export { grid, ribbon, scatter, narrative };
