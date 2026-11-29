import type { ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { clipEm, colorControl, eBack, eInOut, eIn, emW, eOut, f2, flowRows, frameControls, KIT_CONTROLS, KIT_DEFAULTS, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, useScrapClock } from "./kit";

export interface ScrapChapterStripParams extends Record<string, unknown> {
  title: string;
  label: string;
  /** 版式:从左边抽 / 从右边抽 / 从上边垂下来 */
  layout: "left" | "right" | "hang";
  color: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

const FOLD = 172;
const REST = 4;

/** 章节纸条:一叠折成风琴的纸条从画面边上抽出,一折一折甩开,章节名就写在折痕之间。人不离开画面 */
function ScrapChapterStrip({ params, playToken }: EffectProps<ScrapChapterStripParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const hang = params.layout === "hang";
  const rev = params.layout === "right";
  const ts = (Number(params.titleSize) || 100) / 100;
  const is = (Number(params.itemSize) || 100) / 100;
  const color = params.color || kit.accent;

  const thick = hang ? 186 : v ? 214 : 190;
  const maxL = hang ? (v ? 1240 : 1040) : v ? 1090 : 1500;
  const label = clipEm((params.label ?? "").trim(), hang ? 8 : 12);
  const labelFs = Math.max(26, Math.round((hang ? 36 : 40) * is));
  const stub = label ? emW(label) * labelFs * 1.06 + 56 : 0;
  const lead = 96, tail = 84;
  const { fs, blocks } = flowRows([params.title ?? ""], maxL - stub - lead - tail, thick - 40, 112 * ts, 40, 1.14);
  const rows = blocks[0];
  const textL = rows.reduce((a, r) => Math.max(a, emW(r) * fs * 1.06), 0);
  const L = Math.max(520, lead + stub + textL + tail);
  const n = Math.max(3, Math.min(6, Math.ceil(L / 290)));
  const pw = L / n;

  // 每折甩开的时刻;退场从最远那折往回收
  const hinge = (i: number) => {
    const at = 0.16 + (i - 1) * 0.1;
    const openK = eBack(prog(t, at, at + 0.26));
    const close = Number.isFinite(D) ? eInOut(prog(t, D - 0.5 + (n - 1 - i) * 0.05, D - 0.2 + (n - 1 - i) * 0.05)) : 0;
    return openK * (1 - close);
  };
  const lastAt = 0.16 + (n - 2) * 0.1 + 0.26;
  const pack = (1 - eOut(prog(t, 0, 0.2))) + (Number.isFinite(D) ? eIn(prog(t, D - 0.14, D)) : 0);
  const openFrac = Array.from({ length: n - 1 }, (_, i) => Math.max(0, Math.min(1, hinge(i + 1)))).reduce((a, b) => a + b, 1) / n;

  const X = hang ? stage.w - thick - (v ? 20 : 72) : rev ? stage.w + 30 - L : -30;
  const Y = hang ? -30 : v ? 1196 : 806;
  const rot = kit.rot(hang ? 0.6 : -0.7, 1, 1.2);

  const content = (
    <div className="skb-cs-content" data-hang={hang ? "1" : undefined} style={hang ? { width: thick, height: L, paddingTop: lead, paddingBottom: tail } : { width: L, height: thick, paddingLeft: rev ? tail : lead, paddingRight: rev ? lead : tail }}>
      {label && <div className="skb-cs-stub" style={{ backgroundColor: color, color: kit.on(color), fontSize: labelFs, ...(hang ? { marginBottom: 26 } : { marginRight: 26 }) }}>{label}</div>}
      <div className="skb-cs-title" style={{ fontSize: fs }}>
        {rows.map((r, i) => <div key={i}>{r}</div>)}
      </div>
    </div>
  );

  const edge = (() => {
    const s = 7;
    if (hang) return [[0, 0], [thick, 0], ...kit.torn(thick, pw, 0, pw, s, 7, 11)] as [number, number][];
    return rev
      ? ([...kit.torn(0, thick, 0, 0, s, 7, 11), [pw, 0], [pw, thick]] as [number, number][])
      : ([[0, 0], ...kit.torn(pw, 0, pw, thick, s, 7, 11), [0, thick]] as [number, number][]);
  })();

  const panel = (i: number, angleSum: number): ReactNode => {
    const k = i === 0 ? 1 : hinge(i);
    const sign = i % 2 ? 1 : -1;
    const a = i === 0 ? 0 : sign * ((1 - k) * FOLD + REST);
    const net = angleSum + a;
    const shade = 0.34 * Math.abs(Math.sin((net * Math.PI) / 180)) + (i % 2 ? 0.05 : 0);
    const size = hang ? { width: thick, height: pw } : { width: pw, height: thick };
    const place = i === 0 ? {} : hang ? { top: pw } : rev ? { left: -pw } : { left: pw };
    const origin = hang ? "50% 0" : rev ? "100% 50%" : "0 50%";
    const axis = hang ? `rotateX(${f2(-a)}deg)` : `rotateY(${f2(rev ? -a : a)}deg)`;
    const offset = hang ? { top: -i * pw } : rev ? { left: -(L - (i + 1) * pw) } : { left: -i * pw };
    return (
      <div className="skb-cs-panel" style={{ ...size, ...place, transformOrigin: origin, transform: axis, opacity: i && k <= 0 ? 0 : 1 }}>
        <div className="skb-cs-back" style={{ transform: hang ? "rotateX(180deg)" : "rotateY(180deg)" }} />
        <div className="skb-cs-face" data-hang={hang ? "1" : undefined} style={{ clipPath: i === n - 1 ? polyCss(edge) : undefined }}>
          <div style={{ position: "absolute", ...offset }}>{content}</div>
          <i className="skb-cs-shade" style={{ opacity: f2(shade) }} />
          <i className="skb-cs-crease" data-hang={hang ? "1" : undefined} data-odd={i % 2 ? "1" : undefined} />
        </div>
        {i < n - 1 && panel(i + 1, net)}
      </div>
    );
  };

  const slide = hang ? `translateY(${f2(-pack * pw * 1.05)}px)` : `translateX(${f2((rev ? 1 : -1) * pack * pw * 1.05)}px)`;
  const root = hang ? { left: 0, top: 0 } : rev ? { left: L - pw, top: 0 } : { left: 0, top: 0 };
  const shadow = hang
    ? { left: 12, top: 0, width: thick, height: L * openFrac }
    : rev ? { right: 0, top: 14, width: L * openFrac, height: thick } : { left: 0, top: 14, width: L * openFrac, height: thick };

  return (
    <ScrapStage kit={kit} lands={f2(lastAt)} className="skb-cs">
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={hang ? thick : L} h={hang ? L : thick}>
        <div style={{ position: "absolute", inset: 0, transform: `rotate(${f2(rot)}deg)`, transformOrigin: hang ? "50% 0" : rev ? "100% 50%" : "0 50%" }}>
          {pack < 1 && <div className="skb-cs-shadow" style={shadow} />}
          <div style={{ position: "absolute", inset: 0, perspective: 2200, perspectiveOrigin: hang ? "50% 30%" : rev ? "70% 50%" : "30% 50%" }}>
            <div style={{ position: "absolute", ...root, transformStyle: "preserve-3d", transform: slide }}>{panel(0, 0)}</div>
          </div>
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapChapterStripDef: EffectDef<ScrapChapterStripParams> = {
  id: "scrap-chapterstrip",
  hideControls: ["__smallTextSize_label"],
  addedAt: "2026-11-01",
  name: "ScrapChapterStrip",
  description: "章节纸条 · 一叠风琴折的纸条从画面边上抽出,一折一折甩开,章节名写在折痕之间,人不离开画面",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "chapter",
  demo: { label: "第二部分" },
  defaults: { ...KIT_DEFAULTS, title: "下一个问题", label: "", layout: "left", color: "", titleSize: 100, itemSize: 100 },
  controls: [
    { key: "title", label: "章节名", type: "text" },
    { key: "label", label: "小标签(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "从左边抽", value: "left" }, { label: "从右边抽", value: "right" }, { label: "从上边垂下", value: "hang" }] },
    colorControl("color", "小标签颜色(空 = 强调色)"),
    { key: "titleSize", label: "章节名大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "小标签大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapChapterStrip,
};
