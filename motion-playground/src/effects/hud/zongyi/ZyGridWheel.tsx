import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, fitFs, fitLines, INK, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseRows, prog, ring, safeZone, sizeControl, sizeOf, textUnits, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage, foldRows } from "./kit";

export interface ZyGridWheelParams extends ZyLookParams {
  /** 要点,说明(| 隔开,超过 10 条的并进最后一条) */
  items: string;
  title: string;
  note: string;
  /** 露半个大转盘 / 露半个小转盘 / 只露一角 */
  layout: "edge" | "small" | "corner";
  side: "left" | "right";
  titleSize: number;
  itemSize: number;
  /** 停住那一格撑开多少 */
  spread: number;
  /** 转盘大小 % */
  wheelSize: number;
  /** 转一格隔几秒,0 = 按卡长自动 */
  stepGap: number;
  showPegs: boolean;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const rad = (d: number) => (d * Math.PI) / 180;

/**
 * 大转盘:透明层,转盘露半个在画面边。转一格停一下,指针被钉子拨得直颤,
 * 停住那一格撑开、把旁边的格挤窄,要点放大,说明冒出来。字转到指针前正好摆正。
 */
function ZyGridWheel({ params, playToken }: EffectProps<ZyGridWheelParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const { w: W, h: H } = stage;
  const rows = foldRows(parseRows(params.items).filter((r) => r[0]), 10);
  if (!rows.length) return null;
  const layout = params.layout ?? "edge";
  const onRight = params.side !== "left";
  const mx = (x: number) => (onRight ? x : W - x);
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const titleK = sizeOf(1, params.titleSize);
  const itemK = sizeOf(1, params.itemSize);
  const showEyes = params.showEyes !== false;

  // 几何:圆心都在画外或贴边,指针角 ptr 朝人那边
  const geo = vertical
    ? layout === "corner"
      ? { cx: mx(1100), cy: 1900, R: 820, ptr: onRight ? 225 : 315, head: { x: 60, y: 1090, w: 500 } }
      : layout === "small"
        ? { cx: mx(1120), cy: 1490, R: 410, ptr: onRight ? 180 : 0, head: { x: 60, y: 1200, w: 560 } }
        : { cx: 540, cy: 1960, R: 830, ptr: 270, head: { x: 60, y: 1096, w: 330 } }
    : layout === "corner"
      ? { cx: mx(1940), cy: 1100, R: 700, ptr: onRight ? 225 : 315, head: { x: 1270, y: 200, w: 586 } }
      : layout === "small"
        ? { cx: 960, cy: 1150, R: 430, ptr: 270, head: { x: 1420, y: 800, w: 436 } }
        : { cx: mx(1970), cy: 540, R: 600, ptr: onRight ? 180 : 0, head: { x: 1400, y: 34, w: 456 } };
  const sizeK = (Number(params.wheelSize) || 100) / 100;
  const R = geo.R * sizeK;
  const headX = onRight ? geo.head.x : W - geo.head.x - geo.head.w;
  const headRight = vertical ? !onRight && layout !== "edge" : onRight;

  // 不到 5 格转起来不像转盘:内容重复着排满,停还是只停真实的条数
  const n = rows.length;
  const m = n >= 5 ? n : n * Math.ceil(5 / n);
  const sector = (i: number) => rows[i % n];
  const colors: string[][] = [];
  for (let i = 0; i < m; i++) {
    let pick = look.tile(i);
    for (let k = 1; k < 8; k++) {
      const clash = (i > 0 && pick[0] === colors[i - 1][0]) || (i === m - 1 && pick[0] === colors[0][0]);
      if (!clash) break;
      pick = look.tile(i + k);
    }
    colors.push(pick);
  }

  // 时间:滚进来 → 一格格转 → 滚出去
  const leaveDur = 0.45;
  const intro = 0.55;
  const manual = Number(params.stepGap) || 0;
  const gap = manual > 0 ? manual : Number.isFinite(D) ? Math.max(0.62, (D - intro - leaveDur - 0.3) / n) : 1.2;
  const moveDur = Math.min(0.46, gap * 0.7);
  const leave = leaveOf(leaveDur);
  const inK = eOut(prog(t, 0, intro));
  const outK = eIn(leave);
  let pos = -1.6 * (1 - inK) + outK * 1.6;
  let lastStop = intro;
  for (let i = 1; i < n; i++) {
    const at = intro + (i - 0.3) * gap;
    pos += eBack(prog(t, at, at + moveDur));
    if (t >= at + moveDur) lastStop = at + moveDur;
  }
  const moving = (() => {
    for (let i = 1; i < n; i++) {
      const at = intro + (i - 0.3) * gap;
      if (t >= at && t < at + moveDur) return Math.sin(prog(t, at, at + moveDur) * Math.PI);
    }
    return t < intro ? 1 - inK : 0;
  })();
  const stopTau = t - lastStop;

  // 每格的角宽:离指针近的撑开。从最近的格往外走一圈
  const norm = ((pos % m) + m) % m;
  const base = Math.floor(norm);
  const frac = norm - base;
  const near = (i: number) => {
    const d = Math.abs(i - norm);
    return Math.max(0, 1 - Math.min(d, m - d));
  };
  // 一角只露四分之一,撑太开就看不到相邻的格了
  const spread = (Number(params.spread) || 0) * (layout === "corner" ? 0.35 : 1);
  const widths = Array.from({ length: m }, (_, i) => 1 + spread * near(i) * near(i));
  const scale = 360 / widths.reduce((a, b) => a + b, 0);
  const half = (i: number) => (widths[((i % m) + m) % m] * scale) / 2;
  const offset: number[] = [];
  let walk = -frac * (half(base) + half(base + 1));
  for (let j = 0; j < m; j++) {
    const i = (base + j) % m;
    let o = walk;
    if (o > 180) o -= 360;
    offset[i] = o;
    walk += half(base + j) + half(base + j + 1);
  }

  // 整个转盘沿朝外的方向滑进来
  const out = { x: -Math.cos(rad(geo.ptr)), y: -Math.sin(rad(geo.ptr)) };
  const slide = (1 - inK + outK) * R * 1.1;
  const cx = geo.cx + out.x * slide + dx;
  const cy = geo.cy + out.y * slide + dy;
  const P = (a: number, r: number) => ({ x: cx + r * Math.cos(rad(a)), y: cy + r * Math.sin(rad(a)) });

  const wedge = (a0: number, a1: number, ox: number, oy: number) => {
    const p0 = P(a0, R), p1 = P(a1, R);
    const large = a1 - a0 > 180 ? 1 : 0;
    return `M${f2(cx + ox)} ${f2(cy + oy)}L${f2(p0.x + ox)} ${f2(p0.y + oy)}A${f2(R)} ${f2(R)} 0 ${large} 1 ${f2(p1.x + ox)} ${f2(p1.y + oy)}Z`;
  };
  // 先画没选中的,选中的压在最上面
  const paintOrder = Array.from({ length: m }, (_, i) => i).sort((a, b) => near(a) - near(b));
  const popOf = (i: number) => near(i) * R * 0.05 * (1 + ring(stopTau, 18, 7) * 0.5);

  // 指针:被钉子拨一下,停住后颤
  const flap = moving * 16 * Math.sin(t * 34) + ring(stopTau, 26, 7) * 14;
  const pTip = R - R * 0.03;
  const pBase = R + 52;
  const ptrCos = Math.cos(rad(geo.ptr)), ptrSin = Math.sin(rad(geo.ptr));
  const ptrAt = { x: cx + pBase * ptrCos, y: cy + pBase * ptrSin };
  const ptrK = t < 0.3 ? 0 : eBack(prog(t, 0.3, 0.56)) * (1 - outK);
  // 指针就是节目组:墨黑小胶囊带个尖,眼睛长在胶囊上。颜色不跟格子撞
  const pointer = `M${f2(pTip - pBase)} 0L-24 -30H-14A44 44 0 0 1 72 0A44 44 0 0 1 -14 30H-24Z`;

  const lands = [intro, ...Array.from({ length: Math.max(0, n - 1) }, (_, i) => intro + (i + 0.7) * gap)].map(f2).join(",");
  const headK = t < 0.2 ? 0 : eBack(prog(t, 0.2, 0.46)) * (1 - outK);
  const titleFs = title ? fitFs(title, geo.head.w - 40, 62 * titleK, 26, 1.2) : 0;
  const noteFs = note ? Math.min(34, (geo.head.w - 40) / (textUnits(note) + 1.2)) : 0;

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <svg className="zy-arrow zy-mat" viewBox={`0 0 ${W} ${H}`} aria-hidden>
          <circle cx={cx} cy={cy} r={R + 16} fill={look.panel} />
          {paintOrder.map((i) => {
            const half0 = (widths[i] * scale) / 2;
            const a = geo.ptr + offset[i];
            const pop = popOf(i);
            return <MatShape key={i} d={wedge(a - half0, a + half0, pop * Math.cos(rad(a)), pop * Math.sin(rad(a)))} fill={colors[i][0]} look={look} viewScale={1} glossK={0.4} />;
          })}
          <circle cx={cx} cy={cy} r={R * 0.14} fill={look.panel} />
          {params.showPegs !== false && Array.from({ length: m }, (_, i) => {
            const a = geo.ptr + offset[i] + (widths[i] * scale) / 2;
            const p = P(a, R + 6);
            return <circle key={i} cx={p.x} cy={p.y} r={11} fill={look.line} />;
          })}
          <circle className="zy-tip" cx={cx} cy={cy} r={R} data-drag-x="textDX" data-drag-y="textDY" />
        </svg>

        {Array.from({ length: m }, (_, i) => i).map((i) => {
          const r = sector(i);
          const k = near(i);
          const o = offset[i];
          if (Math.abs(o) > 118) return null;
          const a = geo.ptr + o;
          const pop = popOf(i);
          const rT = R * 0.6;
          const c = P(a, rT + pop);
          const halfAng = Math.min(70, (widths[i] * scale) / 2);
          const chord = 2 * rT * Math.sin(rad(halfAng));
          const bigW = R * 0.7, bigH = Math.min(R * 0.74, chord * 0.86);
          const sub = r.slice(1).join(",");
          const point = fitLines(r[0], bigW, sub ? bigH * 0.5 : bigH, 92 * titleK, 26, Math.min(3, Math.ceil(textUnits(r[0]) / 4)));
          const subFit = sub ? fitLines(sub, bigW, bigH * 0.42, 54 * itemK, 22, 3) : null;
          // 没选中的格:字沿半径读时看格宽定行高,沿切线读时看格宽定字宽
          const idleChord = 2 * rT * Math.sin(rad((scale * 0.5)));
          const radial = Math.abs(Math.cos(rad(geo.ptr))) > 0.9;
          const widest = Math.max(...point.lines.map((l) => textUnits(l)), 0.5);
          const idleFs = Math.max(24, Math.min(54 * titleK, point.fs, radial ? idleChord * 0.8 / (point.lines.length * 1.2) : idleChord * 0.86 / widest, R * (radial ? 0.56 : 0.5) / widest));
          const textScale = idleFs / point.fs + (1 - idleFs / point.fs) * k;
          const subH = subFit ? subFit.lines.length * subFit.fs * 1.24 + point.fs * 0.2 : 0;
          return (
            <div key={i} className="zy-gw-label" style={{ left: c.x, top: c.y, color: colors[i][1], transform: `translate(-50%,-50%) rotate(${f2(o)}deg) scale(${f2(textScale)})` }}>
              <div className="zy-big" style={{ fontSize: point.fs, lineHeight: 1.12, textAlign: "center", transform: `translateY(${f2(-subH * 0.5 * k)}px)` }}>
                {point.lines.map((l, li) => <div key={li} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                {subFit && k > 0.02 && (
                  <div className="zy-gw-sub" style={{ fontSize: subFit.fs, opacity: f2(prog(k, 0.55, 1)), transform: `translateX(-50%) translateY(${f2((1 - k) * 16)}px)` }}>
                    {subFit.lines.map((l, li) => <div key={li} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </ZyClip>

      <svg className="zy-arrow zy-mat" viewBox={`0 0 ${W} ${H}`} aria-hidden style={{ pointerEvents: "none" }}>
        <g transform={`translate(${f2(ptrAt.x)} ${f2(ptrAt.y)}) rotate(${f2(geo.ptr + flap)}) scale(${f2(ptrK)})`}>
          <MatShape d={pointer} fill={INK} look={look} viewScale={1} />
        </g>
      </svg>
      {showEyes && ptrK > 0 && (
        <div style={{ position: "absolute", left: ptrAt.x + ptrCos * 28, top: ptrAt.y + ptrSin * 28, fontSize: 34, transform: `translate(-50%,-50%) scale(${f2(ptrK)})` }}>
          <Eyes
            lid={Math.max(0.2, blinkAt(t, intro + 0.5, 1.9))}
            gx={-ptrCos * 0.22 * (1 - moving) + moving * 0.2 * Math.sin(t * 9)}
            gy={-ptrSin * 0.22 * (1 - moving)}
          />
        </div>
      )}

      {(title || note) && (
        <div className="zy-gw-head" style={{ left: headX, top: geo.head.y, width: geo.head.w, alignItems: headRight ? "flex-end" : "flex-start", transform: `scale(${f2(headK)})`, transformOrigin: headRight ? "100% 0" : "0 0" }}>
          {title && (
            <div className="zy-big zy-surface" style={{ fontSize: titleFs, background: look.panel, color: look.panelInk, padding: "0.26em 0.56em", borderRadius: "0.4em", whiteSpace: "nowrap", transform: `rotate(${f2((onRight ? -2 : 2) + look.jit(1) * 2)}deg)` }}>
              {title}
            </div>
          )}
          {note && (
            <div className="zy-crew" style={{ fontSize: noteFs, padding: "0.3em 0.7em", margin: "0.5em 0 0" }}>{note}</div>
          )}
        </div>
      )}
    </ZyStage>
  );
}

export const zyGridWheelDef: EffectDef<ZyGridWheelParams> = {
  id: "zy-grid-wheel",
  // 这张卡的块是自己画的专属外形,通用「块的形状」和「歪斜程度」接不上,面板收起
  hideControls: ["shapeSet", "tilt"],
  addedAt: "2026-11-01",
  name: "ZyGridWheel",
  description: "大转盘 · 叠加版,转盘露半个在画面边,转一格停一下,指针被钉子拨得直颤,停住那格撑开、要点放大、说明冒出来;也能换小转盘或只露一角",
  tags: ["环绕循环", "逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "points",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "省时间,不用从头学|省钱,按需付费|好上手,照着做就行|能复用,下次直接套",
    title: "",
    note: "",
    layout: "edge",
    side: "right",
    titleSize: 100,
    itemSize: 100,
    spread: 1.6,
    wheelSize: 100,
    stepGap: 0,
    showPegs: true,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyGridWheelParams,
  controls: [
    { key: "items", label: "要点(要点,说明;| 隔开,超过 10 条的并进最后一条)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "怎么摆", type: "select",
      options: [{ label: "露半个大转盘", value: "edge" }, { label: "露半个小转盘", value: "small" }, { label: "只露一角", value: "corner" }],
    },
    {
      key: "side", label: "放人的哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    sizeControl("titleSize", "要点字号"),
    sizeControl("itemSize", "说明字号"),
    { key: "spread", label: "停住那格撑开多少", type: "range", min: 0, max: 3, step: 0.1, unit: "" },
    { key: "wheelSize", label: "转盘大小", type: "range", min: 70, max: 110, step: 1, unit: "%" },
    { key: "stepGap", label: "转一格隔几秒(0 = 按卡长自动)", type: "range", min: 0, max: 3, step: 0.1, unit: "秒" },
    { key: "showPegs", label: "边上的钉子", type: "toggle" },
    { key: "showEyes", label: "节目组的眼睛", type: "toggle" },
    ...moveControls("text", "转盘"),
  ],
  Component: ZyGridWheel,
};
