import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { AVATAR_CONTROLS, AVATAR_DEFAULTS, avatarGeom, ZyAvatar, type ZyAvatarParams } from "./avatar";
import {
  dropTimes, eIn, eInOut, eOut, f2, layoutText, lerp, LOOK_CONTROLS_FIXED, LOOK_DEFAULTS, MatShape, useLook, moveControls, moveDefaults, prog,
  ring, Tile, tileDrop, useZyClock, ZyStage, type ZyLookParams,
  sizeOf,
} from "./kit";

export interface ZyChapterBlinkParams extends ZyLookParams, ZyAvatarParams {
  title: string;
  /** 章节名上面的小字 */
  label: string;
  /** 上下合拢、字在线上 / 闭眼线压到底、字在正中 / 左右合拢的竖眼 */
  layout: "mid" | "low" | "side";
  titleSize: number;
  lidColor: "ink" | "panel" | "tile";
  /** 闭眼时那条线有多弯 */
  curve: number;
  lashes: number;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

// 眼皮闭上才接管口播,睁眼前收走:这段时间背后全被眼皮挡住
const AVATAR_WIN = { at: 0.62, leave: 0.5 };

/**
 * 眨眼转场:整个画面就是一只眼。先半眨一下蓄力,再闭上当黑场,
 * 章节名砸在眼皮上,睫毛长出来;最后睁开,带着字一起收走。
 */
function ZyChapterBlink({ params, playToken }: EffectProps<ZyChapterBlinkParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, rt, D } = useZyClock(params, playToken);
  const ratio = useStageRatio();
  const { w: W, h: H } = stage;

  // 眼皮进度:0 全开,1 全闭。半眨 → 闭上 → 睁开
  const flutter = Math.sin(prog(t, 0, 0.28) * Math.PI) * 0.34;
  const close = eOut(prog(t, 0.34, 0.62));
  const open = Number.isFinite(D) ? eInOut(prog(t, D - 0.5, D - 0.04)) : 0;
  const shut = t - 0.62;
  const k = Math.max(flutter, close) * (1 - open);

  // 竖眼就是把横眼的长短两个方向对调:a 沿着闭眼线,b 垂直于它
  const layout = params.layout ?? "mid";
  const side = layout === "side";
  const along = side ? H : W;
  const across = side ? W : H;
  const P = (a: number, b: number) => (side ? `${f2(b)} ${f2(a)}` : `${f2(a)} ${f2(b)}`);
  const seat = across * (layout === "low" ? 0.8 : 0.5);
  const curve = (Number(params.curve) || 0.14) * across * (1 + look.jit(0) * 0.25);
  const edgeY = seat - curve * 0.35;
  const midY = seat + curve * 0.65;
  const bounce = ring(shut, 26, 12) * 10;
  // 上眼皮下沿 / 下眼皮上沿:都用二次曲线,控制点算到让中点落在 mid
  const topEdge = lerp(-80, edgeY, k), topMid = lerp(-260, midY, k) + (close >= 1 ? bounce : 0);
  const botEdge = lerp(across + 80, edgeY, k), botMid = lerp(across + 260, midY, k);
  const ctrl = (edge: number, mid: number) => 2 * mid - edge;
  const lid = params.lidColor === "panel" ? look.panel : params.lidColor === "tile" ? look.tile(0)[0] : "#111014";

  const title = (params.title ?? "").trim();
  const vertical = H > W;
  const { lines, fs } = layoutText(title, sizeOf(140, params.titleSize) * (vertical ? 0.9 : 1), W - (vertical ? 100 : 300));
  const count = lines.reduce((n, l) => n + l.filter((x) => x.trim()).length, 0);
  const { ats, impacts } = dropTimes(count, 0.66);
  const chapIn = prog(t, 0.6, 0.84);
  const liftOff = (1 - k) * -H * 0.6;

  const lashN = Math.max(0, Math.round(Number(params.lashes) || 0));
  const lashK = eOut(prog(t, 0.64, 0.96)) * (1 - eIn(open));
  const seamAt = (u: number) => {
    // 闭眼那条线上第 u 处的点
    const c = ctrl(edgeY, midY);
    return { a: u * along, b: (1 - u) * (1 - u) * edgeY + 2 * (1 - u) * u * c + u * u * edgeY };
  };

  let idx = -1;
  return (
    <ZyStage look={look} fixed lands={[...impacts, 0.62].map(f2).join(",")}>
      <svg className="zy-arrow" viewBox={`0 0 ${W} ${H}`} aria-hidden>
        <MatShape look={look} fill={lid} glossK={0.3} d={`M${P(0, 0)}L${P(along, 0)}L${P(along, topEdge)}Q${P(along / 2, ctrl(topEdge, topMid))} ${P(0, topEdge)}Z`} />
        <MatShape look={look} fill={lid} glossK={0.3} d={`M${P(0, across)}L${P(along, across)}L${P(along, botEdge)}Q${P(along / 2, ctrl(botEdge, botMid))} ${P(0, botEdge)}Z`} />
        {k >= 0.98 && (
          <>
            <path className="zy-noodle" d={`M${P(-20, edgeY)}Q${P(along / 2, ctrl(edgeY, midY))} ${P(along + 20, edgeY)}`} />
            {Array.from({ length: lashN }, (_, i) => {
              const u = (i + 1) / (lashN + 1);
              const p = seamAt(u);
              const lean = (u - 0.5) * 70 * (1 + look.jit(i, 1) * 0.4);
              const L = (90 + (1 - Math.abs(u - 0.5) * 2) * 34) * lashK * (1 + look.jit(i, 2) * 0.22);
              return lashK > 0 ? (
                <path key={i} className="zy-noodle"
                  d={`M${P(p.a, p.b)}Q${P(p.a + lean * 0.2, p.b + L * 0.6)} ${P(p.a + lean * lashK, p.b + L)}`} />
              ) : null;
            })}
          </>
        )}
      </svg>
      {Number.isFinite(D) && <ZyAvatar params={params} look={look} t={rt} total={D} win={AVATAR_WIN} ratio={ratio} />}
      <div
        className="zy-text"
        data-drag-x="textDX"
        data-drag-y="textDY"
        style={{
          left: 60, right: 60, fontSize: fs, alignItems: "center",
          ...(layout === "mid" ? { bottom: H - edgeY + (vertical ? 60 : 10) } : { top: "50%", translate: "0 -50%" }),
          transform: `translate(${Number(params.textDX) || 0}px,${f2((Number(params.textDY) || 0) + liftOff)}px)`,
        }}
      >
        {params.label && (
          <div className="zy-big" style={{ fontSize: "0.4em", color: look.line, letterSpacing: "0.12em", opacity: chapIn > 0 ? 1 : 0, transform: `translateY(${f2((1 - eOut(chapIn)) * 18)}px)`, marginBottom: "0.3em" }}>
            {params.label}
          </div>
        )}
        {lines.map((line, li) => (
          <div className="zy-line" key={li}>
            {line.map((w, j) => {
              if (!w.trim()) return <span key={j} className="zy-sp" />;
              idx += 1;
              const i = idx;
              return <Tile key={j} word={w} index={i} look={look} style={tileDrop({ t, i, at: ats[i], impacts, fs, tilt: look.tilt, seed: look.seed })} />;
            })}
          </div>
        ))}
      </div>
    </ZyStage>
  );
}

export const zyChapterBlinkDef: EffectDef<ZyChapterBlinkParams> = {
  id: "zy-chapter-blink",
  addedAt: "2026-11-01",
  name: "ZyChapterBlink",
  description: "眨眼转场 · 画面就是一只眼,半眨蓄力后闭上当黑场,章节名砸在眼皮上,再睁开进下一段",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",
  pipAt: (params, ratio, elapsed, total) => avatarGeom(params, {}, ratio, elapsed, total, AVATAR_WIN),

  fn: "chapter",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    title: "说回正事",
    label: "",
    layout: "mid",
    titleSize: 100,
    lidColor: "ink",
    curve: 0.14,
    lashes: 9,
    ...moveDefaults("text"),
    ...AVATAR_DEFAULTS,
  } as ZyChapterBlinkParams,
  controls: [
    { key: "title", label: "章节名(| 换行)", type: "text" },
    { key: "label", label: "小字(第几段,空 = 不要)", type: "text" },
    ...LOOK_CONTROLS_FIXED,
    ...AVATAR_CONTROLS,
    {
      key: "layout", label: "怎么闭眼", type: "select",
      options: [{ label: "上下合拢,字在线上", value: "mid" }, { label: "闭眼线压到底,字在正中", value: "low" }, { label: "左右合拢的竖眼", value: "side" }],
    },
    {
      key: "lidColor", label: "眼皮颜色", type: "select",
      options: [{ label: "墨黑", value: "ink" }, { label: "配色主色", value: "panel" }, { label: "配色亮色", value: "tile" }],
    },
    { key: "titleSize", label: "字号", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "curve", label: "闭眼线弯度", type: "range", min: 0, max: 0.3, step: 0.01 },
    { key: "lashes", label: "睫毛几根(0 = 不要)", type: "range", min: 0, max: 21, step: 1 },
    ...moveControls("text", "章节名"),
  ],
  Component: ZyChapterBlink,
};
