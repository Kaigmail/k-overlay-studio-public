import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  bezSplit, blinkAt, eBack, eIn, eOut, Eyes, f2, fitLines, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, prog, ring, safeZone, sizeControl, sizeOf, textUnits, useLook, useZyClock,
  type Pt, ZyClip, type ZyLookParams, ZyStage,
} from "./kit";

export interface ZyTermPeekParams extends ZyLookParams {
  /** 解释 */
  text: string;
  /** 术语 */
  title: string;
  note: string;
  /** 从侧边探头、一只手递卡 / 从底下冒头、两手举牌 / 从顶上倒挂、卡吊下来 */
  layout: "side" | "bottom" | "top";
  side: "left" | "right";
  titleSize: number;
  itemSize: number;
  /** 角色多大 % */
  bodySize: number;
  /** 递卡之前偷看几秒 */
  peekTime: number;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/**
 * 探头解释:一个块从画面边只露半张脸,先斜眼偷看说话的人,眨一下,转过来看你,
 * 这才探出半身,伸手把解释递上。退场时把卡收回去,缩回画外。
 */
function ZyTermPeek({ params, playToken }: EffectProps<ZyTermPeekParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const { w: W, h: H } = stage;
  const text = (params.text ?? "").trim();
  if (!text) return null;
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const layout = params.layout ?? "side";
  const onRight = params.side !== "left";
  const mx = (x: number) => (onRight ? x : W - x);
  const titleK = sizeOf(1, params.titleSize);
  const itemK = sizeOf(1, params.itemSize);
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const bodyK = (Number(params.bodySize) || 100) / 100;

  // 角色和卡的位置。home 是探出半身时的圆心,out 是缩回去的方向;card 按右边写,左边镜像
  const conf = vertical
    ? layout === "top"
      ? { B: 130, home: { x: mx(950), y: 40 }, out: { x: 0, y: -1 }, peekK: 0.5, card: { x: 60, w: 700, maxH: 200, top: 104 }, grip: "right" as const, arms: 1 }
      : layout === "bottom"
        ? { B: 170, home: { x: 540, y: 1720 }, out: { x: 0, y: 1 }, peekK: 1.1, card: { x: 80, w: 920, maxH: 400, bottom: 1500 }, grip: "bottom" as const, arms: 2 }
        : { B: 165, home: { x: mx(1020), y: 1370 }, out: { x: onRight ? 1 : -1, y: 0 }, peekK: 0.3, card: { x: 60, w: 760, maxH: 560, center: 1370 }, grip: "right" as const, arms: 1 }
    : layout === "top"
      ? { B: 170, home: { x: mx(1590), y: 50 }, out: { x: 0, y: -1 }, peekK: 0.5, card: { x: 1290, w: 570, maxH: 640, top: 320 }, grip: "top" as const, arms: 2 }
      : layout === "bottom"
        ? { B: 180, home: { x: mx(1590), y: 1010 }, out: { x: 0, y: 1 }, peekK: 0.55, card: { x: 1290, w: 570, maxH: 560, bottom: 750 }, grip: "bottom" as const, arms: 2 }
        : { B: 180, home: { x: mx(1860), y: 850 }, out: { x: onRight ? 1 : -1, y: 0 }, peekK: 0.3, card: { x: 1280, w: 580, maxH: 560, bottom: 640 }, grip: "bottom" as const, arms: 1 };
  const B = conf.B * bodyK;
  const c: { x: number; w: number; maxH: number; top?: number; bottom?: number; center?: number } = conf.card;

  // 卡的尺寸按内容算:字少卡就小,不留空
  const pad = vertical && layout === "top" ? 24 : 38;
  const titleFs = title ? Math.max(30, Math.min(72 * titleK, (c.w - 60) / (textUnits(title) + 1.1))) : 0;
  const titleRoom = title ? titleFs * 1.05 : 0;
  const noteFs = note ? Math.min(34, (c.w - pad * 2) / (textUnits(note) + 1.5)) : 0;
  const noteRoom = note ? noteFs * 2 : 0;
  // 能少一行就少一行:字号差得不多时不为了大一点点多折一行
  const fitBody = (L: number) => fitLines(text, c.w - pad * 2, c.maxH - pad * 2 - titleRoom - noteRoom, (title ? 72 : 88) * itemK, 24, L);
  const fullFit = fitBody(6);
  let body = fullFit;
  for (let L = 1; L < 6; L++) {
    const f = fitBody(L);
    if (f.fs >= fullFit.fs * 0.82) { body = f; break; }
  }
  const contentW = Math.max(...body.lines.map((l) => textUnits(l) * body.fs), title ? (textUnits(title) + 1.1) * titleFs + 30 : 0, note ? textUnits(note) * noteFs : 0);
  const cardW = Math.min(c.w, Math.max(240, contentW + pad * 2 + 10));
  const cardH = Math.min(c.maxH, pad * 2 + body.lines.length * body.fs * 1.3 + titleRoom + noteRoom);
  const cardY = (c.center !== undefined ? c.center - cardH / 2 : c.top !== undefined ? c.top : (c.bottom ?? 0) - cardH) + dy;
  // 字少时卡变窄,贴着角色那边收
  const slack = c.w - cardW;
  const cardX = (conf.out.y !== 0 && conf.arms === 2 ? (onRight ? c.x : W - c.x - c.w) + slack / 2 : onRight ? c.x + slack : W - c.x - c.w) + dx;
  const rest = { x: cardX, y: cardY, w: cardW, h: cardH };

  // 时间
  const peek = Number.isFinite(Number(params.peekTime)) ? Math.max(0, Number(params.peekTime)) : 0.7;
  const enter = 0.28;
  const turnAt = enter + peek;
  const lungeAt = turnAt + 0.16;
  const cardAt = lungeAt + 0.1;
  const cardEnd = cardAt + 0.42;
  const leave = leaveOf(0.48);
  const backK = eIn(prog(leave, 0, 0.6));
  const hideK = eIn(prog(leave, 0.45, 1));

  // 角色:藏着 → 露半张脸 → 探出半身 → 缩回去
  const off = (k: number) => k * B;
  let along = lerp(off(2.6), off(conf.peekK), eOut(prog(t, 0, enter)));
  along = lerp(along, 0, eBack(prog(t, lungeAt, lungeAt + 0.3)));
  along = lerp(along, off(2.6), hideK);
  const tau = t - lungeAt - 0.3;
  const squash = ring(tau, 20, 8) * 0.07;
  const bob = t > cardEnd ? Math.sin((t - cardEnd) * 2.4) * 5 : 0;
  const home = { x: conf.home.x + dx, y: conf.home.y + dy };
  const bc = { x: home.x + conf.out.x * along, y: home.y + conf.out.y * along + bob };
  const inward = { x: -conf.out.x, y: -conf.out.y };
  const bodyFill = look.tileNot(look.panel, 0)[0];

  // 手和卡:卡从角色身上被递出来
  const cardP = eOut(prog(t, cardAt, cardEnd)) * (1 - backK);
  const cardK = t < cardAt ? 0 : (t < cardEnd ? eBack(prog(t, cardAt, cardEnd)) : 1) * (1 - backK);
  const handOffset = (g: "right" | "bottom" | "top", u: number) => {
    if (g === "right") return { x: onRight ? rest.w : 0, y: rest.h * u };
    if (g === "bottom") return { x: rest.w * u, y: rest.h };
    return { x: rest.w * u, y: 0 };
  };
  // 倒挂时手抓卡的上沿,让开术语小牌
  const armEnds = conf.arms === 2 ? (conf.grip === "top" ? (onRight ? [0.56, 0.88] : [0.12, 0.44]) : [0.18, 0.82]) : [conf.grip === "bottom" ? (onRight ? 0.72 : 0.28) : 0.5];
  const sway = t > cardEnd ? Math.sin((t - cardEnd) * 2.4 + 0.6) * 4 : 0;
  const hit = ring(t - cardEnd, 22, 9) * 7;
  const cardShift = { x: (bc.x - (rest.x + rest.w / 2)) * (1 - cardP), y: (bc.y - (rest.y + rest.h / 2)) * (1 - cardP) + sway };
  const arms = armEnds.map((u, ai) => {
    const off0 = handOffset(conf.grip, u);
    const hand: Pt = {
      x: rest.x + rest.w / 2 + (off0.x - rest.w / 2) * cardK + cardShift.x,
      y: rest.y + rest.h / 2 + (off0.y - rest.h / 2) * cardK + cardShift.y,
    };
    const sideOff = conf.arms === 2 ? (ai ? 1 : -1) * B * 0.62 : 0;
    const from: Pt = { x: bc.x + inward.x * B * 0.55 + (conf.out.y !== 0 ? sideOff : 0), y: bc.y + inward.y * B * 0.55 + (conf.out.x !== 0 ? -B * 0.3 : 0) };
    const bend = (ai ? 1 : -1) * 46 + look.jit(ai, 6) * 30;
    const mid = (k: number) => ({ x: lerp(from.x, hand.x, k), y: lerp(from.y, hand.y, k) });
    const m1 = mid(0.33), m2 = mid(0.67);
    return { from, hand, d: bezSplit(from, { x: m1.x + (conf.out.y !== 0 ? bend : -40), y: m1.y + (conf.out.y !== 0 ? 0 : 50) }, { x: m2.x + (conf.out.y !== 0 ? bend * 0.6 : 30), y: m2.y }, hand, 1).d };
  });

  // 眼睛:先瞟人 → 转过来看你 → 瞟一眼卡 → 看你
  const personAt = vertical ? { x: W / 2, y: 650 } : { x: W / 2, y: 380 };
  const eyeK = B * 0.44;
  const eyePos = { x: bc.x + inward.x * B * 0.25, y: bc.y + inward.y * B * 0.25 };
  const toward = (p: Pt) => { const l = Math.hypot(p.x - eyePos.x, p.y - eyePos.y) || 1; return { x: ((p.x - eyePos.x) / l) * 0.28, y: ((p.y - eyePos.y) / l) * 0.28 }; };
  const gPerson = toward(personAt);
  const gCard = toward({ x: rest.x + rest.w / 2, y: rest.y + rest.h / 2 });
  const toYou = eOut(prog(t, turnAt, turnAt + 0.14));
  const toCard = eOut(prog(t, cardAt + 0.1, cardAt + 0.24)) * (1 - eOut(prog(t, cardEnd + 0.3, cardEnd + 0.46)));
  const gx = lerp(lerp(gPerson.x, 0, toYou), gCard.x, toCard);
  const gy = lerp(lerp(gPerson.y, 0, toYou), gCard.y, toCard);
  const lid = Math.max(lerp(0.42, 0.1, toYou), blinkAt(t, enter + peek * 0.5, 99) , blinkAt(t, cardEnd + 0.9, 2.3));

  const tall = conf.out.y > 0;
  const tiltCard = (onRight ? -1.6 : 1.6) * look.tilt + look.jit(0) * 1.6 + hit * 0.25;
  const [tagBg, tagFg] = look.tileNot(look.panel, 1);

  return (
    <ZyStage look={look} lands={[f2(lungeAt + 0.3), f2(cardEnd)].join(",")}>
      {cardK > 0 && (
        <div
          className="zy-tp-card zy-surface"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: rest.x, top: rest.y, width: rest.w, height: rest.h,
            background: look.panel, color: look.panelInk, padding: pad,
            transform: `translate(${f2(cardShift.x)}px,${f2(cardShift.y)}px) rotate(${f2(tiltCard)}deg) scale(${f2(cardK)})`,
          }}
        >
          {title && (
            <div
              className="zy-big zy-surface zy-tp-tag"
              style={{
                fontSize: titleFs, background: tagBg, color: tagFg,
                [onRight ? "left" : "right"]: pad * 0.6, top: -titleFs * 0.5,
                transform: `rotate(${f2((onRight ? -3 : 3) + look.jit(1) * 3)}deg)`,
              }}
            >
              {title}
            </div>
          )}
          <div className="zy-big" style={{ fontSize: body.fs, lineHeight: 1.3, marginTop: titleRoom * 0.72 }}>
            {body.lines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
          </div>
          {note && <div className="zy-big" style={{ fontSize: noteFs, fontWeight: 700, opacity: 0.72, marginTop: "0.7em", whiteSpace: "nowrap" }}>{note}</div>}
        </div>
      )}
      <ZyClip look={look}>
        {cardK > 0 && (
          <svg className="zy-arrow" viewBox={`0 0 ${W} ${H}`} aria-hidden>
            {arms.map((a, i) => (
              <g key={i}>
                <path className="zy-noodle zy-noodle--arm" d={a.d} />
                <circle cx={a.hand.x} cy={a.hand.y} r={21} fill={look.line} />
              </g>
            ))}
          </svg>
        )}
        <div className="zy-tp-body" style={{ left: bc.x, top: bc.y, width: B * 2, height: B * 2, marginLeft: -B, marginTop: -B, transform: `scale(${f2(1 + squash)},${f2(1 - squash)})` }}>
          <svg className="zy-mat" viewBox="0 0 100 100" width={B * 2} height={B * 2} style={{ overflow: "visible", display: "block" }} aria-hidden>
            <MatShape d={look.shape(0)} fill={bodyFill} look={look} viewScale={B / 50} />
            {tall && <MatShape d="M3 50H97V260H3Z" fill={bodyFill} look={look} viewScale={B / 50} />}
          </svg>
          <div style={{ position: "absolute", left: B + inward.x * B * 0.25, top: B + inward.y * B * 0.25, fontSize: eyeK, transform: "translate(-50%,-50%)" }}>
            <Eyes lid={lid} gx={gx} gy={gy} />
          </div>
        </div>
      </ZyClip>

    </ZyStage>
  );
}

export const zyTermPeekDef: EffectDef<ZyTermPeekParams> = {
  id: "zy-term-peek",
  addedAt: "2026-11-01",
  name: "ZyTermPeek",
  description: "探头解释 · 一个块从画面边只露半张脸,先斜眼偷看说话的人,再转过来看你,探出半身伸手把解释递上;也能从底下举牌或从顶上倒挂",
  tags: ["聚散飞行"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "term",
  selfExit: true,
  demo: { title: "这个词" },
  defaults: {
    ...LOOK_DEFAULTS,
    text: "用一句大白话,把它讲明白",
    title: "",
    note: "",
    layout: "side",
    side: "right",
    titleSize: 100,
    itemSize: 100,
    bodySize: 100,
    peekTime: 0.7,
    ...moveDefaults("text"),
  } as ZyTermPeekParams,
  controls: [
    { key: "title", label: "术语(空 = 不要)", type: "text" },
    { key: "text", label: "解释", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "从哪探头", type: "select",
      options: [{ label: "从侧边探头,一只手递卡", value: "side" }, { label: "从底下冒头,两手举牌", value: "bottom" }, { label: "从顶上倒挂,卡吊下来", value: "top" }],
    },
    {
      key: "side", label: "放人的哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    sizeControl("titleSize", "术语字号"),
    sizeControl("itemSize", "解释字号"),
    { key: "bodySize", label: "角色大小", type: "range", min: 60, max: 160, step: 1, unit: "%" },
    { key: "peekTime", label: "递卡之前偷看几秒", type: "range", min: 0, max: 2, step: 0.1, unit: "秒" },
    ...moveControls("text", "卡和角色"),
  ],
  Component: ZyTermPeek,
};
