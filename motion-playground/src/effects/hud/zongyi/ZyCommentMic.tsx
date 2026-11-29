import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, frameControls, frameDefaults, frameGeom, Grip, layoutIn, wrapStyle, lerp, LOOK_CONTROLS,
  LOOK_DEFAULTS, MatShape, rrect, useLook, mediaControl, moveControls, moveDefaults, prog, Tile, tileCenters, tileFly, tileOut, useZyClock,
  ZyStage, type ZyLook, type ZyLookParams,
  sizeOf,
} from "./kit";

export interface ZyCommentMicParams extends ZyLookParams {
  /** 问题,| 手动换行 */
  title: string;
  /** 账号名:写在话筒的台标上,空 = 没有台标 */
  name: string;
  /** 等待时的小字,空 = 只有三个点 */
  note: string;
  /** 配图(表情包、截图) */
  img: string;
  titleSize: number;
  /** 话筒从哪伸进来 */
  micFrom: "right" | "left" | "bottom";
  /** 问题放哪 */
  textPlace: "opposite" | "top" | "bottom";
  /** 话筒头的样子 */
  micStyle: "ball" | "capsule" | "retro";
  micSize: number;
  /** 话筒网格疏密 */
  meshLines: number;
  /** 眼睛长在哪 */
  eyesOn: "mic" | "text" | "none";
  showDots: boolean;
  textDX: number; textDY: number;
  micDX: number; micDY: number;
  imgDX: number; imgDY: number; imgDW: number;
  __start?: number;
  __end?: number;
}

const STICKER_W = 300;

/** 话筒头:原点是头的中心,手柄朝 +y 伸出去 */
function MicBody({ style, R, mesh, fill, ink, band, handle, look }: { style: string; R: number; mesh: number; fill: string; ink: string; band: string; handle: string; look: ZyLook }) {
  const halfX = style === "ball" ? R : style === "capsule" ? R * 0.74 : R;
  const halfY = style === "capsule" ? R * 1.16 : style === "retro" ? R * 0.92 : R;
  // 网格线要贴着外形:按高度算这一行有多宽
  const widthAt = (y: number) => {
    if (style === "retro") return halfX - R * 0.1;
    if (style === "ball") return Math.sqrt(Math.max(0, R * R - y * y));
    const straight = halfY - halfX;
    return Math.abs(y) <= straight ? halfX : Math.sqrt(Math.max(0, halfX * halfX - (Math.abs(y) - straight) ** 2));
  };
  const n = Math.max(0, Math.round(mesh));
  const rows = Array.from({ length: n }, (_, i) => ((i + 1) / (n + 1)) * 2 - 1);
  const collarTop = halfY - R * 0.14;
  const collarH = R * 0.82;
  return (
    <>
      <path d={`M${f2(-R * 0.5)} ${f2(collarTop + collarH - 4)}L${f2(R * 0.5)} ${f2(collarTop + collarH - 4)}L${f2(R * 0.34)} ${f2(R + 1500)}L${f2(-R * 0.34)} ${f2(R + 1500)}Z`} fill={handle} />
      <MatShape d={rrect(-halfX, -halfY, halfX * 2, halfY * 2, style === "retro" ? R * 0.34 : halfX)} fill={fill} look={look} />
      {rows.map((v, i) => {
        const y = v * halfY * 0.92;
        const w = widthAt(y) * 0.86;
        return <line key={`h${i}`} x1={-w} x2={w} y1={y} y2={y} stroke={ink} strokeOpacity={0.3} strokeWidth={Math.max(3, R * 0.035)} strokeLinecap="round" />;
      })}
      {style !== "retro" && rows.map((v, i) => {
        const x = v * halfX * 0.92;
        const hy = style === "ball" ? Math.sqrt(Math.max(0, R * R - x * x)) : halfY - (halfX - Math.sqrt(Math.max(0, halfX * halfX - x * x)));
        return <line key={`v${i}`} y1={-hy * 0.86} y2={hy * 0.86} x1={x} x2={x} stroke={ink} strokeOpacity={0.3} strokeWidth={Math.max(3, R * 0.035)} strokeLinecap="round" />;
      })}
      <MatShape d={rrect(-R * 0.76, collarTop, R * 1.52, collarH, R * 0.2)} fill={band} look={look} />
    </>
  );
}

/** 话筒递给你:大话筒从角落朝观众怼过来,问题字块从话筒头里喷出去落位,话筒上的眼睛盯着你等回答,时不时再往前递一下 */
function ZyCommentMic({ params, playToken }: EffectProps<ZyCommentMicParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.3);
  const question = (params.title ?? "").trim();
  if (!question) return null;
  const name = (params.name ?? "").trim();
  const note = (params.note ?? "").trim();

  const vertical = stage.h > stage.w;
  const fromBottom = params.micFrom === "bottom";
  const side = params.micFrom === "left" ? -1 : 1;
  const mx = (x: number) => (side > 0 ? x : stage.w - x);
  // 话筒从正下方来时占着中间,问题只能在上面
  const place = fromBottom && params.textPlace !== "top" ? "top" : params.textPlace ?? "opposite";

  const R = (Number(params.micSize) || 340) / 2 * (vertical ? 1.15 : 1);
  const mdx = Number(params.micDX) || 0;
  const mdy = Number(params.micDY) || 0;
  const head = fromBottom
    ? { x: stage.w / 2 + mdx, y: (vertical ? 1420 : 640) + mdy }
    : { x: mx(vertical ? 760 : 1490) + mdx, y: (vertical ? 1400 : 560) + mdy };
  const corner = fromBottom ? { x: stage.w / 2, y: stage.h + 900 } : { x: mx(stage.w + 480), y: stage.h + 420 };

  const beside = place === "opposite" && !vertical;
  // 竖版问题放下面时,话筒头和杆子正压在下面右侧,问题只能缩到话筒另一边去
  // 竖版默认问题放头顶那条带;那条带放不下(一行字号低于 56)就挪到话筒左边、下巴以下,反正不进脸
  const size0 = sizeOf(104, params.titleSize) * (vertical ? 1.25 : 1);
  const crewRoom = (note || params.showDots || params.eyesOn === "text") ? 56 : 0;
  const bandFit = vertical && !fromBottom && (place === "opposite" || place === "top") ? layoutIn(question, size0, stage.w - 120, 190 - crewRoom) : null;
  const toSide = !!bandFit && bandFit.fs < 56;
  const dodge = (vertical && place === "bottom" && !fromBottom) || toSide;
  const boxW = dodge ? (toSide ? 480 : 540) : beside ? 580 : stage.w - (vertical ? 120 : 200);
  const { lines, fs } = bandFit && !toSide ? bandFit : layoutIn(question, size0, boxW, toSide ? 560 - crewRoom : vertical ? (fromBottom ? 660 : 400 - crewRoom) : stage.h - 300, 1.22, 34);
  const align: "left" | "center" | "right" = beside || dodge ? (side > 0 ? "left" : "right") : "center";
  const boxLeft = beside || dodge ? (side > 0 ? (dodge ? 50 : 64) : stage.w - (dodge ? 50 : 64) - boxW) : (stage.w - boxW) / 2;
  const boxTop = toSide ? 1080 : place === "bottom" ? (dodge ? 1240 : vertical ? 1660 : 800) : vertical ? (fromBottom ? 200 : 120) : place === "top" ? 70 : 250;
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const centers = tileCenters(lines, fs, align, boxW);
  const count = centers.length;

  // 话筒先到,字块从话筒头一块块喷出
  const reach = eBack(prog(t, 0.02, 0.42));
  const fireAt = 0.34;
  const step = Math.min(0.1, 0.8 / Math.max(count, 1));
  const ats = centers.map((_, i) => fireAt + i * step);
  const done = fireAt + count * step + 0.36;
  const lands = ats.map((a) => f2(a + 0.36)).join(",");

  // 问答都落定后每两秒往前递一下
  const since = t - done;
  const pokeP = since > 0 ? prog(since % 2.1, 0.1, 0.52) : 0;
  const poke = Math.sin(pokeP * Math.PI);
  // 喷字时话筒被后坐力顶一下
  let recoil = 0;
  for (const a of ats) {
    const d = t - a;
    if (d > 0) recoil += Math.exp(-d * 16) * 0.05;
  }
  const out = eIn(leave);
  const pos = {
    x: lerp(corner.x, head.x, reach) + (corner.x - head.x) * (out + recoil * 0.3 - poke * 0.035),
    y: lerp(corner.y, head.y, reach) + (corner.y - head.y) * (out + recoil * 0.3 - poke * 0.035),
  };
  const scale = lerp(0.42, 1, reach) * (1 + poke * 0.13 - recoil * 0.6);
  const rot = (fromBottom ? 0 : -28 * side) + look.jit(0) * 6 + Math.sin(t * (2.3 + look.jit(1) * 0.5)) * 1.8 + poke * 3 * side;

  const firing = eOut(prog(t, fireAt, fireAt + 0.25)) * (1 - eOut(prog(t, done - 0.1, done + 0.2)));
  const tileDx = boxLeft + boxW / 2 + dx - head.x;
  const tileDy = boxTop + dy + fs - head.y;
  const len = Math.hypot(tileDx, tileDy) || 1;
  // 喷字时瞟文字,喷完直勾勾看观众
  const gx = (tileDx / len) * 0.2 * firing;
  const gy = (tileDy / len) * 0.2 * firing;
  const lid = Math.max(blinkAt(t, done + 0.7, 2.1), poke * 0.24);

  const crewIn = prog(t, done - 0.12, done + 0.14);
  const hasCrew = note || params.showDots || params.eyesOn === "text";

  const sg = frameGeom(params, "img", STICKER_W);
  const stickerK = prog(t, done - 0.1, done + 0.2);

  const paint = { fill: look.panel, ink: look.panelInk, band: look.tile(0)[0], handle: look.tile(4)[0] };
  const collarY = (params.micStyle === "capsule" ? R * 1.16 : params.micStyle === "retro" ? R * 0.92 : R) + R * 0.27;
  let idx = -1;

  return (
    <ZyStage look={look} lands={lands}>
      {[0, 1].map((i) => {
        const rp = since > 0 ? ((since / 1.5 + i / 2) % 1) : 0;
        return since > 0 && (
          <svg key={i} className="zy-arrow" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
            <circle cx={pos.x} cy={pos.y} r={R * (1.12 + rp * 0.72)} fill="none" stroke={look.line} strokeWidth={10 * (1 - rp) + 1} style={{ opacity: f2((1 - rp) * (1 - out)) }} />
          </svg>
        );
      })}

      <div className="zy-cm-mic" style={{ left: pos.x, top: pos.y, transform: `rotate(${f2(rot)}deg) scale(${f2(scale)})` }}>
        <svg className="zy-cm-svg zy-mat" aria-hidden>
          <MicBody style={params.micStyle ?? "ball"} R={R} mesh={Number(params.meshLines) || 0} look={look} {...paint} />
          <circle className="zy-tip" r={R} data-drag-x="micDX" data-drag-y="micDY" />
        </svg>
        {params.eyesOn !== "text" && params.eyesOn !== "none" && (
          <span className="zy-cm-face" style={{ top: collarY, fontSize: R * 0.4, transform: `translate(-50%,-50%) rotate(${f2(-rot)}deg)` }}>
            <Eyes lid={lid} gx={gx} gy={gy} />
          </span>
        )}
        {name && (
          <span className="zy-crew zy-cm-flag" style={{ top: collarY + R * 0.62, fontSize: R * 0.24, padding: "0.26em 0.6em", transform: "translateX(-50%)" }}>
            {name}
          </span>
        )}
      </div>

      <div
        className="zy-text"
        data-drag-x="textDX"
        data-drag-y="textDY"
        style={{ left: boxLeft, top: boxTop, width: boxW, fontSize: fs, alignItems: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center", transform: `translate(${dx}px,${dy}px)` }}
      >
        {lines.map((line, li) => (
          <div className="zy-line" key={li}>
            {line.map((w, j) => {
              if (!w.trim()) return <span key={j} className="zy-sp" />;
              idx += 1;
              const i = idx;
              return (
                <Tile
                  key={j} word={w} index={i} look={look}
                  style={tileFly({
                    t, i, at: ats[i], fs, tilt: look.tilt, seed: look.seed, out: tileOut(leave, i, count), arc: fs * 1.1 * (1 + look.jit(i, 4) * 0.35),
                    from: { x: pos.x, y: pos.y }, to: { x: boxLeft + centers[i].x + dx, y: boxTop + centers[i].y + dy },
                  })}
                />
              );
            })}
          </div>
        ))}
        {hasCrew && (
          <div
            className="zy-crew"
            style={{ marginTop: "0.3em", fontSize: Math.max(30, fs * 0.42), ...wrapStyle(boxW), opacity: crewIn > 0 ? 1 : 0, transform: `rotate(${f2(-2 * look.tilt + look.jit(2) * 3)}deg) scale(${f2(eBack(crewIn) * (1 - out))})` }}
          >
            {params.eyesOn === "text" && <Eyes lid={lid} gx={gx} gy={gy} />}
            {note}
            {params.showDots && (
              <span className="zy-cm-dots">
                {[0, 1, 2].map((d) => <i key={d} style={{ transform: `translateY(${f2(-Math.max(0, Math.sin(t * 6 - d * 0.9)) * 0.22)}em)` }} />)}
              </span>
            )}
          </div>
        )}
      </div>

      {params.img && (
        <div
          className="zy-sticker"
          {...sg.drag}
          style={{
            left: (vertical ? 80 : mx(880)) + sg.dx, top: (vertical ? 760 : 770) + sg.dy, width: STICKER_W, opacity: stickerK > 0 ? 1 : 0,
            transform: `rotate(${f2((4 * look.tilt + look.jit(3) * 4) * side)}deg) scale(${f2(sg.k * eBack(stickerK) * (1 - out))})`,
          }}
        >
          <div className="zy-sticker-in"><MediaImg src={params.img} tStart={params.__start} /></div>
          <Grip p="img" />
        </div>
      )}
    </ZyStage>
  );
}

export const zyCommentMicDef: EffectDef<ZyCommentMicParams> = {
  id: "zy-comment-mic",
  addedAt: "2026-11-01",
  name: "ZyCommentMic",
  description: "话筒递给你 · 大话筒从角落朝观众怼过来,问题字块从话筒头喷出落位,话筒上的眼睛盯着你等回答",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "cta",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    title: "你们怎么看？",
    name: "",
    note: "",
    img: "",
    titleSize: 100,
    micFrom: "right",
    textPlace: "opposite",
    micStyle: "ball",
    micSize: 340,
    meshLines: 4,
    eyesOn: "mic",
    showDots: true,
    ...moveDefaults("text", "mic"),
    ...frameDefaults("img"),
  } as ZyCommentMicParams,
  controls: [
    { key: "title", label: "问题(| 换行)", type: "text" },
    { key: "name", label: "话筒台标上的账号名(空 = 没有台标)", type: "text" },
    { key: "note", label: "等待小字(空 = 只有点点点)", type: "text" },
    mediaControl("img", "配图(表情包、截图,空 = 不放)"),
    ...LOOK_CONTROLS,
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    {
      key: "textPlace", label: "问题放哪", type: "select",
      options: [{ label: "话筒对面", value: "opposite" }, { label: "上方横排", value: "top" }, { label: "下方横排", value: "bottom" }],
    },
    {
      key: "micFrom", label: "话筒从哪边伸进来", type: "select",
      options: [{ label: "右下角", value: "right" }, { label: "左下角", value: "left" }, { label: "正下方(问题自动放上面)", value: "bottom" }],
    },
    {
      key: "micStyle", label: "话筒样子", type: "select",
      options: [{ label: "圆头", value: "ball" }, { label: "长胶囊", value: "capsule" }, { label: "复古方头", value: "retro" }],
    },
    { key: "micSize", label: "话筒大小", type: "range", min: 160, max: 520, step: 4, unit: "px" },
    { key: "meshLines", label: "话筒网格疏密(0 = 没有)", type: "range", min: 0, max: 9, step: 1, unit: "" },
    {
      key: "eyesOn", label: "眼睛长在哪", type: "select",
      options: [{ label: "话筒上", value: "mic" }, { label: "小字旁边", value: "text" }, { label: "不要", value: "none" }],
    },
    { key: "showDots", label: "等待的三个点", type: "toggle" },
    ...moveControls("text", "问题"),
    ...moveControls("mic", "话筒"),
    ...frameControls("img", "配图"),
  ],
  Component: ZyCommentMic,
};
