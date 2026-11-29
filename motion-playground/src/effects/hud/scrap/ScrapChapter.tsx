import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { eIn, eInOut, eOut, f2, fitBox, HAND_CONTROL, HandText, PaperBg, prog, ScrapStage, Stroke, tokens, useScrapClock, type ScrapHand, colorControl, KIT_CONTROLS, KIT_DEFAULTS, resolveKit, frameControls, KitBox } from "./kit";
import { CAM_CONTROLS, CAM_DEFAULTS, camPip, ScrapCam, type CamSafe } from "./cam";

export interface ScrapChapterParams extends Record<string, unknown> {
  hand: ScrapHand;
  /** 版式:正中 / 左下大字 / 字写在一条胶带上 */
  layout: "center" | "left" | "banner";
  label: string;
  title: string;
  /** 章节名大小(%) */
  titleSize: number;
  /** 线圈颜色 */
  ink: string;
  /** 荧光笔颜色 */
  leak: string;
  __start?: number;
  __end?: number;
}

/** 单卡预览没有卡长时,按这个长度演完 */
const FALLBACK = 2.4;
const beats = (D: number) => {
  const L = Number.isFinite(D) ? Math.max(1.2, D) : FALLBACK;
  return { L, closeEnd: Math.min(0.5, L * 0.24), leaveAt: L - Math.min(0.5, L * 0.24) };
};
/** 小头像:页翻下来时收进框,翻走之前放回去 */
const camT = (D: number) => {
  const { closeEnd, leaveAt } = beats(D);
  return { in0: closeEnd * 0.4, in1: closeEnd + 0.1, out0: leaveAt - 0.3, out1: leaveAt + 0.02 };
};
const SAFE: CamSafe = (p, ratio) => {
  const left = p.layout === "left";
  if (ratio === "v") return left ? { x: 620, y: 330, w: 420, h: 480 } : { x: 620, y: 1240, w: 420, h: 360 };
  return left ? { x: 1420, y: 290, w: 460, h: 480 } : { x: 1460, y: 720, w: 420, h: 340 };
};

/** 线圈本翻页:画面顶上落下一排线圈,一页纸从镜头前翻下来盖住人,写章节名、荧光笔扫过,再翻上去 */
function ScrapChapter({ params, playToken }: EffectProps<ScrapChapterParams>) {
  const stage = useStageSize();
  const kit = resolveKit(params);
  const layout = params.layout || "center";
  const { t, D } = useScrapClock(params, playToken);
  const { L, closeEnd, leaveAt } = beats(D);
  const v = stage.h > stage.w;
  const { w } = stage;
  const down = eOut(prog(t, 0, closeEnd));
  const up = eInOut(prog(t, leaveAt, L));
  const angle = 104 * (1 - down) + 104 * up;
  const shade = Math.sin((Math.min(90, angle) * Math.PI) / 180);
  const coil = eOut(prog(t, 0, closeEnd * 0.6)) * (1 - eIn(prog(t, L - 0.14, L)));
  const size = (Number(params.titleSize) || 100) / 100;
  const box = layout === "left" ? (v ? { w: 900, h: 700 } : { w: 1500, h: 620 }) : v ? { w: 900, h: 900 } : { w: 1560, h: 600 };
  const fs = fitBox(params.title ?? "", box.w, box.h, (v ? 176 : 210) * size, 52, 1.34);
  const toks = tokens(params.title ?? "");
  const step = Math.min(0.05, (leaveAt - closeEnd - 0.5) / Math.max(1, toks.length));
  const titleAt = closeEnd - 0.06;
  const wrote = titleAt + toks.length * Math.max(0.01, step);
  const marker = eInOut(prog(t, wrote, Math.min(leaveAt - 0.04, wrote + 0.3)));
  const tab = eOut(prog(t, closeEnd - 0.1, closeEnd + 0.16));
  const rings = Math.round(w / (v ? 74 : 86));
  const pen = params.leak || kit.marker(kit.paper, kit.ink);
  return (
    <ScrapStage kit={kit} className="skb-chapter" lands={f2(closeEnd)} data={{ "data-layout": layout }}>
      {angle < 100 && (
        <div className="skb-chapter-leaf" style={{ transform: `perspective(3400px) rotateX(${f2(angle)}deg)` }}>
          <PaperBg />
          <i className="skb-chapter-margin" />
          <KitBox params={params}>
            {params.label && (
              <div className="skb-chapter-tab" style={{ background: kit.accent, color: kit.onAccent, transform: `translateX(${f2((1 - tab) * 120)}%)` }}>{params.label}</div>
            )}
            <div className="skb-chapter-text">
              <div className="skb-chapter-title" style={{ fontSize: fs, maxWidth: box.w, ["--skb-pen" as string]: pen, ["--skb-mk" as string]: `${f2(marker * 100)}%` }}>
                <span className="skb-chapter-mk"><HandText text={params.title} t={t} at={titleAt} step={Math.max(0.01, step)} /></span>
              </div>
              {layout !== "banner" && (
                <svg className="skb-chapter-doodle" viewBox="0 0 60 60" aria-hidden>
                  <Stroke k={eOut(prog(t, wrote, Math.min(leaveAt, wrote + 0.34)))} d="M30 5l8 16 18 2-13 13 3 18-16-9-16 9 3-18L4 23l18-2z" />
                </svg>
              )}
            </div>
          </KitBox>
          <div className="skb-chapter-shade" style={{ opacity: f2(shade * 0.55) }} />
        </div>
      )}
      <div className="skb-chapter-coil" style={{ transform: `translateY(${f2((coil - 1) * 130)}%)`, color: params.ink || kit.ink }}>
        {Array.from({ length: rings }, (_, i) => <i key={i} style={{ left: ((i + 0.5) * w) / rings - 14 }} />)}
      </div>
      <ScrapCam params={params} t={t} D={D} T={camT(D)} safe={SAFE} />
    </ScrapStage>
  );
}

export const scrapChapterDef: EffectDef<ScrapChapterParams> = {
  id: "scrap-chapter",
  addedAt: "2026-11-01",
  name: "ScrapChapter",
  description: "线圈本翻页 · 顶上落一排线圈,一页纸翻下来盖住人,写章节名,荧光笔扫过,再翻上去。卡长 2 秒左右最合适",
  tags: ["翻转轮换"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  fn: "chapter",
  ...camPip(SAFE, camT),
  demo: { label: "CHAPTER 2" },
  defaults: { ...KIT_DEFAULTS, ...CAM_DEFAULTS, camStyle: "sticker", hand: "", layout: "center", label: "", title: "接下来讲方法", titleSize: 100, ink: "", leak: "" },
  controls: [
    { key: "label", label: "侧边小标签", type: "text" },
    { key: "title", label: "章节名", type: "text" },
    { key: "titleSize", label: "章节名大小", type: "range", min: 50, max: 160, step: 1, unit: "%" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "正中", value: "center" }, { label: "左下大字", value: "left" }, { label: "胶带条", value: "banner" }] },
    colorControl("ink", "线圈颜色(空 = 跟随)"),
    colorControl("leak", "荧光笔颜色(空 = 跟随)"),
    HAND_CONTROL,
    ...CAM_CONTROLS,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapChapter,
};
