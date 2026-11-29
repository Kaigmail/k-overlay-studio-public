import type { EffectDef, EffectProps } from "../../types";
import { eIn, eOut, f2, polyCss, prog, type Kit, type ScrapHand } from "./kit";
import { SUB_CONTROLS, SUB_DEFAULTS, SUB_FN, SubShell, useSub, type SubLay } from "./subs";

export interface ScrapSubTapeParams extends Record<string, unknown> {
  hand: ScrapHand;
  lines: string;
  charTimes: string;
  titleSize: number;
  y: number;
  __start?: number;
  __end?: number;
}

/** 胶带的两头是被咬断的锯齿 */
function tapeClip(w: number, h: number, seed: number, kit: Kit) {
  const teeth = 7;
  const side = (x: number, dir: number, s: number) => Array.from({ length: teeth + 1 }, (_, i) => [x + (i % 2 ? dir * (5 + kit.rnd(s + i) * 4) : 0), (i / teeth) * h] as [number, number]);
  return polyCss([...side(0, 1, seed), ...side(w, -1, seed + 9).reverse()]);
}

function Strips({ lay, t, kit, gone, onPaper }: { lay: SubLay; t: number; kit: Kit; gone: number; onPaper: boolean }) {
  const dt = t - lay.line.s;
  // 铺满纸时胶带和纸同色,边就虚了:换一卷看得出的颜色
  const bg = lay.gold ? kit.accent : onPaper ? kit.cover : kit.sheet;
  const fg = lay.gold ? kit.onAccent : onPaper ? kit.on(kit.cover) : kit.sheetInk;
  const hot = lay.gold ? kit.readable(kit.accent, kit.accent2, kit.onAccent) : kit.penOnCard;
  return (
    <>
      {lay.rows.map((row, r) => {
        const w = lay.rowEm[r] * lay.fs * 1.08 + lay.fs * 1.3;
        const h = lay.fs * 1.42;
        const k = eOut(prog(dt, r * 0.07, r * 0.07 + 0.2));
        const seed = lay.line.s * 3 + r * 5;
        return (
          <div key={r} className="skb-st-strip" style={{ width: w, height: h, fontSize: lay.fs, marginTop: r ? -2 : 0, opacity: f2(1 - gone), transform: `translateY(${f2(-gone * h * 0.9)}px) rotate(${f2(kit.rot(r % 2 ? 0.5 : -0.6, Math.round(seed), 0.9) - gone * 5)}deg)`, clipPath: `inset(-6px ${f2((1 - k) * 100)}% -6px 0)` }}>
            <div className="skb-st-tape" style={{ background: bg, clipPath: tapeClip(w, h, seed, kit) }} />
            <div className="skb-st-text">
              {row.map((u, j) => (
                <span key={j} style={{ whiteSpace: "pre" }}>
                  {u.chars.map((c) => <span key={c.i} style={{ color: c.kw >= 0 ? hot : fg, opacity: t >= c.at ? 1 : 0.42 }}>{c.ch}</span>)}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}

/** 胶带字幕:每句一段胶带从左边扯出来,字印在上面,念到才印实;重点句换一卷颜色;下一句来时上一段被揭走 */
function ScrapSubTape({ params, playToken }: EffectProps<ScrapSubTapeParams>) {
  const { kit, t, now, place, fade, onPaper } = useSub(params, playToken);
  if (!now) return null;
  const gone = now.prev ? eIn(prog(now.prevDt, 0, 0.16)) : 1;
  return (
    <SubShell params={params} kit={kit} place={place} fade={fade} className="skb-st">
      {now.prev && gone < 1 && (
        <div className="skb-st-old"><Strips lay={now.prev} t={t} kit={kit} gone={gone} onPaper={onPaper} /></div>
      )}
      <div style={{ opacity: f2(now.out) }}>
        <Strips lay={now.lay} t={t} kit={kit} gone={0} onPaper={onPaper} />
      </div>
    </SubShell>
  );
}

export const scrapSubTapeDef: EffectDef<ScrapSubTapeParams> = {
  ...SUB_FN,
  vTier: "still",

  id: "scrap-subtape",
  hideControls: ["kTexture", "kShape", "kEdge"],
  addedAt: "2026-11-01",
  name: "ScrapSubTape",
  description: "胶带字幕 · 每句一段胶带从左扯出,两头咬断的锯齿,念到才印实,重点句换一卷颜色,下一句来时上一段被揭走",
  tags: ["逐条落位"],
  defaults: { ...SUB_DEFAULTS },
  controls: SUB_CONTROLS,
  Component: ScrapSubTape,
};
