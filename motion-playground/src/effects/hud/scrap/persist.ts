import { eIn, eOut, listItems, prog } from "./kit";

/** 常驻层的内容:items 一行「章节名,开始秒」。秒相对卡片开始;卡从 0 拉到片尾就是视频绝对秒。全是时间的纯函数,跳到哪结果都一样 */
export interface Chapter { name: string; start: number }

export function parseChapters(items: unknown, D: number, max = 12): Chapter[] {
  const rows = listItems(String(items ?? ""), max).map((x) => {
    const m = /^(.*)[,，]\s*(\d+(?:\.\d+)?)\s*$/.exec(x);
    return m ? { name: m[1].trim(), start: Number(m[2]) as number | null } : { name: x, start: null as number | null };
  }).filter((r) => r.name);
  // 没写秒的按片长平分
  const span = Number.isFinite(D) && D > 0 ? D : rows.length * 8;
  return rows.map((r, i) => ({ name: r.name, start: r.start ?? (i * span) / Math.max(1, rows.length) })).sort((a, b) => a.start - b.start);
}

/** 这一刻是第几章,-1 = 第一章还没开始。current 从 1 数,填了就钉在那一章 */
export function chapterAt(list: Chapter[], t: number, current: unknown) {
  const c = Math.floor(Number(current) || 0);
  if (c >= 1 && list.length) return Math.min(c, list.length) - 1;
  let i = -1;
  list.forEach((x, j) => { if (t >= x.start) i = j; });
  return i;
}

/** 进出场:第一章开始时进来,卡尾 0.3 秒离开。o 是 0→1→0 */
export function persistEnv(list: Chapter[], t: number, D: number) {
  const s = list[0]?.start ?? 0;
  const i = eOut(prog(t, s, s + 0.36));
  const x = Number.isFinite(D) ? eIn(prog(t, D - 0.3, D)) : 0;
  return i * (1 - x);
}

/** 片子多长:有卡长用卡长,没有就按最后一章再走 20 秒 */
export const persistSpan = (list: Chapter[], D: number) => (Number.isFinite(D) && D > 0 ? D : (list[list.length - 1]?.start ?? 0) + 20);

export const PERSIST_FIELDS = [
  { key: "items", label: "章节(一行:章节名,开始秒。秒相对卡片开始,卡从 0 拉到片尾就是视频秒)", type: "text" as const, list: { max: 12, labels: ["章节名", "开始秒"] } },
  { key: "label", label: "小标题(可空)", type: "text" as const },
  { key: "current", label: "钉在第几章(0 = 跟时间走)", type: "range" as const, min: 0, max: 12, step: 1, unit: "" },
];
