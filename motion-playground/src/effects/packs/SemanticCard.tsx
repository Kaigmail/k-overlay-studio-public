import type { CSSProperties, ReactNode } from "react";
import type { EffectProps } from "../types";
import { PackShell } from "./shared";
import { parseDataItems, splitItems, stepState, type PackParams } from "./params";
import { clamp, ease, packEase, usePackTime } from "./time";

export type SemanticKind = "compare" | "steps" | "timeline" | "metric" | "bars" | "quote" | "warning" | "formula" | "checklist" | "cycle" | "pyramid" | "balance" | "funnel" | "proscons" | "decision" | "target";

/** Values must come from the editor, never from an illustrative hard-coded chart. */
export function semanticData(items: string) {
  return parseDataItems(items);
}

export function SemanticCard({ params: p, playToken, pack, kind }: EffectProps<PackParams> & { pack: string; kind: SemanticKind }) {
  const time = usePackTime(p, playToken);
  const items = splitItems(p.items);
  const data = semanticData(p.items);
  const animated = p.entrance === "signature";
  const delay = p.variant === "focus" ? .35 : 0;
  const q = animated ? ease((time.t - delay) / 1.5) : 1;
  const active = Math.min(Math.max(0, items.length - 1), Math.floor(time.t / .85));
  const reveal = (i: number): CSSProperties => {
    const n = animated ? packEase(p, (time.t - delay - .18 - i * .2) / .65) : 1;
    return {
      opacity: clamp(n) * (p.variant === "focus" && active !== i ? .42 : 1),
      transform: `translateY(${(1 - n) * 28 * p.motion}px)`,
    };
  };
  const rows = items.map((text, i) => <div className="sem-row" key={i} style={reveal(i)}><b>{String(i + 1).padStart(2, "0")}</b><span>{text}</span></div>);
  let body: ReactNode;
  switch (kind) {
    case "compare":
      body = <div className="sem-compare">{items.slice(0, 2).map((text, i) => <div className="sem-cell" key={i} style={reveal(i)}><b>{i === 0 ? "A" : "B"}</b><p>{text}</p></div>)}<span className="sem-vs">VS</span></div>; break;
    case "steps":
      body = <div className="sem-steps">{items.map((text, i) => { const state=stepState(p,i,time.t,.5+i*.5); return <div className={`sem-step sem-step--${state}`} key={i} style={reveal(i)}><b>{state==="done"?"✓":state==="skip"?"—":i+1}</b><p>{text}</p>{i < items.length - 1 && <i>→</i>}</div>; })}</div>; break;
    case "timeline":
      body = <div className="sem-timeline"><i style={{ transform: `scaleY(${q})` }}/>{rows}</div>; break;
    case "metric": {
      const match = p.number.match(/^([^\d+-]*)([+-]?\d+(?:\.\d+)?)(.*)$/);
      const places = match?.[2].split(".")[1]?.length ?? 0;
      body = <div className="sem-metric"><strong>{match ? `${match[1]}${(Number(match[2]) * q).toFixed(places)}${match[3]}` : p.number}</strong><div className="sem-meter"><i style={{ width: `${clamp(p.progress / 100) * q * 100}%` }}/></div><small>完成比例 {Math.round(clamp(p.progress / 100) * q * 100)}%</small></div>; break;
    }
    case "bars": {
      const max = Math.max(1, ...data.map(d => Math.abs(d.value ?? 0)));
      body = <div className="sem-bars">{data.map((d, i) => {
        const width = Math.abs(d.value ?? 0) / max * q * 50;
        return <div key={i} style={reveal(i)}><div className="sem-bar-label"><span>{d.label}</span><b>{"invalid" in d ? "数值格式错误" : d.value === null ? "—" : `${d.value.toLocaleString()}${d.unit}`}</b></div><div className="sem-meter sem-meter--signed"><i style={{ left: `${d.value !== null && d.value < 0 ? 50 - width : 50}%`, width: `${width}%` }}/></div></div>;
      })}</div>; break;
    }
    case "quote":
      body = <blockquote className="sem-quote" style={reveal(0)}><b aria-hidden="true">“</b>{items[0] ?? p.keyword}<div className="sem-rule" style={{ transform: `scaleX(${q})` }}/></blockquote>; break;
    case "warning":
      body = <div className="sem-warning"><div className="sem-signal" style={{ transform: `scale(${.8 + q * .2})` }}>!</div><div>{rows}</div></div>; break;
    case "formula":
      body = <div className="sem-formula">{items.map((text, i) => <div key={i} style={reveal(i)}>{i > 0 && <b>{(p.formulaOperators ?? "").split("|")[i-1] || (i === items.length - 1 ? "=" : "+")}</b>}<span>{text}</span></div>)}</div>; break;
    case "checklist":
      body = <div className="sem-checklist">{items.map((text, i) => { const state=stepState(p,i,time.t,.5+i*.4); return <div className={`sem-row sem-step--${state}`} key={i} style={reveal(i)}><b className={state==="done"?"is-checked":""}>{state==="done"?"✓":state==="skip"?"—":"·"}</b><span>{text}</span></div>; })}</div>; break;
    case "cycle":
      body = <div className="sem-cycle"><svg viewBox="0 0 600 260" aria-hidden="true"><path d="M160 45 C480 -20 575 90 455 210 C150 290 20 165 130 70" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - q}/><path d="M104 78 L132 67 L132 97"/></svg><div className="sem-cycle-items">{items.map((text, i) => <div className="sem-cell" key={i} style={reveal(i)}><b>{i + 1}</b><p>{text}</p></div>)}</div></div>; break;
    case "pyramid":
    case "funnel":
      body = <div className={`sem-tiers sem-${kind}`}>{items.map((text, i) => <div key={i} style={{ ...reveal(i), width: `${kind === "pyramid" ? 45 + i * 55 / Math.max(1, items.length - 1) : 100 - i * 55 / Math.max(1, items.length - 1)}%` }}><b>{i + 1}</b><span>{text}</span></div>)}</div>; break;
    case "balance":
      body = <div className="sem-balance"><div className="sem-beam" style={{ transform: `rotate(${(clamp(p.progress / 100) - .5) * 24 * q}deg)` }}><div className="sem-rule"/>{items.slice(0, 2).map((text, i) => <div key={i} className="sem-pan" style={reveal(i)}><p>{text}</p></div>)}</div><span className="sem-fulcrum">△</span><small>取舍倾向 {p.progress}%</small></div>; break;
    case "proscons": {
      const positive = p.pros ? splitItems(p.pros) : items.filter((_,i)=>i%2===0);
      const negative = p.cons ? splitItems(p.cons) : items.filter((_,i)=>i%2===1);
      body = <div className="sem-proscons">{[...positive.map(text=>({text,sign:"+"})),...negative.map(text=>({text,sign:"−"}))].map((entry,i)=><div key={i} className="sem-cell" style={reveal(i)}><b>{entry.sign}</b><p>{entry.text}</p></div>)}</div>; break;
    }
    case "decision":
      body = <div className="sem-decision"><div className="sem-question" style={reveal(0)}>{p.keyword}</div><svg viewBox="0 0 600 60" aria-hidden="true"><path d="M300 0 V25 M120 60 V25 H480 V60" pathLength="1" strokeDasharray="1" strokeDashoffset={1-q}/></svg><div className="sem-compare">{items.slice(0, 2).map((text, i) => <div className="sem-cell" key={i} style={reveal(i + 1)}><b>{i === 0 ? "YES" : "NO"}</b><p>{text}</p></div>)}</div></div>; break;
    case "target":
      body = <div className="sem-target"><svg viewBox="0 0 240 240" aria-hidden="true">{[100, 68, 36].map((r, i) => <circle key={r} cx="120" cy="120" r={r} pathLength="1" strokeDasharray="1" strokeDashoffset={1-ease((time.t-i*.2)/.9)}/>)}<path d="M120 120 L208 32 M182 32 H208 V58" pathLength="1" strokeDasharray="1" strokeDashoffset={1-q}/></svg><div>{rows}</div></div>; break;
  }
  return <PackShell params={p} pack={pack} component={`semantic-${kind}`} time={time}>
    <article className={`sem-card sem-kind-${kind}`} style={{ "--sem-depth": `${p.depth}px` } as CSSProperties}>
      {p.decoration && <div className="sem-ornament" aria-hidden="true"/>}
      <header className="sem-header"><span>{p.label}</span><span>{pack === "retro-digital" ? "− □ ×" : pack === "ui-notes" ? "● ● ●" : p.number}</span></header>
      <h2>{p.title}</h2>
      <div className="sem-body">{body}</div>
      <footer>{p.subtitle}</footer>
    </article>
  </PackShell>;
}
