import { usePlateSpeed } from "./useTimelineTime";

/**
 * 「动画速度」的共用换算(专业、财经两套在用;手账、综艺各自 kit 里是同一套逻辑,没改动):
 * 卡点秒数不动,只改卡点之后动作的快慢。每到一个卡点就从卡点重新起算、按倍速走;
 * 快放时走到下一个卡点前停住等它,慢放时到下一个卡点直接接上。退场前 SPEED_TAIL 秒按原速。
 */

/** 退场前这一段不跟倍速:卡长到点必须演完退场,慢放也不能被切在半路 */
export const SPEED_TAIL = 0.8;

/** 卡点秒数(相对卡开始):times 的每一格(| 或逗号隔开)、名字是 atN / xxxAt 的秒数参数,再加卡自己给的(字幕的逐字时刻、口播窗落位) */
function cueAnchors(params: object, extra: number[]) {
  const out = [0, ...extra];
  for (const [k, v] of Object.entries(params)) {
    if (k === "times") String(v ?? "").split(/[|,，\s]+/).forEach((x) => out.push(parseFloat(x)));
    else if (/^at\d+$|[a-z]At$/.test(k)) out.push(Number(v));
  }
  return [...new Set(out.filter((x) => Number.isFinite(x) && x >= 0))].sort((a, b) => a - b);
}

/** 每套风格建一个:时钟在卡渲染时记下这张卡的倍速和卡点,realTime 用它把卡里的时刻换回真实秒(写落点) */
export function createSpeedClock() {
  let st = { s: 1, anchors: [0], tail: Infinity };
  const seg = (x: number) => {
    let i = 0;
    while (i + 1 < st.anchors.length && st.anchors[i + 1] <= x) i++;
    return { a: st.anchors[i], next: st.anchors[i + 1] ?? Infinity };
  };
  const speedTime = (t: number) => {
    if (st.s === 1 || t >= st.tail) return t;
    const { a, next } = seg(t);
    return Math.min(a + (t - a) * st.s, next - 0.001);
  };
  /** speedTime 反过来:卡里算的时刻 → 真实秒,写落点用 */
  const realTime = (x: number) => {
    if (st.s === 1 || x >= st.tail) return x;
    const { a, next } = seg(x);
    return Math.min(a + (x - a) / st.s, next);
  };
  /**
   * rt:没换算的真实秒(已截到卡长);D:卡长(单卡预览为 Infinity);cues:卡自己的卡点。返回换算后的 t。
   * tailSec:卡尾多少秒按原速,默认 SPEED_TAIL;口播窗提前放回满屏的卡传长一些,让窗旁的东西和窗一起走
   */
  function useSpeedTime(params: object, rt: number, D: number, cues: number[] = [], tailSec = SPEED_TAIL) {
    const s = usePlateSpeed();
    const tail = Number.isFinite(D) ? Math.max(0, D - tailSec) : Infinity;
    // tail 也算一个卡点:快放的动作停在它前面等,过了它按原速走到退场
    const anchors = cueAnchors(params, cues).filter((x) => x < tail);
    st = { s, anchors: Number.isFinite(tail) ? [...anchors, tail] : anchors, tail };
    return speedTime(rt);
  }
  return { useSpeedTime, realTime };
}
