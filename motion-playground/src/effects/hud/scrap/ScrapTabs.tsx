import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { camFlip, clipEm, eInOut, emW, eOut, f2, frameControls, HAND_CONTROL, KIT_CONTROLS, KIT_DEFAULTS, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, useScrapClock, type ScrapHand } from "./kit";
import { chapterAt, parseChapters, persistEnv, PERSIST_FIELDS } from "./persist";

export interface ScrapTabsParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  label: string;
  current: number;
  /** 版式:贴着侧边 / 从顶上垂下来 */
  layout: "side" | "top";
  position: "left" | "right";
  titleSize: number;
  __start?: number;
  __end?: number;
}

/** 书签索引:画面就是一本书的切口,贴边一排彩色书签只露序号,讲到哪章那张抽出来露出章名 */
function ScrapTabs({ params, playToken }: EffectProps<ScrapTabsParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const list = parseChapters(params.items, D, 10);
  const idx = chapterAt(list, t, params.current);
  if (!list.length) return null;
  const ts = (Number(params.titleSize) || 100) / 100;
  const top = params.layout === "top";
  const fs = Math.max(28, Math.round((v ? 36 : 34) * ts));
  const colors = [kit.accent2, kit.accent3, kit.accent4, kit.cover];
  const env = persistEnv(list, t, D);
  const fixed = Number(params.current) >= 1;
  /** 第 i 张抽出来多少:当前章 0→1,上一章 1→0,各 0.34 秒。只看时间,不记状态 */
  const pull = (i: number) => {
    if (fixed) return i === idx ? 1 : 0;
    if (i === idx) return eOut(prog(t, list[i].start, list[i].start + 0.34));
    if (i === idx - 1) return 1 - eInOut(prog(t, list[idx].start, list[idx].start + 0.3));
    return 0;
  };
  // 顶垂版一排排不下时,章名宽度从总宽里扣,不出画
  const closedTop = top ? (v ? Math.min(58, Math.floor(860 / (list.length + 3))) : 66) : 66;
  const maxTxt = top ? Math.min(v ? 560 : 440, stage.w - (v ? 50 : 56) * 2 - (closedTop + 8) * (list.length - 1)) : v ? 560 : 440;
  const nameOf = (i: number) => {
    const em = (maxTxt - 40) / (fs * 1.06);
    return clipEm(list[i].name, em);
  };
  if (top) {
    // 从顶上垂下来:竖版要穿过平台状态栏,所以条子本来就长
    // 竖版状态栏那段只露一根细绳,不是一排大色块
    const hang = v ? 150 : 0;
    const base = v ? 58 : 54, more = v ? 58 : 62;
    const n = list.length, closed = closedTop, gap = 8;
    const openW = Math.max(...list.map((_, i) => Math.min(maxTxt, emW(nameOf(i)) * fs * 1.08 + 44)));
    const W = closed * (n - 1) + gap * (n - 1) + openW, H = hang + base + more + 8;
    const X = v ? 50 : 56;
    let cx = 0;
    return (
      <ScrapStage kit={kit} lands="0.36" className="skb-tb" style={kit.sheetVars}>
        <div style={{ position: "absolute", inset: 0, zIndex: 8, pointerEvents: "none" }}>
          <ScrapBlock params={params} stage={stage} x={X} y={0} w={W} h={H} avoid={false}>
            {list.map((_, i) => {
              const k = pull(i);
              const w = closed + (Math.min(maxTxt, emW(nameOf(i)) * fs * 1.08 + 44) - closed) * k;
              const h = base + more * k;
              const x = cx; cx += w + gap;
              const bg = i === idx ? kit.accent : colors[i % colors.length];
              return (
                <div key={i}>
                {hang > 0 && <i className="skb-tb-thread" style={{ left: x + w / 2 - 2, top: 0, height: hang + 4, background: bg, transform: `translateY(${f2(-(1 - env) * (hang + h + 20))}px)` }} />}
                <div className="skb-tb-tab" style={{ left: x, top: hang, width: w, height: h, background: bg, color: i === idx ? kit.onAccent : kit.on(bg), fontSize: fs, transform: `translateY(${f2(-(1 - env) * (hang + h + 20))}px)`, clipPath: kit.shape === "torn" ? polyCss([[0, 0], [w, 0], ...kit.torn(w, h, 0, h, 30 + i, 2.2, 10)]) : undefined, borderRadius: kit.shape === "round" ? "0 0 18px 18px" : 0, alignItems: "flex-end", justifyContent: "center", paddingBottom: 10 }}>
                  <span className="skb-tb-no" style={{ display: k > 0.5 ? "none" : undefined }}>{i + 1}</span>
                  <span className="skb-tb-name" style={{ opacity: f2(prog(k, 0.5, 1)), display: k > 0.5 ? undefined : "none" }}>{nameOf(i)}</span>
                </div>
                </div>
              );
            })}
          </ScrapBlock>
        </div>
      </ScrapStage>
    );
  }
  // 贴侧边:竖版右边是平台按钮,一律贴左
  const n = list.length;
  const tabH = Math.max(46, Math.min(fs + 26, Math.floor((v ? 620 : 640) / n) - 6));
  const closed = 62;
  const openW = (i: number) => Math.min(maxTxt, emW(nameOf(i)) * fs * 1.08 + 62);
  const W = Math.max(...list.map((_, i) => openW(i)));
  const H = n * (tabH + 6);
  const Y = v ? 240 : 120;
  // 同屏有运镜窗压到这条边就换一边,不跟内容卡抢地方;竖版右边是平台按钮,不换
  const want = !v && params.position !== "left";
  const rectAt = (r: boolean) => ({ x: r ? stage.w - W : 0, y: Y, w: W, h: H });
  const flip = camFlip(params, (hit) => (!v && hit(rectAt(want)) && !hit(rectAt(!want)) ? !want : want));
  const right = flip.v;
  const label = String(params.label ?? "").trim();
  return (
    <ScrapStage kit={kit} lands="0.36" className="skb-tb" style={kit.sheetVars}>
      <div style={{ position: "absolute", inset: 0, zIndex: 8, pointerEvents: "none" }}>
        <ScrapBlock params={params} stage={stage} x={right ? stage.w - W : 0} y={Y} w={W} h={H + (label ? 44 : 0)} edge={right ? "right" : "left"} avoid={false}>
          {label && <div className="skb-slip skb-tb-label" style={{ fontSize: 26, position: "absolute", top: 0, [right ? "right" : "left"]: 14, transform: `translateX(${f2((right ? 1 : -1) * (1 - env * flip.k) * 300)}px)` }}>{label}</div>}
          {list.map((_, i) => {
            const k = pull(i);
            const w = (closed + (openW(i) - closed) * k) * env * flip.k;
            const bg = i === idx ? kit.accent : colors[i % colors.length];
            return (
              <div key={i} className="skb-tb-tab" style={{ display: w < 1 ? "none" : undefined, top: (label ? 44 : 0) + i * (tabH + 6), height: tabH, width: w, [right ? "right" : "left"]: 0, background: bg, color: i === idx ? kit.onAccent : kit.on(bg), fontSize: fs, flexDirection: right ? "row" : "row-reverse", justifyContent: "flex-end", clipPath: kit.shape === "torn" && w > 2 ? polyCss(right ? [...kit.torn(0, tabH, 0, 0, 30 + i, 1.8, 8), [w, 0], [w, tabH]] : [[0, 0], ...kit.torn(w, 0, w, tabH, 30 + i, 1.8, 8), [0, tabH]]) : undefined, borderRadius: kit.shape === "round" ? (right ? "16px 0 0 16px" : "0 16px 16px 0") : 0, padding: w < 40 ? 0 : right ? "0 0 0 16px" : "0 16px 0 0" }}>
                <span className="skb-tb-name" style={{ opacity: f2(prog(k, 0.45, 1)), display: k > 0.05 ? undefined : "none" }}>{nameOf(i)}</span>
                <span className="skb-tb-no" style={{ width: 44, textAlign: "center", flex: "none" }}>{i + 1}</span>
              </div>
            );
          })}
        </ScrapBlock>
      </div>
    </ScrapStage>
  );
}

export const scrapTabsDef: EffectDef<ScrapTabsParams> = {
  id: "scrap-tabs",
  hideControls: ["kDisplay", "kTexture", "kTilt"],
  addedAt: "2026-11-01",
  name: "ScrapTabs",
  description: "书签索引 · 贴边一排彩色书签只露序号,讲到哪章那张抽出来露章名,上一张同时推回去",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "persistent",
  defaults: { ...KIT_DEFAULTS, hand: "", items: "第一段,0|第二段,6|第三段,12", label: "", current: 0, layout: "side", position: "right", titleSize: 100 },
  controls: [
    ...PERSIST_FIELDS,
    { key: "layout", label: "版式", type: "select", options: [{ label: "贴侧边", value: "side" }, { label: "从顶上垂下", value: "top" }] },
    { key: "position", label: "贴哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "titleSize", label: "字大小", type: "range", min: 80, max: 140, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapTabs,
};
