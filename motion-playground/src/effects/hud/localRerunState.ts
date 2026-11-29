const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => 1 - (1 - clamp(v)) ** 3;

/** Independent of wall time: the same timeline seek always restores the same clip identities. */
export function localRerunState(count: number, selected: number, elapsed: number, times: number[]) {
  const selectAt = times[0] ?? 0.8;
  const runAt = Math.max(selectAt, times[1] ?? selectAt + 1.2);
  const doneAt = Math.max(runAt + 0.1, times[2] ?? runAt + 1.6);
  const target = Math.max(0, Math.min(count - 1, selected - 1));
  const moveSec = Math.min(0.3, (doneAt - runAt) / 3);
  const progress = clamp((elapsed - runAt) / (doneAt - runAt));
  const phase = elapsed < selectAt ? 'ready' : elapsed < runAt ? 'selected' : elapsed < doneAt ? 'running' : 'replaced';
  const lift = ease((elapsed - runAt) / moveSec) * (1 - ease((elapsed - (doneAt - moveSec)) / moveSec));
  return { phase, progress, target, clips: Array.from({ length: count }, (_, i) => ({
    id: `clip-${i + 1}`, x: i * 120, y: i === target ? 122 * lift : 0,
    version: i === target && elapsed >= doneAt ? 2 : 1,
    selected: i === target && elapsed >= selectAt,
  })) };
}
