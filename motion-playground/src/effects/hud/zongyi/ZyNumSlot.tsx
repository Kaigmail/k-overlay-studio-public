import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { parseCardNumber, withUnit } from "../../cardNumber";
import {
  blinkAt, cl, eBack, eIn, eInOut, eOut, Eyes, f2, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls,
  moveDefaults, prog, ring, SHAPES, textUnits, useLook, useZyClock, type ZyLookParams, ZyStage,
  sizeOf,
} from "./kit";

export interface ZyNumSlotParams extends ZyLookParams {
  value: string;
  unit: string;
  label: string;
  note: string;
  /** 带拉杆的机器 / 只有几扇拱窗 / 贴底的长条 */
  layout: "cabinet" | "bare" | "strip";
  side: "left" | "right";
  titleSize: number;
  /** 第一列第几秒停 */
  firstStop: number;
  /** 每列隔多久停 */
  stopGap: number;
  /** 飞转的快慢 */
  spin: number;
  bulbs: boolean;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const SPIN_AT = 0.42;

/** 老虎机:拉杆一拉,几列数字飞转,一列列「咔」地刹停,全停时整机闪一下,灯狂闪 */
function ZyNumSlot({ params, playToken }: EffectProps<ZyNumSlotParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const value = String(params.value ?? "").trim();
  if (!value) return null;
  // 数里已经带了单位(92%、3万元)就不再接一个,防止「92%%」
  const unit = withUnit(value, parseCardNumber(value), (params.unit ?? "").trim()).slice(value.length);
  const label = (params.label ?? "").trim();
  const note = (params.note ?? "").trim();
  const out = eIn(leaveOf(0.3));

  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "cabinet";
  const toPerson = params.side === "right" ? -1 : 1;
  const chars = Array.from(value);
  const isDigit = (c: string) => /^[0-9]$/.test(c);
  const digits = chars.filter(isDigit).length;

  // 字号先按这张最宽能放多宽往回算
  const limit = layout === "strip" ? (vertical ? 980 : 1440) : vertical ? 900 : layout === "bare" ? 640 : 560;
  const ratio = layout === "bare" ? 0.98 : 0.84;
  const sepWidth = (c: string) => (/^[,.:%]$/.test(c) ? 0.44 : 0.8);
  const unitFsK = 0.6;
  const widthAt = (fs: number) => {
    const cells = chars.reduce((n, c) => n + (isDigit(c) ? ratio : sepWidth(c)) + 0.07, 0);
    const u = unit ? textUnits(unit) * unitFsK + 0.2 : 0;
    const lb = layout === "strip" && label ? textUnits(label) * 0.5 + 0.5 : 0;
    return (cells + u + lb + 0.6) * fs;
  };
  const want = sizeOf(170, params.titleSize) * (layout === "bare" ? 1.45 : layout === "strip" ? 0.86 : 1) * (vertical ? 1.2 : 1);
  const fs = Math.min(want, limit / (widthAt(1)));
  const cw = fs * ratio;
  const ch = fs * (layout === "bare" ? 1.7 : 1.34);

  const first = Number(params.firstStop) || 1.05;
  const gap = Math.min(Number(params.stopGap) || 0.3, 1.8 / Math.max(digits, 1));
  const stops: number[] = [];
  const spinK = Math.max(0.3, Number(params.spin) || 1);
  let dn = -1;
  const reelInfo = chars.map((c) => {
    if (!isDigit(c)) return null;
    dn += 1;
    return { stop: first + dn * gap, K: Math.round((16 + dn * 7) * spinK), n: dn };
  });
  reelInfo.forEach((r) => r && stops.push(r.stop));
  const allStop = digits ? stops[stops.length - 1] : first;
  const lands = [...stops, allStop].map(f2).join(",");
  const tauAll = t - allStop;
  const allDone = tauAll >= 0;

  const pulledTau = t - SPIN_AT;
  const pull = prog(t, 0.2, SPIN_AT);
  const release = eInOut(prog(t, SPIN_AT + 0.05, SPIN_AT + 0.45));
  const leverAng = layout === "cabinet" ? 14 + eIn(pull) * 106 * (1 - release) + ring(pulledTau - 0.45, 18, 7) * -8 : 0;
  const flash = allDone ? 1 - prog(tauAll, 0, 0.26) : 0;
  const strobing = allDone && tauAll < 0.72;
  const bulbOn = (i: number) => {
    if (strobing) return Math.floor(tauAll * 11) % 2 === 0;
    if (allDone) return true;
    if (t < SPIN_AT) return i % 3 === 0;
    return (i + Math.floor(t * 15)) % 3 === 0;
  };

  // 机身的动作:弹进来、拉杆一抖、每列刹停一顿、全停跳一下
  const inP = prog(t, 0, 0.3);
  const shakeBy = stops.reduce((s, at) => s + (t > at ? Math.exp(-(t - at) * 13) * Math.sin((t - at) * 34) * 4 : 0), 0) + (pulledTau > 0 ? Math.exp(-pulledTau * 9) * Math.sin(pulledTau * 30) * 5 : 0);
  const hop = allDone ? Math.abs(Math.sin(tauAll * 11)) * Math.exp(-tauAll * 6) * 34 : 0;
  const squash = allDone ? ring(tauAll, 22, 9) * 0.05 : 0;
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;

  const speedAt = (r: { stop: number; K: number }, s: number) => r.K * Math.pow(1 - prog(s, SPIN_AT, r.stop), 1.55);
  const tiles = [0, 1, 2, 3, 4].map(look.tile).filter(([b]) => b.toLowerCase() !== look.panel.toLowerCase());
  const tileAt = (i: number) => tiles[i % tiles.length];
  const windowStyle = (i: number): [string, string] => {
    if (layout === "bare") return [tileAt(i)[0], tileAt(i)[1]];
    const [b, f] = tileAt(0);
    return [b, f];
  };

  const reels = chars.map((c, i) => {
    const r = reelInfo[i];
    if (!r) {
      const on = t > (allDone ? 0 : 0.2);
      // 拱窗没有机身托着,不转的字也要自己带一块底
      const [chipBg, chipFg] = tileAt(i + 2);
      const sw = fs * sepWidth(c);
      return layout === "bare" ? (
        <span key={i} className="zy-big zy-qp-plate" style={{ position: "relative", inset: "auto", width: sw, height: ch * 0.62, alignSelf: "flex-end", background: chipBg, color: chipFg, fontSize: fs * 0.8, opacity: on ? 1 : 0, flex: "none" }}>{c}</span>
      ) : (
        <span key={i} className="zy-big" style={{ width: sw, textAlign: "center", color: look.panelInk, fontSize: fs, opacity: on ? 1 : 0, flex: "none" }}>{c}</span>
      );
    }
    const final = Number(c);
    const R = speedAt(r, t);
    const vel = Math.abs(R - speedAt(r, t - 1 / 60)) * 60;
    const tau = t - r.stop;
    const over = tau > 0 ? -ring(tau, 21, 9) * 0.3 * (tau < 0.02 ? 0 : 1) : 0;
    const pos = R + over;
    const stretch = 1 + cl(vel / 42) * 0.65;
    const base = Math.floor(pos);
    const cells = [base - 1, base, base + 1, base + 2];
    const [wb, wf] = windowStyle(r.n);
    const arch: CSSProperties = layout === "bare"
      ? { borderRadius: `${f2(cw / 2)}px ${f2(cw / 2)}px ${f2(fs * 0.14)}px ${f2(fs * 0.14)}px` }
      : { borderRadius: fs * 0.14 };
    const hopIn = layout === "bare" ? eBack(prog(t, 0.02 + r.n * 0.07, 0.3 + r.n * 0.07)) : 1;
    const stopJolt = tau > 0 ? ring(tau, 26, 10) * 0.08 : 0;
    return (
      <span
        key={i}
        className="zy-ns-reel zy-qp-plate"
        style={{
          position: "relative", inset: "auto", display: "block", width: cw, height: ch, background: wb, ...arch,
          opacity: hopIn > 0 ? 1 : 0, transformOrigin: "50% 100%",
          transform: `translateY(${f2((1 - hopIn) * 200)}px) scale(${f2((1 - stopJolt))},${f2((1 + stopJolt))})`,
        }}
      >
        {cells.map((k) => (
          <span
            key={k}
            className="zy-ns-num zy-big"
            style={{
              height: ch, color: wf, fontSize: fs, lineHeight: 1,
              transform: `translateY(${f2((k - pos) * ch)}px) scaleY(${f2(stretch)})`,
            }}
          >
            {((final + k) % 10 + 10) % 10}
          </span>
        ))}
        <span className="zy-ns-shade" style={{ top: 0 }} />
        <span className="zy-ns-shade" style={{ bottom: 0 }} />
        {flash > 0 && <span className="zy-ns-flash" style={{ opacity: f2(flash) }} />}
      </span>
    );
  });

  const unitIn = allDone ? eBack(prog(tauAll, 0.02, 0.24)) : 0;
  const unitEl = unit ? (
    <span className="zy-big" style={{ flex: "none", marginLeft: fs * 0.1, fontSize: fs * unitFsK, color: layout === "bare" ? tileAt(1)[1] : look.panelInk, background: layout === "bare" ? tileAt(1)[0] : undefined, padding: layout === "bare" ? "0.14em 0.34em" : undefined, borderRadius: "0.3em", whiteSpace: "nowrap", opacity: unitIn > 0 ? 1 : 0, transform: `scale(${f2(unitIn)})`, alignSelf: "flex-end", marginBottom: fs * 0.14 }}>{unit}</span>
  ) : null;

  const lid = Math.max(blinkAt(t, allStop + 0.8, 2.3), allDone ? 0.1 : 0.3);
  // 眼睛盯着正在转的那一列
  const nextReel = stops.findIndex((s) => t < s);
  const gaze = allDone ? toPerson * 0.15 : ((nextReel < 0 ? digits - 1 : nextReel) / Math.max(digits - 1, 1) - 0.5) * 0.3;
  const eyesEl = (size: number) => <Eyes lid={lid} gx={gaze} gy={allDone ? 0.05 : 0.14} style={{ fontSize: size }} />;
  const noteIn = allDone ? prog(tauAll, 0.1, 0.34) : 0;
  const noteEl = note ? (
    <div className="zy-crew" style={{ position: "absolute", margin: 0, fontSize: Math.max(28, fs * 0.34), left: "50%", top: "100%", translate: "-50% 0", marginTop: fs * 0.16, padding: "0.24em 0.66em", opacity: noteIn > 0 ? 1 : 0, transform: `rotate(${f2(2 * look.tilt + look.jit(4) * 3)}deg) scale(${f2(eBack(noteIn))})` }}>{note}</div>
  ) : null;

  const contentW = widthAt(fs);
  const rays = allDone ? prog(tauAll, 0, 0.36) : 0;
  const rayOn = rays > 0 && rays < 1;

  if (layout === "strip") {
    const H = ch + fs * 0.62;
    const left = vertical ? (stage.w - contentW) / 2 : (stage.w - contentW) / 2;
    const top = (vertical ? 1520 : stage.h - H - 46 - (note ? fs * 0.6 : 0)) + dy;
    const slide = (1 - eOut(inP)) * -toPerson * (stage.w + contentW);
    const n = Math.max(8, Math.round(contentW / (fs * 0.42)));
    return (
      <ZyStage look={look} lands={lands}>
        <div
          className="zy-panel zy-big"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: left + dx, top, width: contentW, height: H, fontSize: fs, background: look.panel, borderRadius: fs * 0.34, flexDirection: "row",
            transform: `translate(${f2(slide + shakeBy)}px,${f2(-hop + out * 400)}px) rotate(${f2(-1 * look.tilt + look.jit(1))}deg) scale(${f2(1 + squash)},${f2(1 - squash)})`,
          }}
        >
          {params.bulbs && [{ top: fs * 0.08 }, { bottom: fs * 0.08 }].map((s, j) => (
            <span className="zy-ns-bulbs" key={j} style={s}>
              {Array.from({ length: n }, (_, i) => <i key={i} style={{ background: bulbOn(i + j) ? look.line : "rgba(255,255,255,0.18)" }} />)}
            </span>
          ))}
          {label && <span style={{ fontSize: fs * 0.5, color: look.panelInk, whiteSpace: "nowrap", marginRight: fs * 0.26 }}>{label}</span>}
          <div className="zy-ns-row">{reels}{unitEl}</div>
          {flash > 0 && <span className="zy-ns-flash" style={{ opacity: f2(flash * 0.5), borderRadius: fs * 0.34 }} />}
          {params.showEyes && <span className="zy-ns-eyes" style={{ left: fs * 0.3, top: -fs * 0.38, fontSize: fs * 0.3 }}>{eyesEl(fs * 0.3)}</span>}
          {noteEl}
        </div>
      </ZyStage>
    );
  }

  if (layout === "bare") {
    const cx = (vertical ? 540 : toPerson > 0 ? contentW / 2 + 70 : stage.w - contentW / 2 - 70) + dx + look.jit(1) * 14;
    const cy = (vertical ? 1400 : 760) + dy;
    return (
      <ZyStage look={look} lands={lands}>
        {rayOn && (
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
            {Array.from({ length: 10 }, (_, i) => {
              const a = -Math.PI + (i / 9) * Math.PI;
              const r0 = contentW * 0.5 + eOut(rays) * 50;
              const r1 = r0 + 56 * (1 - rays);
              return <path key={i} className="zy-ray" d={`M${f2(cx + r0 * Math.cos(a))} ${f2(cy + r0 * Math.sin(a) * 0.74)}L${f2(cx + r1 * Math.cos(a))} ${f2(cy + r1 * Math.sin(a) * 0.74)}`} />;
            })}
          </svg>
        )}
        <div
          className="zy-text"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{ left: cx, top: cy, fontSize: fs, alignItems: "center", transform: `translate(-50%,-50%) translate(${f2(shakeBy * 0.5)}px,${f2(-hop + out * (stage.h - cy + ch))}px) rotate(${f2(-2 * look.tilt + look.jit(2) * 2)}deg) scale(${f2(1 + squash)},${f2(1 - squash)})` }}
        >
          {(label || params.showEyes) && (
            <div className="zy-crew" style={{ position: "absolute", bottom: "100%", margin: `0 0 ${f2(fs * 0.16)}px`, fontSize: Math.max(30, fs * 0.28), opacity: inP > 0 ? 1 : 0, transform: `scale(${f2(eBack(prog(t, 0.14, 0.4)))})` }}>
              {params.showEyes && eyesEl(Math.max(30, fs * 0.28))}
              {label}
            </div>
          )}
          <div className="zy-ns-row">{reels}{unitEl}</div>
          {noteEl}
        </div>
      </ZyStage>
    );
  }

  // 机器:顶上跑马灯牌,中间窗,边上一根拉杆
  const pad = fs * 0.3;
  const marqueeH = label ? fs * 0.82 : fs * 0.34;
  const W = contentW + pad;
  const H = ch + marqueeH + pad * 1.5;
  const cx = (vertical ? 500 : toPerson > 0 ? W / 2 + 56 : stage.w - W / 2 - 56) + dx + look.jit(1) * 12;
  const cy = (vertical ? 1420 : 750) + dy;
  const leverX = W / 2 + fs * 0.1;
  const leverLen = fs * 1.05;
  const ballR = fs * 0.24;
  const n = Math.max(6, Math.round(W / (fs * 0.42)));
  return (
    <ZyStage look={look} lands={lands}>
      {rayOn && (
        <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
          {Array.from({ length: 9 }, (_, i) => {
            const a = -Math.PI * 0.93 + (i / 8) * Math.PI * 0.86;
            const r0 = W * 0.56 + eOut(rays) * 50;
            const r1 = r0 + 56 * (1 - rays);
            return <path key={i} className="zy-ray" d={`M${f2(cx + r0 * Math.cos(a))} ${f2(cy + r0 * Math.sin(a) * 0.9)}L${f2(cx + r1 * Math.cos(a))} ${f2(cy + r1 * Math.sin(a) * 0.9)}`} />;
          })}
        </svg>
      )}
      <div
        className="zy-panel zy-big"
        data-drag-x="textDX"
        data-drag-y="textDY"
        style={{
          left: cx, top: cy, width: W, height: H, fontSize: fs, background: look.panel, color: look.panelInk, borderRadius: fs * 0.3, justifyContent: "flex-start", opacity: inP > 0 ? 1 : 0,
          transform: `translate(-50%,-50%) translate(${f2(shakeBy)}px,${f2((1 - eBack(inP)) * 180 - hop)}px) rotate(${f2(-1.4 * look.tilt + look.jit(2) * 2)}deg) scale(${f2((1 + squash) * (1 - out))},${f2((1 - squash) * (1 - out))})`,
        }}
      >
        {params.bulbs && (
          <span className="zy-ns-bulbs" style={{ top: fs * 0.1 }}>
            {Array.from({ length: n }, (_, i) => <i key={i} style={{ background: bulbOn(i) ? look.line : "rgba(255,255,255,0.18)" }} />)}
          </span>
        )}
        <div style={{ height: marqueeH, display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: fs * 0.05, boxSizing: "border-box", flex: "none" }}>
          {label && <span className="zy-ns-marquee" style={{ fontSize: Math.min(fs * 0.44, (W - fs * 0.6) / Math.max(textUnits(label), 1)) }}>{label}</span>}
        </div>
        <div className="zy-ns-row">{reels}{unitEl}</div>
        {flash > 0 && <span className="zy-ns-flash" style={{ opacity: f2(flash * 0.5), borderRadius: fs * 0.3 }} />}
        {params.showEyes && <span className="zy-ns-eyes" style={{ top: -fs * 0.42, left: toPerson > 0 ? fs * 0.3 : W - fs * 1.2, fontSize: fs * 0.34 }}>{eyesEl(fs * 0.34)}</span>}
        <svg className="zy-arrow zy-mat" viewBox={`${f2(-W / 2)} ${f2(-H / 2)} ${f2(W)} ${f2(H)}`} style={toPerson < 0 ? { transform: "scaleX(-1)" } : undefined} aria-hidden>
          <rect x={leverX - fs * 0.14} y={-fs * 0.2} width={fs * 0.3} height={fs * 0.4} rx={fs * 0.08} fill={look.panel} />
          <g transform={`translate(${f2(leverX + fs * 0.1)} 0) rotate(${f2(leverAng)})`}>
            <rect x={-fs * 0.05} y={-leverLen} width={fs * 0.1} height={leverLen} rx={fs * 0.05} fill={look.line} />
            <g transform={`translate(${f2(-ballR)} ${f2(-leverLen - ballR)}) scale(${f2(ballR / 50)})`}>
              <MatShape d={SHAPES.circle} fill={tileAt(1)[0]} look={look} viewScale={ballR / 50} dotPx={6} />
            </g>
          </g>
        </svg>
        {noteEl}
      </div>
    </ZyStage>
  );
}

export const zyNumSlotDef: EffectDef<ZyNumSlotParams> = {
  id: "zy-num-slot",
  addedAt: "2026-11-01",
  name: "ZyNumSlot",
  description: "老虎机 · 拉杆一拉,几列数字飞转,一列列咔地刹停,全停时闪一下,灯狂闪",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "metric",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    value: "92.4",
    unit: "",
    label: "",
    note: "",
    layout: "cabinet",
    side: "left",
    titleSize: 100,
    firstStop: 1.05,
    stopGap: 0.3,
    spin: 1,
    bulbs: true,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyNumSlotParams,
  controls: [
    { key: "value", label: "数字(92.4、1,200 这样写,逗号和小数点不转)", type: "text" },
    { key: "unit", label: "单位(全停才蹦出来,空 = 不要)", type: "text" },
    { key: "label", label: "名称(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "带拉杆的机器", value: "cabinet" }, { label: "只有几扇彩色拱窗", value: "bare" }, { label: "贴底一根长条", value: "strip" }],
    },
    {
      key: "side", label: "放在哪边(长条不管)", type: "select",
      options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }],
    },
    { key: "titleSize", label: "字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "firstStop", label: "第一列第几秒停", type: "range", min: 0.6, max: 4, step: 0.05, unit: "s" },
    { key: "stopGap", label: "每列隔几秒停", type: "range", min: 0.08, max: 1.2, step: 0.02, unit: "s" },
    { key: "spin", label: "飞转快慢", type: "range", min: 0.4, max: 3, step: 0.1, unit: "倍" },
    { key: "bulbs", label: "跑马灯", type: "toggle" },
    { key: "showEyes", label: "眼睛", type: "toggle" },
    ...moveControls("text", "机器"),
  ],
  Component: ZyNumSlot,
};
