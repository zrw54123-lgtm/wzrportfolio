import { safeUrl, pad2, formatMeta, textFlat } from "./dom.js";

/** 全屏照片浏览器：键盘（← → Esc）、按钮、触屏滑动、点击水波纹。 */
export class PhotoLightbox {
  constructor({ onClose } = {}) {
    this.onClose = onClose || (() => {});
    this.collection = null;
    this.index = 0;
    this.isOpen = false;
    this.lastFocus = null;
    this.root = document.createElement("div");
    this.root.id = "lightbox";
    this.root.className = "lightbox";
    this.root.hidden = true;
    this.root.innerHTML = `
      <div class="lightbox-backdrop" data-lb-close></div>
      <section class="lightbox-panel" role="dialog" aria-modal="true" aria-labelledby="lightbox-title" tabindex="-1">
        <button type="button" class="lightbox-close icon-button" aria-label="关闭全屏查看">×</button>
        <div class="lightbox-media">
          <img class="lightbox-image" alt="" draggable="false">
          <div class="lightbox-no-image">暂无照片</div>
        </div>
        <div class="lightbox-info">
          <div class="lightbox-count" aria-live="polite"><span class="lb-current">01</span><i>/</i><span class="lb-total">01</span></div>
          <h2 id="lightbox-title" class="lightbox-title"></h2>
          <p class="lightbox-meta"></p>
          <p class="lightbox-caption"></p>
          <div class="lightbox-actions">
            <button type="button" class="lightbox-nav" data-lb-dir="-1" aria-label="上一张">← 上一张</button>
            <button type="button" class="lightbox-nav" data-lb-dir="1" aria-label="下一张">下一张 →</button>
          </div>
          <p class="lightbox-hint">← → 切换照片 · Esc 关闭</p>
        </div>
      </section>`;
    document.body.appendChild(this.root);
    this.panel = this.root.querySelector(".lightbox-panel");
    this.image = this.root.querySelector(".lightbox-image");
    this.noImage = this.root.querySelector(".lightbox-no-image");
    this.titleEl = this.root.querySelector(".lightbox-title");
    this.metaEl = this.root.querySelector(".lightbox-meta");
    this.captionEl = this.root.querySelector(".lightbox-caption");
    this.currentEl = this.root.querySelector(".lb-current");
    this.totalEl = this.root.querySelector(".lb-total");

    this.root.querySelectorAll("[data-lb-dir]").forEach((btn) => {
      btn.addEventListener("click", () => this.step(Number(btn.dataset.lbDir)));
    });
    this.root.querySelector(".lightbox-close").addEventListener("click", () => this.close());
    this.root.querySelectorAll("[data-lb-close]").forEach((el) => el.addEventListener("click", () => this.close()));
    this.root.addEventListener("keydown", (e) => this._keydown(e));
    this.image.addEventListener("pointerup", (e) => this._pointerUp(e));
    this.image.addEventListener("pointercancel", () => { this._down = null; });
    this.panel.addEventListener("pointerdown", (e) => {
      if (e.target === this.image) this._down = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    this._onGlobalKey = (e) => this._keydown(e);
  }

  get current() {
    return this.collection?.photos?.[this.index] || null;
  }

  open(collection, index = 0) {
    if (!collection?.photos?.length) return;
    this.lastFocus = document.activeElement;
    this.collection = collection;
    this.index = Math.max(0, Math.min(index, collection.photos.length - 1));
    this.isOpen = true;
    this.root.hidden = false;
    document.body.classList.add("has-lightbox");
    this._render();
    requestAnimationFrame(() => this.root.classList.add("is-open"));
    document.addEventListener("keydown", this._onGlobalKey);
    this.panel.focus({ preventScroll: true });
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    document.removeEventListener("keydown", this._onGlobalKey);
    this.root.classList.remove("is-open");
    document.body.classList.remove("has-lightbox");
    const finish = () => {
      if (!this.isOpen) this.root.hidden = true;
    };
    setTimeout(finish, 190);
    if (this.lastFocus && typeof this.lastFocus.focus === "function") {
      try { this.lastFocus.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
    this.onClose();
  }

  step(dir) {
    if (!this.collection?.photos?.length) return;
    const len = this.collection.photos.length;
    this.index = (this.index + dir + len) % len;
    this._render();
  }

  _render() {
    const photos = this.collection?.photos || [];
    const p = this.current;
    if (!p) return;
    const src = safeUrl(p.src || p.thumb || "", { allowData: true });
    this.totalEl.textContent = pad2(photos.length);
    this.currentEl.textContent = pad2(this.index + 1);
    const title = textFlat(p.title);
    const caption = textFlat(p.caption);
    const meta = formatMeta(p);
    this.titleEl.hidden = !title;
    this.titleEl.textContent = title;
    this.metaEl.hidden = !meta;
    this.metaEl.textContent = meta;
    this.captionEl.hidden = !caption;
    this.captionEl.textContent = caption;
    this.titleEl.dir = "auto";
    this.image.style.opacity = "0";
    if (src) {
      this.noImage.hidden = true;
      this.image.hidden = false;
      this.image.loading = "eager";
      this.image.onload = () => { this.image.style.opacity = "1"; };
      this.image.onerror = () => {
        this.image.hidden = true;
        this.noImage.hidden = false;
        this.noImage.textContent = "这张照片加载失败，请在管理后台检查地址。";
      };
      this.image.src = src;
      this.image.alt = title || "照片";
    } else {
      this.noImage.hidden = false;
      this.noImage.textContent = "暂无照片";
      this.image.hidden = true;
      this.image.removeAttribute("src");
    }
    // preload neighbours
    for (const dir of [1, -1]) {
      const n = photos[(this.index + dir + photos.length) % photos.length];
      const nsrc = n && safeUrl(n.src || "", { allowData: true });
      if (nsrc) { const im = new Image(); im.src = nsrc; }
    }
    this.root.dataset.gallery = this.collection.id || "";
    this.root.dataset.index = String(this.index);
  }

  _keydown(e) {
    if (!this.isOpen) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      this.close();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      this.step(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      this.step(1);
    } else if (e.key === "Tab") {
      // keep focus inside the lightbox
      const focusables = [...this.panel.querySelectorAll("button:not([disabled]), [tabindex='0']")];
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === this.panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  _pointerUp(e) {
    if (!this._down) return;
    const dx = e.clientX - this._down.x;
    const dy = e.clientY - this._down.y;
    this._down = null;
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.3) this.step(dx < 0 ? 1 : -1);
  }

}
