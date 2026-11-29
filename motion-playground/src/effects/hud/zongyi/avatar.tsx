import type { CSSProperties } from "react";
import { stageSize } from "../../../stage";
import { FxVideo } from "../MediaImg";
import { eBack, eIn, eInOut, eOut, Eyes, blinkAt, f2, lerp, MatShape, prog, ring, SHAPES, type ZyLook } from "./kit";

/**
 * 小头像:盖住人的整屏卡上,把人放回画面。
 * 几何全在 avatarGeom 这一个纯函数里:画布预览(def.pipAt)和导出(卡里画口播)都调它,两边一定对得上。
 */
export interface ZyAvatarParams {
  avatarOn: boolean;
  avatarStyle: "sticker" | "flower" | "arch" | "burst" | "tv" | "peek";
  avatarSize: number;
  avatarPos: "lb" | "rb" | "lt" | "rt";
  avatarEnter: "pop" | "fly" | "iris";
  avatarFocusX: number;
  avatarDX: number;
  avatarDY: number;
  avatarName: string;
  camSrc?: string;
}
export const AVATAR_DEFAULTS: ZyAvatarParams = {
  avatarOn: false, avatarStyle: "sticker", avatarSize: 340, avatarPos: "rb", avatarEnter: "pop",
  avatarFocusX: 50, avatarDX: 0, avatarDY: 0, avatarName: "", camSrc: "",
};
export const AVATAR_CONTROLS = [
  { key: "avatarOn", label: "小头像(人显示在卡上)", type: "toggle" as const },
  {
    key: "avatarStyle", label: "小头像 · 造型", type: "select" as const,
    options: [
      { label: "贴纸圆", value: "sticker" }, { label: "花瓣", value: "flower" }, { label: "拱门", value: "arch" },
      { label: "爆炸星", value: "burst" }, { label: "小电视", value: "tv" }, { label: "眼睛探头", value: "peek" },
    ],
  },
  {
    key: "avatarPos", label: "小头像 · 放哪个角", type: "select" as const,
    options: [{ label: "右下", value: "rb" }, { label: "左下", value: "lb" }, { label: "右上", value: "rt" }, { label: "左上", value: "lt" }],
  },
  {
    key: "avatarEnter", label: "小头像 · 怎么进来", type: "select" as const,
    options: [{ label: "弹出来", value: "pop" }, { label: "从下面飞上来", value: "fly" }, { label: "从全屏收进去", value: "iris" }],
  },
  { key: "avatarSize", label: "小头像 · 大小", type: "range" as const, min: 140, max: 760, step: 2, unit: "px" },
  { key: "avatarDX", label: "小头像 · 横移", type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
  { key: "avatarDY", label: "小头像 · 纵移", type: "range" as const, min: -1600, max: 1600, step: 1, unit: "px" },
  { key: "avatarFocusX", label: "小头像 · 人像取景(左右)", type: "range" as const, min: 0, max: 100, step: 1, unit: "%" },
  { key: "avatarName", label: "小头像 · 名字条(空 = 不要)", type: "text" as const },
  { key: "camSrc", label: "小头像用的视频(空 = 用工程的口播)", type: "text" as const },
];

/**
 * 形状转成遮罩图:预览和导出同一个字符串。
 * 外层 svg 不写尺寸和 viewBox,没有固有比例,才会铺满口播窗;拱门这种不是正方形的窗不留缝
 */
export const shapeMask = (d: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%'><svg viewBox='0 0 100 100' width='100%' height='100%' preserveAspectRatio='none'><path d='${d}'/></svg></svg>`)}")`;
const ARCH_PATH = `M${[
  ...Array.from({ length: 25 }, (_, i) => {
    const a = Math.PI + (i / 24) * Math.PI;
    return `${f2(50 + 46 * Math.cos(a))} ${f2(50 + 46 * Math.sin(a))}`;
  }),
  "96 96", "4 96",
].join("L")}Z`;
const MASKS: Record<string, string | undefined> = {
  flower: shapeMask(SHAPES.flower),
  burst: shapeMask(SHAPES.burst),
  arch: shapeMask(ARCH_PATH),
};
const ASPECT: Record<string, number> = { tv: 0.78, arch: 1.12 };

/** win.at:从第几秒起接管;win.leave:卡结束前多少秒收走 */
export function avatarGeom(
  params: Record<string, unknown>,
  defaults: { avatarOn?: boolean },
  ratio: "h" | "v" | "4:3",
  elapsed: number,
  total: number,
  win: { at: number; leave: number },
) {
  const p = { ...AVATAR_DEFAULTS, ...defaults, ...params } as ZyAvatarParams;
  if (!p.avatarOn) return undefined;
  const end = total - win.leave;
  if (elapsed < win.at || elapsed >= end) return undefined;
  const { w: W, h: H } = stageSize(ratio);
  const w = Number(p.avatarSize) || 340;
  const h = w * (ASPECT[p.avatarStyle] ?? 1);
  const margin = ratio === "v" ? 70 : 64;
  const cx0 = (p.avatarPos[0] === "l" ? margin + w / 2 : W - margin - w / 2) + (Number(p.avatarDX) || 0);
  const cy0 = (p.avatarPos[1] === "t" ? margin + 40 + h / 2 : H - margin - (ratio === "v" ? 260 : 20) - h / 2) + (Number(p.avatarDY) || 0);

  const k = prog(elapsed, win.at, win.at + 0.42);
  const out = eIn(prog(elapsed, end - 0.2, end));
  let cx = cx0, cy = cy0, sw = w, sh = h;
  if (p.avatarEnter === "iris") {
    const e = eInOut(k);
    sw = lerp(Math.max(W, H) * 1.5, w, e);
    sh = lerp(Math.max(W, H) * 1.5, h, e);
    cx = lerp(W / 2, cx0, e);
    cy = lerp(H / 2, cy0, e);
  } else if (p.avatarEnter === "fly") {
    cy = cy0 + (1 - eBack(k)) * (H - cy0 + h);
  } else {
    const s = eBack(k);
    sw = w * s;
    sh = h * s;
  }
  sw *= 1 - out;
  sh *= 1 - out;
  const tau = elapsed - win.at - 0.42;
  const rot = (p.avatarStyle === "tv" ? -2 : -4) + ring(tau, 18, 6) * 7;
  return {
    x: cx - sw / 2, y: cy - sh / 2, w: Math.max(0, sw), h: Math.max(0, sh),
    r: p.avatarStyle === "tv" ? sw * 0.1 : MASKS[p.avatarStyle] ? 0 : sw / 2,
    mask: MASKS[p.avatarStyle],
    rot,
    focus: `${Number(p.avatarFocusX) ?? 50}% 30%`,
  };
}

/** 口播窗后面、外面的造型。不压在人脸上,预览(口播在最上层)和导出才一样 */
function Decor({ style, w, h, t, look }: { style: string; w: number; h: number; t: number; look: ZyLook }) {
  const lc = look.line;
  if (style === "tv") {
    const pad = w * 0.09;
    const wiggle = Math.sin(t * 7) * 5;
    return (
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} style={{ overflow: "visible" }} aria-hidden>
        <path d={`M${w * 0.42} ${-pad}L${w * 0.3 + wiggle} ${-pad - w * 0.22}M${w * 0.58} ${-pad}L${w * 0.7 - wiggle} ${-pad - w * 0.2}`} stroke={look.panel} strokeWidth={w * 0.03} strokeLinecap="round" fill="none" />
        <circle cx={w * 0.3 + wiggle} cy={-pad - w * 0.22} r={w * 0.03} fill={lc} />
        <circle cx={w * 0.7 - wiggle} cy={-pad - w * 0.2} r={w * 0.03} fill={lc} />
        <rect x={-pad} y={-pad} width={w + pad * 2} height={h + pad * 2.8} rx={w * 0.14} fill={look.panel} />
        <circle cx={w * 0.8} cy={h + pad * 1.05} r={w * 0.035} fill={lc} />
        <circle cx={w * 0.92} cy={h + pad * 1.05} r={w * 0.035} fill={look.panelInk} />
        <rect x={w * 0.04} y={h + pad * 0.85} width={w * 0.44} height={w * 0.03} rx={w * 0.015} fill={look.panelInk} opacity={0.5} />
      </svg>
    );
  }
  if (style === "peek") {
    return (
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} style={{ overflow: "visible" }} aria-hidden>
        <circle cx={w / 2} cy={h / 2} r={w * 0.54} fill={look.tile(1)[0]} />
      </svg>
    );
  }
  const d = style === "flower" ? SHAPES.flower : style === "burst" ? SHAPES.burst : style === "arch" ? SHAPES.arch : SHAPES.circle;
  const spin = style === "burst" ? t * 26 : 0;
  const k = style === "sticker" ? 1.14 : 1.2;
  const off = (k - 1) / 2;
  return (
    <svg viewBox="0 0 100 100" width={w * k} height={h * k} preserveAspectRatio="none"
      style={{ overflow: "visible", marginLeft: -w * off, marginTop: -h * off, transform: `rotate(${f2(spin)}deg)` }} aria-hidden>
      {style === "sticker" && <path d={SHAPES.circle} fill="#ffffff" transform="translate(-2 -2) scale(1.04)" />}
      <MatShape d={d} fill={style === "sticker" ? lc : look.tile(2)[0]} look={look} />
    </svg>
  );
}

/** 卡里放这个:整屏底、造型、导出时的真口播。预览时真口播由画布按 def.pipAt 挪过来 */
export function ZyAvatar({ params, defaults, look, t, total, win, ratio, backdrop }: {
  params: object;
  defaults?: { avatarOn?: boolean };
  look: ZyLook;
  t: number;
  total: number;
  win: { at: number; leave: number };
  ratio: "h" | "v" | "4:3";
  /** 卡本身不是不透明整屏时铺一层底,预览(人挪走了)和导出(底下还有原片)才一样 */
  backdrop?: string;
}) {
  const v = params as Record<string, unknown> & { avatarStyle?: string; avatarName?: string; camSrc?: string };
  const g = avatarGeom(v, defaults ?? {}, ratio, t, total, win);
  if (!g || g.w <= 1) return backdrop && g ? <div className="zy-av-bg" style={{ background: backdrop }} /> : null;
  const style = v.avatarStyle ?? AVATAR_DEFAULTS.avatarStyle;
  const base: CSSProperties = { left: g.x, top: g.y, width: g.w, height: g.h, transform: `rotate(${f2(g.rot)}deg)` };
  const isExport = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("export") === "1";
  const nameIn = eOut(prog(t, win.at + 0.3, win.at + 0.6));
  return (
    <>
      {backdrop && <div className="zy-av-bg" style={{ background: backdrop }} />}
      <div className="zy-av-decor" style={base}>
        <Decor style={style} w={g.w} h={g.h} t={t} look={look} />
      </div>
      {isExport && v.camSrc && (
        <FxVideo className="zy-av-cam" src={v.camSrc} tStart={0}
          style={{ ...base, borderRadius: g.r, maskImage: g.mask, WebkitMaskImage: g.mask, objectPosition: g.focus }} />
      )}
      {style === "peek" && (
        <div className="zy-av-name" style={{ left: g.x + g.w / 2, top: g.y - g.w * 0.17, fontSize: g.w * 0.2, transform: `rotate(${f2(g.rot)}deg)` }}>
          <Eyes lid={Math.max(0.3, blinkAt(t, win.at + 0.8, 1.7))} gx={0.14} gy={0.16} />
        </div>
      )}
      {v.avatarName && (
        <div className="zy-crew zy-av-name" style={{ left: g.x + g.w / 2, top: g.y + g.h * 0.9, fontSize: Math.max(26, g.w * 0.1), opacity: nameIn > 0 ? 1 : 0, transform: `scale(${f2(eBack(nameIn))}) rotate(-3deg)` }}>
          {v.avatarName}
        </div>
      )}
    </>
  );
}
