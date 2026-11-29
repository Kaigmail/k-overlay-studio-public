import { createContext, useCallback, useContext, useLayoutEffect, useRef } from "react";

/** 单卡预览的累计播放时间。暂停时保留进度，重放时从零开始。 */
export interface PreviewClock {
  elapsedMs: number;
  startedAt: number | null;
}

export const PreviewClockContext = createContext<PreviewClock | null>(null);
/** 编辑台每张卡相对自身起点的时间；拖动播放头时也能直接取到目标帧。 */
export const CardElapsedMsContext = createContext<number | null>(null);

export function startPreview(): PreviewClock {
  return { elapsedMs: 0, startedAt: performance.now() };
}

export function previewTime(clock: PreviewClock, now = performance.now()): number {
  return clock.elapsedMs + (clock.startedAt === null ? 0 : now - clock.startedAt);
}

export function togglePreview(clock: PreviewClock, now: number): PreviewClock {
  return { elapsedMs: previewTime(clock, now), startedAt: clock.startedAt === null ? now : null };
}

const realTime = () => performance.now();

/** 给已有的逐帧回调读最新的时钟，暂停或续播都保留当前动画的起点。 */
export function usePreviewNow(fallback = realTime) {
  const clock = useContext(PreviewClockContext);
  const ref = useRef(clock);
  useLayoutEffect(() => { ref.current = clock; }, [clock]);
  return useCallback(() => ref.current ? previewTime(ref.current) : fallback(), [fallback]);
}
