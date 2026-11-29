import { useEffect, useMemo, useRef } from 'react';
import { captionSoundEvents } from './timing.mjs';

/** Stop immediately on pause; suppress sound when scrubbing across cues. */
export function useCaptionSound(params: Record<string, unknown>, t: number) {
  const previous = useRef<number | null>(null);
  const active = useRef<HTMLAudioElement | null>(null);
  const stopAt = useRef(Infinity);
  const enabled = params.__previewAudio === true && params.__playing === true;
  const { captionStyle, captionSound, captionVolume, lines, __start, __end } = params;
  const events = useMemo(() => captionSoundEvents([{kind:'caption-track', start:Number(__start) || 0, end:Number(__end) || Infinity, params:{captionStyle,captionSound,captionVolume,lines}}]), [captionStyle,captionSound,captionVolume,lines,__start,__end]);
  useEffect(() => {
    const stop = () => { active.current?.pause(); active.current = null; };
    if (!enabled) { stop(); previous.current = null; return; }
    if (t >= stopAt.current) stop();
    const old = previous.current;
    previous.current = t;
    if (old !== null && (t < old || t - old > .25)) { stop(); return; }
    const event = events.find(e => old === null ? Math.abs(e.t-t) < .08 : e.t > old && e.t <= t);
    if (!event) return;
    stop();
    const a = new Audio(event.file);
    a.volume = event.volume;
    active.current = a;
    stopAt.current = event.t + event.duration;
    a.play().catch(() => {});
  }, [t, enabled, events]);
  useEffect(() => () => { active.current?.pause(); previous.current = null; }, []);
}
