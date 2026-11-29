import { MediaImg } from "../hud/MediaImg";

/** Fixed geometry, sampled by timeline time; never use random() or animated SVG filters. */
export function Texture({ strength, t = 0, kind = "grain" }: { strength: number; t?: number; kind?: string }) {
  const frame = Math.floor(t * 7) % 17;
  return <svg className={`pack-texture texture-${kind}`} viewBox="0 0 800 500" preserveAspectRatio="none" aria-hidden="true" style={{ opacity: strength }}>
    {Array.from({ length: 220 }, (_,i) => <rect key={i} x={(i*137+frame*23)%800} y={(i*79+frame*31)%500}
      width={kind === "xerox" ? 2+i%17 : 1+i%3} height={1+i%2} fill="currentColor" stroke="none" opacity={.2+(i%5)*.14}/>)}
    {kind === "film" && <path d={`M${180+frame*11} 0V500M${650-frame*7} 0V500`} stroke="currentColor" strokeWidth=".7" opacity=".25"/>}
  </svg>;
}
export function Picture({ src, start, index = 0 }: { src: string; start?: number; index?: number }) {
  return src ? <MediaImg src={src} tStart={start} className="pack-picture"/> : <div className={`pack-photo-placeholder photo-${index}`}>
    <svg viewBox="0 0 400 260" aria-label="示意照片，可替换为你的素材"><circle cx="295" cy="66" r="30" fill="currentColor" stroke="none" opacity=".6"/><path d="M0 240L105 70L240 240M160 250L285 114L400 250" fill="currentColor" opacity=".4"/></svg>
    <span>添加你的照片</span>
  </div>;
}
export function Cursor({ clicked = false }: { clicked?: boolean }) {
  return <svg className="pack-cursor" viewBox="0 0 64 76" aria-hidden="true"><path d="M8 5V58L21 46L32 69L44 63L32 41H51Z" fill="white" stroke="#20252d" strokeWidth="3"/>{clicked && <g fill="none" stroke="var(--sp-accent)" strokeWidth="3"><circle cx="10" cy="9" r="8"/><path d="M10 0V-8M0 8H-9M20 2L26-4"/></g>}</svg>;
}
export function FolderIcon() {
  return <svg className="pack-folder" viewBox="0 0 160 120" aria-hidden="true"><path d="M8 22Q8 12 18 12H63L78 28H143Q152 28 152 38V104H8Z" fill="currentColor" stroke="none" opacity=".7"/><path d="M8 47H153L144 110H15Z" fill="currentColor" stroke="currentColor" strokeLinejoin="round" strokeWidth="6"/></svg>;
}
