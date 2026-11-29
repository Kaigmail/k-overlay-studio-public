import type { ReactNode } from "react";
import { PackShell, type PackProps } from "./shared";
import { usePackTime, ease, packEase, clamp } from "./time";
import { splitItems, stepState } from "./params";
import { Picture } from "./Elements";

/** All action is driven by the timeline, including the countdown and confetti. */
export function Variety({ params: p, playToken, component }: PackProps) {
  const countdownSeconds = Math.max(1, Math.min(99, parseInt(p.number, 10) || 3));
  const countdownBeatSec = Math.max(.15,Number(p.countdownBeatSec)||1);
  const time = usePackTime(component === "countdown" ? { ...p, duration: Math.max(p.duration, countdownSeconds*countdownBeatSec + 1) } : p, playToken), t = time.t;
  const signature = p.entrance === "signature";
  const enter = (i = 0) => signature ? packEase(p, (t - i * .16) / .65) : 1;
  const reveal = (i = 0) => signature ? ease((t - i * .16) / .65) : 1;
  const lift = (i = 0) => ({ opacity: clamp(enter(i)), transform: `translateY(${(1-enter(i))*35*p.motion}px) scale(${1-(1-enter(i))*.12*p.motion})` });
  const list = splitItems(p.items), alt = p.variant;
  const value = clamp(p.progress / 100) * ease(t / 1.8);
  const head = <div className="vy-kicker"><span>{p.label}</span>{p.decoration && <b>✦ ON AIR</b>}</div>;
  const caption = <p className="vy-caption">{p.subtitle}</p>;
  let content: ReactNode;
  switch (component) {
    case "impact": content = <div className={`vy-impact vy-v-${alt}`}>
      {p.decoration && <div className="vy-burst" style={{transform:`rotate(${(1-enter())*18*p.motion}deg)`}}/>}
      <div style={lift()}>{head}<h2>{p.title}</h2>{caption}</div>
    </div>; break;
    case "reaction": content = <div className={`vy-reaction vy-v-${alt}`}>
      <div className="vy-face" style={{transform:`rotate(${(1-enter())*-18*p.motion}deg) scale(${1-(1-enter())*.3*p.motion})`}}><span>{alt==="shocked"?"!":"?"}</span><i/><i/></div>
      <div style={lift(1)}>{head}<h2>{p.title}</h2>{caption}</div>
    </div>; break;
    case "bubble": content = <>{head}<div className={`vy-bubble vy-v-${alt}`} style={lift()} data-small-text="caption"><h2>{p.title}</h2>{caption}</div>{p.decoration&&<div className="vy-aside">{p.number}</div>}</>; break;
    case "reveal": content = <>{head}<div className={`vy-reveal vy-v-${alt}`}><div><small>{p.subtitle}</small><h2 style={{opacity:ease((t-.7)/.5)}}>{p.title}</h2></div>
      <div className="vy-reveal-door" style={alt==="peel"?{transform:`translateY(${-ease((t-.6)/1)*110}%) rotate(${-ease((t-.6)/1)*6}deg)`}:{clipPath:`inset(0 ${ease((t-.6)/1)*50}% 0 ${ease((t-.6)/1)*50}%)`}}><b>{p.number}</b><span>{p.label}</span></div>
    </div></>; break;
    case "versus": content = <>{head}<div className={`vy-versus vy-v-${alt}`}><div style={{...lift(),transform:`translateX(${(1-enter())*-80*p.motion}px)`}}><small>A</small><h2>{p.title}</h2></div><b style={lift(2)}>VS</b><div style={{...lift(1),transform:`translateX(${(1-enter(1))*80*p.motion}px)`}}><small>B</small><h2>{p.subtitle}</h2></div></div></>; break;
    case "score": {
      const score = Number(String(p.number).replaceAll(",", ""));
      const max = Math.max(1, Number(p.scoreMax) || 10);
      content = <>{head}<h2>{p.title}</h2><div className={`vy-score vy-v-${alt}`}><span>{p.subtitle}</span><strong style={lift(1)}>{p.number}</strong>{p.decoration&&alt==="stars"&&<div aria-label={p.starMode==="decorative"?"装饰星星":`评分 ${p.number}，满分 ${max}`}>{Array.from({length:5},(_,i)=>{
        const fill=p.starMode==="decorative"?100:Number.isFinite(score)?clamp(score/max*5-i)*100:0;
        return <b key={i} className="vy-score-star" style={lift(i+1)}>☆<span style={{clipPath:`inset(0 ${100-fill}% 0 0)`}}>★</span></b>;
      })}</div>}</div></>; break;
    }
    case "vote": content = <>{head}<h2>{p.title}</h2><div className={`vy-vote vy-v-${alt}`}><div className="vy-vote-names"><span>{list[0]||"赞成"}</span><span>{list[1]||"再想想"}</span></div>{alt==="duel"?<div className="vy-vote-columns"><i style={{height:`${55+value*150}px`}}/><i style={{height:`${55+(1-value)*150}px`}}/></div>:<div className="vy-vote-track"><i style={{width:`${value*100}%`}}/></div>}<div className="vy-vote-values"><b>{Math.round(value*100)}%</b><b>{100-Math.round(value*100)}%</b></div></div>{caption}</>; break;
    case "countdown": {
      const initial = countdownSeconds;
      const left = Math.max(0,initial-Math.floor(t/countdownBeatSec));
      const beat = left > 0 ? Math.sin(clamp((t%countdownBeatSec)/(countdownBeatSec*.4))*Math.PI)*.12*p.motion : 0;
      content = <>{head}<div className={`vy-countdown vy-v-${alt}`}><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="89"/><circle cx="100" cy="100" r="89" pathLength="1" strokeDasharray="1" strokeDashoffset={clamp(t/(initial*countdownBeatSec))}/></svg><strong style={{transform:`scale(${1+beat})`}}>{left||p.subtitle}</strong></div><h2>{p.title}</h2></>; break;
    }
    case "mission": content = <>{head}<h2>{p.title}</h2><div className={`vy-mission vy-v-${alt}`}>{list.map((item,i)=>{const state=(p.stepStates??"").split("|")[i]||"auto";const shown=state==="auto"&&!p.stepTimes?.trim()?(value*list.length>=i+1?"done":"pending"):stepState(p,i,t,.5+i*.4);return <div key={i} className={`sem-step--${shown}`} style={lift(i+1)}><b>{shown==="done"?"✓":shown==="skip"?"—":alt==="check"?"○":String(i+1).padStart(2,"0")}</b><span>{item}</span>{alt==="tickets"&&<i>✂</i>}</div>;})}</div>{caption}</>;break;
    case "award": content = <div className={`vy-award vy-v-${alt}`}>
      {p.decoration&&<div className="vy-ribbons"><i/><i/></div>}<div className="vy-medal" style={lift()}><span>{p.label}</span><b>{p.number}</b><small>★ ★ ★</small></div><h2 style={lift(1)}>{p.title}</h2>{caption}
    </div>;break;
    case "nameplate": content = <div className={`vy-nameplate vy-v-${alt}`}><div className="vy-portrait" style={lift()}><Picture src={p.img1} start={p.__start}/></div><div style={lift(1)}>{head}<h2>{p.title}</h2><div className="vy-role">{p.subtitle}</div>{p.decoration&&<b className="vy-number">{p.number}</b>}</div></div>;break;
    case "qa": content = <>{head}<div className={`vy-qa vy-v-${alt}`}><div style={lift()}><b>Q</b><h2>{p.title}</h2></div><div style={lift(3)}><b>A</b><p>{p.subtitle}</p></div></div></>;break;
    case "ranking": content = <>{head}<h2>{p.title}</h2><div className={`vy-ranking vy-v-${alt}`}>{list.map((item,i)=><div key={i} style={{...lift(i+1),...(alt==="podium"?{height:`${220-i*35}px`}:{})}}><b>{String(i+1).padStart(2,"0")}</b><span>{item}</span>{i===0&&p.decoration&&<i>★</i>}</div>)}</div>{caption}</>;break;
    case "photo": content = <>{head}<div className={`vy-photo vy-v-${alt}`}><div className="vy-photo-frame" style={{transform:`rotate(${alt==="sticker"?-3:0}deg) scale(${1-(1-enter())*.15*p.motion})`}}><Picture src={p.img1} start={p.__start}/>{alt==="split"&&<Picture src={p.img2} start={p.__start} index={1}/>}</div><div className="vy-photo-comment" style={lift(2)} data-small-text="caption"><h2>{p.title}</h2>{caption}</div></div></>;break;
    default: content = <div className={`vy-celebrate vy-v-${alt}`}>
      {p.decoration&&<div className="vy-confetti">{Array.from({length:26},(_,i)=>{const age=clamp((t-.25-(i%5)*.05)/2.2),x=((i*73)%700)-350;return <i key={i} style={{left:"50%",top:alt==="fountain"?"85%":"8%",opacity:reveal(i%3)*(1-clamp((t-3)/1.3)),transform:`translate(${x*age}px,${alt==="fountain"?(-260*Math.sin(age*Math.PI*.75)):age*410}px) rotate(${i*27+age*300}deg)`,background:i%3===0?"var(--sp-accent)":i%3===1?"#ff82b4":"#6edbd5"}}/>;})}</div>}
      <span className="vy-celebrate-icon" style={lift()}>✦</span>{head}<h2 style={lift(1)}>{p.title}</h2>{caption}
    </div>;
  }
  return <PackShell params={p} pack="variety" component={component} time={time}><section className={`vy-card vy-component-${component}`} data-look={alt}>{content}</section></PackShell>;
}
