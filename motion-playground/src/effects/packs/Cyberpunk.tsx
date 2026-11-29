import type { ReactNode } from "react";
import { PackShell, type PackProps } from "./shared";
import { usePackTime, ease, packEase, clamp } from "./time";
import { parseDataItems, splitItems, stepState } from "./params";
import { Picture } from "./Elements";

const coords = [[140,90],[455,55],[610,210],[310,260]];
const route = [[110,145],[220,145],[220,125],[480,125],[480,150],[600,150]];
function routePoint(progress: number) {
  let remaining = clamp(progress) * 535;
  for (let i=1; i<route.length; i++) {
    const [x,y]=route[i-1], [nx,ny]=route[i], length=Math.abs(nx-x)+Math.abs(ny-y);
    if (remaining<=length) return [x+(nx-x)*remaining/length,y+(ny-y)*remaining/length];
    remaining-=length;
  }
  return route[route.length-1];
}
export function Cyberpunk({ params:p, playToken, component }:PackProps) {
  const time=usePackTime(p,playToken), t=time.t;
  const minimal=p.__minimalMode===true;
  const q=(delay=0)=>p.entrance==="signature"?clamp(packEase(p,(t-delay)/.8)):1;
  const lift=(i=0)=>({opacity:q(i*.14),transform:`translateX(${(1-q(i*.14))*24*p.motion}px)`});
  const list=splitItems(p.items), alt=p.variant, progress=clamp(p.progress/100)*ease(t/2);
  const nodes=coords.slice(0,list.length), marker=routePoint(q(.15));
  const header=minimal?null:<div className="cyp-header"><span><i/> {p.label}</span><span>{p.number}</span></div>;
  const footer=<p className="cyp-caption">{p.subtitle}</p>;
  const sweep=p.motion===0?.5:(t*.24)%1;
  let content:ReactNode;
  switch(component) {
    case "neon": content=<div className={`cyp-neon cyp-v-${alt}`}><small>{p.label}</small><div className="cyp-neon-title" style={{transform:`skewX(${alt==="split"?(1-q())*12*p.motion:0}deg)`}}><h2>{p.title}</h2>{p.decoration&&<h2 aria-hidden className="cyp-neon-echo" style={{clipPath:`inset(${20+Math.floor(t*6)%5*10}% 0 35% 0)`,transform:`translateX(${(1-q())*22*p.motion}px)`}}>{p.title}</h2>}</div>{footer}{!minimal&&p.decoration&&<div className="cyp-neon-rule" style={{transform:`scaleX(${q(.2)})`}}/>}</div>;break;
    case "terminal": content=<>{header}<div className={`cyp-terminal cyp-v-${alt}`}><h2>{p.title}</h2>{list.map((item,i)=>{const n=clamp((t-i*.38)/.8);return <div key={i} style={{opacity:q(i*.2)}}><b>{alt==="decrypt"?`[${String(i+1).padStart(2,"0")}]`:"❯"}</b><span>{Array.from(item).map((c,j)=>j/Math.max(item.length,1)<n?c:alt==="decrypt"?String.fromCharCode(65+(j*13+Math.floor(t*14))%26):"").join("")}<i className="cyp-caret" style={{opacity:Math.floor(t*3)%2?.25:1}}/></span><small>{n===1?"OK":"…"}</small></div>;})}</div>{footer}</>;break;
    case "alert": content=<>{header}<div className={`cyp-alert cyp-v-${alt}`}><b className="cyp-alert-icon" style={{transform:`scale(${1+(1-q())*.5*p.motion})`}}>!</b><div><small>{p.subtitle}</small><h2>{p.title}</h2></div></div>{p.decoration&&<div className="cyp-hazard" style={{backgroundPositionX:`${t*20*p.motion}px`}}/>}</>;break;
    case "identity": content=<>{header}<div className={`cyp-identity cyp-v-${alt}`}><div className="cyp-portrait"><Picture src={p.img1} start={p.__start}/>{p.decoration&&<i className="cyp-scanline" style={{top:`${sweep*100}%`}}/>}{alt==="reticle"&&<b className="cyp-reticle">+</b>}</div><div data-small-text="footer"><h2>{p.title}</h2>{footer}<div className="cyp-id-fields">{list.map((item,i)=><p key={i} style={lift(i)}><small>0{i+1}</small>{item}</p>)}</div></div></div></>;break;
    case "target": content=<>{header}<div className={`cyp-target cyp-v-${alt}`}><svg viewBox="0 0 300 300" style={{transform:`scale(${1+(1-q())*.8*p.motion})`}}><path d="M40 95V40H95 M205 40H260V95 M260 205V260H205 M95 260H40V205"/>{alt==="scope"?<><circle cx="150" cy="150" r="80"/><path d="M150 15V80 M150 220V285 M15 150H80 M220 150H285"/></>:<><path d="M90 150H210 M150 90V210"/><circle cx="150" cy="150" r="12"/></>}</svg><div><small>{p.subtitle}</small><h2>{p.title}</h2></div></div></>;break;
    case "radar": content=<>{header}<div className={`cyp-radar-layout cyp-v-${alt}`}><div className="cyp-radar"><svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="136"/><circle cx="150" cy="150" r="90"/><circle cx="150" cy="150" r="44"/><path d="M150 14V286 M14 150H286"/>{[0,1,2,3].map(i=><circle key={i} className="cyp-radar-dot" cx={65+i*48} cy={80+(i*47)%145} r="5" style={{opacity:.3+.7*Math.abs(Math.sin(t*p.motion-i))}}/>)}</svg><i style={{transform:`rotate(${t*55*p.motion}deg)`}}/></div><div><h2>{p.title}</h2>{footer}{list.map((item,i)=><p className="cyp-readout" key={i} style={lift(i)}><b>0{i+1}</b>{item}</p>)}</div></div></>;break;
    case "energy": content=<>{header}<h2>{p.title}</h2><div className={`cyp-energy cyp-v-${alt}`}><strong>{Math.round(progress*100)}<small>%</small></strong>{alt==="arc"?<svg viewBox="0 0 300 175"><path d="M25 150A125 125 0 0 1 275 150"/><path className="cyp-arc-value" d="M25 150A125 125 0 0 1 275 150" pathLength="1" strokeDasharray="1" strokeDashoffset={1-progress}/></svg>:<div className="cyp-energy-bars">{Array.from({length:20},(_,i)=><i key={i} style={{opacity:progress*20>i?1:.12}}/>)}</div>}</div>{footer}</>;break;
    case "data": content=<>{header}<h2>{p.title}</h2><div className={`cyp-data cyp-v-${alt}`}>{parseDataItems(p.items).map((item,i,entries)=>{
      const rawMax=Math.max(1,...entries.filter(entry=>entry.unit!=="%").map(entry=>entry.value ?? 0));
      const n=item.value===null?0:clamp(item.value/(item.unit==="%"?100:rawMax));
      const amount=n*q(i*.12);
      return <div key={i}><div className="cyp-data-track"><i style={alt==="vertical"?{height:`${amount*100}%`}:{width:`${amount*100}%`}}/></div><span>{item.label}<small>{"invalid" in item?"数值格式错误":item.value===null?"—":`${item.value.toLocaleString()}${item.unit}`}</small></span></div>;
    })}</div>{footer}</>;break;
    case "network": content=<>{header}<h2>{p.title}</h2><div className={`cyp-network cyp-v-${alt}`}><svg viewBox="0 0 740 330"><g style={{opacity:q(.2)}}>{nodes.map(([x,y],i)=><path key={i} d={alt==="hub"?`M370 165L${x} ${y}`:`M${x} ${y}L${nodes[(i+1)%nodes.length][0]} ${nodes[(i+1)%nodes.length][1]}`}/>)}{alt==="hub"&&<circle cx="370" cy="165" r="26"/>}</g></svg>{list.map((item,i)=><div key={i} style={{left:`${coords[i][0]/740*100}%`,top:`${coords[i][1]/330*100}%`,opacity:q(i*.15)}}><i/><span>{item}</span></div>)}</div>{footer}</>;break;
    case "flow": content=<>{header}<h2>{p.title}</h2><div className={`cyp-flow cyp-v-${alt}`}>{list.map((item,i)=><div key={i} style={lift(i)}><b>{String(i+1).padStart(2,"0")}</b><span>{item}</span>{i<list.length-1&&<i>{alt==="stack"?"↓":"→"}</i>}</div>)}</div>{footer}</>;break;
    case "hologram": content=<div className={`cyp-hologram cyp-v-${alt}`} style={{transform:`perspective(1200px) rotateY(${alt==="tilt"?-8:0}deg) translateY(${Math.sin(t*1.4)*5*p.motion}px)`}}>{header}<h2>{p.title}</h2>{footer}<div className="cyp-holo-info">{list.map((item,i)=><div key={i} style={lift(i)}><b>/{i+1}</b>{item}</div>)}</div>{p.decoration&&<div className="cyp-holo-base"/>}</div>;break;
    case "access": content=<>{header}<div className={`cyp-access cyp-v-${alt}`} data-small-text="footer"><div className="cyp-lock" style={{transform:`translateY(${(1-q())*-30*p.motion}px)`}}><i style={{transform:`translateY(${-ease((t-.6)/.5)*(alt==="granted"?18:0)}px)`}}/><b>{alt==="granted"?"✓":"×"}</b></div><h2>{p.title}</h2>{footer}<div className="cyp-access-track"><i style={{width:`${ease(t/1.3)*100}%`}}/></div></div></>;break;
    case "map": content=<>{header}<h2>{p.title}</h2><div className={`cyp-map cyp-v-${alt}`}><svg viewBox="0 0 740 290"><path className="cyp-map-blocks" d="M40 35H200V110H40Z M250 30H440V85H250Z M500 35H700V125H500Z M60 175H270V260H60Z M340 140H460V245H340Z M535 180H680V260H535Z"/><path className="cyp-map-route" d={alt==="route"?"M110 145H220V125H480V150H600":"M370 0V290 M0 145H740"} pathLength="1" strokeDasharray="1" strokeDashoffset={1-q(.15)}/><circle cx={alt==="route"?marker[0]:370} cy={alt==="route"?marker[1]:145} r="12"/></svg><span>{p.subtitle}</span>{p.decoration&&<i className="cyp-scanline" style={{top:`${sweep*100}%`}}/>}</div></>;break;
    case "spectrum": content=<>{header}<h2>{p.title}</h2><div className={`cyp-spectrum cyp-v-${alt}`}>{Array.from({length:38},(_,i)=>{const level=.15+.85*Math.abs(Math.sin(i*.65+t*2*p.motion)*Math.cos(i*.2-t*p.motion));return <i key={i} style={{height:`${level*180*q(i*.008)}px`,...(alt==="mirror"?{transform:`scaleY(${i%2?1:-1})`}:{})}}/>;})}</div>{footer}</>;break;
    default: content=<>{header}<div className={`cyp-mission cyp-v-${alt}`}><div className="cyp-mission-title"><b>{p.number}</b><div><small>{p.subtitle}</small><h2>{p.title}</h2></div></div><div className="cyp-objectives">{list.map((item,i)=>{const state=(p.stepStates??"").split("|")[i]||"auto";const shown=state==="auto"&&!p.stepTimes?.trim()?(progress*list.length>=i+1?"done":"pending"):stepState(p,i,t,.5+i*.4);return <div key={i} className={`sem-step--${shown}`} style={lift(i)}><b>{shown==="done"?"✓":shown==="skip"?"—":"◇"}</b><span>{item}</span><small>{String(i+1).padStart(2,"0")}</small></div>;})}</div><div className="cyp-mission-progress"><i style={{width:`${progress*100}%`}}/></div></div></>;
  }
  return <PackShell params={p} pack="cyberpunk" component={component} time={time}><section className={`cyp-card cyp-component-${component}`} data-look={alt} data-minimal={minimal?"1":undefined} style={{transform:`translateY(${(1-q())*16*p.motion}px)`}}>{!minimal&&p.decoration&&<><div className="cyp-corners"/><div className="cyp-surface-grid"/></>}{content}</section></PackShell>;
}
