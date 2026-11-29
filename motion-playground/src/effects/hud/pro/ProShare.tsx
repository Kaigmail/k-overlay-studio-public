// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProLabel, ProPlate, ProSpace, SANS, SIDE_CONTROL, arcPath, cl, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proPalette, proSpaceWidth, titleFont, usePro,
  type ProCommon, type ProSide, proFit, proNumbers, proNoNumber,
} from "./libraryKit";

export interface ProShareParams extends ProCommon {
  side: ProSide;
  /** 约定内容:每行 名称,百分比;标题;来源小字 */
  items: string;
  title: string;
  note: string;
  /** 这张卡自己的:小标题、强调第几段(从 1 数) */
  label: string;
  focus: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["ring", "edge", "orbit"] as const;

/** 细环。三种版式是三种图形:站起来的一只环 / 从画面边上探进来的巨大圆弧 / 每项一圈的同心环 */
function ProShare({ params, playToken }: EffectProps<ProShareParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-share", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const parsed = proNumbers(params.items, layout === "orbit" ? 4 : 5, { how: "sum" });
  const rows = parsed.rows.filter((r) => r.known).map((r) => ({ name: r.name, pct: r.value })); // 读不出的不算进面积
  const noteText = proNoNumber(params.note, parsed.dropped);
  const sum = rows.reduce((a, r) => a + r.pct, 0);
  const scale = sum > 100 ? 100 / sum : 1;
  let from = 0;
  const segs = rows.map((r) => { const s = { ...r, from, len: r.pct * scale }; from += s.len; return s; });
  const focus = Math.min(segs.length - 1, Math.max(0, Math.round(Number(params.focus) || 1) - 1));
  const hot = segs[focus] ?? { name: "", pct: 0, from: 0, len: 0 };
  const sub = (px: number) => Math.round(px * itemK);
  const tone = (i: number) => (i === focus ? c.pop : i % 2 ? c.acc : c.sub);
  const front = carrier === "plate" ? 60 : 0;
  const drawAt = 0.7 + v.delay(1);
  const sweep = eInOut(prog(t, drawAt, 1.5)); // 0~1,整圈走到哪
  const reach = sweep * Math.max(from, 0.001);
  const shown = (s: { from: number; len: number }) => cl((reach - s.from) / Math.max(s.len, 0.001));
  const settled = eInOut(prog(t, drawAt + 1.5, 0.6));
  const count = (s: { from: number; len: number }) => Math.round(s.len * shown(s)); // 标的字和画的面积同一个数:合计超过 100 时按比例折算
  const land = f2(drawAt + 1.6);
  const pct = (val: number, px: number, color = "inherit") => (
    <span style={{ font: `400 ${px}px/1 ${NUM}`, fontVariantNumeric: "lining-nums tabular-nums", color, whiteSpace: "nowrap" }}>{val}<span style={{ fontSize: "0.5em", marginLeft: "0.08em" }}>%</span></span>
  );
  const label = <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 30 : 26)}px ${SANS}`} style={{ marginBottom: 12, ...depth(t, 0.3, front, out) }} />;
  const title = params.title && (
    <div style={{ font: `600 ${Math.round((vertical ? 62 : 50) * titleK)}px/${f2(1.25 * v.lead)} ${titleFont(look)}`, marginBottom: 30, ...depth(t, 0.4, front, out) }}>{params.title}</div>
  );
  const note = noteText && (
    <div style={{ font: `400 ${sub(vertical ? 30 : 24)}px ${SANS}`, color: c.acc, marginTop: 22, ...depth(t, drawAt + 1.2, front, out, 0.8) }}>{noteText}</div>
  );
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;
  const gap = segs.length > 1 ? 2.4 : 0;

  if (layout === "edge") {
    // 圆心在画面外,托底本身就是这块圆面;竖版从上沿垂下来
    const R = vertical ? 1040 : 780;
    const cx = vertical ? stage.w / 2 : side === "left" ? -180 : stage.w + 180;
    const cy = vertical ? -170 : stage.h / 2;
    const span = vertical ? 62 : 90; // 露在画面里的角度
    const mid = vertical ? 180 : side === "left" ? 90 : 270;
    const dirn = vertical || side !== "left" ? -1 : 1; // 比例从上往下、从左往右排
    const a0 = mid - (dirn * span) / 2;
    const ang = (pctAt: number) => a0 + (dirn * span * pctAt) / Math.max(from, 100);
    const grow = eOut(prog(t, 0.05, 0.9)) * (1 - out);
    const rOff = vertical ? -cy - 10 : cx - stage.w - 10; // 半径缩到这里,整块圆面都回到画面外
    const rNow = rOff + (R - rOff) * grow;
    const fill = carrier === "plate" ? c.solid : `rgba(${c.wash},${carrier === "fog" ? 0.95 : 0.88})`;
    const wash = `radial-gradient(circle at ${cx}px ${cy}px,${fill} ${f2(rNow - 2)}px,transparent ${f2(rNow)}px)`;
    const breathe = Math.sin((t / 16 + v.phase) * Math.PI * 2) * v.swayDir * 1.2 * v.swayK;
    const boxStyle = vertical
      ? { left: 90, right: 90, top: 170 + v.nudge, textAlign: "center" as const, alignItems: "center" }
      : side === "left"
        ? { left: 70, width: 480, top: `calc(50% + ${v.nudge}px)`, textAlign: "left" as const, alignItems: "flex-start" }
        : { right: 70, width: 480, top: `calc(50% + ${v.nudge}px)`, textAlign: "right" as const, alignItems: "flex-end" };
    return (
      <ProField vars={offsetVars(params)} land={land} fill={c.wash} wash={grow > 0 ? wash : "none"} perspective={1400} origin={vertical ? "50% 10%" : side === "left" ? "10% 50%" : "90% 50%"}>
        <svg width={stage.w} height={stage.h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform: `rotate(${f2(breathe * 0.5)}deg)`, transformOrigin: `${cx}px ${cy}px`, opacity: f2(1 - out) }}>
          <path d={arcPath(cx, cy, R - 34, a0, ang(100))} fill="none" stroke={c.line} strokeWidth={1.5} />
          {segs.map((s, i) => {
            const e = shown(s);
            if (e <= 0) return null;
            return <path key={i} d={arcPath(cx, cy, R - 14 + (i === focus ? 22 * settled : 0), ang(s.from) + dirn * 0.25, ang(s.from + s.len * e) - dirn * 0.25)} fill="none" stroke={tone(i)} strokeWidth={i === focus ? 10 : 3} />;
          })}
        </svg>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ ...boxStyle, display: "flex", flexDirection: "column", color: c.ink, transform: `${vertical ? "" : "translateY(-50%) "}rotateY(${f2(breathe * (side === "left" ? 1 : -1) * (vertical ? 0.4 : 1))}deg)` }}>
          {label}
          {title}
          <div style={{ ...depth(t, drawAt, 50, out) }}>{pct(count(hot), Math.round((vertical ? 210 : 190) * titleK), c.pop)}</div>
          <div style={{ font: `500 ${sub(vertical ? 42 : 36)}px ${SANS}`, color: c.acc, margin: "6px 0 26px", ...depth(t, drawAt + 0.1, 20, out) }}>{hot.name}</div>
          {segs.map((s, i) => i !== focus && (
            <div key={i} style={{ display: "flex", gap: 18, alignItems: "baseline", font: `400 ${sub(vertical ? 32 : 28)}px ${SANS}`, color: c.sub, marginTop: 6, ...depth(t, drawAt + 0.8 + i * 0.1, 0, out) }}>
              <span>{s.name}</span>{pct(count(s), sub(vertical ? 36 : 32))}
            </div>
          ))}
          {note}
        </div>
      </ProField>
    );
  }

  const room = proSpaceWidth(carrier, stage.w, vertical);
  const rise = eSoft(prog(t, 0.15, 1.1));

  if (layout === "orbit") {
    // 每项一圈,各按各的比例;各圈先倾斜着分开,落定时合到同一平面附近
    const S = vertical ? 480 : Math.min(350, room - 190);
    const list = segs;
    return (
      <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={land}>
        {plate}
        {label}
        {title}
        <div style={{ display: "flex", gap: vertical ? 48 : 28, alignItems: "center", transformStyle: "preserve-3d" }}>
          <div style={{ position: "relative", width: S, height: S, flex: "none", transformStyle: "preserve-3d" }}>
            {list.map((s, i) => {
              const r = S / 2 - 8 - i * (S / 2 / (list.length + 1));
              const at = drawAt + i * 0.22;
              const e = eInOut(prog(t, at, 1.1));
              const stand = eSoft(prog(t, 0.2 + i * 0.12, 1.1));
              const turn = (1 - stand) * (i % 2 ? -66 : 66);
              const end = Math.max(0.5, (s.len / 100) * 359 * e);
              const transform = `translateZ(${f2(front + (i - list.length / 2) * -26)}px) rotateX(${f2(turn)}deg) rotateY(${f2(turn * 0.6)}deg)`;
              return (
                <svg key={i} width={S} height={S} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform, opacity: f2(cl((t - 0.2 - i * 0.12) / 0.3) * (1 - out)) }}>
                  <circle cx={S / 2} cy={S / 2} r={r} fill="none" stroke={c.line} strokeWidth={1.5} />
                  <path d={arcPath(S / 2, S / 2, r, 0, end)} fill="none" stroke={tone(i)} strokeWidth={i === focus ? 9 : 5} />
                </svg>
              );
            })}
          </div>
          <div style={{ flex: 1, minWidth: 0, transformStyle: "preserve-3d" }}>
            {list.map((s, i) => {
              const e = eInOut(prog(t, drawAt + i * 0.22, 1.1));
              return (
                <div key={i} style={{ marginBottom: vertical ? 26 : 18, ...depth(t, drawAt + i * 0.22, front + 20, out) }}>
                  <div style={{ color: i === focus ? c.ink : c.sub }}>{pct(Math.round(s.len * e), sub(i === focus ? (vertical ? 76 : 58) : vertical ? 52 : 40))}</div>
                  <div style={{ font: `400 ${proFit(s.name, sub(vertical ? 32 : 27), room - S - (vertical ? 48 : 28) - 20)}px ${SANS}`, color: c.sub, marginTop: 4, whiteSpace: "nowrap" }}>{s.name}</div>
                </div>
              );
            })}
          </div>
        </div>
        {note}
      </ProSpace>
    );
  }

  // 站起来的环:先平躺在远处,边转边闭合;落定后强调段往前浮,其余退后,漂移时能看出前后
  const S = vertical ? 460 : Math.min(room - 150, 410);
  const lift = settled * 46;
  const ringLabels = (
    <div style={{ flex: vertical ? 1 : undefined, display: vertical ? "block" : "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 24px", marginTop: vertical ? 0 : 26, transformStyle: "preserve-3d" }}>
      {segs.map((s, i) => (
        <div key={i} style={{ marginBottom: vertical ? 30 : 0, ...depth(t, drawAt + i * 0.2 + 0.4, front + (i === focus ? 20 : 0), out, i === focus ? 1 : 1 - settled * 0.2) }}>
          <div style={{ width: 40, height: i === focus ? 6 : 3, background: tone(i), marginBottom: 10 }} />
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "2px 14px" }}>
            {pct(count(s), sub(vertical ? 58 : 44))}
            <span style={{ font: `400 ${sub(vertical ? 34 : 28)}px ${SANS}`, color: c.sub }}>{s.name}</span>
          </div>
        </div>
      ))}
    </div>
  );
  return (
    <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={land}>
      {plate}
      {label}
      {title}
      <div style={{ display: vertical ? "flex" : "block", gap: 56, alignItems: "center", transformStyle: "preserve-3d" }}>
        <div style={{ position: "relative", width: S, height: S, flex: "none", margin: vertical ? 0 : "0 auto", transformStyle: "preserve-3d", opacity: f2(cl((t - 0.12) / 0.3) * (1 - out)), transform: `translateZ(${f2(front + (1 - rise) * -360)}px) rotateX(${f2((1 - rise) * 68)}deg)` }}>
          <svg width={S} height={S} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform: `translateZ(${f2(-lift)}px)` }}>
            <circle cx={S / 2} cy={S / 2} r={S / 2 - 16} fill="none" stroke={c.line} strokeWidth={1.5} />
          </svg>
          {segs.map((s, i) => {
            const e = shown(s);
            if (e <= 0) return null;
            const a = (s.from / 100) * 360 + gap / 2;
            const b = a + Math.max(0.2, (s.len / 100) * 360 * e - gap);
            return (
              <svg key={i} width={S} height={S} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", transform: `translateZ(${f2(i === focus ? lift : -lift * 0.3)}px)` }}>
                <path d={arcPath(S / 2, S / 2, S / 2 - 16, a, b)} fill="none" stroke={tone(i)} strokeWidth={i === focus ? 12 : 4} />
              </svg>
            );
          })}
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", transform: `translateZ(${f2(lift + 20)}px)`, textAlign: "center" }}>
            {pct(count(hot), Math.round(S * 0.3 * titleK))}
            <div style={{ font: `400 ${sub(vertical ? 32 : 26)}px ${SANS}`, color: c.acc, marginTop: 10, whiteSpace: "nowrap" }}>{hot.name}</div>
          </div>
        </div>
        {ringLabels}
      </div>
      {note}
    </ProSpace>
  );
}

export const proShareDef: EffectDef<ProShareParams> = {
  id: "pro-share",
  fn: "share",
  addedAt: "2026-11-01",
  name: "ProShare",
  description: "细环 · 平躺的环边站起边闭合,强调段往前浮;也可换成画面边上的巨大圆弧或同心环",
  tags: ["生长描画", "滚动计数", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "责任怎么分", note: "示例数据，请换成你的真实比例和来源" },
  defaults: {
    side: "right",
    items: "甲方承担,70|乙方承担,30",
    title: "",
    note: "",
    label: "",
    focus: 1,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "站起来的细环", value: "ring" }, { label: "画面边上的大圆弧", value: "edge" }, { label: "每项一圈同心环", value: "orbit" }]),
    SIDE_CONTROL,
    { key: "items", label: "比例(名称,百分比 用 | 隔开,最多 5 项)", type: "textarea", rows: 3 },
    { key: "focus", label: "强调第几段", type: "range", min: 1, max: 5, step: 1 },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "来源或提示小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProShare,
};
