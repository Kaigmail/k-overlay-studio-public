import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, clampCx, eBack, eIn, eInOut, eOut, Eyes, f2, fitLines, fitTime, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseRows, pathTo, pointAt, prog, rrect, safeZone, sampleCurve, sizeControl, sizeOf, textUnits, useLook, useZyClock,
  ZyClip, type Pt, type ZyLookParams, ZyStage, foldRows, headSlots } from "./kit";

export interface ZyTimeBeadsParams extends ZyLookParams {
  /** 时间,事件,说明。| 隔开,超过 6 颗的并进最后一颗 */
  items: string;
  title: string;
  note: string;
  /** 挂在人胸前的项链 / 贴底波浪一串 / 人一侧垂下来的帘子 */
  layout: "necklace" | "wave" | "curtain";
  side: "left" | "right";
  titleSize: number;
  itemSize: number;
  /** 每颗隔几秒,0 = 按卡长自动 */
  stepGap: number;
  /** 珠子大小 */
  beadSize: number;
  /** 面条粗细 */
  thick: number;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/** 串珠子:面条头带着眼睛钻过一颗颗不同形状的白珠子,穿过的珠子上色、咔哒一声把前面的震一下,时间点的字跟着冒出来 */
function ZyTimeBeads({ params, playToken }: EffectProps<ZyTimeBeadsParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const rows = foldRows(parseRows(params.items), 6).map((r) => ({ time: r[0] ?? "", event: r[1] ?? "", desc: r[2] ?? "" }));
  if (!rows.length) return null;
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "necklace";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const n = rows.length;
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const thick = Math.max(6, Number(params.thick) || 20);
  const beadK = (Number(params.beadSize) || 100) / 100;
  const titleK = sizeOf(1, params.titleSize);
  const itemK = sizeOf(1, params.itemSize);
  const col = onRight ? safe.side.right : safe.side.left;

  // 线的走向
  let ctrl: Pt[];
  if (layout === "necklace") {
    ctrl = vertical
      ? [{ x: -60, y: 1010 }, { x: 70, y: 1200 }, { x: 250, y: 1450 }, { x: 540, y: 1570 }, { x: 830, y: 1450 }, { x: 1010, y: 1200 }, { x: 1140, y: 1010 }]
      : [{ x: 60, y: -80 }, { x: 150, y: 340 }, { x: 420, y: 800 }, { x: 960, y: 985 }, { x: 1500, y: 800 }, { x: 1770, y: 340 }, { x: 1860, y: -80 }];
  } else if (layout === "wave") {
    const y0 = vertical ? 1520 : 950;
    const amp = (vertical ? 44 : 30) * (0.5 + Math.max(0, look.tilt) * 0.5);
    ctrl = Array.from({ length: 9 }, (_, i) => ({ x: lerp(-90, stage.w + 90, i / 8), y: y0 + (i % 2 ? -amp : amp) + look.jit(i, 2) * 8 }));
  } else {
    const hx = vertical ? (onRight ? stage.w - 170 : 170) : onRight ? col.x0 + 86 : col.x1 - 86;
    const y0 = vertical ? safe.band.bottom.y0 - 50 : -70;
    const y1 = vertical ? 1680 : 1060;
    ctrl = Array.from({ length: 6 }, (_, i) => ({ x: hx + (i % 2 ? 10 : -10) * (0.4 + Math.max(0, look.tilt) * 0.6) + look.jit(i, 2) * 6, y: lerp(y0, y1, i / 5) }));
  }
  const curve = sampleCurve(ctrl);
  const L = curve.len[curve.len.length - 1];
  // 珠子在线上的位置:可见那段均匀分
  const span = layout === "necklace"
    ? (vertical ? [0.2, 0.8] : [0.14, 0.86])
    : layout === "wave" ? (vertical ? [0.16, 0.84] : [0.12, 0.88]) : vertical ? [title ? 0.26 : 0.14, 0.92] : [title ? 0.24 : 0.13, 0.91];
  const uOf = (i: number) => (n === 1 ? 0.5 : lerp(span[0], span[1], i / (n - 1)));
  const posS = rows.map((_, i) => uOf(i) * L);
  const beadP = posS.map((s) => pointAt(curve, s));
  const spacing = n > 1 ? (span[1] - span[0]) * L / (n - 1) : 400;
  const curtain = layout === "curtain";
  const S = Math.min(curtain ? spacing * 0.92 : spacing * 0.72, vertical ? 176 : layout === "wave" ? 150 : 190) * beadK;

  // 时间
  const manual = Number(params.stepGap) || 0;
  const gap = manual > 0 ? manual : Math.max(0.42, Math.min(1.7, Number.isFinite(D) ? (D * 0.72 - 1) / Math.max(1, n) : 0.6));
  const hitAt = (i: number) => 0.9 + i * gap;
  const lands = rows.map((_, i) => f2(hitAt(i))).join(",");
  const out = eIn(leaveOf(0.45));
  const allDone = hitAt(n - 1) + 0.3;
  // 线头走到哪:每段匀到下一颗,到珠子上顿一下
  const headS = (() => {
    if (t < hitAt(0)) return lerp(0, posS[0], eOut(prog(t, 0.34, hitAt(0))));
    for (let i = 0; i < n - 1; i++) {
      if (t < hitAt(i + 1)) {
        const a = hitAt(i) + 0.06;
        return lerp(posS[i], posS[i + 1], eInOut(prog(t, a, hitAt(i + 1))));
      }
    }
    return lerp(posS[n - 1], Math.min(L, posS[n - 1] + (curtain ? 70 : S * 1.3)), eOut(prog(t, hitAt(n - 1) + 0.05, allDone + 0.3)));
  })();
  // 收走:面条从头往回抽,珠子往下掉
  const pull = eInOut(leaveOf(0.5));
  const tipS = headS * (1 - pull);
  const head = pointAt(curve, tipS);
  const ahead = pointAt(curve, tipS + 6);
  const headA = Math.atan2(ahead.y - head.y, ahead.x - head.x);
  const lid = Math.max(0.06, blinkAt(t, 1.2, 2.3));
  const beadIn = (i: number) => eBack(prog(t, 0.02 + i * 0.04, 0.26 + i * 0.04));
  // 咔哒:一颗穿上,已穿的沿线震过去
  const quake = (i: number) => {
    let s = 0;
    rows.forEach((_, k) => {
      if (k === i) return;
      const tau = t - hitAt(k) - Math.abs(i - k) * 0.04;
      if (tau > 0) s += (Math.exp(-tau * 9) * Math.sin(tau * 24) * 9) / (Math.abs(i - k) + 0.3);
    });
    return s;
  };
  const headR = thick * 1.7;

  // 字放哪
  const faceY1 = safe.face.y1;
  /** 珠子多宽:时间长的变胶囊,但别宽到碰邻居 */
  const beadW = (i: number) => textUnits(rows[i].time) > 3.2 ? Math.max(S, Math.min(textUnits(rows[i].time) * S * 0.2 + S * 0.5, S * 1.8, curtain ? Infinity : spacing * 0.96)) : S;
  const place = (i: number) => {
    const W = beadW(i);
    const p = { ...beadP[i], x: clampCx(beadP[i].x, W, stage.w, 12) };
    const r = Math.max(S * 0.56, W / 2 + 4);
    if (curtain) {
      const inward = vertical ? (onRight ? -1 : 1) : onRight ? 1 : -1;
      const room = vertical ? stage.w - 170 - S / 2 - 60 - 60 : Math.max(180, (inward > 0 ? stage.w - 40 - (p.x + r + 14) : p.x - r - 14 - 40));
      return { kind: inward > 0 ? "right" as const : "left" as const, x: p.x + inward * (r + 14), y: p.y, room };
    }
    if (layout === "necklace" && !vertical && p.y < faceY1 + 30 && (p.x < safe.face.x0 - 40 || p.x > safe.face.x1 + 40)) {
      const inner = p.x < stage.w / 2;
      const room = inner ? safe.face.x0 - (p.x + r + 12) : p.x - r - 12 - safe.face.x1;
      if (room > 170) return { kind: inner ? "right" as const : "left" as const, x: p.x + (inner ? 1 : -1) * (r + 12), y: p.y, room };
      const room2 = inner ? p.x - r - 12 - 40 : stage.w - 40 - (p.x + r + 12);
      if (room2 > 170) return { kind: inner ? "left" as const : "right" as const, x: p.x + (inner ? -1 : 1) * (r + 12), y: p.y, room: room2 };
    }
    // 竖版项链六颗胶囊挤在一起时,倒数第二颗的字牌往上会盖住最后一颗的时间,翻到碗外面
    const tight = vertical && layout === "necklace" && n >= 5 && W > S && (i === 1 || i === n - 2);
    const above = !tight && (layout === "necklace" || !vertical || i % 2 === 0);
    const w = Math.min(Math.max(spacing * 0.98, 200), vertical ? 330 : 420);
    return { kind: above ? "above" as const : "below" as const, x: p.x, y: above ? p.y - r - 12 : p.y + r + 12, room: w };
  };
  const eventMax = (vertical ? 48 : 48) * itemK;
  const titleIn = eBack(prog(t, 0.1, 0.36));
  const noteIn = eBack(prog(t, allDone, allDone + 0.26));
  const titleFs = (vertical ? 50 : 46) * titleK;
  const noteFs = (vertical ? 34 : 30) * itemK;
  const titlePos = curtain
    ? { x: vertical ? stage.w / 2 : (col.x0 + col.x1) / 2, y: vertical ? safe.band.bottom.y0 : 18 }
    : layout === "necklace"
      ? { x: stage.w / 2, y: vertical ? 1110 : 730 }
      : { x: vertical ? stage.w / 2 : (safe.side.left.x0 + safe.side.left.x1) / 2, y: vertical ? safe.band.bottom.y0 : 610 };
  const notePos = curtain
    ? { x: vertical ? stage.w / 2 : titlePos.x, y: vertical ? safe.band.bottom.y0 + titleFs * 1.6 : stage.h - 60 }
    : layout === "necklace"
      ? { x: stage.w / 2, y: titlePos.y + (title ? titleFs * 1.6 : 0) }
      : { x: vertical ? stage.w / 2 : (safe.side.right.x0 + safe.side.right.x1) / 2, y: vertical ? safe.band.bottom.y0 + (title ? titleFs * 1.6 : 0) : 610 };

  const heads = headSlots(stage, title, note, titleFs, noteFs, { always: layout === "necklace", limit: 500 });
  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(dx)}px,${f2(dy)}px)` }}>
          {/* 面条 */}
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ left: 0, top: 0, width: stage.w, height: stage.h, zIndex: 2 }}>
            <path className="zy-noodle" d={pathTo(curve, tipS)} style={{ strokeWidth: thick }} />
          </svg>
          {/* 珠子 */}
          {rows.map((r, i) => {
            const e = beadIn(i);
            if (e <= 0) return null;
            const T = hitAt(i);
            const tau = t - T;
            const on = tau >= 0;
            const p = beadP[i];
            const [bg, fg] = look.tile(i);
            const pop = on ? 1 + Math.exp(-tau * 6) * Math.cos(tau * 18) * 0.36 : 1 - eIn(prog(t, T - 0.1, T)) * 0.1;
            const spin = on ? (1 - eOut(prog(tau, 0, 0.42))) * (i % 2 ? 180 : -180) : 0;
            const rest = (i % 2 ? 1 : -1) * 4 * look.tilt + look.jit(i, 5) * 8;
            const q = quake(i);
            const fall = out * out * (300 + 90 * (n - i)) * (pull > 0 ? 1 : 0);
            const sway = curtain && on ? Math.sin(t * 2.2 + i * 0.7) * 5 : 0;
            const wide = textUnits(r.time) > 3.2;
            const W = beadW(i);
            const H = wide ? S * 0.74 : S;
            // 超限并进来的一段时间可能很长:折行,整颗挪回画内,不贴边裁
            const timeFit = fitTime(r.time, W * (wide ? 0.84 : 0.76), H * 0.84, Math.min(S * 0.36 * titleK, 72), 18, 3);
            const fs = timeFit.fs;
            const beadX = clampCx(p.x + sway, W, stage.w, 12);
            const d = wide ? rrect(0, 0, W, H, H / 2) : look.shape(i);
            const stacked = !wide && textUnits(r.time) > 1.7;
            return (
              <div key={i} style={{ position: "absolute", left: beadX, top: p.y + q + fall, width: 0, height: 0, zIndex: on ? 4 : 1, transform: `rotate(${f2(rest + q * 0.6)}deg) scale(${f2(e * pop * (1 - out))})` }}>
                <svg className="zy-mat" viewBox={wide ? `0 0 ${f2(W)} ${f2(H)}` : "0 0 100 100"} aria-hidden style={{ position: "absolute", left: -W / 2, top: -H / 2, width: W, height: H, overflow: "visible", transform: `rotate(${f2(wide ? 0 : spin)}deg)` }}>
                  <MatShape d={d} fill={on ? bg : "#ffffff"} look={look} viewScale={wide ? 1 : S / 100} />
                  {!on && <circle cx={wide ? W / 2 : 50} cy={wide ? H / 2 : 50} r={wide ? H * 0.16 : 16} fill="#111014" fillOpacity={0.22} />}
                </svg>
                <div className="zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", left: -W / 2, top: -H / 2, width: W, height: H, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", textAlign: "center", lineHeight: 1.08, color: fg, fontSize: stacked ? fs * 1.02 : fs, pointerEvents: "auto", cursor: "move", opacity: on ? 1 : 0, transform: `rotate(${f2(-rest)}deg) scale(${f2(eOut(prog(tau, 0, 0.14)))})` }}>
                  {timeFit.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                </div>
              </div>
            );
          })}
          {/* 字 */}
          {rows.map((r, i) => {
            if (!r.event && !r.desc) return null;
            const signIn = eBack(prog(t, hitAt(i) + 0.05, hitAt(i) + 0.3));
            if (signIn <= 0) return null;
            const g = place(i);
            const horizontal = g.kind === "left" || g.kind === "right";
            const ev = fitLines(r.event, g.room - 34, horizontal ? Math.min(104, curtain ? spacing * (r.desc ? 0.6 : 0.9) : 104) : eventMax * (textUnits(r.event) * 24 > (g.room - 34) * 2 ? 4 : 2.5), eventMax, 22, textUnits(r.event) * 24 > (g.room - 34) * 2 ? 4 : 2);
            const de = r.desc ? fitLines(r.desc, g.room - 34, curtain ? Math.min(60, spacing * 0.28) : 130, ev.fs * 0.66, 18, 5) : null;
            const unitsW = Math.max(...ev.lines.map((l) => textUnits(l) * ev.fs), ...(de ? de.lines.map((l) => textUnits(l) * de.fs) : [0]));
            const w = Math.min(g.room, unitsW + ev.fs * 0.95);
            const x = horizontal ? g.x : Math.max(w / 2 + 14, Math.min(stage.w - w / 2 - 14, g.x));
            const [bg, fg] = ["#ffffff", "#111014"];
            const q = quake(i);
            const fall = out * out * (300 + 90 * (n - i));
            return (
              <div key={i} className="zy-surface zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{
                position: "absolute", width: w, pointerEvents: "auto", cursor: "move", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: "0.24em 0", borderRadius: "0.36em", background: bg, color: fg, fontSize: ev.fs, lineHeight: 1.16, zIndex: 5,
                left: g.kind === "left" ? x - w : horizontal ? x : x - w / 2,
                top: g.y + q * 0.5 + fall,
                translate: horizontal ? "0 -50%" : g.kind === "above" ? "0 -100%" : undefined,
                transformOrigin: g.kind === "left" ? "100% 50%" : g.kind === "right" ? "0 50%" : g.kind === "above" ? "50% 100%" : "50% 0",
                transform: `rotate(${f2((i % 2 ? 1 : -1) * 1 * look.tilt + look.jit(i, 6) * 1.5)}deg) scale(${f2(signIn * (1 - out))})`,
              }}>
                {ev.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                {de && <div style={{ fontSize: de.fs, opacity: 0.66, marginTop: "0.18em", fontWeight: 700, lineHeight: 1.16 }}>{de.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>}
              </div>
            );
          })}
          {/* 面条头 */}
          {t > 0.34 && tipS > 1 && (
            <div style={{ position: "absolute", left: head.x, top: head.y, width: 0, height: 0, zIndex: 6 }}>
              <svg width="1" height="1" aria-hidden style={{ position: "absolute", overflow: "visible" }}>
                <circle r={headR} fill="var(--zy-line)" />
                <circle cx={f2(Math.cos(headA) * headR * 0.6)} cy={f2(Math.sin(headA) * headR * 0.6)} r={headR * 0.8} fill="var(--zy-line)" />
              </svg>
              <Eyes lid={lid} gx={Math.cos(headA) * 0.14} gy={Math.sin(headA) * 0.14} style={{ position: "absolute", left: 0, top: 0, translate: "-50% -50%", fontSize: headR * 0.72 }} />
            </div>
          )}
        </div>
      </ZyClip>
      {title && (
        <div className="zy-crew" style={{ position: "absolute", margin: 0, left: titlePos.x + dx, top: titlePos.y + dy, fontSize: titleFs, padding: "0.24em 0.62em", translate: "-50% 0", ...heads.a, zIndex: 7, transform: `rotate(${f2(-1.4 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(titleIn * (1 - out))})` }}>
          {title}
        </div>
      )}
      {note && noteIn > 0 && (
        <div className="zy-crew" style={{ position: "absolute", margin: 0, left: notePos.x + dx, top: notePos.y + dy, fontSize: noteFs, padding: "0.22em 0.56em", translate: "-50% 0", ...heads.b, zIndex: 7, transform: `rotate(${f2(1.4 * look.tilt + look.jit(10) * 2)}deg) scale(${f2(noteIn * (1 - out))})` }}>
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zyTimeBeadsDef: EffectDef<ZyTimeBeadsParams> = {
  id: "zy-time-beads",
  addedAt: "2026-11-01",
  name: "ZyTimeBeads",
  description: "串珠子 · 带眼睛的面条头钻过一颗颗不同形状的白珠子,穿过就上色、把前面的震一下,时间点的字冒出来;串成项链挂在人胸前,也能贴底成波浪或在人一侧垂成帘子",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "timeline",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "起步,先试一次|半年,找到门道|一年,稳定下来|现在,开始放大",
    title: "",
    note: "",
    layout: "necklace",
    side: "right",
    titleSize: 100,
    itemSize: 100,
    stepGap: 0,
    beadSize: 100,
    thick: 20,
    ...moveDefaults("text"),
  } as ZyTimeBeadsParams,
  controls: [
    { key: "items", label: "时间,事件,说明(| 隔开,超过 6 颗的并进最后一颗)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "怎么串", type: "select",
      options: [{ label: "项链挂在人胸前", value: "necklace" }, { label: "贴底波浪一串", value: "wave" }, { label: "人一侧垂下来的帘子", value: "curtain" }],
    },
    {
      key: "side", label: "帘子放哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    sizeControl("titleSize", "珠子上的字号"),
    sizeControl("itemSize", "说明字号"),
    { key: "stepGap", label: "每颗隔几秒(0 = 按卡长自动)", type: "range", min: 0, max: 4, step: 0.1, unit: "秒" },
    { key: "beadSize", label: "珠子大小", type: "range", min: 50, max: 160, step: 1, unit: "%" },
    { key: "thick", label: "面条粗细", type: "range", min: 6, max: 44, step: 1, unit: "px" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyTimeBeads,
};
