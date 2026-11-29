import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { AVATAR_CONTROLS, AVATAR_DEFAULTS, NUM, ProAvatar, ProLabel, SANS, cl, eInOut, eOut, f2, fillCss, frameControls, frameDefaults, frameGeom, prog, avatarLayout, proAvatarDef, proAvatarCues, landReal, proControls, proDefaults, proTone, titleFont, usePro, type AvatarAnchor, type ProAvatarParams, type ProCommon } from "./libraryKit";

export interface ProChapterParams extends ProCommon, ProAvatarParams {
  title: string;
  label: string;
  number: string;
  note: string;
  numberSide: "right" | "left";
  numberColor: "ghost" | "accent";
  direction: "toLeft" | "toRight";
  textDX?: number; textDY?: number; textDW?: number;
}

const LAYOUTS = ["slide", "rail", "center"] as const;

const anchor: AvatarAnchor = (p, s, vertical) => {
  const layout = avatarLayout(p, LAYOUTS);
  return vertical
    ? { inAt: 1, leave: 0.8, cx: layout === "rail" ? s.w - 300 : s.w / 2, cy: layout === "center" ? s.h - 330 : layout === "rail" ? 410 : 620 }
    : layout === "rail"
      ? { inAt: 1, leave: 0.8, cx: s.w - 330, cy: 350 }
      : p.numberSide === "left" ? { inAt: 1, leave: 0.8, cx: 340, cy: s.h - 300 } : { inAt: 1, leave: 0.8, cx: s.w - 340, cy: s.h - 300 };
};

/**
 * 分隔页:两层颜色一路穿过画面,大章号跑得比颜色快,字跑得比颜色慢,靠速度差出前后。
 * 版式:大章号衬底 / 左侧色条放章号 / 章号在上居中。退场不倒放,继续走出去,像翻过了这一页。
 * 章号留空时(比如从别的章节卡换过来)不画章号,文字照常。
 */
const DEMO_TITLE = "这里写章节名";

function ProChapter({ params, playToken }: EffectProps<ProChapterParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-chapter", LAYOUTS, playToken, proAvatarCues(params, stage, vertical, anchor));
  const { t, look, tone, material, shape, layout, v, titleK, itemK } = k;
  const w = stage.w;
  const raw = k.exit(0.8) > 0 ? Math.cbrt(k.exit(0.8)) : 0; // 退场匀一点,不要 eIn 的慢起步
  const c = proTone(tone, look);
  const dir = params.direction === "toRight" ? -1 : 1;
  const numLeft = params.numberSide === "left";
  const inLead = eInOut(prog(t, 0, 0.72));
  const inMain = eInOut(prog(t, 0.12, 0.78));
  const leadOut = eInOut(cl(raw * 1.25 - 0.25));
  const mainOut = eInOut(cl(raw * 1.25));
  const leadX = w * (1 - inLead) - w * leadOut;
  const mainX = w * (1 - inMain) - w * mainOut;
  const numIn = eOut(prog(t, 0.14 + v.delay(1), 0.91));
  const numX = (1 - numIn) * w * 0.9 - Math.max(0, t - 0.6) * 9 * v.swayK * v.swayDir - mainOut * w * 0.55;
  const textX = (1 - eOut(prog(t, 0.3 + v.delay(2), 0.65))) * 340 + mainOut * 240;
  const shade = eOut(prog(t, 0.2, 0.4));
  const g = frameGeom(params, "text", 800);
  const titleLen = Math.max(1, (params.title ?? "").length);
  const center = layout === "center";
  const rail = layout === "rail";
  const room = center || vertical ? stage.w - 180 : rail ? stage.w - 880 : 980;
  const titleSize = Math.floor(Math.min((vertical ? 104 : 112) * titleK, room / titleLen));
  const textBox: CSSProperties = vertical
    ? (center ? { left: 90, right: 90, top: 560, textAlign: "center" } : rail ? { left: 90, right: 90, top: 980 } : { left: 90, right: 90, top: 1120 })
    : center ? { left: 90, right: 90, top: 470, textAlign: "center" }
    : rail ? { left: 620, right: 90, bottom: 170 }
    : numLeft ? { right: 130, width: 980, bottom: 170, textAlign: "right" } : { left: 130, width: 980, bottom: 170 };
  // 章号和说明是额外内容:只有章节名还是示范那句时才显示配套示范
  const number = params.number || "";
  const note = params.note || "";
  const numberNode = (px: number, color: string, style: CSSProperties) =>
    number ? <div style={{ position: "absolute", font: `400 ${px}px/0.8 ${NUM}`, fontVariantNumeric: "lining-nums", color, whiteSpace: "nowrap", ...style }}>{number}</div> : null;

  return (
    <div className="hud pro-stage" data-land={landReal("1")} style={{ width: stage.w, height: stage.h, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, background: c.pop, transform: `translateX(${f2(leadX * dir)}px)` }} />
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", ...fillCss(material, c.bg, c.acc), color: c.ink, transform: `translateX(${f2(mainX * dir)}px)` }}>
        {layout === "slide" && numberNode(vertical ? 620 : 800, params.numberColor === "accent" ? c.pop : c.ghost, {
          ...(vertical ? (numLeft ? { left: 60, top: 430 } : { right: 60, top: 430 }) : numLeft ? { left: 40, top: 150 } : { right: 40, top: 150 }),
          transform: `translateX(${f2(numX * dir)}px)`,
        })}
        {rail && (
          <div style={{ position: "absolute", background: c.bg2, ...(vertical ? { left: 0, top: 0, width: stage.w, height: 820 } : { left: 0, top: 0, width: 520, height: stage.h }), transform: `translateX(${f2(numX * 0.4 * dir)}px)` }}>
            {numberNode(vertical ? 380 : 300, c.pop2, vertical ? { left: 90, bottom: 110 } : { left: 70, bottom: 170 })}
          </div>
        )}
        {center && numberNode(vertical ? 300 : 280, params.numberColor === "ghost" ? c.ghost : c.pop, {
          left: 0, right: 0, textAlign: "center", top: vertical ? 220 : 130, transform: `translateX(${f2(numX * 0.5 * dir)}px)`,
        })}
        <div {...{ "data-drag-x": "textDX", "data-drag-y": "textDY" }} style={{ position: "absolute", pointerEvents: "auto", cursor: "grab", ...textBox, transform: `translate(${f2(textX * dir + g.dx)}px,${g.dy}px) scale(${f2(g.k)})`, opacity: f2(shade) }}>
          <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.bg} tracking={v.tracking + 0.06} font={`500 ${Math.round((vertical ? 40 : 34) * itemK)}px/1.4 ${SANS}`} style={{ marginBottom: 22 }} />
          <div style={{ font: `600 ${titleSize}px/${f2(1.2 * v.lead)} ${titleFont(look)}`, whiteSpace: "nowrap" }}>{params.title}</div>
          {note && <div style={{ font: `400 ${Math.round((vertical ? 44 : 40) * itemK)}px/1.5 ${SANS}`, color: c.sub, marginTop: 26 }}>{note}</div>}
        </div>
      </div>
      <ProAvatar params={params} t={k.rt} color={rail && vertical ? c.sub2 : c.acc} anchor={anchor} />
    </div>
  );
}

export const proChapterDef: EffectDef<ProChapterParams> = {
  id: "pro-chapter",
  fn: "chapter",
  addedAt: "2026-11-01",
  name: "ProChapter",
  description: "分隔页 · 两层颜色横穿画面换场,大章号带着速度差滑过,退场继续往前走",
  tags: ["扫过点亮"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  selfExit: true,
  ...proAvatarDef(anchor),
  demo: { label: "第二部分", number: "02", note: "可以再写一句本章讲什么" },
  defaults: {
    title: DEMO_TITLE,
    label: "",
    number: "",
    note: "",
    numberSide: "right",
    numberColor: "ghost",
    direction: "toLeft",
    ...proDefaults("tone"),
    ...frameDefaults("text"),
    ...AVATAR_DEFAULTS,
  },
  controls: [
    ...proControls("tone", [{ label: "大章号衬底", value: "slide" }, { label: "一侧色条放章号", value: "rail" }, { label: "章号在上,居中", value: "center" }]),
    { key: "numberSide", label: "章号在哪边", type: "select", options: [{ label: "右", value: "right" }, { label: "左", value: "left" }] },
    { key: "numberColor", label: "章号颜色", type: "select", options: [{ label: "淡,衬在后面", value: "ghost" }, { label: "强调色,醒目", value: "accent" }] },
    { key: "direction", label: "换场方向", type: "select", options: [{ label: "从右往左", value: "toLeft" }, { label: "从左往右", value: "toRight" }] },
    { key: "number", label: "章号(大字,可空)", type: "text" },
    { key: "label", label: "小标题", type: "text" },
    { key: "title", label: "章节名", type: "text" },
    { key: "note", label: "一句说明(可空)", type: "text" },
    ...frameControls("text", "文字块"),
    ...AVATAR_CONTROLS,
  ],
  Component: ProChapter,
};
