import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

function apply(mesh, parent, pos, opts = {}) {
  mesh.position.set(pos[0], pos[1], pos[2]);
  if (opts.rotation) mesh.rotation.set(opts.rotation[0], opts.rotation[1], opts.rotation[2]);
  if (opts.scale) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
  mesh.castShadow = opts.cast ?? true;
  mesh.receiveShadow = opts.receive ?? true;
  if (opts.name) mesh.name = opts.name;
  if (opts.userData) Object.assign(mesh.userData, opts.userData);
  parent?.add(mesh);
  return mesh;
}

export function box(parent, material, size, pos, opts = {}) {
  return apply(new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material), parent, pos, opts);
}

export function rbox(parent, material, size, radius, pos, opts = {}) {
  const r = Math.max(0.001, Math.min(radius, Math.min(size[0], size[1], size[2]) * 0.49));
  return apply(new THREE.Mesh(new RoundedBoxGeometry(size[0], size[1], size[2], opts.segments ?? 3, r), material), parent, pos, opts);
}

export function cyl(parent, material, rTop, rBottom, height, pos, opts = {}) {
  const geometry = new THREE.CylinderGeometry(rTop, rBottom, height, opts.segments ?? 24, 1, opts.open ?? false);
  return apply(new THREE.Mesh(geometry, material), parent, pos, opts);
}

export function sphere(parent, material, radius, pos, opts = {}) {
  const geometry = new THREE.SphereGeometry(radius, opts.widthSegments ?? 20, opts.heightSegments ?? 14);
  return apply(new THREE.Mesh(geometry, material), parent, pos, opts);
}

export function torus(parent, material, radius, tube, pos, opts = {}) {
  const geometry = new THREE.TorusGeometry(radius, tube, opts.radialSegments ?? 8, opts.tubularSegments ?? 28, opts.arc ?? Math.PI * 2);
  return apply(new THREE.Mesh(geometry, material), parent, pos, opts);
}

export function plane(parent, material, size, pos, opts = {}) {
  const seg = opts.segments ?? [1, 1];
  return apply(new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1], seg[0], seg[1]), material), parent, pos, opts);
}

export function tube(parent, material, points, radius, pos = [0, 0, 0], opts = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geometry = new THREE.TubeGeometry(curve, opts.segments ?? 28, radius, opts.radialSegments ?? 6, false);
  return apply(new THREE.Mesh(geometry, material), parent, pos, opts);
}

export function setGroupShadows(group, cast = true, receive = true) {
  group.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = cast;
      node.receiveShadow = receive;
    }
  });
}

export function makeLampLight(color, intensity, distance, decay = 2) {
  const light = new THREE.PointLight(color, intensity, distance, decay);
  light.castShadow = false;
  return light;
}
