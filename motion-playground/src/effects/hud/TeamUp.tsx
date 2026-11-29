import { useId } from "react";
import type { EffectDef, EffectProps } from "../types";
import { BARE_SHADOW, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { easeOutExpo } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";
import { BONES, lerpPoseFollow, POSES, poseAt, withAnticipation, type Pose } from "./stickPoses";

import { parseSceneTimes, teamScene } from "./teamUpScene";
import { TeamUpOverview } from "./TeamUpOverview";

export interface TeamUpParams {
  /** 概念总览只演单人→团队，不演拆任务 */
  overview?: boolean;
  overviewOutAt?: number;
  /** 可选连续场景十一拍；空值保留旧效果 */
  sceneTimes?: string;
  sceneCamera?: boolean;
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** 三拍卡点(| 分隔,相对卡片 start):一个人出场 | 一整块活压过来 | 团队成形 */
  times: string;
  /** 碎块拼回一条的秒(0 = 团队成形后 2.4s) */
  joinAt: number;
  /** 工人数(不含包工头);整块活会被拆成这么多份 */
  workers: number;
  /** 一个人阶段的小注 */
  soloLabel: string;
  /** 那一整块活上写的字 */
  blockLabel: string;
  /** 团队成形后的小注 */
  teamLabel: string;
  /** 包工头脚下的名牌 */
  leadLabel: string;
  /** 新动效里角色的画法:机器人(默认)/ 小人(话题和 AI 无关时用) */
  figure?: "robot" | "person";
  /** 工人逐个弹入的间隔 */
  stepMs: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  __t?: number;
  __start?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeInOut = (p: number) => p * p * (3 - 2 * p);
const easeBack = (p: number) => {
  const q = p - 1;
  return 1 + 2.70158 * q * q * q + 1.70158 * q * q;
};
const BEAT = withAnticipation(easeOutExpo);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* 画布:沿用火柴人的坐标系(地面 y=212,单人站位中心 x≈150),横向拉宽放一排人 */
const W = 660;
const GROUND = 212;
const SOLO_X = 190; // 一个人阶段:小人 translate
const BLOCK_X = 400; // 整块活左边缘
const BLOCK_W = 130;
const BLOCK_H = 78;
const PIECE_W = 40;
const PIECE_H = 24;
/** carry 姿势双手中点(propXY hands 的算法),碎块就顶在这 */
const HAND: [number, number] = [(127 + 173) / 2 + 12, (136 + 58) / 2 - 8];

function parseTimes(src: string, n: number, fallback: number[]) {
  const arr = (src ?? "")
    .split("|")
    .map((s) => parseFloat(s.trim()))
    .filter((v) => Number.isFinite(v));
  return Array.from({ length: n }, (_, i) => arr[i] ?? fallback[i]);
}

function Man({
  pose, dx, scale = 1, opacity = 1, hat = false,
}: { pose: Pose; dx: number; scale?: number; opacity?: number; hat?: boolean }) {
  if (opacity <= 0 || scale <= 0) return null;
  return (
    <g
      transform={`translate(${dx} 0) translate(150 ${GROUND}) scale(${scale}) translate(-150 ${-GROUND})`}
      opacity={opacity}
      stroke="var(--hud-ink)"
      strokeWidth={7}
      strokeLinecap="round"
      fill="none"
    >
      <circle cx={pose.head[0]} cy={pose.head[1]} r={16} />
      {BONES.map(([a, b]) => (
        <line key={a + b} x1={pose[a][0]} y1={pose[a][1]} x2={pose[b][0]} y2={pose[b][1]} />
      ))}
      {hat && (
        <g stroke="var(--hud-acc)" fill="var(--hud-acc)" strokeWidth={4} strokeLinejoin="round">
          <path d={`M${pose.head[0] - 20} ${pose.head[1] - 10} A20 20 0 0 1 ${pose.head[0] + 20} ${pose.head[1] - 10} Z`} />
          <line x1={pose.head[0] - 26} y1={pose.head[1] - 9} x2={pose.head[0] + 26} y2={pose.head[1] - 9} strokeWidth={5} />
        </g>
      )}
    </g>
  );
}

/**
 * 一人变团队:一个火柴人独自去推一整块「活」,推不动;
 * 到点整块炸成 N 份,包工头戴着安全帽先站出来,工人一个个弹入各接一份,
 * 最后大家把碎块举起来拼回一条 —— 演的是「拆活 → 派活 → 交活」的团队协作本身,
 * 不是把"一个团队"四个字打出来。
 */
function TeamUp({ params, playToken }: EffectProps<TeamUpParams>) {
  const { position, accent, soloLabel, blockLabel, teamLabel, leadLabel } = params;
  const t = useCardElapsed(params, playToken);
  const [soloAt, loadAt, teamAt] = parseTimes(params.times, 3, [0, 2, 5]);
  const joinAt = params.joinAt > 0 ? params.joinAt : teamAt + 2.4;
  const N = Math.max(2, Math.min(8, Math.round(params.workers || 5)));
  const step = Math.max(0.06, (params.stepMs || 160) / 1000);
  const F = N + 1; // 包工头 + 工人
  const slotX = (i: number) => 40 + (i * (W - 80)) / (F - 1) - 150; // translate 值
  const soloSlot = Math.ceil(F / 2);

  // ── 一个人:出场 → 推 → 团队成形后接一份 → 拼好后欢呼 ──
  const inP = easeOut(clamp01((t - soloAt) / 0.45));
  const pushU = (t - loadAt) / 0.6;
  const teamU = (t - teamAt) / 0.6;
  const cheerAt = joinAt + 0.75;
  const cheerU = (t - cheerAt) / 0.6;
  const pushPh = (Math.sin((t * 1000 * Math.PI) / 540) + 1) / 2;
  const cheerPh = (i: number) => (Math.sin((t * 1000 * Math.PI) / 560 + i * 0.9) + 1) / 2;

  let soloPose: Pose;
  if (t < loadAt) soloPose = POSES.stand;
  else if (t < teamAt) soloPose = lerpPoseFollow(POSES.stand, poseAt("push", pushPh), pushU, BEAT);
  else if (t < cheerAt) soloPose = lerpPoseFollow(poseAt("push", pushPh), POSES.carry, teamU, BEAT);
  else soloPose = lerpPoseFollow(POSES.carry, poseAt("cheer", cheerPh(soloSlot)), cheerU, BEAT);
  const soloDx = t < teamAt ? SOLO_X : lerp(SOLO_X, slotX(soloSlot), easeInOut(clamp01((t - teamAt) / 0.55)));

  // ── 整块活:从右滑进来,被推时晃,团队成形那一刻炸开 ──
  const blockIn = easeOut(clamp01((t - loadAt) / 0.5));
  const blockX = lerp(W + 40, BLOCK_X, blockIn);
  const wobble = t >= loadAt && t < teamAt ? Math.sin(t * 9) * 1.6 : 0;
  const blockGone = clamp01((t - teamAt) / 0.32);
  const blockScale = 1 - easeOut(blockGone);
  const blockCx = BLOCK_X + BLOCK_W / 2;
  const blockCy = GROUND - BLOCK_H / 2;

  // ── 团队:包工头先出,工人逐个弹入;每人手里一份碎块 ──
  const leadP = t >= teamAt ? easeBack(clamp01((t - teamAt) / 0.42)) : 0;
  const workerSlots = Array.from({ length: F }, (_, i) => i).filter((i) => i !== 0 && i !== soloSlot);
  const workerAt = (k: number) => teamAt + 0.18 + k * step;

  // 碎块 k(0..N-1):k=0 是那个人自己的,其余按工人顺序
  const pieceOwners: { dx: number; at: number }[] = [
    { dx: soloDx, at: teamAt },
    ...workerSlots.map((s, k) => ({ dx: slotX(s), at: workerAt(k) })),
  ];
  const barX0 = W / 2 - (N * (PIECE_W + 6)) / 2;
  const barY = 16; // 欢呼时手举到 y≈34,条要压在更上面
  const allLanded = joinAt + 0.6 + (N - 1) * 0.08;
  const barP = easeOut(clamp01((t - allLanded) / 0.35));

  const lbSolo = t < teamAt ? 1 : 1 - easeOut(clamp01((t - teamAt) / 0.35));
  const lbTeam = t >= teamAt ? easeOut(clamp01((t - teamAt - 0.1) / 0.4)) : 0;

  return (
    <div
      data-fx-role="group" className={`hud tmu hud-anchor hud-anchor--${position} is-in`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params), opacity: inP }}
    >
      <div data-fx-role="label" className="tmu-lb">
        <span style={{ opacity: lbSolo, position: lbSolo > 0 ? "static" : "absolute" }}>{soloLabel}</span>
        <span style={{ opacity: lbTeam, position: lbTeam > 0 ? "static" : "absolute" }}>
          <b>{teamLabel}</b>
        </span>
      </div>
      <svg className="tmu-svg" viewBox={`0 0 ${W} 250`} width={W * 0.9} height={250 * 0.9}>
        {/* 地面 */}
        <line x1={16} y1={GROUND} x2={W - 16} y2={GROUND} stroke="var(--hud-faint)" strokeWidth={3} strokeLinecap="round" />

        {/* 整块活 */}
        {t >= loadAt && blockScale > 0.01 && (
          <g transform={`translate(${blockX + BLOCK_W / 2} ${blockCy}) rotate(${wobble}) scale(${blockScale}) translate(${-BLOCK_W / 2} ${-BLOCK_H / 2})`}>
            <rect className="tmu-blk-base" x={0} y={0} width={BLOCK_W} height={BLOCK_H} rx={10} />
            <rect className="tmu-blk" x={0} y={0} width={BLOCK_W} height={BLOCK_H} rx={10} />
            <line x1={10} y1={4} x2={BLOCK_W - 10} y2={4} stroke="rgba(255,255,255,0.5)" strokeWidth={2} strokeLinecap="round" />
            <text className="tmu-t tmu-t--blk" x={BLOCK_W / 2} y={BLOCK_H / 2 + 8} textAnchor="middle">{blockLabel}</text>
          </g>
        )}

        {/* 包工头 */}
        {leadP > 0 && (
          <>
            <Man pose={POSES.raise} dx={slotX(0)} scale={leadP} hat />
            <text className="tmu-t tmu-t--lead" x={slotX(0) + 150} y={GROUND + 26} textAnchor="middle" opacity={clamp01((t - teamAt - 0.3) / 0.3)}>
              {leadLabel}
            </text>
          </>
        )}

        {/* 工人们 */}
        {workerSlots.map((s, k) => {
          const at = workerAt(k);
          if (t < at) return null;
          const pop = easeBack(clamp01((t - at) / 0.42));
          const pose = t < cheerAt ? POSES.carry : lerpPoseFollow(POSES.carry, poseAt("cheer", cheerPh(k + 1)), cheerU, BEAT);
          return <Man key={s} pose={pose} dx={slotX(s)} scale={pop} />;
        })}

        {/* 那个人 */}
        <Man pose={soloPose} dx={soloDx} />

        {/* 碎块:从整块中心飞到各自手里,拼合时刻再飞到上方排成一条 */}
        {t >= teamAt &&
          pieceOwners.map((o, k) => {
            if (t < o.at) return null;
            const toHand = easeOut(clamp01((t - o.at) / 0.5));
            const hx = o.dx + HAND[0];
            const hy = HAND[1] - Math.sin(t * 5 + k) * 2;
            let cx = lerp(blockCx, hx, toHand);
            let cy = lerp(blockCy, hy, toHand);
            const fly = easeInOut(clamp01((t - joinAt - k * 0.08) / 0.6));
            if (fly > 0) {
              cx = lerp(cx, barX0 + k * (PIECE_W + 6) + PIECE_W / 2, fly);
              cy = lerp(cy, barY, fly);
            }
            return (
              <g key={k} transform={`translate(${cx - PIECE_W / 2} ${cy - PIECE_H / 2})`}>
                <rect className="tmu-blk-base" width={PIECE_W} height={PIECE_H} rx={6} />
                <rect className="tmu-blk tmu-piece" width={PIECE_W} height={PIECE_H} rx={6} />
                <text className="tmu-t tmu-t--pc" x={PIECE_W / 2} y={PIECE_H / 2 + 5} textAnchor="middle">{k + 1}</text>
              </g>
            );
          })}

        {/* 拼成一条:碎块到齐后描一圈外框 */}
        {barP > 0 && (
          <rect
            x={barX0 - 8}
            y={barY - PIECE_H / 2 - 8}
            width={N * (PIECE_W + 6) - 6 + 16}
            height={PIECE_H + 16}
            rx={10}
            fill="none"
            stroke="var(--hud-acc)"
            strokeWidth={3}
            strokeDasharray={1200}
            strokeDashoffset={1200 * (1 - barP)}
            opacity={barP}
          />
        )}
      </svg>
    </div>
  );
}


function TeamUpRouter(props: EffectProps<TeamUpParams>) {
  const plate = useEmph() === "plate";
  // 醒目 · 垫底板:只有概念总览(overview)有(照搬参考作品,见 TeamUpPlate);连续场景/旧版不支持垫底板,照旧走原卡
  if (props.params.overview && plate) return <TeamUpPlate {...props} />;
  if (props.params.overview) return <TeamUpOverview {...props} />;
  return props.params.sceneTimes?.trim() ? <TeamUpScene {...props} /> : <TeamUp {...props} />;
}

function TeamUpScene({ params, playToken }: EffectProps<TeamUpParams>) {
  const t = useCardElapsed(params, playToken);
  const ts = parseSceneTimes(params.sceneTimes || "");
  if (!ts) return <div className="hud hud-anchor hud-anchor--left">连续场景需要11个递增秒数</div>;
  const s = teamScene(t, ts, params.workers);
  const [soloAt, loadAt] = parseTimes(params.times, 2, [0, 2]);
  const p = easeOut(clamp01((t - soloAt) / .35));
  const label = t < ts[0] ? params.soloLabel : t < ts[2] ? params.teamLabel : t < ts[3] ? `拆成${s.pieces.length}段` : t < ts[4] ? "一人一段" : t < ts[7] ? "独立上下文" : t < ts[8] ? "交付" : t < ts[9] ? "检查交付" : t < ts[10] ? "检查规格" : "拼成一条";
  const ink = "var(--hud-ink)";
  const accent = "var(--hud-acc)";
  const green = "var(--hud-green, #69d6a2)";
  const groupWidth = s.pieces.length * s.pieces[0].w;
  // Small semantic pushes; the entire five-worker system remains visible.
  const leadFocus = progressAt(t, ts[1], .45) * (1 - progressAt(t, ts[3], .5));
  const contextFocus = progressAt(t, ts[4], .6) * (1 - progressAt(t, ts[7], .6));
  const zoom = params.sceneCamera ? 1 + .07 * leadFocus + .06 * contextFocus : 1;
  const pivotX = leadFocus > contextFocus ? 80 : 380;
  const workerPose = (i: number) => {
    const pushing = poseAt("push", (Math.sin(t * 5) + 1) / 2);
    const waiting = poseAt("scratch", (Math.sin(t * 3) + 1) / 2);
    if (t < ts[0]) {
      if (t < loadAt) return POSES.stand;
      if (t < loadAt + 1.6) return lerpPoseFollow(POSES.stand, pushing, (t - loadAt) / .35, BEAT);
      return lerpPoseFollow(pushing, waiting, (t - loadAt - 1.6) / .35, BEAT);
    }
    if (t < ts[3]) return i === s.solo ? lerpPoseFollow(waiting, POSES.stand, (t - ts[0]) / .4, BEAT) : POSES.stand;
    if (t < ts[7]) return lerpPoseFollow(POSES.stand, POSES.carry, (t - ts[3] - i * .06) / .4, BEAT);
    return lerpPoseFollow(POSES.carry, POSES.raise, (t - ts[7] - i * .06) / .4, BEAT);
  };
  return <div data-fx-role="group" className={`hud tmu hud-anchor hud-anchor--${params.position} is-in`}
    data-team-scene={s.phase}
    style={{ ["--hud-acc" as string]: ACCENT_VAR[params.accent], ...offsetVars(params), opacity: p }}>
    <div data-fx-role="label" className="tmu-lb"><b>{label}</b></div>
    <svg className="tmu-svg" viewBox="0 0 660 390" width={594} height={351} data-scene-zoom={zoom}
      style={params.sceneCamera ? { overflow: "visible" } : undefined}>
      <g transform={`translate(${pivotX} 210) scale(${zoom}) translate(${-pivotX} -210)`}>
      <line x1="24" y1="320" x2="636" y2="320" stroke="var(--hud-faint)" strokeWidth="2" />
      {s.pieces.map((o, i) => <g key={o.owner} data-worker-id={o.owner}>
        {s.contextProgress > 0 && <g opacity={s.contextProgress * (1 - progressAt(t, ts[7], .4))}>
          <rect x={o.workerX - 39} y="158" width="78" height="155" rx="12" fill="none"
            stroke={accent} strokeWidth={1.5 + s.isolateProgress} strokeDasharray={s.isolateProgress >= 1 ? undefined : "5 5"} />
          <rect x={o.workerX - 27} y="166" width="54" height="23" rx="5" fill="rgba(0,0,0,.6)" stroke={accent} />
          <text x={o.workerX} y="182" textAnchor="middle" fill={ink} fontSize="13">NEW {i + 1}</text>
        </g>}
        {o.workerVisible && <g transform="translate(0 108)">
          <Man dx={o.workerX - 150} scale={.72} opacity={i === s.solo ? 1 : progressAt(t, ts[0] + i * .06, .35)}
            pose={workerPose(i)} />
        </g>}
      </g>)}
      {s.leadVisible && <g opacity={s.teamProgress}>
        <g transform="translate(0 108)"><Man dx={-90} scale={.85} pose={t >= ts[8] && t < ts[10] ? POSES.bend : POSES.raise} hat={s.leadNamed} /></g>
        {s.leadNamed && <text x="60" y="350" fill={accent} fontSize="16" textAnchor="middle">{params.leadLabel}</text>}
      </g>}
      {s.historyVisible && <g opacity={1 - progressAt(t, ts[7], .3)}>
        <text x="18" y="142" fill={ink} fontSize="14">旧上下文</text>
        <path d="M44 172 H118 l-7 -6 m7 6 l-7 6" fill="none" stroke="var(--hud-faint)" strokeWidth="2" />
      </g>}
      {s.historyVisible && <g opacity={s.isolateProgress}>
        <path d="M135 173 l-18 16 M117 173 l18 16" stroke="#f17373" strokeWidth="3" />
        <text x="160" y="142" fill={ink} fontSize="15">不带入</text>
      </g>}
      {t >= loadAt && s.pieces.map((o, i) => <g key={o.id} data-task-id={o.id}
        data-owner={o.owner} data-checked={String(o.checked)} data-approved={String(o.approved)}
        transform={`translate(${o.x - o.w / 2} ${o.y - o.h / 2})`}
        opacity={progressAt(t, loadAt, .35)}>
        <rect width={o.w + (s.splitProgress === 0 ? .5 : 0)} height={o.h}
          rx={s.splitProgress * 5} fill={o.approved ? green : accent}
          stroke={s.splitProgress > 0 ? "rgba(255,255,255,.35)" : "none"} strokeWidth="1.5" />
        {o.numbered && <text x={o.w / 2} y={o.h / 2 + 6} textAnchor="middle" fill="#141414" fontSize="18" fontWeight="800">{i + 1}</text>}
        {o.checked && <path d={`M${o.w / 2 - 7} -14 l5 5 l10 -12`} fill="none" stroke={green} strokeWidth="3" />}
      </g>)}
      {t >= loadAt && t < ts[2] && <text x={lerp(515, 380, s.teamProgress)} y={lerp(272, 97, s.teamProgress)}
        fill="#141414" fontWeight="800" fontSize="20" textAnchor="middle" opacity={progressAt(t, loadAt, .35)}>{params.blockLabel}</text>}
      {t >= ts[7] && t < ts[10] && <rect x="118" y="55" width="526" height="70" rx="12"
        fill="none" stroke="var(--hud-faint)" strokeWidth="2" />}
      {t >= ts[8] && t < ts[8] + .95 && <line
        x1={lerp(132, 625, progressAt(t, ts[8], .95))} x2={lerp(132, 625, progressAt(t, ts[8], .95))}
        y1="48" y2="132" stroke={green} strokeWidth="3" />}
      {s.joinProgress > 0 && <g opacity={s.joinProgress}>
        <rect x={380 - groupWidth / 2 - 8} y="63" width={groupWidth + 16} height="54" rx="8" fill="none" stroke={green} strokeWidth="2" />
        <text x="380" y="145" textAnchor="middle" fill={green} fontSize="17">{params.blockLabel} · 完整交付</text>
      </g>}
      </g>
    </svg>
  </div>;
}
function progressAt(t: number, at: number, duration: number) {
  return easeOut(clamp01((t - at) / duration));
}

/* ════════════ 醒目 · 垫底板(概念总览):照搬隔离 Opus 参考作品「一个人变团队」 ════════════
   深色圆角底板;左:一个 AI(机器人)+ 一整条胶片活 + 爬得极慢的进度;中:箭头 + 流光;
   右:戴安全帽的包工头落下,工人逐个弹簧落地、连线画出、左边胶片对应那段闪一下,
   各自的小胶片并行填满打勾;左边那个 AI 越来越吃力(抖、冒汗)。常驻有呼吸、错开眨眼、走带;最后 0.5s 上移淡出。 */
const TU_AMBER = "var(--hud-acc)";
const TU_INK = "#14161C";
const TU_BONE = "#F4EFE6";
const TU_CYAN = "#7FDBFF";
const TU_DIM = "rgba(244,239,230,0.55)";
const TU_SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const TU_PW = 700; // 面板宽(参考作品)
const TU_PH = 292; // 面板高(参考作品,小注折两行时加高)

const tuClamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const tuProg = (t: number, a: number, d: number) => tuClamp((t - a) / d, 0, 1);
const tuOut = (p: number) => 1 - Math.pow(1 - p, 3);
const tuInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const tuBack = (p: number) => {
  const c = 1.9;
  return p >= 1 ? 1 : 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};
const tuSpring = (p: number) => (p >= 1 ? 1 : 1 - Math.exp(-6 * p) * Math.cos(11 * p));
const tuF = (n: number) => Math.round(n * 100) / 100;
/** 确定性眨眼:每个角色周期不同 */
function tuBlink(t: number, seed: number) {
  const period = 2.9 + seed * 0.53;
  const ph = (t + seed * 1.37) % period;
  if (ph < 0 || ph > 0.16) return 1;
  return 0.12 + 0.88 * Math.abs(ph / 0.08 - 1);
}
/** 每个工人干活时长(参考作品 5 人的节奏,人多就循环) */
const TU_WORK = [3.3, 2.9, 3.6, 3.1, 3.4];

/* ── 排版:先换行(最多两行、自然断开),两行放不下再缩,还不行第二行省略 ── */
const tuGlyph = (ch: string) => (/[⺀-￿]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const tuW = (s: string, fs: number, ls = 0) => Array.from(s).reduce((w, ch) => w + tuGlyph(ch) * fs + ls, 0);
const tuIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const TU_NO_HEAD = /[，。、！？：；,.!?:;）)」』》”’…]/;
function tuSplit2(s: string): [string, string] | null {
  const cs = Array.from(s);
  const ws = cs.map(tuGlyph);
  const tot = ws.reduce((a, b) => a + b, 0);
  let best: { i: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += ws[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    if (tuIsWord(a) && tuIsWord(b)) continue;
    if (TU_NO_HEAD.test(b)) continue;
    const cost = Math.max(acc, tot - acc) - (a === " " || b === " " ? 0.3 : 0);
    if (!best || cost < best.cost) best = { i, cost };
  }
  if (!best) return null;
  return [cs.slice(0, best.i).join("").trimEnd(), cs.slice(best.i).join("").trimStart()];
}
function tuEllip(s: string, fs: number, maxW: number, ls = 0) {
  if (tuW(s, fs, ls) <= maxW) return s;
  const cs = Array.from(s);
  while (cs.length > 1 && tuW(cs.join("") + "…", fs, ls) > maxW) cs.pop();
  return cs.join("").trimEnd() + "…";
}
/** base 原字号;oneMin 单行最多微缩到;min 两行时的下限;maxLines=1 时只缩不折,超了省略 */
function tuFit(s: string, maxW: number, base: number, oneMin: number, min: number, ls = 0, maxLines = 2) {
  for (let fs = base; fs >= oneMin; fs--) if (tuW(s, fs, ls) <= maxW) return { fs, lines: [s] };
  if (maxLines < 2) {
    for (let fs = oneMin; fs >= min; fs--) if (tuW(s, fs, ls) <= maxW) return { fs, lines: [s] };
    return { fs: min, lines: [tuEllip(s, min, maxW, ls)] };
  }
  const two = tuSplit2(s);
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(tuW(two[0], fs, ls), tuW(two[1], fs, ls)) <= maxW) return { fs, lines: two };
  const cs = Array.from(s);
  let l1 = "";
  while (cs.length && tuW(l1 + cs[0], min, ls) <= maxW) l1 += cs.shift();
  return { fs: min, lines: [l1, tuEllip(cs.join("").trimStart(), min, maxW, ls)] };
}

/** 卡片(缩放前)最大宽:横版不越人脸线,竖版左右各留 48(同 ClipFlow / SectionHead 的算法)。
 *  横版人脸线只按默认位置(offsetX=0)、默认大小(scale=1)算:手动拖开卡宽锁住,拉大就真的变大;
 *  出画(离边 48)按真实 scale / offsetX 算 */
function tuMaxWidth(vertical: boolean, position: string, s: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  const edge = 120;
  if (position === "left") {
    const frame = (SW - 48 - edge - ox) / s;
    return vertical ? frame : Math.min(700 - edge, frame);
  }
  if (position === "right") {
    // 右锚点从右边缘缩放:右缘固定在 SW−120+o,左缘 = 右缘 − W·ss,不越过 limitX
    const within = (o: number, limitX: number, ss: number) => (SW - edge + o - limitX) / ss;
    return vertical ? within(ox, 48, s) : Math.min(within(0, 1220, 1), within(ox, 48, s));
  }
  // 居中:只保证不出画(横版居中本来就会压到人,那是选了居中的代价)
  return (SW - 96 - 2 * Math.abs(ox)) / s;
}

/** 机器人:本地坐标原点在头部中心,约 100 单位高(参考作品 robot());person = 圆脑袋小人(通用,不带 AI 意味),动法完全一样 */
function TuRobot(o: {
  x: number; y: number; s: number; op?: number; rot?: number; eye?: string; tip?: string;
  blink: number; look?: number; hat?: boolean; sweat?: number; person?: boolean;
}) {
  const eye = o.eye || TU_CYAN;
  const look = o.look || 0;
  const eh = 13 * o.blink;
  return (
    <g transform={`translate(${tuF(o.x)},${tuF(o.y)}) rotate(${tuF(o.rot || 0)}) scale(${tuF(o.s)})`} opacity={tuF(o.op == null ? 1 : o.op)}>
      <rect x={-24} y={24} width={48} height={24} rx={10} fill={TU_BONE} opacity={0.88} />
      {o.hat ? (
        <>
          <path d="M-36,-30 Q-36,-62 0,-62 Q36,-62 36,-30 Z" fill={TU_AMBER} />
          <rect x={-4} y={-62} width={8} height={30} rx={3} fill="#000" opacity={0.12} />
        </>
      ) : o.person ? null : (
        <>
          <line x1={0} y1={-36} x2={0} y2={-48} stroke={TU_BONE} strokeWidth={4} strokeLinecap="round" />
          <circle cx={0} cy={-51} r={6} fill={o.tip || eye} />
        </>
      )}
      {o.person ? (
        <>
          {/* 小人:圆脑袋 + 深色眼睛;头顶一颗状态点代替天线(颜色同样表示在干活/干完) */}
          <circle cx={0} cy={-7} r={33} fill={TU_BONE} />
          {o.hat && <rect x={-44} y={-36} width={88} height={9} rx={4.5} fill={TU_AMBER} />}
          {!o.hat && <circle cx={0} cy={-50} r={6} fill={o.tip || eye} />}
          <rect x={tuF(-15 + look)} y={tuF(-7 - (11 * o.blink) / 2)} width={8} height={tuF(11 * o.blink)} rx={4} fill={TU_INK} />
          <rect x={tuF(7 + look)} y={tuF(-7 - (11 * o.blink) / 2)} width={8} height={tuF(11 * o.blink)} rx={4} fill={TU_INK} />
        </>
      ) : (
        <>
          <rect x={-38} y={-36} width={76} height={58} rx={19} fill={TU_BONE} />
          {o.hat && <rect x={-44} y={-36} width={88} height={9} rx={4.5} fill={TU_AMBER} />}
          <rect x={-28} y={-22} width={56} height={30} rx={12} fill={TU_INK} />
          <rect x={tuF(-17 + look)} y={tuF(-7 - eh / 2)} width={9} height={tuF(eh)} rx={4} fill={eye} />
          <rect x={tuF(8 + look)} y={tuF(-7 - eh / 2)} width={9} height={tuF(eh)} rx={4} fill={eye} />
        </>
      )}
      {!!o.sweat && <path d="M44,-30 q6,10 0,14 q-6,-4 0,-14 Z" fill={TU_CYAN} opacity={tuF(o.sweat)} />}
    </g>
  );
}

function TeamUpPlate({ params, playToken }: EffectProps<TeamUpParams>) {
  const bare = usePlateBare(); // 新动效·无底板:去掉深色面板和描边,角色/整块活/进度条/箭头保留,灰字调亮
  const vertical = useStageRatio() === "v";
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const tRaw = useCardElapsed(params, playToken);
  const spd = usePlateSpeed(); // 动画速度:三拍卡点/退场秒/工人间隔不动,各段动作本身按它加快
  const { position, accent } = params;
  const person = params.figure === "person";
  const end = (params as { __end?: number }).__end;
  const start = params.__start ?? 0;
  // 有 __end 才退场:卡片时长 = __end − __start;没有就一直停着(overviewOutAt 更早就按它退)
  const dur = typeof end === "number" ? Math.max(0, end - start) : Infinity;
  const outAt = typeof params.overviewOutAt === "number" && params.overviewOutAt > 0 ? params.overviewOutAt : Infinity;
  const EX1 = Math.min(dur, outAt + 0.5 / spd);
  const EX0 = EX1 - 0.5 / spd;
  const t = Math.max(0, Math.min(tRaw, Number.isFinite(EX1) ? EX1 : tRaw));
  const tt = t * spd; // 常驻循环(呼吸/眨眼/走带)的时钟
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => tuProg(t, a + o / spd, d / spd);
  // 卡点 a 之后动作内部的流逝秒数(按 1 倍速计)
  const D = (a: number, o = 0) => (t - a) * spd - o;

  // ── 时间:三拍 = 一个 AI 出场 | 箭头 | 团队成形(参考作品 0 / 0.3 / 1.4);没给或挤在一起就按参考作品的间隔排 ──
  const [soloAt0, arrowAt0, teamAt0] = parseTimes(params.times, 3, [0, 0.3, 1.4]);
  const T0 = Math.max(0, soloAt0);
  const TEAM = teamAt0 >= T0 + 0.6 ? teamAt0 : T0 + 1.4;
  const ARROW = arrowAt0 > T0 + 0.05 && arrowAt0 < TEAM ? arrowAt0 : T0 + 0.3;
  const CUT = Math.max(ARROW, Math.min(T0 + 0.95, TEAM - 0.45)); // 切分虚线预告「拆」
  const N = Math.max(2, Math.min(8, Math.round(params.workers || 5)));
  const GAP = Math.max(0.06, (params.stepMs || 160) / 1000);
  const workerT = (i: number) => TEAM + GAP * (i + 1);
  const workStart = (i: number) => Math.max(workerT(i) + 0.6 / spd, TEAM + (1.3 + 0.15 * i) / spd);
  const lt0 = T0 + 0.6 / spd;
  const lSpan = Number.isFinite(EX0) ? Math.max(1, EX0 - lt0) : 10.4;

  // ── 排版:几个字都按参考作品的位置和字号,长了先折行再缩 ──
  const FX = 499; // 包工头
  const solo = tuFit((params.soloLabel || "").trim(), 150, 29, 26, 20, 1);
  const soloLh = Math.round(solo.fs * 1.12);
  const block = tuFit((params.blockLabel || "").trim(), 190, 30, 26, 20, 2);
  const blockLh = Math.round(block.fs * 1.1);
  const blockTextH = block.lines.length * blockLh;
  const team = tuFit((params.teamLabel || "").trim(), 360, 25, 22, 20, 1);
  const teamLh = Math.round(team.fs * 1.2);
  const lead = tuFit((params.leadLabel || "").trim(), 150, 19, 19, 18, 0, 1);
  const leadW = Math.max(80, tuW(lead.lines[0], lead.fs) + 28);
  const PH = TU_PH + (team.lines.length - 1) * teamLh;
  // 团队小注:参考作品把后半句「各接一段」点成强调色——取末尾最多 4 个字
  const teamChars = Array.from(team.lines.join("\u0000"));
  const plainLen = Array.from((params.teamLabel || "").trim()).length;
  const accN = plainLen >= 5 ? Math.min(4, Math.ceil(plainLen / 2)) : 0;
  let accFrom = teamChars.length;
  for (let k = 0; k < accN && accFrom > 0; ) {
    accFrom--;
    if (teamChars[accFrom] !== "\u0000") k++;
  }

  // 工人排布:参考作品 5 人间距 69.2,中心对准包工头;人多就收窄
  const SP = Math.min(69.2, 346 / N);
  const WX = Array.from({ length: N }, (_, i) => FX + (i - (N - 1) / 2) * SP);
  const WY = 168;
  const segW = 210 / N;
  const cw = Math.min(56, SP - 8);

  // ── 尺寸:安全区内放不下就整体缩 ──
  const cardScale = Number((params as { scale?: number }).scale) || 1;
  const vHalf = (params as { vTier?: string }).vTier === "half";
  const maxW = tuMaxWidth(vertical, position, cardScale, params.offsetX ?? 0);
  // 竖版半让线是躲人像,按默认大小算;出画那条用真实 scale
  const maxH = Math.min(vertical && vHalf ? 700 - 24 - 96 : Infinity, (vertical ? 1920 - 192 : 1080 - 96) / cardScale);
  const z = Math.max(0.5, Math.min(1, maxW / TU_PW, maxH / PH));

  // ── 面板进/出场 ──
  const exitP = Number.isFinite(EX0) ? tuInOut(tuProg(t, EX0, 0.5 / spd)) : 0;
  const inP = tuOut(P(T0, 0, 0.45));
  const plateOp = inP * (1 - exitP);
  const ty = -14 * (1 - inP) - 16 * exitP;
  const sc = 0.965 + 0.035 * inP - 0.02 * exitP;

  // ── 左:一个 AI ──
  const lp = tuBack(P(T0, 0.08, 0.5));
  const idle = Math.sin(tt * 2.2) * 2.2;
  const strain = P(TEAM, 0.8, 1.0); // 团队出来后它越来越吃力
  const shake = strain * Math.sin(tt * 31) * 0.9;
  const ltP = tuOut(P(T0, 0.18, 0.4));
  const sp = tuOut(P(T0, 0.22, 0.55));
  const scroll = (tt * 9) % 21;
  const gl = ((tt * 0.35) % 1.6) - 0.3;
  const cutP = tuOut(tuProg(t, CUT, 0.4 / spd));
  const dashMax = Math.max(14, Math.min(34, (112 - blockTextH) / 2 - 4));
  const lprog = 0.02 + 0.07 * tuProg(t, lt0, lSpan);
  const pbo = tuOut(P(T0, 0.55, 0.4));
  // ── 中:箭头 ──
  const ap = tuInOut(P(ARROW, 0, 0.55));
  const ax0 = 256, ax1 = 306, ay = 172;
  const axe = ax0 + (ax1 - ax0) * ap;
  const hp = tuOut(P(ARROW, 0.4, 0.25));
  // ── 右:包工头 ──
  const fp = P(TEAM, 0, 0.55);
  const bt = tuOut(P(TEAM, 0.15, 0.4));
  const lb = tuOut(tuProg(t, workerT(N - 1) + 0.25 / spd, 0.5 / spd));

  // 整块活上缓慢走动的斜纹(通用的「活在进行」纹理;原作这里是胶片孔,带视频话题,换掉了)。间距 21 = scroll 周期,走起来无缝
  const stripes = (x: number, y: number, w: number, h: number) =>
    Array.from({ length: Math.ceil(w / 21) + 2 }, (_, i) => (
      <rect key={i} x={tuF(x + i * 21 - 21)} y={y} width={8} height={h} fill={TU_INK} opacity={0.1} transform={`skewX(-20)`} style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }} />
    ));
  const textLines = (lines: string[], lh: number, cy: number, fs: number) =>
    lines.map((_, i) => tuF(cy + (i - (lines.length - 1) / 2) * lh + fs * 0.35));

  const soloY = textLines(solo.lines, soloLh, 68, solo.fs);
  const blockY = textLines(block.lines, blockLh, 172, block.fs);
  let teamIdx = 0;

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的上移淡出负责
      // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent] ?? ACCENT_VAR.orange, ...offsetVars(params), opacity: 1, ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
    >
      <div style={{ position: "relative", width: TU_PW * z, height: PH * z }}>
        <svg
          data-fx-role="group"
          data-team-overview={fp > 0 ? "team" : ap > 0 ? "arrow" : "solo"}
          width={TU_PW * z}
          height={PH * z}
          viewBox={`0 0 ${TU_PW} ${PH}`}
          style={{ position: "absolute", left: 0, top: 0, overflow: "visible", fontFamily: TU_SANS, filter: bare ? BARE_SHADOW : undefined }}
        >
          <defs>
            <linearGradient id={`${uid}pg`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1D2029" stopOpacity={0.9} />
              <stop offset="1" stopColor="#101217" stopOpacity={0.9} />
            </linearGradient>
            <linearGradient id={`${uid}edge`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.28} />
              <stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.06} />
              <stop offset="1" style={{ stopColor: TU_AMBER }} stopOpacity={0.35} />
            </linearGradient>
            <filter id={`${uid}sh`} x="-20%" y="-20%" width="140%" height="160%">
              <feDropShadow dx="0" dy="14" stdDeviation="18" floodColor="#000" floodOpacity="0.35" />
            </filter>
            <clipPath id={`${uid}slab`}>
              <rect x={28} y={116} width={210} height={112} rx={12} />
            </clipPath>
          </defs>
          <g transform={`translate(0,${tuF(ty)}) scale(${tuF(sc * 1000) / 1000})`} opacity={tuF(plateOp)}>
            {/* 面板 */}
            {!bare && <rect x={0} y={0} width={TU_PW} height={PH} rx={22} fill={`url(#${uid}pg)`} filter={`url(#${uid}sh)`} />}
            {!bare && <rect x={0.75} y={0.75} width={TU_PW - 1.5} height={PH - 1.5} rx={21.5} fill="none" stroke={`url(#${uid}edge)`} strokeWidth={1.5} />}

            {/* ── 左:一个 AI + 整条活 ── */}
            <TuRobot
              x={60 + shake} y={64 + idle * 0.6} s={0.62 * lp} op={P(T0, 0.08, 0.15)} eye={TU_AMBER} tip={TU_AMBER} person={person}
              blink={tuBlink(tt, 0)} look={3} rot={-4 * strain + Math.sin(tt * 1.3) * 1.5}
              sweat={strain * (0.6 + 0.4 * Math.sin(tt * 4))}
            />
            <text x={tuF(104 - 10 * (1 - ltP))} fontSize={solo.fs} fontWeight={700} fill={TU_BONE} opacity={tuF(ltP)} letterSpacing={1}>
              {solo.lines.map((l, i) => (
                <tspan key={i} x={tuF(104 - 10 * (1 - ltP))} y={soloY[i]}>{l}</tspan>
              ))}
            </text>
            <g opacity={tuF(sp)} transform={`translate(0,${tuF(14 * (1 - sp))})`}>
              <rect x={28} y={116} width={210} height={112} rx={12} fill={TU_AMBER} />
              <g clipPath={`url(#${uid}slab)`}>
                {/* 片子缓慢走动,带一点光泽 */}
                <g transform={`translate(${tuF(-scroll)},0)`}>{stripes(28, 116, 252, 112)}</g>
                <rect x={tuF(28 + gl * 210 - 30)} y={116} width={40} height={112} fill="#FFFFFF" opacity={0.16} transform="skewX(-18)" />
                {/* 切分虚线(预告「拆」)+ 交接闪光 */}
                {Array.from({ length: N - 1 }, (_, k) => {
                  const cx = tuF(28 + segW * (k + 1));
                  const lh = dashMax * cutP;
                  return (
                    <g key={k} stroke={TU_INK} strokeWidth={2} strokeDasharray="5 4" opacity={0.6}>
                      <line x1={cx} y1={116} x2={cx} y2={tuF(116 + lh)} />
                      <line x1={cx} y1={228} x2={cx} y2={tuF(228 - lh)} />
                    </g>
                  );
                })}
                {Array.from({ length: N }, (_, j) => {
                  const fl = tuProg(t, workerT(j), 0.38 / spd);
                  const flo = fl > 0 && fl < 1 ? Math.sin(fl * Math.PI) * 0.45 : 0;
                  return flo > 0 ? <rect key={j} x={tuF(28 + segW * j)} y={116} width={tuF(segW)} height={112} fill="#FFFFFF" opacity={tuF(flo)} /> : null;
                })}
              </g>
              <text textAnchor="middle" fontSize={block.fs} fontWeight={800} fill={TU_INK} letterSpacing={2}>
                {block.lines.map((l, i) => (
                  <tspan key={i} x={133} y={blockY[i]}>{l}</tspan>
                ))}
              </text>
            </g>
            {/* 左侧进度:爬得极慢 */}
            <g opacity={tuF(pbo)}>
              <rect x={28} y={246} width={160} height={6} rx={3} fill="rgba(244,239,230,0.14)" />
              <rect x={28} y={246} width={tuF(160 * lprog)} height={6} rx={3} fill={TU_AMBER} />
              <text x={238} y={255} textAnchor="end" fontSize={18} fontWeight={600} fill={bare ? "rgba(244,239,230,0.88)" : TU_DIM}>{Math.round(lprog * 100)}%</text>
            </g>

            {/* ── 中:箭头 + 流动光点 ── */}
            <line x1={ax0} y1={ay} x2={tuF(axe)} y2={ay} stroke={TU_BONE} strokeWidth={4} strokeLinecap="round" opacity={ap > 0 ? 0.85 : 0} />
            {hp > 0 && (
              <path
                d={`M${tuF(axe - 13)},${tuF(ay - 12 * hp)} L${tuF(axe + 1)},${ay} L${tuF(axe - 13)},${tuF(ay + 12 * hp)}`}
                fill="none" stroke={TU_BONE} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" opacity={0.85}
              />
            )}
            {D(ARROW) > 0.6 &&
              [0, 1].map((d) => {
                const q = (tt * 0.9 + d * 0.5) % 1;
                return <circle key={d} cx={tuF(ax0 + (ax1 - ax0 - 10) * q)} cy={ay} r={3.2} fill={TU_AMBER} opacity={tuF(Math.sin(q * Math.PI) * 0.9)} />;
              })}

            {/* ── 右:包工头 + 工人 ── */}
            {fp > 0 && (
              <>
                <TuRobot
                  x={FX} y={60 - 30 * (1 - tuOut(fp)) + Math.sin(tt * 2 + 1) * 1.6} s={0.6 * tuBack(fp)} op={P(TEAM, 0, 0.12)} hat person={person}
                  eye={TU_AMBER} blink={tuBlink(tt, 1)} look={Math.sin(tt * 0.9) * 3}
                />
                <g opacity={tuF(bt)} transform={`translate(${tuF(-8 * (1 - bt))},0)`}>
                  <rect x={536} y={44} width={tuF(leadW)} height={32} rx={16} fill={TU_AMBER} fillOpacity={0.16} stroke={TU_AMBER} strokeOpacity={0.6} />
                  <text x={tuF(536 + leadW / 2)} y={60 + lead.fs * 0.37} textAnchor="middle" fontSize={lead.fs} fontWeight={700} fill={TU_AMBER}>{lead.lines[0]}</text>
                </g>
              </>
            )}
            {WX.map((x, w) => {
              const t0 = workerT(w);
              const wp = tuProg(t, t0, 0.6 / spd);
              if (wp <= 0) return null;
              // 连接线:从包工头往下分叉,随工人落地画出
              const lpp = tuOut(tuProg(t, t0 - 0.04 / spd, 0.3 / spd));
              const busY = 108;
              const pathLen = Math.abs(x - FX) + 26;
              const ws = workStart(w);
              const wd = TU_WORK[w % TU_WORK.length] / spd;
              const pr = tuProg(t, ws, wd);
              const done = pr >= 1;
              const hop = done ? Math.sin(tuProg(t, ws + wd, 0.35 / spd) * Math.PI) * 7 : 0;
              const busy = pr > 0 && !done ? Math.abs(Math.sin(tt * 9 + w * 1.3)) * 2.2 : Math.sin(tt * 2.1 + w * 0.9) * 1.4;
              const drop = 34 * (1 - tuSpring(wp));
              const cp = tuBack(tuProg(t, t0 + 0.12 / spd, 0.4 / spd));
              const ch = 24, cx0 = x - cw / 2, cy0 = 206;
              const ck = done ? tuOut(tuProg(t, ws + wd, 0.3 / spd)) : 0;
              return (
                <g key={w}>
                  <path
                    d={`M${FX},${busY - 14} L${FX},${busY} L${tuF(x)},${busY} L${tuF(x)},${busY + 18}`}
                    fill="none" stroke={TU_BONE} strokeOpacity={0.32} strokeWidth={2} strokeLinejoin="round"
                    strokeDasharray={tuF(pathLen + 20)} strokeDashoffset={tuF((pathLen + 20) * (1 - lpp))}
                  />
                  <TuRobot
                    x={x} y={WY - drop - busy - hop} s={0.46 * (0.4 + 0.6 * tuBack(tuProg(t, t0, 0.45 / spd)))} op={tuProg(t, t0, 0.1 / spd)} person={person}
                    blink={tuBlink(tt, w + 2)} look={pr > 0 && !done ? 0 : Math.sin(tt * 0.7 + w) * 3}
                    eye={done ? TU_AMBER : TU_CYAN} tip={done ? TU_AMBER : TU_CYAN}
                  />
                  {/* 每人一段:小胶片块,并行填满、打勾 */}
                  {cp > 0 && (
                    <g transform={`translate(${tuF(x)},${cy0 + ch / 2}) scale(${tuF(cp)}) translate(${tuF(-x)},${-(cy0 + ch / 2)})`}>
                      <rect x={tuF(cx0)} y={cy0} width={tuF(cw)} height={ch} rx={6} fill={TU_AMBER} fillOpacity={0.14} stroke={TU_AMBER} strokeOpacity={0.7} strokeWidth={1.5} />
                      <rect x={tuF(cx0)} y={cy0} width={tuF(cw * tuInOut(pr))} height={ch} rx={6} fill={TU_AMBER} />
                      {done ? (
                        <path
                          d={`M${tuF(x - 7)},${cy0 + 12} l5,5 l10,-10`} fill="none" stroke={TU_INK} strokeWidth={3}
                          strokeLinecap="round" strokeLinejoin="round" strokeDasharray={24} strokeDashoffset={tuF(24 * (1 - ck))}
                        />
                      ) : (
                        <text x={tuF(x)} y={cy0 + 18} textAnchor="middle" fontSize={15} fontWeight={700} fill={tuInOut(pr) > 0.5 ? TU_INK : TU_AMBER}>
                          {w + 1}
                        </text>
                      )}
                    </g>
                  )}
                </g>
              );
            })}
            {/* 标注 */}
            {lb > 0 && (
              <text textAnchor="middle" fontSize={team.fs} fontWeight={700} fill={TU_BONE} opacity={tuF(lb)} letterSpacing={1}>
                {team.lines.map((l, i) => {
                  const cs = Array.from(l);
                  const from = teamIdx;
                  teamIdx += cs.length + 1;
                  const cut = Math.max(0, Math.min(cs.length, accFrom - from));
                  return (
                    <tspan key={i} x={FX} y={tuF(272 + i * teamLh + 10 * (1 - lb))}>
                      {cs.slice(0, cut).join("")}
                      {cut < cs.length && <tspan fill={TU_AMBER}>{cs.slice(cut).join("")}</tspan>}
                    </tspan>
                  );
                })}
              </text>
            )}
          </g>
        </svg>
      </div>
    </div>
  );
}

export const teamUpDef: EffectDef<TeamUpParams> = {
  id: "team-up",
  name: "TeamUp",
  description: "一人变团队 · 一个人推不动整块活,炸成 N 份,包工头+工人逐个上场各接一份,再拼回一条",
  tags: ["聚散飞行", "塌缩收拢"],
  selfPosition: true,
  vTier: "half",

  defaults: {
    theme: "dark",
    position: "left",
    times: "0|2|5",
    joinAt: 0,
    workers: 5,
    soloLabel: "一个人在扛",
    blockLabel: "整块活",
    teamLabel: "整队人一起上",
    leadLabel: "包工头",
    figure: "robot",
    stepMs: 160,
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "overview", label: "概念总览(三拍改为单人/箭头/团队)", type: "toggle" },
    { key: "overviewOutAt", label: "总览退场秒(相对卡片起点)", type: "range", min: 0, max: 30, step: 0.01, unit: "s" },
    { key: "sceneTimes", label: "连续场景11拍:团队|负责人|拆分|分发|上下文|历史|隔离|交付|检查|规格|合并(空=旧版)", type: "text" },
    { key: "sceneCamera", label: "连续场景轻推近(负责人/独立上下文)", type: "toggle" },
    { key: "times", label: "三拍卡点(| 分隔):一个人出场 | 整块活压过来 | 团队成形", type: "text" },
    { key: "joinAt", label: "碎块拼回一条的秒(0 = 成形后 2.4s)", type: "range", min: 0, max: 30, step: 0.1, unit: "s" },
    { key: "workers", label: "工人数(活拆成几份)", type: "range", min: 2, max: 8, step: 1 },
    { key: "soloLabel", label: "一个人阶段小注", type: "text" },
    { key: "blockLabel", label: "整块活上的字", type: "text" },
    { key: "teamLabel", label: "团队成形后小注", type: "text" },
    { key: "leadLabel", label: "包工头名牌", type: "text" },
    {
      key: "figure",
      label: "角色画法(概念总览·精修版)",
      type: "select",
      options: [
        { label: "机器人", value: "robot" },
        { label: "小人", value: "person" },
      ],
    },
    { key: "stepMs", label: "工人逐个弹入间隔", type: "range", min: 60, max: 600, step: 20, unit: "ms" },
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
  Component: TeamUpRouter,
};
