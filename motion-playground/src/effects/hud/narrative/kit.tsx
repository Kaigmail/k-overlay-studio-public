import { useContext, type CSSProperties, type ReactNode } from "react";
import type { Control } from "../../types";
import { FxSpeedContext } from "../../useAnimation";
import { ACCENT_OPTIONS, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS } from "../accent";
import { useCardElapsed } from "../useTimelineTime";
import { secList } from "../kinetic";

export type NvPosition = "left" | "center" | "right";

export interface NvBaseParams {
  theme?: "dark" | "light";
  position?: NvPosition;
  accent?: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

export const NV_BASE_DEFAULTS = {
  theme: "dark" as const,
  position: "left" as NvPosition,
  accent: "orange",
  ...OFFSET_DEFAULTS,
};

const POSITION_LABEL: Record<NvPosition, string> = { left: "左列", center: "居中", right: "右侧" };

/** 通用控件:主题 / 落位 / 强调色 / 微调。卡自己的控件放在中间。 */
export function nvControls(own: Control[], positions: NvPosition[] = ["left", "center", "right"]): Control[] {
  return [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    { key: "position", label: "落位", type: "select", options: positions.map((p) => ({ label: POSITION_LABEL[p], value: p })) },
    ...own,
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ];
}

/**
 * 卡内时间:t = 进场秒数;sp = 动画速度倍数。
 * 卡点时刻(times)不随 sp 变,卡点之后的动作时长除以 sp —— 动作变快,踩台词的时刻不变。
 */
export function useNvTime(params: NvBaseParams, playToken: number) {
  const t = useCardElapsed(params, playToken);
  const sp = useContext(FxSpeedContext);
  /** 从 at 秒开始、持续 dur 秒(按速度缩放)的 0→1 进度 */
  const act = (at: number, dur: number) => clamp01(((t - at) * sp) / Math.max(0.001, dur));
  return { t, sp, act };
}

/** 卡点列表:"0.4|1.2|2" 或 "0.4/1.2/2";缺的位置用 fallback 补 */
export function cues(times: string | undefined, fallback: number[], speed = 1): number[] {
  const got = secList(times);
  return fallback.map((f, i) => {
    const at = Number.isFinite(got[i]) ? got[i] : f;
    // 用动画时钟比较时也要换算卡点；负数是「不收走」等开关。
    return at < 0 ? at : at * speed;
  });
}

export function rich(text: string): ReactNode {
  const parts = text.split(/(\*[^*]+\*)/g).filter(Boolean);
  return parts.map((p, i) =>
    p.startsWith("*") && p.endsWith("*") ? (
      <em key={i} className="nv-hi">
        {p.slice(1, -1)}
      </em>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}

/* ── 缓动 ── */
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v: number) => clamp(v, 0, 1);
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const outCubic = (p: number) => 1 - Math.pow(1 - clamp01(p), 3);
export const outBack = (p: number, s = 1.6) => {
  const q = clamp01(p) - 1;
  return 1 + (s + 1) * q * q * q + s * q * q;
};
/** 阻尼弹簧:dt 秒后 0→1,带过冲 */
export const springAt = (dt: number, w = 18, z = 7) => (dt <= 0 ? 0 : 1 - Math.exp(-dt * z) * Math.cos(dt * w));
export const px = (v: number) => `${v.toFixed(1)}px`;

/** 进场:上浮 + 淡入 + 轻微放大(所有叙事卡统一的入场手感) */
export function enterStyle(p: number): CSSProperties {
  const e = outCubic(p);
  return { opacity: e, transform: `translateY(${px(24 * (1 - e))}) scale(${(0.96 + 0.04 * e).toFixed(4)})` };
}

export function NvRoot({
  params,
  className,
  children,
  style,
}: {
  params: NvBaseParams;
  className: string;
  children: ReactNode;
  style?: CSSProperties;
}) {
  const position = params.position ?? "left";
  return (
    <div
      data-fx-role="group"
      data-nv-theme={params.theme === "light" ? "light" : "dark"}
      className={`hud nv ${className} hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[params.accent ?? "orange"] ?? ACCENT_VAR.orange, ...offsetVars(params), ...style }}
    >
      {children}
    </div>
  );
}

/** 可随单卡主题切换的图表底板。 */
export function NvPlate({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`nv-plate ${className}`} style={style}>
      {children}
    </div>
  );
}

/** 眉题:强调色小圆点 + mono 英文 + 中文小字 */
export function NvKicker({ en, zh, style }: { en?: string; zh?: string; style?: CSSProperties }) {
  if (!en && !zh) return null;
  return (
    <div className="nv-kicker" data-small-text="kicker" style={style}>
      <i className="nv-dot" />
      {en && <span className="nv-kicker-en">{en}</span>}
      {zh && <span className="nv-kicker-zh">{zh}</span>}
    </div>
  );
}
