import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { easeOutExpo, useElapsed } from "../useAnimation";
import { MediaImg } from "./MediaImg";
import { useEmph, usePlateBare, BARE_SHADOW } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

/*
 * 封面流(coverflow):一排卡横向排开,居中那张正对镜头,两侧按距离依次缩小、
 * 后退、侧转,形成纵深。这是个通用的画廊排布方式,自 2006 年起在各类播放器和
 * 相册里常见。
 *
 * 本实现的两个要点:
 * 1) 位置完全由 useElapsed 派生,不靠交互也不靠定时器(视频里没有鼠标,
 *    而虚拟时钟下定时器不可靠);
 * 2) 缩放/纵深/侧转三件事由同一个衰减系数派生,而不是各写各的常量 ——
 *    三者绑在一起才不会调出别扭的透视。
 */

export interface CoverFlowParams {
  theme: "dark" | "light";
  position: "center" | "bottom" | "top-left" | "top-right";
  img1: string;
  cap1: string;
  img2: string;
  cap2: string;
  img3: string;
  cap3: string;
  img4: string;
  cap4: string;
  img5: string;
  cap5: string;
  holdMs: number;
  cardW: number;
  cardH: number;
  gap: number;
  tilt: number;
  sideTilt: number;
  dim: number;
  depth: number;
  radius: number;
  showTitle: boolean;
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

// preserve-3d 下绘制顺序跟 3D 位置走(不是 z-index):居中那张离镜头最近,
// 两侧按 falloff 依次退后,所以不需要手动管层级。
const PERSPECTIVE = 1400;   // 透视距离:越小纵深越夸张
const SPAN = 2.4;           // 可见跨度:离中心超过这个距离就淡出
const SHRINK = 0.38;        // 最边缘时缩到 1-SHRINK

function CoverFlowClassic({ params, playToken }: EffectProps<CoverFlowParams>) {
  const {
    position,
    holdMs,
    cardW,
    cardH,
    gap,
    tilt,
    sideTilt,
    dim,
    depth,
    radius,
    showTitle,
    accent,
  } = params;

  const slides = [
    { src: params.img1, cap: params.cap1 },
    { src: params.img2, cap: params.cap2 },
    { src: params.img3, cap: params.cap3 },
    { src: params.img4, cap: params.cap4 },
    { src: params.img5, cap: params.cap5 },
  ].filter((s) => s.src || s.cap);
  const n = slides.length;

  // 轮播完全由时间派生。两处都不能偷懒:
  // 1) 定时器(setInterval)在虚拟时钟下节奏不可控 → 用 elapsed 算
  // 2) 位置也必须自己算,不能用「离散 index + CSS transition」——
  //    transition 的触发相位不归我们控制,换卡那一帧差一帧,整段过渡就全错位
  //    (实测那样写两次导出差 32.7dB;改成连续位置后逐帧一致)。
  const hold = Math.max(200, holdMs);
  const elapsed = useElapsed(playToken, 600000);
  const phase = elapsed / hold;
  const beat = Math.floor(phase);
  const inBeat = phase - beat;
  // 一拍里前 MOVE_RATIO 用来换卡,其余时间停住 —— 要的是「停顿→利落切换」的手感,
  // 匀速滑动会显得拖沓
  const MOVE_RATIO = 0.4;
  const moved = inBeat < MOVE_RATIO ? easeOutExpo(inBeat / MOVE_RATIO) : 1;
  const pos = beat + moved;
  const effRadius = (Math.max(0, Math.min(20, radius)) / 20) * (Math.min(cardW, cardH) / 2);
  const dimAmt = Math.max(0, Math.min(100, dim)) / 100;

  if (!n) return null;

  return (
    <div
      className={`hud cf hud-anchor hud-anchor--${position}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div
        style={{
          position: "relative",
          width: cardW,
          height: cardH,
          perspective: `${PERSPECTIVE}px`,
          transformStyle: "preserve-3d",
        }}
      >
        {slides.map((slide, i) => {
          let rel = i - pos;
          while (rel > n / 2) rel -= n;
          while (rel < -n / 2) rel += n;
          const ax = Math.abs(rel);
          // 一个衰减系数派生三件事,rel 是连续值所以它们也连续(否则边缘会闪)
          const falloff = Math.min(1, ax / SPAN);
          const vis = 1 - falloff;
          const sc = 1 - falloff * SHRINK;

          const cardStyle: CSSProperties = {
            position: "absolute",
            left: "50%",
            top: "50%",
            width: cardW,
            height: cardH,
            borderRadius: effRadius,
            overflow: "hidden",
            transformStyle: "preserve-3d",
            transformOrigin: "center center",
            transform: [
              "translate(-50%, -50%)",
              `translateX(${(rel * gap * 30).toFixed(2)}px)`,
              `translateZ(${(-falloff * depth).toFixed(2)}px)`,
              `rotateY(${(-rel * tilt).toFixed(2)}deg)`,
              `rotateZ(${(rel * sideTilt).toFixed(2)}deg)`,
              `scale(${sc.toFixed(4)})`,
            ].join(" "),
            opacity: vis,
            background: "#1a1a1a",
          };

          return (
            <div data-fx-role="frame" className="cf-photo" key={i} style={cardStyle}>
              {slide.src ? (
                <MediaImg
                  src={slide.src}
                  className="cf-img"
                  tStart={(params as unknown as { __start?: number }).__start}
                />
              ) : null}

              {showTitle && slide.cap ? (
                <>
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background:
                        "linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,0.7) 100%)",
                    }}
                  />
                  <div style={{ position: "absolute", left: 22, right: 22, bottom: 24 }}>
                    <span data-fx-role="label" className="cf-cap">{slide.cap}</span>
                  </div>
                </>
              ) : null}

              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "#000",
                  opacity: dimAmt * falloff,
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── 垫底板版「封面流」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   真 3D 透视:居中卡正对镜头,两侧卡后退、侧转、压暗;停住 → 0.38s 带轻微过冲的利落换位,
   换位时侧卡随速度多倾一点;绕到背后的卡先淡出再从另一侧淡入;每张卡转到中间时扫过一道光,
   中间卡极轻地呼吸漂浮。进场:中间卡先从下方弹簧升起并由后仰翻正,两侧各晚 0.07s;
   退场(最后 0.4s):两侧先沉下后退淡出,中间卡收尾。
   封面图 / 张数 / 停留节奏 / 卡片大小走卡参数;没放图的卡才画三种无字网页骨架占位。
   全部画面是 t 的纯函数;只用行内样式,不依赖 hud.css 新规则 */
const CFP = {
  REF: 560, // 参考作品卡边长:位移/纵深/透视都按 cardW / 560 等比
  SW_LEN: 0.38, // 换位时长
  EXIT: 0.4, // 最后 0.4s 出场
  LAND0: 0.35, // 第一张卡落定(扫光)时刻
  SIDE_X: 500, // 侧卡离中心
  FAR_X: 170, // 绕到背后那段再往外
  SIDE_Z: 330,
  FAR_Z: 260,
  SIDE_RY: 55,
  FAR_RY: 15,
  REACH: 193, // 侧卡外缘超出侧卡中心(实测参考作品外缘 x=267/1653)
  PERSP: 1700,
  PERSP_UP: 210, // 透视原点在中心卡中心上方
  FACE_LOW: 704, // 横版居中:中心卡挂到人脸下方
  LOW_BOTTOM: 1044,
  EDGE: 48,
};
const cfClamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
/** 进度:先比端点,没有结束时间(Infinity)时不会算出 NaN */
const cfProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const cfEaseOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
/** 快启动 + 轻微过冲后落定(参考作品 snap) */
function cfSnap(x: number) {
  x = cfClamp(x);
  const c1 = 1.3;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}
/** 阻尼弹簧(进场用) */
const cfSpring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-6.5 * x) * Math.cos(9.5 * x));

/* 三张无字网页骨架(参考作品 pageA/B/C 原样搬):深色 AI 工具官网 / 暖色视频主页 / 浅色效率看板。
   按 560×560 画,外面再等比缩到卡片大小 */
type CfNode = { cls: string; css: string; kids: CfNode[] };
function cfCss(css: string): CSSProperties {
  const o: Record<string, string> = {};
  css.split(";").forEach((d) => {
    const i = d.indexOf(":");
    if (i < 0) return;
    const k = d.slice(0, i).trim().replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    o[k] = d.slice(i + 1).trim();
  });
  return o as CSSProperties;
}
const CF_CLS: Record<string, string> = {
  b: "position:absolute;border-radius:6px",
  chrome: "position:absolute;left:0;right:0;top:0;height:34px",
  dot: "position:absolute;top:12px;width:10px;height:10px;border-radius:50%",
};
function cfBuild(bg: string, fn: (el: (p: CfNode, css: string, cls?: string) => CfNode, root: CfNode) => void) {
  const root: CfNode = { cls: "", css: "", kids: [] };
  const el = (p: CfNode, css: string, cls = "b") => {
    const n: CfNode = { cls, css, kids: [] };
    p.kids.push(n);
    return n;
  };
  fn(el, root);
  return { bg, root };
}
type CfEl = (p: CfNode, css: string, cls?: string) => CfNode;
function cfChrome(el: CfEl, p: CfNode, bg: string, dots: string[], pill: string) {
  const c = el(p, "background:" + bg, "chrome");
  for (let i = 0; i < 3; i++) el(c, "left:" + (16 + i * 16) + "px;background:" + dots[i], "dot");
  el(c, "left:110px;right:110px;top:9px;height:16px;border-radius:8px;background:" + pill);
}
const CF_PAGES = [
  cfBuild("linear-gradient(180deg,#0e1222 0%,#141a33 100%)", (el, p) => {
    cfChrome(el, p, "#0a0d19", ["#ff5f57", "#febc2e", "#28c840"], "rgba(255,255,255,.08)");
    el(p, "left:-60px;top:40px;width:420px;height:300px;border-radius:50%;filter:blur(40px);opacity:.75;background:radial-gradient(circle,#6c5cff,transparent 70%)");
    el(p, "left:240px;top:90px;width:380px;height:280px;border-radius:50%;filter:blur(46px);opacity:.6;background:radial-gradient(circle,#18d6c8,transparent 70%)");
    el(p, "left:28px;top:54px;width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,#8b7bff,#22e0cf)");
    for (let i = 0; i < 4; i++) el(p, "left:" + (270 + i * 52) + "px;top:63px;width:38px;height:8px;background:rgba(255,255,255,.35)");
    el(p, "left:90px;top:140px;width:380px;height:26px;border-radius:8px;background:rgba(255,255,255,.92)");
    el(p, "left:130px;top:178px;width:300px;height:26px;border-radius:8px;background:linear-gradient(90deg,#a99bff,#47efe0)");
    el(p, "left:150px;top:222px;width:260px;height:9px;background:rgba(255,255,255,.35)");
    el(p, "left:180px;top:239px;width:200px;height:9px;background:rgba(255,255,255,.25)");
    el(p, "left:186px;top:272px;width:100px;height:32px;border-radius:16px;background:linear-gradient(90deg,#7d6bff,#26dccb)");
    el(p, "left:296px;top:272px;width:80px;height:32px;border-radius:16px;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.4)");
    const w = el(p, "left:56px;top:332px;width:448px;height:250px;border-radius:14px;background:#1b2240;box-shadow:0 0 0 1px rgba(255,255,255,.1),0 -10px 40px rgba(108,92,255,.35)");
    el(w, "left:0;top:0;width:110px;height:250px;border-radius:14px 0 0 0;background:#161c36");
    for (let j = 0; j < 5; j++) el(w, "left:16px;top:" + (20 + j * 26) + "px;width:" + (60 + ((j * 17) % 24)) + "px;height:8px;background:rgba(255,255,255," + (j === 1 ? 0.7 : 0.2) + ")");
    el(w, "left:130px;top:20px;width:290px;height:40px;border-radius:10px;background:rgba(255,255,255,.06)");
    el(w, "left:130px;top:74px;width:200px;height:8px;background:rgba(255,255,255,.4)");
    el(w, "left:130px;top:90px;width:250px;height:8px;background:rgba(255,255,255,.2)");
    el(w, "left:130px;top:106px;width:170px;height:8px;background:rgba(255,255,255,.2)");
    el(w, "left:130px;top:132px;width:140px;height:80px;border-radius:10px;background:linear-gradient(135deg,rgba(125,107,255,.6),rgba(38,220,203,.35))");
    el(w, "left:282px;top:132px;width:138px;height:80px;border-radius:10px;background:rgba(255,255,255,.07)");
  }),
  cfBuild("#f6efe4", (el, p) => {
    cfChrome(el, p, "#ebe2d3", ["#d9cbb6", "#d9cbb6", "#d9cbb6"], "rgba(0,0,0,.06)");
    el(p, "left:28px;top:54px;width:30px;height:30px;border-radius:50%;background:#e2572f");
    el(p, "left:68px;top:64px;width:70px;height:10px;background:#2b2420");
    for (let i = 0; i < 3; i++) el(p, "left:" + (330 + i * 50) + "px;top:64px;width:36px;height:8px;background:rgba(43,36,32,.35)");
    const hero = el(p, "left:28px;top:104px;width:300px;height:200px;border-radius:14px;overflow:hidden;background:linear-gradient(135deg,#f0a35e 0%,#e2572f 55%,#8a2e3b 100%)");
    el(hero, "left:170px;top:30px;width:150px;height:150px;border-radius:50%;background:rgba(255,236,200,.35)");
    el(hero, "left:-30px;top:120px;width:220px;height:120px;border-radius:50%;background:rgba(60,20,30,.35)");
    const play = el(hero, "left:126px;top:76px;width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,.92)");
    el(play, "left:19px;top:15px;width:0;height:0;border-radius:0;border-left:15px solid #e2572f;border-top:9px solid transparent;border-bottom:9px solid transparent");
    el(p, "left:348px;top:112px;width:180px;height:18px;background:#2b2420");
    el(p, "left:348px;top:138px;width:140px;height:18px;background:#2b2420");
    el(p, "left:348px;top:174px;width:176px;height:8px;background:rgba(43,36,32,.35)");
    el(p, "left:348px;top:190px;width:160px;height:8px;background:rgba(43,36,32,.35)");
    el(p, "left:348px;top:206px;width:120px;height:8px;background:rgba(43,36,32,.35)");
    el(p, "left:348px;top:240px;width:96px;height:30px;border-radius:15px;background:#2b2420");
    const tones = ["#e9b872", "#9bb7a0", "#d98a6c", "#7f8fb5", "#c9a0c4", "#e5cf8f"];
    for (let k = 0; k < 6; k++) {
      const cx = 28 + (k % 3) * 172;
      const cy = 328 + Math.floor(k / 3) * 120;
      el(p, "left:" + cx + "px;top:" + cy + "px;width:160px;height:82px;border-radius:10px;background:" + tones[k]);
      el(p, "left:" + cx + "px;top:" + (cy + 90) + "px;width:" + (110 + ((k * 13) % 40)) + "px;height:7px;background:rgba(43,36,32,.4)");
    }
  }),
  cfBuild("#fbfcfa", (el, p) => {
    cfChrome(el, p, "#eef1ec", ["#ff5f57", "#febc2e", "#28c840"], "rgba(0,0,0,.05)");
    el(p, "left:0;top:34px;width:120px;height:526px;border-radius:0;background:#16201a");
    el(p, "left:18px;top:54px;width:28px;height:28px;border-radius:8px;background:#c6f35b");
    for (let i = 0; i < 6; i++) el(p, "left:18px;top:" + (106 + i * 30) + "px;width:" + (64 + ((i * 11) % 20)) + "px;height:9px;background:rgba(255,255,255," + (i === 0 ? 0.85 : 0.25) + ")");
    el(p, "left:12px;top:100px;width:4px;height:20px;border-radius:2px;background:#c6f35b");
    el(p, "left:144px;top:56px;width:150px;height:16px;background:#16201a");
    el(p, "left:426px;top:52px;width:110px;height:26px;border-radius:13px;background:#16201a");
    const stat = ["#c6f35b", "#e8ece6", "#e8ece6"];
    for (let s = 0; s < 3; s++) {
      el(p, "left:" + (144 + s * 132) + "px;top:96px;width:120px;height:66px;border-radius:12px;background:" + stat[s]);
      el(p, "left:" + (158 + s * 132) + "px;top:112px;width:40px;height:7px;background:rgba(22,32,26,.35)");
      el(p, "left:" + (158 + s * 132) + "px;top:128px;width:" + (60 - s * 10) + "px;height:16px;background:#16201a");
    }
    const counts = [3, 2, 3];
    const tags = ["#7bd389", "#f6c453", "#8fb3ff", "#f28b82"];
    for (let c = 0; c < 3; c++) {
      const x = 144 + c * 132;
      el(p, "left:" + x + "px;top:182px;width:120px;height:380px;border-radius:12px;background:#f0f3ee");
      el(p, "left:" + (x + 12) + "px;top:196px;width:56px;height:8px;background:rgba(22,32,26,.5)");
      for (let r = 0; r < counts[c]; r++) {
        const y = 216 + r * 92;
        el(p, "left:" + (x + 8) + "px;top:" + y + "px;width:104px;height:82px;border-radius:9px;background:#fff;box-shadow:0 2px 6px rgba(22,32,26,.08)");
        el(p, "left:" + (x + 18) + "px;top:" + (y + 12) + "px;width:30px;height:7px;border-radius:4px;background:" + tags[(c + r) % 4]);
        el(p, "left:" + (x + 18) + "px;top:" + (y + 28) + "px;width:80px;height:7px;background:rgba(22,32,26,.45)");
        el(p, "left:" + (x + 18) + "px;top:" + (y + 42) + "px;width:60px;height:7px;background:rgba(22,32,26,.2)");
        el(p, "left:" + (x + 18) + "px;top:" + (y + 60) + "px;width:16px;height:16px;border-radius:50%;background:#d9e0d6");
      }
    }
  }),
];
function CfNodeView({ n }: { n: CfNode }) {
  return (
    <div style={cfCss((CF_CLS[n.cls] ?? "") + ";" + n.css)}>
      {n.kids.map((k, i) => <CfNodeView key={i} n={k} />)}
    </div>
  );
}
function CfSkeleton({ idx, W, H }: { idx: number; W: number; H: number }) {
  const pg = CF_PAGES[idx % CF_PAGES.length];
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: CFP.REF, height: CFP.REF, background: pg.bg, transformOrigin: "0 0", transform: `scale(${(W / CFP.REF).toFixed(4)}, ${(H / CFP.REF).toFixed(4)})`, overflow: "hidden" }}>
      {pg.root.kids.map((k, i) => <CfNodeView key={i} n={k} />)}
    </div>
  );
}

function CoverFlowPlate({ params, playToken }: EffectProps<CoverFlowParams>) {
  // 新动效·无底板:封面卡本身是内容,保留;去掉的是卡下方的深色投影和标题下垫的深色渐变(字改用 BARE_SHADOW)
  const bare = usePlateBare();
  const extra = params as CoverFlowParams & { scale?: number; __scale?: number; __start?: number; __end?: number; __t?: number; vTier?: string; centerOnStage?: boolean };
  const t0 = useCardElapsed(extra, playToken);
  const spd = usePlateSpeed(); // 动画速度:换位起点(holdMs 节奏)不动,换位/进退场/扫光/呼吸等动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const EXIT0 = DUR - CFP.EXIT / spd; // 没有结束时间时是 Infinity,永不退场
  const t = Math.max(0, Math.min(DUR, t0));
  const ts = t * spd; // 进场/呼吸这类按卡内流逝秒数算的动作用它(按 1 倍速计)
  const swLen = CFP.SW_LEN / spd; // 换位时长

  const slides = [
    { src: params.img1, cap: params.cap1 },
    { src: params.img2, cap: params.cap2 },
    { src: params.img3, cap: params.cap3 },
    { src: params.img4, cap: params.cap4 },
    { src: params.img5, cap: params.cap5 },
  ].filter((s) => s.src || s.cap);
  const n = slides.length;
  // 两张时复制成四张跑环:否则侧位那张换位时会从左边瞬移到右边
  const ring = n === 2 ? [...slides, ...slides] : slides;
  const N = ring.length;

  // ── 尺寸:中心卡 = 卡片宽×高;位移/纵深/透视按 cardW/560 等比,上下方向的位移按 cardH/560 ──
  const W = Math.max(120, Number(params.cardW) || 400);
  const H = Math.max(120, Number(params.cardH) || 400);
  const k = W / CFP.REF;
  const kh = H / CFP.REF;
  const gf = 0.5 + cfClamp(Number(params.gap) || 0, 0, 40) / 16; // 间距 8 = 参考作品的 500px
  const df = cfClamp(Number(params.depth) || 0, 0, 2000) / 540; // 纵深 540 = 参考作品的后退 330px
  const tf = cfClamp(Number(params.tilt) || 0, 0, 40) / 12; // 侧转 12 = 参考作品的 55°
  const ryMax = Math.min(75, CFP.SIDE_RY * tf);
  const dimK = (cfClamp(Number(params.dim) || 0, 0, 100) / 100) * (0.52 / 0.6); // 压暗 60% = 参考作品 0.52
  const R = (cfClamp(Number(params.radius) || 0, 0, 20) / 20) * (Math.min(W, H) / 2);
  const BW = N > 1 ? Math.max(W, 2 * (CFP.SIDE_X * gf + CFP.REACH) * k) : W; // 整排外框宽(含两侧卡)

  // ── 落位:躲脸只按默认大小/位置(scale=1、offset=0)算;拉大/拖动后只防出画(真实 scale/offset) ──
  const S = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const pos = extra.centerOnStage === true ? "center" : params.position;
  const side = pos === "top-left" || pos === "top-right";
  const vHalf = vertical && (extra.vTier ?? "still") === "half";
  const low = !vertical && !side; // 横版居中/底部:中心卡挂到人脸下方(上沿 704),像参考作品那样躲嘴
  const topHung = vHalf && !side; // 竖版半让档:从特效区上沿(96)往下挂
  let fit = 1;
  if (low) fit = Math.min(fit, (CFP.LOW_BOTTOM - CFP.FACE_LOW) / H);
  if (vHalf) fit = Math.min(fit, (700 - 96) / H);
  if (side) {
    if (!vertical) fit = Math.min(fit, (700 - 120) / BW); // 横版人脸线 x700 / x1220
    fit = Math.min(fit, pos === "top-left" ? (SW - CFP.EDGE - 120 - ox) / (BW * S) : (SW - 120 + ox - CFP.EDGE) / (BW * S));
  } else {
    fit = Math.min(fit, (SW - 2 * CFP.EDGE - 2 * Math.abs(ox)) / (BW * S));
  }
  fit = Math.max(0.2, Math.min(fit, (SH - CFP.EDGE) / (H * S)));
  const h = H * S * fit;
  // 卡根(CSS 锚点 + scale)在画面上的上沿,和内层缩放原点
  const rootTop = side || vHalf
    ? pos === "bottom" && vertical ? SH - 120 + oy - H * S : 96 + oy
    : pos === "bottom" ? SH - 120 + oy - H * S : SH / 2 + oy - (H * S) / 2;
  const originY = side || topHung ? 0 : 0.5;
  const visTop0 = rootTop + originY * H * S * (1 - fit);
  let top = low ? CFP.FACE_LOW + oy : topHung ? 96 + oy : visTop0;
  // 下边:横版居中/底部最多和原卡出画一样多(原卡中心卡的下沿),其余不出画
  const classicBottom = pos === "bottom" ? SH - 120 + oy : SH / 2 + oy + (H * S) / 2;
  const bottomLim = low ? Math.max(CFP.LOW_BOTTOM, classicBottom) : SH - 24;
  if (top + h > bottomLim) top = bottomLim - h;
  if (top < 24) top = 24;
  const shiftY = top - visTop0;
  const originX = pos === "top-left" ? "0" : pos === "top-right" ? "100%" : "50%";

  // ── 节奏:每张停 holdMs(换位起点间隔),第一次换位在 hold−0.08s(参考作品 1.2s → 1.12s) ──
  const hold = Math.max(CFP.SW_LEN + 0.07, (Number(params.holdMs) || 1200) / 1000);
  const S0 = hold - 0.08;
  // 有结束时间:换位要在退场前 0.3s 落定,来不及就不再换;没有结束时间就一直轮
  const maxSw = N < 2 ? 0 : Number.isFinite(EXIT0) ? Math.max(0, Math.floor((EXIT0 - 0.3 - CFP.SW_LEN - S0) / hold) + 1) : Infinity;
  let p = 0;
  let vel = 0; // 换位的速度感 0~1
  if (t >= S0 && maxSw > 0) {
    const kk = Math.floor((t - S0) / hold);
    if (kk >= maxSw) p = maxSw;
    else {
      const x = (t - S0 - kk * hold) / swLen;
      p = kk + cfSnap(x);
      if (x > 0 && x < 1) vel = Math.sin(Math.PI * Math.pow(x, 0.6));
    }
  }
  // 落定扫光:第 0 次在 0.35s(第一张),第 j 次在第 j 次换位起点 + 0.55×换位时长,落到第 j 张
  const landAt = (e: number) => (e === 0 ? CFP.LAND0 / spd : S0 + (e - 1) * hold + swLen * 0.55);
  const landed = maxSw === 0 || t < S0 + swLen * 0.55 ? 0 : Math.min(maxSw, Math.floor((t - S0 - swLen * 0.55) / hold) + 1);

  if (!n) return null;
  const capFs = Math.max(18, Math.round(28 * (W / 400)));
  // 底色:亮底时侧卡不是压暗而是「雾白」淡出,投影/描边也跟着变浅
  const light = params.theme === "light";
  const dimColor = light ? "#eef0f4" : "#0b0d14";
  const shadowRgb = light ? "60,70,100" : "10,12,20";
  const shadowK = light ? 0.45 : 1;
  const edge = light ? "rgba(20,26,45,.14)" : "rgba(255,255,255,.22)";
  // 侧倾角:侧卡绕自身中心轻轻歪一下(原卡的 rotateZ),居中卡不歪
  const roll = cfClamp(Number(params.sideTilt) || 0, 0, 20);
  const acc = ACCENT_VAR[params.accent] ?? ACCENT_VAR.blue;

  return (
    <div
      className={`hud cf hud-anchor hud-anchor--${params.position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的下沉淡出负责;
      // 右上锚点从右上角放大(右缘固定往左长,和左上的 left top 对称)
      style={{ ["--hud-acc" as string]: ACCENT_VAR[params.accent], ...offsetVars(params), opacity: 1, ...(pos === "top-right" ? { transformOrigin: "100% 0" } : null) }}
    >
      <div style={{ width: BW, height: H, transformOrigin: `${originX} ${originY * 100}%`, transform: shiftY || fit < 1 ? `translateY(${(shiftY / S).toFixed(2)}px) scale(${fit.toFixed(4)})` : undefined }}>
        <div style={{ position: "relative", width: BW, height: H, perspective: `${(CFP.PERSP * k).toFixed(1)}px`, perspectiveOrigin: `50% ${(H / 2 - CFP.PERSP_UP * kh).toFixed(1)}px` }}>
          {ring.map((slide, i) => {
            // 相对居中位的偏移 d ∈ [−N/2, N/2)
            const d = ((((i - p) % N) + N + N / 2) % N) - N / 2;
            const ad = Math.abs(d);
            const sg = d < 0 ? -1 : 1;
            const near = Math.min(ad, 1);
            const far = cfClamp(ad - 1, 0, 0.5) / 0.5; // 绕到后面那段 0~1
            const x = sg * (near * CFP.SIDE_X * gf + far * CFP.FAR_X) * k;
            let z = (-near * CFP.SIDE_Z - far * CFP.FAR_Z) * k * df;
            const ry = -sg * (near * ryMax + far * CFP.FAR_RY * Math.min(1, tf));
            let op = N > 1 ? 1 - far : 1;
            // 进场:中间卡先起,两侧依次跟上,从下方升起并翻正
            const order = ad < 0.5 ? 0 : d < 0 ? 1 : 2;
            const ein = cfSpring(cfClamp((ts - 0.02 - order * 0.07) / 0.75));
            let rise = (1 - ein) * 520 * kh;
            let rx = (1 - ein) * 28;
            op *= cfClamp((ts - order * 0.07) / 0.18);
            // 出场:两侧先走,中间收尾,下沉 + 后退 + 淡出
            const ex = cfProg(t, EXIT0 + (order === 0 ? 0.08 : 0) / spd, EXIT0 + ((order === 0 ? 0.08 : 0) + 0.3) / spd);
            const eo = ex * ex * (1.6 - 0.6 * ex);
            rise += eo * 460 * kh;
            z -= eo * 220 * k;
            rx -= eo * 14;
            op *= 1 - eo;
            const breath = Math.sin(ts * 2.1 + i * 1.7) * 4 * (1 - near) * kh; // 中心卡呼吸
            const lean = vel * 6 * (1 - near * 0.5); // 换位时的随动倾斜
            const y = rise + breath + near * 10 * kh;
            const s = 1 - near * 0.04;
            // 落定扫光:这张卡最近一次转到中间
            const e = landed - ((((landed - i) % N) + N) % N);
            const sx = e >= 0 ? cfClamp((t - landAt(e)) / (0.7 / spd)) : 0;
            const sheenOp = sx > 0 && sx < 1 ? Math.sin(Math.PI * sx) : 0;
            const cap = params.showTitle && slide.cap ? slide.cap : "";
            return (
              <div
                key={i}
                data-fx-role="frame"
                style={{
                  position: "absolute",
                  left: (BW - W) / 2,
                  top: 0,
                  width: W,
                  height: H,
                  borderRadius: R,
                  overflow: "hidden",
                  background: slide.src ? "#1a1a1a" : undefined,
                  transform: `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,${z.toFixed(2)}px) rotateY(${(ry - lean * sg * (ad > 0.05 ? 1 : 0)).toFixed(3)}deg) rotateX(${rx.toFixed(3)}deg) rotateZ(${(sg * near * roll).toFixed(3)}deg) scale(${s.toFixed(4)})`,
                  opacity: cfClamp(op),
                  zIndex: 100 - Math.round(ad * 40),
                  boxShadow: bare
                    ? `0 0 0 1px ${edge} inset`
                    : `0 ${40 * k}px ${80 * k}px ${-20 * k}px rgba(${shadowRgb},${(0.55 * shadowK).toFixed(3)}), 0 ${12 * k}px ${28 * k}px rgba(${shadowRgb},${(0.28 * shadowK).toFixed(3)}), 0 0 0 1px ${edge} inset`,
                }}
              >
                {slide.src ? (
                  <MediaImg src={slide.src} className="cf-img" tStart={extra.__start} />
                ) : (
                  <CfSkeleton idx={n === 2 ? i % 2 : i} W={W} H={H} />
                )}
                {cap ? (
                  <>
                    {bare ? null : (
                      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,0.72) 100%)" }} />
                    )}
                    <div
                      data-fx-role="label"
                      style={{
                        position: "absolute",
                        left: 22 * (W / 400),
                        right: 22 * (W / 400),
                        bottom: 24 * (H / 400),
                        color: "#fff",
                        fontSize: capFs,
                        fontWeight: 700,
                        lineHeight: 1.15,
                        letterSpacing: "-0.02em",
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                        wordBreak: "keep-all",
                        overflowWrap: "anywhere",
                        lineBreak: "strict",
                        textShadow: bare ? undefined : "0 2px 10px rgba(0,0,0,0.4)",
                        filter: bare ? BARE_SHADOW : undefined,
                      }}
                    >
                      {cap}
                    </div>
                  </>
                ) : null}
                <div style={{ position: "absolute", top: "-40%", left: `${(-50 + cfEaseOutCubic(sx) * 170).toFixed(2)}%`, width: "38%", height: "180%", pointerEvents: "none", background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.28), rgba(255,255,255,0))", transform: "rotate(18deg)", mixBlendMode: "screen", opacity: sheenOp }} />
                <div style={{ position: "absolute", inset: 0, background: dimColor, pointerEvents: "none", opacity: cfClamp((near + far * (0.2 / 0.52)) * dimK) }} />
                <div style={{ position: "absolute", inset: 0, borderRadius: R, pointerEvents: "none", boxShadow: `0 0 0 ${(3 * Math.max(1, k)).toFixed(1)}px ${acc} inset`, opacity: 1 - near }} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板 / 新动效·无底板时换成 CoverFlowPlate(逐帧动画版);其余情况原卡原样 */
function CoverFlow(props: EffectProps<CoverFlowParams>) {
  return useEmph() === "plate" ? <CoverFlowPlate {...props} /> : <CoverFlowClassic {...props} />;
}

export const coverFlowDef: EffectDef<CoverFlowParams> = {
  id: "cover-flow",
  vTier: "half",
  name: "CoverFlow",
  description: "封面流 · 3D 卡片横向轮播,居中一张正对镜头,两侧侧倾退后",
  tags: ["3D 浮屏", "环绕循环"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "center",
    img1: "",
    cap1: "标题写这行",
    img2: "",
    cap2: "第二张",
    img3: "",
    cap3: "第三张",
    img4: "",
    cap4: "",
    img5: "",
    cap5: "",
    holdMs: 1600,
    cardW: 400,
    cardH: 400,
    gap: 8,
    tilt: 12,
    sideTilt: 8,
    dim: 60,
    depth: 540,
    radius: 3,
    showTitle: true,
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "居中", value: "center" },
        { label: "底部", value: "bottom" },
        { label: "左上", value: "top-left" },
        { label: "右上", value: "top-right" },
      ],
    },
    { key: "img1", label: "图/视频 1", type: "text" },
    { key: "cap1", label: "标题 1", type: "text" },
    { key: "img2", label: "图/视频 2", type: "text" },
    { key: "cap2", label: "标题 2", type: "text" },
    { key: "img3", label: "图/视频 3(可空)", type: "text" },
    { key: "cap3", label: "标题 3(可空)", type: "text" },
    { key: "img4", label: "图/视频 4(可空)", type: "text" },
    { key: "cap4", label: "标题 4(可空)", type: "text" },
    { key: "img5", label: "图/视频 5(可空)", type: "text" },
    { key: "cap5", label: "标题 5(可空)", type: "text" },
    { key: "showTitle", label: "显示标题", type: "toggle" },
    { key: "holdMs", label: "每张停留", type: "range", min: 400, max: 4000, step: 100, unit: "ms" },
    { key: "cardW", label: "卡片宽", type: "range", min: 200, max: 700, step: 10, unit: "px" },
    { key: "cardH", label: "卡片高", type: "range", min: 200, max: 700, step: 10, unit: "px" },
    { key: "gap", label: "间距", type: "range", min: 0, max: 20, step: 1 },
    { key: "tilt", label: "侧转角", type: "range", min: 0, max: 40, step: 1, unit: "°" },
    { key: "sideTilt", label: "侧倾角", type: "range", min: 0, max: 20, step: 1, unit: "°" },
    { key: "dim", label: "两侧压暗", type: "range", min: 0, max: 100, step: 5, unit: "%" },
    { key: "depth", label: "纵深(两侧后退)", type: "range", min: 0, max: 900, step: 20, unit: "px" },
    { key: "radius", label: "圆角", type: "range", min: 0, max: 20, step: 1 },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: CoverFlow,
};
