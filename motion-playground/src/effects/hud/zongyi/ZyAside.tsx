import type { ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import {
  blinkAt, dropTimes, eBack, eIn, eOut, Eyes, f2, Grip, layoutIn, textUnits, wrapStyle,
  LOOK_CONTROLS, LOOK_DEFAULTS, useLook, mediaControl, prog, Tile, tileDrop, tileOut, useZyClock,
  ZyStage, type ZyLookParams,
  sizeOf,
} from "./kit";

export interface ZyAsideParams extends ZyLookParams {
  /** 吐槽的话,| 手动换行 */
  text: string;
  /** 眼睛旁边的署名,空 = 只有眼睛 */
  title: string;
  /** 吐槽下面的小字 */
  note: string;
  /** 字放在人的哪一边 */
  side: "left" | "right";
  titleSize: number;
  showEyes: boolean;
  showArrow: boolean;
  /** 箭头样子:打个圈 / 一道弧 */
  arrowStyle: "loop" | "arc";
  /** 字块排法:一行 / 竖排 */
  stack: "row" | "column";
  /** 配图(表情包、截图),空 = 不放 */
  img: string;
  clip: number;
  textDX: number; textDY: number;
  tipDX: number; tipDY: number;
  imgDX: number; imgDY: number; imgDW: number;
  __start?: number;
  __end?: number;
}

const STICKER_W = 280;

/**
 * 节目组吐槽:透明层,不盖人。一双眼睛先冒出来,字块一块块砸下,落地时把旁边的块震一下;
 * 然后眼皮耷拉、斜眼瞟向说话的人,面条箭头绕个圈指过去。
 * 全部是 t 的纯函数,预览和导出同一帧画面一致。
 */
function ZyAside({ params, playToken }: EffectProps<ZyAsideParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const clock = useZyClock(params, playToken);
  const t = clock.t;
  const leave = clock.leave(0.26);

  const text = (params.text ?? "").trim();
  if (!text) return null;

  const vertical = stage.h > stage.w;
  const left = params.side !== "right";
  const dir = left ? 1 : -1;
  const mx = (x: number) => (left ? x : stage.w - x);

  // 默认位置都避开脸:横版字贴人脸线外侧,竖版字在头顶上方
  const title = (params.title ?? "").trim();
  const noteText = (params.note ?? "").trim();
  const maxW = vertical ? stage.w - 120 : 576;
  const size0 = sizeOf(104, params.titleSize) * (vertical ? 1.25 : 1);
  // 术语条比正文小一档,带眼睛时给眼睛留出位置,不折行
  const titleFsOf = (f: number) => Math.min(f * 0.7, Math.max(30, maxW / (textUnits(title) + 1.6 + (params.showEyes ? 2.8 : 0))));
  // 术语和小字占的高度,先算出来,整块都要留在脸外面
  const extraH = (f: number) => {
    const tf = title ? titleFsOf(f) : 0;
    return (title ? Math.ceil((textUnits(title) * tf) / maxW) * tf * 1.3 + 16 : params.showEyes ? 60 : 0) + (noteText ? 70 : 0);
  };
  // 竖版:头顶那条带放得下就放头顶;放不下换到下巴以下,箭头从下面指上去
  const topRoom = 190;
  const topFit = vertical ? layoutIn(text, size0, maxW, topRoom - extraH(60)) : null;
  const under = vertical && (!topFit || topFit.fs < 56 || topFit.lines.length * topFit.fs * 1.22 + extraH(topFit.fs) > topRoom);
  const { lines, fs } = vertical ? (under ? layoutIn(text, size0, maxW, 520 - extraH(60), 1.22, 34) : topFit!) : layoutIn(text, size0, maxW, stage.h - 140 - extraH(60));
  const blockH = lines.length * fs * 1.22 + extraH(fs);
  // 横版字贴人脸线外侧、够高就往下让;竖版在头顶或下巴以下
  const anchor = vertical ? { x: stage.w / 2, y: under ? 1090 + blockH : 306 } : { x: mx(640), y: Math.max(350, 40 + blockH) };
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  // 竖排:几条各自成列并排,字号按最长那列压到放得下;从上往下排,不能再往上长(会出画)
  const col = params.stack === "column";
  const colMaxLen = Math.max(1, ...lines.map((l) => l.filter((w) => w.trim()).length));
  const colTop = (vertical ? 1090 : 60) + dy;
  const fsUse = col ? Math.min(fs, (vertical ? 540 : 900) / (colMaxLen * 1.32)) : fs;
  const align = vertical ? "center" : left ? "flex-end" : "flex-start";

  const showCrew = params.showEyes || !!title;
  const titleFs = titleFsOf(fsUse);
  const note = (params.note ?? "").trim();
  const crewIn = prog(t, 0, 0.26);
  const charAt = showCrew ? 0.2 : 0.04;
  const count = lines.reduce((n, l) => n + l.filter((w) => w.trim()).length, 0);
  const { ats, impacts, done: textDone } = dropTimes(count, charAt);

  // 面条箭头:从字块下沿出发,绕一个圈到人。尖端可以拖
  const start = vertical
    ? { x: mx(under || col ? 150 : 90) + dx, y: under || col ? (col ? colTop : anchor.y - blockH) + dy - 16 : anchor.y + dy + 20 }
    : { x: mx(540) + dx, y: (col ? colTop + colMaxLen * fsUse * 1.32 + 60 : anchor.y + dy + 34) };
  const tip = {
    x: (vertical ? mx(under || col ? 300 : 130) : mx(838)) + (Number(params.tipDX) || 0),
    y: (vertical ? (under || col ? 1000 : 640) : 470) + (Number(params.tipDY) || 0),
  };
  const ux = tip.x - start.x;
  const uy = tip.y - start.y;
  // 在「起点→尖端」这条线的坐标系里写形状,方向和长短变了圈还在
  const pt = (u: number, v: number) =>
    `${f2(start.x + ux * u - uy * v * dir)} ${f2(start.y + uy * u + ux * v * dir)}`;
  const arrowD = params.arrowStyle === "arc"
    ? `M${pt(0, 0)}C${pt(0.3, 0.3)} ${pt(0.7, 0.3)} ${pt(1, 0)}`
    : `M${pt(0, 0)}C${pt(0.28, 0.34 + look.jit(0, 5) * 0.12)} ${pt(0.74, 0.34 + look.jit(1, 5) * 0.12)} ${pt(0.64, 0.02)}` +
      `C${pt(0.57, -0.2)} ${pt(0.36, -0.08)} ${pt(0.47, 0.08)}` +
      `C${pt(0.58, 0.24 + look.jit(2, 5) * 0.08)} ${pt(0.84, 0.16)} ${pt(1, 0)}`;
  const [hu, hv] = params.arrowStyle === "arc" ? [0.7, 0.3] : [0.84, 0.16];
  const headAng = Math.atan2(tip.y - (start.y + uy * hu + ux * hv * dir), tip.x - (start.x + ux * hu - uy * hv * dir));
  const headPt = (off: number, r: number) =>
    `${f2(tip.x - r * Math.cos(headAng + off))} ${f2(tip.y - r * Math.sin(headAng + off))}`;
  const headD = `M${f2(tip.x)} ${f2(tip.y)}L${headPt(0.62, 40)}L${headPt(-0.62, 40)}Z`;

  const arrowAt = textDone + 0.12;
  const landAt = arrowAt + 0.46;
  const arrowK = params.showArrow ? eOut(prog(t, arrowAt, landAt)) * (1 - eIn(leave)) : 0;
  const headK = t < landAt - 0.06 ? 0 : eBack(prog(t, landAt - 0.06, landAt + 0.1)) * (1 - eIn(leave));
  const nudgeAmp = eOut(prog(t, landAt + 0.1, landAt + 0.4)) * 6;
  const nudge = Math.sin((t - landAt) * Math.PI * 2 * (1.4 + look.jit(3, 5) * 0.3)) * nudgeAmp;
  const nx = Math.cos(headAng) * nudge;
  const ny = Math.sin(headAng) * nudge;

  const hit = prog(t, landAt, landAt + 0.32);
  const hitOp = hit > 0 && hit < 1 ? 1 - eIn(hit) : 0;
  const rays = [-1.05, 0, 1.05].map((a) => {
    const r0 = 26 + eOut(hit) * 22;
    const r1 = r0 + 24 * (1 - hit);
    const th = headAng + a;
    return `M${f2(tip.x + r0 * Math.cos(th))} ${f2(tip.y + r0 * Math.sin(th))}L${f2(tip.x + r1 * Math.cos(th))} ${f2(tip.y + r1 * Math.sin(th))}`;
  });

  // 眼睛:先看观众,字落完眼皮耷拉、瞟向人,落定后偶尔眨一下
  const glance = eOut(prog(t, textDone - 0.02, textDone + 0.2));
  const gazeLen = Math.hypot(tip.x - anchor.x, tip.y - anchor.y) || 1;
  const gx = ((tip.x - anchor.x) / gazeLen) * 0.26 * glance;
  const gy = ((tip.y - anchor.y) / gazeLen) * 0.26 * glance;
  const lid = Math.max(0.36 * glance, blinkAt(t, textDone + 0.6), 1 - eOut(prog(t, 0.08, 0.3)));

  const lands = [...impacts, ...(params.showArrow ? [landAt] : [])].map(f2).join(",");

  const stickerK = prog(t, textDone - 0.06, textDone + 0.28);
  const stickerScale = Math.max(0.25, (STICKER_W + (Number(params.imgDW) || 0)) / STICKER_W);
  const stickerPos = vertical
    ? { left: left ? stage.w - 60 - STICKER_W : 60, top: 500 }
    : { left: left ? 96 : stage.w - 96 - STICKER_W, top: 500 };

  let idx = -1;
  return (
    <ZyStage look={look} lands={lands}>
      {params.showArrow && (
        <svg className="zy-arrow" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
          <g transform={`translate(${f2(nx)} ${f2(ny)})`}>
            {arrowK > 0 && (
              <path className="zy-noodle" pathLength={1} strokeDasharray="1" strokeDashoffset={f2(1 - arrowK)} d={arrowD} />
            )}
            {headK > 0 && (
              <path
                className="zy-head"
                d={headD}
                style={{ transformOrigin: `${f2(tip.x)}px ${f2(tip.y)}px`, transform: `scale(${f2(headK)})` }}
              />
            )}
          </g>
          {rays.map((d, i) => <path key={i} className="zy-ray" style={{ opacity: f2(hitOp) }} d={d} />)}
          <circle className="zy-tip" cx={tip.x} cy={tip.y} r={44} data-drag-x="tipDX" data-drag-y="tipDY" />
        </svg>
      )}

      <div
        className="zy-text"
        data-drag-x="textDX"
        data-drag-y="textDY"
        style={{
          fontSize: fsUse,
          alignItems: align,
          ...(col ? { top: colTop } : { bottom: stage.h - anchor.y - dy }),
          ...(vertical
            ? { left: 60 + dx, width: stage.w - 120 }
            : left
              ? { right: stage.w - anchor.x - dx }
              : { left: anchor.x + dx }),
        }}
      >
        {showCrew && (
          <div
            className="zy-crew"
            style={{
              fontSize: title ? titleFs : undefined,
              ...(title ? wrapStyle(maxW) : {}),
              opacity: crewIn > 0 ? 1 : 0,
              transform: `rotate(${f2(dir * -3 + look.jit(4, 5) * 3)}deg) scale(${f2(eBack(crewIn) * (1 - eIn(leave)))})`,
            }}
          >
            {params.showEyes && <Eyes lid={lid} gx={gx} gy={gy} />}
            {title}
          </div>
        )}
        {(col ? (kids: ReactNode) => <div style={{ display: "flex", gap: "0.2em", alignItems: "flex-start" }}>{kids}</div> : (kids: ReactNode) => <>{kids}</>)(lines.map((line, li) => (
          <div className="zy-line" key={li} style={col ? { flexDirection: "column" } : undefined}>
            {line.map((w, j) => {
              if (!w.trim()) return <span key={j} className="zy-sp" />;
              idx += 1;
              const i = idx;
              return (
                <Tile
                  key={j}
                  word={w}
                  index={i}
                  look={look}
                  style={tileDrop({ t, i, at: ats[i], impacts, fs: fsUse, out: tileOut(leave, i, count), tilt: look.tilt, seed: look.seed })}
                />
              );
            })}
          </div>
        )))}
        {note && (
          <div
            className="zy-crew"
            style={{ padding: "0.2em 0.62em", marginTop: "0.3em", fontSize: Math.max(30, fsUse * 0.36), ...wrapStyle(maxW), opacity: stickerK > 0 ? 1 : 0, transform: `rotate(${f2(dir * 2 + look.jit(5, 5) * 3)}deg) scale(${f2(eBack(stickerK) * (1 - eIn(leave)))})` }}
          >
            {note}
          </div>
        )}
      </div>

      {params.img && (
        <div
          className="zy-sticker"
          data-fx-role="frame"
          data-drag-x="imgDX"
          data-drag-y="imgDY"
          style={{
            ...stickerPos,
            width: STICKER_W,
            opacity: stickerK > 0 ? 1 : 0,
            transform: `translate(${Number(params.imgDX) || 0}px,${Number(params.imgDY) || 0}px) rotate(${f2(dir * -4 + (1 - eOut(stickerK)) * dir * -14)}deg) scale(${f2(stickerScale * (stickerK <= 0 ? 0 : eBack(stickerK)) * (1 - eIn(leave)))})`,
          }}
        >
          <div className="zy-sticker-in">
            <MediaImg src={params.img} tStart={(params.__start ?? 0) + textDone} clipStart={Number(params.clip) || 0} />
          </div>
          <Grip p="img" />
        </div>
      )}
    </ZyStage>
  );
}

export const zyAsideDef: EffectDef<ZyAsideParams> = {
  id: "zy-aside",
  addedAt: "2026-11-01",
  name: "ZyAside",
  description: "节目组吐槽 · 透明层不盖人,字块一块块砸下,一双半眯的眼睛斜眼瞟向说话的人,面条箭头绕圈指过去",
  tags: ["逐条落位", "生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "term",
  selfExit: true,
  defaults: {
    text: "其实并没有",
    title: "",
    note: "",
    side: "left",
    ...LOOK_DEFAULTS,
    titleSize: 100,
    showEyes: true,
    showArrow: true,
    arrowStyle: "loop",
    stack: "row",
    img: "",
    clip: 0,
    textDX: 0, textDY: 0,
    tipDX: 0, tipDY: 0,
    imgDX: 0, imgDY: 0, imgDW: 0,
  },
  controls: [
    { key: "text", label: "吐槽的话(| 换行)", type: "text" },
    { key: "title", label: "署名(空 = 只有眼睛)", type: "text" },
    { key: "note", label: "下面的小字(空 = 不要)", type: "text" },
    {
      key: "side", label: "放在人的哪边", type: "select",
      options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }],
    },
    ...LOOK_CONTROLS,
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "textDX", label: "文字 · 横移(也可直接拖)", type: "range", min: -1600, max: 1600, step: 1, unit: "px" },
    { key: "textDY", label: "文字 · 纵移", type: "range", min: -1600, max: 1600, step: 1, unit: "px" },
    { key: "showEyes", label: "斜眼", type: "toggle" },
    {
      key: "stack", label: "字块排法", type: "select",
      options: [{ label: "横排", value: "row" }, { label: "竖排", value: "column" }],
    },
    { key: "showArrow", label: "箭头指向人", type: "toggle" },
    {
      key: "arrowStyle", label: "箭头样子", type: "select",
      options: [{ label: "打个圈", value: "loop" }, { label: "一道弧", value: "arc" }],
    },
    { key: "tipDX", label: "箭头尖 · 横移(也可直接拖)", type: "range", min: -1600, max: 1600, step: 1, unit: "px" },
    { key: "tipDY", label: "箭头尖 · 纵移", type: "range", min: -1600, max: 1600, step: 1, unit: "px" },
    mediaControl("img", "配图:表情包/截图/视频"),
    { key: "clip", label: "配图是视频时从第几秒播", type: "range", min: 0, max: 600, step: 0.1, unit: "s" },
    { key: "imgDX", label: "配图 · 横移(也可直接拖)", type: "range", min: -1600, max: 1600, step: 1, unit: "px" },
    { key: "imgDY", label: "配图 · 纵移", type: "range", min: -1600, max: 1600, step: 1, unit: "px" },
    { key: "imgDW", label: "配图 · 大小(拖右下角也行)", type: "range", min: -200, max: 900, step: 1, unit: "px" },
  ],
  Component: ZyAside,
};
