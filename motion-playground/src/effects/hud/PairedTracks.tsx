import type { ClipFlowParams } from "./ClipFlow";

export function PairedTracks({ p, elapsed: t }: { p: ClipFlowParams; elapsed: number }) {
  const at = (p.times || "").split("|").map(Number);
  const aligned = t >= (at[0] ?? 1.435);
  const precise = t >= (at[1] ?? 2.937);
  const playAt = at[2] ?? 3.838;
  const stopAt = at[3] ?? 6.006;
  const progress = Math.min(1, Math.max(0, (t - playAt) / Math.max(.1, stopAt - playAt)));
  const durations = (p.trackDurations || "1.502|0.901|2.168").split("|").map(Number).filter(n => n > 0);
  const total = durations.reduce((a, b) => a + b, 0);
  const widths = durations.map(n => n / total * 540);
  return <div className="cfw-paired" data-tracks-aligned={String(aligned)} data-tracks-progress={progress}>
    <div className="cfw-paired-note">{aligned ? "字幕决定每段边界" : "让 AI 估算？边界不可靠"}</div>
    {["字幕", "镜头"].map((name, row) => <div className="cfw-paired-row" key={name}>
      <span>{name}</span>
      <div className="cfw-paired-track" style={{ width: row === 1 && !aligned ? 450 : 540 }} data-track={name}>
        {widths.map((w, i) => <div key={i} style={{ flexBasis: w, opacity: progress > 0 && progress > widths.slice(0, i + 1).reduce((a, b) => a + b, 0) / 540 ? .42 : 1 }}>
          {precise ? `${durations[i].toFixed(3)}s` : `${i + 1}`}
        </div>)}
      </div>
    </div>)}
    {aligned && <div className="cfw-paired-boundary" />}
    {t >= playAt && <div className="cfw-paired-playhead" style={{ left: 85 + progress * 540 }} />}
    <div className="cfw-paired-result" style={{ opacity: t >= stopAt ? 1 : 0 }}>✓ 这句话结束，两轨同时结束</div>
  </div>;
}
