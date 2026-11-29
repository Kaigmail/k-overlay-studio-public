import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { colorControl, eBack, eOut, f2, fitBox, HAND_CONTROL, HandText, frameControls, frameDefaults, frameGeom, Grip, KIT_CONTROLS, KIT_DEFAULTS, KitBox, MediaMock, mediaControl, PAPER_CONTROL, PaperBg, prog, resolveKit, ScrapStage, Stroke, useScrapClock, type ScrapHand, type ScrapPaper } from "./kit";
import { CAM_CONTROLS, CAM_DEFAULTS, camPip, ScrapCam, type CamSafe } from "./cam";

export interface ScrapWallParams extends Record<string, unknown> {
  paper: ScrapPaper;
  hand: ScrapHand;
  /** 绳子和红笔的颜色 */
  edge: string;
  /** 版式:晾片绳 / 接触印样 / 胶片一条 */
  layout: "scatter" | "grid" | "strip";
  title: string;
  note: string;
  titleSize: number;
  /** 一张素材都没填时示意几张;填了就按实际张数 */
  count: number;
  /** 第一张落下的秒 */
  startAt: number;
  /** 每张间隔 */
  gap: number;
  img1: string; img2: string; img3: string; img4: string; img5: string; img6: string;
  __start?: number;
  __end?: number;
}

const ASPECT = 0.74;
type Spot = { x: number; y: number; w: number };
/** 只有填了的素材才上墙;一张都没填时才用示意 */
function pics(p: Record<string, unknown>) {
  const all = [p.img1, p.img2, p.img3, p.img4, p.img5, p.img6].map((x) => String(x ?? "")).filter(Boolean);
  if (all.length) return all;
  return Array.from({ length: Math.max(1, Math.min(6, Math.round(Number(p.count) || 4))) }, () => "");
}
/** 晾片绳:一根或几根绳,照片按张数排开。y 是绳子在这里的高度,w 是照片宽 */
function lines(n: number, v: boolean, open: boolean): { y: number; spots: Spot[] }[] {
  const X0 = v ? 50 : open ? 70 : 530, X1 = v ? 1030 : open ? 1850 : 1880;
  const perRow = v ? (n <= 2 ? 1 : 2) : n <= 3 ? n : Math.ceil(n / 2);
  const rows = Math.ceil(n / perRow);
  const w = v ? (n === 1 ? 880 : n === 2 ? 640 : 460) : n === 1 ? 900 : n === 2 ? 620 : n === 3 ? 420 : n === 4 ? 480 : 410;
  const room = v ? (open ? 1400 : 1190) : 0;
  const rowH = v ? Math.min(room / rows, w * ASPECT + 170) : w * ASPECT + 90;
  const top = v ? (open ? 190 : 430) + (room - rows * rowH) / 2 : Math.max(70, (1080 - rows * rowH) / 2 + 10);
  return Array.from({ length: rows }, (_, r) => {
    const m = r === rows - 1 ? n - perRow * (rows - 1) : perRow;
    const cw = (X1 - X0) / m;
    return { y: top + r * rowH, spots: Array.from({ length: m }, (_, i) => ({ x: X0 + cw * (i + 0.5), y: top + r * rowH, w: Math.min(w, cw - 24) })) };
  });
}
function gridSpots(n: number, v: boolean, open: boolean): Spot[] {
  const cols = v ? (n > 2 ? 2 : 1) : n > 4 ? 3 : n > 1 ? 2 : 1;
  const rows = Math.ceil(n / cols);
  const X = v ? 60 : open ? 170 : 540, Y = v ? (open ? 200 : 440) : 90, W = v ? 960 : open ? 1580 : 1320, H = v ? (open ? 1360 : 1120) : 900;
  const cw = W / cols, ch = H / rows;
  const w = Math.min(cw - 44, (ch - 56) / ASPECT);
  return Array.from({ length: n }, (_, i) => ({ x: X + cw * (i % cols + 0.5), y: Y + ch * (Math.floor(i / cols) + 0.5) - (w * ASPECT) / 2, w }));
}
function stripSpots(n: number, v: boolean, open: boolean): Spot[] {
  if (v) {
    const span = open ? 1380 : 1160, ch = span / n;
    const w = Math.min(600, (ch - 20) / ASPECT);
    return Array.from({ length: n }, (_, i) => ({ x: 400, y: (open ? 200 : 430) + ch * (i + 0.5) - (w * ASPECT) / 2, w }));
  }
  const span = 1800, cw = span / n;
  const w = Math.min(620, cw - 26);
  return Array.from({ length: n }, (_, i) => ({ x: 60 + cw * (i + 0.5), y: 690 - (w * ASPECT) / 2, w }));
}
const SAFE: CamSafe = (p, ratio) => {
  const v = ratio === "v";
  const layout = String(p.layout || "scatter");
  if (layout === "strip") return v ? { x: 780, y: 500, w: 280, h: 900 } : { x: 1400, y: 40, w: 480, h: 390 };
  if (!v) return { x: 60, y: 480, w: 440, h: 570 };
  return { x: 730, y: 120, w: 330, h: 300 };
};
const wallHead = (ratio: string, layout: string, camOn: boolean) => {
  const v = ratio === "v";
  if (layout === "strip" && !v) return { left: 92, top: 90, width: camOn ? 1240 : 1600, h: 300 };
  if (v) return { left: 76, top: 150, width: camOn ? 620 : 900, h: 250 };
  return { left: 92, top: 90, width: 400, h: camOn ? 380 : 800 };
};

/** 一张照片:从上面落下来,夹子夹住,在绳上晃着停下 */
function ScrapWall({ params, playToken }: EffectProps<ScrapWallParams>) {
  const ratio = useStageRatio();
  const v = ratio === "v";
  const kit = resolveKit(params, { paper: "white" });
  const { t, D, exit } = useScrapClock(params, playToken);
  const layout = params.layout || "scatter";
  const imgs = pics(params);
  const n = imgs.length;
  const gap = Math.max(0.1, Number(params.gap) || 0.5);
  const start = Number(params.startAt) || 0;
  const span = Number.isFinite(D) ? Math.max(0.1, Math.min(gap, (D - start - 1.1) / Math.max(1, n))) : gap;
  const sheet = eOut(prog(t, 0, 0.45));
  const out = exit(0.32);
  const lands = imgs.map((_, i) => f2(start + span * i + 0.26)).join(",");
  const pen = params.edge || kit.accent;
  // 标题小字都空、也没开小头像:不留标题那块空地,照片占满
  const hasHead = !!(params.title || params.note);
  const open = !hasHead && params.camOn !== true;
  const rows = layout === "scatter" ? lines(n, v, open) : [];
  const spots: Spot[] = layout === "scatter" ? rows.flatMap((r) => r.spots) : layout === "grid" ? gridSpots(n, v, open) : stripSpots(n, v, open);
  const head = wallHead(ratio, layout, params.camOn === true);
  const size = (Number(params.titleSize) || 100) / 100;
  const titleFs = fitBox(params.title ?? "", head.width, Math.min(220, head.h * 0.6), (v ? 88 : 80) * size, 44);
  const noteFs = fitBox(params.note ?? "", head.width, Math.min(150, head.h * 0.36), 40, 30);
  const lineX0 = v || open ? 0 : 500, lineX1 = v ? 1080 : 1920;
  const sag = (x: number, y: number) => y + 46 * 4 * ((x - lineX0) / (lineX1 - lineX0)) * (1 - (x - lineX0) / (lineX1 - lineX0));
  const lastAt = start + span * n;
  const ringK = eOut(prog(t, lastAt + 0.1, lastAt + 0.6));

  return (
    <ScrapStage kit={kit} lands={lands} className="skb-wall" data={{ "data-layout": layout }} style={{ ["--skb-pen" as string]: pen }}>
      <div className="skb-sheet" style={{ transform: `translateY(${f2((1 - sheet) * 104 - out * 104)}%)` }}>
        <PaperBg />
        <KitBox params={params}>
          {layout === "grid" && <div className="skb-wall-sheet" style={v ? { left: 30, top: open ? 170 : 420, width: 1020, height: open ? 1420 : 1170 } : { left: open ? 140 : 510, top: 54, width: open ? 1640 : 1380, height: 972 }} />}
          {layout === "strip" && <div className="skb-wall-film" data-v={v ? "1" : undefined} style={v ? { left: 40, top: open ? 170 : 410, width: 720, height: open ? 1440 : 1200 } : { left: 0, top: 690 - (spots[0].w * ASPECT) / 2 - 62, width: 1920, height: spots[0].w * ASPECT + 124 }} />}
          {hasHead && <div className="skb-wall-head" style={{ left: head.left, top: head.top, width: head.width }}>
            <div className="skb-wall-title" style={{ fontSize: titleFs }}><HandText text={params.title} t={t} at={0.3} /></div>
            {params.note && <div className="skb-wall-sub" style={{ fontSize: noteFs }}><HandText text={params.note} t={t} at={0.56} step={0.03} /></div>}
          </div>}
          {rows.length > 0 && (
            <svg className="skb-wall-line" width={lineX1} height={1920} aria-hidden>
              {rows.map((r, i) => <Stroke key={i} k={eOut(prog(t, 0.2 + i * 0.1, 0.7 + i * 0.1))} d={`M${lineX0} ${r.y}Q${(lineX0 + lineX1) / 2} ${r.y + 92} ${lineX1} ${r.y}`} />)}
            </svg>
          )}
          {spots.map((s, i) => {
            const at = start + span * i;
            const k = prog(t, at, at + 0.26);
            const inK = eOut(k);
            const g = frameGeom(params, `p${i + 1}`, s.w);
            const h = s.w * ASPECT;
            const hang = layout === "scatter";
            const tau = Math.max(0, t - at - 0.26);
            const swing = hang && t > at + 0.26 ? Math.exp(-tau * 2.4) * Math.sin(tau * 7.5 + i) * 5 : 0;
            const clip = eBack(prog(t, at + 0.2, at + 0.42));
            const y = hang ? sag(s.x, s.y) - 10 : s.y;
            const rot = hang ? kit.rot(i % 2 ? 1.4 : -1.2, i + 1, 2) + swing : layout === "grid" ? kit.rot(0, i + 1, 0.6) : 0;
            const fall = hang ? (1 - inK) * -(y + h + 60) : 0;
            return (
              <div key={i} className="skb-photo skb-drag" {...g.drag} data-fx-role="frame" style={{
                left: s.x - s.w / 2, top: y, width: s.w, height: h, transformOrigin: "50% 0",
                opacity: t < at ? 0 : hang ? 1 : f2(Math.min(1, k * 3)),
                transform: `translate(${f2(g.dx)}px,${f2(g.dy + fall)}px) rotate(${f2(rot)}deg) scale(${f2(g.k * (hang ? 1 : 1.12 - 0.12 * inK))})`,
              }}>
                <div className="skb-photo-in">{imgs[i] ? <MediaImg src={imgs[i]} tStart={params.__start} /> : <MediaMock hue={190 + i * 28} />}</div>
                {hang && <i className="skb-wall-pin" style={{ left: s.w / 2 - 15, opacity: f2(Math.min(1, clip)), transform: `scaleY(${f2(clip)})` }} />}
                {!hang && <span className="skb-wall-no">{String(i + 1).padStart(2, "0")}A</span>}
                {layout === "grid" && i === 0 && (
                  <svg className="skb-wall-ring" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden>
                    <Stroke k={ringK} d="M210 8C110 0 12 30 10 140c-2 110 110 154 220 146 110-8 170-70 162-160C386 40 300 4 160 16" />
                  </svg>
                )}
                <Grip p={`p${i + 1}`} />
              </div>
            );
          })}
        </KitBox>
      </div>
      <ScrapCam params={params} t={t} D={D} safe={SAFE} />
    </ScrapStage>
  );
}

export const scrapWallDef: EffectDef<ScrapWallParams> = {
  id: "scrap-wall",
  hideControls: ["kDisplay"],
  addedAt: "2026-11-01",
  name: "ScrapWall",
  description: "晾片绳 · 照片落到绳上,夹子一夹,晃着停下,像暗房晾片。也能换成接触印样(红笔圈片)或一条胶片,讲作品、案例、回忆",
  tags: ["堆叠累积"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  fn: "gallery",
  ...camPip(SAFE),
  demo: { title: "这些都是", note: "一张张攒下来的" },
  defaults: {
    ...KIT_DEFAULTS, ...CAM_DEFAULTS,
    paper: "", hand: "", edge: "", layout: "scatter", titleSize: 100,
    title: "", note: "",
    count: 4, startAt: 0.7, gap: 0.5,
    img1: "", img2: "", img3: "", img4: "", img5: "", img6: "",
    ...frameDefaults("p1", "p2", "p3", "p4", "p5", "p6"),
  },
  controls: [
    PAPER_CONTROL, HAND_CONTROL,
    { key: "layout", label: "版式", type: "select", options: [{ label: "晾片绳", value: "scatter" }, { label: "接触印样", value: "grid" }, { label: "胶片一条", value: "strip" }] },
    colorControl("edge", "红笔颜色(空 = 强调色)"),
    { key: "titleSize", label: "标题大小", type: "range", min: 50, max: 160, step: 1, unit: "%" },
    { key: "title", label: "手写标题", type: "text" },
    { key: "note", label: "手写小字", type: "text" },
    { key: "count", label: "没填素材时示意几张", type: "range", min: 1, max: 6, step: 1, unit: "张" },
    { key: "startAt", label: "第一张落下(s)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "gap", label: "每张间隔(s)", type: "range", min: 0.1, max: 5, step: 0.1, unit: "s" },
    mediaControl("img1", "① 图片/视频"),
    ...frameControls("p1", "①"),
    mediaControl("img2", "② 图片/视频"),
    ...frameControls("p2", "②"),
    mediaControl("img3", "③ 图片/视频"),
    ...frameControls("p3", "③"),
    mediaControl("img4", "④ 图片/视频"),
    ...frameControls("p4", "④"),
    mediaControl("img5", "⑤ 图片/视频"),
    ...frameControls("p5", "⑤"),
    mediaControl("img6", "⑥ 图片/视频"),
    ...frameControls("p6", "⑥"),
    ...CAM_CONTROLS,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapWall,
};
