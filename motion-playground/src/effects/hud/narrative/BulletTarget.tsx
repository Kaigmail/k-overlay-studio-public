import type { EffectDef, EffectProps } from "../../types";
import {
  clamp01,
  cues,
  enterStyle,
  inOutCubic,
  NV_BASE_DEFAULTS,
  NvKicker,
  NvPlate,
  NvRoot,
  nvControls,
  outBack,
  outCubic,
  px,
  rich,
  useNvTime,
  wobbleAt,
  type NvBaseParams,
} from "./libraryKit";
import { fmtNum, parseRows } from "./libraryDataKit";
import { secList } from "../libraryKinetic";

export interface BulletTargetParams extends NvBaseParams {
  kickerEn: string;
  kickerZh: string;
  title: string;
  /** 一行一项:名称:实际:目标(1–5 项) */
  rows: string;
  unit: string;
  /** 刻度上限 */
  max: number;
  /** 背景分档线(| 分隔,如 60|85 = 三档) */
  bands: string;
  /** 每行冲刺开始的秒(| 分隔,空 = 自动) */
  times: string;
  /** 结果标签:超出 / 差距 */
  overLabel: string;
  gapLabel: string;
}

const TRACK_W = 224; // 默认左列放下时卡右缘不过 x≈680(人脸线约 700)
const RUN = 1.1; // 冲刺用时

function BulletTarget({ params, playToken }: EffectProps<BulletTargetParams>) {
  const { t, sp, act } = useNvTime(params, playToken);
  const rows = parseRows(params.rows).slice(0, 5);
  const max = Math.max(1, Number(params.max) || 100);
  const given = secList(params.times);
  const at = rows.map((_, i) => (Number.isFinite(given[i]) ? given[i] : 0.6 + i * 0.8));
  const [firstAt] = cues(params.times, [0.6]);
  const bands = secList(params.bands)
    .filter((b) => b > 0 && b < max)
    .sort((a, b) => a - b);
  const edges = [0, ...bands, max];
  const xOf = (v: number) => (Math.max(0, Math.min(max, v)) / max) * TRACK_W;
  const unit = params.unit;
  const enter = act(0, 0.5);

  return (
    <NvRoot params={params} className="nv-bt">
      <NvPlate className="nv-bt-plate" style={enterStyle(enter)}>
        <NvKicker en={params.kickerEn} zh={params.kickerZh} />
        <div className="nv-bt-title">{rich(params.title)}</div>
        <div className="nv-bt-rows">
          {rows.map((r, i) => {
            const actual = r.nums[0] || 0;
            const target = r.nums[1] || 0;
            const hit = actual >= target;
            const rowIn = outCubic(act(Math.max(0, firstAt - 0.4) + i * 0.1, 0.45));
            const p = inOutCubic(act(at[i], RUN));
            const xA = xOf(actual) * p;
            const xT = xOf(target);
            // 冲过目标线的时刻(进度里的比例)
            const crossP = hit && actual > 0 ? target / actual : 2;
            const crossed = p >= crossP && hit;
            const done = p >= 1;
            const tDone = at[i] + RUN / sp;
            // 目标线:超了就被撞断,上下两截飞开
            const tCross = crossed ? t - (at[i] + (RUN * crossP) / sp) : 0;
            const brk = crossed ? outCubic(clamp01(tCross * sp * 2.2)) : 0;
            const shake = !hit && done ? wobbleAt((t - tDone) * sp, 30, 7) : 0;
            const resIn = outBack(act(at[i] + RUN + 0.05, 0.4), 2);
            const flash = crossed ? Math.exp(-tCross * sp * 5) : 0;
            const diff = Math.abs(actual - target);
            return (
              <div key={i} className="nv-bt-row" style={{ opacity: rowIn, transform: `translateY(${px(12 * (1 - rowIn))})` }}>
                <div className="nv-bt-name">{r.name}</div>
                <div className="nv-bt-track" style={{ width: px(TRACK_W) }}>
                  <div className="nv-bt-bands">
                  {edges.slice(0, -1).map((e, b) => (
                    <i
                      key={b}
                      className="nv-bt-band"
                      style={{ left: px(xOf(e)), width: px(xOf(edges[b + 1]) - xOf(e)), opacity: 0.05 + 0.06 * b }}
                    />
                  ))}
                  </div>
                  <div
                    className={`nv-bt-bar ${done ? (hit ? "is-hit" : "is-miss") : ""}`}
                    style={{ width: px(xA), transform: `translateX(${px(shake * 3)})`, boxShadow: flash > 0 ? `0 0 ${px(24 * flash)} var(--hud-acc)` : undefined }}
                  />
                  {/* 目标线 */}
                  <i
                    className="nv-bt-target is-top"
                    style={{ left: px(xT), transform: `translate(${px(-1.5 + 10 * brk)}, ${px(-22 * brk)}) rotate(${(38 * brk).toFixed(1)}deg)`, opacity: 1 - 0.7 * brk }}
                  />
                  <i
                    className="nv-bt-target is-bot"
                    style={{ left: px(xT), transform: `translate(${px(-1.5 + 8 * brk)}, ${px(20 * brk)}) rotate(${(-30 * brk).toFixed(1)}deg)`, opacity: 1 - 0.7 * brk }}
                  />
                  {/* 没到:差距括号 */}
                  {!hit && done && (
                    <svg className="nv-bt-gap" style={{ left: px(xOf(actual)), width: px(Math.max(1, xT - xOf(actual))) }} aria-hidden>
                      <line x1={0} x2="100%" y1={8} y2={8} style={{ strokeDashoffset: 0, opacity: outCubic(act(at[i] + RUN, 0.3)) }} />
                    </svg>
                  )}
                </div>
                <div className="nv-bt-num nv-mono">
                  {fmtNum(actual * p, String(r.raw[0]).includes(".") ? 1 : 0)}
                  <small>{unit}</small>
                </div>
                <div
                  className={`nv-bt-res ${hit ? "is-hit" : "is-miss"}`}
                  style={{ opacity: clamp01(resIn), transform: `scale(${Math.max(0, resIn).toFixed(3)})` }}
                >
                  {hit ? "✓" : "✕"} <span data-small-text={hit ? "overLabel" : "gapLabel"}>{hit ? params.overLabel : params.gapLabel}</span> {fmtNum(diff, diff % 1 ? 1 : 0)}
                  {unit}
                </div>
              </div>
            );
          })}
        </div>
      </NvPlate>
    </NvRoot>
  );
}

export const bulletTargetDef: EffectDef<BulletTargetParams> = {
  id: "bullet-target",
  vTier: "half",

  addedAt: "2026-10-23",
  name: "BulletTarget",
  description: "目标达成条 · 每行实际值冲向目标线:超过的把目标线撞断、发光,弹出「超出 x」;没到的停在半路抖一下,虚线标出还差多少",
  tags: ["生长描画", "对撞并置", "滚动计数"],
  selfPosition: true,
  defaults: {
    ...NV_BASE_DEFAULTS,
    kickerEn: "TARGET",
    kickerZh: "目标达成",
    title: "目标达成条:超了*撞线*,没到标差",
    rows: "超过的:92:80|没到的:64:75|压线的:81:80",
    unit: "%",
    max: 100,
    bands: "60|85",
    times: "0.7|1.5|2.3",
    overLabel: "超出",
    gapLabel: "还差",
  },
  controls: nvControls([
    { key: "kickerEn", label: "眉题英文", type: "text" },
    { key: "kickerZh", label: "眉题中文", type: "text" },
    { key: "title", label: "标题(*词* 强调)", type: "text" },
    { key: "rows", label: "条目(一行一项:名称:实际:目标,最多 5 项)", type: "textarea", rows: 5 },
    { key: "unit", label: "单位", type: "text" },
    { key: "max", label: "刻度上限", type: "range", min: 1, max: 10000, step: 1 },
    { key: "bands", label: "背景分档线(| 分隔,空 = 不分档)", type: "text" },
    { key: "times", label: "每行冲刺的秒(| 分隔)", type: "text" },
    { key: "overLabel", label: "达标标签", type: "text" },
    { key: "gapLabel", label: "未达标标签", type: "text" },
  ]),
  Component: BulletTarget,
};
