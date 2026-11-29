import { CaptionTrack, motionCaptionDefaults, motionCaptionControls, type CaptionTrackParams } from '../hud/MotionCaptionTrack';
import type { Control, EffectProps } from '../types';
export interface CaptionCardParams extends CaptionTrackParams { title: string; keyword: string; subtitle: string; variant: string }
export const CAPTION_CARD_DEFAULTS: CaptionCardParams = {
  ...motionCaptionDefaults, title: '把每一句话讲清楚', keyword: '讲清楚', subtitle: '',
  variant: 'default', lines: '', captionStyle: 'reveal', captionSound: 'auto', captionSize: 44,
  captionY: 78, captionEmphasis: 1, strokeOn: true, strokeW: 2, showEn: false,
  captionDetailA: 1, captionDetailB: 1, captionDirection: 'left',
  keywordMode: 'first', keywordIndex: 1,
  captionLineHeight: 1.35, captionAlign: 'center',
};
export const captionCardControls: Control[] = [
  { key: 'title', label: '字幕原文（可换行）', type: 'textarea', rows: 3 },
  { key: 'keyword', label: '强调词（原文中的词语）', type: 'text' },
  { key: 'keywordMode', label: '重复词强调范围', type: 'select', options: [{label:'首次出现',value:'first'},{label:'全部出现',value:'all'},{label:'指定第几次',value:'index'}] },
  { key: 'keywordIndex', label: '强调第几次出现', type: 'range', min: 1, max: 20, step: 1 },
  { key: 'captionLineHeight', label: '多行字幕行距', type: 'range', min: 1, max: 2, step: .05 },
  { key: 'captionAlign', label: '多行字幕对齐', type: 'select', options: [{label:'居中',value:'center'},{label:'左对齐',value:'left'},{label:'右对齐',value:'right'}] },
  { key: 'subtitle', label: '小字翻译（可留空）', type: 'text' },
  { key: 'captionDetailA', label: '动画细节 A', type: 'range', min: 0, max: 2, step: .05 },
  { key: 'captionDetailB', label: '动画细节 B', type: 'range', min: 0, max: 2, step: .05 },
  { key: 'captionDirection', label: '动作方向', type: 'select', options: [{ label: '从左向右', value: 'left' }, { label: '从右向左', value: 'right' }] },
  ...motionCaptionControls.filter(c => !['lines','showEn','accent','theme'].includes(c.key)),
];
export function CaptionCard({ params, playToken, style }: EffectProps<CaptionCardParams> & { style: CaptionTrackParams['captionStyle'] }) {
  const start = params.__start ?? 0, end = params.__end ?? start + 6;
  const raw = String(params.title ?? '');
  const keyword = String(params.keyword ?? '');
  return <CaptionTrack playToken={playToken} params={{ ...params, captionStyle: style,
    __cue: {start, end, zh: raw, en: params.subtitle || ''}, captionKeyword: keyword,
    // Audio only needs times. Keep arbitrary subtitle characters out of the table parser.
    lines: `${start}|${end}|caption`, showEn: Boolean(params.subtitle),
  }} />;
}
