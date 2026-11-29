import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, layoutText, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls,
  moveDefaults, prand, prog, ring, textUnits, Tile, tileCenters, tileFly, tileOut, tokens, unitsOf, useLook,
  useZyClock, ZyClip, type ZyLookParams, ZyStage,
  sizeOf, clampCx, wrapStyle } from "./kit";

export interface ZyVerdictSealParams extends ZyLookParams {
  text: string;
  note: string;
  /** 字在星上 / 星后拉出一条绶带 / 星是小印章,字块在旁边 */
  layout: "star" | "ribbon" | "beside";
  side: "left" | "right";
  titleSize: number;
  starSize: number;
  /** 几个尖 */
  spikes: number;
  /** 落地前转几圈 */
  turns: number;
  /** 第几秒刹停 */
  stopAt: number;
  backStar: boolean;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/** 爆炸星外形:尖有长有短,像漫画里的「砰」。seed 变,尖的长短也变 */
function starPath(n: number, seed: number) {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const out = i % 2 === 0;
    const r = out ? 0.86 + prand(seed + 5, i, 41) * 0.14 : 0.66 + prand(seed + 5, i, 42) * 0.05;
    pts.push(`${f2(50 + 50 * r * Math.cos(a))} ${f2(50 + 50 * r * Math.sin(a))}`);
  }
  return `M${pts.join("L")}Z`;
}

/** 手动 | 优先;否则 3 字内一行,8 字内两行,再长三行 */
function starLines(text: string) {
  const manual = text.split("|").map((s) => s.trim()).filter(Boolean);
  if (manual.length > 1) return manual;
  const ws = tokens(manual[0] ?? "");
  const total = textUnits(ws);
  const n = total <= 3 ? 1 : total <= 8 ? 2 : 3;
  const out: string[] = [];
  let line = "", acc = 0, used = 0;
  ws.forEach((w) => {
    const target = ((out.length + 1) * total) / n;
    line += w;
    acc = unitsOf(w);
    used += acc;
    if (used >= target - 0.5 && out.length < n - 1) { out.push(line.trim()); line = ""; }
  });
  if (line.trim()) out.push(line.trim());
  return out;
}

/** 爆炸星盖章:星从天上旋着砸下,落地还在疯转,一脚刹停的那一帧,结论像盖章一样显形 */
function ZyVerdictSeal({ params, playToken }: EffectProps<ZyVerdictSealParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const text = (params.text ?? "").trim();
  if (!text) return null;
  const note = (params.note ?? "").trim();
  const leave = leaveOf(0.3);
  const out = eIn(leave);

  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "star";
  const toPerson = params.side === "right" ? -1 : 1;
  const mx = (x: number) => (toPerson > 0 ? x : stage.w - x);
  const stopAt = Math.max(0.6, Number(params.stopAt) || 1.05);
  const landAt = stopAt * 0.3;
  const k = (Number(params.starSize) || 100) / 100;
  const base = sizeOf(140, params.titleSize);

  // 三种构图:星有多大、字怎么排
  const D = (layout === "star" ? (vertical ? 700 : 590) : layout === "ribbon" ? (vertical ? 500 : 440) : vertical ? 300 : 280) * k;
  let textW: number;
  if (layout === "star") textW = D * 0.62 * 1.19;
  else if (layout === "ribbon") textW = (vertical ? 860 : 660) * 1.1;
  else textW = vertical ? stage.w - 100 : 1180;
  const { lines, fs: fs0 } = layoutText(text, base * (layout === "star" ? 1 : layout === "ribbon" ? 0.72 : 0.9), textW);
  // 星是圆的,长句排三行比两行小字好看
  const plain = layout === "star" ? starLines(text) : lines.map((ws) => ws.join(""));
  const widest = Math.max(...plain.map((l) => textUnits(tokens(l))));
  const fs = layout === "star" ? Math.min(base, (D * 0.66) / widest, (D * 0.5) / (plain.length * 1.16)) : fs0;

  const cx0 = layout === "star"
    ? vertical ? (toPerson > 0 ? 425 : 655) : mx(D * 0.565 + 20)
    : layout === "ribbon"
      ? vertical ? 540 : mx(370)
      : vertical ? 540 : mx(D / 2 + 50);
  const cy0 = layout === "star" ? (vertical ? 1420 : 610) : layout === "ribbon" ? (vertical ? 1400 : 660) : vertical ? 1210 : 820;
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const cx = cx0 + dx + look.jit(0) * 20;
  const cy = cy0 + dy + look.jit(1) * 16;

  // 转:前面飞快,越转越慢,一到 stopAt 硬刹住,再被惯性往回带一下
  const dirSpin = toPerson;
  const turns = Number(params.turns) || 5;
  const rest = (-9 + look.jit(2) * 6) * look.tilt;
  const rotAt = (s: number) => rest - dirSpin * turns * 360 * Math.pow(1 - prog(s, 0, stopAt), 1.75);
  const tau = t - stopAt;
  const stopped = tau >= 0;
  const recoil = ring(tau, 21, 6.5) * 11 * dirSpin;
  const rot = rotAt(t) + recoil;
  const speed = stopped ? 0 : Math.abs(rotAt(t) - rotAt(t - 1 / 60)) * 60;
  const blur = Math.min(1, speed / 1100);

  // 落:从上方外侧斜着砸下来,着地压扁;刹停时再顿一下
  const fall = 1 - eIn(prog(t, 0, landAt));
  const tauLand = t - landAt;
  const hop = tauLand > 0 ? Math.abs(Math.sin(tauLand * 11)) * Math.exp(-tauLand * 7) * 44 : 0;
  const fy = fall * (cy + D) + hop;
  const fx = -toPerson * fall * 300;
  const scale = lerp(1, 1.5, fall) * (1 - out);
  const sq = (tauLand > 0 ? ring(tauLand, 22, 10) * 0.16 : 0) + (stopped ? ring(tau, 26, 8) * 0.14 : 0);
  const shake = stopped ? Math.exp(-tau * 10) * Math.sin(tau * 60) * 10 : 0;

  const seedKey = look.seed;
  const spikes = Math.max(6, Math.round(Number(params.spikes) || 13));
  const star = starPath(spikes, seedKey);
  const backStar = starPath(spikes + 3, seedKey + 11);
  const [mainBg, mainInk] = look.tile(0);
  const backBg = look.tile(1)[0];
  const stampP = stopped ? prog(tau, 0, 0.09) : 0;
  const stampS = lerp(1.75, 1, eOut(stampP)) * (1 + (stopped ? ring(tau - 0.09, 24, 10) * 0.08 : 0));

  // 刹停那一下的墨圈和迸溅
  const burstP = stopped ? prog(tau, 0, 0.42) : 0;
  const burstOn = burstP > 0 && burstP < 1;
  const shards = 14;

  // 带旁边字块时:字块从星心蹦出去
  const beside = layout === "beside";
  const boxW = vertical ? stage.w - 100 : Math.min(1180, stage.w - 400);
  const boxLeft = vertical ? 50 + dx : toPerson > 0 ? cx0 + D / 2 + 10 + dx : cx0 - D / 2 - 10 - boxW + dx;
  const H = lines.length * fs * 1.22;
  const boxTop = vertical ? cy + D / 2 + 8 : cy - H / 2 + 6;
  const align: "left" | "right" | "center" = vertical ? "center" : toPerson > 0 ? "left" : "right";
  const centers = beside ? tileCenters(lines, fs, align, boxW) : [];
  const count = centers.length;
  const ats = centers.map((_, i) => stopAt + 0.01 + i * Math.min(0.05, 0.4 / Math.max(count, 1)));

  const ribbonW = Math.min(
    textW / 1.1,
    Math.max(...plain.map((l) => Array.from(l).length * fs)) + fs * 1.5,
  );
  const ribbonP = stopped ? eBack(prog(tau, 0, 0.2)) : 0;
  const ribbonH = lines.length * fs * 1.16 + fs * 0.62;
  const crewIn = prog(t, stopAt + 0.2, stopAt + 0.44);
  const lid = Math.max(blinkAt(t, stopAt + 1, 2.3), 0.22);
  const eyeK = eOut(prog(t, stopAt + 0.25, stopAt + 0.55));
  const dizzy = stopped ? 0 : 1;
  const gx = dizzy * Math.cos(t * 26) * 0.17 + toPerson * 0.16 * eyeK;
  const gy = dizzy * Math.sin(t * 26) * 0.17 + 0.05 * eyeK;
  const eyesOnStar = params.showEyes;
  const eyesUp = layout === "star" ? eOut(prog(t, stopAt - 0.04, stopAt + 0.06)) : 0;
  const textDown = layout === "star" && params.showEyes ? D * 0.055 : 0;

  const bodyTransform = `translate(${f2(fx + shake)}px,${f2(-fy)}px) scale(${f2(scale * (1 + sq))},${f2(scale * (1 - sq))})`;
  let idx = -1;
  return (
    <ZyStage look={look} lands={[landAt, stopAt].map(f2).join(",")}>
      <ZyClip look={look}>
      {burstOn && (
        <svg className="zy-arrow" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
          <circle cx={cx} cy={cy} r={D * 0.42 + eOut(burstP) * D * 0.5} fill="none" stroke={look.line} strokeWidth={22 * (1 - burstP)} />
          {Array.from({ length: shards }, (_, i) => {
            const a = (i / shards) * Math.PI * 2 + look.jit(i, 3) * 0.2;
            const r = D * 0.45 + eOut(burstP) * D * (0.34 + ((i * 3) % 4) * 0.06);
            const s = (20 - (i % 3) * 5) * (1 - eIn(burstP));
            return <circle key={i} cx={cx + r * Math.cos(a)} cy={cy + r * Math.sin(a)} r={Math.max(0, s)} fill={i % 2 ? look.line : look.tile(2)[0]} />;
          })}
        </svg>
      )}

      {/* 星是可拖的 */}
      <div
        className="zy-text"
        data-drag-x="textDX"
        data-drag-y="textDY"
        style={{ left: cx - D / 2, top: cy - D / 2, width: D, height: D, alignItems: "center", justifyContent: "center", transform: bodyTransform }}
      >
        {blur > 0.02 && (
          <svg className="zy-arrow" viewBox="-20 -20 140 140" style={{ inset: "-20%", width: "140%", height: "140%", transform: `rotate(${f2(rot * 0.7)}deg)` }} aria-hidden>
            {[58, 64, 70].map((r, i) => (
              <circle key={r} cx={50} cy={50} r={r} fill="none" stroke={look.line} strokeWidth={1.5} strokeLinecap="round" strokeDasharray={`${18 + i * 9} ${40 + i * 12}`} strokeDashoffset={i * 31} opacity={f2(blur * 0.9)} />
            ))}
          </svg>
        )}
        {params.backStar && (
          <svg className="zy-arrow zy-mat" viewBox="0 0 100 100" style={{ transform: `rotate(${f2(-rot * 0.6 + 8)}deg) scale(1.13)` }} aria-hidden>
            <MatShape d={backStar} fill={backBg} look={look} viewScale={D / 100} />
          </svg>
        )}
        {blur > 0.05 && [0.012, 0.024].map((lag, i) => (
          <svg key={lag} className="zy-arrow" viewBox="0 0 100 100" style={{ opacity: f2(blur * (i ? 0.2 : 0.42)), transform: `rotate(${f2(rot + dirSpin * speed * lag)}deg)` }} aria-hidden>
            <path d={star} fill={mainBg} />
          </svg>
        ))}
        <svg className="zy-arrow zy-mat" viewBox="0 0 100 100" style={{ transform: `rotate(${f2(rot)}deg)` }} aria-hidden>
          <MatShape d={star} fill={mainBg} look={look} viewScale={D / 100} />
        </svg>
        {eyesOnStar && (
          <span style={{ position: "absolute", left: "50%", top: layout === "ribbon" ? "16%" : `${f2(44 - eyesUp * 24)}%`, fontSize: D * (layout === "star" ? 0.1 - eyesUp * 0.025 : 0.135), display: "block", translate: "-50% 0", transform: `rotate(${f2(rest * 0.6)}deg)` }}>
            <Eyes lid={stopped ? lid : 0} gx={gx} gy={gy} />
          </span>
        )}
        {layout === "star" && stopped && (
          <div
            className="zy-big"
            style={{ position: "relative", fontSize: fs, color: mainInk, textAlign: "center", lineHeight: 1.16, marginTop: textDown, transform: `rotate(${f2(rest * 0.7)}deg) scale(${f2(stampS)})` }}
          >
            {plain.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
          </div>
        )}
      </div>

      {layout === "ribbon" && stopped && (
        <div
          className="zy-panel zy-big"
          style={{
            left: cx, top: cy + D * 0.12, width: ribbonW, height: ribbonH, fontSize: fs, background: look.panel, color: look.panelInk, borderRadius: fs * 0.16,
            transform: `translate(-50%,-50%) rotate(${f2(-5 * look.tilt + look.jit(4) * 2)}deg) scale(${f2(ribbonP * (1 - out))},${f2((2 - ribbonP) * (1 - out))})`,
          }}
        >
          {plain.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap", lineHeight: 1.16 }}>{l}</div>)}
        </div>
      )}

      {beside && (
        <div
          className="zy-text"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{ left: boxLeft, top: boxTop, width: boxW, fontSize: fs, alignItems: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center" }}
        >
          {lines.map((line, li) => (
            <div className="zy-line" key={li}>
              {line.map((w, j) => {
                if (!w.trim()) return <span key={j} className="zy-sp" />;
                idx += 1;
                const i = idx;
                return (
                  <Tile
                    key={j} word={w} index={i + 1} look={look}
                    style={tileFly({
                      t, i, at: ats[i], dur: 0.34, fs, tilt: look.tilt, seed: look.seed, out: tileOut(leave, i, count), arc: fs * 0.9,
                      from: { x: cx, y: cy }, to: { x: boxLeft + centers[i].x, y: boxTop + centers[i].y },
                    })}
                  />
                );
              })}
            </div>
          ))}
        </div>
      )}

      {note && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, left: clampCx(cx, Math.min(stage.w - 160, 760, textUnits(note) * Math.max(42, fs * 0.42) + 60), stage.w), fontSize: Math.max(42, fs * 0.42), ...wrapStyle(Math.min(stage.w - 160, 760)),
            top: beside ? boxTop + H + 14 : layout === "ribbon" ? cy + D * 0.12 + ribbonH / 2 + 24 : cy + D * 0.4,
            opacity: crewIn > 0 ? 1 : 0, translate: "-50% 0",
            transform: `rotate(${f2(3 * look.tilt + look.jit(6) * 3)}deg) scale(${f2(eBack(crewIn) * (1 - out))})`,
          }}
        >
          {note}
        </div>
      )}
      </ZyClip>
    </ZyStage>
  );
}

export const zyVerdictSealDef: EffectDef<ZyVerdictSealParams> = {
  id: "zy-verdict-seal",
  addedAt: "2026-11-01",
  name: "ZyVerdictSeal",
  description: "爆炸星盖章 · 爆炸星旋着砸在人旁边,落地还在疯转,硬刹住的那一帧结论像盖章一样显形",
  tags: ["对撞并置"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "verdict",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    text: "就选这个",
    note: "",
    layout: "star",
    side: "left",
    titleSize: 100,
    starSize: 100,
    spikes: 13,
    turns: 5,
    stopAt: 1.05,
    backStar: true,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyVerdictSealParams,
  controls: [
    { key: "text", label: "结论(| 换行)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "构图", type: "select",
      options: [{ label: "字盖在星上", value: "star" }, { label: "星上拉出一条绶带", value: "ribbon" }, { label: "星当小印章,字块排旁边", value: "beside" }],
    },
    {
      key: "side", label: "落在哪边", type: "select",
      options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }],
    },
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "starSize", label: "星的大小", type: "range", min: 60, max: 150, step: 2, unit: "%" },
    { key: "spikes", label: "几个尖", type: "range", min: 6, max: 24, step: 1, unit: "" },
    { key: "turns", label: "转几圈", type: "range", min: 1, max: 12, step: 1, unit: "" },
    { key: "stopAt", label: "第几秒刹停(结论显形)", type: "range", min: 0.6, max: 4, step: 0.05, unit: "s" },
    { key: "backStar", label: "后面再垫一颗星", type: "toggle" },
    { key: "showEyes", label: "眼睛", type: "toggle" },
    ...moveControls("text", "星"),
  ],
  Component: ZyVerdictSeal,
};
