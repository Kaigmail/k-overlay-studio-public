import { PackShell, type PackProps } from "./shared";
import { usePackTime, ease, pop } from "./time";
import { splitItems } from "./params";

export function LiquidGlass({ params: p, playToken, component }: PackProps) {
  const time = usePackTime(p, playToken);
  const q = p.entrance === "signature" ? pop(time.t/.95) : 1;
  const drift = Math.sin(time.t * 1.5) * 5 * p.motion;
  const items = splitItems(p.items);
  return <PackShell params={p} pack="liquid-glass" component={component} time={time}>
    <div className={`lg-composition lg-component-${component}`} style={{ transform: `translateY(${(1-q)*42*p.motion+drift}px) scale(${1-(1-q)*.08*p.motion})` }}>
      {component === "panel" && p.variant === "stack" && p.decoration && <><div className="lg-stack lg-material"/><div className="lg-stack lg-stack-second lg-material"/></>}
      {component === "orb" ? <div className="lg-orb-layout">
        <div className={`lg-orb lg-material ${p.variant}`}>
          {p.decoration && <><div className="lg-orbit" style={{transform:`rotate(${time.t*12}deg)`}}/><div className="lg-orbit orbit-second"/></>}
          <span>{p.number}</span>
        </div><div className="sp-eyebrow">{p.label}</div><h2>{p.title}</h2><p>{p.subtitle}</p>
      </div> : component === "tag" ? <div className="lg-tags">
        {(p.variant === "chips" ? items : [p.title]).map((item,i) => <div key={i} className="lg-material lg-tag" style={{ opacity: p.entrance === "signature" ? ease((time.t-i*.15)/.55) : 1 }}>
          {p.decoration && <span className="lg-status-dot"/>}<span>{item}</span>
        </div>)}
      </div> : component === "button" ? <div className={`lg-material lg-button ${p.variant}`} role="img" aria-label={p.title}>
        {p.decoration && <span className="lg-button-icon" aria-hidden="true">↗</span>}<span>{p.title}</span>
      </div> : <section className="lg-material lg-main">
        <header className="lg-toolbar"><span className="lg-mini-label">{p.label}</span>{p.decoration && <span className="lg-menu" aria-hidden="true">•••</span>}</header>
        <h2>{p.title}</h2><p className="lg-subtitle">{p.subtitle}</p>
        {component === "panel" ? <div className="lg-grid">{items.map((item,i) => <div className="lg-cell" key={i} style={{ opacity: p.entrance === "signature" ? ease((time.t-.2-i*.14)/.7) : 1 }}><span>{String(i+1).padStart(2,"0")}</span><p>{item}</p></div>)}</div>
          : <div className="lg-stat"><strong>{p.number}</strong><span>{items[0]}</span>{p.decoration && <svg viewBox="0 0 200 70" aria-hidden="true"><path d="M4 62L36 49L62 53L95 26L123 33L159 9L196 4" pathLength="1" strokeDasharray="1" strokeDashoffset={1-ease((time.t-.25)/1)}/></svg>}</div>}
        {p.decoration && <div className="lg-bottom-line"/>}
      </section>}
    </div>
  </PackShell>;
}
