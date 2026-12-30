export const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ESC_MAP[c]);

export const pad2 = (n) => String(n).padStart(2, "0");

/** Accept both the old single string and the admin's paragraphs-array. */
export function textBlocks(value) {
  if (Array.isArray(value)) return value.flatMap((item) => textBlocks(item));
  const text = String(value ?? "").trim();
  if (!text) return [];
  return text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
}
export function textFlat(value) { return textBlocks(value).join("\n\n"); }

/**
 * Only allow local relative paths, images in data URLs, and normal web links.
 * This keeps CMS text/URL fields from injecting javascript: URLs into the page.
 */
export function safeUrl(value, { allowData = false } = {}) {
  const s = String(value ?? "").trim();
  if (!s) return "";
  if (/^(https?:|mailto:|tel:|#|\/|\.\/|\.\.\/)/i.test(s)) return s;
  if (allowData && /^data:image\/(png|jpe?g|webp|gif|svg\+xml);/i.test(s)) return s;
  if (/^blob:/i.test(s)) return s;
  // scheme-less relative path such as assets/photos/a.jpg
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) return s;
  return "";
}

export function formatMeta(photo) {
  return [photo.date, photo.place].filter(Boolean).join("  ·  ");
}

export function debounce(fn, wait = 120) {
  let timer = 0;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function downloadText(filename, text) {
  const blob = new Blob([text], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error("读取文件失败"));
    reader.readAsDataURL(file);
  });
}

export function pickFile(accept = "image/*") {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.style.position = "fixed";
    input.style.left = "-9999px";
    document.body.appendChild(input);
    input.addEventListener("change", () => {
      const file = input.files?.[0] || null;
      input.remove();
      resolve(file);
    });
    input.click();
  });
}
