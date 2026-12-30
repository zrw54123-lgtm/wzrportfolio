import { esc, pad2, safeUrl, formatMeta, textFlat } from "../../dom.js";

export function photoSrc(photo) {
  return safeUrl(photo.src || photo.thumb || "", { allowData: true });
}

export function photoFrame(photo, index, { eager = false, className = "" } = {}) {
  const src = photoSrc(photo);
  const title = textFlat(photo.title);
  const w = Number(photo.width) || 4;
  const h = Number(photo.height) || 3;
  return `
    <span class="photo-frame ${className}" style="aspect-ratio: ${w} / ${h}">
      ${src
        ? `<img src="${esc(src)}" alt="${esc(photo.alt || title)}" width="${w}" height="${h}" loading="${eager ? "eager" : "lazy"}" decoding="async" draggable="false">`
        : `<span class="photo-missing" aria-hidden="true">等待照片</span>`}
      <span class="photo-frame-sheen" aria-hidden="true"></span>
    </span>`;
}

export function photoButton(photo, index, { eager = false, className = "", style = "" } = {}) {
  const title = textFlat(photo.title);
  return `
    <button type="button" class="photo-item ${className}" data-photo-index="${index}" aria-label="查看照片${title ? `：${esc(title)}` : ""}" ${style ? `style="${style}"` : ""}>
      ${photoFrame(photo, index, { eager, className: "photo-frame--button" })}
    </button>`;
}

export function metaLine(photo) {
  return esc(formatMeta(photo));
}

export function captionMarkup(photo, index, { force = false } = {}) {
  const caption = textFlat(photo.caption);
  const title = textFlat(photo.title);
  const meta = metaLine(photo);
  if (!caption && !title && !meta) return "";
  return `
    <span class="photo-caption">
      <span class="photo-caption-head">
        <span class="photo-num">${pad2(index + 1)}</span>
        ${title ? `<strong>${esc(title)}</strong>` : ""}
      </span>
      ${caption ? `<span class="photo-caption-text">${esc(caption)}</span>` : ""}
      ${meta ? `<span class="photo-caption-meta">${meta}</span>` : ""}
    </span>`;
}

export const DESIGN_STYLES = ["grid", "ribbon", "scatter", "narrative"];
