import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { imgRetry } from "./imgRetry";
import { hasVecIcon, VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
  ACCENT_SWATCH,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface PresetMotionBoardParams {
  theme: "dark" | "light";
  position: "left" | "right";
  /** 顶部品牌 logo 图(方形图) */
  logoImg: string;
  /** logo 旁边的矢量小图标 */
  icon: string;
  /** 品牌名 */
  brand: string;
  /** 品牌名下的 mono 小标 */
  kicker: string;
  /** 左块:数量 / 中文名目 / EN 名目 */
  presetCount: number;
  presetZh: string;
  presetEn: string;
  /** 左块小格:一行一个「名字|底色|强调色」(色值可空,空了用强调色) */
  presets: string;
  /** 右块:数量 / 中文名目 / EN 名目 */
  motionCount: number;
  motionZh: string;
  motionEn: string;
  /** 右块小格:一行一个名字(每格自动演一种动法) */
  motions: string;
  /** 翻成「只剩文字」时盖的章 */
  stampEn: string;
  stampZh: string;
  /**
   * 5 拍卡点(秒,距卡片开始,| 分隔),顺序固定:
   *  1 logo 闪 · 2 左块数字 + 小格弹出 · 3 右块数字 + 小格弹出 · 4 全部翻成文字 + 盖章 · 5 冒问号
   */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
/** 回弹:小格弹出时略冲过头再落定 */
const easeBack = (p: number) => {
  const c = 1.7;
  const q = p - 1;
  return 1 + (c + 1) * q * q * q + c * q * q;
};
const DEFAULT_TIMES = [0.2, 1.2, 2.6, 4.2, 5.4];

const splitLines = (raw: string) =>
  String(raw ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

/** 8 种小动法:每格里一个小点按自己的方式动,动作只由时间算 */
function motionStyle(kind: number, t: number): React.CSSProperties {
  const w = (t * Math.PI * 2) / 1.6; // 1.6 秒一个来回
  switch (kind % 8) {
    case 0: // 平移
      return { transform: `translateX(${(Math.sin(w) * 14).toFixed(2)}px)` };
    case 1: // 呼吸(淡入淡出)
      return { opacity: (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(w))).toFixed(3) };
    case 2: // 缩放
      return { transform: `scale(${(0.7 + 0.45 * (0.5 + 0.5 * Math.sin(w))).toFixed(3)})` };
    case 3: // 旋转(小横条)
      return { transform: `rotate(${((t * 220) % 360).toFixed(1)}deg)`, width: 18, height: 4, borderRadius: 2 };
    case 4: // 弹跳
      return { transform: `translateY(${(-Math.abs(Math.sin(w)) * 12 + 5).toFixed(2)}px)` };
    case 5: // 擦除(横条长出再收回)
      return { width: `${(4 + 20 * (0.5 + 0.5 * Math.sin(w))).toFixed(1)}px`, height: 4, borderRadius: 2 };
    case 6: // 抖动
      return {
        transform: `translate(${(Math.sin(t * 47) * 2.2).toFixed(2)}px, ${(Math.cos(t * 39) * 2.2).toFixed(2)}px)`,
      };
    default: // 绕圈
      return { transform: `translate(${(Math.cos(w) * 11).toFixed(2)}px, ${(Math.sin(w) * 7).toFixed(2)}px)` };
  }
}

/**
 * 外观 × 动法信息板:讲「自带多少套外观预设、多少种动法」的那一段。
 * 顶部品牌 logo 带扫光、到拍闪一圈;左块数字滚到 N,N 个色板小格回弹落位;
 * 右块数字滚到 M,M 个小格各自演一种动法;
 * 到「只剩文字」那拍,所有小格翻成灰色小字名、盖章,最后冒一个问号 ——
 * 演的是「光看名字不知道跑出来什么样」。
 * 全部由 elapsed 内联算,导出逐帧可复现。
 */
function PresetMotionBoardClassic({ params, playToken }: EffectProps<PresetMotionBoardParams>) {
  const {
    position,
    logoImg,
    icon,
    brand,
    kicker,
    presetCount,
    presetZh,
    presetEn,
    motionCount,
    motionZh,
    motionEn,
    stampEn,
    stampZh,
    accent,
  } = params;
  const e = useCardElapsed(params, playToken);
  const cells = String(params.times ?? "").split("|");
  const T = (i: number) => {
    const s = (cells[i] ?? "").trim();
    const v = Number(s);
    return s !== "" && Number.isFinite(v) ? v : DEFAULT_TIMES[i];
  };
  const P = (t: number, d: number) => easeOut(clamp01((e - t) / d));

  const presets = splitLines(params.presets).map((l) => {
    const [name = "", c1 = "", c2 = ""] = l.split("|").map((x) => x.trim());
    return { name, c1, c2 };
  });
  const motions = splitLines(params.motions);
  const nP = Math.max(0, Math.round(Number(presetCount) || presets.length));
  const nM = Math.max(0, Math.round(Number(motionCount) || motions.length));

  const boardIn = P(0, 0.5);
  // logo:扫光一直走,到拍闪一圈
  const flash = e >= T(0) ? Math.max(0, 1 - (e - T(0)) / 0.6) : 0;
  const sweep = ((e * 0.55) % 1.6) / 1.6; // 0→1 一次扫过,之后停一会儿
  const countP = easeOut(clamp01((e - T(1)) / 0.9));
  const countM = easeOut(clamp01((e - T(2)) / 0.7));
  const textP = clamp01((e - T(3)) / 0.45); // 翻成文字的进度
  const stamp = P(T(3) + 0.25, 0.35);
  const ask = e >= T(4) ? easeBack(clamp01((e - T(4)) / 0.45)) : 0;

  /** 小格翻面:前半程压扁到 0,后半程以文字面展开 */
  const flip = (delay: number) => {
    const p = clamp01((e - T(3) - delay) / 0.4);
    return { p, sy: Math.abs(Math.cos(p * Math.PI)), text: p > 0.5 };
  };

  return (
    <div
      data-fx-role="group"
      className={`hud pmb hud-anchor hud-anchor--${position}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: boardIn }}
    >
      {/* ── 顶部:logo + 品牌 ── */}
      <div className="pmb-head">
        <span className="pmb-logo" data-fx-role="icon">
          {logoImg ? <img src={logoImg} alt="" onError={imgRetry(logoImg)} /> : <b>{brand.slice(0, 1)}</b>}
          <i className="pmb-sweep" style={{ transform: `translateX(${(-120 + sweep * 240).toFixed(1)}%) skewX(-20deg)` }} />
          <i className="pmb-flash" style={{ opacity: flash, transform: `scale(${(1 + (1 - flash) * 0.6).toFixed(3)})` }} />
        </span>
        {icon && hasVecIcon(icon) && (
          <span className="pmb-ico">
            <VecIcon name={icon} size={22} />
          </span>
        )}
        <span className="pmb-brand">
          <b>{brand}</b>
          {kicker && <i>{kicker}</i>}
        </span>
      </div>

      <div className="pmb-body">
        {/* ── 左块:外观预设 ── */}
        <div className="pmb-block" style={{ opacity: P(T(1) - 0.1, 0.35) }}>
          <div className="pmb-num">
            <b>{Math.round(nP * countP)}</b>
            <span>
              <em>{presetZh}</em>
              <i>{presetEn}</i>
            </span>
          </div>
          <div className="pmb-grid pmb-grid--presets">
            {Array.from({ length: nP }, (_, i) => {
              const it = presets[i] ?? { name: "", c1: "", c2: "" };
              const pop = e >= T(1) + i * 0.05 ? easeBack(clamp01((e - T(1) - i * 0.05) / 0.35)) : 0;
              const f = flip(i * 0.03);
              return (
                <span
                  key={i}
                  className={`pmb-cell ${f.text ? "is-text" : ""}`}
                  style={{
                    opacity: clamp01(pop * 1.4),
                    transform: `scale(${(0.4 + 0.6 * pop).toFixed(3)}) scaleY(${f.sy.toFixed(3)})`,
                    ...(f.text ? {} : { background: it.c1 || undefined }),
                  }}
                >
                  {f.text ? (
                    <i className="pmb-name">{it.name}</i>
                  ) : (
                    <i className="pmb-swatch" style={{ background: it.c2 || undefined }} />
                  )}
                </span>
              );
            })}
          </div>
        </div>

        <div className="pmb-x" style={{ opacity: P(T(2) - 0.2, 0.3) }}>
          ×
        </div>

        {/* ── 右块:动法 ── */}
        <div className="pmb-block" style={{ opacity: P(T(2) - 0.1, 0.35) }}>
          <div className="pmb-num">
            <b>{Math.round(nM * countM)}</b>
            <span>
              <em>{motionZh}</em>
              <i>{motionEn}</i>
            </span>
          </div>
          <div className="pmb-grid pmb-grid--motions">
            {Array.from({ length: nM }, (_, i) => {
              const pop = e >= T(2) + i * 0.06 ? easeBack(clamp01((e - T(2) - i * 0.06) / 0.35)) : 0;
              const f = flip(0.2 + i * 0.03);
              return (
                <span
                  key={i}
                  className={`pmb-cell pmb-cell--motion ${f.text ? "is-text" : ""}`}
                  style={{
                    opacity: clamp01(pop * 1.4),
                    transform: `scale(${(0.4 + 0.6 * pop).toFixed(3)}) scaleY(${f.sy.toFixed(3)})`,
                  }}
                >
                  {f.text ? (
                    <i className="pmb-name">{motions[i] ?? ""}</i>
                  ) : (
                    <i className="pmb-dot" style={motionStyle(i, Math.max(0, e - T(2)))} />
                  )}
                </span>
              );
            })}
          </div>
        </div>

        {(stampEn || stampZh) && (
          <span
            className="pmb-stamp"
            style={{ opacity: stamp * clamp01(textP * 2), transform: `rotate(-6deg) scale(${(1.35 - 0.35 * stamp).toFixed(3)})` }}
          >
            {stampEn && <b>{stampEn}</b>}
            {stampZh && <i>{stampZh}</i>}
          </span>
        )}
        <span
          className="pmb-ask"
          style={{
            opacity: clamp01(ask),
            transform: `translate(-50%, -50%) scale(${(0.4 + 0.6 * ask).toFixed(3)}) rotate(${(Math.sin(e * 5) * 6 * clamp01(ask)).toFixed(2)}deg)`,
          }}
        >
          ?
        </span>
      </div>
    </div>
  );
}

/* ============ 新动效(醒目=垫底板/无底板):PresetMotionBoardPlate ============
   逐拍照搬参考作品「外观 × 动法信息板」:
   板子从左往右揭开 + 上浮 → logo 回弹转正、图层小图标一层层展开再合拢、品牌名左滑入 + 强调色扫光、下划线画出再收回、分隔线拉开 →
   左块拍点:板子往下展开,数字从 0 数到 N(到数后弹一下),中文/英文名目跟上,N 个小格依次回弹上浮,两个色块晚一拍弹落 →
   右块拍点:同样处理,每格一个一直在动的小示意;左块小格变暗让位 →
   「只剩文字」拍点:色块缩没、示意收起、名字挪到格子中间、整体变灰;章从 2.2 倍砸下,板子跟着震一下 →
   问号拍点:强调色问号从板子右上角弹簧弹出、摇摆,飞出三个小点。有终点时最后 0.5 秒整块往左滑、淡出。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性 */
const PB_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';
const PB_LATIN = '"Helvetica Neue", Arial, "PingFang SC", sans-serif';
const PB_W = 700; // 参考作品板宽;横版左锚右缘不过人脸线,会被 fit 收到 580
const PB_FACE_W = 1920 - 120 - 1220; // 横版左右锚点卡宽上限 580
const PB_MARGIN = 48;
const PB_EXIT = 0.5;
const PB_QO = 150; // 横版:问号从板子上沿往上冒出的高度
const PB_INK = "#F4F1EA";
const PB_CELL_INK = "#EDEAE2";
const PB_RED = "#FF4A3D";
const PB_PW = 188; // 左块小格宽(两列)
const PB_MW = 118; // 右块小格宽(两列)
const PB_G = 8;

const pbCl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const pbLerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 进度:先比端点 —— 没有 __end 时退场时刻是 Infinity,不会算出 NaN */
const pbP = (t: number, a: number, d: number) => (t <= a ? 0 : t >= a + d ? 1 : (t - a) / d);
const pbEo = (k: number) => 1 - Math.pow(1 - k, 3);
const pbEio = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const pbBack = (k: number, s = 1.7) => {
  const q = k - 1;
  return q * q * ((s + 1) * q + s) + 1;
};
const pbSpring = (k: number, f = 4, z = 5) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-z * k) * Math.cos(f * Math.PI * k));
const pbHash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const f2 = (x: number) => +x.toFixed(2);
const f3 = (x: number) => +x.toFixed(3);
type PbRgb = [number, number, number];
const pbHex = (h: string): PbRgb => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const pbMix = (a: PbRgb, b: PbRgb, k: number) => `rgb(${a.map((v, i) => Math.round(pbLerp(v, b[i], k))).join(",")})`;
const pbRgba = (c: PbRgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const PB_CELL_RGB = pbHex(PB_CELL_INK);
const PB_GREY_RGB = pbHex("#B9B4A9");

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限 ── */
const pbEm = (c: string) =>
  (c.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4;
const pbLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + pbEm(c) * fs + ls, 0);
const pbTextW = (s: string, fs: number, ls: number) => pbLineW(Array.from(s), fs, ls);
const PB_PUNCT_HEAD = /[，。、！？：；·,.!?:;）)」』》]/;
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置 */
function pbSplit2(cs: string[]): [string, string] | null {
  const w = cs.map(pbEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    const cost = Math.max(acc, total - acc) * (a === " " || b === " " || /[，。、！？：；·,.!?:;+\-|]/.test(a) ? 0.9 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (/[A-Za-z0-9]/.test(a) && /[A-Za-z0-9]/.test(b)) continue;
    if (PB_PUNCT_HEAD.test(b)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [cs.slice(0, pick.at).join("").trim(), cs.slice(pick.at).join("").trim()] : null;
}
/** 字号与断行:单行 oneMax→oneMin → 两行 twoMax→min;还放不下就用 min 字号两行(格子里裁掉溢出) */
function pbFit(text: string, maxW: number, oneMax: number, oneMin: number, twoMax: number, min: number, ls = 0, allowTwo = true) {
  const t = String(text ?? "").trim();
  const cs = Array.from(t);
  if (!cs.length) return { fs: oneMax, lines: [] as string[] };
  for (let fs = oneMax; fs >= oneMin; fs -= 0.5) if (pbLineW(cs, fs, ls) <= maxW) return { fs, lines: [t] };
  const two = allowTwo && cs.length >= 2 ? pbSplit2(cs) : null;
  if (two) {
    for (let fs = twoMax; fs >= min; fs -= 0.5) if (Math.max(pbTextW(two[0], fs, ls), pbTextW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
    return { fs: min, lines: two };
  }
  for (let fs = oneMin; fs >= min; fs -= 0.5) if (pbLineW(cs, fs, ls) <= maxW) return { fs, lines: [t] };
  return { fs: min, lines: [t] };
}

/** 右块小格里的通用小示意(84×40),lt = 小格出现后的秒数(到「只剩文字」那拍冻结);8 种按格序轮换 */
function pbDemo(kind: number, lt: number, Y: string) {
  const W = PB_CELL_INK;
  switch (kind % 8) {
    case 0: {
      // 按拍子跳的方块
      const beat = (lt * 2) % 1;
      const idx = Math.floor(lt * 2) % 4;
      return [0, 1, 2, 3].map((k) => {
        const s = k === idx ? pbLerp(1.35, 1, pbEo(beat)) : 1;
        const x = 12 + k * 16 + 7;
        return <rect key={k} x={12 + k * 16} y={13} width={14} height={14} fill={k === 1 ? Y : W} transform={`translate(${x} 20) scale(${f3(s)}) translate(${-x} -20)`} />;
      });
    }
    case 1: {
      // 柔和滑动
      const ph = (lt / 1.6) % 2;
      const k2 = ph < 1 ? pbEio(ph) : 1 - pbEio(ph - 1);
      return [
        <line key="l" x1={8} y1={28} x2={76} y2={28} stroke="rgba(255,255,255,0.18)" strokeWidth={2} strokeLinecap="round" />,
        <rect key="b" x={f2(pbLerp(8, 54, k2))} y={12} width={22} height={10} rx={5} fill={Y} />,
      ];
    }
    case 2: {
      // 拆开再合上
      const ph = (lt / 1.4) % 1;
      const sp = ph < 0.5 ? pbEo(ph * 2) : 1 - pbEio((ph - 0.5) * 2);
      const base = [[26, 5], [43, 5], [26, 21], [43, 21]];
      const dir = [[-1, -0.6], [1, -0.4], [-0.7, 0.6], [1, 0.7]];
      return base.map((b, k) => (
        <rect
          key={k}
          x={f2(b[0] + dir[k][0] * 12 * sp)}
          y={f2(b[1] + dir[k][1] * 6 * sp)}
          width={15}
          height={15}
          fill={k === 2 ? Y : W}
          transform={`rotate(${f2((k % 2 ? 1 : -1) * 18 * sp)} ${b[0] + 7} ${b[1] + 7})`}
        />
      ));
    }
    case 3: {
      // 猛地放大(原作是「Aa」字样,通用化换成实心方块,动法照搬)
      const ph = (lt / 1.2) % 1;
      const s = ph < 0.25 ? pbLerp(0.6, 1.25, pbBack(ph / 0.25, 2.2)) : pbLerp(1.25, 0.6, pbEio(pbCl((ph - 0.55) / 0.45)));
      return <rect x={31} y={11} width={22} height={22} rx={5} fill={Y} transform={`translate(42 22) scale(${f3(s)}) translate(-42 -22)`} />;
    }
    case 4:
      // 柱子起伏
      return [0, 1, 2, 3, 4, 5].map((k) => {
        const h = 8 + 14 * (0.5 + 0.5 * Math.sin(lt * 2.4 + k * 0.9));
        return <rect key={k} x={12 + k * 10.5} y={f2(34 - h)} width={7} height={f2(h)} rx={1.5} fill={k === 3 ? Y : W} transform={`translate(${f2(Math.sin(lt * 1.1 + k) * 1.5)} 0)`} />;
      });
    case 5:
      // 波纹扩散
      return [
        ...[0, 1, 2].map((k) => {
          const ph = (lt / 1.8 + k / 3) % 1;
          return <circle key={k} cx={42} cy={20} r={f2(4 + ph * 16)} fill="none" stroke={Y} strokeWidth={1.6} opacity={f3((1 - ph) * 0.9)} />;
        }),
        <circle key="c" cx={42} cy={20} r={3.5} fill={W} />,
      ];
    case 6: {
      // 手绘感波浪
      let d = "";
      for (let x = 6; x <= 78; x += 3) {
        const y = 20 + Math.sin(x * 0.16 - lt * 4) * 8 * (0.75 + 0.25 * Math.sin(x * 0.5 + lt)) + (pbHash(x) - 0.5) * 1.2;
        d += `${x === 6 ? "M" : "L"}${x} ${y.toFixed(2)} `;
      }
      return <path d={d} fill="none" stroke={Y} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />;
    }
    default: {
      // 硬切 + 投影
      const ph = (lt / 1.5) % 1;
      const x = ph < 0.4 ? pbLerp(14, 48, pbEio(ph / 0.4)) : ph < 0.6 ? 48 : pbLerp(48, 14, pbEio((ph - 0.6) / 0.4));
      const sh = 4 + 6 * Math.sin(ph * Math.PI);
      return [
        <rect key="s" x={f2(x + sh)} y={10} width={22} height={22} fill="rgba(0,0,0,0.55)" />,
        <rect key="f" x={f2(x)} y={7} width={22} height={22} fill={W} />,
        <rect key="c" x={f2(pbLerp(4, 80, (lt / 0.75) % 1))} y={4} width={3} height={32} fill={Y} opacity={0.85} />,
      ];
    }
  }
}

function PresetMotionBoardPlate({ params, playToken }: EffectProps<PresetMotionBoardParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色板身(渐变底/投影/描边)、扫光层、章的深色底;小格、色块、示意、数字、章框照留,压暗的小字调亮,整层加 BARE_SHADOW
  const { position, logoImg, icon, brand, kicker, presetCount, presetZh, presetEn, motionCount, motionZh, motionEn, stampEn, stampZh, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:times 卡点不动,每个动作本身按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const t = Math.max(0, Math.min(DUR, t0));
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => pbP(t, a + o / spd, d / spd);
  // 卡点 a 之后按 1 倍速流逝的秒数,给弹簧 / 抖动 / 循环用
  const D = (a: number, o = 0) => (t - a) * spd - o;
  const Y = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#f0a24f";
  const YR = pbHex(Y);

  const cells = String(params.times ?? "").split("|");
  const T = (i: number) => {
    const s = (cells[i] ?? "").trim();
    const v = Number(s);
    return s !== "" && Number.isFinite(v) ? v : DEFAULT_TIMES[i];
  };
  const B0 = T(0); // 品牌条那一拍(原作 0 秒)
  const T_L = T(1);
  const T_R = T(2);
  const T_TXT = T(3);
  const T_Q = T(4);

  // ── 内容:条数、字数都来自参数 ──
  const presetList = splitLines(params.presets).map((l) => {
    const [name = "", c1 = "", c2 = ""] = l.split("|").map((x) => x.trim());
    return { name, c1, c2 };
  });
  const motionList = splitLines(params.motions);
  const cntL = Math.max(0, Math.round(Number(presetCount) || presetList.length));
  const cntR = Math.max(0, Math.round(Number(motionCount) || motionList.length));
  // 小格数:列表比数量长时按数量截;列表比数量短时只画列表里有的(不画空格子)
  const nL = Math.min(20, presetList.length ? Math.min(cntL || presetList.length, presetList.length) : cntL);
  const nR = Math.min(12, motionList.length ? Math.min(cntR || motionList.length, motionList.length) : cntR);
  const brandT = String(brand ?? "").trim();
  const kickT = String(kicker ?? "").trim();
  const hasLayers = String(icon ?? "").trim().toLowerCase() === "layers";
  const hasIcon = hasLayers || (!!icon && hasVecIcon(icon));

  // ── 版面(卡内坐标,参考作品 700 宽)──
  const W = PB_W;
  const nameX = hasIcon ? 122 : 76; // 品牌条内坐标(品牌条左缘在板内 x26)
  const qInside = vertical; // 竖版:问号收进板子右上角,免得顶出画面上沿
  const BF = pbFit(brandT, W - 52 - nameX - (qInside ? 96 : 0), 34, 26, 26, 22, -0.5);
  const bLH = Math.round(BF.fs * 1.18);
  const nameH = BF.lines.length > 1 ? BF.lines.length * bLH : 40;
  const hy = nameH - 40; // 品牌名折两行时,下面整体下移
  const ulW = Math.min(W - 52 - nameX, BF.lines.length ? pbTextW(BF.lines[BF.lines.length - 1], BF.fs, -0.5) : 0);
  const KF = pbFit(kickT, W - 52 - nameX - 2, 13, 11, 11, 11, 3, false);
  const BT = 118 + hy; // 两块的上沿
  const GT = BT + 88; // 小格区上沿
  const LX = 26;
  const RX = 430;
  const LW = PB_PW * 2 + PB_G;
  const RW = PB_MW * 2 + PB_G;
  const rL = Math.max(1, Math.ceil(nL / 2));
  const PH = rL <= 7 ? 42 : Math.max(28, (342 - (rL - 1) * PB_G) / rL);
  const leftH = nL ? rL * PH + (rL - 1) * PB_G : 0;
  const rR = Math.max(1, Math.ceil(nR / 2));
  const MH = nR ? pbCl((leftH - (rR - 1) * PB_G) / rR, 56, 90) : 0;
  const rightH = nR ? rR * MH + (rR - 1) * PB_G : 0;
  const gridH = Math.max(42, leftH, rightH);
  const H = GT + gridH + 28;

  const head = (n: number, zh: string, en: string, bw: number) => {
    const nw = 12 + 40 * String(n).length;
    const zf = pbFit(zh, bw - nw, 24, 18, 18, 16);
    const ef = pbFit(en, bw - nw - 1, 12, 10, 10, 10, 4, false);
    return { nw, zf, ef };
  };
  const HLd = head(cntL, String(presetZh ?? ""), String(presetEn ?? ""), LW);
  const HRd = head(cntR, String(motionZh ?? ""), String(motionEn ?? ""), RW);

  // 章:先换行再缩字号
  const enStamp = String(stampEn ?? "").trim();
  const zhStamp = String(stampZh ?? "").trim();
  const SE = pbFit(enStamp, W - 160, 46, 34, 34, 28, 6);
  const SZ = pbFit(zhStamp, W - 160, 22, 18, 18, 16, 10);
  const seLH = Math.round(SE.fs * 1.087);
  const szLH = Math.round(SZ.fs * 1.3);
  const stampW = Math.min(
    W - 60,
    Math.max(340, ...SE.lines.map((l) => pbTextW(l, SE.fs, 6) + 70), ...SZ.lines.map((l) => pbTextW(l, SZ.fs, 10) + 80)),
  );
  const stampH = 44 + SE.lines.length * seLH + (SZ.lines.length ? (SE.lines.length ? 4 : 0) + SZ.lines.length * szLH : 0);
  const stampY = GT + gridH * 0.36;

  // ── 版面尺寸:躲脸约束只按默认大小、默认位置(scale=1、offset=0)算;不出画按真实 scale / offset 算 ──
  const s = Math.max(0.2, (Number(extra.scale) || 1) * (Number(extra.__scale) || 1));
  const ox = params.offsetX ?? 0;
  const oy = params.offsetY ?? 0;
  const SW = vertical ? 1080 : 1920;
  const SH = vertical ? 1920 : 1080;
  const side = position === "right" ? "right" : "left";
  const vHalf = vertical && (extra.vTier ?? "full") === "half"; // 竖版半让档:卡从 y96 往下挂,只能用到 y700
  // 左锚从左边缘缩放、右锚从右边缘缩放:另一侧边缘 = 锚边 ± W·s 不出画
  const frameW = side === "left" ? (SW - 120 - ox - PB_MARGIN) / s : (SW - 120 + ox - PB_MARGIN) / s;
  const faceW = vertical ? Infinity : PB_FACE_W;
  const qo = qInside ? 0 : PB_QO;
  const fitH = vHalf
    ? Math.min((700 - 96) / H, (SH - 2 * PB_MARGIN) / s / H)
    : (SH / 2 - PB_MARGIN - Math.abs(oy)) / s / (H / 2 + qo); // top:50% 居中挂:上沿(含问号)和下沿都不出画
  const fit = Math.min(1, faceW / W, frameW / W, fitH);
  // 竖版半让档:从上沿往下放大;放大后快出下边时整块上移(scale=1 时恒为 96)
  const vTop = Math.round(Math.min(96, SH - PB_MARGIN - oy - H * fit * s));
  const anchorFix: CSSProperties =
    side === "right"
      ? { transformOrigin: vHalf ? "100% 0" : "100% 50%", ...(vHalf ? { top: vTop } : null) } // 右锚从右边缘缩放:拉大只往左长
      : vHalf
        ? { transformOrigin: "0 0", top: vTop }
        : {};

  // ── 整体:板子从左揭开 + 上浮;左块拍点往下展开;砸章时震一下;退场往左滑、淡出(照搬)──
  const outK = Number.isFinite(DUR) ? pbEio(pbP(t, DUR - PB_EXIT / spd, PB_EXIT / spd)) : 0;
  const hit = T_TXT + 0.32 / spd;
  const shake = t > hit && t < hit + 0.5 / spd ? Math.sin((D(hit) / 0.5) * Math.PI * 6) * 7 * (1 - D(hit) / 0.5) : 0;
  const inK = pbEo(P(0, 0, 0.55));
  const clipR = (1 - inK) * 100;
  const openK = pbEio(P(T_L, -0.15, 0.55));
  const bottomCut = pbLerp(H - 106 - hy, 0, openK);
  const sheenX = (((t * spd * 0.18) % 1.6) - 0.8) * 700;

  // 品牌条
  const lk = pbBack(P(B0, +0.08, 0.45), 2);
  const lyK = P(B0, +0.18, 0.5);
  const spread = Math.sin(Math.PI * pbCl(D(B0, 0.35) / 0.7)) * 4.5;
  const nk = pbEo(P(B0, +0.22, 0.5));
  const sweepPos = pbLerp(100, 0, pbEio(P(B0, +0.45, 0.9)));
  const ulIn = pbEo(P(B0, +0.5, 0.45));
  const ulOut = pbEio(P(B0, +1.05, 0.4));
  const sk = pbEo(P(B0, +0.42, 0.5));
  const ruleK = pbEo(P(B0, +0.35, 0.8));

  const txtK = pbEio(P(T_TXT, 0, 0.35)); // 0..1 翻成「只剩文字」
  const dimL = pbLerp(1, 0.55, pbEo(P(T_R, 0, 0.4)) * (1 - pbEo(P(T_TXT, 0, 0.3))));
  const enOp = bare ? 0.88 : 0.5;
  const cellBg = (bare ? 0.1 : 0.055) - (bare ? 0.05 : 0.035) * txtK;
  const cellLine = bare ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.08)";
  const nameCol = txtK > 0 && !bare ? pbMix(PB_CELL_RGB, PB_GREY_RGB, txtK) : PB_CELL_INK; // 无底板:变灰后在亮画面上读不清,保持亮字只靠变淡
  const txtDim = bare ? 0.85 : 0.6;

  // 章
  const sk2 = P(T_TXT, +0.12, 0.2);
  const sIn = sk2 < 1 ? pbLerp(2.2, 1, pbEo(sk2)) : 1;
  const settle = t > hit ? 1 + Math.sin(pbCl(D(hit) / 0.35) * Math.PI) * 0.04 : 1;
  const stampX = W / 2 - 20 * pbEo(P(T_Q, 0, 0.4));

  // 问号
  const qk = P(T_Q, 0, 0.6);
  const qs = (t < T_Q ? 0 : pbSpring(qk, 2.2, 4.5)) * (qInside ? 0.72 : 1);
  const bob = t > T_Q ? Math.sin(D(T_Q) * 3.2) * 5 : 0;
  const tilt = t > T_Q ? Math.sin(D(T_Q) * 2.3) * 6 : 0;

  const headEl = (d: ReturnType<typeof head>, n: number, zh: string, en: string, ht: number) => {
    const k = pbEo(P(ht, 0, 0.45));
    const cnt = Math.round(n * pbEo(P(ht, 0, 0.6)));
    const pop = D(ht) > 0.55 && D(ht) < 0.95 ? Math.sin((Math.PI * D(ht, 0.55)) / 0.4) * 0.08 : 0;
    const two = d.zf.lines.length > 1;
    const zLH = Math.round(d.zf.fs * 1.2);
    return (
      <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: 76, opacity: f3(k), transform: `translateY(${f2(pbLerp(14, 0, k))}px)` }}>
        <div
          style={{
            position: "absolute", left: 0, top: -6, fontSize: 72, fontWeight: 800, lineHeight: "76px", color: Y,
            fontVariantNumeric: "tabular-nums", letterSpacing: -2, transform: `scale(${f3(1 + pop)})`, transformOrigin: "0 70%", whiteSpace: "nowrap",
          }}
        >
          {cnt}
        </div>
        {zh && (
          <div style={{ position: "absolute", left: d.nw, top: two ? 2 : 12, fontSize: d.zf.fs, lineHeight: `${two ? zLH : 30}px`, fontWeight: 700, whiteSpace: "nowrap", color: PB_INK, opacity: f3(pbEo(P(ht, +0.12, 0.4))) }}>
            {d.zf.lines.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        )}
        {en && (
          <div
            style={{
              position: "absolute", left: d.nw + 1, top: two ? 4 + 2 * zLH : 44, fontSize: d.ef.fs, letterSpacing: 4, fontWeight: 600, whiteSpace: "nowrap",
              color: PB_INK, opacity: f3(enOp * pbEo(P(ht, +0.2, 0.4))), maxWidth: Math.max(0, (d === HLd ? LW : RW) - d.nw - 1), overflow: "hidden",
            }}
          >
            {en}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position}`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1, ...anchorFix }}
    >
      <div data-fx-role="group" style={{ position: "relative", width: f2(W * fit), height: f2(H * fit), visibility: t < DUR ? "visible" : "hidden" }}>
        <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: `scale(${fit.toFixed(4)})`, transformOrigin: "0 0", fontFamily: PB_FONT, color: PB_INK }}>
          {/* wrap:整块的上浮 / 震动 / 退场 */}
          <div
            style={{
              position: "absolute", inset: 0, transformOrigin: "0 100%", opacity: f3(1 - outK),
              transform: `translate(${f2(pbLerp(0, -60, outK) + shake)}px, ${f2(pbLerp(30, 0, inK))}px) scale(${f3(pbLerp(0.97, 1, inK))})`,
            }}
          >
            <div
              style={{
                position: "absolute", inset: 0, borderRadius: 22, overflow: "hidden",
                clipPath: `inset(0 ${clipR.toFixed(2)}% ${bottomCut.toFixed(1)}px 0 round 22px)`,
                ...(bare
                  ? {}
                  : {
                      background: "linear-gradient(160deg, rgba(24,23,28,0.90), rgba(12,12,16,0.92))",
                      boxShadow: "0 30px 60px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.09)",
                    }),
              }}
            >
              {!bare && (
                <div
                  style={{
                    position: "absolute", inset: 0, pointerEvents: "none",
                    background: `linear-gradient(105deg, transparent 40%, ${pbRgba(YR, 0.1)} 50%, transparent 60%)`,
                    backgroundSize: "300% 100%", backgroundPosition: `${f2(((t * spd * 90) % 1400) - 700)}px 0`, transform: `translateX(${f2(sheenX)}px)`,
                  }}
                />
              )}
              <div style={{ position: "absolute", inset: 0, filter: bare ? BARE_SHADOW : undefined }}>
                {/* ── 品牌条 ── */}
                <div style={{ position: "absolute", left: 26, top: 22, right: 26, height: 62 + hy }}>
                  <div
                    data-fx-role="icon"
                    style={{
                      position: "absolute", left: 0, top: 0, width: 62, height: 62, borderRadius: 14, overflow: "hidden",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      border: logoImg ? `1.5px solid rgba(255,255,255,${bare ? 0.35 : 0.2})` : "1.5px dashed rgba(255,255,255,0.35)",
                      background: bare ? undefined : logoImg ? "rgba(255,255,255,0.06)" : "repeating-linear-gradient(135deg, rgba(255,255,255,0.06) 0 6px, transparent 6px 12px)",
                      opacity: f3(P(B0, +0.08, 0.2)), transform: `scale(${f3(pbLerp(0.4, 1, lk))}) rotate(${f2(pbLerp(-14, 0, lk))}deg)`,
                    }}
                  >
                    {logoImg ? (
                      <img src={logoImg} alt="" onError={imgRetry(logoImg)} style={{ width: 46, height: 46, objectFit: "contain", display: "block" }} />
                    ) : (
                      <b style={{ fontSize: 30, fontWeight: 900, color: PB_INK }}>{Array.from(brandT)[0] ?? ""}</b>
                    )}
                  </div>
                  {hasLayers ? (
                    <svg viewBox="0 0 34 34" width={34} height={34} style={{ position: "absolute", left: 76, top: 15, overflow: "visible" }}>
                      {[2, 1, 0].map((i) => (
                        <path
                          key={i}
                          d="M17 6 L31 13 L17 20 L3 13 Z"
                          fill={i === 2 ? Y : "none"}
                          stroke={i === 2 ? Y : "rgba(244,241,234,0.75)"}
                          strokeWidth={1.6}
                          strokeLinejoin="round"
                          opacity={f3(pbEo(P(B0, 0.18 + i * 0.07, 0.25)))}
                          style={{ transform: `translateY(${f2((i - 1) * (pbLerp(6, 4, pbEo(lyK)) + spread) + 4)}px)` }}
                        />
                      ))}
                    </svg>
                  ) : hasIcon ? (
                    <span
                      style={{
                        position: "absolute", left: 76, top: 14, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", color: Y,
                        opacity: f3(pbEo(P(B0, +0.18, 0.25))), transform: `scale(${f3(pbLerp(0.6, 1, pbBack(P(B0, +0.18, 0.5), 2)))})`,
                      }}
                    >
                      <VecIcon name={icon} size={30} />
                    </span>
                  ) : null}
                  {brandT && (
                    <div
                      style={{
                        position: "absolute", left: nameX, top: 2, fontSize: BF.fs, fontWeight: 800, letterSpacing: -0.5,
                        lineHeight: `${BF.lines.length > 1 ? bLH : 40}px`, whiteSpace: "nowrap", color: "transparent",
                        background: `linear-gradient(100deg, ${PB_INK} 0%, ${PB_INK} 42%, ${Y} 50%, ${PB_INK} 58%, ${PB_INK} 100%)`,
                        backgroundSize: "300% 100%", backgroundPosition: `${f2(sweepPos)}% 0`, WebkitBackgroundClip: "text", backgroundClip: "text",
                        opacity: f3(nk), transform: `translateX(${f2(pbLerp(-18, 0, nk))}px)`,
                      }}
                    >
                      {BF.lines.map((l, i) => (
                        <div key={i}>{l}</div>
                      ))}
                    </div>
                  )}
                  {brandT && (
                    <div
                      style={{
                        position: "absolute", top: 41 + hy, height: 2, borderRadius: 1, background: Y,
                        left: f2(nameX + ulOut * ulW), width: f2(ulIn * ulW * (1 - ulOut)),
                      }}
                    />
                  )}
                  {kickT && (
                    <div
                      style={{
                        position: "absolute", left: nameX + 2, top: 43 + hy, fontSize: KF.fs, letterSpacing: 3, whiteSpace: "nowrap",
                        maxWidth: W - 52 - nameX - 2, overflow: "hidden", textOverflow: "ellipsis",
                        color: `rgba(244,241,234,${bare ? 0.9 : 0.62})`, opacity: f3(sk), transform: `translateY(${f2(pbLerp(8, 0, sk))}px)`,
                      }}
                    >
                      {kickT}
                    </div>
                  )}
                </div>
                <div
                  style={{
                    position: "absolute", left: 26, right: 26, top: 102 + hy, height: 1, background: `rgba(255,255,255,${bare ? 0.35 : 0.12})`,
                    transformOrigin: "0 50%", transform: `scaleX(${f3(ruleK)})`,
                  }}
                />

                {/* ── 左块:数量 + 带色块的小格 ── */}
                <div style={{ position: "absolute", left: LX, top: BT, width: LW }}>
                  {headEl(HLd, cntL, String(presetZh ?? "").trim(), String(presetEn ?? "").trim(), T_L)}
                  <div style={{ position: "absolute", left: 0, top: 88, width: LW, height: leftH, opacity: f3(dimL) }}>
                    {Array.from({ length: nL }, (_, i) => {
                      const it = presetList[i] ?? { name: "", c1: "", c2: "" };
                      const c0 = T_L + (0.35 + i * 0.055) / spd;
                      const k = pbBack(P(c0, 0, 0.42), 1.4);
                      const a = pbEo(P(c0, 0, 0.25));
                      const s1 = pbCl(pbBack(P(c0, +0.18, 0.35), 2.4), 0, 1.3) * (1 - txtK);
                      const s2 = pbCl(pbBack(P(c0, +0.25, 0.35), 2.4), 0, 1.3) * (1 - txtK);
                      const nf = pbFit(it.name, PB_PW - 12 - 52, 14, 12, 12, 11, 0, PH >= 36);
                      const nlh = nf.lines.length > 1 ? Math.round(nf.fs * 1.18) : PH;
                      const sx = PB_PW - 12 - 16;
                      return (
                        <div
                          key={i}
                          style={{
                            position: "absolute", left: (i % 2) * (PB_PW + PB_G), top: f2(Math.floor(i / 2) * (PH + PB_G)), width: PB_PW, height: f2(PH),
                            borderRadius: 9, overflow: "hidden", background: `rgba(255,255,255,${f3(cellBg)})`, boxShadow: `inset 0 0 0 1px ${cellLine}`,
                            opacity: f3(a * pbLerp(1, txtDim, txtK)), transform: `translateY(${f2(pbLerp(16, 0, k))}px) scale(${f3(pbLerp(0.92, 1, k))})`,
                          }}
                        >
                          <div
                            style={{
                              position: "absolute", left: 12, top: nf.lines.length > 1 ? f2((PH - nlh * 2) / 2) : 0, fontSize: nf.fs, lineHeight: `${f2(nlh)}px`,
                              fontWeight: 500, whiteSpace: "nowrap", color: nameCol,
                            }}
                          >
                            {nf.lines.map((l, j) => (
                              <div key={j}>{l}</div>
                            ))}
                          </div>
                          {[
                            { x: sx - 20, sc: s1, c: it.c1 || PB_INK },
                            { x: sx, sc: s2, c: it.c2 || Y },
                          ].map((w, j) => (
                            <div
                              key={j}
                              style={{
                                position: "absolute", left: w.x, top: f2((PH - 16) / 2), width: 16, height: 16, borderRadius: 4, background: w.c,
                                boxShadow: "0 0 0 1px rgba(255,255,255,0.18)", transform: `scale(${f3(w.sc)})`,
                              }}
                            />
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ── 右块:数量 + 带小示意的小格 ── */}
                <div style={{ position: "absolute", left: RX, top: BT, width: RW }}>
                  {headEl(HRd, cntR, String(motionZh ?? "").trim(), String(motionEn ?? "").trim(), T_R)}
                  <div style={{ position: "absolute", left: 0, top: 88, width: RW, height: rightH }}>
                    {Array.from({ length: nR }, (_, i) => {
                      const c0 = T_R + (0.35 + i * 0.07) / spd;
                      const k = pbBack(P(c0, 0, 0.42), 1.4);
                      const a = pbEo(P(c0, 0, 0.25));
                      const lt = Math.max(0, D(c0));
                      const ltF = t < T_TXT ? lt : Math.max(0, (T_TXT - c0) * spd); // 到「只剩文字」那拍示意冻结
                      const dk = pbEo(P(c0, +0.12, 0.35));
                      const ds = Math.min(1, (MH - 32) / 40);
                      const cy = Math.max(4 + 20 * ds, Math.min(MH * 0.12 + 20, MH - 28 - 20 * ds));
                      const mf = pbFit(motionList[i] ?? "", PB_MW - 10, 13, 11, 12, 11);
                      const mlh = Math.round(mf.fs * 1.38);
                      const nh = mf.lines.length * mlh;
                      return (
                        <div
                          key={i}
                          style={{
                            position: "absolute", left: (i % 2) * (PB_MW + PB_G), top: f2(Math.floor(i / 2) * (MH + PB_G)), width: PB_MW, height: f2(MH),
                            borderRadius: 9, overflow: "hidden", background: `rgba(255,255,255,${f3(cellBg)})`, boxShadow: `inset 0 0 0 1px ${cellLine}`,
                            opacity: f3(a * pbLerp(1, txtDim, txtK)), transform: `translateY(${f2(pbLerp(16, 0, k))}px) scale(${f3(pbLerp(0.92, 1, k))})`,
                          }}
                        >
                          <svg
                            viewBox="0 0 84 40"
                            width={84}
                            height={40}
                            style={{
                              position: "absolute", left: "50%", marginLeft: -42, top: f2(cy - 20), overflow: "visible",
                              opacity: f3(dk * (1 - txtK)), transform: `scale(${f3(pbLerp(0.6, 1, dk) * pbLerp(1, 0.4, txtK) * ds)})`,
                            }}
                          >
                            {pbDemo(i, ltF, Y)}
                          </svg>
                          <div
                            style={{
                              position: "absolute", left: 0, right: 0, top: f2(pbLerp(MH - 26 - (mf.lines.length - 1) * mlh, MH / 2 - nh / 2, txtK)),
                              fontSize: mf.fs, lineHeight: `${mlh}px`, fontWeight: 600, textAlign: "center", whiteSpace: "nowrap", color: nameCol,
                            }}
                          >
                            {mf.lines.map((l, j) => (
                              <div key={j}>{l}</div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ── 章:从 2.2 倍砸下 ── */}
                {(SE.lines.length > 0 || SZ.lines.length > 0) && (
                  <div
                    style={{
                      position: "absolute", left: f2(stampX), top: f2(stampY), width: 0, height: 0,
                      opacity: f3(pbEo(P(T_TXT, +0.12, 0.1))), transform: `rotate(${f2(pbLerp(-16, -7, pbEo(sk2)))}deg) scale(${f3(sIn * settle)})`,
                    }}
                  >
                    <div
                      style={{
                        position: "absolute", left: f2(-stampW / 2), top: f2(-stampH / 2), width: f2(stampW), height: f2(stampH), boxSizing: "border-box",
                        border: `5px solid ${PB_RED}`, borderRadius: 12, background: bare ? undefined : "rgba(20,16,18,0.94)",
                        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: PB_RED,
                      }}
                    >
                      <div style={{ position: "absolute", inset: 6, border: "1.5px solid rgba(255,74,61,0.7)", borderRadius: 7 }} />
                      {SE.lines.map((l, j) => (
                        <div key={j} style={{ fontSize: SE.fs, fontWeight: 900, letterSpacing: 6, lineHeight: `${seLH}px`, fontFamily: PB_LATIN, whiteSpace: "nowrap" }}>
                          {l}
                        </div>
                      ))}
                      {SZ.lines.map((l, j) => (
                        <div
                          key={j}
                          style={{ fontSize: SZ.fs, fontWeight: 800, letterSpacing: 10, paddingLeft: 10, lineHeight: `${szLH}px`, whiteSpace: "nowrap", marginTop: j === 0 && SE.lines.length ? 4 : 0 }}
                        >
                          {l}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ── 问号:弹簧弹出 + 摇摆,飞出三个小点 ── */}
            <div
              style={{
                position: "absolute", left: qInside ? W - 70 : W - 60, top: qInside ? 40 : -70, width: 0, height: 0,
                opacity: f3(pbEo(P(T_Q, 0, 0.12))), filter: bare ? BARE_SHADOW : undefined,
                transform: `translate(0px, ${f2(pbLerp(40, 0, pbEo(qk)) + bob)}px) rotate(${f2(pbLerp(-30, 12, pbEo(qk)) + tilt)}deg) scale(${f3(qs)})`,
              }}
            >
              <div
                style={{
                  position: "absolute", left: -60, top: -100, width: 120, height: 200, textAlign: "center", fontSize: 190, lineHeight: "200px",
                  fontWeight: 900, color: Y, fontFamily: PB_LATIN, textShadow: `0 10px 0 rgba(0,0,0,0.25), 0 0 40px ${pbRgba(YR, 0.35)}`,
                }}
              >
                ?
              </div>
              {[0, 1, 2].map((i) => {
                const dk2 = P(T_Q, 0.25 + i * 0.1, 0.5);
                const ang = -2.4 + i * 0.55;
                const r = pbLerp(40, 96 + i * 8, pbEo(dk2));
                return (
                  <div
                    key={i}
                    style={{
                      position: "absolute", width: 12, height: 12, borderRadius: "50%", background: Y,
                      left: f2(Math.cos(ang) * r - 6), top: f2(Math.sin(ang) * r - 6 + 20), opacity: dk2 > 0 ? f3(1 - dk2) : 0, transform: `scale(${f3(pbLerp(1, 0.3, dk2))})`,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** 醒目=垫底板/无底板时换成 PresetMotionBoardPlate(逐帧动画版);其余情况原卡原样 */
function PresetMotionBoard(props: EffectProps<PresetMotionBoardParams>) {
  return useEmph() === "plate" ? <PresetMotionBoardPlate {...props} /> : <PresetMotionBoardClassic {...props} />;
}

export const presetMotionBoardDef: EffectDef<PresetMotionBoardParams> = {
  id: "preset-motion-board",
  vTier: "full",

  name: "PresetMotionBoard",
  description: "外观 × 动法信息板 · logo 扫光、两块数字滚动 + 色板/动法小格弹出,最后翻成只剩文字、盖章冒问号",
  tags: ["滚动计数", "逐条落位", "翻转轮换"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    logoImg: "",
    icon: "layers",
    brand: "品牌名",
    kicker: "EN KICKER",
    presetCount: 6,
    presetZh: "左块名目",
    presetEn: "LEFT",
    presets: "预设一|#F0EBDE|#1F2BE0\n预设二|#F5F0E8|#E85D5D\n预设三|#111111|#E85D26\n预设四|#FDFAE7|#1E2BFA\n预设五|#EFE9D9|#1F8A4C\n预设六|#F5F0E6|#7ECDC0",
    motionCount: 4,
    motionZh: "右块名目",
    motionEn: "RIGHT",
    motions: "名字一\n名字二\n名字三\n名字四",
    stampEn: "STAMP",
    stampZh: "章的文字",
    times: DEFAULT_TIMES.join("|"),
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
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
      ],
    },
    { key: "logoImg", label: "品牌 logo 图(方形)", type: "text" },
    { key: "icon", label: "logo 旁小图标(矢量名)", type: "text" },
    { key: "brand", label: "品牌名", type: "text" },
    { key: "kicker", label: "品牌名下 mono 小标", type: "text" },
    { key: "presetCount", label: "左块数量", type: "range", min: 1, max: 20, step: 1, unit: "" },
    { key: "presetZh", label: "左块中文名目", type: "text" },
    { key: "presetEn", label: "左块 EN 名目", type: "text" },
    { key: "presets", label: "左块小格(一行一个:名字|底色|强调色)", type: "textarea", rows: 5 },
    { key: "motionCount", label: "右块数量", type: "range", min: 1, max: 12, step: 1, unit: "" },
    { key: "motionZh", label: "右块中文名目", type: "text" },
    { key: "motionEn", label: "右块 EN 名目", type: "text" },
    { key: "motions", label: "右块小格(一行一个名字,每格自动演一种动法)", type: "textarea", rows: 4 },
    { key: "stampEn", label: "翻成文字时的章(EN)", type: "text" },
    { key: "stampZh", label: "翻成文字时的章(中文)", type: "text" },
    { key: "times", label: "5 拍卡点(| 分隔):logo 闪 / 左块弹出 / 右块弹出 / 翻成文字 / 冒问号", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: PresetMotionBoard,
};
