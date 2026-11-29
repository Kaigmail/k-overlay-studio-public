import { useContext, useMemo } from "react";
import type { EffectDef, EffectProps } from "../types";
import { FxSpeedContext } from "../useAnimation";
import { ACCENT_OPTIONS, OFFSET_CONTROLS, OFFSET_DEFAULTS } from "../hud/accent";
import { CaptionFrame, captionTrackDef, type CaptionTrackParams } from "../hud/CaptionTrack";
import { useCardElapsed } from "../hud/useTimelineTime";

interface RevealParams extends Pick<CaptionTrackParams, "accent" | "font" | "strokeOn" | "strokeW" | "strokeColor" | "offsetX" | "offsetY"> {
  title: string;
  keyword: string;
  subtitle: string;
  captionDetailA: number;
  captionDetailB: number;
  __start?: number;
  __end?: number;
  __t?: number;
}

const segmenter = new Intl.Segmenter("zh", { granularity: "grapheme" });
const clamp = (p: number) => Math.min(1, Math.max(0, p));
const easeOut = (p: number, power: number) => 1 - (1 - clamp(p)) ** power;

function CaptionReveal({ params, playToken }: EffectProps<RevealParams>) {
  const elapsed = useCardElapsed(params, playToken);
  const speed = useContext(FxSpeedContext);
  const title = String(params.title ?? "");
  const keyword = String(params.keyword ?? "");
  const detail = Math.max(0, Number(params.captionDetailA) || 0);
  const lift = Math.max(0, Number(params.captionDetailB) || 0);
  const glyphs = useMemo(() => {
    const matchAt = keyword ? title.indexOf(keyword) : -1;
    return Array.from(segmenter.segment(title), ({ segment, index }) => ({
      index,
      segment,
      emph: matchAt >= 0 && index >= matchAt && index < matchAt + keyword.length,
    }));
  }, [title, keyword]);
  const duration = params.__end === undefined ? Infinity : Math.max(0, params.__end - (params.__start ?? 0));
  const spacing = 0.045 * Math.max(0.3, detail);
  const fit = Math.min(1, duration * speed * 0.72 / (glyphs.length * spacing + 0.8));
  return (
    <CaptionFrame params={params} subtitle={params.subtitle}>
      <span className="caption-reveal" aria-label={title}>
        {glyphs.map(({ index, segment, emph }, i) => {
          if (/^\s+$/u.test(segment)) return segment;
          const local = elapsed * speed / Math.max(0.01, fit) - i * spacing - (emph ? 0.18 : 0);
          const rise = easeOut(local / (emph ? 0.8 : 0.6), 5);
          const opacity = easeOut(local / (emph ? 0.42 : 0.36), 3);
          const tint = easeOut((local - 0.22) / 0.45, 3);
          const offset = (1 - rise) * (emph ? 0.58 : 0.4) * lift;
          return (
            <span className={emph ? "caption-reveal-glyph caption-reveal-emphasis" : "caption-reveal-glyph"}
              key={index} aria-hidden="true" style={{
                opacity,
                transform: "translateY(" + offset + "em)",
                filter: rise < 1 ? "blur(" + (1 - rise) * 5 * detail + "px)" : undefined,
                color: emph ? "color-mix(in srgb, var(--hud-acc) " + tint * 100 + "%, white)" : undefined,
              }}>{segment}</span>
          );
        })}
      </span>
    </CaptionFrame>
  );
}

export const captionRevealDef: EffectDef<RevealParams> = {
  id: "caption-reveal",
  name: "逐字浮现",
  description: "字幕逐字柔和上浮，可随口播高亮一个强调词",
  tags: ["扫过点亮"],
  selfPosition: true,
  vTier: "still",
  defaults: {
    title: "把每句话讲清楚",
    keyword: "讲清楚",
    subtitle: "",
    captionDetailA: 1,
    captionDetailB: 1,
    accent: "blue",
    font: "",
    strokeOn: true,
    strokeW: 2,
    strokeColor: "#000000",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "title", label: "字幕原文（可换行）", type: "textarea", rows: 3 },
    { key: "keyword", label: "强调词（原文中的词语）", type: "text" },
    { key: "subtitle", label: "小字翻译（可空）", type: "text" },
    { key: "captionDetailA", label: "错峰和初始模糊", type: "range", min: 0, max: 2, step: 0.05 },
    { key: "captionDetailB", label: "上浮距离", type: "range", min: 0, max: 2, step: 0.05 },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...captionTrackDef.controls.filter(({ key }) => ["font", "strokeOn", "strokeW", "strokeColor"].includes(key)),
    ...OFFSET_CONTROLS,
  ],
  Component: CaptionReveal,
};
