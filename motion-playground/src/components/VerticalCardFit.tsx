import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Box } from "../overlay/placement";
import { STAGE, VERTICAL_LAYOUT, type VerticalBand } from "../stage";

export function fitBox(box: Box, region: { left: number; right: number; top: number; bottom: number }, scale?: number) {
  const { x, y, w, h } = box;
  const fit = scale ?? Math.min(1, (region.right - region.left) / w, (region.bottom - region.top) / h);
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
  return {
    scale: fit,
    x: clamp((x + w / 2) * (1 - fit), region.left - x * fit, region.right - (x + w) * fit),
    y: clamp((y + h / 2) * (1 - fit), region.top - y * fit, region.bottom - (y + h) * fit),
  };
}

/** 预览和导出共用：保留卡片原有排版，把整体落进指定的竖屏区域。 */
export function VerticalCardFit({ band, placement, manuallyPlaced, children }: { band?: VerticalBand; placement?: Record<string, unknown>; manuallyPlaced?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const manualX = Number(placement?.manualX) || 0;
  const manualY = Number(placement?.manualY) || 0;
  const measure = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const layer = ref.current;
    const stage = layer?.closest<HTMLElement>(".stage");
    if (!band || !layer || !stage) return;
    const region = VERTICAL_LAYOUT[band];
    let roots: Element[] = [];

    const fit = () => {
      const stageBox = stage.getBoundingClientRect();
      const zoom = stageBox.width / STAGE.w;
      if (!zoom || !roots.length) return;
      // 在未自动位移的画布上测量，避免前一帧的亚像素取整影响当前帧。
      const previous = layer.style.transform;
      layer.style.transform = "";
      const [manualX = 0, manualY = 0] = layer.style.translate.split(" ").map(parseFloat);
      const boxes = roots.map((root) => root.getBoundingClientRect());
      const left = (Math.min(...boxes.map((b) => b.left)) - stageBox.left) / zoom - manualX;
      const right = (Math.max(...boxes.map((b) => b.right)) - stageBox.left) / zoom - manualX;
      const top = (Math.min(...boxes.map((b) => b.top)) - stageBox.top) / zoom - manualY;
      const bottom = (Math.max(...boxes.map((b) => b.bottom)) - stageBox.top) / zoom - manualY;
      if (right <= left || bottom <= top) {
        layer.style.transform = previous;
        return;
      }
      const box = { x: left, y: top, w: right - left, h: bottom - top };
      const fitted = fitBox(box, region);
      let { scale: nextScale, x: nextX, y: nextY } = fitted;
      if (layer.querySelector("[data-library-card]")) {
        // Layout measurements can drift by a fraction of a CSS pixel when revisiting a frame.
        nextX = Math.round(nextX * 16) / 16;
        nextY = Math.round(nextY * 16) / 16;
      }
      layer.dataset.fit = String(nextScale);
      if (nextX !== 0 || nextY !== 0 || nextScale !== 1) {
        layer.style.transform = `translate(${nextX}px, ${nextY}px) scale(${nextScale})`;
      }
    };

    const resize = new ResizeObserver(fit);
    const watch = () => {
      const next = visibleContentRoots(layer, ".hud:not(.ctrack), .ctrack-cue, .slot");
      if (next.length === roots.length && next.every((node, index) => node === roots[index])) return;
      roots.forEach((node) => resize.unobserve(node));
      roots = next;
      roots.forEach((node) => resize.observe(node));
      fit();
    };
    const mutations = new MutationObserver(watch);
    mutations.observe(layer, { childList: true, subtree: true });
    measure.current = fit;
    watch();
    return () => {
      measure.current = null;
      resize.disconnect();
      mutations.disconnect();
    };
  }, [band]);
  useLayoutEffect(() => { measure.current?.(); });

  if (!band) return children;
  const { left, right, top, bottom } = VERTICAL_LAYOUT[band];
  const clip = manuallyPlaced || manualX || manualY ? undefined
    : "inset(" + top + "px " + (STAGE.w - right) + "px " + (STAGE.h - bottom) + "px " + left + "px)";
  return (
    <div className="vertical-card-bounds" style={{ "--library-band-clip": clip } as CSSProperties}>
      <div ref={ref} className="vertical-card-fit" data-band={band} style={{ translate: manualX + "px " + manualY + "px" }}>
        {children}
      </div>
    </div>
  );
}

/** Some imported cards use a stage-sized transparent root around a small content region. */
export function visibleContentRoots(layer: HTMLElement, selector: string): Element[] {
  const parts = Array.from(layer.querySelectorAll(selector));
  const library = layer.querySelector("[data-library-card]");
  if (!library) return parts;
  const foreground = Array.from(library.querySelectorAll(".fin-free .fin-drag, .pro-lens > *, .skb-drag, .sd-win"));
  if (!foreground.length) return parts;
  const frames = ".fin-free, .pro-stage, .skb, .sd";
  return [...parts.filter((part) => !part.matches(frames)), ...foreground]
    .filter((part, _index, all) => !all.some((other) => other !== part && other.contains(part)));
}
