import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { withUnit } from "../../cardNumber";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, moveControls, moveDefaults, prog, ring, textUnits, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage,
  sizeOf, wrapStyle, foldRank, parseRankRows } from "./kit";

export interface ZyRankPodiumParams extends ZyLookParams {
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 领奖台 / 贴角楼梯 / 贴边伸出来的搁板 */
  layout: "podium" | "stairs" | "ledge";
  side: "left" | "right";
  titleSize: number;
  stageSize: number;
  /** 每个名字隔多久开始跳 */
  gap: number;
  /** 第一名砸下来有多狠 */
  slam: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const HOP = 0.19;
type Pt = { x: number; y: number };

/** 蹦上领奖台:名字块从地上一级级蹦上去,第一名最后高高跳起砸下,把别人和台子都震起来 */
function ZyRankPodium({ params, playToken }: EffectProps<ZyRankPodiumParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const parsed = parseRankRows(params.items);
  if (!parsed.length) return null;
  const rows = foldRank([...parsed].sort((a, b) => b.v - a.v || a.i - b.i), 5);
  const n = rows.length;
  const title = (params.title ?? "").trim();
  const unit = (params.unit ?? "").trim();
  const note = (params.note ?? "").trim();
  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "podium";
  const onRight = params.side === "right";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const sizeK = (Number(params.stageSize) || 100) / 100;
  const slamK = Math.max(0.2, Number(params.slam) || 1);
  const margin = vertical ? 60 : 64;
  const base = (vertical ? 1640 : 1040) + dy;
  const X = (v: number) => (onRight ? stage.w - v : v) + dx;

  // 每一名站的地方:x 是中心,top 是脚下,w 是台子宽
  const maxVal = Math.max(...rows.map((r) => r.v), 1);
  let cols: { x: number; top: number; w: number; h: number; bar: number }[];
  let cw: number;
  let entry: Pt;
  const routes: number[][] = [];
  if (layout === "ledge") {
    const space = Math.min(vertical ? 170 : 200, (vertical ? 560 : 860) / n) * sizeK;
    cw = (vertical ? 900 : 560) * sizeK;
    const barH = space * 0.36;
    cols = rows.map((r, i) => {
      const len = cw * lerp(0.42, 1, r.v > 0 ? r.v / maxVal : (n - i) / n);
      const top = base - (n - 1 - i) * space - barH;
      return { x: X(len - Math.min(len * 0.2, 80)), top, w: len, h: barH, bar: len };
    });
    entry = { x: cols[n - 1].x, y: stage.h + 120 };
    rows.forEach((_, r) => routes.push(Array.from({ length: n - r }, (_, k) => n - 1 - k)));
  } else if (layout === "stairs") {
    cw = Math.min(vertical ? 300 : 230, (vertical ? 960 : 760) / n) * sizeK;
    const maxH = (vertical ? 450 : 520) * sizeK;
    cols = rows.map((_, r) => {
      const h = lerp(maxH, maxH * 0.18, n > 1 ? r / (n - 1) : 0);
      return { x: X(margin + cw * (r + 0.5)), top: base - h, w: cw, h, bar: 0 };
    });
    entry = { x: X(margin + cw * (n + 0.5)), y: base + 200 };
    rows.forEach((_, r) => routes.push(Array.from({ length: n - r }, (_, k) => n - 1 - k)));
  } else {
    const order = ({ 1: [0], 2: [1, 0], 3: [1, 0, 2], 4: [3, 1, 0, 2], 5: [3, 1, 0, 2, 4] } as Record<number, number[]>)[n];
    cw = Math.min(vertical ? 300 : 210, (vertical ? 960 : 620) / n) * sizeK;
    const maxH = (vertical ? 370 : 300) * sizeK;
    const heightOf = (r: number) => maxH * (1 - r * (n > 3 ? 0.17 : 0.26));
    const leftX = vertical ? (stage.w - n * cw) / 2 : margin;
    const slot = order.map((r, i) => ({ r, x: leftX + cw * (i + 0.5) }));
    cols = rows.map((_, r) => {
      const h = heightOf(r);
      const s = slot.find((o) => o.r === r)!;
      return { x: vertical ? s.x + dx : X(s.x), top: base - h, w: cw, h, bar: 0 };
    });
    entry = { x: vertical ? slot[0].x - cw + dx : X(leftX - cw), y: base + 200 };
    rows.forEach((_, r) => {
      const at = order.indexOf(r);
      routes.push(order.slice(0, at + 1));
    });
  }

  // 名字块大小:最长的名字也要放得下
  const longest = Math.max(...rows.map((r) => textUnits(r.name)), 2);
  const room = layout === "ledge" ? (vertical ? 400 : 360) : cw * 0.94;
  const nameFs = Math.max(30, Math.min(sizeOf(64, params.titleSize) * (vertical ? 1.2 : 1), room / (longest + 0.8)));
  const blockH = nameFs * 1.5;

  // 时间表:从最后一名开始跳,第一名压轴
  const gap = Math.max(0.1, Number(params.gap) || 0.34);
  const columnsIn = 0.36;
  const startOf = (r: number) => columnsIn + (n - 1 - r) * gap;
  const windup = 0.34;
  const arrive = (r: number) => startOf(r) + routes[r].length * HOP + (r === 0 ? windup : 0);
  const slamAt = arrive(0);
  const tauSlam = t - slamAt;
  const lands = rows.map((_, r) => arrive(r)).sort((a, b) => a - b).map(f2).join(",");
  const out = eIn(leaveOf(0.34));
  const outY = out * (stage.h - base + (vertical ? 760 : 700));
  const shake = tauSlam > 0 ? Math.exp(-tauSlam * 13) * Math.sin(tauSlam * 42) * 13 * slamK : 0;
  const quake = (i: number) => (tauSlam > 0 ? Math.abs(Math.sin(tauSlam * 10 + i * 0.5)) * Math.exp(-tauSlam * 5) : 0) * slamK;

  const bodyAt = (r: number) => {
    const stations: Pt[] = [entry, ...routes[r].map((k) => ({ x: cols[k].x, y: cols[k].top }))];
    const s = t - startOf(r);
    if (s < 0) return null;
    const hopsN = stations.length - 1;
    const big = r === 0;
    const normalHops = big ? hopsN - 1 : hopsN;
    let pos: Pt = stations[hopsN];
    let lastLand = arrive(r);
    let stretch = 0;
    let flying = false;
    if (s < normalHops * HOP) {
      const idx = Math.floor(s / HOP);
      const k = (s - idx * HOP) / HOP;
      const a = stations[idx];
      const b = stations[idx + 1];
      pos = { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) - blockH * 0.9 * 4 * k * (1 - k) };
      lastLand = startOf(r) + idx * HOP;
      stretch = Math.sin(k * Math.PI) * 0.12;
    } else if (big && s < normalHops * HOP + HOP + windup) {
      // 第一名最后一跳:蹲一下蓄力,高高跳起,再砸下来
      const a = stations[hopsN - 1];
      const b = stations[hopsN];
      const k = (s - normalHops * HOP) / (HOP + windup);
      const up = k < 0.55 ? eOut(k / 0.55) : 1 - eIn((k - 0.55) / 0.45);
      const peakY = Math.min(a.y, b.y) - (vertical ? 460 : 420) * slamK;
      const ground = lerp(a.y, b.y, k < 0.55 ? 0 : (k - 0.55) / 0.45);
      pos = { x: lerp(a.x, b.x, eOut(k)), y: lerp(ground, peakY, up) };
      flying = true;
      stretch = k > 0.55 ? 0.22 : 0.1;
    }
    const tauLand = t - lastLand;
    const sq = !flying && tauLand > 0 ? ring(tauLand, 24, 9) * (big && tauSlam > 0 ? 0.32 : 0.18) : 0;
    return { sq, stretch, x: pos.x, y: pos.y, settled: t >= arrive(r) };
  };

  const stageCols = cols.map((c, r) => {
    const inP = eBack(prog(t, 0.02 + r * 0.03, columnsIn - 0.04 + r * 0.03));
    const jolt = quake(r) * 16 * (r === 0 ? 0 : 0.6);
    const isFirst = r === 0;
    const [firstBg, firstFg] = look.tileNot(look.panel, 0);
    const bg = isFirst ? firstBg : look.panel;
    const fg = isFirst ? firstFg : look.panelInk;
    const rankFs = layout === "ledge" ? Math.min(c.h * 0.74, 60) : Math.min(c.w * 0.5, c.h * 0.46, nameFs * 1.6);
    const raw = rows[r].raw;
    const showV = withUnit(raw, rows[r].num, unit);
    if (layout === "ledge") {
      return (
        <div
          key={r}
          className="zy-panel zy-surface zy-big"
          style={{
            top: c.top + outY, height: c.h, width: c.bar, flexDirection: "row", gap: "0.5em", justifyContent: onRight ? "flex-start" : "flex-end",
            ...(onRight ? { right: -dx } : { left: dx }),
            fontSize: rankFs, background: bg, color: fg, padding: "0 0.6em", boxSizing: "border-box",
            borderRadius: onRight ? `${f2(c.h / 2)}px 0 0 ${f2(c.h / 2)}px` : `0 ${f2(c.h / 2)}px ${f2(c.h / 2)}px 0`,
            whiteSpace: "nowrap", transformOrigin: onRight ? "100% 50%" : "0 50%",
            transform: `translateY(${f2(-jolt * 0.6)}px) scaleX(${f2(inP)}) rotate(${f2(look.jit(r, 3) * 0.8)}deg)`,
          }}
        >
          {onRight && <span style={{ fontSize: "0.72em" }}>{r + 1}</span>}
          {showV && <span style={{ fontSize: "0.72em" }}>{showV}</span>}
          {!onRight && <span style={{ fontSize: "0.72em" }}>{r + 1}</span>}
        </div>
      );
    }
    return (
      <div
        key={r}
        className="zy-panel zy-surface zy-big"
        style={{
          left: c.x - c.w / 2 + 2, top: c.top + outY, width: c.w - 4, height: c.h, background: bg, color: fg, borderRadius: `${f2(c.w * 0.1)}px ${f2(c.w * 0.1)}px 0 0`,
          fontSize: rankFs, lineHeight: 1.04, transformOrigin: "50% 100%", opacity: inP > 0 ? 1 : 0,
          transform: `translateY(${f2(-jolt)}px) scaleY(${f2(inP)}) rotate(${f2(look.jit(r, 3) * 0.6)}deg)`,
        }}
      >
        <span>{r + 1}</span>
        {showV && <span style={{ fontSize: Math.max(26, Math.min(rankFs * 0.5, (c.w * 0.9) / Math.max(textUnits(showV), 1))), whiteSpace: "nowrap", marginTop: "0.1em" }}>{showV}</span>}
      </div>
    );
  });

  const blocks = rows.map((row, r) => {
    const b = bodyAt(r);
    if (!b) return null;
    const isFirst = r === 0;
    const [bg, fg] = isFirst ? look.tileNot(look.tileNot(look.panel, 0)[0], 1) : look.tileNot(look.panel, r);
    const size = nameFs * (isFirst ? 1.14 : 1);
    // 超限并进来的那条很长:限宽折行,不压台阶、不出画
    const w = Math.min((textUnits(row.name) + 0.8) * size, Math.max(room * 1.3, 260));
    const nameLines = Math.ceil((textUnits(row.name) * size) / Math.max(40, w - size * 0.7));
    const h = nameLines > 1 ? nameLines * size * 1.14 + size * 0.36 : size * 1.5;
    const kicked = !isFirst ? quake(r) * (vertical ? 170 : 150) : 0;
    const joltCol = b.settled ? quake(r) * 16 * 0.6 : 0;
    const rest = (r % 2 ? 2.4 : -2.4) * look.tilt + look.jit(r, 5) * 3.5;
    const twist = !isFirst && kicked > 2 ? Math.sin(tauSlam * 13 + r) * 9 : 0;
    const stretchY = 1 + b.stretch - b.sq;
    const stretchX = 1 - b.stretch * 0.6 + b.sq;
    const eyeSize = Math.max(22, size * 0.32);
    return (
      <div
        key={r}
        className="zy-panel zy-surface zy-big"
        data-drag-x="textDX"
        data-drag-y="textDY"
        style={{
          left: b.x - w / 2, top: b.y - h + outY - joltCol - kicked, width: w, height: h, fontSize: size, background: bg, color: fg, borderRadius: size * 0.34, whiteSpace: nameLines > 1 ? "normal" : "nowrap", lineHeight: nameLines > 1 ? 1.14 : undefined, transformOrigin: "50% 100%",
          zIndex: isFirst ? 6 : 5 - r,
          transform: `rotate(${f2(rest + twist)}deg) scale(${f2(stretchX * (1 - out))},${f2(stretchY * (1 - out))})`,
        }}
      >
        {row.name}
        {isFirst && params.showEyes !== false && (
          <span className="zy-ns-eyes" style={{ top: -eyeSize * 1.1, left: "50%", marginLeft: -eyeSize * 1.2 }}>
            <Eyes lid={Math.max(0.12, blinkAt(t, slamAt + 0.9, 2.4))} gx={0} gy={tauSlam > 0 ? 0.12 : -0.14} style={{ fontSize: eyeSize }} />
          </span>
        )}
      </div>
    );
  });

  // 砸下来时炸一圈
  const rayP = tauSlam > 0 ? prog(tauSlam, 0, 0.36) : 0;
  const rays = rayP > 0 && rayP < 1 ? (
    <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
      {Array.from({ length: 9 }, (_, i) => {
        const a = -Math.PI + (i / 8) * Math.PI;
        const r0 = nameFs * 1.7 + eOut(rayP) * 60;
        const r1 = r0 + 60 * (1 - rayP);
        const c = cols[0];
        return <path key={i} className="zy-ray" d={`M${f2(c.x + r0 * Math.cos(a))} ${f2(c.top + r0 * Math.sin(a))}L${f2(c.x + r1 * Math.cos(a))} ${f2(c.top + r1 * Math.sin(a))}`} />;
      })}
    </svg>
  ) : null;

  const titleSize = Math.max(32, nameFs * 0.62);
  const titleIn = eBack(prog(t, 0.12, 0.36));
  const noteIn = eBack(prog(t, slamAt + 0.2, slamAt + 0.44));
  const topY = Math.min(...cols.map((c) => c.top));
  const headY = topY - blockH * 1.14 - nameFs * 0.46 - titleSize * 1.9;
  const span = cols.reduce((m, c) => Math.max(m, Math.abs(c.x - X(0)) + c.w / 2), 0);

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translateX(${f2(shake)}px)` }}>
          {stageCols}
          {rays}
          {blocks}
        </div>
      </ZyClip>
      {title && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, top: headY, fontSize: titleSize, padding: "0.26em 0.66em", ...wrapStyle(vertical ? stage.w - 120 : 720),
            ...(onRight ? { right: margin - dx } : { left: margin + dx }),
            opacity: titleIn > 0 ? 1 : 0,
            transform: `rotate(${f2((onRight ? 1.5 : -1.5) * look.tilt + look.jit(8) * 2)}deg) scale(${f2(titleIn * (1 - out))})`,
          }}
        >
          {title}
        </div>
      )}
      {note && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, fontSize: titleSize * 0.86, padding: "0.26em 0.66em", ...wrapStyle(vertical ? stage.w - 120 : 720),
            top: layout === "stairs" ? base - titleSize * 3 : title ? headY - titleSize * 1.5 : headY,
            ...(layout === "stairs" && !vertical
              ? (onRight ? { right: margin + span + 20 - dx } : { left: margin + span + 20 + dx })
              : (onRight ? { right: margin - dx } : { left: margin + dx })),
            opacity: noteIn > 0 ? 1 : 0,
            transform: `rotate(${f2(1.5 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(noteIn * (1 - out))})`,
          }}
        >
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zyRankPodiumDef: EffectDef<ZyRankPodiumParams> = {
  id: "zy-rank-podium",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyRankPodium",
  description: "蹦上领奖台 · 名字块一级级蹦上台子,第一名最后高高跳起砸下来,把别人和台子全震飞",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "rank",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "方案一,92|方案二,78|方案三,61",
    title: "",
    unit: "",
    note: "",
    layout: "podium",
    side: "left",
    titleSize: 100,
    stageSize: 100,
    gap: 0.34,
    slam: 1,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyRankPodiumParams,
  controls: [
    { key: "items", label: "内容(名称,数值。| 隔开,自动按数值排名,第 5 名起并成一块)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "unit", label: "单位(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "领奖台,冠军站中间", value: "podium" }, { label: "贴角一道楼梯", value: "stairs" }, { label: "贴边伸出来的搁板(长短看数值)", value: "ledge" }],
    },
    {
      key: "side", label: "放在哪边", type: "select",
      options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }],
    },
    { key: "titleSize", label: "名字字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "stageSize", label: "台子大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "gap", label: "每个名字隔几秒开跳", type: "range", min: 0.1, max: 1.2, step: 0.02, unit: "s" },
    { key: "slam", label: "第一名砸多狠", type: "range", min: 0.3, max: 2, step: 0.1, unit: "倍" },
    { key: "showEyes", label: "第一名头上的眼睛", type: "toggle" },
    ...moveControls("text", "台子"),
  ],
  Component: ZyRankPodium,
};
