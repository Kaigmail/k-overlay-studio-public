import type { EffectDef, EffectProps } from "../../types";
import {
  clamp01,
  cues,
  enterStyle,
  inCubic,
  lerp,
  NV_BASE_DEFAULTS,
  NvAvatar,
  NvKicker,
  NvPlate,
  NvRoot,
  nvControls,
  outBack,
  outCubic,
  px,
  useNvTime,
  wobbleAt,
  type NvBaseParams,
} from "./libraryKit";
import { DIcon } from "./dIcons";
import { hash } from "./libraryDataKit";

export interface SpectrumMarkerParams extends NvBaseParams {
  kickerEn: string;
  title: string;
  leftLabel: string;
  rightLabel: string;
  /** 主角名字 */
  hero: string;
  /** 主角 logo 图(空 = 名字首字) */
  heroLogo: string;
  /** 主角冲到端点后弹出的标签 */
  extremeLabel: string;
  /** 警示贴纸文字(空 = 不贴) */
  caveat: string;
  /** 样本点数量 */
  samples: number;
  /** 样本出现 | 主角冲刺 | 警示贴上 */
  times: string;
}

/* 场地几何(px) */
const FW = 424;
const BAR_Y = 150;
const HERO_Y = 98;
const PAD = 24;
const X = (v: number) => PAD + v * (FW - 2 * PAD);

function SpectrumMarker({ params, playToken }: EffectProps<SpectrumMarkerParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const [tDots, tDash, tCav] = cues(params.times, [0.3, 1.8, 3.6]);
  const N = Math.max(6, Math.min(40, Math.round(Number(params.samples) || 22)));

  const enter = act(0, 0.5);
  const barP = outCubic(act(0.1, 0.6));

  // 主角:蓄力往回 → 冲刺 → 撞端点回弹
  const PRE = 0.2 / sp;
  const DASH = 0.42 / sp;
  const pre = act(tDash, 0.2);
  const dash = act(tDash + PRE, 0.42);
  const tHit = tDash + PRE + DASH;
  const hit = t >= tHit;
  const dH = t - tHit;
  const x0 = X(0.5);
  const x1 = X(1);
  let hx = x0 - 22 * Math.sin((Math.PI / 2) * pre);
  if (dash > 0) hx = lerp(x0 - 22, x1, inCubic(dash));
  if (hit) hx = x1 - 16 * Math.abs(wobbleAt(dH, 20, 5));
  const stretch = dash > 0 && !hit ? 1 + 0.35 * Math.sin(Math.PI * dash) : 1;
  const squash = hit ? 0.22 * wobbleAt(dH, 34, 7) : 0.12 * Math.sin((Math.PI / 2) * pre) * (dash > 0 ? 0 : 1);
  const heroIn = outBack(act(tDots + 0.25, 0.45));
  const pulse = !hit ? 0.5 + 0.5 * Math.sin((t - tDots) * 6) : 0;
  const trail = dash > 0 ? (hit ? Math.max(0, 1 - dH * 2.2) : 1) : 0;

  // 端点闪光
  const flash = hit ? Math.exp(-dH * 3.5) : 0;
  const ring = hit && dH < 0.6 ? dH / 0.6 : -1;

  const tagP = act(tHit + 0.08, 0.4);
  const nameP = act(tHit + 0.25, 0.35);
  const cavP = params.caveat ? act(tCav, 0.35) : 0;

  return (
    <NvRoot params={params} className="nv-sm">
      <NvPlate className="nv-sm-plate" style={enterStyle(enter)}>
        <NvKicker en={params.kickerEn} />
        <div className="nv-sm-title">{params.title}</div>

        <div className="nv-sm-field" style={{ width: FW }}>
          {/* 光谱条 */}
          <div className="nv-sm-bar" style={{ top: BAR_Y, left: PAD, width: FW - 2 * PAD, clipPath: `inset(0 ${((1 - barP) * 100).toFixed(1)}% 0 0)` }}>
            <i className="nv-sm-endglow" style={{ opacity: 0.25 + 0.75 * flash }} />
          </div>
          {Array.from({ length: 11 }, (_, i) => (
            <i key={i} className={`nv-sm-tick ${i % 5 === 0 ? "is-major" : ""}`} style={{ left: px(X(i / 10)), top: BAR_Y + 18, opacity: barP }} />
          ))}
          <span className="nv-sm-end is-l" style={{ left: PAD, top: BAR_Y + 30, opacity: barP }}>
            {params.leftLabel}
          </span>
          <span className="nv-sm-end is-r" style={{ right: PAD, top: BAR_Y + 30, opacity: barP }}>
            {params.rightLabel}
          </span>

          {/* 样本点 */}
          {Array.from({ length: N }, (_, i) => {
            const v = 0.5 + ((hash(i + 1) + hash(i + 41) + hash(i + 83)) / 3 - 0.5) * 0.85;
            const y = HERO_Y + (hash(i + 7) - 0.5) * 84;
            const dx = X(v);
            const p = act(tDots + i * (0.9 / N), 0.35);
            if (p <= 0) return null;
            // 主角冲过时被带得晃一下
            const pass = dash > 0 ? tDash + PRE + DASH * Math.cbrt(clamp01((dx - (x0 - 22)) / (x1 - x0 + 22))) : Infinity;
            const near = Math.max(0, 1 - Math.abs(y - HERO_Y) / 50);
            const jolt = Number.isFinite(pass) ? wobbleAt(t - pass, 24, 6) * 9 * near * (y < HERO_Y ? -1 : 1) : 0;
            return (
              <i
                key={i}
                className="nv-sm-dot"
                style={{
                  left: px(dx),
                  top: px(y - 14 * (1 - outCubic(p)) + jolt),
                  transform: `translate(-50%,-50%) scale(${outBack(p, 2).toFixed(3)})`,
                  opacity: hit ? lerp(1, 0.5, clamp01(dH * 2)) : 1,
                }}
              />
            );
          })}

          {/* 拖尾 */}
          {trail > 0 && (
            <>
              <i className="nv-sm-trail" style={{ left: px(x0 - 22), width: px(Math.max(0, hx - x0 + 22)), top: HERO_Y - 10, opacity: trail }} />
              {[1, 2, 3].map((k) => {
                const g = clamp01(dash - k * 0.12);
                if (hit || g <= 0) return null;
                return <i key={k} className="nv-sm-ghost" style={{ left: px(lerp(x0 - 22, x1, inCubic(g))), top: HERO_Y, opacity: 0.4 - k * 0.1 }} />;
              })}
            </>
          )}

          {/* 端点闪光 */}
          {flash > 0.02 && (
            <>
              {ring >= 0 && (
                <i className="nv-sm-ring" style={{ left: px(x1), top: HERO_Y, opacity: 1 - ring, transform: `translate(-50%,-50%) scale(${(0.5 + 1.9 * outCubic(ring)).toFixed(3)})` }} />
              )}
              {Array.from({ length: 8 }, (_, k) => {
                const a = (k / 8) * Math.PI * 2 + 0.2;
                const r = 30 + 34 * outCubic(clamp01(dH / 0.4));
                return (
                  <i
                    key={k}
                    className="nv-sm-ray"
                    style={{ left: px(x1 + r * Math.cos(a)), top: px(HERO_Y + r * Math.sin(a)), opacity: clamp01(1 - dH / 0.45), transform: `translate(-50%,-50%) rotate(${((a * 180) / Math.PI).toFixed(1)}deg)` }}
                  />
                );
              })}
            </>
          )}

          {/* 主角 */}
          {heroIn > 0 && (
            <div
              className="nv-sm-hero"
              style={{
                left: px(hx),
                top: HERO_Y,
                transform: `translate(-50%,-50%) scale(${(heroIn * stretch * (1 - squash)).toFixed(3)},${(heroIn * (1 / Math.sqrt(stretch)) * (1 + squash)).toFixed(3)})`,
                boxShadow: `0 0 0 ${px(3 + 5 * pulse)} color-mix(in srgb, var(--hud-acc) ${Math.round(30 + 40 * pulse)}%, transparent), 0 0 ${px(14 + 30 * flash)} var(--hud-acc)`,
              }}
            >
              <NvAvatar src={params.heroLogo} name={params.hero} size={46} />
            </div>
          )}
          {nameP > 0 && (
            <span className="nv-sm-name" style={{ right: px(FW - x1 - 4), top: HERO_Y + 28, opacity: outCubic(nameP) }}>
              {params.hero}
            </span>
          )}

          {/* 最极端 */}
          {tagP > 0 && (
            <div className="nv-sm-tag" style={{ right: 0, top: HERO_Y - 82, opacity: clamp01(tagP * 3), transform: `translateY(${px(14 * (1 - outCubic(tagP)))}) scale(${outBack(tagP, 2).toFixed(3)})` }}>
              {params.extremeLabel}
              <i style={{ right: px(FW - x1 - 9) }} />
            </div>
          )}
        </div>

        {/* 警示贴纸 */}
        {cavP > 0 && (
          <div className="nv-sm-cav" style={{ opacity: clamp01(cavP * 4), transform: `rotate(${lerp(-18, -5, outCubic(cavP)).toFixed(2)}deg) scale(${lerp(1.6, 1, outBack(cavP, 1.4)).toFixed(3)})` }}>
            <b className="nv-sm-tape" />
            <DIcon name="warn" size={20} stroke={2.4} />
            {params.caveat}
          </div>
        )}
      </NvPlate>
    </NvRoot>
  );
}

export const spectrumMarkerDef: EffectDef<SpectrumMarkerParams> = {
  id: "spectrum-marker",
  vTier: "half",

  addedAt: "2026-10-22",
  name: "SpectrumMarker",
  description: "光谱标记 · 一群样本点聚在光谱中段,主角点蓄力后冲到最右端撞出闪光、弹出「最极端」标签,再贴一张警示小贴纸",
  tags: ["聚散飞行", "光效发光", "粒子流场"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    kickerEn: "SPECTRUM",
    title: "主角在哪一档",
    leftLabel: "少",
    rightLabel: "多",
    hero: "主角",
    heroLogo: "",
    extremeLabel: "冲到最端头",
    caveat: "可贴提醒",
    samples: 22,
    times: "0.3|1.8|3.6",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "title", label: "光谱标题", type: "text" },
    { key: "leftLabel", label: "左端字", type: "text" },
    { key: "rightLabel", label: "右端字", type: "text" },
    { key: "hero", label: "主角名字", type: "text" },
    { key: "heroLogo", label: "主角 logo 图(空 = 首字)", type: "text" },
    { key: "extremeLabel", label: "冲到端点后的标签", type: "text" },
    { key: "caveat", label: "警示贴纸(空 = 不贴)", type: "text" },
    { key: "samples", label: "样本点数量", type: "range", min: 6, max: 40, step: 1 },
    { key: "times", label: "卡点秒:样本出现 | 主角冲刺 | 警示贴上", type: "text" },
  ]),
  Component: SpectrumMarker,
};
