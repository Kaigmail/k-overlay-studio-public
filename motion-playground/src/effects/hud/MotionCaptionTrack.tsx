import {localTextColor} from '../../overlay/localTextColor';
import { useContext, useMemo } from "react";
import { FxSpeedContext } from "../useAnimation";
import { RefinedCaption } from "../../captions/refined/RefinedCaption";
import { REFINED } from "../../captions/refined";
import { CAPTION_SOUNDS, parseCaptionCues, type CaptionCue, type CaptionStyle } from "../../captions/timing.mjs";
import { useCaptionSound } from "../../captions/useCaptionSound";
import type { SrtLineStyle } from "../../overlay/srt";
import type { Control, EffectProps } from "../types";
import { useTimelineTime } from "./useTimelineTime";
import {
  ACCENT_VAR,
  ACCENT_OPTIONS,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  THEME_OPTIONS,
  offsetVars,
} from "./accent";

export interface CaptionTrackParams {
  theme: "dark" | "light";
  /**
   * 字幕表,一行一条:起始秒|结束秒|中文(*关键词*变色)|英文小字(可空)
   * 例:12.4|15.2|把*工作流*完整跑一遍|Run the full workflow
   */
  lines: string;
  /** SRT 运行时字幕层的逐句样式，与 lines 按下标对齐。 */
  lineStyles?: SrtLineStyle[];
  /** 是否显示字幕底板 */
  surface?: boolean;
  /** 底板颜色(缺省 = 深海军蓝 #080f26) */
  plateColor?: string;
  /** 底板不透明度 0-1(缺省 0.91) */
  plateOpacity?: number;
  /** 字幕字体(src/assets/fonts/ 里的家族名,空 = 跟全局) */
  font?: string;
  /** 描边开关 */
  strokeOn?: boolean;
  /** 描边宽度(px) */
  strokeW?: number;
  /** 描边颜色 */
  strokeColor?: string;
  accent: string;
  /** 显示英文小字行 */
  showEn: boolean;
  offsetX?: number;
  offsetY?: number;
  captionStyle?: "plain" | CaptionStyle;
  captionSound?: string;
  captionVolume?: number;
  captionSize?: number;
  captionBottom?: number;
  captionY?: number;
  __captionOrigin?: number;
  __cue?: CaptionCue;
  __srtCues?: CaptionCue[];
  __excludeIntervals?: number[][];
  __globalTextColor?: string;
  __globalTextColorRev?: number;
  captionKeyword?: string;
  keywordMode?: string;
  keywordIndex?: number;
  captionLineHeight?: number;
  captionAlign?: "left" | "center" | "right";
  captionColor?: string;
  captionSpeed?: number;
  captionEmphasis?: number;
  captionDetailA?: number;
  captionDetailB?: number;
  captionDirection?: string;
  karaokeSegments?: string;
  karaokeTimes?: string;
  __t?: number;
  __start?: number;
  __end?: number;
  __playing?: boolean;
  __previewAudio?: boolean;
  __minimalMode?: boolean;
}

/** 一句字幕的起止(时间轴绝对秒),划线/放大按它估算词被说到的时刻 */
type Cue = { start: number; end: number };

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);

/**
 * 中文行内标记:*词* 强调色点亮 / _词_ 划线 / ^词^ 放大。
 * 划线和放大按"这个词在句中的位置"估算它被说到的时刻再动(语速按匀速算),
 * 动画全部由时间轴时间算出来,不用 CSS 动画 —— 导出的并行渲染只认按时间算的画面。
 */
function renderZh(text: string, cue: Cue, t: number) {
  const segs = text.split(/(\*[^*]+\*|_[^_]+_|\^[^^]+\^)/).filter(Boolean);
  const total = segs.reduce((n, s) => n + (/^([*_^]).+\1$/.test(s) ? s.length - 2 : s.length), 0) || 1;
  let offset = 0;
  return segs.map((seg, i) => {
    const mark = /^([*_^]).+\1$/.test(seg) ? seg[0] : "";
    const word = mark ? seg.slice(1, -1) : seg;
    const at = cue.start + (offset / total) * (cue.end - cue.start);
    offset += word.length;
    if (mark === "*") return <i className="ctrack-kw" key={i}>{word}</i>;
    if (mark === "_") {
      const p = easeOut(clamp01((t - at) / 0.35));
      return <span className="ctrack-ul" key={i} style={{ backgroundSize: `${p * 100}% 0.12em` }}>{word}</span>;
    }
    if (mark === "^") {
      // 冲到 1.35 倍再回落停在 1.2 倍;左右留出放大后多占的宽度,不压到旁边的字
      const p = clamp01((t - at) / 0.4);
      const s = p < 0.55 ? 1 + 0.35 * easeOut(p / 0.55) : 1.35 - 0.15 * easeOut((p - 0.55) / 0.45);
      return (
        <span className={p > 0 ? "ctrack-zoom is-on" : "ctrack-zoom"} key={i} style={{ transform: `scale(${s})`, marginInline: `${((s - 1) / 2) * word.length * 1.04}em` }}>
          {word}
        </span>
      );
    }
    return <span key={i}>{seg}</span>;
  });
}

/**
 * 常驻双语字幕层:中文主行 + 英文小字,关键词强调色点亮。
 * 画面从头到尾"被设计过"的另一半来源。
 * 用法:一张卡从 0 拉到视频结尾;导入 SRT 会自动生成这张卡,
 * 英文和关键词由生成器(或你手动)补进字幕表。
 */

/** 环形阴影描边:16+8 方向把字往外描一圈,拐角圆润(text-stroke 是尖角会炸毛);
    末尾拼上原有的柔和黑晕,黑白底都稳 */
function capShadow(w: number, color: string, haloK: number): string {
  const halo = `0 1px 2px rgba(0,0,0,${0.9 * haloK}), 0 0 14px rgba(0,0,0,${0.55 * haloK}), 0 6px 28px rgba(0,0,0,${0.45 * haloK})`;
  if (!w || w <= 0) return halo;
  const ring: string[] = [];
  // 外环方向数随宽度自适应(相邻拷贝间距 < 0.5px),再补两层内环填实,
  // 描出来是一圈匀净的圆角轮廓,不会有尖刺也不会有扇贝状缺口
  const n = Math.max(24, Math.ceil(w * 12));
  for (const [r, k] of [[1, n], [0.62, Math.round(n * 0.6)], [0.3, Math.round(n * 0.35)]] as [number, number][]) {
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      ring.push(`${(Math.cos(a) * w * r).toFixed(2)}px ${(Math.sin(a) * w * r).toFixed(2)}px 0 ${color}`);
    }
  }
  return ring.join(", ") + ", " + halo;
}

export function CaptionTrack({ params, playToken }: EffectProps<CaptionTrackParams>) {
  const inheritedSpeed = useContext(FxSpeedContext);
  const { lines, accent, showEn } = params;
  const t = useTimelineTime(params, playToken) + (params.__captionOrigin ?? 0);
  const cues = useMemo(() => params.__srtCues ?? (params.__cue ? [params.__cue] : parseCaptionCues(lines)), [lines, params.__cue, params.__srtCues]);
  useCaptionSound(params as unknown as Record<string, unknown>, t);
  const idx = cues.findIndex((c) => t >= c.start && t < c.end);
  const cue = idx >= 0 ? cues[idx] : null;
  if (!cue || params.__excludeIntervals?.some(([a,b])=>t>=a && t<b)) return null;
  // 逐句样式只覆盖当前 cue，没写的字段继承整张字幕卡的默认值。
  const effective = { ...params, ...(params.lineStyles?.[idx] ?? {}) };
  const style = effective.captionStyle || "plain";
  const color = effective.captionColor || "#f9ed72";
  const textColor = effective.textColor || "#ffffff";
  const refined = style !== "plain" ? REFINED[style] : undefined;
  const localColor = localTextColor(effective as unknown as Record<string,unknown>, {textColor:"#ffffff"}, params.__globalTextColor, params.__globalTextColorRev);

  return (
    <div
      className="hud ctrack"
      data-caption-style={style}
      data-refined={refined ? style : undefined}
      data-stroke={effective.strokeOn ? "on" : "off"}
      data-surface={effective.surface === false ? "0" : "1"}
      data-minimal={params.__minimalMode ? "1" : undefined}
      style={{
        ["--caption-size" as string]: `${effective.captionSize ?? 44}px`,
        ["--caption-bottom" as string]: effective.captionBottom != null ? `${effective.captionBottom}px` : `${100-(effective.captionY ?? 78)}%`,
        ["--caption-color" as string]: color,
        ["--caption-text-color" as string]: textColor,
        ...(effective.font ? { ["--caption-font" as string]: `"${effective.font}", serif` } : {}),
        ...(effective.font ? { fontFamily: `"${effective.font}", "IBM Plex Sans SC", sans-serif` } : {}),
        ["--cap-plate" as string]: `color-mix(in srgb, ${effective.plateColor || "#080f26"} ${(effective.plateOpacity ?? 0.91) * 100}%, transparent)`,
        ["--cap-stroke-w" as string]: `${effective.strokeOn ? (effective.strokeW ?? 3) : 0}px`,
        ["--cap-stroke-color" as string]: effective.strokeColor || "#000000",
        ["--cap-shadow" as string]: capShadow(effective.strokeOn ? (effective.strokeW ?? 3) : 0, effective.strokeColor || "#000000", 1),
        ["--cap-shadow-en" as string]: capShadow(effective.strokeOn ? (effective.strokeW ?? 3) * 0.6 : 0, effective.strokeColor || "#000000", 0.7), ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(effective) }}
    >
      {/* key 换行触发重新进场的淡入 */}
      <div data-fx-role="group" className="ctrack-cue" key={idx}>
        <div className="ctrack-zh" style={{ color: localColor || "var(--hud-ink-doc, var(--caption-text-color))", whiteSpace: "pre-wrap", lineHeight: effective.captionLineHeight ?? 1.35, textAlign: effective.captionAlign ?? "center" }}>{refined ? <RefinedCaption def={refined} text={cue.zh} keyword={effective.captionKeyword} keywordMode={effective.keywordMode} keywordIndex={effective.keywordIndex} age={t-cue.start} duration={cue.end-cue.start} speed={(effective.captionSpeed ?? 1) * inheritedSpeed} color={color} emphasis={effective.captionEmphasis ?? 1} size={effective.captionSize ?? 44} lineHeight={effective.captionLineHeight ?? 1.35} align={effective.captionAlign ?? "center"} detailA={effective.captionDetailA ?? 1} detailB={effective.captionDetailB ?? 1} direction={effective.captionDirection ?? "left"} strokeOn={Boolean(effective.strokeOn)} strokeW={effective.strokeW ?? 3} strokeColor={effective.strokeColor || "#000000"} karaokeSegments={effective.karaokeSegments} karaokeTimes={effective.karaokeTimes} /> : renderZh(cue.zh, cue, t)}</div>
        {showEn && cue.en && <div className="ctrack-en">{cue.en}</div>}
      </div>
    </div>
  );
}

export const motionCaptionDefaults: CaptionTrackParams = {
    captionStyle: "plain",
    captionSound: "none",
    captionVolume: 0.45,
    captionSize: 44,
    captionY: 78,
    captionColor: "#f9ed72",
    captionSpeed: 1,
    captionEmphasis: 1,
    theme: "dark",
    font: "",
    strokeOn: false,
    strokeW: 3,
    strokeColor: "#000000",
    surface: true,
    plateColor: "#080f26",
    plateOpacity: 0.91,
    lines:
      "0|4|这里是*双语字幕层*的中文主行|This is the bilingual caption layer\n" +
      "4|8|加星号的词会被*强调色*点亮|Starred words light up in accent\n" +
      "8|12|它跟着时间轴自动换行|It follows the timeline",
    accent: "blue",
    showEn: true,
    ...OFFSET_DEFAULTS,
};

export const motionCaptionControls: Control[] = [
    { key: "captionSize", label: "动效字幕字号", type: "range", min: 12, max: 200, step: 1, unit: "px" },
    { key: "captionY", label: "字幕底边（距顶部）", type: "range", min: 20, max: 95, step: 1, unit: "%" },
    { key: "captionColor", label: "关键词颜色", type: "color" },
    { key: "captionSpeed", label: "字幕入场速度", type: "range", min: 0.5, max: 2, step: 0.1 },
    { key: "captionEmphasis", label: "重点词放大", type: "range", min: 1, max: 1.5, step: 0.05 },
    { key: "captionSound", label: "每句字幕音效", type: "select", options: [
      {label:"自动搭配",value:"auto"}, {label:"静音",value:"none"},
      {label:"短促按钮",value:"caption-pop"}, {label:"轻敲打字",value:"caption-type"}, {label:"滑入转场",value:"caption-swish"}, ...CAPTION_SOUNDS.filter(s=>!s.value.startsWith("caption-")).map(s=>({label:s.label,value:s.value}))
    ] },
    { key: "captionVolume", label: "字幕音效音量", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "lines",
      label: "字幕表(起始|结束|中文|英文,一行一条;行尾 |待更新 = 中文改过、英文待重翻)",
      type: "textarea",
      rows: 8,
    },
    { key: "font", label: "字幕字体(assets/fonts 家族名,空=跟全局)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    { key: "showEn", label: "英文小字行", type: "toggle" },
    { key: "surface", label: "显示底板", type: "toggle" },
    { key: "plateColor", label: "底板颜色", type: "color" },
    { key: "plateOpacity", label: "底板不透明度", type: "range", min: 0, max: 1, step: 0.05 },
    { key: "strokeOn", label: "描边(开/关)", type: "toggle" },
    { key: "strokeW", label: "描边宽度", type: "range", min: 1, max: 8, step: 0.5, unit: "px" },
    { key: "strokeColor", label: "描边颜色(取色器带吸管)", type: "color" },
    ...OFFSET_CONTROLS,
];
