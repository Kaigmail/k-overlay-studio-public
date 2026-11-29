import type { CSSProperties, ReactNode, PointerEvent as ReactPointerEvent } from "react";
import { useContext, useEffect, useRef, useState } from "react";
import { FxSpeedContext } from "../useAnimation";
import type { EffectProps } from "../types";
import { useCardElapsed } from "../hud/useTimelineTime";
import { BONES, poseAt } from "../hud/stickPoses";
import { offsetVars } from "../hud/accent";
import type { DoodleComponent, DoodleParams } from "./params";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;

/** 可回放、可跳帧；线条形状固定，不使用随机噪声或依赖墙上时钟的 CSS 动画。 */
function Ink({ d, progress = 1, accent = false, width = 3.4 }: { d: string; progress?: number; accent?: boolean; width?: number }) {
  return <path d={d} fill="none" stroke={accent ? "var(--dd-accent)" : "currentColor"}
    strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" pathLength={1}
    strokeDasharray="1 1" strokeDashoffset={1 - clamp(progress)} />;
}
function Words({ x, y, children, size = 28, accent = false, width = 320 }: {
  x: number; y: number; children: string; size?: number; accent?: boolean; width?: number;
}) {
  // 中英文按近似字宽换行，避免长文案伸出画板。最多三行，超长以省略号收尾。
  const rows: string[] = []; let row = "", used = 0;
  for (const ch of Array.from(children)) {
    const w = ch.codePointAt(0)! <= 255 ? size * 0.56 : size;
    if (ch === "\n" || used + w > width) { rows.push(row); row = ""; used = 0; }
    if (ch !== "\n") { row += ch; used += w; }
  }
  if (row) rows.push(row);
  const maxRows = Math.max(1, Math.min(3, Math.floor((479 - y) / (size * 1.32)) + 1));
  return <text x={x} y={y} textAnchor="middle" fontSize={size} fill={accent ? "var(--dd-accent)" : "var(--hud-ink-doc, currentColor)"}>
    {rows.slice(0, maxRows).map((r, i) => <tspan key={i} x={x} dy={i ? size * 1.32 : 0}>{i === maxRows-1 && rows.length > maxRows ? r.slice(0, -1) + "…" : r}</tspan>)}
  </text>;
}
function Person({ x, y, act = "stand", t, progress, character = false, scale = 1 }: {
  x: number; y: number; act?: string; t: number; progress: number; character?: boolean; scale?: number;
}) {
  const pose = poseAt(act, (Math.sin(t * 3.4) + 1) / 2);
  const [hx, hy] = pose.head;
  return <g transform={`translate(${x} ${y}) scale(${scale}) translate(-150 -20)`}>
    {character && <path d={`M ${pose.neck[0]-13} ${pose.neck[1]} Q 118 110 130 138 L 170 136 Q 181 104 ${pose.neck[0]+13} ${pose.neck[1]} Z`} fill="var(--dd-accent)" opacity={0.18 * progress} />}
    <Ink d={`M ${hx+17} ${hy} C ${hx+20} ${hy-24} ${hx-20} ${hy-23} ${hx-18} ${hy} C ${hx-20} ${hy+23} ${hx+18} ${hy+24} ${hx+17} ${hy}`} progress={progress} width={4} />
    {BONES.map(([a, b], i) => <Ink key={a+b} d={`M ${pose[a][0]} ${pose[a][1]} Q ${(pose[a][0]+pose[b][0])/2+2} ${(pose[a][1]+pose[b][1])/2} ${pose[b][0]} ${pose[b][1]}`} progress={clamp(progress * 1.7 - i * .06)} width={4} />)}
    <g opacity={progress}><circle cx={hx-5} cy={hy-2} r={1.5} fill="currentColor" /><circle cx={hx+5} cy={hy-2} r={1.5} fill="currentColor" />
      <Ink d={`M ${hx-5} ${hy+6} Q ${hx} ${hy+10} ${hx+6} ${hy+5}`} progress={progress} width={1.6} />
      {character && <Ink d={`M ${hx-17} ${hy-5} Q ${hx-22} ${hy-29} ${hx+1} ${hy-22} Q ${hx+21} ${hy-30} ${hx+18} ${hy-2}`} progress={progress} width={4} />}
    </g>
  </g>;
}
function Arrow({ x = 280, y = 260, length = 310, bend = 0, progress = 1, double = false }: {
  x?: number; y?: number; length?: number; bend?: number; progress?: number; double?: boolean;
}) {
  return <g><Ink d={`M ${x} ${y} Q ${x+length*.48} ${y+bend} ${x+length} ${y-4}`} accent progress={progress} width={5} />
    <Ink d={`M ${x+length-21} ${y-23} L ${x+length} ${y-4} L ${x+length-24} ${y+12}`} accent progress={clamp(progress*3-2)} width={5} />
    {double && <Ink d={`M ${x+21} ${y-19} L ${x} ${y} L ${x+21} ${y+19}`} accent progress={progress} width={5} />}</g>;
}
function Bubble({ x, y, w, h, thought = false, progress = 1, children }: {
  x: number; y: number; w: number; h: number; thought?: boolean; progress?: number; children?: ReactNode;
}) {
  return <g opacity={clamp(progress*3)}>
    <path d={`M ${x+20} ${y} Q ${x+w*.6} ${y-5} ${x+w-20} ${y} Q ${x+w+5} ${y+5} ${x+w} ${y+25} L ${x+w-2} ${y+h-20} Q ${x+w} ${y+h+5} ${x+w-25} ${y+h} L ${x+70} ${y+h} L ${x+36} ${y+h+26} L ${x+42} ${y+h} L ${x+20} ${y+h} Q ${x-4} ${y+h} ${x} ${y+h-22} L ${x+2} ${y+20} Q ${x} ${y-2} ${x+20} ${y} Z`} fill="var(--dd-paper)" />
    <Ink d={`M ${x+20} ${y} Q ${x+w*.6} ${y-5} ${x+w-20} ${y} Q ${x+w+5} ${y+5} ${x+w} ${y+25} L ${x+w-2} ${y+h-20} Q ${x+w} ${y+h+5} ${x+w-25} ${y+h} L ${x+70} ${y+h} L ${x+36} ${y+h+26} L ${x+42} ${y+h} L ${x+20} ${y+h} Q ${x-4} ${y+h} ${x} ${y+h-22} L ${x+2} ${y+20} Q ${x} ${y-2} ${x+20} ${y}`} progress={progress} />
    {thought && <g fill="var(--dd-paper)" stroke="currentColor" strokeWidth={2}><circle cx={x+25} cy={y+h+40} r={8}/><circle cx={x+10} cy={y+h+59} r={4}/></g>}
    {children}
  </g>;
}
function Icon({ kind, x, y, p = 1 }: { kind: string; x: number; y: number; p?: number }) {
  const paths: Record<string, string> = {
    idea: "M -22 24 C -67 -21 -34 -71 0 -70 C 47 -71 64 -20 23 24 L 21 43 L -20 45 Z M -19 56 L 18 55 M -12 66 L 12 66 M 0 -88 L 0 -108 M -53 -69 L -70 -83 M 53 -69 L 72 -84 M -68 -15 L -88 -13 M 67 -15 L 87 -12",
    heart: "M 0 57 C -101 0 -63 -70 -17 -42 L 0 -26 L 17 -43 C 70 -73 99 7 0 57 Z",
    target: "M 54 0 C 59 -72 -62 -75 -58 1 C -61 76 57 71 54 0 M 30 0 C 32 -42 -36 -42 -32 1 C -34 43 34 39 30 0 M -2 2 L 74 -75 M 48 -75 L 74 -75 L 74 -49",
  };
  return <g transform={`translate(${x} ${y})`}><Ink d={paths[kind] ?? paths.idea} accent progress={p} width={4.5}/></g>;
}

export function DoodleArt({ component, params: p, playToken, onParamChange }: EffectProps<DoodleParams> & { component: DoodleComponent }) {
  const [arrowPoints,setArrowPoints]=useState({ x1:p.arrowX1??210,y1:p.arrowY1??270,x2:p.arrowX2??690,y2:p.arrowY2??266 });
  const arrowDrag=useRef<"start"|"end"|null>(null);
  useEffect(()=>{ if (!arrowDrag.current) setArrowPoints({ x1:p.arrowX1??210,y1:p.arrowY1??270,x2:p.arrowX2??690,y2:p.arrowY2??266 }); },[p.arrowX1,p.arrowY1,p.arrowX2,p.arrowY2]);
  const moveArrow=(event:ReactPointerEvent<SVGCircleElement>)=>{
    if (!arrowDrag.current) return; event.stopPropagation();
    const svg=event.currentTarget.ownerSVGElement, matrix=svg?.getScreenCTM(); if (!svg || !matrix) return;
    const point=svg.createSVGPoint(); point.x=event.clientX; point.y=event.clientY;
    const local=point.matrixTransform(matrix.inverse());
    const x=Math.max(0,Math.min(900,Math.round(local.x))), y=Math.max(0,Math.min(520,Math.round(local.y)));
    setArrowPoints(previous=>arrowDrag.current==="start"?{...previous,x1:x,y1:y}:{...previous,x2:x,y2:y});
  };
  const finishArrow=(event:ReactPointerEvent<SVGCircleElement>)=>{
    event.stopPropagation(); const which=arrowDrag.current; if (!which) return;
    arrowDrag.current=null;
    const svg=event.currentTarget.ownerSVGElement, matrix=svg?.getScreenCTM();
    let x=which==="start"?arrowPoints.x1:arrowPoints.x2, y=which==="start"?arrowPoints.y1:arrowPoints.y2;
    if(svg&&matrix){const point=svg.createSVGPoint();point.x=event.clientX;point.y=event.clientY;
      const local=point.matrixTransform(matrix.inverse());x=Math.max(0,Math.min(900,Math.round(local.x)));y=Math.max(0,Math.min(520,Math.round(local.y)));}
    onParamChange?.(which==="start"?"arrowX1":"arrowX2",x);
    onParamChange?.(which==="start"?"arrowY1":"arrowY2",y);
  };
  const elapsed = useCardElapsed(p, playToken);
  const speed = useContext(FxSpeedContext);
  const duration = p.__end !== undefined ? p.__end - (p.__start ?? 0) : p.duration;
  // 效果库循环展示；时间轴/导出使用卡片的准确起止，跳转和倒放都确定。
  const age = p.__t === undefined ? (elapsed * speed) % (duration + .7) : elapsed;
  const t = p.__t === undefined ? age : age * speed;
  const end = p.exit === "none" ? 1 : clamp((duration - age) / .55);
  const intro = ease(t / .8);
  const draw = p.entrance === "draw" ? ease(t / 1.4) : 1;
  const progress = draw * (p.exit === "erase" ? ease(end) : 1);
  const spring = p.easing === "spring" ? 1 + Math.sin(t * 14) * Math.exp(-t * 5) * .09 : 1;
  const labels = (p.labels || "").split("|").map(s => s.trim()).filter(Boolean).slice(0, 4);
  const label = (i: number, fallback: string) => labels[i] || fallback;
  const v = p.variant;
  const textAlpha = ease((t - .35) / .65);
  const sz = p.fontSize;
  const minimal = p.__minimalMode === true;
  let art: ReactNode;
  switch (component) {
    case "stickman": art = <>
      <Person x={300} y={180} t={t} progress={progress} scale={1.15} act={v === "celebrate" ? "cheer" : "scratch"} character={v === "character"}/>
      <Bubble x={435} y={175} w={300} h={140} thought={v !== "celebrate"} progress={progress}><g opacity={textAlpha}><Words x={585} y={228} size={sz} width={255}>{p.text}</Words></g></Bubble>
      <Ink d="M 182 415 Q 305 408 414 416" progress={progress}/>
      {v === "celebrate" && <g transform="translate(300 166) scale(.4)"><Icon kind="heart" x={0} y={0} p={progress}/></g>}</>; break;
    case "arrow": art = <>
      <Ink d={`M ${arrowPoints.x1} ${arrowPoints.y1} Q ${(arrowPoints.x1+arrowPoints.x2)/2} ${(arrowPoints.y1+arrowPoints.y2)/2+(v==="curved"?-130:8)} ${arrowPoints.x2} ${arrowPoints.y2}`} accent progress={progress} width={5}/>
      <Ink d={`M ${arrowPoints.x2-22} ${arrowPoints.y2-18} L ${arrowPoints.x2} ${arrowPoints.y2} L ${arrowPoints.x2-22} ${arrowPoints.y2+16}`} accent progress={clamp(progress*3-2)} width={5}/>
      {v==="both"&&<Ink d={`M ${arrowPoints.x1+22} ${arrowPoints.y1-18} L ${arrowPoints.x1} ${arrowPoints.y1} L ${arrowPoints.x1+22} ${arrowPoints.y1+16}`} accent progress={progress} width={5}/>}
      {onParamChange&&(["start","end"] as const).map(which=><circle key={which} className="dd-arrow-handle"
        cx={which==="start"?arrowPoints.x1:arrowPoints.x2} cy={which==="start"?arrowPoints.y1:arrowPoints.y2} r={13}
        onPointerDown={event=>{event.stopPropagation();event.preventDefault();arrowDrag.current=which;event.currentTarget.setPointerCapture(event.pointerId);}}
        onPointerMove={moveArrow} onPointerUp={finishArrow} onPointerCancel={finishArrow}/>) }
      <g opacity={textAlpha}><Words x={240} y={370} size={sz} width={290}>{label(0, "原因")}</Words><Words x={660} y={370} size={sz} width={290}>{label(1, "结果")}</Words></g></>; break;
    case "circle": art = <>
      <g opacity={textAlpha}><Words x={450} y={275} size={sz+12} width={510}>{p.text}</Words></g>
      <Ink d={v === "underline" ? "M 220 307 Q 395 292 685 311 M 257 325 Q 502 313 650 327" : v === "box" ? "M 201 194 L 695 187 L 707 318 L 193 327 L 201 194 M 197 190 L 707 193" : "M 677 249 C 667 145 201 165 193 255 C 184 353 709 345 696 241 M 651 206 C 483 147 230 181 210 243"} accent progress={progress} width={5}/>
      <Ink d="M 731 193 L 754 168 M 748 218 L 778 213 M 711 173 L 716 145" accent progress={progress}/></>; break;
    case "icon": art = <><g transform="translate(450 278) scale(1.1)"><Icon kind={v} x={0} y={0} p={progress}/></g><g opacity={textAlpha}><Words x={450} y={405} size={sz} width={650}>{p.text}</Words></g></>; break;
    case "speech": art = <>
      <Person x={210} y={227} act="raise" t={t} progress={progress} scale={.85}/>
      <Bubble x={310} y={165} w={440} h={175} thought={v === "thought"} progress={progress}><g opacity={textAlpha}><Words x={530} y={224} size={sz} width={380}>{p.text}</Words></g></Bubble>
      {v === "shout" && <Ink d="M 768 190 L 796 171 M 775 221 L 810 220 M 766 254 L 800 274" accent progress={progress} width={5}/>}</>; break;
    case "process": {
      const n = v === "branch" ? 3 : Math.max(2, labels.length || 3);
      const points = v === "branch" ? [[235, 265], [620, 190], [620, 365]] : Array.from({length:n}, (_, i) => [145 + i * 610 / (n-1), 265]);
      art = <>{points.map(([x,y], i) => {
        const q = p.entrance === "draw" ? ease((t - i * .32) / .85) * (p.exit === "erase" ? ease(end) : 1) : progress;
        return <g key={i}>
          {i > 0 && (v === "branch" ? <Ink d={`M 330 265 Q 440 265 450 ${y} L 520 ${y}`} accent progress={q}/> : <Arrow x={points[i-1][0]+67} y={y} length={610/(n-1)-133} progress={q}/>)}
          <Ink d={`M ${x-79} ${y-49} Q ${x} ${y-58} ${x+77} ${y-48} L ${x+81} ${y+43} Q ${x} ${y+55} ${x-77} ${y+48} Z`} progress={q}/>
          <g opacity={q}>{!minimal && <Words x={x} y={y-71} size={20} accent>{`0${i+1}`}</Words>}<Words x={x} y={y+4} size={Math.min(sz,27)} width={145}>{label(i, ["发现问题","尝试方法","得到反馈"][i] || "继续改进")}</Words></g>
        </g>;
      })}{v === "loop" && <Ink d="M 762 335 Q 770 419 452 422 Q 130 420 140 335 L 124 357 M 140 335 L 157 356" progress={progress} accent/>}</>; break;
    }
    case "relationship": art = <>
      <Person x={245} y={205} t={t} act="raise" progress={progress}/><Person x={655} y={205} t={t} act={v === "conflict" ? "foldarms" : "wave"} progress={progress}/>
      {v === "conflict" ? <Ink d="M 455 189 L 426 249 L 465 247 L 436 312" accent progress={progress} width={6}/> : <Arrow x={320} y={272} length={255} bend={v === "mentor" ? -70 : 0} progress={progress} double={v === "team"}/>}
      <g opacity={textAlpha}><Words x={245} y={443} size={sz}>{label(0,"我")}</Words><Words x={655} y={443} size={sz}>{label(1,"伙伴")}</Words><Words x={450} y={180} size={24} accent width={230}>{p.text}</Words></g></>; break;
    case "before-after": art = <>
      <Ink d="M 450 160 Q 438 270 451 410" progress={progress} width={2}/>
      <Person x={255} y={200} act={v === "energy" ? "bend" : "scratch"} t={t} progress={progress}/>
      <Person x={645} y={200} act={v === "confidence" ? "akimbo" : "cheer"} t={t} progress={progress} character={v === "confidence"}/>
      <Arrow x={391} y={287} length={117} progress={progress}/>
      <g opacity={textAlpha}>{!minimal && <><Words x={255} y={168} size={20}>BEFORE</Words><Words x={645} y={168} size={20} accent>AFTER</Words></>}<Words x={255} y={441} size={sz} width={290}>{label(0,"没有头绪")}</Words><Words x={645} y={441} size={sz} width={290}>{label(1,"开始行动")}</Words></g></>; break;
    case "scene": art = <>
      <Ink d="M 135 408 Q 450 402 765 410" progress={progress}/>
      <Person x={v === "team" ? 315 : 350} y={201} act={v === "journey" ? "walk" : "sit"} t={t} progress={progress} character/>
      {v !== "journey" && <g transform={`translate(${v === "team" ? -35 : 0} 0)`}><Ink d="M 317 286 L 319 348 L 370 348 M 323 348 L 320 405 M 363 348 L 369 405" progress={progress}/></g>}
      {v === "journey" ? <><Ink d="M 430 408 Q 470 330 510 336 Q 566 330 595 243 L 632 164 L 632 326 M 633 164 L 711 177 L 633 207" accent progress={progress}/><Words x={669} y={363} size={sz} width={190}>{label(0,"小目标")}</Words></> : <>
        <Ink d="M 400 308 L 686 303 M 423 310 L 418 408 M 670 307 L 676 409 M 471 301 L 459 238 L 552 236 L 561 300 M 458 306 L 580 306" progress={progress}/>
        {v === "team" ? <Person x={710} y={221} t={t} act="raise" progress={progress} scale={.9}/> : <g transform="translate(660 238) scale(.65)"><Icon kind="idea" x={0} y={0} p={progress}/></g>}
      </>}
      <g opacity={textAlpha}><Words x={450} y={463} size={27} width={650}>{p.text}</Words></g></>; break;
  }
  const style = { ...offsetVars(p), "--dd-ink": p.color, "--dd-accent": p.accentColor,
    opacity: p.opacity, } as CSSProperties;
  return <div className={`hud dd-root hud-anchor hud-anchor--${p.position} is-in`} data-doodle-component={component} data-variant={v} data-minimal={minimal ? "1" : undefined} style={style}>
    <div style={{ transform: `rotate(${p.rotation}deg) scale(${(p.entrance === "pop" ? .83 + intro*.17 : 1) * spring})`, opacity: (p.entrance === "draw" ? 1 : intro) * (p.exit === "fade" ? ease(end) : 1) }}>
      <svg viewBox="0 0 900 520" role="img" aria-label={`${p.title}：${p.text}`} className="dd-art">
        {p.paper && <><path d="M 33 25 Q 430 13 865 28 L 872 487 Q 431 502 27 488 Z" fill="var(--dd-paper)"/>
          {!minimal && <><path d="M 39 31 Q 437 23 858 34 L 865 480 Q 434 490 34 482 Z" fill="none" stroke="currentColor" strokeOpacity=".15" strokeWidth="1.5"/>
          <path d="M 65 43 L 68 475" stroke="var(--dd-accent)" strokeOpacity=".2"/></>}
        </>}
        {p.showTitle && <><g opacity={textAlpha}>{!minimal && <text x={93} y={68} className="dd-eyebrow">DOODLE / STORY NOTES</text>}<Words x={450} y={121} size={38} width={685}>{p.title}</Words></g>
        {!minimal && <Ink d="M 379 137 Q 450 144 523 135" accent progress={progress} width={4}/>}</>}
        {art}
      </svg>
    </div>
  </div>;
}
