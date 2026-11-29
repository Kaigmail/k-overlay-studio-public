// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProBand, ProPlate, ProSpace, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proFit, proFlow, proMarks, proPalette, proSpaceWidth, proTextW, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProUnderlineParams extends ProCommon {
  side: ProSide;
  /** 约定内容:一句话、要留下线的词、小字 */
  text: string;
  emph: string;
  note: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["sweep", "carriage", "push"] as const;
const DEMO = "买房最该算的不是单价，是总价里的税费。";

/** 没写重点词时,留在最后一小句下面 */
function fallbackEmph(text: string) {
  const parts = text.split(/[，,。；;、：:！？!?\s]+/).filter(Boolean);
  const last = parts[parts.length - 1] ?? "";
  return parts.length > 1 ? last : Array.from(last).slice(-Math.max(2, Math.ceil(Array.from(last).length * 0.4))).join("");
}

/**
 * 划重点。版式:
 * 过线 = 细线从画面外穿进来,贴着字走过整句,再从两头缩回,只在关键词下留下 /
 * 换行 = 字站在人一侧,线像打字机一样逐行走,走完缩到关键词 /
 * 推近 = 线走完后镜头推过去,整句退到后面,关键词放大。
 */
function ProUnderline({ params, playToken }: EffectProps<ProUnderlineParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-underline", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  const font = titleFont(look);
  const front = carrier === "plate" ? 60 : 0;
  const text = (params.text ?? "").trim();
  const note = (params.note ?? "").trim();
  const emph = (params.emph ?? "").trim() || fallbackEmph(text);
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;

  type RunT = { text: string; hot: boolean; after: boolean; w: number; at: number; dur: number };
  /** 把每行切成「非重点 / 重点」几段,线一段一段走过去。时间按估算字宽分,线本身贴着真实字宽 */
  const buildRuns = (lines: string[], px: number, seconds: number) => {
    const marks = proMarks(lines, emph);
    let seen = false;
    const rows = lines.map((line, li) => {
      const row: RunT[] = [];
      Array.from(line).forEach((ch, ci) => {
        const hot = marks.hit(li, ci);
        if (hot) seen = true;
        const last = row[row.length - 1];
        if (last && last.hot === hot) last.text += ch;
        else row.push({ text: ch, hot, after: seen && !hot, w: 0, at: 0, dur: 0 });
      });
      return row;
    });
    const all = rows.flat();
    all.forEach((r) => { r.w = proTextW(r.text, px); });
    const total = Math.max(1, all.reduce((a, r) => a + r.w, 0));
    let cum = 0;
    for (const r of all) { r.at = start + (cum / total) * seconds; r.dur = (r.w / total) * seconds; cum += r.w; }
    return { rows, any: marks.any, end: start + seconds };
  };

  const start = 0.55 + v.delay(1);
  const shrinkDur = 0.55;

  /** 一段字和它的线:线走过 → 非重点从两头缩回,重点变粗留下。整句都没命中重点词时,线全留着 */
  const renderRun = (run: RunT, key: number, done: number, px: number, any: boolean, bleedL?: boolean, bleedR?: number) => {
    const w = cl((t - run.at) / Math.max(0.01, run.dur));
    const settled = eInOut(prog(t, done, shrinkDur));
    const keep = run.hot || !any;
    const thick = keep ? v.rule + settled * 3.5 : v.rule;
    const scale = keep ? w : w * (1 - settled);
    const under = -px * 0.1;
    const bar: CSSProperties = { position: "absolute", left: 0, right: 0, bottom: under, height: thick, background: keep ? c.pop : c.ink, transform: `scaleX(${f2(scale)})`, transformOrigin: t < done || run.after ? "0% 50%" : "100% 50%" };
    return (
      <span key={key} style={{ position: "relative", display: "inline-block", whiteSpace: "pre", color: keep ? c.ink : `color-mix(in srgb,${c.ink} ${f2(100 - settled * 42)}%,transparent)`, fontWeight: run.hot && settled > 0.5 ? 700 : undefined }}>
        {run.text}
        <span style={bar} />
        {bleedL && <span style={{ position: "absolute", right: "100%", bottom: under, width: vertical ? 90 : 110, height: v.rule, background: c.ink, transformOrigin: "0% 50%", transform: `scaleX(${f2(1 - eInOut(prog(t, done, shrinkDur * 0.7)))})`, clipPath: `inset(0 ${f2((1 - cl((t - start + 0.3) / 0.3)) * 100)}% 0 0)` }} />}
        {bleedR !== undefined && <span style={{ position: "absolute", left: "100%", bottom: under, width: bleedR, height: v.rule, background: c.ink, transformOrigin: "100% 50%", transform: `scaleX(${f2(1 - eInOut(prog(t, done, shrinkDur * 0.7)))})`, clipPath: `inset(0 ${f2((1 - cl((t - run.at - run.dur) / 0.3)) * 100)}% 0 0)` }} />}
      </span>
    );
  };

  const sentence = (runs: ReturnType<typeof buildRuns>, px: number, done: number, opts: { lead?: number; bleed?: boolean } = {}): ReactNode => (
    <div style={{ font: `500 ${px}px/${f2((opts.lead ?? 1.5) * v.lead)} ${font}`, whiteSpace: "nowrap" }}>
      {runs.rows.map((row, li) => (
        <div key={li} style={{ opacity: f2(cl((t - 0.2 - li * 0.08) / 0.4) * (1 - out)) }}>
          {row.map((run, ri) => renderRun(run, ri, done, px, runs.any, opts.bleed && li === 0 && ri === 0, opts.bleed && li === runs.rows.length - 1 && ri === row.length - 1 ? Math.max(0, stage.w - (vertical ? 90 : 110) - row.reduce((a, r) => a + r.w, 0)) : undefined))}
        </div>
      ))}
    </div>
  );
  const noteNode = (at: number, room: number) => note && (
    <div style={{ font: `400 ${proFit(note, Math.round((vertical ? 30 : 24) * itemK), room)}px ${SANS}`, color: c.acc, marginTop: 24, whiteSpace: "nowrap", ...depth(t, at, front, out) }}>{note}</div>
  );

  if (layout === "carriage") {
    const room = proSpaceWidth(carrier, stage.w, vertical);
    const flow = proFlow(text, room, (vertical ? 92 : 76) * titleK, 5, { strip: false, keep: emph });
    const rows = buildRuns(flow.lines, flow.px, Math.min(2, 0.5 + flow.lines.length * 0.45));
    const done = rows.end + 0.1;
    return (
      <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={f2(done + shrinkDur)}>
        {plate}
        <div style={{ transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
          {sentence(rows, flow.px, done, { lead: 1.62 })}
          {noteNode(done + 0.2, room)}
        </div>
      </ProSpace>
    );
  }

  if (layout === "push") {
    const room = proSpaceWidth(carrier, stage.w, vertical);
    const flow = proFlow(text, room * 0.7, (vertical ? 64 : 50) * titleK, 4, { strip: false, keep: emph });
    const rows = buildRuns(flow.lines, flow.px, Math.min(1.5, 0.5 + flow.lines.length * 0.35));
    const done = rows.end + 0.05;
    const push = eInOut(prog(t, done + 0.15, 0.95));
    const pop = eSoft(prog(t, done + 0.3, 0.8));
    const bigPx = proFit(emph, Math.round((vertical ? 170 : 138) * titleK), room * 0.8, 0.2);
    return (
      <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={f2(done + 1.2)}>
        {plate}
        {/* 关键词站到整句上面、离观众最近,整句退到它脚下 */}
        <div style={{ position: "relative", display: "flex", flexDirection: "column-reverse", transformStyle: "preserve-3d" }}>
          <div style={{ marginTop: 22, transform: `translateZ(${f2(front + (carrier === "plate" ? 0 : push * -240))}px) translateY(${f2(push * 16)}px)`, opacity: f2(1 - push * 0.5) }}>
            {sentence(rows, flow.px, done)}
          </div>
          <div style={{ font: `700 ${bigPx}px/1.2 ${font}`, color: c.ink, whiteSpace: "nowrap", opacity: f2(cl((t - done - 0.3) / 0.3) * (1 - out)), transformOrigin: "0% 100%", transform: `translateZ(${f2(front + 30 + (1 - pop) * -420)}px)` }}>
            {emph}
            <div style={{ height: Math.max(5, v.rule + 3), background: c.pop, marginTop: 8, transformOrigin: "0% 50%", transform: `scaleX(${f2(eOut(prog(t, done + 0.5, 0.7)))})` }} />
          </div>
        </div>
        {noteNode(done + 0.9, room)}
      </ProSpace>
    );
  }

  // 过线:线从画面外穿过来,字骑在线上
  const room = vertical ? 900 : 1560;
  const flow = proFlow(text, room, (vertical ? 86 : 92) * titleK, vertical ? 4 : 2, { strip: false, keep: emph });
  const rows = buildRuns(flow.lines, flow.px, Math.min(1.9, 0.7 + flow.lines.length * 0.45));
  const done = rows.end + 0.42;
  return (
    <ProBand t={t} out={out} carrier={carrier} vars={offsetVars(params)} look={look} v={v} land={f2(done + shrinkDur)}>
      {plate}
      <div style={{ transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
        {sentence(rows, flow.px, done, { lead: 1.46, bleed: true })}
        {noteNode(done + 0.2, room)}
      </div>
    </ProBand>
  );
}

export const proUnderlineDef: EffectDef<ProUnderlineParams> = {
  id: "pro-underline",
  fn: "quote",
  addedAt: "2026-11-01",
  name: "ProUnderline",
  description: "划重点 · 细线从画面外穿进来贴着整句走过,再从两头缩回,只在关键词下留下;也可逐行走线、推近放大关键词",
  tags: ["生长描画", "推近定格"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { emph: "总价里的税费" },
  defaults: {
    side: "right",
    text: DEMO,
    emph: "",
    note: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "细线穿过画面", value: "sweep" }, { label: "站在一侧逐行走线", value: "carriage" }, { label: "推近放大关键词", value: "push" }]),
    SIDE_CONTROL,
    { key: "text", label: "一句话(可用 | 手动断行)", type: "textarea", rows: 2 },
    { key: "emph", label: "线留在哪个词下(空 = 最后一小句)", type: "text" },
    { key: "note", label: "小字(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProUnderline,
};
