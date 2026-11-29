import { spawn } from "node:child_process";

/** FFmpeg receives the same PNGs in order, with at most one queued write per encoder. */
export function createPngStream({ fps, formats, frames }) {
  let submitted = 0;
  const encoders = Object.entries(formats).map(([format, args]) => {
    const child = spawn("ffmpeg", [
      "-y", "-hide_banner", "-loglevel", "error", "-f", "image2pipe",
      "-framerate", fps, "-c:v", "png", "-i", "pipe:0", ...args,
    ], { stdio: ["pipe", "ignore", "pipe"], windowsHide: true });
    const encoder = { child, format, error: null, ended: false };
    let stderr = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-2000); });
    child.stdin.on("error", error => { encoder.error ??= error; });
    child.on("error", error => { encoder.error ??= error; });
    encoder.done = new Promise(resolve => child.once("close", (code, signal) => {
      if (code !== 0 || !encoder.ended) {
        encoder.error = new Error(`${format} 流式编码失败：${stderr.trim() || encoder.error?.message || signal || code}`);
      }
      resolve();
    }));
    return encoder;
  });
  return {
    async write(png) {
      if (submitted >= frames) throw new Error("流式编码收到超出计划的帧。");
      await Promise.all(encoders.map(async encoder => {
        if (encoder.error) throw encoder.error;
        await new Promise((resolve, reject) => encoder.child.stdin.write(png, error => {
          if (error) reject(new Error(`${encoder.format} 流式送帧失败：${error.message}`, { cause: error }));
          else resolve();
        }));
      }));
      submitted++;
    },
    async finish() {
      if (submitted !== frames) throw new Error(`流式编码收到的帧数不足：${submitted}/${frames}`);
      for (const encoder of encoders) {
        encoder.ended = true;
        encoder.child.stdin.end();
      }
      await Promise.all(encoders.map(encoder => encoder.done));
      const failed = encoders.find(encoder => encoder.error);
      if (failed) throw failed.error;
    },
    async abort() {
      for (const encoder of encoders) {
        encoder.child.stdin.destroy();
        if (encoder.child.exitCode === null && encoder.child.signalCode === null) encoder.child.kill("SIGKILL");
      }
      await Promise.all(encoders.map(encoder => encoder.done));
    },
  };
}
