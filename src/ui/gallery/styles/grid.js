import { esc } from "../../dom.js";
import { photoFrame, captionMarkup } from "./shared.js";

export default {
  id: "grid",
  label: "网格 · Grid",
  description: "双列错落网格。第一张铺满宽度，适合完整浏览一组照片。",
  render(container, { collection }) {
    const photos = collection.photos || [];
    container.innerHTML = `
      <div class="gallery-grid" aria-label="${esc(collection.title)} · 网格展示">
        ${photos.map((photo, i) => `
      <button type="button" class="photo-item grid-card ${i === 0 ? "grid-feature" : ""}" data-photo-index="${i}" aria-label="查看照片${photo.title ? `：${esc(photo.title)}` : ""}">
            ${photoFrame(photo, i, { eager: i < 2, className: "photo-frame--button" })}
            ${captionMarkup(photo, i, { force: false })}
          </button>`).join("")}
      </div>`;
  },
};
