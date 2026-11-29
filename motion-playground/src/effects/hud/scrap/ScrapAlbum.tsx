import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { MediaImg } from "../MediaImg";
import { eIn, eInOut, eOut, f2, FIT_CONTROL, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, holdBelowChin, KIT_CONTROLS, KIT_DEFAULTS, mediaControl, MediaMock, prog, resolveKit, ScrapBlock, ScrapStage, useMediaRatio, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapAlbumParams extends Record<string, unknown> {
  hand: ScrapHand;
  img1: string;
  img2: string;
  img3: string;
  img4: string;
  img5: string;
  img6: string;
  count: number;
  title: string;
  note: string;
  /** 版式:书脊在左往侧边翻 / 线圈在上往上掀 */
  layout: "book" | "spiral";
  /** 逐张秒数:第一个是翻开封面,后面念到哪张翻到哪张 */
  times: string;
  position: "left" | "right";
  fit: "contain" | "cover";
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

/** 一页上的一张相片:框跟素材比例,四角相角卡住;填了铺满也只是框铺满,默认不裁 */
function AlbumPhoto({ src, boxW, boxH, contain, tStart }: { src: string; boxW: number; boxH: number; contain: boolean; tStart?: number }) {
  const media = useMediaRatio(src);
  const r = src && contain && media.ratio ? media.ratio : boxH / boxW;
  const w = Math.round(Math.min(boxW, boxH / r)), h = Math.round(w * r);
  return (
    <div className="skb-alb-photo skb-media" {...media.bind} style={{ ["--skb-fit" as string]: contain ? "contain" : "cover", left: (boxW - w) / 2, top: (boxH - h) / 2, width: w, height: h }}>
      {src ? <MediaImg src={src} tStart={tStart} /> : <MediaMock />}
      {src && [0, 1, 2, 3].map((i) => <i key={i} className="skb-alb-corner" data-i={i} />)}
    </div>
  );
}

/** 相册翻页:带手写封面的相册合着落下,翻开,念到哪张翻到哪张,翻过去的页在书脊越攒越厚;退场合上落下。没素材只放虚线占位 */
function ScrapAlbum({ params, playToken }: EffectProps<ScrapAlbumParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const spiral = params.layout === "spiral";
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const contain = params.fit !== "cover";
  const filled = [params.img1, params.img2, params.img3, params.img4, params.img5, params.img6].map((x) => String(x ?? "").trim()).filter(Boolean);
  const pages = filled.length ? filled : Array.from({ length: Math.max(1, Math.min(6, Math.round(Number(params.count) || 1))) }, () => "");
  const n = pages.length;
  const title = String(params.title ?? "").trim(), note = String(params.note ?? "").trim();
  const noteF = flowRows([note], v ? 360 : 500, v ? 180 : 96, 36 * is, 26, 1.22);
  const noteRows = note ? noteF.blocks[0] : [];
  const noteH = noteRows.length ? noteRows.length * noteF.fs * 1.22 + 26 : 0;
  const pw = v ? 560 : 500, ph = v ? 400 : 620;
  const spine = spiral ? 0 : 30, ringH = spiral ? 34 : 0;
  const W = v ? 980 : 540;
  const H = v ? 420 : ph + (noteH ? noteH + 10 : 0) + 8;
  const X = v ? (stage.w - W) / 2 : right ? stage.w - W - 40 : 40;
  const Y = v ? 1296 : Math.max(40, (stage.h - H) / 2 - 20);
  const bx = v ? (noteH ? 10 : (W - pw) / 2) : (W - pw) / 2, by = v ? 10 : 0;
  const boxW = pw - spine - 44, boxH = ph - ringH - 44;
  const coverF = flowRows([title], pw - spine - 90, ph - ringH - 120, (v ? 58 : 72) * ts, 30, 1.18);
  const coverRows = title ? coverF.blocks[0] : [];

  const openAt = 0.42, flipDur = 0.46;
  const gap = Math.min(0.85, 3 / Math.max(1, n));
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, n, (i) => openAt + i * (flipDur + gap - 0.3));
  const doneAt = ats[n - 1] + flipDur;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, doneAt + 0.5);
  const exRaw = Number.isFinite(clock.D) ? prog(clock.t, clock.D - 0.34, clock.D - 0.02) : 0;
  const drop = eOut(prog(t, 0, openAt - 0.04));
  // 封面在 ats[0] 翻开;第 i 页在 ats[i+1] 翻走,露出下一页
  const angle = (a: number) => eInOut(prog(t, a, a + flipDur));
  const coverOpen = angle(ats[0]) * (1 - eInOut(prog(exRaw, 0, 0.7)));
  const fall = eIn(prog(exRaw, 0.45, 1));
  const turned = ats.slice(1).filter((a) => t >= a + flipDur).length;
  const axis = spiral ? "rotateX" : "rotateY";
  const flipStyle = (k: number) => ({
    transformOrigin: spiral ? "50% 0" : "0 50%",
    transform: `perspective(1500px) ${axis}(${f2((spiral ? 96 : -96) * k)}deg)`,
    opacity: k > 0.985 ? 0 : 1,
  });
  const inner = { left: spine, top: ringH, width: pw - spine, height: ph - ringH };

  return (
    <ScrapStage kit={kit} lands={f2(ats[0] + flipDur)} itemLands={ats.map((a) => a + flipDur)} className="skb-alb" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} ways={v ? [] : undefined} bleed={v ? 50 : 0}>
        <div style={{ position: "absolute", left: bx, top: by, width: pw, height: ph, transform: `translateY(${f2((v ? stage.h - Y + 80 : -(Y + H + 80)) * (1 - drop) + fall * (stage.h - Y + 120))}px) rotate(${f2(kit.rot(right || v ? 1.2 : -1.2, 1, 1.4) + fall * (right ? 12 : -12))}deg)`, filter: "drop-shadow(0 12px 18px rgba(20,12,4,.42))" }}>
          <div className="skb-alb-back" style={{ inset: 0 }} />
          {/* 底下攒起来的页边:翻走几页就厚几页 */}
          {!spiral && Array.from({ length: Math.min(6, turned + 1) }, (_, i) => <i key={i} className="skb-alb-edge" style={{ left: spine + i * 3 - 8 - turned * 2, top: 6, bottom: 6 }} />)}
          {pages.map((_, i) => {
            const idx = n - 1 - i; // 上面的页后画
            const s = pages[idx];
            const k = idx < n - 1 ? angle(ats[idx + 1]) : 0;
            if (k >= 0.99) return null;
            return (
              <div key={idx} className="skb-alb-page" style={{ ...inner, ...flipStyle(k) }}>
                <div style={{ position: "absolute", left: 22, top: 22, width: boxW, height: boxH }}>
                  <AlbumPhoto src={s} boxW={boxW} boxH={boxH} contain={contain} tStart={params.__start} />
                </div>
                {k > 0 && <i className="skb-alb-shade" style={{ opacity: f2(Math.sin(k * Math.PI) * 0.55) }} />}
                              </div>
            );
          })}
          {coverOpen < 0.99 && (
            <div className="skb-alb-cover" style={{ ...inner, ...flipStyle(coverOpen) }}>
              <i className="skb-alb-inset" />
              {coverRows.length > 0 && <i className="skb-alb-label" />}
              {coverRows.length > 0 && <div className="skb-alb-covertext" style={{ fontSize: coverF.fs, color: "var(--skb-card-ink)" }}>{coverRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={0.04 + i * 0.1} step={0.02} rise={4} /></div>)}</div>}
            </div>
          )}
          {spine > 0 && <div className="skb-alb-spine" style={{ width: spine }}>{[0.2, 0.5, 0.8].map((p, i) => <i key={i} style={{ top: `${p * 100}%` }} />)}</div>}
          {spiral && <svg className="skb-alb-rings" width={pw} height={ringH + 20} viewBox={`0 0 ${pw} ${ringH + 20}`} aria-hidden>
            {Array.from({ length: Math.floor(pw / 46) }, (_, i) => { const x = 24 + i * 46; return <path key={i} d={`M${x} ${ringH + 8}C${x - 10} ${ringH - 6} ${x - 10} 4 ${x} 2C${x + 10} 4 ${x + 10} ${ringH - 6} ${x} ${ringH + 8}`} fill="none" stroke="var(--skb-ink)" strokeWidth="4" strokeLinecap="round" />; })}
          </svg>}
        </div>
        {noteRows.length > 0 && <div className="skb-slip" style={{ position: "absolute", left: v ? bx + pw + 24 : Math.max(0, (W - 500) / 2), top: v ? (H - noteH) / 2 : ph + 10, fontSize: noteF.fs, lineHeight: 1.22, opacity: t < doneAt ? 0 : 1, clipPath: `inset(-20px ${f2(exRaw * 100)}% -20px 0)` }}>
          {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={doneAt + i * 0.14} step={0.025} rise={4} /></div>)}
        </div>}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapAlbumDef: EffectDef<ScrapAlbumParams> = {
  id: "scrap-album",
  hideControls: ["kDisplay", "kTexture", "kEdge"],
  addedAt: "2026-11-02",
  name: "ScrapAlbum",
  description: "相册翻页 · 带手写封面的相册合着落下,翻开,念到哪张翻到哪张,相角卡住相片,框跟素材比例不裁;翻过去的页攒在书脊上;退场合上落下;书脊、线圈两版;没素材只放虚线占位",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "gallery",
  demo: { title: "这些都是", note: "翻到最后这张" },
  holdZone: holdBelowChin,
  defaults: { ...KIT_DEFAULTS, hand: "", img1: "", img2: "", img3: "", img4: "", img5: "", img6: "", count: 2, title: "", note: "", layout: "book", position: "right", fit: "contain", ...TIMES_DEFAULTS, titleSize: 100, itemSize: 100 },
  controls: [
    mediaControl("img1", "第 1 张"), mediaControl("img2", "第 2 张"), mediaControl("img3", "第 3 张"), mediaControl("img4", "第 4 张"), mediaControl("img5", "第 5 张"), mediaControl("img6", "第 6 张"),
    { key: "count", label: "没填素材时占位几页", type: "range", min: 1, max: 6, step: 1, unit: "页" },
    { key: "title", label: "封面写字(可空)", type: "text" },
    { key: "note", label: "手写一句(可空,翻到最后才出)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "书脊侧翻", value: "book" }, { label: "线圈上掀", value: "spiral" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    FIT_CONTROL,
    TIMES_CONTROL,
    { key: "titleSize", label: "封面字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "手写大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapAlbum,
};
