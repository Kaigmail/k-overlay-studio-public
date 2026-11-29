import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { CamAvoid, PaperFace, type Kit } from "./kit";
import { useStageSize } from "../../../stage";
import { clipEm, eBack, eIn, eInOut, emW, fitBox, eOut, f2, fitClock, frameControls, frameDefaults, frameGeom, Grip, HAND_CONTROL, HandText, polyCss, prog, ScrapStage, tokens, useScrapClock, type ScrapHand, colorControl, KIT_CONTROLS, KIT_DEFAULTS, resolveKit } from "./kit";

export interface ScrapTitleParams extends Record<string, unknown> {
  hand: ScrapHand;
  /** 版式:左下叠条 / 正中对齐 / 顶部一级级错开 */
  layout: "stack" | "center" | "stair";
  label: string;
  /** 第一行,*词* 换强调色 */
  line1: string;
  line2: string;
  note: string;
  colorA: string;
  colorB: string;
  /** 被撕掉的那层纸 */
  cover: string;
  /** 纸条外观:硬卡(厚边) / 层叠(底下错开一层强调色) */
  skin: "card" | "layer";
  accent: string;
  titleSize: number;
  __start?: number;
  __end?: number;
}

/** 太长就拆成两条,优先断在逗号后面 */
function splitLine(s: string): string[] {
  const ws = tokens(s.replace(/\s+/g, " "));
  const total = emW(s);
  let acc = 0, best = 1, bestD = Infinity;
  ws.forEach((w, i) => {
    acc += emW(w);
    const d = Math.abs(acc - total / 2) - (/[,，、:：]$/.test(w) ? total * 0.2 : 0);
    if (d < bestD && i < ws.length - 1) { bestD = d; best = i + 1; }
  });
  return [ws.slice(0, best).join("").trim(), ws.slice(best).join("").trim()].filter(Boolean);
}

/** 一条纸带:牛皮纸先贴上,裂口从一头撕到另一头,撕下来的长条翻过来跟着走,到头甩飞 */
function Strip({ kit, skin, text, x, y, fs, w, h, color, cover, accent, t, at, ripAt, ripDur, dir, seed, rot, out, from, flyY }: {
  kit: Kit; skin: string; text: string; x: number; y: number; fs: number; w: number; h: number; color: string; cover: string; accent: string;
  t: number; at: number; ripAt: number; ripDur: number; dir: 1 | -1; seed: number; rot: number; out: number; from: 1 | -1; flyY: number;
}) {
  const slide = eOut(prog(t, at, at + 0.26));
  const r = eInOut(prog(t, ripAt, ripAt + ripDur));
  const started = t >= ripAt;
  const lipT = h * 0.13, lipB = h * 0.87;
  const upper = kit.torn(0, lipT, w, lipT, seed + 4, 5, 13);
  const lower = kit.torn(w, lipB, 0, lipB, seed + 5, 5, 13);
  // 三层:色带在最底;白色毛边只从裂口里露出来;上下两道牛皮纸唇一直留着
  const outerTop = kit.torn(0, 0, w, 0, seed, 3, 16);
  const outerBot = kit.torn(w, h, 0, h, seed + 2, 3, 16);
  const lipTop = polyCss([...outerTop, ...upper.slice().reverse()]);
  const lipBot = polyCss([...lower, ...outerBot.slice().reverse()]);
  const offset = (pts: [number, number][], d: number) => pts.map(([a, b], i) => [a, b + d + (i % 3) * 1.4] as [number, number]);
  const fibreTop = polyCss([...upper, ...offset(upper, 7).reverse()]);
  const fibreBot = polyCss([...lower, ...offset(lower, -7).reverse()]);
  // 还没撕开的部分:裂口前沿也是撕边
  const f = r * (w + 60) - 30;
  const front = dir === 1 ? f : w - f;
  const edge = kit.torn(front, lipT - 16, front + dir * -10, lipB + 16, seed + 7, 7, 9);
  const mid = dir === 1
    ? [[w + 4, lipT - 16], [w + 4, lipB + 16], ...edge.slice().reverse()] as [number, number][]
    : [[-4, lipT - 16], [-4, lipB + 16], ...edge.slice().reverse()] as [number, number][];
  // 撕下来的长条:翻过来露出浅色背面。到头以后脱手,转着飞走
  const midH = lipB - lipT;
  const ripped = r * w;
  const flap = Math.min(ripped * 0.62, Math.min(460, w * 0.42));
  const fly = eIn(prog(t, ripAt + ripDur - 0.04, ripAt + ripDur + 0.42));
  const flapStyle: CSSProperties = {
    left: dir === 1 ? Math.min(front - 4, w - flap) : Math.max(front + 4 - flap, 0), // 撕到头也不伸出字条 top: lipT - 3, width: flap, height: midH + 6,
    transformOrigin: dir === 1 ? "0 50%" : "100% 50%",
    transform: `translate(${f2(from * fly * 620)}px,${f2(flyY * fly * 560)}px) rotate(${f2(dir * (-7 - r * 5 - fly * 60))}deg)`,
    opacity: !started || fly >= 1 || flap < 2 ? 0 : 1,
    clipPath: polyCss(kit.tornRect(Math.max(4, flap), midH + 6, seed + 9, 3, 13)),
  };
  const settle = Math.exp(-Math.max(0, t - ripAt - ripDur) * 7) * (t >= ripAt + ripDur ? 1 : 0);
  return (
    <div className="skb-ttl-strip" style={{
      left: x, top: y, width: w, height: h,
      opacity: t < at ? 0 : 1,
      transform: `translateX(${f2(from * ((1 - slide) * 2300 + out * 2300))}px) rotate(${f2(rot + (1 - slide) * dir * -3)}deg) scale(${f2(1 + settle * 0.012)})`,
    }}>
      {kit.edgeK === 0 && <PaperFace kit={kit} skin={skin} w={w} h={h} seed={seed} bg={cover} />}
      <div className="skb-ttl-band" style={{ backgroundColor: color, color: kit.on(color), clipPath: polyCss(kit.tornRect(w, h, seed, 3, 16)), fontSize: fs }}>
        <span>{text.split(/(\*[^*]+\*)/).filter(Boolean).map((s, i) => (
          s.startsWith("*") ? <em key={i} style={{ color: accent }}>{s.slice(1, -1)}</em> : <span key={i}>{s}</span>
        ))}</span>
      </div>
      <div className="skb-ttl-fibre" style={{ clipPath: fibreTop }} />
      <div className="skb-ttl-fibre" style={{ clipPath: fibreBot }} />
      <div className="skb-ttl-cover" style={{ backgroundColor: cover, clipPath: lipTop }} />
      <div className="skb-ttl-cover" style={{ backgroundColor: cover, clipPath: lipBot }} />
      {r < 1 && <div className="skb-ttl-cover" style={{ backgroundColor: cover, clipPath: polyCss(mid) }} />}
      <div className="skb-ttl-flapwrap"><div className="skb-ttl-flap" style={flapStyle} /></div>
    </div>
  );
}

/** 撕纸标题:一条牛皮纸被一把撕开,撕下的长条翻过来甩走,里面露出压好的大字 */
function ScrapTitle({ params, playToken }: EffectProps<ScrapTitleParams>) {
  const stage = useStageSize();
  const kit = resolveKit(params);
  const layout = params.layout || "stack";
  const v = stage.h > stage.w;
  const clock = useScrapClock(params, playToken);
  const size = (Number(params.titleSize) || 100) / 100;
  const baseFs = (v ? 128 : 176) * size;
  // 字条只在脸的一侧:横版一栏 660,竖版下巴以下
  const limit = v ? 960 : 660;
  const PAD = 0.52;
  const srcLines = [params.line1, params.line2].map((s) => (s ?? "").trim()).filter(Boolean);
  const bands: { text: string; src: number }[] = [];
  srcLines.forEach((s, src) => {
    const plain = s.replace(/\*/g, "");
    const parts = emW(plain) * baseFs + baseFs * PAD * 2 > limit * 1.3 && !s.includes("*") ? splitLine(s) : [s];
    parts.forEach((text) => bands.push({ text, src }));
  });
  const widest = Math.max(1, ...bands.map((b) => emW(b.text.replace(/\*/g, ""))));
  const n = bands.length;
  const enH = params.label ? 74 : 0;
  // 手写句:先换行再缩字;整组不许超过画面高度
  const noteText = clipEm(params.note ?? "", 64);
  const noteFs = fitBox(noteText, limit - 60, 150, v ? 54 : 58, 34);
  const noteLines = Math.ceil((emW(noteText) * noteFs * 1.08) / (limit - 60));
  const noteH = params.note ? noteLines * noteFs * 1.2 + 40 : 0;
  const room = (v ? 560 : stage.h - 130) - enH - noteH;
  const fs = Math.max(44, Math.min(baseFs, limit / (widest + PAD * 2), room / (n * 1.62 + (n - 1) * 0.14)));
  const h = fs * 1.62;
  const ripDur = 0.5;
  const ats = bands.map((_, i) => 0.04 + i * 0.2);
  const rips = bands.map((_, i) => 0.36 + i * 0.3);
  const done = (rips[n - 1] ?? 0.36) + ripDur;
  const hasNote = !!params.note;
  const t = fitClock(clock.t, clock.D, done + (hasNote ? 0.7 : 0.1));
  const out = clock.exit(0.34);
  const g = frameGeom(params, "ttl", limit);

  const rowGap = fs * 0.14;
  const stackH = n * h + (n - 1) * rowGap;
  const boxH = enH + stackH + noteH;
  const boxY = v ? 1310 : layout === "center" ? (stage.h - boxH) / 2 : layout === "stair" ? 60 : Math.max(60, stage.h - 70 - boxH);
  const boxX = v ? (stage.w - limit) / 2 : layout === "center" ? stage.w - limit - 8 : 40; // 正中版在横版是右栏居中
  const lands = rips.map((a) => f2(a + ripDur)).join(",");
  const enK = eBack(prog(t, 0.1, 0.38));

  return (
    <ScrapStage kit={kit} lands={lands} className="skb-ttl">
      <CamAvoid params={params} stage={stage} box={{ x: boxX + g.dx, y: boxY + g.dy, w: limit * g.k, h: boxH * g.k }}>
      <div className="skb-drag" {...g.drag} data-fx-role="frame" style={{
        position: "absolute", left: boxX, top: boxY, width: limit, height: boxH, transformOrigin: "0 0",
        transform: `translate(${f2(g.dx)}px,${f2(g.dy)}px) scale(${f2(g.k)})`,
      }}>
        {params.label && (
          <div className="skb-ttl-en" style={{ left: v || layout === "center" ? (limit - emW(params.label) * 34) / 2 - 20 : 8, top: 0, opacity: f2(1 - out), transform: `rotate(-1.6deg) scale(${f2(enK)})` }}>{params.label}</div>
        )}
        {bands.map((b, i) => {
          const w = Math.min(limit, emW(b.text.replace(/\*/g, "")) * fs + fs * PAD * 2);
          const dir = (i % 2 === 0 ? 1 : -1) as 1 | -1;
          const room = limit - w;
          const x = layout === "center" ? room / 2 : layout === "stair" ? Math.min(room, i * fs * 1.1) : v ? room / 2 + (i % 2 === 0 ? -1 : 1) * Math.min(room / 2, 22) : (i % 2 === 0 ? 0 : Math.min(room, fs * 0.6));
          return (
            <Strip key={i} kit={kit} skin={params.skin || "card"} text={b.text} x={x} y={enH + i * (h + rowGap)} fs={fs} w={w} h={h}
              color={b.src === 0 ? params.colorA || kit.ink : params.colorB || kit.accent} cover={params.cover || kit.cover} accent={params.accent || kit.accent2}
              t={t} at={ats[i]} ripAt={rips[i]} ripDur={ripDur} dir={dir} seed={3 + i * 11} rot={kit.rot(i % 2 === 0 ? -1.1 : 0.8, i + 1)} out={out}
              from={v ? (dir === 1 ? -1 : 1) : layout === "center" ? 1 : -1} flyY={v ? 1 : -1} />
          );
        })}
        {hasNote && (
          <div className="skb-ttl-note" style={{ top: enH + stackH + 22, fontSize: noteFs, ...(v || layout === "center" ? { left: 30, right: 30, textAlign: "center" } : { left: 10, right: 30 }), opacity: f2(1 - out) }}>
            <HandText text={noteText} t={t} at={done + 0.06} step={Math.min(0.04, 0.6 / Math.max(1, emW(noteText)))} />
          </div>
        )}
        <Grip p="ttl" />
      </div>
      </CamAvoid>
    </ScrapStage>
  );
}

export const scrapTitleDef: EffectDef<ScrapTitleParams> = {
  id: "scrap-title",
  hideControls: ["kTexture"],
  addedAt: "2026-11-01",
  name: "ScrapTitle",
  description: "撕纸标题 · 牛皮纸条被一把撕开,撕下的长条翻过来甩走,里面露出压好的大字,开头标题、一句定主题",
  tags: ["扫过点亮", "聚散飞行"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "opening-title",
  demo: { label: "START HERE", line2: "再动手做", note: "今天就讲这一件事" },
  defaults: {
    ...KIT_DEFAULTS, hand: "", layout: "stack", label: "", line1: "先想清楚", line2: "", note: "",
    colorA: "", colorB: "", cover: "", accent: "", skin: "card", titleSize: 100, ...frameDefaults("ttl"),
  },
  controls: [
    { key: "label", label: "小标签", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "左下叠条", value: "stack" }, { label: "正中对齐", value: "center" }, { label: "顶部错开", value: "stair" }] },
    { key: "line1", label: "第一行(*词* 换强调色)", type: "text" },
    { key: "line2", label: "第二行(可空,*词* 换强调色)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    colorControl("colorA", "第一条底色(空 = 跟随)"),
    colorControl("colorB", "第二条底色(空 = 跟随)"),
    colorControl("cover", "被撕掉的纸色(空 = 跟随)"),
    colorControl("accent", "*词* 的颜色(空 = 跟随)"),
    { key: "skin", label: "纸条外观", type: "select", presetRole: "style", options: [{ label: "硬卡", value: "card" }, { label: "层叠", value: "layer" }] },
    { key: "titleSize", label: "标题大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...frameControls("ttl", "整组"),
    ...KIT_CONTROLS,
  ],
  Component: ScrapTitle,
};
