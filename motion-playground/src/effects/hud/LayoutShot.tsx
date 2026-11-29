import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { FxVideo, MediaImg } from "./MediaImg";
import { useStageSize } from "../../stage";
import { useCardElapsed } from "./useTimelineTime";
import { ACCENT_OPTIONS, ACCENT_VAR, THEME_OPTIONS } from "./accent";
import { LAYOUT_OPTIONS, layoutShotClock, layoutShotFrame, type Box } from "./layoutGeom";

/** 框里的排版:要点 / 大数字 / 金句 / 图+说明 / 纯图 */
type SlotStyle = "points" | "number" | "quote" | "media-caption" | "media" | "headline";

const SLOT_STYLE_OPTIONS: { label: string; value: SlotStyle }[] = [
  { label: "标题 + 要点", value: "points" },
  { label: "大数字(标题填数字,要点当说明)", value: "number" },
  { label: "金句(标题当引文,小标当出处)", value: "quote" },
  { label: "图 + 说明(上图下字)", value: "media-caption" },
  { label: "纯图填满框", value: "media" },
  { label: "一行大字(小标 + 标题,配窗口式下面那条)", value: "headline" },
];

export interface LayoutShotParams {
  theme: "dark" | "light";
  /** 版式:人物窗落在哪个框,另外的框放内容 */
  layout: "third-left" | "two-three" | "board-circle" | "center-sides" | "center-pair" | "window-circle";
  /** 接下一张版式:结尾不回满屏,紧接着的下一张版式卡从这里直接变过去 */
  chainNext: boolean;
  bg: "theme" | "cream" | "mist" | "dark";
  bgLightness?: number;
  accent: string;
  /** 口播视频(H264):填了就把版式运镜直接烤进导出 */
  camSrc?: string;
  showRing: boolean;
  moveMs: number;
  /** 人物放大(%):在版式自带的放大上再乘 */
  camZoom: number;
  focusX: number;
  focusY: number;
  /** A 框(主内容框) */
  aStyle: SlotStyle;
  aMedia: string;
  aKicker: string;
  aTitle: string;
  aLines: string;
  /** B 框(只有二变三有) */
  bStyle: SlotStyle;
  bMedia: string;
  bKicker: string;
  bTitle: string;
  bLines: string;
  /** C / D 框(只有人物居中版式有,在人物右边) */
  cStyle: SlotStyle;
  cMedia: string;
  cKicker: string;
  cTitle: string;
  cLines: string;
  dStyle: SlotStyle;
  dMedia: string;
  dKicker: string;
  dTitle: string;
  dLines: string;
}

/** 导出模式下视频不自动播,由导出脚本逐帧 seek */
const IS_EXPORT =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("export") === "1";

/** 字号跟着主框走:按框排版,不按一个大尺寸排好再缩 */
function slotType(w: number, h: number) {
  const title = Math.round(Math.max(44, Math.min(88, w * 0.06, h * 0.14)));
  return { title, body: Math.round(Math.max(30, Math.min(44, title * 0.52))), pad: Math.round(Math.max(40, Math.min(72, h * 0.08))) };
}

function SlotBody({ style, media, kicker, title, lines, size, start }: { style?: SlotStyle; media: string; kicker: string; title: string; lines: string; size: Box; start?: number }) {
  const [w, h] = [size[2], size[3]];
  const t = slotType(w, h);
  const items = lines.split(/\n|\|/).map((s) => s.trim()).filter(Boolean);
  const vars = { padding: t.pad, ["--lys-title" as string]: `${t.title}px`, ["--lys-body" as string]: `${t.body}px` } as CSSProperties;
  // 老规矩:没选「图 + 说明」时,填了图就整框放图
  if (media && style !== "media-caption") {
    return (
      <>
        <MediaImg className="lys-media" src={media} tStart={start} />
        {(kicker || title) && <div className="lys-chip">{title || kicker}</div>}
      </>
    );
  }
  if (style === "media-caption") {
    return (
      <div className="lys-mc">
        <div className="lys-mc-pic">{media ? <MediaImg className="lys-media" src={media} tStart={start} /> : <div className="lys-mc-empty">放截图 / 录屏</div>}</div>
        <div className="lys-text lys-mc-cap" style={{ ...vars, paddingTop: t.pad * 0.6, paddingBottom: t.pad * 0.6 }}>
          {kicker && <div className="lys-kicker">{kicker}</div>}
          {title && <div className="lys-title">{title}</div>}
        </div>
      </div>
    );
  }
  if (style === "number") {
    const big = Math.round(Math.max(72, Math.min(h * 0.4, w * 0.24, 280)));
    return (
      <div className="lys-text lys-num" style={{ ...vars, ["--lys-big" as string]: `${big}px` } as CSSProperties}>
        {kicker && <div className="lys-kicker">{kicker}</div>}
        {title && <div className="lys-big">{title}</div>}
        {items.length > 0 && <div className="lys-num-note">{items.join(" · ")}</div>}
      </div>
    );
  }
  if (style === "headline") {
    const big = Math.round(Math.max(40, Math.min(h * 0.36, (w * 0.9) / Math.max(4, [...title].length))));
    return (
      <div className="lys-text lys-head" style={{ ...vars, ["--lys-big" as string]: `${big}px` } as CSSProperties}>
        {kicker && <div className="lys-kicker">{kicker}</div>}
        {title && <div className="lys-head-title">{title}</div>}
      </div>
    );
  }
  if (style === "quote") {
    return (
      <div className="lys-text lys-quote" style={vars}>
        <div className="lys-quote-mark">“</div>
        {title && <div className="lys-title">{title}</div>}
        {kicker && <div className="lys-quote-by">—— {kicker}</div>}
      </div>
    );
  }
  return (
    <div className="lys-text" style={vars}>
      {kicker && <div className="lys-kicker">{kicker}</div>}
      {title && <div className="lys-title">{title}</div>}
      {items.length > 0 && (
        <ul className="lys-lines">
          {items.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * 版式运镜:口播人物窗在满屏、一分二、二变三、大板 + 圆头像之间连续变形,
 * 空出来的框放截图 / 录屏 / 要点。几何逐帧算(layoutGeom.ts),预览和导出同一份。
 */
function LayoutShot({ params, playToken }: EffectProps<LayoutShotParams>) {
  const p = params as LayoutShotParams & { __t?: number; __start?: number; __end?: number; __fromLayout?: string; __chainOut?: boolean; __hosted?: string };
  const { w: W, h: H } = useStageSize();
  const selfElapsed = useCardElapsed(p, playToken);
  const { elapsed, toEnd } = layoutShotClock(p.__t, p.__start, p.__end, selfElapsed);
  const f = layoutShotFrame(p, W, H, elapsed, toEnd);
  const hosted = new Set((p.__hosted ?? "").split(","));
  const slotParams = {
    a: { style: p.aStyle, media: p.aMedia, kicker: p.aKicker, title: p.aTitle, lines: p.aLines },
    b: { style: p.bStyle, media: p.bMedia, kicker: p.bKicker, title: p.bTitle, lines: p.bLines },
    c: { style: p.cStyle, media: p.cMedia, kicker: p.cKicker, title: p.cTitle, lines: p.cLines },
    d: { style: p.dStyle, media: p.dMedia, kicker: p.dKicker, title: p.dTitle, lines: p.dLines },
  };

  return (
    <div
      className="hud lys"
      data-bg={p.bg}
      data-land={(Number(p.moveMs) || 700) / 1000}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[p.accent],
        ["--lys-theme-base" as string]: `hsl(0 0% ${12 + Math.min(100, Math.max(0, Number(p.bgLightness) || 0)) * 0.82}%)`,
      }}
    >
      <div className="lys-bg" />

      {f.slots.map(({ slot, box, size, shown, alpha, contentAlpha }) =>
        shown ? (
          <div
            key={slot}
            className="lys-slot"
            style={{ left: box[0], top: box[1], width: box[2], height: box[3], borderRadius: box[4], opacity: alpha }}
          >
            {/* 被别的卡借用的框只留底板,内容由那张卡自己画(LayoutSlotHost) */}
            {!hosted.has(slot) && (
              <div style={{ position: "absolute", inset: 0, opacity: contentAlpha }}>
                <SlotBody {...slotParams[slot]} size={size} start={p.__start} />
              </div>
            )}
          </div>
        ) : null,
      )}

      {/* 口播烤入导出:和预览底层视频同一份 layoutShotFrame */}
      {IS_EXPORT && p.camSrc && <FxVideo className="lys-cam" src={p.camSrc} tStart={0} style={f.camStyle as CSSProperties} />}

      {/* 口播落位框:成片时口播画面对齐这里(已烤入则不显示) */}
      {p.showRing && !p.camSrc && (
        <div
          className="lys-ring"
          style={{ left: f.head[0], top: f.head[1], width: f.head[2], height: f.head[3], borderRadius: f.head[4] }}
        />
      )}
    </div>
  );
}

export const layoutShotDef: EffectDef<LayoutShotParams> = {
  id: "layout-shot",
  addedAt: "2026-10-11",
  name: "LayoutShot",
  description: "版式运镜 · 口播窗在一分二 / 二变三 / 大板 + 圆头像 / 人物居中 + 两侧框之间连续变形,空出来的框放截图或要点;可接下一张直接变版式",
  tags: ["取景重构"],
  selfPosition: true,
  vTier: "full",

  /* 满屏布局卡:口播窗几何要和预览底层视频严格对齐,不吃整卡缩放 */
  scalable: false,
  defaults: {
    theme: "dark",
    layout: "third-left",
    chainNext: false,
    bg: "dark",
    accent: "blue",
    camSrc: "",
    showRing: true,
    moveMs: 700,
    camZoom: 100,
    focusX: 50,
    focusY: 35,
    aStyle: "points",
    aMedia: "",
    aKicker: "要点",
    aTitle: "这一段讲三件事",
    aLines: "先看结论\n再看证据\n最后给做法",
    bStyle: "points",
    bMedia: "",
    bKicker: "展开",
    bTitle: "把上面那件事拆开讲",
    bLines: "第一步\n第二步\n第三步",
    cStyle: "points",
    cMedia: "",
    cKicker: "另一边",
    cTitle: "对照的那件事",
    cLines: "",
    dStyle: "points",
    dMedia: "",
    dKicker: "补充",
    dTitle: "再放一条证据",
    dLines: "",
  },
  controls: [
    { key: "layout", label: "版式", type: "select", options: LAYOUT_OPTIONS },
    { key: "chainNext", label: "接下一张版式(不回满屏,紧接着的版式卡直接变过去)", type: "toggle" },
    { key: "aStyle", label: "A 框排版", type: "select", options: SLOT_STYLE_OPTIONS },
    { key: "aMedia", label: "A 框截图/录屏(不选「图 + 说明」时填了就整框放图)", type: "text", accept: "image/*,video/*" },
    { key: "aKicker", label: "A 框小标", type: "text" },
    { key: "aTitle", label: "A 框标题", type: "text" },
    { key: "aLines", label: "A 框要点(一行一条)", type: "textarea", rows: 3 },
    { key: "bStyle", label: "B 框排版(二变三、窗口式、人物居中两侧各两框才有 B 框)", type: "select", options: SLOT_STYLE_OPTIONS },
    { key: "bMedia", label: "B 框截图/录屏", type: "text", accept: "image/*,video/*" },
    { key: "bKicker", label: "B 框小标", type: "text" },
    { key: "bTitle", label: "B 框标题", type: "text" },
    { key: "bLines", label: "B 框要点(一行一条)", type: "textarea", rows: 3 },
    { key: "cStyle", label: "C 框排版(人物居中版式才有,在人物右边)", type: "select", options: SLOT_STYLE_OPTIONS },
    { key: "cMedia", label: "C 框截图/录屏", type: "text", accept: "image/*,video/*" },
    { key: "cKicker", label: "C 框小标", type: "text" },
    { key: "cTitle", label: "C 框标题", type: "text" },
    { key: "cLines", label: "C 框要点(一行一条)", type: "textarea", rows: 3 },
    { key: "dStyle", label: "D 框排版(两侧各两框才有,在 C 下面)", type: "select", options: SLOT_STYLE_OPTIONS },
    { key: "dMedia", label: "D 框截图/录屏", type: "text", accept: "image/*,video/*" },
    { key: "dKicker", label: "D 框小标", type: "text" },
    { key: "dTitle", label: "D 框标题", type: "text" },
    { key: "dLines", label: "D 框要点(一行一条)", type: "textarea", rows: 3 },
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "bg",
      label: "底色",
      type: "select",
      options: [
        { label: "跟随主题色(随统一强调色切换)", value: "theme" },
        { label: "米色", value: "cream" },
        { label: "雾白", value: "mist" },
        { label: "暗色", value: "dark" },
      ],
    },
    { key: "bgLightness", label: "主题背景深浅(0 深 / 100 浅)", type: "range", min: 0, max: 100, step: 1 },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    { key: "camSrc", label: "口播视频(烤进导出)", type: "text" },
    { key: "moveMs", label: "版式切换快慢", type: "range", min: 300, max: 1500, step: 50, unit: "ms" },
    { key: "camZoom", label: "人物放大", type: "range", min: 100, max: 200, step: 5, unit: "%" },
    { key: "focusX", label: "人物水平取景", type: "range", min: 0, max: 100, step: 1, unit: "%" },
    { key: "focusY", label: "人物垂直取景(脸的高度)", type: "range", min: 0, max: 100, step: 1, unit: "%" },
    { key: "showRing", label: "显示口播落位框", type: "toggle" },
  ],
  Component: LayoutShot,
};
