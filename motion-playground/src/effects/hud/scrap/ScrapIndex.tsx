import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { KIT_BASE } from "./recipes";
import { eBack, eInOut, emW, eOut, f2, fitClock, fitBox, frameControls, frameDefaults, frameGeom, Grip, HAND_CONTROL, HandText, listRows, mediaControl, PAPER_CONTROL, prog, ScrapStage, Stroke, tokens, useScrapClock, type ScrapHand, type ScrapPaper, KIT_CONTROLS, KIT_DEFAULTS, resolveKit, KitBox, PaperBg } from "./kit";
import { CAM_CONTROLS, CAM_DEFAULTS, CamRoom, camPip, ScrapCam, type CamSafe } from "./cam";

export interface ScrapIndexParams extends Record<string, unknown> {
  paper: ScrapPaper;
  hand: ScrapHand;
  /** 版式:色带叠满 / 单页手写目录 / 竖条并排 */
  layout: "stack" | "list" | "columns";
  label: string;
  title: string;
  note: string;
  /** 目录项:标题,页码或时间,展开时的一句话。各项用 | 分开 */
  items: string;
  /** 抽出第几章,0 = 不抽 */
  current: number;
  /** 抽出时的手写小字 */
  here: string;
  startAt: number;
  gap: number;
  /** 第几秒抽出,0 = 全部叠完自动 */
  markAt: number;
  titleSize: number;
  itemSize: number;
  img: string;
  __start?: number;
  __end?: number;
}

/** 分页纸的颜色和压在上面的字色 */
const SHEETS = [["#a92f22", "#fbf1dd"], ["#d9913a", "#2b1d10"], ["#ecd27c", "#2b261e"], ["#4d7f6e", "#fbf1dd"], ["#26455a", "#fbf1dd"], ["#6b4a68", "#fbf1dd"]];

const SAFE: CamSafe = (_p, ratio) => (ratio === "v"
  ? { x: 700, y: 120, w: 350, h: 310 }
  : { x: 1510, y: 300, w: 380, h: 500, room: { dx: 0, dy: 120, k: 0.78 } });

/** 目录页:分页纸一层层从下面叠上来铺满整屏,念到哪章,那一层就被抽出来撑开 */
function ScrapIndex({ params, playToken }: EffectProps<ScrapIndexParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const layout = params.layout || "stack";
  const list = layout === "list";
  const col = layout === "columns";
  // 配方换了强调色,分页纸跟着换一组;默认这组是卡自己的
  const sheets = kit.accent === KIT_BASE.accent ? SHEETS : [kit.accent, kit.accent2, kit.accent3, kit.accent4, kit.cover, kit.desk].map((c) => [c, kit.on(c)]);
  const clock = useScrapClock(params, playToken);
  const rows = listRows(params.items, 6, 3);
  const n = Math.max(1, rows.length);
  const start = Number(params.startAt) || 0;
  const gap = Math.max(0.12, Number(params.gap) || 0.42);
  const cur = Math.round(Number(params.current) || 0) - 1;
  const hasCur = cur >= 0 && cur < rows.length;
  const lastAt = start + gap * (n - 1);
  const markAt = Number(params.markAt) > 0 ? Number(params.markAt) : lastAt + 0.85;
  const t = fitClock(clock.t, clock.D, hasCur ? markAt + 1 : lastAt + 0.6);
  const sheet = eOut(prog(clock.t, 0, 0.4));
  const out = clock.exit(0.32);
  const size = (Number(params.itemSize) || 100) / 100;

  // 竖版底部留给平台界面:最后一层往下多铺,字不进那片区域
  const headH = v ? 480 : 296;
  const safeBottom = v ? 300 : 0;
  const total = stage.h - headH - safeBottom;
  const even = total / n;
  const small = Math.min(even, v ? 170 : 112);
  const large = hasCur ? total - small * (n - 1) : even;
  const open = hasCur ? eInOut(prog(t, markAt, markAt + 0.52)) : 0;
  const hOf = (i: number) => (i === cur ? even + (large - even) * open : even + (small - even) * open);
  let cursor = headH;
  const tops = rows.map((_, i) => {
    const y = cursor;
    cursor += hOf(i);
    return y;
  });
  const gut = v ? 70 : 110;
  const tabW = v ? 150 : 170;
  // 书签排在字的右边,叠上来时不压上一层的字
  const tabFrom = v ? 640 : 1010;
  const tabStep = n > 1 ? Math.min(tabW * 0.8, (stage.w - tabFrom - tabW - 30) / (n - 1)) : 0;
  const titleTokens = tokens(params.title);
  const camV = v && params.camOn === true;
  const titleFs = fitBox(params.title ?? "", v ? (camV ? 590 : 900) : params.note ? 1040 : 1660, v ? 150 : 170, (v ? 112 : 110) * ((Number(params.titleSize) || 100) / 100), 48, 1.12);
  const noteFs = fitBox(params.note ?? "", v ? (camV ? 590 : 900) : 620, v ? 110 : 130, 38, 28);
  void titleTokens;
  const g = frameGeom(params, "side", v ? 420 : 560);
  const lands = [...rows.map((_, i) => f2(start + gap * i + 0.34)), ...(hasCur ? [f2(markAt + 0.52)] : [])].join(",");

  return (
    <ScrapStage kit={kit} lands={lands} className="skb-idx">
      <div className="skb-sheet" style={{ transform: `translateY(${f2((1 - sheet) * 104 - out * 104)}%)` }}>
        <PaperBg />
        <KitBox params={params}><CamRoom params={params} safe={SAFE}>
        <div className="skb-idx-top" style={{ left: gut, top: v ? 170 : 56, right: gut }}>
          {params.label && <div className="skb-idx-label" style={{ opacity: f2(eOut(prog(t, 0.2, 0.5))) }}>{params.label}</div>}
          <div className="skb-idx-title" style={{ fontSize: titleFs }}><HandText text={params.title} t={t} at={0.28} step={0.05} /></div>
        </div>
        {params.note && (
          <div className="skb-idx-note" style={v ? { left: gut, width: camV ? 590 : 900, top: 338, textAlign: "left", fontSize: noteFs } : { right: gut, top: 56, width: 620, fontSize: noteFs }}>
            <HandText text={params.note} t={t} at={0.6} step={0.03} />
          </div>
        )}

        {rows.map(([name, page, desc], i) => {
          const at = start + gap * i;
          const [bg, fg] = list ? ["transparent", kit.ink] : sheets[i % sheets.length];
          if (col) {
            // 竖条并排:每条从下面升上来,念到的那条撑宽
            const cw = stage.w / n;
            const big = hasCur ? Math.min(stage.w * 0.42, stage.w - 90 * (n - 1)) : cw;
            const thin = hasCur ? (stage.w - big) / Math.max(1, n - 1) : cw;
            const wOf = (j: number) => (j === cur ? cw + (big - cw) * open : cw + (thin - cw) * open);
            let x = 0;
            for (let j = 0; j < i; j++) x += wOf(j);
            const riseC = eOut(prog(t, at, at + 0.4));
            const yc = headH + (1 - riseC) * (stage.h - headH + 70);
            const w = wOf(i);
            const colH = stage.h - headH - safeBottom - 170;
            const showImg = i === cur && !!params.img;
            // 一列放得下就一列读完,实在放不下才折列
            const oneCol = Math.min(Math.min(w * 0.5, 96) * size, colH / Math.max(1, emW(name) * 1.22));
            const vfs = oneCol >= 40 ? oneCol : fitBox(name, colH, Math.max(50, w - (showImg ? w * 0.6 : 30)), Math.min(w * 0.5, 96) * size, 34, 1.12);
            const nameW = Math.ceil((emW(name) * vfs * 1.22) / colH) * vfs * 1.12;
            // 书脊长短不一,像一排立着的书;念到的那本被抽高一点
            const uneven = ((i * 37 + 11) % 5) * 12 - open * (i === cur ? 40 : 0);
            const dk = i === cur ? eOut(prog(t, markAt + 0.34, markAt + 0.72)) : 0;
            if (t < at) return null;
            return (
              <div key={i} className="skb-idx-band" data-spine="1" style={{ top: yc + uneven, height: Math.max(0, stage.h - yc - uneven), left: x, right: "auto", width: w + 1, background: bg, color: fg, zIndex: i + 2 }}>
                <div className="skb-idx-num" style={{ left: 20, top: 26, fontSize: Math.min(72, w * 0.5) }}>{i + 1}</div>
                <div className="skb-idx-name" style={{ left: Math.max(14, Math.min(w / 2 - vfs * 0.6, 40)), top: 130, height: colH, whiteSpace: oneCol >= 40 ? "nowrap" : "normal", fontSize: vfs, writingMode: "vertical-rl" }}>
                  <HandText text={name} t={t} at={at + 0.18} step={0.03} rise={6} />
                </div>
                {i === cur && desc && <div className="skb-idx-desc" style={{ left: nameW + 56, right: 30, top: 130, fontSize: 44 * size, opacity: f2(dk) }}>{desc}</div>}
                {showImg && (
                  <div className="skb-photo skb-drag" {...g.drag} data-fx-role="frame" style={{ left: nameW + 56, right: 24, top: desc ? 340 : 140, height: Math.min(360, (w - nameW - 80) * 0.74), opacity: dk > 0 ? 1 : 0, transform: `translate(${f2(g.dx)}px,${f2(g.dy)}px) rotate(${f2(kit.rot(-2, i) + (1 - dk) * -8)}deg) scale(${f2(dk * g.k)})` }}>
                    <div className="skb-photo-in"><MediaImg src={params.img} tStart={params.__start} /></div>
                    <Grip p="side" />
                  </div>
                )}
              </div>
            );
          }
          const rise = eOut(prog(t, at, at + 0.4));
          const y = tops[i] + (1 - rise) * (stage.h - tops[i] + 70) ;
          const h = Math.max(0, stage.h - y);
          if (t < at) return null;
          const isCur = i === cur;
          const k = isCur ? open : 0;
          const rowFs = Math.min(even, v ? 170 : 112) * (v ? 0.42 : 0.56) * size;
          const roomW = tabFrom - gut - rowFs * 1.2 - 40;
          const fsA = Math.min(rowFs, roomW / Math.max(1, emW(name)));
          const curBand = v ? 96 : 104;
          const hasImg = isCur && !!params.img;
          const fsB = Math.min(curBand * size, (hasImg && !v ? 980 : stage.w - gut * 2 - 40) / Math.max(1, emW(name)));
          const fs = fsA + (fsB - fsA) * k;
          const numFs = fs * 0.86;
          const rowH = Math.min(even, v ? 170 : 112);
          const nameY = (rowH - fs * 1.12) / 2 + (v ? 26 : 12) * k + 4;
          const numW = numFs * 1.1 + 24;
          const descK = eOut(prog(t, markAt + 0.34, markAt + 0.72));
          const hereK = eOut(prog(t, markAt + 0.48, markAt + 0.86));
          const tabX = tabFrom + tabStep * i;
          const mediaK = eBack(prog(t, markAt + 0.26, markAt + 0.74));
          return (
            <div key={i} className="skb-idx-band" style={{ top: y, height: h, background: list ? (i === cur ? `color-mix(in srgb, ${kit.accent} ${f2(open * 24)}%, var(--skb-paper))` : "var(--skb-paper)") : bg, color: fg, zIndex: i + 2, boxShadow: list ? "none" : undefined, borderTop: list ? "3px solid color-mix(in srgb, var(--skb-ink) 34%, transparent)" : undefined, transform: list ? `rotate(${f2(kit.jit(i, 0.4))}deg)` : undefined }}>
              {!list && <div className="skb-idx-tab" style={{ left: tabX, width: tabW, transform: `translateY(${f2(-k * 12)}px)`, height: 47 + k * 12 }}>{page || String(i + 1).padStart(2, "0")}</div>}
              <div className="skb-idx-num" style={{ left: gut, top: nameY + fs * 0.14, fontSize: numFs }}>{i + 1}</div>
              {isCur && !hasImg && <div className="skb-idx-ghost" style={{ right: gut - 10, top: v ? 150 : 26, fontSize: Math.min(v ? 300 : 340, Math.max(120, large - 70)), opacity: f2(0.16 * descK) }}>{i + 1}</div>}
              <div className="skb-idx-name" style={{ left: gut + numW, top: nameY, fontSize: fs }}>
                <HandText text={name} t={t} at={at + 0.18} step={Math.min(0.04, Math.max(0.012, (gap + 0.1) / Math.max(1, tokens(name).length)))} rise={6} />
              </div>
              {isCur && desc && (
                <div className="skb-idx-desc" style={{ left: gut + numW, top: nameY + fs * 1.3, width: hasImg && !v ? 880 : stage.w - gut * 2 - numW, fontSize: (v ? 46 : 46) * size, opacity: f2(descK), transform: `translateY(${f2((1 - descK) * 14)}px)` }}>{desc}</div>
              )}
              {isCur && params.here && v && !hasImg && (
                <div className="skb-idx-here" style={{ left: gut + numW, top: nameY + fs * 1.3 + (desc ? 76 : 8), opacity: f2(hereK), transform: "rotate(-2deg)" }}>
                  <span className="skb-w">{params.here}</span>
                </div>
              )}
              {isCur && params.here && !v && (
                <div className="skb-idx-here" style={{ right: stage.w - tabX + 84, top: -52, color: i === 0 ? "#2b261e" : sheets[(i - 1) % sheets.length][1], opacity: f2(hereK) }}>
                  <svg style={{ right: -72, top: 0, width: 60, height: 44 }} viewBox="0 0 60 44" aria-hidden>
                    <Stroke k={hereK} d="M4 18C20 32 40 34 54 26" />
                    <Stroke k={prog(hereK, 0.7, 1)} d="M40 14 55 25 41 36" />
                  </svg>
                  <span className="skb-w">{params.here}</span>
                </div>
              )}
              {hasImg && (
                <div className="skb-photo skb-drag" {...g.drag} data-fx-role="frame" style={v
                  ? { left: gut, top: nameY + fs * 1.3 + (desc ? 90 : 16), width: 420, height: Math.max(120, Math.min(270, large - (nameY + fs * 1.3 + (desc ? 90 : 16)) - 66)), opacity: k > 0 ? 1 : 0, transform: `translate(${f2(g.dx)}px,${f2(g.dy)}px) rotate(${f2(-2 + (1 - mediaK) * -8)}deg) scale(${f2(mediaK * g.k)})` }
                  : { right: gut, top: 26, width: 560, height: Math.max(120, Math.min(330, large - 74)), opacity: k > 0 ? 1 : 0, transform: `translate(${f2(g.dx)}px,${f2(g.dy)}px) rotate(${f2(kit.rot(2.5, i) + (1 - mediaK) * 8)}deg) scale(${f2(mediaK * g.k)})` }}>
                  <i className="skb-tape" />
                  <div className="skb-photo-in"><MediaImg src={params.img} tStart={params.__start} /></div>
                  <Grip p="side" />
                </div>
              )}
            </div>
          );
        })}
        </CamRoom></KitBox>
      </div>
      <ScrapCam params={params} t={clock.t} D={clock.D} safe={SAFE} />
    </ScrapStage>
  );
}

export const scrapIndexDef: EffectDef<ScrapIndexParams> = {
  id: "scrap-index",
  addedAt: "2026-11-01",
  name: "ScrapIndex",
  description: "目录页 · 彩色分页纸一层层叠满整屏,念到哪章就把那层抽出来撑开,讲结构、这期讲什么",
  tags: ["逐条落位", "堆叠累积"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  fn: "outline",
  ...camPip(SAFE),
  demo: { label: "CONTENTS", title: "今天讲这些", note: "跟着目录走,不会迷路", here: "现在讲这" },
  defaults: {
    ...KIT_DEFAULTS, ...CAM_DEFAULTS, camHome: "tr", paper: "", hand: "", layout: "stack",
    label: "", title: "", note: "",
    items: "为什么会这样,01|问题到底出在哪,02,大多数人卡在这一步,不是不够努力|可以怎么改,03|具体怎么做,04|最后提醒一句,05",
    current: 2, here: "", startAt: 0.55, gap: 0.42, markAt: 0,
    titleSize: 100, itemSize: 100, img: "", ...frameDefaults("side"),
  },
  controls: [
    { key: "layout", label: "版式", type: "select", options: [{ label: "色带叠满", value: "stack" }, { label: "单页手写目录", value: "list" }, { label: "竖条并排", value: "columns" }] },
    PAPER_CONTROL, HAND_CONTROL,
    { key: "label", label: "小字标签", type: "text" },
    { key: "title", label: "手写标题", type: "text" },
    { key: "note", label: "手写小字", type: "text" },
    { key: "items", label: "目录项(写法:标题,页码或时间,展开时的一句话;后两段可不写)", type: "text", list: { max: 6 } },
    { key: "current", label: "抽出第几章(0 = 不抽)", type: "range", min: 0, max: 6, step: 1, unit: "" },
    { key: "here", label: "抽出时的手写小字", type: "text" },
    { key: "markAt", label: "第几秒抽出(0 = 叠完自动)", type: "range", min: 0, max: 60, step: 0.1, unit: "s" },
    { key: "startAt", label: "第一层开始(s)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "gap", label: "每层间隔(s)", type: "range", min: 0.12, max: 5, step: 0.02, unit: "s" },
    { key: "titleSize", label: "标题大小", type: "range", min: 50, max: 160, step: 1, unit: "%" },
    { key: "itemSize", label: "目录字大小", type: "range", min: 50, max: 140, step: 1, unit: "%" },
    mediaControl("img", "抽出那层的图片/视频"),
    ...frameControls("side", "配图"),
    ...CAM_CONTROLS,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapIndex,
};
