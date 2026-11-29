import type { EffectDef, EffectProps } from "../types";
import { useEnter } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { imgRetry } from "./imgRetry";
import { ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "./accent";
import { useEmph, EMPH_CONTROL } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useState } from "react";
import type { CSSProperties, SyntheticEvent } from "react";

export interface IconPopParams {
  img1?: string;
  position: "left" | "right";
  /** 图标边长(px) */
  size?: number;
  /** 漂浮幅度(0 = 不漂) */
  bob?: number;
  /** 亮相:先放大到几倍(1 = 不放大,直接是最终大小) */
  popScale?: number;
  /** 放大后原地跳几下 */
  hops?: number;
  /** 什么时候缩回最终大小(秒,相对卡片 start) */
  settleAt?: number;
  __t?: number;
  __start?: number;
  offsetX?: number;
  offsetY?: number;
}

/**
 * App 图标弹出:提到某个应用/产品时,大号圆角图标
 * 在人物头旁"啵"地弹出来,轻轻上下漂——比文字念名字直观得多。
 * 传 App 图标图(方形),自动切圆角+投影。
 */
function IconPop({ params, playToken }: EffectProps<IconPopParams>) {
  return useEmph() === "plate" ? <IconPopPlate params={params} playToken={playToken} /> : <IconPopBase params={params} playToken={playToken} />;
}

function IconPopBase({ params, playToken }: EffectProps<IconPopParams>) {
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);
  const { img1, position, size, bob } = params;
  const src = img1?.trim();
  const s = size ?? 260;

  // 亮相三拍:放大 → 原地跳 → 缩回最终大小。全部由时间轴直算,导出和预览一致。
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const big = Math.max(1, params.popScale ?? 1);
  const settle = params.settleAt ?? 0;
  const hops = Math.max(0, Math.round(params.hops ?? 0));
  let popK = 0; // 0 = 最终大小,1 = 放大到 big
  let hopY = 0;
  if (big > 1) {
    const grow = clamp01(elapsed / 0.36);
    const c = 1.70158;
    const q = grow - 1;
    popK = 1 + (c + 1) * q * q * q + c * q * q; // 回弹缓出,"啵"一下弹到最大
    if (settle > 0) {
      const back = clamp01((elapsed - settle) / 0.42);
      popK *= 1 - back * back * (3 - 2 * back); // smoothstep 缩回去
    }
    if (hops > 0) {
      const hopFrom = 0.36;
      const hopTo = settle > 0 ? settle : hopFrom + hops * 0.34;
      const span = Math.max(hopTo - hopFrom, 0.001);
      const t = clamp01((elapsed - hopFrom) / span);
      // |sin| 做出连续几次弹跳,越跳越低
      hopY = -Math.abs(Math.sin(Math.PI * t * hops)) * 26 * (1 - t) * popK;
    }
  }
  const scale = 1 + (big - 1) * popK;

  return (
    <div
      className={`hud icp icp--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--icp-amp" as string]: `${bob ?? 8}px`, ...offsetVars(params) }}
    >
      <div
        data-fx-role="group" className="icp-card"
        style={{
          width: s,
          height: s,
          transform: big > 1 ? `translateY(${hopY}px) scale(${scale})` : undefined,
        }}
      >
        {src ? (
          <img src={src} alt="" onError={imgRetry(src)} />
        ) : (
          <span className="icp-empty">传 App 图标(方图)</span>
        )}
      </div>
    </div>
  );
}

/* ── 垫底板版:逐条照搬隔离 Opus 一次性作品(icon-pop board.html)的 renderAt,画面是 t 的纯函数 ──
   参考作品是给一个 logo 写死的,这里改成对任意图标都成立:
   · 四片拼合:原作沿那张 logo 的缝隙切,这里按田字格四等分切(任何图都能拼回原图)
   · 辉光/冲击圈/光点:原作取 logo 四色,这里用强调色(卡上没有 accent 参数就用蓝)
   · 名称标签:卡上没有名称参数,不显示
   · 白底块:白色/浅色 logo(库里矢量 logo 多是纯白)放白底会看不见,自动换深色底块 */
const ipClamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ipLerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ipProg = (t: number, a: number, b: number) => ipClamp((t - a) / (b - a));
const ipOutCubic = (k: number) => 1 - Math.pow(1 - k, 3);
const ipInCubic = (k: number) => k * k * k;
/** 欠阻尼弹簧:t<0 返回 0,最终趋于 1 */
function ipSpring(t: number, freq: number, damp: number) {
  if (t <= 0) return 0;
  const w = 2 * Math.PI * freq;
  const wd = w * Math.sqrt(1 - damp * damp);
  return 1 - Math.exp(-damp * w * t) * (Math.cos(wd * t) + ((damp * w) / wd) * Math.sin(wd * t));
}
/** 田字格四片:左上、右上、左下、右下;各多切 0.5px 互相压住,拼合后不留发丝缝 */
const IP_QUADS = [
  "inset(0 calc(50% - 0.5px) calc(50% - 0.5px) 0)",
  "inset(0 0 calc(50% - 0.5px) calc(50% - 0.5px))",
  "inset(calc(50% - 0.5px) calc(50% - 0.5px) 0 0)",
  "inset(calc(50% - 0.5px) 0 0 calc(50% - 0.5px))",
];
/** 每片从哪个方向飞入(px,按 260 图标)及初始旋转 */
const IP_FLY = [[-70, -60, -24], [70, -70, 20], [-80, 60, 18], [70, 70, -22]];
const IP_SPARKS = Array.from({ length: 10 }, (_, i) => ({
  a: (i / 10) * Math.PI * 2 + 0.35 * Math.sin(i * 7.1),
  d: 175 + (45 * ((i * 37) % 10)) / 10,
  size: 0.5 + ((i * 53) % 10) / 14,
}));
/** 浅色 logo(白字/白图形)判定:不透明像素的平均亮度 > 0.78;整张铺满的 App 图标自带底色,不算 */
function ipIsLightLogo(im: HTMLImageElement) {
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d");
    if (!g) return false;
    g.drawImage(im, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data;
    let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      sum += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      n++;
    }
    if (n === 0 || n > 32 * 32 * 0.9) return false;
    return sum / n > 0.78;
  } catch {
    return false;
  }
}

function IconPopPlate({ params, playToken }: EffectProps<IconPopParams>) {
  const tCard = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:无卡点,动作从卡片起点按倍速走;退场仍贴着结束时刻
  const t = tCard * spd;
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const [lightMap, setLightMap] = useState<Record<string, boolean>>({});
  const extra = params as { scale?: number; __scale?: number; accent?: string; __end?: number };
  const src = params.img1?.trim();
  const dirX = params.position === "right" ? -1 : 1; // 往人脸那一侧
  const acc = ACCENT_VAR[extra.accent ?? ""] ?? ACCENT_VAR.blue;
  const accSoft = `color-mix(in srgb, ${acc} 55%, transparent)`;
  const accPale = `color-mix(in srgb, ${acc} 45%, white)`;
  const dur = typeof extra.__end === "number" ? extra.__end - (params.__start ?? 0) : null;
  const OUT = 0.3;

  // ── 版面:600×600 的盒子挂在锚点上,图标中心离锚点边 300(横版 = 参考作品的 (420,390)) ──
  //   竖版半让:盒顶在 y96,图标中心 y396,下缘不进人像区(y700)
  const W = 600, H = 600;
  const CX = 300, CY = vertical ? 300 : 150;
  // 图标大小跟 size 走,但(含弹簧过冲 ×1.2)不越人脸线 / 不出竖版画面;scale、offsetX 按最坏情况扣。
  // 人脸线、竖版人像区只按默认大小、默认位置(scale=1、offset=0)算:用户拉大就真的变大,拖开后图标大小锁住只平移;
  // 只有出画(离画面边 48)按真实 scale / offset 算
  const sc0 = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0, oy = params.offsetY ?? 0;
  const HALF = 130 * 1.2;
  const right = dirX < 0;
  let kMax: number;
  if (vertical) {
    const cxAbs = right ? 1080 - 120 - CX : 120; // 右锚点缩放原点在盒中心;左锚点在盒左缘
    kMax = right
      ? Math.min((cxAbs + ox - 48) / (HALF * sc0), (1032 - cxAbs - ox) / (HALF * sc0))
      : ((1032 - cxAbs - ox) / sc0 - CX) / HALF;
    kMax = Math.min(kMax, 304 / HALF, (1872 - 396 - oy) / (HALF * sc0));
  } else {
    kMax = right
      ? Math.min(280 / HALF, (1500 - 48 + ox) / (HALF * sc0))
      : Math.min((580 - CX) / HALF, ((1920 - 48 - 120 - ox) / sc0 - CX) / HALF);
  }
  // 垫底板 = 醒目:图标至少是参考作品的 260,size 更大才跟着放大
  const k = Math.max(0.4, Math.min(Math.max(params.size ?? 260, 260) / 260, kMax));
  const TS = 260 * k, IN = 194 * k;

  const FROM_X = CX + 220 * dirX * k, FROM_Y = CY + 40 * k;

  // 退场:最后 0.3 秒,往口播人的方向缩回 + 淡出
  const ex = dur == null ? 0 : ipInCubic(ipProg(tCard, dur - OUT / spd, dur));

  // 呼吸/漂浮(停留期的生命力,进出时平滑接入)
  // 漂浮幅度跟卡上「漂浮幅度」走:默认 8 = 参考作品的 6px / 1.6°,0 = 不漂
  const bobK = Math.max(0, params.bob ?? 8) / 8;
  const live = ipProg(t, 0.6, 1.2) * (1 - ex);
  const bobY = Math.sin((t - 0.6) * 2.1) * 6 * k * bobK * live;
  const bobR = Math.sin((t - 0.6) * 1.5 + 0.8) * 1.6 * bobK * live;

  // ---- 图块:从头侧弹出,弹簧落位 ----
  const sMove = ipSpring(t, 1.55, 0.62);
  const sScale = ipSpring(t - 0.02, 1.8, 0.42);
  const sRot = ipSpring(t, 1.3, 0.38);
  const x = ipLerp(FROM_X, CX, sMove) + ex * 70 * dirX * k;
  const y = ipLerp(FROM_Y, CY, sMove) + bobY + ex * 20 * k;
  const sc = Math.max(0, sScale) * (1 - 0.55 * ex);
  const rot = (ipLerp(-16, 0, sRot) + bobR + ex * 10) * dirX;
  const tileOp = ipProg(t, 0, 0.06) * (1 - ex);

  // ---- 拼合瞬间的光扫 + 停留期第二次轻扫 ----
  const sw1 = ipProg(t, 0.42, 0.9), sw2 = ipProg(t, 2.2, 2.85);
  const on1 = sw1 > 0 && sw1 < 1, on2 = sw2 > 0 && sw2 < 1;
  const sw = on1 ? sw1 : sw2;
  const sheenOp = on1 || on2 ? Math.sin(sw * Math.PI) * (on1 ? 1 : 0.6) : 0;

  // ---- 背后辉光:缓慢呼吸 ----
  const gIn = ipOutCubic(ipProg(t, 0.05, 0.6));
  const breathe = 1 + 0.06 * Math.sin((t - 0.6) * 2.6) * live;

  // ---- 落位冲击波 ----
  const rk = ipProg(t, 0.16, 0.82);

  const light = !!(src && lightMap[src]);
  const onLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    if (!src) return;
    const v = ipIsLightLogo(e.currentTarget);
    setLightMap((m) => (m[src] === v ? m : { ...m, [src]: v }));
  };
  const abs: CSSProperties = { position: "absolute", left: 0, top: 0 };

  return (
    <div
      className={`hud hud-anchor hud-anchor--${params.position}`}
      style={{ ...offsetVars(params), ...(dur != null ? { opacity: 1 } : null) }}
    >
      <div style={{ position: "relative", width: W, height: H, pointerEvents: "none" }}>
        {/* 背后辉光 */}
        <div
          style={{
            ...abs, width: 520 * k, height: 520 * k, marginLeft: -260 * k, marginTop: -260 * k, borderRadius: "50%",
            background: [
              `radial-gradient(circle at 35% 35%, ${accSoft}, transparent 55%)`,
              `radial-gradient(circle at 70% 30%, color-mix(in srgb, ${accPale} 55%, transparent), transparent 55%)`,
              `radial-gradient(circle at 30% 72%, color-mix(in srgb, ${accPale} 55%, transparent), transparent 55%)`,
              `radial-gradient(circle at 72% 70%, ${accSoft}, transparent 55%)`,
            ].join(","),
            filter: `blur(${48 * k}px)`,
            transform: `translate(${x}px,${y + 10 * k}px) scale(${(0.4 + 0.6 * gIn) * breathe * (1 - 0.5 * ex)})`,
            opacity: 0.7 * gIn * (1 - ex),
          }}
        />
        {/* 落位冲击波 */}
        <div
          style={{
            ...abs, width: 300 * k, height: 300 * k, marginLeft: -150 * k, marginTop: -150 * k, borderRadius: "50%",
            boxSizing: "border-box", border: `${ipLerp(5, 1, rk)}px solid rgba(255,255,255,.95)`,
            boxShadow: `0 0 18px color-mix(in srgb, ${acc} 60%, transparent), inset 0 0 18px color-mix(in srgb, ${acc} 45%, transparent)`,
            transform: `translate(${CX}px,${CY}px) scale(${ipLerp(0.8, 1.75, ipOutCubic(rk))})`,
            opacity: rk > 0 && rk < 1 ? Math.pow(1 - rk, 1.6) * 0.9 : 0,
          }}
        />
        {/* 小光点:落位时向外迸出,然后消散 */}
        {IP_SPARKS.map((s, i) => {
          const kk = ipProg(t, 0.18 + (i % 3) * 0.02, 0.85 + (i % 4) * 0.05);
          const e = ipOutCubic(kk);
          const col = [acc, "#ffffff", accPale][i % 3];
          return (
            <div
              key={i}
              style={{
                ...abs, width: 14 * k, height: 14 * k, marginLeft: -7 * k, marginTop: -7 * k, borderRadius: "50%",
                background: col, boxShadow: `0 0 10px ${col}`,
                transform: `translate(${CX + Math.cos(s.a) * s.d * k * e}px,${CY + Math.sin(s.a) * s.d * k * e + 30 * k * kk * kk}px) scale(${s.size * (1 - kk)})`,
                opacity: kk > 0 && kk < 1 ? 1 : 0,
              }}
            />
          );
        })}
        {/* 图块 */}
        <div
          data-fx-role="group"
          style={{
            ...abs, width: TS, height: TS, marginLeft: -TS / 2, marginTop: -TS / 2, borderRadius: 62 * k, overflow: "hidden",
            pointerEvents: "auto",
            background: light ? "linear-gradient(160deg, #2b2d36 0%, #17181d 100%)" : "linear-gradient(160deg, #ffffff 0%, #f4f6fb 100%)",
            boxShadow: light
              ? "0 30px 60px -18px rgba(0,0,0,.55), 0 10px 22px -8px rgba(0,0,0,.35), inset 0 0 0 1.5px rgba(255,255,255,.14)"
              : "0 30px 60px -18px rgba(40,30,60,.45), 0 10px 22px -8px rgba(40,30,60,.25), inset 0 0 0 1.5px rgba(255,255,255,.9), inset 0 -6px 14px rgba(120,130,170,.10)",
            transform: `translate(${x}px,${y}px) rotate(${rot}deg) scale(${sc})`,
            opacity: tileOp,
          }}
        >
          {src ? (
            IP_QUADS.map((clip, i) => {
              // 四片图案:错峰飞入、啪地拼合
              const kk = ipSpring(t - 0.06 - i * 0.045, 2.1, 0.5);
              const f = IP_FLY[i];
              const m = 1 - kk;
              const ps = ipLerp(0.55, 1, ipClamp(kk, 0, 1.2));
              return (
                <div
                  key={i}
                  style={{
                    position: "absolute", left: 33 * k, top: 33 * k, width: IN, height: IN, clipPath: clip,
                    transform: `translate(${f[0] * k * m}px,${f[1] * k * m}px) rotate(${f[2] * m}deg) scale(${ps})`,
                    opacity: ipProg(t, 0.06 + i * 0.045, 0.16 + i * 0.045),
                  }}
                >
                  <img
                    src={src} alt="" onError={imgRetry(src)} onLoad={i === 0 ? onLoad : undefined}
                    style={{ display: "block", width: "100%", height: "100%", objectFit: "contain" }}
                  />
                </div>
              );
            })
          ) : (
            <span
              style={{
                display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", width: "100%", height: "100%",
                fontSize: 26 * k, fontWeight: 700, lineHeight: 1.5, color: "rgba(30,30,40,.55)", textShadow: "none",
              }}
            >
              传 App 图标(方图)
            </span>
          )}
          <div
            style={{
              position: "absolute", left: 0, top: -60 * k, width: 90 * k, height: 380 * k,
              background: "linear-gradient(90deg, transparent, rgba(255,255,255,.75), transparent)", mixBlendMode: "screen",
              transform: `translate(${ipLerp(-140, 320, ipOutCubic(sw)) * k}px,0) rotate(22deg)`,
              opacity: sheenOp,
            }}
          />
        </div>
      </div>
    </div>
  );
}

export const iconPopDef: EffectDef<IconPopParams> = {
  id: "icon-pop",
  name: "IconPop",
  description: "App 图标弹出 · 大圆角图标在头旁弹出轻漂",
  tags: ["逐条落位"],
  selfPosition: true,
  defaults: {
    img1: "",
    position: "left",
    size: 260,
    bob: 8,
    popScale: 1,
    hops: 0,
    settleAt: 0,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    EMPH_CONTROL,
    { key: "img1", label: "App 图标(方形图)", type: "text" },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "头左侧", value: "left" },
        { label: "头右侧", value: "right" },
      ],
    },
    { key: "size", label: "图标大小", type: "range", min: 120, max: 460, step: 10, unit: "px" },
    { key: "bob", label: "漂浮幅度(0 = 不漂)", type: "range", min: 0, max: 24, step: 1, unit: "px" },
    { key: "popScale", label: "亮相先放大到(1 = 不放大)", type: "range", min: 1, max: 2.4, step: 0.05, unit: "×" },
    { key: "hops", label: "放大后原地跳几下", type: "range", min: 0, max: 4, step: 1, unit: "下" },
    { key: "settleAt", label: "缩回最终大小的秒(0 = 不缩)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    ...OFFSET_CONTROLS,
  ],
  Component: IconPop,
};
