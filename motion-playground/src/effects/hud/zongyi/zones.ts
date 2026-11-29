import table from "./zones.json";

/**
 * 节目组内容卡落定时占的地方。量出来的,不是手写的:改了卡的版式跑 node scripts/zy-zones.mjs 重新量。
 * 按「卡 → 画幅 → 版式 | 贴边 | 落位 | 字放哪」查。内容比默认长时框会偏小,让位按默认文案的大小算。
 */
export const ZONE_KEYS = ["layout", "side", "place", "textPlace"] as const;
export const zoneKey = (p: Record<string, unknown>) => ZONE_KEYS.map((k) => String(p[k] ?? "")).join("|");

type Entry = [x: number, y: number, w: number, h: number, edge?: "left" | "right" | "bottom"];
const zones = table as unknown as Record<string, Record<string, Record<string, Entry>>>;

export function zoneOf(id: string, p: Record<string, unknown>, ratio: "h" | "v" | "4:3") {
  const e = zones[id]?.[ratio === "v" ? "v" : "h"]?.[zoneKey(p)];
  if (!e) return undefined;
  // 4:3 没单独量,框按舞台宽度换算不准,不让
  if (ratio === "4:3") return undefined;
  return { x: e[0], y: e[1], w: e[2], h: e[3], edge: e[4] };
}
