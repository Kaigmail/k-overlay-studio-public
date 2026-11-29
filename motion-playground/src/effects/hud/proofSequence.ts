/** Explicit cut points; blank/invalid values preserve the legacy slideshow. */
export function proofSequence(raw:string|undefined,count:number,elapsed:number,stepMs=3000) {
  const times=raw?.trim()?raw.split('|').map(Number):[];
  const valid=times.length===count&&times[0]===0&&times.every((n,i)=>Number.isFinite(n)&&(i===0||n>times[i-1]));
  const idx=valid?Math.max(0,times.findLastIndex(n=>elapsed>=n)):Math.min(Math.floor(elapsed*1000/Math.max(stepMs,500)),Math.max(0,count-1));
  return {idx,offset:valid?times[idx]:0};
}

/** 每页开始翻到的时刻(秒,和 proofSequence 同一套规则):精修版按它排翻页动画 */
export function proofCuts(raw:string|undefined,count:number,stepMs=3000) {
  const times=raw?.trim()?raw.split('|').map(Number):[];
  const valid=times.length===count&&times[0]===0&&times.every((n,i)=>Number.isFinite(n)&&(i===0||n>times[i-1]));
  return valid?times:Array.from({length:Math.max(1,count)},(_,i)=>i*Math.max(stepMs,500)/1000);
}
