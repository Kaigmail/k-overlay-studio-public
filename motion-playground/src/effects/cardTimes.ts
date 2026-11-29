/**
 * 列表类卡的逐条秒数:口播从来不是等距的,第几条念到就第几条出。四套共用。
 *
 * 参数统一叫 times,写「相对卡开始的秒」,用 | 分开,如 `1.4|2.4|3.7|7.7`:
 * - 不填:卡走自己的等距节奏(fallback)。
 * - 某一格留空(`1.4||3.7`)或写不成数:接着上一条按等距的间隔走。
 * - 只写了前几条:后面的同样按等距接上。
 * - 写乱了(后一条比前一条早):往后推到前一条之后,不让列表倒着出。
 *
 * check-cues 按同一写法读 times,对不上口播会报。
 */
export const TIMES_CONTROL = {
  key: "times",
  label: "逐条秒数(念到第几条的秒,相对卡开始,用 | 分开;空 = 等距)",
  type: "text" as const,
};

export const TIMES_DEFAULTS = { times: "" };

/** 填了逐条秒数吗。填了的卡不要再按卡长压缩时钟(fitClock),否则对不上口播 */
export const hasTimes = (raw: unknown) => String(raw ?? "").split("|").some((x) => Number.isFinite(parseFloat(x)));

export function itemTimes(raw: unknown, n: number, fallback: (i: number) => number): number[] {
  const parts = String(raw ?? "").split("|");
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const v = parseFloat(parts[i] ?? "");
    const prev = out[i - 1];
    if (Number.isFinite(v)) out.push(i && v <= prev ? prev + 0.05 : v);
    else out.push(i ? prev + (fallback(i) - fallback(i - 1)) : fallback(0));
  }
  return out;
}
