import os from "node:os";

export function planParallelFrames(doc, requested) {
  if (!requested) return { requested: false, workers: 1 };
  const cards = doc?.cards;
  if (!Array.isArray(cards) || !cards.length || doc.refinement ||
      cards.some(card => !["caption-track", "chapter-bar"].includes(card.kind) ||
        card.seg || Number(card.params?.dimAt) > 0)) {
    return { requested: true, workers: 1, reason: "当前并行渲染仅支持未分组、未精修且无变浅动画的字幕与章节条" };
  }
  if (os.availableParallelism() < 2 || os.totalmem() < 8 * 1024 ** 3) {
    return { requested: true, workers: 1, reason: "并行渲染需要至少两核和 8 GB 内存" };
  }
  return { requested: true, workers: 2 };
}

/** Each page renders a short contiguous block. The consumer receives exact frame order. */
export async function* orderedFrames(renderers, total) {
  if (renderers.length === 1) {
    for (let index = 0; index < total; index++) yield [index, await renderers[0](index)];
    return;
  }
  const blockSize = 2;
  const batchSize = renderers.length * blockSize;
  for (let base = 0; base < total; base += batchSize) {
    const blocks = await Promise.all(renderers.map(async (render, worker) => {
      const first = base + worker * blockSize;
      const frames = [];
      for (let index = first; index < Math.min(first + blockSize, total); index++) {
        frames.push([index, await render(index)]);
      }
      return frames;
    }));
    for (const block of blocks) yield* block;
  }
}
