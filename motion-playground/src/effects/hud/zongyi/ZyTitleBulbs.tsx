import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  eBack, eIn, f2, joinLines, layoutText, safeZone, LOOK_CONTROLS, LOOK_DEFAULTS, useLook, moveControls, moveDefaults, prog, unitsOf, useZyClock,
  ZyStage, type ZyLookParams,
  sizeOf,
} from "./kit";

export interface ZyTitleBulbsParams extends ZyLookParams {
  line1: string;
  line2: string;
  /** 标题上面的小字 */
  label: string;
  /** 标题下面的小字 */
  note: string;
  /** 长方招牌 / 拱门招牌 / 圆牌 */
  layout: "sign" | "arch" | "round";
  place: "top" | "center" | "bottom";
  titleSize: number;
  /** 牌子圆润度 */
  round: number;
  /** 灯的疏密(间距 px) */
  bulbGap: number;
  /** 灯绕一圈用几秒 */
  loopSec: number;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

type Seg = [number, (d: number) => [number, number]];
/** 灯走的那一圈:分段写好,再按周长取点。w、h 是灯圈的宽高 */
function bulbRing(kind: string, w: number, h: number, r: number) {
  let segs: Seg[];
  const c = (Math.PI * r) / 2;
  if (kind === "round") {
    const R = w / 2;
    segs = [[2 * Math.PI * R, (d) => [R + R * Math.sin(d / R), R - R * Math.cos(d / R)]]];
  } else if (kind === "arch") {
    const R = w / 2, b = Math.max(0, h - R - r), a = w - 2 * r;
    segs = [
      [Math.PI * R, (d) => [R - R * Math.cos(d / R), R - R * Math.sin(d / R)]],
      [b, (d) => [w, R + d]],
      [c, (d) => [w - r + r * Math.cos(d / r), h - r + r * Math.sin(d / r)]],
      [a, (d) => [w - r - d, h]],
      [c, (d) => [r - r * Math.sin(d / r), h - r + r * Math.cos(d / r)]],
      [b, (d) => [0, h - r - d]],
    ];
  } else {
    const a = w - 2 * r, b = h - 2 * r;
    segs = [
      [a, (d) => [r + d, 0]],
      [c, (d) => [w - r + r * Math.sin(d / r), r - r * Math.cos(d / r)]],
      [b, (d) => [w, r + d]],
      [c, (d) => [w - r + r * Math.cos(d / r), h - r + r * Math.sin(d / r)]],
      [a, (d) => [w - r - d, h]],
      [c, (d) => [r - r * Math.sin(d / r), h - r + r * Math.cos(d / r)]],
      [b, (d) => [0, h - r - d]],
      [c, (d) => [r - r * Math.cos(d / r), r - r * Math.sin(d / r)]],
    ];
  }
  const len = segs.reduce((n, s) => n + s[0], 0);
  const at = (s: number): [number, number] => {
    let left = s;
    for (const [l, fn] of segs) {
      if (left <= l) return fn(left);
      left -= l;
    }
    return segs[0][1](0);
  };
  return { len, at };
}

/** 灯泡牌开场:牌子弹出,一圈灯追着亮,亮满一圈标题才蹦出来,之后灯继续跑 */
function ZyTitleBulbs({ params, playToken }: EffectProps<ZyTitleBulbsParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = eIn(leaveOf(0.3));
  const text = joinLines(params.line1, params.line2);
  if (!text) return null;

  const vertical = stage.h > stage.w;
  const kind = params.layout ?? "sign";
  const label = (params.label ?? "").trim();
  const note = (params.note ?? "").trim();
  const pad = 74;
  const inset = 24;
  // 圆牌要把方方的字块装进圆里,按对角线算;太大就把字收小
  const size = sizeOf(132, params.titleSize) * (vertical ? 0.9 : 1);
  const place = params.place ?? "bottom";
  // 拱门和圆牌横版靠一边站,其余放下方,都不盖脸;放不下就缩字
  const onSide = !vertical && kind !== "sign";
  const zone = safeZone(stage);
  const maxW = onSide ? 576 : stage.w - 120;
  const maxH = onSide ? stage.h - 80 : place === "bottom" ? zone.band.bottom.y1 - zone.band.bottom.y0 + (vertical ? 60 : 0) : stage.h * 0.62;
  const measure = (fsTry: number) => {
    const { lines, fs } = layoutText(text, fsTry, maxW - pad * 2, Math.min(44, fsTry));
    const widest = Math.max(...lines.map((l) => l.reduce((n, w) => n + (w.trim() ? unitsOf(w) : 0.3), 0)));
    const noteFs = Math.max(28, Math.round(fs * 0.36));
    const labelFs = Math.max(26, Math.round(fs * 0.3));
    const room = maxW - pad * 2;
    const noteL = Math.ceil((note.length * noteFs * 1.04) / room);
    const labelL = Math.ceil((label.length * labelFs * 1.14) / room);
    const cw = Math.min(room, Math.max(widest * fs * 1.04, note.length * noteFs * 1.04, label.length * labelFs * 1.14));
    const ch = lines.length * fs * 1.12 + (note ? noteFs * (0.6 + noteL * 1.2) : 0) + (label ? labelFs * (0.6 + labelL * 1.2) : 0);
    return { lines, fs, noteFs, labelFs, cw, ch };
  };
  const roundD = (q: { cw: number; ch: number }) => Math.hypot(q.cw, q.ch) + (inset + 26) * 2;
  const outer = (q: { cw: number; ch: number }) => (kind === "round" ? { w: roundD(q), h: roundD(q) } : { w: q.cw + pad * 2, h: q.ch + pad * 2 - 16 + (kind === "arch" ? (q.cw + pad * 2) * 0.3 : 0) });
  let m = measure(size);
  for (let f = m.fs; f > 30; ) {
    const o = outer(m);
    if (o.w <= maxW && o.h <= maxH) break;
    f *= 0.92;
    m = measure(f);
  }
  const { lines, fs, noteFs, labelFs, cw, ch } = m;
  const w0 = cw + pad * 2;
  const D = Math.hypot(cw, ch) + (inset + 26) * 2;
  const w = kind === "round" ? D : w0;
  // 拱门多出顶上那段圆弧,字压在下半部分
  const archTop = kind === "arch" ? w0 * 0.3 : 0;
  const h = kind === "round" ? D : ch + pad * 2 - 16 + archTop;
  const r = kind === "round" ? D / 2 : kind === "arch" ? Math.min(Number(params.round) || 60, 90) : Math.min(h / 2, Number(params.round) || 60);
  const iw = w - inset * 2, ih = h - inset * 2, ir = Math.max(0, r - inset);
  const ringPath = bulbRing(kind, iw, ih, ir);
  const n = Math.max(12, Math.round(ringPath.len / (Number(params.bulbGap) || 46)));

  const panelIn = prog(t, 0, 0.3);
  const loopAt = 0.22;
  const loop = Math.max(0.3, Number(params.loopSec) || 0.9);
  const headF = ((t - loopAt) / loop) * n;
  const titleAt = loopAt + loop;
  const titleIn = prog(t, titleAt, titleAt + 0.3);
  const subIn = prog(t, titleAt + 0.14, titleAt + 0.42);

  const cy = place === "top" ? (vertical ? 230 : 40) + h / 2 : place === "bottom" ? stage.h - (vertical ? 270 : 24) - h / 2 : stage.h / 2;
  // 圆牌横版靠一边,不挡中间的人
  const cx = onSide ? (64 + w / 2) : stage.w / 2;
  const left = cx - w / 2 + (Number(params.textDX) || 0);
  const top = cy - h / 2 + (Number(params.textDY) || 0);
  const kick = t > titleAt ? Math.exp(-(t - titleAt) * 8) * Math.cos((t - titleAt) * 22) * 0.04 : 0;

  return (
    <ZyStage look={look} lands={f2(titleAt)}>
      <div
        className="zy-panel"
        data-drag-x="textDX"
        data-drag-y="textDY"
        style={{
          left, top, width: w, height: h, background: look.panel, color: look.panelInk,
          borderRadius: kind === "arch" ? `${f2(w / 2)}px ${f2(w / 2)}px ${r}px ${r}px` : r,
          paddingTop: archTop,
          opacity: panelIn > 0 ? 1 : 0,
          transform: `rotate(${f2((1 - panelIn) * -6 - 1.2 * look.tilt + look.jit(0) * 1.6)}deg) scale(${f2(eBack(panelIn) * (1 - leave) + kick)})`,
        }}
      >
        <svg className="zy-arrow" viewBox={`0 0 ${f2(w)} ${f2(h)}`} aria-hidden>
          {Array.from({ length: n }, (_, i) => {
            const [x, y] = ringPath.at((i / n) * ringPath.len);
            // 第一圈:灯头走过的才亮;之后三盏一组追着跑
            const on = headF < n ? i <= headF : (Math.floor(headF) - i + n * 100) % 3 === 0;
            const sized = 1 + look.jit(i, 8) * 0.14;
            return (
              <circle key={i} cx={x + inset + look.jit(i, 6) * 2.5} cy={y + inset + look.jit(i, 7) * 2.5} r={(on ? 9.5 : 7.5) * sized}
                fill={on ? look.line : look.panelInk} opacity={on ? 1 : 0.22} />
            );
          })}
        </svg>
        {label && (
          <div className="zy-big" style={{ fontSize: labelFs, maxWidth: cw, textAlign: "center", letterSpacing: "0.1em", marginBottom: labelFs * 0.5, opacity: subIn > 0 ? 1 : 0, transform: `translateY(${f2((1 - eBack(subIn)) * -16)}px)` }}>
            {label}
          </div>
        )}
        <div className="zy-big" style={{ fontSize: fs, opacity: titleIn > 0 ? 1 : 0, transform: `scale(${f2(eBack(titleIn))})` }}>
          {lines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l.join("")}</div>)}
        </div>
        {note && (
          <div className="zy-big" style={{ fontSize: noteFs, maxWidth: cw, textAlign: "center", marginTop: noteFs * 0.5, opacity: subIn > 0 ? 1 : 0, transform: `translateY(${f2((1 - eBack(subIn)) * 16)}px)` }}>
            {note}
          </div>
        )}
      </div>
    </ZyStage>
  );
}

export const zyTitleBulbsDef: EffectDef<ZyTitleBulbsParams> = {
  id: "zy-title-bulbs",
  addedAt: "2026-11-01",
  name: "ZyTitleBulbs",
  description: "灯泡牌开场 · 一圈灯追着亮,亮满一圈标题才蹦出,灯继续跑",
  tags: ["逐条落位", "环绕循环"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "half",

  fn: "opening-title",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    line1: "今晚开讲",
    line2: "",
    label: "",
    note: "",
    layout: "sign",
    place: "bottom",
    titleSize: 100,
    round: 60,
    bulbGap: 46,
    loopSec: 0.9,
    ...moveDefaults("text"),
  } as ZyTitleBulbsParams,
  controls: [
    { key: "line1", label: "标题第一行", type: "text" },
    { key: "line2", label: "标题第二行(空 = 不要)", type: "text" },
    { key: "label", label: "上面的小字(空 = 不要)", type: "text" },
    { key: "note", label: "下面的小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "牌子样子", type: "select",
      options: [{ label: "长方招牌", value: "sign" }, { label: "拱门招牌", value: "arch" }, { label: "圆牌,横版靠左", value: "round" }],
    },
    {
      key: "place", label: "放在哪", type: "select",
      options: [{ label: "上方", value: "top" }, { label: "居中", value: "center" }, { label: "下方", value: "bottom" }],
    },
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "round", label: "牌子圆润度", type: "range", min: 24, max: 300, step: 2, unit: "px" },
    { key: "bulbGap", label: "灯的疏密", type: "range", min: 32, max: 90, step: 1, unit: "px" },
    { key: "loopSec", label: "灯绕一圈(秒)", type: "range", min: 0.3, max: 2.5, step: 0.1, unit: "s" },
    ...moveControls("text", "牌子"),
  ],
  Component: ZyTitleBulbs,
};
