import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import {
  eBack, eIn, eInOut, emphMask, eOut, f2, frameControls, frameDefaults, frameGeom, Grip, layoutIn, lerp, safeZone, wrapStyle, LOOK_CONTROLS, LOOK_DEFAULTS,
  useLook, mediaControl, moveControls, moveDefaults, prog, ring, Tile, tileRest, unitsOf, useZyClock, ZyStage, type ZyLookParams,
  sizeOf,
} from "./kit";

export interface ZyQuotePressParams extends ZyLookParams {
  /** 金句,| 手动换行 */
  text: string;
  /** 要强调的词,必须是句子里的字 */
  emph: string;
  /** 下面的小字 */
  note: string;
  /** 一起印出来的配图 */
  img: string;
  titleSize: number;
  place: "top" | "center" | "bottom";
  /** 压块从哪边压过来 */
  pressFrom: "top" | "bottom" | "left" | "right";
  /** 印出来的样子:一整块 / 一字一块 */
  printStyle: "plate" | "tiles";
  /** 压杆 */
  rods: "double" | "single" | "none";
  /** 压块比字大多少 */
  blockPad: number;
  /** 压块底面露出镜像反字 */
  showMirror: boolean;
  /** 溅出的墨点数 */
  splats: number;
  textDX: number; textDY: number;
  imgDX: number; imgDY: number; imgDW: number;
  __start?: number;
  __end?: number;
}

const IMAGE_W = 340;
const DIRS = { top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

/** 压字机:带镜像反字的大压块悬在上方,回抽一下猛砸下来,抬起时金句已经正着印在原地,旁边溅了一圈墨点 */
function ZyQuotePress({ params, playToken }: EffectProps<ZyQuotePressParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = eIn(leaveOf(0.24));
  const quote = (params.text ?? "").trim();
  if (!quote) return null;

  const vertical = stage.h > stage.w;
  const place = params.place ?? "bottom";
  const note = (params.note ?? "").trim();
  const zone = safeZone(stage);
  // 默认放下方:字和压块都留在胸口以下,不盖脸,放不下就缩字、加行
  const noteRoom = note ? (vertical ? 120 : 90) : 0;
  const room = place === "bottom" ? zone.band.bottom.y1 - zone.band.bottom.y0 - noteRoom - (vertical ? 60 : 50) : stage.h * 0.62;
  const { lines, fs } = layoutIn(quote, sizeOf(104, params.titleSize) * (vertical ? 1.1 : 1), stage.w - (vertical ? 180 : 420), room, 1.3);
  const widest = Math.max(...lines.map((l) => l.reduce((n, w) => n + (w.trim() ? unitsOf(w) : 0.3), 0)));
  const tiles = params.printStyle === "tiles";
  const W = widest * fs * (tiles ? 1.22 : 1.02) + fs * 1.2;
  const H = lines.length * fs * (tiles ? 1.22 : 1.28) + fs * 0.9;
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const emph = (params.emph ?? "").trim();
  const noteH = note ? fs * 0.8 : 0;
  const cx = stage.w / 2 + dx;
  const cy = (place === "top" ? (vertical ? 280 : 96) + H / 2 : place === "bottom" ? stage.h - (vertical ? 280 : 56) - noteH - H / 2 : stage.h / 2) + dy;

  const pad = Number(params.blockPad) || 0;
  const BW = W + 60 + pad * 2;
  const BH = H + 60 + pad * 2;
  const from = DIRS[params.pressFrom] ?? DIRS.top;
  const across = from.x !== 0;
  const size = across ? BW : BH;
  // 压块退到画面外要走多远:只留一条几像素的边,整块由下面的裁剪层切掉
  const away = (from.x > 0 ? stage.w - cx : from.x < 0 ? cx : from.y > 0 ? stage.h - cy : cy) + (across ? BW : BH) / 2 - 6;
  const hover = Math.min(away, size * 0.96);

  const pressAt = 0.58;
  const liftAt = pressAt + 0.2;
  let off: number;
  if (t < 0.28) off = lerp(away, hover, eOut(prog(t, 0, 0.28)));
  else if (t < 0.44) off = hover + eOut(prog(t, 0.28, 0.44)) * 34;
  else if (t < pressAt) off = (hover + 34) * (1 - eIn(prog(t, 0.44, pressAt)));
  else if (t < liftAt) off = 0;
  else off = eInOut(prog(t, liftAt, liftAt + 0.5)) * away;
  const tau = t - pressAt;
  const hit = tau >= 0;
  const press = ring(tau, 26, 9) * 0.1;
  const shake = hit ? Math.exp(-tau * 11) * Math.sin(tau * 60) * 11 : 0;
  const showBlock = t < liftAt + 0.5;
  const trem = t > 0.28 && t < 0.44 ? Math.sin(t * 90) * (2 + look.jit(0)) : 0;

  const printed = hit ? 1 : 0;
  const [plateBg, plateFg] = look.tile(0);
  const printSquash = hit ? ring(tau - 0.12, 20, 8) * 0.07 : 0;

  const n = Math.max(0, Math.round(Number(params.splats) || 0));
  // 墨点沿印版四周固定地撒开,用黄金角分布,每次一样
  const splatDots = Array.from({ length: n }, (_, i) => {
    const a = i * 2.399963 + look.jit(i, 1) * 0.4;
    const px = Math.cos(a), py = Math.sin(a);
    const k = 1 / Math.max(Math.abs(px) / (W / 2 + 26), Math.abs(py) / (H / 2 + 26));
    const reach = 1.03 + ((i * 7) % 5) * 0.05 + look.jit(i, 2) * 0.05;
    const r = (12 + ((i * 11) % 6) * 5) * (1 + look.jit(i, 3) * 0.3);
    // 贴画面边的墨点往里收,不出画
    const x = Math.max(r + 8 - cx, Math.min(stage.w - r - 8 - cx, px * k * reach));
    const y = Math.max(r + 8 - cy, Math.min(stage.h - r - 8 - cy, py * k * reach));
    return { x, y, r, c: look.tile(i + 1)[0] };
  });
  const splatK = hit ? eBack(prog(t, pressAt + 0.02, pressAt + 0.24)) : 0;

  const ig = frameGeom(params, "img", IMAGE_W);
  const imgLeft = vertical ? stage.w / 2 - IMAGE_W / 2 : cx + W / 2 + 40;

  const rodW = Math.min(size, across ? BH : BW) * 0.09 + 22;
  // 压杆正好从压块伸到画面边,不多伸
  const blockX = cx + from.x * off;
  const blockY = cy + from.y * off;
  const rodLen = Math.max(0, from.x > 0 ? stage.w - blockX - BW / 2 : from.x < 0 ? blockX - BW / 2 : from.y > 0 ? stage.h - blockY - BH / 2 : blockY - BH / 2) + 2;
  const rodStyle = (off2: number) => (across
    ? { width: rodLen, height: rodW, top: `calc(${off2}% - ${rodW / 2}px)`, ...(from.x > 0 ? { left: "100%" } : { right: "100%" }) }
    : { width: rodW, height: rodLen, left: `calc(${off2}% - ${rodW / 2}px)`, ...(from.y > 0 ? { top: "100%" } : { bottom: "100%" }) });
  const rodList = params.rods === "none" ? [] : params.rods === "single" ? [50] : [24, 76];

  const contact = from.y < 0 ? "50% 100%" : from.y > 0 ? "50% 0%" : from.x < 0 ? "100% 50%" : "0% 50%";
  const blockScale = across ? `scale(${f2(1 - press)},${f2(1 + press * 0.6)})` : `scale(${f2(1 + press * 0.6)},${f2(1 - press)})`;

  const textLines = lines.map((l) => l.join(""));
  const mask = emphMask(lines.flat().filter((w) => w.trim()), emph);
  // 整块印版上,强调的词反个色:字色和底色对调,任何配色都分得开
  const marked = (l: string) => {
    const at = emph ? l.indexOf(emph) : -1;
    if (at < 0) return l;
    return (
      <>
        {l.slice(0, at)}
        <span style={{ background: plateFg, color: plateBg, borderRadius: "0.14em", padding: "0 0.06em" }}>{emph}</span>
        {l.slice(at + emph.length)}
      </>
    );
  };
  const noteIn = prog(t, pressAt + 0.16, pressAt + 0.4);
  let idx = -1;
  return (
    <ZyStage look={look} lands={f2(pressAt)}>
      {printed > 0 && leave < 0.985 && (
        <div
          className="zy-qp-print"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: cx, top: cy, width: W, height: H, fontSize: fs,
            transform: `translate(-50%,-50%) translate(${f2(shake * 0.5)}px,${f2(shake)}px) rotate(${f2(-1.2 * look.tilt + look.jit(4) * 1.5)}deg) scale(${f2((1 + printSquash) * (1 - leave * 0.1))},${f2((1 - printSquash) * (1 - leave))})`,
          }}
        >
          {splatDots.map((d, i) => (
            <i key={i} className="zy-qp-dot" style={{ left: W / 2 + d.x, top: H / 2 + d.y, width: d.r * 2, height: d.r * 2, background: d.c, transform: `translate(-50%,-50%) scale(${f2(splatK)})` }} />
          ))}
          {tiles
            ? lines.map((line, li) => (
                <div className="zy-line" key={li}>
                  {line.map((w, j) => {
                    if (!w.trim()) return <span key={j} className="zy-sp" />;
                    idx += 1;
                    const r = tileRest(idx, fs, look.tilt, look.seed);
                    return <Tile key={j} word={w} index={idx} look={look} style={{ zIndex: mask[idx] ? 3 : undefined, transform: `translateY(${f2(r.lift)}px) rotate(${f2(r.rot)}deg) scale(${mask[idx] ? 1.18 : 1})` }} />;
                  })}
                </div>
              ))
            : (
                <div className="zy-qp-plate" style={{ background: plateBg, color: plateFg }}>
                  {textLines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{marked(l)}</div>)}
                </div>
              )}
          {note && (
            <div
              className="zy-crew"
              style={{ position: "absolute", top: "100%", left: "50%", translate: "-50% 0", marginTop: fs * 0.24, fontSize: Math.max(30, fs * 0.42), padding: "0.2em 0.62em", ...wrapStyle(stage.w - 160), opacity: noteIn > 0 ? 1 : 0, transform: `rotate(${f2(1.5 + look.jit(5) * 3)}deg) scale(${f2(eBack(noteIn))})` }}
            >
              {note}
            </div>
          )}
        </div>
      )}

      {params.img && printed > 0 && leave < 0.985 && (
        <div
          className="zy-sticker"
          {...ig.drag}
          style={{
            left: imgLeft + ig.dx, top: (vertical ? cy + H / 2 + 500 : cy - 110) + ig.dy, width: IMAGE_W,
            transform: `rotate(${f2(3 * look.tilt)}deg) scale(${f2(ig.k * eBack(prog(t, pressAt + 0.1, pressAt + 0.36)) * (1 - leave))})`,
          }}
        >
          <div className="zy-sticker-in"><MediaImg src={params.img} tStart={params.__start} /></div>
          <Grip p="img" />
        </div>
      )}

      {showBlock && (
        <div className="zy-qp-clip">
        <div
          className="zy-qp-block"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: blockX + (across ? 0 : trem), top: blockY + (across ? trem : 0), width: BW, height: BH,
            fontSize: fs, background: look.panel, color: look.panelInk, transformOrigin: contact,
            transform: `translate(-50%,-50%) ${blockScale}`,
          }}
        >
          {rodList.map((p) => <i key={p} className="zy-qp-rod" style={{ ...rodStyle(p), background: look.tile(4)[0] }} />)}
          {params.showMirror && (
            <div className="zy-qp-mirror">
              {textLines.map((l, i) => <div key={i} style={{ whiteSpace: "nowrap" }}>{l}</div>)}
            </div>
          )}
        </div>
        </div>
      )}
    </ZyStage>
  );
}

export const zyQuotePressDef: EffectDef<ZyQuotePressParams> = {
  id: "zy-quote-press",
  addedAt: "2026-11-01",
  name: "ZyQuotePress",
  description: "压字机 · 带镜像反字的大压块回抽一下猛砸下来,抬起时金句已经正着印在原地,旁边溅一圈墨点",
  tags: ["对撞并置"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "quote",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    text: "少做一点|但把它做透",
    emph: "",
    note: "",
    img: "",
    titleSize: 100,
    place: "bottom",
    pressFrom: "top",
    printStyle: "plate",
    rods: "double",
    blockPad: 20,
    showMirror: true,
    splats: 9,
    ...moveDefaults("text"),
    ...frameDefaults("img"),
  } as ZyQuotePressParams,
  controls: [
    { key: "text", label: "金句(| 换行)", type: "text" },
    { key: "emph", label: "强调的词(要是句子里的字,空 = 不强调)", type: "text" },
    { key: "note", label: "下面的小字(空 = 不要)", type: "text" },
    mediaControl("img", "一起印出来的配图(空 = 不放)"),
    ...LOOK_CONTROLS,
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    {
      key: "place", label: "放在哪", type: "select",
      options: [{ label: "上方", value: "top" }, { label: "居中", value: "center" }, { label: "下方", value: "bottom" }],
    },
    {
      key: "pressFrom", label: "压块从哪边压过来", type: "select",
      options: [{ label: "上面", value: "top" }, { label: "下面", value: "bottom" }, { label: "左边", value: "left" }, { label: "右边", value: "right" }],
    },
    {
      key: "printStyle", label: "印出来的样子", type: "select",
      options: [{ label: "一整块", value: "plate" }, { label: "一字一块", value: "tiles" }],
    },
    {
      key: "rods", label: "压杆", type: "select",
      options: [{ label: "两根", value: "double" }, { label: "一根", value: "single" }, { label: "不要", value: "none" }],
    },
    { key: "blockPad", label: "压块比字大多少", type: "range", min: 0, max: 200, step: 2, unit: "px" },
    { key: "showMirror", label: "压块上的镜像反字", type: "toggle" },
    { key: "splats", label: "墨点数量", type: "range", min: 0, max: 20, step: 1, unit: "" },
    ...moveControls("text", "金句"),
    ...frameControls("img", "配图"),
  ],
  Component: ZyQuotePress,
};
