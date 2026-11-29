import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

const version = "source-pts-v2";
const retentionMs = 7 * 864e5;

export function mergeVideoSpans(spans) {
  const merged = [];
  for (const { start, end } of [...spans].sort((a, b) => a.start - b.start)) {
    const previous = merged.at(-1);
    if (previous && start <= previous.end) previous.end = Math.max(previous.end, end);
    else merged.push({ start, end });
  }
  return merged;
}

export function videoCacheIdentity(file, rate, decoder) {
  const { size, mtimeNs, ctimeNs } = fs.statSync(file, { bigint: true });
  return createHash("sha256").update(JSON.stringify([
    version, fs.realpathSync(file), String(size), String(mtimeNs), String(ctimeNs), rate, decoder,
  ])).digest("hex").slice(0, 24);
}

function readCache(dir, identity, required) {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
    const { timestamps, coverage } = manifest;
    if (manifest.identity !== identity || !Array.isArray(coverage) || !Array.isArray(timestamps) ||
        !timestamps.length || timestamps.some((t, i) => !Number.isFinite(t) || (i && t < timestamps[i - 1])) ||
        !required.every(span => coverage.some(range => range.start <= span.start && range.end >= span.end))) return null;
    const files = new Set(fs.readdirSync(dir));
    if (timestamps.some((_, i) => !files.has(`f_${String(i + 1).padStart(5, "0")}.jpg`))) return null;
    return manifest;
  } catch {
    return null;
  }
}

export function findVideoFrameCache(root, identity, required) {
  if (!fs.existsSync(root)) return null;
  const prefix = `${version}-${identity}-`;
  let best = null;
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith(prefix)) continue;
    const dir = path.join(root, entry.name);
    const manifest = readCache(dir, identity, required);
    if (manifest && (!best || manifest.timestamps.length < best.timestamps.length)) {
      best = { ...manifest, key: entry.name };
    }
  }
  if (best) {
    const dir = path.join(root, best.key);
    const now = new Date();
    try {
      fs.utimesSync(dir, now, now);
    } catch (error) {
      if (error.code === "ENOENT") return null;
      if (!["EPERM", "EACCES", "EBUSY"].includes(error.code)) throw error;
    }
  }
  return best;
}

export function invalidateVideoFrameCache(root, key) {
  // 其他导出可能还在读这些 JPEG。撤下清单后，后续导出会重新抽帧。
  fs.rmSync(path.join(root, key, "manifest.json"), { force: true });
}

/** Readers only accept entries with a manifest. Publish it last by renaming a file,
 * which avoids moving an open directory while Windows watches the new JPEGs. */
export async function writeVideoFrameCache(root, pendingRoot, identity, decode) {
  fs.mkdirSync(root, { recursive: true });
  const key = `${version}-${identity}-${randomUUID()}`;
  const dir = path.join(root, key);
  const marker = pendingRoot && path.join(pendingRoot, key);
  if (marker) {
    fs.mkdirSync(pendingRoot, { recursive: true });
    fs.writeFileSync(marker, "");
  }
  let published = false;
  try {
    fs.mkdirSync(dir);
    const data = decode(dir);
    if (!data) return null;
    const manifest = { identity, ...data };
    const target = path.join(dir, "manifest.json");
    const draft = target + ".part";
    fs.writeFileSync(draft, JSON.stringify(manifest));
    for (let attempt = 0; ; attempt++) {
      try {
        fs.renameSync(draft, target);
        break;
      } catch (error) {
        if (attempt >= 4 || !["EPERM", "EACCES", "EBUSY"].includes(error.code)) throw error;
        await delay(50 * 2 ** attempt);
      }
    }
    published = true;
    return { ...manifest, key };
  } finally {
    if (!published) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
    if (marker) fs.rmSync(marker, { force: true });
  }
}

export function removeExpiredVideoFrameCaches(root, now = Date.now()) {
  if (!fs.existsSync(root)) return;
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^(source-pts-v[12]-|pending-source-pts-)/.test(entry.name)) continue;
    const dir = path.join(root, entry.name);
    try {
      if (now - fs.statSync(dir).mtimeMs > retentionMs) fs.rmSync(dir, { recursive: true, force: true });
    } catch (error) {
      if (error.code !== "ENOENT") console.error(`无法清理旧抽帧缓存：${dir} (${error.message})`);
    }
  }
}
