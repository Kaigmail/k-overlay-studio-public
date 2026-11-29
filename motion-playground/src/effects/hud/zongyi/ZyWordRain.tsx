import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eOut, Eyes, f2, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, prand, prog, ring, Tile, tokens, unitsOf, useLook,
  useZyClock, ZyClip, ZyStage, type ZyLookParams,
  sizeOf,
} from "./kit";

export interface ZyWordRainParams extends ZyLookParams {
  /** 每行一个词,| 隔开。块数比词多时循环用 */
  items: string;
  note: string;
  /** 铺满底部 / 人两边各一堆 / 全堆到一个角 */
  layout: "floor" | "sides" | "corner";
  side: "left" | "right";
  titleSize: number;
  /** 一共下多少块 */
  count: number;
  /** 夹杂几个没字的小形状 */
  fillers: boolean;
  /** 下完要多久 */
  rainSec: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const G = 5200;
const CELL = 8;
const SIZES = [1.26, 0.86, 1.06, 0.8, 1.16, 0.94, 0.74];
type Block = { word: string; shape: boolean; eyes: boolean; s: number; x: number; y: number; w: number; h: number; rest: number; idx: number };

/** 模拟一次落堆:每块在落点附近找最低的地方躺下。纯计算,同样的输入永远同样的堆 */
function packPile(words: string[], o: { W: number; floor: number; cap: number; zones: [number, number][]; bias: number[]; fs: number; count: number; fillers: boolean; eyes: boolean; eyesW: number; seed: number; tilt: number }) {
  const cells = Math.ceil(o.W / CELL);
  const height = new Array<number>(cells).fill(0);
  const out: Block[] = [];
  const total = o.count + (o.eyes ? 1 : 0);
  let wordAt = 0;
  for (let i = 0; i < total; i++) {
    const eyes = o.eyes && i === total - 1;
    const shape = !eyes && o.fillers && i % 4 === 3;
    const word = eyes || shape ? "" : words[wordAt++ % words.length];
    const s = eyes ? 1 : shape ? 0.9 : SIZES[i % SIZES.length];
    const fs = o.fs * s;
    const u = tokens(word).reduce((n, w) => n + (w.trim() ? unitsOf(w) : 0.3), 0);
    const w = eyes ? o.eyesW : shape || u <= 1.2 ? fs * 1.22 : (u * 0.8 + 0.52) * fs;
    const h = eyes ? o.fs * 0.9 : fs * 1.22;
    const zi = i % o.zones.length;
    const [z0, z1] = o.zones[zi];
    const r = prand(o.seed + 3, i, 21);
    const seedX = z0 + w / 2 + (z1 - z0 - w) * (o.bias[zi] < 0 ? Math.pow(r, 1.7) : o.bias[zi] > 0 ? 1 - Math.pow(r, 1.7) : r);
    let best = { x: seedX, top: Infinity, score: Infinity };
    for (const off of [0, -0.6, 0.6, -1.2, 1.2, -1.9, 1.9]) {
      const x = Math.max(z0 + w / 2, Math.min(z1 - w / 2, seedX + off * w));
      const a = Math.max(0, Math.floor((x - w / 2) / CELL));
      const b = Math.min(cells - 1, Math.ceil((x + w / 2) / CELL));
      let top = 0;
      for (let c = a; c <= b; c++) top = Math.max(top, height[c]);
      const score = top + Math.abs(off) * 14;
      if (score < best.score) best = { x, top, score };
    }
    const a = Math.max(0, Math.floor((best.x - w / 2) / CELL));
    const b = Math.min(cells - 1, Math.ceil((best.x + w / 2) / CELL));
    for (let c = a; c <= b; c++) height[c] = best.top + h * 0.94;
    out.push({
      word, shape, eyes, s, w, h, x: best.x, y: o.floor - best.top - h, idx: i,
      rest: (prand(o.seed + 3, i, 22) * 2 - 1) * (eyes ? 3 : 8) * o.tilt,
    });
  }
  return { blocks: out, top: o.floor - Math.max(...height) };
}

/** 词块雨:词块哗哗往下掉,落在底部越堆越高,后来的砸在先来的身上,旁边的被挤开。退场时地板抽走,一起掉下去 */
function ZyWordRain({ params, playToken }: EffectProps<ZyWordRainParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const words = (params.items ?? "").split(/[|\n]/).map((s) => s.split(/[,,]/)[0].trim()).filter(Boolean);
  if (!words.length) return null;
  const note = (params.note ?? "").trim();
  const leave = leaveOf(0.55);

  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "floor";
  const W = stage.w;
  const onRight = params.side === "right";
  const count = Math.max(1, Math.min(40, Math.round(Number(params.count) || 28)));
  // 块少时单块放大,不然稀稀拉拉不像一堆
  const base = sizeOf(110, params.titleSize) * (layout === "floor" ? 1 : vertical ? 1 : 1.15) * (1 + Math.max(0, 10 - count) * 0.09);
  let zones: [number, number][];
  let bias: number[];
  let cap: number;
  if (layout === "sides") {
    zones = vertical ? [[0, W * 0.47], [W * 0.53, W]] : [[0, 610], [W - 610, W]];
    bias = [-1, 1];
    cap = vertical ? 1120 : 180;
  } else if (layout === "corner") {
    zones = vertical ? [[0, W]] : onRight ? [[W - 660, W]] : [[0, 660]];
    bias = [onRight ? 1 : -1];
    cap = vertical ? 1120 : 180;
  } else {
    // 块少时堆在中间,不铺一地
    const span = Math.min(W, count * base * 2.2 * (vertical ? 0.6 : 0.68));
    zones = [[(W - span) / 2, (W + span) / 2]];
    bias = [0];
    cap = vertical ? 1120 : 720;
  }
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const floor = stage.h - (vertical ? 60 : 0);
  const eyes = params.showEyes || !!note;
  const seedK = look.seed;
  const crewFs = Math.max(26, Math.min(base * 0.52, note ? (stage.w - 140) / (tokens(note).reduce((n, w) => n + (w.trim() ? unitsOf(w) : 0.3), 0) + (params.showEyes ? 4.1 : 1.6)) : Infinity));
  const eyesW = (note ? tokens(note).reduce((n, w) => n + (w.trim() ? unitsOf(w) : 0.3), 0) * crewFs + crewFs * 1.3 : 0) + (params.showEyes ? crewFs * 2.8 : crewFs * 0.3);

  // 堆太高会压脸:整体缩字重算,直到堆顶低于脸线
  let k = 1;
  let pile = packPile(words, { W, floor, cap, zones, bias, fs: base, count, fillers: params.fillers, eyes, eyesW, seed: seedK, tilt: look.tilt });
  while (pile.top < cap && k > 0.45) {
    k *= 0.92;
    pile = packPile(words, { W, floor, cap, zones, bias, fs: base * k, count, fillers: params.fillers, eyes, eyesW, seed: seedK, tilt: look.tilt });
  }
  const blocks = pile.blocks;
  const fs = base * k;

  const rainSec = Math.max(0.4, Number(params.rainSec) || 2.4);
  const step = rainSec / Math.max(blocks.length, 1);
  const times = blocks.map((b, i) => {
    const at = 0.02 + i * step + (b.eyes ? 0.12 : 0);
    const startY = -b.h - 80;
    const land = at + Math.sqrt((2 * (b.y - startY)) / G);
    return { at, startY, land };
  });

  const lid = Math.max(blinkAt(t, times[times.length - 1].land + 0.7, 2.3), 0.26);
  const eyeTo = layout === "sides" ? 0 : onRight && layout === "corner" ? -0.16 : 0.16;

  return (
    <ZyStage look={look} lands={times.filter((_, i) => i % 3 === 0).map((x) => f2(x.land)).join(",")}>
      <ZyClip look={look}>
      <div style={{ position: "absolute", inset: 0, transform: `translate(${dx}px,${dy}px)` }}>
        {blocks.map((b, i) => {
          const { at, startY, land } = times[i];
          if (t < at) return null;
          const tau = t - land;
          const landed = tau >= 0;
          const flown = t - at;
          let y = landed ? b.y : startY + 0.5 * G * flown * flown;
          let hop = 0;
          let squash = 0;
          if (landed) {
            hop = Math.abs(Math.sin(tau * 14)) * Math.exp(-tau * 8) * b.h * 0.26;
            squash = ring(tau, 24, 11) * 0.2;
          }
          // 后面落下来的块:砸在附近就把我往旁边挤一点,挤过的位置不回来
          let shove = 0;
          let shoveRot = 0;
          let jolt = 0;
          for (let j = i + 1; j < blocks.length; j++) {
            const d = t - times[j].land;
            if (d <= 0) continue;
            const o = blocks[j];
            const near = 1 - Math.abs(o.x - b.x) / ((o.w + b.w) * 0.72);
            if (near <= 0 || o.y > b.y + b.h) continue;
            const sign = b.x >= o.x ? 1 : -1;
            shove += sign * eOut(prog(d, 0, 0.18)) * near * 7;
            shoveRot += sign * eOut(prog(d, 0, 0.18)) * near * 1.6;
            jolt += Math.exp(-d * 11) * Math.sin(d * 28) * near * 7;
          }
          shove = Math.max(-34, Math.min(34, shove));
          shoveRot = Math.max(-11, Math.min(11, shoveRot));
          const spin = landed ? 0 : (1 - prog(flown, 0, land - at)) * (i % 2 ? 34 : -34) + prand(seedK + 3, i, 23) * 30 - 15;
          // 地板抽走:底下的先掉
          const depth = (floor - b.y) / Math.max(floor - pile.top, 1);
          const sink = Math.max(0, leave * 0.55 - depth * 0.1);
          const drop = 0.5 * G * sink * sink;
          y += drop + leave * leave * leave * 700; // 退场结束时一定掉出画面
          const transform = `translate(${f2(shove + (leave > 0 ? ((i % 2 ? 1 : -1) * leave * 40) : 0))}px,${f2(y - b.y - hop + jolt)}px) rotate(${f2(b.rest + shoveRot + spin + (leave > 0 ? (i % 2 ? 1 : -1) * leave * 30 : 0))}deg) scale(${f2(1 - squash)},${f2(1 + squash)})`;
          const pos = { position: "absolute" as const, left: b.x - b.w / 2, top: b.y, transformOrigin: "50% 100%", transform };
          if (b.eyes) {
            return (
              <div key={i} className="zy-crew" data-drag-x="textDX" data-drag-y="textDY" style={{ ...pos, margin: 0, pointerEvents: "auto", cursor: "move", fontSize: crewFs, padding: "0.26em 0.6em 0.26em 0.34em" }}>
                {params.showEyes && <Eyes lid={lid} gx={eyeTo} gy={0.08} />}
                {note}
              </div>
            );
          }
          if (b.shape) {
            const [bg] = look.tile(i);
            return (
              <span key={i} className="zy-tile" style={{ ...pos, fontSize: fs * b.s, zIndex: 1 }}>
                <svg viewBox="0 0 100 100" aria-hidden><MatShape d={look.shape(i)} fill={bg} look={look} /></svg>
              </span>
            );
          }
          return (
            <span key={i} data-drag-x="textDX" data-drag-y="textDY" style={{ ...pos, pointerEvents: "auto", cursor: "move", fontSize: fs * b.s, display: "block", zIndex: 2 }}>
              <Tile word={b.word} index={i} look={look} />
            </span>
          );
        })}
      </div>
      </ZyClip>
    </ZyStage>
  );
}

export const zyWordRainDef: EffectDef<ZyWordRainParams> = {
  id: "zy-word-rain",
  addedAt: "2026-11-01",
  name: "ZyWordRain",
  description: "词块雨 · 词块哗哗掉下来堆在画面底部,越堆越高互相挤,退场时地板抽走全掉下去",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "keyword",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "选题|文案|拍摄|剪辑|封面|发布|复盘|再来",
    note: "",
    layout: "floor",
    side: "left",
    titleSize: 100,
    count: 28,
    fillers: true,
    rainSec: 2.4,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyWordRainParams,
  controls: [
    { key: "items", label: "词(| 隔开,不够会循环用)", type: "text" },
    { key: "note", label: "小字(落在堆顶,空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "堆在哪", type: "select",
      options: [{ label: "铺满画面底部", value: "floor" }, { label: "人两边各一堆", value: "sides" }, { label: "全堆到一个角", value: "corner" }],
    },
    {
      key: "side", label: "哪个角(堆到一个角时)", type: "select",
      options: [{ label: "左下", value: "left" }, { label: "右下", value: "right" }],
    },
    { key: "titleSize", label: "字号(堆太高会自动缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "count", label: "一共下多少块", type: "range", min: 3, max: 40, step: 1, unit: "" },
    { key: "rainSec", label: "下完要几秒", type: "range", min: 0.4, max: 8, step: 0.1, unit: "s" },
    { key: "fillers", label: "夹杂没字的小形状", type: "toggle" },
    { key: "showEyes", label: "堆顶的眼睛", type: "toggle" },
    ...moveControls("text", "整堆"),
  ],
  Component: ZyWordRain,
};
