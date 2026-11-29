import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  eBack, eIn, emphMask, eOut, f2, layoutText, LOOK_CONTROLS, LOOK_DEFAULTS, useLook, moveControls, moveDefaults, prog, ring, Tile, tileRest, unitsOf,
  useZyClock, ZyStage, type ZyLookParams,
  sizeOf,
} from "./kit";

export interface ZyQuoteFlipParams extends ZyLookParams {
  /** 金句,| 手动换行 */
  text: string;
  /** 要强调的词:最后才翻开,翻开时大一圈 */
  emph: string;
  /** 下面的小字 */
  note: string;
  titleSize: number;
  /** 排版:字牌一行行 / 带空牌的整面牌墙 / 竖排 */
  layout: "line" | "board" | "column";
  place: "top" | "center" | "bottom";
  /** 左中右 */
  side: "left" | "center" | "right";
  /** 翻牌顺序 */
  order: "left" | "center" | "ends" | "scatter";
  /** 翻转方向 */
  axis: "y" | "x";
  /** 灰牌的颜色 */
  blankColor: string;
  /** 灰牌上的记号,空 = 什么都没有 */
  blankMark: string;
  /** 牌墙多出来的空牌圈数 */
  boardPad: number;
  /** 牌与牌的缝 */
  gap: number;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

interface Cell { x: number; y: number; w: number; word: string; textI: number; }

const FLIP = 0.34;

/** 翻字牌:一排灰牌先弹出来,然后一块接一块带透视翻面变彩色,翻完成一句,最后全体跳一下 */
function ZyQuoteFlip({ params, playToken }: EffectProps<ZyQuoteFlipParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.3);
  const quote = (params.text ?? "").trim();
  if (!quote) return null;

  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "line";
  const column = layout === "column";
  const board = layout === "board";
  const padCount = board ? Math.max(0, Math.round(Number(params.boardPad) || 0)) : 0;
  const gapEm = Math.max(0, Number(params.gap) || 0) / 100;
  const room = column ? stage.h - (vertical ? 500 : 140) : stage.w - (vertical ? 80 : 160);
  const first = layoutText(quote, sizeOf(100, params.titleSize) * (vertical ? 1.1 : 1), room);
  const words = first.lines.map((l) => l.filter((w) => w.trim()));
  const widthEm = (w: string) => (unitsOf(w) > 1.2 ? unitsOf(w) * 0.8 + 0.52 : 1.22);
  const longest = Math.max(...words.map((l) => l.reduce((n, w) => n + widthEm(w) + gapEm, 0)));
  // 字牌比字大,按牌的实际宽再收一次字号,保证一屏放下
  const fsLimit = room / (longest + (board ? padCount * 2 * (1.22 + gapEm) : 0) + 0.2);
  const fs = Math.max(44, Math.min(first.fs, fsLimit));
  const cellEm = 1.22 + gapEm;
  const c = fs * cellEm;

  const cells: Cell[] = [];
  let textI = 0;
  if (column) {
    // 竖排:一句一列,从右往左读
    words.forEach((line, li) => {
      line.forEach((w, j) => {
        cells.push({ x: (words.length - 1 - li) * c, y: j * c, w: fs * 1.22, word: w, textI: textI++ });
      });
    });
  } else {
    const cols = Math.ceil(longest / cellEm) + padCount * 2;
    const rows = words.length + padCount * 2;
    for (let r = 0; r < rows; r++) {
      const line = words[r - padCount];
      const lineW = line ? line.reduce((n, w) => n + widthEm(w) + gapEm, 0) : 0;
      const blanks = board ? Math.max(0, Math.floor((cols - lineW / cellEm) / 2)) : 0;
      let x = board ? 0 : ((cols * c) - lineW * fs) / 2;
      if (board) for (let b = 0; b < blanks; b++) { cells.push({ x, y: r * c, w: fs * 1.22, word: "", textI: -1 }); x += c; }
      if (line) {
        for (const w of line) {
          cells.push({ x, y: r * c, w: widthEm(w) * fs, word: w, textI: textI++ });
          x += (widthEm(w) + gapEm) * fs;
        }
      }
      if (board) while (x + c <= cols * c + 1) { cells.push({ x, y: r * c, w: fs * 1.22, word: "", textI: -1 }); x += c; }
    }
  }
  const textCount = textI;
  const note = (params.note ?? "").trim();
  const mask = emphMask(words.flat(), params.emph);
  const emphIdx = mask.flatMap((m, i) => (m ? [i] : []));
  const totalW = Math.max(...cells.map((o) => o.x + o.w));
  const totalH = Math.max(...cells.map((o) => o.y)) + fs * 1.22;

  // 翻牌次序:落在 0~1 的第几个
  const orderOf = (i: number) => {
    const n = Math.max(textCount - 1, 1);
    const u = i / n;
    switch (params.order) {
      case "center": return Math.abs(u - 0.5) * 2;
      case "ends": return 1 - Math.abs(u - 0.5) * 2;
      case "scatter": return (i * 0.618034 + look.seed * 0.137) % 1;
      default: return u;
    }
  };
  const flipFrom = 0.42;
  const span = Math.min(1.3, 0.13 * textCount);
  // 强调的词等别的都翻完再翻
  const emphFrom = flipFrom + span + FLIP * 0.6;
  const flipAt = (i: number) => (mask[i] ? emphFrom + emphIdx.indexOf(i) * 0.07 : flipFrom + orderOf(i) * span);
  const allDone = emphIdx.length ? emphFrom + (emphIdx.length - 1) * 0.07 + FLIP : flipFrom + span + FLIP;
  const lands = Array.from({ length: textCount }, (_, i) => f2(flipAt(i) + FLIP)).sort().join(",");

  const place = params.place ?? "bottom";
  const sideKey = params.side ?? "center";
  const margin = vertical ? 40 : 90;
  const left = (sideKey === "left" ? margin : sideKey === "right" ? stage.w - margin - totalW : (stage.w - totalW) / 2) + (Number(params.textDX) || 0);
  const noteH = note ? fs * 0.8 : 0;
  const baseTop = column
    ? (stage.h - totalH) / 2
    : place === "top" ? (vertical ? 240 : 80) : place === "center" ? (stage.h - totalH) / 2 : stage.h - (vertical ? 340 : 80) - totalH - noteH;
  const top = baseTop + (Number(params.textDY) || 0);

  const axis = params.axis === "x" ? "X" : "Y";
  const persp = fs * 5;
  const blank = params.blankColor || "#c6c6cc";
  const count = cells.length;

  return (
    <ZyStage look={look} lands={lands}>
      <div className="zy-qf" data-drag-x="textDX" data-drag-y="textDY" style={{ left, top, width: totalW, height: totalH, fontSize: fs }}>
        {cells.map((cell, ci) => {
          // 灰牌先按从左到右的顺序弹出来
          const popAt = (ci / Math.max(count, 1)) * 0.3 + (look.jit(ci, 1) + 1) * 0.02;
          const pop = eBack(prog(t, popAt, popAt + 0.22));
          const isText = cell.textI >= 0;
          const at = isText ? flipAt(cell.textI) : Infinity;
          const p = prog(t, at, at + FLIP);
          // 过冲一点再回正:翻过去的牌有重量
          const ang = isText ? eBack(p) * 180 : 0;
          const lift = 1 + Math.sin(p * Math.PI) * 0.2;
          const tau = t - at - FLIP;
          // 左右邻居翻完时把这块带一下
          let nudge = 0;
          if (isText) {
            for (const n of [cell.textI - 1, cell.textI + 1]) {
              if (n < 0 || n >= textCount) continue;
              const d = t - flipAt(n) - FLIP;
              if (d > 0) nudge += Math.exp(-d * 11) * Math.sin(d * 26) * fs * (0.05 + look.jit(cell.textI, 2) * 0.02);
            }
          }
          // 全翻完后的一道波:每块依次跳一下
          const waveTau = t - allDone - 0.12 - (cell.textI >= 0 ? cell.textI : 0) * 0.035;
          const hop = isText && waveTau > 0 ? Math.sin(Math.min(1, waveTau / 0.24) * Math.PI) * fs * 0.2 : 0;
          const squash = tau > 0 ? ring(tau, 24, 13) * 0.08 : 0;
          // 退场:一块块转到侧面,消失
          const outAt = ((isText ? cell.textI : ci * 0.4) / Math.max(count, 1)) * 0.5;
          const outP = eIn(prog(leave, outAt, outAt + 0.5));
          const r = isText ? tileRest(cell.textI, fs, look.tilt, look.seed) : { rot: 0, lift: 0 };
          const showBack = isText && ang > 90;
          const faceAng = (showBack ? ang - 180 : ang) + outP * 90;
          const settle = showBack ? eOut(p) : 0;
          const grow = isText && mask[cell.textI] ? 1 + settle * 0.16 : 1;
          const transform = `translateY(${f2(nudge - hop + r.lift * settle)}px) rotate(${f2(r.rot * settle)}deg) perspective(${f2(persp)}px) rotate${axis}(${f2(faceAng)}deg) scale(${f2(pop * lift * grow * (1 - squash))},${f2(pop * lift * grow * (1 + squash))})`;
          return (
            <div
              key={ci}
              className="zy-qf-cell"
              style={{ left: cell.x, top: cell.y, width: cell.w, opacity: t >= popAt && outP < 1 ? 1 : 0, zIndex: p > 0 && p < 1 ? 3 : isText && mask[cell.textI] ? 2 : 1, transform }}
            >
              {showBack
                ? <Tile word={cell.word} index={cell.textI} look={look} style={{ width: "100%", minWidth: 0, marginRight: 0, transformOrigin: "50% 50%" }} />
                : <span className="zy-qf-blank" style={{ background: blank }}>{params.blankMark}</span>}
            </div>
          );
        })}
        {note && (
          <div
            className="zy-crew"
            style={{ position: "absolute", top: "100%", left: "50%", translate: "-50% 0", marginTop: fs * 0.24, fontSize: fs * 0.42, padding: "0.2em 0.62em", opacity: prog(t, allDone, allDone + 0.1) > 0 ? 1 : 0, transform: `rotate(${f2(-1.5 + look.jit(3) * 3)}deg) scale(${f2(eBack(prog(t, allDone, allDone + 0.28)) * (1 - eIn(leave)))})` }}
          >
            {note}
          </div>
        )}
      </div>
    </ZyStage>
  );
}

export const zyQuoteFlipDef: EffectDef<ZyQuoteFlipParams> = {
  id: "zy-quote-flip",
  addedAt: "2026-11-01",
  name: "ZyQuoteFlip",
  description: "翻字牌 · 灰色字牌先弹出来,一块接一块带透视翻面变彩色,翻完成一句,全体跳一下",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "quote",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    text: "想清楚比做得快更重要",
    emph: "",
    note: "",
    titleSize: 100,
    layout: "line",
    place: "bottom",
    side: "center",
    order: "left",
    axis: "y",
    blankColor: "#c6c6cc",
    blankMark: "",
    boardPad: 1,
    gap: 6,
    ...moveDefaults("text"),
  } as ZyQuoteFlipParams,
  controls: [
    { key: "text", label: "金句(| 换行)", type: "text" },
    { key: "emph", label: "强调的词(最后才翻开,空 = 不强调)", type: "text" },
    { key: "note", label: "下面的小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    {
      key: "layout", label: "排版", type: "select",
      options: [{ label: "一行行", value: "line" }, { label: "带空牌的整面牌墙", value: "board" }, { label: "竖排", value: "column" }],
    },
    {
      key: "place", label: "放在哪", type: "select",
      options: [{ label: "上方", value: "top" }, { label: "居中", value: "center" }, { label: "下方", value: "bottom" }],
    },
    {
      key: "side", label: "靠哪边", type: "select",
      options: [{ label: "靠左", value: "left" }, { label: "居中", value: "center" }, { label: "靠右", value: "right" }],
    },
    {
      key: "order", label: "翻牌顺序", type: "select",
      options: [{ label: "从左到右", value: "left" }, { label: "从中间往外", value: "center" }, { label: "从两头往中间", value: "ends" }, { label: "东一块西一块", value: "scatter" }],
    },
    {
      key: "axis", label: "翻转方向", type: "select",
      options: [{ label: "左右翻", value: "y" }, { label: "上下翻", value: "x" }],
    },
    { key: "blankColor", label: "灰牌颜色", type: "color" },
    { key: "blankMark", label: "灰牌上的记号(比如 ?)", type: "text" },
    { key: "boardPad", label: "牌墙空牌圈数", type: "range", min: 0, max: 3, step: 1, unit: "" },
    { key: "gap", label: "牌缝", type: "range", min: 0, max: 30, step: 1, unit: "" },
    ...moveControls("text", "字牌"),
  ],
  Component: ZyQuoteFlip,
};
