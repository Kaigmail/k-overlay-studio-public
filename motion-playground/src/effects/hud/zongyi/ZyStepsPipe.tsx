import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eInOut, eOut, Eyes, f2, fitLines, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseRows, pathTo, petalR, pointAt, polar, prog, safeZone, sampleCurve, textUnits, useLook, useZyClock,
  ZyClip, type Pt, type ZyLookParams, ZyStage,
  sizeOf, foldRows, wrapStyle } from "./kit";

export interface ZyStepsPipeParams extends ZyLookParams {
  /** 步骤,说明。| 隔开,超过 6 步的并进最后一步 */
  items: string;
  title: string;
  note: string;
  current: number;
  /** 贴底蛇形 / 人一侧竖着走 / 把人兜在中间的 U 形 */
  layout: "snake" | "side" | "cradle";
  side: "left" | "right";
  titleSize: number;
  stepGap: number;
  /** 面条粗细 */
  thick: number;
  /** 花开多大 */
  bloom: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/** 面条管道:一根面条先把各站连起来,一颗带眼睛的球顺着流过去,到一站开一朵花 */
function ZyStepsPipe({ params, playToken }: EffectProps<ZyStepsPipeParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const rows = foldRows(parseRows(params.items), 6).map((r) => ({ name: r[0] ?? "", desc: r[1] ?? "" }));
  if (!rows.length) return null;
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "snake";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const n = rows.length;
  const fs0 = sizeOf(52, params.titleSize) * (vertical ? 1.14 : 1);
  const thick = Math.max(6, Number(params.thick) || 24);
  const col = onRight ? safe.side.right : safe.side.left;
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();

  // 每一站的位置和文字朝哪边放。ctrl 是面条走的控制点(站点加上转弯用的点)
  const stations: { x: number; y: number; dir: "down" | "up" | "right" | "left" }[] = [];
  const ctrl: Pt[] = [];
  const stopAt: number[] = [];
  const addStop = (x: number, y: number, dir: "down" | "up" | "right" | "left") => {
    stopAt.push(ctrl.length);
    ctrl.push({ x, y });
    stations.push({ x, y, dir });
  };
  if (layout === "side") {
    if (vertical) {
      ctrl.push({ x: -80, y: 1090 });
      const y0 = 1120, y1 = 1620;
      for (let i = 0; i < n; i++) addStop(130 + (i % 2 ? 36 : 0), n > 1 ? lerp(y0, y1, i / (n - 1)) : (y0 + y1) / 2, "right");
    } else {
      const toRight = onRight;
      const x = toRight ? col.x0 + 86 : col.x1 - 86;
      const y0 = title ? (note ? 260 : 190) : note ? 190 : 120, y1 = 980;
      ctrl.push({ x, y: -70 });
      for (let i = 0; i < n; i++) addStop(x + (i % 2 ? 1 : -1) * 30 * (toRight ? 1 : -1), n > 1 ? lerp(y0, y1, i / (n - 1)) : (y0 + y1) / 2, toRight ? "right" : "left");
    }
  } else if (layout === "cradle") {
    const u0 = 0.02, u1 = 0.98;
    const pos = (u: number) => vertical
      ? { x: 540 + 440 * Math.cos(Math.PI * (1 - u)), y: 1130 + 510 * Math.sin(Math.PI * u) }
      : { x: 960 + 800 * Math.cos(Math.PI * (1 - u)), y: 110 + 880 * Math.pow(Math.sin(Math.PI * u), 0.8) };
    const st = pos(u0);
    ctrl.push({ x: st.x, y: st.y - (vertical ? 60 : 200) });
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? lerp(u0 + 0.04, u1 - 0.04, i / (n - 1)) : 0.5;
      const p = pos(u);
      const c = Math.cos(Math.PI * (1 - u));
      addStop(p.x, p.y, Math.abs(c) < 0.56 ? (vertical ? "down" : "up") : c < 0 ? "right" : "left");
    }
  } else if (vertical && n > 3) {
    // 竖版蛇形:两行,右边掉头
    const top = Math.ceil(n / 2);
    const y1 = title ? 1210 : 1170, y2 = 1520;
    ctrl.push({ x: -80, y: y1 - 30 });
    for (let i = 0; i < top; i++) addStop(lerp(130, 900, top > 1 ? i / (top - 1) : 0), y1 + (i % 2 ? 18 : -18), "down");
    ctrl.push({ x: 1040, y: (y1 + y2) / 2 + 30 });
    for (let i = 0; i < n - top; i++) addStop(lerp(900, 130, n - top > 1 ? i / (n - top - 1) : 0), y2 + (i % 2 ? -18 : 18), "down");
  } else {
    const y = vertical ? 1300 : 800;
    const m = vertical ? 150 : 170;
    ctrl.push({ x: -80, y: y - 40 });
    for (let i = 0; i < n; i++) addStop(n > 1 ? lerp(m, stage.w - m, i / (n - 1)) : stage.w / 2, y + (i % 2 ? 44 : -14) + look.jit(i, 2) * 12, "down");
  }
  const curve = sampleCurve(ctrl.map((p, i) => (i === 0 || !stopAt.includes(i) ? p : { x: p.x + look.jit(i, 12) * 8, y: p.y + look.jit(i, 13) * 8 })));
  const total = curve.len[curve.len.length - 1];
  const stopS = stopAt.map((i) => curve.len[curve.at[i]]);
  const stopP = stopS.map((s) => pointAt(curve, s));

  // 时间:先长面条,再流球
  const growDur = 0.46;
  const cur = Math.round(Number(params.current) || 0);
  const stop = cur > 0 ? Math.min(cur, n) - 1 : n - 1;
  const manual = Number(params.stepGap) || 0;
  const gap = manual > 0 ? manual : Math.max(0.44, Math.min(1.8, Number.isFinite(D) ? (D * 0.7 - growDur - 0.3) / Math.max(1, stop + 1) : 0.6));
  const firstAt = growDur + 0.3;
  const arrive = (i: number) => firstAt + i * gap;
  const flow = Math.min(0.42, gap * 0.74);
  const out = eIn(leaveOf(0.3));
  const grown = eOut(prog(t, 0.02, growDur)) * total;
  let ballS = 0;
  for (let i = 0; i <= stop; i++) {
    const from = i === 0 ? 0 : stopS[i - 1];
    const k = eInOut(prog(t, arrive(i) - (i === 0 ? firstAt - growDur : flow), arrive(i)));
    if (k > 0) ballS = lerp(from, stopS[i], k);
  }
  const ball = pointAt(curve, ballS);
  const ahead = pointAt(curve, ballS + 8);
  const ang = Math.atan2(ahead.y - ball.y, ahead.x - ball.x);
  const here = Array.from({ length: stop + 1 }, (_, i) => t >= arrive(i)).lastIndexOf(true);
  const moving = here < stop && t >= (here < 0 ? growDur : arrive(here + 1) - flow);
  const stretch = moving ? 0.26 : 0;
  const ballR = Math.max(30, thick * 1.7);
  const eyeFs = ballR * 0.52;
  const lid = Math.max(0.05, blinkAt(t, 1.4, 1.9));
  const showEyes = params.showEyes !== false;
  const spacing = n > 1 ? Math.min(...stopP.slice(1).map((p, i) => Math.hypot(p.x - stopP[i].x, p.y - stopP[i].y))) : 400;
  const R0 = Math.max(40, Math.min(vertical && layout === "snake" ? 76 : 92, spacing * 0.3)) * (Number(params.bloom) || 1);
  const budR = thick * 0.95;
  // 到站之后球跳到花的上面(文字在上面的,跳到旁边),不挡花心的编号
  const perchK = here < 0 ? 0 : eOut(prog(t, arrive(here), arrive(here) + 0.2)) * (here < stop ? 1 - eIn(prog(t, arrive(here + 1) - flow - 0.08, arrive(here + 1) - flow + 0.04)) : 1);
  const perchSide = here >= 0 && stations[here].dir === "up";
  const perchGap = R0 * 1.02 + ballR * 0.7;
  const hopNow = perchK * Math.abs(Math.sin((t - arrive(Math.max(here, 0))) * 3.2)) * Math.exp(-(t - arrive(Math.max(here, 0))) * 1.2) * 12;
  const ballX = ball.x + (perchSide ? perchK * perchGap : 0);
  const ballY = ball.y - (perchSide ? 0 : perchK * perchGap) - hopNow;
  const [baseCol] = look.tileNot(look.line, 4);
  const lands = stopP.slice(0, stop + 1).map((_, i) => f2(arrive(i))).join(",");
  const previewAll = cur > 0;

  const titleFs = Math.max(32, fs0 * 0.92);
  const headW = (!vertical && layout === "side") ? 420 : vertical ? (layout === "side" ? 440 : stage.w - 120) : layout === "snake" ? 560 : 1000;
  const titleIn = eBack(prog(t, 0.06, 0.32));
  // 横版:蛇形把标题放人左边的空当,竖走放线旁边;竖版都放下巴下面
  const sideH = layout === "side" && !vertical;
  const snakeH = layout === "snake" && !vertical;
  const titleX = sideH ? (onRight ? col.x0 + 150 : col.x1 - 150) : snakeH ? safe.side.left.x0 + 20 : vertical && layout === "side" ? 800 : stage.w / 2;
  const titleY = vertical ? (layout === "cradle" ? 1390 : safe.band.bottom.y0) : snakeH ? 560 : 50;
  const titleTr = sideH ? (onRight ? "0 0" : "-100% 0") : snakeH ? "0 0" : "-50% 0";
  const noteAt = arrive(stop) + 0.3;
  const noteIn = eBack(prog(t, noteAt, noteAt + 0.26));
  const noteFs = Math.max(26, fs0 * 0.62);
  const noteY = titleY + (title ? titleFs * 1.56 : 0);
  const noteX = titleX;

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(dx)}px,${f2(dy)}px)`, opacity: 1 }}>
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ zIndex: 1, opacity: out > 0.8 ? 0 : 1 }}>
            <path className="zy-noodle" d={pathTo(curve, grown * (1 - out))} style={{ stroke: baseCol, strokeWidth: thick }} />
            {ballS > 0 && <path className="zy-noodle" d={pathTo(curve, Math.min(ballS, total * (1 - out)))} style={{ stroke: look.line, strokeWidth: thick * 0.64 }} />}
          </svg>
          {stations.map((s, i) => {
            const p = stopP[i];
            const budOn = grown >= stopS[i] && out < 1;
            const tau = t - arrive(i);
            const opened = i <= stop && tau >= 0;
            const [bg, fg] = look.tile(i);
            const k = opened ? eBack(prog(tau, 0, 0.3)) : 0;
            const R = R0 * (1 + look.jit(i, 3) * 0.1);
            const petals = 5 + ((i + Math.abs(Math.round(look.seed))) % 3);
            const shape = polar(petalR(petals, 0.24, (i % 2 ? 0.18 : 0) + look.jit(i, 4) * 0.3));
            const rot = (1 - eOut(prog(tau, 0, 0.42))) * -120;
            const name = rows[i].name;
            const desc = rows[i].desc;
            const room = s.dir === "up" || s.dir === "down" ? (layout === "snake" ? (vertical ? 980 / Math.ceil(n / 2) : 1600 / n) : 360) : layout === "side" ? (vertical ? 780 : col.x1 - col.x0 - 190) : vertical && layout === "cradle" ? 270 : 420;
            // 托底版字牌朝碗里长,宽度按邻居算,彼此不压
            const midRoom = vertical ? Math.max(210, spacing * 0.98) : 240;
            const cradleRoom = () => {
              if (s.dir === "up" || s.dir === "down") return midRoom;
              if (vertical) return Math.max(180, Math.min(270, Math.abs(stage.w / 2 - p.x) - R0 - 14));
              const nb = stations[i + (s.dir === "right" ? 1 : -1)];
              if (!nb || nb.dir === s.dir) return 420;
              return Math.max(190, Math.min(420, Math.abs(nb.x - p.x) - R0 - midRoom / 2 - 12));
            };
            const roomOf = layout === "cradle" ? cradleRoom() : room;
            const packed = (s.dir === "right" || s.dir === "left") && layout === "side" ? spacing * (desc ? 0.36 : 0.56) : Infinity;
            // 一行放得下照旧;放不下折行再缩字,不出画不压邻居
            const nameFit = fitLines(name, roomOf - 8 - fs0 * 0.5, packed !== Infinity ? packed * 3 : vertical && layout === "cradle" && s.dir === "down" ? stage.h - 30 - p.y - R0 : fs0 * 4, Math.min(packed, fs0), 22, layout === "snake" ? 3 : 4);
            const nFs = nameFit.fs;
            const descFit = desc ? fitLines(desc, roomOf - 8 - nFs * 0.5, nFs * 3, nFs * 0.62, 20, 3) : null;
            const dFs = descFit ? descFit.fs : 22;
            const labelIn = previewAll ? (opened ? eBack(prog(tau, 0.04, 0.3)) : prog(t, firstAt - 0.2, firstAt)) : eBack(prog(tau, 0.04, 0.3));
            const off = previewAll && !opened;
            const gapL = R * 1.02;
            // 字牌不能出画:按字数估宽,贴边的站把字牌往里推
            const lw = Math.max(Math.max(...nameFit.lines.map((l) => textUnits(l))) * nFs + nFs * 0.9, descFit ? Math.max(...descFit.lines.map((l) => textUnits(l))) * dFs + dFs * 0.9 : 0);
            const edge = 16;
            const cx = Math.max(lw / 2 + edge, Math.min(stage.w - lw / 2 - edge, p.x));
            const pos = s.dir === "down"
              ? { left: cx, top: p.y + gapL, translate: "-50% 0", alignItems: "center" as const }
              : s.dir === "up"
                ? { left: cx, top: p.y - gapL, translate: "-50% -100%", alignItems: "center" as const }
                : s.dir === "right"
                  ? { left: Math.min(p.x + gapL, stage.w - edge - lw), top: p.y, translate: "0 -50%", alignItems: "flex-start" as const }
                  : { left: Math.max(p.x - gapL, lw + edge), top: p.y, translate: "-100% -50%", alignItems: "flex-end" as const };
            return (
              <div key={i}>
                {budOn && (
                  <div style={{ position: "absolute", left: p.x, top: p.y, width: 0, height: 0, zIndex: 3, transform: `scale(${f2(1 - out)})` }}>
                    {opened ? (
                      <>
                        {tau < 0.5 && [0, 1, 2, 3, 4, 5, 6].map((j) => {
                          const a = (j / 7) * Math.PI * 2 + look.jit(i + j, 6) * 0.4;
                          const q = eOut(prog(tau, 0, 0.5));
                          const rr = R * (0.7 + q * 1.1);
                          const size = thick * 0.8 * (1 - q);
                          return <i key={j} style={{ position: "absolute", display: "block", left: rr * Math.cos(a) - size / 2, top: rr * Math.sin(a) - size / 2, width: size, height: size, borderRadius: "50%", background: look.tile(i + j + 1)[0] }} />;
                        })}
                        <svg className="zy-mat" viewBox="0 0 100 100" aria-hidden data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", left: -R, top: -R, width: R * 2, height: R * 2, overflow: "visible", pointerEvents: "auto", cursor: "move", transform: `rotate(${f2(rot)}deg) scale(${f2(k)})` }}>
                          <MatShape d={shape} fill={bg} look={look} viewScale={R / 50} />
                        </svg>
                        <div className="zy-big" style={{ position: "absolute", left: -R, top: -R, width: R * 2, height: R * 2, display: "flex", alignItems: "center", justifyContent: "center", fontSize: R * 0.82, color: fg, transform: `scale(${f2(k)})` }}>{i + 1}</div>
                      </>
                    ) : (
                      <i style={{ position: "absolute", display: "block", left: -budR, top: -budR, width: budR * 2, height: budR * 2, borderRadius: "50%", background: baseCol, boxShadow: `inset 0 0 0 ${f2(budR * 0.34)}px ${look.line}` }} />
                    )}
                  </div>
                )}
                {labelIn > 0 && (
                  <div style={{ position: "absolute", ...pos, display: "flex", flexDirection: "column", gap: 4, width: "max-content", zIndex: 4, opacity: off ? 0.6 : 1, transform: `scale(${f2(Number(labelIn) * (1 - out))})` }}>
                    <div className="zy-panel zy-surface zy-big" data-drag-x="textDX" data-drag-y="textDY" style={{ position: "relative", fontSize: nFs, padding: "0.16em 0.44em", background: off ? "#e6e4de" : look.tile(i + 3)[0], color: off ? "#111014" : look.tile(i + 3)[1], borderRadius: nFs * 0.3, lineHeight: 1.14, textAlign: "center", transform: `rotate(${f2((i % 2 ? 1.4 : -1.4) * look.tilt + look.jit(i, 7) * 2)}deg)` }}>
                      {nameFit.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                    </div>
                    {desc && (
                      <div className="zy-big" style={{ fontSize: dFs, padding: "0.14em 0.42em", borderRadius: dFs * 0.3, background: "#111014", color: "#fff", lineHeight: 1.14, textAlign: "center" }}>
                        {descFit?.lines.map((l, j) => <div key={j} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {t > growDur - 0.1 && (
            <div style={{ position: "absolute", left: ballX, top: ballY, width: 0, height: 0, zIndex: 5, transform: `rotate(${f2((ang * 180) / Math.PI)}deg) scale(${f2((1 + stretch) * (1 - out))},${f2((1 - stretch * 0.7) * (1 - out))})` }}>
              <i style={{ position: "absolute", display: "block", left: -ballR, top: -ballR, width: ballR * 2, height: ballR * 2, borderRadius: "50%", background: look.tileNot(look.line, 1)[0] }} />
              {showEyes && (
                <span className="zy-ns-eyes" style={{ left: -eyeFs * 1.21, top: -eyeFs * 0.58, transform: `rotate(${f2((-ang * 180) / Math.PI)}deg)` }}>
                  <Eyes lid={lid} gx={Math.cos(ang) * 0.13} gy={Math.sin(ang) * 0.13} style={{ fontSize: eyeFs }} />
                </span>
              )}
            </div>
          )}
        </div>
      </ZyClip>
      {title && (
        <div className="zy-crew" style={{ position: "absolute", margin: 0, left: titleX + dx, top: titleY + dy, fontSize: titleFs, padding: "0.24em 0.62em", translate: titleTr, ...wrapStyle(headW), opacity: titleIn > 0 ? 1 : 0, zIndex: 6, transform: `rotate(${f2(-1.4 * look.tilt + look.jit(8) * 2)}deg) scale(${f2(titleIn * (1 - out))})` }}>
          {title}
        </div>
      )}
      {note && noteIn > 0 && (
        <div className="zy-crew" style={{ position: "absolute", margin: 0, left: noteX + dx, top: noteY + dy, fontSize: noteFs, padding: "0.22em 0.56em", translate: titleTr, ...wrapStyle(headW), zIndex: 6, transform: `rotate(${f2(1.2 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(noteIn * (1 - out))})` }}>
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zyStepsPipeDef: EffectDef<ZyStepsPipeParams> = {
  id: "zy-steps-pipe",
  // 这张卡的块是自己画的专属外形,通用「块的形状」接不上,面板收起
  hideControls: ["shapeSet"],
  addedAt: "2026-11-01",
  name: "ZyStepsPipe",
  description: "面条管道 · 一根粗面条先把各站连起来,带眼睛的小球顺着流过去,到一站开一朵花,花旁边冒出这一步的名字",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "steps",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "想清楚|写下来|做出来|发出去",
    title: "",
    note: "",
    current: 0,
    layout: "snake",
    side: "right",
    titleSize: 100,
    stepGap: 0,
    thick: 24,
    bloom: 1,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyStepsPipeParams,
  controls: [
    { key: "items", label: "步骤(每步「名字,说明」,| 隔开,超过 6 步的并进最后一步,说明可不写)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    { key: "current", label: "停在第几步(0 = 一路流到底)", type: "range", min: 0, max: 6, step: 1, unit: "" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "面条怎么走", type: "select",
      options: [{ label: "贴底蛇形", value: "snake" }, { label: "人一侧竖着走", value: "side" }, { label: "U 形把人兜在中间", value: "cradle" }],
    },
    {
      key: "side", label: "竖着走时放哪边", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    { key: "titleSize", label: "字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "stepGap", label: "每站隔几秒(0 = 按卡长自动)", type: "range", min: 0, max: 4, step: 0.1, unit: "秒" },
    { key: "thick", label: "面条粗细", type: "range", min: 8, max: 36, step: 1, unit: "px" },
    { key: "bloom", label: "花开多大", type: "range", min: 0.6, max: 1.8, step: 0.1, unit: "倍" },
    { key: "showEyes", label: "小球的眼睛", type: "toggle" },
    ...moveControls("text", "整条"),
  ],
  Component: ZyStepsPipe,
};
