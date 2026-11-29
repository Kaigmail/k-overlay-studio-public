import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { AVATAR_CONTROLS, AVATAR_DEFAULTS, avatarGeom, ZyAvatar, type ZyAvatarParams } from "./avatar";
import {
  eBack, eIn, eInOut, eOut, f2, layoutText, lerp, LOOK_CONTROLS_FIXED, LOOK_DEFAULTS, MatShape, useLook, moveControls, moveDefaults, prog,
  useZyClock, ZyStage, type ZyLookParams,
  sizeOf,
} from "./kit";

export interface ZyChapterRollParams extends ZyLookParams, ZyAvatarParams {
  title: string;
  /** 章节名上面的小字 */
  label: string;
  /** 最后一个停哪:中间托字 / 大到铺满整屏 / 半个露在一边,人还在 */
  layout: "hold" | "full" | "side";
  titleSize: number;
  /** 总共滚过去几个形状(最后一个停下) */
  count: number;
  from: "left" | "right";
  /** 停下那个有多大(占短边) */
  holdSize: number;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const GAP = 0.15;
const CROSS = 0.62;
/** 铺满的那个形状停稳要多久 */
const PARK = 0.42;
const EXIT = 0.42;
// 所有形状里最窄处也有外接方的 80%,所以这个尺寸转到任何角度都盖得住整屏
const coverSize = (W: number, H: number) => Math.hypot(W, H) * 1.5;
const countOf = (params: { count?: number }) => Math.max(1, Math.round(Number(params.count) || 3));
/** 小头像的接管窗口:铺满的形状停稳之后、开始退场之前。这段时间背后全被盖住 */
const avatarWin = (params: { count?: number }) => ({ at: (countOf(params) - 1) * GAP + PARK, leave: EXIT + 0.08 });

/** 巨形滚屏:几个巨大几何形轱辘轱辘滚过屏幕,最后一个刹住托起章节名,再滚走 */
function ZyChapterRoll({ params, playToken }: EffectProps<ZyChapterRollParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const ratio = useStageRatio();
  const { t, rt, D } = useZyClock(params, playToken);
  const { w: W, h: H } = stage;
  const vertical = H > W;
  const dir = params.from === "right" ? -1 : 1;
  const n = countOf(params);
  const layout = params.layout ?? "hold";
  const big = Math.max(W, H) * 0.62;
  const cover = coverSize(W, H);
  const hs = Number(params.holdSize) || 0.84;
  // 开小头像时一定要有铺满的那层;选了铺满,停下那个自己就是这层
  const needCover = !!params.avatarOn && layout !== "full";
  const holdD = layout === "full" ? cover : Math.min(W, H) * hs * (layout === "side" ? 1.3 : 1);
  // 停靠点:半露时横版靠人的一侧外面,竖版沉到底
  const stop = layout === "side"
    ? vertical ? { x: W / 2, y: H - holdD * 0.32 } : { x: dir > 0 ? W * 0.16 : W * 0.84, y: H / 2 }
    : { x: W / 2, y: H / 2 };

  const stopAt = (n - 1) * GAP + (needCover ? 0.12 : 0);
  const stopped = stopAt + (layout === "full" ? PARK : 0.48);
  const exitK = Number.isFinite(D) ? eIn(prog(t, D - EXIT, D)) : 0;
  const offL = (size: number) => (dir > 0 ? -size : W + size);
  const offR = (size: number) => (dir > 0 ? W + size : -size);
  const restRot = look.jit(0, 3) * 5 * look.tilt;
  const spin = (x: number, from: number, size: number) => ((x - from) / (size / 2)) * (180 / Math.PI) * dir * 0.8;

  type Roller = { key: string; i: number; x: number; y: number; size: number; rot: number; visible: boolean };
  const rollers: Roller[] = [];
  for (let i = 0; i < n - 1; i++) {
    const at = i * GAP;
    const size = big * (1 - i * 0.08) * (1 + look.jit(i, 1) * 0.1);
    const x = lerp(offL(size), offR(size), eInOut(prog(t, at, at + CROSS)));
    const y = H / 2 + (i % 2 ? -1 : 1) * H * (0.1 + look.jit(i, 2) * 0.05);
    rollers.push({ key: `p${i}`, i, x, y, size, rot: spin(x, offL(size), size), visible: t >= at && t < at + CROSS });
  }
  // 铺满的一层:用缓出,不能过冲,一过冲边就露出来了
  const parked = (size: number, at: number) => lerp(lerp(offL(size), W / 2, eOut(prog(t, at, at + PARK))), offR(size), exitK);
  if (needCover) {
    const x = parked(cover, (n - 1) * GAP);
    rollers.push({ key: "cover", i: n, x, y: H / 2, size: cover, rot: spin(x, W / 2, cover) + restRot, visible: t >= (n - 1) * GAP && exitK < 1 });
  }
  const holdX = layout === "full"
    ? parked(holdD, stopAt)
    : lerp(lerp(offL(holdD), stop.x, eBack(prog(t, stopAt, stopped))), offR(holdD), exitK);
  rollers.push({ key: "hold", i: n - 1, x: holdX, y: stop.y, size: holdD, rot: spin(holdX, stop.x, holdD) + restRot, visible: t >= stopAt && exitK < 1 });
  const holdTile = look.tile(n - 1);

  // 半露时字只放在露出来的那块里
  const shownW = layout === "side" && !vertical ? (dir > 0 ? stop.x + holdD / 2 : W - stop.x + holdD / 2) : layout === "side" ? W : layout === "full" ? W : holdD;
  const title = (params.title ?? "").trim();
  const { lines, fs } = layoutText(title, sizeOf(150, params.titleSize), shownW * 0.72);
  const textIn = prog(t, stopped - 0.14, stopped + 0.14);
  // 字的中心:跟着形状走,半露时挪到露出来那块的中间
  const textOff = layout === "side"
    ? vertical
      ? { x: 0, y: H - (holdD * 0.82) / 2 - stop.y }
      : { x: (dir > 0 ? shownW / 2 - stop.x : W - shownW / 2 - stop.x), y: 0 }
    : { x: 0, y: 0 };
  // 开小头像时,字块要是和头像撞上了就往上挪,让开头像(默认右下角,竖版半露的弧形里正好在字旁边)
  const win = avatarWin(params);
  const settledAv = Number.isFinite(D) && params.avatarOn
    ? avatarGeom(params as unknown as Record<string, unknown>, {}, ratio, Math.min(win.at + 0.6, D - win.leave - 0.01), D, win)
    : undefined;
  let avoidY = 0;
  let avoidX = 0;
  if (settledAv) {
    const tw = Math.max(1, ...lines.map((l) => l.join("").length)) * fs;
    const th = lines.length * fs * 1.1 + (params.label ? fs * 0.6 : 0);
    const cxT = holdX + textOff.x + (Number(params.textDX) || 0);
    const cyT = stop.y + textOff.y + (Number(params.textDY) || 0);
    const hit = Math.abs(cxT - (settledAv.x + settledAv.w / 2)) < tw / 2 + settledAv.w / 2 && Math.abs(cyT - (settledAv.y + settledAv.h / 2)) < th / 2 + settledAv.h / 2;
    // 往上挪,但字块上沿不能高过停下那个形状的顶(再高字就落到形状外面去了)
    if (hit) avoidY = Math.max(Math.min(0, settledAv.y - 30 - th / 2 - cyT), stop.y - holdD / 2 + holdD * 0.1 + th / 2 - cyT);
    // 上面挪不开就往头像的另一边挪
    if (hit && Math.abs(cyT + avoidY - (settledAv.y + settledAv.h / 2)) < th / 2 + settledAv.h / 2) {
      const avOnRight = settledAv.x + settledAv.w / 2 > W / 2;
      avoidX = avOnRight
        ? Math.max(30 + tw / 2 - cxT, Math.min(0, settledAv.x - 20 - tw / 2 - cxT))
        : Math.min(W - 30 - tw / 2 - cxT, Math.max(0, settledAv.x + settledAv.w + 20 + tw / 2 - cxT));
    }
  }
  const inWindow = Number.isFinite(D) && !!avatarGeom(params as unknown as Record<string, unknown>, {}, ratio, rt, D, avatarWin(params));

  return (
    <ZyStage look={look} fixed lands={f2(stopped - 0.1)}>
      {/* 接管时的底:人已经挪走,这层保证背后不露;铺满的形状盖在它上面,材质才连贯 */}
      {inWindow && <div className="zy-av-bg" style={{ background: needCover ? look.tile(n)[0] : holdTile[0] }} />}
      {rollers.filter((s) => s.visible).map((s) => (
        <svg
          key={s.key}
          className="zy-roll"
          viewBox="0 0 100 100"
          aria-hidden
          style={{
            width: s.size, height: s.size, left: s.x - s.size / 2, top: s.y - s.size / 2,
            transform: `rotate(${f2(s.rot)}deg)`,
          }}
        >
          <MatShape d={look.shape(s.i)} fill={look.tile(s.i)[0]} look={look} viewScale={s.size / 100} dotPx={s.size > 1500 ? 22 : 14} glossK={s.size > 1500 ? 0.3 : 0.6} />
        </svg>
      ))}
      {Number.isFinite(D) && <ZyAvatar params={params} look={look} t={rt} total={D} win={avatarWin(params)} ratio={ratio} />}
      <div
        className="zy-text"
        data-drag-x="textDX"
        data-drag-y="textDY"
        style={{
          left: holdX + textOff.x + (Number(params.textDX) || 0) + avoidX, top: stop.y + textOff.y + (Number(params.textDY) || 0) + avoidY, translate: "-50% -50%",
          alignItems: "center", textAlign: "center", color: holdTile[1], fontSize: fs,
          opacity: textIn > 0 ? 1 : 0,
          transform: `scale(${f2(eBack(textIn))}) rotate(${f2(-2 * look.tilt + look.jit(1, 3) * 3)}deg)`,
        }}
      >
        {params.label && (
          <div className="zy-big" style={{ fontSize: "0.36em", letterSpacing: "0.14em", opacity: eOut(textIn) * 0.85, marginBottom: "0.3em" }}>{params.label}</div>
        )}
        {lines.map((l, i) => <div key={i} className="zy-big" style={{ whiteSpace: "nowrap" }}>{l.join("")}</div>)}
      </div>
    </ZyStage>
  );
}

export const zyChapterRollDef: EffectDef<ZyChapterRollParams> = {
  id: "zy-chapter-roll",
  addedAt: "2026-11-01",
  name: "ZyChapterRoll",
  description: "巨形滚屏 · 几个巨大几何形滚过屏幕,最后一个刹在中间托住章节名再滚走",
  tags: ["聚散飞行"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",
  pipAt: (params, ratio, elapsed, total) => avatarGeom(params, {}, ratio, elapsed, total, avatarWin(params as { count?: number })),

  fn: "chapter",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    title: "重点来了",
    label: "",
    layout: "hold",
    titleSize: 100,
    count: 3,
    from: "left",
    holdSize: 0.84,
    ...moveDefaults("text"),
    ...AVATAR_DEFAULTS,
  } as ZyChapterRollParams,
  controls: [
    { key: "title", label: "章节名(| 换行)", type: "text" },
    { key: "label", label: "小字(第几段,空 = 不要)", type: "text" },
    ...LOOK_CONTROLS_FIXED,
    ...AVATAR_CONTROLS,
    {
      key: "layout", label: "最后一个停哪", type: "select",
      options: [{ label: "停在中间托住字", value: "hold" }, { label: "大到铺满整屏", value: "full" }, { label: "半个露在一边,人还在", value: "side" }],
    },
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "count", label: "滚过去几个形状", type: "range", min: 1, max: 6, step: 1 },
    {
      key: "from", label: "从哪边滚来", type: "select",
      options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }],
    },
    { key: "holdSize", label: "停下那个有多大", type: "range", min: 0.5, max: 1.2, step: 0.02 },
    ...moveControls("text", "章节名"),
  ],
  Component: ZyChapterRoll,
};
