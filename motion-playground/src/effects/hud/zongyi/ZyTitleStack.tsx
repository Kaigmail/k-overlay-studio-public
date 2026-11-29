import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, dropTimes, eBack, eIn, eOut, Eyes, f2, joinLines, layoutIn, safeZone, wrapStyle, LOOK_CONTROLS, LOOK_DEFAULTS, useLook, moveControls,
  moveDefaults, prog, ring, Tile, tileDrop, tileOut, tokens, unitsOf, useZyClock, ZyStage, type ZyLookParams,
  sizeOf,
} from "./kit";

export interface ZyTitleStackParams extends ZyLookParams {
  line1: string;
  line2: string;
  /** 标题上面的小字 */
  label: string;
  /** 标题下面的小字 */
  note: string;
  /** 排成行 / 垒成竖塔 / 垒成金字塔 */
  layout: "rows" | "tower" | "pyramid";
  place: "top" | "center" | "bottom";
  align: "left" | "center" | "right";
  titleSize: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const ALIGN = { left: "flex-start", center: "center", right: "flex-end" };
const tileW = (w: string) => (unitsOf(w) > 1.2 ? unitsOf(w) * 0.8 + 0.52 : 1.19);

/** 金字塔每层几块:上窄下宽,最底层把剩下的都收了,不留孤零零一块 */
function pyramidRows(n: number) {
  const rows: number[] = [];
  let left = n;
  for (let k = 1; left > 0; k++) {
    const take = left - k > 0 && left - k < k + 1 ? left : Math.min(k, left);
    rows.push(take);
    left -= take;
  }
  return rows;
}

/** 字块叠叠乐:一块块砸下垒成标题,最后一块从更高处落下,把整摞压扁再弹起 */
function ZyTitleStack({ params, playToken }: EffectProps<ZyTitleStackParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.28);
  const text = joinLines(params.line1, params.line2);
  if (!text) return null;

  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "rows";
  const base = sizeOf(150, params.titleSize) * (vertical ? 0.9 : 1);
  const raw = text.split("|").map((s) => tokens(s).filter((w) => w.trim()));
  const flat = raw.flat();
  const count0 = flat.length;

  // 三种排法都落成「一行行字块」,每块带自己的落地次序 i
  let rows: { w: string; i: number }[][];
  let fs: number;
  if (layout === "tower") {
    const longest = Math.max(...raw.map((l) => l.length));
    fs = Math.min(base, (stage.h - (vertical ? 620 : 240)) / (longest * 1.22));
    let n = 0;
    rows = raw.map((l) => l.map((w) => ({ w, i: n++ })));
  } else if (layout === "pyramid") {
    const sizes = pyramidRows(count0);
    // 从下往上垒:底层先落,塔尖(句子第一个字)最后砸下来
    let n = 0;
    let at = 0;
    const cut = sizes.map((s) => { const r = flat.slice(at, at + s); at += s; return r; });
    const order = cut.map(() => [] as number[]);
    for (let r = cut.length - 1; r >= 0; r--) order[r] = cut[r].map(() => n++);
    rows = cut.map((r, ri) => r.map((w, j) => ({ w, i: order[ri][j] })));
    const widest = Math.max(...cut.map((r) => r.reduce((m, w) => m + tileW(w), 0)));
    fs = Math.min(base, (stage.w - (vertical ? 100 : 200)) / widest, (stage.h * (vertical ? 0.42 : 0.72)) / (cut.length * 1.22));
  } else {
    const band = safeZone(stage).band.bottom;
    const extras = ((params.note ?? "").trim() ? 60 : 0) + ((params.label ?? "").trim() ? 56 : 0);
    const l = layoutIn(text, base, stage.w - (vertical ? 100 : 200), (params.place ?? "bottom") === "bottom" ? band.y1 - band.y0 - extras : stage.h * 0.62 - extras);
    fs = l.fs;
    let n = 0;
    rows = l.lines.map((ws) => ws.filter((w) => w.trim()).map((w) => ({ w, i: n++ })));
  }
  const count = count0;

  const { ats, impacts } = dropTimes(count, 0.05);
  // 最后一块晚一拍,从更高处砸
  const lastAt = impacts[count - 1] + 0.14;
  ats[count - 1] = lastAt;
  impacts[count - 1] = lastAt + 0.2;
  const slam = t - impacts[count - 1];
  const press = ring(slam, 22, 8) * 0.2 * (1 + look.jit(1) * 0.25);
  const jump = slam > 0 ? Math.abs(Math.sin(slam * 9)) * Math.exp(-slam * 7) * 0.32 * fs * (1 + look.jit(2) * 0.3) : 0;

  const noteIn = prog(t, impacts[count - 1] + 0.12, impacts[count - 1] + 0.4);
  const labelIn = prog(t, 0, 0.24);
  const lid = Math.max(blinkAt(t, impacts[count - 1] + 0.9, 2.3), 0.3);
  const place = params.place ?? "bottom";
  const align = params.align ?? "center";
  // 塔和金字塔是垒在地上的,贴底;竖塔居中会挡脸,「居中」也靠左放
  const pos: CSSProperties = layout === "rows"
    ? place === "top"
      ? { top: vertical ? 220 : 90 }
      : place === "bottom"
        ? { bottom: vertical ? 280 : 40 }
        : { top: "50%", translate: "0 -50%" }
    : { bottom: vertical ? 300 : 70 };
  const crossAlign = layout === "tower" && align === "center" ? "flex-start" : ALIGN[align];
  const note = (params.note ?? "").trim();
  const label = (params.label ?? "").trim();

  return (
    <ZyStage look={look} lands={impacts.map(f2).join(",")}>
      <div
        className="zy-text"
        data-drag-x="textDX"
        data-drag-y="textDY"
        style={{
          left: 60, right: 60, fontSize: fs, alignItems: crossAlign,
          transform: `translate(${Number(params.textDX) || 0}px,${Number(params.textDY) || 0}px)`,
          ...pos,
        }}
      >
        {label && (
          <div
            className="zy-crew"
            style={{
              padding: "0.2em 0.62em", marginBottom: "0.3em", fontSize: Math.max(28, fs * 0.3), ...wrapStyle(stage.w - 160), opacity: labelIn > 0 ? 1 : 0,
              transform: `rotate(${f2(1.5 + look.jit(4) * 3)}deg) scale(${f2(eBack(labelIn) * (1 - eIn(leave)))})`,
            }}
          >
            {label}
          </div>
        )}
        <div
          style={{
            display: "flex", alignItems: layout === "tower" ? "flex-end" : layout === "pyramid" ? "center" : "inherit",
            flexDirection: layout === "tower" ? "row-reverse" : "column", transformOrigin: "50% 100%",
            transform: `translateY(${f2(-jump)}px) scale(${f2(1 + press * 0.6)},${f2(1 - press)})`,
          }}
        >
          {rows.map((row, ri) => (
            <div className="zy-line" key={ri} style={layout === "tower" ? { flexDirection: "column", marginLeft: "0.06em" } : undefined}>
              {row.map(({ w, i }) => (
                <Tile
                  key={i} word={w} index={i} look={look}
                  style={tileDrop({ t, i, at: ats[i], impacts, fs, out: tileOut(leave, i, count), tilt: look.tilt, seed: look.seed, height: i === count - 1 ? 4 : 1.8 * (1 + look.jit(i, 9) * 0.3) })}
                />
              ))}
            </div>
          ))}
        </div>
        {(note || params.showEyes) && (
          <div
            className="zy-crew"
            style={{
              marginTop: "0.28em", fontSize: Math.max(30, fs * 0.34), ...wrapStyle(stage.w - 160), opacity: noteIn > 0 ? 1 : 0,
              transform: `rotate(${f2(-2 + look.jit(3) * 3)}deg) scale(${f2(eBack(noteIn) * (1 - eIn(leave)))})`,
            }}
          >
            {params.showEyes && <Eyes lid={lid} gx={0.1 * eOut(noteIn)} gy={0.1} />}
            {note}
          </div>
        )}
      </div>
    </ZyStage>
  );
}

export const zyTitleStackDef: EffectDef<ZyTitleStackParams> = {
  id: "zy-title-stack",
  addedAt: "2026-11-01",
  name: "ZyTitleStack",
  description: "字块叠叠乐 · 字块砸下垒成标题,最后一块从高处落下把整摞压扁再弹起",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "half",

  fn: "opening-title",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    line1: "今天聊点大的",
    line2: "",
    label: "",
    note: "",
    layout: "rows",
    place: "bottom",
    align: "center",
    titleSize: 100,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyTitleStackParams,
  controls: [
    { key: "line1", label: "标题第一行", type: "text" },
    { key: "line2", label: "标题第二行(空 = 不要)", type: "text" },
    { key: "label", label: "上面的小字(空 = 不要)", type: "text" },
    { key: "note", label: "下面的小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "排版", type: "select",
      options: [{ label: "排成行", value: "rows" }, { label: "垒成竖塔,贴一边", value: "tower" }, { label: "垒成金字塔,贴底", value: "pyramid" }],
    },
    {
      key: "place", label: "放在哪(排成行时)", type: "select",
      options: [{ label: "上方", value: "top" }, { label: "居中", value: "center" }, { label: "下方", value: "bottom" }],
    },
    {
      key: "align", label: "对齐", type: "select",
      options: [{ label: "靠左", value: "left" }, { label: "居中", value: "center" }, { label: "靠右", value: "right" }],
    },
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "showEyes", label: "斜眼", type: "toggle" },
    ...moveControls("text", "标题"),
  ],
  Component: ZyTitleStack,
};
