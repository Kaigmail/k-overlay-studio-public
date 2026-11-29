import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { groupCaptionChars as groupChars, parseCaptionLines as parseLines, type CaptionLine as CsLine } from "../captionLines";
import { clamp01, lerp, NV_BASE_DEFAULTS, NvRoot, nvControls, outCubic, px, springAt, wobbleAt, useNvTime, type NvBaseParams } from "./libraryKit";

export interface CaptionStreamParams extends NvBaseParams {
  /** 一行一条「起始秒|结束秒|文本」;*词* = 关键词;行首 ! = 金句 */
  lines: string;
  /** 一行一条逐字时间「秒,秒,…」,和 lines 一一对应;空行/缺省 = 按该行时长线性分配 */
  charTimes: string;
  /** 字号(px) */
  size: number;
  /** 底边距(px) */
  y: number;
  /** 底托 */
  plate: boolean;
}

const GAP = 0.15; // 前后句间隔小于它 = 连续,直接切换
const FADE = 0.22; // 有空档时的淡出时长
const ENTER = 0.13; // 遮罩上推时长
const MAX_W = 1300;

const lineFont = (size: number, gold: boolean): CSSProperties => ({ fontSize: px(gold ? size * 1.3 : size) });

/** 隐形测量层:和正式渲染同样的排版,量每句折行后的最宽行和总高 */
function MeasureLines({ lines, size }: { lines: CsLine[]; size: number }) {
  return (
    <div className="nv-cs-measure" aria-hidden>
      {lines.map((l, i) => (
        <div key={i} className={`nv-cs-text ${l.gold ? "is-gold" : ""}`} style={lineFont(size, l.gold)}>
          <span className="nv-cs-in">
            {groupChars(l.chars).map((g, j) => (
              <span key={j} className={g.kw >= 0 ? "nv-cs-kw" : undefined}>
                {g.chars.map((c) => c.ch).join("")}
              </span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

function CaptionStream({ params, playToken }: EffectProps<CaptionStreamParams>) {
  const { t, sp } = useNvTime(params, playToken);
  const size = params.size || 46;
  const lines = useMemo(() => parseLines(params.lines, params.charTimes), [params.lines, params.charTimes]);

  // 量每句的实际行宽/高(连续切换时底托宽度弹簧过渡用);只在内容变/字体就绪时量
  const measRef = useRef<HTMLDivElement>(null);
  const [fontsTick, setFontsTick] = useState(0);
  const [dims, setDims] = useState<{ w: number; h: number }[]>([]);
  useEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => alive && setFontsTick((v) => v + 1));
    return () => {
      alive = false;
    };
  }, []);
  useLayoutEffect(() => {
    const el = measRef.current?.firstElementChild;
    if (!el) return;
    setDims(
      Array.from(el.children).map((node) => {
        const box = node as HTMLElement;
        const inner = box.firstElementChild as HTMLElement | null;
        let w = 0;
        if (inner) for (const r of Array.from(inner.getClientRects())) w = Math.max(w, r.width);
        return { w: Math.ceil(w), h: box.offsetHeight };
      }),
    );
  }, [lines, size, fontsTick]);
  const measure = useMemo(() => <MeasureLines lines={lines} size={size} />, [lines, size]);

  // 当前句 = 最后一句已开始的
  let idx = -1;
  for (let i = 0; i < lines.length; i++) if (lines[i].s <= t) idx = i;
  const L = idx >= 0 ? lines[idx] : null;

  let body = null;
  if (L) {
    const next = lines[idx + 1];
    const prev = idx > 0 ? lines[idx - 1] : undefined;
    const contNext = !!next && next.s - L.e < GAP;
    const contPrev = !!prev && L.s - prev.e < GAP;
    const out = contNext ? 1 : 1 - outCubic(((t - L.e) * sp) / FADE);

    if (out > 0.001) {
      const dt = (t - L.s) * sp;
      const textIn = outCubic(dt / ENTER);
      const padX = Math.round(size * 0.62);
      const padY = Math.round(size * 0.26);
      const est = (l: CsLine) => {
        const fs = size * (l.gold ? 1.3 : 1);
        return { w: Math.min(MAX_W, l.chars.length * fs), h: fs * 1.3 };
      };
      const dCur = dims[idx] ?? est(L);
      const dPrev = contPrev && prev ? dims[idx - 1] ?? est(prev) : dCur;
      const morph = contPrev ? springAt(dt, 30, 15) : 1;
      const plateW = lerp(dPrev.w, dCur.w, morph) + padX * 2;
      const plateH = lerp(dPrev.h, dCur.h, morph) + padY * 2;
      const plateIn = contPrev ? 1 : outCubic(dt / 0.16);

      // 金句:缩放回弹 + 光晕
      const impact = L.gold ? 1 - springAt(dt, 19, 7.5) : 0;
      const groupScale = 1 + 0.16 * impact;
      const halo = L.gold ? Math.exp(-dt * 2.6) : 0;

      body = (
        <div
          className={`nv-cs-line ${L.gold ? "is-gold" : ""}`}
          style={{ opacity: out, transform: `translateY(${px((1 - out) * 10)}) scale(${groupScale.toFixed(4)})` }}
        >
          {params.plate !== false && (
            <i
              className="nv-cs-plate"
              style={{
                width: px(plateW),
                height: px(plateH),
                bottom: px(-padY),
                opacity: plateIn,
                transform: `translateX(-50%) scaleX(${(0.94 + 0.06 * plateIn).toFixed(4)})`,
                borderRadius: px(Math.min(plateH / 2, size * 0.7)),
                boxShadow: L.gold
                  ? `0 0 0 1.5px color-mix(in srgb, var(--hud-acc) ${(30 + 50 * halo).toFixed(0)}%, transparent), 0 0 ${px(30 + 40 * halo)} color-mix(in srgb, var(--hud-acc) ${(55 * halo).toFixed(0)}%, transparent), 0 10px 30px rgba(0,0,0,0.28)`
                  : undefined,
              }}
            />
          )}
          {L.gold && halo > 0.02 && (
            <i
              className="nv-cs-halo"
              style={{
                width: px(dCur.w + 260),
                height: px(dCur.h + 180),
                opacity: halo * 0.85,
                transform: `translateX(-50%) scale(${(0.7 + 0.5 * (1 - halo)).toFixed(3)})`,
              }}
            />
          )}
          <div
            className={`nv-cs-text ${L.gold ? "is-gold" : ""}`}
            style={{ ...lineFont(size, L.gold), clipPath: textIn < 1 ? "inset(-200px -200px 0 -200px)" : undefined }}
          >
            <span className="nv-cs-in" style={{ display: "inline-block", transform: `translateY(${(100 * (1 - textIn)).toFixed(1)}%)` }}>
              {groupChars(L.chars).map((g, j) => {
                const chars = g.chars.map((c) => {
                  const said = clamp01(((t - c.at) * sp) / 0.07);
                  return (
                    <span key={c.i} style={{ opacity: (0.7 + 0.3 * said).toFixed(3) }}>
                      {c.ch}
                    </span>
                  );
                });
                if (g.kw < 0) return <span key={j}>{chars}</span>;
                const ka = L.kwAt[g.kw] ?? L.s;
                const kdt = (t - ka) * sp;
                const kOn = clamp01(kdt / 0.12);
                const pop = t >= ka ? 0.13 * wobbleAt(kdt, 24, 8) : 0;
                const sweep = L.gold ? outCubic(kdt / 0.32) : 0;
                return (
                  <span
                    key={j}
                    className="nv-cs-kw"
                    style={{
                      color: `color-mix(in srgb, var(--hud-acc) ${(kOn * 100).toFixed(0)}%, var(--nv-cs-ink))`,
                      transform: `scale(${(1 + pop).toFixed(4)})`,
                      backgroundSize: L.gold ? `${(sweep * 100).toFixed(1)}% 34%` : undefined,
                    }}
                  >
                    {chars}
                  </span>
                );
              })}
            </span>
          </div>
        </div>
      );
    }
  }

  return (
    <NvRoot params={params} className="nv-cs" style={{ ["--nv-cs-y" as string]: px(params.y ?? 70), ["--nv-cs-max" as string]: px(MAX_W) }}>
      <div ref={measRef}>{measure}</div>
      {body}
    </NvRoot>
  );
}

export const captionStreamDef: EffectDef<CaptionStreamParams> = {
  id: "caption-stream",
  fn: "caption",
  vTier: "still",

  addedAt: "2026-10-22",
  name: "CaptionStream",
  description: "字幕层 · 底部居中大字幕,遮罩上推入场、念到哪个字亮到哪个字,关键词变色弹一下,金句放大冲击带扫底条",
  tags: ["扫过点亮"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    position: "center",
    lines: "0.2|1.6|这是一条*示例字幕*\n1.6|3.0|说到哪个字,哪个字就亮起来\n!3.3|5.1|*关键句*会用更大的字号强调\n5.3|6.8|句子之间有空档时会淡出",
    charTimes: "",
    size: 46,
    y: 70,
    plate: true,
  },
  controls: nvControls(
    [
      {
        key: "lines",
        label: "字幕(一行一条 起始秒|结束秒|文本)",
        type: "textarea",
        rows: 8,
        help: "12.3|14.8|这是一句字幕\n  秒数相对卡片开始(卡从 0 拉到片尾 = 视频绝对秒)\n*词*      关键词:念到时变强调色并弹一下\n!12.3|…   行首加 ! = 金句:更大字号、冲击入场、关键词扫底条\n前后句无空档 = 直接切换;有空档 = 淡出\n超过约 1300px 宽自动折成两行",
      },
      {
        key: "charTimes",
        label: "逐字时间(可选,一行对应一条字幕)",
        type: "textarea",
        rows: 4,
        help: "一行 = 上面同一行字幕每个字被念到的秒:12.3,12.5,12.6…\n字数要和去掉 * 后的文本一致;不一致/空行 = 按该行时长平均分配",
      },
      { key: "size", label: "字号", type: "range", min: 30, max: 72, step: 1, unit: "px" },
      { key: "y", label: "底边距", type: "range", min: 20, max: 400, step: 2, unit: "px" },
      { key: "plate", label: "深色底托", type: "toggle" },
    ],
    ["center"],
  ),
  Component: CaptionStream,
};
