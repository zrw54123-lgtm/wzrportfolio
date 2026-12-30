/**
 * "空内容直接隐藏": only objects whose bound content still has something to show
 * are counted, listed, hovered, or accepted by the ray-click controller.
 */
export function textValue(value) {
  if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join(" ").trim();
  return String(value ?? "").trim();
}

function photoHasContent(photo) {
  if (!photo || typeof photo !== "object") return false;
  return !!textValue(photo.src) || !!textValue(photo.title) || !!textValue(photo.caption) ||
    !!textValue(photo.narrative) || !!textValue(photo.date) || !!textValue(photo.place);
}

function galleryHasContent(gallery) {
  if (!gallery) return false;
  const photos = Array.isArray(gallery.photos) ? gallery.photos : [];
  return photos.some(photoHasContent) || !!textValue(gallery.video?.src) ||
    !!textValue(gallery.title) || !!textValue(gallery.description);
}

function tvHasContent(tv) {
  if (!tv || typeof tv !== "object") return false;
  const videos = Array.isArray(tv.videos) ? tv.videos : [];
  if (videos.some((v) => v && textValue(v.src))) return true;
  if (textValue(tv.videoUrl)) return true;
  if ((tv.paragraphs || []).some((p) => textValue(p))) return true;
  if ((tv.pillars || []).some((p) => textValue(typeof p === "string" ? p : p?.text || p?.title))) return true;
  if ((tv.images || []).some((s) => textValue(s))) return true;
  return !!(textValue(tv.title) || textValue(tv.lead) || textValue(tv.kicker));
}

function essaysHaveContent(essays) {
  if (!essays || typeof essays !== "object") return false;
  const items = Array.isArray(essays.items) ? essays.items : [];
  return items.some((item) => item && (
    textValue(item.title) || textValue(item.excerpt) ||
    (Array.isArray(item.body) ? item.body.some((p) => textValue(p)) : textValue(item.body))
  ));
}

function profileHasContent(profile) {
  if (!profile || typeof profile !== "object") return false;
  return !!(textValue(profile.name) || textValue(profile.title) || textValue(profile.avatar) ||
    (profile.bio || []).some((p) => textValue(p)) ||
    (profile.facts || []).some((f) => textValue(f?.value)) ||
    (profile.links || []).some((l) => textValue(l?.url)));
}

export function objectHasContent(object, content) {
  if (!object || object.enabled === false) return false;
  const action = object.action;
  if (action === "gallery") {
    return (content.galleries || []).some((g) => g && g.id === object.target && galleryHasContent(g));
  }
  if (action === "tv") return tvHasContent(content.tv);
  if (action === "essays") return essaysHaveContent(content.essays);
  if (action === "profile") return profileHasContent(content.profile);
  // These are world-state interactions (lamp / window / audio); they stay usable even with little copy.
  return action === "lamp" || action === "window" || action === "audio";
}
