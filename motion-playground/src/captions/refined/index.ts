import type { RefinedStyleDef } from './base';
import { bounceRefined } from './bounce';
import { dropRefined } from './drop';
import { slamRefined } from './slam';
import { zoomRefined } from './zoom';
import { elasticRefined } from './elastic';
import { waveRefined } from './wave';
import { flipRefined } from './flip';
import { revealRefined } from './reveal';
import { typewriterRefined } from './typewriter';
import { karaokeRefined } from './karaoke';
import { wipeRefined } from './wipe';
import { highlightRefined } from './highlight';
import { underlineRefined } from './underline';
import { slideRefined } from './slide';
import { splitRefined } from './split';
import { shutterRefined } from './shutter';
import { trackingRefined } from './tracking';
import { focusRefined } from './focus';
import { glitchRefined } from './glitch';
import { neonRefined } from './neon';
import { outlineRefined } from './outline';
import { orbitRefined } from './orbit';
import { editorialRefined } from './editorial';

/** 有精修实现的字幕样式。没登记的样式即使开了「精修版动效」也照旧走原版。 */
export const REFINED: Partial<Record<string, RefinedStyleDef>> = {
  bounce: bounceRefined,
  drop: dropRefined, slam: slamRefined, zoom: zoomRefined, elastic: elasticRefined, wave: waveRefined, flip: flipRefined,
  reveal: revealRefined, typewriter: typewriterRefined, karaoke: karaokeRefined, wipe: wipeRefined, highlight: highlightRefined, underline: underlineRefined,
  slide: slideRefined, split: splitRefined, shutter: shutterRefined, tracking: trackingRefined, focus: focusRefined,
  glitch: glitchRefined, neon: neonRefined, outline: outlineRefined, orbit: orbitRefined, editorial: editorialRefined,
};
