import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  bezSplit, eBack, eIn, eInOut, eOut, f2, fitFs, frameControls, frameDefaults, frameGeom, Grip, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, MediaEmpty, mediaControl,
  moveControls, moveDefaults, prog, ring, safeZone, sizeControl, sizeOf, textUnits, useLook, useZyClock, ZyClip, type Pt, type ZyLookParams, ZyStage,
} from "./kit";
import { FIT_OPTIONS, frameFromMedia, resolveFit, useMediaRatio } from "./kit";
import { MediaImg } from "../MediaImg";

export interface ZyShotPeelParams extends ZyLookParams {
  img: string;
  title: string;
  note: string;
  titleSize: number;
  /** 人一旁一张 / 贴底,字在贴纸旁边 / 胶带粘在角上 */
  layout: "side" | "strip" | "tape";
  side: "left" | "right";
  /** 从哪个角开始贴。auto = 靠画面外的那个角,翻起来的部分不经过人脸 */
  peelFrom: "auto" | "tl" | "tr" | "bl" | "br";
  frameRatio: "auto" | "wide" | "square" | "tall";
  fit: "auto" | "cover" | "contain";
  /** 面条手捏着翻起来的那个角 */
  hand: boolean;
  textDX: number; textDY: number;
  imgDX: number; imgDY: number; imgDW: number;
  __start?: number;
  __end?: number;
}

/** 圆角矩形采样成凸多边形,好做半平面裁剪 */
function rrPoly(w: number, h: number, r: number) {
  const pts: Pt[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + (i / 6) * (Math.PI / 2);
      pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    }
  };
  corner(w - r, r, -Math.PI / 2);
  corner(w - r, h - r, 0);
  corner(r, h - r, Math.PI / 2);
  corner(r, r, Math.PI);
  return pts;
}
/** 留下 keep·(dot(p,n)-s) >= 0 的那部分 */
function clipPlane(poly: Pt[], n: Pt, s: number, keep: 1 | -1) {
  const v = (p: Pt) => keep * (p.x * n.x + p.y * n.y - s);
  const out: Pt[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const a = v(p), b = v(q);
    if (a >= 0) out.push(p);
    if ((a >= 0) !== (b >= 0)) {
      const k = a / (a - b);
      out.push({ x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k) });
    }
  });
  return out;
}
const polyD = (p: Pt[]) => (p.length ? `M${p.map((q) => `${f2(q.x)} ${f2(q.y)}`).join("L")}Z` : "");

/** 贴纸揭开:一张贴纸翻着从一个角往下贴,背面的色块越贴越小,贴到头留个小翘角,面条手再拍平;退场再被揭走 */
function ZyShotPeel({ params, playToken }: EffectProps<ZyShotPeelParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.42);
  const sz = safeZone(stage);
  const vertical = sz.vertical;
  const layout = params.layout ?? "side";
  const right = params.side !== "left";
  const img = (params.img ?? "").trim();
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();
  const mr = useMediaRatio(img);
  // 贴纸比例默认跟着素材走:手机竖图给竖贴纸,不裁掉
  const ratio = !params.frameRatio || params.frameRatio === "auto" ? frameFromMedia(mr.ratio) : params.frameRatio;

  // ── 贴纸的大小和位置
  const base = (() => {
    if (layout === "strip") return vertical ? { w: 520, h: 560 } : { w: 540, h: 300 };
    if (layout === "tape") return vertical ? { w: 760, h: 500 } : { w: 600, h: 420 };
    if (vertical) return ratio === "tall" ? { w: 440, h: 560 } : ratio === "square" ? { w: 540, h: 540 } : { w: 900, h: 540 };
    return ratio === "tall" ? { w: 460, h: 620 } : ratio === "square" ? { w: 540, h: 540 } : { w: 570, h: 400 };
  })();
  const ig = frameGeom(params, "img", base.w);
  const W = base.w * ig.k, H = base.h * ig.k;
  const textW = title || note;
  const sideX = right ? (sz.side.right.x0 + sz.side.right.x1) / 2 : (sz.side.left.x0 + sz.side.left.x1) / 2;
  let cx: number, cy: number;
  if (layout === "strip") {
    cx = vertical ? (right ? stage.w - 60 - W / 2 : 60 + W / 2) : right ? stage.w - 70 - W / 2 : 70 + W / 2;
    cy = vertical ? sz.band.bottom.y0 + 16 + H / 2 : stage.h - 48 - H / 2;
  } else if (layout === "tape") {
    cx = vertical ? stage.w / 2 + (right ? 30 : -30) : right ? stage.w - 340 : 340;
    cy = vertical ? sz.band.bottom.y0 + 40 + H / 2 : 300;
  } else {
    cx = vertical ? (ratio === "wide" ? stage.w / 2 : right ? stage.w - 90 - W / 2 : 90 + W / 2) : sideX;
    cy = vertical ? sz.band.bottom.y0 + 40 + H / 2 : stage.h / 2 - 40;
  }
  cx += ig.dx;
  cy += ig.dy;
  const rot = (layout === "tape" ? (right ? 5 : -5) : right ? -2.6 : 2.6) * look.tilt + look.jit(0) * 2.4;

  // ── 从哪个角贴
  const auto = vertical ? (right ? "br" : "bl") : layout === "strip" ? (right ? "br" : "bl") : right ? "tr" : "tl";
  const from = params.peelFrom && params.peelFrom !== "auto" ? params.peelFrom : auto;
  const A: Pt = { x: from.endsWith("r") ? W : 0, y: from.startsWith("b") ? H : 0 };
  const C: Pt = { x: W - A.x, y: H - A.y };
  const len = Math.hypot(C.x - A.x, C.y - A.y);
  const lean = 0.16 + look.jit(1) * 0.12;
  const u0: Pt = { x: (C.x - A.x) / len, y: (C.y - A.y) / len };
  const n: Pt = { x: u0.x * Math.cos(lean) - u0.y * Math.sin(lean), y: u0.x * Math.sin(lean) + u0.y * Math.cos(lean) };
  const proj = (p: Pt) => p.x * n.x + p.y * n.y;
  const cornersP = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: 0, y: H }, { x: W, y: H }];
  const sMin = Math.min(...cornersP.map(proj));
  const sMax = Math.max(...cornersP.map(proj));
  const farC = cornersP.reduce((m, p) => (proj(p) > proj(m) ? p : m));
  const range = sMax - sMin;

  // ── 动作:贴到 94% 留个翘角 → 手拍平 → 退场揭回去
  const sweepEnd = 0.96;
  const patAt = 1.14;
  const sweep = eInOut(prog(t, 0.06, sweepEnd));
  const patDone = eOut(prog(t, patAt, patAt + 0.1));
  const peelBack = eIn(prog(leave, 0, 0.86));
  const kept = lerp(sweep * 0.93, 1, patDone) * (1 - peelBack);
  const s = sMin + range * kept;
  const flat = kept >= 0.9995;
  const r = Math.min(26, W * 0.06);
  const poly = rrPoly(W, H, r);
  const stuck = clipPlane(poly, n, s, -1);
  const rest = flat ? [] : clipPlane(poly, n, s, 1);
  const reflect = (p: Pt) => {
    const k = 2 * (proj(p) - s);
    return { x: p.x - k * n.x, y: p.y - k * n.y };
  };
  const flap = rest.map(reflect);
  // 翻起来的部分靠折痕的一条深色,显出是折过去的
  const creaseW = Math.min(46, range * 0.1);
  const crease = clipPlane(flap, n, s - creaseW, 1);

  // ── 拍平时整张压一下
  const patTau = t - patAt;
  const pat = ring(patTau, 22, 9) * 0.035;
  const sq = patTau > 0 ? pat : 0;
  const gone = peelBack >= 1 || leave >= 1;
  const appear = t > 0.02;

  const b = Math.max(10, Math.min(16, W * 0.026)); // 白边
  const clip = stuck.map((p) => `${f2(p.x - b)}px ${f2(p.y - b)}px`).join(",");
  const [flapBg] = look.tile(1);
  const edge = look.material === "sticker" ? "#ffffff" : "#ffffff";

  // ── 手:捏着翻起来的尖
  const handOn = params.hand !== false;
  const local2stage = (p: Pt): Pt => {
    const a = (rot * Math.PI) / 180;
    const x = p.x - W / 2, y = p.y - H / 2;
    return { x: cx + x * Math.cos(a) - y * Math.sin(a), y: cy + x * Math.sin(a) + y * Math.cos(a) };
  };
  const tip = local2stage(flat ? farC : reflect(farC));
  const fromLow = vertical || from.startsWith("b");
  const p0: Pt = vertical
    ? { x: right ? stage.w + 40 : -40, y: 1700 + look.jit(2) * 60 }
    : fromLow
      ? { x: right ? stage.w + 40 : -40, y: stage.h - 200 }
      : { x: right ? stage.w + 40 : -40, y: 180 };
  const p1: Pt = { x: lerp(p0.x, tip.x, 0.4) + look.jit(3) * 70, y: lerp(p0.y, tip.y, 0.1) + (fromLow ? 90 : 120) };
  const p2: Pt = { x: lerp(p0.x, tip.x, 0.8), y: tip.y + (fromLow ? 200 : -180) + look.jit(4) * 50 };
  const armIn = eOut(prog(t, 0.02, 0.2));
  const armBack = eInOut(prog(t, patAt + 0.18, patAt + 0.5));
  const armOut = eOut(prog(leave, 0, 0.3)) * (1 - eOut(prog(leave, 0.72, 1)));
  const u = Math.max(armOut, armIn * (1 - armBack));
  const arm = bezSplit(p0, p1, p2, tip, Math.max(0.001, u));

  // ── 字
  const tx = Number(params.textDX) || 0;
  const ty = Number(params.textDY) || 0;
  const titleWant = sizeOf(62, params.titleSize) * (vertical ? 1.1 : 1);
  const beside = layout === "strip" && textW;
  // 贴底版的字摆在贴纸旁边,其余版式压在贴纸的角上
  const room = beside
    ? (vertical ? (right ? cx - W / 2 - 80 : stage.w - (cx + W / 2) - 80) : 560)
    : vertical ? stage.w - 120 : 560;
  const titleFs = title ? fitFs(title, room, titleWant, 26, 1.1) : 0;
  const noteFs = note ? fitFs(note, room, titleWant * 0.58, 20, 1.1) : 0;
  const titleW = (textUnits(title) + 1) * titleFs;
  const noteW = (textUnits(note) + 1) * noteFs;
  const clampX = (x: number, tw: number) => Math.max(40, Math.min(stage.w - tw - 40, x));
  let titleX: number, titleY: number, noteX: number, noteY: number;
  if (beside) {
    const gap = 34;
    const rightEdge = right ? cx - W / 2 - gap : stage.w;
    titleX = right ? rightEdge - titleW : cx + W / 2 + gap;
    noteX = right ? rightEdge - noteW : cx + W / 2 + gap;
    titleY = cy - (titleFs * 1.5 + (note ? noteFs * 1.8 : 0)) / 2;
    noteY = titleY + (title ? titleFs * 1.62 : 0);
  } else if (layout === "tape") {
    titleX = clampX(cx - titleW / 2, titleW);
    titleY = cy + H / 2 - titleFs * 0.8;
    noteX = clampX(cx - noteW / 2 + 40, noteW);
    noteY = titleY + (title ? titleFs * 1.56 : 0);
  } else {
    titleX = clampX(vertical ? cx - W / 2 - 14 : right ? cx - W / 2 - 34 : cx + W / 2 + 34 - titleW, titleW);
    titleY = cy - H / 2 - titleFs * 0.76;
    noteX = clampX(vertical ? cx + W / 2 - noteW + 12 : right ? cx + W / 2 - noteW + 16 : cx - W / 2 - 16, noteW);
    noteY = cy + H / 2 - noteFs * 0.6;
  }
  const slap = (at: number) => {
    const p = prog(t, at, at + 0.14);
    const e = eIn(p);
    const tau = t - (at + 0.14);
    const sqT = tau > 0 ? ring(tau, 24, 10) * 0.16 : 0;
    const k = (lerp(1.7, 1, e) * (1 - eIn(prog(leave, 0, 0.6))));
    return { o: t >= at ? 1 : 0, sx: k * (1 - sqT), sy: k * (1 + sqT) };
  };
  const ta = slap(patAt - 0.04);
  const tb = slap(patAt + 0.1);
  const [tBg, tFg] = look.tile(0);
  const [nBg, nFg] = look.tileNot(tBg, 3);

  // 胶带:贴好后啪地粘上两角
  const tapeIn = (at: number) => eBack(prog(t, at, at + 0.14)) * (1 - eIn(prog(leave, 0, 0.3)));
  const tapeC = look.tile(3)[0];

  const fitNow = resolveFit(params.fit, mr.ratio, W - b * 2, H - b * 2);
  return (
    <ZyStage look={look} lands={f2(patAt)}>
      <ZyClip look={look}>
        {!gone && appear && (
          <div
            className="zy-sp-sticker"
            {...ig.drag}
            style={{
              left: cx - W / 2, top: cy - H / 2, width: W, height: H,
              transform: `rotate(${f2(rot)}deg) scale(${f2(1 + sq)},${f2(1 - sq)})`,
            }}
          >
            <svg className="zy-mat" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
              <MatShape d={polyD(stuck)} fill={edge} look={look} viewScale={1} glossK={0.3} />
            </svg>
            <div
              className={`zy-sp-img${fitNow === "contain" ? " zy-sp-img--contain" : ""}`}
              {...mr.bind}
              style={{ left: b, top: b, width: W - b * 2, height: H - b * 2, borderRadius: Math.max(6, r - b), clipPath: `polygon(${clip})`, background: fitNow === "contain" || !img ? look.tile(2)[0] : undefined }}
            >
              {img ? <MediaImg src={img} tStart={(params.__start ?? 0) + 0.06} /> : <MediaEmpty size={Math.min(W, H) * 0.13} lid={0.14} gx={right ? -0.14 : 0.14} />}
            </div>
            {!flat && (
              <svg className="zy-mat" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
                <MatShape d={polyD(flap)} fill={flapBg} look={look} viewScale={1} />
                <path d={polyD(crease)} fill="#111014" fillOpacity={0.2} />
              </svg>
            )}
            <Grip p="img" />
          </div>
        )}
        {layout === "tape" && !gone && (
          [0, 1].map((i) => {
            const k = tapeIn(patAt + 0.02 + i * 0.08);
            const p = local2stage({ x: i ? W - 16 : 16, y: 12 });
            return (
              <span
                key={i}
                className="zy-sp-tape zy-surface"
                style={{ left: p.x - 76, top: p.y - 24, width: 152, height: 48, background: tapeC, opacity: k > 0 ? 0.88 : 0, transform: `rotate(${f2((i ? 40 : -40) + rot + look.jit(5 + i) * 6)}deg) scale(${f2(k)})` }}
              />
            );
          })
        )}
        {title && (
          <div
            className="zy-ss-tag zy-big zy-surface"
            data-drag-x="textDX"
            data-drag-y="textDY"
            style={{ left: titleX + tx, top: titleY + ty, fontSize: titleFs, background: tBg, color: tFg, pointerEvents: "auto", cursor: "move", opacity: ta.o, transform: `rotate(${f2(-3.4 * look.tilt + look.jit(7) * 3)}deg) scale(${f2(ta.sx)},${f2(ta.sy)})` }}
          >
            {title}
          </div>
        )}
        {note && (
          <div
            className="zy-ss-tag zy-big zy-surface"
            data-drag-x="textDX"
            data-drag-y="textDY"
            style={{ left: noteX + tx, top: noteY + ty, fontSize: noteFs, background: nBg, color: nFg, pointerEvents: "auto", cursor: "move", opacity: tb.o, transform: `rotate(${f2(2.4 * look.tilt + look.jit(8) * 3)}deg) scale(${f2(tb.sx)},${f2(tb.sy)})` }}
          >
            {note}
          </div>
        )}
        {handOn && u > 0.001 && (
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
            <path className="zy-noodle zy-noodle--arm" d={arm.d} />
            <g transform={`translate(${f2(arm.end.x)} ${f2(arm.end.y)}) rotate(${f2((arm.angle * 180) / Math.PI)})`}>
              <circle cx={-30} cy={0} r={38} fill={look.line} />
              <rect x={-26} y={-15} width={56} height={30} rx={15} fill={look.line} />
            </g>
          </svg>
        )}
      </ZyClip>
    </ZyStage>
  );
}

export const zyShotPeelDef: EffectDef<ZyShotPeelParams> = {
  id: "zy-shot-peel",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyShotPeel",
  description: "贴纸揭开 · 素材像一张贴纸,面条手捏着翻起来的角从一头往另一头贴,背面的色块越贴越小,最后拍平;退场再被揭走",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "shot",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    img: "",
    title: "",
    note: "",
    titleSize: 100,
    layout: "side",
    side: "right",
    peelFrom: "auto",
    frameRatio: "auto",
    fit: "auto",
    hand: true,
    ...moveDefaults("text"),
    ...frameDefaults("img"),
  } as ZyShotPeelParams,
  controls: [
    mediaControl("img", "截图或视频"),
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    sizeControl("titleSize", "字号"),
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "人一旁一张", value: "side" }, { label: "贴底,字在贴纸旁边", value: "strip" }, { label: "胶带粘在角上", value: "tape" }],
    },
    { key: "side", label: "放在哪边", type: "select", options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }] },
    {
      key: "peelFrom", label: "从哪个角开始贴", type: "select",
      options: [{ label: "自动(不经过人脸)", value: "auto" }, { label: "左上", value: "tl" }, { label: "右上", value: "tr" }, { label: "左下", value: "bl" }, { label: "右下", value: "br" }],
    },
    {
      key: "frameRatio", label: "贴纸比例(「人一旁」版式)", type: "select",
      options: [{ label: "跟着素材", value: "auto" }, { label: "横", value: "wide" }, { label: "方", value: "square" }, { label: "竖", value: "tall" }],
    },
    { key: "fit", label: "素材怎么放", type: "select", options: FIT_OPTIONS },
    { key: "hand", label: "面条手", type: "toggle" },
    ...frameControls("img", "贴纸"),
    ...moveControls("text", "标题和小字"),
  ],
  Component: ZyShotPeel,
};
