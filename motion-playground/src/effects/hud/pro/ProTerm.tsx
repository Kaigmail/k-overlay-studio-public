// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  NUM, ProField, ProLabel, ProPlate, SANS, SIDE_CONTROL, bandWash, cl, eIn, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proEven, proEvenPx, proFit, proFlow, proNoTail, proPalette, proTextW, spotWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProTermParams extends ProCommon {
  side: ProSide;
  /** 约定内容:术语、解释、来源小字 */
  title: string;
  text: string;
  note: string;
  /** 这张卡自己的:读音或外文原词、词性或分类小标题 */
  reading: string;
  label: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["bracket", "floor", "dropcap"] as const;

/**
 * 词条:词、读音、释义分层出现,像词典翻到这一条。
 * 版式:一对大方括号从中间撑开,词被它们揭出来 / 大字躺在人前面的地上,一个字一个字立起来 / 首字下沉的词条。
 */
function ProTerm({ params, playToken }: EffectProps<ProTermParams>) {
  const stage = useStageSize();
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-term", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const close = eIn(k.exit(0.6));
  const c = proPalette(carrier, look);
  const left = (params.side ?? "left") === "left" && !vertical;
  const sub = (px: number) => Math.round(px * itemK);
  const font = titleFont(look);
  const word = String(params.title ?? "").trim();
  const def = String(params.text ?? "").trim();
  const reading = String(params.reading ?? "").trim();
  const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const d = v.delay(1);
  const room = vertical ? 900 : 570;
  const x0 = vertical ? 90 : left ? 70 : stage.w - 70 - room;
  const lineIn = (at: number) => eOut(prog(t, at + d, 0.55));
  const lines = (ls: string[], px: number, at: number, color: string, weight = 400, ff = SANS, lead = 1.5) => (
    <div style={{ font: `${weight} ${px}px/${lead} ${ff}`, color }}>
      {ls.map((l, i) => (
        <div key={i} className="pro-mask-line"><div style={{ transform: `translateY(${f2((1 - lineIn(at + i * 0.12)) * 104)}%)` }}>{l}</div></div>
      ))}
    </div>
  );
  const readingNode = (px: number, at: number, style?: CSSProperties) => reading && (
    <div style={{ font: `400 ${proFit(reading, px, room - 40, 0.55)}px/1.5 ${NUM}`, color: c.acc, letterSpacing: `${f2(0.12 + v.tracking)}em`, whiteSpace: "nowrap", ...style }}>
      {Array.from(reading).map((ch, i) => <span key={i} style={{ opacity: f2(cl((t - at - d - i * 0.035) / 0.2)) }}>{ch}</span>)}
    </div>
  );
  const labelNode = (at: number, style?: CSSProperties) => (
    <ProLabel text={params.label} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${proFit(params.label, sub(vertical ? 30 : 24), room, 0.6)}px ${SANS}`} style={{ opacity: f2(cl((t - at) / 0.3)), ...style }} />
  );
  const noteNode = (at: number, r: number, style?: CSSProperties) => params.note && (
    <div style={{ font: `400 ${proFit(params.note, sub(vertical ? 30 : 24), r, 0.55)}px/1.4 ${SANS}`, color: c.sub, whiteSpace: "nowrap", opacity: f2(cl((t - at - d) / 0.4)), ...style }}>{params.note}</div>
  );
  const plateAt = (box: CSSProperties) => carrier === "plate" && (
    <div style={{ position: "absolute", transformStyle: "preserve-3d", ...box }}><ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} /></div>
  );
  const sideBox: CSSProperties = vertical ? { left: 70, right: 70, top: 190, height: 680 } : { left: x0 - 10, width: room + 20, top: 170, height: 760 };
  const sideWashCss = carrier === "plate" ? "none" : vertical ? bandWash(c.wash, a, true) : spotWash(c.wash, a, left ? 0 : 100, 48, 37, 82);

  if (layout === "floor") {
    // 大字躺在地上:整行后仰,每个字从平躺立到后仰的角度
    const head = word || def;
    const px = proFit(head, Math.round((vertical ? 170 : 230) * titleK), vertical ? 900 : 1720, 0.3);
    const fh = vertical ? 300 : 900 - px * 1.1;
    const tilt = (vertical ? 36 : 56) + sway * 1.2;
    const chars = Array.from(head);
    const body = proFlow(word ? def : "", vertical ? 900 : 1500, sub(vertical ? 42 : 36), vertical ? 6 : 2, { strip: false, min: 0.6 });
    const topBody = vertical ? fh + px * 1.1 + 22 : 925;
    return (
      <ProField vars={offsetVars(params)} land="1.8" fill={c.wash} wash={carrier === "plate" ? "none" : bandWash(c.wash, a, vertical)} perspective={vertical ? 1400 : 1100} origin={vertical ? "50% 22%" : "50% 58%"}>
        {plateAt(vertical ? { left: 60, right: 60, top: 180, height: 700 } : { left: 60, right: 60, top: 770, height: 280 })}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, transform: `translateY(${f2(out * 90)}px) translateZ(${f2(out * -240)}px)`, opacity: f2(1 - out) }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: fh, height: px * 1.1, textAlign: "center", whiteSpace: "nowrap", transformStyle: "preserve-3d", transformOrigin: "50% 100%", transform: `rotateX(${f2(tilt + out * 30)}deg)` }}>
            {chars.map((ch, i) => {
              const e = eSoft(prog(t, 0.2 + i * 0.07 + d, 0.65));
              return <span key={i} style={{ display: "inline-block", color: c.pop, font: `600 ${px}px/1.1 ${font}`, opacity: f2(cl((t - 0.2 - i * 0.07 - d) / 0.2)), transformOrigin: "50% 100%", transform: `rotateX(${f2((1 - e) * (88 - tilt))}deg)` }}>{ch === " " ? " " : ch}</span>;
            })}
          </div>
          <div style={{ position: "absolute", left: vertical ? 90 : 210, width: vertical ? 900 : 1500, top: topBody, textAlign: "center" }}>
            {(reading || params.label) && (
              <div style={{ display: "flex", justifyContent: "center", alignItems: "baseline", gap: 22, marginBottom: vertical ? 10 : 2 }}>
                {labelNode(0.9)}
                {readingNode(sub(vertical ? 34 : 28), 0.8)}
              </div>
            )}
            {lines(body.lines, body.px, 1.05, c.ink)}
            {noteNode(1.5, vertical ? 900 : 1500, { marginTop: 4 })}
          </div>
        </div>
      </ProField>
    );
  }

  if (layout === "dropcap") {
    // 首字下沉:第一个字很大,从深处推到面前,全词和读音挨着它,释义从下面接上
    const top = vertical ? 190 : 170;
    const capPx = Math.round((vertical ? 290 : 300) * titleK);
    const cap = word ? Array.from(word)[0] : "";
    const capW = cap ? proTextW(cap, capPx) * (cap.charCodeAt(0) > 0x2e7f ? 1 : 0.86) : 0;
    const e = eSoft(prog(t, 0.15 + d, 0.8));
    const headPx = proFit(word, Math.round((vertical ? 72 : 60) * titleK), Math.max(120, room - capW - 30), 0.42);
    const body = word
      ? proFlow(def, room - sub(vertical ? 44 : 38), sub(vertical ? 44 : 38), 6, { strip: false, min: 0.6 })
      : proNoTail(proFlow(def, room - sub(vertical ? 64 : 56), sub(vertical ? 64 : 56), vertical ? 9 : 10, { strip: false, min: 0.6 }), def, room - sub(vertical ? 64 : 56));
    return (
      <ProField vars={offsetVars(params)} land="1.8" fill={c.wash} wash={sideWashCss} perspective={1300} origin={`${left || vertical ? 15 : 85}% 30%`}>
        {plateAt(sideBox)}
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformStyle: "preserve-3d", transformOrigin: `${left || vertical ? 0 : 100}% 40%`, transform: `rotateY(${f2((vertical ? 0 : left ? 10 : -10) + sway * (vertical ? 0.7 : 2))}deg) translateZ(${f2(out * -300)}px)` }}>
          {cap && (
            <div style={{ position: "absolute", left: x0, top: top - capPx * 0.08, font: `600 ${capPx}px/1 ${font}`, color: c.pop, opacity: f2(cl((t - 0.15 - d) / 0.3)), transformOrigin: "0% 0%", transform: `translateZ(${f2((1 - e) * -760 + 60)}px)` }}>{cap}</div>
          )}
          {cap && (
            <div style={{ position: "absolute", left: x0 + capW + 26, top: top + capPx * 0.1 }}>
              {labelNode(0.55, { marginBottom: 8 })}
              <div className="pro-mask-line" style={{ font: `600 ${headPx}px/1.3 ${font}` }}><div style={{ transform: `translateX(${f2((1 - lineIn(0.5)) * -104)}%)` }}>{word}</div></div>
              {readingNode(sub(vertical ? 32 : 28), 0.8)}
            </div>
          )}
          <div style={{ position: "absolute", left: x0, width: room, top: cap ? top + capPx * 1.02 : top + 20 }}>
            <div style={{ width: `${f2(eOut(prog(t, 0.8 + d, 0.6)) * 100)}%`, height: Math.max(1.5, v.rule), background: c.line, marginBottom: 18 }} />
            {lines(body.lines, body.px, 1, c.ink, cap ? 400 : 500, cap ? SANS : font)}
            {noteNode(1.5, room, { marginTop: 12 })}
          </div>
        </div>
      </ProField>
    );
  }

  // 默认:方括号。两只括号从中间往外撑,词在它们之间被揭出来;读音一字一字跟上,释义从括号下面一行行露出
  const inner = room - 110;
  const headIsWord = !!word;
  const hp = headIsWord ? proEvenPx(word, inner, Math.round((vertical ? 130 : 132) * titleK), 2, 0.4) : 0;
  const hl = headIsWord ? proEven(word, inner, hp) : [];
  const alone = headIsWord ? null : proNoTail(proFlow(def, inner - sub(vertical ? 60 : 50), sub(vertical ? 60 : 50), vertical ? 8 : 9, { strip: false, min: 0.6 }), def, inner - sub(vertical ? 60 : 50));
  const headPx = headIsWord ? hp : alone!.px;
  const headLines = headIsWord ? hl : alone!.lines;
  const lead = headIsWord ? 1.16 : 1.4;
  const readPx = sub(vertical ? 36 : 30);
  const W = Math.min(room, Math.max(160, ...headLines.map((l) => proTextW(l, headPx))) + 90);
  const H = headLines.length * headPx * lead + 56 + (reading ? readPx * 1.6 : 0);
  const body = proFlow(word ? def : "", room - sub(vertical ? 40 : 38), sub(vertical ? 40 : 38), vertical ? 3 : 7, { strip: false, min: 0.6 });
  const blockH = H + 26 + body.lines.length * body.px * 1.5;
  const top = vertical ? (params.label ? 170 : 200) : Math.max(130, Math.round(stage.h * 0.48 - blockH / 2));
  const open = eOut(prog(t, 0.15 + d, 0.85)) * (1 - close);
  const arm = Math.max(22, H * 0.14);
  const bx = (dir: -1 | 1): CSSProperties => ({
    position: "absolute", top: 0, height: H, width: arm, boxSizing: "border-box", border: `${Math.max(2, v.rule + 0.5)}px solid ${c.pop}`,
    ...(dir < 0 ? { borderRight: "none", left: W / 2 - (W / 2) * open } : { borderLeft: "none", left: W / 2 + (W / 2) * open - arm }),
    opacity: f2(cl((t - 0.1) / 0.2)),
  });
  return (
    <ProField vars={offsetVars(params)} land="1.8" fill={c.wash} wash={sideWashCss} perspective={1400} origin={`${left || vertical ? 15 : 85}% 45%`}>
      {plateAt(sideBox)}
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top: 0, width: stage.w, height: stage.h, color: c.ink, opacity: f2(1 - out), transformStyle: "preserve-3d", transformOrigin: `${left || vertical ? 0 : 100}% 50%`, transform: `rotateY(${f2((vertical ? 0 : left ? 13 : -13) + sway * (vertical ? 0.8 : 2.2))}deg) translateZ(${f2((1 - a) * -200 + out * -160)}px)` }}>
        <div style={{ position: "absolute", left: x0, width: room, top }}>
          {params.label && labelNode(0.8, { marginBottom: 10 })}
          <div style={{ position: "relative", width: W, height: H, transformStyle: "preserve-3d" }}>
            <div style={bx(-1)} />
            <div style={bx(1)} />
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", clipPath: `inset(0 ${f2((1 - open) * 50)}% 0 ${f2((1 - open) * 50)}%)`, transform: "translateZ(36px)" }}>
              <div style={{ font: `600 ${headPx}px/${lead} ${font}`, textAlign: "center" }}>{headLines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}</div>
              {readingNode(readPx, 0.85)}
            </div>
          </div>
          {body.lines.length > 0 && <div style={{ marginTop: 26 }}>{lines(body.lines, body.px, 1.05, c.ink)}</div>}
          {noteNode(1.6, room, { marginTop: 12 })}
        </div>
      </div>
    </ProField>
  );
}

export const proTermDef: EffectDef<ProTermParams> = {
  id: "pro-term",
  fn: "term",
  addedAt: "2026-11-01",
  name: "ProTerm",
  description: "词条 · 词、读音、释义分层出现;可做方括号撑开、大字从地上立起、首字下沉",
  tags: ["逐条落位", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { title: "定金", reading: "dìng jīn", note: "示例解释，请换成你自己的说法" },
  defaults: {
    side: "left",
    title: "",
    text: "一方先付的一笔钱，用来担保合同会被履行",
    note: "",
    reading: "",
    label: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "方括号撑开", value: "bracket" }, { label: "大字从地上立起", value: "floor" }, { label: "首字下沉", value: "dropcap" }]),
    SIDE_CONTROL,
    { key: "title", label: "术语", type: "text" },
    { key: "text", label: "解释", type: "textarea", rows: 3 },
    { key: "reading", label: "读音或外文原词(可空)", type: "text" },
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "note", label: "来源小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProTerm,
};
