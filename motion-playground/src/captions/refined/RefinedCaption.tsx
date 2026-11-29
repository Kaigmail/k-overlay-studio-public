import type { CSSProperties, ReactNode } from 'react';
import { stageSize, useStageRatio } from '../../stage';
import { layoutCaption, refinedShadow, timeScale, type RefinedCtx, type RefinedStyleDef, type RefinedUnit } from './base';

export interface RefinedCaptionProps {
  def: RefinedStyleDef;
  text: string;
  keyword?: string;
  keywordMode?: string;
  keywordIndex?: number;
  age: number;
  duration: number;
  speed: number;
  color: string;
  emphasis: number;
  size: number;
  lineHeight: number;
  align: 'left' | 'center' | 'right';
  detailA: number;
  detailB: number;
  direction: string;
  strokeOn: boolean;
  strokeW: number;
  strokeColor: string;
  karaokeSegments?: string;
  karaokeTimes?: string;
}

/** 字幕块在画面里的左右总留白(px):竖版两边各 ≥48,再扣掉字幕块内边距 */
const SIDE_GAP = 96 + 32;

/** 精修版渲染外壳:换行、计时、阴影、逐字摆放全在这里,样式文件只回答「这个字这一帧什么姿态」 */
export function RefinedCaption(p: RefinedCaptionProps) {
  const { def } = p;
  const stageW = stageSize(useStageRatio()).w;
  const layout = layoutCaption({
    text: p.text, keyword: p.keyword, keywordMode: p.keywordMode, keywordIndex: p.keywordIndex,
    size: p.size, fontScale: def.fontScale, emScale: def.emScale * Math.max(0.5, p.emphasis),
    letterSpacing: def.letterSpacing, lineHeight: p.lineHeight, refPx: def.refPx,
    maxWidth: Math.min(stageW * 0.88, stageW - SIDE_GAP), readEm: def.readEm, direction: p.direction,
  });
  const k = timeScale(p.speed, p.duration, def.needSeconds(layout));
  const ctx: RefinedCtx = { t: p.age * k, dur: p.duration * k, layout, color: p.color, detailA: p.detailA, detailB: p.detailB,
    age: p.age, realDur: p.duration, karaokeSegments: p.karaokeSegments, karaokeTimes: p.karaokeTimes };

  const glyph = (u: RefinedUnit) => {
    const f = def.glyph(ctx, u);
    const style: CSSProperties = {
      opacity: Number(clampOpacity(f.o).toFixed(4)),
      transform: `${f.rx ? `perspective(${(f.persp ?? 600).toFixed(0)}px) ` : ''}translate(${f.x.toFixed(2)}px,${f.y.toFixed(2)}px) ${f.rx ? `rotateX(${f.rx.toFixed(2)}deg) ` : ''}scale(${f.sx.toFixed(4)},${f.sy.toFixed(4)})${f.rot ? ` rotate(${f.rot.toFixed(2)}deg)` : ''}${f.skew ? ` skewX(${f.skew.toFixed(2)}deg)` : ''}`,
      filter: f.blur > 0.05 ? `blur(${f.blur.toFixed(2)}px)` : undefined,
      color: f.color,
      ...(f.mask ? { WebkitMaskImage: f.mask, maskImage: f.mask } : null),
      ...(f.hideText ? { WebkitTextFillColor: 'transparent' } : null),
      ...(f.shadow ? { ['--rcap-shadow' as string]: f.shadow } : null),
      ...(def.glyphDecor ? { position: 'relative' as const } : null),
      ...(u.em ? { fontSize: `${layout.emScale}em`, fontWeight: def.emWeight, transformOrigin: def.emOrigin } : null),
    };
    return <span className={u.em ? 'rcap-ch rcap-em' : 'rcap-ch'} key={u.seq} style={style}>{u.text === ' ' ? ' ' : u.text}{def.glyphDecor?.(ctx, u)}</span>;
  };

  // 有整行装饰的样式才包一层(没有时 DOM 与以前完全一样)
  const wrapLine = (li: number, kids: ReactNode, row: RefinedUnit[]) => def.lineDecor
    ? <span className="rcap-lwrap" style={{ display: 'inline-block', position: 'relative', isolation: 'isolate' }}>{kids}{def.lineDecor(ctx, li, row)}</span>
    : kids;

  return (
    <div className="rcap" style={{
      fontSize: `${layout.fontPx.toFixed(2)}px`, fontWeight: def.weight, letterSpacing: `${def.letterSpacing}em`,
      alignItems: p.align === 'left' ? 'flex-start' : p.align === 'right' ? 'flex-end' : 'center',
      ['--rcap-shadow' as string]: refinedShadow(layout.px, p.strokeOn, p.strokeW, p.strokeColor),
      // 同值备份一份:字本体把阴影关掉时,叠在上面的复制层(如上下拼合的半字)从这里取回
      ['--rcap-shadow-base' as string]: refinedShadow(layout.px, p.strokeOn, p.strokeW, p.strokeColor),
    }}>
      {layout.lines.map((row, li) => (
        <div className="rcap-line" key={li} style={{ height: `${layout.lineHeightPx.toFixed(2)}px`, lineHeight: `${layout.lineHeightPx.toFixed(2)}px` }}>
          {wrapLine(li, row.map((u, i) => {
            if (u.group < 0) return glyph(u);
            if (i > 0 && row[i - 1].group === u.group) return null;
            const g = layout.groups[u.group];
            return <span className="rcap-group" key={`g${u.seq}`}>{g.units.map(glyph)}{def.groupDecor?.(ctx, g)}</span>;
          }), row)}
        </div>
      ))}
    </div>
  );
}

const clampOpacity = (o: number) => Math.max(0, Math.min(1, o));
