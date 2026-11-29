/**
 * 卡片内容里的「数」。四套风格的数字卡共用,不要再直接 parseFloat(1,200 会读成 1,3 天和 30 小时会被当成同一把尺)。
 *
 * - parseCardNumber("1,200 元") → { value: 1200, unit: "元", percent: false, raw }。读不出是数返回 null,卡要按「没有数」画,不许当 0。
 * - splitLabelNumber("甲,1,200") → { label: "甲", raw: "1,200", num }。列表项拆「名字,数值」用它。
 * - commonValues([...]) / compareCardNumbers(a, b):单位相同或能可靠换算才给可比的数,否则给 null,不许拿来比大小。
 */
export interface CardNumber {
  /** 换算好倍数的值:3万 = 30000,-5% = -5 */
  value: number;
  /** 去掉数字和倍数后剩下的单位,百分比这里是空 */
  unit: string;
  percent: boolean;
  raw: string;
}

const CHENG: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const SCALE: Record<string, number> = { 百万: 1e6, 千万: 1e7, 百亿: 1e10, 千亿: 1e11, 万亿: 1e12, 千: 1e3, 万: 1e4, 亿: 1e8, k: 1e3, w: 1e4 };
// 千后面跟这些字是单位本身(千米、千克),不是倍数
const NUM = /^(约|大约|近|超过|超|≈|~)?\s*([+\-−]?)\s*[¥$€£]?\s*(\d{1,3}(?:,\d{3})+|\d+)?(\.\d+)?\s*(百万|千万|百亿|千亿|万亿|千(?![米克瓦卡])|万|亿|[kKwW](?![a-zA-Z]))?\s*(.*)$/;

export function parseCardNumber(input: unknown): CardNumber | null {
  const raw = String(input ?? "").trim();
  if (!raw) return null;
  const s = raw.normalize("NFKC"); // 全角数字、逗号、百分号一起变半角
  const cheng = /^([一二两三四五六七八九十])成(半)?$/.exec(s);
  if (cheng) return { value: CHENG[cheng[1]] * 10 + (cheng[2] ? 5 : 0), unit: "", percent: true, raw };
  const m = NUM.exec(s);
  if (!m || (!m[3] && !m[4])) return null;
  const rest = m[6].trim();
  // 3天2小时、5-10、一大段话都不算一个数
  if (/\d/.test(rest) || rest.length > 6 || /^[-~至到,]/.test(rest)) return null;
  const percent = /^%/.test(rest);
  const scale = m[5] ? SCALE[m[5].toLowerCase()] : 1;
  const abs = Number(`${(m[3] ?? "0").replace(/,/g, "")}${m[4] ?? ""}`) * scale;
  const value = Math.round(abs * 1e6) / 1e6 * (m[2] === "-" || m[2] === "−" ? -1 : 1);
  return { value, unit: percent ? "" : rest, percent, raw };
}

/**
 * 拆「名字,数值」。第一个逗号分开名字和数值;如果数值读不出来、往后挪一个逗号才读得出,
 * 就把前面的逗号算进名字(「张三,李四,30」)。合法千分位(逗号后正好三位)属于数字,所以「甲,1,200」是 1200。
 */
export function splitLabelNumber(item: string) {
  const s = String(item ?? "").trim();
  const seps = Array.from(s.matchAll(/[,，]/g)).map((m) => m.index as number);
  if (!seps.length) return { label: s, raw: "", num: null as CardNumber | null };
  for (const i of seps) {
    const num = parseCardNumber(s.slice(i + 1));
    if (num) return { label: s.slice(0, i).trim(), raw: s.slice(i + 1).trim(), num };
  }
  return { label: s.slice(0, seps[0]).trim(), raw: s.slice(seps[0] + 1).trim(), num: null };
}

/** 面板列表(各项用 | 分开)拆成一行行「名字,数值」,一条都不丢,要不要截由卡决定 */
export const listNumberRows = (s: unknown) =>
  String(s ?? "").split("|").map((x) => x.trim()).filter(Boolean).map(splitLabelNumber);

/** 能可靠换算的单位。月和天换算不准,所以月、年单独一组 */
const UNIT_GROUPS: Record<string, [string, number]> = {
  秒: ["time", 1], s: ["time", 1], 分钟: ["time", 60], min: ["time", 60], 小时: ["time", 3600], h: ["time", 3600],
  天: ["time", 86400], 日: ["time", 86400], 周: ["time", 604800], 星期: ["time", 604800],
  月: ["month", 1], 个月: ["month", 1], 季度: ["month", 3], 年: ["month", 12],
  元: ["money", 1], 块: ["money", 1], 块钱: ["money", 1],
};
const baseOf = (n: CardNumber): [string, number] => {
  if (n.percent) return ["%", n.value];
  const u = n.unit.toLowerCase();
  const g = UNIT_GROUPS[u];
  return g ? [g[0], n.value * g[1]] : [`=${u}`, n.value];
};

/** 一组数换成同一把尺:和第一个读得出的数不能比的给 null */
export function commonValues(nums: (CardNumber | null | undefined)[]): (number | null)[] {
  const first = nums.find(Boolean);
  if (!first) return nums.map(() => null);
  const group = baseOf(first)[0];
  return nums.map((n) => {
    if (!n) return null;
    const [g, v] = baseOf(n);
    return g === group ? v : null;
  });
}

/** 两个写法能不能比:都是数、单位一样或能换算才给结果(3 天 vs 30 小时 → 秒),否则 null */
export function compareCardNumbers(a: unknown, b: unknown): { a: number; b: number } | null {
  const [x, y] = commonValues([parseCardNumber(a), parseCardNumber(b)]);
  return x == null || y == null ? null : { a: x, b: y };
}

/** 数值后面该不该再接「单位」参数:自己带了单位或百分号的就不接 */
export const withUnit = (raw: string, n: CardNumber | null, unit: string) => (n && (n.unit || n.percent) ? raw : `${raw}${raw ? unit : ""}`);
