import { useId } from "react";
import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { THEME_OPTIONS } from "./accent";
import { useEmph, usePlateBare } from "../styles/emph";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { useStageSize } from "../../stage";

export interface GlassPaneParams {
  theme: "dark" | "light";
  side: "left" | "right" | "top" | "bottom";
  /** 厚度:左右幕 = 占屏宽,上下幕 = 占屏高(%) */
  width: number;
  /** 从那条边往里挪(%)。0 = 贴边 */
  inset?: number;
  /**
   * 浓度往哪边淡:
   *  in   = 从锚定的那条边最浓、往里淡出(顶部幕自上往下,底部幕自下往上)
   *  both = 两头都化开(悬空成一条带时用)
   *  auto = 贴边走 in、悬空走 both(老行为)
   */
  fade?: "auto" | "in" | "both";
  /** 最深处不透明度:亮视频建议 0.5-0.65 */
  strength: number;
  /** 背景虚化(px):0 = 纯渐变不虚化 */
  blur: number;
  /** 叠放层级:back = 垫在其他卡下面当背景(默认)/ front = 盖在其他卡上面 */
  layer?: "back" | "front";
  /** 精修版的切面高光线(幕里那条 1px 竖/横线 + 沿线扫光);false = 不画。默认画 */
  edgeLine?: boolean;
}

/**
 * 玻璃底幕:画面一侧的黑玻璃渐变垫层(外缘深 → 内缘全透),
 * 给亮色口播画面垫出一块"暗底特效区",白字 HUD 叠上去就稳了。
 * 用法:当常驻层用(整段/整片拉通),特效都排在这一侧;宽度默认 1/3。
 */
function GlassPaneClassic({ params, playToken }: EffectProps<GlassPaneParams>) {
  const { side, width, strength, blur, layer } = params;
  const entered = useEnter(playToken);
  const inset = Math.max(0, params.inset ?? 0);
  const fade = params.fade ?? "auto";
  const isFloat = fade === "both" || (fade === "auto" && inset > 0);

  return (
    <div
      data-fx-role="group" className={`hud gpn gpn--${side} ${isFloat ? "is-float" : ""} ${
        layer === "front" ? "gpn--front" : "gpn--back"
      } ${entered ? "is-in" : ""}`}
      style={{
        ["--gpn-w" as string]: `${width}%`,
        ["--gpn-in" as string]: `${inset}%`,
        ["--gpn-str" as string]: strength,
        ["--gpn-blur" as string]: `${blur}px`,
      }}
    />
  );
}

/* ============================================================
   精修版(醒目 = 垫底板 / 精修·无底板):隔离 Opus「玻璃底幕」原作逐拍移植。
   画面全是卡内秒数 t 的纯函数;颗粒用固定种子的 SVG 噪声(确定性)。
   原作写死「贴底 450px」,这里换成 side / width / inset / fade / strength / blur / theme / layer。
   ============================================================ */
/** 先比端点:b 是 Infinity 也不会算出 NaN */
const gpSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const gpOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
const gpOutQuint = (x: number) => 1 - Math.pow(1 - x, 5);
const gpInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** 原作主体曲线:[离锚定边的位置%, 相对浓度(1 = 最深处)] —— 底边 0.6 黑化开的 9 个停靠点 */
const GP_BASE: [number, number][] = [
  [0, 1], [10, 0.95], [22, 0.833], [35, 0.667], [50, 0.467], [65, 0.267], [80, 0.117], [92, 0.033], [100, 0],
];
/** 原作切面线在幕里的位置:450px 幕里离底边 214px */
const GP_EDGE = 214 / 450;

function GlassPanePlate({ params, playToken }: EffectProps<GlassPaneParams>) {
  // 无底板:去掉黑玻璃渐变、冷色体积/两侧压暗、颗粒和背景虚化,只留切面高光线、扫光和光泽带
  const bare = usePlateBare();
  const tCard = useCardElapsed(params as GlassPaneParams & { __start?: number; __t?: number }, playToken);
  const spd = usePlateSpeed(); // 动画速度:无卡点,进场/扫光/漂移从卡片起点按倍速走
  const t = tCard * spd;
  const S = useStageSize();
  const nid = `gpn-n-${useId().replace(/:/g, "")}`;
  const side = params.side ?? "bottom";
  const horiz = side === "top" || side === "bottom"; // 横幅:沿屏宽铺开
  const light = params.theme === "light";
  const rgb = light ? "246,245,241" : "6,8,12";
  const k = Math.max(0, Math.min(1, Number(params.strength) || 0.6));
  const inset = Math.max(0, Number(params.inset) || 0);
  const fadeP = params.fade ?? "auto";
  const float = fadeP === "both" || (fadeP === "auto" && inset > 0);
  const blur = Math.max(0, Number(params.blur) || 0);
  const len = horiz ? S.w : S.h; // 沿边方向长度(px)
  const thick = (Math.max(1, Number(params.width) || 42) / 100) * (horiz ? S.h : S.w);

  // 「离锚定边 q%」→ 渐变方向(从锚定边往里)
  const dir = side === "bottom" ? "to top" : side === "top" ? "to bottom" : side === "left" ? "to right" : "to left";
  /** 一条从锚定边往里化开的曲线;悬空时两头对称化开(中间最深) */
  const ramp = (stops: [number, number][], col: (a: number) => string) => {
    const pts = float
      ? [...stops.map(([q, a]) => [50 - q / 2, a] as [number, number]).reverse(), ...stops.slice(1).map(([q, a]) => [50 + q / 2, a] as [number, number])]
      : stops;
    return `linear-gradient(${dir}, ${pts.map(([q, a]) => `${col(a)} ${q.toFixed(2)}%`).join(", ")})`;
  };
  const maskOf = (stops: [number, number][]) => ramp(stops, (a) => `rgba(0,0,0,${a.toFixed(3)})`);

  // 切面线离锚定边的距离(px);悬空时放到朝里那侧、浓度掉到一半的地方
  const D = (float ? 0.5 + GP_EDGE / 2 : GP_EDGE) * thick;
  /** 一条平行于锚定边的细条:离锚定边 d px、厚 h px */
  const strip = (d: number, h: number): CSSProperties =>
    side === "bottom" ? { left: 0, right: 0, bottom: d, height: h }
    : side === "top" ? { left: 0, right: 0, top: d, height: h }
    : side === "left" ? { top: 0, bottom: 0, left: d, width: h }
    : { top: 0, bottom: 0, right: d, width: h };
  const along = horiz ? "to right" : "to bottom";

  // 进场 0–0.8s:从锚定边外 90px 升起 + 浮现
  const p = gpOutQuint(gpSeg(t, 0, 0.8));
  const off = (1 - p) * 90;
  const shift = side === "bottom" ? `translateY(${off.toFixed(2)}px)` : side === "top" ? `translateY(${(-off).toFixed(2)}px)`
    : side === "left" ? `translateX(${(-off).toFixed(2)}px)` : `translateX(${off.toFixed(2)}px)`;
  // 上沿高光:0.35–1.15s 从中间向两侧展开
  const e = gpInOut(gpSeg(t, 0.35, 1.15));
  const eScale = (0.15 + 0.85 * e).toFixed(4);
  // 待机:一粒高光沿切面极慢扫过(150px/s),光泽带 24 秒漂一轮
  const idle = gpSeg(t, 1.0, 2.2);
  const gx = -420 + ((t * 150) % (len + 840));
  const sx = 100 - ((t / 24) % 1) * 100;

  const ins = `${inset}%`;
  const box: CSSProperties =
    side === "bottom" ? { left: 0, right: 0, height: `${params.width}%`, bottom: ins }
    : side === "top" ? { left: 0, right: 0, height: `${params.width}%`, top: ins }
    : side === "left" ? { top: 0, bottom: 0, width: `${params.width}%`, left: ins }
    : { top: 0, bottom: 0, width: `${params.width}%`, right: ins };
  const fill: CSSProperties = { position: "absolute", inset: 0 };
  const hiA = light ? 0.42 : 0.2;
  const edgeOn = params.edgeLine !== false;
  const tintAt = side === "bottom" ? "50% 120%" : side === "top" ? "50% -20%" : side === "left" ? "-20% 50%" : "120% 50%";
  const tintSize = horiz ? "120% 90%" : "90% 120%";
  const sheenAng = horiz ? 105 : 15;

  return (
    <div className="hud" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: params.layer === "front" ? 3 : 0 }}>
      {/* 背景虚化单独一层:不能放进下面那个带 opacity / will-change 的容器 ——
          那会让容器成为「虚化取景边界」,backdrop-filter 只看得到容器里面(空的),外面的画面糊不到。
          进场改用虚化半径从 0 长上来,和主体浮现同一条曲线 */}
      {!bare && blur > 0 && (
        <div style={{ position: "absolute", ...box, transform: shift }}>
          <div style={{ ...fill, backdropFilter: `blur(${(blur * gpOutCubic(gpSeg(t, 0, 0.7))).toFixed(2)}px)`, WebkitBackdropFilter: `blur(${(blur * gpOutCubic(gpSeg(t, 0, 0.7))).toFixed(2)}px)`, maskImage: maskOf(GP_BASE), WebkitMaskImage: maskOf(GP_BASE) }} />
        </div>
      )}
      <div style={{ position: "absolute", ...box, opacity: gpOutCubic(gpSeg(t, 0, 0.7)), transform: shift, willChange: "transform, opacity" }}>
        {!bare && (
          <>
            {/* 主体:锚定边最深,按缓动曲线化开 */}
            <div style={{ ...fill, background: ramp(GP_BASE, (a) => `rgba(${rgb},${(a * k).toFixed(4)})`) }} />
            {/* 玻璃层次:冷色体积 + 两侧轻微压暗 */}
            <div style={{ ...fill,
              background: `radial-gradient(${tintSize} at ${tintAt}, rgba(120,150,190,0.07), rgba(120,150,190,0) 60%), linear-gradient(${along}, rgba(${light ? rgb : "0,0,0"},0.10), rgba(0,0,0,0) 22%, rgba(0,0,0,0) 78%, rgba(${light ? rgb : "0,0,0"},0.10))`,
              maskImage: maskOf([[0, 1], [40, 1], [85, 0]]), WebkitMaskImage: maskOf([[0, 1], [40, 1], [85, 0]]) }} />
            {/* 细颗粒:固定种子噪声,overlay 混合,只在靠边那半 */}
            <div style={{ ...fill, opacity: 0.1, mixBlendMode: "overlay", maskImage: maskOf([[0, 1], [70, 0]]), WebkitMaskImage: maskOf([[0, 1], [70, 0]]) }}>
              <svg width="100%" height="100%" style={{ display: "block" }}>
                <filter id={nid} x="0" y="0" width="100%" height="100%">
                  <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={7} stitchTiles="stitch" />
                  <feColorMatrix type="saturate" values="0" />
                </filter>
                <rect width="100%" height="100%" filter={`url(#${nid})`} />
              </svg>
            </div>
          </>
        )}
        {/* 斜向光泽带:极慢漂移 */}
        <div style={{ ...fill,
          background: `linear-gradient(${sheenAng}deg, rgba(255,255,255,0) 35%, rgba(255,255,255,0.035) 48%, rgba(255,255,255,0.055) 50%, rgba(255,255,255,0.035) 52%, rgba(255,255,255,0) 65%)`,
          backgroundSize: horiz ? "200% 100%" : "100% 200%",
          backgroundPosition: horiz ? `${sx.toFixed(3)}% 0` : `0 ${sx.toFixed(3)}%`,
          opacity: 0.4 + 0.6 * idle,
          maskImage: maskOf([[0, 1], [30, 1], [75, 0]]), WebkitMaskImage: maskOf([[0, 1], [30, 1], [75, 0]]) }} />
        {/* 切面:1px 高光 + 靠锚定边那侧 1px 暗线,从中间向两侧展开 */}
        <div style={{ position: "absolute", ...strip(Math.max(0, D - 2), 2), opacity: edgeOn ? e : 0, transform: horiz ? `scaleX(${eScale})` : `scaleY(${eScale})` }}>
          <div style={{ position: "absolute", ...strip(1, 1),
            background: `linear-gradient(${along}, rgba(255,255,255,0) 6%, rgba(255,255,255,${(hiA * 0.7).toFixed(3)}) 30%, rgba(255,255,255,${hiA}) 50%, rgba(255,255,255,${(hiA * 0.7).toFixed(3)}) 70%, rgba(255,255,255,0) 94%)` }} />
          <div style={{ position: "absolute", ...strip(0, 1),
            background: `linear-gradient(${along}, rgba(0,0,0,0) 6%, rgba(0,0,0,0.18) 50%, rgba(0,0,0,0) 94%)` }} />
        </div>
        {/* 扫光:一粒高光沿切面走 */}
        <div style={{ position: "absolute", ...strip(Math.max(0, D - 10), 18),
          background: "radial-gradient(50% 50% at 50% 50%, rgba(255,255,255,0.10), rgba(255,255,255,0) 70%)",
          backgroundRepeat: "no-repeat",
          backgroundSize: horiz ? "420px 18px" : "18px 420px",
          backgroundPosition: horiz ? `${gx.toFixed(1)}px 0` : `0 ${gx.toFixed(1)}px`,
          opacity: edgeOn ? idle * 0.9 : 0 }} />
        {/* 贴边那条极淡的底线(悬空时没有屏幕边可贴,不画) */}
        {!float && inset === 0 && (
          <div style={{ position: "absolute", ...strip(0, 1), background: `linear-gradient(${along}, rgba(255,255,255,0), rgba(255,255,255,0.06) 50%, rgba(255,255,255,0))` }} />
        )}
      </div>
    </div>
  );
}

/** 醒目开垫底板 / 精修·无底板 → 精修版;否则原卡一行不变 */
function GlassPane(props: EffectProps<GlassPaneParams>) {
  return useEmph() === "plate" ? <GlassPanePlate {...props} /> : <GlassPaneClassic {...props} />;
}

export const glassPaneDef: EffectDef<GlassPaneParams> = {
  id: "glass-pane",
  /** 不吃「卡片大小」:底幕层 */
  scalable: false,
  movable: false,
  name: "GlassPane",
  description: "玻璃底幕 · 一侧/一条黑玻璃渐变垫底,亮视频上压出可读暗底",
  tags: ["玻璃虚化"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    side: "left",
    width: 34,
    inset: 0,
    fade: "auto",
    strength: 0.55,
    blur: 0,
    layer: "back",
    edgeLine: true,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "layer",
      label: "叠放层级",
      type: "select",
      options: [
        { label: "置于底层(其他卡在它上面)", value: "back" },
        { label: "置于顶层(盖住其他卡)", value: "front" },
      ],
    },
    {
      key: "side",
      label: "落位",
      type: "select",
      options: [
        { label: "左侧(竖幕)", value: "left" },
        { label: "右侧(竖幕)", value: "right" },
        { label: "顶部(横幅)", value: "top" },
        { label: "底部(横幅)", value: "bottom" },
      ],
    },
    { key: "width", label: "厚度(竖幕算宽 / 横幅算高)", type: "range", min: 8, max: 60, step: 1, unit: "%" },
    { key: "inset", label: "离那条边多远(0 = 贴边)", type: "range", min: 0, max: 60, step: 1, unit: "%" },
    {
      key: "fade",
      label: "浓度往哪边淡",
      type: "select",
      options: [
        { label: "跟落位走(贴边=单向,悬空=两头化开)", value: "auto" },
        { label: "从那条边往里淡(顶↓ / 底↑ / 左→ / 右←)", value: "in" },
        { label: "两头都化开", value: "both" },
      ],
    },
    { key: "strength", label: "浓度", type: "range", min: 0.2, max: 0.85, step: 0.05, unit: "" },
    { key: "edgeLine", label: "切面高光线", type: "toggle" },
    // blur 不进面板:hud.css「毛玻璃模糊总关」把卡内虚化全关了(导出背景透明,糊不进成片),拖了没效果;参数保留兼容旧工程
  ],
  Component: GlassPane,
};
