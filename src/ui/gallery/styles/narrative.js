import { esc, pad2, formatMeta, textFlat } from "../../dom.js";
import { photoFrame } from "./shared.js";

export default {
  id: "narrative",
  label: "图文叙事 · Narrative",
  description: "图片、日期与短文交替出现，像一篇可以慢慢往下读的图文书。",
  render(container, { collection }) {
    const photos = collection.photos || [];
    container.innerHTML = `
      <div class="gallery-narrative" aria-label="${esc(collection.title)} · 图文叙事">
        ${photos.map((photo, i) => {
          const title = textFlat(photo.title);
          const narrative = textFlat(photo.narrative);
          const caption = textFlat(photo.caption);
          const meta = formatMeta(photo);
          return `
          <article class="narrative-item">
            <header class="narrative-head">
              <span class="narrative-index">${pad2(i + 1)}</span>
              <div>
                ${title ? `<h3>${esc(title)}</h3>` : ""}
                ${meta ? `<p class="narrative-meta">${esc(meta)}</p>` : ""}
              </div>
            </header>
            <button type="button" class="photo-item narrative-photo" data-photo-index="${i}" aria-label="查看照片${title ? `：${esc(title)}` : ""}">
              ${photoFrame(photo, i, { eager: i < 2, className: "photo-frame--button" })}
            </button>
            ${narrative || caption ? `<p class="narrative-text">${esc(narrative || caption)}</p>` : ""}
            ${narrative && caption ? `<p class="narrative-cutline">${esc(caption)}</p>` : ""}
          </article>`;
        }).join("")}
      </div>`;
  },
};
