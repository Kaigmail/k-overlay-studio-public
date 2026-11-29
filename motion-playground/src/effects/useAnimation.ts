import { createContext, useContext, useEffect, useRef, useState } from "react";
import { CardElapsedMsContext, usePreviewNow } from "./previewClock";

export const FxSpeedContext = createContext(1);

/**
 * 进场开关。playToken 变化时先置为 false,下一帧置 true,
 * 从而重新触发 CSS 过渡(用于 mask 揭示 / 淡入 / 位移)。
 */
export function useEnter(playToken: number): boolean {
  const timelineMs = useContext(CardElapsedMsContext);
  const sampled = timelineMs !== null;
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (sampled) return;
    setEntered(false);
    // 两层 rAF 都要记下来取消。以前只取消外层:连着重放时(playToken 快速连变)
    // 上一轮的内层回调已经排上了队,cleanup 拦不住它,于是它在新一轮刚 setEntered(false)
    // 之后立刻又置回 true —— 那张卡的进场动画整个被吃掉,直接显示成已进场的样子。
    // 绝大多数卡走这个钩子,连按空格重放最容易撞上。
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setEntered(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      if (inner) cancelAnimationFrame(inner);
    };
  }, [playToken, sampled]);
  return timelineMs === null ? entered : timelineMs > 0;
}

/** 缓动:先快后慢,克制、无回弹(高级感的关键) */
export function easeOutExpo(t: number): number {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/* ---- 动画速度作用域(每张卡一个;rAF 钩子按倍速换算流逝时间) ---- */

/** 当前作用域的动画倍速,以 ref 形式返回(rAF 闭包里读最新值) */
function useSpeedRef() {
  const speed = useContext(FxSpeedContext);
  const ref = useRef(speed);
  ref.current = speed > 0 ? speed : 1;
  return ref;
}

function useFrameMs(speed: number): number | null {
  const timelineMs = useContext(CardElapsedMsContext);
  return timelineMs === null ? null : timelineMs * speed;
}

export function useCountUp(
  target: number,
  durationMs: number,
  playToken: number,
): number {
  const [value, setValue] = useState(0);
  const rafRef = useRef<number | undefined>(undefined);
  const speedRef = useSpeedRef();
  const readNow = usePreviewNow();
  const frameMs = useFrameMs(speedRef.current);
  const hasFrame = frameMs !== null;

  useEffect(() => {
    if (hasFrame) return;
    let start: number | null = null;
    const tick = () => {
      const now = readNow();
      if (start === null) start = now;
      const t = Math.min(1, ((now - start) * speedRef.current) / durationMs);
      setValue(target * easeOutExpo(t));
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    setValue(0);
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [target, durationMs, playToken, readNow, hasFrame]);

  if (frameMs !== null) return target * easeOutExpo(Math.min(1, frameMs / durationMs));
  return value;
}

/**
 * 连续计时:返回自上次播放起经过的毫秒数,每帧更新,到 runMs 停止。
 * 供打字机、逐字揭示等"按时间推进"的动效用。
 */
export function useElapsed(playToken: number, runMs = 14000): number {
  const [ms, setMs] = useState(0);
  const rafRef = useRef<number | undefined>(undefined);
  const speedRef = useSpeedRef();
  const readNow = usePreviewNow();
  const frameMs = useFrameMs(speedRef.current);
  const hasFrame = frameMs !== null;
  useEffect(() => {
    if (hasFrame) return;
    let start: number | null = null; // 起点/每帧都读 performance.now()(见 useCountUp 注释)
    const tick = () => {
      const now = readNow();
      if (start === null) start = now;
      const e = (now - start) * speedRef.current;
      setMs(e);
      if (e < runMs) rafRef.current = requestAnimationFrame(tick);
    };
    setMs(0);
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playToken, runMs, readNow, hasFrame]);
  if (frameMs !== null) return Math.min(runMs, frameMs);
  return ms;
}

/**
 * 缓动进度 0→1(不绑定具体数值,供多行数据同步滚动用)。
 * playToken 变化时从 0 重新走到 1。
 */
export function useProgress(durationMs: number, playToken: number): number {
  const [p, setP] = useState(0);
  const rafRef = useRef<number | undefined>(undefined);
  const speedRef = useSpeedRef();
  const readNow = usePreviewNow();
  const frameMs = useFrameMs(speedRef.current);
  const hasFrame = frameMs !== null;
  useEffect(() => {
    if (hasFrame) return;
    let start: number | null = null; // 起点/每帧都读 performance.now()(见 useCountUp 注释)
    const tick = () => {
      const now = readNow();
      if (start === null) start = now;
      const t = Math.min(1, ((now - start) * speedRef.current) / durationMs);
      setP(easeOutExpo(t));
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    setP(0);
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [durationMs, playToken, readNow, hasFrame]);
  if (frameMs !== null) return easeOutExpo(Math.min(1, frameMs / durationMs));
  return p;
}
