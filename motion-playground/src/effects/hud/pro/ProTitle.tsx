// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { proFit, ProLabel, SANS, landReal, cl, eInOut, eOut, f2, fillCss, prog, proControls, proDefaults, proPalette, titleFont, usePro, useProMove, type ProCommon, proMergeList } from "./libraryKit";

export interface ProTitleParams extends ProCommon {
  line1: string;
  line2: string;
  label: string;
  note: string;
  showLine: "on" | "off";
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["low", "center", "high"] as const;

/** 竖版窄,没手动换行的长标题在逗号处断开 */
function splitTitle(title: string, vertical: boolean) {
  const raw = (title ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
  if (raw.length > 1 || !vertical || (raw[0]?.length ?? 0) <= 7) return proMergeList(raw, 3, " ");
  const s = raw[0] ?? "";
  const mid = s.length / 2;
  const marks = [...s.matchAll(/[,，、:：]/g)].map((m) => (m.index ?? 0) + 1);
  const at = marks.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0] ?? Math.ceil(mid);
  return [s.slice(0, at), s.slice(at)];
}

/**
 * 标题页:一根细线从左划过整个画面,划到哪,字就从线后面升到哪。
 * 线是一道折痕:线上的标题立着,线下的副标题铺向观众,整块空间缓慢摆动。
 * 版式:线在下方靠左 / 线在中央对称 / 线在上方,标题落在线下。
 * 「穿到人身后」不压暗画面,线加粗:把抠好的人叠到这张卡上层时,线和字被人挡住才有景深。
 */
function ProTitle({ params, playToken }: EffectProps<ProTitleParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-title", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eInOut(k.exit(0.8));
  const c = proPalette(carrier, look);
  const center = layout === "center";
  const high = layout === "high";
  const behind = carrier === "behind";
  const pad = vertical ? 90 : 130;
  const lines = splitTitle(params.line1, vertical);
  const maxLen = Math.max(1, ...lines.map((l) => l.length));
  const low = !high && !center;
  // 横版默认版式要整个落在下巴以下(约 y=775),线在上方的版式要在额头前收完:一行字不超过 125px,多行再压小
  const lowMax = lines.length > 1 ? 180 / (lines.length * 1.2) : 125;
  const size = Math.floor(Math.min((vertical ? 132 : low || high ? lowMax : 150) * titleK, (stage.w - pad * 2) / maxLen));
  const lineY = (high ? (vertical ? 300 : 56) : center ? (vertical ? 620 : 560) : vertical ? 690 : 950) + v.nudge;
  const wash = eInOut(prog(t, 0, 0.8)) * (1 - out);
  const head = eOut(prog(t, 0.1, 1.15));
  const retreat = eOut(prog(t, 0.1, 1.2));
  const sway = Math.sin((t / 12 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const fold = (high ? 0 : 34) * eOut(prog(t, 0.7, 1));
  let index = 0;
  const lastAt = 0.3 + Math.max(0, lines.join("").length - 1) * 0.05 + 0.6;
  const strength = behind ? 0 : 1;
  const background =
    carrier === "plate" || behind
      ? "none"
      : high || vertical
        ? `linear-gradient(180deg,rgba(${c.wash},${f2(0.9 * wash * strength)}) 0%,rgba(${c.wash},${f2(0.84 * wash * strength)}) ${high && !vertical ? 20 : 43}%,rgba(${c.wash},0) ${high && !vertical ? 33 : 49}%)`
        : center
          ? `linear-gradient(0deg,rgba(${c.wash},${f2(0.6 * wash)}) 0%,rgba(${c.wash},${f2(0.88 * wash)}) 34%,rgba(${c.wash},${f2(0.88 * wash)}) 68%,rgba(${c.wash},${f2(0.5 * wash)}) 100%)`
          : `linear-gradient(0deg,rgba(${c.wash},${f2(0.94 * wash)}) 0%,rgba(${c.wash},${f2(0.84 * wash)}) 22%,rgba(${c.wash},0) 33%)`;
  const subRow = (
    <div
      style={{
        position: "absolute", left: pad, right: pad, display: "flex",
        ...(high ? { top: lines.length * size * 1.2 + 44 + (params.label ? Math.round((vertical ? 36 : 30) * itemK) * 1.4 + 18 : 0) } : { top: 24, transformOrigin: "50% -24px", transform: `rotateX(${f2(fold)}deg)` }),
        flexDirection: vertical || center ? "column" : "row", justifyContent: "space-between", alignItems: center ? "center" : vertical ? "flex-start" : "baseline", gap: vertical ? 16 : 40,
      }}
    >
      {params.line2 && (
        <div className="pro-mask-line" style={{ font: `400 ${proFit(params.line2, Math.round((vertical ? 50 : 48) * itemK), vertical || center ? stage.w - pad * 2 : (stage.w - pad * 2) * (params.note ? 0.58 : 1))}px/1.35 ${SANS}`, color: c.sub }}>
          <div style={{ transform: `translateY(${f2((1 - eOut(prog(t, 0.95 + v.delay(1), 0.7)) + out) * -110)}%)` }}>{params.line2}</div>
        </div>
      )}
      {params.note && (
        <div className="pro-mask-line" style={{ font: `400 ${proFit(params.note, Math.round((vertical ? 34 : 32) * itemK), (vertical || center ? stage.w - pad * 2 : (stage.w - pad * 2) * 0.38) / 1.12)}px/1.4 ${SANS}`, letterSpacing: `${f2(0.1 + v.tracking)}em`, color: c.acc }}>
          <div style={{ transform: `translateY(${f2((1 - eOut(prog(t, 1.2 + v.delay(2), 0.7)) + out) * -110)}%)`, opacity: f2(cl((t - 1.2) / 0.3)) }}>{params.note}</div>
        </div>
      )}
    </div>
  );
  const titleBlock = (
    <div style={{ position: "absolute", left: pad, right: pad, textAlign: center ? "center" : "left", ...(high ? { top: 22 } : { bottom: 22 }) }}>
      <ProLabel
        text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking}
        font={`500 ${Math.round((vertical ? 36 : 30) * itemK)}px/1.4 ${SANS}`}
        style={{ marginBottom: 18, opacity: f2(cl((t - 0.45) / 0.4)) }}
      />
      {lines.map((line, li) => (
        <div key={li} className="pro-mask-line" style={{ font: `600 ${size}px/${f2(1.2 * v.lead)} ${titleFont(look)}` }}>
          {[...line].map((ch) => {
            const at = 0.3 + index++ * 0.05 + v.delay(1);
            const up = eOut(prog(t, at, 0.75));
            return (
              <span key={index} style={{ display: "inline-block", transform: `translateY(${f2(((1 - up) + out) * (high ? -112 : 112))}%)` }}>
                {ch}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );

  const mv = useProMove(c.wash, background);
  return (
    <div className="hud pro-stage" data-land={landReal(f2(lastAt))} style={{ ...offsetVars(params), ["--pro-fill" as string]: `rgb(${c.wash})`, width: stage.w, height: stage.h, background: mv.background, zIndex: mv.zIndex, overflow: "hidden" }}>
      {mv.layers}
      <div style={mv.moveStyle}>
      <div className="pro-lens" style={{ perspective: 1300, perspectiveOrigin: `50% ${lineY - 150}px` }}>
        <div
          data-drag-x="offsetX"
          data-drag-y="offsetY"
          className="pro-fold"
          style={{
            top: lineY, width: stage.w, color: c.ink,
            transform: `translateZ(${f2((1 - retreat) * -240 - out * 460 + t * 3)}px) rotateY(${f2(sway * (vertical ? 1.6 : 2.6))}deg)`,
            opacity: f2(1 - out * 0.9),
          }}
        >
          {carrier === "plate" && (
            high ? (
              <div className="pro-fold-plate" style={{ ...fillCss(material, c.solid, c.acc), top: -40, height: lines.length * size * 1.2 + (vertical ? 300 : 210), opacity: f2(wash) }} />
            ) : (
              <>
                <div className="pro-fold-plate" style={{ ...fillCss(material, c.solid, c.acc), bottom: 0, height: lines.length * size * 1.2 + 70 + (params.label ? 70 : 0), opacity: f2(wash) }} />
                <div className="pro-fold-plate" style={{ ...fillCss(material, c.solid, c.acc), top: 0, height: vertical || center ? 240 : 150, transformOrigin: "50% 0", transform: `rotateX(${f2(fold)}deg)`, opacity: f2(wash) }} />
              </>
            )
          )}
          {titleBlock}
          {/* 线:贯穿全画面,划过去后再从右边抽走 */}
          {params.showLine !== "off" && <div
            style={{
              position: "absolute", left: -240, width: stage.w + 480, top: -1, height: behind ? 5 : v.rule, background: c.pop,
              transformOrigin: out > 0 ? "100% 50%" : "0% 50%",
              transform: `scaleX(${f2(out > 0 ? 1 - out : head)})`,
            }}
          />}
          {subRow}
        </div>
      </div>
      </div>
    </div>
  );
}

export const proTitleDef: EffectDef<ProTitleParams> = {
  id: "pro-title",
  fn: "opening-title",
  addedAt: "2026-11-01",
  name: "ProTitle",
  description: "标题页 · 一根细线划过全画面,标题沿线逐字升起,线下副标题折向观众",
  tags: ["生长描画", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { line2: "这里写一句副标题", note: "栏目名称 · 第几期" },
  defaults: {
    line1: "签字之前，先看懂这三件事",
    line2: "",
    label: "",
    note: "",
    showLine: "on",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "线在下方,靠左", value: "low" }, { label: "线在中央,居中", value: "center" }, { label: "线在上方,字落线下", value: "high" }]),
    { key: "showLine", label: "细线", type: "select", options: [{ label: "显示", value: "on" }, { label: "不显示", value: "off" }] },
    { key: "line1", label: "标题(可手动换行,最多 3 行)", type: "textarea", rows: 2 },
    { key: "line2", label: "副标题", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProTitle,
};
