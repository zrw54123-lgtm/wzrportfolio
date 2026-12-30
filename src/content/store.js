import { DEFAULT_CONTENT } from "./defaultContent.js";

/**
 * 内容存储适配层
 * -----------------
 * - 有 backend（node server.mjs）时，站点 / 管理后台通过 /api/content 读取和保存，数据写入服务器 data/content.json。
 * - 旧的 localStorage 同步函数保留给“纯静态、没有后端”的降级预览。
 * - 后端保存后通过 SSE（/api/events）通知所有客厅标签页自动刷新；BroadcastChannel 作为同浏览器快速通道。
 */
export const STORAGE_KEY = "millennium-room.content.v1";
const BROADCAST_CHANNEL = "millennium-room.sync";

export const clone = (value) => JSON.parse(JSON.stringify(value));

/** arrays are replaced, plain objects are merged — so older saved content keeps working after schema additions */
export function mergeDeep(base, extra) {
  if (Array.isArray(base)) return Array.isArray(extra) ? clone(extra) : clone(base);
  if (base && typeof base === "object") {
    const out = clone(base);
    if (extra && typeof extra === "object") {
      for (const key of Object.keys(extra)) {
        out[key] = key in base ? mergeDeep(base[key], extra[key]) : clone(extra[key]);
      }
    }
    return out;
  }
  return extra === undefined ? base : extra;
}

/**
 * Deep merge + append new template galleries by id.
 * Arrays are replaced by saved content, so a newly added default gallery (e.g. "mural")
 * would not appear in older data. We only add missing defaults; existing order is kept.
 */
export function mergeWithDefaults(extra) {
  const merged = mergeDeep(DEFAULT_CONTENT, extra);
  const galleries = Array.isArray(merged.galleries) ? merged.galleries : (merged.galleries = []);
  const ids = new Set(galleries.map((g) => g?.id));
  for (const template of DEFAULT_CONTENT.galleries || []) {
    if (template?.id && !ids.has(template.id)) galleries.push(clone(template));
  }
  return merged;
}

let memory = null;
let channel = null;
if (typeof window !== "undefined" && "BroadcastChannel" in window) {
  try { channel = new BroadcastChannel(BROADCAST_CHANNEL); } catch { channel = null; }
}

// ---------- remote backend ----------
async function parseApiError(response) {
  let message = `请求失败（${response.status}）`;
  try {
    const data = await response.json();
    if (data?.error) message = data.error;
  } catch { /* not JSON */ }
  const error = new Error(message);
  error.status = response.status;
  return error;
}

export async function fetchRemoteContent() {
  const response = await fetch("/api/content", { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw await parseApiError(response);
  const data = await response.json();
  return mergeWithDefaults(data);
}

/**
 * @returns {Promise<object>} the content that was saved
 * @throws {Error & {status?: number}} 401 when the admin session has expired, etc.
 */
export async function saveRemoteContent(content, { notifyLocal = true } = {}) {
  const response = await fetch("/api/content", {
    method: "PUT", credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(content),
  });
  if (!response.ok) throw await parseApiError(response);
  if (notifyLocal && channel) {
    try { channel.postMessage({ type: "content-updated", at: Date.now() }); } catch { /* ignore */ }
  }
  return clone(content);
}

/** Tries the real backend first; falls back to the old local-only demo when no Node backend is running. */
export async function loadBootContent() {
  // GitHub Pages has no Node backend. Use the baked-in snapshot directly; no failed /api request.
  if (typeof window !== "undefined" && window.__ROOM_STATIC__ === true) {
    return { content: loadContent(), mode: "local" };
  }
  try {
    return { content: await fetchRemoteContent(), mode: "server" };
  } catch (error) {
    console.warn("[store] 没有连上后端（/api/content）；改用本机 localStorage 静态降级。", error.message);
    return { content: loadContent(), mode: "local", error };
  }
}

// ---------- static fallback (localStorage) ----------
export function loadContent() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) return mergeWithDefaults(JSON.parse(raw));
  } catch (error) {
    console.warn("[store] 本地内容不可读，使用默认内容。", error);
  }
  if (memory) return mergeWithDefaults(memory);
  return clone(DEFAULT_CONTENT);
}

export function saveContent(content, { silent = false, throwOnError = false } = {}) {
  memory = clone(content);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memory));
  } catch (error) {
    console.warn("[store] localStorage 写入失败（仍可在本次会话使用）", error);
    if (throwOnError) throw error;
  }
  if (!silent && channel) channel.postMessage({ type: "content-updated", at: Date.now() });
  return memory;
}

export function resetContent() {
  memory = null;
  try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  if (channel) channel.postMessage({ type: "content-updated", at: Date.now() });
  return clone(DEFAULT_CONTENT);
}

export function hasSavedContent() {
  try { return !!window.localStorage.getItem(STORAGE_KEY); } catch { return false; }
}

export function exportContent(content) { return JSON.stringify(content, null, 2); }

export function importContent(text) {
  let parsed;
  try { parsed = JSON.parse(text); }
  catch (error) { throw new Error("不是有效的 JSON：" + error.message); }
  if (!parsed || typeof parsed !== "object" || !parsed.galleries || !parsed.objects) {
    throw new Error("内容结构不完整：至少需要 galleries 和 objects。");
  }
  return saveContent(mergeWithDefaults(parsed));
}

/**
 * Listen for content changes.
 * - server mode: EventSource('/api/events') → reload when admin saves from any device.
 * - same browser: BroadcastChannel for instant local notification.
 * - static fallback: storage event for the old localStorage demo.
 */
export function watchContent(onUpdate, { server = false } = {}) {
  let fired = false;
  const fire = () => {
    if (fired) return;
    fired = true;
    onUpdate();
  };
  let eventSource = null;
  const onChannel = (event) => { if (event.data?.type === "content-updated") fire(); };
  const onStorage = (event) => { if (event.key === STORAGE_KEY) fire(); };
  if (channel) channel.addEventListener("message", onChannel);
  window.addEventListener("storage", onStorage);
  if (server && typeof EventSource !== "undefined") {
    try {
      eventSource = new EventSource("/api/events");
      eventSource.addEventListener("content-updated", fire);
    } catch { eventSource = null; }
  }
  return () => {
    if (channel) channel.removeEventListener("message", onChannel);
    window.removeEventListener("storage", onStorage);
    if (eventSource) eventSource.close();
  };
}
