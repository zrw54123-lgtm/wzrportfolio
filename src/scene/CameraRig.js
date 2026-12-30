import * as THREE from "three";
import { CAMERA } from "../config/scene.js";

const UP = new THREE.Vector3(0, 1, 0);
const easeInOut = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * A small "tethered camera" for the room.
 * - room mode: orbit within limits, dolly within limits, limited truck movement
 * - focus mode: tween to a fixed object preset; window allows a small extra orbit
 * - return: tween back to the exact room view the visitor left
 */
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.camera.fov = CAMERA.initial.fov;
    this.camera.updateProjectionMatrix();
    this.mode = "room";
    this.room = { yaw: 0, pitch: 0, zoom: 1, moveX: 0, moveZ: 0 };
    this.view = {
      position: new THREE.Vector3(...CAMERA.initial.position),
      target: new THREE.Vector3(...CAMERA.initial.target),
      fov: CAMERA.initial.fov,
    };
    this.focusKey = null;
    this.focusOrbit = { yaw: 0, pitch: 0 };
    this.focusOrbitAllowed = false;
    this.tween = null;
    this.onModeChange = null;
    this._tmp = new THREE.Vector3();
    this._tmp2 = new THREE.Vector3();
    this.applyView();
  }

  _setMode(mode, extra = {}) {
    this.mode = mode;
    if (this.onModeChange) this.onModeChange(mode, extra);
  }

  applyView() {
    this.camera.position.copy(this.view.position);
    this.camera.lookAt(this.view.target);
    this.camera.fov = this.view.fov;
    this.camera.updateProjectionMatrix();
  }

  _roomView() {
    const basePos = new THREE.Vector3(...CAMERA.initial.position);
    const target = new THREE.Vector3(...CAMERA.initial.target);
    const offset = basePos.clone().sub(target);
    // orbit around the target
    offset.applyAxisAngle(UP, -this.room.yaw);
    const right = this._tmp.copy(UP).cross(offset).normalize();
    offset.applyAxisAngle(right, this.room.pitch);
    offset.multiplyScalar(1 / this.room.zoom);
    const forward = this._tmp2.copy(target).sub(basePos);
    forward.y = 0;
    forward.normalize();
    const lateral = new THREE.Vector3().copy(UP).cross(forward).normalize();
    const shift = lateral
      .multiplyScalar(this.room.moveX)
      .add(forward.multiplyScalar(this.room.moveZ));
    return {
      position: target.clone().add(offset).add(shift),
      target: target.clone().add(shift),
      fov: CAMERA.initial.fov,
    };
  }

  _focusView() {
    const preset = CAMERA.focus[this.focusKey];
    if (!preset) return null;
    const target = new THREE.Vector3(...preset.target);
    const basePos = new THREE.Vector3(...preset.position);
    const offset = basePos.clone().sub(target);
    offset.applyAxisAngle(UP, -this.focusOrbit.yaw);
    const right = this._tmp.copy(UP).cross(offset).normalize();
    offset.applyAxisAngle(right, this.focusOrbit.pitch);
    return { position: target.clone().add(offset), target, fov: preset.fov };
  }

  // ---------- room-mode inputs ----------
  lookBy(dx, dy) {
    if (this.mode === "room") {
      const k = 0.0024;
      this.room.yaw = THREE.MathUtils.clamp(this.room.yaw - dx * k, CAMERA.limits.yaw[0], CAMERA.limits.yaw[1]);
      this.room.pitch = THREE.MathUtils.clamp(this.room.pitch - dy * k, CAMERA.limits.pitch[0], CAMERA.limits.pitch[1]);
      this.view = this._roomView();
      this.applyView();
      return true;
    }
    if (this.mode === "focus" && this.focusOrbitAllowed) {
      const k = 0.0018;
      this.focusOrbit.yaw = THREE.MathUtils.clamp(this.focusOrbit.yaw - dx * k, CAMERA.limits.windowYaw[0], CAMERA.limits.windowYaw[1]);
      this.focusOrbit.pitch = THREE.MathUtils.clamp(this.focusOrbit.pitch - dy * k, CAMERA.limits.windowPitch[0], CAMERA.limits.windowPitch[1]);
      this.view = this._focusView();
      this.applyView();
      return true;
    }
    return false;
  }

  dollyBy(wheelDelta) {
    if (this.mode !== "room") return false;
    // wheel delta sign: scroll up -> positive deltaY in wheel? caller normalises to zoom-in multiplier
    const factor = Math.exp(wheelDelta * 0.0009);
    this.room.zoom = THREE.MathUtils.clamp(this.room.zoom * factor, CAMERA.limits.dolly[0], CAMERA.limits.dolly[1]);
    this.view = this._roomView();
    this.applyView();
    return true;
  }

  setZoom(zoom, relative = false) {
    if (this.mode !== "room") return false;
    const target = relative ? this.room.zoom * zoom : zoom;
    this.room.zoom = THREE.MathUtils.clamp(target, CAMERA.limits.dolly[0], CAMERA.limits.dolly[1]);
    this.view = this._roomView();
    this.applyView();
    return true;
  }

  moveBy(x, z) {
    if (this.mode !== "room") return false;
    this.room.moveX = THREE.MathUtils.clamp(this.room.moveX + x, CAMERA.limits.moveX[0], CAMERA.limits.moveX[1]);
    this.room.moveZ = THREE.MathUtils.clamp(this.room.moveZ + z, CAMERA.limits.moveZ[0], CAMERA.limits.moveZ[1]);
    this.view = this._roomView();
    this.applyView();
    return true;
  }

  resetRoomSoft() {
    if (this.mode !== "room") return false;
    this.room = { yaw: 0, pitch: 0, zoom: 1, moveX: 0, moveZ: 0 };
    this.view = this._roomView();
    this.applyView();
    return true;
  }

  // ---------- focus / return ----------
  focusOn(key, { allowExtraOrbit = false, onComplete = null } = {}) {
    const preset = CAMERA.focus[key];
    if (!preset) return false;
    this.focusKey = key;
    this.focusOrbit = { yaw: 0, pitch: 0 };
    this.focusOrbitAllowed = allowExtraOrbit;
    this._beginTween({
      position: new THREE.Vector3(...preset.position),
      target: new THREE.Vector3(...preset.target),
      fov: preset.fov,
    }, 1.08, "tween", () => {
      this._setMode("focus", { focusKey: key });
      if (onComplete) onComplete();
    });
    return true;
  }

  returnToRoom({ onComplete = null } = {}) {
    this._beginTween(this._roomView(), 0.92, "returning", () => {
      this.focusKey = null;
      this.focusOrbit = { yaw: 0, pitch: 0 };
      this.focusOrbitAllowed = false;
      this._setMode("room", {});
      this.view = this._roomView();
      this.applyView();
      if (onComplete) onComplete();
    });
  }

  resetView({ onComplete = null } = {}) {
    this.room = { yaw: 0, pitch: 0, zoom: 1, moveX: 0, moveZ: 0 };
    if (this.mode === "focus") {
      this.returnToRoom({ onComplete });
      return true;
    }
    if (this.mode === "room") {
      const end = this._roomView();
      this._beginTween(end, 0.65, "returning", () => {
        this._setMode("room", {});
        if (onComplete) onComplete();
      });
      return true;
    }
    return false;
  }

  _beginTween(end, duration, mode, done) {
    this.tween = {
      elapsed: 0,
      duration,
      from: { position: this.view.position.clone(), target: this.view.target.clone(), fov: this.view.fov },
      to: { position: end.position.clone(), target: end.target.clone(), fov: end.fov },
      done,
    };
    this._setMode(mode, {});
  }

  update(dt) {
    if (!this.tween) return;
    const tw = this.tween;
    tw.elapsed += Math.min(dt, 0.05);
    const u = Math.min(1, tw.elapsed / tw.duration);
    const e = easeInOut(u);
    this.view.position.lerpVectors(tw.from.position, tw.to.position, e);
    this.view.target.lerpVectors(tw.from.target, tw.to.target, e);
    this.view.fov = tw.from.fov + (tw.to.fov - tw.from.fov) * e;
    this.applyView();
    if (u >= 1) {
      const done = tw.done;
      this.tween = null;
      if (done) done();
    }
  }

  get busy() {
    return this.mode === "tween" || this.mode === "returning";
  }
}
