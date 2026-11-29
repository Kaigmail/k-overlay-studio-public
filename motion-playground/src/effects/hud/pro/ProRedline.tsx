// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProBand, ProLabel, ProPlate, ProSpace, SANS, SIDE_CONTROL, cl, depth, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proItems, proPalette, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProRedlineParams extends ProCommon {
  side: ProSide;
  /** 约定内容:被划掉的旧说法(| 隔开)、新说法、小字 */
  items: string;
  text: string;
  note: string;
  /** 这张卡自己的:小标题、前后文(可空)、第几秒开始划 */
  label: string;
  before: string;
  after: string;
  strikeAt: number;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["stack", "page", "proof"] as const;

/**
 * 修订痕迹。版式:
 * 段落 = 旧字逐字被划去,新字一个个挤进句子,后面的字被推开 / 叠层 = 大字旧说法被划掉后退到后面,新说法从前面升起 /
 * 校样 = 通栏一句话,新字写在划线上方,像校对稿。
 */
const DEMO_OLD = "合理期限内";
const DEMO_NEW = "三十日内";

function ProRedline({ params, playToken }: EffectProps<ProRedlineParams>) {
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-redline", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "right";
  // 前后文和小标题是额外内容:只有修订内容还是示范那份时才显示配套示范
  const before = params.before || "";
  const after = params.after || "";
  const labelText = params.label || "";
  const olds = proItems(params.items, 4).map((p) => p.join("，"));
  const fresh = (params.text ?? "").trim();
  const sub = (px: number) => Math.round(px * itemK);
  const front = carrier === "plate" ? 60 : 0;
  const hit = Math.max(0.8, Number(params.strikeAt) || 1.1) + v.delay(1);
  const oldChars = olds.reduce((a, s) => a + s.length, 0);
  const strikeDur = Math.min(1, 0.25 + oldChars * 0.05);
  const newAt = hit + strikeDur + 0.15;
  const newDur = Math.min(1.1, 0.25 + fresh.length * 0.05);
  const doneAt = newAt + newDur;
  const land = f2(doneAt + 0.2);
  const label = <ProLabel text={labelText} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking} font={`500 ${sub(vertical ? 34 : 28)}px ${SANS}`} style={{ marginBottom: 20, ...depth(t, 0.25, front, out) }} />;
  const noteNode = params.note && <div style={{ font: `400 ${sub(vertical ? 30 : 24)}px/1.4 ${SANS}`, color: c.acc, marginTop: 26, ...depth(t, doneAt + 0.1, front, out, 0.9) }}>{params.note}</div>;
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;
  const base = (text: string, at: number) => <span style={{ opacity: f2(cl((t - at) / 0.4) * (1 - out)) }}>{text}</span>;
  /** 旧字:划线一个字一个字走过去,所以换行也跟得上;划完字退后变淡 */
  const oldRun = (text: string, skip: number, gone: number) => {
    const stepT = strikeDur / Math.max(1, oldChars);
    return Array.from(text).map((ch, i) => {
      const w = cl((t - hit - (skip + i) * stepT) / stepT);
      const strike: CSSProperties = { backgroundImage: `linear-gradient(${c.mark},${c.mark})`, backgroundRepeat: "no-repeat", backgroundPosition: "0 56%", backgroundSize: `${f2(w * 100)}% ${f2(Math.max(4, v.rule + 2))}px` };
      return <span key={i} style={{ display: "inline-block", ...strike, color: `color-mix(in srgb,${c.sub} ${f2((1 - gone * 0.5) * 100)}%,transparent)`, opacity: f2(cl((t - 0.5) / 0.4) * (1 - out)) }}>{ch}</span>;
    });
  };
  /** 新字:宽度从 0 撑开,把后面的字推走,这就是句子真的被改了 */
  const newRun = (px: number) =>
    Array.from(fresh).map((ch, i) => {
      const at = newAt + (i * newDur) / Math.max(1, fresh.length);
      const e = eSoft(prog(t, at, 0.35));
      return <span key={i} style={{ display: "inline-block", width: `${f2(Math.max(0, e))}em`, height: "1.2em", verticalAlign: "bottom", overflow: "visible", font: `600 ${px}px/1.2 ${titleFont(look)}`, color: c.ink, opacity: f2(cl((t - at) / 0.15) * (1 - out)), boxShadow: `0 ${v.rule}px 0 ${c.acc}` }}>{ch}</span>;
    });

  if (layout === "stack") {
    // 两层:旧的在后、新的在前。漂移时前后错开,一眼看得出谁取代了谁
    const back = eInOut(prog(t, hit + strikeDur, 0.8));
    const rise = eSoft(prog(t, newAt, 0.8));
    const room = vertical ? 800 : 500;
    const fit = (s: string, base0: number) => Math.floor(Math.min(base0 * titleK, room / Math.max(1, s.length)));
    const longest = olds.reduce((a, s) => (s.length > a.length ? s : a), "");
    const oldPx = fit(longest, vertical ? 130 : 96);
    const newPx = fit(fresh, vertical ? 170 : 124);
    return (
      <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={land}>
        {plate}
        {label}
        <div style={{ position: "relative", transformStyle: "preserve-3d", transformOrigin: "0% 100%", transform: `translateZ(${f2(front - back * (carrier === "plate" ? 50 : 150))}px) translateY(${f2(back * 18)}px)` }}>
          {olds.map((s, i) => {
            const skip = olds.slice(0, i).reduce((a, x) => a + x.length, 0);
            return <div key={i} style={{ font: `500 ${oldPx}px/1.35 ${titleFont(look)}` }}>{oldRun(s, skip, back)}</div>;
          })}
        </div>
        {/* 一根竖线把旧的和新的连起来 */}
        <svg width={40} height={84} style={{ display: "block", margin: "6px 0 6px 8px", overflow: "visible", opacity: f2(1 - out) }}>
          <path d="M 12 0 V 78 M 2 66 L 12 78 L 22 66" fill="none" stroke={c.acc} strokeWidth={2.5} pathLength={1} strokeDasharray={`${f2(eOut(prog(t, newAt - 0.2, 0.5)))} 1`} />
        </svg>
        <div style={{ font: `600 ${newPx}px/1.25 ${titleFont(look)}`, whiteSpace: "nowrap", opacity: f2(cl((t - newAt) / 0.3) * (1 - out)), transform: `translateY(${f2((1 - rise) * 60)}px) translateZ(${f2(front + 40 + (1 - rise) * 200)}px)`, color: c.pop }}>{fresh}</div>
        {noteNode}
      </ProSpace>
    );
  }

  if (layout === "proof") {
    const all = (before) + olds.join("") + (after);
    // 竖版新字太长时不再悬在旧字上方(放不下、会压上一行),改成整段写在下面
    const stacked = vertical && fresh.length > 14;
    const px = Math.floor(Math.min((vertical ? 62 : 70) * titleK, (vertical ? 700 : 1520) / Math.max(1, vertical ? Math.max(Math.min(all.length, 15), ...olds.map((s) => s.length), stacked ? 0 : fresh.length) : all.length)));
    const lift = eSoft(prog(t, newAt, 0.6));
    const newPx = px;
    return (
      <ProBand t={t} out={out} carrier={carrier} vars={offsetVars(params)} look={look} v={v} land={land}>
        {plate}
        {label}
        <div style={{ font: `400 ${px}px/${vertical ? 2.7 : 2.3} ${titleFont(look)}`, marginTop: px * 0.7, transformStyle: "preserve-3d", ...(vertical ? {} : { textAlign: "center" as const }), opacity: f2(1 - out) }}>
          {base(before, 0.35)}
          {olds.map((s, i) => {
            const skip = olds.slice(0, i).reduce((a, x) => a + x.length, 0);
            return (
              <span key={i} style={{ position: "relative", display: "inline-block", whiteSpace: "nowrap", lineHeight: 1.2, transformStyle: "preserve-3d" }}>
                {oldRun(s, skip, eInOut(prog(t, hit + strikeDur, 0.5)))}
                {!stacked && i === olds.length - 1 && (
                  <span style={{ position: "absolute", left: "50%", bottom: "100%", whiteSpace: "nowrap", font: `600 ${newPx}px/1.2 ${titleFont(look)}`, color: c.pop, textAlign: "center", paddingBottom: 26, opacity: f2(cl((t - newAt) / 0.25)), transform: `translateX(-50%) translateY(${f2((1 - lift) * 30)}px) translateZ(${f2(front + 50)}px)` }}>
                    {fresh}
                    <svg width={28} height={16} style={{ position: "absolute", left: "50%", bottom: 0, marginLeft: -14, overflow: "visible" }}><path d="M 2 14 L 14 2 L 26 14" fill="none" stroke={c.mark} strokeWidth={3} /></svg>
                  </span>
                )}
              </span>
            );
          })}
          {base(after, 0.35)}
        </div>
        {stacked && <div style={{ font: `600 ${Math.round(46 * titleK)}px/1.35 ${titleFont(look)}`, color: c.pop, marginTop: 8, opacity: f2(cl((t - newAt) / 0.25) * (1 - out)) }}>{fresh}</div>}
        {noteNode}
      </ProBand>
    );
  }

  // 段落:页边一条修订竖线,旧字划掉,新字挤进句子
  const px = Math.round((vertical ? 66 : 52) * titleK);
  const bar = eOut(prog(t, hit - 0.2, 0.6));
  const marginSide = side === "left" && !vertical ? "right" : "left";
  // 上下几行没内容的灰条,退在后面:告诉观众这是一整份条款里的一处。没写前后文就不画,不装成一份文档
  const ghosts = (widths: number[], at: number) => (before || after) && (
    <div data-pro-ghost="" style={{ transformStyle: "preserve-3d", transform: `translateZ(${carrier === "plate" ? 10 : -90}px)` }}>
      {widths.map((w, i) => (
        <div key={i} style={{ height: Math.round(px * 0.34), width: `${f2(w * eOut(prog(t, at + i * 0.08, 0.6)))}%`, background: c.line, margin: `${Math.round(px * 0.5)}px 0`, opacity: f2(0.7 * (1 - out)) }} />
      ))}
    </div>
  );
  return (
    <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={land}>
      {plate}
      {label}
      {ghosts([92, 68], 0.2)}
      <div style={{ position: "relative", font: `400 ${px}px/${f2(1.6 * v.lead)} ${titleFont(look)}`, [marginSide === "left" ? "paddingLeft" : "paddingRight"]: 30, transformStyle: "preserve-3d", transform: `translateZ(${front + 50}px)` }}>
        <div style={{ position: "absolute", top: 6, bottom: 6, width: 4, [marginSide]: 0, background: c.mark, transformOrigin: "50% 0", transform: `scaleY(${f2(bar * (1 - out))})` }} />
        {base(before, 0.35)}
        {olds.map((s, i) => {
          const skip = olds.slice(0, i).reduce((a, x) => a + x.length, 0);
          return <span key={i}>{oldRun(s, skip, eInOut(prog(t, hit + strikeDur, 0.5)))}{i < olds.length - 1 && !before && <br />}</span>;
        })}
        {!before && olds.length > 1 ? <br /> : null}
        {newRun(px)}
        {base(after, 0.35)}
      </div>
      {ghosts([84, 96, 52], 0.3)}
      {noteNode}
    </ProSpace>
  );
}

export const proRedlineDef: EffectDef<ProRedlineParams> = {
  id: "pro-redline",
  fn: "flip",
  addedAt: "2026-11-01",
  name: "ProRedline",
  description: "修订痕迹 · 旧字逐字被划去,新字挤进句子把后面推开;也可大字前后叠层,或通栏校样",
  tags: ["生长描画", "翻转轮换"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { text: DEMO_NEW, before: "逾期交付的，乙方应在", after: "退还全部款项。", label: "第五条 修订" },
  defaults: {
    side: "right",
    label: "",
    before: "",
    items: DEMO_OLD,
    text: "",
    after: "",
    note: "",
    strikeAt: 0,
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "大字前后叠层", value: "stack" }, { label: "段落修订", value: "page" }, { label: "通栏校样", value: "proof" }]),
    SIDE_CONTROL,
    { key: "label", label: "小标题(可空)", type: "text" },
    { key: "before", label: "前文(可空)", type: "text" },
    { key: "items", label: "被划掉的旧说法(可用 | 分几条)", type: "textarea", rows: 2 },
    { key: "text", label: "新说法", type: "text" },
    { key: "after", label: "后文(可空)", type: "text" },
    { key: "note", label: "提示小字(可空)", type: "text" },
    { key: "strikeAt", label: "第几秒开始划(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProRedline,
};
