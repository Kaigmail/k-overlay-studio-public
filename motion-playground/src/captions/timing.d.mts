export interface CaptionCue { start: number; end: number; zh: string; en: string }
export function parseCaptionCues(raw?: unknown): CaptionCue[];
export const CAPTION_SOUNDS: { value: string; label: string; file: string }[];
export interface CaptionSoundEvent { t: number; duration: number; file: string; sfx: string; kind: string; volume: number }
export function captionSoundEvents(cards: { kind: string; start: number; end: number; params: Record<string, unknown> }[]): CaptionSoundEvent[];

export type CaptionStyle = 'bounce' | 'reveal' | 'editorial' | 'typewriter' | 'karaoke' | 'wipe' | 'wave' | 'flip' | 'zoom' | 'slam' | 'slide' | 'drop' | 'tracking' | 'focus' | 'glitch' | 'neon' | 'outline' | 'highlight' | 'underline' | 'split' | 'shutter' | 'orbit' | 'elastic';
export const CAPTION_STYLES: CaptionStyle[];
export function isCaptionCardKind(kind: string): boolean;
