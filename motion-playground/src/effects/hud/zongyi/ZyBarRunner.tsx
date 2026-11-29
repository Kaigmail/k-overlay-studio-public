import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, chapterAxis, chapterIndex, chaptersOf, eBack, eIn, eOut, f2, fitFs, INK, LOOK_CONTROLS, LOOK_DEFAULTS, moveControls, moveDefaults, prog, ring, sizeControl, sizeOf,
  useLook, useZyClock, ZyClip, type ZyLookParams, ZyStage,
} from "./kit";

export interface ZyBarRunnerParams extends ZyLookParams {
  items: string;
  label: string;
  current: number;
  titleSize: number;
  /** 贴底细条 / 贴顶倒挂 / 一级级台阶 */
  layout: "floor" | "top" | "stairs";
  /** 小人大小(%) */
  runnerSize: number;
  /** 跳多高(%) */
  jump: number;
  barDX: number; barDY: number;
  __start?: number;
  __end?: number;
}

/** 小人跑进度:一双眼睛当轮子,瞳孔跟着滚,脚下乱蹬。贴底细条上往前跑,到章节点跳过小障碍 */
function ZyBarRunner({ params, playToken }: EffectProps<ZyBarRunnerParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.55);
  const cs = params.__start ?? 0;
  const { list, end } = chaptersOf(params.items, cs, D);
  const n = list.length;
  if (!n || leave >= 1) return null;

  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "floor";
  const hang = layout === "top";
  const stairs = layout === "stairs";
  const x0 = vertical ? 60 : 64;
  const W = stage.w - x0 * 2;
  const pin = Math.round(Number(params.current) || 0);
  const axis = chapterAxis(list, end, Math.min(0.5 / n, 0.08));
  const idx = chapterIndex(list, t + cs, pin);
  const tEff = pin > 0 ? (list[idx].start + (idx < n - 1 ? list[idx + 1].start : end)) / 2 : t + cs;
  const seg = (i: number) => (axis.marks[i + 1] - axis.marks[i]) * W;
  const xAt = (i: number) => x0 + axis.marks[i] * W;

  // ── 跑道
  const trackY = hang ? (vertical ? 196 : 86) : vertical ? 1590 : 1000;
  const baseY = vertical ? 1660 : 1058;
  const stepRoom = vertical ? 300 : 180;
  const step = n > 1 ? Math.min(vertical ? 70 : 46, stepRoom / (n - 1)) : 0;
  const blockMin = vertical ? 84 : 62;
  const topOf = (i: number) => baseY - blockMin - i * step;

  // ── 小人
  const k = (Number(params.runnerSize) || 100) / 100 * (vertical ? 1.15 : 1);
  const eye = 50 * k;
  const bodyW = eye * 2.55, bodyH = eye * 1.42;
  const xNow = x0 + axis.at(tEff) * W;
  const inP = eOut(prog(t, 0.05, 0.6));
  const runOut = eIn(prog(leave, 0, 0.7));
  const x = (xNow - (1 - inP) * (xNow - x0 + 200)) + runOut * (stage.w + 260 - xNow);
  const jumpH = (Number(params.jump) || 100) / 100 * (vertical ? 118 : 96);
  let lift = 0, tuck = 0, landTau = -1, stairY = topOf(0);
  for (let i = 1; i < n; i++) {
    const s = list[i].start;
    const room = Math.min(1, (s - list[i - 1].start) / 0.9);
    const a = s - 0.3 * room, b = s + 0.24 * room;
    const u = prog(tEff, a, b);
    if (u > 0 && u < 1) { lift = Math.sin(u * Math.PI); tuck = lift; }
    if (tEff >= b) landTau = tEff - b;
    if (stairs) stairY = lerp2(stairY, topOf(i), u);
  }
  const groundY = stairs ? stairY : trackY;
  const squash = landTau >= 0 ? ring(landTau, 24, 9) * 0.2 : 0;
  const trot = t * 15;
  const bob = (1 - tuck) * Math.abs(Math.sin(trot)) * 3;
  const gravity = hang ? -1 : 1;
  const runY = groundY - gravity * (lift * jumpH + bob);
  const legLen = eye * 0.5;
  const footPhase = (x / 16) + t * 13;
  const roll = x / (eye * 0.5) + t * 3.6;
  const lid = Math.max(lift > 0.3 ? 0 : 0.12, blinkAt(t, 1.1, 2.7));
  const [bodyBg] = look.tile(0);
  const foot = (phase: number, sx: number) => {
    const fx = sx * eye * 0.56 + Math.cos(phase) * eye * 0.36 * (1 - tuck);
    const fy = bodyH / 2 + legLen * (1 - tuck * 0.6) - Math.max(0, Math.sin(phase)) * eye * 0.26;
    return `M${f2(sx * eye * 0.56)} ${f2(bodyH / 2 - 4)}L${f2(fx)} ${f2(fy)}`;
  };

  // ── 名字
  const want = sizeOf(26, params.titleSize) * (vertical ? 1.12 : 1);
  const trackP = eOut(prog(t, 0, 0.42));
  const trackOut = eIn(prog(leave, 0.18, 0.96));
  const label = (params.label ?? "").trim();
  const dx = Number(params.barDX) || 0, dy = Number(params.barDY) || 0;
  const chipIn = (i: number) => eBack(prog(t, 0.12 + i * 0.05, 0.36 + i * 0.05)) * (1 - eIn(prog(leave, 0.1 + (0.4 * i) / n, 0.9)));
  const landing = landTau >= 0 && landTau < 0.3 ? landTau / 0.3 : -1;

  return (
    <ZyStage look={look} lands="0.4">
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${dx}px,${dy}px)` }}>
          {stairs ? list.map((c, i) => {
            const p = eBack(prog(t, 0.06 + i * 0.05, 0.36 + i * 0.05)) * (1 - eIn(prog(leave, 0.1 + (0.4 * i) / n, 0.95)));
            const on = i === idx, past = i < idx;
            const [bg, fg] = on ? look.tile(i + 1) : past ? [look.panel, look.panelInk] : [INK, "#ffffff"];
            const fs = fitFs(c.name, seg(i) - 16, want * 1.1, 15, 0.5);
            return (
              <div
                key={i} className="zy-panel zy-big zy-surface" data-drag-x="barDX" data-drag-y="barDY"
                style={{
                  left: xAt(i), top: topOf(i), width: seg(i) + 1, height: baseY - topOf(i), background: bg, color: fg, justifyContent: "flex-start", paddingTop: 12,
                  fontSize: fs, borderRadius: `${i === 0 ? 18 : 0}px ${i === n - 1 ? 18 : 0}px 0 0`, transformOrigin: "50% 100%", transform: `scaleY(${f2(Math.max(0, p))})`, opacity: p > 0 ? 1 : 0,
                }}
              >{c.name}</div>
            );
          }) : (
            <>
              <div className="zy-rn-track zy-surface" data-drag-x="barDX" data-drag-y="barDY" style={{ left: x0 + W * trackOut, top: trackY - 7, width: Math.max(0, W * trackP * (1 - trackOut)), background: look.panel }} />
              <div className="zy-rn-track" style={{ left: x0 + W * trackOut, top: trackY - 7, width: Math.max(0, Math.min(xNow - x0, W * trackP) - W * trackOut), background: look.line }} />
              {list.map((c, i) => {
                if (i === 0) return null;
                const s = c.start;
                const passed = tEff - s;
                const pop = passed > 0 ? 1 + ring(passed, 18, 6) * 0.5 : 1;
                const p = chipIn(i);
                const [bg] = look.tile(i);
                const size = 26 * (vertical ? 1.15 : 1);
                return (
                  <svg key={i} viewBox="0 0 100 100" className="zy-mat" style={{ position: "absolute", left: xAt(i) - size / 2, top: trackY - gravity * size * 0.62 - size / 2, width: size, height: size, overflow: "visible", opacity: p > 0 ? 1 : 0, transform: `rotate(${f2(look.jit(i) * 30)}deg) scale(${f2(Math.max(0, p) * pop)})` }}>
                    <path d={look.shape(i)} fill={passed > 0 ? look.line : bg} />
                  </svg>
                );
              })}
              {list.map((c, i) => {
                const on = i === idx, past = i < idx;
                const [bg, fg] = on ? look.tileNot(look.panel, i) : past ? [look.panel, look.panelInk] : [INK, "#ffffff"];
                const fs = fitFs(c.name, seg(i) - 10, on ? want * 1.08 : want * 0.9, 15, 0.6);
                const p = chipIn(i);
                const cx = xAt(i) + seg(i) / 2;
                const y = hang ? trackY - 12 : trackY + 12;
                return (
                  <div
                    key={i} className="zy-rn-chip zy-big zy-surface" data-drag-x="barDX" data-drag-y="barDY"
                    style={{ left: cx, top: y, fontSize: fs, background: bg, color: fg, zIndex: on ? 3 : 1, opacity: p > 0 ? (on || past ? 1 : 0.86) : 0, transform: `translate(-50%,${hang ? -100 : 0}%) rotate(${f2((on ? -1.6 : 0) * look.tilt + look.jit(i, 2) * 2)}deg) scale(${f2(Math.max(0, p) * (on ? 1.06 : 1))})` }}
                  >{c.name}</div>
                );
              })}
            </>
          )}
          {label && (
            <div className="zy-rn-chip zy-big zy-surface" style={{ left: stairs ? x0 : stage.w - x0, top: stairs ? topOf(0) - want * 2 : hang ? trackY + 20 : trackY - want * 2.4, fontSize: want * 0.86, background: look.tile(3)[0], color: look.tile(3)[1], opacity: chipIn(0) > 0 ? 1 : 0, transform: `translateX(${stairs ? 0 : -100}%) scale(${f2(Math.max(0, chipIn(0)))})` }}>{label}</div>
          )}
          {landing >= 0 && [-1, 0, 1].map((d) => (
            <i key={d} className="zy-rn-puff" style={{ left: x - eye * 0.8 + d * eye * 0.5 - landing * 34 * (d + 1.4), top: groundY - gravity * (3 + landing * 18 * (1 + Math.abs(d))), width: 14 * (1 - landing), height: 14 * (1 - landing), background: look.line }} />
          ))}
          <div style={{ position: "absolute", left: x, top: runY, width: 0, height: 0, transform: `scaleY(${gravity})` }}>
            <svg className="zy-rn-legs" style={{ position: "absolute", left: 0, top: -bodyH / 2 - legLen, width: 1, height: 1, overflow: "visible" }} aria-hidden>
              <g stroke={bodyBg} strokeWidth={eye * 0.2} strokeLinecap="round" fill="none">
                <path d={foot(footPhase, -1)} />
                <path d={foot(footPhase + Math.PI, 1)} />
              </g>
            </svg>
            <div
              className="zy-rn-body zy-surface"
              style={{
                left: -bodyW / 2, top: -bodyH - legLen, width: bodyW, height: bodyH, background: bodyBg, borderRadius: bodyH * 0.5, transformOrigin: "50% 100%",
                transform: `rotate(${f2(6 * (1 - tuck) * look.tilt + (runOut > 0 ? 16 : 0))}deg) scale(${f2(1 + squash)},${f2(1 - squash)})`,
              }}
            >
              {[0, 1].map((e) => (
                <span className="zy-eye" key={e} style={{ position: "absolute", left: bodyW / 2 + (e ? 0.04 : -1.04) * eye, top: (bodyH - eye) / 2, fontSize: eye / 1.16 }}>
                  <span className="zy-pupil" style={{ transform: `translate(${f2(Math.cos(roll + e * 0.6) * 0.27)}em,${f2(Math.sin(roll + e * 0.6) * 0.27 * gravity)}em)` }} />
                  <span className="zy-lid" style={{ transform: `scaleY(${f2(lid)})` }} />
                </span>
              ))}
            </div>
          </div>
        </div>
      </ZyClip>
    </ZyStage>
  );
}
const lerp2 = (a: number, b: number, u: number) => (u <= 0 ? a : u >= 1 ? b : a + (b - a) * u);

export const zyBarRunnerDef: EffectDef<ZyBarRunnerParams> = {
  id: "zy-bar-runner",
  addedAt: "2026-11-01",
  name: "ZyBarRunner",
  description: "小人跑进度 · 贴底细条上,一双眼睛当轮子滚着往前跑,脚下乱蹬,到章节点跳过小障碍,当前章的名字亮起来",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "persistent",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "开场|第一段|第二段|收尾",
    label: "",
    current: 0,
    titleSize: 100,
    layout: "floor",
    runnerSize: 100,
    jump: 100,
    ...moveDefaults("bar"),
  } as ZyBarRunnerParams,
  controls: [
    { key: "items", label: "章节(每行:章节名,开始秒。秒是时间轴上的绝对秒;都不写秒就按卡长平均分。多少章都显示)", type: "textarea", rows: 4 },
    { key: "label", label: "小牌(空 = 不要)", type: "text" },
    { key: "current", label: "停在第几章(0 = 按时间走)", type: "range", min: 0, max: 20, step: 1, unit: "" },
    sizeControl("titleSize", "字号"),
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "贴底细条", value: "floor" }, { label: "贴顶倒挂着跑", value: "top" }, { label: "一级级台阶", value: "stairs" }],
    },
    { key: "runnerSize", label: "小人大小", type: "range", min: 50, max: 200, step: 1, unit: "%" },
    { key: "jump", label: "跳多高", type: "range", min: 30, max: 200, step: 1, unit: "%" },
    ...moveControls("bar", "整条"),
  ],
  Component: ZyBarRunner,
};
