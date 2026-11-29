import type { CSSProperties } from "react";
import { PackShell, Highlight, type PackProps } from "./shared";
import { usePackTime, ease, pop } from "./time";

export function Kinetic({ params: p, playToken, component }: PackProps) {
  const time = usePackTime(p, playToken);
  const t = time.t;
  const active = p.entrance === "signature";
  const q = active ? ease(t / .7) : 1;
  const m = p.motion;
  const words = Array.from(p.title);
  // Keep a long sentence's reveal inside its own card; do not lose the last characters on short cards.
  const step = Math.min(p.stagger, Math.max(0, (time.duration * time.speed * .55 - .5) / Math.max(1, words.length - 1)));
  const rawKeywordAt = p.keyword ? p.title.indexOf(p.keyword) : -1;
  const keywordAt = rawKeywordAt < 0 ? -1 : Array.from(p.title.slice(0, rawKeywordAt)).length;
  // Keep closing punctuation attached to the previous character, even while each glyph animates.
  const groups: { char: string; i: number }[][] = [];
  words.forEach((char, i) => {
    if (/[，。！？、；：,.!?;:…）】」”]/.test(char) && groups.length && groups.at(-1)![0].char !== "\n") groups.at(-1)!.push({ char, i });
    else groups.push([{ char, i }]);
  });
  const titleStyle: CSSProperties = {};
  if (component === "keyword") titleStyle.transform = `scale(${1 - (1 - pop(active ? t / .7 : 1)) * .28 * m})`;
  if (component === "stretch") titleStyle.transform = p.variant === "compress"
    ? `scale(${1 + (1 - q) * .36 * m}, ${1 - (1 - q) * .55 * m})`
    : `scale(${1 - (1 - q) * .45 * m}, ${1 + (1 - q) * .5 * m})`;
  if (component === "slide") titleStyle.transform = `translateX(${(1 - q) * (p.variant === "right" ? 190 : -190) * m}px)`;
  if (component === "rotate") titleStyle.transform = `rotate(${(1 - q) * -14 * m}deg)`;
  if (component === "hero") titleStyle.transform = `scale(${1 + (1 - q) * .5 * m})`;
  const perChar = ["reveal", "bounce", "rotate"].includes(component);
  return <PackShell params={p} pack="kinetic" component={component} time={time}>
    <section className={`kt-composition kt-${component}`}>
      <div className="sp-eyebrow"><span>{p.label}</span>{p.decoration && <span aria-hidden="true">↗</span>}</div>
      {component === "hero" && p.variant === "outline" && p.decoration && <div className="kt-echo" aria-hidden="true">{p.title}</div>}
      <div className="kt-title" style={titleStyle} aria-label={p.title}>
        {perChar ? groups.map((group, groupIndex) => group[0].char === "\n" ? <br key={groupIndex}/> : <span className="kt-char-group" key={groupIndex}>{group.map(({ char, i }) => {
          const v = active ? (t - i * step) / .55 : 1;
          const e = ease(v), b = pop(v);
          const emphasized = keywordAt >= 0 && i >= keywordAt && i < keywordAt + Array.from(p.keyword).length;
          const y = component === "bounce" ? (1 - b) * (p.variant === "wave" && i % 2 ? -85 : 85)
            : component === "reveal" && p.variant === "type" ? 0 : (1 - e) * 48;
          const rotate = component === "rotate" ? (p.variant === "scatter" ? (i % 2 ? 24 : -24) * (1-e) : (i % 2 ? 5 : -5) * e) : 0;
          return <span key={i} className={emphasized ? "kt-emphasis" : ""} style={{
            opacity: component === "reveal" && p.variant === "type" ? (v > 0 ? 1 : 0) : e,
            transform: `translateY(${y*m}px) rotate(${rotate*m}deg) scale(${component === "bounce" ? 1-(1-b)*.2*m : 1})`,
          }}>{char === " " ? "\u00a0" : char === "\n" ? <br/> : char}</span>;
        })}</span>) : <Highlight text={p.title} keyword={p.keyword}/>}
      </div>
      {component === "focus" && p.decoration && <div className={`kt-focus-line ${p.variant}`} style={{ transform: `scaleX(${ease((t-.2)/.7)})` }} />}
      <div className="kt-footer"><p>{p.subtitle}</p>{p.decoration && <svg viewBox="0 0 70 30" aria-hidden="true"><path d="M0 15H66M52 1L66 15L52 29"/></svg>}</div>
    </section>
  </PackShell>;
}
