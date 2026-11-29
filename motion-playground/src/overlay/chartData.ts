/** Accept common editing notation while preserving the displayed source string. */
export function chartNumber(input: string): number | null {
  const match = input.trim().replaceAll(",", "").match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*(万|亿|[kKmM])?\s*(?:元|人|次|%|秒)?$/);
  if (!match) return null;
  const unit = match[2]?.toLowerCase();
  const scale = unit === "万" ? 10000 : unit === "亿" ? 100000000 : unit === "k" ? 1000 : unit === "m" ? 1000000 : 1;
  const result = Number(match[1]) * scale;
  return Number.isFinite(result) ? result : null;
}

export function relativeBars(a: number, b: number): [number, number] {
  const max = Math.max(Math.abs(a), Math.abs(b), 1);
  return [Math.abs(a) / max * 100, Math.abs(b) / max * 100];
}

export function dropPercent(before: number, after: number): number | null {
  if (!Number.isFinite(before) || !Number.isFinite(after) || before === 0) return null;
  return (before - after) / Math.abs(before) * 100;
}
