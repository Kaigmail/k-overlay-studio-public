import { camFocus } from "../../stageAvoid";
import type { EffectDef, EffectProps } from "../../types";
import { stageSize, useStageRatio } from "../../../stage";
import { getDocStyleKit } from "../../../overlay/docStyleKits";
import { resolveCrew } from "../../crewTheme";
import { shapeMask } from "./avatar";
import { CAM_CONTROLS, CAM_DEFAULTS, CamDrag, CamWin, span, type CamParams, type CamWinGeom } from "./camWin";
import {
  dropTimes, eBack, eIn, eOut, f2, layoutText, lerp, lookFrom, LOOK_CONTROLS_FIXED, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, petalR, polar, prog, ring, sizeControl, sizeOf, Tile, tileDrop, tileOut,
  useLook, useZyClock, cardLen, ZyStage, type Pt, type ZyLookParams,
} from "./kit";

export interface ZyCamStickerParams extends ZyLookParams, CamParams {
  note: string;
  /** 左右来回跳 / 对角线跳 / 贴着底边一路蹦过去 */
  layout: "sides" | "diag" | "ground";
  /** 第一站在哪边 */
  side: "left" | "right";
  /** 窗的大小(px) */
  size: number;
  shape: "flower" | "burst" | "both";
  /** 跳几次 */
  hops: number;
  ground: "panel" | "ink" | "tile";
  trail: boolean;
  titleSize: number;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const defaults = {
  ...LOOK_DEFAULTS, ...CAM_DEFAULTS,
  note: "", layout: "sides", side: "left", size: 640, shape: "flower", hops: 2, ground: "panel", trail: true, titleSize: 100,
  ...moveDefaults("text"),
} as ZyCamStickerParams;

const WIPE = 0.3; // 色面盖满画面的时长:盖满之后才接管口播,底下的人才不会闪两层
const POP = 0.34;
const FLOWER = polar(petalR(8, 0.2));
const BURST = polar((a) => {
  const n = 12, u = ((a / (Math.PI * 2)) * n) % 1;
  return 0.72 + 0.28 * Math.abs(2 * u - 1);
});
const MASKS = { flower: shapeMask(FLOWER), burst: shapeMask(BURST) };

/** 跳的各站(窗的中心) */
function stationsOf(p: ZyCamStickerParams, W: number, H: number) {
  const vertical = H > W;
  const size = Math.min(Number(p.size) || 640, W - 120, H - 160);
  const m = size / 2 + 50;
  const hops = Math.max(1, Math.round(Number(p.hops) || 1));
  const flip = p.side === "right";
  const X = (x: number) => (flip ? W - x : x);
  const n = hops + 1;
  const dx = Number(p.camDX) || 0, dy = Number(p.camDY) || 0;
  let list: Pt[];
  if (p.layout === "ground") {
    const y = H - m - (vertical ? 260 : 10);
    list = Array.from({ length: n }, (_, i) => ({ x: X(lerp(m, W - m, i / (n - 1))), y }));
  } else {
    const [a, b]: Pt[] = p.layout === "diag"
      ? [{ x: m, y: vertical ? 200 + m : m }, { x: W - m, y: H - m - (vertical ? 260 : 0) }]
      : vertical
        ? [{ x: W * 0.42, y: 210 + m }, { x: W * 0.58, y: H - m - 280 }]
        : [{ x: m + 50, y: H * 0.52 }, { x: W - m - 50, y: H * 0.47 }];
    list = Array.from({ length: n }, (_, i) => (i % 2 ? { x: X(b.x), y: b.y } : { x: X(a.x), y: a.y }));
  }
  return { size, list: list.map((q) => ({ x: q.x + dx, y: q.y + dy })) };
}

/** 每一跳的起跳、落地时刻,均匀铺在进场和退场之间 */
function scheduleOf(total: number, hops: number) {
  const wipe = span(total, WIPE), pop = span(total, POP);
  const a = wipe + pop, b = total - wipe - pop;
  const gap = Math.max(0.05, (b - a) / (hops + 1));
  const dur = Math.min(0.62, gap * 0.72);
  return { wipe, pop, a, b, dur, lands: Array.from({ length: hops }, (_, j) => a + gap * (j + 1) + dur / 2) };
}

/** 跳的弧线:弧高不超过上方能让窗留在画里的余量,窗不飞出画面 */
function arcAt(a: Pt, b: Pt, u: number, size: number) {
  const room = Math.max(0, Math.min(a.y, b.y) - size * 0.58);
  const h = Math.min(Math.hypot(b.x - a.x, b.y - a.y) * 0.42, size * 0.62, room);
  return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * h };
}

function pathAt(p: ZyCamStickerParams, W: number, H: number, el: number, total: number) {
  const { size, list } = stationsOf(p, W, H);
  const hops = list.length - 1;
  const { lands, dur } = scheduleOf(total, hops);
  let at = 0;
  let hop = -1;
  let u = 0;
  lands.forEach((land, j) => {
    if (el >= land) at = j + 1;
    else if (el > land - dur && hop < 0) { hop = j; u = (el - (land - dur)) / dur; }
  });
  const from = list[hop >= 0 ? hop : at], to = list[hop >= 0 ? hop + 1 : at];
    const e = hop >= 0 ? u : 0;
  const pos = hop >= 0 ? arcAt(from, to, e, size) : from;
  return { size, list, at, hop, u, lands, dur, pos };
}

/** 口播窗此刻的几何,预览(def.pipAt)和导出(卡里)都调它 */
export function stickerGeom(params: Record<string, unknown>, ratio: "h" | "v" | "4:3", el: number, total: number): CamWinGeom | undefined {
  const p = { ...defaults, ...params } as ZyCamStickerParams;
  const { w: W, h: H } = stageSize(ratio);
  const { wipe, pop } = scheduleOf(total, Math.max(1, Math.round(Number(p.hops) || 1)));
  if (el < wipe || el >= total - wipe) return undefined;
  const q = pathAt(p, W, H, el, total);
  const seed = lookFrom(resolveCrew(getDocStyleKit("zy"), p)).seed;
  const jit = seed ? Math.sin(seed * 12.9) * 3 : 0;
  const inK = lerp(0.3, 1, eBack(prog(el, wipe, wipe + pop))) * lerp(1, 0.3, eIn(prog(el, total - wipe - pop, total - wipe)));
  // 落地压扁回弹,起跳前蹲一下
  let squash = 0;
  q.lands.forEach((land) => {
    const tau = el - land;
    if (tau > 0) squash += ring(tau, 22, 7) * 0.2;
    const pre = el - (land - q.dur);
    if (pre > -0.14 && pre < 0) squash += Math.sin((pre / -0.14) * Math.PI) * 0.09;
    if (pre >= 0 && el < land) squash -= Math.sin(((el - (land - q.dur)) / q.dur) * Math.PI) * 0.1;
  });
  const sw = q.size * inK * (1 + squash), sh = q.size * inK * (1 - squash);
  const lean = q.hop >= 0 ? Math.sin(q.u * Math.PI) * 14 * Math.sign(q.list[q.hop + 1].x - q.list[q.hop].x || 1) : 0;
  const shape = p.shape === "both" ? (q.at + (q.hop >= 0 && q.u > 0.5 ? 1 : 0)) % 2 ? "burst" : "flower" : p.shape === "burst" ? "burst" : "flower";
  const fx = Number(p.focusX);
  const [, posY] = camFocus({ x: 0, y: 0, w: q.size, h: q.size }, { w: W, h: H }, p).pos.split(" ");
  return {
    x: q.pos.x - sw / 2, y: q.pos.y - sh / 2, w: Math.max(2, sw), h: Math.max(2, sh), r: 0,
    mask: MASKS[shape], rot: lean - 3 + jit,
    focus: `${Number.isFinite(fx) ? fx : 50}% ${posY}`,
  };
}

/** 贴纸窗滑动:色面从一点炸开盖满,人钻进花瓣或爆炸星的贴纸窗,在两边之间连蹦带跳 */
function ZyCamSticker({ params, playToken }: EffectProps<ZyCamStickerParams>) {
  const look = useLook(params);
  // 口播窗的几何按真实秒走(def.pipAt 拿不到动画速度,预览和导出要对得上);只有字块、眨眼这些装饰跟倍速
  const ratio = useStageRatio();
  const { w: W, h: H } = stageSize(ratio);
  const D0 = cardLen(params), total0 = Number.isFinite(D0) ? D0 : 12;
  // 字块落下的卡点 = 每次落地(和第一次铺满),倍速只改字蹦的快慢,不改什么时候蹦
  const q0 = pathAt(params, W, H, 0, total0);
  const { t: tFx, rt: t, D } = useZyClock(params, playToken, [span(total0, WIPE) + 0.26, ...q0.lands.map((x) => x + 0.06)]);
  const total = Number.isFinite(D) ? D : 12;
  const q = pathAt(params, W, H, t, total);
  const g = stickerGeom(params as unknown as Record<string, unknown>, ratio, t, total);
  const { wipe } = scheduleOf(total, q.list.length - 1);
  const fill = params.ground === "ink" ? "#111014" : params.ground === "tile" ? look.tile(2)[0] : look.panel;

  // 炸开铺满 / 收回一点:路径用爆炸星,半径盖过对角线
  const c0 = q.list[0], c1 = q.list[q.list.length - 1];
  const diag = Math.hypot(W, H) * 1.5;
  // 先慢后快:盖满那一刻才接管口播,收回时先快后慢,中间几乎看不到没有人的画面
  const growK = eIn(prog(t, 0, wipe));
  const shrinkK = eOut(prog(t, total - wipe, total));
  const R = (growK - shrinkK) * diag;
  const wc = t < total / 2 ? c0 : c1;
  const covered = growK >= 1 && shrinkK <= 0;

  // 贴纸托底:白边,再错开一层配色。和窗同一形状同一个旋转
  const shapeNow = g?.mask === MASKS.burst ? BURST : FLOWER;
  const accent = look.tileNot(fill, 0)[0];

  // 走过的路:每段弧按时间长出来,像弹珠的轨迹
  const arcPts = (a: Pt, b: Pt, upto: number) => Array.from({ length: 25 }, (_, i) => {
    const q2 = arcAt(a, b, (i / 24) * upto, q.size);
    return `${f2(q2.x)} ${f2(q2.y)}`;
  }).join("L");
  const out = eIn(prog(t, total - wipe - 0.34, total - wipe));

  // 字跟着人挪:永远待在人对面那块空地上,落地后蹦出来
  const note = (params.note ?? "").trim();
  const vertical = H > W;
  const here = q.list[q.hop >= 0 ? q.hop + 1 : q.at];
  const roomW = vertical ? W - 140 : Math.max(240, Math.min(W * 0.46, W - q.size - 240));
  const nb = (() => {
    if (params.layout === "ground") return { x: (W - roomW) / 2, y: vertical ? 300 : H * 0.14 };
    if (vertical) return { x: 70, y: here.y < H / 2 ? H - 620 : 330 };
    return { x: here.x < W / 2 ? W - roomW - 90 : 90, y: H * 0.4 };
  })();
  const { lines, fs } = layoutText(note, sizeOf(vertical ? 104 : 112, params.titleSize), roomW);
  const count = lines.reduce((n, l) => n + l.filter((x) => x.trim()).length, 0);
  // 一路蹦的版式字待在原地不用躲,其余版式每跳一次换到人对面
  const stay = params.layout === "ground";
  const landAt = q.at > 0 && !stay ? q.lands[q.at - 1] : wipe + 0.2;
  const { ats, impacts } = dropTimes(count, landAt + 0.06);
  const offs = [0, 1, 2, 3, 4].map((i) => look.tile(i)[0].toLowerCase() === fill.toLowerCase() ? -1 : i).filter((i) => i >= 0);
  let idx = -1;
  // 下一跳起跳前先收掉,退场前也收掉
  const nextLand = q.lands[q.at];
  const noteGone = nextLand !== undefined && !stay ? prog(t, nextLand - q.dur - 0.2, nextLand - q.dur) : prog(t, total - wipe - 0.52, total - wipe - 0.3);

  return (
    <ZyStage look={look} fixed rawLands lands={q.lands.map(f2).join(",")}>
      <svg className="zy-arrow" viewBox={`0 0 ${W} ${H}`} aria-hidden>
        {covered
          ? <rect x={-40} y={-40} width={W + 80} height={H + 80} fill={fill} />
          : R > 0 && <g transform={`translate(${f2(wc.x - R)} ${f2(wc.y - R)}) scale(${f2((R * 2) / 100)})`}><MatShape look={look} fill={fill} d={BURST} viewScale={(R * 2) / 100} /></g>}
        {covered && <MatShape look={look} fill={fill} d={`M-40 -40H${W + 40}V${H + 40}H-40Z`} glossK={0.25} />}
        {params.trail !== false && g && q.lands.map((land, j) => {
          const upto = prog(t, land - q.dur, land);
          return upto > 0 ? <path key={j} className="zy-noodle" style={{ strokeDasharray: "2 34", strokeWidth: 16, opacity: 1 - out }} d={`M${arcPts(q.list[j], q.list[j + 1], upto)}`} /> : null;
        })}
        {/* 落点炸开一圈小块 */}
        {g && q.lands.map((land, j) => {
          const tau = t - land;
          if (tau <= 0 || tau > 0.5) return null;
          const c = q.list[j + 1];
          return Array.from({ length: 10 }, (_, i) => {
            const a = (i / 10) * Math.PI * 2 + look.jit(i, j) * 0.3 + j;
            const r = q.size * 0.52 + eOut(tau / 0.5) * q.size * 0.42;
            const s = 26 * (1 - tau / 0.5);
            return <rect key={`${j}-${i}`} x={c.x + r * Math.cos(a) - s / 2} y={c.y + r * Math.sin(a) - s / 2} width={s} height={s} rx={s * 0.3} fill={look.tile(i)[0]} transform={`rotate(${f2((a * 180) / Math.PI)} ${f2(c.x + r * Math.cos(a))} ${f2(c.y + r * Math.sin(a))})`} />;
          });
        })}
        {g && (
          <g transform={`rotate(${f2(g.rot ?? 0)} ${f2(g.x + g.w / 2)} ${f2(g.y + g.h / 2)})`}>
            <g transform={`translate(${f2(g.x - g.w * 0.05 + g.w * 0.035)} ${f2(g.y - g.h * 0.05 + g.h * 0.045)}) scale(${f2((g.w * 1.1) / 100)},${f2((g.h * 1.1) / 100)})`}>
              <MatShape look={look} fill={accent} d={shapeNow} viewScale={(g.w * 1.1) / 100} />
            </g>
            <g transform={`translate(${f2(g.x - g.w * 0.05)} ${f2(g.y - g.h * 0.05)}) scale(${f2((g.w * 1.1) / 100)},${f2((g.h * 1.1) / 100)})`}>
              <path d={shapeNow} fill="#ffffff" />
            </g>
          </g>
        )}
      </svg>
      {g && <CamWin src={params.camSrc} g={g} />}
      {g && <CamDrag g={g} />}
      {note && (stay || q.hop < 0) && noteGone < 1 && (
        <div className="zy-text" data-drag-x="textDX" data-drag-y="textDY"
          style={{ left: nb.x, top: nb.y, width: roomW, fontSize: fs, alignItems: "center", transform: `translate(${Number(params.textDX) || 0}px,${Number(params.textDY) || 0}px)` }}>
          {lines.map((line, li) => (
            <div className="zy-line" key={li}>
              {line.map((w, j) => {
                if (!w.trim()) return <span key={j} className="zy-sp" />;
                idx += 1;
                const i = idx;
                return <Tile key={j} word={w} index={offs[i % offs.length] ?? i} look={look} style={tileDrop({ t: tFx, i, at: ats[i], impacts, fs, tilt: look.tilt, seed: look.seed, out: tileOut(noteGone, i, count) })} />;
              })}
            </div>
          ))}
        </div>
      )}
    </ZyStage>
  );
}

export const zyCamStickerDef: EffectDef<ZyCamStickerParams> = {
  id: "zy-cam-sticker",
  addedAt: "2026-11-01",
  name: "ZyCamSticker",
  description: "贴纸窗滑动 · 色面炸开铺满,人钻进花瓣或爆炸星外形的贴纸窗,从一侧弹到另一侧,路上留一串点",
  tags: ["取景重构"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "camera",
  selfExit: true,
  pipAt: stickerGeom,
  defaults,
  controls: [
    ...CAM_CONTROLS,
    { key: "note", label: "空地上的字(| 换行,空 = 不要)", type: "text" },
    sizeControl("titleSize", "字号"),
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "左右来回跳", value: "sides" }, { label: "对角线跳", value: "diag" }, { label: "贴着底边蹦过去", value: "ground" }],
    },
    { key: "side", label: "第一站在哪边", type: "select", options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }] },
    { key: "shape", label: "窗的外形", type: "select", options: [{ label: "花瓣", value: "flower" }, { label: "爆炸星", value: "burst" }, { label: "每跳一下换一个", value: "both" }] },
    { key: "size", label: "窗的大小", type: "range", min: 260, max: 1000, step: 10, unit: "px" },
    { key: "hops", label: "跳几次", type: "range", min: 1, max: 6, step: 1, unit: "次" },
    { key: "ground", label: "铺底颜色", type: "select", options: [{ label: "大色面", value: "panel" }, { label: "深色", value: "ink" }, { label: "色块", value: "tile" }] },
    { key: "trail", label: "路上留一串点", type: "toggle" },
    ...moveControls("text", "字"),
    ...LOOK_CONTROLS_FIXED,
  ],
  Component: ZyCamSticker,
};
