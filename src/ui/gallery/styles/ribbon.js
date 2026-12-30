import { esc, pad2 } from "../../dom.js";
import { photoFrame, captionMarkup } from "./shared.js";

export default {
  id: "ribbon",
  label: "横向画廊 · Ribbon",
  description: "一条可左右滑动的影像带，像翻看一册横开本的相簿。",
  render(container, { collection }) {
    const photos = collection.photos || [];
    container.innerHTML = `
      <div class="ribbon-topline">
        <span>${pad2(photos.length)} 张 · 左右滑动</span>
        <span class="ribbon-controls">
          <button type="button" class="ribbon-arrow" data-ribbon-dir="-1" aria-label="上一张">←</button>
          <button type="button" class="ribbon-arrow" data-ribbon-dir="1" aria-label="下一张">→</button>
        </span>
      </div>
      <div class="gallery-ribbon" tabindex="0" aria-label="${esc(collection.title)} · 横向画廊">
        ${photos.map((photo, i) => `
      <button type="button" class="photo-item ribbon-card" data-photo-index="${i}" aria-label="查看照片${photo.title ? `：${esc(photo.title)}` : ""}">
            ${photoFrame(photo, i, { eager: i < 2, className: "photo-frame--button" })}
            ${captionMarkup(photo, i, { force: true })}
          </button>`).join("")}
      </div>
      <div class="ribbon-progress" aria-hidden="true"><span></span></div>`;

    const strip = container.querySelector(".gallery-ribbon");
    const progress = container.querySelector(".ribbon-progress span");
    const cardWidth = () => (strip.querySelector(".ribbon-card")?.getBoundingClientRect().width || 260) + 18;
    container.querySelectorAll("[data-ribbon-dir]").forEach((btn) => {
      btn.addEventListener("click", () => {
        strip.scrollBy({ left: Number(btn.dataset.ribbonDir) * cardWidth(), behavior: "smooth" });
      });
    });
    const onScroll = () => {
      const max = Math.max(1, strip.scrollWidth - strip.clientWidth);
      if (progress) progress.style.width = `${Math.max(8, (strip.scrollLeft / max) * 100)}%`;
    };
    strip.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  },
};
