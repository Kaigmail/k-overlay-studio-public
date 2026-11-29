import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { compareCardNumbers } from "../../cardNumber";
import { clipEm, eBack, eIn, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, listItems, prog, resolveKit, ScrapBlock, ScrapStage, useScrapClock, type Kit, type ScrapHand } from "./kit";

export interface ScrapVersusParams extends Record<string, unknown> {
  hand: ScrapHand;
  nameA: string;
  nameB: string;
  title: string;
  pointsA: string;
  pointsB: string;
  valueA: string;
  valueB: string;
  verdict: string;
  /** 偏向:没有数也要表达看重哪边,天平往这边沉、这张吊牌上色。写了就优先于数字 */
  lean: "" | "A" | "B";
  /** 版式:铅笔天平 / 两根绳各吊一张,数大的吊得低 */
  layout: "scale" | "hang";
  position: "left" | "right";
  /** 逐条秒数:两边各自开始落的秒(A|B)。空 = 依次落 */
  times: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

/** 弹簧回到目标:从 from 晃着到 to */
const spring = (from: number, to: number, tau: number) => to + (from - to) * Math.exp(-3.4 * tau) * Math.cos(10 * tau);

type TagData = { name: string; value: string; points: string[]; h: number; fsName: number; fsVal: number; fsPt: number };
function tagOf(name: string, value: string, pts: string, w: number, is: number): TagData {
  const inner = w - 44;
  const fsName = Math.max(28, Math.min(38 * is, inner / Math.max(1, emW(name) * 1.06)));
  const fsVal = Math.max(40, Math.min(92 * is, inner / Math.max(1, emW(value) * 1.08)));
  const points = listItems(pts, 3);
  const fsPt = Math.max(26, Math.min((value ? 28 : 38) * is, value ? 30 : 42)); // 没有数时要点就是主角
  const h = 62 + fsName * 1.3 + (value ? fsVal * 1.12 : 0) + points.length * (fsPt * 1.3 + 2) + 20;
  return { name, value, points, h, fsName, fsVal, fsPt };
}

function Tag({ d, w, col, k, kit }: { d: TagData; w: number; col: string; k: number; kit: Kit }) {
  const ink = kit.on(col);
  const inner = w - 44;
  return (
    <div className="skb-vs-tag" style={{ width: w, height: d.h, background: col, color: ink, clipPath: `polygon(${f2(w * 0.2)}px 0, ${f2(w * 0.8)}px 0, ${w}px 44px, ${w}px 100%, 0 100%, 0 44px)` }}>
      <i className="skb-vs-hole" />
      <div className="skb-vs-name" style={{ fontSize: d.fsName }}>{clipEm(d.name, inner / (d.fsName * 1.06))}</div>
      {d.value && <div className="skb-vs-val" style={{ fontSize: d.fsVal, opacity: f2(k), transform: `scale(${f2(0.7 + 0.3 * k)})` }}>{clipEm(d.value, inner / (d.fsVal * 1.08))}</div>}
      {d.points.map((p, i) => <div key={i} className="skb-vs-pt" style={{ fontSize: d.fsPt }}>{clipEm(p, inner / (d.fsPt * 1.06))}</div>)}
    </div>
  );
}

/** 数字对照:一支铅笔当天平横梁,两张吊牌先后挂上去,数大的那头沉下去,晃两下才停;退场绳断、吊牌掉走 */
function ScrapVersus({ params, playToken }: EffectProps<ScrapVersusParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const hang = params.layout === "hang";
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const W = v ? 960 : 660;
  const tagW = v ? 400 : 286;
  const nameA = String(params.nameA ?? "").trim(), nameB = String(params.nameB ?? "").trim();
  const vA = String(params.valueA ?? "").trim(), vB = String(params.valueB ?? "").trim();
  const a = tagOf(nameA, vA, String(params.pointsA ?? ""), tagW, is), b = tagOf(nameB, vB, String(params.pointsB ?? ""), tagW, is);
  // 单位不同又换算不了(3 天 vs 30 个):不判输赢,天平放平
  const cmp = compareCardNumbers(vA, vB);
  const force = params.lean === "A" ? 1 : params.lean === "B" ? -1 : 0;
  const has = force !== 0 || (!!cmp && (cmp.a !== 0 || cmp.b !== 0));
  const diff = !force && cmp && has ? (cmp.a - cmp.b) / Math.max(Math.abs(cmp.a), Math.abs(cmp.b)) : 0;
  const lean = force ? force * 0.9 : diff ? Math.sign(diff) * (0.5 + 0.5 * Math.abs(diff)) : 0; // 正数 = A 沉
  const beamL = W - tagW; // 两个挂点的距离
  const maxDeg = v ? 8 : 10;
  const finalDeg = -lean * maxDeg; // 屏幕坐标:逆时针(负)左端下沉

  const title = String(params.title ?? "").trim(), verdict = String(params.verdict ?? "").trim();
  const titleF = flowRows([title], W - 120, 90, 40 * ts, 28, 1.2);
  const titleRows = title ? titleF.blocks[0] : [];
  const titleH = titleRows.length ? titleRows.length * titleF.fs * 1.2 + 30 : 0;
  const verdictF = flowRows([verdict], W - 80, 90, 40 * is, 28, 1.22);
  const verdictRows = verdict ? verdictF.blocks[0] : [];
  const verdictH = verdictRows.length ? verdictRows.length * verdictF.fs * 1.22 + 34 : 0;
  const pivotY = titleH + (v ? 60 : 96);
  const swingRoom = (beamL / 2) * Math.sin((maxDeg * Math.PI) / 180);
  const lenBase = 34;
  const extra = hang && has ? 120 : 0;
  const tagsBottom = pivotY + swingRoom + lenBase + extra + Math.max(a.h, b.h) + 20;
  const H = tagsBottom + verdictH;
  const X = v ? (stage.w - W) / 2 : right ? stage.w - W - 44 : 44;
  const Y = v ? Math.min(1090, stage.h - H - 240) : Math.max(30, stage.h - H - 40);

  // 定时:times 写两边各自开始落的秒(A|B),念到哪边挂哪边
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, 2, (i) => (i ? 0.5 : 0.06));
  const landA = ats[0] + 0.28, landB = ats[1] + 0.28;
  const doneAt = landB + 0.72;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, doneAt + 0.6);
  const ex = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.34, clock.D - 0.02) : 0;
  const midDeg = -maxDeg * 0.8; // 只挂了 A:先往 A 沉
  const deg = hang ? 0 : t < landA ? 0 : t < landB ? spring(0, midDeg, t - landA) : spring(midDeg, finalDeg, t - landB);
  const rad = (deg * Math.PI) / 180;
  const cx = W / 2;
  const endA = { x: cx - (Math.cos(rad) * beamL) / 2, y: pivotY - (Math.sin(rad) * beamL) / 2 };
  const endB = { x: cx + (Math.cos(rad) * beamL) / 2, y: pivotY + (Math.sin(rad) * beamL) / 2 };
  const hangTop = v ? -30 : -Y - 20; // 吊绳版从画面顶上垂下来(相对这块)
  const topOf = (e: { x: number; y: number }, isA: boolean) => (hang ? pivotY + lenBase + (has ? (isA ? Math.max(0, lean) : Math.max(0, -lean)) * extra : extra / 2) : e.y + lenBase);
  const swingOf = (land: number) => (t < land ? 0 : Math.exp(-2.8 * (t - land)) * Math.cos(7.5 * (t - land)) * (hang && !v ? 2.5 : 5)); // 横版吊绳长,摆角大了尾巴扫到脸
  const dropOf = (land: number) => (1 - eOut(prog(t, land - 0.28, land))) * (v ? stage.h - Y + 200 : -(Y + 900));
  const fall = (o: number) => eIn(prog(ex, o, o + 0.6)) * (stage.h - Y + 240);
  const beamK = eBack(prog(t, 0, 0.24));
  const beamOut = eIn(prog(ex, 0.35, 1));
  const valKA = eOut(prog(t, landA + 0.05, landA + 0.3)), valKB = eOut(prog(t, landB + 0.05, landB + 0.3));
  const verdictAt = doneAt - 0.25;
  const outK = prog(ex, 0, 0.3);
  // 写了偏向:看重的那张上强调色,另一张退成纸色且压暗,不看数字也能一眼看出取舍
  const colA = force > 0 ? kit.accent2 : kit.sheet, colB = force > 0 ? kit.sheet : kit.accent2;
  const dimOf = (isA: boolean) => (force && (isA ? force < 0 : force > 0) ? 0.72 : 1);

  const renderTag = (d: TagData, e: { x: number; y: number }, isA: boolean) => {
    const land = isA ? landA : landB;
    const top = topOf(e, isA);
    const off = isA ? 0 : 0.14;
    const fy = fall(off);
    const stringTop = hang ? hangTop : e.y;
    const px = hang ? (isA ? tagW / 2 + 8 : W - tagW / 2 - 8) : e.x;
    const col = isA ? colA : colB;
    if (t < land - 0.28) return null;
    return (
      <div key={isA ? "a" : "b"} style={{ position: "absolute", left: px, top: 0, width: 0, height: 0, transformOrigin: `0 ${f2(stringTop)}px`, transform: `rotate(${f2(swingOf(land))}deg) translateY(${f2(dropOf(land))}px)` }}>
        {fy <= 0 && <i className="skb-vs-string" style={{ top: stringTop, height: top + 26 - stringTop }} />}
        {hang && v && <i className="skb-vs-tape" style={{ top: stringTop - 16 }} />}
        <div style={{ position: "absolute", left: -tagW / 2, top, transform: `translateY(${f2(fy)}px) rotate(${f2((isA ? -1 : 1) * (fy / 40))}deg)`, filter: "drop-shadow(0 8px 10px rgba(20,14,6,.34))", opacity: dimOf(isA) }}>
          <Tag d={d} w={tagW} col={col} k={isA ? valKA : valKB} kit={kit} />
        </div>
      </div>
    );
  };

  return (
    <ScrapStage kit={kit} lands={f2(landB)} itemLands={[landA, landB]} className="skb-vs" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} bleed={v ? 30 : 0}>
        {title && <div className="skb-slip" style={{ position: "absolute", left: "50%", top: 0, fontSize: titleF.fs, opacity: t <= 0 || outK >= 1 ? 0 : 1, transform: `translateX(-50%) rotate(${f2(kit.rot(-1, 1))}deg)` }}>
          {titleRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={0.04} step={0.02} rise={5} /></div>)}
        </div>}
        {renderTag(a, endA, true)}
        {renderTag(b, endB, false)}
        {!hang && beamK > 0 && (
          <div style={{ position: "absolute", left: cx, top: pivotY, width: 0, height: 0, transform: `translateY(${f2(beamOut * (v ? stage.h - Y : -(Y + pivotY + 80)))}px) scale(${f2(beamK)})` }}>
            <i className="skb-vs-string" style={{ top: -(titleH ? pivotY - titleH + 4 : pivotY + Y * (v ? 0 : 1)), height: titleH ? pivotY - titleH + 4 : pivotY + Y * (v ? 0 : 1) }} />
            <div className="skb-vs-beam" style={{ width: beamL + 60, left: -(beamL + 60) / 2, transform: `rotate(${f2(deg)}deg)` }}>
              <i className="skb-vs-beam-wood" /><i className="skb-vs-beam-lead" />
            </div>
            <i className="skb-vs-pin" />
          </div>
        )}
        {verdict && <div className="skb-vs-verdict" style={{ top: tagsBottom + 2, fontSize: verdictF.fs, background: kit.accent, color: kit.on(kit.accent), opacity: t < verdictAt || outK >= 1 ? 0 : 1, transform: `translateX(-50%) rotate(${f2(kit.rot(-1.2, 5))}deg)`, clipPath: `inset(-10px ${f2(outK * 100)}% -10px 0)` }}>
          {verdictRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={verdictAt + i * 0.14} step={0.025} rise={5} /></div>)}
        </div>}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapVersusDef: EffectDef<ScrapVersusParams> = {
  id: "scrap-versus",
  hideControls: ["kDisplay", "kTexture", "kEdge"],
  addedAt: "2026-11-01",
  name: "ScrapVersus",
  description: "数字对照 · 一支铅笔当天平横梁,两张吊牌先后挂上去,数大的那头沉下去(没数时用「偏向」指定),晃两下才停;也可两根绳各吊一张",
  tags: ["对撞并置"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "versus",
  demo: { valueA: "3 天", valueB: "2 小时", verdict: "省下的都是时间" },
  defaults: { ...KIT_DEFAULTS, hand: "", nameA: "以前", nameB: "现在", title: "", pointsA: "", pointsB: "", valueA: "", valueB: "", verdict: "", lean: "", layout: "scale", position: "right", ...TIMES_DEFAULTS, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "nameA", label: "左边的名字", type: "text" },
    { key: "nameB", label: "右边的名字", type: "text" },
    { key: "valueA", label: "左边的数(可空;单位相同或能换算才判往哪沉,否则放平)", type: "text" },
    { key: "valueB", label: "右边的数(可空)", type: "text" },
    { key: "pointsA", label: "左边要点(可空,用 | 分开,最多 3 条)", type: "text" },
    { key: "pointsB", label: "右边要点(可空)", type: "text" },
    { key: "lean", label: "偏向(没有数也能表达看重哪边)", type: "select", options: [{ label: "不偏", value: "" }, { label: "看重左边", value: "A" }, { label: "看重右边", value: "B" }] },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "verdict", label: "结论(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "铅笔天平", value: "scale" }, { label: "两根吊绳", value: "hang" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "内容字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    TIMES_CONTROL,
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapVersus,
};
