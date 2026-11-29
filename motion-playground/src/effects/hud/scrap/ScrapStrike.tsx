import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { colorControl, eBack, eIn, emW, eOut, f2, fitClock, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, listKeep, PaperFace, type PaperSkin, prog, resolveKit, SKIN_CONTROL, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapStrikeParams extends Record<string, unknown> {
  hand: ScrapHand;
  /** 旧说法,用 | 分开 */
  items: string;
  /** 新说法 */
  text: string;
  note: string;
  /** 更正贴的外观 */
  skin: PaperSkin;
  /** 版式:校样(留着划掉的字) / 撕掉(划完整条掉下去) */
  layout: "proof" | "drop";
  position: "left" | "right";
  color: string;
  /** 开始划|开始写新说法(秒,相对卡开始) */
  times: string;
  titleSize: number;
  itemSize: number;
  at: number;
  __start?: number;
  __end?: number;
}

const LH = 1.42;

/** 划掉重写:一条校样,红笔划掉旧说法,线尾拐一个删除符;再挑个插入符,啪地贴上一块红色更正贴,新说法写在贴上 */
function ScrapStrike({ params, playToken }: EffectProps<ScrapStrikeParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const clock = useScrapClock(params, playToken);
  const drop = params.layout === "drop";
  const right = !v && params.position === "right";
  const ts = (Number(params.titleSize) || 100) / 100;
  const is = (Number(params.itemSize) || 100) / 100;
  const pen = params.color || kit.penOnCard;

  const W = v ? 950 : 700;
  const pad = 30;
  const inner = W - pad * 2 - 44;
  const olds = listKeep(params.items, 3);
  const fresh = (params.text ?? "").trim();
  const note = (params.note ?? "").trim();
  const oldFlow = flowRows(olds, inner, fresh ? (v ? 230 : 260) : v ? 420 : 460, (v ? 72 : 64) * is, 30, LH, 10);
  const patchPad = 34;
  const newFlow = flowRows([fresh], W - 24 - patchPad * 2, v ? 230 : 240, (v ? 112 : 104) * ts, 40, 1.2);
  const noteFlow = flowRows([note], W - 24 - patchPad * 2, 100, 40 * is, 28, 1.25);
  const rowH = oldFlow.fs * LH;
  const newRows = fresh ? newFlow.blocks[0] : [], noteRows = note ? noteFlow.blocks[0] : [];

  // 每一行旧字的位置和划线时刻
  // times 两格:开始划|开始写新说法。第二格单独定时,念到新说法才写;空着就接在划线后面
  const timesRaw = String(params.times ?? "").split("|");
  const strikeOwn = parseFloat(timesRaw[0] ?? "");
  const at = Number.isFinite(strikeOwn) ? strikeOwn : Number(params.at) > 0 ? Number(params.at) : 0.42;
  let y = 0, when = at, longest = 0;
  const groups = oldFlow.blocks.map((rows) => {
    const top = y;
    const lines = rows.map((r, i) => {
      const w = emW(r) * oldFlow.fs;
      longest = Math.max(longest, w);
      const dur = Math.max(0.14, Math.min(0.34, w / 2000));
      const line = { r, w, y: i * rowH, at: when, dur };
      when += dur + 0.05;
      return line;
    });
    y += rows.length * rowH + (drop ? 22 : 10);
    when += 0.08;
    return { top, h: rows.length * rowH, lines };
  });
  const oldH = Math.max(0, y - (drop ? 22 : 10));
  const struckAt = when;
  const fallAt = struckAt + 0.04;
  const newOwn = parseFloat(timesRaw[1] ?? "");
  // 新说法单独定时:插入符和红纸也等到那时才来,不提前摆一张空纸
  const caretAt = Math.max(struckAt + (drop ? 0.3 : 0.06), Number.isFinite(newOwn) ? newOwn - 0.2 : 0);
  const timed = hasTimes(params.times);
  const newAt = caretAt + 0.2;
  const noteAt = newAt + Math.min(0.9, Array.from(fresh).length * 0.05) + 0.1;
  const stripW = Math.min(W, Math.max(360, longest + pad * 2 + 54));
  const stripH = oldH + pad * 2;
  const hasPatch = newRows.length + noteRows.length > 0;
  const textW = Math.max(...newRows.map((r) => emW(r) * newFlow.fs * 1.04), ...noteRows.map((r) => emW(r) * noteFlow.fs * 1.04), 0);
  const patchW = Math.min(W - 24, Math.max(320, textW + patchPad * 2));
  const patchH = hasPatch ? newRows.length * newFlow.fs * 1.2 + (noteRows.length ? noteRows.length * noteFlow.fs * 1.25 + 10 : 0) + 52 : 0;
  const H = stripH + (hasPatch ? patchH - 8 : 0);
  // 横版贴在上角,和压在下角的荧光笔、印章拉开;竖版只能在脸下面
  const X = v ? (stage.w - W) / 2 : right ? stage.w - W - 64 : 64;
  const Y = v ? stage.h - H - 340 : 96;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, noteAt + 0.6);
  const D = clock.D;
  // 退场:红笔一道斜线把整条划了,然后连贴带纸掉出画面
  const crossK = Number.isFinite(D) ? prog(clock.t, D - 0.34, D - 0.2) : 0;
  const leave = Number.isFinite(D) ? eIn(prog(clock.t, D - 0.24, D)) : 0;
  const paperK = eOut(prog(t, 0, 0.26));
  const falls = drop && !!fresh; // 没有新说法就留着,不然画面空了
  const gone = falls ? eOut(prog(t, fallAt + 0.2, fallAt + 0.6)) * (oldH + 16) : 0;
  const rot = kit.rot(right ? 0.9 : -0.9, 1);
  const patchK = eBack(prog(t, caretAt + 0.04, caretAt + 0.26));
  const lastLine = groups.flatMap((g) => g.lines.map((l) => ({ ...l, y: l.y + g.top }))).pop();
  const caretX = lastLine ? Math.min(stripW - pad * 2 - 40, lastLine.w * 0.62) : 40;

  return (
    <ScrapStage kit={kit} lands={[f2(struckAt), f2(newAt)].join(",")} itemLands={fresh ? [struckAt, newAt + 0.25] : [struckAt]} className="skb-sk" style={{ ...kit.sheetVars, ["--skb-pen" as string]: pen }}>
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H}>
        <div style={{ position: "absolute", inset: 0, transformOrigin: "50% 0", transform: `translateY(${f2(leave * (stage.h - Y + 120))}px) rotate(${f2(leave * (right ? 7 : -7))}deg)` }}>
          <div style={{ position: "absolute", top: 0, width: stripW, height: stripH, ...(right ? { right: 0 } : { left: 0 }), opacity: t <= 0 ? 0 : 1, transform: `translateY(${f2((1 - paperK) * (v ? 60 : -60))}px) rotate(${f2(rot)}deg)` }}>
            <div className="skb-sk-wrap" style={{ width: stripW, height: Math.max(0, stripH - gone) }}>
              <PaperFace kit={kit} skin="card" w={stripW} h={Math.max(1, stripH - gone)} seed={41} />
            </div>
            <div style={{ position: "absolute", left: pad, top: pad, width: stripW - pad * 2 }}>
              {groups.map((g, gi) => {
                const f = falls ? eIn(prog(t, fallAt + gi * 0.07, fallAt + 0.42 + gi * 0.07)) : 0;
                return (
                  <div key={gi} style={{ position: "absolute", left: 0, top: g.top, width: inner, height: g.h, opacity: f2(1 - f), transform: `translate(${f2(f * (gi % 2 ? 60 : -40))}px,${f2(f * 340)}px) rotate(${f2(f * (gi % 2 ? 16 : -12))}deg)` }}>
                    {g.lines.map((l, i) => {
                      const k = prog(t, l.at, l.at + l.dur);
                      const last = i === g.lines.length - 1;
                      const my = rowH * 0.54;
                      const tail = last ? `C${f2(l.w + 12)} ${f2(my - 2)} ${f2(l.w + 34)} ${f2(my - 30)} ${f2(l.w + 26)} ${f2(my - 34)}C${f2(l.w + 14)} ${f2(my - 38)} ${f2(l.w + 12)} ${f2(my - 8)} ${f2(l.w + 32)} ${f2(my + 6)}` : "";
                      return (
                        <div key={i} className="skb-sk-old" style={{ top: l.y, height: rowH, lineHeight: `${f2(rowH)}px`, fontSize: oldFlow.fs, opacity: f2(1 - 0.34 * k) }}>
                          {l.r}
                          <svg className="skb-sk-line" width={l.w + 60} height={rowH + 20} style={{ left: -6, top: -10 }} aria-hidden>
                            <g transform="translate(6 10)"><Stroke k={k} d={`M-4 ${f2(my + 3)}C${f2(l.w * 0.3)} ${f2(my - 5)} ${f2(l.w * 0.7)} ${f2(my + 6)} ${f2(l.w + 2)} ${f2(my - 1)}${tail}`} /></g>
                          </svg>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
            {crossK > 0 && (
              <svg className="skb-sk-line" width={stripW} height={stripH} style={{ left: 0, top: 0 }} aria-hidden>
                <Stroke k={crossK} d={`M12 ${f2(stripH - 10)}C${f2(stripW * 0.3)} ${f2(stripH * 0.7)} ${f2(stripW * 0.7)} ${f2(stripH * 0.3)} ${f2(stripW - 12)} 10`} style={{ strokeWidth: 9 }} />
              </svg>
            )}
          </div>
          {hasPatch && (
            <div style={{ position: "absolute", top: stripH - 8 - gone, width: patchW, height: patchH, ...(right ? { right: 24 } : { left: 24 }), opacity: patchK > 0 ? 1 : 0, transformOrigin: "30% 0", transform: `rotate(${f2(kit.rot(right ? -1.8 : 1.8, 4))}deg) scale(${f2(1.3 - 0.3 * patchK)})` }}>
              <div className="skb-sk-patchwrap">
                <PaperFace kit={kit} skin={params.skin} w={patchW} h={patchH} seed={47} bg={pen} ply={kit.ink} />
              </div>
              <div style={{ position: "absolute", left: patchPad, top: 24, color: kit.on(pen) }}>
                {newRows.length > 0 && (
                  <div className="skb-sk-new" style={{ fontSize: newFlow.fs }}>
                    {newRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={newAt + i * 0.28} step={Math.min(0.06, 0.6 / Math.max(1, Array.from(fresh).length))} rise={8} /></div>)}
                  </div>
                )}
                {noteRows.length > 0 && (
                  <div className="skb-sk-note" style={{ fontSize: noteFlow.fs, marginTop: newRows.length ? 10 : 0, opacity: t < noteAt ? 0 : 1 }}>
                    {noteRows.map((r, i) => <div key={i}><HandText text={r} t={t} at={noteAt + i * 0.2} step={0.03} rise={5} /></div>)}
                  </div>
                )}
              </div>
            </div>
          )}
          {!drop && lastLine && hasPatch && (
            <svg className="skb-sk-line" width={120} height={60} style={{ ...(right ? { right: W - stripW + 30 + caretX } : { left: pad + caretX - 20 }), top: stripH - 46 }} aria-hidden>
              <Stroke k={prog(t, caretAt, caretAt + 0.16) * (1 - leave)} d="M8 44C20 36 30 22 38 8C46 22 54 36 68 46" style={{ strokeWidth: 8 }} />
            </svg>
          )}
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapStrikeDef: EffectDef<ScrapStrikeParams> = {
  id: "scrap-strike",
  hideControls: ["kDisplay"],
  addedAt: "2026-11-01",
  name: "ScrapStrike",
  description: "划掉重写 · 一条校样,红笔划掉旧说法,线尾拐一个删除符,啪地贴上红色更正贴写新说法,讲反转",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "flip",
  demo: { text: "做对的事才算数" },
  defaults: { ...KIT_DEFAULTS, hand: "", items: "做得越多越好", text: "", note: "", skin: "curl", layout: "proof", position: "left", color: "", titleSize: 100, itemSize: 100, at: 0, ...TIMES_DEFAULTS },
  controls: [
    { key: "items", label: "旧说法(被划掉)", type: "text", list: { max: 3 } },
    { key: "text", label: "新说法(可空)", type: "text" },
    { key: "note", label: "手写一句(可空)", type: "text" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "校样", value: "proof" }, { label: "划完掉下去", value: "drop" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    colorControl("color", "红笔颜色(空 = 强调色)"),
    { ...SKIN_CONTROL, label: "更正贴外观" },
    { key: "titleSize", label: "新说法大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "旧说法大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "at", label: "开始划的秒(0 = 自动)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { ...TIMES_CONTROL, label: "逐条秒数(开始划 | 开始写新说法,相对卡开始;填了第一格就不看上面的开始划)" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapStrike,
};
