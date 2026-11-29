import type { EffectDef, EffectProps } from "../../types";
import { cl, f2, prog, type ScrapHand } from "./kit";
import { SUB_CONTROLS, SUB_DEFAULTS, SUB_FN, SubShell, useSub } from "./subs";

export interface ScrapSubHandParams extends Record<string, unknown> {
  hand: ScrapHand;
  lines: string;
  charTimes: string;
  titleSize: number;
  y: number;
  __start?: number;
  __end?: number;
}

const WRITE = 0.1; // 一个字写多久

/** 手写字幕:笔尖跟着口播一个字一个字写出来,关键词写完补一道下划线,底下是铅笔打的一条行线 */
function ScrapSubHand({ params, playToken }: EffectProps<ScrapSubHandParams>) {
  const { kit, t, now, place, fade, onPaper } = useSub(params, playToken);
  if (!now) return null;
  const { lay, out, dt } = now;
  const ink = lay.gold ? kit.penOnCard : kit.sheetInk;
  const atOf = (i: number) => lay.line.chars[i]?.at ?? lay.line.s;
  // 笔尖停在最后一个开始写的字上;念完这句就收笔
  let head = -1;
  lay.line.chars.forEach((c, i) => { if (t >= c.at) head = i; });
  const writing = t < atOf(lay.line.chars.length - 1) + WRITE + 0.25;
  return (
    <SubShell params={params} kit={kit} place={place} fade={fade} className="skb-sh">
      <div data-paper={onPaper || undefined} style={{ opacity: f2(out), ["--skb-halo" as string]: kit.sheet }}>
        {lay.rows.map((row, r) => (
          <div key={r} className="skb-sh-row" style={{ fontSize: lay.fs }}>
            {/* 铅笔行线:这行开写时一笔拉出来 */}
            <svg className="skb-sh-rule" viewBox="0 0 100 6" preserveAspectRatio="none" style={{ clipPath: `inset(-4px ${f2((1 - prog(dt, 0, 0.26)) * 100)}% -4px 0)` }} aria-hidden>
              <path d="M0 3c20-2 38 2 60 0s30-1 40 0" style={{ fill: "none", stroke: onPaper ? kit.sheetInk : kit.sheet, strokeWidth: onPaper ? 2.5 : 6, strokeLinecap: "round", vectorEffect: "non-scaling-stroke", opacity: onPaper ? 0.4 : 1 }} />
            </svg>
            {row.map((u, j) => {
              const a1 = u.chars[u.chars.length - 1].at + WRITE;
              return (
                <span key={j} className="skb-sh-unit" style={{ color: ink }}>
                  {u.chars.map((c) => {
                    const k = cl((t - c.at) / WRITE);
                    return (
                      <span key={c.i} className="skb-sh-ch" style={{ color: c.kw >= 0 ? kit.penOnCard : undefined, opacity: k > 0 ? 1 : 0, clipPath: k < 1 ? `inset(-14px ${f2((1 - k) * 100)}% -14px -14px)` : undefined }}>
                        {c.ch === " " ? " " : c.ch}
                        {c.i === head && writing && <i className="skb-sh-nib" style={{ background: kit.penOnCard }} />}
                      </span>
                    );
                  })}
                  {u.kw >= 0 && (
                    <svg className="skb-sh-under" viewBox="0 0 100 10" preserveAspectRatio="none" style={{ clipPath: `inset(-6px ${f2((1 - prog(t, a1, a1 + 0.2)) * 100)}% -6px 0)` }} aria-hidden>
                      <path d="M1 6c18-5 34 3 50 0s32-3 48 0" style={{ fill: "none", stroke: kit.penOnCard, strokeWidth: 5, strokeLinecap: "round", vectorEffect: "non-scaling-stroke" }} />
                    </svg>
                  )}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </SubShell>
  );
}

export const scrapSubHandDef: EffectDef<ScrapSubHandParams> = {
  ...SUB_FN,
  vTier: "still",

  id: "scrap-subhand",
  hideControls: ["kDisplay", "kTexture", "kShape", "kEdge", "kTilt", "seed"],
  addedAt: "2026-11-01",
  name: "ScrapSubHand",
  description: "手写字幕 · 笔尖跟着口播逐字写出,关键词写完补一道下划线,底下一条铅笔行线",
  tags: ["生长描画"],
  defaults: { ...SUB_DEFAULTS },
  controls: SUB_CONTROLS,
  Component: ScrapSubHand,
};
