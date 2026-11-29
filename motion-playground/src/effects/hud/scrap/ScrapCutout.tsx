import type { EffectDef, EffectProps } from "../../types";
import { boxEm, clipEm, fitBox, CamAvoid } from "./kit";
import { useStageSize } from "../../../stage";
import { eBack, eIn, eOut, f2, fitClock, frameControls, frameDefaults, frameGeom, Grip, HAND_CONTROL, HandText, polyCss, prog, ScrapStage, emW, useScrapClock, type ScrapHand, colorControl, KIT_CONTROLS, KIT_DEFAULTS, resolveKit } from "./kit";

export interface ScrapCutoutParams extends Record<string, unknown> {
  hand: ScrapHand;
  /** 版式:左下拼 / 正中拼 / 顶部一行行错开 */
  layout: "ransom" | "center" | "stair";
  label: string;
  /** 第一行,*词* 那几个字用强调块,大一号 */
  line1: string;
  line2: string;
  note: string;
  accent: string;
  startAt: number;
  /** 每个字的间隔 */
  gap: number;
  titleSize: number;
  __start?: number;
  __end?: number;
}

/** 七种从不同报刊剪下来的版面 */
const KINDS = 7;
const SEQ = [0, 3, 1, 5, 2, 6, 4, 1, 0, 5, 3, 6, 2, 4];

interface Cell { c: string; hot: boolean; i: number }

/** 把一行拆成字块:*词* 标记强调 */
function cellsOf(s: string): { c: string; hot: boolean }[] {
  const out: { c: string; hot: boolean }[] = [];
  s.split(/(\*[^*]+\*)/).filter(Boolean).forEach((part) => {
    const hot = part.startsWith("*") && part.endsWith("*") && part.length > 2;
    Array.from(hot ? part.slice(1, -1) : part).forEach((c) => out.push({ c, hot }));
  });
  return out;
}
const cw = (c: string, hot: boolean) => (c === " " ? 0.34 : (c.charCodeAt(0) < 128 ? 0.84 : 1.14)) * (hot ? 1.16 : 1);

/** 按字号折行:块放不下就换行,行数太多再缩字 */
function layout(lines: string[], limit: number, maxH: number, base: number) {
  const src = lines.map(cellsOf);
  for (let fs = base; ; fs -= 4) {
    const rows: { c: string; hot: boolean }[][] = [];
    src.forEach((cells) => {
      let row: { c: string; hot: boolean }[] = [], w = 0;
      cells.forEach((x) => {
        const cwv = cw(x.c, x.hot) * fs;
        if (w + cwv > limit && row.length) { rows.push(row); row = []; w = 0; }
        if (x.c === " " && !row.length) return;
        row.push(x); w += cwv;
      });
      if (row.length) rows.push(row);
    });
    if (rows.length * fs * 1.36 <= maxH || fs <= 40) return { fs, rows };
  }
}

/** 剪报拼字:每个字从不同报刊上剪下来,一块块拍上去,拍一块旁边的跟着震;退场时胶水失效,一块块掉下去 */
function ScrapCutout({ params, playToken }: EffectProps<ScrapCutoutParams>) {
  const stage = useStageSize();
  const kit = resolveKit(params);
  const lay = params.layout || "ransom";
  const v = stage.h > stage.w;
  const clock = useScrapClock(params, playToken);
  const size = (Number(params.titleSize) || 100) / 100;
  const limit = v ? 960 : 660; // 只在脸的一侧,横版一栏
  const lines = [params.line1, params.line2].map((s) => (s ?? "").trim()).filter(Boolean);
  const { fs, rows } = layout(lines, limit, v ? 520 : 700, (v ? 140 : 176) * size);
  const start = Number(params.startAt) || 0;
  const gap = Math.max(0.02, Number(params.gap) || 0.09);
  let idx = 0;
  const grid = rows.map((row) => row.map((x) => ({ ...x, i: x.c === " " ? -1 : idx++ }) as Cell));
  const N = idx;
  const lastAt = start + gap * Math.max(0, N - 1);
  const hasNote = !!params.note;
  const noteAt = lastAt + 0.32;
  const t = fitClock(clock.t, clock.D, noteAt + (hasNote ? 0.5 : 0));
  const finite = Number.isFinite(clock.D);
  const outAt = finite ? clock.D - 0.46 : Infinity;

  const rowH = fs * 1.36;
  const enH = params.label ? 76 : 0;
  const noteH = hasNote ? 96 : 0;
  const boxH = enH + rows.length * rowH + noteH;
  const boxY = v ? 1310 : lay === "center" ? (stage.h - boxH) / 2 : lay === "stair" ? 50 : Math.max(50, stage.h - 60 - boxH);
  const boxX = v ? (stage.w - limit) / 2 : lay === "center" ? stage.w - limit - 8 : 40;
  const g = frameGeom(params, "cut", limit);
  // 每拍一块的时刻;前面拍下的邻居被震一下
  const landOf = (i: number) => start + gap * i + 0.13;
  const lands = Array.from({ length: Math.min(N, 40) }, (_, i) => f2(landOf(i))).join(",");
  const noteFs = fitBox(params.note ?? "", limit - 40, 96, v ? 54 : 58, 36, 1.2);
  const noteOut = eIn(prog(clock.t, outAt - 0.14, outAt + 0.02));

  return (
    <ScrapStage kit={kit} lands={lands} className="skb-cut" style={{ ["--skb-cut-hot" as string]: params.accent || kit.accent }}>
      <CamAvoid params={params} stage={stage} bleed={v ? 0 : 44} box={{ x: boxX + g.dx, y: boxY + g.dy, w: limit * g.k, h: boxH * g.k }}>
      <div className="skb-drag" {...g.drag} data-fx-role="frame" style={{
        position: "absolute", left: boxX, top: boxY, width: limit, height: boxH, transformOrigin: "0 0",
        transform: `translate(${f2(g.dx)}px,${f2(g.dy)}px) scale(${f2(g.k)})`,
      }}>
        {params.label && (
          <div className="skb-cut-en" style={{ left: v || lay === "center" ? "50%" : 6, marginLeft: v || lay === "center" ? -(emW(params.label) * 16 + 26) : 0, top: 0, opacity: t < 0.04 ? 0 : 1 - noteOut, transform: `rotate(-1.4deg) scale(${f2(eBack(prog(t, 0.04, 0.28)))})` }}>{params.label}</div>
        )}
        {grid.map((row, ri) => {
          const rowW = row.reduce((a, x) => a + cw(x.c, x.hot) * fs, 0);
          const offX = v || lay === "center" ? (limit - rowW) / 2 : Math.min(limit - rowW, ri * fs * (lay === "stair" ? 1.2 : 0.42));
          let cursor = offX;
          return row.map((x, ci) => {
            const w = cw(x.c, x.hot) * fs;
            const left = cursor;
            cursor += w;
            if (x.i < 0) return null;
            const i = x.i;
            const at = start + gap * i;
            const k = prog(t, at, at + 0.15);
            const land = eOut(k);
            const kind = x.hot ? "hot" : `k${SEQ[(i + ri) % SEQ.length] % KINDS}`;
            const sW = 0.92 + kit.rnd(i + 3) * 0.12;
            const sH = 0.94 + kit.rnd(i + 17) * 0.16;
            const bw = w * sW, bh = fs * 1.2 * sH * (x.hot ? 1.14 : 1);
            const j = (s: number, m: number) => (kit.rnd(i * 7 + s) - 0.5) * m * kit.edgeK;
            const poly = polyCss([[j(1, 12) + 5, j(2, 12) + 5], [bw - 5 + j(3, 12), j(4, 14) + 5], [bw - 4 + j(5, 10), bh * (0.45 + kit.rnd(i + 8) * 0.2)], [bw - 5 + j(6, 12), bh - 5 + j(7, 12)], [5 + j(8, 12), bh - 4 + j(9, 12)]]);
            const baseRot = (kit.rnd(i + 31) - 0.5) * (x.hot ? 8 : 12) * kit.tiltK;
            const dy = (kit.rnd(i + 43) - 0.5) * fs * 0.15;
            // 后面的块落下时,邻居被震开一点再弹回来
            let sx = 0, sy = 0, sr = 0;
            for (let d = 1; d <= 2; d++) {
              if (i + d >= N) break;
              const tl = landOf(i + d);
              if (t < tl) break;
              const e = Math.exp(-(t - tl) * 15) * Math.cos((t - tl) * 26) * (d === 1 ? 1 : 0.45);
              sx -= e * 9; sy += e * 6; sr -= e * 2.4 * (i % 2 ? 1 : -1);
            }
            // 退场:胶水失效,从最后一块往前依次掉
            const dropAt = outAt + (N - 1 - i) * Math.min(0.016, 0.24 / Math.max(1, N));
            const drop = finite ? eIn(prog(clock.t, dropAt, dropAt + 0.26)) : 0;
            const fall = drop * (stage.h + 260);
            const spin = drop * ((kit.rnd(i + 59) - 0.5) * 90);
            return (
              <div key={`${ri}-${ci}`} className="skb-cut-shadow" style={{
                left: left + (w - bw) / 2, top: enH + ri * rowH + (rowH - bh) / 2 + dy, width: bw, height: bh,
                opacity: t < at || drop >= 1 ? 0 : 1,
                transform: `translate(${f2(sx)}px,${f2(sy + fall + (1 - land) * -30)}px) rotate(${f2(baseRot + sr + spin + (1 - land) * (i % 2 ? 16 : -16))}deg) scale(${f2(v ? 1.75 - 0.75 * land : 1.35 - 0.35 * land)})`,
              }}>
                <div className={`skb-cut-block skb-cut-${kind}`} style={{ clipPath: poly, fontSize: fs * (x.hot ? 1.04 : 0.86 + kit.rnd(i + 71) * 0.08) }}>{x.c}</div>
              </div>
            );
          });
        })}
        {hasNote && (
          <div className="skb-cut-note" style={{ top: enH + rows.length * rowH + 20, fontSize: noteFs, ...(v || lay === "center" ? { left: 0, right: 0, textAlign: "center" } : { left: 8, right: 8 }), opacity: f2(1 - noteOut) }}>
            <HandText text={clipEm(params.note, boxEm(limit - 40, 96, noteFs, 1.2))} t={t} at={noteAt} step={Math.min(0.04, 0.5 / Math.max(1, emW(params.note)))} />
          </div>
        )}
        <Grip p="cut" />
      </div>
      </CamAvoid>
    </ScrapStage>
  );
}

export const scrapCutoutDef: EffectDef<ScrapCutoutParams> = {
  id: "scrap-cutout",
  hideControls: ["kTexture"],
  addedAt: "2026-11-01",
  name: "ScrapCutout",
  description: "剪报拼字 · 每个字从不同报刊剪下,一块块拍上去,邻居跟着震,退场胶水失效往下掉,开头标题、抓眼球的一句",
  tags: ["逐条落位", "堆叠累积"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "opening-title",
  demo: { label: "PAY ATTENTION", line2: "没人*告诉*你", note: "接下来三分钟讲清楚" },
  defaults: {
    ...KIT_DEFAULTS, hand: "", layout: "ransom", label: "", line1: "这件事", line2: "", note: "",
    accent: "", startAt: 0.1, gap: 0.09, titleSize: 100, ...frameDefaults("cut"),
  },
  controls: [
    { key: "label", label: "小标签", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "左下拼", value: "ransom" }, { label: "正中拼", value: "center" }, { label: "顶部错开", value: "stair" }] },
    { key: "line1", label: "第一行(*词* 用强调块)", type: "text" },
    { key: "line2", label: "第二行(可空,*词* 用强调块)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    colorControl("accent", "强调块颜色(空 = 跟随)"),
    { key: "startAt", label: "第一块落下(s)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "gap", label: "每块间隔(s)", type: "range", min: 0.02, max: 0.6, step: 0.01, unit: "s" },
    { key: "titleSize", label: "字的大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...frameControls("cut", "整组"),
    ...KIT_CONTROLS,
  ],
  Component: ScrapCutout,
};
