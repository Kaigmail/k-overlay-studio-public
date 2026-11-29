// Scene contract: times are seconds relative to the card start, not source time.
export const SCENE_STAGES = ['team', 'lead', 'split', 'assign', 'context', 'history', 'isolate', 'deliver', 'check', 'spec', 'join'] as const;
export function parseSceneTimes(value: string): number[] | null {
  const fields = value.split('|');
  if (fields.length !== SCENE_STAGES.length || fields.some(s => !s.trim())) return null;
  const times = fields.map(Number);
  return times.every((n, i) => Number.isFinite(n) && n >= 0 && (!i || n >= times[i - 1])) ? times : null;
}
const progress = (t: number, at: number, duration: number) => {
  const p = Math.max(0, Math.min(1, (t - at) / duration));
  return p * p * (3 - 2 * p);
};
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

export function teamScene(t: number, times: number[], count: number) {
  const [team, lead, split, assign, context, history, isolate, deliver, check, spec, join] = times;
  const n = Math.max(2, Math.min(8, Math.round(count || 5)));
  const solo = Math.floor(n / 2);
  const spacing = 440 / Math.max(1, n - 1);
  const workerX = (i: number) => 160 + spacing * i;
  const width = Math.min(64, spacing - 16);
  const phase = SCENE_STAGES.reduce((a, name, i) => t >= times[i] ? name : a, 'solo' as string);
  return {
    phase, solo, leadVisible: t >= team, leadNamed: t >= lead,
    teamProgress: progress(t, team, 0.5), splitProgress: progress(t, split, 0.4),
    contextProgress: progress(t, context, 0.35), historyVisible: t >= history && t < deliver,
    isolateProgress: progress(t, isolate, 0.35), joinProgress: progress(t, join, 0.6),
    pieces: Array.from({ length: n }, (_, i) => {
      const raise = progress(t, team, 0.5);
      const separate = progress(t, split, 0.4);
      const give = progress(t, assign + i * 0.06, 0.5);
      const receive = progress(t, deliver + i * 0.06, 0.5);
      const assemble = progress(t, join, 0.6);
      let x = mix(450 + (i + 0.5) * 130 / n, 380 + (i - (n - 1) / 2) * 240 / n, raise);
      let y = mix(265, 90, raise);
      let w = mix(130 / n, 240 / n, raise);
      x = mix(x, workerX(i), separate);
      w = mix(w, width, separate);
      y = mix(y, 240, give);
      y = mix(y, 90, receive);
      x = mix(x, 380 + (i - (n - 1) / 2) * width, assemble);
      return { id: `task-${i + 1}`, owner: `worker-${i + 1}`, x, y, w, h: mix(78, 38, raise), workerX: workerX(i),
        workerVisible: i === solo || t >= team + i * 0.06,
        numbered: t >= split, received: receive === 1,
        checked: t >= check + i * 0.14, approved: t >= spec + i * 0.08 };
    }),
  };
}
