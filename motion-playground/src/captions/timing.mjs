import { SFX_SOUNDS, CAPTION_AUTO_SFX } from '../audio/library.mjs';
/** Shared by the preview and the offline audio mixer. Cue times are absolute. */
export function parseCaptionCues(raw = '') {
  return String(raw).split(/\r?\n/).flatMap((line) => {
    const [a, b, zh, en = ''] = line.split('|');
    const start = Number(a), end = Number(b);
    return a?.trim() && b?.trim() && Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start && zh?.trim()
      ? [{ start, end, zh: zh.trim(), en: en.trim() }] : [];
  }).sort((a,b) => a.start - b.start);
}

export const CAPTION_SOUNDS = [
  ...SFX_SOUNDS,
  // 字幕专用的三个名字:老编排里写的是这几个值,指向音效库里对应的声音
  { value: 'caption-pop', label: '弹跳 · 短促按钮', file: '/sfx/pop.mp3' },
  { value: 'caption-type', label: '浮现 · 轻敲打字', file: '/sfx/type.mp3' },
  { value: 'caption-swish', label: '排版 · 滑入转场', file: '/sfx/whoosh-soft.mp3' },
];

export const CAPTION_STYLES = ['bounce','reveal','editorial','typewriter','karaoke','wipe','wave','flip','zoom','slam','slide','drop','tracking','focus','glitch','neon','outline','highlight','underline','split','shutter','orbit','elastic'];
export const isCaptionCardKind = kind => CAPTION_STYLES.some(s => kind === `caption-${s}`);

export function captionSoundEvents(cards) {
  return cards.flatMap(card => {
    if (card.kind !== 'caption-track' && !isCaptionCardKind(card.kind)) return [];
    const p = card.params || {};
    const style = isCaptionCardKind(card.kind) ? card.kind.slice(8) : p.captionStyle;
    const name = p.captionSound === 'auto'
      ? (card.kind !== 'caption-track' || p.useSoundLibrary ? CAPTION_AUTO_SFX[style] : ({ bounce: 'caption-pop', reveal: 'caption-type', editorial: 'caption-swish', typewriter: 'caption-type', karaoke: 'caption-type', wipe: 'caption-swish', wave: 'caption-pop', flip: 'caption-swish', zoom: 'caption-pop', slam: 'caption-pop', slide: 'caption-swish', drop: 'caption-pop', tracking: 'caption-swish', focus: 'caption-swish', glitch: 'caption-type', neon: 'caption-swish', outline: 'caption-type', highlight: 'caption-swish', underline: 'caption-type', split: 'caption-swish', shutter: 'caption-swish', orbit: 'caption-swish', elastic: 'caption-pop' })[style])
      : p.captionSound;
    const custom = typeof p.captionSoundFile === 'string' && /^\/(demo|_media)\/(?!\.{1,2}(?:\?|$))[^/?#]+(?:\?v=\d+)?$/i.test(p.captionSoundFile) ? p.captionSoundFile : null;
    const sound = name === 'custom-file' && custom ? {file:custom} : CAPTION_SOUNDS.find(s => s.value === name);
    if (!sound) return [];
    const volume = Number.isFinite(Number(p.captionVolume)) ? Math.min(1, Math.max(0, Number(p.captionVolume))) : 0.45;
    const cues = isCaptionCardKind(card.kind) ? [{start:card.start,end:card.end}] : parseCaptionCues(p.lines);
    const origin = card.kind === 'caption-track' ? Number(p.__captionOrigin) || 0 : 0;
    return cues.map(c => ({start: c.start - origin, end: c.end - origin})).filter(c => c.end > card.start && c.start < card.end).flatMap(c => {
      const offset = Math.max(-3, Math.min(3, Number(p.sfxOffset) || 0));
      const t = Math.max(0, Math.max(c.start, card.start) + offset);
      const duration = Math.min(3.2, Math.min(c.end, card.end) - t);
      return duration > 0 ? [{ t, duration, file: sound.file, sfx: name, kind: card.kind, volume,
        fadeIn: Math.max(0, Math.min(duration, Number(p.sfxFadeIn) || 0)),
        fadeOut: Math.max(0, Math.min(duration, p.sfxFadeOut == null ? .05 : Number(p.sfxFadeOut) || 0)) }] : [];
    });
  }).sort((a,b) => a.t-b.t);
}
