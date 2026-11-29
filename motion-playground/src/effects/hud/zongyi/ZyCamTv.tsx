import { camFocus } from "../../stageAvoid";
import type { EffectDef, EffectProps } from "../../types";
import { stageSize, useStageRatio } from "../../../stage";
import { CAM_CONTROLS, CAM_DEFAULTS, CamDrag, CamWin, span, type CamParams, type CamWinGeom } from "./camWin";
import {
  blinkAt, dropTimes, eIn, eInOut, Eyes, f2, layoutText, lerp, LOOK_CONTROLS_FIXED, LOOK_DEFAULTS, MatShape, prog, ring, rrect, sizeOf, Tile, tileDrop, tileOut,
  useLook, useZyClock, cardLen, realTime, ZyStage, sizeControl, moveControls, moveDefaults, type ZyLook, type ZyLookParams,
} from "./kit";

export interface ZyCamTvParams extends ZyLookParams, CamParams {
  note: string;
  /** 大电视在一边 / 小电视蹲角落 / 电视墙,人在其中一台 */
  layout: "desk" | "corner" | "wall";
  side: "left" | "right";
  /** 屏幕宽(px) */
  size: number;
  /** 机身配色 */
  body: "ink" | "tile" | "line";
  /** 铺底配色 */
  ground: "panel" | "ink" | "tile";
  titleSize: number;
  antenna: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const FOLD = 0.55; // 从满屏收进电视的时长
const LEAVE = 0.5;
const defaults = {
  ...LOOK_DEFAULTS, ...CAM_DEFAULTS,
  note: "", layout: "desk", side: "left", size: 760, body: "ink", ground: "panel", titleSize: 100, antenna: true,
  ...moveDefaults("text"),
} as ZyCamTvParams;

/** 机身比屏幕多出来的:四周一圈 pad,外加一侧放旋钮的宽 */
const padOf = (w: number) => w * 0.055;
const knobOf = (w: number) => w * 0.17;

/** 屏幕落定的位置。W/H 是舞台 */
function screenOf(p: ZyCamTvParams, W: number, H: number) {
  const vertical = H > W;
  const size = Number(p.size) || 760;
  const right = p.side === "right";
  const scale = p.layout === "corner" ? 0.56 : p.layout === "wall" ? 0.52 : 1;
  const w = Math.min(size * scale, W - (vertical ? 240 : 400));
  const h = w * 0.75;
  const outer = w + padOf(w) * 2 + knobOf(w);
  let x: number, y: number;
  if (p.layout === "wall") {
    // 电视墙 2 列 3 行,人在靠画面中间那一列的中间一行
    const cell = outer + 26;
    const col0 = vertical ? (W - cell * 2) / 2 : right ? W - cell * 2 - 60 : 60;
    x = col0 + (right ? 0 : cell) + padOf(w);
    const rowH = h + padOf(w) * 2 + 26;
    y = (vertical ? 260 : (H - rowH * 3) / 2) + rowH + padOf(w);
  } else if (p.layout === "corner") {
    x = right ? W - outer - 70 + padOf(w) : 70 + padOf(w);
    y = H - h - padOf(w) * 2 - (vertical ? 300 : 90);
  } else if (vertical) {
    x = (W - outer) / 2 + padOf(w);
    y = 300;
  } else {
    x = right ? W - outer - 130 + padOf(w) : 130 + padOf(w);
    y = (H - h) / 2 - 36;
  }
  return { x: x + (Number(p.camDX) || 0), y: y + (Number(p.camDY) || 0), w, h };
}

/**
 * 口播窗此刻的几何,预览(def.pipAt)和导出(卡里)都调它。
 * 满屏收进电视 → 落定一震 → 电视「开机」:屏幕压成一条亮线再撑开 → 结束前放大回满屏
 */
export function tvGeom(params: Record<string, unknown>, ratio: "h" | "v" | "4:3", el: number, total: number): CamWinGeom | undefined {
  if (el <= 0 || el >= total) return undefined;
  const p = { ...defaults, ...params } as ZyCamTvParams;
  const { w: W, h: H } = stageSize(ratio);
  const s = screenOf(p, W, H);
  const fold = span(total, FOLD), off = span(total, LEAVE);
  const k = eInOut(prog(el, 0, fold)) * (1 - eInOut(prog(el, total - off, total)));
  const tau = el - fold;
  // 开机:先压成线,再撑开
  const crtDown = prog(tau, 0, 0.07), crtUp = prog(tau, 0.1, 0.34);
  const crt = tau <= 0 ? 1 : crtUp > 0 ? 0.03 + 0.97 * (1 + 2.4 * Math.pow(crtUp - 1, 3) + 1.4 * Math.pow(crtUp - 1, 2)) : 1 - 0.97 * crtDown;
  const squash = ring(tau - 0.1, 26, 9) * 0.02;
  const w = lerp(W, s.w, k), h = lerp(H, s.h, k);
  const cx = lerp(W / 2, s.x + s.w / 2, k), cy = lerp(H / 2, s.y + s.h / 2, k);
  const sw = w * (1 + squash), sh = h * (1 - squash) * crt;
  const fx = Number(p.focusX);
  // 窗比例固定,按落定的屏幕取一次景:脸摆在窗里,不会被切到头顶
  const [, posY] = camFocus(s, { w: W, h: H }, p).pos.split(" ");
  return {
    x: cx - sw / 2, y: cy - sh / 2, w: sw, h: Math.max(2, sh),
    r: lerp(0, s.w * 0.07, k),
    focus: `${f2(lerp(50, Number.isFinite(fx) ? fx : 50, k))}% ${f2(lerp(50, parseFloat(posY), k))}%`,
  };
}

/** 电视机身,挂在屏幕 g 外面。k 是收进来的程度:满屏时机身全在画外 */
function Chassis({ g, screen, fill, look, t, antenna, lit }: { g: { x: number; y: number; w: number; h: number }; screen: { w: number; h: number }; fill: string; look: ZyLook; t: number; antenna: boolean; lit: number }) {
  // 机身跟着没压线的屏幕高度走,开机时机身不跟着塌
  const w = g.w, h = Math.max(g.h, screen.h * (w / screen.w));
  const cy = g.y + g.h / 2, x = g.x, y = cy - h / 2;
  const pad = padOf(w), knob = knobOf(w);
  const wig = Math.sin(t * 6.3) * w * 0.012;
  const bx = x - pad, by = y - pad, bw = w + pad * 2 + knob, bh = h + pad * 2;
  const kx = x + w + pad + knob * 0.32;
  const ant = w * 0.26;
  return (
    <>
      {antenna && (
        <>
          <path d={`M${f2(bx + bw * 0.44)} ${f2(by)}L${f2(bx + bw * 0.3 + wig)} ${f2(by - ant)}M${f2(bx + bw * 0.5)} ${f2(by)}L${f2(bx + bw * 0.66 - wig)} ${f2(by - ant * 0.9)}`} stroke={fill} strokeWidth={w * 0.022} strokeLinecap="round" fill="none" />
          <circle cx={bx + bw * 0.3 + wig} cy={by - ant} r={w * 0.024} fill={look.line} />
          <circle cx={bx + bw * 0.66 - wig} cy={by - ant * 0.9} r={w * 0.024} fill={look.line} />
        </>
      )}
      <path d={`M${f2(bx + bw * 0.16)} ${f2(by + bh - 2)}l${f2(-w * 0.03)} ${f2(w * 0.07)}M${f2(bx + bw * 0.84)} ${f2(by + bh - 2)}l${f2(w * 0.03)} ${f2(w * 0.07)}`} stroke={fill} strokeWidth={w * 0.03} strokeLinecap="round" fill="none" />
      <MatShape d={rrect(bx, by, bw, bh, w * 0.09)} fill={fill} look={look} glossK={0.5} />
      {/* 屏幕的底:开机压成线时露出来的那一片亮光 */}
      <path d={rrect(x, y, w, h, w * 0.07)} fill={lit > 0 ? "#ffffff" : "#111014"} />
      <circle cx={kx} cy={y + h * 0.22} r={w * 0.042} fill={look.line} />
      <rect x={kx - w * 0.007} y={y + h * 0.22 - w * 0.038} width={w * 0.014} height={w * 0.04} rx={w * 0.007} fill={fill}
        transform={`rotate(${f2(lit * 140 - 40)} ${f2(kx)} ${f2(y + h * 0.22)})`} />
      <circle cx={kx} cy={y + h * 0.5} r={w * 0.03} fill={look.tile(2)[0]} />
      {[0, 1, 2].map((i) => (
        <rect key={i} x={kx - w * 0.04} y={y + h * (0.72 + i * 0.09)} width={w * 0.08} height={w * 0.012} rx={w * 0.006} fill={look.panelInk} opacity={0.55} />
      ))}
    </>
  );
}

/** 电视墙里其他几台:彩条、雪花块、一双眼,不放假内容 */
function SideTv({ x, y, w, h, i, look, fill, t, at, out }: { x: number; y: number; w: number; h: number; i: number; look: ZyLook; fill: string; t: number; at: number; out: number }) {
  const k = prog(t, at, at + 0.3);
  if (k <= 0) return null;
  const s = (1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2)) * (1 - out);
  const pad = padOf(w), knob = knobOf(w);
  const cx = x + (w + knob) / 2, cy = y + h / 2;
  const kind = i % 3;
  return (
    <g transform={`translate(${f2(cx)} ${f2(cy)}) scale(${f2(s)}) translate(${f2(-cx)} ${f2(-cy)})`}>
      <MatShape d={rrect(x - pad, y - pad, w + pad * 2 + knob, h + pad * 2, w * 0.09)} fill={fill} look={look} glossK={0.5} />
      <circle cx={x + w + pad + knob * 0.32} cy={y + h * 0.3} r={w * 0.045} fill={look.line} />
      <circle cx={x + w + pad + knob * 0.32} cy={y + h * 0.6} r={w * 0.03} fill={look.tile(2)[0]} />
      {kind === 0 && Array.from({ length: 5 }, (_, b) => (
        <rect key={b} x={x + (b * w) / 5} y={y} width={w / 5 + 1} height={h} fill={look.tile(b)[0]} />
      ))}
      {kind === 1 && <rect x={x} y={y} width={w} height={h} fill={look.tile(i + 1)[0]} />}
      {kind === 2 && <rect x={x} y={y} width={w} height={h} fill="#111014" />}
      {kind === 2 && Array.from({ length: 6 }, (_, r) => (
        <rect key={r} x={x + w * 0.08} y={y + h * (0.1 + r * 0.14)} height={h * 0.05} rx={h * 0.025} width={w * (0.3 + 0.5 * Math.abs(Math.sin((r + 1) * 2.1 + Math.floor(t * 6) * 1.7)))} fill="#ffffff" opacity={0.28} />
      ))}
    </g>
  );
}

/** 小电视开机:人从满屏收进一台小电视,屏幕压成亮线再撑开,电视旁边整块版面空出来 */
function ZyCamTv({ params, playToken }: EffectProps<ZyCamTvParams>) {
  const look = useLook(params);
  // 口播窗的几何按真实秒走(def.pipAt 拿不到动画速度,预览和导出要对得上);只有字块、眨眼这些装饰跟倍速
  const D0 = cardLen(params);
  // 字块落下的卡点 = 电视收好那一刻,倍速只改字蹦的快慢
  const { t: tFx, rt: t, D } = useZyClock(params, playToken, [span(Number.isFinite(D0) ? D0 : 12, FOLD) + 0.3]);
  const ratio = useStageRatio();
  const { w: W, h: H } = stageSize(ratio);
  const total = Number.isFinite(D) ? D : 12;
  const g = tvGeom(params as unknown as Record<string, unknown>, ratio, Math.max(t, 0.0001), total);
  const s = screenOf(params, W, H);
  const fold = span(total, FOLD), off = span(total, LEAVE);
  const settled = prog(t, fold + 0.34, fold + 0.5);
  const leaving = prog(t, total - off, total);
  const groundFill = params.ground === "ink" ? "#111014" : params.ground === "tile" ? look.tile(2)[0] : look.panel;
  const bodyFill = params.body === "tile" ? look.tileNot(groundFill, 0)[0] : params.body === "line" ? look.line : groundFill.toLowerCase() === "#111014" ? look.tile(1)[0] : "#111014";

  const vertical = H > W;
  const right = params.side === "right";
  const outer = s.w + padOf(s.w) * 2 + knobOf(s.w);
  const wall = params.layout === "wall";
  const note = (params.note ?? "").trim();
  // 版面:横版是电视对面那一半,竖版是电视下面
  const noteBox = (() => {
    if (vertical) {
      const top = params.layout === "corner" ? 240 : s.y + s.h + (wall ? s.h * 1.2 : 0) + 170;
      return { x: 70, w: W - 140, y: top };
    }
    const tvL = s.x - padOf(s.w), tvR = tvL + outer;
    const blockL = wall ? (right ? W - (outer + 26) * 2 - 60 : 60) : tvL;
    const blockR = wall ? blockL + (outer + 26) * 2 : tvR;
    return right ? { x: 70, w: blockL - 140, y: H * 0.36 } : { x: blockR + 70, w: W - blockR - 140, y: H * 0.36 };
  })();
  const { lines, fs } = layoutText(note, sizeOf(vertical ? 104 : 118, params.titleSize), Math.max(200, noteBox.w));
  const count = lines.reduce((n, l) => n + l.filter((x) => x.trim()).length, 0);
  const { ats, impacts } = dropTimes(count, fold + 0.3);
  const offs = [0, 1, 2, 3, 4].map((i) => look.tile(i)[0].toLowerCase() === groundFill.toLowerCase() ? -1 : i).filter((i) => i >= 0);
  let idx = -1;

  // 没写字时版面也不空着死:角上一双眼盯着电视看
  const eyeSize = vertical ? 66 : 74;
  const eyeX = vertical ? W - 280 : right ? 120 : W - 330;
  const eyeY = vertical ? H - 420 : 120 + look.jit(3) * 30;
  const eyeIn = Math.max(eIn(1 - prog(t, fold + 0.2, fold + 0.5)), eIn(prog(t, total - off - 0.25, total - off)));
  // 桌面:大电视和角落的小电视都站在一条色带上
  const legs = s.y + s.h + padOf(s.w) + s.w * 0.07;
  const tableIn = eInOut(prog(t, fold - 0.2, fold + 0.15)) * (1 - eInOut(leaving));

  return (
    <ZyStage look={look} fixed rawLands lands={[fold + 0.1, ...impacts.map(realTime)].map(f2).join(",")}>
      {t > 0 && <div className="zy-av-bg zy-surface" style={{ background: groundFill }} />}
      <svg className="zy-arrow" viewBox={`0 0 ${W} ${H}`} aria-hidden>
        {!wall && tableIn > 0 && (
          <MatShape look={look} fill={look.tileNot(groundFill, 1)[0]} d={rrect(-40, H - (H - legs) * tableIn, W + 80, H, 0)} glossK={0.3} />
        )}
        {wall && [0, 1, 2, 3, 4, 5].filter((i) => i !== (right ? 2 : 3)).map((i, n) => {
          const rowH = s.h + padOf(s.w) * 2 + 26, cell = outer + 26;
          const col0 = s.x - (right ? 0 : cell);
          const row0 = s.y - rowH;
          return <SideTv key={i} i={n} x={col0 + (i % 2) * cell} y={row0 + Math.floor(i / 2) * rowH} w={s.w} h={s.h} look={look} fill={bodyFill} t={t} at={fold + 0.05 + n * 0.07} out={eIn(leaving)} />;
        })}
        {g && <Chassis g={g} screen={s} fill={bodyFill} look={look} t={t} antenna={params.antenna !== false && !wall} lit={prog(t - fold, 0.02, 0.34)} />}
      </svg>
      {eyeIn < 1 && !note && (
        <div style={{ position: "absolute", left: eyeX, top: eyeY, fontSize: eyeSize, transform: `translateY(${f2(eyeIn * -260)}px)` }}>
          <Eyes lid={Math.max(0.28, blinkAt(tFx, fold + 0.8, 2.1))} gx={right ? 0.16 : -0.16} gy={0.06} />
        </div>
      )}
      {g && <CamWin src={params.camSrc} g={g} />}
      {g && settled > 0 && <CamDrag g={g} />}
      {note && (
        <div className="zy-text" data-drag-x="textDX" data-drag-y="textDY"
          style={{ left: noteBox.x, top: noteBox.y, width: noteBox.w, fontSize: fs, alignItems: "center", transform: `translate(${Number(params.textDX) || 0}px,${Number(params.textDY) || 0}px)` }}>
          {lines.map((line, li) => (
            <div className="zy-line" key={li}>
              {line.map((w, j) => {
                if (!w.trim()) return <span key={j} className="zy-sp" />;
                idx += 1;
                const i = idx;
                return <Tile key={j} word={w} index={offs[i % offs.length] ?? i} look={look} style={tileDrop({ t: tFx, i, at: ats[i], impacts, fs, tilt: look.tilt, seed: look.seed, out: tileOut(leaving, i, count) })} />;
              })}
            </div>
          ))}
        </div>
      )}
    </ZyStage>
  );
}

export const zyCamTvDef: EffectDef<ZyCamTvParams> = {
  id: "zy-cam-tv",
  addedAt: "2026-11-01",
  name: "ZyCamTv",
  description: "小电视开机 · 人从满屏收进一台小电视,屏幕压成亮线再撑开,电视旁边整块版面留给内容;结束放大回满屏",
  tags: ["取景重构"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "camera",
  selfExit: true,
  pipAt: tvGeom,
  defaults,
  controls: [
    ...CAM_CONTROLS,
    { key: "note", label: "旁边的字(| 换行,空 = 不要)", type: "text" },
    sizeControl("titleSize", "字号"),
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "大电视在一边", value: "desk" }, { label: "小电视蹲角落", value: "corner" }, { label: "电视墙", value: "wall" }],
    },
    { key: "side", label: "电视放哪边", type: "select", options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }] },
    { key: "size", label: "屏幕大小", type: "range", min: 360, max: 1200, step: 10, unit: "px" },
    { key: "body", label: "机身颜色", type: "select", options: [{ label: "深色", value: "ink" }, { label: "色块", value: "tile" }, { label: "线条色", value: "line" }] },
    { key: "ground", label: "铺底颜色", type: "select", options: [{ label: "大色面", value: "panel" }, { label: "深色", value: "ink" }, { label: "色块", value: "tile" }] },
    { key: "antenna", label: "天线", type: "toggle" },
    ...moveControls("text", "字"),
    ...LOOK_CONTROLS_FIXED,
  ],
  Component: ZyCamTv,
};
