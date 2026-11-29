import type { CSSProperties, ReactNode } from "react";
import type { EffectProps } from "../types";
import { offsetVars } from "../hud/accent";
import type { PackParams } from "./params";
import { clamp, packEase, type usePackTime } from "./time";

export function PackShell({ params: p, pack, component, time, children }: {
  params: PackParams; pack: string; component: string; time: ReturnType<typeof usePackTime>; children: ReactNode;
}) {
  const movement = packEase(p, time.t / (pack === "editorial" ? .85 : .6));
  const enter = clamp(movement);
  const rise = p.entrance === "rise" ? (1 - movement) * 44 * p.motion : 0;
  const springScale = p.easing === "spring" ? 1 - (1-movement)*.06*p.motion : 1;
  const exitY = p.exit === "slide" ? (1 - time.out) * -55 * p.motion : 0;
  const exitScale = p.exit === "shrink" ? 1 - (1 - time.out) * .15 * p.motion : 1;
  const style = { ...offsetVars(p), "--sp-ink": p.color, "--sp-accent": p.accentColor,
    "--sp-bg": p.background, "--sp-font": `${p.fontSize}px`, "--sp-blur": `${p.blur}px`,
    "--sp-alpha": p.glassAlpha * (pack === "liquid-glass" && p.variant === "clear" ? .4 : 1), "--sp-radius": `${p.borderRadius ?? p.radius}px`,
    "--sp-img-fit": p.imageFit ?? "cover", "--sp-focus-x": `${p.focusX ?? 50}%`, "--sp-focus-y": `${p.focusY ?? 50}%` } as CSSProperties;
  return <div className={`hud hud-anchor hud-anchor--${p.position} is-in sp-root sp-${pack}`}
    data-pack={pack} data-component={component} data-variant={p.variant} data-surface={p.surface ? "1" : "0"}
    data-minimal={p.__minimalMode ? "1" : undefined} style={style}>
    <div className="sp-motion" style={{ opacity: enter * time.out * p.opacity,
      transform: `translateY(${rise + exitY}px) rotate(${p.rotation ?? 0}deg) scale(${exitScale*springScale})` }}>
      {children}
    </div>
  </div>;
}

export function Highlight({ text, keyword }: { text: string; keyword: string }) {
  if (!keyword || !text.includes(keyword)) return <>{text}</>;
  const index = text.indexOf(keyword);
  return <>{text.slice(0, index)}<mark>{keyword}</mark>{text.slice(index + keyword.length)}</>;
}
export type PackProps = EffectProps<PackParams> & { component: string };
