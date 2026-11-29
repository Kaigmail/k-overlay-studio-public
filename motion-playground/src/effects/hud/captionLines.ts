/**
 * 字幕 lines 的统一读法,caption-stream 和专业风字幕卡共用。
 * 一行一条「起始秒|结束秒|文本」;*词* = 关键词;行首 ! = 金句。charTimes 一行对应一条,是每个字被念到的秒。
 */
export interface CaptionChar {
  ch: string;
  /** 所属关键词序号,-1 = 普通字 */
  kw: number;
  at: number;
}
export interface CaptionLine {
  s: number;
  e: number;
  gold: boolean;
  chars: CaptionChar[];
  /** 每个关键词第一个字的时刻 */
  kwAt: number[];
}

const isBang = (s: string) => s.startsWith("!") || s.startsWith("！");

export function parseCaptionLines(src: string | undefined, timesSrc: string | undefined): CaptionLine[] {
  const timeRows = (timesSrc ?? "").split("\n");
  const out: CaptionLine[] = [];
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
    const chars: CaptionChar[] = [];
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
    chars.forEach((c, i) => {
      c.at = useGiven ? given[i] : s + (dur * i) / Math.max(1, n);
    });
    const kwAt: number[] = [];
    chars.forEach((c) => {
      if (c.kw >= 0 && kwAt[c.kw] === undefined) kwAt[c.kw] = c.at;
    });
    out.push({ s, e: Math.max(e, s + 0.05), gold, chars, kwAt });
  });
  return out.sort((a, b) => a.s - b.s);
}

/** 把字按关键词分组:普通字连成段,关键词单独一段(关键词 inline-block,不在中间折行) */
export function groupCaptionChars(chars: CaptionChar[]) {
  const groups: { kw: number; chars: (CaptionChar & { i: number })[] }[] = [];
  chars.forEach((c, i) => {
    const last = groups[groups.length - 1];
    if (last && last.kw === c.kw) last.chars.push({ ...c, i });
    else groups.push({ kw: c.kw, chars: [{ ...c, i }] });
  });
  return groups;
}
