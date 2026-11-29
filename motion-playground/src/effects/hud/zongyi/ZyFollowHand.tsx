import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import {
  bezSplit, blinkAt, eBack, eIn, eInOut, eOut, Eyes, f2, frameControls, frameDefaults, frameGeom, Grip,
  LOOK_CONTROLS, LOOK_DEFAULTS, mediaControl, moveControls, moveDefaults, prog, ring, textUnits, useLook, useZyClock,
  type ZyLookParams, ZyStage,
  sizeOf,
} from "./kit";

export interface ZyFollowHandParams extends ZyLookParams {
  /** 号召语,一句话(比如「记得点个关注」),空 = 不要 */
  title: string;
  /** 按钮上按之前的字 */
  buttonLabel: string;
  name: string;
  note: string;
  /** 头像,空 = 显示眼睛 */
  img: string;
  doneLabel: string;
  titleSize: number;
  /** 胳膊从哪边伸进来 */
  armFrom: "right" | "left" | "bottom";
  /** 一条长胶囊 / 上下两层 / 只有一个巨型按钮 */
  layout: "row" | "stack" | "big";
  textDX: number; textDY: number;
  imgDX: number; imgDY: number; imgDW: number;
  __start?: number;
  __end?: number;
}

const AVA_W = 92;

/** 面条手按关注:胶囊弹出,面条胳膊从画面外伸进来,悬一下,一按,按钮压扁变色,再缩回去 */
function ZyFollowHand({ params, playToken }: EffectProps<ZyFollowHandParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = eIn(leaveOf(0.26));
  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "row";
  const big = layout === "big";
  const stack = layout === "stack";
  const fsWant = sizeOf(66, params.titleSize) * (vertical ? 1.2 : 1);
  const title = (params.title ?? "").trim();
  const buttonLabel = (params.buttonLabel ?? "").trim() || "关注";
  const doneLabel = (params.doneLabel ?? "").trim() || "已关注";
  const name = (params.name ?? "").trim();
  const note = (params.note ?? "").trim();

  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  // 按钮按较长的那句算宽,按前按后不跳
  const btnUnits = Math.max(textUnits(buttonLabel), textUnits(doneLabel), 2) + 1.44;
  // 一条长胶囊放不下就缩字,不出画
  const rowUnits = 1.4 + 0.5 + 0.64 + btnUnits + (name ? textUnits(name) + 0.34 : 0);
  const fs = layout === "row" ? Math.min(fsWant, (stage.w - 80) / rowUnits) : Math.min(fsWant, (stage.w - 80) / Math.max(btnUnits + 0.6, 4));
  const btnFs = big ? Math.min(fs * 2.2, (stage.w - 160) / btnUnits) : fs;
  const btnW = btnUnits * btnFs;
  const btnH = btnFs * 1.7;
  const nameW = name ? textUnits(name) * fs : 0;
  const cx = stage.w / 2 + dx;
  const cy = (vertical ? 1400 : big ? 790 : 850) + dy - (stack ? fs : 0);
  const totalW = fs * 1.4 + (name ? nameW + fs * 0.34 : 0) + fs * 0.5 + btnW + fs * 0.64;
  // 按钮中心:胳膊要对准这里
  const target = big
    ? { x: cx, y: cy }
    : stack
      ? { x: cx, y: cy + fs * 0.95 }
      : { x: cx + totalW / 2 - btnW / 2 - fs * 0.34, y: cy };
  const handK = big ? 1.5 : 1;

  const pressAt = 0.98;
  const pillIn = prog(t, 0, 0.28);
  const from = params.armFrom ?? "right";
  const p0 = from === "left" ? { x: -40, y: cy + 120 } : from === "bottom" ? { x: target.x + 160, y: stage.h + 40 } : { x: stage.w + 40, y: cy - 240 };
  const side = from === "left" ? -1 : 1;
  const p1 = from === "bottom"
    ? { x: p0.x - 40 + look.jit(0) * 90, y: p0.y - 300 }
    : { x: p0.x - side * (260 + look.jit(0) * 90), y: p0.y - 180 + look.jit(1) * 70 };
  const reachOut = big ? btnW * 0.12 : 0;
  const p2 = { x: target.x + side * (240 + look.jit(2) * 80 + reachOut), y: target.y - 240 + look.jit(3) * 60 };
  const p3 = { x: target.x + side * 14, y: target.y + 12 };

  const reach = eInOut(prog(t, 0.3, 0.74)) * 0.9;
  const poke = eIn(prog(t, 0.86, pressAt)) * 0.1;
  const back = eInOut(prog(t, pressAt + 0.42, pressAt + 0.82));
  const u = Math.max(0.0001, (reach + poke) * (1 - back));
  const arm = bezSplit(p0, p1, p2, p3, u);

  const tau = t - pressAt;
  const pressed = tau >= 0;
  const squash = ring(tau, 26, 10) * 0.3;
  const rays = prog(t, pressAt, pressAt + 0.34);
  const rayOp = rays > 0 && rays < 1 ? 1 - eIn(rays) : 0;
  // 按下后的颜色要和白胶囊、黑按钮都分得开
  const [onBg, onFg] = [0, 1, 2, 3, 4].map(look.tile).find(([b]) => !["#ffffff", "#111014"].includes(b.toLowerCase())) ?? look.tile(2);

  const gazeK = eOut(prog(t, 0.3, 0.6));
  const gazeBack = eOut(prog(t, pressAt + 0.2, pressAt + 0.5));
  const noteIn = prog(t, pressAt + 0.1, pressAt + 0.36);
  // 号召语:一块色牌立在胶囊(或巨型按钮)上方,和胶囊一起弹出
  const [callBg, callFg] = look.tile(1);
  const callFs = Math.min(fs * 0.86, (stage.w - 140) / (textUnits(title) + 1.6));
  const callEl = title ? (
    <div
      className="zy-crew"
      style={{
        fontSize: callFs, padding: "0.26em 0.7em", margin: 0, background: callBg, color: callFg,
        transform: `rotate(${f2(-2.5 + look.jit(6) * 3)}deg)${big ? "" : ` scale(${f2(eBack(pillIn) * (1 - leave))})`}`, transformOrigin: "50% 100%",
      }}
    >
      {title}
    </div>
  ) : null;

  const ig = frameGeom(params, "img", AVA_W);
  const avatar = (
    <span {...(params.img ? ig.drag : {})} className="zy-fh-ava" style={params.img ? { transform: `translate(${ig.dx}px,${ig.dy}px) scale(${f2(ig.k)})` } : undefined}>
      <span className="zy-ava">
        {params.img
          ? <MediaImg src={params.img} tStart={params.__start} />
          : <Eyes lid={Math.max(0.2, blinkAt(t, 1.6, 2.1))} gx={0.14 * gazeK * (1 - gazeBack)} gy={0.1} style={{ fontSize: "0.48em" }} />}
      </span>
      {params.img && <Grip p="img" />}
    </span>
  );
  const button = (
    <span
      className="zy-btn"
      style={{
        fontSize: big ? btnFs : undefined, minWidth: btnW, textAlign: "center", boxSizing: "border-box",
        background: pressed ? onBg : "#111014", color: pressed ? onFg : "#ffffff",
        transform: `scale(${f2(1 + squash)},${f2(1 - squash)})`,
      }}
    >
      {pressed ? doneLabel : buttonLabel}
    </span>
  );

  return (
    <ZyStage look={look} lands={f2(pressAt)}>
      {big ? (
        <div
          className="zy-fh-big"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: cx, top: cy, fontSize: fs, display: "flex", alignItems: "center", justifyContent: "center",
            opacity: pillIn > 0 ? 1 : 0,
            transform: `translate(-50%,-50%) rotate(${f2(-2 * look.tilt + look.jit(4) * 2)}deg) scale(${f2(eBack(pillIn) * (1 - leave))})`,
          }}
        >
          {button}
          <div style={{ position: "absolute", bottom: "100%", left: "50%", translate: "-50% 0", marginBottom: fs * 0.3, display: "flex", flexDirection: "column", alignItems: "center", gap: fs * 0.2 }}>
            {callEl}
            <div className="zy-crew" style={{ fontSize: fs * 0.62 }}>
              {avatar}
              {name}
            </div>
          </div>
        </div>
      ) : (
        <div
          className="zy-pill"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: cx, top: cy, fontSize: fs, flexDirection: stack ? "column" : "row",
            opacity: pillIn > 0 ? 1 : 0,
            transform: `translate(-50%,-50%) rotate(${f2(-1.5 * look.tilt + look.jit(4) * 2)}deg) scale(${f2(eBack(pillIn) * (1 - leave))})`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.34em" }}>
            {avatar}
            {name && <span style={{ whiteSpace: "nowrap" }}>{name}</span>}
          </div>
          {button}
        </div>
      )}
      {!big && callEl && (
        <div style={{ position: "absolute", left: cx, top: cy - (stack ? 2.2 : 1.25) * fs, translate: "-50% -100%", opacity: pillIn > 0 ? 1 : 0, pointerEvents: "none" }}>
          {callEl}
        </div>
      )}
      {note && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", left: cx, top: big ? cy + btnH / 2 + fs * 0.34 : cy + (stack ? fs * 2.4 : fs * 1.1), fontSize: fs * 0.62, translate: "-50% 0",
            padding: "0.2em 0.62em", opacity: noteIn > 0 ? 1 : 0,
            transform: `rotate(${f2(2 + look.jit(5) * 3)}deg) scale(${f2(eBack(noteIn) * (1 - leave))})`,
          }}
        >
          {note}
        </div>
      )}
      <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
        {[-0.9, 0, 0.9, 1.8, -1.8].map((a, i) => {
          const r0 = (big ? btnW * 0.56 : fs * 1.5) + eOut(rays) * 30;
          const r1 = r0 + 30 * (1 - rays);
          const th = -Math.PI / 2 + a + look.jit(i, 6) * 0.2;
          return <path key={i} className="zy-ray" style={{ opacity: f2(rayOp) }} d={`M${f2(target.x + r0 * Math.cos(th))} ${f2(target.y + r0 * Math.sin(th))}L${f2(target.x + r1 * Math.cos(th))} ${f2(target.y + r1 * Math.sin(th))}`} />;
        })}
        {u > 0.001 && (
          <g style={{ opacity: back < 1 ? 1 : 0 }}>
            <path className="zy-noodle zy-noodle--arm" d={arm.d} style={big ? { strokeWidth: 22 * handK } : undefined} />
            <g transform={`translate(${f2(arm.end.x)} ${f2(arm.end.y)}) rotate(${f2((arm.angle * 180) / Math.PI)}) scale(${handK})`}>
              <circle cx={-34} cy={0} r={42} fill={look.line} />
              <rect x={-30} y={-16} width={62} height={32} rx={16} fill={look.line} />
            </g>
          </g>
        )}
      </svg>
    </ZyStage>
  );
}

export const zyFollowHandDef: EffectDef<ZyFollowHandParams> = {
  id: "zy-follow-hand",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyFollowHand",
  description: "面条手按关注 · 面条胳膊从画面外伸进来按下关注,按钮压扁变色,再缩回去",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "cta",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    title: "记得点个关注",
    buttonLabel: "关注",
    name: "",
    note: "",
    img: "",
    doneLabel: "已关注",
    titleSize: 100,
    armFrom: "right",
    layout: "row",
    ...moveDefaults("text"),
    ...frameDefaults("img"),
  } as ZyFollowHandParams,
  controls: [
    { key: "title", label: "号召语(空 = 不要)", type: "text" },
    { key: "buttonLabel", label: "按钮上的字(按之前)", type: "text" },
    { key: "name", label: "账号名(空 = 不要)", type: "text" },
    { key: "note", label: "下面的小字(空 = 不要)", type: "text" },
    mediaControl("img", "头像(空 = 显示眼睛)"),
    { key: "doneLabel", label: "按钮上的字(按后)", type: "text" },
    ...LOOK_CONTROLS,
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    {
      key: "layout", label: "排版", type: "select",
      options: [{ label: "一条长胶囊", value: "row" }, { label: "上下两层", value: "stack" }, { label: "一个巨型按钮", value: "big" }],
    },
    {
      key: "armFrom", label: "胳膊从哪伸进来", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }, { label: "下边", value: "bottom" }],
    },
    ...moveControls("text", "胶囊"),
    ...frameControls("img", "头像"),
  ],
  Component: ZyFollowHand,
};
