import { createContext, useContext } from "react";
import { motionStyle } from "./catalog";
export const MotionStyleContext = createContext<string | undefined>(undefined);
/** Canvas 等非 CSS 绘制使用同一套风格，切换时自然重绘。 */
export function useMotionStyle() { return motionStyle(useContext(MotionStyleContext)); }

/** 旧手绘风也必须传给 Canvas 绘制组件，但不进入新版结构动画分支。 */
export function usePaintStyle() {
  const id = useContext(MotionStyleContext);
  return motionStyle(id) ?? (id === "sketch" ? {
    value: "sketch" as const, label: "手绘白卡", note: "墨线纸色", ink: "#141414", paper: "#fffbef",
    accent: "#665785", secondary: "#17969c", radius: "12px", shadow: "3px 3px 0 #141414", ease: "cubic-bezier(.22,1,.36,1)",
  } : undefined);
}
