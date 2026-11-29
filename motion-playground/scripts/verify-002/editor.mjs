import { cp, mkdir, symlink } from "node:fs/promises";
import { createServer as createPortReservation } from "node:net";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = fileURLToPath(new URL("../../", import.meta.url));

export async function isolateWorkspace(evidenceDir, { demo = false } = {}) {
  const root = join(evidenceDir, "workspace");
  await mkdir(root);
  const configFiles = ["index.html", "package.json", "tsconfig.json", "tsconfig.app.json", "tsconfig.node.json", "lint-rules.default.json", "vite.config.ts"];
  await Promise.all([
    ...configFiles.map((file) => cp(join(appRoot, file), join(root, file))),
    cp(join(appRoot, "src"), join(root, "src"), { recursive: true }),
    cp(join(appRoot, "public"), join(root, "public"), {
      recursive: true,
      filter: (source) => !["_media", "_fxframes", "demo"].includes(basename(source)),
    }),
    symlink(join(appRoot, "node_modules"), join(root, "node_modules"), "junction"),
  ]);
  if (demo) {
    const target = join(root, "public", "demo");
    await mkdir(target);
    for (const file of ["demo-overlay.json", "demo-916-overlay.json", "demo.srt"]) {
      await cp(join(appRoot, "public", "demo", file), join(target, file));
    }
  }
  await mkdir(join(root, "public", "_media"), { recursive: true });
  const scripts = join(root, "scripts");
  await mkdir(scripts);
  for (const file of ["export-frames.mjs", "production-api.ts", "blank-frame-cache.mjs", "collect-video-uses.ts", "video-frame-cache.mjs", "parallel-frames.mjs", "png-stream.mjs"]) {
    await cp(join(appRoot, "scripts", file), join(scripts, file));
  }
  return root;
}

export async function withEditor({ signal, evidenceDir }, inspect, { isolateUploads = false, demo = false } = {}) {
  const { createServer } = await import("vite");
  const { default: puppeteer } = await import("puppeteer");
  const port = await new Promise((resolvePort, rejectPort) => {
    const reservation = createPortReservation();
    reservation.on("error", rejectPort);
    reservation.listen(0, "localhost", () => {
      const { port } = reservation.address();
      reservation.close((error) => error ? rejectPort(error) : resolvePort(port));
    });
  });
  const root = isolateUploads ? await isolateWorkspace(evidenceDir, { demo }) : appRoot;
  const server = await createServer({
    root,
    configFile: join(root, "vite.config.ts"),
    cacheDir: join(evidenceDir, "vite-cache"),
    server: {
      host: "localhost", port, strictPort: true, open: false,
      watch: { ignored: ["**/exports", "**/exports/**"] },
    },
  });
  try {
    await server.listen();
    signal.throwIfAborted();
    const profile = join(evidenceDir, "browser-profile");
    const executablePath = await puppeteer.executablePath();
    const isEdge = basename(executablePath).toLowerCase() === "msedge.exe";
    const browser = await puppeteer.launch({
      headless: true,
      pipe: true,
      args: isEdge ? ["--edge-skip-compat-layer-relaunch"] : [],
      userDataDir: profile,
      handleSIGINT: false,
      handleSIGTERM: false,
      handleSIGHUP: false,
    });
    try {
      signal.throwIfAborted();
      return await inspect({ browser, url: `http://localhost:${port}`, profile, root });
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}
