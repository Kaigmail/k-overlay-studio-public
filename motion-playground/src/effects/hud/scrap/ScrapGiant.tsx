import { useId } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { CamAvoid, clipEm, colorControl, eBack, eOut, emW, f2, fitBox, frameControls, HandText, KIT_CONTROLS, KIT_DEFAULTS, KitBox, listKeep, polyCss, prog, resolveKit, ScrapStage, tokens, useScrapClock, type Kit } from "./kit";

export interface ScrapGiantParams extends Record<string, unknown> {
  /** 每行一个词,用 | 分开。只有两条纸板,多于两个就分到两条上 */
  items: string;
  note: string;
  /** 版式:上下夹 / 左右竖排夹 / 对角错开 */
  layout: "sandwich" | "side" | "diagonal";
  color: string;
  colorB: string;
  /** 落定后每秒漂移多少 px,0 = 不漂 */
  drift: number;
  /** 字号(%),还是会被画面宽度封顶 */
  size: number;
  /** 字里透出多少后面的画面:100 = 全透,默认只透一点,字才读得清 */
  through: number;
  __start?: number;
  __end?: number;
}

/** 一条镂空纸板:字是刻穿的,透出后面的画面。逐字刻穿,纸板落位后字在洞里反向漂一点 */
function Plate({ id, kit, through, text, x, y, w, h, fs, vert, color, t, at, out, drift: drift0, slide, seed, rot }: {
  id: string; kit: Kit; through: number; text: string; x: number; y: number; w: number; h: number; fs: number; vert: boolean; color: string; t: number; at: number; out: number; drift: number; slide: [number, number]; seed: number; rot: number;
}) {
  const toks = tokens(text);
  const widths = toks.map((c) => Math.max(0.3, emW(c)) * fs);
  const total = vert ? toks.length * fs * 1.04 : widths.reduce((a, b) => a + b, 0);
  let pos = (vert ? h : w) / 2 - total / 2;
  // 竖排漂移不能把字漂出纸板
  const roomV = Math.max(0, (h - total) / 2 - 6);
  const drift = vert ? Math.max(-roomV, Math.min(roomV, drift0)) : drift0;
  // 退场:从来的方向抽回去
  const inK = eOut(prog(t, at - 0.05, at + 0.26)) * (1 - out);
  const mid = fs * 0.36;
  const glyphs = toks.flatMap((c, i) => {
    const size = vert ? fs * 1.04 : widths[i];
    const center = pos + size / 2;
    pos += size;
    if (!c.trim()) return [];
    const k = prog(t, at + 0.12 + i * 0.07, at + 0.4 + i * 0.07);
    if (k <= 0) return [];
    const s = f2(1.35 - 0.35 * eBack(k));
    const cx = vert ? w / 2 : center + drift, cy = vert ? center + drift + mid : h / 2 + mid;
    return [{ i, c, tf: `translate(${f2(cx)} ${f2(cy)}) scale(${s})`, len: emW(c) > 1 ? { textLength: f2(widths[i] * 0.98), lengthAdjust: "spacingAndGlyphs" as const } : {} }];
  });
  return (
    <svg className="skb-giant-plate" data-drag-x="boxDX" data-drag-y="boxDY" width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ left: x, top: y, transform: `translate(${f2((1 - inK) * slide[0])}px,${f2((1 - inK) * slide[1])}px) rotate(${f2(rot)}deg)`, opacity: inK > 0 ? 1 : 0 }} aria-hidden>
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={w} height={h}>
          <rect width={w} height={h} fill="#fff" />
          {glyphs.map((g) => <text key={g.i} x={0} y={0} fontSize={fs} textAnchor="middle" fill="#000" transform={g.tf} {...g.len}>{g.c}</text>)}
        </mask>
        <linearGradient id={`${id}-lit`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.22" /><stop offset="0.4" stopColor="#fff" stopOpacity="0" /><stop offset="0.94" stopColor="#000" stopOpacity="0.06" /><stop offset="1" stopColor="#000" stopOpacity="0.22" /></linearGradient>
      </defs>
      <g mask={`url(#${id})`}><path d={`M${polyCss(kit.tornRect(w, h, seed, 5, 22)).slice(8, -1).replace(/px/g, "").replace(/,/g, " L")}Z`} fill={color} /><rect width={w} height={h} fill={`url(#${id}-lit)`} /></g>
      {/* 洞里铺一层半透明的纸:后面的画面还透得出来,但字不会和人混成一片 */}
      {through < 100 && glyphs.map((g) => <text key={g.i} x={0} y={0} fontSize={fs} textAnchor="middle" fill={kit.on(color)} fillOpacity={f2((100 - through) / 100)} stroke={kit.on(color)} strokeWidth={Math.max(2, fs * 0.012)} transform={g.tf} {...g.len}>{g.c}</text>)}
    </svg>
  );
}

/** 镂空巨字:上下两条彩纸板贴边滑进来,字是刻穿的,透过字能看到后面的人。不盖脸 */
function ScrapGiant({ params, playToken }: EffectProps<ScrapGiantParams>) {
  const stage = useStageSize();
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { t, exit } = useScrapClock(params, playToken);
  const kit = resolveKit(params);
  // 只有两条纸板:词多了分到两条上,一个都不丢
  const words = listKeep(params.items, 6);
  const upper = Math.ceil(words.length / 2);
  const top = words.slice(0, upper).join("·"), bottom = words.slice(upper).join("·");
  const layout = params.layout || "sandwich";
  const h = stage.w > stage.h;
  const size = (Number(params.size) || 100) / 100;
  const diag = layout === "diagonal";
  const side = layout === "side";
  const usable = stage.w - 120;
  const through = Number.isFinite(Number(params.through)) ? Number(params.through) : 25;
  // 横版默认字高压到 170:纸板只占头顶和胸前,不压刘海
  const fit = (s: string) => Math.max(64, Math.min((h ? 170 : 200) * size * (diag ? 0.8 : 1), Math.floor(usable / Math.max(1, emW(s)))));
  // 字号到底还放不下才截断,截断要看得出来
  const shorten = (s: string, fs: number) => clipEm(s, usable / fs);
  const shortenV = (s: string, fs: number) => { const tk = tokens(s), max = Math.floor(colRoom / fs / 1.04); return tk.length <= max ? s : `${tk.slice(0, max - 1).join("")}…`; };
  const colRoom = stage.h - (h ? 120 : 560);
  const colFs = (s: string) => Math.max(64, Math.min((h ? 190 : 150) * size, Math.floor(colRoom / Math.max(1, tokens(s).length) / 1.04)));
  const drift = Math.min(60, (Number(params.drift) || 0) * Math.max(0, t - 0.5));
  const out = exit(0.28);
  const colorT = params.color || kit.accent2;
  const colorB = params.colorB || kit.accent;
  const pad = 56;
  const plates = (s: string, i: number) => {
    if (!s) return null;
    const first = i === 0;
    const at = first ? 0.05 : 0.3;
    const color = first ? colorT : colorB;
    if (side) {
      const fs = colFs(s);
      const w = fs * 1.34, H = stage.h - (h ? 60 : 460);
      return <Plate through={through} id={`${id}c${i}`} kit={kit} text={shortenV(s, fs)} x={first ? (h ? 30 : 8) : stage.w - w - (h ? 30 : 8)} y={h ? 30 : 190} w={w} h={H} fs={fs} vert color={color} t={t} at={at} out={out} drift={first ? -drift * 0.4 : drift * 0.4} slide={[first ? -w - 60 : w + 60, 0]} seed={3 + i * 9} rot={kit.rot(first ? 0.5 : -0.5, i + 1, 1)} />;
    }
    // 横版上面这条压到发际线之上(窄),重量放胸前那条;竖版在脸上方
    const fs = h && first && !diag ? Math.min(fit(s), 92) : fit(s);
    const H = fs * 1.3;
    const yT = h ? -12 : 30;
    const yB = stage.h - H - (h ? -8 : 320);
    if (diag) {
      const w = Math.min(stage.w - 40, emW(s) * fs + pad * 2);
      return <Plate through={through} id={`${id}d${i}`} kit={kit} text={shorten(s, fs)} x={first ? 24 : stage.w - w - 24} y={first ? yT + 10 : yB - 10} w={w} h={H} fs={fs} vert={false} color={color} t={t} at={at} out={out} drift={first ? -drift * 0.4 : drift * 0.4} slide={[first ? -w - 80 : w + 80, 0]} seed={3 + i * 9} rot={kit.rot(first ? -3 : 2.4, i + 1, 1.6)} />;
    }
    return <Plate through={through} id={`${id}s${i}`} kit={kit} text={shorten(s, fs)} x={-20} y={first ? yT : yB} w={stage.w + 40} h={H} fs={fs} vert={false} color={color} t={t} at={at} out={out} drift={first ? -drift : drift} slide={[first ? -stage.w - 80 : stage.w + 80, 0]} seed={3 + i * 9} rot={kit.rot(first ? -0.7 : 0.7, i + 1, 1)} />;
  };
  const note = (params.note ?? "").trim();
  const noteW = h ? 520 : 620;
  const noteFs = fitBox(note, noteW - 44, 130, h ? 46 : 50, 32);
  const anchorH = fit(top) * 1.3;
  const noteStyle = side
    ? { left: (stage.w - noteW) / 2, bottom: h ? 60 : 360 }
    : h ? { right: 70, top: 22 + anchorH + 18 } : { right: 40, top: stage.h - anchorH - 320 + anchorH + 18 };
  return (
    <ScrapStage kit={kit} lands="0.45,0.7" className="skb-giant">
      <CamAvoid params={params} stage={stage} fit={false} box={{ x: 0, y: 0, w: stage.w, h: stage.h }}>
        <KitBox params={params}>
          {plates(top, 0)}
          {plates(bottom, 1)}
          {note && (
            <div className="skb-giant-note" style={{ ...noteStyle, maxWidth: noteW, fontSize: noteFs, opacity: t > 0.7 ? 1 : 0, transform: `translateY(${f2(out * 700)}px) rotate(${f2(kit.rot(-1.6, 5) + out * 14)}deg)` }}>
              <HandText text={clipEm(note, 40)} t={t} at={0.75} step={0.03} rise={5} />
            </div>
          )}
        </KitBox>
      </CamAvoid>
    </ScrapStage>
  );
}

export const scrapGiantDef: EffectDef<ScrapGiantParams> = {
  id: "scrap-giant",
  addedAt: "2026-11-01",
  name: "ScrapGiant",
  description: "镂空巨字 · 两条彩纸板贴边滑进来,字是刻穿的,字里隐约透出后面的人,不盖脸",
  tags: ["聚散飞行"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "keyword",
  defaults: { ...KIT_DEFAULTS, items: "这件事|很重要", note: "", layout: "sandwich", color: "", colorB: "", drift: 6, size: 100, through: 25 },
  controls: [
    { key: "items", label: "关键词(多于两个分到两条纸板上)", type: "text", list: { max: 6 } },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "上下夹人", value: "sandwich" }, { label: "左右竖排", value: "side" }, { label: "对角错开", value: "diagonal" }] },
    colorControl("color", "第一条颜色(空 = 跟随)"),
    colorControl("colorB", "第二条颜色(空 = 跟随)"),
    { key: "size", label: "字的大小", type: "range", min: 50, max: 180, step: 1, unit: "%" },
    { key: "through", label: "字里透出多少画面(100 = 全透)", type: "range", min: 0, max: 100, step: 5, unit: "%" },
    { key: "drift", label: "漂移速度", type: "range", min: 0, max: 30, step: 1, unit: "px/s" },
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapGiant,
};
