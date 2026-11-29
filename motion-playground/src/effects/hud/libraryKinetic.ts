/**
 * 动势小工具:pain-shatter / pain-vortex / flip-reel / flip-knock 共用。
 * 全部是时间 → 数值的纯函数(不用 Math.random / Date.now),导出逐帧确定。
 * 思路:卡不是贴纸 —— 进场用弹簧过冲,停住后还有呼吸和漂移,关键拍配震动。
 */

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
export const easeIn = (p: number) => p * p * p;
export const easeOutBack = (p: number, s = 1.7) => {
  const x = p - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
};

/** 阻尼弹簧 0→1:先冲过头再回弹落定。k 越大停得越快,w 越大抖得越密 */
export const spring = (t: number, k = 9, w = 16) => (t <= 0 ? 0 : 1 - Math.exp(-k * t) * Math.cos(w * t));

/** 衰减震动(撞击、落地的余震) */
export const shake = (t: number, amp: number, seed = 1, decay = 7) =>
  t < 0 ? 0 : amp * Math.exp(-decay * t) * Math.sin(t * 63 + seed * 12.9);

/** 平滑漂移 −1..1,两路正弦叠加,停住以后也一直在动 */
export const wobble = (t: number, seed: number) =>
  Math.sin(t * 1.7 + seed * 2.1) * 0.6 + Math.sin(t * 2.9 + seed * 5.3) * 0.4;

/** 伪随机 0..1(同一个 n 永远同一个值) */
export const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** "1.2|3.4|5" → [1.2, 3.4, 5];空串 → [] */
export function secList(v?: string): number[] {
  return (v ?? "")
    .split("|")
    .filter((x) => x.trim() !== "") // 空串 Number("") 是 0,不滤掉会把「留空 = 默认节奏」变成「全在第 0 秒」
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isFinite(x));
}

/** 痛点文本(一行一条:文字|图标名)→ [{ zh, icon }] */
export function parsePains(pains?: string) {
  return (pains ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((line) => {
      const [zh = "", icon = ""] = line.split("|").map((s) => s.trim());
      return { zh, icon };
    });
}
