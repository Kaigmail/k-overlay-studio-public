import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { clipEm, eIn, emW, eOut, f2, FIT_CONTROL, frameControls, HAND_CONTROL, KIT_CONTROLS, KIT_DEFAULTS, mediaControl, MediaMock, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, useMediaRatio, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapFrameParams extends Record<string, unknown> {
  hand: ScrapHand;
  img: string;
  line1: string;
  line2: string;
  note: string;
  /** 版式:横屏框 / 竖屏框 */
  layout: "wide" | "tall";
  position: "left" | "right";
  /** 素材怎么放:完整显示,框跟素材比例 / 铺满框 */
  fit: "contain" | "cover";
  titleSize: number;
  __start?: number;
  __end?: number;
}

/** 竖版框的位置和最大尺寸:在下巴以下,字幕排它下面或旁边 */
const FRAME_V = { y: 1318, wideW: 680, wideH: 380, tallW: 300, tallH: 400 };

/** 胶带贴框:没有纸,只有四条胶带一条条拉出来围成框,字直接写在胶带上,视频在框里放;退场一条条撕回去 */
function ScrapFrame({ params, playToken }: EffectProps<ScrapFrameParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const tall = params.layout === "tall";
  const right = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100;
  const line1 = String(params.line1 ?? "").trim(), line2 = String(params.line2 ?? "").trim(), note = String(params.note ?? "").trim();
  const band = 62, side = 40; // 写字的上下两条宽一些
  // 框跟素材比例:胶带压在框外沿,素材露全。版式只决定框最大多大
  const media = useMediaRatio(params.img);
  const contain = params.fit !== "cover";
  const maxW = tall ? (v ? FRAME_V.tallW : 430) : v ? FRAME_V.wideW : 720;
  const maxH = tall ? (v ? FRAME_V.tallH : 700) : v ? FRAME_V.wideH : 640;
  const defaultH = tall ? maxH : v ? FRAME_V.wideH : 405;
  const r = contain && params.img ? media.ratio : null;
  const inW = r ? Math.min(maxW - side, (maxH - band) / r) : maxW - side;
  const W = inW + side;
  const H = r ? inW * r + band : defaultH;
  const X = tall && v ? stage.w - W - 70 : v ? (stage.w - W) / 2 : right ? stage.w - W - 70 : 70;
  const Y = v ? FRAME_V.y : Math.min(stage.h - H - 50, Math.max(70, (stage.h - H) / 2 + (tall ? 0 : 130)));
  const over = 34;
  const ex = Number.isFinite(D) ? prog(t, D - 0.36, D - 0.02) : 0;

  const colTop = kit.accent2, colBot = kit.accent4, colSide = kit.cover;
  const strips = [
    { k: "top", x: -over, y: -band / 2, w: W + over * 2, h: band, rot: kit.rot(-0.9, 1, 1), at: 0.04, dir: "r", col: colTop, text: line1, out: 0.48 },
    { k: "right", x: W - side / 2, y: -over, w: side, h: H + over * 2, rot: kit.rot(0.7, 2, 1), at: 0.26, dir: "d", col: colSide, text: "", out: 0.32 },
    { k: "bottom", x: -over, y: H - band / 2, w: W + over * 2, h: band, rot: kit.rot(0.6, 3, 1), at: 0.46, dir: "l", col: colBot, text: note || line2, out: 0.16 },
    { k: "left", x: -side / 2, y: -over, w: side, h: H + over * 2, rot: kit.rot(-0.8, 4, 1), at: 0.64, dir: "u", col: colSide, text: "", out: 0 },
  ];
  const mediaK = eOut(prog(t, 0.34, 0.86));
  const mediaOut = eIn(prog(ex, 0.55, 1));
  const twoBottom = !!note && !!line2;

  const Written = ({ s, w, col, tMark }: { s: string; w: number; col: string; tMark: number }) => {
    const fs = Math.max(26, Math.min(42 * ts, (w - 40) / Math.max(1, emW(s) * 1.06)));
    const str = clipEm(s, (w - 40) / (fs * 1.06));
    const k = eOut(prog(t, tMark, tMark + 0.34));
    return <div className="skb-frm-word" style={{ fontSize: fs, color: kit.on(col), clipPath: `inset(-8px ${f2((1 - k) * 100)}% -8px 0)` }}>{str}</div>;
  };

  return (
    <ScrapStage kit={kit} lands="0.9" className="skb-frm" style={kit.sheetVars}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H} ways={v ? [] : undefined} bleed={over + 10}>
        <div className="skb-frm-media skb-media" {...media.bind} style={{ ["--skb-fit" as string]: contain ? "contain" : "cover", left: side / 2, top: band / 2, width: W - side, height: H - band, opacity: mediaK > 0 ? f2(1 - prog(ex, 0.85, 1)) : 0, clipPath: `inset(${f2((1 - mediaK) * 50)}% ${f2((1 - mediaK) * 50)}% ${f2((1 - mediaK) * 50)}% ${f2((1 - mediaK) * 50)}%)`, transform: `translateY(${f2(mediaOut * 90)}px) rotate(${f2(mediaOut * 3)}deg)` }}>
          {params.img ? <MediaImg src={params.img} tStart={params.__start} /> : <MediaMock hue={212} />}
        </div>
        {strips.map((s, i) => {
          const k = eOut(prog(t, s.at, s.at + 0.26));
          // 退场:从后贴的那条开始撕,贴得越晚撕得越早
          const rip = eIn(prog(ex, s.out, s.out + 0.52));
          const horiz = s.dir === "r" || s.dir === "l";
          const clip = s.dir === "r" ? `inset(-12px ${f2((1 - k) * 100)}% -12px 0)` : s.dir === "l" ? `inset(-12px 0 -12px ${f2((1 - k) * 100)}%)` : s.dir === "d" ? `inset(0 -12px ${f2((1 - k) * 100)}% -12px)` : `inset(${f2((1 - k) * 100)}% -12px 0 -12px)`;
          const peel = horiz ? `translateY(${f2((i === 0 && !v ? -1 : 1) * rip * 150)}px) rotate(${f2((i === 0 ? -1 : 1) * rip * 7)}deg)` : `translateX(${f2((i === 1 ? 1 : -1) * rip * 150)}px) rotate(${f2((i === 1 ? 1 : -1) * rip * 7)}deg)`;
          const torn = polyCss(kit.tornRect(s.w, s.h, 40 + i * 7, 1.6, 9));
          return (
            <div key={s.k} style={{ position: "absolute", left: s.x, top: s.y, width: s.w, height: s.h, clipPath: clip, opacity: k > 0 && rip < 1 ? 1 : 0, transform: `${peel} rotate(${f2(s.rot)}deg)`, transformOrigin: "50% 50%" }}>
              <div className="skb-frm-strip" style={{ background: s.col, clipPath: torn, padding: horiz ? "0 72px" : 0 }}>
                {s.text && horiz && <Written s={s.text} w={twoBottom && i === 2 ? s.w * 0.56 : s.w} col={s.col} tMark={s.at + 0.2} />}
                {i === 2 && twoBottom && <div className="skb-frm-word skb-frm-word-end" style={{ fontSize: Math.max(26, 30 * ts), color: kit.on(s.col) }}>{clipEm(line2, (s.w * 0.36) / (Math.max(26, 30 * ts) * 1.06))}</div>}
              </div>
            </div>
          );
        })}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapFrameDef: EffectDef<ScrapFrameParams> = {
  id: "scrap-frame",
  hideControls: ["kAccent", "kDisplay", "kTexture"],
  addedAt: "2026-11-01",
  name: "ScrapFrame",
  description: "胶带贴框 · 没有纸,四条胶带一条条拉出来围成框,字写在胶带上,视频在框里放,不盖人;退场一条条撕回去",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "video",
  holdZone: (p, ratio) => {
    if (ratio !== "v") return null;
    const tall = p.layout === "tall";
    const w = tall ? FRAME_V.tallW : FRAME_V.wideW, h = tall ? FRAME_V.tallH : FRAME_V.wideH;
    return { x: tall ? 1080 - w - 70 - 34 : (1080 - w) / 2 - 34, y: FRAME_V.y - 31, w: w + 68, h: h + 62, follow: true };
  },
  demo: { line1: "这一段你看", note: "素材放这儿" },
  defaults: { ...KIT_DEFAULTS, hand: "", img: "", line1: "", line2: "", note: "", layout: "wide", position: "right", fit: "contain", titleSize: 100 },
  controls: [
    mediaControl("img", "视频或图片"),
    { key: "line1", label: "上面胶带的字(可空)", type: "text" },
    { key: "line2", label: "下面胶带的字(可空)", type: "text" },
    { key: "note", label: "下面胶带的手写(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "横屏框", value: "wide" }, { label: "竖屏框", value: "tall" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    FIT_CONTROL,
    { key: "titleSize", label: "字大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapFrame,
};
