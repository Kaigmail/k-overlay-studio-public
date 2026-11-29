export const SFX_SOUNDS = [
  ['pop-light','轻点','轻强调、普通讲述'], ['pop','弹出','行动、关键词'],
  ['pop-cluster','连环弹出','多项列举、累积'], ['whoosh','大转场','揭晓、方向切换'],
  ['whoosh-soft','轻转场','解释、衔接'], ['type','打字声','提问、步骤、输入'],
  ['click','点击','操作、选择'], ['shutter','相机快门','图片、证据、截图'],
  ['chime','清脆提示','章节、金句'], ['ding','达成铃','完成、确认'],
  ['impact','重击','关键结论、警示'], ['hit-soft','轻击','落位、标记'],
  ['glitch','电子故障','异常、错误、不确定'], ['sparkle','闪光','灵感、满意、惊喜'],
  ['rise','上升','成长、数据、递进'],
].map(([value,label,semanticHints])=>({value,label,semanticHints,file:`/sfx/${value}.mp3`}));

export const CAPTION_AUTO_SFX = {
  bounce:'pop', reveal:'pop-light', editorial:'chime', typewriter:'type', karaoke:'click',
  wipe:'whoosh-soft', wave:'pop-light', flip:'whoosh', zoom:'rise', slam:'impact',
  slide:'whoosh-soft', drop:'hit-soft', tracking:'whoosh-soft', focus:'whoosh-soft',
  glitch:'glitch', neon:'sparkle', outline:'type', highlight:'hit-soft', underline:'click',
  split:'pop-cluster', shutter:'whoosh', orbit:'whoosh', elastic:'pop',
};
export const soundVolume = (value, fallback=.45) => value != null && Number.isFinite(Number(value)) ? Math.min(1,Math.max(0,Number(value))) : fallback;
