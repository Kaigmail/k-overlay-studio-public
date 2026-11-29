import type { EffectDef, EffectProps } from "../types";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS } from "./accent";
import { clamp01, easeOut, secList, shake, spring } from "./libraryKinetic";

export interface ReuseSlotsParams {
  theme: "dark" | "light";
  position: "left" | "center";
  /** 那张卡上的字 */
  item: string;
  itemIcon: string;
  /** 盖在卡上的章(空 = 不盖) */
  badge: string;
  /** 视频格子标签(| 分隔) */
  slots: string;
  /** 卡点(相对本卡 start,秒):盖章 | 第 1 格 | 第 2 格 | 第 3 格 … */
  times: string;
  accent: string;
  /** 新动效:主卡标题上方的眉题(空 = 不显示) */
  kicker?: string;
  /** 每个格子的图标(| 分隔,和 slots 一一对应;填图片路径如 /logos/openai.svg)。
   *  填了:格子里先灰着显示这个图标,小卡飞进来落地后图标点亮、小卡化进去;空 = 原样(播放三角 + 落地留小卡) */
  slotIcons?: string;
  /** 精修版:格子全部落定后,在格子下方盖一枚结论大章(如「精准还原」);空 = 不盖 */
  verdict?: string;
  /** 结论章盖下的秒(相对本卡 start,卡点) */
  verdictAt?: number;
  /** 编辑台通用的「讲过变浅时刻」(时间轴绝对秒,面板「讲过后处理」里设,不是本卡专属控件);新动效照它压暗退到背景 */
  dimAt?: number;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
}

const SLOT_W = 190;
/** itemIcon / slotIcons 填的是图片路径(或 URL)就当图片显示 */
const isImgSrc = (s: string) => /^(\/|https?:|data:)/.test(s) || /\.(png|svg|jpe?g|webp|gif)$/i.test(s);
function IconOrImg({ name, size }: { name: string; size: number }) {
  return isImgSrc(name)
    ? <img src={name} alt="" style={{ width: size, height: size, objectFit: "contain", display: "block" }} />
    : <VecIcon name={name} size={size} />;
}
const SLOT_GAP = 22;
const FLY = 0.32; // 复制卡飞下去的用时
const px = (v: number) => `${v.toFixed(1)}px`;

/**
 * 拖上去就用:一张动效卡先盖上「你的」章,然后复制一份份飞进下面的视频格子,
 * 每落一格那格亮起 + 打勾。讲「做一次,以后每条视频直接拖上去用」。
 * 全部按时间轴逐帧算,预览和导出同一时间点画面一致。
 */
function ReuseSlotsClassic({ params, playToken }: EffectProps<ReuseSlotsParams>) {
  const { position, item, itemIcon, badge, accent } = params;
  const t = useCardElapsed(params, playToken);
  const slots = (params.slots || "").split("|").map((s) => s.trim()).filter(Boolean);
  const ts = secList(params.times);
  const badgeAt = ts[0] ?? 0.8;
  const slotAt = (i: number) => ts[i + 1] ?? badgeAt + 0.6 + i * 0.5;

  const rowW = slots.length * SLOT_W + (slots.length - 1) * SLOT_GAP;
  const cardX = rowW / 2;
  const cardIn = spring(t, 11, 18);
  const B = t - badgeAt;
  const bPop = B >= 0 ? spring(B, 14, 20) : 0;
  const cardKick = B >= 0 ? shake(B, 8, 4, 10) : 0;
  const rowIn = spring(t - (badgeAt + 0.25), 11, 16);

  return (
    <div
      data-fx-role="group"
      className={`hud rsl hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="rsl-stage" style={{ width: rowW }}>
        <div
          data-fx-role="label"
          className="tcl-card rsl-card"
          style={{
            left: px(cardX),
            transform: `translate(-50%, -50%) translate(${px(cardKick)}, 0) scale(${Math.max(0.05, cardIn * (t > badgeAt + 0.6 ? 1 + 0.015 * Math.sin(t * 2.5) : 1)).toFixed(3)})`,
            boxShadow: "0 0 40px color-mix(in srgb, var(--hud-acc) 50%, transparent), inset 0 0 0 3px var(--hud-acc)",
          }}
        >
          {itemIcon && (
            <span className="tcl-card-icon">
              <IconOrImg name={itemIcon} size={46} />
            </span>
          )}
          <span className="tcl-card-text rsl-card-text">{item}</span>
          {badge && B >= 0 && (
            <span
              className="rsl-badge"
              style={{ opacity: clamp01(B / 0.06), transform: `rotate(-12deg) scale(${(2.2 - 1.2 * bPop).toFixed(3)})` }}
            >
              {badge}
            </span>
          )}
        </div>

        {slots.map((name, i) => {
          const x = i * (SLOT_W + SLOT_GAP);
          const F = t - (slotAt(i) - FLY);
          const landed = t >= slotAt(i);
          const L = t - slotAt(i);
          const p = easeOut(clamp01(F / FLY));
          // 复制卡:从上面那张卡的位置飞到格子中心,边飞边缩
          const fromX = cardX;
          const toX = x + SLOT_W / 2;
          return (
            <div key={i}>
              <div
                className={`rsl-slot ${landed ? "is-on" : ""}`}
                style={{
                  left: px(x),
                  width: SLOT_W,
                  opacity: clamp01((t - (badgeAt + 0.25 + i * 0.06)) / 0.15),
                  transform: `translateY(${px((1 - rowIn) * 40)}) scale(${landed ? (1 + 0.08 * Math.exp(-8 * L) * Math.cos(20 * L)).toFixed(3) : "1"})`,
                }}
              >
                <span className="rsl-play">
                  <VecIcon name={landed ? "check" : "film"} size={30} />
                </span>
                <span data-fx-role="label" className="rsl-slot-label">{name}</span>
              </div>
              {F >= 0 && !landed && (
                <div
                  className="tcl-card rsl-ghost"
                  style={{
                    left: px(fromX + (toX - fromX) * p),
                    top: px(90 + 190 * p),
                    transform: `translate(-50%, -50%) scale(${(0.9 - 0.55 * p).toFixed(3)})`,
                    opacity: 0.9,
                  }}
                >
                  {itemIcon && (
                    <span className="tcl-card-icon">
                      <IconOrImg name={itemIcon} size={46} />
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── 垫底板版「拖上去就用」:动作逐拍照搬隔离 Opus 一次性作品 board.html 的 renderAt(t) ──
   主卡从左擦出 + 弹簧放大、左边条长出、光扫一次;图层图标三层展开后持续呼吸;眉题、标题上浮、标题字距收紧
   → 盖章:章从 2.4 倍旋转砸下 + 冲击波圈 + 卡片受压一颤 + 再扫一次光
   → 格子依次上浮出现,小卡从主卡左上沿弧线飞进每格,落地回弹,虚线框变实、外圈闪一下、打勾、标签灰变强调色
   (图标:任意图标名都放在两层通用「副本薄片」上,弹出后上下拉开再呼吸,表达复制;不再给 layers 单画专属图形)
   → dimAt 起整组压暗、去饱和、略缩并缓慢漂浮;最后 0.5 秒左移淡出。
   全部画面是 t 的纯函数;只用行内样式 / SVG 属性,不依赖 hud.css */
const RS = {
  W: 520, // 参考作品整组宽(主卡宽 = 一排三格宽)
  cardMinH: 168,
  iconL: 34, iconS: 100,
  titleL: 158, titleLNoIcon: 40, titleT: 68, padR: 40, padB: 44,
  titleFs: 50, titleLS: 2,
  slotW: 156, slotH: 104, slotGap: 26, slotMinW: 110, slotTopGap: 46, rowGap: 26,
  labelFs: 26,
  stamp: 118,
  OUTLEN: 0.5,
};
const RS_FACE_X = 700; // 横版人脸左缘约 720,左锚点右缘不越过这条线
const RS_FACE_BOTTOM = 712; // 横版居中时整组挪到人脸下方(人脸约 y 80–700)
const RS_V_MARGIN = 48; // 竖版 / 拖动后离画面边至少留的边
const RS_V_HALF_BOTTOM = 684; // 竖版半让档特效区下沿(--vhalf-top 700 再留 16)
const RS_SAFE = 0.96; // 字宽是估算的,留一点余量
const RS_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';

const rsClamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const rsProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : rsClamp((t - a) / (b - a), 0, 1)); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const rsOut = (x: number) => 1 - Math.pow(1 - x, 3);
const rsInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const rsBack = (x: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
/** 阻尼弹簧:0→1,带回弹 */
const rsSpring = (x: number, k: number, w: number) => (x <= 0 ? 0 : 1 - Math.exp(-k * x) * Math.cos(w * x));
const rsLerp = (a: number, b: number, x: number) => a + (b - a) * x;

/* ── 排版:先换行(最多两行,自然断开)再缩字号 ── */
const rsIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const rsIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const rsEm = (c: string) => (rsIsWide(c) ? 1 : c === " " || c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const rsLineW = (cs: string[], fs: number, ls: number) => cs.reduce((w, c) => w + rsEm(c) * fs + ls, 0);
const rsTrim = (cs: string[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a] === " ") a++;
  while (b > a && cs[b - 1] === " ") b--;
  return cs.slice(a, b);
};
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置 */
function rsSplit2(cs: string[]): [string[], string[]] | null {
  const w = cs.map(rsEm);
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const cost = Math.max(acc, total - acc) * (cs[i - 1] === " " || cs[i] === " " ? 0.97 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (rsIsWord(cs[i - 1]) && rsIsWord(cs[i])) continue;
    if (/[，。、！？：；,.!?:;）)」』》·]/.test(cs[i])) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  return pick ? [rsTrim(cs.slice(0, pick.at)), rsTrim(cs.slice(pick.at))] : null;
}
/** 兜底:下限字号两行还放不下,按宽度贪心折行(英文单词整个挪到下一行) */
function rsGreedy(cs: string[], fs: number, ls: number, maxW: number) {
  const lines: string[][] = [];
  let cur: string[] = [];
  let i = 0;
  while (i < cs.length) {
    let j = i + 1;
    while (j < cs.length && rsIsWord(cs[j - 1]) && rsIsWord(cs[j])) j++;
    const u = cs.slice(i, j);
    if (cur.length && rsLineW([...cur, ...u], fs, ls) > maxW) {
      lines.push(rsTrim(cur));
      cur = u[0] === " " ? [] : [...u];
    } else cur.push(...u);
    i = j;
  }
  if (cur.length) lines.push(rsTrim(cur));
  return lines.filter((l) => l.length);
}
/** 定字号和断行:单行原字号 → 单行缩到 oneMin → 两行(从原字号往下缩到 min) → min 字号折行兜底 */
function rsFit(text: string, maxW: number, base: number, oneMin: number, min: number, ls: number) {
  const cs = rsTrim(Array.from(text));
  for (let fs = base; fs >= oneMin; fs--) if (rsLineW(cs, fs, ls) <= maxW) return { fs, lines: [cs] };
  const two = cs.length >= 2 ? rsSplit2(cs) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(rsLineW(two[0], fs, ls), rsLineW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  return { fs: min, lines: rsGreedy(cs, min, ls, maxW) };
}

/** 整组(缩放前)最大宽:横版左锚点右缘不过人脸线,其余不出画;人脸线只按默认位置(offsetX=0)算,
 *  拖开后卡宽锁住只平移,拖动只防出画(离画面边 RS_V_MARGIN)。 */
function rsMaxW(vertical: boolean, position: string, s: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const face = vertical || position === "center" ? RS_V_MARGIN : SW - RS_FACE_X;
  // 横版人脸线也只按默认大小(scale=1)算:拉大就真的变大;出画约束用真实 scale / offset
  return Math.min(rsWithin(SW, position, vertical || position === "center" ? s : 1, 0, face), rsWithin(SW, position, s, ox, RS_V_MARGIN));
}
function rsWithin(SW: number, position: string, s: number, ox: number, lim: number) {
  if (position === "center") return (SW - 2 * lim - 2 * Math.abs(ox)) / s; // 居中:左右不出画
  return (SW - lim - 120 - ox) / s; // 左锚点离边 120,缩放原点在左边
}

type RGB = [number, number, number];
/** 强调色 → rgb。跟色板走 */
function rsAccentRgb(accent: string): RGB {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FF7A1A";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rsMix = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k)) as RGB;
const rsRgb = (c: RGB) => `rgb(${c[0]},${c[1]},${c[2]})`;
const rsRgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${+a.toFixed(4)})`;
const WHITE: RGB = [255, 255, 255];
const f2 = (v: number) => +v.toFixed(3);

function ReuseSlotsPlate({ params, playToken }: EffectProps<ReuseSlotsParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉主卡深色卡身、光扫、格子和标签的深色底;边条、图标、章、小卡、勾照留,灰字调亮
  const { position, item, itemIcon, badge, accent } = params;
  const t0 = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string };
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.5s 收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (extra.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const t = Math.max(0, Math.min(DUR, t0));
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => rsProg(t, a + o / spd, a + (o + d) / spd);
  // 卡点 a 之后、动作内部的流逝秒数(按 1 倍速计),给弹簧/抖动用
  const D = (a: number, o = 0) => (t - a) * spd - o;
  // dimAt 是时间轴绝对秒,换成本卡内的秒数
  const dimNum = Number(params.dimAt);
  const dimAt = dimNum > 0 && Number.isFinite(dimNum) ? dimNum - (extra.__start ?? 0) : null; // 有 dimAt 才压暗退到背景

  const acc = rsAccentRgb(accent);
  const accHi = rsMix(acc, WHITE, 0.2); // 参考 #FF9A4A
  const accStamp = rsMix(acc, WHITE, 0.1); // 参考 #FF8A33
  const accBrow = rsMix(acc, WHITE, 0.4); // 参考 #FFB27A
  const accLabel = rsMix(acc, WHITE, 0.3); // 参考 rgb(255,160,100)
  const miniA = rsMix([34, 30, 28], acc, 0.12); // 参考 #3a2a1f
  const miniB = rsMix([22, 20, 19], acc, 0.03); // 参考 #1c1714

  const slots = (params.slots || "").split("|").map((s) => s.trim()).filter(Boolean);
  const n = slots.length;
  const ts = secList(params.times);
  const badgeAt = ts[0] ?? 0.8;
  const slotAt = (i: number) => ts[i + 1] ?? badgeAt + 0.6 + i * 0.5;
  const hasBadge = !!badge && badge.trim().length > 0;
  const icon = (itemIcon ?? "").trim().toLowerCase();
  const hasIcon = icon.length > 0;
  // 不在矢量图标库里的(emoji / 一两个字)照原样显示
  const iconRaw = (itemIcon ?? "").trim();
  const iconNode = (size: number) =>
    isImgSrc(iconRaw)
      ? <img src={iconRaw} alt="" style={{ width: size, height: size, objectFit: "contain", display: "block" }} />
      : hasVecIcon(icon) ? <VecIcon name={icon} size={size} /> : <span style={{ fontSize: size * 0.8, lineHeight: 1 }}>{iconRaw}</span>;
  const slotIcons = (params.slotIcons ?? "").split("|").map((s) => s.trim());
  const kicker = (params.kicker ?? "做一次 · 用 N 次").trim();
  const hasKicker = kicker.length > 0;

  // ── 排版:先定整组宽(安全区),再定标题断行、格子排布 ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const maxW = rsMaxW(vertical, position, cardScale, params.offsetX ?? 0) * RS_SAFE;
  const titleL = hasIcon ? RS.titleL : RS.titleLNoIcon;
  const natRow = n * RS.slotW + Math.max(0, n - 1) * RS.slotGap;
  const titleNatW = titleL + rsLineW(Array.from(item ?? ""), RS.titleFs, RS.titleLS) + RS.padR;
  const GW = Math.round(Math.max(320, Math.min(maxW, Math.max(RS.W, natRow, titleNatW))));
  let titleFit = rsFit(item ?? "", GW - titleL - RS.padR, RS.titleFs, 46, 44, RS.titleLS);
  // 下限字号两行还放不下:右边留白收窄到 16 再排一次(标题可以伸到章底下),尽量保住两行
  if (titleFit.lines.length > 2) titleFit = rsFit(item ?? "", GW - titleL - 16, RS.titleFs, 46, 44, RS.titleLS);
  const titleLH = titleFit.fs * 1.12;
  const titleTextH = titleFit.lines.length * titleLH;
  // 没有眉题:标题在卡里上下居中
  const cardH = Math.round(Math.max(RS.cardMinH, (hasKicker ? RS.titleT : RS.padB) + titleTextH + RS.padB));
  const titleTop = hasKicker ? RS.titleT : (cardH - titleTextH) / 2;
  // 格子:一排放得下就一排(必要时把格子缩到 slotMinW),放不下就分几排、每排尽量均匀
  let perRow = n;
  if (n > 0 && n * RS.slotMinW + (n - 1) * RS.slotGap > GW) {
    const cap = Math.max(1, Math.floor((GW + RS.slotGap) / (RS.slotMinW + RS.slotGap)));
    perRow = Math.ceil(n / Math.ceil(n / cap));
  }
  const rows = n > 0 ? Math.ceil(n / perRow) : 0;
  const slotW = Math.min(RS.slotW, (GW - (perRow - 1) * RS.slotGap) / Math.max(1, perRow));
  const k = slotW / RS.slotW; // 格子相对参考的缩放
  const frameH = RS.slotH * k;
  const labelFits = slots.map((s) => rsFit(s.replace(/ /g, " "), slotW - 6, RS.labelFs, 20, 18, 2));
  const labelH = Math.max(42, ...labelFits.map((f) => f.lines.length * f.fs * 1.25 + 10));
  const rowPitch = frameH + 14 + labelH + RS.rowGap;
  const slotTop = cardH + RS.slotTopGap;
  const verdictTxt = (params.verdict ?? "").trim();
  const slotsBottom = rows ? slotTop + rows * rowPitch - RS.rowGap : cardH;
  const vChars = Array.from(verdictTxt);
  const vFs = 54;
  const vW = vChars.reduce((w, c) => w + rsEm(c) * vFs, 0) + Math.max(0, vChars.length - 1) * 8 + 72;
  const vH = 100;
  const vCy = slotsBottom + 30; // 章心压在名字药丸下沿,盖住一点才像盖上去的
  const H = Math.round(verdictTxt ? vCy + vH / 2 + 14 : slotsBottom);
  const slotPos = slots.map((_, i) => ({ x: (i % perRow) * (slotW + RS.slotGap), y: slotTop + Math.floor(i / perRow) * rowPitch }));
  const rowW0 = Math.min(n, perRow) * slotW + Math.max(0, Math.min(n, perRow) - 1) * RS.slotGap;

  // ── 竖直方向:横版居中挪到人脸下方(装不下就缩小);竖版半让档从顶部挂,压在特效区里;其余不出画 ──
  // 按默认位置(offsetY=0)算缩放和挪动,拖动只平移
  const s = Math.max(0.2, cardScale);
  const vHalf = vertical && (extra.vTier ?? "still") === "half";
  let fitZ = 1;
  let shiftY = 0;
  let origin = "0 50%";
  if (vHalf) {
    origin = position === "center" ? "50% 0" : "0 0";
    // 人像线只按默认大小算(拉大就真的变大,盖到人像是用户自己选的);只防底边出画
    fitZ = Math.min(1, (RS_V_HALF_BOTTOM - 96) / H, (1920 - 48 - 96) / (H * s));
  } else if (!vertical && position === "center") {
    origin = "50% 50%";
    // 章往上凸出 34px,也要落在人脸线下面
    // 人脸下方的位置和缩放按默认大小(scale=1)定;拉大小就绕这块的中心真的变大,只防出画(上 24 / 下 40)
    const z1 = Math.min(1, (1080 - 40 - RS_FACE_BOTTOM) / (H + 34));
    fitZ = Math.min(z1, (1080 - 64) / ((H + 34) * s));
    const boxH = (H + 34) * fitZ * s;
    const c = rsClamp(RS_FACE_BOTTOM + ((H + 34) * z1) / 2, 24 + boxH / 2, 1080 - 40 - boxH / 2);
    shiftY = (c - 540) / s + 17 * fitZ;
  } else {
    const stageH = vertical ? 1920 : 1080;
    fitZ = Math.min(1, (stageH - 48) / (H * s));
  }

  // ── 主卡入场 0 ~ 0.7 ──
  const cIn = P(0, 0.05, 0.7);
  const cs = rsSpring(D(0, 0.05), 7, 11);
  const cardOp = rsClamp(cIn * 3, 0, 1);
  const clipR = 100 - 100 * rsOut(P(0, 0.05, 0.5));
  const edgeK = rsOut(P(0, 0.1, 0.4));
  // 光扫一次 + 盖章后再扫一次
  const sw1 = P(0, 0.45, 0.8);
  const sw2 = hasBadge ? P(badgeAt, 0.1, 0.7) : 0;
  const sw = sw2 > 0 ? sw2 : sw1;
  const sheenX = rsLerp(-180, GW + 40, rsInOut(sw));
  const sheenOp = sw > 0 && sw < 1 ? 1 : 0;
  const iIn = P(0, 0.2, 0.5);
  // 图层展开 + 呼吸
  const spread = rsSpring(D(0, 0.3), 5, 9);
  const breathe = Math.sin(t * spd * 2.4) * 1.6;
  const eb = P(0, 0.35, 0.45);
  const ti = P(0, 0.28, 0.57);
  const titleLS = rsLerp(10, RS.titleLS, rsOut(ti));

  // ── 盖章 ──
  const st = D(badgeAt);
  const sIn = rsProg(st, 0, 0.12);
  const stampSc = st < 0.12 ? rsLerp(2.4, 0.9, rsInOut(sIn)) : 1 - 0.1 * Math.exp(-9 * (st - 0.12)) * Math.cos(26 * (st - 0.12));
  const stampOp = hasBadge && st >= 0 ? rsClamp(sIn * 1.5, 0, 1) : 0;
  const stampRot = rsLerp(-32, -14, rsOut(sIn));
  const rp = rsProg(st, 0.1, 0.6);
  const ringOp = hasBadge && st >= 0 && rp > 0 && rp < 1 ? (1 - rp) * 0.9 : 0;
  const ringSc = rsLerp(1, 1.6, rsOut(rp));
  // 卡片受压
  const hitD = D(badgeAt, 0.12);
  const hit = hasBadge && hitD >= 0 ? Math.exp(-10 * hitD) * Math.sin(30 * hitD) : 0;
  const cardTf = `translateX(${f2(rsLerp(-60, 0, rsOut(cIn)))}px) scale(${f2(rsLerp(0.92, 1, rsClamp(cs, 0, 1.2)))}) translateY(${f2(hit * 5)}px)`;
  const badgeChars = Array.from((badge ?? "").trim());
  const badgeEm = badgeChars.reduce((w, c) => w + rsEm(c), 0) || 1;
  const badgeFs = rsClamp(84 / badgeEm, 18, 38);
  // ── 结论大章:和小章同一套砸法,更大、更正 ──
  const vt = D(Number(params.verdictAt) || 0);
  const vIn = rsProg(vt, 0, 0.13);
  const vSc = vt < 0.13 ? rsLerp(2.6, 0.9, rsInOut(vIn)) : 1 - 0.1 * Math.exp(-9 * (vt - 0.13)) * Math.cos(26 * (vt - 0.13));
  const vOp = verdictTxt && vt >= 0 ? rsClamp(vIn * 1.5, 0, 1) : 0;
  const vRot = rsLerp(-22, -7, rsOut(vIn));
  const vrp = rsProg(vt, 0.11, 0.65);
  const vRingOp = verdictTxt && vt >= 0 && vrp > 0 && vrp < 1 ? (1 - vrp) * 0.9 : 0;
  const vHit = verdictTxt && vt >= 0.13 ? Math.exp(-10 * (vt - 0.13)) * Math.sin(30 * (vt - 0.13)) : 0;

  // ── 压暗退到背景 + 最后 0.5 秒收走 ──
  const dim = dimAt !== null ? rsInOut(P(dimAt, 0, 0.8)) : 0;
  const out = fin ? rsInOut(rsProg(t, DUR - RS.OUTLEN / spd, DUR)) : 0;
  const drift = dimAt !== null ? dim * Math.sin(D(dimAt) * 0.9) * 2 : 0;
  const groupOp = rsLerp(1, 0.42, dim) * (1 - out);
  const groupFilter = `saturate(${f2(rsLerp(1, 0.35, dim))}) brightness(${f2(rsLerp(1, 0.75, dim))})${bare ? " " + BARE_SHADOW : ""}`;
  const groupTf = `translate(${f2(-50 * out)}px,${f2(drift)}px) scale(${f2(rsLerp(1, 0.95, dim) * rsLerp(1, 0.94, out))})`;

  const abs = { position: "absolute" as const };
  const miniFs = rsClamp((slotW - 24) / Math.max(1, Array.from(item ?? "").reduce((w, c) => w + rsEm(c), 0)), 18, 20 * Math.max(1, k));
  const miniIcon = hasIcon ? (
    <span style={{ ...abs, left: 12 * k, top: 12 * k, display: "flex", color: rsRgb(accHi) }}>
      {iconNode(36 * k)}
    </span>
  ) : null;

  return (
    <div
      data-fx-role="group"
      className={`hud rslx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1 }}
    >
      <div style={{ width: GW, height: H, transformOrigin: origin, transform: shiftY || fitZ < 1 ? `translateY(${f2(shiftY)}px) scale(${fitZ.toFixed(4)})` : undefined }}>
        <div
          style={{
            position: "relative", width: GW, height: H, transformOrigin: "0 50%", fontFamily: RS_FONT, color: "#fff",
            opacity: f2(groupOp), filter: groupFilter, transform: groupTf, WebkitFontSmoothing: "antialiased",
          }}
        >
          {/* 主卡 */}
          <div
            style={{
              ...abs, left: 0, top: 0, width: GW, height: cardH, borderRadius: 22, overflow: "hidden",
              background: bare ? undefined : "linear-gradient(135deg, rgba(30,26,23,.92), rgba(16,14,13,.9))",
              boxShadow: bare ? undefined : "0 18px 50px rgba(0,0,0,.45), inset 0 0 0 1.5px rgba(255,255,255,.08)",
              opacity: f2(cardOp), transform: cardTf, clipPath: `inset(0 ${clipR.toFixed(3)}% 0 0 round 22px)`,
            }}
          >
            {!bare && (
              <div
                style={{
                  ...abs, left: 0, top: 0, width: 160, height: "100%", opacity: sheenOp,
                  background: `linear-gradient(100deg, transparent, ${rsRgba(rsMix(acc, WHITE, 0.4), 0.18)}, transparent)`,
                  transform: `translateX(${f2(sheenX)}px)`,
                }}
              />
            )}
            <div style={{ ...abs, left: 0, top: 0, width: 6, height: "100%", background: rsRgb(acc), transformOrigin: "50% 0", transform: `scaleY(${f2(edgeK)})` }} />
            {hasIcon && (
              <div
                style={{
                  ...abs, left: RS.iconL, top: (cardH - RS.iconS) / 2, width: RS.iconS, height: RS.iconS, borderRadius: 20,
                  background: rsRgba(acc, 0.12), boxShadow: `inset 0 0 0 1.5px ${rsRgba(acc, 0.35)}`,
                  opacity: f2(iIn), transform: `scale(${f2(rsLerp(0.6, 1, rsBack(iIn)))})`,
                }}
              >
                {/* 副本垫:图标下面垫两层通用薄片(复制出来的那几份),弹出后上下拉开(spread)再呼吸;图标本身随参数换 */}
                <svg width={100} height={100} viewBox="0 0 100 100" style={{ ...abs, left: 0, top: 0, overflow: "visible" }}>
                  <g transform={`translate(0,${f2(22 + 12 * spread + breathe)})`}>
                    <path d="M50 30 L80 45 L50 60 L20 45 Z" fill="none" stroke={rsRgb(acc)} strokeWidth={4} strokeLinejoin="round" opacity={0.45} />
                  </g>
                  <g transform="translate(0,22)">
                    <path d="M50 30 L80 45 L50 60 L20 45 Z" fill={rsRgba(acc, 0.12)} stroke={rsRgb(acc)} strokeWidth={4} strokeLinejoin="round" opacity={0.75} />
                  </g>
                </svg>
                <span
                  style={{
                    ...abs, left: 0, right: 0, top: 10, height: 48, display: "flex", alignItems: "center", justifyContent: "center", color: rsRgb(accHi),
                    transform: `translateY(${f2(-10 * spread - breathe)}px)`,
                  }}
                >
                  {iconNode(44)}
                </span>
              </div>
            )}
            <div
              style={{
                ...abs, left: titleL + 2, top: 38, fontSize: 20, display: hasKicker ? undefined : "none", letterSpacing: 4, color: rsRgb(accBrow), fontWeight: 600, whiteSpace: "nowrap",
                opacity: f2(eb), transform: `translateY(${f2(rsLerp(10, 0, rsOut(eb)))}px)`,
              }}
            >
              {kicker}
            </div>
            <div
              data-fx-role="label"
              style={{
                ...abs, left: titleL, top: titleTop, fontSize: titleFit.fs, lineHeight: `${titleLH}px`, fontWeight: 800, letterSpacing: f2(titleLS),
                textShadow: "0 2px 10px rgba(0,0,0,.35)", opacity: f2(ti), transform: `translateY(${f2(rsLerp(18, 0, rsOut(ti)))}px)`,
              }}
            >
              {titleFit.lines.map((l, i) => (
                <div key={i} style={{ whiteSpace: "nowrap" }}>{l.join("")}</div>
              ))}
            </div>
          </div>

          {/* 章 + 冲击波 */}
          {hasBadge && (
            <>
              <div
                style={{
                  ...abs, left: GW - 120, top: -34, width: RS.stamp, height: RS.stamp, borderRadius: "50%",
                  border: `3px solid ${rsRgb(acc)}`, boxSizing: "border-box", opacity: f2(ringOp), transform: `scale(${f2(ringSc)})`,
                }}
              />
              <svg
                viewBox="0 0 118 118" width={RS.stamp} height={RS.stamp}
                style={{ ...abs, left: GW - 120, top: -34, opacity: f2(stampOp), transform: `rotate(${f2(stampRot)}deg) scale(${f2(stampSc)})` }}
              >
                <circle cx={59} cy={59} r={52} fill={rsRgba(acc, 0.16)} stroke={rsRgb(acc)} strokeWidth={5} />
                <circle cx={59} cy={59} r={43} fill="none" stroke={rsRgb(acc)} strokeWidth={1.8} strokeDasharray="3 4" />
                <text
                  x={59} y={59 + badgeFs * 0.34} textAnchor="middle" fontSize={badgeFs} fontWeight={900} fill={rsRgb(accStamp)}
                  fontFamily="PingFang SC, Hiragino Sans GB, sans-serif" letterSpacing={2}
                >
                  {badgeChars.join("")}
                </text>
              </svg>
            </>
          )}

          {/* 格子:依次出现,小卡沿弧线飞进来,落地确认 */}
          {slots.map((_name, i) => {
            const { x: sx, y: sy } = slotPos[i];
            const land = slotAt(i);
            const fly0 = land - 0.42 / spd;
            const a0 = Math.min(badgeAt + (0.15 + i * 0.07) / spd, fly0 - 0.1 / spd);
            const sa = rsProg(t, a0, a0 + 0.35 / spd);
            const fp = rsProg(t, fly0, land);
            const fe = rsInOut(fp);
            const arc = Math.sin(Math.PI * fe);
            const mx = rsLerp(60, sx, fe);
            const my = rsLerp(30, sy, fe) - arc * 70;
            const msc = rsLerp(0.62, 1, fe);
            const dL = D(land);
            const landBounce = dL > 0 ? Math.exp(-12 * dL) * Math.sin(28 * dL) : 0;
            const ok = P(land, 0, 0.3);
            const gp = P(land, 0, 0.55);
            const cp = P(land, 0.05, 0.3);
            const ckOff = 30 * (1 - rsOut(P(land, 0.15, 0.3)));
            const lb = rsOut(ok);
            const grey = bare ? 228 : 190; // 无底板时未确认的灰字调亮
            const lc: RGB = [Math.round(rsLerp(grey, accLabel[0], lb)), Math.round(rsLerp(grey, accLabel[1], lb)), Math.round(rsLerp(grey, accLabel[2], lb))];
            const lf = labelFits[i];
            const pillW = Math.min(slotW, Math.max(120 * k, Math.max(...lf.lines.map((l) => rsLineW(l, lf.fs, 2))) + 36));
            const ck = 40 * Math.max(0.8, k);
            const sIcon = isImgSrc(slotIcons[i] ?? "") ? slotIcons[i] : "";
            const logoS = Math.min(slotW, frameH) * 0.66;
            const melt = sIcon ? rsOut(P(land, 0, 0.28)) : 0; // 有格子图标:小卡落地后化进图标
            return (
              <div key={i}>
                <div style={{ ...abs, left: sx, top: sy, width: slotW, height: frameH + 14 + labelH, opacity: f2(rsOut(sa)), transform: `translateY(${f2(rsLerp(24, 0, rsOut(sa)) + vHit * 6)}px)` }}>
                  <div style={{ ...abs, left: 0, top: 0, width: slotW, height: frameH, borderRadius: 14, overflow: "hidden", background: bare ? undefined : "rgba(16,14,13,.82)" }}>
                    {sIcon && (
                      <img
                        src={sIcon}
                        alt=""
                        style={{
                          ...abs, left: (slotW - logoS) / 2, top: (frameH - logoS) / 2, width: logoS, height: logoS, objectFit: "contain", borderRadius: logoS * 0.22,
                          opacity: f2(rsLerp(0.45, 1, lb)), filter: `grayscale(${f2(1 - lb)})`,
                          transform: `scale(${f2(rsLerp(0.86, 1, lb) + landBounce * 0.08)})`,
                          boxShadow: lb > 0 ? `0 0 ${f2(26 * lb)}px ${rsRgba(acc, 0.45 * lb)}` : undefined,
                        }}
                      />
                    )}
                    <div
                      style={{
                        display: sIcon ? "none" : undefined,
                        ...abs, left: slotW / 2 - 14 * k, top: frameH / 2 - 14 * k, width: 0, height: 0, opacity: f2(1 - ok),
                        borderLeft: `${24 * k}px solid rgba(255,255,255,${bare ? 0.5 : 0.22})`, borderTop: `${14 * k}px solid transparent`, borderBottom: `${14 * k}px solid transparent`,
                      }}
                    />
                  </div>
                  <div style={{ ...abs, left: 0, top: 0, width: slotW, height: frameH, borderRadius: 14, boxSizing: "border-box", border: `2px dashed rgba(255,255,255,${bare ? 0.6 : 0.35})`, opacity: f2(1 - ok) }} />
                  <div
                    style={{
                      ...abs, left: -10, top: -10, width: slotW + 20, height: frameH + 20, borderRadius: 20, boxSizing: "border-box",
                      border: `2px solid ${rsRgb(acc)}`, opacity: gp > 0 && gp < 1 ? f2(1 - gp) : 0, transform: `scale(${f2(rsLerp(0.95, 1.12, rsOut(gp)))})`,
                    }}
                  />
                  <div
                    style={{
                      ...abs, left: (slotW - pillW) / 2, top: frameH + 10, width: pillW, height: labelH, borderRadius: 21,
                      background: bare ? undefined : "rgba(16,14,13,.82)", boxShadow: `inset 0 0 0 1.5px ${rsRgba(acc, 0.7 * lb)}`,
                    }}
                  />
                  <div
                    data-fx-role="label"
                    style={{
                      ...abs, left: 0, top: frameH + 10, width: slotW, height: labelH, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                      fontSize: lf.fs, lineHeight: 1.25, fontWeight: 700, letterSpacing: 2, color: rsRgb(lc), textShadow: "0 2px 8px rgba(0,0,0,.6)",
                    }}
                  >
                    {lf.lines.map((l, j) => (
                      <div key={j} style={{ whiteSpace: "nowrap" }}>{l.join("")}</div>
                    ))}
                  </div>
                </div>
                {t >= fly0 && (
                  <div
                    style={{
                      ...abs, left: 0, top: 0, width: slotW, height: frameH, borderRadius: 14, overflow: "hidden",
                      background: `linear-gradient(135deg, ${rsRgb(miniA)}, ${rsRgb(miniB)})`,
                      boxShadow: `inset 0 0 0 2px ${rsRgb(acc)}, 0 ${f2(10 + arc * 18)}px ${f2(24 + arc * 20)}px rgba(0,0,0,.5)`,
                      opacity: f2(rsClamp(fp * 4, 0, 1) * (1 - melt)),
                      transform: `translate(${f2(mx)}px,${f2(my + landBounce * 6)}px) scale(${f2((msc - landBounce * 0.04) * (1 - 0.35 * melt))}) rotate(${f2(arc * -6)}deg)`,
                    }}
                  >
                    <div style={{ ...abs, left: 0, top: 0, width: 4, height: "100%", background: rsRgb(acc) }} />
                    {miniIcon}
                    <div
                      style={{
                        ...abs, left: 12 * k, right: 8, top: frameH * 0.56, fontSize: miniFs, fontWeight: 800, letterSpacing: 1,
                        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                      }}
                    >
                      {item}
                    </div>
                  </div>
                )}
                <div
                  style={{
                    ...abs, left: sx + slotW - 30 * k, top: sy - 14, width: ck, height: ck, borderRadius: "50%", background: rsRgb(acc),
                    boxShadow: `0 4px 14px ${rsRgba(acc, 0.5)}`, opacity: f2(rsClamp(cp * 3, 0, 1)), transform: `scale(${f2(cp > 0 ? rsBack(cp) : 0)})`,
                  }}
                >
                  <svg width={ck} height={ck} viewBox="0 0 40 40" style={{ display: "block" }}>
                    <path d="M11 21 L17.5 27 L29.5 14" fill="none" stroke="#1a1310" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="30" strokeDashoffset={f2(ckOff)} />
                  </svg>
                </div>
              </div>
            );
          })}

          {/* 结论大章 + 冲击框:盖在格子下方,压住名字药丸下沿 */}
          {verdictTxt && (
            <>
              <div
                style={{
                  ...abs, left: rowW0 / 2 - vW / 2, top: vCy - vH / 2, width: vW, height: vH, borderRadius: 18,
                  border: `3px solid ${rsRgb(acc)}`, boxSizing: "border-box", opacity: f2(vRingOp),
                  transform: `rotate(-7deg) scale(${f2(rsLerp(1, 1.35, rsOut(vrp)))})`,
                }}
              />
              <svg
                data-fx-role="label"
                viewBox={`0 0 ${f2(vW)} ${vH}`} width={vW} height={vH}
                style={{ ...abs, left: rowW0 / 2 - vW / 2, top: vCy - vH / 2, overflow: "visible", opacity: f2(vOp), transform: `rotate(${f2(vRot)}deg) scale(${f2(vSc)})` }}
              >
                <rect x={3} y={3} width={vW - 6} height={vH - 6} rx={16} fill={rsRgba(acc, 0.16)} stroke={rsRgb(acc)} strokeWidth={5} />
                <rect x={13} y={13} width={vW - 26} height={vH - 26} rx={10} fill="none" stroke={rsRgb(acc)} strokeWidth={1.8} strokeDasharray="3 4" />
                <text
                  x={vW / 2} y={vH / 2 + vFs * 0.35} textAnchor="middle" fontSize={vFs} fontWeight={900} fill={rsRgb(accStamp)}
                  fontFamily="PingFang SC, Hiragino Sans GB, sans-serif" letterSpacing={8}
                >
                  {verdictTxt}
                </text>
              </svg>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ReuseSlots(props: EffectProps<ReuseSlotsParams>) {
  return useEmph() === "plate" ? <ReuseSlotsPlate {...props} /> : <ReuseSlotsClassic {...props} />;
}

export const reuseSlotsDef: EffectDef<ReuseSlotsParams> = {
  id: "reuse-slots",
  addedAt: "2026-09-30",
  vTier: "half",

  name: "ReuseSlots",
  description: "拖上去就用 · 一张卡盖章后复制飞进一格格视频,每格亮起打勾",
  tags: ["聚散飞行"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    item: "模板",
    itemIcon: "sparkle",
    badge: "MINE",
    slots: "第一次|第二次|第三次",
    times: "0.8|1.6|2.1|2.6",
    accent: "blue",
    kicker: "做一次 · 用 N 次",
    slotIcons: "",
    verdict: "",
    verdictAt: 3,
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "左列", value: "left" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "item", label: "卡上写什么", type: "text" },
    { key: "itemIcon", label: "卡上图标(矢量名或图片路径,空=无)", type: "text" },
    { key: "badge", label: "盖在卡上的章(空=不盖)", type: "text" },
    { key: "slots", label: "视频格子标签(| 分隔)", type: "text" },
    { key: "times", label: "卡点秒:盖章|第1格|第2格|…(| 分隔)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    { key: "kicker", label: "标题上方的小字(精修版,空=不显示)", type: "text" },
    { key: "verdict", label: "结论大章(精修版,格子下方盖章,空=不盖)", type: "text" },
    { key: "verdictAt", label: "结论章盖下(精修版,卡点)", type: "range", min: 0, max: 20, step: 0.05, unit: "s" },
    { key: "slotIcons", label: "格子图标(精修版,| 分隔,和格子一一对应;填图片路径,空=播放三角)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ReuseSlots,
};
