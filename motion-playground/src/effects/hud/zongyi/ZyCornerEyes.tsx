import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, chapterIndex, chaptersOf, cl, eBack, eIn, eOut, f2, fitLines, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, prog, ring, rrect, safeZone, sizeControl, sizeOf,
  useLook, useZyClock, ZyClip, type ZyLookParams, ZyStage,
} from "./kit";

export interface ZyCornerEyesParams extends ZyLookParams {
  items: string;
  label: string;
  current: number;
  titleSize: number;
  /** 坐在角落 / 从画面边探出半个头 / 蹲在大字牌上 */
  layout: "sit" | "peek" | "sign";
  corner: "tl" | "tr" | "bl" | "br";
  /** 眼睛大小(%) */
  eyeSize: number;
  /** 换段时换眼神 */
  moods: boolean;
  boxDX: number; boxDY: number;
  __start?: number;
  __end?: number;
}

/** 每段一种眼神:lid 眼皮,gx/gy 瞳孔看哪,pk 瞳孔大小,tilt 两只眼各斜多少,cross 斗鸡 */
const MOODS = [
  { lid: 0.42, gx: 0.2, gy: 0.06, pk: 1, tilt: 0, cross: 0 }, // 半眯着斜看
  { lid: 0, gx: 0, gy: 0, pk: 0.62, tilt: 0, cross: 0 }, // 瞪大
  { lid: 0.2, gx: -0.1, gy: -0.24, pk: 1, tilt: -8, cross: 0 }, // 往上翻
  { lid: 0.1, gx: 0, gy: 0.04, pk: 0.95, tilt: 0, cross: 0.23 }, // 斗鸡
  { lid: 0.68, gx: 0.12, gy: 0.1, pk: 1.1, tilt: 10, cross: 0 }, // 眯成缝
  { lid: 0.3, gx: 0.26, gy: 0, pk: 0.9, tilt: 14, cross: 0 }, // 挑眉斜眼
];

/** 角落眼睛:角落一双大眼睛常驻,每换一段就眨一下、换一个眼神,旁边字牌翻成这一段的名字 */
function ZyCornerEyes({ params, playToken }: EffectProps<ZyCornerEyesParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.46);
  const cs = params.__start ?? 0;
  const { list } = chaptersOf(params.items, cs, D);
  const n = list.length;
  if (!n || leave >= 1) return null;

  const sz = safeZone(stage);
  const vertical = sz.vertical;
  const layout = params.layout ?? "sit";
  const corner = params.corner ?? "tr";
  const isLeft = corner[1] === "l";
  const isTop = corner[0] === "t";
  const sx = isLeft ? 1 : -1;
  const pin = Math.round(Number(params.current) || 0);
  const idx = chapterIndex(list, t + cs, pin);
  const since = pin > 0 ? t : t + cs - list[idx].start;
  const changed = pin > 0 ? false : idx > 0 || list[0].start > cs;

  // ── 大小和角落
  const eyePct = (Number(params.eyeSize) || 100) / 100;
  const margin = vertical ? 60 : 56;
  const edgeY = isTop ? (vertical ? 130 : 44) : vertical ? 1660 : stage.h - 44;
  const edgeX = isLeft ? margin : stage.w - margin;
  const sign = layout === "sign";
  const eyeD = (sign ? 62 : 84) * eyePct * (vertical ? 1.1 : 1);
  const peek = layout === "peek";
  const headW = eyeD * (peek ? 4.7 : 2.65), headH = eyeD * (sign ? 1.25 : 1.58);

  // 字能放多宽:横版上角不进脸,其余到中线
  const maxRoom = vertical ? stage.w - margin * 2 - (sign ? 0 : peek ? headW / 2 : headW + 16) : isTop ? 590 - (sign ? 0 : peek ? headW / 2 - margin : headW * 0.8) : 780;
  const want = sizeOf(sign ? 76 : 50, params.titleSize) * (vertical ? 1.1 : 1);
  const label = (params.label ?? "").trim();
  const fits = list.map((c) => fitLines(c.name, maxRoom - want * 0.8, want * 2.5, want, 24, 2));
  const prevI = Math.max(0, idx - 1);
  const flipOld = changed && since < 0.17;
  const shownI = flipOld ? prevI : idx;
  const shown = fits[shownI];
  const tagW = Math.max(...shown.lines.map((l) => Array.from(l).reduce((a, ch) => a + (/[\x00-\x7f]/.test(ch) ? 0.56 : 1), 0))) * shown.fs + shown.fs * 1.1;
  const tagH = shown.lines.length * shown.fs * 1.18 + shown.fs * 0.5;

  // ── 进退场
  const inP = eBack(prog(t, 0.02, 0.36));
  const out = eIn(prog(leave, 0.25, 1));
  const tagIn = eBack(prog(t, 0.24, 0.5)) * (1 - eIn(prog(leave, 0, 0.5)));
  // 探头版横着缩回边外,其余版往角上缩
  const hideDY = peek ? 0 : (isTop ? -1 : 1) * (headH + 120);
  const hideDX = sx * -1 * (peek ? headW * 0.55 + 40 : headW + 120);
  const bump = changed ? ring(since, 18, 7) * 0.13 : 0;

  // ── 眼神
  const useMoods = params.moods !== false;
  const seedShift = Math.abs(Math.round(look.seed)) % MOODS.length;
  const moodOf = (i: number) => (useMoods ? MOODS[(i + seedShift) % MOODS.length] : MOODS[0]);
  const m0 = moodOf(prevI), m1 = moodOf(idx);
  const mix = cl((since - 0.1) / 0.14);
  const m = changed && since < 0.24 ? { lid: lerp(m0.lid, m1.lid, mix), gx: lerp(m0.gx, m1.gx, mix), gy: lerp(m0.gy, m1.gy, mix), pk: lerp(m0.pk, m1.pk, mix), tilt: lerp(m0.tilt, m1.tilt, mix), cross: lerp(m0.cross, m1.cross, mix) } : m1;
  const changeBlink = changed && since < 0.24 ? Math.sin((since / 0.24) * Math.PI) : 0;
  const idleBlink = blinkAt(t, 1.3, 3.1);
  // 偶尔瞟一眼人,再转回来
  const glanceP = (t + 0.6) % 4.3;
  const glance = glanceP < 0.7 ? Math.sin((glanceP / 0.7) * Math.PI) : 0;
  const toPerson = sx * 0.26;
  const lid = Math.max(m.lid, changeBlink, idleBlink, leave > 0.1 ? eOut(prog(leave, 0.05, 0.3)) : 0);
  const baseGx = (isLeft ? 1 : -1) * m.gx;
  const gx = lerp(baseGx, toPerson, glance * 0.8);
  const gy = lerp(m.gy, isTop ? 0.12 : -0.08, glance * 0.8);

  const [headBg] = look.tile(1);
  const [tagBg, tagFg] = look.tileNot(headBg, idx + (seedShift ? 1 : 0));
  const dx = Number(params.boxDX) || 0, dy = Number(params.boxDY) || 0;
  const flipAng = !changed ? 0 : since < 0.17 ? (since / 0.17) * 90 : since < 0.36 ? -90 * (1 - eBack(prog(since, 0.17, 0.36))) : 0;
  const headRot = (isLeft ? -5 : 5) * look.tilt + look.jit(0) * 5 + (changed ? ring(since, 14, 5) * 6 : 0);

  // ── 版式:头和牌的位置
  let hx: number, hy: number, tx: number, ty: number, tagAlign: "left" | "right" = isLeft ? "left" : "right";
  if (layout === "peek") {
    hx = isLeft ? 0 : stage.w;
    hy = edgeY + (isTop ? 1 : -1) * headH * 0.5;
    tx = hx + sx * (headW / 2 + 12);
    ty = hy - tagH / 2;
  } else if (sign) {
    tx = edgeX;
    ty = isTop ? edgeY + headH * 0.72 : edgeY - tagH;
    hx = edgeX + sx * Math.max(headW * 0.56, Math.min(tagW, headW * 0.9) * 0.62);
    hy = ty - headH * 0.34;
  } else {
    hx = edgeX + sx * headW * 0.5;
    hy = edgeY + (isTop ? 1 : -1) * headH * 0.5;
    tx = hx + sx * (headW * 0.5 + 10);
    ty = hy - tagH / 2 + (isTop ? 8 : -8);
  }
  const lx = tagAlign === "left" ? tx : tx - tagW;
  const labelSize = Math.max(22, Math.min(want * 0.56, 40));
  const eyesEl = (
    <>
      {[0, 1].map((e) => {
        const cross = (e ? -1 : 1) * m.cross;
        return (
          <span className="zy-eye" key={e} style={{ position: "absolute", left: headW / 2 + (e ? 0.06 : -1.06) * eyeD + (peek ? sx * headW * 0.26 : 0), top: (headH - eyeD) / 2, fontSize: eyeD / 1.16, transform: `rotate(${f2((e ? 1 : -1) * m.tilt)}deg)` }}>
            <span className="zy-pupil" style={{ transform: `translate(${f2(gx + cross)}em,${f2(gy)}em) scale(${f2(m.pk)})` }} />
            <span className="zy-lid" style={{ transform: `scaleY(${f2(cl(lid))})` }} />
          </span>
        );
      })}
    </>
  );

  return (
    <ZyStage look={look} lands="0.36">
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${dx}px,${dy}px)` }}>
          <div
            className="zy-ce-tag zy-big zy-surface" data-drag-x="boxDX" data-drag-y="boxDY"
            style={{
              left: lx, top: ty, width: tagW, height: tagH, fontSize: shown.fs, background: flipOld ? look.tileNot(headBg, prevI + (seedShift ? 1 : 0))[0] : tagBg, color: flipOld ? look.tileNot(headBg, prevI + (seedShift ? 1 : 0))[1] : tagFg,
              opacity: tagIn > 0 ? 1 : 0, transformOrigin: `${isLeft ? 0 : 100}% 50%`,
              transform: `perspective(700px) rotateX(${f2(flipAng)}deg) rotate(${f2((isLeft ? 1.6 : -1.6) * look.tilt + look.jit(1) * 2.4)}deg) scale(${f2(Math.max(0, tagIn))})`,
            }}
          >
            {shown.lines.map((l, i) => <span key={i} style={{ display: "block", whiteSpace: "nowrap" }}>{l}</span>)}
          </div>
          {label && (
            <div className="zy-crew" style={{ position: "absolute", left: sign && !isTop ? hx - sx * (headW / 2 + 10) * -1 : lx + (isLeft ? 8 : tagW - 8), top: sign && !isTop ? hy - labelSize * 0.6 : isTop ? ty + tagH + 8 : ty - labelSize * 1.5, fontSize: labelSize, opacity: tagIn > 0 ? 1 : 0, padding: "0.2em 0.6em", transform: `translateX(${isLeft ? 0 : -100}%) scale(${f2(Math.max(0, tagIn))})` }}>{label}</div>
          )}
          <div
            className="zy-ce-head" data-drag-x="boxDX" data-drag-y="boxDY"
            style={{
              left: hx - headW / 2, top: hy - headH / 2, width: headW, height: headH, transformOrigin: isTop ? "50% 0" : "50% 100%",
              opacity: out < 1 ? 1 : 0,
              transform: `translate(${f2((1 - inP) * hideDX + out * hideDX)}px,${f2((1 - inP) * hideDY + out * hideDY )}px) rotate(${f2(headRot)}deg) scale(${f2(1 + bump)},${f2(1 - bump)})`,
            }}
          >
            <svg className="zy-mat" viewBox={`0 0 ${headW} ${headH}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }} aria-hidden>
              <MatShape d={rrect(0, 0, headW, headH, headH * 0.5)} fill={headBg} look={look} viewScale={1} />
            </svg>
            {eyesEl}
          </div>
        </div>
      </ZyClip>
    </ZyStage>
  );
}

export const zyCornerEyesDef: EffectDef<ZyCornerEyesParams> = {
  id: "zy-corner-eyes",
  addedAt: "2026-11-01",
  name: "ZyCornerEyes",
  description: "角落眼睛 · 角落一双大眼睛全程常驻,每换一段眨一下、换一种眼神,字牌翻成这一段的名字,偶尔瞟一眼人",
  tags: ["翻转轮换"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "persistent",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "开场|第一段|第二段|收尾",
    label: "",
    current: 0,
    titleSize: 100,
    layout: "sit",
    corner: "tr",
    eyeSize: 100,
    moods: true,
    ...moveDefaults("box"),
  } as ZyCornerEyesParams,
  controls: [
    { key: "items", label: "每一段(每行:名字,开始秒。秒是时间轴上的绝对秒;都不写秒就按卡长平均分。多少段都显示)", type: "textarea", rows: 4 },
    { key: "label", label: "小牌(空 = 不要)", type: "text" },
    { key: "current", label: "停在第几段(0 = 按时间走)", type: "range", min: 0, max: 20, step: 1, unit: "" },
    sizeControl("titleSize", "字号"),
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "坐在角落", value: "sit" }, { label: "从画面边探出半个头", value: "peek" }, { label: "蹲在大字牌上", value: "sign" }],
    },
    {
      key: "corner", label: "哪个角", type: "select",
      options: [{ label: "右上", value: "tr" }, { label: "左上", value: "tl" }, { label: "右下", value: "br" }, { label: "左下", value: "bl" }],
    },
    { key: "eyeSize", label: "眼睛大小", type: "range", min: 50, max: 200, step: 1, unit: "%" },
    { key: "moods", label: "换段时换眼神", type: "toggle" },
    ...moveControls("box", "整块"),
  ],
  Component: ZyCornerEyes,
};
