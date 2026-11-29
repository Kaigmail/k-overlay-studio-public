import type { EffectDef, EffectProps } from "../../types";
import { eBack, f2, polyCss, prog, type Kit, type ScrapHand } from "./kit";
import { hasKw, SUB_CONTROLS, SUB_DEFAULTS, SUB_FN, SubShell, useSub, type SubUnit } from "./subs";

export interface ScrapSubCutParams extends Record<string, unknown> {
  hand: ScrapHand;
  lines: string;
  charTimes: string;
  titleSize: number;
  y: number;
  __start?: number;
  __end?: number;
}

const KW_K = 1.24; // 剪报块比普通字宽

const FONTS = ['"Songti SC","STSong",serif', '"思源黑体","PingFang SC",sans-serif', 'Georgia,"Songti SC",serif', 'Menlo,"思源黑体",monospace', '"Kaiti SC","STKaiti",serif'];

/** 一块剪报:每块纸色、字体、歪法都不同,随机码决定。念到才拍上去,没念到之前是一个普通的淡字占位 */
function Cut({ u, t, fs, kit, n }: { u: SubUnit; t: number; fs: number; kit: Kit; n: number }) {
  const papers = [kit.sheet, kit.accent, kit.accent2, kit.ink, kit.cover, kit.accent4];
  // 句末标点跟着这块换行,但不进剪报
  let cutEnd = u.chars.length;
  while (cutEnd > 1 && /[,。！？、：；,.!?:;）)」”’]/.test(u.chars[cutEnd - 1].ch)) cutEnd--;
  const body = u.chars.slice(0, cutEnd), tail = u.chars.slice(cutEnd);
  const pieces = u.word ? [body] : body.map((c) => [c]);
  return (
    <span className="skb-sc-kw">
      {pieces.map((cs, i) => {
        const id = cs[0].i + n * 7;
        const bg = papers[Math.floor(kit.rnd(id * 1.7 + 2) * papers.length)];
        const k = eBack(prog(t, cs[0].at, cs[0].at + 0.16));
        const on = t >= cs[0].at;
        const text = cs.map((c) => c.ch).join("");
        const w = (text.length > 1 ? text.length * 0.66 : 1) * fs + fs * 0.24, h = fs * 1.24;
        return (
          <span key={i} className="skb-sc-piece" style={{ width: w, height: h, fontSize: fs, fontFamily: FONTS[Math.floor(kit.rnd(id * 2.3 + 5) * FONTS.length)], color: on ? kit.on(bg) : undefined, transform: on ? `rotate(${f2(kit.rot((kit.rnd(id * 3.1) - 0.5) * 11, id, 3))}deg) translateY(${f2((kit.rnd(id * 4.7) - 0.5) * 6)}px) scale(${f2(1.14 - 0.14 * k)})` : undefined }} data-on={on || undefined}>
            {on && <i className="skb-sc-paper" style={{ background: bg, clipPath: polyCss(kit.tornRect(w, h, id, 1.6, 9)) }} />}
            <b style={{ position: "relative", fontWeight: 800, whiteSpace: "pre" }}>{text}</b>
          </span>
        );
      })}
      {tail.map((c) => <span key={c.i} className="skb-sc-plain" style={{ opacity: t >= c.at ? 1 : 0.8 }}>{c.ch}</span>)}
    </span>
  );
}

/**
 * 没标关键词时剪哪些字:重点句整句;英文词和数字都算,单个数字算(3 倍),单个大写字母算(A 轮),单个小写字母不算;
 * 纯中文的句子剪句尾最后两个字,这张卡才不会退成白字。纯函数,测试直接调。
 */
export function autoCut(chars: { ch: string }[], gold: boolean): Set<number> {
  const out = new Set<number>();
  if (gold) { chars.forEach((_, i) => out.add(i)); return out; }
  let i = 0;
  while (i < chars.length) {
    if (!/[A-Za-z0-9]/.test(chars[i].ch)) { i++; continue; }
    let j = i;
    while (j + 1 < chars.length && /[A-Za-z0-9.'’+\-_/%]/.test(chars[j + 1].ch)) j++;
    const word = chars.slice(i, j + 1).map((c) => c.ch).join("");
    if (word.length > 1 || /[0-9A-Z]/.test(word)) for (let k = i; k <= j; k++) out.add(k);
    i = j + 1;
  }
  if (!out.size) {
    const han = chars.map((c, n) => (/[\u4e00-\u9fff]/.test(c.ch) ? n : -1)).filter((n) => n >= 0);
    han.slice(-2).forEach((n) => out.add(n));
  }
  return out;
}

/** 剪报字幕:一句里的普通字老老实实,关键词念到时一个字一块剪报拍上去,像勒索信 */
function ScrapSubCut({ params, playToken }: EffectProps<ScrapSubCutParams>) {
  const { kit, t, now, place, fade, onPaper } = useSub(params, playToken, KW_K);
  if (!now) return null;
  const { lay, out, idx } = now;
  const auto = !hasKw(lay.line);
  const picked = auto ? autoCut(lay.line.chars, lay.gold) : null;
  return (
    <SubShell params={params} kit={kit} place={place} fade={fade} className="skb-sc">
      <div data-paper={onPaper || undefined} style={{ opacity: f2(out), ["--skb-halo" as string]: onPaper ? "transparent" : kit.sheetInk, color: onPaper ? kit.sheetInk : kit.sheet }}>
        {lay.rows.map((row, r) => (
          <div key={r} className="skb-sc-row" style={{ fontSize: lay.fs }}>
            {row.map((u, j) => {
              const cut = u.kw >= 0 || (!!picked && u.chars.some((c) => picked.has(c.i)));
              if (cut) return <Cut key={j} u={u} t={t} fs={lay.fs} kit={kit} n={idx} />;
              return <span key={j} className="skb-sc-plain">{u.chars.map((c) => <span key={c.i} style={{ opacity: t >= c.at ? 1 : 0.8 }}>{c.ch}</span>)}</span>;
            })}
          </div>
        ))}
      </div>
    </SubShell>
  );
}

export const scrapSubCutDef: EffectDef<ScrapSubCutParams> = {
  ...SUB_FN,
  vTier: "still",

  id: "scrap-subcut",
  hideControls: ["kTexture"],
  addedAt: "2026-11-01",
  name: "ScrapSubCut",
  description: "剪报字幕 · 普通字老老实实,关键词念到时一字一块剪报拍上去,每块纸色字体歪法都不同",
  tags: ["堆叠累积"],
  defaults: { ...SUB_DEFAULTS, lines: "0.2|2.4|这是一条*示例字幕*,关键词换剪报\n2.5|4.6|英文词 AI 和数字 3.5 不用标也会剪\n!4.9|7.0|*重点句*的关键词更大" },
  controls: SUB_CONTROLS,
  Component: ScrapSubCut,
};
