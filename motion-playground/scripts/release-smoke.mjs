import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import puppeteer from "puppeteer";
import { createServer } from "vite";

const version = JSON.parse(await readFile("package.json", "utf8")).version;
const server = await createServer({ server: { host: "localhost", port: 0, open: false } });
let browser;
try {
  await server.listen();
  const base = `http://localhost:${server.config.server.port}`;
  browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto(base);
  const update = await page.waitForSelector('.production-heading button[aria-haspopup="dialog"]');
  assert.deepEqual(await update.evaluate(button => [button.textContent.trim(), button.getAttribute("title")]),
    [`版本更新 v${version}`, null]);
  await update.click();
  const dialog = await page.waitForSelector("dialog.production-update-dialog[open]", { visible: true });
  assert.equal(await dialog.$eval("h2", title => title.textContent.trim()), `K-Overlay-Studio v${version} 更新介绍`);
  const notes = await dialog.$eval("ul", list => list.textContent);
  assert.match(notes, /501 张/);
  assert.doesNotMatch(notes, /授权|原作者|一页枝[鸥欧]/);
  await dialog.$eval('button[type="submit"]', button => button.click());
  await page.waitForSelector("dialog.production-update-dialog[open]", { hidden: true });
  await update.click();
  await page.waitForSelector("dialog.production-update-dialog[open]", { visible: true });
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog.production-update-dialog[open]", { hidden: true });
  await browser.close();
  browser = null;
  assert.equal((await fetch(`${base}/LICENSE.txt`)).status, 200);

  const response = await fetch(`${base}/api/export`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      duration: 0.5,
      preset: { resolution: "720p", fps: 24 },
      doc: {
        version: 1, aspect: "9:16",
        cards: [{ id: "release-check", kind: "chapter-bar", start: 0, end: 0.5,
          params: { chapters: "发布检查 0", sfx: "none" } }],
      },
    }),
    signal: AbortSignal.timeout(120_000),
  });
  const result = await response.json();
  assert.ok(response.ok && result.ok, JSON.stringify(result));
  assert.equal(result.frames, 12);
  for (const [format, codec] of [["mov", "prores"], ["webm", "vp9"]]) {
    const file = result[format];
    const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0",
      "-show_entries", "stream=codec_name,profile,width,height,r_frame_rate,nb_read_frames", "-of", "json", file],
    { encoding: "utf8" })).streams[0];
    assert.deepEqual([probe.codec_name, probe.width, probe.height, probe.r_frame_rate, probe.nb_read_frames],
      [codec, 720, 1280, "24/1", "12"]);
    if (format === "mov") assert.equal(probe.profile, "4444");
    const alpha = execFileSync("ffmpeg", ["-v", "error", ...(format === "webm" ? ["-c:v", "libvpx-vp9"] : []),
      "-i", file, "-vf", "alphaextract,scale=90:160", "-pix_fmt", "gray", "-f", "rawvideo", "pipe:1"]);
    assert.ok(alpha.some(value => value < 5) && alpha.some(value => value > 80), `${format} alpha check failed`);
  }
  console.log(`Release notes v${version}; 12 transparent MOV and WebM frames verified.`);
} finally {
  try {
    await browser?.close();
  } finally {
    await server.close();
  }
}
