import * as THREE from "three";
import { objectHasContent } from "../content/availability.js";

const MOVE_SPEED = 0.13;

/**
 * All pointer / wheel / keyboard input for the room, plus stable object actions.
 * It is intentionally unaware of how a gallery is laid out or which photo is open.
 */
export class InteractionController {
  constructor({
    canvas, camera, rig, room, fog, audio, ui, postfx, content, fireworks = null,
  }) {
    this.canvas = canvas;
    this.camera = camera;
    this.rig = rig;
    this.room = room;
    this.fog = fog;
    this.audio = audio;
    this.ui = ui;
    this.postfx = postfx;
    this.content = content;
    this.fireworks = fireworks;

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.hoveredId = null;
    this.hoverRaf = 0;
    this.pendingHover = null;
    this.lastPointer = { x: 0, y: 0, clientX: 0, clientY: 0 };
    this.drag = null;
    this.touches = new Map();
    this.pinch = null;
    this.windowFocus = false;
    this.pendingFocus = null;
    this.lamp = {
      on: content.lights?.lampDefaultOn !== false,
      brightness: Number(content.lights?.lampDefaultBrightness ?? 0.82),
    };

    this.normalMeshes = room.interactiveMeshes.filter((m) => m.userData.role !== "fog");
    this.outlineCache = new Map();
    for (const mesh of room.interactiveMeshes) {
      const id = mesh.userData.objectId;
      if (!id) continue;
      if (mesh.userData.role === "fog" || mesh.userData.noOutline) continue;
      if (mesh.material && mesh.material.transparent) continue;
      if (!this.outlineCache.has(id)) this.outlineCache.set(id, []);
      this.outlineCache.get(id).push(mesh);
    }

    this._bindPointer();
    this._bindKeyboard();
    this._bindWheel();
    this.room.setLampLevel(this.lamp.brightness, this.lamp.on);
    this.ui.setLampState(this.lamp);
    this._syncFogDock(false);
  }

  // ---------- coordinate helpers ----------
  _setNdc(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.lastPointer.x = this.ndc.x;
    this.lastPointer.y = this.ndc.y;
    this.lastPointer.clientX = clientX;
    this.lastPointer.clientY = clientY;
    return this.ndc;
  }

  _raycastFog(clientX, clientY) {
    this.raycaster.setFromCamera(this._setNdc(clientX, clientY), this.camera);
    const hits = this.raycaster.intersectObject(this.fog.mesh, false);
    return hits.length ? hits[0] : null;
  }

  _pick(clientX, clientY) {
    this.raycaster.setFromCamera(this._setNdc(clientX, clientY), this.camera);
    // Far-to-near? no: near-to-far. Skip disabled objects until something valid is found.
    const hits = this.raycaster.intersectObjects(this.normalMeshes, false);
    for (const hit of hits) {
      const id = hit.object.userData.objectId;
      if (!id) continue;
      const obj = this.content.objects?.[id];
      if (!obj || !objectHasContent(obj, this.content)) continue;
      return { id, object: obj, hit };
    }
    return null;
  }

  // ---------- pointer / touch ----------
  _bindPointer() {
    const c = this.canvas;
    c.addEventListener("pointerdown", (e) => this._pointerDown(e));
    c.addEventListener("pointermove", (e) => this._pointerMove(e));
    c.addEventListener("pointerup", (e) => this._pointerUp(e));
    c.addEventListener("pointercancel", (e) => this._pointerUp(e, true));
    c.addEventListener("pointerleave", () => { if (!this.drag) this._clearHover(); });
    c.addEventListener("contextmenu", (e) => e.preventDefault());
    c.addEventListener("webglcontextlost", (e) => e.preventDefault());
  }

  _pointerDown(e) {
    if (e.pointerType === "mouse" && e.button === 1) return;
    if (this.rig.busy) return;
    if (this.ui.lightbox?.isOpen) return;

    if (this.ui.deviceOpen) this.ui.closeDevice();

    if (e.pointerType === "touch") {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touches.size >= 2) {
        this._beginPinch();
        if (this.drag) this.drag.cancelled = true;
        return;
      }
    }

    if (this.windowFocus) {
      if (this.rig.mode !== "focus") return;
      let mode = "wipe";
      if (e.pointerType === "mouse" && (e.button === 2 || (e.button === 0 && e.shiftKey))) mode = "orbit";
      if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 2) return;
      this._beginDrag(e, mode);
      if (mode === "wipe") this._wipeAt(e.clientX, e.clientY);
      return;
    }

    if (this.rig.mode !== "room" || this.ui.currentPanel || this.ui.indexOpen) return;

    let mode = "look";
    if (e.pointerType === "mouse") {
      if (e.button === 2 || (e.button === 0 && e.shiftKey)) mode = "pan";
      else if (e.button !== 0) return;
    }
    this._beginDrag(e, mode);
  }

  _beginDrag(e, mode) {
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* not fatal */ }
    this.drag = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      button: e.button,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
      lastUV: null,
      cancelled: false,
    };
    this._clearHover();
  }

  _beginPinch() {
    const points = [...this.touches.values()].slice(0, 2);
    if (points.length < 2) return;
    this.pinch = {
      dist: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y),
      cx: (points[0].x + points[1].x) / 2,
      cy: (points[0].y + points[1].y) / 2,
    };
    this.drag = null;
    this._clearHover();
  }

  _pointerMove(e) {
    if (e.pointerType === "touch" && this.touches.has(e.pointerId)) {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (e.pointerType === "touch" && this.touches.size >= 2 && this.pinch) {
      const points = [...this.touches.values()].slice(0, 2);
      if (points.length >= 2) {
        const dist = Math.max(1, Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y));
        const cx = (points[0].x + points[1].x) / 2;
        const cy = (points[0].y + points[1].y) / 2;
        const dx = cx - this.pinch.cx;
        const dy = cy - this.pinch.cy;
        if (this.rig.mode === "room" && Math.abs(dist - this.pinch.dist) > 0.5) {
          this.rig.setZoom(this.rig.room.zoom * (dist / this.pinch.dist), false);
        } else if (this.windowFocus && this.rig.mode === "focus") {
          this.rig.lookBy(dx, dy);
        }
        this.pinch.dist = dist;
        this.pinch.cx = cx;
        this.pinch.cy = cy;
        return;
      }
    }

    if (!this.drag || this.drag.pointerId !== e.pointerId) {
      if (e.pointerType === "mouse") this._scheduleHover(e.clientX, e.clientY);
      return;
    }
    const drag = this.drag;
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    const total = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (total > 5) drag.moved = true;

    if (drag.mode === "look") {
      if (this.rig.mode === "room") this.rig.lookBy(dx, dy);
    } else if (drag.mode === "pan") {
      if (this.rig.mode === "room") this.rig.moveBy(-dx * 0.0019, 0);
    } else if (drag.mode === "orbit") {
      if (this.rig.mode === "focus") this.rig.lookBy(dx, dy);
    } else if (drag.mode === "wipe") {
      this._wipeAt(e.clientX, e.clientY, drag);
    }
  }

  _pointerUp(e, cancelled = false) {
    if (e.pointerType === "touch") {
      this.touches.delete(e.pointerId);
      if (this.touches.size < 2) this.pinch = null;
    }
    const drag = this.drag;
    if (!drag) return;
    if (drag.pointerId !== e.pointerId) return;

    try {
      if (this.canvas.hasPointerCapture(e.pointerId)) this.canvas.releasePointerCapture(e.pointerId);
    } catch { /* ignore */ }
    this.drag = null;

    if (cancelled || drag.cancelled) return;
    const isClick = !drag.moved && performance.now() - drag.startTime < 650;
    if (isClick && drag.mode === "look" && this.rig.mode === "room" && !this.windowFocus) {
      if (drag.pointerType !== "mouse" || drag.button === 0) {
        const pick = this._pick(e.clientX, e.clientY);
        if (pick) this.trigger(pick.id);
      }
    }
    if (e.pointerType === "mouse" && this.rig.mode === "room") this._scheduleHover(e.clientX, e.clientY);
  }

  _wipeAt(clientX, clientY, drag = this.drag) {
    if (!this.fog.active) return;
    const hit = this._raycastFog(clientX, clientY);
    if (!hit || !hit.uv) {
      if (drag) drag.lastUV = null;
      return;
    }
    const uv = { x: hit.uv.x, y: hit.uv.y };
    if (drag && drag.lastUV) this.fog.wipeLine(drag.lastUV, uv);
    else this.fog.wipeFromUV(uv.x, uv.y);
    if (drag) drag.lastUV = uv;
  }

  _bindWheel() {
    this.canvas.addEventListener("wheel", (e) => {
      if (this.rig.mode !== "room" || this.windowFocus) return;
      e.preventDefault();
      const delta = Math.max(-220, Math.min(220, -e.deltaY));
      this.rig.dollyBy(delta);
    }, { passive: false });
  }

  // ---------- hover ----------
  _scheduleHover(clientX, clientY) {
    this.pendingHover = { clientX, clientY };
    if (this.hoverRaf) return;
    this.hoverRaf = requestAnimationFrame(() => {
      this.hoverRaf = 0;
      const p = this.pendingHover;
      this.pendingHover = null;
      if (!p) return;
      if (this.rig.mode !== "room" || this.windowFocus || this.drag || this.ui.indexOpen || this.ui.deviceOpen || this.ui.currentPanel) {
        this._clearHover();
        return;
      }
      const pick = this._pick(p.clientX, p.clientY);
      if (pick) {
        if (this.hoveredId !== pick.id) {
          this.hoveredId = pick.id;
          this.postfx.setHover(this.outlineCache.get(pick.id) || []);
        }
        this.ui.showHover(pick.object, p.clientX, p.clientY);
        this.canvas.classList.add("is-hovering");
      } else {
        this._clearHover();
      }
    });
  }

  _clearHover() {
    this.hoveredId = null;
    this.postfx?.setHover([]);
    this.ui.hideHover();
    this.canvas.classList.remove("is-hovering");
  }

  // ---------- actions ----------
  trigger(id) {
    if (this.rig.busy) return false;
    const obj = this.content.objects?.[id];
    if (!obj || !objectHasContent(obj, this.content)) return false;
    if (this.ui.indexOpen) this.ui.closeIndex();
    this._clearHover();
    const action = obj.action;
    // Custom sound channels can bind to any object. The click also unlocks a blocked AudioContext.
    if (this.audio?.triggerForObject) this.audio.triggerForObject(id).catch(() => {});

    if (action === "lamp") {
      this.toggleLamp();
      this.ui.openDevice("lamp");
      return true;
    }
    if (action === "audio") {
      if (!this.audio.running || this.audio.muted) this.ui.openDevice("sound", { enableAudio: true });
      else {
        this.audio.disable();
        this.ui.openDevice("sound");
      }
      if (this.rig.mode !== "room") this.ui.closeDevice();
      return true;
    }
    if (action === "window") {
      this.ui.closeDevice();
      this.pendingFocus = { action, target: obj.target || "window", objectId: id };
      this.rig.focusOn(obj.focus || "window", {
        allowExtraOrbit: true,
        onComplete: () => this._enterWindowFocus(),
      });
      return true;
    }
    if (["profile", "tv", "gallery", "essays"].includes(action)) {
      const focus = obj.focus || (action === "profile" ? "computer" : action === "tv" ? "tv" : id);
      this.ui.closeDevice();
      this.pendingFocus = { action, target: obj.target || action, objectId: id };
      this.rig.focusOn(focus, {
        allowExtraOrbit: false,
        onComplete: () => {
          const pending = this.pendingFocus;
          this.pendingFocus = null;
          if (!pending) return;
          this.ui.openContent(pending.action, pending.target, pending.objectId);
        },
      });
      return true;
    }
    this.ui.toast("这个物件还没有绑定动作。");
    return false;
  }

  _enterWindowFocus() {
    if (!this.pendingFocus || this.pendingFocus.action !== "window") return;
    this.pendingFocus = null;
    this.windowFocus = true;
    this.fog.enter();
    this.ui.setMode("focus");
    this._syncFogDock(true);
    this.canvas.classList.add("cursor-wipe");
  }

  _exitWindowFocus() {
    this.windowFocus = false;
    this.fog.exit();
    this._syncFogDock(false);
    this.canvas.classList.remove("cursor-wipe");
    this._clearHover();
  }

  _syncFogDock(show) {
    this.ui.showWindowDock(!!show, {
      refog: this.fog ? this.fog.refogEnabled : true,
      active: !!show,
      mistProgress: this.fog ? this.fog.mistProgress : 0,
    });
  }

  closeFocus() {
    if (this.windowFocus) this._exitWindowFocus();
    if (this.ui.currentPanel) this.ui.hideContent();
    this.pendingFocus = null;
    if (this.rig.mode === "focus" || this.rig.mode === "tween") {
      this.rig.returnToRoom({
        onComplete: () => {
          this.windowFocus = false;
          this._clearHover();
        },
      });
      return true;
    }
    return false;
  }

  resetView() {
    if (this.rig.mode === "room") {
      this.ui.closeIndex();
      this.ui.closeDevice();
      this.rig.resetView();
      return true;
    }
    return false;
  }

  toggleLamp() {
    this.lamp.on = !this.lamp.on;
    this.room.setLampLevel(this.lamp.brightness, this.lamp.on);
    this.ui.setLampState(this.lamp);
    return this.lamp.on;
  }

  setLampBrightness(value) {
    const b = Math.max(0, Math.min(1.5, Number(value) || 0));
    this.lamp.brightness = b;
    if (b > 0 && !this.lamp.on) this.lamp.on = true;
    this.room.setLampLevel(this.lamp.brightness, this.lamp.on);
    this.ui.setLampState(this.lamp);
  }

  refogNow() {
    if (this.fog.active) this.fog.refogNow();
  }

  toggleRefog() {
    if (!this.fog.active) return;
    this.fog.setRefog(!this.fog.refogEnabled);
    this.ui.showWindowDock(true, { refog: this.fog.refogEnabled, active: true });
  }

  // ---------- keyboard ----------
  _bindKeyboard() {
    window.addEventListener("keydown", (e) => this._keydown(e));
  }

  _keydown(e) {
    if (this.ui.lightbox?.isOpen) return; // PhotoLightbox has its own Esc / arrow handler
    if (e.key === "Escape") {
      if (this.ui.dismissOverlays()) {
        e.preventDefault();
        return;
      }
      if (this.windowFocus || this.ui.currentPanel || this.pendingFocus || this.rig.mode === "tween") {
        e.preventDefault();
        this.closeFocus();
      }
      return;
    }
    const tag = (document.activeElement?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || document.activeElement?.isContentEditable) return;
    if (this.rig.mode !== "room" || this.windowFocus || this.ui.currentPanel || this.ui.indexOpen || this.ui.deviceOpen || this.ui.guestbookOpen) return;

    const key = e.key.toLowerCase();
    let handled = true;
    if (key === "a" || e.key === "ArrowLeft") this.rig.moveBy(-MOVE_SPEED, 0);
    else if (key === "d" || e.key === "ArrowRight") this.rig.moveBy(MOVE_SPEED, 0);
    else if (key === "w" || e.key === "ArrowUp") this.rig.moveBy(0, 0.08);
    else if (key === "s" || e.key === "ArrowDown") this.rig.moveBy(0, -0.08);
    else if (key === "+" || key === "=") this.rig.setZoom(this.rig.room.zoom * 1.07, false);
    else if (key === "-" || key === "_") this.rig.setZoom(this.rig.room.zoom / 1.07, false);
    else if (key === "0") this.rig.resetRoomSoft();
    else handled = false;
    if (handled) e.preventDefault();
  }
}
