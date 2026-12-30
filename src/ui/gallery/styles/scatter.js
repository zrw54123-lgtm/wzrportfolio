import { esc, pad2, textFlat } from "../../dom.js";
import { photoFrame } from "./shared.js";

const PATTERN = [
  { left: 3, width: 64, rot: -4.2 },
  { left: 48, width: 48, rot: 4.1 },
  { left: 7, width: 57, rot: 2.3 },
  { left: 44, width: 49, rot: -3.2 },
  { left: 10, width: 48, rot: 3.4 },
  { left: 50, width: 43, rot: -2.5 },
];

export default {
  id: "scatter",
  label: "桌面铺图 · Scatter",
  description: "照片像刚冲洗出来一样散在桌面上：轻微倾斜、彼此压住一角。",
  render(container, { collection }) {
    const photos = collection.photos || [];
    container.innerHTML = `
      <div class="gallery-scatter" aria-label="${esc(collection.title)} · 桌面铺图">
        ${photos.map((photo, i) => `
          <button type="button" class="photo-item scatter-item" data-photo-index="${i}" aria-label="查看照片${textFlat(photo.title) ? `：${esc(textFlat(photo.title))}` : ""}">
            <span class="scatter-tape" aria-hidden="true"></span>
            ${photoFrame(photo, i, { eager: i < 2, className: "photo-frame--button" })}
            ${textFlat(photo.title) ? `<span class="scatter-caption"><span>${pad2(i + 1)}</span> ${esc(textFlat(photo.title))}</span>` : ""}
          </button>`).join("")}
      </div>`;

    const scatter = container.querySelector(".gallery-scatter");
    const layout = () => {
      const width = scatter.clientWidth || 500;
      const items = [...scatter.querySelectorAll(".scatter-item")];
      const bottoms = [4, 6];
      items.forEach((item, i) => {
        const pat = PATTERN[i % PATTERN.length];
        const photo = photos[i] || {};
        const ratio = photo.width && photo.height ? photo.height / photo.width : 0.66;
        const col = i === 0 ? 0 : i % 2 === 0 ? 0 : 1;
        const left = pat.left;
        const widthPct = pat.width;
        const approxHeight = (width * widthPct / 100) * ratio + 48;
        const top = Math.max(0, bottoms[col] - (i > 1 ? 34 : 0));
        item.style.left = `${left}%`;
        item.style.top = `${top}px`;
        item.style.width = `${widthPct}%`;
        item.style.setProperty("--rot", `${pat.rot}deg`);
        bottoms[col] = top + approxHeight;
      });
      scatter.style.height = `${Math.max(...bottoms) + 56}px`;
    };
    requestAnimationFrame(layout);
    if ("ResizeObserver" in window) {
      let raf = 0;
      const ro = new ResizeObserver(() => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(layout);
      });
      ro.observe(scatter);
      container.__cleanup = () => ro.disconnect();
    }
  },
};
