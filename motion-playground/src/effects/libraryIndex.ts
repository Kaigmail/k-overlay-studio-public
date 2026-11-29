/**
 * 效果库的检索索引:给每张卡算好「内容大类 / 用途组 / 风格包 / 批次 / 能被搜到的字」。
 * 侧栏和 check:topics 共用这一份,保证「脚本查的 = 界面看到的」。
 */
import { CARD_FN } from "./cardFn";
import { effectLabels } from "./labels";
import { EFFECT_GROUPS } from "./registry";
import { STYLE_PACKS } from "./stylePacks";
import { ALSO_TOPICS, batchOf, BATCH_NAMES, FN_GROUP, SEARCH_SYNONYMS, STYLE_CARD_GROUP, topicOfGroup, USAGE_GROUPS } from "./topics";
import type { TopicName, UsageGroup } from "./topics";
import type { EffectDef } from "./types";

/** 风格目录接进来的整套卡(节目组、手账、财经、专业)也算风格包:卡上没写 stylePack,按所在分组认 */
const SET_PACKS = EFFECT_GROUPS.flatMap((g) =>
  g.set && !STYLE_PACKS.some((p) => p.id === g.set!.id) ? [{ id: g.set.id, name: g.title }] : []);
export const ALL_PACKS: { id: string; name: string }[] = [...STYLE_PACKS, ...SET_PACKS];

export interface CardIndex {
  usage: UsageGroup | null;
  topic: TopicName | null;
  also: TopicName[];
  /** 所属风格包,通用卡为 null */
  pack: { id: string; name: string } | null;
  /** addedAt,没写的是「更早」 */
  batch: string;
  /** 小写的检索文本 */
  text: string;
}

const USAGE_SET = new Set<string>(USAGE_GROUPS);
const groupOfCard = new Map<string, string>();
const packOfCard = new Map<string, { id: string; name: string }>();
for (const g of EFFECT_GROUPS) {
  const setPack = g.set ? ALL_PACKS.find((p) => p.id === g.set!.id) : undefined;
  for (const e of g.effects) {
    groupOfCard.set(e.id, g.title);
    const pack = e.stylePack ? ALL_PACKS.find((p) => p.id === e.stylePack!.id) : setPack;
    if (pack) packOfCard.set(e.id, pack);
  }
}

/** 这张卡的用途组:在用途组里就是那组;风格卡按 fn 或手工表认;都没有 = null(check:topics 会拦) */
export function usageOf(e: EffectDef<any>): UsageGroup | null {
  return autoUsageOf(e) ?? STYLE_CARD_GROUP[e.id] ?? (e.id === "pro-bars" ? "数据图表" : null);
}
/** 不查手工表也能认出的用途组(在用途组里,或写了 fn) */
export function autoUsageOf(e: EffectDef<any>): UsageGroup | null {
  const g = groupOfCard.get(e.id);
  if (g && USAGE_SET.has(g)) return g as UsageGroup;
  return e.fn ? FN_GROUP[e.fn] : null;
}

const cache = new WeakMap<EffectDef<any>, CardIndex>();
export function indexOf(e: EffectDef<any>): CardIndex {
  const hit = cache.get(e);
  if (hit) return hit;
  const usage = usageOf(e);
  const topic = usage ? topicOfGroup(usage) ?? null : null;
  const also = ALSO_TOPICS[e.id] ?? [];
  const pack = packOfCard.get(e.id) ?? null;
  const batch = batchOf(e);
  const labels = effectLabels(e, e.id);
  const text = [
    e.id, e.name, labels.zh, labels.en, e.description,
    groupOfCard.get(e.id) ?? "",
    ...(e.tags ?? []),
    ...(e.stylePack?.semanticHints ?? []),
    ...(e.stylePack?.variants ?? []).map((v) => v.label),
    pack?.name ?? "通用",
    usage ?? "", topic ?? "", ...also,
    e.fn ? CARD_FN[e.fn].label : "",
    batch, BATCH_NAMES[batch] ?? "",
  ].join("\n").toLowerCase();
  const idx = { usage, topic, also, pack, batch, text };
  cache.set(e, idx);
  return idx;
}

/** 搜索:空格隔开的每个词都要命中;一个词命中原词或它的任一口播同义词都算 */
export function searchTerms(query: string): string[][] {
  return query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    .map((w) => [w, ...(Object.hasOwn(SEARCH_SYNONYMS, w) ? SEARCH_SYNONYMS[w] : []).map((s) => s.toLowerCase())]);
}
export function matchesSearch(e: EffectDef<any>, terms: string[][]): boolean {
  if (terms.length === 0) return true;
  const { text } = indexOf(e);
  return terms.every((alts) => alts.some((a) => text.includes(a)));
}
