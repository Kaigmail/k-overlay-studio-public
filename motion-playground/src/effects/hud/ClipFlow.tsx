import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../types";
import { easeOutExpo, useEnter } from "../useAnimation";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { LocalRerun } from "./LocalRerun";
import { PairedTracks } from "./PairedTracks";
import { SameOut } from "./ClipFlowSameOut";
import { useEmph, EMPH_CONTROL, BARE_SHADOW, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
} from "./accent";

export interface ClipFlowParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** conveyor 传送带 / drop 入库 / pick 选中飞出 / rerun 单段重做回位 */
  mode: "conveyor" | "drop" | "pick" | "rerun" | "paired" | "sameout";
  /** sameout:出货卡的画面(图/视频,每张都一样 = 同款) */
  outSrc?: string;
  /** sameout:出货台上砸的结论章文字(空 = 不盖)和盖下秒(相对本卡 start) */
  stampText?: string;
  stampAt?: number;
  /** sameout:传送带+机器 / 出货台 各自的位移(画布上可单独拖) */
  flowX?: number;
  flowY?: number;
  trayX?: number;
  trayY?: number;
  trackDurations?: string;
  /** rerun only: 1-based clip number; times = select | run | returned and replaced. */
  rerunIndex?: number;
  /** 素材块:emoji,或「emoji 标签」;| 分隔 */
  items: string;
  /** 机器 / 落袋区 / 素材库 的名字 */
  label: string;
  /** conveyor 左侧小标 / pick 产出条小标 */
  inLabel?: string;
  /** conveyor 右侧小标 / pick 产出条标签 */
  outLabel?: string;
  /** 卡点(相对本卡 start,秒):drop = 每块落袋时刻;pick = 扫描增强|选中飞出 */
  times?: string;
  /** conveyor 单块通过周期 / drop 无 times 时的间隔(秒) */
  periodSec?: number;
  /** pick 模式选中的两个格序号(0 起,| 分隔) */
  picks?: string;
  /** drop 模式:落袋区中间的 App 图标(图路径);素材块会被它"吸进去" */
  zoneIcon?: string;
  /** feed 版:图标中枢的横向位置(px,越小离来源卡越近) */
  hubX?: number;
  /** 新动效(双轨):右上角计数前面的字,空 = 只显示「N / 总数」 */
  countLabel?: string;
  /** 新动效(双轨):产出条的样子,film = 胶片孔 + 分帧线,plain = 纯色条 */
  barStyle?: "film" | "plain";
  /** 传送带收拢成工位的秒(conveyor;空或 -1 = 不收拢) */
  collapseAt?: number;
  /** 收拢后正中砸下的字({n} 换成工位数) */
  collapseText?: string;
  accent: string;
  offsetX?: number;
  offsetY?: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const frac = (v: number) => v - Math.floor(v);

function parseItems(items: string) {
  return items
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const sp = s.indexOf(" ");
      return sp > 0 ? { ic: s.slice(0, sp), lb: s.slice(sp + 1).trim() } : { ic: s, lb: "" };
    });
}

/** 素材块图标:矢量图标名画成图标,其余(emoji)原样显示 */
function itemIcon(ic: string, size = 30) {
  return hasVecIcon(ic) ? <VecIcon name={ic} size={size} /> : ic;
}

function parseTimes(times?: string) {
  return (times ?? "")
    .split("|")
    .map((s) => parseFloat(s.trim()))
    .filter((v) => Number.isFinite(v));
}

/* ---------- conveyor:全自动流水线 —— 素材块穿过多个工位(label 用 | 分隔),
     每过一站被"处理"一次(摆正→描边→打勾),工位齿轮常转、块经过时脉冲发光,
     尾端吐出成品条。单工位时就是老的「素材→机器→成片」。 ---------- */
/* 收拢成工位时传送带停住、淡掉,
   各站往中间收成一排大工位格子逐个弹起,一个大数字「N 步」砸进正中。 */
function Conveyor({ p, elapsed: raw }: { p: ClipFlowParams; elapsed: number }) {
  const cAt = Number(p.collapseAt);
  const collapsing = Number.isFinite(cAt) && cAt >= 0 && raw >= cAt;
  const elapsed = collapsing ? cAt : raw; // 收拢后传送带停住
  const kc = collapsing ? Math.min(1, (raw - cAt) / 0.5) : 0;
  const its = parseItems(p.items);
  const n = Math.max(2, its.length);
  const stations = (p.label || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  const ns = Math.max(1, stations.length);
  const PRE = 116; // 入料段
  const GAPX = 126; // 站距
  const trackW = PRE + (ns - 1) * GAPX + 64; // chip 在这里被吸收
  const stationXs = stations.map((_, i) => PRE + i * GAPX);
  const period = (p.periodSec ?? 2.2) * n;
  const OUT_W = 170;
  const FRAME_W = 62;
  const scroll = frac((elapsed / (p.periodSec ?? 2.2)) * 0.5) * FRAME_W;
  const gearDeg = (elapsed * 140) % 360;

  // 每块 chip 的位置与"已被几站处理过"
  const chips = its.map((it, i) => {
    const u = frac(elapsed / period + i / n);
    if (u > 0.94) return null;
    const x = clamp01(u / 0.84) * trackW;
    const absorb = clamp01((u - 0.84) / 0.1);
    const passed = stationXs.filter((sx) => x > sx + 8).length;
    const near = stationXs.some((sx) => Math.abs(x - sx) < 18);
    return { it, x, absorb, passed, near, tilt: ((i * 53) % 13) - 6 };
  });

  const collapse = collapsing ? (
    <div className="cfw-collapse">
      <div className="cfw-cst-row">
        {stations.map((st, i) => {
          const k = Math.min(1, Math.max(0, (raw - cAt - 0.15 - i * 0.1) / 0.3));
          const pop = k <= 0 ? 0 : 1 + 0.15 * Math.sin(Math.PI * k);
          return (
            <div key={i} className="cfw-cst" style={{ opacity: k, transform: `translateY(${((1 - k) * 30).toFixed(1)}px) scale(${pop.toFixed(3)})` }}>
              <b>{i + 1}</b>
              <span>{st}</span>
            </div>
          );
        })}
      </div>
      {(() => {
        const t0 = cAt + 0.3 + ns * 0.1;
        const k = Math.min(1, Math.max(0, (raw - t0) / 0.2));
        if (k <= 0) return null;
        return (
          <div className="cfw-cst-big" style={{ opacity: k, transform: `translate(-50%, -50%) scale(${(2.4 - 1.4 * k * k).toFixed(3)})` }}>
            {(p.collapseText || "{n} 步").replace("{n}", String(ns))}
          </div>
        );
      })()}
    </div>
  ) : null;

  return (
    <div className="cfw-flowline" style={collapsing ? { position: "relative" } : undefined}>
      {collapse}
      <div className="cfw-flow-top" style={kc > 0 ? { opacity: 1 - kc } : undefined}>
        <span className="cfw-mini">{p.inLabel || ""}</span>
        <span className="cfw-auto">
          AUTOMATION
          <span className="cfw-gear" style={{ transform: `rotate(${gearDeg.toFixed(0)}deg)` }}>
            ⚙
          </span>
        </span>
        <span className="cfw-mini">{p.outLabel || ""}</span>
      </div>
      <div className="cfw-flow-row" style={kc > 0 ? { opacity: 1 - kc, transform: `scaleX(${(1 - 0.3 * kc).toFixed(3)})` } : undefined}>
        <div className="cfw-track" style={{ width: trackW }}>
          <div
            className="cfw-belt-dash"
            style={{ backgroundPositionX: `${-frac(elapsed * 0.55) * 36}px` }}
          />
          {stationXs.map((sx, i) => {
            const hot = chips.some((c) => c && Math.abs(c.x - sx) < 18);
            return (
              <div key={i} className={`cfw-station ${hot ? "is-hot" : ""}`} style={{ left: sx }}>
                <span
                  className="cfw-gear cfw-gear--st"
                  style={{ transform: `rotate(${gearDeg.toFixed(0)}deg)` }}
                >
                  ⚙
                </span>
                <span className="cfw-ringgate" />
                <div data-fx-role="item" className="cfw-st-lb">{stations[i]}</div>
              </div>
            );
          })}
          {chips.map(
            (c, i) =>
              c && (
                <div
                  key={i}
                  data-fx-role="item" className={`cfw-chip ${c.passed >= 1 ? "is-neat" : ""}`}
                  style={{
                    left: `${c.x.toFixed(1)}px`,
                    opacity: (1 - c.absorb).toFixed(2),
                    transform: `translate(-50%, -50%) rotate(${c.passed >= 1 ? 0 : c.tilt}deg) scale(${(
                      (c.near ? 1.14 : 1) *
                      (1 - 0.45 * c.absorb)
                    ).toFixed(3)})`,
                  }}
                >
                  {c.passed >= ns ? "✓" : itemIcon(c.it.ic)}
                </div>
              ),
          )}
        </div>
        <div data-fx-role="item" className="cfw-out" style={{ width: OUT_W }}>
          <div className="cfw-strip" style={{ transform: `translateX(${(-scroll).toFixed(1)}px)` }}>
            {Array.from({ length: 6 }).map((_, j) => (
              <div key={j} className="cfw-frame" style={{ width: FRAME_W - 10 }}>
                <span className="cfw-sprk" />
                ✓
                <span className="cfw-sprk" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- feed:语义流程版 —— 来源卡沿弧线飞进 App 图标(外环旋转=运转中),
     全部交付后右侧吐出成片帧。zoneIcon 填了图标时 drop 模式走这里。 ---------- */
function FeedHub({ p, elapsed }: { p: ClipFlowParams; elapsed: number }) {
  const its = parseItems(p.items);
  const ts = parseTimes(p.times);
  const gap = p.periodSec ?? 1.6;
  const lands = its.map((_, i) => ts[i] ?? 0.6 + i * gap);
  const outAt = ts[its.length] ?? Math.max(...lands, 0) + 0.5;
  const FLY = 0.9;
  const HUB: [number, number] = [p.hubX ?? 320, 150];
  const srcPos = (i: number): [number, number] => [88, 56 + i * 95];

  const gulp =
    1 + 0.24 * Math.max(0, ...lands.map((t) => (elapsed >= t ? 1 - clamp01((elapsed - t) / 0.3) : 0)));
  const ringDeg = (elapsed * 50) % 360;
  const landed = lands.filter((t) => elapsed >= t).length;
  const outK = elapsed - outAt;

  return (
    <div className="cfw-feed">
      <div className="cfw-mini cfw-feed-in">{p.inLabel || ""}</div>
      {/* 来源列:交付后留浅残影 + 橙勾 */}
      {its.map((it, i) => {
        const t = lands[i];
        const gone = elapsed >= t;
        const [x, y] = srcPos(i);
        return (
          <div
            key={`s${i}`}
            data-fx-role="item" className={`cfw-src ${gone ? "is-given" : ""}`}
            style={{ left: x - 75, top: y - 34 }}
          >
            <span data-fx-role="icon" className="cfw-src-ic">{itemIcon(it.ic, 28)}</span>
            <span className="cfw-src-lb">{it.lb || (hasVecIcon(it.ic) ? "" : it.ic)}</span>
            {gone && <span className="cfw-src-ok">✓</span>}
          </div>
        );
      })}
      {/* 飞行中的块:贝塞尔弧线滑向图标 */}
      {its.map((it, i) => {
        const t = lands[i];
        const d = clamp01((elapsed - (t - FLY)) / FLY);
        if (d <= 0 || elapsed >= t) return null;
        const e = easeOutExpo(d);
        const [x0, y0] = srcPos(i);
        const mx = (x0 + HUB[0]) / 2;
        const u = 1 - e;
        const x = u * u * (x0 + 60) + 2 * u * e * mx + e * e * HUB[0];
        const y = u * u * y0 + 2 * u * e * (y0 - 46) + e * e * HUB[1];
        return (
          <div
            key={`f${i}`}
            className="cfw-fly"
            style={{ left: x, top: y, transform: `translate(-50%, -50%) scale(${(1 - 0.3 * e).toFixed(3)})` }}
          >
            {itemIcon(it.ic, 28)}
          </div>
        );
      })}
      {/* 中枢:图标 + 旋转虚线环 + 计数 */}
      <div className="cfw-hub" style={{ left: HUB[0], top: HUB[1] }}>
        <svg className="cfw-hub-ring" viewBox="0 0 150 150" width="150" height="150">
          <circle
            cx="75"
            cy="75"
            r="64"
            fill="none"
            stroke="var(--hud-acc)"
            strokeWidth="3"
            strokeDasharray="10 12"
            strokeLinecap="round"
            transform={`rotate(${ringDeg.toFixed(1)} 75 75)`}
            opacity="0.85"
          />
        </svg>
        <img
          className="cfw-hub-ic"
          src={(p.zoneIcon ?? "").trim()}
          alt=""
          style={{ transform: `translate(-50%, -50%) scale(${gulp.toFixed(3)})` }}
        />
        <span className="cfw-count cfw-hub-count">×{landed}</span>
        <div data-fx-role="item" className="cfw-hub-lb">{p.label}</div>
      </div>
      {/* 产出:成片帧从图标右侧滑出 */}
      {outK > 0 && (
        <div className="cfw-feed-out">
          {Array.from({ length: 4 }).map((_, j) => {
            const e = easeOutExpo(clamp01((outK - j * 0.32) / 0.55));
            if (e <= 0) return null;
            return (
              <div
                key={j}
                className="cfw-frame"
                style={{
                  position: "absolute",
                  left: HUB[0] + 72 + e * (42 + j * 58),
                  top: 122,
                  width: 50,
                  opacity: e.toFixed(2),
                }}
              >
                <span className="cfw-sprk" />
                ✓
                <span className="cfw-sprk" />
              </div>
            );
          })}
          <div
            className="cfw-mini cfw-feed-outlb"
            style={{ left: HUB[0] + 118, opacity: Math.min(1, outK * 1.6).toFixed(2) }}
          >
            {p.outLabel || ""}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- drop:光标把素材块一个个拖进落袋区;
     zoneIcon 填了 App 图标时,块会飞向图标被"吸进去",图标弹一下 +1 ---------- */
function Drop({ p, elapsed }: { p: ClipFlowParams; elapsed: number }) {
  if ((p.zoneIcon ?? "").trim()) return <FeedHub p={p} elapsed={elapsed} />;
  const its = parseItems(p.items);
  const ts = parseTimes(p.times);
  const gap = p.periodSec ?? 1.6;
  const lands = its.map((_, i) => ts[i] ?? 0.6 + i * gap);
  const DRAG = 1.0; // 拖拽时长
  const W = 560;
  const ZONE_Y = 176;
  const zi = (p.zoneIcon ?? "").trim();
  const landed = lands.filter((t) => elapsed >= t).length;

  let cursor: { x: number; y: number } | null = null;
  const chips = its.map((it, i) => {
    const t = lands[i];
    // 落点:有图标 → 全部飞向图标中心被吸收;无图标 → 排排坐进袋
    const x1 = zi ? W / 2 : 46 + (i % 4) * 122;
    const y1 = zi ? ZONE_Y + 52 : ZONE_Y + 46;
    if (elapsed >= t) {
      if (zi) {
        const sink = clamp01((elapsed - t) / 0.32); // 被吸进图标:缩小消失
        if (sink >= 1) return null;
        return { it, x: x1, y: y1, s: 1 - 0.75 * sink, o: 1 - sink };
      }
      const pop = 1 + 0.22 * Math.max(0, 1 - (elapsed - t) / 0.28);
      return { it, x: x1, y: y1, s: pop, o: 1 };
    }
    const d = clamp01((elapsed - (t - DRAG)) / DRAG);
    if (d <= 0) return null;
    const e = easeOutExpo(d);
    const x0 = W - 120 - (i % 2) * 46;
    const y0 = -6;
    const x = x0 + (x1 - x0) * e;
    const y = y0 + (y1 - y0) * e + Math.sin(e * Math.PI) * -34; // 拎起再放下的弧线
    cursor = { x: x + 30, y: y + 30 };
    return { it, x, y, s: 1.06, o: 0.98 };
  });
  if (!cursor) {
    const nextIdx = lands.findIndex((t) => elapsed < t - DRAG);
    if (nextIdx >= 0) cursor = { x: W - 96, y: 30 + Math.sin(elapsed * 2.4) * 8 };
  }
  const justLanded = lands.some((t) => elapsed >= t && elapsed - t < 0.3);
  // 图标吞下素材时弹一下
  const gulp = zi
    ? 1 + 0.28 * Math.max(0, ...lands.map((t) => (elapsed >= t ? 1 - clamp01((elapsed - t) / 0.3) : 0)))
    : 1;

  return (
    <div className="cfw-drop" style={{ width: W }}>
      {chips.map(
        (c, i) =>
          c && (
            <div
              key={i}
              data-fx-role="item" className="cfw-chip cfw-chip--free"
              style={{
                left: c.x,
                top: c.y,
                opacity: c.o,
                transform: `translate(-50%, -50%) scale(${c.s.toFixed(3)})`,
              }}
            >
              {itemIcon(c.it.ic)}
              {c.it.lb ? <span data-fx-role="item" className="cfw-chip-lb">{c.it.lb}</span> : null}
            </div>
          ),
      )}
      <div
        className={`cfw-zone ${zi ? "cfw-zone--app" : ""} ${justLanded ? "is-hit" : ""}`}
        style={{ top: ZONE_Y }}
      >
        {zi && (
          <img
            className="cfw-zone-ic"
            src={zi}
            alt=""
            style={{ transform: `scale(${gulp.toFixed(3)})` }}
          />
        )}
        <span data-fx-role="item" className="cfw-zone-lb">{p.label}</span>
        <span className="cfw-count">×{landed}</span>
      </div>
      {cursor && (
        <div className="cfw-cursor" style={{ left: cursor.x, top: cursor.y }}>
          ➤
        </div>
      )}
    </div>
  );
}

/* ---------- pick:扫描线扫素材库,两格被选中飞进产出条 ---------- */
function Pick({ p, elapsed }: { p: ClipFlowParams; elapsed: number }) {
  const its = parseItems(p.items);
  const ts = parseTimes(p.times);
  const scanAt = ts[0] ?? 0;
  const flyAt = ts[1] ?? scanAt + 4;
  const picks = (p.picks ?? "6|13")
    .split("|")
    .map((s) => parseInt(s.trim(), 10))
    .filter((v) => Number.isFinite(v))
    .slice(0, 2);

  const COLS = 5;
  const ROWS = 3;
  const CW = 104;
  const CH = 64;
  const GAP = 10;
  const GRID_W = COLS * CW + (COLS - 1) * GAP;
  const beamOn = elapsed >= scanAt;
  const beamX = frac(elapsed * 0.34) < 0.5 ? frac(elapsed * 0.34) * 2 : (1 - frac(elapsed * 0.34)) * 2;
  const STRIP_Y = ROWS * (CH + GAP) + 52;

  return (
    <div className="cfw-pick" style={{ width: GRID_W }}>
      <div className="cfw-mini">{p.label}</div>
      <div className="cfw-grid" style={{ height: ROWS * (CH + GAP) - GAP }}>
        {Array.from({ length: COLS * ROWS }).map((_, i) => {
          const col = i % COLS;
          const row = Math.floor(i / COLS);
          const x0 = col * (CW + GAP);
          const y0 = row * (CH + GAP);
          const isPick = picks.includes(i);
          const shim = 0.42 + 0.18 * Math.sin(elapsed * 1.8 + i * 1.7);
          if (isPick && elapsed >= flyAt - 0.7) {
            const slot = picks.indexOf(i);
            const f = easeOutExpo(clamp01((elapsed - flyAt) / 0.8));
            const x1 = GRID_W / 2 - CW - 12 + slot * (CW + 24);
            const y1 = STRIP_Y;
            const ring = clamp01((elapsed - (flyAt - 0.7)) / 0.4);
            return (
              <div
                key={i}
                className="cfw-cell is-pick"
                style={{
                  left: x0 + (x1 - x0) * f,
                  top: y0 + (y1 - y0) * f,
                  width: CW,
                  height: CH,
                  opacity: 1,
                  boxShadow: `0 0 0 ${(3 * ring).toFixed(1)}px var(--hud-acc)`,
                  zIndex: 5,
                }}
              >
                <span data-fx-role="icon" className="cfw-cell-ic">
                  {(() => { const ic = its[i % Math.max(1, its.length)]?.ic ?? "aperture";
                    return hasVecIcon(ic) ? <VecIcon name={ic} size={30} /> : ic; })()}
                </span>
                <span className="cfw-cell-sprk" />
                {f >= 1 ? <span className="cfw-ok">✓</span> : null}
              </div>
            );
          }
          return (
            <div
              key={i}
              className="cfw-cell"
              style={{ left: x0, top: y0, width: CW, height: CH, opacity: shim.toFixed(2) }}
            >
              <span data-fx-role="icon" className="cfw-cell-ic">
                {(() => { const ic = its[i % Math.max(1, its.length)]?.ic ?? "aperture";
                  return hasVecIcon(ic) ? <VecIcon name={ic} size={30} /> : ic; })()}
              </span>
              <span className="cfw-cell-sprk" />
            </div>
          );
        })}
        <div
          className="cfw-beam"
          style={{
            left: `${(beamX * (GRID_W - 46)).toFixed(1)}px`,
            opacity: beamOn ? 0.6 : 0.22,
          }}
        />
        {/* 接收托盘 + 占位槽:和格子同一坐标系,飞落点 = 槽心 */}
        <div
          data-fx-role="bar" className="cfw-strip-bar"
          style={{ left: -2, top: STRIP_Y - 18, width: GRID_W, zIndex: 0 }}
        >
          <span className="cfw-mini">{p.outLabel || ""}</span>
        </div>
        {[0, 1].map((slot) => (
          <span
            key={`slot${slot}`}
            className="cfw-slot"
            style={{
              left: GRID_W / 2 - CW - 12 + slot * (CW + 24) - 4,
              top: STRIP_Y - 4,
              width: CW + 8,
              height: CH + 8,
            }}
          />
        ))}
      </div>
    </div>
  );
}

/* ======================= 醒目 · 垫底板(只做 paired「照着字幕切」)=======================
   动法逐拍照搬隔离 Opus 的一次性作品 solo/clip-flow/board.html 的 renderAt:
   面板回弹进场 → 标题/列标签/字幕卡依次进 → 切刀机竖向弹开、齿轮转、扫描线上下走 →
   每句字幕先往后缩一下蓄力,再被吸进切刀机,右边同时挤出按时长成比例的镜头,
   切断那一刻闪光 + 火花 + 回弹,刀位弹簧跳到下一行 → 停留期播放头按真实比例扫过镜头,
   正在播的镜头和对应字幕点亮、其余压暗 → 面板左移淡出。
   参考作品写死的三句字幕/三段时长/时间点换成卡片参数:trackDurations(段数不固定)、
   items(每段字幕文字,空 = 「第 N 段」)、label/inLabel/outLabel、times(见 cfPlateTiming)。
   通用化:计数前缀(countLabel,默认「已切」)、产出条样式(barStyle,胶片/纯色)可改;
   inLabel/outLabel 留空时不再回落成「字幕/镜头」,而是不显示列小标、只留编号。
   只用于 mode === "paired";其他模式(conveyor/drop/pick/rerun)不支持垫底板,照旧走原卡。
   theme / periodSec / speed 在垫底板下不起作用(参考作品只有深色底板一种,时间全由 t 决定)。 */
const cfCl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const cfSeg = (t: number, a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : cfCl((t - a) / (b - a))); // 先比端点:退场时刻为 Infinity(没有 __end)时不出 NaN
const cfOC = (x: number) => 1 - Math.pow(1 - x, 3);
const cfIC = (x: number) => x * x * x;
const cfIoS = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);
const cfOBack = (x: number) => {
  const c = 1.5;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};
const cfSpring = (dt: number, k: number, w: number) => (dt <= 0 ? 0 : 1 - Math.exp(-k * dt) * Math.cos(w * dt));
const CF_MONO = '"SF Mono", Menlo, Consolas, monospace';
const CF_SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const CF_PW = 620; // 面板宽(参考作品)
const CF_ROW = 72; // 一行字幕卡/镜头的高(单行字)
const CF_CLIP_MAX = 276; // 镜头区可用长度(clipBox 324 − 左边 48)

/* ── 长内容排版:先换行(最多两行、自然断开),两行放不下再缩,还不行第二行省略 ── */
const cfGlyph = (ch: string) => (/[⺀-￿]/.test(ch) ? 1 : /[A-Z]/.test(ch) ? 0.68 : ch === " " ? 0.3 : 0.56);
const cfW = (s: string, fs: number, ls = 0) => Array.from(s).reduce((w, ch) => w + (cfGlyph(ch) + ls) * fs, 0);
const cfMonoW = (s: string, fs: number, ls = 0) => Array.from(s).length * (0.62 * fs + ls);
const cfIsWord = (c: string) => /[A-Za-z0-9]/.test(c);
const CF_NO_HEAD = /[，。、！？：；,.!?:;）)」』》”’…]/;
/** 一分为二:不拆英文单词、行首不放标点,挑两行最均衡的位置(空格处略优先) */
function cfSplit2(s: string): [string, string] | null {
  const cs = Array.from(s);
  const ws = cs.map(cfGlyph);
  const tot = ws.reduce((a, b) => a + b, 0);
  let best: { i: number; cost: number } | null = null;
  let acc = 0;
  for (let i = 1; i < cs.length; i++) {
    acc += ws[i - 1];
    const a = cs[i - 1];
    const b = cs[i];
    if (cfIsWord(a) && cfIsWord(b)) continue;
    if (CF_NO_HEAD.test(b)) continue;
    const cost = Math.max(acc, tot - acc) - (a === " " || b === " " ? 0.3 : 0);
    if (!best || cost < best.cost) best = { i, cost };
  }
  if (!best) return null;
  return [cs.slice(0, best.i).join("").trimEnd(), cs.slice(best.i).join("").trimStart()];
}
function cfEllip(s: string, fs: number, maxW: number) {
  if (cfW(s, fs) <= maxW) return s;
  const cs = Array.from(s);
  while (cs.length > 1 && cfW(cs.join("") + "…", fs) > maxW) cs.pop();
  return cs.join("").trimEnd() + "…";
}
/** base 原字号;oneMin 单行最多微缩到;min 两行时的下限。超出下限:第一行装满,第二行省略号 */
function cfFit(s: string, maxW: number, base: number, oneMin: number, min: number) {
  for (let fs = base; fs >= oneMin; fs--) if (cfW(s, fs) <= maxW) return { fs, lines: [s] };
  const two = cfSplit2(s);
  if (two) for (let fs = base; fs >= min; fs--) if (Math.max(cfW(two[0], fs), cfW(two[1], fs)) <= maxW) return { fs, lines: two };
  const cs = Array.from(s);
  let l1 = "";
  while (cs.length && cfW(l1 + cs[0], min) <= maxW) l1 += cs.shift();
  return { fs: min, lines: [l1, cfEllip(cs.join("").trimStart(), min, maxW)] };
}

/** 卡片(缩放前)最大宽:横版不越人脸线,竖版左右各留 48(同 SectionHead 的算法)。
 *  人脸线只按默认大小、默认位置(scale=1、offsetX=0)算:拉大就真变大、拖开卡宽锁住只平移;
 *  出画按真实 scale/offsetX 算(离画面边 48) */
function cfMaxWidth(vertical: boolean, position: string, s: number, ox: number) {
  const SW = vertical ? 1080 : 1920;
  if (position === "left" || position === "right") {
    if (vertical) return cfWidthWithin(SW, position, s, ox, 48);
    return Math.min(cfWidthWithin(SW, position, 1, 0, 1220), cfWidthWithin(SW, position, s, ox, 48));
  }
  // 居中:只保证不出画(横版居中本来就会压到人,那是选了居中的代价)
  return (SW - 96 - 2 * Math.abs(ox)) / s;
}

/** 左/右锚点:卡的远端边不越过离画面边 limit 的那条线时的最大宽。
 *  左锚从左边缩放、右锚从右边缩放(卡根 transformOrigin right),近端边固定,只往里长 */
function cfWidthWithin(SW: number, position: string, s: number, ox: number, limit: number) {
  const edge = 120;
  if (position === "left") return (SW - limit - edge - ox) / s;
  return (SW - edge + ox - limit) / s;
}

/**
 * 时间表。参考作品:第一句 1.7s 开切,每句送入时长 = 字幕时长 × 0.5,两句之间隔 0.5s,
 * 最后一刀后 0.4s 开始回放、回放 2.5s,end 前 0.3s 退场。
 * times 沿用原 paired 的语义(对齐 | 精确 | 开播 | 停播):第 2 个数 = 第一句开切,
 * 第 3、4 个数 = 回放起止;没填就按参考作品的比例自动排,卡片太短就把切和回放一起等比压缩。
 */
function cfPlateTiming(durs: number[], times: string | undefined, dur: number) {
  const at = (times ?? "").split("|").map((s) => parseFloat(s.trim()));
  const ok = (v: number | undefined): v is number => typeof v === "number" && Number.isFinite(v);
  const total = durs.reduce((a, b) => a + b, 0);
  const start0 = ok(at[1]) ? Math.max(1.0, at[1]) : 1.7;
  const C0 = total * 0.5 + 0.5 * (durs.length - 1); // 切的阶段(不压缩时)
  const TAIL = 0.15 + 0.3; // 回放结束到退场 + 退场
  let k = 1;
  let pb0: number;
  let pb1: number;
  if (ok(at[2]) && at[2] > start0) {
    pb0 = at[2];
    k = Math.min(1, Math.max(0.2, (pb0 - 0.4 - start0) / C0));
    pb1 = ok(at[3]) && at[3] > pb0 ? at[3] : Number.isFinite(dur) ? Math.max(pb0 + 0.6, dur - TAIL) : pb0 + 2.5;
  } else if (Number.isFinite(dur)) {
    const A = dur - TAIL - start0 - 0.4;
    if (A >= C0 + 2.5) {
      pb0 = start0 + C0 + 0.4;
      pb1 = pb0 + Math.min(A - C0, Math.max(2.5, total)); // 时间富余:回放最慢放到真实时长,剩下的停着
    } else {
      k = Math.max(0.2, A / (C0 + 2.5));
      pb0 = start0 + C0 * k + 0.4;
      pb1 = pb0 + 2.5 * k;
    }
  } else {
    pb0 = start0 + C0 + 0.4;
    pb1 = pb0 + 2.5;
  }
  const start: number[] = [];
  const chop: number[] = [];
  let s = start0;
  durs.forEach((d) => {
    start.push(s);
    chop.push(s + d * 0.5 * k);
    s += d * 0.5 * k + 0.5 * k;
  });
  return { start, chop, pb0, pb1, total };
}

function ClipFlowPlate({ p, t: tRaw }: { p: ClipFlowParams; t: number }) {
  const vertical = useStageRatio() === "v";
  const bare = usePlateBare(); // 新动效·无底板:去掉深色面板和外框描边呼吸;字幕卡、切刀机、镜头条、时间尺都是内容,保留
  const dimTxt = (a: number) => `rgba(255,255,255,${bare ? 0.88 : a})`; // 无底板时次要小字调亮
  const { position, accent } = p;
  const end = (p as { __end?: number }).__end;
  const start = (p as { __start?: number }).__start ?? 0;
  // 有 __end 才退场:卡片时长 = __end − __start;没有就一直停着
  const dur = typeof end === "number" ? Math.max(0, end - start) : Infinity;
  const t = Math.max(0, Math.min(tRaw, dur));
  const spd = usePlateSpeed(); // 动画速度:切刀排程(START/CHOP/回放起止,随字幕时长排)不动,各动作本身按它加快
  // 以 a 为起点的一段:o、e 秒(按 1 倍速写)后开始/结束,自动除以速度
  const S = (a: number, o: number, e: number) => cfSeg(t, a + o / spd, a + e / spd);

  // ── 数据:段数跟 trackDurations 走;每段字幕取 items 里同序号那条(「emoji 标签」取标签),空就「第 N 句」──
  const durs = (p.trackDurations || "1.502|0.901|2.168")
    .split("|")
    .map((s) => parseFloat(s))
    .filter((v) => Number.isFinite(v) && v > 0);
  if (!durs.length) durs.push(1);
  const n = durs.length;
  const its = (p.items ?? "").split("|").map((s) => s.trim());
  const texts = durs.map((_, i) => {
    const raw = its[i] ?? "";
    if (!raw) return `第 ${i + 1} 段`;
    const sp = raw.indexOf(" ");
    const head = sp > 0 ? raw.slice(0, sp) : raw;
    if (hasVecIcon(head)) return sp > 0 ? raw.slice(sp + 1).trim() || `第 ${i + 1} 段` : `第 ${i + 1} 段`;
    return raw;
  });
  const inName = (p.inLabel ?? "").trim(); // 空 = 不显示列小标,卡上只留编号
  const outName = (p.outLabel ?? "").trim();
  const countName = (p.countLabel ?? "已切").trim();
  const film = (p.barStyle ?? "film") !== "plain";
  const tag = (name: string, i: number) => (name ? `${name} ${no(i)}` : no(i));
  const no = (i: number) => String(i + 1).padStart(2, "0");
  const dTxt = (d: number) => `${d.toFixed(1)}s`;
  const { start: START, chop: CHOP, pb0: PB0, pb1: PB1, total: TOTAL } = cfPlateTiming(durs, p.times, dur);
  const OUT0 = dur - 0.3 / spd;

  // ── 排版 ──
  const title = cfFit((p.label || "").trim(), CF_PW - 56 - 150, 34, 34, 34);
  const hx = (title.lines.length - 1) * 42; // 标题折两行时整体下移
  const HEAD = 148 + hx;
  const rows = texts.map((s) => {
    const f = cfFit(s, 220 - 32, 26, 24, 22);
    const lh = Math.round(f.fs * 1.23);
    const chipH = 10 + f.lines.length * lh + 20 + 10;
    return { ...f, lh, h: Math.max(CF_ROW, chipH) };
  });
  const cardScale = Number((p as { scale?: number }).scale) || 1;
  const vHalf = (p as { vTier?: string }).vTier === "half";
  const maxW = cfMaxWidth(vertical, position, cardScale, p.offsetX ?? 0);
  // 竖版半让的人像线(y700)只按 scale=1 算,拉大就真变大;其余只防出画,按真实 scale
  const maxH = vertical && vHalf ? Math.min(700 - 24 - 96, (1920 - 192) / cardScale) : (vertical ? 1920 - 192 : 1080 - 96) / cardScale;
  const sumRows = rows.reduce((a, r) => a + r.h, 0);
  const H0 = (gap: number) => HEAD + sumRows + gap * (n - 1) + 100;
  // 太高先收行距(28 → 10),还高再整体缩
  let gap = 28;
  if (n > 1 && H0(gap) > maxH) gap = Math.max(10, 28 - (H0(28) - maxH) / (n - 1));
  const rowY: number[] = [];
  rows.reduce((y, r) => (rowY.push(y), y + r.h + gap), HEAD);
  const rowsBottom = rowY[n - 1] + rows[n - 1].h;
  const RULER_Y = rowsBottom + 42;
  const PH = RULER_Y + 58;
  const z = Math.max(0.6, Math.min(1, maxW / CF_PW, maxH / PH));
  const mTop = HEAD - 8;
  const mH = rowsBottom - HEAD + 16;
  const maxD = Math.max(...durs);
  const PX = Math.min(140, CF_CLIP_MAX / maxD); // 镜头长度 = 时长 × PX(参考作品 140)
  const RPX = 564 / TOTAL;
  const CUM: number[] = [];
  durs.reduce((a, d) => (CUM.push(a), a + d), 0);

  // ── 面板进/出场 + 边框呼吸 ──
  const pin = cfOBack(S(0, 0, 0.5));
  const pa = S(0, 0, 0.3);
  const eo = Number.isFinite(dur) ? cfIC(cfSeg(t, OUT0, dur)) : 0;
  const ht = cfOC(S(0, 0.15, 0.6));
  const la = cfOC(S(0, 0.3, 0.7));

  // ── 切刀机 ──
  const mt = cfOBack(S(0, 0.45, 1.0));
  let feedSum = 0;
  let feeding = 0;
  let done = 0;
  for (let i = 0; i < n; i++) {
    feedSum += cfIoS(cfSeg(t, START[i], CHOP[i]));
    if (t >= START[i] && t < CHOP[i]) feeding = 1;
    if (t >= CHOP[i]) done++;
  }
  const gearA = cfOC(S(0, 0.6, 1.0));
  const scanP = (t * spd * 0.75) % 1;
  // 刀位:对准第一行,每切完一行弹簧跳到下一行
  const bladeAt = (i: number) => rowY[i] + (rows[i].h - CF_ROW) / 2 - mTop;
  let bladeY = bladeAt(0);
  for (let i = 0; i < n - 1; i++) bladeY += (bladeAt(i + 1) - bladeAt(i)) * cfSpring((t - CHOP[i]) * spd - 0.15, 9, 14);
  const bladeA = cfOC(S(0, 0.9, 1.2)) * (1 - 0.6 * S(CHOP[n - 1], 0.2, 0.6));

  // ── 回放:停留期把所有镜头按真实比例播一遍 ──
  const pp = cfSeg(t, PB0, PB1);
  const pt = pp * TOTAL;
  const pbOn = cfSeg(t, PB0 - 0.15 / spd, PB0);
  let active = 0;
  for (let i = 1; i < n; i++) if (pt >= CUM[i]) active = i;
  let cutFlash = 0;
  for (let i = 0; i < n; i++) {
    const dc = (t - CHOP[i]) * spd;
    const fl = dc > -0.02 ? Math.exp(-Math.pow((dc + 0.02) / 0.09, 2)) : 0;
    if (fl > cutFlash) cutFlash = fl;
  }
  const ra = cfOC(S(0, 0.7, 1.1));
  const acc = "var(--hud-acc)";
  const abs = { position: "absolute" } as const;

  return (
    <div
      className={`hud hud-anchor hud-anchor--${position} is-in`}
      // opacity:1 盖掉编辑台通用的末尾淡出([data-outro] .hud),退场完全由照搬的左移淡出负责
      // 右锚从右边缘缩放:拉大只往左长,右缘不出画(换卡居中时交给 CSS 的中心缩放)
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent] ?? ACCENT_VAR.orange, ...offsetVars(p), opacity: 1,
        ...(position === "right" && (p as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "right center" } : null),
      }}
    >
      <div style={{ position: "relative", width: CF_PW * z, height: PH * z }}>
        <div style={{ ...abs, left: 0, top: 0, width: CF_PW, height: PH, transformOrigin: "0 0", transform: `scale(${z.toFixed(4)})` }}>
          <div
            data-fx-role="group"
            style={{
              ...abs, left: 0, top: 0, width: CF_PW, height: PH, borderRadius: 30, color: "#fff", fontFamily: CF_SANS,
              background: bare ? undefined : "linear-gradient(180deg, rgba(30,31,36,0.9) 0%, rgba(14,15,18,0.88) 100%)",
              boxShadow: bare ? undefined : "0 30px 80px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.12)",
              filter: bare ? BARE_SHADOW : undefined,
              transformOrigin: "0 50%",
              opacity: (pa * (1 - eo)).toFixed(4),
              transform: `translate(${(-40 * eo).toFixed(2)}px,${(28 * (1 - pin)).toFixed(2)}px) scale(${(0.96 + 0.04 * pin - 0.02 * eo).toFixed(4)})`,
            }}
          >
            {/* 标题 + 下划短条 + 计数 */}
            <div data-fx-role="label" style={{ ...abs, left: 28, top: 26, fontSize: 34, fontWeight: 700, letterSpacing: 2, lineHeight: "42px", whiteSpace: "nowrap", opacity: ht, transform: `translateY(${(12 * (1 - ht)).toFixed(2)}px)` }}>
              {title.lines.map((l, i) => <div key={i}>{l}</div>)}
            </div>
            <div style={{ ...abs, left: 28, top: 78 + hx, height: 4, width: 56, borderRadius: 2, background: acc, transformOrigin: "0 50%", transform: `scaleX(${cfOC(S(0, 0.35, 0.8)).toFixed(4)})` }} />
            <div style={{ ...abs, right: 28, top: 36, fontSize: 18, fontWeight: 600, color: dimTxt(0.6), fontFamily: CF_MONO, letterSpacing: 1, whiteSpace: "nowrap", opacity: cfOC(S(0, 0.4, 0.8)) }}>
              {countName ? `${countName} ` : null}<b style={{ color: acc, fontWeight: 700 }}>{done}</b> / {n}
            </div>
            {/* 两列小标 */}
            {[
              { x: 28, w: 220, dot: "#fff", s: inName },
              { x: 344, w: 248, dot: acc, s: outName },
            ].map((c, i) => c.s ? (
              <div key={i} style={{ ...abs, left: c.x, top: 108 + hx, maxWidth: c.w, overflow: "hidden", textOverflow: "ellipsis", fontSize: 18, fontWeight: 600, letterSpacing: cfW(c.s, 18, 6 / 18) + 18 > c.w ? 1 : 6, color: dimTxt(0.62), whiteSpace: "nowrap", opacity: la, transform: `translateY(${(8 * (1 - la)).toFixed(2)}px)` }}>
                <i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 4, marginRight: 10, verticalAlign: 3, background: c.dot }} />
                {c.s}
              </div>
            ) : null)}
            {/* 左列:字幕卡(被吸进机器) + 切完留下的虚线占位 */}
            <div style={{ ...abs, left: 28, top: 0, width: 268, height: PH, overflow: "hidden" }}>
              {rows.map((r, i) => {
                const isAct = pbOn > 0 && active === i;
                const gA = S(CHOP[i], -0.1, 0.35) * (0.32 + 0.68 * (isAct ? 1 : 0) * pbOn);
                const a = cfOC(S(0, 0.35 + i * 0.15, 0.8 + i * 0.15));
                const f = cfIoS(cfSeg(t, START[i], CHOP[i]));
                const ant = -10 * Math.sin(Math.PI * S(START[i], -0.35, 0)); // 被切前往后缩一下
                const glow = 0.2 + 0.6 * S(START[i], -0.4, 0) * (1 - f);
                const body = (sub: string) => (
                  <>
                    <div style={{ fontSize: r.fs, fontWeight: 700, lineHeight: `${r.lh}px`, whiteSpace: "nowrap" }}>
                      {r.lines.map((l, li) => <div key={li}>{l}</div>)}
                    </div>
                    <div style={{ fontSize: 15, lineHeight: "20px", color: dimTxt(0.55), fontFamily: CF_MONO, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{sub}</div>
                  </>
                );
                const box = { ...abs, left: 0, top: rowY[i] + (r.h - (10 + r.lines.length * r.lh + 30)) / 2, width: 220, height: 10 + r.lines.length * r.lh + 30, borderRadius: 16, padding: "10px 16px", boxSizing: "border-box" } as const;
                return (
                  <div key={i}>
                    <div style={{ ...box, border: "1.5px dashed", borderColor: isAct ? acc : "rgba(255,255,255,0.22)", opacity: gA.toFixed(3) }}>
                      {body(`✓ ${dTxt(durs[i])}`)}
                    </div>
                    <div
                      data-fx-role="item"
                      style={{ ...box, background: "rgba(255,255,255,0.1)", border: "1.5px solid transparent", opacity: a * (f >= 1 ? 0 : 1), transform: `translateX(${(-24 * (1 - a) + ant + f * 268).toFixed(2)}px)` }}
                    >
                      {/* 边框:强调色,快被切时变亮(用叠层透明度代替逐帧算颜色) */}
                      <div style={{ ...abs, inset: -1.5, borderRadius: 16, border: `1.5px solid ${acc}`, opacity: glow.toFixed(3) }} />
                      {body(`${tag(inName, i)} · ${dTxt(durs[i])}`)}
                    </div>
                  </div>
                );
              })}
            </div>
            {/* 右列:镜头从机器里挤出 */}
            <div style={{ ...abs, left: 296, top: 0, width: 324, height: PH, overflow: "hidden" }}>
              {rows.map((r, i) => {
                const w = durs[i] * PX;
                const isAct = pbOn > 0 && active === i;
                const f = cfIoS(cfSeg(t, START[i], CHOP[i]));
                const dc = (t - CHOP[i]) * spd;
                const kick = dc > 0 ? 12 * Math.exp(-7 * dc) * Math.sin(16 * dc) : 0;
                const dim = pbOn > 0 ? (isAct ? 1 : 1 - 0.45 * pbOn) : 1;
                const lp = isAct ? (pt - CUM[i]) / durs[i] : -1;
                const tx = -(w + 48) * (1 - f) + kick;
                // 镜头标签:放得下全称就全称,放不下只留时长,再窄就把时长挂在镜头右边
                const fullW = 14 + cfW(tag(outName, i), 19) + 8 + cfMonoW(dTxt(durs[i]), 19) + 10;
                const durOnlyW = 10 + cfMonoW(dTxt(durs[i]), 17) + 8;
                const labMode = w >= fullW ? "full" : w >= durOnlyW ? "dur" : "out";
                return (
                  <div key={i}>
                    <div
                      data-fx-role="item"
                      style={{
                        ...abs, left: 48, top: rowY[i], width: w, height: r.h, borderRadius: 12, overflow: "hidden", background: acc, color: "#2A1804",
                        opacity: t >= START[i] ? 1 : 0, filter: `brightness(${dim.toFixed(3)})`, transform: `translateX(${tx.toFixed(2)}px)`,
                      }}
                    >
                      <div style={{ ...abs, inset: 0, background: "linear-gradient(180deg, rgba(255,255,255,0.2) 0%, rgba(0,0,0,0.04) 100%)" }} />
                      {/* 胶片孔 + 分帧线(barStyle=plain 时不画,只留纯色条) */}
                      {film && (
                        <>
                          <div style={{ ...abs, left: 0, right: 0, top: 10, bottom: 10, background: "repeating-linear-gradient(90deg, rgba(0,0,0,0) 0 34px, rgba(90,50,0,0.22) 34px 36px)" }} />
                          <div style={{ ...abs, left: 6, right: 6, top: 3, height: 4, borderRadius: 2, background: "repeating-linear-gradient(90deg, rgba(60,30,0,0.35) 0 8px, rgba(0,0,0,0) 8px 14px)" }} />
                          <div style={{ ...abs, left: 6, right: 6, bottom: 3, height: 4, borderRadius: 2, background: "repeating-linear-gradient(90deg, rgba(60,30,0,0.35) 0 8px, rgba(0,0,0,0) 8px 14px)" }} />
                        </>
                      )}
                      {labMode !== "out" && (
                        <div style={{ ...abs, left: labMode === "full" ? 14 : 10, top: 0, height: r.h, lineHeight: `${r.h}px`, fontSize: labMode === "full" ? 19 : 17, fontWeight: 700, whiteSpace: "nowrap" }}>
                          {labMode === "full" ? tag(outName, i) : null}
                          <span style={{ fontFamily: CF_MONO, fontWeight: 600, marginLeft: labMode === "full" ? 8 : 0, opacity: 0.75 }}>{dTxt(durs[i])}</span>
                        </div>
                      )}
                      {/* 回放播放头 */}
                      <div style={{ ...abs, top: 4, bottom: 4, width: 3, borderRadius: 2, background: "#fff", boxShadow: "0 0 10px #fff", opacity: isAct ? pbOn : 0, left: Math.max(0, lp) * (w - 3) }} />
                    </div>
                    {labMode === "out" && (
                      <div style={{ ...abs, left: 48 + w + 8, top: rowY[i], height: r.h, lineHeight: `${r.h}px`, fontSize: 17, fontWeight: 600, fontFamily: CF_MONO, color: acc, whiteSpace: "nowrap", opacity: t >= START[i] ? dim * f : 0, transform: `translateX(${tx.toFixed(2)}px)` }}>
                        {dTxt(durs[i])}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {/* 齿轮:常转,送料时加速 */}
            <svg viewBox="0 0 36 36" width={36} height={36} style={{ ...abs, left: 278, top: HEAD - 48, opacity: gearA, transform: `rotate(${(t * spd * 60 + feedSum * 300).toFixed(2)}deg) scale(${(0.6 + 0.4 * gearA).toFixed(4)})` }}>
              <circle cx="18" cy="18" r="13" fill="none" stroke={acc} strokeWidth="3" strokeDasharray="5 4.2" />
              <circle cx="18" cy="18" r="4" fill={acc} />
            </svg>
            {/* 切刀机 */}
            <div style={{ ...abs, left: 262, top: mTop, width: 68, height: mH, borderRadius: 18, background: "linear-gradient(90deg, #26272d, #1a1b20 50%, #26272d)", transformOrigin: "50% 0", opacity: S(0, 0.45, 0.6), transform: `scaleY(${(0.2 + 0.8 * mt).toFixed(4)})` }}>
              <div style={{ ...abs, left: 33, top: 12, bottom: 12, width: 2, background: acc, opacity: 0.35 }} />
              <div style={{ ...abs, left: 8, width: 52, height: 2, borderRadius: 1, top: 12 + scanP * (mH - 26), background: `linear-gradient(90deg, transparent, ${acc}, transparent)`, opacity: (Math.sin(scanP * Math.PI) * mt).toFixed(3) }} />
              <div style={{ ...abs, left: 0, width: 68, height: CF_ROW, top: bladeY, opacity: bladeA.toFixed(3) }}>
                <div style={{ ...abs, top: 28, left: -2, width: 0, height: 0, borderTop: "8px solid transparent", borderBottom: "8px solid transparent", borderLeft: `10px solid ${acc}` }} />
                <div style={{ ...abs, top: 28, right: -2, width: 0, height: 0, borderTop: "8px solid transparent", borderBottom: "8px solid transparent", borderRight: `10px solid ${acc}` }} />
                {[0, 1, 2].map((c) => {
                  const ph = (t * spd * 2.2 + c / 3) % 1;
                  return (
                    <div key={c} style={{ ...abs, top: 26, left: 8 + ph * 46, fontSize: 18, fontWeight: 800, color: acc, fontFamily: CF_MONO, opacity: (feeding * Math.sin(ph * Math.PI)).toFixed(3) }}>
                      ›
                    </div>
                  );
                })}
                <div style={{ ...abs, left: 31, top: -6, width: 6, height: 84, borderRadius: 3, background: "#FFF4DA", boxShadow: `0 0 18px 6px ${acc}`, opacity: cutFlash.toFixed(3), transform: `scaleY(${(0.4 + 0.6 * cutFlash).toFixed(4)})` }} />
              </div>
              <div style={{ ...abs, inset: 0, borderRadius: 18, border: `1.5px solid ${acc}`, opacity: Math.min(1, 0.35 + 0.4 * feeding + 0.25 * cutFlash).toFixed(3) }} />
            </div>
            {/* 切断火花 */}
            {rows.map((r, i) =>
              Array.from({ length: 7 }).map((_, j) => {
                const dc = (t - CHOP[i]) * spd;
                const life = dc / 0.45;
                if (dc < 0 || life > 1) return null;
                const ang = -1.1 + j * 0.37;
                const sv = 70 + ((j * 37) % 50);
                const x = 296 + Math.cos(ang) * sv * cfOC(life) + 6;
                const y = rowY[i] + r.h / 2 + Math.sin(ang) * sv * cfOC(life) + 60 * life * life;
                return (
                  <div key={`${i}-${j}`} style={{ ...abs, left: 0, top: 0, width: 6, height: 6, borderRadius: 3, background: "#FFE2A8", boxShadow: `0 0 8px ${acc}`, opacity: (1 - life).toFixed(3), transform: `translate(${(x - 3).toFixed(2)}px,${(y - 3).toFixed(2)}px) scale(${(1 - 0.6 * life).toFixed(3)})` }} />
                );
              }),
            )}
            {/* 时间尺:各段按时长首尾相接,切一句长一段;回放时播放头走过 */}
            <div style={{ ...abs, left: 28, top: RULER_Y, width: 564, height: 10, borderRadius: 5, background: "rgba(255,255,255,0.08)", opacity: ra, transformOrigin: "0 50%", transform: `scaleX(${(0.3 + 0.7 * ra).toFixed(4)})` }}>
              {durs.map((d, i) => (
                <div key={i} style={{ ...abs, top: 0, height: 10, borderRadius: 5, background: acc, left: CUM[i] * RPX + (i ? 2 : 0), width: Math.max(0, cfIoS(cfSeg(t, START[i], CHOP[i])) * d * RPX - (i ? 2 : 0)) }} />
              ))}
              <div style={{ ...abs, top: -8, width: 3, height: 26, borderRadius: 2, background: "#fff", boxShadow: "0 0 10px #fff", opacity: pbOn, left: pt * RPX - 1.5 }} />
            </div>
            <div style={{ ...abs, left: 28, top: RULER_Y + 20, fontSize: 14, color: dimTxt(0.45), fontFamily: CF_MONO, whiteSpace: "nowrap", opacity: ra }}>0s</div>
            <div style={{ ...abs, left: 592, top: RULER_Y + 20, fontSize: 14, color: dimTxt(0.45), fontFamily: CF_MONO, whiteSpace: "nowrap", opacity: ra, transform: "translateX(-100%)" }}>{dTxt(TOTAL)}</div>
            {/* 外框描边呼吸 */}
            <div style={{ ...abs, inset: 0, borderRadius: 30, border: `1.5px solid ${acc}`, pointerEvents: "none", display: bare ? "none" : undefined, opacity: (0.22 + 0.12 * Math.sin(t * spd * 2.4)).toFixed(3) }} />
          </div>
        </div>
      </div>
    </div>
  );
}

function ClipFlow({ params, playToken }: EffectProps<ClipFlowParams>) {
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as unknown as { __t?: number; __start?: number }, playToken);
  const plate = useEmph() === "plate";
  const { position, mode, accent } = params;
  // 醒目 · 垫底板:只有 paired 模式有(照搬参考作品,见 ClipFlowPlate);其他模式不支持垫底板,照旧走下面的原卡
  if (plate && mode === "paired") return <ClipFlowPlate p={params} t={elapsed} />;
  const style: CSSProperties = {
    ["--hud-acc" as string]: ACCENT_VAR[accent],
    ...offsetVars(params),
  };
  return (
    <div
      className={`hud cfw hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={style}
    >
      {mode === "conveyor" && <Conveyor p={params} elapsed={elapsed} />}
      {mode === "drop" && <Drop p={params} elapsed={elapsed} />}
      {mode === "pick" && <Pick p={params} elapsed={elapsed} />}
      {mode === "rerun" && <LocalRerun p={params} elapsed={elapsed} />}
      {mode === "paired" && <PairedTracks p={params} elapsed={elapsed} />}
      {mode === "sameout" && <SameOut p={params as never} t={elapsed} />}
    </div>
  );
}

export const clipFlowDef: EffectDef<ClipFlowParams> = {
  id: "clip-flow",
  name: "ClipFlow",
  description: "素材流水线 · 传送带进机器/拖拽入库/扫描选中,全程连续动画",
  tags: ["环绕循环", "聚散飞行", "扫过点亮"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    mode: "conveyor",
    items: "mountain 素材进场|aperture 过机器|globe 被处理|map 变成片",
    label: "处理",
    inLabel: "素材",
    outLabel: "成片",
    times: "",
    periodSec: 2.2,
    picks: "6|13",
    zoneIcon: "",
    hubX: 320,
    countLabel: "已处理",
    stampText: "同款出厂",
    barStyle: "film",
    collapseAt: -1,
    collapseText: "{n} 步",
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    EMPH_CONTROL,
    {
      key: "mode",
      label: "模式",
      type: "select",
      options: [
        { label: "传送带(素材→机器→成片)", value: "conveyor" },
        { label: "拖拽入库", value: "drop" },
        { label: "扫描选中飞出", value: "pick" },
        { label: "局部重做后原位替换", value: "rerun" },
        { label: "字幕与镜头双轨对齐", value: "paired" },
        { label: "同款出厂(不同的料进机器,出来同一张卡 + 结论章)", value: "sameout" },
      ],
    },
    { key: "items", label: "素材块(emoji 或「emoji 标签」,| 分隔)", type: "text" },
    { key: "label", label: "机器 / 落袋区 / 素材库名", type: "text" },
    { key: "inLabel", label: "入料小标(conveyor)", type: "text" },
    { key: "outLabel", label: "产出小标(conveyor/pick)", type: "text" },
    {
      key: "times",
      label: "卡点秒(drop=落袋 / pick=扫描|飞出 / rerun=选中|重做|回位完成)",
      type: "text",
    },
    { key: "collapseAt", label: "传送带收拢成工位的秒(conveyor,-1 = 不收拢)", type: "range", min: -1, max: 20, step: 0.05, unit: "s" },
    { key: "collapseText", label: "收拢后砸下的字(conveyor,{n}=工位数)", type: "text" },
    { key: "periodSec", label: "节奏周期", type: "range", min: 0.8, max: 6, step: 0.1, unit: "s" },
    { key: "picks", label: "选中的格序号(pick,| 分隔)", type: "text" },
    { key: "rerunIndex", label: "重做第几段(rerun,从1开始)", type: "range", min: 1, max: 12, step: 1 },
    { key: "trackDurations", label: "双轨各段秒数(|分隔)", type: "text" },
    { key: "countLabel", label: "计数前缀(精修版·双轨,空=只显示数字)", type: "text" },
    {
      key: "barStyle",
      label: "产出条样式(精修版·双轨)",
      type: "select",
      options: [
        { label: "胶片", value: "film" },
        { label: "纯色", value: "plain" },
      ],
    },
    { key: "zoneIcon", label: "落袋区 App 图标(drop)/ 机器上的图标(sameout),图路径或矢量名", type: "text" },
    { key: "outSrc", label: "出货卡画面(sameout,图/视频)", type: "text" },
    { key: "stampText", label: "结论章(sameout,空=不盖)", type: "text" },
    { key: "stampAt", label: "结论章盖下(sameout,卡点)", type: "range", min: 0, max: 20, step: 0.05, unit: "s" },
    { key: "flowX", label: "传送带横移(sameout,也可直接拖)", type: "range", min: -800, max: 800, step: 2, unit: "px" },
    { key: "flowY", label: "传送带纵移(sameout)", type: "range", min: -500, max: 500, step: 2, unit: "px" },
    { key: "trayX", label: "出货台横移(sameout,也可直接拖)", type: "range", min: -800, max: 800, step: 2, unit: "px" },
    { key: "trayY", label: "出货台纵移(sameout)", type: "range", min: -500, max: 500, step: 2, unit: "px" },
    { key: "hubX", label: "图标中枢距离(feed 版,越小越近)", type: "range", min: 220, max: 560, step: 10, unit: "px" },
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
  Component: ClipFlow,
};
