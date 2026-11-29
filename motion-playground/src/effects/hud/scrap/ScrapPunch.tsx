import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { cl, colorControl, eIn, emW, eOut, f2, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, tokens, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapPunchParams extends Record<string, unknown> {
  hand: ScrapHand;
  position: "left" | "center" | "right";
  /** 版式:压字条下写一句 / 字条旁写一句 / 小纸片压在字条上 */
  layout: "stack" | "inline" | "overlap";
  text: string;
  /** 句子里要强调的词,换一截别的颜色的字条 */
  emph: string;
  note: string;
  color: string;
  titleSize: number;
  itemSize: number;
  /** 开始压字的秒 */
  at: number;
  __start?: number;
  __end?: number;
}

/** 把句子排成几条字条:放不下就换一条,太多就缩字,不小于 min。缩到 min 还放不下,最后一条以省略号结尾 */
function layoutRows(text: string, maxW: number, maxH: number, base: number, min: number) {
  const toks = tokens(text).filter((x) => x.trim());
  const cell = (x: string, fs: number) => (emW(x) * 1.14 + 0.1) * fs;
  for (let fs = base; ; fs -= 4) {
    const rows: string[][] = [[]];
    let w = 0;
    for (const x of toks) {
      const c = cell(x, fs);
      if (w + c > maxW - fs * 1.1 && rows[rows.length - 1].length) { rows.push([]); w = 0; }
      rows[rows.length - 1].push(x);
      w += c;
    }
    const cap = Math.max(1, Math.floor(maxH / (fs * 1.56)));
    if (rows.length <= cap && (rows.length <= 3 || fs <= min)) return { fs, rows };
    if (fs <= min) {
      const kept = rows.slice(0, cap);
      kept[cap - 1] = [...kept[cap - 1].slice(0, -1), "…"];
      return { fs, rows: kept };
    }
  }
}

/** 压字条:标签机一个字一个字压出凸字,字条跟着往外吐,压完咔地切断。退场时字条又被吸回机器。金句一条条摆在人旁边 */
function ScrapPunch({ params, playToken }: EffectProps<ScrapPunchParams>) {
  const stage = useStageSize();
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const v = stage.h > stage.w;
  const at = Number(params.at) || 0;
  const position = params.position || "left";
  // 竖版、居中没有旁边可写,写到下面
  const layout = params.layout === "inline" && (v || position === "center") ? "stack" : params.layout || "stack";
  const inline = layout === "inline";
  const overlap = layout === "overlap";
  const W = v ? 950 : inline ? 720 : 680;
  const size = (Number(params.itemSize) || 100) / 100;
  const noteText = (params.note ?? "").trim();
  const noteW = inline ? 290 : overlap ? W - 90 : W - 20;
  const noteFlow = flowRows([noteText], noteW - 44, inline ? 300 : 130, 52 * size, 28, 1.25);
  const noteH = noteText ? noteFlow.blocks[0].length * noteFlow.fs * 1.25 + 22 : 0;
  const maxW = inline ? 410 : v ? W : W - 140; // 横版留出标签机的宽度,它咬在字条右端也不进脸
  // 竖版整块不进脸(y < 1000),横版不顶到画面外
  const rowsRoom = (v ? 590 : 860) - (inline ? 0 : noteH + 18);
  const { fs, rows } = layoutRows(params.text ?? "", maxW, rowsRoom, Math.round((inline ? 88 : v ? 150 : 138) * ((Number(params.titleSize) || 100) / 100)), 54);
  const total = rows.reduce((a, r) => a + r.length, 0);
  const dt = Math.min(0.1, 0.95 / Math.max(1, total));
  const color = params.color || kit.accent;
  const hot = kit.accent2 === color ? kit.accent3 : kit.accent2;
  const emph = (params.emph ?? "").trim();
  const rowH = fs * 1.42;
  const noteAt = at + total * dt + 0.28;
  const rowsH = rows.length * rowH + (rows.length - 1) * fs * 0.14;
  const H = inline ? Math.max(rowsH, noteH) : rowsH + (noteText ? noteH + (overlap ? -fs * 0.04 : 18) : 0);
  const X = v || position === "center" ? (stage.w - W) / 2 : position === "right" ? stage.w - W - 64 : 64;
  const Y = stage.h - H - (v ? 330 : 90);
  const rowLeft = (w: number, ri: number) => {
    const shift = ri % 2 ? fs * 0.34 : 0;
    if (position === "right" && !v) return W - w - shift;
    if (position === "center" || v) return Math.max(0, (W - w) / 2 - shift / 2);
    return shift;
  };
  let seen = 0;
  // 标签机:压字时咬在字条右端,切断后退场
  const doneAt = at + total * dt;
  const mkIn = eOut(prog(t, at - 0.12, at + 0.06));
  const mkOut = eOut(prog(t, doneAt + 0.1, doneAt + 0.34));
  let mkRow = 0;
  { let acc = 0; rows.forEach((r, i) => { if (t >= at + acc * dt) mkRow = i; acc += r.length; }); }
  // 强调词可能被换行拆到两条字条上,按整句算位置
  const whole = rows.flat().join("");
  const hotStart = emph ? whole.indexOf(emph) : -1;
  const offsets = new Map<string[], number>();
  { let acc = 0; rows.forEach((r) => { offsets.set(r, acc); acc += r.join("").length; }); }
  const hotAt = (r: string[]) => {
    let acc = offsets.get(r) ?? 0;
    return r.map((x) => { const a = acc; acc += x.length; return hotStart >= 0 && a >= hotStart && a < hotStart + emph.length; });
  };
  const rowsW = rows.reduce((m, r) => Math.max(m, r.reduce((a, x) => a + (emW(x) * 1.14 + 0.1) * fs, 0) + fs * 0.7), 0);
  const noteStyle: CSSProperties = inline
    ? { position: "absolute", top: 0, ...(position === "right" ? { right: rowsW + 26 } : { left: rowsW + 26 }) }
    : overlap
      ? { position: "absolute", top: rowsH - fs * 0.04, ...(position === "right" && !v ? { right: fs * 0.8 } : { left: fs * 0.8 }) }
      : { position: "absolute", top: rowsH + 18, ...(position === "right" && !v ? { right: 8 } : position === "center" || v ? { left: "50%", translate: "-50% 0" } : { left: 8 }) };
  // 退场:字条从左往右被吸回机器,下面的先走
  const rowOut = (ri: number) => (Number.isFinite(D) ? eIn(prog(t, D - 0.28 - ri * 0.03, D - ri * 0.03)) : 0);
  const noteOut = Number.isFinite(D) ? eIn(prog(t, D - 0.34, D - 0.16)) : 0;
  return (
    <ScrapStage kit={kit} lands={f2(noteAt - 0.28)} className="skb-punch">
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H}>
        {rows.map((r, ri) => {
          const flags = hotAt(r);
          const first = seen;
          seen += r.length;
          const cells = r.map((x) => (emW(x) * 1.14 + 0.1) * fs);
          const rowW = cells.reduce((a, b) => a + b, 0) + fs * 0.7;
          const typed = cl((t - at - first * dt) / (r.length * dt));
          const nDone = Math.min(r.length, Math.floor(typed * r.length + 0.001) + (t >= at + first * dt ? 1 : 0));
          let w = fs * 0.35;
          cells.slice(0, nDone).forEach((c) => { w += c; });
          const finished = t >= at + (first + r.length) * dt;
          if (finished) w = rowW;
          w *= 1 - rowOut(ri);
          const hitT = t - at - (first + Math.max(0, nDone - 1)) * dt;
          const clunk = nDone > 0 && !finished ? Math.exp(-Math.max(0, hitT) * 26) : 0;
          const cutT = t - at - (first + r.length) * dt;
          const cut = cutT > 0 ? Math.exp(-cutT * 11) * Math.cos(cutT * 40) : 0;
          let cx = fs * 0.35;
          return (
            <div key={ri} style={{ position: "absolute", left: rowLeft(rowW, ri), top: ri * (rowH + fs * 0.14), width: rowW, height: rowH, opacity: nDone > 0 && w > 0.5 ? 1 : 0, transform: `translateY(${f2(clunk * 3 + cut * 2)}px) rotate(${f2(kit.rot(ri % 2 ? 0.8 : -1, ri + 1) + cut * 0.7)}deg)` }}>
              {ri === mkRow && mkOut < 1 && (
                <div className="skb-punch-mk" style={{ left: rowW - fs * 0.1, top: -rowH * 0.28, width: rowH * (v ? 1.5 : 0.7), height: rowH * 1.56, opacity: f2(mkIn * (1 - mkOut)), transform: `translate(${f2(v ? (1 - mkIn) * 60 + mkOut * 150 : 0)}px,${f2(clunk * 6 + (v ? 0 : (1 - mkIn) * -rowH * 1.5 - mkOut * rowH * 2))}px) rotate(${f2(clunk * -2.5)}deg)` }}><i /></div>
              )}
              {/* 字条从右边吐出来:没压到的部分还在机器里 */}
              <div style={{ position: "absolute", left: rowW - w, top: 0, width: w, height: rowH, overflow: "hidden" }}>
                <div className="skb-punch-tape" data-fx-role="label" style={{ width: rowW, height: rowH, background: color, color: kit.on(color), fontSize: fs, clipPath: finished ? polyCss([[0, 0], [rowW - fs * 0.06, 0], [rowW, rowH * 0.5], [rowW - fs * 0.06, rowH], [fs * 0.05, rowH], [0, rowH * 0.5]]) : undefined }}>
                  {r.map((x, i) => {
                    const left = cx;
                    cx += cells[i];
                    const on = first + i < first + nDone;
                    const press = on ? eOut(prog(t, at + (first + i) * dt, at + (first + i) * dt + 0.07)) : 0;
                    return (
                      <span key={i} className="skb-punch-c" data-hot={flags[i] ? "1" : undefined} style={{ left, width: cells[i], ["--skb-hot" as string]: hot, color: flags[i] ? kit.on(hot) : undefined, opacity: on ? 1 : 0, transform: `scale(${f2(1.22 - 0.22 * press)})` }}>{x}</span>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
        {noteText && (
          <div className="skb-slip" style={{ fontSize: noteFlow.fs, ...noteStyle, opacity: noteOut >= 1 ? 0 : f2(cl((t - noteAt) * 8)), clipPath: `inset(-20px ${f2(noteOut * 100)}% -20px -20px)`, transform: `rotate(${f2(kit.rot(overlap ? -3 : -1, 3))}deg)` }}>
            {noteFlow.blocks[0].map((r, i) => <div key={i}><HandText text={r} t={t} at={noteAt + i * 0.2} step={0.04} rise={6} /></div>)}
          </div>
        )}
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapPunchDef: EffectDef<ScrapPunchParams> = {
  id: "scrap-punch",
  hideControls: ["kTexture", "kEdge"],
  addedAt: "2026-11-01",
  name: "ScrapPunch",
  description: "压字条 · 标签机一个字一个字压出凸字,字条往外吐,压完切断,金句摆在人旁边",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "quote",
  demo: { note: "其实是有方法的" },
  defaults: { ...KIT_DEFAULTS, hand: "", layout: "stack", position: "left", text: "看心情", emph: "", note: "", color: "", at: 0.1, titleSize: 100, itemSize: 100 },
  controls: [
    { key: "text", label: "金句(太长自动换一条字条)", type: "text" },
    { key: "emph", label: "强调的词(换一截颜色,可空)", type: "text" },
    { key: "note", label: "手写一句", type: "text" },
    colorControl("color", "字条颜色(空 = 强调色)"),
    { key: "layout", label: "版式", type: "select", options: [{ label: "下面写一句", value: "stack" }, { label: "旁边写一句", value: "inline" }, { label: "小纸片压上去", value: "overlap" }] },
    { key: "titleSize", label: "字条大小", type: "range", min: 50, max: 180, step: 1, unit: "%" },
    { key: "itemSize", label: "手写大小", type: "range", min: 50, max: 180, step: 1, unit: "%" },
    { key: "at", label: "开始压字的秒", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "position", label: "位置", type: "select", options: [{ label: "左", value: "left" }, { label: "中", value: "center" }, { label: "右", value: "right" }] },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapPunch,
};
