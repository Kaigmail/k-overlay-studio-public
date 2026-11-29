import type { EffectDef, EffectProps } from "../types";
import { easeOutExpo, useEnter } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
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
import { ACT_ZH, BONES, impactAt, LOOP_MS, lerpPoseFollow, normAct, POSES, poseAt, squash, withAnticipation } from "./stickPoses";
import type { Pose } from "./stickPoses";
import { PROP_ALIAS, PROPS, propXY } from "./stickProps";

export interface StickFallParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** 剧本:一行一拍「秒|动作[+道具]」 */
  acts: string;
  /** 背景场景 */
  scene: "none" | "pile" | "track";
  /** 场景标签(mono 小字) */
  label: string;
  /** 素材堆堆到多少块 */
  pileMax?: number;
  /** 成功徽章:到点在小人肩头"啵"地弹出(打磨完成/达成了)。留空 = 不要 */
  badgeIcon?: string;
  /** 徽章旁的短字(可空) */
  badgeText?: string;
  /** 徽章弹出秒(相对卡片 start,卡点) */
  badgeAt?: number;
  /** 精修版:眉题(小字,留空不显示) */
  plateKicker?: string;
  /** 精修版:主字(开场时的状态) */
  plateTitle?: string;
  /** 精修版:结论字(最后一拍砸下来替换主字;留空 = 不换) */
  plateEnd?: string;
  /** 精修版:底部能量条名字(留空 = 不要能量条) */
  plateMeter?: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

/** 这些动作不写道具时自动带上 —— 没有道具就不成立 */
// 这几个动作不配道具就不成立(坐的椅子不在这:它跟坐姿绑定,不占道具槽)
const AUTO_PROP: Record<string, string> = { shoot: "camera", carry: "box", push: "rock" };

/** 切拍缓动:反向蓄力 → 缓入缓出 */
const BEAT_EASE = withAnticipation(easeOutExpo);

type Beat = { at: number; act: string; prop: string };

/** 剧本文本 → 拍子表。一行一拍:「秒|动作」或「秒|动作+道具」 */
function parseActs(src: string): Beat[] {
  const out: Beat[] = [];
  for (const line of (src ?? "").split("\n")) {
    const [tRaw, bodyRaw] = line.split("|");
    const at = parseFloat((tRaw ?? "").trim());
    if (!Number.isFinite(at)) continue;
    const [actRaw, propRaw] = (bodyRaw ?? "").split("+");
    const act = normAct(actRaw ?? "");
    if (!act) continue;
    const p = (propRaw ?? "").trim();
    const prop = p ? (PROP_ALIAS[p] ?? p) : (AUTO_PROP[act] ?? "");
    out.push({ at, act, prop });
  }
  return out.sort((a, b) => a.at - b.at);
}

const stroke = "var(--hud-ink)";

function StickFallClassic({ params, playToken }: EffectProps<StickFallParams>) {
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as unknown as { __t?: number; __start?: number }, playToken);
  const { label, accent, position, scene } = params;
  const tNow = useCardElapsed(params, playToken);
  // 成功徽章:弹出用回弹缓出,由时间轴直算(导出逐帧可复现)
  const bIcon = (params.badgeIcon ?? "").trim();
  const bAt = params.badgeAt ?? 0;
  const bp = Math.max(0, Math.min(1, (tNow - bAt) / 0.42));
  const bq = bp - 1;
  const bE = bIcon ? 1 + 2.70158 * bq * bq * bq + 1.70158 * bq * bq : 0;

  const beats = parseActs(params.acts);
  const script: Beat[] = beats.length ? beats : [{ at: 0, act: "stand", prop: "" }];

  // 当前演到第几拍
  let i = 0;
  for (let k = 0; k < script.length; k++) if (elapsed >= script[k].at) i = k;
  const cur = script[i];
  const prevAct = i > 0 ? script[i - 1].act : "stand";

  // 循环相位:正弦来回,每个动作有自己的节奏
  const loopMs = LOOP_MS[cur.act] ?? 520;
  const ph = (Math.sin((elapsed * 1000 * Math.PI) / loopMs) + 1) / 2;
  // 上一拍取固定帧(不跟着相位动),否则切拍瞬间会抖
  const from = POSES[prevAct] ?? POSES[prevAct + "A"] ?? POSES.stand;
  // 切拍:先反向蓄力再出发(第 2 条 预备动作),各关节按自己的滞后独立缓动,
  // 躯干先到位、手脚最后停(第 5 条 跟随与重叠),落地/起跳再压一下(第 1 条 挤压拉伸)
  const beatU = (elapsed - cur.at) / 0.6;
  const pose = squash(
    lerpPoseFollow(from, poseAt(cur.act, ph), beatU, BEAT_EASE),
    impactAt(cur.act, beatU),
  );

  // 素材堆:在第一拍到第二拍之间一块块堆起来
  const pileMax = params.pileMax ?? 18;
  const pileEnd = Math.max(0.4, (script[1]?.at ?? 3) - script[0].at);
  const pileN = Math.min(pileMax, Math.floor((elapsed / pileEnd) * pileMax) + 1);
  const COLS = 3;
  const BW = 30;
  const BH = 17;

  const prop = PROPS[cur.prop];
  // 坐着就得有地方坐 —— 椅子跟姿势走,不跟道具抢槽位
  const sitting = cur.act === "sit" && cur.prop !== "chair";
  const [px, py] = prop ? propXY(prop.anchor, pose) : [0, 0];
  const L = (a: string, b: string) => (
    <line key={a + b} x1={pose[a][0]} y1={pose[a][1]} x2={pose[b][0]} y2={pose[b][1]} />
  );

  return (
    <div
      className={`hud stk hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="stk-wrap">
        {bIcon && (
          <div
            className="stk-ok"
            style={{ opacity: Math.max(0, Math.min(1, bp * 1.6)), transform: `scale(${Math.max(0, bE)})` }}
          >
            <span className="stk-ok-mark">
              {hasVecIcon(bIcon) ? <VecIcon name={bIcon} size={34} /> : <b>{bIcon}</b>}
            </span>
            {params.badgeText && <span className="stk-ok-tx">{params.badgeText}</span>}
          </div>
        )}
        {scene === "pile" && (
          <div className="stk-pile">
            <div className="stk-lb" data-small-text="label">{label}</div>
            <div className="stk-blocks" style={{ width: COLS * (BW + 5) }}>
              {Array.from({ length: pileN }).map((_, n) => (
                <div
                  key={n}
                  data-fx-role="group" className="stk-blk"
                  style={{ width: BW, height: BH, transform: `rotate(${((n * 37) % 7) - 3}deg)` }}
                >
                  ▸
                </div>
              ))}
            </div>
          </div>
        )}
        <svg className="stk-man" viewBox="60 10 180 214" width="230" height="273">
          {sitting && PROPS.chair.draw(0, 0)}
          {prop?.behind && prop.draw(px, py)}
          {/* 地面 */}
          <line x1="66" y1="212" x2="234" y2="212" stroke="var(--hud-faint)" strokeWidth="3" strokeLinecap="round" />
          {/* 赛道:地面标记向左滚,表示人在往前跑 */}
          {scene === "track" && (
            <g stroke="var(--hud-faint)" strokeWidth="4" strokeLinecap="round" opacity="0.75">
              {Array.from({ length: 8 }).map((_, n) => {
                // 周期 156 = 地面线可用宽度,标记末端(+9)刚好不越过右端 234
                const x = 66 + ((((n * 19.5 - elapsed * 96) % 156) + 156) % 156);
                return <line key={n} x1={x} y1={219} x2={x + 9} y2={219} />;
              })}
            </g>
          )}
          <g stroke={stroke} strokeWidth="7" strokeLinecap="round" fill="none">
            <circle cx={pose.head[0]} cy={pose.head[1]} r={16} fill="none" />
            {BONES.map(([a, b]) => L(a, b))}
          </g>
          {prop && !prop.behind && prop.draw(px, py)}
        </svg>
        {scene === "track" && label && <div className="stk-lb stk-lb--free" data-small-text="label">{label}</div>}
      </div>
    </div>
  );
}

// ───────────────────────── 精修版(醒目:垫底板 / 新动效·无底板) ─────────────────────────
// 深色小舞台 + 眉题/主字/结论字 + 体力条;火柴人沿用 stickPoses 的关节表(同一套关节、骨头、长度比例)。
// 剧本里出现「(站→)走→躺平/趴/摔」这一串时,逐拍照搬原作的角色表演:
// 站立喘气 → 下蹲蓄力 → 驼背拖步甩汗 → 停下仰头吸气 → 膝软坐地后仰倒(加速)→ 着地压扁回弹、头晚一拍磕地、
// 手竖起再软摔弹两下。表演用关节角度驱动(正向运动学),骨头长度天然钉死;其余动作照旧走姿势表 + 跟随插值。

const SF_DW = 580; // 舞台设计宽(左锚点 120 + 580 = 700,正好到人脸线)
const SF_PH = 540; // 舞台设计高(标题一行时)
const SF_GY = 452; // 地面线在舞台里的 y(标题一行时)
const SF_K = 1.645; // 姿势坐标 → 舞台像素(站高 ≈ 原作 278px)
const SF_Q = 1.7; // 原作骨架像素 / 姿势坐标(按腿长比),用来换算原作的位移量
const SF_STRIDE = 170 / SF_Q; // 每个步态周期前进多少(姿势坐标)
const SF_PER = 0.68; // 步态周期(秒)
const SF_G = 212; // 姿势坐标里的地面线(与姿势表一致)
const SF_COLLAPSE = new Set(["flop", "lie", "fall"]);

const sfProg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
const sfSst = (a: number, b: number, t: number) => {
  const u = sfProg(t, a, b);
  return u * u * (3 - 2 * u);
};
const SFE = {
  lin: (u: number) => u,
  io: (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  out: (u: number) => 1 - Math.pow(1 - u, 3),
  in: (u: number) => u * u,
};
type SfKey = [number, number, keyof typeof SFE] | [number, number];
/** 关键帧轨道:缓动作用在「到达这一帧」的那一段(原作 tr 原样) */
function sfTr(keys: SfKey[], t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t <= k[0]) {
      const p = keys[i - 1];
      const u = (t - p[0]) / (k[0] - p[0]);
      return p[1] + (k[1] - p[1]) * SFE[k[2] ?? "io"](u);
    }
  }
  return keys[keys.length - 1][1];
}
const sfR = (d: number) => (d * Math.PI) / 180;

/* 原作的关节轨道(秒是原作时间轴:0.87 开始走、2.036 躺平这一拍;下面按参数里的拍子重映射)。
 * L = 远侧肢体(画淡),R = 近侧。角度 0 = 竖直向下,正 = 朝前。x 单位是原作骨架像素。 */
const SF_T: Record<string, SfKey[]> = {
  x: [[0, 140], [0.62, 140], [0.8, 133], [0.87, 136], [1.92, 136], [2.08, 139], [2.24, 132], [2.42, 46, "in"], [2.6, 34, "out"]],
  torso: [[0, 3], [0.62, 3], [0.8, -5], [0.95, 8, "out"], [1.25, 12], [1.88, 12], [1.98, 6, "out"], [2.08, -4], [2.22, 12, "in"], [2.42, -22], [2.58, -84, "in"], [2.66, -77, "out"], [2.78, -80]],
  neck: [[0, 6], [0.62, 6], [0.8, 0], [0.95, 4], [1.35, 14], [1.88, 14], [2.08, -18], [2.24, 22, "out"], [2.42, 30], [2.58, 24, "in"], [2.64, -12, "out"], [2.74, 4], [2.86, 0]],
  lT: [[0, 3], [0.62, 3], [0.8, 10], [0.95, 0, "out"], [1.92, 0], [2.08, 2], [2.24, 42, "in"], [2.42, 130], [2.58, 150, "out"], [2.72, 92, "in"], [2.8, 100, "out"], [2.92, 90]],
  lK: [[0, 4], [0.62, 4], [0.8, 20], [0.95, 6, "out"], [1.92, 6], [2.08, 0], [2.24, 84, "in"], [2.42, 90], [2.58, 40, "out"], [2.72, 4, "in"], [2.8, 10, "out"], [2.92, 0]],
  rT: [[0, -3], [0.62, -3], [0.8, 6], [0.95, 0, "out"], [1.92, 0], [2.08, -2], [2.24, 46, "in"], [2.42, 138], [2.58, 158, "out"], [2.72, 116, "in"], [2.8, 126, "out"], [2.92, 120]],
  rK: [[0, 4], [0.62, 4], [0.8, 18], [0.95, 6, "out"], [1.92, 6], [2.08, 0], [2.24, 92, "in"], [2.42, 92], [2.58, 70, "out"], [2.72, 56, "in"], [2.8, 64, "out"], [2.92, 60]],
  lU: [[0, -4], [0.62, -4], [0.8, -18], [0.95, -2, "out"], [1.92, -2], [2.08, 14], [2.24, -12, "out"], [2.42, 70], [2.58, 150, "in"], [2.66, 172, "out"], [2.78, 156], [2.88, 160]],
  lE: [[0, 12], [0.8, 24], [0.95, 22], [1.92, 22], [2.08, 30], [2.24, 6], [2.42, 20], [2.58, -10], [2.7, 12, "out"], [2.88, 5]],
  rU: [[0, 6], [0.62, 6], [0.8, -12], [0.95, 4, "out"], [1.92, 4], [2.08, 24], [2.24, -8, "out"], [2.42, 90], [2.62, 250, "out"], [2.76, 246], [2.86, 253], [2.98, 152, "in"], [3.06, 167, "out"], [3.16, 160]],
  rE: [[0, 10], [0.8, 22], [0.95, 20], [1.92, 20], [2.08, 26], [2.24, 4], [2.42, 30], [2.62, 8], [2.78, 16], [2.98, -6, "in"], [3.06, 10, "out"], [3.16, 5]],
  sy: [[0, 1], [0.62, 1], [0.8, 0.96], [0.92, 1.03, "out"], [1.05, 1], [1.92, 1], [2.08, 1.05], [2.24, 0.95, "in"], [2.42, 1, "out"], [2.57, 1], [2.6, 0.86, "out"], [2.7, 1.03, "out"], [2.8, 1]],
};
const SF_WALK0 = 0.87; // 原作开始走
const SF_FLOP0 = 2.036; // 原作「躺平」这一拍
const SF_IMPACT = 2.58 - SF_FLOP0; // 躺平这一拍之后多久着地

/** 骨头长度直接取姿势表的站姿 —— 和经典版同一副骨架 */
const sfSeg = (a: string, b: string) => Math.hypot(POSES.stand[a][0] - POSES.stand[b][0], POSES.stand[a][1] - POSES.stand[b][1]);
const SF_RIG = {
  torso: sfSeg("neck", "hip"),
  head: sfSeg("head", "neck"),
  ua: (sfSeg("elL", "neck") + sfSeg("elR", "neck")) / 2,
  fa: (sfSeg("haL", "elL") + sfSeg("haR", "elR")) / 2,
  th: (sfSeg("knL", "hip") + sfSeg("knR", "hip")) / 2,
  sh: (sfSeg("ftL", "knL") + sfSeg("ftR", "knR")) / 2,
};

/** 一段「(站→)走→躺平」表演的时间锚点:全部来自剧本参数 */
type SfRun = { walkAt: number; flopAt: number; wEnd: number; k: number };

function sfRamp(c: SfRun, t: number) {
  return sfSst(c.walkAt, c.walkAt + 0.15, t) * (Number.isFinite(c.wEnd) ? 1 - sfSst(c.wEnd - 0.17, c.wEnd, t) : 1);
}
/** 走了几个周期:固定步数积分(导出逐帧确定) */
function sfWalkS(c: SfRun, t: number) {
  if (t <= c.walkAt) return 0;
  const te = Math.min(t, c.wEnd, c.walkAt + 30);
  const n = 240;
  const h = (te - c.walkAt) / n;
  if (!(h > 0)) return 0;
  let s = 0;
  for (let i = 0; i < n; i++) s += sfRamp(c, c.walkAt + (i + 0.5) * h) * h;
  return s / SF_PER;
}
/** 卡片时间 → 原作时间:走之前对齐「开始走」,停步之后对齐「躺平」,中间那段原作本来就是匀速走着的 */
function sfTau(c: SfRun, t: number) {
  return t < c.flopAt - 0.16 ? Math.min(t - c.walkAt + SF_WALK0, 1.6) : t - c.flopAt + SF_FLOP0;
}
const sfDir = (a: number, L: number): [number, number] => [L * Math.sin(sfR(a)), L * Math.cos(sfR(a))];

/** 表演姿势(姿势坐标)+ 当刻的挤压量 */
function sfPerf(c: SfRun, t: number): { pose: Pose; sy: number } {
  const tau = sfTau(c, t);
  const p: Record<string, number> = {};
  for (const k in SF_T) p[k] = sfTr(SF_T[k], tau);
  const a = sfRamp(c, t);
  const s = sfWalkS(c, t);
  const ph = 2 * Math.PI * s;
  // 站着时的喘气(一迈步就淡掉)
  const idle = 1 - sfSst(0.6, 0.8, tau);
  p.torso += idle * 1.4 * Math.sin((2 * Math.PI * t) / 1.5);
  p.neck += idle * 2 * Math.sin((2 * Math.PI * t) / 1.5 - 0.6);
  // 步态叠加:大腿前后摆、膝盖抬脚、手臂反向摆、躯干一步一颠、头跟着点
  p.lT += a * 20 * Math.sin(ph);
  p.rT -= a * 20 * Math.sin(ph);
  p.lK += a * 42 * Math.pow(Math.max(0, Math.cos(ph)), 1.3);
  p.rK += a * 42 * Math.pow(Math.max(0, -Math.cos(ph)), 1.3);
  p.lU -= a * 20 * Math.sin(ph - 0.35);
  p.rU += a * 20 * Math.sin(ph - 0.35);
  p.lE += a * 10 * Math.sin(ph - 0.9);
  p.rE -= a * 10 * Math.sin(ph - 0.9);
  p.torso += a * 2.2 * Math.cos(2 * ph);
  p.neck += a * 4 * Math.sin(2 * ph - 0.7);
  const x = 150 + (p.x - 140) / SF_Q + SF_STRIDE * s * c.k;
  // 正向运动学:胯高由两条腿实时算出,所以走路起伏、下蹲、坐地都贴地
  const leg = (th: number, kn: number) => {
    const k1 = sfDir(th, SF_RIG.th);
    const f1 = sfDir(th - kn, SF_RIG.sh);
    return { k1, f1, drop: k1[1] + f1[1] };
  };
  const L = leg(p.lT, p.lK);
  const Rr = leg(p.rT, p.rK);
  const H = Math.max(7 / SF_Q, L.drop, Rr.drop);
  const hip: [number, number] = [x, SF_G - H];
  const neck: [number, number] = [hip[0] + SF_RIG.torso * Math.sin(sfR(p.torso)), hip[1] - SF_RIG.torso * Math.cos(sfR(p.torso))];
  const ha = p.torso + p.neck;
  const head: [number, number] = [neck[0] + SF_RIG.head * Math.sin(sfR(ha)), neck[1] - SF_RIG.head * Math.cos(sfR(ha))];
  const arm = (u: number, e: number): [[number, number], [number, number]] => {
    const g = p.torso + u;
    const el = sfDir(g, SF_RIG.ua);
    const hn = sfDir(g + e, SF_RIG.fa);
    return [[neck[0] + el[0], neck[1] + el[1]], [neck[0] + el[0] + hn[0], neck[1] + el[1] + hn[1]]];
  };
  const [elL, haL] = arm(p.lU, p.lE);
  const [elR, haR] = arm(p.rU, p.rE);
  return {
    pose: {
      head, neck, hip, elL, haL, elR, haR,
      knL: [hip[0] + L.k1[0], hip[1] + L.k1[1]], ftL: [hip[0] + L.k1[0] + L.f1[0], hip[1] + L.k1[1] + L.f1[1]],
      knR: [hip[0] + Rr.k1[0], hip[1] + Rr.k1[1]], ftR: [hip[0] + Rr.k1[0] + Rr.f1[0], hip[1] + Rr.k1[1] + Rr.f1[1]],
    },
    sy: p.sy,
  };
}

/** 挤压(绕地面线):只压不拉,横向补偿只补到「没有一根骨头变长」为止。
 *  拉伸那几拍(原作 sy>1)不做 —— 竖直缩放会把骨头拉长。 */
function sfSquash(p: Pose, sy: number): Pose {
  if (!(sy < 1)) return p;
  let sx2 = Math.pow(1 + (1 - sy) * 0.75, 2);
  for (const [a, b] of [...BONES, ["neck", "head"] as [string, string]]) {
    const dx = p[a][0] - p[b][0];
    const dy = p[a][1] - p[b][1];
    if (Math.abs(dx) > 1e-6) sx2 = Math.min(sx2, 1 + (dy * dy * (1 - sy * sy)) / (dx * dx));
  }
  const sx = Math.sqrt(Math.max(1, sx2));
  const cx = p.hip[0];
  const out: Pose = {};
  for (const k of Object.keys(p)) out[k] = [cx + (p[k][0] - cx) * sx, SF_G - (SF_G - p[k][1]) * sy];
  return out;
}
const sfShiftX = (p: Pose, dx: number): Pose => {
  if (!dx) return p;
  const out: Pose = {};
  for (const k of Object.keys(p)) out[k] = [p[k][0] + dx, p[k][1]];
  return out;
};

/* ── 文字排版:先换行(不拆英文词、行首不放标点),最多两行,放不下再缩字号 ── */
const SF_CJK = /[⺀-鿿豈-﫿＀-￯　-〿]/;
const SF_NOHEAD = /[，。、！？：；,.!?:;…）)」』”’》]/;
const sfCw = (c: string, fs: number, ls: number) => (SF_CJK.test(c) ? fs : c === " " ? fs * 0.3 : fs * 0.6) + ls;
function sfWrap(s: string, fs: number, ls: number, avail: number): string[][] {
  const toks: string[][] = [];
  for (const c of Array.from(s)) {
    const last = toks[toks.length - 1];
    if (last && SF_NOHEAD.test(c)) last.push(c);
    else if (last && /[A-Za-z0-9'\-]/.test(c) && /[A-Za-z0-9'\-]/.test(last[last.length - 1])) last.push(c);
    else toks.push([c]);
  }
  const lines: string[][] = [[]];
  let w = 0;
  for (const tk of toks) {
    const tw = tk.reduce((a, c) => a + sfCw(c, fs, ls), 0);
    let cur = lines[lines.length - 1];
    if (cur.length && w + tw > avail) {
      cur = [];
      lines.push(cur);
      w = 0;
      if (tk[0] === " ") continue;
    }
    if (tw > avail) {
      // 单个词比一行还长:只能按字拆
      for (const c of tk) {
        const cw = sfCw(c, fs, ls);
        if (cur.length && w + cw > avail) {
          cur = [];
          lines.push(cur);
          w = 0;
        }
        cur.push(c);
        w += cw;
      }
    } else {
      cur.push(...tk);
      w += tw;
    }
  }
  return lines.filter((l) => l.length);
}
function sfFit(s: string, fs0: number, fsMin: number, ls0: number, avail: number) {
  const txt = (s ?? "").trim();
  if (!txt) return null;
  for (let fs = fs0; fs >= fsMin; fs -= 2) {
    const ls = (ls0 * fs) / fs0;
    const lines = sfWrap(txt, fs, ls, avail);
    if (lines.length <= 2) return { fs, ls, lines };
  }
  const ls = (ls0 * fsMin) / fs0;
  return { fs: fsMin, ls, lines: sfWrap(txt, fsMin, ls, avail) };
}

/** 卡(缩放前)最大宽:人脸线按默认大小、默认位置算;出画按真实 scale / offset 算(离边 48) */
function sfMaxW(vertical: boolean, position: string, scale: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const M = 48;
  const edge = 120; // .hud-anchor 左右锚点离边 120px
  const within = (s: number, off: number, limit: number) => {
    const ss = Math.max(0.2, s);
    if (position === "center") return (SW - 2 * limit - 2 * Math.abs(off)) / ss; // 居中从中心缩放
    if (position === "right") return (SW - edge + off - limit) / ss; // 右锚点从右缘缩放,只往左长
    return (SW - limit - edge - off) / ss; // 左锚点从左缘缩放
  };
  if (position === "center") return within(scale, ox, M);
  const face = vertical ? M : SW - 700; // 横版人脸线 x≈700(右锚点对称到 1220)
  return Math.min(within(vertical ? scale : 1, 0, face), within(scale, ox, M));
}

function sfAccentRgb(accent: string): [number, number, number] {
  // 绿色照原作的荧光绿,其余取色盘近似色
  const hex = accent === "green" ? "#4BE38A" : /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : ACCENT_SWATCH[accent] ?? "#4BE38A";
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const SF_DROP = "M0,-9 C4,-3 6,1 6,4 A6,6 0 0 1 -6,4 C-6,1 -4,-3 0,-9Z";

function StickFallPlate({ params, playToken }: EffectProps<StickFallParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色舞台底、内描边和地面辉光,字和小人靠投影托住;暗字调亮
  const ratio = useStageRatio();
  const vertical = ratio === "v";
  const ex = params as StickFallParams & { scale?: number; __scale?: number; __start?: number; __end?: number; vTier?: string };
  const t0 = useCardElapsed(params, playToken);
  const DUR = typeof ex.__end === "number" ? Math.max(0, ex.__end - (ex.__start ?? 0)) : Infinity;
  const spd = usePlateSpeed(); // 动画速度:卡点秒数不动,卡点之后的动作按它加快(走路那一段是匀速移动,不加速)
  const t = Math.min(DUR, t0);
  // 以锚点 a 为起点:s~e 秒(按 1 倍速写,自动除以速度)
  const Q = (a: number, s: number, e: number) => sfProg(t, a + s / spd, a + e / spd);
  const { position, accent, scene, label } = params;
  const acc = sfAccentRgb(accent);
  const A = (a: number) => `rgba(${acc[0]},${acc[1]},${acc[2]},${a})`;
  const INK = "#EEF4F0";
  const dimInk = (a: number) => `rgba(238,244,240,${a})`;

  // ── 剧本 ──
  const beats = parseActs(params.acts);
  const script: Beat[] = beats.length ? beats : [{ at: 0, act: "stand", prop: "" }];
  const n = script.length;
  let ci = 0;
  for (let k = 0; k < n; k++) if (t >= script[k].at) ci = k;
  const cur = script[ci];

  /** 这一拍是否走原作表演(返回走路那一拍的下标),否则 -1 */
  const runOf = (i: number) => {
    const a = script[i].act;
    if (a === "walk") return i;
    if (SF_COLLAPSE.has(a) && i > 0 && script[i - 1].act === "walk") return i - 1;
    if (a === "stand" && script[i + 1]?.act === "walk") return i + 1;
    return -1;
  };
  const hasWalk = script.some((b) => b.act === "walk");
  const track = scene === "track";
  const pile = scene === "pile";

  // ── 舞台排版:标题换行时舞台往下长 ──
  const kick = sfFit(params.plateKicker ?? "", 25, 18, 4, SF_DW - 80 - 22);
  const tA = sfFit(params.plateTitle ?? "", 68, 44, 6, SF_DW - 76);
  const tBraw = sfFit(params.plateEnd ?? "", 68, 44, 6, SF_DW - 76);
  const kLH = kick ? kick.fs * 1.3 : 0;
  const titleTop = kick ? 74 + (kick.lines.length - 1) * kLH : 40;
  const tH = (f: ReturnType<typeof sfFit>) => (f ? (f.lines.length === 1 ? f.fs : f.lines.length * f.fs * 1.08) : 0);
  const titleBottom = tA || tBraw ? titleTop + Math.max(tH(tA), tH(tBraw)) : 0;
  const dy = Math.max(0, titleBottom - 142);
  const GYp = SF_GY + dy;
  const PH = SF_PH + dy;
  const meter = (params.plateMeter ?? "").trim();

  // 小人的落脚点:有走路时从左边出发往右走,否则站在舞台中间(素材堆让出右边)
  const pileCols = 3;
  const pBW = 38;
  const pBH = 22;
  const pileLeft = SF_DW - 40 - pileCols * (pBW + 6);
  const BX = hasWalk ? 131 : pile ? 200 : 290;
  const maxHip = pile ? pileLeft - 80 : SF_DW - 150;
  const P = (q: [number, number]): [number, number] => [BX + (q[0] - 150) * SF_K, GYp + (q[1] - SF_G) * SF_K];

  const runs = new Map<number, SfRun>();
  const runCtx = (w: number): SfRun => {
    const hit = runs.get(w);
    if (hit) return hit;
    const walkAt = script[w].at;
    const nx = script[w + 1];
    const flopAt = nx && SF_COLLAPSE.has(nx.act) ? nx.at : Infinity;
    const wEnd = nx ? (Number.isFinite(flopAt) ? flopAt - 0.086 : nx.at) : Infinity;
    const c: SfRun = { walkAt, flopAt, wEnd, k: 1 };
    // 走得久也不走出舞台:总路程超出就缩小步幅;赛道背景原地走、让地面往后滚
    const sTot = sfWalkS(c, Math.min(wEnd, DUR, walkAt + 4));
    const cap = (maxHip - BX) / SF_K;
    c.k = track ? 0 : sTot > 0 ? Math.min(1, cap / (SF_STRIDE * sTot)) : 1;
    runs.set(w, c);
    return c;
  };

  const memo = new Map<string, { pose: Pose; xs: number }>();
  /** 第 i 拍在 t 时的姿势;换拍时从上一拍在换拍那刻的样子跟随插值过来(躯干先到、手脚后停,骨长钉住) */
  const beatPose = (i: number, tt: number): { pose: Pose; xs: number } => {
    const key = i + "@" + tt;
    const hit = memo.get(key);
    if (hit) return hit;
    const b = script[i];
    const w = runOf(i);
    let res: { pose: Pose; xs: number };
    const sameRun = i > 0 && w >= 0 && runOf(i - 1) === w;
    // 本拍内的动作按速度加快(走路那一段保持原速:它是两个卡点之间的匀速移动)
    const tw = w >= 0 && !SF_COLLAPSE.has(b.act) ? tt : b.at + (tt - b.at) * spd;
    const prev = i > 0 && !sameRun ? beatPose(i - 1, b.at) : null;
    if (w >= 0) {
      const pf = sfPerf(runCtx(w), tw);
      const target = sfSquash(pf.pose, pf.sy);
      res = { pose: !prev || sameRun ? target : lerpPoseFollow(prev.pose, target, (tw - b.at) / 0.6, BEAT_EASE), xs: 0 };
    } else {
      // 其余动作:姿势表 + 循环相位,和经典版同一套
      const xs = prev ? (runOf(i - 1) >= 0 ? prev.pose.hip[0] - 150 : prev.xs) : 0;
      const ph = (Math.sin((tw * 1000 * Math.PI) / (LOOP_MS[b.act] ?? 520)) + 1) / 2;
      const target = sfShiftX(poseAt(b.act, ph), xs);
      const u = (tw - b.at) / 0.6;
      const mixed = prev ? lerpPoseFollow(prev.pose, target, u, BEAT_EASE) : target;
      res = { pose: sfSquash(mixed, 1 - Math.max(0, impactAt(b.act, u))), xs };
    }
    memo.set(key, res);
    return res;
  };
  const { pose, xs: xsCur } = beatPose(ci, t);

  // ── 着地时刻:表演里的躺平 = 拍子 + 0.544s;姿势表里的摔/躺/趴 = 拍子 + 0.24s ──
  const impactOf = (i: number) => {
    const b = script[i];
    if (runOf(i) >= 0 && SF_COLLAPSE.has(b.act)) return b.at + SF_IMPACT / spd;
    if (SF_COLLAPSE.has(b.act)) return b.at + 0.24 / spd;
    return NaN;
  };
  let imp = -Infinity;
  for (let i = 0; i < n; i++) {
    const v = impactOf(i);
    if (Number.isFinite(v) && v <= t) imp = v;
  }
  const it = (t - imp) * spd; // 距最近一次着地(按 1 倍速计,没有 = Infinity)
  const beatIdx = (tt: number) => {
    let r = 0;
    for (let k = 0; k < n; k++) if (tt >= script[k].at) r = k;
    return r;
  };
  const impPose = Number.isFinite(imp) ? beatPose(beatIdx(imp), imp).pose : pose;
  const impHip = P(impPose.hip);
  const impHead = P(impPose.head);

  // ── 标题切换:最后一拍是转折(躺平那一下砸出结论字) ──
  const last = script[n - 1];
  const lastImp = impactOf(n - 1);
  const keyT = Number.isFinite(lastImp) ? lastImp : last.at + 0.25 / spd;
  const swap = n >= 2 && last.at >= 0.6 && !!tBraw && !!tA;
  const tAfit = tA ?? (tBraw && !swap ? tBraw : null);
  const fallT = keyT - 0.42 / spd;

  // ── 时间线 ──
  const fin = Number.isFinite(DUR);
  const pin = SFE.out(Q(0, 0, 0.28));
  const pout = fin ? SFE.in(sfProg(t, DUR - 0.05 - 0.45 / spd, DUR - 0.05)) : 0;
  const dirS = position === "right" ? -1 : 1; // 右侧落位:从右边滑进、往右收走
  const groundK = SFE.out(Q(0, 0.08, 0.58));
  const figIn = SFE.out(Q(0, 0.06, 0.34));
  const eb = SFE.out(Q(0, 0.22, 0.62));
  const en = SFE.out(Q(0, 0.3, 0.7));

  // 挤压 / 头磕地
  const hs = Number.isFinite(imp) ? 1 - 0.14 * Math.exp(-((it - 0.065) ** 2) / 0.0012) : 1;
  const hipP = P(pose.hip);
  const headP = P(pose.head);
  const lying = sfSst(0, 1, 1 - (SF_G - pose.head[1]) / 120);
  const shCx = hipP[0] + (((headP[0] - hipP[0]) / 2) * lying);

  // 体力条:第二拍开始掉,最后一拍前掉到 12%,倒下那刻清零
  const e0 = n >= 3 ? script[1].at : n === 2 ? 0 : Infinity;
  const e1 = n >= 2 ? last.at : Infinity;
  const v =
    t <= e0
      ? 0.62
      : t <= e1 - 0.12 / spd
        ? 0.62 - 0.5 * sfProg(t, e0, e1 - 0.12 / spd)
        : 0.12 * (1 - SFE.in(Q(e1, -0.12, 0.2)));
  const lit = Math.ceil(v * 10 - 1e-6);
  const blink = v <= 0.12 && v > 0 ? 0.45 + 0.55 * (0.5 + 0.5 * Math.cos(2 * Math.PI * t * spd * 5)) : 1;

  // 汗珠:走路时一甩一颗,停步吸气时再甩一颗
  const sweat: number[] = [];
  for (let i = 0; i < n; i++) {
    if (runOf(i) !== i) continue;
    const c = runCtx(i);
    const stop = Number.isFinite(c.wEnd) ? c.wEnd - 0.3 : c.walkAt + 3;
    for (let k = 0, s0 = c.walkAt + 0.35; s0 < stop && k < 6; k++, s0 += 0.36) sweat.push(s0);
    if (Number.isFinite(c.flopAt)) sweat.push(c.flopAt + 0.064 / spd);
  }

  // 素材堆:第一拍到第二拍之间一块块堆起来(同经典版)
  const pileMax = params.pileMax ?? 18;
  const pileEnd = Math.max(0.4, (script[1]?.at ?? 3) - script[0].at);
  const pileN = Math.min(pileMax, Math.floor((t / pileEnd) * pileMax) + 1);

  // 赛道:地面短线往后滚
  const wr = runOf(ci) >= 0 ? runCtx(runOf(ci)) : null;
  const trackOff = hasWalk ? (wr ? sfWalkS(wr, t) * SF_STRIDE * SF_K : 0) : t * spd * 120;

  // 徽章
  const bIcon = (params.badgeIcon ?? "").trim();
  const bp = Q(params.badgeAt ?? 0, 0, 0.42);
  const bq = bp - 1;
  const bE = bIcon ? 1 + 2.70158 * bq * bq * bq + 1.70158 * bq * bq : 0;

  const prop = PROPS[cur.prop];
  const sitting = cur.act === "sit" && cur.prop !== "chair";
  const [px, py] = prop ? propXY(prop.anchor, pose) : [0, 0];
  const SW8 = 8 / SF_K; // 线宽 8px
  const ln = (a: string, b: string) => <line key={a + b} x1={pose[a][0]} y1={pose[a][1]} x2={pose[b][0]} y2={pose[b][1]} />;

  // ── 落位与缩放 ──
  const cardScale = (Number(ex.scale) || 1) * (Number(ex.__scale) || 1);
  const z = Math.min(1, sfMaxW(vertical, position, cardScale, params.offsetX ?? 0) / SF_DW);
  const vTop = vertical && ex.vTier === "half";
  const stageH = vertical ? 1920 : 1080;
  const room = stageH - 48;
  const fitZ = PH * z * cardScale > room ? room / (PH * z * cardScale) : 1;
  const zz = z * fitZ;
  const boxH = PH * zz;
  const anchorCy = vTop ? 96 + (params.offsetY ?? 0) + boxH / 2 : (vertical ? 960 : 540) + (params.offsetY ?? 0);
  const halfH = (boxH * cardScale) / 2;
  const shiftY = anchorCy - halfH < 24 ? 24 - (anchorCy - halfH) : anchorCy + halfH > stageH - 24 ? stageH - 24 - (anchorCy + halfH) : 0;

  // 标题逐字
  const charsOf = (f: NonNullable<ReturnType<typeof sfFit>>) => f.lines;
  const nA = tAfit ? tAfit.lines.reduce((a, l) => a + l.length, 0) : 0;
  const nB = tBraw ? tBraw.lines.reduce((a, l) => a + l.length, 0) : 0;
  const stA = nA > 1 ? Math.min(0.06, 0.3 / (nA - 1)) : 0;
  const stF = nA > 1 ? Math.min(0.035, 0.2 / (nA - 1)) : 0;
  const stB = nB > 1 ? Math.min(0.05, 0.25 / (nB - 1)) : 0;

  const titleBlock = (f: NonNullable<ReturnType<typeof sfFit>>, isB: boolean) => {
    let gi = 0;
    const cnt = isB ? nB : nA;
    return (
      <div
        style={{
          position: "absolute", left: 38, top: titleTop, fontSize: f.fs, fontWeight: 800, letterSpacing: f.ls,
          lineHeight: f.lines.length === 1 ? 1 : 1.08, whiteSpace: "nowrap",
          color: isB ? A(1) : INK, textShadow: isB ? `0 0 28px ${A(0.35)}` : undefined,
        }}
      >
        {charsOf(f).map((line, li) => (
          <div key={li}>
            {line.map((c, k) => {
              const i = gi++;
              let op: number;
              let tf: string;
              if (!isB) {
                const a = SFE.out(Q(0, 0.34 + i * stA, 0.72 + i * stA));
                const d = swap ? Q(fallT, i * stF, i * stF + 0.32) : 0;
                const fall = d * d;
                op = a * (1 - sfSst(0.35, 1, d));
                tf = `translateY(${(18 * (1 - a) + 90 * fall).toFixed(2)}px) rotate(${((i % 2 ? 1 : -1) * 28 * fall + (i - (cnt - 1) / 2) * 6 * fall).toFixed(2)}deg)`;
              } else {
                const u = Q(keyT, 0.02 + i * stB, 0.36 + i * stB);
                const kk = 1 + 0.35 * (1 - SFE.out(Math.min(1, u * 1.6)));
                const sq = u > 0 ? 1 - 0.2 * Math.exp(-((u - 0.62) ** 2) / 0.012) : 1;
                op = sfSst(0, 0.22, u);
                tf = `scale(${(kk * (2 - sq)).toFixed(3)},${(kk * sq).toFixed(3)})`;
              }
              return (
                <span key={k} style={{ display: "inline-block", transformOrigin: "50% 70%", opacity: op, transform: tf, whiteSpace: "pre" }}>
                  {c}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台末尾统一淡出,退场由照搬的左滑淡出负责;右锚点从右缘缩放,拉大只往左长
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: 1,
        transformOrigin: position === "right" ? "right center" : undefined,
      }}
    >
      <div style={{ width: SF_DW * zz, height: boxH, transform: shiftY ? `translateY(${(shiftY / cardScale).toFixed(2)}px)` : undefined }}>
        <div style={{ width: SF_DW, height: PH, transformOrigin: "0 0", transform: zz < 1 ? `scale(${zz.toFixed(4)})` : undefined }}>
          <div
            data-fx-role="group"
            style={{
              position: "relative", width: SF_DW, height: PH, borderRadius: 30, overflow: "hidden",
              fontFamily: 'var(--hud-font, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif)',
              background: bare ? undefined : "linear-gradient(160deg, rgba(22,34,28,.92) 0%, rgba(10,15,13,.86) 55%, rgba(6,10,8,.9) 100%)",
              boxShadow: bare ? undefined : `0 30px 70px rgba(0,0,0,.35), inset 0 0 0 1.5px ${A(0.18)}`,
              filter: bare ? BARE_SHADOW : undefined,
              transformOrigin: position === "right" ? "100% 50%" : "0% 50%",
              opacity: pin * (1 - pout),
              transform: `translateX(${(dirS * (-36 * (1 - pin) - 50 * pout)).toFixed(2)}px) scale(${(0.97 + 0.03 * pin - 0.04 * pout).toFixed(4)})`,
              ["--hud-ink" as string]: INK, ["--hud-node" as string]: "#0E1512", ["--hud-faint" as string]: dimInk(0.3),
            }}
          >
            {!bare && (
              <div
                style={{
                  position: "absolute", inset: 0, opacity: 0.6, pointerEvents: "none",
                  background: `radial-gradient(ellipse 60% 30% at 50% ${((GYp / PH) * 100).toFixed(1)}%, ${A(0.16)}, ${A(0)} 70%)`,
                }}
              />
            )}
            {kick && (
              <div
                style={{
                  position: "absolute", left: 40, top: 34, fontSize: kick.fs, letterSpacing: kick.ls, lineHeight: `${kLH}px`,
                  color: dimInk(bare ? 0.9 : 0.55), fontWeight: 500, whiteSpace: "nowrap",
                  opacity: eb, transform: `translateY(${(10 * (1 - eb)).toFixed(2)}px)`,
                }}
              >
                {kick.lines.map((l, li) => (
                  <div key={li}>
                    {li === 0 && (
                      <b style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: A(1), marginRight: 12, verticalAlign: 2, boxShadow: `0 0 12px ${A(1)}` }} />
                    )}
                    <span style={{ marginLeft: li === 0 ? 0 : 22 }}>{l.join("")}</span>
                  </div>
                ))}
              </div>
            )}
            {tAfit && titleBlock(tAfit, false)}
            {swap && tBraw && titleBlock(tBraw, true)}

            <svg width={SF_DW} height={PH} viewBox={`0 0 ${SF_DW} ${PH}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
              <defs>
                <linearGradient id="sfp-gl" x1="0" x2="1">
                  <stop offset="0" stopColor={A(1)} stopOpacity="0" />
                  <stop offset=".18" stopColor={A(1)} stopOpacity=".75" />
                  <stop offset=".82" stopColor={A(1)} stopOpacity=".75" />
                  <stop offset="1" stopColor={A(1)} stopOpacity="0" />
                </linearGradient>
              </defs>
              <line x1={30} y1={GYp} x2={30 + (SF_DW - 60) * groundK} y2={GYp} stroke="url(#sfp-gl)" strokeWidth={3} strokeLinecap="round" />
              {track && (
                <g stroke={dimInk(bare ? 0.6 : 0.3)} strokeWidth={4} strokeLinecap="round" opacity={groundK}>
                  {Array.from({ length: 10 }).map((_, k) => {
                    const span = SF_DW - 80;
                    const x = 40 + ((((k * (span / 10) - trackOff) % span) + span) % span);
                    return <line key={k} x1={x} y1={GYp + 14} x2={x + 16} y2={GYp + 14} />;
                  })}
                </g>
              )}
              {pile && (
                <g opacity={figIn}>
                  {Array.from({ length: pileN }).map((_, k) => {
                    const col = k % pileCols;
                    const row = Math.floor(k / pileCols);
                    const x = pileLeft + col * (pBW + 6);
                    const y = GYp - 4 - (row + 1) * (pBH + 5);
                    return (
                      <g key={k} transform={`rotate(${((k * 37) % 7) - 3} ${x + pBW / 2} ${y + pBH / 2})`}>
                        <rect x={x} y={y} width={pBW} height={pBH} rx={4} fill={dimInk(0.08)} stroke={dimInk(0.35)} strokeWidth={1.5} />
                        <path d={`M${x + pBW / 2 - 4} ${y + pBH / 2 - 5} L${x + pBW / 2 + 5} ${y + pBH / 2} L${x + pBW / 2 - 4} ${y + pBH / 2 + 5}Z`} fill={A(0.9)} />
                      </g>
                    );
                  })}
                </g>
              )}
              {/* 接地影子:人躺下时拉长、移到身体中段 */}
              <ellipse cx={shCx} cy={GYp + 2} rx={36 + 106 * lying} ry={6} fill={A(1)} opacity={figIn * (0.16 + 0.1 * lying)} />
              {/* 着地:地面波纹 */}
              {it > 0 && it < 0.5 && (() => {
                const u = it / 0.5;
                const e = SFE.out(u);
                const cx = impHip[0] - 42;
                const w = (130 + 170 * e) * 1.06;
                return <line x1={cx - w} y1={GYp} x2={cx + w} y2={GYp} stroke={A(1)} strokeLinecap="round" strokeWidth={(6 * (1 - u) + 1) * 1.06} opacity={0.9 * (1 - u)} />;
              })()}

              <g opacity={figIn} transform={`translate(${BX} ${GYp}) scale(${SF_K}) translate(-150 -${SF_G})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
                {/* 椅子跟着人走到的位置 */}
                {sitting && <g transform={`translate(${xsCur.toFixed(2)} 0)`}>{PROPS.chair.draw(0, 0)}</g>}
                {prop?.behind && prop.draw(px, py)}
                {/* 远侧手脚画淡,有前后层次 */}
                <g stroke={INK} strokeOpacity={bare ? 0.62 : 0.42} strokeWidth={SW8 * 0.93}>
                  {ln("hip", "knL")}
                  {ln("knL", "ftL")}
                  {ln("neck", "elL")}
                  {ln("elL", "haL")}
                </g>
                <g stroke={INK} strokeWidth={SW8}>
                  {ln("neck", "hip")}
                  <circle cx={pose.head[0]} cy={pose.head[1]} r={16 * Math.sqrt(hs)} fill={bare ? "none" : "#0E1512"} />
                  {ln("hip", "knR")}
                  {ln("knR", "ftR")}
                  {ln("neck", "elR")}
                  {ln("elR", "haR")}
                </g>
                {prop && !prop.behind && prop.draw(px, py)}
              </g>

              {/* 着地:扬尘 + 头顶冲击短线 */}
              {Array.from({ length: 9 }).map((_, i) => {
                const side = i % 2 ? 1 : -1;
                const k = ((i * 37) % 11) / 11;
                const life = 0.38 + 0.22 * k;
                const u = it / life;
                if (!(it > 0 && u < 1)) return null;
                const e = SFE.out(u);
                const x0 = impHip[0] - 42 + side * (60 + 40 * k) * 1.06;
                return (
                  <circle
                    key={"d" + i} fill={A(1)}
                    cx={x0 + side * (40 + 60 * k) * e * 1.06}
                    cy={GYp - 1.06 * (4 + (14 + 26 * k) * Math.sin(Math.PI * Math.min(1, e * 1.1)) * 0.9 + 6 * e)}
                    r={(3 + 4 * k) * (1 - u * 0.7) * 1.06} opacity={0.85 * (1 - u)}
                  />
                );
              })}
              {[0, 1, 2].map((i) => {
                const u = (it - 0.02) / 0.3;
                if (!(u > 0 && u < 1)) return null;
                const ang = sfR(-30 + 30 * i);
                const cx = impHead[0];
                const cy = impHead[1] - 6;
                const r0 = (34 + 28 * SFE.out(u)) * 1.06 + 4;
                const r1 = r0 + 16 * (1 - u);
                return (
                  <line
                    key={"k" + i} stroke={A(1)} strokeWidth={4} strokeLinecap="round" opacity={1 - u}
                    x1={cx + r0 * Math.sin(ang)} y1={cy - r0 * Math.cos(ang)} x2={cx + r1 * Math.sin(ang)} y2={cy - r1 * Math.cos(ang)}
                  />
                );
              })}
              {/* 汗珠:从头上往后甩出一道抛物线 */}
              {sweat.map((s0, i) => {
                const u = (t - s0) * spd;
                const life = 0.5;
                if (!(u > 0 && u < life)) return null;
                const hd = P(beatPose(beatIdx(s0), s0).pose.head);
                const x = hd[0] - 15 - 159 * u;
                const y = hd[1] - 19 - 201 * u + 742 * u * u;
                const ang = (Math.atan2(-190 + 1400 * u, -150) * 180) / Math.PI - 90;
                const op = sfSst(0, 0.06, u) * (1 - sfSst(life - 0.15, life, u));
                return <path key={"s" + i} d={SF_DROP} fill={`rgb(${acc.map((c) => Math.round(c + (255 - c) * 0.65)).join(",")})`} opacity={op} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)}) scale(1.06)`} />;
              })}
            </svg>

            {pile && label && (
              <div
                style={{
                  position: "absolute", right: 40, top: GYp - 4 - Math.ceil(Math.max(pileN, 1) / pileCols) * (pBH + 5) - 34,
                  fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 19, letterSpacing: "0.1em",
                  color: dimInk(bare ? 0.9 : 0.6), whiteSpace: "nowrap", opacity: figIn,
                }}
              >
                {label}
              </div>
            )}
            {track && label && (
              <div
                style={{
                  position: "absolute", right: 40, top: GYp - 34, fontFamily: '"SF Mono", ui-monospace, monospace', fontSize: 19,
                  letterSpacing: "0.1em", color: dimInk(bare ? 0.9 : 0.6), whiteSpace: "nowrap", opacity: figIn,
                }}
              >
                {label}
              </div>
            )}

            {meter && (
              <div style={{ position: "absolute", left: 40, top: PH - 56, width: SF_DW - 80, height: 34, display: "flex", alignItems: "center", gap: 14, opacity: en }}>
                <span style={{ fontSize: 20, color: dimInk(bare ? 0.9 : 0.55), letterSpacing: 3, whiteSpace: "nowrap", maxWidth: 160, overflow: "hidden" }}>{meter}</span>
                <div style={{ display: "flex", gap: 6, flex: 1 }}>
                  {Array.from({ length: 10 }).map((_, i) => {
                    const on = i < lit;
                    return (
                      <i
                        key={i}
                        style={{
                          display: "block", flex: 1, height: 12, borderRadius: 3,
                          background: on ? (lit <= 2 ? A(0.95 * blink) : A(1)) : dimInk(bare ? 0.22 : 0.1),
                          boxShadow: on ? `0 0 10px ${A(0.45)}` : "none",
                        }}
                      />
                    );
                  })}
                </div>
                <span style={{ fontFamily: '"SF Mono", Menlo, monospace', fontSize: 20, width: 62, textAlign: "right", fontVariantNumeric: "tabular-nums", color: v === 0 ? A(1) : INK }}>
                  {Math.round(v * 100)}%
                </span>
              </div>
            )}

            {bIcon && (
              <div
                style={{
                  position: "absolute", right: 28, top: kick ? 30 : 24, display: "inline-flex", alignItems: "center", gap: 10,
                  padding: "8px 16px 8px 9px", borderRadius: 999, background: A(1), color: "#0E1512",
                  boxShadow: `0 8px 22px rgba(0,0,0,.35), 0 0 26px ${A(0.45)}`, transformOrigin: "80% 50%",
                  opacity: Math.min(1, bp * 1.6), transform: `scale(${Math.max(0, bE).toFixed(4)})`,
                }}
              >
                <span style={{ display: "inline-flex" }}>{hasVecIcon(bIcon) ? <VecIcon name={bIcon} size={30} /> : <b>{bIcon}</b>}</span>
                {params.badgeText && <span style={{ fontSize: 22, fontWeight: 700 }}>{params.badgeText}</span>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StickFall(props: EffectProps<StickFallParams>) {
  return useEmph() === "plate" ? <StickFallPlate {...props} /> : <StickFallClassic {...props} />;
}

const ACT_LIST = Object.values(ACT_ZH).join("/");
const PROP_LIST = Object.values(PROPS).map((p) => p.zh).join("/");

export const stickFallDef: EffectDef<StickFallParams> = {
  id: "stick-fall",
  name: "StickFall",
  description: "火柴人小剧场 · 28 个动作任意串成一段戏,配道具和场景(卡点)",
  tags: ["堆叠累积"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    acts: "0|站\n1.5|挠头\n3|欢呼",
    scene: "pile",
    label: "堆起来的东西写这里",
    pileMax: 18,
    badgeIcon: "",
    badgeText: "",
    badgeAt: 0,
    plateKicker: "",
    plateTitle: "开头写这里",
    plateEnd: "结尾写这里",
    plateMeter: "",
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    {
      key: "acts",
      label: `剧本(一行一拍:秒|动作,带道具写 秒|动作+道具)。动作:${ACT_LIST}。道具:${PROP_LIST}`,
      type: "textarea",
      rows: 4,
    },
    {
      key: "scene",
      label: "背景",
      type: "select",
      options: [
        { label: "素材堆(越堆越高)", value: "pile" },
        { label: "赛道(地面往后滚)", value: "track" },
        { label: "不要背景", value: "none" },
      ],
    },
    { key: "label", label: "背景标签", type: "text" },
    { key: "pileMax", label: "堆几块(素材堆)", type: "range", min: 6, max: 36, step: 1 },
    { key: "badgeIcon", label: "成功徽章图标(矢量名,如 check;空 = 不要)", type: "text" },
    { key: "badgeText", label: "徽章旁的短字(可空)", type: "text" },
    { key: "badgeAt", label: "徽章弹出秒(卡点)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "plateKicker", label: "眉题(精修版,空 = 不要)", type: "text" },
    { key: "plateTitle", label: "主字(精修版)", type: "text" },
    { key: "plateEnd", label: "结论字(精修版,最后一拍砸下替换主字;空 = 不换)", type: "text" },
    { key: "plateMeter", label: "能量条名字(精修版,随剧本掉光;空 = 不要)", type: "text" },
    { key: "theme", label: "底色", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
  ],
  Component: StickFall,
};
