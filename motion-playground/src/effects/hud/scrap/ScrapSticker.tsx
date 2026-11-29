import { useId } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { clipEm, colorControl, eBack, eInOut, holdBelowChin, emW, eOut, f2, flowRows, frameControls, HAND_CONTROL, KIT_CONTROLS, KIT_DEFAULTS, prog, resolveKit, ScrapBlock, ScrapStage, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapStickerParams extends Record<string, unknown> {
  hand: ScrapHand;
  text: string;
  note: string;
  /** 版式:轮廓贴(模切线跟着字走) / 爆炸贴 */
  layout: "contour" | "burst";
  position: "left" | "right";
  color: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

type P = [number, number];
const pathOf = (pts: P[]) => `M${pts.map(([x, y]) => `${f2(x)} ${f2(y)}`).join("L")}Z`;
/** 一排字块的外轮廓:右边从上往下,左边从下往上,每行宽窄不同,模切线就贴着字走 */
function staircase(rows: { x0: number; x1: number; y0: number; y1: number }[]): P[] {
  const right: P[] = [], left: P[] = [];
  rows.forEach((r) => { right.push([r.x1, r.y0], [r.x1, r.y1]); left.unshift([r.x0, r.y1], [r.x0, r.y0]); });
  return [...right, ...left];
}
/** 爆炸贴的锯齿圆 */
function burst(cx: number, cy: number, rx: number, ry: number, n: number, depth: number, wob: (i: number) => number): P[] {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? 1 - depth : 1;
    return [cx + Math.cos(a) * rx * q * (1 + wob(i) * 0.03), cy + Math.sin(a) * ry * q * (1 + wob(i) * 0.03)] as P;
  });
}

/**
 * 贴纸弹出:模切贴纸拍上来,白边紧贴字形。右下角真的被揭起来:折线一动,折起的那片是这张贴纸按折线翻过来的背面,
 * 平时轻轻翘着喘气;退场就是这道折线一路扫过去,整张被揭走。
 */
function ScrapSticker({ params, playToken }: EffectProps<ScrapStickerParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const uid = useId().replace(/:/g, "");
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const isBurst = params.layout === "burst";
  const text = String(params.text ?? "").trim(), note = String(params.note ?? "").trim();
  const color = String(params.color || kit.accent);
  const ink = kit.on(color);
  const rim = kit.sheet === kit.accent ? kit.paper : kit.sheet;
  const areaW = v ? 960 : 520, areaH = v ? 400 : 640;
  const border = 16, r = kit.shape === "square" ? 4 : 18;

  // 附言是一张小贴纸,压在大贴纸的下沿
  const noteW = areaW - 60;
  const noteF = flowRows([note], noteW - 44, 92, 34 * is, 26, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 24 : 0;
  const bodyH = areaH - (noteH ? noteH - 14 : 0);

  let outline: P[], W: number, H: number, rowsOut: { s: string; cy: number; x: number }[], fs: number;
  if (isBurst) {
    const rx = Math.min(areaW, bodyH * 1.36) / 2 - border, ry = Math.min(bodyH, areaW * 0.92) / 2 - border;
    const inW = rx * 1.38, inH = ry * 1.14;
    const f = flowRows([text], inW, inH, 88 * ts, 30, 1.14);
    fs = f.fs;
    const rows = f.blocks[0] ?? [];
    W = (rx + border) * 2; H = (ry + border) * 2;
    outline = burst(W / 2, H / 2, rx, ry, 15, 0.13, (i) => (kit.rnd(i + 3) - 0.5) * 2);
    const top = H / 2 - (rows.length * fs * 1.14) / 2;
    rowsOut = rows.map((s, i) => ({ s, cy: top + (i + 0.5) * fs * 1.14, x: W / 2 }));
  } else {
    const pad = 26, inW = areaW - (pad + border) * 2;
    const f = flowRows([text], inW, bodyH - border * 2 - 16, 104 * ts, 34, 1.16);
    fs = f.fs;
    const rows = (f.blocks[0] ?? []).map((s) => clipEm(s, inW / fs / 1.04));
    const rh = fs * 1.16 + 14;
    // 末行右边留出翘角的位置,翘起来不盖字
    const widths = rows.map((s, i) => Math.min(inW, emW(s) * fs * 1.04) + pad * 2 + (i === rows.length - 1 ? Math.min(fs * 0.5, areaW - border * 2 - Math.min(inW, emW(s) * fs * 1.04) - pad * 2) : 0));
    const maxW = Math.max(200, ...widths);
    W = maxW + border * 2; H = rows.length * rh + border * 2;
    // 每行错开一点,轮廓才像手剪的,不像一块圆角矩形
    const rect = rows.map((_, i) => {
      const room = maxW - widths[i], off = rows.length > 1 ? (i % 2 ? 0.85 : 0.15) * room : room / 2;
      return { x0: border + off, x1: border + off + widths[i], y0: border + i * rh, y1: border + (i + 1) * rh };
    });
    outline = staircase(rect);
    rowsOut = rows.map((s, i) => ({ s, cy: (rect[i].y0 + rect[i].y1) / 2, x: (rect[i].x0 + rect[i].x1) / 2 - (i === rows.length - 1 ? (widths[i] - Math.min(inW, emW(s) * fs * 1.04) - pad * 2) / 2 : 0) }));
  }
  const d = pathOf(outline);
  const blockH = H + (noteH ? noteH - 14 : 0);
  const toRight = !v && params.position === "right";
  const X = v ? (stage.w - W) / 2 : toRight ? stage.w - W - 56 : 56;
  const Y = v ? 1296 : Math.max(60, 440 - blockH / 2);

  const pop = eBack(prog(t, 0, 0.3));
  const slam = t > 0.3 ? Math.exp(-(t - 0.3) * 9) * Math.sin((t - 0.3) * 30) * 1.4 : 0;
  const rot = kit.rot(toRight ? 2.4 : -2.4, 1, 2);

  // 折线:从右下角往左上走。n 是朝里的法线,dist 是折线离角多远
  const n: P = [-Math.SQRT1_2, v ? Math.SQRT1_2 : -Math.SQRT1_2]; // 竖版从右上角揭,翻起来的角往下,不进脸
  const corner: P = [W, v ? 0 : H];
  const span = (W + H) * Math.SQRT1_2 + 30;
  const rest = Math.min(W, H, fs * 2.2) * (isBurst ? 0.2 : 0.3);
  const lift = eOut(prog(t, 0.34, 0.72)) * (rest + Math.sin(t * 1.9) * 5);
  const peel = Number.isFinite(D) ? eInOut(prog(t, D - 0.36, D - 0.02)) : 0;
  const dist = lift + (span - lift) * peel;
  const P0: P = [corner[0] + n[0] * dist, corner[1] + n[1] * dist];
  const dir: P = [-n[1], n[0]];
  const far = 3000;
  const a: P = [P0[0] + dir[0] * far, P0[1] + dir[1] * far], b: P = [P0[0] - dir[0] * far, P0[1] - dir[1] * far];
  const keepPts: P[] = [a, b, [b[0] + n[0] * far, b[1] + n[1] * far], [a[0] + n[0] * far, a[1] + n[1] * far]];
  const goneD = pathOf([a, b, [b[0] - n[0] * far, b[1] - n[1] * far], [a[0] - n[0] * far, a[1] - n[1] * far]]);
  const dot = P0[0] * n[0] + P0[1] * n[1];
  const m = `matrix(${f2(1 - 2 * n[0] * n[0])} ${f2(-2 * n[0] * n[1])} ${f2(-2 * n[0] * n[1])} ${f2(1 - 2 * n[1] * n[1])} ${f2(2 * dot * n[0])} ${f2(2 * dot * n[1])})`;
  const keepClip = `polygon(${keepPts.map(([x, y]) => `${f2(x)}px ${f2(y)}px`).join(",")})`;
  const glare = prog(t, 0.34, 0.86);
  const noteK = eBack(prog(t, 0.42, 0.68)) * (1 - eInOut(prog(t, D - 0.46, D - 0.26)));

  return (
    <ScrapStage kit={kit} lands="0.30" className="skb-stk">
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={blockH} ways={v ? [] : undefined} bleed={v ? 40 : 0}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: t <= 0 || peel >= 1 ? 0 : 1, transformOrigin: "50% 50%", transform: `scale(${f2(pop)}) rotate(${f2(rot + slam)}deg)` }}>
          <div style={{ position: "absolute", inset: 0, filter: "drop-shadow(0 10px 12px rgba(20,12,4,.42))" }}>
            <div style={{ position: "absolute", inset: 0, clipPath: keepClip }}>
              <svg width={W} height={H} style={{ position: "absolute", overflow: "visible" }} aria-hidden>
                <defs><clipPath id={`${uid}b`}><path d={d} /></clipPath></defs>
                <path d={d} fill={rim} stroke={rim} strokeWidth={(isBurst ? 0 : r * 2) + border * 2} strokeLinejoin="round" />
                <path d={d} fill={color} stroke={color} strokeWidth={isBurst ? 0 : r * 2} strokeLinejoin="round" />
                {glare > 0 && glare < 1 && (
                  <g clipPath={`url(#${uid}b)`}><rect x={f2(-W * 0.5 + glare * W * 2)} y={-H} width={W * 0.16} height={H * 3} fill="#fff" opacity="0.34" transform={`rotate(24 ${f2(W / 2)} ${f2(H / 2)})`} /></g>
                )}
              </svg>
              {rowsOut.map((row, i) => (
                <div key={i} style={{ position: "absolute", left: row.x, top: row.cy, transform: "translate(-50%,-50%)", fontFamily: "var(--skb-display)", fontWeight: 900, fontSize: fs, lineHeight: 1, color: ink, whiteSpace: "nowrap" }}>{row.s}</div>
              ))}
            </div>
          </div>
          {/* 揭起来的那片:同一个轮廓按折线翻过来,看到的是背面的离型纸 */}
          <svg width={W} height={H} style={{ position: "absolute", overflow: "visible", filter: "drop-shadow(-4px -5px 6px rgba(20,12,4,.34))" }} aria-hidden>
            <defs>
              <clipPath id={`${uid}g`}><path d={goneD} /></clipPath>
              <linearGradient id={`${uid}s`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6f4ee" /><stop offset="0.55" stopColor="#d9d6cc" /><stop offset="1" stopColor="#fbfaf6" /></linearGradient>
            </defs>
            <g transform={m}><g clipPath={`url(#${uid}g)`}>
              <path d={d} fill={`url(#${uid}s)`} stroke={`url(#${uid}s)`} strokeWidth={(isBurst ? 0 : r * 2) + border * 2} strokeLinejoin="round" />
            </g></g>
          </svg>
        </div>
        {noteH > 0 && (
          <div className="skb-slip" style={{ position: "absolute", left: toRight ? undefined : Math.max(24 - X, Math.min(18, stage.w - 24 - X - Math.max(...noteRows.map((s) => emW(s))) * noteF.fs * 1.08 - 54)), right: toRight ? 18 : undefined, top: H - 14, fontSize: noteF.fs, opacity: noteK > 0 ? 1 : 0, background: kit.accent2, color: kit.on(kit.accent2), transform: `scale(${f2(Math.max(0, noteK))}) rotate(${f2(kit.rot(toRight ? -1.6 : 1.6, 2, 2))}deg)`, borderRadius: kit.shape === "square" ? 0 : 14, border: `5px solid ${rim}` }}>
            {noteRows.map((s, i) => <div key={i}>{s}</div>)}
          </div>
        )}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapStickerDef: EffectDef<ScrapStickerParams> = {
  id: "scrap-sticker",
  hideControls: ["kInk", "kTexture", "kEdge"],
  addedAt: "2026-11-02",
  name: "ScrapSticker",
  description: "贴纸弹出 · 模切贴纸拍上来,白边贴着字形走,一角真的被揭起来露出离型纸,退场时整张揭走;也有爆炸贴一版",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "verdict",
  holdZone: holdBelowChin,
  demo: { note: "别再绕了" },
  defaults: { ...KIT_DEFAULTS, hand: "", text: "先做对,再做快", note: "", layout: "contour", position: "left", color: "", titleSize: 100, itemSize: 100 },
  controls: [
    { key: "text", label: "结论", type: "text" },
    { key: "note", label: "附言小贴纸(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "轮廓贴(白边贴着字走)", value: "contour" }, { label: "爆炸贴", value: "burst" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    colorControl("color", "贴纸颜色(空 = 跟随)"),
    { key: "titleSize", label: "结论大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "附言大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapSticker,
};
