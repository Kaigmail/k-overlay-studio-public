import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { clipEm, eBack, eIn, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, listFields, listKeep, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapFlowParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  title: string;
  note: string;
  current: number;
  /** 版式:蛇形 / 阶梯 / 下方一条长纸(横版) */
  layout: "snake" | "stair" | "rail" | "cause";
  /** 写在箭头上的连接词(所以、于是;用 | 分开,可空)。讲因果时用 */
  links: string;
  /** 逐条秒数:念到第几步才画第几步。空 = 一口气画完 */
  times: string;
  position: "left" | "right";
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

/** 每一步一种手绘形状:歪方块、椭圆、切角、大圆角,都闭合 */
const shapeOf = (i: number, w: number, h: number) => {
  const k = i % 4;
  if (k === 0) return `M8 6C${f2(w * 0.4)} -3 ${f2(w * 0.7)} 4 ${f2(w - 6)} 5C${f2(w + 4)} ${f2(h * 0.4)} ${f2(w - 2)} ${f2(h * 0.7)} ${f2(w - 5)} ${f2(h - 6)}C${f2(w * 0.6)} ${f2(h + 4)} ${f2(w * 0.3)} ${f2(h - 3)} 6 ${f2(h - 5)}C-3 ${f2(h * 0.6)} 3 ${f2(h * 0.3)} 8 6Z`;
  if (k === 1) return `M${f2(w / 2)} 2C${f2(w * 0.86)} 0 ${f2(w + 2)} ${f2(h * 0.22)} ${f2(w)} ${f2(h / 2)}C${f2(w + 1)} ${f2(h * 0.84)} ${f2(w * 0.8)} ${f2(h + 1)} ${f2(w / 2)} ${f2(h - 1)}C${f2(w * 0.16)} ${f2(h + 2)} -2 ${f2(h * 0.8)} 1 ${f2(h / 2)}C-1 ${f2(h * 0.2)} ${f2(w * 0.18)} 3 ${f2(w / 2)} 2Z`;
  if (k === 2) return `M28 4L${f2(w - 26)} 1L${f2(w - 1)} ${f2(h / 2)}L${f2(w - 24)} ${f2(h - 2)}L24 ${f2(h - 5)}L2 ${f2(h / 2 + 3)}Z`;
  return `M34 3C${f2(w * 0.5)} 0 ${f2(w - 40)} 5 ${f2(w - 28)} 3C${f2(w - 4)} 3 ${f2(w)} 22 ${f2(w - 1)} ${f2(h / 2)}C${f2(w + 1)} ${f2(h - 22)} ${f2(w - 8)} ${f2(h - 2)} ${f2(w - 32)} ${f2(h)}C${f2(w * 0.5)} ${f2(h + 2)} 40 ${f2(h - 3)} 30 ${f2(h - 2)}C6 ${f2(h)} 0 ${f2(h - 24)} 1 ${f2(h / 2)}C0 22 8 4 34 3Z`;
};

/** 手绘流程:像速写笔记,笔先描出一个个不同形状的轮廓,再涂上色变成贴纸,带弯的箭头一笔甩到下一步;当前步涂强调色,加一个星 */
function ScrapFlow({ params, playToken }: EffectProps<ScrapFlowParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const stair = params.layout === "stair";
  const cause = params.layout === "cause"; // 因果串:一条竖着往下,箭头上写连接词
  const rowGap = cause ? 92 : 54;
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const rows = listKeep(params.items as string, 8).map((x) => listFields(x, 2)).map(([name, desc]) => ({ name: name ?? "", desc: desc ?? "" })); // 超过 8 步并进最后一步,不丢
  if (!rows.length) return <ScrapStage kit={kit}><></></ScrapStage>;
  const n = rows.length;
  // 步数少就把节点放大占满,不缩在角上;rail 是横版下方一条长纸,和蛇形、阶梯完全不同的构图
  const few = n <= 3;
  const rail = params.layout === "rail" && !v;
  const W = v ? 980 : rail ? 1600 : few ? 620 : 660;
  const cols = cause ? (v ? 2 : 1) : // 竖版下巴以下放不下一长列,因果串折成两列
    rail ? n : v ? (few ? n : 3) : few ? 1 : 2;
  const gridRows = Math.ceil(n / cols);
  const hasDesc = rows.some((r) => r.desc);
  // 竖版一两步别撑满整屏宽
  const nw = cause ? (v ? 440 : 520) : stair ? (few ? (v ? 460 : 470) : v ? 340 : 290) : Math.min(v && !few ? 440 : 9999, (W - (cols - 1) * 62) / cols);
  const gridX = stair ? 0 : (W - (cols * nw + (cols - 1) * 62)) / 2;
  const room = (v ? 560 : 720) / n - 10; // 阶梯版:一屏放得下的每步高度
  const gridRoom = ((v ? 900 : 840) - (gridRows - 1) * rowGap) / gridRows; // 蛇形:步数多时每张矮一点,不出画
  const bigH = rail ? (hasDesc ? 210 : 170) : n === 1 ? 300 : n === 2 ? (v ? 300 : 250) : v ? 220 : 190;
  const nh = few || rail ? (stair ? Math.min(bigH, room) : bigH) : stair ? Math.max(hasDesc ? 84 : 70, Math.min(hasDesc ? (v ? 150 : 138) : 100, room)) : Math.max(hasDesc ? 96 : 76, Math.min(hasDesc ? (v ? 150 : 138) : 100, gridRoom));
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  const titleF = flowRows([title], W - 50, 100, 42 * ts, 28, 1.2);
  const titleRows = title ? titleF.blocks[0] : [];
  const titleH = titleRows.length ? titleRows.length * titleF.fs * 1.2 + 34 : 0;
  const noteF = flowRows([note], W - 50, 90, 34 * is, 28, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 36 : 0;
  const stepY = stair ? nh + 10 : nh + rowGap;
  const stepX = stair && n > 1 ? (W - nw) / (n - 1) : 0;
  const pos = rows.map((_, i) => {
    if (stair) return { x: i * stepX, y: titleH + i * stepY };
    const r = Math.floor(i / cols);
    const c = i % cols;
    const col = r % 2 ? cols - 1 - c : c;
    return { x: gridX + col * (nw + 62), y: titleH + r * (nh + rowGap) };
  });
  const plotH = stair ? (n - 1) * stepY + nh : gridRows * nh + (gridRows - 1) * rowGap;
  const H = titleH + plotH + noteH;
  const X = v || rail ? (stage.w - W) / 2 : right ? stage.w - W - 46 : 46;
  // 节点少时在右侧竖着居中,上下不留一大片空白;rail 贴底
  const Y = v ? Math.min(1110, stage.h - H - 250) : few && !stair && !rail ? Math.max(36, (stage.h - H) / 2 + 40) : Math.max(36, stage.h - H - 50);

  const step = Math.min(0.42, 1.8 / n);
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, n, (i) => 0.08 + i * step);
  const aOf = (i: number) => ats[i];
  const doneAt = aOf(n - 1) + 0.5;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, doneAt + 0.6);
  const ex = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.34, clock.D - 0.02) : 0;
  const outK = prog(ex, 0, 0.3);
  const cur = Math.round(Number(params.current) || 0);
  // 贴纸都是同一张纸色,没人被看成「当前步」;只有错位的套色影子换色。标了当前步才涂强调色
  const tints = [kit.accent2, kit.accent4, kit.accent3, kit.accent];
  const fillOf = (i: number) => (i === cur - 1 ? kit.accent : kit.sheet);
  const nodeOut = (i: number) => eIn(prog(ex, ((n - 1 - i) / n) * 0.55, ((n - 1 - i) / n) * 0.55 + 0.45));

  const arrows = pos.slice(1).map((b, i) => {
    const a = pos[i];
    const sameRow = !stair && Math.abs(a.y - b.y) < 1;
    let x0, y0, x1, y1, cxx, cyy;
    if (sameRow) {
      const dir = b.x > a.x ? 1 : -1;
      x0 = a.x + (dir > 0 ? nw : 0) + dir * 2; y0 = a.y + nh * 0.42;
      x1 = b.x + (dir > 0 ? 0 : nw) - dir * 8; y1 = b.y + nh * 0.5;
      cxx = (x0 + x1) / 2; cyy = y0 - 36;
    } else if (stair) {
      // 从这步右边出来,落到下一步露出来的那段顶上,不压字
      x0 = a.x + nw + 2; y0 = a.y + nh * 0.5; x1 = a.x + nw + stepX * 0.6; y1 = b.y - 2; cxx = x1 + 16; cyy = y0;
    } else {
      x0 = a.x + nw * 0.5; y0 = a.y + nh + 2;
      x1 = b.x + nw * 0.5; y1 = b.y - 8;
      cxx = x0 + (a.x > W / 3 ? -44 : 44); cyy = (y0 + y1) / 2;
    }
    const ang = Math.atan2(y1 - cyy, x1 - cxx);
    const h1 = `M${f2(x1 - Math.cos(ang + 0.6) * 24)} ${f2(y1 - Math.sin(ang + 0.6) * 24)}L${f2(x1)} ${f2(y1)}L${f2(x1 - Math.cos(ang - 0.6) * 24)} ${f2(y1 - Math.sin(ang - 0.6) * 24)}`;
    return { mx: (x0 + x1) / 2 + 26, my: (y0 + y1) / 2, d: `M${f2(x0)} ${f2(y0)}Q${f2(cxx)} ${f2(cyy)} ${f2(x1)} ${f2(y1)}`, h: h1, a: timed ? aOf(i + 1) - 0.24 : aOf(i) + step * 0.62 };
  });

  const linkWords = String(params.links ?? "").split("|").map((x) => x.trim());

  return (
    <ScrapStage kit={kit} lands={f2(doneAt)} itemLands={ats.map((a) => a + 0.28)} className="skb-flw" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H}>
        {title && <div className="skb-slip" style={{ position: "absolute", left: 0, top: 0, fontSize: titleF.fs, opacity: t <= 0 || outK >= 1 ? 0 : 1, clipPath: `inset(-20px ${f2(outK * 100)}% -20px 0)` }}>
          {titleRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={0.02} step={0.02} rise={5} /></div>)}
        </div>}
        {rows.map((r, i) => {
          const a = aOf(i), p = pos[i];
          const draw = eOut(prog(t, a, a + 0.28));
          const fillK = eOut(prog(t, a + 0.18, a + 0.42));
          const out = nodeOut(i);
          if (draw <= 0 || out >= 1) return null;
          const col = fillOf(i);
          const ink = kit.on(col);
          const inner = nw - 56;
          const nameFs = Math.max(28, Math.min((nh >= 170 ? (n <= 2 ? 84 : 66) : nh < 110 ? 30 : 40) * is, inner / Math.max(1, emW(r.name) * 1.06)));
          const descFs = Math.max(26, Math.min((nh >= 170 ? 36 : 28) * is, nh >= 170 ? 40 : 30));
          const d = shapeOf(i + (kit.seed % 4), nw, nh);
          const isCur = i === cur - 1;
          const textK = eOut(prog(t, a + 0.22, a + 0.42));
          return (
            <div key={i} style={{ position: "absolute", left: p.x, top: p.y, width: nw, height: nh, opacity: cur > 0 && i > cur - 1 ? 0.78 : 1, transform: `rotate(${f2(kit.rot(i % 2 ? 1.6 : -1.6, i + 2))}deg) scale(${f2((1 - eBack(out) * 0.999) * (isCur ? 1.05 : 1))})` }}>
              <svg width={nw} height={nh} viewBox={`0 0 ${nw} ${nh}`} style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden>
                <path d={d} fill={tints[i % 4]} transform="translate(9 11)" opacity={f2(fillK * 0.92)} />
                <path d={d} fill="var(--skb-card)" stroke="var(--skb-card)" strokeWidth="12" strokeLinejoin="round" opacity={f2(fillK)} />
                <path d={d} fill={col} style={{ clipPath: `inset(-8px ${f2((1 - fillK) * 100)}% -8px -8px)` }} />
                <Stroke k={draw} d={d} style={{ fill: "none", stroke: "var(--skb-card-ink)", strokeWidth: 5, strokeLinecap: "round", strokeLinejoin: "round" }} />
              </svg>
              <div className="skb-flw-text" style={{ color: ink, opacity: f2(textK) }}>
                <div className="skb-flw-name" style={{ fontSize: nameFs }}>{clipEm(r.name, inner / (nameFs * 1.06))}</div>
                {r.desc && <div className="skb-flw-desc" style={{ fontSize: descFs }}>{clipEm(r.desc, inner / (descFs * 1.06))}</div>}
              </div>
              <div className="skb-flw-no" data-done={cur > 0 && i < cur - 1 ? "1" : undefined} style={{ opacity: f2(textK), transform: `rotate(${f2(kit.rot(-8, i + 11))}deg) scale(${f2(0.6 + 0.4 * eBack(prog(t, a + 0.2, a + 0.42)))})`, background: isCur ? kit.accent2 : "var(--skb-card-ink)", color: isCur ? kit.on(kit.accent2) : "var(--skb-card)" }}>{cur > 0 && i < cur - 1 ? "✓" : i + 1}</div>
              {isCur && fillK > 0 && <svg className="skb-flw-star" width="58" height="58" viewBox="-29 -29 58 58" aria-hidden style={{ transform: `scale(${f2(eBack(prog(t, a + 0.36, a + 0.56)))}) rotate(${f2(t * 14)}deg)` }}><path d="M0 -25 7 -8 25 -7 11 5 16 23 0 13 -16 23 -11 5 -25 -7 -7 -8Z" fill={kit.accent2} stroke="var(--skb-card)" strokeWidth="4" strokeLinejoin="round" /></svg>}
            </div>
          );
        })}
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden>
          {arrows.map((ar, i) => {
            const k = eOut(prog(t, ar.a, ar.a + 0.2)) * (1 - prog(ex, 0, 0.35));
            const hk = eOut(prog(t, ar.a + 0.16, ar.a + 0.26)) * (1 - prog(ex, 0, 0.2));
            const st = (w: number, c: string) => ({ fill: "none", stroke: c, strokeWidth: w, strokeLinecap: "round" as const, strokeLinejoin: "round" as const });
            return (
              <g key={i}>
                <Stroke k={k} d={ar.d} style={st(14, "var(--skb-card)")} />
                <Stroke k={hk} d={ar.h} style={st(14, "var(--skb-card)")} />
                <Stroke k={k} d={ar.d} style={st(7, kit.penOnCard)} />
                <Stroke k={hk} d={ar.h} style={st(7, kit.penOnCard)} />
              </g>
            );
          })}
        </svg>
        {note && <div className="skb-slip" style={{ position: "absolute", left: 0, top: H - noteH + 12, fontSize: noteF.fs, opacity: t < doneAt - 0.1 || outK >= 1 ? 0 : 1, clipPath: `inset(-20px ${f2(outK * 100)}% -20px 0)` }}>
          {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={doneAt - 0.08 + i * 0.16} step={0.025} rise={5} /></div>)}
        </div>}
        {linkWords.map((w, i) => {
          const ar = arrows[i];
          if (!w || !ar) return null;
          return <div key={i} className="skb-slip" style={{ position: "absolute", left: ar.mx, top: ar.my, transform: "translateY(-50%)", fontSize: Math.max(28, 34 * is), whiteSpace: "nowrap", opacity: t < ar.a + 0.1 || outK >= 1 ? 0 : 1 }}><HandText text={w} t={t} at={ar.a + 0.1} step={0.03} rise={4} /></div>;
        })}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapFlowDef: EffectDef<ScrapFlowParams> = {
  id: "scrap-flow",
  hideControls: ["kDisplay", "kTexture", "kEdge"],
  addedAt: "2026-11-01",
  name: "ScrapFlow",
  description: "手绘流程 · 速写笔记的画法:笔描出一个个不同形状的轮廓再涂色成贴纸,带弯的箭头甩到下一步,当前步涂强调色加星;步数少时节点放大竖排;蛇形、阶梯、下方长纸三版",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "steps",
  demo: { title: "就这么几步" },
  defaults: { ...KIT_DEFAULTS, hand: "", items: "写稿,先把话说清楚|拍摄,一条过|剪辑,留下最好的|发布,看反馈", title: "", note: "", current: 0, layout: "snake", links: "", position: "right", ...TIMES_DEFAULTS, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "items", label: "各步(步骤,说明;用 | 分开,最多 8 步,多的并进最后一步)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "current", label: "当前第几步(0 = 不标)", type: "range", min: 0, max: 8, step: 1, unit: "" },
    { key: "links", label: "箭头上的连接词(所以、于是;用 | 分开,可空,讲因果用)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "蛇形", value: "snake" }, { label: "阶梯", value: "stair" }, { label: "下方长纸(横版)", value: "rail" }, { label: "因果串(竖排,箭头写连接词)", value: "cause" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    TIMES_CONTROL,
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "步骤字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapFlow,
};
