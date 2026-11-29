// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import {
  ProBand, ProField, ProPlate, ProSpace, SANS, SIDE_CONTROL, cl, eInOut, eOut, eSoft, f2, prog, proControls, proDefaults, proFit, proFitArea, proMarks, proPalette, proSpaceWidth, sideWash, titleFont, usePro,
  type ProCommon, type ProSide,
} from "./libraryKit";

export interface ProArticleParams extends ProCommon {
  side: ProSide;
  /** 约定内容:条文、要加深的句子、出处 */
  text: string;
  emph: string;
  note: string;
  /** 这张卡自己的:条号(可空) */
  no: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["roll", "desk", "band"] as const;
const DEMO = "这里放条文原文，示例文字，请换成你核对过的条文。念到哪一句，就把哪一句加深，其余的压暗。";
const DEMO_EMPH = "念到哪一句，就把哪一句加深";
const DEMO_NOTE = "《某某法》（示例）";

/**
 * 条文引用。版式:
 * 翻检 = 一卷条文在滚筒上转过来,转到这一条停住,条号定位,关键句加深、其余压暗 /
 * 案头 = 一页条文放倒在桌面上滑进来,条号立在页头 /
 * 通栏 = 下沿左条号、右正文,竖线先立,再加深。
 */
function ProArticle({ params, playToken }: EffectProps<ProArticleParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-article", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const side = params.side ?? "left";
  const font = titleFont(look);
  const text = (params.text ?? "").trim();
  const no = (params.no || "").trim();
  // 重点句和出处配的是示范条文,换了条文就不再显示
  const note = (params.note || "").trim();
  const chars = Array.from(text);
  const marks = proMarks([text], params.emph || "");
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;
  const front = carrier === "plate" ? 60 : 0;

  /** 正文:关键句按字一路加深,其余跟着压暗。没写重点就不压 */
  const body = (px: number, lead: number, at: number) => {
    const dim = eInOut(prog(t, at, 0.7));
    const hits = chars.map((_, i) => marks.hit(0, i));
    const first = hits.indexOf(true);
    return (
      <div style={{ font: `400 ${px}px/${f2(lead * v.lead)} ${font}`, textAlign: "justify" }}>
        {chars.map((ch, i) => {
          if (!hits[i]) return <span key={i} style={{ color: marks.any ? `color-mix(in srgb,${c.sub} ${f2(100 - dim * 34)}%,transparent)` : c.ink }}>{ch}</span>;
          const on = eInOut(prog(t, at + (i - first) * 0.02, 0.3));
          return <span key={i} style={{ color: c.ink, fontWeight: on > 0.5 ? 700 : 400, boxShadow: `0 ${f2(on * 2)}px 0 ${c.pop}` }}>{ch}</span>;
        })}
      </div>
    );
  };
  const noteNode = (at: number, room: number) => note && (
    <div style={{ font: `400 ${proFit(note, Math.round((vertical ? 30 : 27) * itemK), room)}px ${SANS}`, color: c.sub, marginTop: 22, whiteSpace: "nowrap", opacity: f2(cl((t - at) / 0.4) * (1 - out)) }}>{note}</div>
  );

  if (layout === "desk") {
    // 一页放倒的纸:整页躺平,条号竖起来立在页头,人和页是两个方向
    const width = vertical ? 860 : 600;
    const px = proFitArea(text, (vertical ? 80 : 64) * titleK, width - 60, vertical ? 330 : 420, 1.6, 0.4);
    const slide = eOut(prog(t, 0.1, 1.2));
    const stand = eSoft(prog(t, 0.95, 0.7));
    const noPx = proFit(no, Math.round((vertical ? 70 : 62) * titleK), width);
    const a = eInOut(prog(t, 0.1, 0.8)) * (1 - out);
    const at = 1.55 + v.delay(1);
    const left = vertical ? 110 : side === "left" ? 50 : stage.w - width - 50;
    return (
      <ProField vars={offsetVars(params)} land={f2(at + 0.8)} fill={c.wash} wash={sideWash(carrier, c.wash, a, side, vertical)} perspective={1300} origin={vertical ? "50% 10%" : `${f2(((left + width / 2) / stage.w) * 100)}% 25%`}>
        <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left, top: vertical ? 170 : no ? 200 : 170, width, color: c.ink, transformOrigin: "50% 0%", transform: `translateY(${f2((1 - slide) * 240 + out * 90)}px) translateZ(${f2((1 - slide) * -300)}px)` }}>
          {no && <div style={{ font: `600 ${noPx}px/1.15 ${font}`, color: c.pop, whiteSpace: "nowrap", marginBottom: 6, transformOrigin: "0% 100%", transform: `rotateX(${f2((1 - stand) * 80)}deg)`, opacity: f2(cl((t - 0.95) / 0.25) * (1 - out)) }}>{no}</div>}
          <div style={{ position: "relative", transformOrigin: "50% 0%", transform: "rotateX(30deg)", transformStyle: "preserve-3d", padding: "24px 30px 30px", opacity: f2(cl((t - 0.1) / 0.3) * (1 - out)) }}>
            {/* 纸的轮廓:一圈细线,默认不铺面;底板档才铺实色 */}
            <div style={{ position: "absolute", inset: 0, background: carrier === "plate" ? c.solid : "none", boxShadow: `inset 0 0 0 ${v.rule}px ${c.line}` }} />
            <div style={{ position: "relative" }}>{body(px, 1.6, at)}</div>
            {note && <div style={{ position: "relative" }}>{noteNode(at + 0.5, width - 60)}</div>}
          </div>
        </div>
      </ProField>
    );
  }

  if (layout === "band") {
    const noW = no ? (vertical ? 0 : 440) : 0;
    const room = stage.w - (vertical ? 180 : 220) - noW - (vertical || !no ? 0 : 60);
    const px = proFitArea(text, (vertical ? 76 : 60) * titleK, room, vertical ? 400 : 165, 1.55, 0.45);
    const bar = eOut(prog(t, 0.2, 0.7));
    const at = 1.1 + v.delay(1);
    const noPx = proFit(no, Math.round((vertical ? 70 : 58) * titleK), vertical ? 900 : noW);
    return (
      <ProBand t={t} out={out} carrier={carrier} vars={offsetVars(params)} look={look} v={v} land={f2(at + 0.8)}>
        {plate}
        <div style={{ display: vertical ? "block" : "flex", alignItems: "center", gap: 30, transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
          {no && <div style={{ width: vertical ? undefined : noW, font: `600 ${noPx}px/1.2 ${font}`, color: c.pop, whiteSpace: "nowrap", textAlign: vertical ? "left" : "right", opacity: f2(cl((t - 0.4) / 0.4) * (1 - out)), transform: `translateX(${f2((1 - eOut(prog(t, 0.4, 0.7))) * 40)}px)`, marginBottom: vertical ? 18 : 0 }}>{no}</div>}
          {!vertical && <div style={{ width: v.rule, alignSelf: "stretch", background: c.acc, transformOrigin: "50% 100%", transform: `scaleY(${f2(bar * (1 - out))})`, flexShrink: 0 }} />}
          <div style={{ flex: 1, opacity: f2(cl((t - 0.55) / 0.5) * (1 - out)) }}>
            {body(px, 1.55, at)}
            {noteNode(at + 0.5, room)}
          </div>
        </div>
      </ProBand>
    );
  }

  // 翻检:条文在一个滚筒上转过来,这一条转到正面停住
  const width = proSpaceWidth(carrier, stage.w, vertical);
  const px = proFitArea(text, (vertical ? 80 : 66) * titleK, width, vertical ? 400 : 430, 1.6, 0.4);
  const noPx = proFit(no, Math.round((vertical ? 64 : 52) * titleK), width);
  const R = vertical ? 780 : 880;
  const rowH = 118;
  const blockH = Math.ceil((chars.length * px) / width + 0.6) * px * 1.6 + (no ? noPx * 1.5 : 0) + (note ? 60 : 0);
  // 转过来的路程:带一点减速,停得稳;落定后完全不动
  const spin = 1 - eOut(prog(t, 0.1, 1.5));
  const travel = spin * rowH * 7;
  const place = (y: number) => {
    const d = y - travel;
    const a = Math.max(-1.45, Math.min(1.45, d / R));
    return { a, style: { position: "absolute" as const, left: 0, right: 0, top: 0, transform: `translateY(${f2(R * Math.sin(a))}px) translateZ(${f2(R * (Math.cos(a) - 1))}px) rotateX(${f2((-a * 180) / Math.PI)}deg)`, backfaceVisibility: "hidden" as const } };
  };
  const at = 1.75 + v.delay(1);
  const lock = eOut(prog(t, 1.3, 0.5));
  // 上下几条没内容的「别的条文」,只是灰条,转动时才看得出是一整卷
  const ghosts: number[] = [];
  for (let i = 1; i <= 9; i++) { ghosts.push(-i); ghosts.push(i); }
  return (
    <ProSpace t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} look={look} v={v} land={f2(at + 0.8)}>
      {plate}
      <div style={{ position: "relative", height: Math.max(420, blockH), transformStyle: "preserve-3d", transform: `translateZ(${front}px)` }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: "50%", transformStyle: "preserve-3d" }}>
          {ghosts.map((i) => {
            const y = (i < 0 ? -blockH / 2 - 40 + (i + 1) * rowH - rowH / 2 : blockH / 2 + 40 + (i - 1) * rowH + rowH / 2);
            const p = place(y);
            const settled = eInOut(prog(t, 1.2, 0.6));
            const near = Math.abs(i) === 1 ? 0.4 : 0;
            const op = cl(1 - Math.abs(p.a) / 1.25) * (0.85 - settled * (0.85 - near * 0.5)) * cl(t / 0.3) * (1 - out);
            if (op < 0.01) return null;
            return (
              <div key={i} style={{ ...p.style, marginTop: -30, opacity: f2(op) }}>
                <div style={{ width: 150, height: 12, background: c.line, marginBottom: 14 }} />
                <div style={{ width: "96%", height: 8, background: c.line, marginBottom: 12 }} />
                <div style={{ width: `${f2(58 + ((i * 37 + 91) % 36))}%`, height: 8, background: c.line }} />
              </div>
            );
          })}
          {(() => {
            const p = place(0);
            return (
              <div style={{ ...p.style, marginTop: -blockH / 2, opacity: f2(cl(1.2 - Math.abs(p.a)) * cl(t / 0.3) * (1 - out)) }}>
                {no && (
                  <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: noPx * 0.35 }}>
                    <span style={{ font: `600 ${noPx}px/1.15 ${font}`, color: c.pop, whiteSpace: "nowrap" }}>{no}</span>
                    <span style={{ flex: `0 1 ${f2(lock * 100)}%`, height: v.rule, background: c.acc }} />
                  </div>
                )}
                {!no && <div style={{ width: `${f2(lock * 90)}px`, height: v.rule + 1, background: c.acc, marginBottom: 20 }} />}
                {body(px, 1.6, at)}
                {noteNode(at + 0.5, width)}
              </div>
            );
          })()}
        </div>
      </div>
    </ProSpace>
  );
}

export const proArticleDef: EffectDef<ProArticleParams> = {
  id: "pro-article",
  fn: "quote",
  addedAt: "2026-11-01",
  name: "ProArticle",
  description: "条文引用 · 一卷条文在滚筒上转过来,停在这一条,条号定位,关键句加深、其余压暗;也可放倒在桌面、下沿通栏",
  tags: ["推近定格", "逐条落位"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { no: "第 X 条", note: DEMO_NOTE, emph: DEMO_EMPH },
  defaults: {
    side: "left",
    no: "",
    text: DEMO,
    emph: "",
    note: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "滚筒翻到这一条", value: "roll" }, { label: "放倒在桌面", value: "desk" }, { label: "下沿通栏", value: "band" }]),
    SIDE_CONTROL,
    { key: "no", label: "条号(可空)", type: "text" },
    { key: "text", label: "条文", type: "textarea", rows: 4 },
    { key: "emph", label: "要加深的句子(可空,要和条文一字不差)", type: "text" },
    { key: "note", label: "出处(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProArticle,
};
