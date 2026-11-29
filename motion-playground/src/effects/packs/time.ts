import { useContext } from "react";
import { FxSpeedContext } from "../useAnimation";
import { useCardElapsed } from "../hud/useTimelineTime";
import type { PackParams } from "./params";

export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;
export const pop = (v: number) => { const x = clamp(v) - 1; return 1 + 2.70158 * x ** 3 + 1.70158 * x ** 2; };
export const packEase = (p: PackParams, v: number) => p.easing === "spring" ? pop(v) : p.easing === "snappy" ? 1-(1-clamp(v))**5 : ease(v);

/** One clock for preview, reverse seeks and frame export. Speed never moves the card's end time. */
export function usePackTime(p: PackParams, token: number) {
  const elapsed = useCardElapsed(p, token);
  const speed = useContext(FxSpeedContext);
  const duration = Math.max(.01, p.__end !== undefined ? p.__end - (p.__start ?? 0) : p.duration);
  const age = p.__t === undefined ? elapsed % (duration + .6) : elapsed;
  return { t: age * speed, age, duration, speed,
    out: ease((duration - age) / Math.min(.55, duration * .25)) };
}
