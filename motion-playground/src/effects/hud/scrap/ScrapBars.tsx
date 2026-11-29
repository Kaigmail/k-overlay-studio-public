import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { commonValues, listNumberRows, withUnit } from "../../cardNumber";
import { camFlip, clipEm, eBack, eIn, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapBarsParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 版式:从侧边伸出 / 从底边立起 */
  layout: "side" | "stand";
  position: "left" | "right";
  /** 逐条秒数:念到第几根才伸出来。空 = 依次伸出 */
  times: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

type PencilKind = "tip" | "eraser" | "blank";
/** 一支铅笔:横放,尾巴在 x=0,笔尖朝右。木头和笔芯是材质色,笔杆跟配方。负数是倒着写的橡皮头,读不出数的是没画完的虚线笔 */
function Pencil({ L, T, color, flip, kind }: { L: number; T: number; color: string; flip: boolean; kind: PencilKind }) {
  const cone = T * 1.25, body = L - cone, a = T / 3;
  const scallop = `M${f2(body)} 0Q${f2(body + 7)} ${f2(a / 2)} ${f2(body)} ${f2(a)}Q${f2(body + 7)} ${f2(a * 1.5)} ${f2(body)} ${f2(a * 2)}Q${f2(body + 7)} ${f2(a * 2.5)} ${f2(body)} ${f2(T)}L${f2(L)} ${f2(T / 2)}Z`;
  const style = { position: "absolute" as const, left: 0, top: 0, overflow: "visible" as const, transform: flip ? "scaleX(-1)" : undefined, filter: "drop-shadow(0 5px 5px rgba(20,14,6,.35))" };
  if (kind === "blank") return (
    <svg width={L} height={T} viewBox={`0 0 ${L} ${T}`} style={style} aria-hidden>
      <rect x="-40" width={L + 40} height={T} fill="var(--skb-card)" opacity="0.55" />
      <path d={`M-40 2H${f2(L - 2)}V${f2(T - 2)}H-40`} fill="none" stroke="var(--skb-card-ink)" strokeWidth="4" strokeDasharray="12 9" />
    </svg>
  );
  if (kind === "eraser") {
    const rub = T * 0.9;
    return (
      <svg width={L} height={T} viewBox={`0 0 ${L} ${T}`} style={style} aria-hidden>
        <rect width={L - rub} height={T} fill={color} />
        <rect width={L - rub} height={a} fill="#fff" opacity="0.2" />
        <rect y={a * 2} width={L - rub} height={a} fill="#000" opacity="0.18" />
        <rect x={L - rub - 16} width="16" height={T} fill="#b9bec5" />
        <rect x={L - rub} width={rub} height={T} rx="8" fill="#e58f93" />
      </svg>
    );
  }
  return (
    <svg width={L} height={T} viewBox={`0 0 ${L} ${T}`} style={style} aria-hidden>
      <rect width={body + 3} height={T} fill={color} />
      <rect width={body + 3} height={a} fill="#fff" opacity="0.2" />
      <rect y={a * 2} width={body + 3} height={a} fill="#000" opacity="0.18" />
      <path d={scallop} fill="#e8cda4" />
      <path d={`M${f2(L - cone * 0.34)} ${f2(T / 2 - T * 0.17)}L${f2(L)} ${f2(T / 2)}L${f2(L - cone * 0.34)} ${f2(T / 2 + T * 0.17)}Z`} fill={color} />
    </svg>
  );
}

const MAX_BARS = 8;

/**
 * 竖版立起来的版式:笔尖不过下巴,标题和手写一句写在底下的纸袋上,字幕再排在它们下面。
 * pocketTop = 纸袋上沿,maxL = 最长那支露出来多长。纯函数,测试直接调。
 */
export function standV(contentH: number, capH: number) {
  const CHIN = 1285, LABEL = 80;
  const room = contentH + (capH ? capH + 48 : 0);
  const pocketTop = Math.max(1570, Math.min(1760, 1920 - 100 - room - (room ? 24 : 0)));
  return { pocketTop, maxL: pocketTop - CHIN - LABEL };
}
/** 竖版的默认位置在下巴以下,字幕排它下面 */
const SIDE_V_Y = 1294;

/** 手绘柱状图:柱子就是彩铅。一排铅笔从画面边上伸进来,越大伸得越长,名字烫印在笔杆上,笔尖处手写数值。没有纸 */
function ScrapBars({ params, playToken }: EffectProps<ScrapBarsParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const stand = params.layout === "stand";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const unit = String(params.unit ?? "").trim();
  const parsed = listNumberRows(params.items);
  const vals = commonValues(parsed.map((r) => r.num));
  // 超过 8 项:后面的并成一支「其他」,不丢
  const restSum = vals.slice(MAX_BARS - 1).reduce<number>((a, b) => a + (b ?? 0), 0);
  const rows = (parsed.length <= MAX_BARS ? parsed.map((r, i) => ({ name: r.label, str: withUnit(r.raw, r.num, unit), val: vals[i] })) : [
    ...parsed.slice(0, MAX_BARS - 1).map((r, i) => ({ name: r.label, str: withUnit(r.raw, r.num, unit), val: vals[i] })),
    { name: `其他 ${parsed.length - MAX_BARS + 1} 项`, str: `${restSum}${unit}`, val: restSum as number | null },
  ]);
  if (!rows.length) return <ScrapStage kit={kit}><></></ScrapStage>;
  const max = Math.max(...rows.map((r) => Math.abs(r.val ?? 0)), 1e-6);
  const T = stand ? (rows.length > 4 ? 66 : 80) : v ? 68 : 60;
  const gap = stand ? 34 : 16;
  const cell = T + gap;
  const capH = Number(params.__capH) || 0;
  const standVert = stand && v;
  const cone = T * 1.25;
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  const widthText = stand ? Math.max(rows.length * cell, 420) : (v ? 760 + 230 : 470 + 180) - 40;
  const titleF = flowRows([title], widthText - 50, 100, 42 * ts, 28, 1.2);
  const titleRows = title ? titleF.blocks[0] : [];
  const titleH0 = titleRows.length ? titleRows.length * titleF.fs * 1.2 + 36 : 0;
  const noteF = flowRows([note], widthText - 50, 100, 36 * is, 28, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH0 = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 36 : 0;
  const sv = standV(titleH0 + noteH0, capH);
  const maxL = standVert ? sv.maxL : stand ? 560 : v ? 760 : 470;
  // 长度从 0 算,才看得出真实比例;小到放不下笔头时留一截短笔。0 只剩笔头,比最小的数还短
  const lenOf = (x: number | null) => (x == null ? cone + 24 : x === 0 ? cone + 4 : Math.max(cone + 30, (maxL * Math.abs(x)) / max));
  const valW = stand ? 0 : v ? 230 : 180;
  // 竖版立起来时标题写在纸袋上,不占笔的高度
  const titleH = standVert ? 0 : titleH0, noteH = standVert ? 0 : noteH0;
  const pocket = standVert ? 1920 - sv.pocketTop : 0;
  const plotH = stand ? maxL + (standVert ? 80 : 130) : rows.length * cell;
  const W = stand ? widthText : maxL + valW;
  const H = titleH + noteH + plotH + pocket;
  const Y = stand ? stage.h - H : v ? Math.min(SIDE_V_Y, stage.h - H - 200) : Math.max(40, (stage.h - H) / 2 + 90);
  // 想放的那边被取景框挡住、另一边空着,就换到另一边:从边上伸进来不能断
  const rectOf = (r: boolean) => ({ x: stand ? (v ? (stage.w - W) / 2 : r ? stage.w - W - 60 : 60) : r ? stage.w - W : 0, y: Y, w: W, h: H });
  const want = !v && params.position === "right";
  // 换边不是一帧跳过去:这边的笔收回去,再从那边伸出来
  const side = camFlip(params, (hit) => (!v && hit(rectOf(want)) && !hit(rectOf(!want)) ? !want : want));
  const toRight = side.v;
  const flip = !stand && toRight;
  const X = rectOf(toRight).x;
  const pad = stand ? 0 : 36; // 标题纸条不贴画面边

  const step = 0.17;
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, rows.length, (i) => 0.1 + i * step);
  const doneAt = timed ? ats[rows.length - 1] + 0.42 : 0.1 + rows.length * step + 0.42;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, doneAt + 0.7);
  const ex = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.34, clock.D - 0.02) : 0;
  const colors = [kit.accent, kit.accent2, kit.accent3, kit.accent4];
  const stamp = "var(--skb-card)";
  const outText = prog(ex, 0, 0.3);
  const longest = rows.reduce((b, r, i) => (Math.abs(r.val ?? 0) > Math.abs(rows[b].val ?? 0) ? i : b), 0);
  const baseY = titleH + noteH + plotH;
  const pocketK = eOut(prog(t, 0, 0.26)) * (1 - eIn(prog(ex, 0.5, 1)));

  return (
    <ScrapStage kit={kit} lands={f2(doneAt)} itemLands={ats.map((a) => a + 0.42)} className="skb-bar" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} edge={stand ? "bottom" : flip ? "right" : "left"} ways={v ? [] : undefined}>
        {title && <div className="skb-slip" style={{ position: "absolute", zIndex: 3, ...(flip ? { right: pad } : { left: pad }), top: standVert ? baseY + 14 : 0, fontSize: titleF.fs, opacity: t <= 0 || outText >= 1 ? 0 : f2(side.k) }}>
          {titleRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={0.02} step={0.02} rise={5} /></div>)}
        </div>}
        {rows.map((r, i) => {
          const L = lenOf(r.val);
          const full = L + pocket;
          const a = ats[i];
          const back = (rows.length - 1 - i) * 0.1;
          const k = eBack(prog(t, a, a + 0.42)) * (1 - eIn(prog(ex, back, back + 0.6))) * side.k;
          const shake = i === longest && t > doneAt ? Math.sin((t - doneAt) * 3.1) * 1.6 : 0;
          const col = r.val != null && r.val < 0 ? kit.accent3 : colors[i % 4];
          const kind: PencilKind = r.val == null ? "blank" : r.val < 0 ? "eraser" : "tip";
          const nameRoom = L - (kind === "tip" ? cone : T * 0.9) - 40;
          const onBody = kit.on(col);
          // 笔杆放不下名字,就写到笔尖外面、数值前面,名字永远读得到
          const onPencil = !!r.name && emW(r.name) * 26 * 1.06 <= nameRoom;
          const fs = Math.max(26, Math.min(T * 0.5 * is, nameRoom / Math.max(1, emW(r.name) * 1.06)));
          const outerRoom = stand ? cell - 10 - 16 : W - L - 34;
          const valStr = r.str;
          const vf = Math.max(26, Math.min((v ? 54 : 48) * is, (stand || !onPencil ? outerRoom : Math.max(valW - 16, outerRoom)) / Math.max(1, emW(valStr) * 1.06)));
          const outName = !onPencil && r.name ? clipEm(r.name, stand ? ((outerRoom * 2) / 28 / 1.06) : Math.max(2, (outerRoom - emW(valStr) * vf * 1.06 - 14) / (28 * 1.06))) : "";
          const valK = prog(t, a + 0.3, a + 0.6) * (1 - outText);
          const slide = full * (1 - k);
          const box = stand
            ? { left: i * cell + gap / 2, top: baseY + pocket, transform: `rotate(-90deg) translateX(${f2(-slide)}px)`, transformOrigin: "0 0" }
            : flip
              ? { left: W - L, top: titleH + i * cell + gap / 2, transform: `translate(${f2(slide)}px,${f2(shake)}px)` }
              : { left: 0, top: titleH + i * cell + gap / 2, transform: `translate(${f2(-slide)}px,${f2(shake)}px)` };
          const chipOn = !!(valStr || outName);
          const chipClip = `inset(-20px ${f2((1 - valK) * 100)}% -20px -20px)`;
          return (
            <div key={i}>
              <div style={{ position: "absolute", width: full, height: T, opacity: k > 0 ? 1 : 0, ...box }}>
                <Pencil L={full} T={T} color={col} flip={flip} kind={kind} />
                {onPencil && <div className="skb-bar-name" style={{ fontSize: fs, color: kind === "blank" ? "var(--skb-card-ink)" : onBody === "#1d1a14" ? "#1d1a14" : stamp, height: T, ...(flip ? { right: 22 } : { left: 22 + pocket }) }}>{r.name}</div>}
                {chipOn && !stand && (
                  <div className="skb-bar-val" style={{ fontSize: vf, top: (T - vf * 1.3) / 2, opacity: valK > 0 ? 1 : 0, clipPath: chipClip, ...(flip ? { right: L + 10 } : { left: L + 10 }) }}>
                    {outName && <span style={{ fontSize: 28, fontWeight: 700, marginRight: valStr ? 12 : 0 }}>{outName}</span>}{valStr}
                  </div>
                )}
              </div>
              {chipOn && stand && (
                <div className="skb-bar-val skb-bar-val-up" style={{ fontSize: vf, left: i * cell + cell / 2, top: baseY - L - 8, width: outName ? cell - 10 : undefined, opacity: valK > 0 ? 1 : 0, transform: `translate(-50%,-100%) translateY(${f2(slide)}px)` }}>
                  {outName && <div style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.15, whiteSpace: "normal" }}>{outName}</div>}{valStr}
                </div>
              )}
            </div>
          );
        })}
        {pocket > 0 && (
          <div className="skb-bar-pocket" style={{ left: -X, top: baseY - 2, width: stage.w, height: pocket + 4, opacity: t > 0 ? 1 : 0, background: kit.sheet, clipPath: polyCss([...kit.torn(0, 8, stage.w, 8, 21, 5), [stage.w, pocket + 4], [0, pocket + 4]]), transform: `translateY(${f2((1 - pocketK) * (pocket + 40))}px)` }} />
        )}
        {note && <div className="skb-slip" style={{ position: "absolute", zIndex: 3, ...(flip ? { right: pad } : { left: pad }), top: standVert ? baseY + 14 + titleH0 : stand ? titleH : titleH + plotH + 8, fontSize: noteF.fs, opacity: t < doneAt || outText >= 1 ? 0 : f2(side.k) }}>
          {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={doneAt + i * 0.16} step={0.025} rise={5} /></div>)}
        </div>}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapBarsDef: EffectDef<ScrapBarsParams> = {
  id: "scrap-bars",
  hideControls: ["kTexture", "kTilt"],
  addedAt: "2026-11-01",
  name: "ScrapBars",
  description: "手绘柱状图 · 柱子就是彩铅,从画面边上伸进来,越大越长,名字烫印在笔杆上,笔尖写数值;也可从底边立起来",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "rank",
  holdZone: (p, ratio, scene) => {
    if (ratio !== "v") return null;
    const n = Math.min(MAX_BARS, listNumberRows(p.items).length || 1);
    const words = (String(p.title ?? "").trim() ? 90 : 0) + (String(p.note ?? "").trim() ? 80 : 0);
    if (p.layout === "stand") { const sv = standV(words, scene.capH); return { x: 60, y: sv.pocketTop - sv.maxL - 80, w: 960, h: sv.maxL + 80 + words + 8, follow: true }; }
    const H = n * 84 + words;
    const y = Math.min(SIDE_V_Y, 1920 - H - 200);
    return { x: 0, y, w: 990, h: H, follow: true };
  },
  demo: { title: "谁最花时间", unit: "小时" },
  defaults: { ...KIT_DEFAULTS, hand: "", items: "剪辑,12|写稿,8|拍摄,5|发布,2", title: "", unit: "", note: "", layout: "side", position: "left", ...TIMES_DEFAULTS, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "各项(名称,数值;用 | 分开,最多 8 项,多的并成其他;数值可写 1,200、3万、-5,写不成数字的画虚线笔不比长短)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "从侧边伸出", value: "side" }, { label: "从底边立起", value: "stand" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "项目字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    TIMES_CONTROL,
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapBars,
};
