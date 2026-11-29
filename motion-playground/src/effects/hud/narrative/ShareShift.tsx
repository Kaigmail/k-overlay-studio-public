import type { EffectDef, EffectProps } from "../../types";
import {
  clamp01,
  cues,
  inOutCubic,
  lerp,
  NV_BASE_DEFAULTS,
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

export interface ShareShiftParams extends NvBaseParams {
  title: string;
  /** 驱动旋钮的名字 */
  driver: string;
  aLabel: string;
  bLabel: string;
  /** 起始 B 段占比 % */
  from: number;
  /** 终止 B 段占比 % */
  to: number;
  /** 拧到底时 B 段旁弹出的小标签(空 = 不要) */
  endTag: string;
  /** 刻度尺(| 分隔,空 = 不要) */
  tickLabels: string;
  /** 眉题,「英文 · 中文」 */
  kicker: string;
  /** 开始拧 | 拧到底 */
  times: string;
}

const BAR_W = 410;
const KNOB = 120;
const ARC0 = -135;
const ARC1 = 135;

function ShareShift({ params, playToken }: EffectProps<ShareShiftParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const [t0, t1raw] = cues(params.times, [0.8, 3.4]);
  const t1 = Math.max(t0 + 0.2, t1raw);
  const [kEn, kZh] = (params.kicker ?? "").split(/\s*·\s*/);

  // 旋钮:先往回抖一下(预备),再拧到底,到底时轻微过冲
  const p = clamp01((t - t0) / (t1 - t0));
  let k = inOutCubic(p);
  if (t < t0) k = -0.04 * clamp01((t - (t0 - 0.25)) / 0.25);
  if (t >= t1) k = 1 + 0.035 * wobbleAt((t - t1) * sp, 16, 6);
  const kk = clamp01(k);
  const turning = t > t0 && t < t1;

  const from = clamp01((Number(params.from) || 0) / 100) * 100;
  const to = clamp01((Number(params.to) || 0) / 100) * 100;
  const b = lerp(from, to, kk);
  const a = 100 - b;

  const barIn = outCubic(act(0.15, 0.6));
  const head = outCubic(act(0, 0.4));
  const done = t >= t1;
  const endP = act(t1 + 0.05, 0.45);
  const glow = done ? 0.6 + 0.4 * Math.sin((t - t1) * 4.5) : 0;
  const knobAng = lerp(ARC0, ARC1, k);
  const tickLabels = (params.tickLabels ?? "").split("|").map((s) => s.trim()).filter(Boolean);

  const R = 50;
  const arcPt = (deg: number, r = R) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: KNOB / 2 + r * Math.cos(rad), y: KNOB / 2 + r * Math.sin(rad) };
  };
  const arc = (d0: number, d1: number) => {
    const s = arcPt(d0);
    const e = arcPt(d1);
    return `M${s.x.toFixed(1)} ${s.y.toFixed(1)} A${R} ${R} 0 ${d1 - d0 > 180 ? 1 : 0} 1 ${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
  };

  return (
    <NvRoot params={params} className="nv-ss">
      <NvPlate className="nv-ss-plate" style={{ opacity: head, transform: `translateY(${px(20 * (1 - head))})` }}>
        <NvKicker en={kEn} zh={kZh} />
        {params.title && <div className="nv-ss-title">{params.title}</div>}

        {/* 驱动:旋钮 + 档位条 */}
        <div className="nv-ss-drive">
          <svg width={KNOB} height={KNOB} className="nv-ss-knob">
            <path d={arc(ARC0, ARC1)} className="nv-ss-track" />
            {kk > 0.005 && <path d={arc(ARC0, lerp(ARC0, ARC1, kk))} className="nv-ss-fill" />}
            {Array.from({ length: 11 }, (_, i) => {
              const d = lerp(ARC0, ARC1, i / 10);
              const p1 = arcPt(d, 58);
              const p2 = arcPt(d, i % 5 === 0 ? 64 : 61);
              return <line key={i} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} className={`nv-ss-tick ${i / 10 <= kk + 0.001 ? "is-on" : ""}`} />;
            })}
            <g transform={`rotate(${knobAng.toFixed(2)} ${KNOB / 2} ${KNOB / 2})`}>
              <circle cx={KNOB / 2} cy={KNOB / 2} r={36} className="nv-ss-cap" />
              {Array.from({ length: 18 }, (_, i) => {
                const rad = (i / 18) * Math.PI * 2;
                return (
                  <line
                    key={i}
                    x1={KNOB / 2 + 32 * Math.cos(rad)}
                    y1={KNOB / 2 + 32 * Math.sin(rad)}
                    x2={KNOB / 2 + 36 * Math.cos(rad)}
                    y2={KNOB / 2 + 36 * Math.sin(rad)}
                    className="nv-ss-grip"
                  />
                );
              })}
              <line x1={KNOB / 2} y1={KNOB / 2 - 12} x2={KNOB / 2} y2={KNOB / 2 - 30} className="nv-ss-pointer" />
            </g>
          </svg>
          <div className="nv-ss-dinfo">
            <b className="nv-ss-dname">{params.driver}</b>
            <div className="nv-ss-level">
              <i style={{ width: `${(kk * 100).toFixed(1)}%` }} />
              {turning && <em style={{ left: `${((t * 1.6) % 1.4 * 100 - 20).toFixed(1)}%` }} />}
            </div>
            <div className="nv-ss-lohi nv-mono">
              <span>LOW</span>
              <span className={kk > 0.98 ? "is-hi" : ""}>HIGH</span>
            </div>
          </div>
        </div>

        {/* 占比条 */}
        <div className="nv-ss-labels" style={{ opacity: barIn }}>
          <div className="nv-ss-lab">
            <span>{params.aLabel}</span>
            <b className="nv-mono">{100 - Math.round(b)}%</b>
          </div>
          <div className={`nv-ss-lab is-b ${done ? "is-done" : ""}`}>
            <span>{params.bLabel}</span>
            <b className="nv-mono" style={{ transform: `scale(${(1 + 0.15 * (outBack(endP, 3) - endP)).toFixed(3)})` }}>
              {Math.round(b)}%
            </b>
          </div>
        </div>
        <div className="nv-ss-bar" style={{ width: px(BAR_W), clipPath: `inset(0 ${((1 - barIn) * 100).toFixed(1)}% 0 0 round 14px)` }}>
          <i className="nv-ss-a" style={{ width: `${a.toFixed(2)}%` }} />
          <i
            className="nv-ss-b"
            style={{
              left: `${a.toFixed(2)}%`,
              boxShadow: done ? `0 0 ${(18 + 18 * glow).toFixed(0)}px color-mix(in srgb, var(--hud-acc) ${Math.round(50 + 30 * glow)}%, transparent)` : undefined,
            }}
          />
          {turning && <i className="nv-ss-sheen" style={{ left: `${(a + ((t * 1.3) % 1) * (100 - a) - 10).toFixed(1)}%` }} />}
          <i className="nv-ss-handle" style={{ left: `${a.toFixed(2)}%` }} />
        </div>
        {tickLabels.length > 1 && (
          <div className="nv-ss-scale nv-mono" style={{ width: px(BAR_W), opacity: barIn }}>
            {tickLabels.map((s, i) => (
              <span key={i}>{s}</span>
            ))}
          </div>
        )}
        {params.endTag && (
          <div className="nv-ss-endrow">
            <div
              className="nv-ss-end"
              style={{ opacity: clamp01(endP * 2), transform: `translateY(${px(14 * (1 - outBack(endP, 2)))}) scale(${lerp(0.7, 1, outBack(endP, 2.4)).toFixed(3)})` }}
            >
              <svg viewBox="0 0 24 24" width="24" height="24">
                <path d="M12 19V5M6 11l6-6 6 6" />
              </svg>
              {params.endTag}
            </div>
          </div>
        )}
      </NvPlate>
    </NvRoot>
  );
}

export const shareShiftDef: EffectDef<ShareShiftParams> = {
  id: "share-shift",
  vTier: "half",

  addedAt: "2026-10-22",
  name: "ShareShift",
  description: "占比迁移 · 一根堆叠条分 A/B 两段,旁边的驱动旋钮从低拧到高,A 段缩短、B 段伸长、百分比同步滚动,到底时 B 段发光弹出小标签",
  tags: ["滚动计数", "对撞并置", "光效发光"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    title: "占比变化:越拧 B 段越长",
    driver: "拧这里",
    aLabel: "缩短的一段",
    bLabel: "变长的一段",
    from: 20,
    to: 75,
    endTag: "拧到底弹标签",
    tickLabels: "0h|6h|12h|18h|24h",
    kicker: "SHIFT · 占比变化",
    times: "0.8|3.4",
  },
  controls: nvControls([
    { key: "title", label: "标题", type: "text" },
    { key: "driver", label: "驱动名(旋钮)", type: "text" },
    { key: "aLabel", label: "A 段名(会缩短)", type: "text" },
    { key: "bLabel", label: "B 段名(会伸长)", type: "text" },
    { key: "from", label: "起始 B 占比", type: "range", min: 0, max: 100, step: 1, unit: "%" },
    { key: "to", label: "终止 B 占比", type: "range", min: 0, max: 100, step: 1, unit: "%" },
    { key: "endTag", label: "到底时弹出的标签(空 = 不要)", type: "text" },
    { key: "tickLabels", label: "条下刻度(| 分隔,空 = 不要)", type: "text" },
    { key: "kicker", label: "眉题(英文 · 中文)", type: "text" },
    { key: "times", label: "卡点秒:开始拧|拧到底", type: "text" },
  ]),
  Component: ShareShift,
};
