/**
 * 卡点的公共算法(四套共用):卡的「落点」是落定、写完、亮出的那一刻,要对准词的是它,不是卡开始的那一刻。
 *
 * 落点不另写表:卡渲染时自己写在根节点上(data-land 整卡,data-land-items 逐条,手账走 ScrapStage 的
 * lands、itemLands),这里把卡渲染一次读出来,卡的节奏怎么改,这里都跟着变。没写的卡(老 HUD)返回 null。
 *
 * 落点随 params 变(字数、条数、卡长都可能影响),所以 start 和 times 是反复量出来的,不是减一个常数。
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StageRatioContext, type StageRatio } from "../src/stage";
import { EFFECTS } from "../src/effects/registry";

export type Landing = { land: number[]; items: number[] };
export type Measure = (kind: string, params: Record<string, unknown>, dur: number, ratio?: StageRatio) => Landing | null;
export type WordChar = { c: string; t: number; est?: boolean };

const nums = (s: string | undefined) => (s ?? "").split(",").map(parseFloat).filter(Number.isFinite);

/** 从渲染结果读落点。只读最外层那张卡的(第一个 data-land) */
export function parseLandAttrs(html: string): Landing | null {
  const land = html.match(/data-land="([^"]*)"/)?.[1];
  const items = html.match(/data-land-items="([^"]*)"/)?.[1];
  if (land === undefined && items === undefined) return null;
  return { land: nums(land), items: nums(items) };
}

const defOf = (kind: string) => EFFECTS.find((d) => d.id === kind);

/** 这张卡这样填、这么长时,落点在相对卡开始的第几秒。卡不认识或没写落点返回 null */
export const landingOf: Measure = (kind, params, dur, ratio = "h") => {
  const def = defOf(kind);
  if (!def) return null;
  const full = { ...(def.defaults as object), ...params, __start: 0, __end: dur, __t: 0 };
  try {
    return parseLandAttrs(renderToStaticMarkup(createElement(StageRatioContext.Provider, { value: ratio }, createElement(def.Component, { params: full, playToken: 0 }))));
  } catch {
    return null;
  }
};

const norm = (s: string) => Array.from(s.toLowerCase()).filter((c) => /[\p{L}\p{N}]/u.test(c)).join("");

/** 找这个词在 near 附近第几秒开口(取第一个字);同一个词念了几次,取离 near 最近、不早于 notBefore 的。找不到返回 null */
export function wordTime(chars: WordChar[], word: string, near: number, notBefore = -Infinity): number | null {
  const w = norm(word);
  if (!w) return null;
  const all = chars.map((x) => x.c.toLowerCase()).join("");
  let best: { time: number; estimated: boolean } | null = null;
  for (let i = all.indexOf(w); i >= 0; i = all.indexOf(w, i + 1)) {
    const start = Array.from(all.slice(0, i)).length;
    const time = chars[start].t;
    if (time < notBefore || (best && Math.abs(time - near) >= Math.abs(best.time - near))) continue;
    best = { time, estimated: chars.slice(start, start + Array.from(w).length).some((c) => c.est) };
  }
  return best && !best.estimated ? best.time : null;
}

export const cueList = (raw: unknown) => String(raw ?? "").split("|").map((x) => x.trim());

export type DraftCard = { id: string; kind: string; start: number; end: number; params?: Record<string, unknown>; cue?: string; itemCues?: string; cueLand?: number; atCues?: AtCue[] };
/** 卡早就在画面上,念到这个词才发生动作:调 param(如 at、peelAt、resultAt),让第 land 个落点对准 word,start 不动 */
export type AtCue = { param: string; word: string; land?: number };

/** 一张卡进场的提前量下限:念到第一条时纸要已经在了,否则像是临时蹦出来的 */
export const ITEM_LEAD = 0.7;

/**
 * 把一张卡对准词。输入写大致的 start、end,再加:
 * - cue:整卡落点对准的词(默认第一个落点,cueLand 换第几个);
 * - itemCues:逐条落点对准的词,| 分开,格数和卡的逐条落点一样,留空的格不定。写了就不看 cue。
 * - atCues:start 不动,调一个时刻参数让某个落点对准词,见 AtCue。可以和上面两个同时写。
 * 输出新的 start 和 params.times,end 不动。词找不到写进 problems,这张卡不动。
 */
export function snapCard(card: DraftCard, chars: WordChar[], measure: Measure = landingOf): { card: DraftCard; problems: string[] } {
  const problems: string[] = [];
  const params = { ...(card.params ?? {}) };
  const dur = () => Math.max(0.5, card.end - start);
  let start = card.start;

  if (card.itemCues) {
    const words = cueList(card.itemCues);
    const targets: (number | null)[] = [];
    let prev = -Infinity;
    for (const w of words) {
      if (!w) { targets.push(null); continue; }
      const at = wordTime(chars, w, card.start + 1, prev);
      if (at === null) problems.push(`${card.id}:「${w}」没有可靠词时间，按句级对齐`);
      targets.push(at);
      if (at !== null) prev = at;
    }
    if (problems.length) return { card, problems };
    const first = targets.find((x) => x !== null) as number | undefined;
    if (first === undefined) return { card, problems: [`${card.id}:itemCues 全空`] };
    // 先让第一条的落点留出进场时间
    const trial = measure(card.kind, { ...params, times: words.map((_, i) => (targets[i] === null ? "" : "1")).join("|") }, card.end - card.start);
    if (!trial || !trial.items.length) return { card, problems: [`${card.id}:${card.kind} 没有逐条落点,不能写 itemCues`] };
    if (trial.items.length < words.length) return { card, problems: [`${card.id}:itemCues ${words.length} 格,这张卡只有 ${trial.items.length} 条`] };
    start = Math.max(0, first - ITEM_LEAD - Math.max(0, trial.items[0] - 1));
    let raw = targets.map((x) => (x === null ? NaN : x - start));
    for (let pass = 0; pass < 4; pass++) {
      const m = measure(card.kind, { ...params, times: raw.map((x) => (Number.isNaN(x) ? "" : x.toFixed(2))).join("|") }, dur());
      if (!m) break;
      raw = raw.map((x, i) => (Number.isNaN(x) ? x : x - (m.items[i] + start - (targets[i] as number))));
    }
    params.times = raw.map((x) => (Number.isNaN(x) ? "" : Math.max(0, x).toFixed(2))).join("|");
  } else if (card.cue) {
    const at = wordTime(chars, card.cue, card.start + 1);
    if (at === null) return { card, problems: [`${card.id}:「${card.cue}」没有可靠词时间，按句级对齐`] };
    for (let pass = 0; pass < 4; pass++) {
      const m = measure(card.kind, params, dur());
      const land = m?.land[card.cueLand ?? 0] ?? m?.items[card.cueLand ?? 0];
      if (land === undefined) return { card, problems: [`${card.id}:${card.kind} 没写落点,不能用 cue`] };
      start = at - land;
    }
    if (start < -0.15) { problems.push(`${card.id}:「${card.cue}」太靠前,卡来不及进场,start 压到 0,落点会晚`); }
    start = Math.max(0, start);
  }

  for (const a of card.atCues ?? []) {
    const at = wordTime(chars, a.word, start + (card.end - start) / 2);
    if (at === null) { problems.push(`${card.id}:「${a.word}」没有可靠词时间，按句级对齐`); continue; }
    let v = Math.max(0, at - start - 0.5);
    let moved = false;
    for (let pass = 0; pass < 4; pass++) {
      params[a.param] = +v.toFixed(2);
      const land = measure(card.kind, params, dur())?.land[a.land ?? 0];
      if (land === undefined) { problems.push(`${card.id}:${card.kind} 没有第 ${(a.land ?? 0) + 1} 个落点`); break; }
      if (Math.abs(start + land - at) > 0.02) moved = true;
      v = Math.max(0, v - (start + land - at));
    }
    if (!moved && problems.length === 0) continue;
    const land = measure(card.kind, params, dur())?.land[a.land ?? 0];
    if (land !== undefined && Math.abs(start + land - at) > 0.3) problems.push(`${card.id}:调 ${a.param} 对不上「${a.word}」(差 ${(start + land - at).toFixed(2)} 秒),这个参数可能不管这个落点`);
  }

  return { card: { ...card, start: Math.round(start * 100) / 100, params }, problems };
}
