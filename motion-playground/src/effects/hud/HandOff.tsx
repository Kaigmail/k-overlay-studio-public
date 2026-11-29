import type { EffectDef, EffectProps } from "../types";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { ACCENT_OPTIONS, ACCENT_SWATCH, ACCENT_VAR, OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars, THEME_OPTIONS } from "./accent";
import { clamp01, easeOut, secList, shake, spring } from "./libraryKinetic";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";

export interface HandOffParams {
  theme: "dark" | "light";
  position: "left" | "center";
  /** 被交出去的东西(卡上的字) */
  item: string;
  itemIcon: string;
  /** 接手的一方 */
  target: string;
  targetIcon: string;
  /** 做完冒出来的那句 */
  done: string;
  /** 新动效:接手方等着时的小字(空=不显示) */
  waitText?: string;
  /** 新动效:接住之后翻成的小字(空=不显示) */
  gotText?: string;
  /** 卡点(相对本卡 start,秒):起飞 | 做好 */
  times: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
}

const GAP = 420; // 卡和接手方之间的距离
const px = (v: number) => `${v.toFixed(1)}px`;
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

/**
 * 交给它:一张卡(和 track-collapse 收成的卡同款)沿弧线飞进右边的接手方,
 * 接手方吞下后亮一圈、转一下,头顶冒出「✓ 做好了」。一个动作讲完「交给 X 来做」。
 * 全部按时间轴逐帧算,预览和导出同一时间点画面一致。
 */
function HandOffClassic({ params, playToken }: EffectProps<HandOffParams>) {
  const { position, item, itemIcon, target, targetIcon, done, accent } = params;
  const t = useCardElapsed(params, playToken);
  const [flyAt = 0.6, doneAt = 1.3] = secList(params.times);

  const cardIn = spring(t, 11, 18);
  const tgIn = spring(t - 0.12, 11, 18);
  const F = t - flyAt;
  const fly = easeInOut(clamp01(F / Math.max(0.2, doneAt - flyAt - 0.1)));
  const eaten = F >= 0 && fly >= 1;
  const D = t - doneAt;

  // 卡:弧线飞过去,越近越小
  const cx = GAP * fly;
  const cy = -90 * Math.sin(Math.PI * fly);
  const cs = (0.3 + 0.7 * cardIn) * (1 - 0.75 * fly);
  const cardRot = F >= 0 ? 16 * Math.sin(Math.PI * fly) : 0;

  // 接手方:吞下时一缩一弹,之后缓慢呼吸
  const gulp = eaten ? spring(t - (flyAt + (doneAt - flyAt - 0.1)), 9, 20) : 0;
  const tgScale = tgIn * (eaten ? 0.86 + 0.14 * gulp : 1) * (D > 0.5 ? 1 + 0.02 * Math.sin(D * 2.4) : 1);
  const glow = D >= 0 ? 1 : fly;
  const donePop = D >= 0 ? spring(D, 12, 16) : 0;

  return (
    <div
      data-fx-role="group"
      className={`hud hof hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="hof-stage" style={{ width: GAP + 300 }}>
        {/* 虚线轨迹:起飞前就画好,告诉观众"要往那边去" */}
        <svg className="hof-path" width={GAP} height={120} viewBox={`0 0 ${GAP} 120`} aria-hidden>
          <path
            d={`M 0 100 Q ${GAP / 2} -60 ${GAP} 100`}
            pathLength={1}
            strokeDasharray="0.02 0.02"
            style={{ opacity: clamp01((t - 0.2) / 0.3) * (1 - clamp01(D / 0.4)) }}
          />
        </svg>

        <div
          className="hof-target"
          style={{
            left: px(GAP),
            transform: `translate(-50%, -50%) scale(${Math.max(0.05, tgScale).toFixed(3)}) translate(${px(D >= 0 ? shake(D, 6, 2, 9) : 0)}, 0)`,
            boxShadow: `0 0 ${px(20 + 50 * glow)} color-mix(in srgb, var(--hud-acc) ${Math.round(25 + 45 * glow)}%, transparent)`,
          }}
        >
          <span className="hof-target-icon" style={{ transform: `rotate(${(D >= 0 ? 360 * easeOut(clamp01(D / 0.6)) : 0).toFixed(1)}deg)` }}>
            <VecIcon name={targetIcon} size={64} />
          </span>
          <span data-fx-role="label" className="hof-target-text">{target}</span>
        </div>

        {D >= 0 && D < 0.6 && (
          <i
            className="hof-ring"
            style={{
              left: px(GAP),
              width: px(200 + 260 * easeOut(clamp01(D / 0.6))),
              height: px(200 + 260 * easeOut(clamp01(D / 0.6))),
              opacity: 1 - clamp01(D / 0.6),
            }}
          />
        )}

        {!eaten && (
          <div
            data-fx-role="label"
            className="tcl-card hof-card"
            style={{
              left: 0,
              transform: `translate(-50%, -50%) translate(${px(cx)}, ${px(cy)}) rotate(${cardRot.toFixed(1)}deg) scale(${Math.max(0.05, cs).toFixed(3)})`,
              boxShadow: "0 0 36px color-mix(in srgb, var(--hud-acc) 50%, transparent), inset 0 0 0 3px var(--hud-acc)",
            }}
          >
            {itemIcon && (
              <span className="tcl-card-icon">
                <VecIcon name={itemIcon} size={54} />
              </span>
            )}
            <span className="tcl-card-text">{item}</span>
          </div>
        )}

        {D >= 0 && done && (
          <div
            data-fx-role="label"
            className="hof-done"
            style={{
              left: px(GAP),
              opacity: clamp01(D / 0.1),
              transform: `translate(-50%, 0) translateY(${px(-40 * donePop)}) scale(${(0.4 + 0.6 * donePop).toFixed(3)})`,
            }}
          >
            <VecIcon name="check" size={30} />
            {done}
          </div>
        )}
      </div>
    </div>
  );
}

/* ════════ 醒目 · 垫底板(新动效):逐拍照搬隔离 Opus 原作「交给它」 ════════
   一个完整的交接动作,不是两张卡依次出现:
   小卡落定、呼吸 → 蓄力(往左上回拉后仰、图标转快、虚线路线画出)→ 沿弧线飞出,边飞边缩、带三道残影 →
   接手方图标来件前先「张手」放大,接住瞬间压扁回弹,两道涟漪 + 八颗火花,描边闪强调色,状态小字翻成接住后那句→
   强调色气泡弹簧过冲冒出、勾一笔画出、尾巴指向接手方 → 末尾 0.3 秒逐层错开向左滑出并淡出。
   画面全是 t 的纯函数(缓动、阻尼弹簧、固定角度火花),无随机。 */

const HO_FACE_X = 700; // 横版人脸左缘约 720,左锚点卡右缘不越过这条线
const HO_V_MARGIN = 48; // 离画面边至少留的距离
const HO_SAFE = 0.96; // 字宽是估算的,留一点余量
const HO_INK = "#14110E";
const HO_FONT = 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)';

const hoClamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const hoLerp = (a: number, b: number, p: number) => a + (b - a) * p;
const hoProg = (t: number, a: number, b: number) => (b <= a ? (t >= b ? 1 : 0) : hoClamp((t - a) / (b - a), 0, 1));
const hoOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const hoInCubic = (p: number) => p * p * p;
const hoInOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const hoOutBack = (p: number, s = 1.6) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2);
/** 阻尼弹簧:dt 秒后从 0 走向 1,带过冲 */
const hoSpring = (dt: number, w = 20, z = 8) => (dt <= 0 ? 0 : 1 - Math.exp(-dt * z) * Math.cos(dt * w));
/** 衰减抖动:从 0 起、在 0 附近摆动 */
const hoWobble = (dt: number, w = 26, z = 9) => (dt <= 0 ? 0 : Math.exp(-dt * z) * Math.sin(dt * w));

/* ── 排版:先换行(最多两行,自然断开)再缩字号,有字号下限(和 TermCard 同一套) ── */
type HChar = { c: string; key: boolean };
const hoIsWide = (c: string) => (c.codePointAt(0) ?? 0) >= 0x2e80;
const hoIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
/** 估算字宽(em):全角 1,大写/数字 0.66,小写 0.56,空格 0.3,其余 0.4 */
const hoEm = (c: string) => (hoIsWide(c) ? 1 : c === " " ? 0.3 : /[A-Z0-9]/.test(c) ? 0.66 : /[a-z]/.test(c) ? 0.56 : 0.4);
const hoLineW = (cs: HChar[], fs: number, ls: number) => cs.reduce((w, ch) => w + (hoEm(ch.c) + ls) * fs, 0);
const hoTrim = (cs: HChar[]) => {
  let a = 0;
  let b = cs.length;
  while (a < b && cs[a].c === " ") a++;
  while (b > a && cs[b - 1].c === " ") b--;
  return cs.slice(a, b);
};
/** 断成两行:不拆英文单词、行首不放标点,挑两行最均衡的位置 */
function hoSplit2(cs: HChar[]): [HChar[], HChar[]] | null {
  const w = cs.map((ch) => hoEm(ch.c));
  const total = w.reduce((a, b) => a + b, 0);
  let best: { at: number; cost: number } | null = null;
  let loose: { at: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += w[i - 1];
    const a = cs[i - 1].c;
    const b = cs[i].c;
    const cost = Math.max(acc, total - acc) * (a === " " || b === " " ? 0.97 : 1);
    if (!loose || cost < loose.cost) loose = { at: i, cost };
    if (hoIsWord(a) && hoIsWord(b)) continue;
    if (/[，。、！？：；,.!?:;）)」』》]/.test(b)) continue;
    if (!best || cost < best.cost) best = { at: i, cost };
  }
  const pick = best ?? loose;
  if (!pick) return null;
  return [hoTrim(cs.slice(0, pick.at)), hoTrim(cs.slice(pick.at))];
}
/** 兜底:下限字号两行还放不下,按宽度贪心折成多行(英文单词整个挪到下一行,一行都放不下才硬拆) */
function hoGreedy(cs: HChar[], fs: number, ls: number, maxW: number) {
  const units: HChar[][] = [];
  cs.forEach((ch, i) => {
    const last = units[units.length - 1];
    if (last && i > 0 && hoIsWord(cs[i - 1].c) && hoIsWord(ch.c)) last.push(ch);
    else units.push([ch]);
  });
  const lines: HChar[][] = [];
  let cur: HChar[] = [];
  const pushChar = (ch: HChar) => {
    if (cur.length && hoLineW([...cur, ch], fs, ls) > maxW) {
      lines.push(hoTrim(cur));
      cur = ch.c === " " ? [] : [ch];
    } else cur.push(ch);
  };
  units.forEach((u) => {
    if (u.length > 1 && cur.length && hoLineW([...cur, ...u], fs, ls) > maxW && hoLineW(u, fs, ls) <= maxW) {
      lines.push(hoTrim(cur));
      cur = [...u];
    } else u.forEach(pushChar);
  });
  if (cur.length) lines.push(hoTrim(cur));
  return lines.filter((l) => l.length);
}
/** 定字号和断行:单行原字号 → 单行缩到 oneMin → 两行(从原字号往下缩到 min) → min 字号多行兜底 */
function hoFit(text: string, maxW: number, base: number, oneMin: number, min: number, ls: number) {
  const cs = hoTrim(Array.from(text ?? "").map((c) => ({ c, key: false })));
  const out = (fs: number, lines: HChar[][]) => ({
    fs,
    lines: lines.map((l) => l.map((ch) => ch.c).join("")),
    w: Math.max(0, ...lines.map((l) => hoLineW(l, fs, ls))),
  });
  for (let fs = base; fs >= oneMin; fs--) if (hoLineW(cs, fs, ls) <= maxW) return out(fs, [cs]);
  const two = cs.length >= 2 ? hoSplit2(cs) : null;
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(hoLineW(two[0], fs, ls), hoLineW(two[1], fs, ls)) <= maxW) return out(fs, two);
  return out(min, hoGreedy(cs, min, ls, maxW));
}

/** 整组(缩放前)最大宽。横版左锚点人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:手动拖开就锁住卡宽只平移,
 *  拖动后只防出画(离画面边 HO_V_MARGIN)。居中是用户自己挑的位置,只防出画。 */
function hoMaxW(vertical: boolean, position: string, s: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const sc = Math.max(0.2, s);
  const within = (o: number, lim: number, k: number) =>
    position === "center" ? (SW - 2 * lim - 2 * Math.abs(o)) / k : (SW - lim - 120 - o) / k; // 左锚点离边 120,缩放原点在左边
  if (vertical || position === "center") return within(ox, HO_V_MARGIN, sc);
  // 人脸线只按默认大小(scale=1)算:用户拉大就真的变大;出画按真实 scale / offset 算
  return Math.min(within(0, SW - HO_FACE_X, 1), within(ox, HO_V_MARGIN, sc));
}

/** 强调色 → rgb(每帧插值用)。跟色板走 */
function hoAccRgb(accent: string): [number, number, number] {
  const hex = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#FF7A1A";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const hoRgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${+a.toFixed(3)})`;
const hoMix = (c: [number, number, number], to: number, k: number) =>
  c.map((v) => Math.round(v + (to - v) * k)) as [number, number, number];

/** 虚线「画出 / 被吃掉」:在 [eatLen, visibleLen] 区间内显示点状虚线 */
function hoDash(visibleLen: number, total: number, eatLen: number) {
  const start = Math.min(eatLen, visibleLen);
  const parts = [0, start];
  let pos = start;
  while (pos < visibleLen) {
    parts.push(Math.min(2, visibleLen - pos), 14);
    pos += 16;
  }
  parts.push(0, total + 20);
  return parts.map((v) => +v.toFixed(2)).join(" ");
}

/** 图标:矢量图标库里有的名字画线稿;不认识的短内容(emoji、一两个字)原样显示;其余不显示 */
const hoGlyphOk = (name?: string) => {
  const n = name?.trim() ?? "";
  return !!n && (hasVecIcon(n) || Array.from(n).length <= 2);
};
function HoGlyph({ name, size }: { name: string; size: number }) {
  const n = name.trim();
  if (hasVecIcon(n)) return <VecIcon name={n} size={size} />;
  return <span style={{ fontSize: Math.round(size * 0.78), lineHeight: 1, fontWeight: 800 }}>{n}</span>;
}

const HO_GHOSTS = [0.03, 0.06, 0.09];
const HO_SPARK_ANG = [-150, -100, -40, 10, 60, 120, 170, 215];

function HandOffPlate({ params, playToken }: EffectProps<HandOffParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉小卡/接手方的深色卡身、投影和内描边,靠投影托字;强调色描边、图标圆、气泡保留
  const { position, item, itemIcon, target, targetIcon, done, accent } = params;
  const t = Math.max(0, useCardElapsed(params, playToken));
  const spd = usePlateSpeed(); // 动画速度:起飞/做好两个卡点秒数不动,蓄力/飞行/接住/冒话/收场等动作本身按它加快
  const tl = t * spd; // 进场、平时晃动的卡内时间(无卡点,以卡片起点为锚)
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => hoProg(t, a + o / spd, a + (o + d) / spd);
  // 卡点 a 之后、动作内部的流逝秒数(按 1 倍速计),给弹簧/抖动用
  const D = (a: number, o = 0) => (t - a) * spd - o;
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const extra = params as HandOffParams & { scale?: number; __scale?: number; __end?: number; vTier?: string };
  const acc = hoAccRgb(accent);
  const accHi = hoMix(acc, 255, 0.4);
  const accLo = hoMix(acc, 255, 0.2);
  const accDark = acc.map((v, i) => Math.round(v * [0.886, 0.77, 0.3][i])) as [number, number, number];

  // ── 时间节点:起飞 / 做好 来自卡点参数,飞行时长和蓄力照参考作品(0.42s 飞、0.45s 蓄力) ──
  const [flyAt = 0.6, doneAt = 1.3] = secList(params.times);
  const T_THROW = Math.max(0.4, flyAt);
  const T_SAY = Math.max(T_THROW + 0.25, doneAt);
  const T_LAND = T_THROW + hoClamp(T_SAY - T_THROW - 0.18, 0.2, 0.42) / spd;
  const T_CHARGE = Math.max(0.3, T_THROW - 0.45 / spd);
  const T_DRAW = Math.max(0.25, T_THROW - 0.55 / spd);
  // 有 __end 才退场:卡片时长 = __end − __start,最后 0.3s 逐层收走;没有就一直停着
  const DUR = typeof extra.__end === "number" ? Math.max(0, extra.__end - (params.__start ?? 0)) : Infinity;
  const fin = Number.isFinite(DUR);
  const T_OUT = DUR - 0.3 / spd;
  const live = !fin || t < DUR;
  const exitOf = (delay: number) => (fin ? hoInCubic(hoProg(t, T_OUT + delay / spd, DUR)) : 0);

  // ── 排版:先定可用宽(安全区),再定各块字号和断行 ──
  const cardScale = (Number(extra.scale) || 1) * (Number(extra.__scale) || 1);
  const LW = Math.max(320, hoMaxW(vertical, position, cardScale, params.offsetX ?? 0) * HO_SAFE);
  const showIcon = hoGlyphOk(itemIcon);
  const CX = 24;
  const cIconW = showIcon ? 52 + 18 : 0;
  const itemFit = hoFit(item, LW - CX - 26 - 30 - cIconW, 48, 40, 30, 0.042);
  const itemLH = itemFit.fs * 1.2;
  const CW = Math.round(Math.min(LW - CX, Math.max(248, 26 + cIconW + itemFit.w + 30)));
  const CH = Math.round(Math.max(104, itemFit.lines.length * itemLH + 40));

  const nameFit = hoFit(target, LW - 156 - 40, 58, 50, 44, 0.052);
  const nameLH = nameFit.fs * (70 / 58);
  // 状态小字:接住前/后两句,同一字号;两句都空就不占这一行
  const waitText = (params.waitText ?? "等你交接").trim();
  const gotText = (params.gotText ?? "已接住，开工").trim();
  const statusMaxW = LW - 158 - 48 - 20;
  const sFs = Math.min(...[waitText, gotText].filter(Boolean).map((s) => hoFit(s, statusMaxW, 25, 18, 18, 0.04).fs), 25);
  const waitFit = hoFit(waitText, statusMaxW, sFs, sFs, 18, 0.04);
  const gotFit = hoFit(gotText, statusMaxW, sFs, sFs, 18, 0.04);
  const sLH = Math.round(sFs * 1.28);
  const statusLines = Math.max(waitText ? waitFit.lines.length : 0, gotText ? gotFit.lines.length : 0);
  const statusH = statusLines * sLH;
  const statusW = 20 + Math.max(waitText ? waitFit.w : 0, gotText ? gotFit.w : 0);
  const RW = Math.round(Math.min(LW, Math.max(452, 156 + Math.max(nameFit.w, statusLines ? statusW : 0) + 48)));
  const RH = Math.round(Math.max(156, 26 + nameFit.lines.length * nameLH + (statusLines ? 2 + statusH : 0) + 26));
  const RY = CH + 180;

  const hasDone = !!done?.trim();
  // 气泡弹出有约 12% 的弹簧过冲(缩放原点在尾巴 x=54),排宽时把过冲那一下也算进去,冒出瞬间也不越线
  const doneFit = hoFit(done, (LW - 28 - 54) / 1.12 + 54 - 34 - 40 - 14 - 34, 42, 36, 30, 0.071);
  const bLH = doneFit.fs * 1.25;
  const BW = Math.round(34 + 40 + 14 + doneFit.w + 34);
  const BH = Math.round(Math.max(86, doneFit.lines.length * bLH + 30));
  const BX = 28;
  const BY = RY + RH + 36;

  const W = Math.round(Math.max(CX + CW, RW, hasDone ? BX + BW : 0));
  const H = Math.round(hasDone ? BY + BH : RY + RH);

  // 弧线:先向右上扬,再从正上方落进图标
  const P0 = { x: CX + CW / 2, y: CH / 2 };
  const ICON = { x: 78, y: RY + RH / 2 };
  const C1 = { x: Math.min(LW - 30, Math.max(358, CX + CW + 86)), y: P0.y - 38 };
  const C2 = { x: 78, y: RY - 120 };
  const bez = (p: number) => {
    const q = 1 - p;
    return {
      x: q * q * q * P0.x + 3 * q * q * p * C1.x + 3 * q * p * p * C2.x + p * p * p * ICON.x,
      y: q * q * q * P0.y + 3 * q * q * p * C1.y + 3 * q * p * p * C2.y + p * p * p * ICON.y,
    };
  };
  let routeLen = 0;
  for (let i = 1, prev = bez(0); i <= 48; i++) {
    const cur = bez(i / 48);
    routeLen += Math.hypot(cur.x - prev.x, cur.y - prev.y);
    prev = cur;
  }

  // 竖直方向不出画:整组太高时先挪回画内,还放不下再整体缩小
  const vTop = vertical && (extra.vTier ?? "still") === "half"; // 竖版半让档从顶部挂(top 96),其余锚点竖直居中
  const anchorCy = vTop ? 96 + (params.offsetY ?? 0) + H / 2 : (vertical ? 960 : 540) + (params.offsetY ?? 0);
  const stageH = vertical ? 1920 : 1080;
  const fitZ = H * cardScale > stageH - 48 ? (stageH - 48) / (H * cardScale) : 1;
  const halfH = (H * cardScale * fitZ) / 2;
  const shiftY = anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > stageH - 24 ? stageH - 24 - (anchorCy + halfH) : 0;

  /** 小卡在 t 时刻的位置/姿态:0~0.3 落定;蓄力(往左上回拉、后仰);起飞后沿弧线飞入并缩小 */
  const cardPose = (tt: number) => {
    const settle = hoOutCubic(hoProg(tt * spd, 0, 0.3));
    let x = P0.x;
    let y = P0.y - 10 * (1 - settle);
    let rot = 0;
    let s = hoLerp(0.94, 1, settle);
    let op = 1;
    y += Math.sin(tt * spd * Math.PI * 2 * 0.9) * 3 * (1 - hoProg(tt, T_THROW - 0.4 / spd, T_THROW)); // 呼吸浮动
    const pull = hoInOutCubic(hoProg(tt, T_CHARGE, T_THROW));
    x -= 10 * pull;
    y -= 14 * pull;
    rot = -6 * pull;
    s *= 1 + 0.04 * pull;
    if (tt >= T_THROW) {
      const f = hoInOutCubic(hoProg(tt, T_THROW, T_LAND));
      const p = bez(f);
      x = hoLerp(P0.x - 10, p.x, Math.min(1, f * 4)); // 起手衔接蓄力位
      y = hoLerp(P0.y - 14, p.y, Math.min(1, f * 4));
      if (f > 0.25) {
        x = p.x;
        y = p.y;
      }
      rot = hoLerp(-6, 14, f) - 18 * Math.sin(f * Math.PI);
      s = hoLerp(1.04, 0.3, hoInCubic(f));
      op = 1 - hoProg(f, 0.82, 1);
    }
    return { x, y, rot, s, op };
  };

  // ===== 接手方 =====
  const rin = hoProg(tl, 0, 0.42);
  const rEnter = hoOutBack(rin, 1.4);
  const rExit = exitOf(0.04);
  const catchW = hoWobble(D(T_LAND), 30, 8); // 接住时的挤压回弹
  const rScale = hoLerp(0.92, 1, rEnter) * (1 - 0.035 * catchW);
  const rx = hoLerp(-60, 0, rEnter) - 70 * rExit + 6 * catchW;
  const rOp = live ? hoClamp(rin * 2.2, 0, 1) * (1 - rExit) : 0;
  // 图标:来件前张开(放大),接住瞬间压扁再弹回
  const open = hoOutCubic(P(T_LAND, -0.24, 0.24));
  const iconS = 1 + 0.14 * open * (t < T_LAND ? 1 : 0) + (t >= T_LAND ? 0.14 * (1 - hoSpring(D(T_LAND), 26, 9)) : 0);
  const squash = hoWobble(D(T_LAND), 34, 10) * 0.18;
  const iconTf = `scale(${(iconS * (1 + squash)).toFixed(4)}, ${(iconS * (1 - squash)).toFixed(4)}) rotate(${(Math.sin(tl * 2.4) * 3 * (1 - open)).toFixed(2)}deg)`;
  const iconGlow = `0 8px 24px ${hoRgba(acc, 0.4 + 0.5 * open * (1 - P(T_LAND, 0, 0.4)))}, 0 0 0 ${(8 * open * (1 - P(T_LAND, 0, 0.2))).toFixed(2)}px ${hoRgba(acc, 0.25)}`;
  // 状态切换 + 边框闪
  const sw = P(T_LAND, 0, 0.16);
  const flash = t >= T_LAND ? Math.max(0, 1 - D(T_LAND) / 0.35) * 0.9 + 0.25 * P(T_LAND, 0, 0.1) : 0;

  // ===== 路线虚线:蓄力期间画出,飞行中被吃掉 =====
  const draw = hoOutCubic(hoProg(t, T_DRAW, T_THROW));
  const eat = hoInOutCubic(hoProg(t, T_THROW, T_LAND));
  const routeOp = live ? 0.85 * (1 - hoProg(eat, 0.7, 1)) : 0;

  // ===== 小卡 =====
  const cp = cardPose(t);
  const cExit = exitOf(0);
  const charge = hoProg(t, T_CHARGE, T_THROW);
  const cardGlowOp = 0.35 + 0.25 * Math.sin(tl * 7) * (1 - charge) + 0.65 * charge;
  // 卡上图标:持续闪烁轻摆,蓄力时转快
  const twinkle = 1 + 0.12 * Math.sin(tl * Math.PI * 2 * 1.4);
  const spin = 8 * Math.sin(tl * 2.2) * (1 - charge) + 220 * hoInCubic(charge); // 平时轻摆,蓄力时转一圈多

  // ===== 接住:涟漪 + 火花 =====
  const r1 = P(T_LAND, 0, 0.45);
  const r2 = P(T_LAND, 0.08, 0.47);
  const sp = P(T_LAND, 0, 0.38);

  // ===== 冒出的一句话 =====
  const bDt = D(T_SAY);
  const bS = bDt <= 0 ? 0 : hoSpring(bDt, 24, 11);
  const bExit = exitOf(0);
  const checkOff = 1 - hoOutCubic(P(T_SAY, 0.03, 0.17));

  const cardBody = (w: number, h: number) => ({
    position: "absolute" as const, left: 0, top: 0, width: w, height: h, boxSizing: "border-box" as const, borderRadius: 22,
  });
  const ghostOp = (i: number) => {
    const tg = t - HO_GHOSTS[i] / spd;
    if (t < T_THROW || tg < T_THROW || t > T_LAND + 0.15 / spd || !live) return null;
    const gp = cardPose(tg);
    return { gp, o: (0.5 - i * 0.14) * P(T_THROW, 0.06, 0.08) * gp.op * (1 - P(T_LAND, 0, 0.15)) };
  };

  return (
    <div
      className={`hud hofx hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的收走动作负责
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1 }}
    >
      <div
        data-fx-role="group"
        style={{
          position: "relative", width: W, height: H, fontFamily: HO_FONT, transformOrigin: "0 50%",
          transform: shiftY || fitZ < 1 ? `translateY(${(shiftY / cardScale).toFixed(2)}px) scale(${fitZ.toFixed(4)})` : undefined,
        }}
      >
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} aria-hidden>
          <path
            d={`M${P0.x} ${P0.y} C${C1.x} ${C1.y} ${C2.x} ${C2.y} ${ICON.x} ${ICON.y}`}
            fill="none" stroke={hoRgba(acc, 1)} strokeWidth={4} strokeLinecap="round"
            strokeOpacity={+routeOp.toFixed(3)} strokeDasharray={hoDash(draw * routeLen, routeLen, eat * routeLen)}
          />
          <circle
            cx={ICON.x + rx} cy={ICON.y} r={50 + 70 * hoOutCubic(r1)} fill="none" stroke={hoRgba(acc, 1)}
            strokeWidth={6 * (1 - r1) + 1} strokeOpacity={live && t >= T_LAND ? +((1 - r1) * 0.9).toFixed(3) : 0}
          />
          <circle
            cx={ICON.x + rx} cy={ICON.y} r={50 + 110 * hoOutCubic(r2)} fill="none" stroke={hoRgba(accHi, 1)}
            strokeWidth={2} strokeOpacity={live && t >= T_LAND + 0.08 / spd ? +((1 - r2) * 0.7).toFixed(3) : 0}
          />
        </svg>

        {/* 接手方 */}
        <div
          style={{
            position: "absolute", left: 0, top: 0, width: RW, height: RH, boxSizing: "border-box", borderRadius: 30,
            background: bare ? undefined : `linear-gradient(165deg, #2B231C 0%, ${HO_INK} 70%)`,
            border: bare ? "2px solid transparent" : "2px solid rgba(255,255,255,0.10)",
            boxShadow: bare ? undefined : "0 24px 56px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.07)",
            filter: bare ? BARE_SHADOW : undefined,
            transformOrigin: `78px ${RH / 2}px`,
            transform: `translate(${rx.toFixed(2)}px, ${RY}px) scale(${rScale.toFixed(4)})`,
            opacity: +rOp.toFixed(3),
          }}
        >
          <div
            style={{
              position: "absolute", left: 28, top: RH / 2 - 50, width: 100, height: 100, borderRadius: "50%",
              background: `radial-gradient(circle at 35% 30%, ${hoRgba(accLo, 1)} 0%, ${hoRgba(acc, 1)} 55%, ${hoRgba(accDark, 1)} 100%)`,
              boxShadow: iconGlow, display: "flex", alignItems: "center", justifyContent: "center", color: HO_INK, transform: iconTf,
            }}
          >
            {hoGlyphOk(targetIcon) && <HoGlyph name={targetIcon} size={60} />}
          </div>
          <div
            data-fx-role="label"
            style={{
              position: "absolute", left: 156, top: 26, color: "#fff", fontSize: nameFit.fs, fontWeight: 800,
              letterSpacing: `${0.052}em`, lineHeight: `${nameLH.toFixed(1)}px`, whiteSpace: "nowrap",
            }}
          >
            {nameFit.lines.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
          {statusLines > 0 && (
            <div
              style={{
                position: "absolute", left: 158, top: 26 + nameFit.lines.length * nameLH + 2, height: statusH,
                fontSize: sFs, fontWeight: 600, letterSpacing: "0.04em", lineHeight: `${sLH}px`, whiteSpace: "nowrap",
              }}
            >
              {waitText && (
                <span style={{ position: "absolute", left: 0, top: 0, color: bare ? "rgba(255,255,255,0.88)" : "rgba(255,255,255,0.55)", opacity: 1 - sw, transform: `translateY(${(-14 * sw).toFixed(2)}px)` }}>
                  <span style={{ position: "absolute", left: 0, top: (sLH - 10) / 2, width: 10, height: 10, borderRadius: "50%", background: bare ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.4)" }} />
                  {waitFit.lines.map((l, i) => (
                    <div key={i} style={{ paddingLeft: 20 }}>{l}</div>
                  ))}
                </span>
              )}
              {gotText && (
                <span style={{ position: "absolute", left: 0, top: 0, color: hoRgba(accHi, 1), opacity: sw, transform: `translateY(${(14 * (1 - sw)).toFixed(2)}px)` }}>
                  <span style={{ position: "absolute", left: 0, top: (sLH - 10) / 2, width: 10, height: 10, borderRadius: "50%", background: hoRgba(acc, 1) }} />
                  {gotFit.lines.map((l, i) => (
                    <div key={i} style={{ paddingLeft: 20 }}>{l}</div>
                  ))}
                </span>
              )}
            </div>
          )}
          <div
            style={{
              position: "absolute", inset: -2, borderRadius: 30, border: `3px solid ${hoRgba(acc, 1)}`,
              boxShadow: `0 0 36px ${hoRgba(acc, 0.7)}`, opacity: +flash.toFixed(3), pointerEvents: "none",
            }}
          />
        </div>

        {/* 拖尾残影 */}
        {HO_GHOSTS.map((_, i) => {
          const g = ghostOp(i);
          return (
            <div
              key={i}
              style={{
                ...cardBody(CW, CH),
                background: bare ? undefined : "rgba(20,17,14,0.55)",
                border: `2px solid ${hoRgba(acc, 0.9)}`,
                transformOrigin: "50% 50%",
                transform: g ? `translate(${(g.gp.x - CW / 2).toFixed(2)}px, ${(g.gp.y - CH / 2).toFixed(2)}px) rotate(${g.gp.rot.toFixed(2)}deg) scale(${(cp.s * (1 - 0.08 * (i + 1))).toFixed(4)})` : undefined,
                opacity: g ? +Math.max(0, g.o).toFixed(3) : 0,
              }}
            />
          );
        })}

        {/* 火花 */}
        {HO_SPARK_ANG.map((ang, i) => {
          const a = (ang * Math.PI) / 180;
          const d = 64 + 62 * hoOutCubic(sp) * (i % 2 ? 0.75 : 1);
          return (
            <div
              key={i}
              style={{
                position: "absolute", left: 0, top: 0, width: 12, height: 12, borderRadius: 6, background: hoRgba(accHi, 1),
                transform: `translate(${(ICON.x + rx + Math.cos(a) * d - 6).toFixed(2)}px, ${(ICON.y + Math.sin(a) * d - 6).toFixed(2)}px) scale(${(1 - sp).toFixed(4)})`,
                opacity: live && t >= T_LAND ? +(1 - sp).toFixed(3) : 0,
              }}
            />
          );
        })}

        {/* 被交出去的小卡 */}
        <div
          data-fx-role="label"
          style={{
            ...cardBody(CW, CH),
            display: "flex", alignItems: "center", gap: 18, padding: "0 30px 0 26px",
            background: bare ? undefined : `linear-gradient(160deg, #2A221B 0%, ${HO_INK} 100%)`,
            border: `2px solid ${hoRgba(acc, 0.55)}`,
            boxShadow: bare ? undefined : "0 18px 40px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)",
            filter: bare ? BARE_SHADOW : undefined,
            color: "#fff", fontSize: itemFit.fs, fontWeight: 800, letterSpacing: "0.042em",
            transformOrigin: "50% 50%",
            transform: `translate(${(cp.x - CW / 2 - 70 * cExit).toFixed(2)}px, ${(cp.y - CH / 2).toFixed(2)}px) rotate(${cp.rot.toFixed(2)}deg) scale(${cp.s.toFixed(4)})`,
            opacity: live ? +(cp.op * (1 - cExit)).toFixed(3) : 0,
          }}
        >
          <div
            style={{
              position: "absolute", inset: -2, borderRadius: 22, pointerEvents: "none",
              boxShadow: `0 0 28px 2px ${hoRgba(acc, 0.55)}`, opacity: +cardGlowOp.toFixed(3),
            }}
          />
          {showIcon && (
            // 图标:持续闪烁,蓄力时转快(任何图标名同一套动法)
            <span style={{ display: "inline-flex", flex: "none", width: 52, justifyContent: "center", color: hoRgba(acc, 1), transform: `rotate(${spin.toFixed(2)}deg) scale(${twinkle.toFixed(3)})` }}>
              <HoGlyph name={itemIcon} size={52} />
            </span>
          )}
          <div style={{ position: "relative", lineHeight: `${itemLH.toFixed(1)}px`, whiteSpace: "nowrap" }}>
            {itemFit.lines.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        </div>

        {/* 冒出的一句话 */}
        {hasDone && (
          <div
            data-fx-role="label"
            style={{
              position: "absolute", left: 0, top: 0, height: BH, boxSizing: "border-box", padding: "0 34px",
              display: "flex", alignItems: "center", gap: 14, borderRadius: 24, background: hoRgba(acc, 1),
              boxShadow: "0 18px 40px rgba(0,0,0,0.4), 0 0 0 2px rgba(255,255,255,0.12) inset",
              color: HO_INK, fontSize: doneFit.fs, fontWeight: 900, letterSpacing: "0.071em", whiteSpace: "nowrap",
              transformOrigin: "54px -14px",
              transform: `translate(${(BX - 70 * bExit).toFixed(2)}px, ${(BY + 18 * (1 - Math.min(1, bS))).toFixed(2)}px) scale(${Math.max(0, 0.55 + 0.45 * bS).toFixed(4)})`,
              opacity: live && bDt > 0 ? +(hoClamp(bDt / 0.06, 0, 1) * (1 - bExit)).toFixed(3) : 0,
            }}
          >
            <div
              style={{
                position: "absolute", left: 40, top: -16, width: 0, height: 0,
                borderLeft: "14px solid transparent", borderRight: "14px solid transparent", borderBottom: `18px solid ${hoRgba(acc, 1)}`,
              }}
            />
            <svg width={40} height={40} viewBox="0 0 40 40" fill="none" stroke={HO_INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }} aria-hidden>
              <path d="M8 21l8 8 16-17" pathLength={1} strokeDasharray="1 1" strokeDashoffset={+checkOff.toFixed(3)} />
            </svg>
            <div style={{ lineHeight: `${bLH.toFixed(1)}px` }}>
              {doneFit.lines.map((l, i) => (
                <div key={i}>{l}</div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function HandOff(props: EffectProps<HandOffParams>) {
  return useEmph() === "plate" ? <HandOffPlate {...props} /> : <HandOffClassic {...props} />;
}

export const handOffDef: EffectDef<HandOffParams> = {
  id: "hand-off",
  addedAt: "2026-09-30",
  vTier: "half",

  name: "HandOff",
  description: "交给它 · 一张卡沿弧线飞进接手方,接手方亮一圈冒出「✓ 做好了」",
  tags: ["聚散飞行"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    item: "任务",
    itemIcon: "sparkle",
    target: "AI",
    targetIcon: "brain",
    done: "搞定",
    waitText: "等你交接",
    gotText: "已接住，开工",
    times: "0.6|1.3",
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
        { label: "左列", value: "left" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "item", label: "交出去的卡上写什么", type: "text" },
    { key: "itemIcon", label: "卡上图标(矢量名,空=无)", type: "text" },
    { key: "target", label: "接手方", type: "text" },
    { key: "targetIcon", label: "接手方图标(矢量名)", type: "text" },
    { key: "done", label: "做完冒出的一句", type: "text" },
    { key: "waitText", label: "接手方等着时的小字(精修版,空=不显示)", type: "text" },
    { key: "gotText", label: "接住后翻成的小字(精修版,空=不显示)", type: "text" },
    { key: "times", label: "卡点秒:起飞|做好(| 分隔)", type: "text" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: HandOff,
};
