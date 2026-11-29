import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eInOut, eOut, Eyes, f2, layoutText, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, rrect, textUnits, useLook, moveControls, moveDefaults, prog, ring,
  useZyClock, ZyStage, type ZyLook, type ZyLookParams,
  sizeOf,
} from "./kit";

export interface ZyVerdictGavelParams extends ZyLookParams {
  /** 结论,| 手动换行 */
  text: string;
  /** 结论下面的小字 */
  note: string;
  titleSize: number;
  /** 敲在哪一边 */
  side: "left" | "right";
  /** 锤子压在字牌上 / 敲旁边的小垫块 / 敲在正中的字牌上,敲完抡走 */
  textPlace: "above" | "beside" | "strike";
  hammerStyle: "classic" | "mallet" | "toy";
  hammerSize: number;
  showBase: boolean;
  /** 全屏闪一下 */
  flash: boolean;
  /** 全屏冲击线的根数 */
  shockLines: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const HANDLE = 760;

/** 锤子:原点是转轴,手柄朝 +x,锤头在 HANDLE 处,锤面朝 +y */
function Hammer({ style, k, look }: { style: string; k: number; look: ZyLook }) {
  const L = HANDLE;
  if (style === "mallet") {
    const hw = 240 * k, hh = 170 * k;
    return (
      <>
        <rect x={0} y={-32 * k} width={L} height={64 * k} rx={32 * k} fill={look.tile(4)[0]} />
        <MatShape d={rrect(L - hw / 2, -hh, hw, hh * 2, 34 * k)} fill={look.panel} look={look} />
        <rect x={L - hw / 2 + 20 * k} y={-hh + 18 * k} width={hw * 0.18} height={hh * 2 - 36 * k} rx={12 * k} fill="#ffffff" fillOpacity={0.3} />
      </>
    );
  }
  if (style === "toy") {
    const hw = 260 * k, hh = 170 * k;
    const ribs = [-0.3, -0.1, 0.1, 0.3];
    return (
      <>
        <rect x={0} y={-22 * k} width={L} height={44 * k} rx={22 * k} fill={look.tile(0)[0]} />
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} x={30 + i * 72} y={-22 * k} width={26} height={44 * k} fill={look.tile(2)[0]} />
        ))}
        <MatShape d={rrect(L - hw / 2, -hh * 0.92, hw, hh * 1.84, 40 * k)} fill={look.tile(3)[0]} look={look} />
        {ribs.map((u) => <rect key={u} x={L + hw * u - 8 * k} y={-hh * 0.92} width={16 * k} height={hh * 1.84} fill={look.tile(1)[0]} fillOpacity={0.55} />)}
        <rect x={L - hw * 0.46} y={-hh * 1.08} width={hw * 0.92} height={hh * 0.36} rx={30 * k} fill={look.tile(1)[0]} />
        <rect x={L - hw * 0.46} y={hh * 0.72} width={hw * 0.92} height={hh * 0.36} rx={30 * k} fill={look.tile(1)[0]} />
      </>
    );
  }
  const hw = 190 * k, hh = 170 * k;
  return (
    <>
      <rect x={0} y={-30 * k} width={L} height={60 * k} rx={30 * k} fill={look.tile(4)[0]} />
      <MatShape d={rrect(L - hw / 2, -hh, hw, hh * 2, 20 * k)} fill={look.tile(4)[0]} look={look} />
      <rect x={L - hw / 2 - 12 * k} y={-hh + 28 * k} width={hw + 24 * k} height={30 * k} rx={10 * k} fill={look.line} />
      <rect x={L - hw / 2 - 12 * k} y={hh - 58 * k} width={hw + 24 * k} height={30 * k} rx={10 * k} fill={look.line} />
      <rect x={L - hw / 2 - 8 * k} y={-22 * k} width={hw + 16 * k} height={44 * k} rx={12 * k} fill={look.tile(2)[0]} />
    </>
  );
}

/** 一锤定音:一块空的厚木牌躺着,巨锤抡下来砸在牌子上,全屏冲击线炸开一闪,牌子裂开、结论字印上去,锤子就压在牌子上不走 */
function ZyVerdictGavel({ params, playToken }: EffectProps<ZyVerdictGavelParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const verdict = (params.text ?? "").trim();
  if (!verdict) return null;
  const note = (params.note ?? "").trim();

  const vertical = stage.h > stage.w;
  const side = params.side === "right" ? -1 : 1;
  const mx = (x: number) => (side > 0 ? x : stage.w - x);
  const k = Math.max(0.5, (Number(params.hammerSize) || 100) / 100) * (vertical ? 0.9 : 1);
  const beside = params.textPlace === "beside";
  const strike = params.textPlace === "strike";
  const showBase = params.showBase !== false && !strike;
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const out = eIn(leaveOf(0.36));

  // 牌子:按字排大小,贴底放,不碰脸
  const boxW = vertical ? stage.w - 120 : beside ? 860 : strike ? 1120 : 860;
  const { lines, fs } = layoutText(verdict, sizeOf(130, params.titleSize) * (vertical ? 1.1 : 1), boxW);
  const noteFs = Math.max(30, fs * 0.3);
  const pad = fs * 0.34;
  const slabW = Math.max(vertical ? 620 : 560, Math.max(...lines.map((l) => textUnits(l.join("")))) * fs + pad * 3);
  const slabH = lines.length * fs * 1.18 + (note ? noteFs * 1.5 : 0) + pad * 2;
  const footH = showBase && !(beside && !vertical) ? 58 : 0;
  const slabT = (vertical ? 1690 : 1046) - footH - slabH + dy;
  const slabL = (vertical ? (stage.w - slabW) / 2
    : strike ? (stage.w - slabW) / 2
    : beside ? (side > 0 ? 620 : stage.w - 620 - slabW)
    : side > 0 ? 40 : stage.w - 40 - slabW) + dx;
  const blockH = showBase && beside ? 88 : 0; // 旁边版:锤子敲的是自己的小垫块
  const hitX = (strike ? stage.w / 2 + dx : vertical ? mx(320) + dx : beside ? mx(310) + dx : slabL + slabW * (side > 0 ? 0.42 : 0.58)) + look.jit(0) * 28;
  const hitY = beside && !vertical ? 1046 - blockH + dy : beside ? slabT - blockH : slabT + (strike ? fs * 0.1 : 0);
  const hit = { x: hitX, y: hitY };
  const pivot = { x: side > 0 ? hitX - HANDLE : hitX + HANDLE, y: hitY - 170 * k };

  // 角度:0 = 平放压在牌子上,负数 = 抬起(右边敲时镜像)。不抬走,砸完就压着;走的时候才抡回去
  const impact = 0.56;
  const raised = -74 + look.jit(2) * 9;
  const tau = t - impact;
  const struck = tau >= 0;
  let ang: number;
  if (t < 0.24) ang = lerp(-118, -62, eOut(prog(t, 0, 0.24)));
  else if (t < 0.4) ang = lerp(-62, raised, eOut(prog(t, 0.24, 0.4)));
  else if (t < impact) ang = lerp(raised, 0, eIn(prog(t, 0.4, impact)));
  else ang = -Math.abs(Math.sin(tau * 9)) * Math.exp(-tau * 6) * 15 - out * 118 - (strike ? eInOut(prog(t, impact + 0.2, impact + 0.62)) * 118 : 0);
  const showHammer = strike ? t < impact + 0.62 : out < 1;
  const shake = struck ? Math.exp(-tau * 9) * Math.sin(tau * 62) : 0;
  const shakeX = shake * 16;
  const shakeY = Math.cos(tau * 47) * Math.abs(shake) * 14;
  const squash = struck ? ring(tau, 26, 9) * 0.16 : 0;

  // 字:一行行印上去
  const ats = lines.map((_, i) => impact + 0.02 + i * 0.05);
  const done = ats[ats.length - 1] + 0.2;
  const lands = [f2(impact), f2(done)].join(",");
  const noteIn = prog(t, done, done + 0.2);
  const slabIn = eBack(prog(t, 0.02, 0.26));
  const rest = (side > 0 ? -1 : 1) * 1.2 * look.tilt + look.jit(7) * 1.4;
  const lean = struck ? rest * eOut(prog(tau, 0, 0.14)) : 0;

  // 裂纹:从落点往下、往两边,随机码改走向
  const crackIn = struck ? eOut(prog(tau, 0, 0.14)) : 0;
  const crackFrom = beside && !vertical ? slabW * (side > 0 ? 0.02 : 0.98) : Math.max(30, Math.min(slabW - 30, hitX - slabL));
  const cracks = [-0.86, -0.3, 0.34, 0.9].map((dir, c) => {
    const len = slabH * (1.1 + look.jit(c, 11) * 0.3);
    const pts = Array.from({ length: 6 }, (_, j) => {
      const u = (j / 5) * crackIn;
      const wob = j === 0 ? 0 : (j % 2 ? 1 : -1) * (16 + look.jit(c + j, 12) * 9);
      return `${f2(crackFrom + dir * u * slabH * 1.25 + wob)} ${f2(u * len)}`;
    });
    return `M${pts.join("L")}`;
  });

  // 全屏冲击线:从落点一路射到屏幕边,一闪就没
  const shockN = Math.max(0, Math.round(Number(params.shockLines) || 0));
  const shockP = struck ? prog(t, impact, impact + 0.3) : 0;
  const far = Math.hypot(stage.w, stage.h);

  // 锤头上的眼睛:砸完才睁开,斜眼看字
  const rad = (ang * Math.PI) / 180;
  const headX = pivot.x + side * Math.cos(rad) * HANDLE + shakeX;
  const headY = pivot.y + Math.sin(rad) * HANDLE + shakeY;
  const eyeIn = eBack(prog(t, impact + 0.12, impact + 0.34));
  const lid = Math.max(blinkAt(t, done + 0.6, 2.2), 0.3);
  const fall = out * (vertical ? 500 : 420);

  return (
    <ZyStage look={look} lands={lands}>
      {params.flash && struck && tau < 0.16 && (
        <div className="zy-gv-flash" style={{ opacity: f2((1 - tau / 0.16) * 0.55) }} />
      )}
      {shockP > 0 && shockP < 1 && (
        <svg className="zy-arrow" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
          {Array.from({ length: shockN }, (_, i) => {
            const a = (i / shockN) * Math.PI * 2 + ((i * 7) % 5) * 0.03 + look.jit(i, 3) * 0.1;
            const r0 = 130 + eOut(shockP) * far * 0.3;
            const r1 = r0 + far * (0.34 + ((i * 3) % 4) * 0.05 + look.jit(i, 4) * 0.06) * (1 - eIn(shockP));
            const w = (26 + ((i * 5) % 4) * 12) * (1 - shockP);
            const nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
            const x0 = hit.x + r0 * Math.cos(a), y0 = hit.y + r0 * Math.sin(a);
            const x1 = hit.x + r1 * Math.cos(a), y1 = hit.y + r1 * Math.sin(a);
            return <path key={i} d={`M${f2(x0)} ${f2(y0)}L${f2(x1 + nx)} ${f2(y1 + ny)}L${f2(x1 - nx)} ${f2(y1 - ny)}Z`} fill={i % 3 === 0 ? look.tile(1)[0] : look.line} />;
          })}
          <circle cx={hit.x} cy={hit.y} r={60 + eOut(shockP) * 420} fill="none" stroke={look.line} strokeWidth={26 * (1 - shockP)} />
        </svg>
      )}

      {/* 牌子脚下的垫块;旁边版是锤子自己敲的小垫块 */}
      {showBase && out < 1 && (
        <div
          className="zy-gv-base"
          style={{
            left: beside ? hit.x + shakeX * 0.4 : slabL + slabW / 2 + shakeX * 0.4,
            top: (beside ? hit.y : slabT + slabH - 2) + shakeY * 0.4 + fall,
            opacity: t > 0.02 ? 1 : 0,
            transform: `translateX(-50%) scale(${f2((1 + squash * 0.5) * slabIn)},${f2((1 - squash) * slabIn)})`,
          }}
        >
          <i style={{ background: look.tile(2)[0], width: beside ? 280 : slabW * 0.56, height: beside ? 38 : 26 }} />
          <i style={{ background: look.tile(4)[0], width: beside ? 400 : slabW * 0.74, height: beside ? 50 : 32 }} />
        </div>
      )}

      {out < 1 && (
        <div
          className="zy-panel zy-surface zy-big"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: slabL + shakeX * 0.5, top: slabT + shakeY * 0.5 + fall, width: slabW, height: slabH, background: look.panel, color: look.panelInk, borderRadius: Math.min(44, fs * 0.3), overflow: "hidden", zIndex: 1, pointerEvents: "auto", cursor: "move",
            opacity: slabIn > 0 ? 1 : 0, transformOrigin: "50% 100%",
            transform: `rotate(${f2(lean)}deg) scale(${f2((1 + squash * 0.5) * slabIn)},${f2((1 - squash) * slabIn)})`,
          }}
        >
          <svg aria-hidden width={slabW} height={slabH} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
            {crackIn > 0 && cracks.map((d, i) => <path key={i} d={d} fill="none" stroke={look.panelInk} strokeOpacity={0.3} strokeWidth={Math.max(5, fs * 0.05)} strokeLinecap="round" strokeLinejoin="round" />)}
          </svg>
          {lines.map((line, i) => {
            const q = prog(t, ats[i], ats[i] + 0.12);
            if (q <= 0) return null;
            return <div key={i} style={{ position: "relative", fontSize: fs, lineHeight: 1.18, whiteSpace: "nowrap", transform: `scale(${f2(lerp(1.5, 1, eOut(q)) + ring(t - ats[i] - 0.12, 26, 8) * 0.06)})` }}>{line.join("")}</div>;
          })}
          {note && <div style={{ position: "relative", fontSize: noteFs, lineHeight: 1.3, marginTop: noteFs * 0.2, opacity: noteIn > 0 ? 0.88 : 0, maxWidth: slabW - pad * 2, textAlign: "center", transform: `scale(${f2(eBack(noteIn))})` }}>{note}</div>}
        </div>
      )}

      {showHammer && (
        <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ zIndex: 2 }}>
          <g transform={`translate(${f2(pivot.x + shakeX)} ${f2(pivot.y + shakeY)}) scale(${side},1) rotate(${f2(ang)})`}>
            <Hammer style={params.hammerStyle ?? "classic"} k={k} look={look} />
          </g>
        </svg>
      )}
      {params.showEyes && showHammer && !strike && eyeIn > 0 && (
        <span className="zy-ns-eyes" style={{ left: headX - 70 * k * 1.21, top: headY - 70 * k * 0.58, zIndex: 3, transform: `scale(${f2(eyeIn)})` }}>
          <Eyes lid={lid} gx={side * 0.14} gy={0.14} style={{ fontSize: 70 * k }} />
        </span>
      )}
    </ZyStage>
  );
}

export const zyVerdictGavelDef: EffectDef<ZyVerdictGavelParams> = {
  id: "zy-verdict-gavel",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyVerdictGavel",
  description: "一锤定音 · 巨锤抡下来砸在一块空牌子上,全屏冲击线炸开一闪,牌子裂开、结论印上去,锤子就压在牌子上不走",
  tags: ["对撞并置"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "verdict",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    text: "就这么定了",
    note: "",
    titleSize: 100,
    side: "left",
    textPlace: "above",
    hammerStyle: "classic",
    hammerSize: 100,
    showBase: true,
    flash: true,
    shockLines: 26,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyVerdictGavelParams,
  controls: [
    { key: "text", label: "结论(| 换行)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    {
      key: "side", label: "敲在哪边", type: "select",
      options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }],
    },
    {
      key: "textPlace", label: "结论放哪", type: "select",
      options: [{ label: "锤子压在字牌上", value: "above" }, { label: "锤子敲小垫块,字牌在旁边", value: "beside" }, { label: "锤子敲在正中字牌上,敲完抡走", value: "strike" }],
    },
    {
      key: "hammerStyle", label: "锤子样子", type: "select",
      options: [{ label: "法槌", value: "classic" }, { label: "大方锤", value: "mallet" }, { label: "玩具充气锤", value: "toy" }],
    },
    { key: "hammerSize", label: "锤头大小", type: "range", min: 60, max: 180, step: 2, unit: "%" },
    { key: "shockLines", label: "冲击线根数(0 = 不要)", type: "range", min: 0, max: 48, step: 1, unit: "" },
    { key: "flash", label: "全屏闪一下", type: "toggle" },
    { key: "showBase", label: "垫块", type: "toggle" },
    { key: "showEyes", label: "斜眼", type: "toggle" },
    ...moveControls("text", "结论"),
  ],
  Component: ZyVerdictGavel,
};
