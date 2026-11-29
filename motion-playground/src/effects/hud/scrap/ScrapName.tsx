import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { blockMove, isNoMove, type CapWay } from "../../stageAvoid";
import { clipEm, faceHits, colorControl, eInOut, emW, eOut, f2, frameControls, HAND_CONTROL, KIT_CONTROLS, KIT_DEFAULTS, mediaControl, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapNameParams extends Record<string, unknown> {
  hand: ScrapHand;
  name: string;
  role: string;
  org: string;
  img: string;
  /** 画一笔箭头指向出镜的人:只有这个名字就是画面里的人时才开 */
  arrow: boolean;
  /** 版式:横贴下方 / 竖贴一侧 */
  layout: "lower" | "side";
  color: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

/** 人名胶带:一截遮蔽胶带扯出来贴上,手指顺着压平,马克笔现场写名字;身份、机构各再撕一小截贴下面;名字就是出镜的人时可开箭头指向本人 */
function ScrapName({ params, playToken }: EffectProps<ScrapNameParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const side = params.layout === "side";
  const ts = (Number(params.titleSize) || 100) / 100;
  const is = (Number(params.itemSize) || 100) / 100;
  const color = params.color || kit.cover;
  const ink = kit.on(color);
  const accent = kit.accent;

  const maxL = side ? (v ? 1020 : 900) : v ? 1040 : 1120;
  const hasImg = !!params.img;
  const lead = 70, tail = 56;
  // 手写字比一个字宽胖一点,算长度时留出来,末字才不会被切
  const FAT = 1.12;
  const name = String(params.name ?? "").trim();
  const nameEm = Math.max(1, emW(name));
  const fs = Math.max(44, Math.min((side ? 112 : v ? 128 : 124) * ts, (maxL - lead - tail) / (nameEm * FAT)));
  const shownName = clipEm(name, (maxL - lead - tail) / (fs * FAT));
  const thick = Math.round(fs * 1.5);
  const L = Math.max(360, emW(shownName) * fs * FAT + lead + tail);

  // 身份和机构各一小截,长了各自缩字、各自截断,谁也不挤掉谁
  const subs = [params.role, params.org].map((x) => String(x ?? "").trim()).filter(Boolean).map((text0, i) => {
    const pad = 92;
    const f = Math.max(30, Math.min((side ? 44 : 50) * is * (i ? 0.86 : 1), (maxL - pad - 40) / (Math.max(1, emW(text0)) * FAT)));
    const text = clipEm(text0, (maxL - pad - 40) / (f * FAT));
    return { text, fs: f, thick: Math.round(f * 1.6), len: emW(text) * f * FAT + pad };
  });
  const subTotal = subs.reduce((a, x) => a + x.thick - 2, 0);

  const photoW = v ? 210 : 190, photoH = Math.round(photoW * 1.2);
  const photoRoom = hasImg ? (side ? photoH - 26 : photoH - 34) : 0;
  const blockW = side ? thick + (subs.length ? subTotal + 14 : 0) : Math.max(L, ...subs.map((x) => x.len + 60));
  const blockH = side ? L + photoRoom : thick + subTotal + photoRoom + (subs.length ? 6 : 0);
  // 横版:胶带贴在胸口以下;竖版:脸的下方。竖贴时靠画面边
  const X = side ? (v ? 40 : 64) : -24;
  const Y = side ? -24 : stage.h - blockH - (v ? 340 : 44);
  const topOff = side ? 0 : photoRoom;

  const pull = eOut(prog(t, 0.04, 0.36));
  const press = prog(t, 0.34, 0.68);
  const wStart = 0.48;
  const wDur = Math.min(0.9, 0.16 * Array.from(shownName).length + 0.16);
  const wrote = eInOut(prog(t, wStart, wStart + wDur));
  const ulK = prog(t, wStart + wDur, wStart + wDur + 0.2);
  const subAt = wStart + wDur + 0.1;
  const subKs = subs.map((_, i) => eOut(prog(t, subAt + i * 0.14, subAt + i * 0.14 + 0.26)));
  const arrowAt = subAt + subs.length * 0.14 + 0.1;
  const photoK = eOut(prog(t, 0, 0.24));
  const peel = Number.isFinite(D) ? eInOut(prog(t, D - 0.36, D - 0.04)) : 0;
  const peelSub = Number.isFinite(D) ? eInOut(prog(t, D - 0.46, D - 0.2)) : 0;
  const rot = kit.rot(side ? 0.7 : -1, 1, 1.4);

  // 撕断的一头:只有远端是毛的
  const edgeMain: [number, number][] = side
    ? [[0, 0], [thick, 0], ...kit.torn(thick, L, 0, L, 5, 5, 9)]
    : [[0, 0], ...kit.torn(L, 0, L, thick, 5, 5, 9), [0, thick]];
  const reveal = (k: number) => (side ? `inset(-10px -10px ${f2((1 - k) * 100)}% -10px)` : `inset(-10px ${f2((1 - k) * 100)}% -10px -10px)`);
  // 箭头从胶带尾巴甩向本人。太长的胶带(快到脸的正下方)就不画
  const ax = side ? thick + subTotal + 26 : L + 10;
  const ay = side ? Math.min(L * 0.3, 300) : topOff + thick * 0.3;
  const arrow = side
    ? `M${f2(ax)} ${f2(ay)}C${f2(ax + 50)} ${f2(ay - 8)} ${f2(ax + 96)} ${f2(ay - 26)} ${f2(ax + 136)} ${f2(ay - 64)}`
    : `M${f2(ax)} ${f2(ay)}C${f2(ax + 62)} ${f2(ay - 8)} ${f2(ax + 106)} ${f2(ay - 44)} ${f2(ax + 118)} ${f2(ay - 110)}`;
  const head = side ? `M${f2(ax + 104)} ${f2(ay - 66)}L${f2(ax + 136)} ${f2(ay - 64)}L${f2(ax + 132)} ${f2(ay - 32)}` : `M${f2(ax + 92)} ${f2(ay - 90)}L${f2(ax + 118)} ${f2(ay - 110)}L${f2(ax + 136)} ${f2(ay - 82)}`;
  // 竖版胶带在下巴和字幕之间,先缩后抬
  const ways: CapWay[] = v ? ["shrink", "lift", "below"] : ["lift", "shrink", "side"];
  const moved = !isNoMove(blockMove(params, stage, { x: X, y: Y, w: blockW, h: blockH }, undefined, ways));
  // 箭头指向本人但不戳到脸上:整块让过位,或箭头尖会进脸,就不画
  const tip = side ? { x: X + ax + 96, y: Y + ay - 70, w: 44, h: 44 } : { x: X + ax + 90, y: Y + ay - 116, w: 50, h: 50 };
  const showArrow = params.arrow === true && (side || L < (v ? 800 : 980)) && !moved && !faceHits(params, stage, tip);
  const arrowK = prog(t, arrowAt, arrowAt + 0.22) * (1 - peelSub);
  const arrowHead = prog(arrowK, 0.8, 1);

  let subPos = 0;
  return (
    <ScrapStage kit={kit} lands={f2(wStart + wDur)} className="skb-nm">
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={blockW} h={blockH} ways={ways}>
        <div style={{ position: "absolute", inset: 0, transform: `rotate(${f2(rot)}deg)`, transformOrigin: side ? "50% 0" : "0 50%" }}>
          {hasImg && (
            <div className="skb-nm-photo" style={{ left: side ? 8 : 70, top: side ? L - 26 : 0, width: photoW, height: photoH, opacity: f2(photoK * (1 - peel)), transform: `translateY(${f2((1 - photoK) * 50)}px) rotate(${f2(kit.rot(-4, 3, 3))}deg)` }}>
              <MediaImg src={params.img} tStart={params.__start} />
            </div>
          )}
          {subs.map((x, i) => {
            const pos = subPos;
            subPos += x.thick - 2;
            const bg = i ? "var(--skb-card)" : accent;
            const edge: [number, number][] = side
              ? [[0, 0], [x.thick, 0], ...kit.torn(x.thick, x.len, 0, x.len, 9 + i, 4, 8)]
              : [[0, 0], ...kit.torn(x.len, 0, x.len, x.thick, 9 + i, 4, 8), [0, x.thick]];
            return (
              <div key={i} style={{ position: "absolute", ...(side ? { left: thick + 12 + pos, top: 40 + i * 30, width: x.thick, height: x.len } : { left: 34 + i * 30, top: topOff + thick - 4 + pos, width: x.len, height: x.thick }), clipPath: reveal(subKs[i] * (1 - peelSub)), transform: `rotate(${f2(kit.rot((side ? -0.5 : 0.9) * (i ? -1 : 1), 4 + i, 1))}deg)` }}>
                <div className="skb-nm-sub" data-side={side ? "1" : undefined} style={{ backgroundColor: bg, color: i ? "var(--skb-card-ink)" : kit.on(accent), fontSize: x.fs, clipPath: polyCss(edge) }}>{x.text}</div>
              </div>
            );
          })}
          <div style={{ position: "absolute", left: 0, top: topOff, width: side ? thick : L, height: side ? L : thick, clipPath: reveal(pull * (1 - peel)) }}>
            <div className="skb-nm-tape" style={{ background: color, clipPath: polyCss(edgeMain) }}>
              <i className="skb-nm-crepe" data-side={side ? "1" : undefined} />
              {/* 手指压过去时的一道亮:压过的地方才服帖 */}
              {press > 0 && press < 1 && <i className="skb-nm-press" data-side={side ? "1" : undefined} style={side ? { top: `${f2(press * 110 - 10)}%` } : { left: `${f2(press * 110 - 10)}%` }} />}
              <i className="skb-nm-wrinkle" style={{ opacity: f2(1 - press) }} />
            </div>
            <div className="skb-nm-name" data-side={side ? "1" : undefined} style={{ fontSize: fs, color: ink, ...(side ? { top: lead, left: 0, width: thick, height: L - lead - tail + 8 } : { left: lead, top: 0, height: thick }), clipPath: side ? `inset(-8px -8px ${f2((1 - wrote) * 100)}% -8px)` : `inset(-8px ${f2((1 - wrote) * 100)}% -8px -8px)` }}>
              {shownName}
            </div>
            {!side && (
              <svg className="skb-nm-ul" width={L} height={thick} aria-hidden>
                <Stroke k={ulK} d={`M${lead} ${f2(thick * 0.86)}C${f2(lead + (L - lead - tail) * 0.4)} ${f2(thick * 0.8)} ${f2(lead + (L - lead - tail) * 0.7)} ${f2(thick * 0.9)} ${f2(L - tail)} ${f2(thick * 0.82)}`} style={{ stroke: kit.readable(color, accent, ink) }} />
              </svg>
            )}
          </div>
          {showArrow && (
            <svg className="skb-nm-arrow" width={10} height={10} aria-hidden>
              <Stroke k={arrowK} d={arrow} style={{ stroke: "var(--skb-card)", strokeWidth: 15 }} />
              <Stroke k={arrowHead} d={head} style={{ stroke: "var(--skb-card)", strokeWidth: 15 }} />
              <Stroke k={arrowK} d={arrow} style={{ stroke: accent, strokeWidth: 7 }} />
              <Stroke k={arrowHead} d={head} style={{ stroke: accent, strokeWidth: 7 }} />
            </svg>
          )}
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapNameDef: EffectDef<ScrapNameParams> = {
  id: "scrap-name",
  hideControls: ["kDisplay", "kTexture"],
  addedAt: "2026-11-01",
  name: "ScrapName",
  description: "人名胶带 · 一截遮蔽胶带扯出来贴上,压平,马克笔现写名字,身份和机构各撕一小截贴下面;默认不画箭头,名字就是出镜本人才开",
  tags: ["生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "person",
  demo: { role: "一句话身份" },
  defaults: { ...KIT_DEFAULTS, hand: "", name: "你的名字", role: "", org: "", img: "", arrow: false, layout: "lower", color: "", titleSize: 100, itemSize: 100 },
  controls: [
    { key: "name", label: "人名", type: "text" },
    { key: "role", label: "身份(可空)", type: "text" },
    { key: "org", label: "机构(可空)", type: "text" },
    mediaControl("img", "小照片(可空)"),
    { key: "arrow", label: "箭头指向出镜的人(说的不是出镜者就别开)", type: "toggle" },
    { key: "layout", label: "版式", type: "select", options: [{ label: "横贴下方", value: "lower" }, { label: "竖贴一侧", value: "side" }] },
    colorControl("color", "胶带颜色(空 = 跟随)"),
    { key: "titleSize", label: "人名大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "身份大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapName,
};
