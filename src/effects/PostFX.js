import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutlinePass } from "three/addons/postprocessing/OutlinePass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

const FilmShader = {
  name: "MillenniumFilmShader",
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    resolution: { value: new THREE.Vector2(1, 1) },
    grain: { value: 0.038 },
    scanline: { value: 0.028 },
    vignette: { value: 0.28 },
    chroma: { value: 0.0014 },
    wobble: { value: 0.0005 },
    saturation: { value: 0.9 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform vec2 resolution;
    uniform float grain;
    uniform float scanline;
    uniform float vignette;
    uniform float chroma;
    uniform float wobble;
    uniform float saturation;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 uv = vUv;
      // very slight horizontal line wobble, like a tired tape
      uv.x += sin(uv.y * 480.0 + time * 1.7) * wobble * (0.35 + uv.y * 0.65);
      vec2 c = uv - 0.5;
      float r2 = dot(c, c);
      float ca = chroma * (0.25 + r2);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + c * ca).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - c * ca).b;

      // scanlines, softer than a raw shader
      float scan = 0.5 + 0.5 * sin(uv.y * resolution.y * 1.55 + time * 2.0);
      col *= 1.0 - scanline * scan;

      // lens / VHS vignette
      col *= 1.0 - vignette * smoothstep(0.1, 0.82, r2 * 1.85);
      // gentle warmth in highlights, faded blacks
      col = mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, saturation);
      col = pow(col, vec3(0.985));
      col += vec3(0.012, 0.009, 0.005);

      // fine film grain at a low amplitude
      float g = hash(uv * resolution + vec2(time * 113.0, time * 57.0)) - 0.5;
      col += g * grain * (1.0 - 0.4 * r2);

      // one faint rolling tracking band
      float bandPos = fract(time * 0.035) * 1.35 - 0.18;
      float band = smoothstep(0.012, 0.0, abs(uv.y - bandPos));
      col += vec3(0.05, 0.04, 0.03) * band * 0.17;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    const size = renderer.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.outline = new OutlinePass(new THREE.Vector2(size.x, size.y), scene, camera);
    this.outline.edgeStrength = 3.2;
    this.outline.edgeGlow = 0.38;
    this.outline.edgeThickness = 1.0;
    this.outline.pulsePeriod = 0;
    this.outline.visibleEdgeColor.set("#f3d09a");
    this.outline.hiddenEdgeColor.set("#7e5d3e");
    this.outline.selectedObjects = [];
    this.composer.addPass(this.outline);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.24, 0.42, 0.93);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.film = new ShaderPass(FilmShader);
    this.composer.addPass(this.film);
    this.vhs = true;
    this._initialFilm = {
      grain: 0.038, scanline: 0.028, vignette: 0.28, chroma: 0.0014, wobble: 0.0005,
    };
    this._time = 0;
  }

  setSize(width, height, pixelRatio = 1) {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.film.uniforms.resolution.value.set(width * pixelRatio, height * pixelRatio);
  }

  setHover(meshes) {
    this.outline.selectedObjects = meshes || [];
  }

  setVHS(enabled) {
    this.vhs = !!enabled;
    const u = this.film.uniforms;
    const base = this._initialFilm;
    u.grain.value = this.vhs ? base.grain : 0;
    u.scanline.value = this.vhs ? base.scanline : 0;
    u.chroma.value = this.vhs ? base.chroma : 0;
    u.wobble.value = this.vhs ? base.wobble : 0;
    u.vignette.value = this.vhs ? base.vignette : 0.18;
  }

  update(time) {
    this._time = time;
    this.film.uniforms.time.value = time;
  }

  render(dt = 0.016) {
    this.composer.render(dt);
  }
}
