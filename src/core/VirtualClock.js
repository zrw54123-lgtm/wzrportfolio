function parseTime(text) {
  const bits = String(text || "23:58:20").split(":").map((n) => parseInt(n, 10));
  return (bits[0] || 0) * 3600 + (bits[1] || 0) * 60 + (bits[2] || 0);
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatDate(dayShift) {
  const d = new Date(Date.UTC(1999, 11, 31) + dayShift * 86400000);
  return `${d.getUTCFullYear()}.${pad2(d.getUTCMonth() + 1)}.${pad2(d.getUTCDate())}`;
}

/**
 * A small virtual clock: the room starts at the time in content.scene.time,
 * counts down to midnight, then quietly keeps going into 1 Jan 2000.
 */
export class VirtualClock {
  constructor(config = {}, { onTick = null, onMidnight = null } = {}) {
    this.startSeconds = parseTime(config.start);
    this.onTick = onTick;
    this.onMidnight = onMidnight;
    this.started = 0;
    this.timer = 0;
    this.crossed = false;
    this._base = 0;
    this.state = null;
  }

  _compute() {
    const elapsed = Math.max(0, (performance.now() - this._base) / 1000);
    const total = this.startSeconds + elapsed;
    const dayShift = Math.floor(total / 86400);
    const sec = total % 86400;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    const nextMidnight = 86400 - sec;
    const reached = total >= 86400;
    return {
      date: formatDate(dayShift),
      time: `${pad2(h)}:${pad2(m)}:${pad2(s)}`,
      countdown: `${pad2(Math.floor((86400 - sec) / 60))}:${pad2(Math.floor(86400 - sec) % 60)}`,
      remaining: nextMidnight,
      reached,
      total,
      elapsed,
    };
  }

  start(delay = 0) {
    this._base = performance.now() + delay * 1000;
    this._tick();
    clearInterval(this.timer);
    this.timer = setInterval(() => this._tick(), 250);
  }

  _tick() {
    const state = this._compute();
    this.state = state;
    if (!this.crossed && state.reached) {
      this.crossed = true;
      if (this.onMidnight) this.onMidnight(state);
    }
    if (this.onTick) this.onTick(state);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = 0;
  }

  /** Only used by preview/tests: jump the clock without waiting a real minute. */
  fastForward(seconds) {
    this._base -= seconds * 1000;
  }
}
