import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, prog,
  ring, textUnits, tokens, useLook, useZyClock, ZyClip, type ZyLookParams, ZyStage,
  sizeOf,
} from "./kit";

export interface ZyWordFlankParams extends ZyLookParams {
  /** 每行一个词,| 隔开。两个词一左一右,多的再加一层 */
  items: string;
  note: string;
  /** 整扇门 / 大色板 / 滚进来的巨形 */
  layout: "doors" | "slabs" | "shapes";
  titleSize: number;
  /** 脸线:两块刹住时离画面中线多远 */
  faceGap: number;
  /** 撞击时的崩线 */
  rays: boolean;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const SLIDE = 0.24;
const STAGGER = 0.14;
const ROW_STEP = 0.2;

/** 把内容排成左右对:一个词就从中间掰开,单数时右边那块只放眼睛 */
function pairsOf(items: string) {
  const ws = (items ?? "").split(/[|\n]/).map((s) => s.split(/[,,]/)[0].trim()).filter(Boolean);
  if (ws.length > 6) ws.splice(5, ws.length - 5, ws.slice(5).join("、")); // 超过 6 个的并进最后一个
  if (ws.length === 1) {
    const parts = tokens(ws[0]).filter((w) => w.trim());
    if (parts.length >= 2) {
      const mid = Math.ceil(parts.length / 2);
      ws.splice(0, 1, parts.slice(0, mid).join(""), parts.slice(mid).join(""));
    }
  }
  const rows: [string, string][] = [];
  for (let i = 0; i < ws.length; i += 2) rows.push([ws[i], ws[i + 1] ?? ""]);
  return rows;
}

/** 字块夹人:两块巨型字块从两侧撞向人,撞到脸线刹住、回弹,谁也不碰脸 */
function ZyWordFlank({ params, playToken }: EffectProps<ZyWordFlankParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const rows = pairsOf(params.items);
  if (!rows.length) return null;
  const note = (params.note ?? "").trim();
  const out = eIn(leaveOf(0.3));

  const vertical = stage.h > stage.w;
  const layout = params.layout ?? "doors";
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const midX = stage.w / 2 + dx;
  // 竖版两侧太窄:门贴边窄竖着夹;色板和巨形改到下巴下面对撞
  const under = vertical && layout !== "doors";
  const gapBase = Number(params.faceGap) || 330;
  const gap = under ? 22 : vertical ? Math.min(gapBase, 400) * 0.82 : gapBase;
  const n = rows.length;
  const base = sizeOf(320, params.titleSize);

  const areaTop = layout === "doors" ? -60 : under ? 1090 : 170;
  const areaH = layout === "doors" ? stage.h + 120 : under ? 640 : 700;
  const rowH = areaH / n;
  const hits: number[] = [];
  const hitOf = (r: number, s: number) => 0.06 + SLIDE + r * ROW_STEP + s * STAGGER;

  const blocks = rows.flatMap((row, r) => row.map((word, s) => {
    const dir = s === 0 ? -1 : 1; // 从哪边进来
    const hit = hitOf(r, s);
    hits.push(hit);
    const inner = midX + dir * gap;
    const vis = dir < 0 ? inner : stage.w - inner;
    const tau = t - hit;
    const p = prog(t, hit - SLIDE, hit);
    const partner = t - hitOf(r, s === 0 ? 1 : 0);
    const bounce = tau > 0 ? Math.abs(Math.sin(tau * 12)) * Math.exp(-tau * 7) * 54 : 0;
    const bump = partner > 0 ? Math.exp(-partner * 9) * Math.sin(partner * 24) * 12 : 0;
    const creep = eOut(prog(t, hit + 0.45, hit + 2.6)) * 12; // 落定后还在往里顶,有股劲
    const squash = tau > 0 ? ring(tau, 24, 10) * 0.12 : 0;
    const travel = (1 - eIn(p)) * (vis + 180) + out * (vis + 220);
    const offset = dir * (travel + bounce + bump - creep);
    return { word, r, s, dir, hit, inner, vis, offset, squash, tau, shown: t >= hit - SLIDE };
  }));

  const tiltK = look.tilt;
  const lid = Math.max(blinkAt(t, hitOf(n - 1, 1) + 0.8, 2.2), 0.26);
  const eyesIn = eBack(prog(t, hitOf(n - 1, 1), hitOf(n - 1, 1) + 0.24));
  const noteIn = prog(t, hitOf(n - 1, 1) + 0.1, hitOf(n - 1, 1) + 0.36);

  return (
    <ZyStage look={look} lands={hits.map(f2).join(",")}>
      <ZyClip look={look}>
      {blocks.map((b, i) => {
        const [bg, fg] = look.tile(i);
        const cy = areaTop + rowH * (b.r + 0.5) + dy;
        const rot = (b.dir * (layout === "doors" ? 1.1 : 2.2) * (b.r % 2 ? -1 : 1) + look.jit(i, 2) * 1.6) * tiltK;
        const blank = !b.word;
        if (layout === "shapes") {
          const size = Math.min(under ? 500 : 590, rowH * 1.02, b.vis + 150);
          const c = b.inner + b.dir * (size / 2);
          const u = textUnits(b.word) || 1;
          const fsS = Math.min(base, (size * 0.68) / (u > 4 ? Math.ceil(u / 2) : u));
          const wrap = u > 4;
          const roll = (b.offset / (size * 0.5)) * (180 / Math.PI);
          return (
            <div
              key={i}
              className="zy-text"
              data-drag-x="textDX"
              data-drag-y="textDY"
              style={{
                left: c - size / 2, top: cy - size / 2, width: size, height: size, fontSize: fsS, alignItems: "center", justifyContent: "center", opacity: b.shown ? 1 : 0,
                transformOrigin: "50% 50%",
                transform: `translateX(${f2(b.offset)}px) scale(${f2(1 - b.squash)},${f2(1 + b.squash)})`,
              }}
            >
              <svg className="zy-arrow zy-mat" viewBox="0 0 100 100" style={{ transform: `rotate(${f2(roll)}deg)` }} aria-hidden><MatShape d={look.shape(i + 1)} fill={bg} look={look} viewScale={size / 100} /></svg>
              {blank && params.showEyes && <span style={{ position: "relative", fontSize: size * 0.2 }}><Eyes lid={lid} gx={-b.dir * 0.16} gy={0.04} /></span>}
              <div className="zy-big" style={{ position: "relative", color: fg, textAlign: "center", maxWidth: wrap ? `${Math.ceil(u / 2) + 0.2}em` : undefined, whiteSpace: wrap ? "normal" : "nowrap", transform: `rotate(${f2(roll + rot)}deg)` }}>{b.word}</div>
            </div>
          );
        }
        // 门和色板:都从画面外一直连到脸线,外缘永远藏在边外
        const pad = 200;
        const w = b.vis + pad;
        const left = b.dir < 0 ? -pad : b.inner;
        const h = layout === "doors" ? rowH + 2 : Math.min(rowH * 0.9, under ? 300 : 420);
        const u = textUnits(b.word) || 1;
        const upright = layout === "doors";
        const avail = b.vis - (upright ? 40 : 100);
        const wrapCols = !upright && u > 4 ? Math.ceil(u / 2) : u;
        const fsB = upright
          ? Math.min(base * 1.1, (rowH - 180) / (u * 1.04), avail * 0.86)
          : Math.min(base, avail / wrapCols, (h - 30) / (u > 4 ? 2.3 : 1.2));
        return (
          <div
            key={i}
            className="zy-panel zy-big"
            data-drag-x="textDX"
            data-drag-y="textDY"
            style={{
              left, top: cy - h / 2, width: w, height: h, fontSize: fsB, background: bg, color: fg, boxSizing: "border-box",
              paddingLeft: b.dir < 0 ? pad : 0, paddingRight: b.dir > 0 ? pad : 0, opacity: b.shown ? 1 : 0,
              borderRadius: layout === "doors" ? (b.dir < 0 ? "0 44px 44px 0" : "44px 0 0 44px") : (b.dir < 0 ? "0 70px 70px 0" : "70px 0 0 70px"),
              transformOrigin: b.dir < 0 ? "0 50%" : "100% 50%",
              transform: `translateX(${f2(b.offset)}px) rotate(${f2(rot)}deg) scaleX(${f2(1 - b.squash)}) scaleY(${f2(1 + b.squash * 0.6)})`,
            }}
          >
            {layout === "doors" && b.vis >= 320 && <span className="zy-wf-knob" style={{ background: look.line === bg ? fg : look.line, width: Math.min(46, b.vis * 0.13), height: Math.min(46, b.vis * 0.13), top: "68%", [b.dir < 0 ? "right" : "left"]: Math.min(36, b.vis * 0.09) }} />}
            {blank && params.showEyes
              ? <span style={{ fontSize: Math.min(b.vis * 0.2, 70) }}><Eyes lid={lid} gx={-b.dir * 0.16} gy={0.04} /></span>
              : <div style={upright
                  ? { writingMode: "vertical-rl", lineHeight: 1, letterSpacing: "0.04em", whiteSpace: "nowrap" }
                  : { textAlign: "center", lineHeight: 1.1, maxWidth: u > 4 ? `${wrapCols + 0.2}em` : undefined, whiteSpace: u > 4 ? "normal" : "nowrap" }}>{b.word}</div>}
          </div>
        );
      })}
      </ZyClip>

      {params.rays && (
        <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
          {blocks.flatMap((b, i) => {
            const k = prog(b.tau, 0, 0.26);
            if (k <= 0 || k >= 1) return [];
            const cy = areaTop + rowH * (b.r + 0.5) + dy;
            const inner = under ? midX : b.inner;
            return [-1, -0.45, 0.45, 1].map((v, j) => {
              const ang = (under ? -Math.PI / 2 : (b.dir < 0 ? 0 : Math.PI)) + v * 1.05 + look.jit(i * 4 + j, 7) * 0.2;
              const span = under ? 140 : Math.min(rowH * 0.42, 260);
              const oy = under ? -130 : v * span;
              const r0 = 18 + eOut(k) * 34;
              const r1 = r0 + 70 * (1 - k);
              const ox = inner, y0 = cy + oy;
              return <path key={`${i}-${j}`} className="zy-ray" style={{ strokeWidth: 14 }} d={`M${f2(ox + r0 * Math.cos(ang))} ${f2(y0 + r0 * Math.sin(ang))}L${f2(ox + r1 * Math.cos(ang))} ${f2(y0 + r1 * Math.sin(ang))}`} />;
            });
          })}
        </svg>
      )}

      {params.showEyes && rows.every((r) => r[1]) && (
        <span style={{
          position: "absolute", display: "block", fontSize: vertical ? 40 : 50,
          left: vertical && layout === "doors" ? 26 : midX - gap + (under ? -210 : -150) ,
          top: (layout === "doors" ? (vertical ? 150 : 56) : areaTop + rowH / 2 - Math.min(rowH * 0.45, under ? 150 : 210) + dy) - (layout === "doors" ? 0 : 70),
          transform: `scale(${f2(eyesIn * (1 - out))})`, opacity: eyesIn > 0 ? 1 : 0,
        }}>
          <Eyes lid={lid} gx={0.17} gy={0.06} />
        </span>
      )}

      {note && (
        <div
          className="zy-crew"
          style={{
            position: "absolute", margin: 0, left: midX, translate: "-50% 0", bottom: under ? 110 : layout === "doors" ? (vertical ? 240 : 60) : 90, fontSize: vertical ? 50 : 54, opacity: noteIn > 0 ? 1 : 0,
            padding: "0.24em 0.66em", transform: `rotate(${f2(-2 * tiltK + look.jit(9) * 3)}deg) scale(${f2(eBack(noteIn) * (1 - out))})`,
          }}
        >
          {note}
        </div>
      )}
    </ZyStage>
  );
}

export const zyWordFlankDef: EffectDef<ZyWordFlankParams> = {
  id: "zy-word-flank",
  addedAt: "2026-11-01",
  name: "ZyWordFlank",
  description: "字块夹人 · 两块巨型字块从两侧撞向人,撞到脸线刹住回弹,人夹在中间不被盖",
  tags: ["对撞并置"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "keyword",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    items: "真香|绝了",
    note: "",
    layout: "doors",
    titleSize: 100,
    faceGap: 330,
    rays: true,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyWordFlankParams,
  controls: [
    { key: "items", label: "词(| 隔开,两个一左一右,超过 6 个的并进最后一个)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "什么东西来夹", type: "select",
      options: [{ label: "两扇整高的门,竖排字", value: "doors" }, { label: "两块大色板,横排字", value: "slabs" }, { label: "两个巨形滚进来", value: "shapes" }],
    },
    { key: "titleSize", label: "字号(上限)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "faceGap", label: "脸线:离中线多远刹住", type: "range", min: 180, max: 620, step: 5, unit: "px" },
    { key: "rays", label: "撞击崩线", type: "toggle" },
    { key: "showEyes", label: "眼睛", type: "toggle" },
    ...moveControls("text", "字块(人不在正中时横移)"),
  ],
  Component: ZyWordFlank,
};
