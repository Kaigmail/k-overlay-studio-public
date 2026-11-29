import type { ComponentType } from "react";
import type { Control, EffectProps } from "../types";

/**
 * 卡片「动法」选项(params.motion)的共用件。
 * 同一张卡的几种进场动法:参数、类名、时间节奏都不变,只换动画;
 * 第一项是原版,也是缺省值 —— 老编排没有 motion 字段,打开不变。
 */

/** 换动法时整卡重挂,进场动画从头播(不重挂的话 CSS 动画停在终点不重来) */
export function withMotion<P extends { motion?: string }>(
  Inner: ComponentType<EffectProps<P>>,
  fallback: string,
): ComponentType<EffectProps<P>> {
  function WithMotion(props: EffectProps<P>) {
    return <Inner key={props.params.motion ?? fallback} {...props} />;
  }
  WithMotion.displayName = `WithMotion(${Inner.displayName ?? Inner.name})`;
  return WithMotion;
}

/** 参数面板里的「动法」下拉 */
export function motionControl(options: { label: string; value: string }[]): Control {
  return { key: "motion", label: "动法", type: "select", options };
}
