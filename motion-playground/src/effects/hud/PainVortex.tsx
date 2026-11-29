import type { EffectDef, EffectProps } from "../types";
import type { PainCrossParams } from "./PainCross";
import { useCardElapsed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  GLASS_CONTROLS,
  GLASS_DEFAULTS,
  glassClass,
  glassVars,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";
import { clamp01, easeIn, easeOut, parsePains, secList, spring } from "./libraryKinetic";

/** 场地尺寸与轨道(px):椭圆轨道 = 斜着看的一圈,下半圈离镜头近 */
const W = 700;
const H = 400;
const CX = 320;
const CY = 200;
const RX = 250;
const RY = 112;
/** 吸入用时;吸完核心炸开 */
const IMPLODE = 0.7;
const RAYS = 14;
const TRAIL = 3;

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 和 PainCross 同参数,多一个漩涡色(痛点、轨道、核心、炸开都用它;强调色只管方案徽章) */
export type PainVortexParams = PainCrossParams & { vortexColor?: string };

/**
 * 痛点漩涡:PainCross 同参数换形(改 kind 就能互换)。
 * 痛点像碎片一样绕着一颗红核公转,每进来一条转得更急、核心跳得更快;
 * crossAt 整圈加速、半径收成零,全部吸进核心 → 核心炸开(闪白 + 冲击波 + 放射线);
 * solveAt 方案从核心位置长成徽章:三颗强调色小点安静地绕着转 —— 乱转变成了有序的转。
 */
function PainVortex({ params, playToken }: EffectProps<PainVortexParams>) {
  const { position, kicker, kickerZh, solveZh, solveEn, solveIcon, accent } = params;
  const t = useCardElapsed(params, playToken);
  const rows = parsePains(params.pains);
  const at = secList(params.times);
  const shownAt = (i: number) => (at.length ? (at[i] ?? at[at.length - 1] ?? 0) : i * 0.9);
  const crossAt = params.crossAt ?? 3;
  const solveAt = params.solveAt ?? crossAt + 1;
  const cut = t - crossAt;
  const s = t - solveAt;
  const n = Math.max(1, rows.length);
  const landed = rows.filter((_, i) => t >= shownAt(i)).length;

  // 公转角(弧度):底速 0.4/s,每进来一条再加 0.14/s;吸入时猛加速
  let ang = 0.4 * t;
  rows.forEach((_, i) => {
    ang += 0.14 * Math.max(0, t - shownAt(i));
  });
  const c = Math.max(0, Math.min(cut, IMPLODE + 0.2));
  ang += 11 * c * c;
  const imp = cut >= 0 ? easeIn(clamp01(cut / IMPLODE)) : 0;
  const rf = 1 - imp;
  const burst = cut - IMPLODE;

  const orbitAt = (a: number, rr: number) => ({ x: CX + Math.cos(a) * RX * rr, y: CY + Math.sin(a) * RY * rr });

  const tension = landed / n;
  const coreIn = spring(t - 0.1, 8, 14);
  const coreScale =
    burst >= 0 ? 0 : coreIn * (1 - 0.6 * imp) * (1 + (cut < 0 ? 0.07 * Math.sin(t * (4 + tension * 7)) : 0));

  const sb = spring(s, 8, 13);
  const textP = easeOut(clamp01((s - 0.12) / 0.45));

  return (
    <div
      data-fx-role="group"
      className={`hud ${glassClass(params.glass)} pvx hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ["--pvx-c" as string]: ACCENT_VAR[params.vortexColor ?? "alert"] ?? ACCENT_VAR.alert, ...offsetVars(params), ...glassVars(params.glassAlpha) }}
    >
      {(kicker || kickerZh) && (
        <div className="kx-head" style={{ clipPath: `inset(-30% ${((1 - easeOut(clamp01(t / 0.45))) * 100).toFixed(1)}% -30% 0)` }}>
          <i className="kx-rec" style={{ opacity: cut < 0 && Math.sin(t * 7) > -0.2 ? 1 : 0.25 }} />
          {kicker && <span className="kx-kick">{kicker}</span>}
          {kickerZh && <span className="kx-kick-zh">{kickerZh}</span>}
        </div>
      )}

      <div className="pvx-field" style={{ width: W, height: H }}>
        {/* 轨道虚线:外圈顺流、内圈逆流 */}
        <svg className="pvx-orbit" width={W} height={H} aria-hidden style={{ opacity: (1 - imp) * clamp01(t / 0.5) }}>
          <ellipse cx={CX} cy={CY} rx={RX * rf} ry={RY * rf} strokeDasharray="4 12" strokeDashoffset={-t * 34} />
          <ellipse className="pvx-orbit-in" cx={CX} cy={CY} rx={RX * 0.6 * rf} ry={RY * 0.6 * rf} strokeDasharray="2 12" strokeDashoffset={t * 24} />
        </svg>

        {rows.map((r, i) => {
          const e = t - shownAt(i);
          if (e < 0) return null;
          const land = spring(e, 7, 11);
          const a = ang + (i / n) * Math.PI * 2 + (1 - land) * 1.6;
          const rr = (1 + (1 - land) * 1.3) * rf;
          const depth = (Math.sin(a) + 1) / 2;
          const p = orbitAt(a, rr);
          const gone = clamp01((cut - 0.45) / 0.25);
          const op = clamp01(e / 0.2) * (0.5 + 0.5 * depth) * (1 - gone);
          if (op <= 0) return null;
          const blur = imp * 7 + (1 - clamp01(e / 0.3)) * 4;
          const dim = params.retainFocus && cut < 0 && i < rows.length - 1 && t >= shownAt(i + 1) ? 0.62 : 1;
          return (
            <div key={i}>
              {Array.from({ length: TRAIL }, (_, k) => {
                const q = orbitAt(a - 0.16 * (k + 1) * (1 + imp * 2), rr);
                return (
                  <i
                    key={k}
                    className="pvx-trail"
                    style={{
                      left: q.x,
                      top: q.y,
                      opacity: op * (0.5 - k * 0.14),
                      transform: `translate(-50%,-50%) scale(${(1 - k * 0.25).toFixed(2)})`,
                      zIndex: 5 + Math.round(depth * 10),
                    }}
                  />
                );
              })}
              <div
                className="pvx-chip"
                style={{
                  left: p.x,
                  top: p.y,
                  zIndex: 10 + Math.round(depth * 10),
                  opacity: op * dim,
                  transform: `translate(-50%,-50%) rotate(${(Math.cos(a) * -5).toFixed(2)}deg) scale(${((0.74 + 0.3 * depth) * (1 - 0.75 * imp)).toFixed(3)})`,
                  filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined,
                }}
              >
                <span data-fx-role="icon" className="pvx-ico">
                  {r.icon ? hasVecIcon(r.icon) ? <VecIcon name={r.icon} size={22} /> : <b>{r.icon}</b> : <i className="psh-dot" />}
                </span>
                <span data-fx-role="label" className="pvx-zh">{r.zh}</span>
              </div>
            </div>
          );
        })}

        {coreScale > 0.01 && (
          <div className="pvx-core" style={{ left: CX, top: CY, transform: `translate(-50%,-50%) scale(${coreScale.toFixed(3)})` }}>
            <svg className="pvx-core-ring" viewBox="0 0 120 120" aria-hidden style={{ transform: `rotate(${((t * (80 + tension * 160)) % 360).toFixed(1)}deg)` }}>
              <circle cx="60" cy="60" r="56" strokeDasharray="10 8" />
            </svg>
            <span className="pvx-core-num">{pad2(landed)}</span>
          </div>
        )}

        {burst >= 0 && burst < 0.6 && (
          <>
            <div
              className="pvx-flash"
              style={{
                left: CX,
                top: CY,
                opacity: 1 - clamp01(burst / 0.22),
                transform: `translate(-50%,-50%) scale(${(0.3 + 1.4 * easeOut(clamp01(burst / 0.22))).toFixed(3)})`,
              }}
            />
            <div
              className="pvx-wave"
              style={{
                left: CX,
                top: CY,
                width: 40 + 560 * easeOut(clamp01(burst / 0.55)),
                height: 40 + 560 * easeOut(clamp01(burst / 0.55)),
                borderWidth: 1 + 6 * (1 - clamp01(burst / 0.55)),
                opacity: 1 - clamp01(burst / 0.55),
              }}
            />
            <svg className="pvx-rays" width={W} height={H} aria-hidden style={{ opacity: 1 - clamp01(burst / 0.5) }}>
              {Array.from({ length: RAYS }, (_, k) => {
                const ra = (k / RAYS) * Math.PI * 2 + 0.2;
                const r0 = 50 + 420 * easeOut(clamp01(burst / 0.5));
                const len = 80 * (1 - clamp01(burst / 0.5));
                return (
                  <line
                    key={k}
                    className={k % 2 ? "pvx-ray-a" : "pvx-ray-b"}
                    x1={CX + Math.cos(ra) * r0}
                    y1={CY + Math.sin(ra) * r0 * 0.7}
                    x2={CX + Math.cos(ra) * (r0 + len)}
                    y2={CY + Math.sin(ra) * (r0 + len) * 0.7}
                  />
                );
              })}
            </svg>
          </>
        )}

        {solveZh && s >= 0 && (
          <div className="pvx-solve" style={{ transform: `translateY(${(Math.sin(t * 1.2) * 3).toFixed(2)}px)` }}>
            <div
              className="pvx-badge"
              style={{ left: CX, top: CY, opacity: clamp01(s / 0.08), transform: `translate(-50%,-50%) scale(${((0.2 + 0.8 * sb) * (1 + 0.02 * Math.sin(t * 2.2))).toFixed(3)})` }}
            >
              <svg className="pvx-badge-ring" viewBox="0 0 160 160" aria-hidden style={{ transform: `rotate(${((t * 25) % 360).toFixed(1)}deg)` }}>
                <circle cx="80" cy="80" r="74" strokeDasharray="3 9" />
              </svg>
              {[0, 1, 2].map((k) => {
                const da = t * 1.1 + (k / 3) * Math.PI * 2 + (1 - sb) * 3;
                return <i key={k} className="pvx-dot" style={{ left: 80 + Math.cos(da) * 74, top: 80 + Math.sin(da) * 74 }} />;
              })}
              <span data-fx-role="icon" className="pvx-badge-core">
                {hasVecIcon(solveIcon) ? <VecIcon name={solveIcon} size={40} /> : <b>{solveIcon}</b>}
              </span>
            </div>
            <div
              className="pvx-text"
              style={{
                left: CX + 100,
                top: CY,
                clipPath: `inset(-40% ${((1 - textP) * 100).toFixed(1)}% -40% 0)`,
                transform: `translate(${((1 - textP) * -30).toFixed(1)}px, -50%)`,
              }}
            >
              <span data-fx-role="label" className="pvx-solve-zh">{solveZh}</span>
              {solveEn && (
                <span className="pvx-solve-en" style={{ letterSpacing: `${(0.22 + 0.45 * (1 - easeOut(clamp01((s - 0.2) / 0.6)))).toFixed(3)}em` }}>
                  {solveEn}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// @refined-classic 原卡已是 Opus 精修品质,新动效试过不如原卡(10-10 用户定),不另做 Plate 分支
export const painVortexDef: EffectDef<PainVortexParams> = {
  id: "pain-vortex",
  vTier: "half",

  name: "PainVortex",
  description: "痛点漩涡 · 痛点绕着核心越转越急,一口吸进去炸开,方案化成安静公转的徽章(和 pain-cross 同参数,改 kind 可互换)",
  tags: ["环绕循环", "塌缩收拢", "光效发光"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    kicker: "",
    kickerZh: "",
    pains: "第一条痛点|warn\n第二条痛点|clock\n第三条痛点|key",
    times: "0.2|1.4|2.6",
    crossAt: 4,
    solveZh: "所以我做了这个",
    solveEn: "THE FIX",
    solveIcon: "check",
    solveAt: 5.2,
    vortexColor: "alert",
    accent: "blue",
    ...GLASS_DEFAULTS,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "左侧", value: "left" },
        { label: "居中", value: "center" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "kicker", label: "眉题(英文等宽,空 = 不显示)", type: "text" },
    { key: "kickerZh", label: "眉题中文小注(空 = 不显示)", type: "text" },
    { key: "pains", label: "痛点(一行一条:文字|图标名)", type: "textarea", rows: 4 },
    { key: "times", label: "每条飞进轨道的秒(| 分隔,踩台词开口)", type: "text" },
    { key: "crossAt", label: "开始吸入核心的秒(等痛点出齐;吸完 0.7s 炸开)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "solveZh", label: "方案中文(空 = 不要方案)", type: "text" },
    { key: "solveEn", label: "方案 EN 小字", type: "text" },
    { key: "solveIcon", label: "方案图标(矢量名)", type: "text" },
    { key: "solveAt", label: "方案徽章长出的秒(卡点)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "vortexColor", label: "漩涡颜色(痛点/轨道/核心/炸开)", type: "select", options: ACCENT_OPTIONS },
    { key: "accent", label: "强调色(方案徽章)", type: "select", options: ACCENT_OPTIONS },
    ...GLASS_CONTROLS,
    ...OFFSET_CONTROLS,
  ],
  Component: PainVortex,
};
