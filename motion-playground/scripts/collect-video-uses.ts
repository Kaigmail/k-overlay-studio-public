import type { OverlayDoc } from "../src/overlay/types";
import { cardGroup, frameOf, restorePlacementParams } from "../src/overlay/placement";
import { aspectOfDoc } from "../src/stage";

export type VideoSpan = { start: number; end: number };
export type VideoUse = VideoSpan & { limit?: number };

const video = /\.(?:mp4|mov|webm|m4v)(?:\?|$)/i;

/** Unknown media clocks keep a full-range extraction. Known slots use the same clock as FxVideo. */
export function collectVideoUses(doc: OverlayDoc, duration: number) {
  const sources = new Map<string, VideoUse[] | null>();
  const add = (source: unknown, range: VideoUse | null) => {
    if (typeof source !== "string" || !video.test(source) || sources.get(source) === null) return;
    sources.set(source, range ? [...(sources.get(source) ?? []), range] : null);
  };

  for (const card of doc.cards) {
    const placement = frameOf(doc, card, aspectOfDoc(doc))?.current;
    const p = placement?.mode === "auto" ? restorePlacementParams(card, placement) : card.params;
    const start = Math.max(0, card.start);
    const end = Math.min(card.end, duration);
    const grouped = !!cardGroup(card, placement);
    if (end <= start && !grouped) continue;
    const camera = p.camSrc || (card.kind === "focus-card" ? doc.cam : undefined);
    const delayed = ["focus-card", "punch-zoom"].includes(card.kind);
    const supportedCam = delayed || ["cam-frame", "demo-tour", "screen-demo"].includes(card.kind);
    const delay = delayed ? Number(p.camDelay) || 0 : 0;
    add(camera, supportedCam && !grouped ? { start: Math.max(0, start - delay), end: Math.max(0, end - delay) } : null);

    const knownScreen = card.kind === "demo-tour" || (card.kind === "screen-demo" && !p.skips);
    const clip = Math.max(0, Number(p.clipStart) || 0);
    const speed = card.kind === "demo-tour" && Number(p.vidRate) > 0 ? Number(p.vidRate) : 1;
    const limit = Number(p.clipEnd);
    for (const [key, value] of Object.entries(p)) {
      if (key === "camSrc" || typeof value !== "string") continue;
      if (key === "videoSrc" && knownScreen && !grouped && video.test(value)) {
        add(value, { start: clip, end: clip + (end - card.start) * speed, ...(limit > clip ? { limit } : {}) });
        continue;
      }
      if (video.test(value) && !/[|\r\n]/.test(value)) add(value.trim(), null);
      for (const match of value.matchAll(/\/(?:_media|demo)\/[^|\r\n,;]+?\.(?:mp4|mov|webm|m4v)(?:\?[^|\s,;]*)?/gi)) {
        add(match[0], null);
      }
    }
  }
  return [...sources];
}
