/** "名称:数值:数值" 一行一条(| 或换行分隔)→ [{ name, nums }] */
export function parseRows(v: string | undefined): { name: string; nums: number[]; raw: string[] }[] {
  return (v ?? "")
    .split(/\||\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, ...rest] = line.split(/[:：]/).map((s) => s.trim());
      return { name, raw: rest, nums: rest.map((s) => Number(s.replace(/−/g, "-").replace(/[,，+%]/g, ""))) };
    });
}

export function fmtNum(v: number, decimals = 0, comma = true) {
  const s = Math.abs(v).toFixed(decimals);
  const [i, d] = s.split(".");
  const ii = comma ? i.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : i;
  return (v < 0 ? "-" : "") + ii + (d ? "." + d : "");
}
