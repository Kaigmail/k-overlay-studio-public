import type { IconVetoParams } from './IconVeto';
import { useCardElapsed } from './useTimelineTime';
import { ACCENT_VAR, offsetVars } from './accent';
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
export function TryFirst({params,playToken}:{params:IconVetoParams;playToken:number}) {
  const t=useCardElapsed(params,playToken);
  const pressAt=params.pressAt??5.105;
  const move=clamp((t-(params.vetoAt??4.104))/.85);
  const run=clamp((t-pressAt)/.7);
  return <div className={`hud tryfirst hud-anchor hud-anchor--${params.position} is-in`} data-try-running={t>=pressAt?'true':'false'}
    style={{...offsetVars(params),['--hud-acc' as string]:ACCENT_VAR[params.accent]}}>
    <svg viewBox="0 0 560 310" role="img" aria-label="仍有疑问，也可以点击开始使用">
      <g fill="none" stroke="var(--hud-ink)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="85" cy="140" r="24"/><path d="M85 167V225M85 184L55 208M85 184L115 174M85 225L60 278M85 225L112 278"/>
      </g>
      <g opacity={.55}><path d="M30 36Q30 16 53 16H125Q147 16 147 38V72Q147 90 125 90H78L57 105V90Q30 90 30 68Z" fill="rgba(0,0,0,.45)" stroke="var(--hud-acc)" strokeWidth="2"/>
        <text x="88" y="70" textAnchor="middle" fill="var(--hud-acc)" fontSize="46" fontWeight="800">?</text>
      </g>
      <rect x="202" y="50" width="335" height="225" rx="18" fill="rgba(0,0,0,.6)" stroke="var(--hud-acc)" strokeWidth="2"/>
      <path d="M202 93H537" stroke="var(--hud-acc)" opacity=".5"/>
      {[225,241,257].map(x=><circle key={x} cx={x} cy="71" r="4" fill="var(--hud-acc)"/>)}
      <g transform={`translate(370 164) scale(${t>=pressAt&&t<pressAt+.14?.92:1})`}>
        <rect x="-63" y="-35" width="126" height="70" rx="12" fill="var(--hud-acc)"/>
        <path d="M-12-17 16 0-12 17Z" fill="#151515"/>
      </g>
      <rect x="235" y="230" width="268" height="9" rx="4" fill="#666"/>
      <rect x="235" y="230" width={268*run} height="9" rx="4" fill="var(--hud-acc)"/>
      <g transform={`translate(${136+230*move} ${220-57*move})`}>
        <path d="M0 0 5 33 14 23 27 24Z" fill="#fff" stroke="#151515" strokeWidth="3"/>
      </g>
    </svg>
  </div>;
}
