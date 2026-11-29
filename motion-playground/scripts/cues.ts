#!/usr/bin/env node
/**
 * 卡点工具。
 *   node node_modules/tsx/dist/cli.mjs --tsconfig tsconfig.app.json scripts/cues.ts snap <草稿.json> <词时间.json> --out <overlay.json>
 *     卡上写 cue(整卡落点对准的词)或 itemCues(逐条对准的词,| 分开),算出 start 和 times。
 *   node node_modules/tsx/dist/cli.mjs --tsconfig tsconfig.app.json scripts/cues.ts land <overlay.json>
 *     打印每张卡的落点(绝对秒),check-cues 读它。
 * 词时间.json 由 .claude/skills/overlay-fx-generator/scripts/word-times.py 生成。
 */
import fs from "node:fs";
import { landingOf, snapCard, type DraftCard } from "./card-landing";

const [mode, file, words] = process.argv.slice(2);
const read = (f: string) => JSON.parse(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, ""));

if (mode === "land" && file) {
  const doc = read(file);
  const out = (doc.cards as DraftCard[]).map((c) => {
    const m = landingOf(c.kind, c.params ?? {}, c.end - c.start, doc.aspect === "9:16" ? "v" : "h");
    return { id: c.id, kind: c.kind, start: c.start, land: m?.land.map((x) => +(x + c.start).toFixed(3)) ?? null, items: m?.items.map((x) => +(x + c.start).toFixed(3)) ?? null };
  });
  console.log(JSON.stringify(out));
} else if (mode === "snap" && file && words) {
  const iOut = process.argv.indexOf("--out");
  if (iOut < 0) { console.error("要写 --out <overlay.json>"); process.exit(2); }
  const doc = read(file);
  const chars = read(words).chars;
  if (!Array.isArray(chars) || !chars.some((c) => !c.est)) {
    console.error("没有可靠词时间，按句级对齐并记录精度。");
    process.exit(2);
  }
  const problems: string[] = [];
  doc.cards = (doc.cards as DraftCard[]).map((c) => {
    const r = snapCard(c, chars, (kind, params, dur) => landingOf(kind, params, dur, doc.aspect === "9:16" ? "v" : "h"));
    problems.push(...r.problems);
    return r.card;
  });
  fs.writeFileSync(process.argv[iOut + 1], JSON.stringify(doc, null, 1));
  problems.forEach((p) => console.log("✗ " + p));
  console.log(`写好 ${process.argv[iOut + 1]},${problems.length} 处问题`);
  process.exit(problems.length ? 1 : 0);
} else {
  console.error("用法见文件开头");
  process.exit(2);
}
