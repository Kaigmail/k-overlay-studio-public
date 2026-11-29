import type { ClipFlowParams } from './ClipFlow';
import { localRerunState } from './localRerunState';

export function LocalRerun({ p, elapsed }: { p: ClipFlowParams; elapsed: number }) {
  const items = p.items.split('|').map(s => s.trim()).filter(Boolean);
  const times = (p.times ?? '').split('|').map(s => parseFloat(s)).filter(Number.isFinite);
  const state = localRerunState(items.length, p.rerunIndex ?? 3, elapsed, times);
  const width = Math.max(120, items.length * 120 - 10);
  const running = state.phase === 'running';
  const done = state.phase === 'replaced';
  return <div className="cfw-rerun" data-rerun-phase={state.phase} style={{ width }}>
    <div className="cfw-mini">{p.label}</div>
    <div className="cfw-rerun-track" style={{ width }}>
      {state.clips.map((c, i) => {
        const label = items[i].includes(' ') ? items[i].slice(items[i].indexOf(' ') + 1) : items[i];
        return <div key={c.id}>
          <div className="cfw-rerun-slot" style={{ left: c.x }} />
          <div className={`cfw-rerun-clip ${c.selected ? done ? 'is-done' : 'is-selected' : ''}`}
            data-clip-id={c.id} data-version={c.version}
            style={{ left: c.x, top: c.y, zIndex: c.selected ? 2 : 1 }}>
            <span className="cfw-rerun-number">{String(i + 1).padStart(2, '0')}</span>
            <svg viewBox="0 0 90 40" width="90" height="40" aria-hidden="true">
              {c.version === 1 ? <><path d="M9 31H81M12 12H40M12 22H66" stroke="currentColor" strokeWidth="4" strokeLinecap="round" fill="none" /><circle cx="73" cy="12" r="6" fill="currentColor" /></>
                : <><rect x="9" y="19" width="15" height="16" rx="3" fill="currentColor"/><rect x="31" y="10" width="15" height="25" rx="3" fill="currentColor"/><path d="m56 19 8 8 18-18" stroke="currentColor" strokeWidth="4" strokeLinecap="round" fill="none" /></>}
            </svg>
            <b>{label}</b>
            {c.selected && <span className="cfw-rerun-status">{done ? '已替换' : running ? '重做中' : '待修改'}</span>}
          </div>
        </div>;
      })}
    </div>
    <div className="cfw-rerun-work" style={{ left: state.target * 120 - 8, opacity: running ? 1 : 0 }}>
      <span>↻</span><div className="cfw-rerun-progress"><i style={{ transform: `scaleX(${state.progress})` }} /></div>
    </div>
    <div className="cfw-rerun-foot" style={{ opacity: done ? 1 : 0 }}>{p.outLabel}</div>
  </div>;
}
