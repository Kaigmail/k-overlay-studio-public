import { PackShell, Highlight, type PackProps } from "./shared";
import { usePackTime, ease, packEase } from "./time";
import { Texture } from "./Elements";
import { splitItems } from "./params";

export function Brutalist({ params:p, playToken, component }: PackProps) {
  const time=usePackTime(p,playToken), t=time.t, q=p.entrance==="signature"?packEase(p,t/.42):1;
  return <PackShell params={p} pack="brutalist" component={component} time={time}>
    <article className={`bz-poster bz-component-${component}`} style={{transform:`scale(${1+(1-q)*.18*p.motion}) rotate(${(1-q)*-4*p.motion}deg)`}}>
      <header><span>{p.label}</span><span>{p.number}</span></header>
      {component==="stamp"?<div className="bz-stamp" style={{transform:`rotate(${p.variant==="urgent"?-8:5}deg)`}}>{p.title}</div>:<h2><Highlight text={p.title} keyword={p.keyword}/></h2>}
      {component==="tear"&&p.decoration&&<div className="bz-rip" style={{transform:`scaleX(${ease(t/.6)})`}}/>}
      {component==="poster"&&<div className="bz-manifesto">{splitItems(p.items).map((item,i)=><div key={i} style={{opacity:p.entrance==="signature"?ease((t-.15-i*.12)/.35):1}}><b>0{i+1}</b>{item}</div>)}</div>}
      <footer><p>{p.subtitle}</p>{p.decoration&&<span className="bz-cross" aria-hidden="true">✳</span>}</footer>
      {p.decoration&&<div className="bz-barcode" aria-hidden="true"/>}
      <Texture strength={p.texture} t={component==="xerox"?t*.25:0} kind="xerox"/>
    </article>
  </PackShell>;
}
