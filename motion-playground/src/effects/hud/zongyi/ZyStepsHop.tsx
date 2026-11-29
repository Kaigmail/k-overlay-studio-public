import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, Eyes, f2, fitLines, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseRows, prog, ring, safeZone, textUnits, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage,
  sizeOf, foldRows, wrapStyle } from "./kit";

export interface ZyStepsHopParams extends ZyLookParams {
  /** 步骤,说明。| 隔开,超过 6 步的并进最后一步 */
  items: string;
  title: string;
  note: string;
  /** 当前第几步(从 1 数,0 = 一路跳到底) */
  current: number;
  /** 贴底一排 / 人一侧的台阶 / 跳房子 */
  layout: "floor" | "stairs" | "hopscotch";
  side: "left" | "right";
  titleSize: number;
  /** 每步隔几秒,0 = 按卡长自动 */
  stepGap: number;
  /** 跳多高 */
  hop: number;
  /** 关着的格子是什么颜色 */
  offColor: string;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

type Cell = { x: number; y: number; w: number; h: number; numFs: number; nameFs: number; base?: number };

/** 跳格子:眼睛角色从外面蹦进来,在编号块之间一格格跳,跳到哪块,哪块压扁亮起 */
function ZyStepsHop({ params, playToken }: EffectProps<ZyStepsHopParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const rows = foldRows(parseRows(params.items), 6).map((r) => ({ name: r[0] ?? "", desc: r[1] ?? "" }));
  if (!rows.length) return null;
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "floor";
  const onRight = params.side !== "left";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const n = rows.length;
  const fs0 = sizeOf(60, params.titleSize) * (vertical ? 1.12 : 1);
  const col = onRight ? safe.side.right : safe.side.left;
  const off = params.offColor || "#e6e4de";
  const title = (params.title ?? "").trim();
  const note = (params.note ?? "").trim();

  // 三种版式都落成一组格子:(x,y) 是格子顶边的中点,角色就站在这里
  const cells: Cell[] = [];
  if (layout === "stairs") {
    const x0 = vertical ? 60 : col.x0;
    const x1 = vertical ? stage.w - 60 : col.x1;
    const groundY = vertical ? 1668 : 1046;
    const lowTop = vertical ? 1430 : 800;
    const highTop = vertical ? 1180 : 190;
    const cw = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 1;
      const k = onRight ? i : n - 1 - i;
      const y = lerp(lowTop, highTop, u);
      cells.push({ x: x0 + cw * (k + 0.5), y, w: cw * 0.94, h: groundY - y, numFs: Math.min(fs0 * 1.05, cw * 0.46), nameFs: Math.min(fs0 * 0.66, cw * 0.32), base: groundY });
    }
  } else if (layout === "hopscotch") {
    // 单、双、单、双,像地上画的房子。横版往上走,竖版往旁边走
    const groups: number[][] = [];
    for (let i = 0; i < n;) {
      if (groups.length % 2 === 1 && i + 1 < n) { groups.push([i, i + 1]); i += 2; } else { groups.push([i]); i += 1; }
    }
    const R = groups.length;
    if (vertical) {
      const cw = Math.min(250, (stage.w - 90) / R - 10);
      const ch = Math.min(190, cw * 1.05);
      groups.forEach((g, r) => {
        const x = 45 + (stage.w - 90) * ((r + 0.5) / R);
        g.forEach((id, j) => {
          const cy = g.length === 2 ? 1590 + (j ? 1 : -1) * (ch / 2 + 6) : 1590;
          cells[id] = { x, y: cy - ch / 2, w: cw, h: ch, numFs: Math.min(fs0 * 1.15, ch * 0.42), nameFs: Math.min(fs0 * 0.66, cw / 4.4) };
        });
      });
    } else {
      const areaTop = title ? 170 : 90;
      const ch = Math.min(190, (1044 - areaTop) / R - 10);
      const cw = Math.min(col.x1 - col.x0 - 20, 560) / 2 - 6;
      const cx = (col.x0 + col.x1) / 2;
      groups.forEach((g, r) => {
        const cy = 1044 - (r + 0.5) * (ch + 10);
        g.forEach((id, j) => {
          const w = g.length === 2 ? cw : cw * 1.2;
          cells[id] = { x: g.length === 2 ? cx + (j ? 1 : -1) * (cw / 2 + 6) : cx, y: cy - ch / 2, w, h: ch, numFs: Math.min(fs0 * 1.1, ch * 0.42), nameFs: Math.min(fs0 * 0.7, w / 4.4) };
        });
      });
    }
  } else {
    const x0 = vertical ? 50 : 90;
    const x1 = vertical ? stage.w - 50 : stage.w - 90;
    const cw = (x1 - x0) / n;
    const size = Math.min(vertical ? 200 : 128, cw * 0.72);
    const y = vertical ? 1340 : 836;
    for (let i = 0; i < n; i++) cells.push({ x: x0 + cw * (i + 0.5), y: y + (i % 2 ? 1 : -1) * (vertical ? 18 : 10) * Math.max(0, look.tilt) + look.jit(i, 2) * 10, w: size, h: size, numFs: size * 0.48, nameFs: Math.min(fs0 * 0.82, cw / 3.2) });
  }
  /** 贴底一排的名字字号 */
  const nameFit = (s: string) => {
    const room = ((vertical ? stage.w - 100 : stage.w - 180) / n) * 0.96;
    const one = room / (textUnits(s) + 0.9);
    return Math.min(fs0 * 0.82, one >= 34 ? one : Math.max(24, room / (Math.ceil(textUnits(s) / 2) + 0.9)));
  };

  /** 台阶竖排、房子横排:放不下就折行再缩字,不出格子 */
  const cellText = (s: string, c: Cell) => layout === "stairs"
    ? fitLines(s, c.h - c.numFs * 1.5 - 8, c.w - 16, c.nameFs, 18, 4)
    : fitLines(s, c.w - 18, c.h - c.numFs - 16, c.nameFs, 18, 4);

  // 时间:长卡跳慢一点,跟口播走
  const cur = Math.round(Number(params.current) || 0);
  const stop = cur > 0 ? Math.min(cur, n) - 1 : n - 1;
  const manual = Number(params.stepGap) || 0;
  const gap = manual > 0 ? manual : Math.max(0.44, Math.min(1.8, Number.isFinite(D) ? (D * 0.68 - 0.7) / Math.max(1, stop + 1) : 0.62));
  const A0 = 0.62;
  const arrive = (i: number) => A0 + i * gap;
  const hopDur = Math.min(0.4, gap * 0.72);
  const body = Math.max(40, Math.min(70, (layout === "stairs" ? cells[0].w : 130) * 0.34)) * (vertical ? 1.15 : 1);
  const hopK = Number(params.hop) || 1;
  const out = eIn(leaveOf(0.3));

  // 角色:i 是脚下那格。起跳前蹲一下,落地压扁
  const P = (i: number) => ({ x: cells[i].x + dx, y: cells[i].y + dy });
  const here = Array.from({ length: stop + 1 }, (_, i) => t >= arrive(i)).lastIndexOf(true);
  const startP = { x: P(0).x + (P(0).x < stage.w / 2 ? -360 : 360), y: P(0).y - 260 };
  let cx: number, cy: number, sq: number;
  const nextI = here + 1;
  const launching = nextI <= stop && t >= arrive(nextI) - hopDur;
  if (launching || here < 0) {
    const from = here < 0 ? startP : P(here);
    const to = P(nextI);
    const dur = here < 0 ? 0.42 : hopDur;
    const k = prog(t, arrive(nextI) - dur, arrive(nextI));
    const rise = Math.max(70, Math.min(vertical ? 220 : 150, 120 + Math.abs(to.y - from.y) * 0.5)) * hopK;
    const peakClamp = !vertical && layout === "floor" ? Math.min(rise, 120) : rise;
    cx = lerp(from.x, to.x, k);
    cy = lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * peakClamp;
    sq = -0.13 * Math.sin(k * Math.PI);
  } else {
    const p = P(Math.max(here, 0));
    cx = p.x;
    cy = p.y;
    const tauH = t - arrive(here);
    const crouch = nextI <= stop ? eIn(prog(t, arrive(nextI) - hopDur - 0.09, arrive(nextI) - hopDur)) * 0.22 : 0;
    sq = ring(tauH, 22, 8) * 0.3 + crouch;
  }
  // 脚下的格子压下去,角色跟着
  const dentOf = (i: number) => {
    const tau = t - arrive(i);
    return i <= stop && tau > 0 ? ring(tau, 20, 7) * 0.2 : 0;
  };
  if (here >= 0 && !launching) cy += dentOf(here) * 40;

  const showEyes = params.showEyes !== false;
  const gazeTo = nextI <= stop ? Math.sign(cells[nextI].x - cells[Math.max(here, 0)].x) * 0.16 : 0.1;
  const lid = Math.max(0.05, blinkAt(t, 1.2, 1.7));
  const eyeFs = body * 0.46;
  const [charBg] = look.tile(4);
  const lands = cells.slice(0, stop + 1).map((_, i) => f2(arrive(i))).join(",");
  const entry = (i: number) => eBack(prog(t, i * 0.05, 0.26 + i * 0.05));

  // 说明:只跟着当前那一步换
  const descRow = rows[Math.max(here, 0)]?.desc ?? "";
  const hasDesc = rows.some((r) => r.desc);
  const descPop = here >= 0 ? eBack(prog(t, arrive(here), arrive(here) + 0.22)) : 0;
  const descFs = Math.max(30, fs0 * 0.62);
  const stairsInner = onRight ? col.x0 : col.x1;
  const titleFs = Math.max(34, fs0 * 0.8);
  // 标题和说明:台阶版放矮的那头上面的空当,其余放上面
  const infoX = layout === "stairs"
    ? vertical ? (onRight ? 60 : stage.w - 60) : stairsInner
    : vertical ? stage.w / 2 : layout === "hopscotch" ? (col.x0 + col.x1) / 2 : 90;
  const infoAlign: "left" | "center" | "right" = layout === "stairs" ? (onRight ? "left" : "right") : vertical || layout === "hopscotch" ? "center" : "left";
  const infoY = layout === "stairs"
    ? vertical ? 1090 : 80
    : vertical ? safe.band.bottom.y0 + 10 : layout === "hopscotch" ? 50 : 500;
  const tr = infoAlign === "center" ? "-50% 0" : infoAlign === "right" ? "-100% 0" : "0 0";
  const stackGap = (h: number) => h + 12;
  let infoCursor = infoY;
  const titleTop = infoCursor;
  if (title) infoCursor += stackGap(titleFs * 1.5);
  const noteTop = infoCursor;
  if (note) infoCursor += stackGap(Math.max(28, fs0 * 0.5) * 1.5);
  const descTop = infoCursor;
  const noteAt = arrive(stop) + 0.34;
  const noteIn = eBack(prog(t, noteAt, noteAt + 0.26));
  const inP = eBack(prog(t, 0.08, 0.34));

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        {cells.map((c, i) => {
          const on = i <= stop && t >= arrive(i);
          const reached = on && t - arrive(i) < 0.16;
          const [bg, fg] = on ? look.tile(i) : [off, "rgba(17,16,20,0.55)"];
          const dent = dentOf(i);
          const e = entry(i) * (1 - out);
          const r0 = (i % 2 ? 1 : -1) * 1.6 * look.tilt + look.jit(i, 3) * 2.4;
          const name = rows[i].name;
          const nFs = nameFit(name);
          const stairs = layout === "stairs";
          const hop = layout === "hopscotch";
          return (
            <div key={i} style={{ position: "absolute", left: c.x + dx, top: c.y + dy, width: 0, height: 0, zIndex: 2 }}>
              <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformOrigin: "0 0", transform: `rotate(${f2(stairs ? 0 : r0)}deg) scale(${f2(e * (1 + dent * 0.8))},${f2(e * (1 - dent))})` }}>
                {stairs ? (
                  <div
                    className="zy-panel zy-surface zy-big"
                    data-drag-x="textDX"
                    data-drag-y="textDY"
                    style={{ left: -c.w / 2, top: 0, width: c.w, height: c.h + 20, background: bg, color: fg, justifyContent: "flex-start", paddingTop: c.numFs * 0.3, borderRadius: `${f2(c.w * 0.16)}px ${f2(c.w * 0.16)}px 0 0`, gap: 6 }}
                  >
                    <span style={{ fontSize: c.numFs, lineHeight: 1 }}>{i + 1}</span>
                    {(() => { const f = cellText(name, c); return (
                      <span style={{ fontSize: f.fs, writingMode: "vertical-rl", lineHeight: 1.05, display: "block" }}>{f.lines.map((l, j) => <span key={j} style={{ display: "block", whiteSpace: "nowrap" }}>{l}</span>)}</span>
                    ); })()}
                  </div>
                ) : hop ? (
                  <div
                    className="zy-panel zy-surface zy-big"
                    data-drag-x="textDX"
                    data-drag-y="textDY"
                    style={{ left: -c.w / 2, top: 0, width: c.w, height: c.h, background: bg, color: fg, borderRadius: c.h * 0.16, gap: 4 }}
                  >
                    <span style={{ fontSize: c.numFs, lineHeight: 1 }}>{i + 1}</span>
                    {(() => { const f = cellText(name, c); return (
                      <span style={{ fontSize: f.fs, lineHeight: 1.1 }}>{f.lines.map((l, j) => <span key={j} style={{ display: "block", whiteSpace: "nowrap" }}>{l}</span>)}</span>
                    ); })()}
                  </div>
                ) : (
                  <>
                    <svg className="zy-mat" viewBox="0 0 100 100" aria-hidden data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", left: -c.w / 2, top: 0, width: c.w, height: c.h, overflow: "visible", pointerEvents: "auto", cursor: "move" }}>
                      <MatShape d={look.shape(i)} fill={bg} look={look} viewScale={c.w / 100} />
                    </svg>
                    <div className="zy-big" style={{ position: "absolute", left: -c.w / 2, top: 0, width: c.w, height: c.h, display: "flex", alignItems: "center", justifyContent: "center", fontSize: c.numFs, color: fg }}>{i + 1}</div>
                  </>
                )}
              </div>
              {!stairs && !hop && (
                <div
                  className="zy-big"
                  style={{
                    position: "absolute", left: 0, top: c.h + 4, translate: "-50% 0", fontSize: nFs, padding: "0.14em 0.42em", borderRadius: nFs * 0.3, background: on ? look.tile(i)[0] : off, color: on ? look.tile(i)[1] : "rgba(17,16,20,0.62)", textAlign: "center", width: "max-content", maxWidth: vertical ? 900 / n + 30 : 1640 / n, opacity: e > 0 ? 1 : 0,
                    transform: `scale(${f2(e * (reached ? 1.08 : 1))})`,
                  }}
                >
                  {name}
                </div>
              )}
            </div>
          );
        })}
        {/* 角色:圆身子加一双眼 */}
        <div style={{ position: "absolute", left: cx, top: cy + out * stage.h, width: 0, height: 0, zIndex: 4, opacity: t < A0 - 0.42 ? 0 : 1, transform: `scale(${f2(1 + sq)},${f2(1 - sq)})` }}>
          <svg className="zy-mat" viewBox="0 0 100 100" aria-hidden style={{ position: "absolute", left: -body, top: -body * 2, width: body * 2, height: body * 2, overflow: "visible" }}>
            <MatShape d={look.shape(3)} fill={charBg} look={look} viewScale={body / 50} />
          </svg>
          {showEyes && (
            <span className="zy-ns-eyes" style={{ left: -eyeFs * 1.21, top: -body - eyeFs * 0.72 }}>
              <Eyes lid={lid} gx={gazeTo} gy={here >= stop && t > arrive(stop) ? 0.02 : 0.1} style={{ fontSize: eyeFs }} />
            </span>
          )}
        </div>
      </ZyClip>
      {title && (
        <div
          className="zy-crew"
          style={{ position: "absolute", margin: 0, left: infoX + dx, top: titleTop + dy, fontSize: titleFs, padding: "0.24em 0.62em", translate: tr, ...wrapStyle(vertical ? stage.w - 120 : 520), opacity: inP > 0 ? 1 : 0, zIndex: 6, transform: `rotate(${f2(-1.4 * look.tilt + look.jit(8) * 2)}deg) scale(${f2(inP * (1 - out))})` }}
        >
          {title}
        </div>
      )}
      {note && noteIn > 0 && (
        <div
          className="zy-crew"
          style={{ position: "absolute", margin: 0, left: infoX + dx, top: noteTop + dy, fontSize: Math.max(28, fs0 * 0.5), padding: "0.22em 0.56em", translate: tr, ...wrapStyle(vertical ? stage.w - 120 : 520), zIndex: 6, transform: `rotate(${f2(1.2 * look.tilt + look.jit(9) * 2)}deg) scale(${f2(noteIn * (1 - out))})` }}
        >
          {note}
        </div>
      )}
      {hasDesc && descRow && descPop > 0 && (() => {
        return (
          <div
            key={here}
            className="zy-panel zy-surface zy-big"
            style={{
              position: "absolute", left: infoX + dx, top: descTop + dy, fontSize: descFs, padding: "0.2em 0.56em", background: look.panel, color: look.panelInk, borderRadius: descFs * 0.3, width: "max-content", maxWidth: vertical ? 960 : 560, translate: tr, zIndex: 3,
              transform: `rotate(${f2((here % 2 ? 1 : -1) * 1.2 * look.tilt)}deg) scale(${f2(descPop * (1 - out))})`,
            }}
          >
            {descRow}
          </div>
        );
      })()}
    </ZyStage>
  );
}

export const zyStepsHopDef: EffectDef<ZyStepsHopParams> = {
  id: "zy-steps-hop",
  addedAt: "2026-11-01",
  name: "ZyStepsHop",
  description: "跳格子 · 眼睛角色从外面蹦进来,在编号块之间一格格跳,跳到哪块,哪块压扁亮起;可以贴底、上台阶或跳房子",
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
    layout: "floor",
    side: "right",
    titleSize: 100,
    stepGap: 0,
    hop: 1,
    offColor: "#e6e4de",
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyStepsHopParams,
  controls: [
    { key: "items", label: "步骤(每步「名字,说明」,| 隔开,超过 6 步的并进最后一步,说明可不写)", type: "text" },
    { key: "title", label: "标题(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    { key: "current", label: "停在第几步(0 = 一路跳到底)", type: "range", min: 0, max: 6, step: 1, unit: "" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "格子怎么排", type: "select",
      options: [{ label: "贴底一排", value: "floor" }, { label: "人一侧的台阶,越跳越高", value: "stairs" }, { label: "跳房子,单格双格交替", value: "hopscotch" }],
    },
    {
      key: "side", label: "放哪边(台阶、跳房子)", type: "select",
      options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }],
    },
    { key: "titleSize", label: "字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "stepGap", label: "每步隔几秒(0 = 按卡长自动)", type: "range", min: 0, max: 4, step: 0.1, unit: "秒" },
    { key: "hop", label: "跳多高", type: "range", min: 0.4, max: 1.8, step: 0.1, unit: "倍" },
    { key: "offColor", label: "没跳到的格子颜色", type: "color" },
    { key: "showEyes", label: "角色的眼睛", type: "toggle" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyStepsHop,
};
