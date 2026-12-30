import { esc, safeUrl, formatMeta, pad2, textBlocks, textFlat } from "./dom.js";

function closeButton() {
  return `<button type="button" class="sheet-close ghost-button" data-action="close-panel" aria-label="返回房间">
    <span aria-hidden="true">←</span> 返回房间 <kbd>Esc</kbd>
  </button>`;
}

function sheetHead(kicker, title, { titleTag = "h2", extra = "" } = {}) {
  return `
    <header class="sheet-head">
      <div class="sheet-heading">
        <span class="sheet-kicker">${esc(kicker || "")}</span>
        <${titleTag} class="sheet-title" id="sheet-title">${esc(title || "")}</${titleTag}>
        ${extra ? `<p class="sheet-sub">${esc(extra)}</p>` : ""}
      </div>
      ${closeButton()}
    </header>`;
}

function blocksHtml(value, className = "") {
  return textBlocks(value).map((part) => `<p${className ? ` class="${className}"` : ""}>${esc(part)}</p>`).join("");
}

function safeLink(url) { return safeUrl(url); }
function externalAttrs(url) { return /^https?:/i.test(url) ? ` target="_blank" rel="noopener noreferrer"` : ""; }

export function renderProfilePanel(content) {
  const p = content.profile || {};
  const avatar = safeUrl(p.avatar || "", { allowData: true });
  const facts = (p.facts || []).filter((f) => textFlat(f?.value) || textFlat(f?.label)).map((f) => `
    <div class="fact"><dt>${esc(f.label || "")}</dt><dd>${esc(f.value || "")}</dd></div>`).join("");
  const links = (p.links || []).map((link) => {
    const href = safeLink(link.url || "");
    if (!href) return "";
    return `<a class="profile-link" href="${esc(href)}"${externalAttrs(href)}>${esc(link.label || link.url)} <span aria-hidden="true">↗</span></a>`;
  }).join("");
  const bio = blocksHtml(p.bio);
  const kicker = textFlat(p.kicker), title = textFlat(p.name);

  return `
    <div class="sheet-scroll">
      ${sheetHead(kicker, title, { extra: textFlat(p.latin) })}
      <div class="profile-window">
        <div class="win-titlebar" aria-hidden="true">
          <span><i class="win-app-icon">▣</i> ${esc(title)}</span>
          <span class="win-buttons">─ &nbsp; □ &nbsp; ×</span>
        </div>
        <div class="win-body">
          <div class="profile-lead">
            <div class="avatar-frame ${avatar ? "" : "avatar-frame--empty"}">
              ${avatar ? `<img src="${esc(avatar)}" alt="${esc(title)}" width="148" height="148" draggable="false">` : ""}
            </div>
            <div class="profile-lead-copy">
              ${p.latin ? `<span class="profile-eyebrow">${esc(textFlat(p.latin))}</span>` : ""}
              ${p.title ? `<h3>${esc(textFlat(p.title))}</h3>` : ""}
            </div>
          </div>
          ${bio ? `<div class="profile-bio">${bio}</div>` : ""}
          ${facts ? `<dl class="profile-facts">${facts}</dl>` : ""}
          ${links ? `<div class="profile-links">${links}</div>` : ""}
          <div class="profile-message-wrap">
            <button type="button" class="solid-button" data-action="open-guestbook">给${esc(title || "我")}留一句话 →</button>
            <span class="profile-message-note">留言只保存在服务器上，不公开显示；只有客厅主人能在后台读到。</span>
          </div>
          <p class="win-signoff" aria-hidden="true">▌</p>
        </div>
      </div>
    </div>`;
}

export function galleryPanelHead(collection) {
  const photos = (collection.photos || []).filter(Boolean);
  return sheetHead(collection.subtitle || "", collection.title || "", {
    extra: photos.length ? `${pad2(photos.length)} 张照片` : "",
  });
}

export function renderGalleryPanel(collection) {
  const v = collection.video || {};
  const videoSrc = safeUrl(v.src || "", { allowData: true });
  const videoPoster = safeUrl(v.poster || "", { allowData: true });
  const description = blocksHtml(collection.description);
  const videoHtml = videoSrc ? `
    <figure class="gallery-video">
      <video controls playsinline preload="metadata" ${v.loop ? "loop" : ""} ${videoPoster ? `poster="${esc(videoPoster)}"` : ""} data-volume="${Number(v.volume ?? 0.8)}" controlslist="nodownload noremoteplayback" disablepictureinpicture src="${esc(videoSrc)}"></video>
      ${v.caption ? `<figcaption>${esc(textFlat(v.caption))}</figcaption>` : ""}
    </figure>` : "";
  return `
    <div class="sheet-scroll gallery-sheet">
      ${galleryPanelHead(collection)}
      ${description ? `<div class="gallery-description">${description}</div>` : ""}
      ${videoHtml}
      <div class="gallery-body" id="gallery-body"></div>
    </div>`;
}

export function renderTvPanel(content) {
  const tv = content.tv || {};
  const images = (tv.images || []).filter(Boolean).map((src) => safeUrl(src, { allowData: true })).filter(Boolean);
  const paragraphs = blocksHtml(tv.paragraphs);
  const pillars = (tv.pillars || []).map((pillar, i) => `
    <li><span class="pillar-index">${pad2(i + 1)}</span><span>${esc(typeof pillar === "string" ? pillar : pillar?.text || "")}</span></li>`).join("");
  const videoUrl = safeUrl(tv.videoUrl || "");
  const poster = safeUrl(tv.videoPoster || "", { allowData: true });
  const works = (tv.videos || []).map((item, i) => {
    const src = safeUrl(item.src || "");
    if (!src) return "";
    const workPoster = safeUrl(item.poster || "", { allowData: true });
    const isFile = /\.(mp4|webm|ogv|ogg|mov)(\?|#|$)/i.test(src);
    const title = textFlat(item.title);
    const player = isFile
      ? `<video class="tv-video tv-video-work" controls preload="metadata" playsinline ${item.loop ? "loop" : ""} ${workPoster ? `poster="${esc(workPoster)}"` : ""} data-volume="${Number.isFinite(Number(item.volume)) ? Number(item.volume) : 0.9}" controlslist="nodownload noremoteplayback" disablepictureinpicture><source src="${esc(src)}"></video>`
      : `<div class="video-embed"><iframe src="${esc(src)}" title="${esc(title)}" loading="lazy" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`;
    const stills = (item.stills || []).map((still) => {
      const stillObj = typeof still === "string" ? { src: still, caption: "" } : still;
      const stillSrc = safeUrl(stillObj?.src || "", { allowData: true });
      if (!stillSrc) return "";
      const caption = textFlat(stillObj.caption);
      return `<figure class="tv-video-still"><img src="${esc(stillSrc)}" alt="${esc(caption || title || "剧照")}" loading="lazy" draggable="false">${caption ? `<figcaption>${esc(caption)}</figcaption>` : ""}</figure>`;
    }).join("");
    const description = blocksHtml(item.description);
    return `<article class="tv-video-work-card" data-video-id="${esc(item.id || `video-${i + 1}`)}">
      <header class="tv-video-work-head">
        <div>${item.kicker ? `<span class="tv-video-kicker">${esc(textFlat(item.kicker))}</span>` : ""}${title ? `<h3>${esc(title)}</h3>` : ""}</div>
        ${item.meta ? `<span class="tv-video-meta">${esc(textFlat(item.meta))}</span>` : ""}
      </header>
      ${player}
      ${description ? `<div class="tv-video-description">${description}</div>` : ""}
      ${stills ? `<div class="tv-video-stills">${stills}</div>` : ""}
    </article>`;
  }).filter(Boolean);
  const worksHtml = works.length
    ? `<section class="tv-videos-section"><div class="tv-video-work-list">${works.join("")}</div></section>`
    : "";
  const legacyUrl = works.length ? "" : videoUrl;
  let legacyVideo = "";
  if (legacyUrl) {
    legacyVideo = /\.(mp4|webm|ogv|ogg|mov)(\?|#|$)/i.test(legacyUrl)
      ? `<video class="tv-video" controls preload="metadata" playsinline ${poster ? `poster="${esc(poster)}"` : ""} controlslist="nodownload noremoteplayback" disablepictureinpicture><source src="${esc(legacyUrl)}"></video>`
      : `<div class="video-embed"><iframe src="${esc(legacyUrl)}" title="${esc(textFlat(tv.title))}" loading="lazy" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`;
  }
  const legacySection = legacyVideo
    ? `<section class="tv-video-section">${legacyVideo}${tv.videoCaption ? `<p class="video-caption">${esc(textFlat(tv.videoCaption))}</p>` : ""}</section>`
    : "";

  return `
    <div class="sheet-scroll tv-sheet">
      ${sheetHead(tv.kicker || "", tv.title || "")}
      ${tv.lead ? `<p class="tv-lead">${esc(textFlat(tv.lead))}</p>` : ""}
      ${images[0] ? `<figure class="tv-cover"><img src="${esc(images[0])}" alt="封面" width="1600" height="900" loading="eager" draggable="false"></figure>` : ""}
      ${paragraphs ? `<div class="tv-prose">${paragraphs}</div>` : ""}
      ${pillars ? `<section class="tv-pillars"><ol>${pillars}</ol></section>` : ""}
      ${legacySection}
      ${worksHtml}
      ${images.length > 1 ? `<div class="tv-stills">${images.slice(1).map((src, i) => `<img src="${esc(src)}" alt="剧照 ${i + 1}" loading="lazy" draggable="false">`).join("")}</div>` : ""}
    </div>`;
}

export function renderEssaysPanel(essays) {
  const items = essays.items || [];
  const list = items.map((item, i) => {
    const title = textFlat(item.title);
    const excerpt = textFlat(item.excerpt);
    if (!title && !excerpt) return "";
    return `
    <button type="button" class="essay-link" data-essay-index="${i}">
      <span class="essay-number">${pad2(i + 1)}</span>
      <span class="essay-link-main">
        ${item.date || item.place ? `<span class="essay-link-date">${esc(item.date || "")}${item.place ? ` · ${esc(item.place)}` : ""}</span>` : ""}
        ${title ? `<strong>${esc(title)}</strong>` : ""}
        ${excerpt ? `<span>${esc(excerpt)}</span>` : ""}
      </span>
      <span class="essay-arrow" aria-hidden="true">→</span>
    </button>`;
  }).join("");
  return `
    <div class="sheet-scroll essays-sheet">
      ${sheetHead(essays.kicker || "", essays.title || "", { extra: essays.intro || "" })}
      <div class="essay-list" id="essay-list">${list}</div>
    </div>`;
}

export function renderEssayDetail(essays, index) {
  const item = (essays.items || [])[index];
  if (!item) return renderEssaysPanel(essays);
  const body = blocksHtml(item.body);
  const title = textFlat(item.title);
  const hasSign = item.date || item.place;
  return `
    <div class="sheet-scroll essays-sheet essay-detail">
      ${sheetHead(essays.kicker || "", essays.title || "")}
      <button type="button" class="essay-back ghost-button" data-essay-back><span aria-hidden="true">←</span> 返回目录</button>
      <article class="essay-article">
        <header class="essay-article-head">
          <span class="essay-number">${pad2(index + 1)}</span>
          <div>
            ${formatMeta(item) ? `<p class="essay-article-meta">${esc(formatMeta(item))}</p>` : ""}
            ${title ? `<h3 id="essay-title">${esc(title)}</h3>` : ""}
          </div>
        </header>
        ${item.excerpt ? `<p class="essay-lead">${esc(textFlat(item.excerpt))}</p>` : ""}
        ${body ? `<div class="essay-body">${body}</div>` : ""}
        ${hasSign ? `<footer class="essay-sign">${esc(item.date || "")}${item.place ? ` &nbsp;·&nbsp; ${esc(item.place)}` : ""}</footer>` : ""}
      </article>
    </div>`;
}

export function renderMissingPanel(kind, target) {
  return `
    <div class="sheet-scroll">
      ${sheetHead("", "")}
      <p class="gallery-description">没有可显示的内容。</p>
    </div>`;
}
