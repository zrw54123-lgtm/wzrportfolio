/**
 * 声音引擎（Web Audio）+ 可配置音轨
 * ------------------------------------------------------------
 * 音轨来自 content.audio.tracks：
 *   id, label, description, src, trigger, objectId, enabled, volume,
 *   loop, interval, fadeIn, fadeOut
 *
 * trigger:
 *   "enter"  —— 进入首页的环境音轨（BGM、白噪音）→ 自动播放尝试；被拦截时等一次点击统一开启
 *   "tv" | "window" | "computer" —— 点击对应物件时触发
 *   "object" + objectId —— 触发任意互动物件
 *   "manual" —— 在声音面板里点「播放」
 *
 * loop=true → 读取完整段后无缝循环（忽略 interval）
 * loop=false + interval>0 → 播完整段后静音等待 interval 秒，再自动播放
 * loop=false + interval=0 → 每次触发播放一次
 *
 * 浏览器不允许自动播放时，我们会进入 blocked 状态，由 SiteUI 显示「开启声音」门；
 * 用户点击后 enableFromGesture() 统一解锁并启动全部已启用的环境音轨。
 */
export class AudioEngine {
  constructor(config = {}) {
    this.config = config;
    this.autoplay = config.autoplay !== false;
    this.masterVolume = clamp(Number(config.masterVolume ?? 0.62), 0, 1);
    const fallbackTracks = Array.isArray(config.channels)
      ? config.channels.map((c) => ({ ...c, src: c.src || c.url || "", trigger: "enter", loop: true }))
      : [];
    this.tracks = (Array.isArray(config.tracks) ? config.tracks : fallbackTracks).map((raw, i) => normalizeTrack(raw, i));
    this.ctx = null;
    this.masterGain = null;
    this.gains = new Map();
    this.sources = new Map(); // track.id -> { source }
    this.timers = new Map(); // track.id -> setTimeout id (waiting for the next interval play)
    this.buffers = new Map(); // src -> AudioBuffer
    this.bufferPromises = new Map(); // src -> Promise<AudioBuffer>
    this.muted = false;
    this.paused = false;
    this.running = false;
    this.blocked = false;
    this.videoSuspended = false;
    this.started = false;
    this.ready = false;
    this._autoplayAttempted = false;
    this._listeners = new Set();
    this._lastError = "";
  }

  onChange(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }
  _emit() {
    const state = this.getState();
    for (const fn of this._listeners) {
      try { fn(state); } catch (error) { console.warn(error); }
    }
  }
  getState() {
    return {
      muted: this.muted, paused: this.paused, running: this.running, blocked: this.blocked, videoSuspended: this.videoSuspended,
      started: this.started, ready: this.ready, masterVolume: this.masterVolume,
      error: this._lastError,
      tracks: this.tracks.map((t) => ({
        ...t, active: this.sources.has(t.id), waiting: this.timers.has(t.id),
      })),
    };
  }
  // backwards-compatible alias for any old caller
  get channels() { return this.tracks; }

  _ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) throw new Error("这个浏览器不支持 Web Audio");
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
    this.masterGain.connect(this.ctx.destination);
    for (const track of this.tracks) {
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.masterGain);
      this.gains.set(track.id, gain);
    }
    this.ready = true;
  }

  _setMasterGain() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.videoSuspended ? 0 : this.muted ? 0 : this.masterVolume;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
    this.masterGain.gain.linearRampToValueAtTime(target, now + 0.12);
  }

  async _getBuffer(track) {
    if (!track.src) throw new Error("没有音频路径");
    if (this.buffers.has(track.src)) return this.buffers.get(track.src);
    if (this.bufferPromises.has(track.src)) return this.bufferPromises.get(track.src);
    const promise = (async () => {
      const response = await fetch(track.src, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const arrayBuffer = await response.arrayBuffer();
      if (!this.ctx) throw new Error("音频上下文未创建");
      const buffer = await this.ctx.decodeAudioData(arrayBuffer);
      this.buffers.set(track.src, buffer);
      return buffer;
    })().finally(() => this.bufferPromises.delete(track.src));
    this.bufferPromises.set(track.src, promise);
    return promise;
  }

  _clearTimer(id) {
    const timer = this.timers.get(id);
    if (timer) clearTimeout(timer);
    this.timers.delete(id);
  }

  _scheduleNext(track, delay) {
    this._clearTimer(track.id);
    const timer = setTimeout(() => {
      this.timers.delete(track.id);
      if (track.enabled && this.ctx) this._play(track, { restart: false });
    }, Math.max(0, delay) * 1000);
    this.timers.set(track.id, timer);
  }

  async _play(track, { restart = false } = {}) {
    if (!this.ctx || !track.enabled) return false;
    if (this.sources.has(track.id) && !restart) return true;
    // e.g. the computer sound closes the TV sound (its active clip and pending 30 s replays).
    for (const otherId of track.stopOnPlay || []) {
      if (otherId === track.id) continue;
      const other = this.tracks.find((t) => t.id === otherId);
      if (other) this._stopSource(other, other.fadeOut ?? 0.15, true);
    }
    if (this.timers.has(track.id)) { this._clearTimer(track.id); this._startSource(track).catch(() => {}); return true; }
    if (this.sources.has(track.id)) this._stopSource(track, 0.04, true);
    try {
      await this._startSource(track);
      return true;
    } catch (error) {
      this._lastError = `${track.label || track.id}：${error.message || error}`;
      console.warn("[audio] 无法播放音轨", track.src, error);
      this._emit();
      return false;
    }
  }

  async _startSource(track) {
    const token = Symbol(track.id + ":pending");
    this.sources.set(track.id, { source: null, token });
    let buffer;
    try { buffer = await this._getBuffer(track); }
    catch (error) {
      if (this.sources.get(track.id)?.token === token) this.sources.delete(track.id);
      this._lastError = `${track.label || track.id}：无法加载 ${track.src}`;
      console.warn("[audio] 无法加载音轨", track.src, error);
      throw error;
    }
    if (this.sources.get(track.id)?.token !== token || !track.enabled || !this.ctx) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = !!track.loop;
    const gain = this.gains.get(track.id);
    source.connect(gain);
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0, now);
    const fadeIn = Math.max(0, Math.min(track.fadeIn, Math.max(0.04, buffer.duration / 2)));
    if (fadeIn > 0.01) gain.gain.linearRampToValueAtTime(track.volume, now + fadeIn);
    else gain.gain.setValueAtTime(track.volume, now);
    const entry = { source, token };
    this.sources.set(track.id, entry);
    source.onended = () => {
      if (this.sources.get(track.id) !== entry) return; // replaced / stopped manually
      this.sources.delete(track.id);
      if (track.enabled && !track.loop && track.interval > 0 && this.ctx) {
        // Wait the configured gap (30 s for the TV by default), then play the full clip again.
        this._scheduleNext(track, track.interval);
        this._emit();
      } else {
        this._emit();
      }
    };
    source.start();
    this._emit();
  }

  _stopSource(track, fade = track.fadeOut ?? 0.15, clearTimer = true) {
    if (clearTimer) this._clearTimer(track.id);
    const entry = this.sources.get(track.id);
    if (!entry) return;
    this.sources.delete(track.id); // makes onended ignore this stop
    if (!entry.source) return;
    const gain = this.gains.get(track.id);
    const now = this.ctx.currentTime;
    const f = Math.max(0.01, fade);
    if (gain) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + f);
    }
    try { entry.source.stop(now + f + 0.04); } catch { /* already stopped */ }
  }

  _stopAll() {
    for (const track of this.tracks) this._stopSource(track, 0.05, true);
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  async _startEnterTracks() {
    const enter = this.tracks.filter((t) => t.enabled && t.trigger === "enter");
    await Promise.allSettled(enter.map((t) => this._play(t, { restart: false })));
  }

  // ---------- public controls ----------
  /**
   * Called once on boot. Tries to start BGM + noise without any gesture.
   * If the browser blocks it, sets blocked=true and waits for a click on the sound gate.
   */
  async tryAutoplay() {
    if (this._autoplayAttempted) return this.getState();
    this._autoplayAttempted = true;
    this.started = true;
    if (!this.autoplay) {
      this.blocked = true;
      this._emit();
      return this.getState();
    }
    try { this._ensureContext(); }
    catch (error) {
      this._lastError = error.message; this.blocked = true; this._emit(); return this.getState();
    }
    // Schedule the ambient tracks even while suspended; once resumed they continue.
    this._startEnterTracks().catch(() => {});
    if (this.ctx.state !== "running") {
      try {
        await Promise.race([
          this.ctx.resume(),
          new Promise((resolve) => setTimeout(resolve, 320)),
        ]);
      } catch { /* blocked until a gesture */ }
    }
    this.running = this.ctx.state === "running";
    this.blocked = !this.running;
    this._emit();
    return this.getState();
  }

  /** A real user gesture: resume AudioContext, unmute, and start all enabled ambient tracks. */
  async enableFromGesture() {
    this._ensureContext();
    this.muted = false;
    this.paused = false;
    try { await this.ctx.resume(); } catch (error) { this._lastError = error.message; }
    this.running = this.ctx.state === "running";
    this.blocked = !this.running;
    this._setMasterGain();
    if (this.running) await this._startEnterTracks();
    this._emit();
    return this.running;
  }
  async enable() { return this.enableFromGesture(); }
  async toggle() {
    if (this.muted || !this.running) return this.enableFromGesture();
    this.setMuted(true);
    return true;
  }
  disable() { this.setMuted(true); }
  setMuted(value) {
    this.muted = !!value;
    this._setMasterGain();
    this._emit();
  }
  pause() {
    if (!this.ctx || this.paused) return false;
    this.paused = true;
    this.ctx.suspend().catch(() => {});
    this.running = false;
    this._emit();
    return true;
  }
  resume() {
    if (!this.ctx || !this.paused) return false;
    this.paused = false;
    this.ctx.resume().then(() => {
      this.running = this.ctx.state === "running";
      this._emit();
    }).catch(() => {});
    this._emit();
    return true;
  }
  togglePause() { return this.paused ? this.resume() : this.pause(); }
  setMasterVolume(value) {
    this.masterVolume = clamp(Number(value) || 0, 0, 1);
    this._setMasterGain();
    this._emit();
  }

  /** Called by SiteUI when an on-page <video> starts (true) or pauses/ends (false). */
  setVideoSuspended(active) {
    const next = !!active;
    if (this.videoSuspended === next) return;
    this.videoSuspended = next;
    this._setMasterGain();
    this._emit();
  }

  /** Called when a 3D object is clicked. Any click is a gesture, so this can also unlock autoplay. */
  async triggerForObject(objectId) {
    const matches = this.tracks.filter((track) => track.enabled && (
      track.trigger === objectId || (track.trigger === "object" && track.objectId === objectId)
    ));
    if (!matches.length) return false;
    try { this._ensureContext(); } catch (error) { this._lastError = error.message; this._emit(); return false; }
    if (!this.running && !this.paused) {
      try { await this.ctx.resume(); } catch { /* remains blocked */ }
      this.running = this.ctx.state === "running";
      if (this.running) this.blocked = false;
      if (this.running) {
        // Starting ambient tracks here too means a first click on a 3D object also starts the room's sound.
        this._startEnterTracks().catch(() => {});
      }
    }
    if (!this.running) { this.blocked = true; this._emit(); return false; }
    for (const track of matches) await this._play(track, { restart: false });
    this._emit();
    return true;
  }

  async playManual(trackId) {
    if (!this.running) await this.enableFromGesture();
    else if (this.paused) this.resume();
    const track = this.tracks.find((t) => t.id === trackId);
    if (!track) return false;
    return this._play(track, { restart: true });
  }
  playTrack(trackId) { return this.playManual(trackId); }

  setTrackEnabled(id, enabled) {
    const track = this.tracks.find((t) => t.id === id);
    if (!track) return;
    track.enabled = !!enabled;
    if (this.ctx) {
      if (!track.enabled) this._stopSource(track, track.fadeOut ?? 0.15, true);
      else if (this.running && track.trigger === "enter") this._play(track, { restart: false });
    }
    this._emit();
  }
  setTrackVolume(id, value) {
    const track = this.tracks.find((t) => t.id === id);
    if (!track) return;
    track.volume = clamp(Number(value) || 0, 0, 1);
    if (this.ctx && this.sources.has(id)) {
      const gain = this.gains.get(id);
      const now = this.ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(this.muted ? 0 : track.volume, now + 0.12);
    }
    this._emit();
  }
  // old API names kept as harmless aliases
  setChannelEnabled(id, enabled) { this.setTrackEnabled(id, enabled); }
  setChannelVolume(id, value) { this.setTrackVolume(id, value); }
}

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function normalizeTrack(raw = {}, index = 0) {
  const id = String(raw.id || `track-${index + 1}`);
  return {
    id,
    label: String(raw.label || id),
    description: String(raw.description || ""),
    src: String(raw.src || raw.url || ""),
    trigger: String(raw.trigger || "manual"),
    objectId: String(raw.objectId || ""),
    enabled: raw.enabled !== false,
    volume: clamp(Number(raw.volume ?? 0.4), 0, 1),
    loop: !!raw.loop,
    interval: Math.max(0, Number(raw.interval) || 0),
    fadeIn: Math.max(0, Number(raw.fadeIn) || 0),
    fadeOut: Math.max(0, Number(raw.fadeOut) || 0),
    stopOnPlay: Array.isArray(raw.stopOnPlay) ? raw.stopOnPlay.map(String).filter(Boolean) : [],
  };
}
