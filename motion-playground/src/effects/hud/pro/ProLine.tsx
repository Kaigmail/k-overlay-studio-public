// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import { parseCardNumber } from "../../cardNumber";
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { proFit,
  NUM, ProField, ProLabel, ProPlate, ProSpace, SANS, SIDE_CONTROL, bandWash, cl, depth, eInOut, eOut, f2, prog, proControls, proDefaults, proPalette, proSpaceWidth, titleFont, usePro,
  type ProCommon, type ProSide, proNumbers, proNoNumber, type ProNumRow, proTextW,
} from "./libraryKit";

export interface ProLineParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行 标签,数值,事件(事件可空);标题、单位、来源小字 */
  items: string;
  title: string;
  unit: string;
  note: string;
  /** 这张卡自己的:小标题、区间(低,高)、区间的说明、每个点走到的秒 */
  label: string;
  band: string;
  bandLabel: string;
  times: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["floor", "wall", "hero"] as const;

const fmt = (n: number, d: number) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

/** 走势线。三种版式:立在地面上、向观众伸来的一段 / 斜放的一面图墙 / 大数字压在贯穿到画面边的细线上 */
function ProLine({ params, playToken }: EffectProps<ProLineParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-line", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const sub = (px: number) => Math.round(px * itemK);
  const parsed = proNumbers(params.items, 60, { how: "last", withEv: true });
  const rows = parsed.rows.filter((r) => r.known); // 读不出的点画不了,名字写进小字
  const noteText = proNoNumber(params.note, parsed.dropped);
  const list = rows.length ? rows : [{ name: "", value: 0, dec: 0, ev: "", raw: "", num: null, known: false, own: false, text: () => "" } as ProNumRow];
  const n = list.length;
  const dec = Math.max(0, ...list.map((r) => r.dec));
  const given = (params.times ?? "").split(/[,，\s]+/).map(Number).filter((x) => Number.isFinite(x) && x > 0);
  const startAt = 0.7 + v.delay(1);
  const when = list.map((_, i) => given[i] ?? (given.length ? given[given.length - 1] + 0.5 * (i - given.length + 1) : startAt + (i * 2.6) / Math.max(1, n - 1)));
  // 笔走到第几个点,带小数
  let head = 0;
  for (let i = 0; i < n - 1; i++) head = t >= when[i + 1] ? i + 1 : t > when[i] ? i + eInOut((t - when[i]) / (when[i + 1] - when[i])) : head;
  const headI = Math.floor(head);
  const lerpVal = list[headI].value + ((list[headI + 1]?.value ?? list[headI].value) - list[headI].value) * (head - headI);
  const nowVal = lerpVal * (0.6 + 0.4 * eOut(prog(t, 0.3, Math.max(0.4, when[0] - 0.3)))) ;
  const shownVal = t >= when[n - 1] ? list[n - 1].value : nowVal;
  const land = f2(when[n - 1] + 0.5);
  const bandVals = (params.band ?? "").split(/[~\-至到]|[,，](?!\d{3}(?!\d))/).map((s) => parseCardNumber(s)?.value ?? NaN).filter((x) => Number.isFinite(x) && x > 0);
  const hasBand = bandVals.length === 2;
  const pool = [...list.map((r) => r.value), ...(hasBand ? bandVals : [])];
  const lo = Math.min(...pool);
  const hi = Math.max(...pool);
  const span = Math.max(hi - lo, Math.abs(hi) * 0.1, 1);
  const front = carrier === "plate" ? 60 : 0;
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;
  const label = (at: number, style?: CSSProperties) => <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 30 : 24)}px ${SANS}`} style={{ marginBottom: 10, ...depth(t, at, front, out), ...style }} />;
  const title = (px: number, mb: number) => params.title && <div style={{ font: `600 ${proFit(params.title, Math.round(px * titleK), vertical ? 1700 : 640)}px/${f2(1.25 * v.lead)} ${titleFont(look)}`, marginBottom: mb, ...depth(t, 0.4, front, out) }}>{params.title}</div>;
  const note = (mt: number) => noteText && <div style={{ font: `400 ${proFit(noteText, sub(vertical ? 30 : 24), vertical ? 900 : 380, 0.9)}px ${SANS}`, color: c.acc, marginTop: mt, ...depth(t, when[n - 1] + 0.2, front, out, 0.85) }}>{noteText}</div>;
  const bigNum = (px: number) => (
    <span style={{ font: `400 ${Math.round(px * titleK)}px/1 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color: c.pop, whiteSpace: "nowrap" }}>
      {parsed.same ? fmt(shownVal, dec) : list[Math.min(n - 1, t >= when[n - 1] ? n - 1 : headI)].text()}{params.unit && !(list[0]?.own) && <span style={{ font: `400 ${Math.round(px * 0.26 * titleK)}px ${SANS}`, color: c.sub, marginLeft: "0.3em" }}>{params.unit}</span>}
    </span>
  );

  /** 一张图的平面:宽 W 高 H。线、面、区间都在这里,进度跟着 head */
  const plane = (W: number, H: number, opt: { stroke: number; ticks?: boolean; pins?: boolean; pinFont?: number }) => {
    const X = (i: number) => (n > 1 ? (i / (n - 1)) * W : W / 2);
    const Y = (val: number) => H - ((val - lo) / span) * H * 0.86 - H * 0.04;
    const pts: [number, number][] = list.map((r, i) => [X(i), Y(r.value)]);
    const hx = X(head);
    const hy = Y(lerpVal);
    const passed = [...pts.slice(0, headI + 1), [hx, hy] as [number, number]];
    const lineD = passed.map(([x, y], i) => `${i ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
    const fillD = `${lineD} L ${hx.toFixed(1)} ${H} L ${pts[0][0].toFixed(1)} ${H} Z`;
    const on = cl((t - startAt + 0.2) / 0.3) * (1 - out);
    const grid = eOut(prog(t, 0.2, 0.9));
    return (
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d" }}>
        <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: f2(on) }}>
          {hasBand && (
            <rect x={0} y={Y(Math.max(...bandVals))} width={W * grid} height={Math.abs(Y(bandVals[0]) - Y(bandVals[1]))} fill={c.acc} opacity={0.14} />
          )}
          <path d={fillD} fill={c.acc} opacity={hasBand ? 0.06 : 0.14} />
          <path d={lineD} fill="none" stroke={c.pop} strokeWidth={opt.stroke} strokeLinejoin="round" />
          {pts.map(([x, y], i) => i <= head + 0.001 && <circle key={i} cx={x} cy={y} r={opt.stroke + 2} fill={list[i].ev ? c.pop : c.ink} />)}
          <circle cx={hx} cy={hy} r={opt.stroke + 5} fill="none" stroke={c.pop} strokeWidth={1.5} opacity={f2(1 - eOut(prog(t, when[n - 1], 0.5)))} />
        </svg>
        {hasBand && params.bandLabel && (
          <div style={{ position: "absolute", left: 8, top: Y(Math.max(...bandVals)) + 4, font: `400 ${sub(opt.pinFont ?? 22)}px ${SANS}`, color: c.acc, whiteSpace: "nowrap", opacity: f2(grid * (1 - out) * 0.9) }}>{params.bandLabel}</div>
        )}
        {opt.pins && list.map((r, i) => {
          if (!r.ev) return null;
          const e = eOut(prog(t, when[i], 0.5));
          if (e <= 0) return null;
          const [x, y] = pts[i];
          const right = i > (n - 1) * 0.6;
          const up = Math.min(y, 70) * e;
          return (
            <div key={i} style={{ position: "absolute", left: x, top: y - up, width: 0, height: up, borderLeft: `1.5px solid ${c.acc}`, opacity: f2(1 - out), transform: `translateZ(${f2(30 * e)}px)` }}>
              <div style={{ position: "absolute", bottom: "100%", [right ? "right" : "left"]: 0, marginBottom: 6, font: `500 ${sub(opt.pinFont ?? 24)}px/1.3 ${SANS}`, color: c.ink, whiteSpace: "nowrap", clipPath: `inset(0 ${right ? 0 : f2((1 - e) * 100)}% 0 ${right ? f2((1 - e) * 100) : 0}%)` }}>{r.ev}</div>
            </div>
          );
        })}
      </div>
    );
  };
  const axis = (W: number, px: number, top: number) => {
    const axisPx = Math.max(vertical ? 28 : 22, sub(px) * 0.72, Math.min(sub(px), (W / Math.min(n, 4) - 24) / Math.max(1, ...list.map((x) => proTextW(x.name, 1)))));
    return (
    <div style={{ position: "absolute", left: 0, top, width: W, height: px * 1.4 }}>
      {list.map((r, i) => {
        // 标签放不下就隔着显示,首尾一定留着
        const widest = Math.max(1, ...list.map((x) => proTextW(x.name, axisPx)));
        const fitN = Math.max(2, Math.floor(W / (widest + 24)) + 1);
        const stride = n > fitN ? Math.ceil((n - 1) / (fitN - 1)) : 1;
        const skip = i !== n - 1 && (i % stride !== 0 || n - 1 - i < stride);
        if (skip) return null;
        const x = n > 1 ? (i / (n - 1)) * W : W / 2;
        const anchor = i === 0 ? "0%" : i === n - 1 ? "-100%" : "-50%";
        return <div key={i} style={{ position: "absolute", left: x, transform: `translateX(${anchor})`, font: `400 ${f2(axisPx)}px ${SANS}`, color: i <= head + 0.001 ? c.sub : c.line, whiteSpace: "nowrap", opacity: f2(cl((t - 0.5 - i * 0.05) / 0.4) * (1 - out)) }}>{r.name}</div>;
      })}
    </div>
    );
  };

  if (layout === "wall") {
    const room = proSpaceWidth(carrier, stage.w, vertical);
    const H = vertical ? 300 : 340;
    return (
      <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={land}>
        {plate}
        {label(0.3)}
        {title(vertical ? 58 : 46, 14)}
        <div style={{ marginBottom: 26, ...depth(t, 0.5, front + 30, out) }}>{bigNum(vertical ? 120 : 112)}</div>
        <div style={{ position: "relative", width: room, height: H + 50, transformStyle: "preserve-3d" }}>
          {/* 后面一层只有格线,和前面的线隔开距离,摆动时看得出前后 */}
          <svg width={room} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform: `translateZ(${carrier === "plate" ? 10 : -90}px)`, opacity: f2(cl((t - 0.2) / 0.4) * (1 - out)) }}>
            {[0, 1, 2, 3, 4].map((g) => <line key={g} x1={0} x2={room * eOut(prog(t, 0.2 + g * 0.06, 0.8))} y1={(g / 4) * H} y2={(g / 4) * H} stroke={c.line} strokeWidth={1} />)}
          </svg>
          <div style={{ position: "absolute", left: 0, top: 0, width: room, height: H, transform: `translateZ(${front + 10}px)`, transformStyle: "preserve-3d" }}>{plane(room, H, { stroke: 3, pins: true, pinFont: vertical ? 28 : 22 })}</div>
          <div style={{ transform: `translateZ(${front}px)` }}>{axis(room, vertical ? 26 : 22, H + 14)}</div>
        </div>
        {note(6)}
      </ProSpace>
    );
  }

  if (layout === "hero") {
    // 细线一直通到画面边,数字压在线上
    const room = proSpaceWidth(carrier, stage.w, vertical);
    const bleed = vertical ? 100 : carrier === "plate" ? 0 : 60;
    const W = room + bleed;
    const H = vertical ? 170 : 150;
    const first = list[0].value;
    const change = first ? Math.round(((list[n - 1].value - first) / Math.abs(first)) * 100) : 0;
    const showChange = n > 1 && first !== 0;
    return (
      <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={land}>
        {plate}
        {label(0.3)}
        {title(vertical ? 54 : 42, 6)}
        <div style={{ ...depth(t, 0.5, front + 50, out), marginBottom: -24, position: "relative", zIndex: 1 }}>{bigNum(vertical ? 210 : 158)}</div>
        <div style={{ position: "relative", width: W, height: H, marginLeft: side === "right" && !vertical ? 0 : side === "left" && !vertical ? -bleed : 0, transform: `translateZ(${front - 30}px)`, transformStyle: "preserve-3d" }}>
          {plane(W, H, { stroke: 3, pinFont: vertical ? 26 : 22 })}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", font: `400 ${sub(vertical ? 30 : 24)}px ${SANS}`, color: c.sub, marginTop: 14, whiteSpace: "nowrap", ...depth(t, when[n - 1], front, out) }}>
          <span>{list[0].name}{n > 1 && ` → ${list[n - 1].name}`}</span>
          {showChange && <span style={{ color: c.pop }}>{change > 0 ? "+" : ""}{change}%</span>}
        </div>
        {note(14)}
      </ProSpace>
    );
  }

  // 默认:一块竖立的图面插在地面上,地面伸向观众,时间越往后离观众越近
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const W = vertical ? 900 : 1230;
  const H = vertical ? 300 : 214;
  const groundD = vertical ? 300 : 340;
  const worldStyle: CSSProperties = vertical
    ? { left: 90, top: 170 + v.nudge, width: 900 }
    : { left: 110, right: 110, top: 776 + v.nudge, height: 270 };
  const planeBox: CSSProperties = vertical
    ? { position: "relative", width: W, height: H, marginTop: 40 }
    : { position: "absolute", right: 0, top: -14, width: W, height: H };
  const lean = vertical ? -7 : -11;
  const yaw = (vertical ? -3 : -5) + sway * 1.6;
  return (
    <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={carrier === "plate" ? "none" : bandWash(c.wash, a, vertical)} perspective={1500} origin={vertical ? "50% 15%" : "50% 72%"}>
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ ...worldStyle, color: c.ink, transform: `translateY(${f2((1 - a) * (vertical ? -50 : 50))}px) translateZ(${f2(out * -300)}px)` }}>
        {plate}
        <div style={vertical ? {} : { position: "absolute", left: 0, bottom: 30, width: 340 }}>
          {label(0.3)}
          {title(vertical ? 60 : 40, vertical ? 12 : 8)}
          <div style={depth(t, 0.5, front + 30, out)}>{bigNum(vertical ? 120 : 96)}</div>
          {note(10)}
        </div>
        <div style={{ ...planeBox, transformStyle: "preserve-3d", transformOrigin: "50% 100%", transform: `translateZ(${front}px) rotateX(${f2(lean)}deg) rotateY(${f2(yaw)}deg)` }}>
          {/* 地面:从图面底边水平伸向观众 */}
          <div style={{ position: "absolute", left: 0, top: H, width: W, height: groundD, transformOrigin: "50% 0", transform: "rotateX(-90deg)", opacity: f2(cl((t - 0.2) / 0.5) * (1 - out)) }}>
            {list.map((_, i) => {
              const x = n > 1 ? (i / (n - 1)) * W : W / 2;
              return <div key={i} style={{ position: "absolute", left: x, top: 0, width: 1.5, height: `${f2(100 * eOut(prog(t, when[i], 0.6)))}%`, background: i <= head + 0.001 ? c.acc : c.line }} />;
            })}
            {[0, 0.34, 0.68, 1].map((g) => <div key={g} style={{ position: "absolute", left: 0, top: `${g * 100}%`, height: 1, width: `${f2(100 * eOut(prog(t, 0.2 + g * 0.2, 0.9)))}%`, background: c.line }} />)}
          </div>
          <div style={{ position: "absolute", left: 0, top: H, width: W, height: 2, background: c.acc, transformOrigin: "0 50%", transform: `scaleX(${f2(eOut(prog(t, 0.2, 0.9)))})`, opacity: f2(1 - out) }} />
          {plane(W, H, { stroke: 4, pins: true, pinFont: vertical ? 28 : 24 })}
          <div style={{ transform: `translateZ(${vertical ? 110 : 120}px)`, position: "absolute", left: 0, top: H, width: W, transformStyle: "preserve-3d" }}>{axis(W - 100, vertical ? 28 : 24, vertical ? 8 : 6)}</div>
        </div>
      </div>
    </ProField>
  );
}

export const proLineDef: EffectDef<ProLineParams> = {
  id: "pro-line",
  fn: "trend",
  addedAt: "2026-11-01",
  name: "ProLine",
  description: "走势线 · 图面立在伸向观众的地面上,笔走到哪数字涨到哪,走到事件才立起标注;也可斜放成图墙,或大数字压在通到画面边的细线上",
  tags: ["生长描画", "滚动计数", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "这几年的走势", note: "示例数据，请换成你的真实数字和来源" },
  defaults: {
    side: "right",
    items: "第一年,42|第二年,48|第三年,45,这里发生一件事|第四年,57|第五年,63",
    title: "",
    unit: "",
    note: "",
    label: "",
    band: "",
    bandLabel: "",
    times: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "立在地面上,伸向观众", value: "floor" }, { label: "斜放的图墙", value: "wall" }, { label: "大数字压在细线上", value: "hero" }]),
    SIDE_CONTROL,
    { key: "items", label: "数据(标签,数值,事件 用 | 隔开,事件可空)", type: "textarea", rows: 4 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "band", label: "区间(低,高,可空)", type: "text" },
    { key: "bandLabel", label: "区间的说明(可空)", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    { key: "times", label: "走到每个点的秒(逗号分隔,念到事件时对上,可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProLine,
};
