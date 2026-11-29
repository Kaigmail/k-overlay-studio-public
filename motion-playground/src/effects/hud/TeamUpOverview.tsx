import type { EffectProps } from "../types";
import type { TeamUpParams } from "./TeamUp";
import { useCardElapsed } from "./useTimelineTime";
import { ACCENT_VAR, offsetVars } from "./accent";

const progress = (t: number, at: number, duration: number) => {
  const p = Math.max(0, Math.min(1, (t - at) / duration));
  return 1 - (1 - p) ** 3;
};

function Person({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
    <circle cy="-24" r="12" />
    <path d="M-22 26 V14 C-22 -9 22 -9 22 14 V26 Z" />
  </g>;
}

/** 两个概念加关系箭头；不含任务、编号、负责人，避免与后面的例子重复。 */
export function TeamUpOverview({ params, playToken }: EffectProps<TeamUpParams>) {
  const t = useCardElapsed(params, playToken);
  const raw = params.times.split("|").map(Number);
  const [soloAt, arrowAt, teamAt] = raw.length === 3 && raw.every(Number.isFinite) ? raw : [0, 1.48, 1.73];
  const solo = progress(t, soloAt, .25);
  const arrow = progress(t, arrowAt, .24);
  const team = progress(t, teamAt, .25);
  const out = params.overviewOutAt == null ? 1 : 1 - progress(t, params.overviewOutAt, .25);
  const count = Math.max(2, Math.min(8, Math.round(params.workers || 5)));
  return <div data-fx-role="group" className={`hud tmu hud-anchor hud-anchor--${params.position} is-in`}
    data-team-overview={team > 0 ? "team" : arrow > 0 ? "arrow" : "solo"}
    style={{ ["--hud-acc" as string]: ACCENT_VAR[params.accent], ...offsetVars(params), opacity: out }}>
    <svg className="tmu-svg" viewBox="0 0 660 260" width="594" height="234">
      <g opacity={solo} transform={`translate(0 ${12 * (1 - solo)})`} style={{ color: "var(--hud-ink)" }}>
        <Person x={125} y={108} scale={1.6} />
        <text x="125" y="216" textAnchor="middle" fill="currentColor" fontSize="38" fontWeight="800">{params.soloLabel}</text>
      </g>
      <g opacity={arrow} stroke="var(--hud-ink)" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M242 108 H334" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - arrow} />
        <path d="M319 94 L334 108 L319 122" opacity={progress(t, arrowAt + .12, .12)} />
      </g>
      <g style={{ color: "var(--hud-acc)" }}>
        {Array.from({ length: count }, (_, i) => {
          const p = progress(t, teamAt + i * .045, .23);
          const x = 461 + (i - (count - 1) / 2) * (count > 5 ? 27 : 38);
          const y = 106 + (i % 2) * 17;
          return <g key={i} data-overview-person={i + 1} opacity={p} transform={`translate(${(461 - x) * (1 - p)} ${12 * (1 - p)})`}>
            <Person x={x} y={y} scale={i % 2 ? 1.05 : .88} />
          </g>;
        })}
        <text x="461" y={216 + 12 * (1 - team)} textAnchor="middle" fill="currentColor" fontSize="38" fontWeight="800" opacity={team}>{params.teamLabel}</text>
      </g>
    </svg>
  </div>;
}
