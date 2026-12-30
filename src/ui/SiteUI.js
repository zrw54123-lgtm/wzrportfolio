import { esc, safeUrl, pad2 } from "./dom.js";
import {
  renderProfilePanel, renderTvPanel, renderGalleryPanel, renderEssaysPanel,
  renderEssayDetail, renderMissingPanel, galleryPanelHead,
} from "./panels.js";
import { getGalleryStyle, listGalleryStyles } from "./gallery/registry.js";
import "./gallery/styles/index.js";
import { PhotoLightbox } from "./PhotoLightbox.js";
import { EXPERIENCE_CONFIG } from "../config/experience.js";
import { objectHasContent } from "../content/availability.js";

const $ = (id) => document.getElementById(id);
const isEditableTarget = (target) => !!(target?.closest?.("input, textarea, select, [contenteditable='true']"));

function padNumber(n) {
  return String(Math.round(n)).padStart(2, "0");
}

export class SiteUI {
  constructor({ content, audio, callbacks = {}, backendMode = false }) {
    this.content = content;
    this.audio = audio;
    this.cb = callbacks;
    this.backendMode = !!backendMode;
    this.root = $("app");
    this.canvas = $("scene-canvas");
    this.contentLayer = $("content-layer");
    this.indexLayer = $("index-layer");
    this.indexPanel = this.indexLayer.querySelector(".index-panel");
    this.deviceLayer = $("device-layer");
    this.soundPanel = $("sound-panel");
    this.lampPanel = $("lamp-panel");
    this.windowDock = $("window-dock");
    this.hoverEl = $("hover-hint");
    this.toastEl = $("toast");
    this.loading = $("loading");
    this.loadingFill = $("loading-fill");
    this.loadingStatus = $("loading-status");
    this.soundLabel = $("sound-label");
    this.soundGate = $("sound-gate");
    this.guestbookLayer = $("guestbook-layer");
    this.guestbookPanel = this.guestbookLayer?.querySelector(".guestbook-panel");
    this.guestbookForm = $("guestbook-form");

    this.currentPanel = null;
    this.currentGallery = null;
    this.essayIndex = null;
    this.indexOpen = false;
    this.deviceOpen = null;
    this.guestbookOpen = false;
    this._guestbookSubmitting = false;
    this._guestbookLastFocus = null;
    this._guestbookCloseTimer = 0;
    this.roomMode = "loading";
    this._toastTimer = 0;
    this._toastHideTimer = 0;
    this._lastHoverKey = "";
    this._lastX = 0;
    this._lastY = 0;
    this._indexCloseTimer = 0;
    this.lampState = {
      on: content.lights?.lampDefaultOn !== false,
      brightness: Number(content.lights?.lampDefaultBrightness ?? 0.82),
    };

    if (window.matchMedia?.("(pointer: coarse)")?.matches) {
      const gesture = document.getElementById("gesture-hint");
      if (gesture) gesture.innerHTML = "单指环视<span>·</span>双指缩放<span>·</span>轻点一件旧物";
      const fogHint = document.querySelector(".window-dock-hint");
      if (fogHint) fogHint.textContent = "单指拖动擦雾 · 双指拖动换个角度";
    }
    this.setVHS(content.ui?.vhs !== false);
    this.setMode("loading");
    this._bindStatic();
    this._bindContentDelegation();
    this._bindProtection();
    this._bindAudioPanel();
    this._bindVideoSoundFocus();
    this._bindLampPanel();
    this._bindGuestbook();
    this._buildAudioChannels();

    this.lightbox = new PhotoLightbox({ onClose: () => {} });
    this.updateObjectCount();
    this.setLampState(this.lampState);
    if (this.audio) {
      this.audio.onChange((state) => this.updateAudio(state));
      this.updateAudio(this.audio.getState());
    }
  }

  _on(id, event, fn) {
    const el = $(id);
    if (el) el.addEventListener(event, fn);
    return el;
  }

  _bindStatic() {
    this._on("btn-guestbook", "click", () => this.openGuestbook());
    this._on("btn-objects", "click", () => {
      if (this.roomMode !== "room") return;
      this.indexOpen ? this.closeIndex() : this.openIndex();
    });
    this._on("btn-sound", "click", () => {
      if (this.roomMode !== "room") return;
      this.deviceOpen === "sound" ? this.closeDevice() : this.openDevice("sound");
    });
    this._on("sound-gate", "click", async () => {
      if (!this.audio) return;
      const ok = await this.audio.enableFromGesture().catch(() => false);
      if (ok) this.toast("声音已开启。客厅的环境音会轻轻响起。", 2800);
    });
    this._on("btn-index-close", "click", () => this.closeIndex());
    this.indexLayer.querySelectorAll("[data-index-close]").forEach((el) => el.addEventListener("click", () => this.closeIndex()));
    $("index-list")?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-object-id]");
      if (!btn) return;
      const id = btn.dataset.objectId;
      this.closeIndex();
      this.cb.onObject?.(id);
    });
    this._on("btn-sound-close", "click", () => this.closeDevice());
    this._on("btn-lamp-close", "click", () => this.closeDevice());
    this._on("btn-move-left", "click", () => this._padClick(-1, 0));
    this._on("btn-move-right", "click", () => this._padClick(1, 0));
    this._on("btn-zoom-in", "click", () => this.cb.onZoom?.(1.085));
    this._on("btn-zoom-out", "click", () => this.cb.onZoom?.(1 / 1.085));
    this._on("btn-reset", "click", () => this.cb.onReset?.());
    this._bindHold("btn-move-left", () => this.cb.onMoveLateral?.(-1));
    this._bindHold("btn-move-right", () => this.cb.onMoveLateral?.(1));
    this._bindHold("btn-zoom-in", () => this.cb.onZoom?.(1.035));
    this._bindHold("btn-zoom-out", () => this.cb.onZoom?.(1 / 1.035));
    this._on("btn-refog-now", "click", () => this.cb.onWindowRefog?.());
    this._on("btn-refog-toggle", "click", () => this.cb.onWindowToggleRefog?.());
    this._on("btn-window-back", "click", () => this.cb.onWindowBack?.());
    // index focus trap
    this.indexPanel.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const items = [...this.indexPanel.querySelectorAll("button:not([disabled]), [tabindex='0']")].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  _bindHold(id, fn) {
    const el = $(id);
    if (!el) return;
    let timer = 0;
    let delay = 0;
    const stop = () => {
      clearInterval(timer);
      clearTimeout(delay);
      timer = 0;
      delay = 0;
    };
    el.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || el.disabled) return;
      // first invocation is handled by the normal click event; hold repeats every 65ms
      delay = setTimeout(() => { timer = setInterval(fn, 65); }, 330);
    });
    ["pointerup", "pointerleave", "pointercancel", "pointerout"].forEach((ev) => el.addEventListener(ev, stop));
    el.addEventListener("blur", stop);
    el.addEventListener("keydown", (event) => {
      if (event.key === " " || event.key === "Enter") event.preventDefault();
    });
  }

  _padClick(x) {
    this.cb.onMoveLateral?.(x * 0.72);
  }

  _bindContentDelegation() {
    this.contentLayer.addEventListener("click", (event) => {
      if (event.target.closest("[data-action='close-panel']")) {
        event.preventDefault();
        this.cb.onCloseContent?.();
        return;
      }
      if (event.target.closest("[data-action='open-guestbook']")) {
        event.preventDefault();
        this.openGuestbook();
        return;
      }
      const essayBtn = event.target.closest("[data-essay-index]");
      if (essayBtn) {
        this._showEssay(Number(essayBtn.dataset.essayIndex));
        return;
      }
      if (event.target.closest("[data-essay-back]")) {
        this._showEssayList();
        return;
      }
      const photoBtn = event.target.closest("[data-photo-index]");
      if (photoBtn && this.currentGallery) {
        this.lightbox.open(this.currentGallery, Number(photoBtn.dataset.photoIndex));
      }
    });
    // Fullscreen fallback for the backdrop area of the lightbox is handled in PhotoLightbox.
  }

  _bindProtection() {
    const cfg = EXPERIENCE_CONFIG.protection || {};
    if (!cfg.enabled) return;
    document.documentElement.classList.add("is-protected");
    if (cfg.disableImageSave) {
      document.addEventListener("contextmenu", (event) => {
        if (isEditableTarget(event.target)) return;
        event.preventDefault();
      }, true);
      document.addEventListener("dragstart", (event) => {
        if (event.target?.closest?.("img, video")) event.preventDefault();
      }, true);
    }
    if (cfg.disableTextCopy) {
      document.addEventListener("copy", (event) => { if (!isEditableTarget(event.target)) event.preventDefault(); });
      document.addEventListener("cut", (event) => { if (!isEditableTarget(event.target)) event.preventDefault(); });
      document.addEventListener("selectstart", (event) => { if (!isEditableTarget(event.target)) event.preventDefault(); });
    }
    window.addEventListener("keydown", (event) => {
      const k = String(event.key || "").toLowerCase();
      if ((event.ctrlKey || event.metaKey) && (k === "s" || k === "u") && !isEditableTarget(event.target)) event.preventDefault();
    });
  }

  _protectMedia(root = document) {
    if (!EXPERIENCE_CONFIG.protection?.enabled) return;
    for (const video of root.querySelectorAll?.("video") || []) {
      try {
        if (EXPERIENCE_CONFIG.protection.disableVideoDownload) {
          video.setAttribute("controlslist", "nodownload noremoteplayback");
          video.disablePictureInPicture = true;
        }
      } catch { /* older browsers */ }
    }
    for (const img of root.querySelectorAll?.("img") || []) img.setAttribute("draggable", "false");
  }

  _bindAudioPanel() {
    this._on("audio-enable", "click", async () => {
      if (!this.audio) return;
      if (this.audio.running && !this.audio.muted) this.audio.disable();
      else await this.audio.enableFromGesture().catch((error) => this.toast("声音没有打开：" + error.message));
    });
    this._on("audio-pause", "click", () => this.audio?.togglePause());
    this._on("audio-master", "input", (event) => this.audio?.setMasterVolume(Number(event.target.value) / 100));
  }

  /** While any on-page video is playing, the room audio (BGM, loops, object sounds) is faded out. */
  _bindVideoSoundFocus() {
    const onPlay = (event) => {
      const video = event.target;
      if (!video || video.tagName !== "VIDEO") return;
      for (const other of document.querySelectorAll("video")) {
        if (other !== video && !other.paused) other.pause();
      }
      this.audio?.setVideoSuspended(true);
    };
    const releaseIfIdle = (event) => {
      const video = event.target;
      if (!video || video.tagName !== "VIDEO") return;
      setTimeout(() => {
        const playing = [...document.querySelectorAll("video")].some((v) => !v.paused && !v.ended);
        if (!playing) this.audio?.setVideoSuspended(false);
      }, 0);
    };
    document.addEventListener("play", onPlay, true);
    document.addEventListener("pause", releaseIfIdle, true);
    document.addEventListener("ended", releaseIfIdle, true);
  }

  _buildAudioChannels() {
    const container = $("audio-channels");
    if (!container) return;
    const channels = this.audio?.getState().tracks || [];
    container.innerHTML = channels.map((channel) => `
      <div class="channel-row" data-channel-id="${esc(channel.id)}">
        <div class="channel-top">
          <button type="button" class="channel-switch" role="switch" aria-checked="${channel.enabled ? "true" : "false"}" aria-label="${esc(channel.label || channel.id)} 开关">
            <span class="switch-track" aria-hidden="true"><span></span></span>
            <span class="channel-copy"><strong>${esc(channel.label || channel.id)}</strong><small>${esc(channel.description || "")}</small></span>
          </button>
          <output class="channel-value" aria-hidden="true">${Math.round((channel.volume ?? 0.4) * 100)}</output>
        </div>
        <input type="range" class="channel-volume" min="0" max="100" step="1" value="${Math.round((channel.volume ?? 0.4) * 100)}" aria-label="${esc(channel.label || channel.id)} 音量">
        ${channel.trigger === "manual" ? `<button type="button" class="channel-play" data-play-track="${esc(channel.id)}">▶ 播放一次</button>` : ""}
      </div>`).join("");
    container.querySelectorAll(".channel-row").forEach((row) => {
      const id = row.dataset.channelId;
      const button = row.querySelector(".channel-switch");
      const range = row.querySelector(".channel-volume");
      const out = row.querySelector(".channel-value");
      button.addEventListener("click", () => {
        const ch = this.audio?.channels.find((c) => c.id === id);
        this.audio?.setChannelEnabled(id, !ch?.enabled);
      });
      row.querySelector("[data-play-track]")?.addEventListener("click", () => {
        this.audio?.playManual(id).catch((error) => this.toast("声音没有打开：" + error.message));
      });
      range.addEventListener("input", () => {
        out.textContent = range.value;
        this.audio?.setChannelVolume(id, Number(range.value) / 100);
      });
    });
  }

  updateAudio(state) {
    if (!state) return;
    const label = state.videoSuspended ? "视频播放中" : state.blocked ? "开启声音" : state.muted ? "静音" : state.paused ? "已暂停" : state.running ? "播放中" : "声音";
    if (this.soundLabel) this.soundLabel.textContent = label;
    const soundBtn = $("btn-sound");
    if (soundBtn) {
      soundBtn.setAttribute("aria-label", `声音：${label}`);
      soundBtn.classList.toggle("is-playing", !!state.running && !state.muted && !state.paused && !state.videoSuspended);
      soundBtn.classList.toggle("is-blocked", !!state.blocked);
      soundBtn.classList.toggle("is-muted", state.muted);
    }
    if (this.soundGate) {
      const showGate = !!state.blocked && !!state.started;
      this.soundGate.hidden = !showGate;
      this.soundGate.classList.toggle("is-show", showGate);
    }
    const enable = $("audio-enable");
    if (enable) enable.textContent = state.running && !state.muted ? "静音" : "开启声音";
    const pause = $("audio-pause");
    if (pause) {
      pause.disabled = !state.running && !state.paused;
      pause.textContent = state.paused ? "继续" : "暂停";
    }
    const master = $("audio-master");
    if (master && document.activeElement !== master) master.value = Math.round(state.masterVolume * 100);
    const out = $("audio-master-value");
    if (out) out.textContent = String(Math.round(state.masterVolume * 100));
    for (const channel of state.tracks || state.channels || []) {
      const row = document.querySelector(`.channel-row[data-channel-id="${CSS.escape(channel.id)}"]`);
      if (!row) continue;
      const btn = row.querySelector(".channel-switch");
      btn.setAttribute("aria-checked", channel.enabled ? "true" : "false");
      btn.classList.toggle("is-on", channel.enabled);
      const range = row.querySelector(".channel-volume");
      if (document.activeElement !== range) range.value = Math.round(channel.volume * 100);
      const val = row.querySelector(".channel-value");
      if (val) val.textContent = String(Math.round(channel.volume * 100));
    }
  }

  _bindLampPanel() {
    this._on("lamp-switch", "click", () => this.cb.onLampToggle?.());
    this._on("lamp-brightness", "input", (event) => this.cb.onLampBrightness?.(Number(event.target.value) / 100));
  }

  setLampState(state) {
    this.lampState = state;
    const on = !!state.on;
    const brightness = Math.max(0, Math.round(Number(state.brightness) * 100));
    const sw = $("lamp-switch");
    if (sw) {
      sw.setAttribute("aria-pressed", on ? "true" : "false");
      sw.textContent = on ? "台灯：开" : "台灯：关";
      sw.classList.toggle("is-off", !on);
    }
    const range = $("lamp-brightness");
    if (range && document.activeElement !== range) range.value = String(Math.min(150, brightness));
    const out = $("lamp-value");
    if (out) out.textContent = String(Math.min(150, brightness));
  }

  // ---------- loading / mode / time ----------
  setLoading(progress, label) {
    if (this.loadingFill) this.loadingFill.style.width = `${Math.max(0, Math.min(100, progress))}%`;
    if (this.loadingStatus && label) this.loadingStatus.textContent = label;
  }

  finishLoading() {
    if (!this.loading) return;
    this.loadingFill.style.width = "100%";
    this.loadingStatus.textContent = "信 号 已 连 通";
    this.loading.classList.add("is-finished");
    this.loading.setAttribute("aria-hidden", "true");
    setTimeout(() => { this.loading.hidden = true; }, 900);
  }

  setMode(mode) {
    this.roomMode = mode;
    this.root.dataset.mode = mode;
    const roomOnly = mode === "room";
    ["btn-objects", "btn-sound", "btn-move-left", "btn-move-right", "btn-zoom-in", "btn-zoom-out", "btn-reset"].forEach((id) => {
      const el = $(id);
      if (el) el.disabled = !roomOnly;
    });
    if (!roomOnly) this.hideHover();
  }

  setVHS(enabled) {
    this.root.dataset.vhs = enabled ? "on" : "off";
  }

  updateClock({ date, time, countdown, reached = false, remaining = 0 }) {
    if ($("clock-date")) $("clock-date").textContent = date;
    if ($("clock-time")) $("clock-time").textContent = time;
    if ($("vhs-date")) $("vhs-date").textContent = date;
    if ($("vhs-timecode")) $("vhs-timecode").textContent = time;
    const el = $("eve-count");
    if (el) {
      if (reached) {
        el.textContent = "2000.01.01 · 我们到了";
        el.classList.add("is-reached");
      } else {
        const total = Math.max(0, Math.round(remaining));
        const mm = Math.floor(total / 60);
        const ss = total % 60;
        el.textContent = `距 2000 年 ${padNumber(mm)}:${padNumber(ss)}`;
        el.classList.remove("is-reached");
      }
    }
  }

  updateObjectCount() {
    const count = this._objectList().length;
    if ($("object-count")) $("object-count").textContent = String(count);
  }

  _objectList() {
    const objects = this.content.objects || {};
    return Object.entries(objects)
      .filter(([, obj]) => objectHasContent(obj, this.content))
      .sort((a, b) => (a[1].order ?? 99) - (b[1].order ?? 99));
  }

  // ---------- hover / toast ----------
  showHover(object, x, y) {
    if (!this.hoverEl || !object) return;
    const key = `${object.label}|${object.hint}`;
    if (key !== this._lastHoverKey) {
      this._lastHoverKey = key;
      this.hoverEl.querySelector(".hover-label").textContent = object.label || "";
      this.hoverEl.querySelector(".hover-desc").textContent = object.hint || "";
    }
    this.hoverEl.classList.add("is-visible");
    this.hoverEl.setAttribute("aria-hidden", "false");
    this._lastX = x;
    this._lastY = y;
    this._positionHover();
  }

  moveHover(x, y) {
    if (!this.hoverEl?.classList.contains("is-visible")) return;
    this._lastX = x;
    this._lastY = y;
    this._positionHover();
  }

  _positionHover() {
    const el = this.hoverEl;
    if (!el) return;
    const w = el.offsetWidth || 240;
    const h = el.offsetHeight || 58;
    let left = this._lastX + 20;
    let top = this._lastY + 18;
    if (left + w > window.innerWidth - 12) left = this._lastX - w - 16;
    if (top + h > window.innerHeight - 82) top = this._lastY - h - 16;
    el.style.transform = `translate3d(${Math.max(8, left)}px, ${Math.max(8, top)}px, 0)`;
  }

  hideHover() {
    if (!this.hoverEl) return;
    this.hoverEl.classList.remove("is-visible");
    this.hoverEl.setAttribute("aria-hidden", "true");
    this._lastHoverKey = "";
  }

  toast(message, ms = 2600) {
    if (!this.toastEl) return;
    clearTimeout(this._toastTimer);
    clearTimeout(this._toastHideTimer);
    this.toastEl.textContent = message;
    this.toastEl.classList.add("is-visible");
    this._toastTimer = setTimeout(() => {
      this.toastEl.classList.remove("is-visible");
      this._toastHideTimer = setTimeout(() => { this.toastEl.textContent = ""; }, 350);
    }, ms);
  }

  // ---------- index drawer ----------
  openIndex() {
    if (this.indexOpen) return;
    clearTimeout(this._indexCloseTimer);
    this._hideToast();
    this.closeDevice();
    const list = $("index-list");
    const items = this._objectList();
    list.innerHTML = items.map(([id, obj], i) => `
      <button type="button" class="index-item" data-object-id="${esc(id)}">
        <span class="index-num">${pad2(i + 1)}</span>
        <span class="index-item-copy"><strong>${esc(obj.label || id)}</strong><span>${esc(obj.hint || "")}</span></span>
        <span class="index-item-glyph" aria-hidden="true">${["▣", "▤", "▥", "▦", "▧", "▨", "▩", "♫", "◉", "◌"][i % 10]}</span>
      </button>`).join("");
    this.indexLayer.hidden = false;
    this.indexLayer.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => this.indexLayer.classList.add("is-open"));
    this.indexOpen = true;
    this.hideHover();
    setTimeout(() => this.indexPanel.focus({ preventScroll: true }), 30);
  }

  closeIndex() {
    if (!this.indexOpen) return;
    this.indexOpen = false;
    this.indexLayer.classList.remove("is-open");
    this.indexLayer.setAttribute("aria-hidden", "true");
    clearTimeout(this._indexCloseTimer);
    this._indexCloseTimer = setTimeout(() => {
      if (!this.indexOpen) this.indexLayer.hidden = true;
    }, 260);
    if (this.cb.onIndexClosed) this.cb.onIndexClosed();
  }

  // ---------- device panels ----------
  openDevice(kind, { enableAudio = false } = {}) {
    if (kind !== "sound" && kind !== "lamp") return;
    this._hideToast();
    this.closeIndex();
    this.deviceOpen = kind;
    this.deviceLayer.hidden = false;
    this.soundPanel.classList.toggle("is-open", kind === "sound");
    this.lampPanel.classList.toggle("is-open", kind === "lamp");
    this.soundPanel.setAttribute("aria-hidden", kind === "sound" ? "false" : "true");
    this.lampPanel.setAttribute("aria-hidden", kind === "lamp" ? "false" : "true");
    if (kind === "sound" && enableAudio && this.audio && (!this.audio.running || this.audio.muted)) {
      this.audio.enableFromGesture().catch((error) => this.toast("声音没有打开：" + error.message));
    }
    this.hideHover();
  }

  closeDevice() {
    if (!this.deviceOpen) return;
    const kind = this.deviceOpen;
    this.deviceOpen = null;
    this.deviceLayer.hidden = true;
    this.soundPanel.classList.remove("is-open");
    this.lampPanel.classList.remove("is-open");
    this.soundPanel.setAttribute("aria-hidden", "true");
    this.lampPanel.setAttribute("aria-hidden", "true");
    if (kind === "sound") {
      // restore focus to the sound button if it is usable
      const btn = $("btn-sound");
      if (btn && !btn.disabled) btn.focus({ preventScroll: true });
    }
  }

  // ---------- window mode dock ----------
  showWindowDock(show, { refog = true, mistProgress = 0, active = false } = {}) {
    this.windowDock.classList.toggle("is-visible", !!show);
    this.windowDock.setAttribute("aria-hidden", show ? "false" : "true");
    const toggle = $("btn-refog-toggle");
    if (toggle) {
      toggle.setAttribute("aria-pressed", refog ? "true" : "false");
      toggle.textContent = `慢慢再起雾：${refog ? "开" : "关"}`;
    }
  }

  // ---------- content sheets ----------
  openContent(kind, target, objectId = null) {
    this.closeIndex();
    this.closeDevice();
    this.hideHover();
    this._hideToast();
    this.audio?.setVideoSuspended(false);
    const content = this.content;
    let html = "";
    let sheetClass = "";
    let collection = null;
    let style = null;

    if (kind === "profile") {
      html = renderProfilePanel(content);
      sheetClass = "sheet--profile";
    } else if (kind === "tv") {
      html = renderTvPanel(content);
      sheetClass = "sheet--tv";
    } else if (kind === "gallery") {
      collection = (content.galleries || []).find((g) => g.id === target);
      if (!collection) {
        html = renderMissingPanel("作品集", target);
        sheetClass = "sheet--missing";
      } else {
        style = getGalleryStyle(collection.display);
        html = renderGalleryPanel(collection, style.label);
        sheetClass = "sheet--gallery";
      }
    } else if (kind === "essays") {
      html = renderEssaysPanel(content.essays || {});
      sheetClass = "sheet--essays";
    } else {
      html = renderMissingPanel(kind, target);
      sheetClass = "sheet--missing";
    }

    const layer = this.contentLayer;
    layer.innerHTML = `
      <div class="sheet-scrim" data-action="close-panel" aria-hidden="true"></div>
      <aside class="sheet ${sheetClass}" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">
        ${html}
      </aside>`;
    layer.classList.add("is-open");
    layer.setAttribute("aria-hidden", "false");
    document.body.classList.add("has-sheet");
    this.currentPanel = { kind, target, objectId };
    this.currentGallery = collection || null;
    this.essayIndex = null;
    this._lastFocusBeforeSheet = document.activeElement;
    this._protectMedia(layer);

    if (collection && style) {
      const body = layer.querySelector("#gallery-body");
      try {
        style.render(body, { collection, ui: this });
      } catch (error) {
        console.error("[gallery] 展示形式渲染失败：", error);
        body.innerHTML = `<p class="photo-missing">展示组件出错：${esc(error.message)}</p>`;
      }
    }
    layer.querySelectorAll(".gallery-video video").forEach((video) => {
      const volume = Number(video.dataset.volume);
      if (Number.isFinite(volume)) video.volume = Math.max(0, Math.min(1, volume));
    });
    layer.querySelectorAll("video[data-volume]").forEach((video) => {
      const volume = Number(video.dataset.volume);
      if (Number.isFinite(volume)) video.volume = Math.max(0, Math.min(1, volume));
    });
    requestAnimationFrame(() => {
      const sheet = layer.querySelector(".sheet");
      sheet?.focus({ preventScroll: true });
    });
  }

  _hideToast() {
    clearTimeout(this._toastTimer);
    clearTimeout(this._toastHideTimer);
    this.toastEl?.classList.remove("is-visible");
  }

  hideContent() {
    if (!this.contentLayer.classList.contains("is-open") && !this.currentPanel) return;
    this.contentLayer.classList.remove("is-open");
    this.contentLayer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("has-sheet");
    const oldSheet = this.contentLayer.querySelector(".sheet");
    if (oldSheet && typeof oldSheet.__cleanup === "function") {
      try { oldSheet.__cleanup(); } catch { /* ignore */ }
    }
    const body = this.contentLayer.querySelector("#gallery-body");
    if (body && typeof body.__cleanup === "function") {
      try { body.__cleanup(); } catch { /* ignore */ }
    }
    const layer = this.contentLayer;
    this.currentPanel = null;
    this.currentGallery = null;
    this.essayIndex = null;
    this.audio?.setVideoSuspended(false);
    setTimeout(() => {
      if (!layer.classList.contains("is-open")) layer.innerHTML = "";
    }, 380);
    if (this._lastFocusBeforeSheet && typeof this._lastFocusBeforeSheet.focus === "function") {
      // It may be disabled while the camera is returning; leave focus on body, the controller restores later.
    }
  }

  _showEssay(index) {
    if (!this.currentPanel || this.currentPanel.kind !== "essays") return;
    const essays = this.content.essays || {};
    const item = (essays.items || [])[index];
    if (!item) return;
    const sheet = this.contentLayer.querySelector(".sheet");
    if (!sheet) return;
    sheet.innerHTML = renderEssayDetail(essays, index);
    this.essayIndex = index;
    sheet.scrollTop = 0;
    const scroller = sheet.querySelector(".sheet-scroll");
    if (scroller) scroller.scrollTop = 0;
    sheet.focus({ preventScroll: true });
  }

  _showEssayList() {
    if (!this.currentPanel || this.currentPanel.kind !== "essays") return;
    const objectId = this.currentPanel.objectId || null;
    this.openContent("essays", "essays", objectId);
  }

  // ---------- guestbook: public submit, private inbox (owner sees it only in /admin.html) ----------
  _bindGuestbook() {
    if (!this.guestbookLayer) return;
    this._on("btn-guestbook-close", "click", () => this.closeGuestbook());
    this.guestbookLayer.querySelectorAll("[data-guestbook-close]").forEach((el) => {
      el.addEventListener("click", () => this.closeGuestbook());
    });
    this._on("guestbook-message", "input", () => this._updateGuestbookCount());
    this.guestbookForm?.addEventListener("submit", (event) => this._submitGuestbook(event));
    this.guestbookPanel?.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const items = [...this.guestbookPanel.querySelectorAll("button:not([disabled]), input:not([tabindex='-1']), textarea")].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0]; const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  }

  _updateGuestbookCount() {
    const textarea = $("guestbook-message");
    const count = $("guestbook-count");
    if (textarea && count) count.textContent = String(textarea.value.length);
  }

  _setGuestbookStatus(text, type = "") {
    const el = $("guestbook-status");
    if (!el) return;
    el.textContent = text || "";
    el.classList.toggle("is-success", type === "success");
    el.classList.toggle("is-error", type === "error");
  }

  openGuestbook() {
    if (!this.guestbookLayer) return;
    clearTimeout(this._guestbookCloseTimer);
    this.closeIndex();
    this.closeDevice();
    this.hideHover();
    this._hideToast();
    this._guestbookLastFocus = document.activeElement;
    this.guestbookLayer.hidden = false;
    this.guestbookLayer.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => this.guestbookLayer.classList.add("is-open"));
    this.guestbookOpen = true;
    this._updateGuestbookCount();
    this._setGuestbookStatus("");
    setTimeout(() => $("guestbook-message")?.focus({ preventScroll: true }), 80);
  }

  closeGuestbook() {
    if (!this.guestbookOpen) return;
    this.guestbookOpen = false;
    this.guestbookLayer.classList.remove("is-open");
    this.guestbookLayer.setAttribute("aria-hidden", "true");
    clearTimeout(this._guestbookCloseTimer);
    this._guestbookCloseTimer = setTimeout(() => {
      if (!this.guestbookOpen) this.guestbookLayer.hidden = true;
    }, 220);
    const focus = this._guestbookLastFocus;
    this._guestbookLastFocus = null;
    if (focus && typeof focus.focus === "function" && document.contains(focus)) {
      try { focus.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
  }

  async _submitGuestbook(event) {
    event.preventDefault();
    if (this._guestbookSubmitting) return;
    const nameEl = $("guestbook-name");
    const contactEl = $("guestbook-contact");
    const messageEl = $("guestbook-message");
    const submit = $("guestbook-submit");
    const message = String(messageEl?.value || "").trim();
    if (!message) {
      this._setGuestbookStatus("请先写下留言内容。", "error");
      messageEl?.focus();
      return;
    }
    this._guestbookSubmitting = true;
    if (submit) { submit.disabled = true; submit.textContent = "正在送往客厅……"; }
    this._setGuestbookStatus("");
    try {
      const response = await fetch("/api/messages", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nameEl?.value || "", contact: contactEl?.value || "",
          message, website: $("guestbook-website")?.value || "",
        }),
      });
      let data = null;
      try { data = await response.json(); } catch { /* not JSON */ }
      if (!response.ok) {
        const reason = data?.error || (response.status === 404 ? "留言服务还没有启动，请用 node server.mjs 启动客厅。" : `留言没有送达（${response.status}）`);
        throw new Error(reason);
      }
      this.guestbookForm?.reset();
      this._updateGuestbookCount();
      this._setGuestbookStatus("留言已送达，只有客厅主人能看到。谢谢你的话。", "success");
      if (submit) { submit.textContent = "已送达 ✓"; }
      setTimeout(() => {
        if (submit) { submit.disabled = false; submit.textContent = "再写一条 →"; }
      }, 1200);
    } catch (error) {
      this._setGuestbookStatus(error.message || "留言发送失败，请稍后再试。", "error");
      if (submit) { submit.disabled = false; submit.textContent = "送出留言 →"; }
    } finally {
      this._guestbookSubmitting = false;
    }
  }

  /** Close transient overlays (index + device panel). Returns true if something was closed. */
  dismissOverlays() {
    let closed = false;
    if (this.guestbookOpen) { this.closeGuestbook(); closed = true; }
    if (this.indexOpen) { this.closeIndex(); closed = true; }
    if (this.deviceOpen) { this.closeDevice(); closed = true; }
    return closed;
  }

  snapshot() {
    return {
      panel: this.currentPanel?.kind || null,
      target: this.currentPanel?.target || null,
      gallery: this.currentGallery?.id || null,
      indexOpen: this.indexOpen,
      deviceOpen: this.deviceOpen,
      guestbookOpen: this.guestbookOpen,
      mode: this.roomMode,
    };
  }
}
