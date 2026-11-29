import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { THEME_OPTIONS } from "./accent";
import { motionControl, withMotion } from "./motion";

export interface LightSweepParams {
  theme: "dark" | "light";
  /** 动法:sweep 斜光扫过(原版) / double 双光扫 / scan 扫描线 / flash 闪白;缺省 = sweep */
  motion?: "sweep" | "double" | "scan" | "flash";
}

/** 光扫转场:一道斜光从左到右扫过整个画面,用于切镜点缀 */
function LightSweep({ params, playToken }: EffectProps<LightSweepParams>) {
  const entered = useEnter(playToken);
  const motion = params.motion ?? "sweep";
  return (
    <div
      className={`hud ls ls-m-${motion} ${entered ? "is-in" : ""}`}
      style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}
    >
      <div className="ls-band" />
    </div>
  );
}

export const lightSweepDef: EffectDef<LightSweepParams> = {
  id: "light-sweep",
  /** 不吃「卡片大小」:全屏光扫 */
  scalable: false,
  name: "LightSweep",
  description: "光扫转场 · 一道斜光扫过画面",
  tags: ["扫过点亮", "光效发光"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    motion: "sweep",
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    motionControl([
      { label: "斜光扫过(原版)", value: "sweep" },
      { label: "双光扫 · 宽柔光带着一道细亮线", value: "double" },
      { label: "扫描线 · 一道亮线从上往下扫,拖着余辉", value: "scan" },
      { label: "闪白 · 像相机闪光一下,适合硬切", value: "flash" },
    ]),
  ],
  Component: withMotion(LightSweep, "sweep"),
};
