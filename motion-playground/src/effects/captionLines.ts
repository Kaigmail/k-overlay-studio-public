/** 字幕 lines / charTimes 的写法:一行「起|止|文字」,*词* = 关键词,行首 ! = 金句。caption-stream 和各套字幕卡共用 */

export interface CsChar {
  ch: string;
  /** 所属关键词序号,-1 = 普通字 */
  kw: number;
  at: number;
}
export interface CsLine {
  s: number;
  e: number;
  gold: boolean;
  chars: CsChar[];
  /** 每个关键词第一个字的时刻 */
  kwAt: number[];
}

const isBang = (s: string) => s.startsWith("!") || s.startsWith("！");

/**
 * 逐字时间不可信时整理成能用的:单调不减、句尾前念完。个数对不上就按给的节奏重采样到 n 个,少于两个才平均。
 * 风格字幕卡用(opts.safeTimes);caption-stream 不走这里,行为不变。
 */
export function safeCharTimes(given: number[], n: number, s: number, e: number): number[] {
  const dur = Math.max(0.05, e - s);
  const even = () => Array.from({ length: n }, (_, i) => s + (dur * i) / Math.max(1, n));
  const ok = given.filter(Number.isFinite);
  if (n === 0 || ok.length < 2 || ok.length !== given.length) return even();
  const rs = ok.length === n ? ok : Array.from({ length: n }, (_, i) => {
    const u = (i / Math.max(1, n - 1)) * (ok.length - 1);
    const a = Math.floor(u), b = Math.min(ok.length - 1, a + 1);
    return ok[a] + (ok[b] - ok[a]) * (u - a);
  });
  const mono: number[] = [];
  rs.forEach((v, i) => mono.push(i ? Math.max(mono[i - 1], v) : v));
  const lo = Math.max(s, mono[0]), last = mono[n - 1];
  const hi = e - Math.min(0.12, dur * 0.1);
  if (lo >= hi) return even();
  if (mono[0] >= s && last <= hi) return mono;
  const span = Math.max(1e-6, last - mono[0]);
  const top = Math.min(hi, Math.max(lo, last));
  return mono.map((v) => lo + ((v - mono[0]) / span) * (top - lo));
}

export function parseLines(src: string | undefined, timesSrc: string | undefined, opts?: { safeTimes?: boolean }): CsLine[] {
  const timeRows = (timesSrc ?? "").split("\n");
  const out: CsLine[] = [];
  (src ?? "").split("\n").forEach((rawRow, rowIdx) => {
    let row = rawRow.trim();
    if (!row) return;
    let gold = false;
    if (isBang(row)) {
      gold = true;
      row = row.slice(1).trim();
    }
    const parts = row.split("|");
    if (parts.length < 3) return;
    const s = Number(parts[0]);
    const e = Number(parts[1]);
    let text = parts.slice(2).join("|").trim();
    if (!Number.isFinite(s) || !Number.isFinite(e) || !text) return;
    if (isBang(text)) {
      gold = true;
      text = text.slice(1).trim();
    }
    const chars: CsChar[] = [];
    let inKw = false;
    let kwN = -1;
    for (const ch of Array.from(text)) {
      if (ch === "*") {
        inKw = !inKw;
        if (inKw) kwN++;
        continue;
      }
      chars.push({ ch, kw: inKw ? kwN : -1, at: 0 });
    }
    const n = chars.length;
    const given = (timeRows[rowIdx] ?? "")
      .split(/[,，\s]+/)
      .filter(Boolean)
      .map(Number);
    const useGiven = given.length === n && given.every(Number.isFinite);
    const dur = Math.max(0.05, e - s);
    const safe = opts?.safeTimes ? safeCharTimes(given, n, s, e) : null;
    chars.forEach((c, i) => {
      c.at = safe ? safe[i] : useGiven ? given[i] : s + (dur * i) / Math.max(1, n);
    });
    const kwAt: number[] = [];
    chars.forEach((c) => {
      if (c.kw >= 0 && kwAt[c.kw] === undefined) kwAt[c.kw] = c.at;
    });
    out.push({ s, e: Math.max(e, s + 0.05), gold, chars, kwAt });
  });
  return out.sort((a, b) => a.s - b.s);
}
