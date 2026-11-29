import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finEmph, finFitBox, finFitLines, finPipAt, finStyleControls, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinPageParams {
  text: string;
  emph: string;
  note: string;
  camSrc?: string;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; text: string; emph: string; note: string; out: number }

const LAYOUTS = ["leaf", "spread", "slip"] as const;
const PAPER = "linear-gradient(168deg,#f3eddf,#dcd4c0 70%,#c9c0aa)";
const INK = "#1b1916";

/** 假正文:一行灰条,长短由随机码定。不写假字,什么内容都对得上 */
function Greek({ kit, salt, w, h, y, left = 0, blur, color = "rgba(27,25,22,.32)" }: { kit: FinKit; salt: string; w: number; h: number; y: number; left?: number; blur: number; color?: string }) {
  const segs = Math.round(kit.r(`${salt}-n`, 2, 4));
  const parts = Array.from({ length: segs }, (_, i) => kit.r(`${salt}-${i}`, 0.5, 1));
  const sum = parts.reduce((a, b) => a + b, 0);
  const tail = kit.r(`${salt}-t`, 0.72, 1);
  let x = 0;
  return (
    <div style={{ position: "absolute", left, top: y, width: w, height: h, filter: blur > 0.05 ? `blur(${f2(blur)}px)` : undefined }}>
      {parts.map((p, i) => {
        const pw = (p / sum) * w * tail - 14;
        const el = <div key={i} style={{ position: "absolute", left: x, top: 0, width: pw, height: h, borderRadius: 2, background: color }} />;
        x += pw + 14;
        return el;
      })}
    </div>
  );
}

/** 关键句:强调词有一笔金色荧光,从左涂到右 */
function Sentence({ kit, lines, px, lh, marks, swipe, dim, color = INK, font }: { kit: FinKit; lines: string[]; px: number; lh: number; marks: boolean[]; swipe: number; dim: number; color?: string; font?: string }) {
  let idx = 0;
  return (
    <>
      {lines.map((l, r) => {
        const cs = Array.from(l);
        const m = marks.slice(idx, idx + cs.length);
        const base = idx;
        idx += cs.length;
        return (
          <div key={r} style={{ position: "relative", height: lh, whiteSpace: "nowrap", font: `${font ? 700 : Math.max(kit.zhWeight, 600)} ${px}px/${lh}px ${font ?? kit.sans}`, letterSpacing: ".04em" }}>
            {cs.map((c, i) => {
              const hi = m[i];
              const u = hi ? cl(swipe * (marks.length + 3) - (base + i)) : 0;
              return (
                <span key={i} style={{ position: "relative", color, opacity: hi ? 1 : 1 - dim * 0.46 }}>
                  {hi && <span style={{ position: "absolute", left: "-.04em", right: "-.04em", top: "14%", bottom: "6%", transformOrigin: "0 50%", transform: `scaleX(${f2(u)})`, background: kit.line, opacity: 0.85, zIndex: -1 }} />}
                  {c}
                </span>
              );
            })}
          </div>
        );
      })}
    </>
  );
}

/** 版式一 · 一页纸:斜放在暗处的一张纸,镜头贴过去,关键句越来越清楚,其余灰条虚化掉 */
function Leaf({ kit, text, emph, note, out }: Ctx) {
  const { t, V, W, H } = kit;
  const pw = V ? 900 : 1320;
  const tw = pw - 170;
  const fit = finFitBox(text, kit.item(V ? 92 : 92), tw, V ? 560 : 400, 0.04, 1.5);
  const lh = fit.px * 1.5;
  const textH = fit.lines.length * lh;
  const before = 7, after = 6, rowH = 58;
  const yText = 120 + before * rowH + 30;
  const yAfter = yText + textH + (note ? 92 : 30) + 20;
  const ph = yAfter + after * rowH + 90;
  const u = eCam(prog(t, 0.55, 2.1));
  const back = eCam(cl(out / 0.95));
  const fx = mix(pw / 2, pw / 2, u), fy = mix(ph * 0.48, yText + textH / 2, u);
  const s0 = Math.min(H / ph, W / pw) * (V ? 0.95 : 0.98);
  const k = mix(s0, V ? 1.03 : 1.12, u) - back * 0.28;
  const sx = V ? W / 2 : 800, sy = V ? 1020 : 440;
  const rx = mix(34, 12, u) + kit.sway("rx", 0.7) + back * 26;
  const rz = mix(kit.r("rz", -9, -5), -2.2, u) + kit.sway("rz", 0.25);
  const ry = mix(-13, -4, u);
  const appear = eOut(prog(t, 0.1, 0.7));
  const marks = finEmph(text, emph);
  const blur = (d: number) => u * (1.2 + Math.min(5, d * 1.1));
  const shadeA = mix(0.5, 0.16, u);
  const nt = finFitLines(note, kit.item(36), tw, 0.04, 1);
  return (
    <div style={{ position: "absolute", inset: 0, perspective: 1700, perspectiveOrigin: `${sx}px ${sy}px`, opacity: f2(appear * (1 - cl((out - 0.6) / 0.4))) }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: pw, height: ph, transformOrigin: "0 0", transform: `translate(${f2(sx)}px,${f2(sy + (1 - appear) * 120)}px) rotateX(${f2(rx)}deg) rotateY(${f2(ry)}deg) rotateZ(${f2(rz)}deg) scale(${k.toFixed(3)}) translate(${f2(-fx)}px,${f2(-fy)}px)`, background: PAPER, boxShadow: "0 60px 120px rgba(0,0,0,.75),0 2px 0 rgba(255,255,255,.4) inset" }}>
        <div style={{ position: "absolute", left: 85, right: 85, top: 56, height: 2, background: "rgba(27,25,22,.55)" }} />
        {Array.from({ length: before }, (_, i) => <Greek key={i} kit={kit} salt={`b${i}`} w={tw} h={18} y={120 + i * rowH} left={85} blur={blur(before - i)} />)}
        <div style={{ position: "absolute", left: 85, top: yText, width: tw + 40, isolation: "isolate" }}>
          <Sentence kit={kit} lines={fit.lines} px={fit.px} lh={lh} marks={marks} swipe={eCam(prog(t, 1.9, 0.9))} dim={emph ? eCam(prog(t, 2.2, 0.6)) : 0} />
          {note && <div style={{ marginTop: 26, font: `400 ${nt.px}px/1.4 ${kit.sans}`, letterSpacing: ".06em", color: "rgba(27,25,22,.72)", whiteSpace: "nowrap", opacity: f2(eOut(prog(t, 2.3, 0.6))) }}>{nt.lines[0]}</div>}
        </div>
        {Array.from({ length: after }, (_, i) => <Greek key={i} kit={kit} salt={`a${i}`} w={tw} h={18} y={yAfter + i * rowH} left={85} blur={blur(i + 1)} />)}
        <div style={{ position: "absolute", inset: 0, opacity: f2(shadeA), background: `linear-gradient(115deg,rgba(255,255,255,.12),rgba(0,0,0,.4) 55%,rgba(0,0,0,.72))`, pointerEvents: "none" }} />
      </div>
    </div>
  );
}

/** 版式二 · 摊开的书:一页翻过去,落在摊开的两页上,镜头滑向右页那一句;左页灰条虚化,中缝有阴影 */
function Spread({ kit, text, emph, note, out }: Ctx) {
  const { t, V } = kit;
  const serif = '"Songti SC","Noto Serif SC","STSong",SimSun,serif';
  const pw = V ? 860 : 900, ph = V ? 1230 : 1120;
  const tw = pw - 150;
  const fit = finFitBox(text, kit.item(V ? 92 : 96), tw, V ? 660 : 500, 0.04, 1.55);
  const lh = fit.px * 1.55;
  const textH = fit.lines.length * lh;
  const yText = Math.max(180, (ph - textH) / 2 - 30);
  const turn = eCam(prog(t, 0.3, 1.05));
  const ang = -180 * turn; // 0 盖在右页 → -180 落到左页
  const u = eCam(prog(t, 1.05, 1.5));
  const back = eCam(cl(out / 0.95));
  const k = mix(V ? 0.62 : 0.72, 1, u) - back * 0.2;
  const fx = mix(0, pw * 0.5, u), fy = mix(ph / 2, yText + textH / 2, u);
  const sx = V ? 540 : 780, sy = V ? 1040 : 450;
  const marks = finEmph(text, emph);
  const blurL = u * 5;
  const rowsLeft = Array.from({ length: 14 }, (_, i) => <Greek key={i} kit={kit} salt={`L${i}`} w={tw} h={15} y={150 + i * 62} left={70} blur={blurL} color="rgba(27,25,22,.3)" />);
  const nt = finFitLines(note, kit.item(32), tw, 0.04, 2);
  const appear = eOut(prog(t, 0, 0.5));
  return (
    <div style={{ position: "absolute", inset: 0, perspective: 2100, perspectiveOrigin: `${sx}px ${sy}px`, opacity: f2(appear * (1 - cl((out - 0.55) / 0.45))) }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transformStyle: "preserve-3d", transform: `translate(${f2(sx)}px,${f2(sy)}px) rotateX(${f2(mix(26, 6, u) + back * 34)}deg) rotateZ(${f2(mix(-3, -0.8, u))}deg) scale(${k.toFixed(3)}) translate(${f2(-fx)}px,${f2(-fy)}px)` }}>
        <div style={{ position: "absolute", left: -pw, top: 0, width: pw, height: ph, background: PAPER, boxShadow: "0 50px 100px rgba(0,0,0,.7)" }}>
          {rowsLeft}
          <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 140, background: "linear-gradient(to left,rgba(0,0,0,.42),transparent)" }} />
        </div>
        <div style={{ position: "absolute", left: 0, top: 0, width: pw, height: ph, background: PAPER, boxShadow: "0 50px 100px rgba(0,0,0,.7)", isolation: "isolate" }}>
          {Array.from({ length: 2 }, (_, i) => <Greek key={i} kit={kit} salt={`Rt${i}`} w={tw} h={15} y={70 + i * 50} left={80} blur={u * 3} color="rgba(27,25,22,.26)" />)}
          <div style={{ position: "absolute", left: 80, top: yText, width: tw + 40, isolation: "isolate" }}>
            <Sentence kit={kit} lines={fit.lines} px={fit.px} lh={lh} marks={marks} swipe={eCam(prog(t, 2.25, 0.8))} dim={emph ? eCam(prog(t, 2.5, 0.5)) : 0} font={serif} />
            {note && <div style={{ marginTop: 28, opacity: f2(eOut(prog(t, 2.5, 0.6))) }}>{nt.lines.map((l, i) => <div key={i} style={{ font: `400 ${nt.px}px/1.5 ${serif}`, letterSpacing: ".06em", color: "rgba(27,25,22,.72)", whiteSpace: "nowrap" }}>{l}</div>)}</div>}
          </div>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 140, background: "linear-gradient(to right,rgba(0,0,0,.42),transparent)", zIndex: 3 }} />
        </div>
        {turn < 1 && (
          <div style={{ position: "absolute", left: 0, top: 0, width: pw, height: ph, transformOrigin: "0 50%", transform: `rotateY(${f2(ang)}deg)`, background: Math.abs(ang) < 90 ? "linear-gradient(168deg,#2b2d35,#14151a)" : PAPER, boxShadow: `0 0 80px rgba(0,0,0,${f2(0.5 * Math.sin(turn * Math.PI))})`, filter: `brightness(${f2(1 - 0.35 * Math.sin(turn * Math.PI))})` }} />
        )}
      </div>
    </div>
  );
}

/** 版式三 · 抽条:暗页上这一行被抽出来,变成一条贯穿画面的纸条飘到面前,后面整页退暗虚化 */
function Slip({ kit, text, emph, note, out }: Ctx) {
  const { t, V, W } = kit;
  const mx = V ? 66 : 110;
  const tw = V ? W - mx - 50 : 1320;
  const fit = finFitBox(text, kit.title(V ? 112 : 126), tw, V ? 560 : 330, 0.04, 1.42);
  const lh = fit.px * 1.42;
  const textH = fit.lines.length * lh;
  const pad = V ? 58 : 50;
  const slipH = textH + pad * 2;
  const y = V ? 1040 - slipH / 2 : 370 - slipH / 2;
  const slipW = V ? W + 60 : 1560;
  const pull = eCam(prog(t, 0.9, 1.05));
  const back = eCam(cl(out / 0.9));
  const pageA = eOut(prog(t, 0.05, 0.6));
  const marks = finEmph(text, emph);
  const pageBlur = pull * 7;
  const rows = 15;
  const pageX = V ? 150 : 560, pageY = V ? 520 : -80;
  const pageW = V ? 900 : 1280, pageH = V ? 1320 : 1240;
  const lit = Math.floor(rows * 0.45);
  const rowY = 70 + lit * 76;
  const nt = finFitLines(note, kit.item(V ? 36 : 32), tw, 0.06, 2);
  const slipIn = mix(0.9, 1, pull) - back * 0.06;
  const offY = mix(pageY + rowY - y + 40, 0, pull) + back * 70;
  return (
    <>
      <div style={{ position: "absolute", inset: 0, perspective: 1700, perspectiveOrigin: "50% 45%", opacity: f2(pageA * (1 - cl(out / 0.8))) }}>
        <div style={{ position: "absolute", left: pageX, top: pageY, width: pageW, height: pageH, boxSizing: "border-box", transform: `rotateX(${f2(mix(18, 30, pull))}deg) rotateZ(${f2(kit.r("rz", 3, 7))}deg) translateZ(${f2(-pull * 220)}px)`, filter: pageBlur > 0.05 ? `brightness(${f2(1 - pull * 0.5)}) blur(${f2(pageBlur)}px)` : undefined, ...kit.sheet(0) }}>
          {Array.from({ length: rows }, (_, i) => <Greek key={i} kit={kit} salt={`s${i}`} w={pageW - 140} h={16} y={70 + i * 76} left={70} blur={0} color={i === lit ? `${kit.line}` : "rgba(245,240,228,.2)"} />)}
        </div>
      </div>
      <div style={{ position: "absolute", left: V ? -30 : -30, top: y, width: slipW, height: slipH, transform: `translateY(${f2(offY)}px) rotate(${f2(mix(4, V ? -1 : -1.2, pull))}deg) scale(${slipIn.toFixed(3)})`, transformOrigin: "30% 50%", opacity: f2(cl((t - 0.85) / 0.25) * (1 - cl((out - 0.25) / 0.6))), background: PAPER, boxShadow: `0 ${f2(20 + pull * 40)}px ${f2(40 + pull * 60)}px rgba(0,0,0,.72)`, isolation: "isolate" }}>
        <div style={{ position: "absolute", left: mx + 30, top: pad, width: tw + 20, isolation: "isolate" }}>
          <Sentence kit={kit} lines={fit.lines} px={fit.px} lh={lh} marks={marks} swipe={eCam(prog(t, 2, 0.8))} dim={emph ? eCam(prog(t, 2.3, 0.5)) : 0} />
        </div>
        <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 20, background: `repeating-linear-gradient(180deg,${kit.line} 0 7px,transparent 7px 14px)`, opacity: 0.8 }} />
      </div>
      {note && <div style={{ position: "absolute", left: mx, top: y + slipH + (V ? 50 : 42), width: tw, opacity: f2(eOut(prog(t, 2.2, 0.6)) * (1 - cl(out / 0.5))) }}>{nt.lines.map((l, i) => <div key={i} style={{ font: `400 ${nt.px}px/1.55 ${kit.sans}`, letterSpacing: ".06em", color: "rgba(245,240,228,.78)", whiteSpace: "nowrap" }}>{l}</div>)}</div>}
    </>
  );
}

function FinPage({ params, playToken }: EffectProps<FinPageParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, text: String(params.text || ""), emph: String(params.emph || ""), note: String(params.note || ""), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "leaf" && <Leaf {...ctx} />}
        {layout === "spread" && <Spread {...ctx} />}
        {layout === "slip" && <Slip {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finPageDef: EffectDef<FinPageParams> = {
  id: "fin-page",
  hideControls: ["colorB",  "colorHi"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinPage",
  description: "倾斜的一页纸 · 一页纸、摊开的书、抽条三种版式,镜头贴近关键句,其余虚化;人缩成小头像",
  tags: ["推近定格", "玻璃虚化", "3D 浮屏"],
  fn: "quote",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  pipAt: finPipAt("right"),
  defaults: { text: "看一家公司,先看它账上的钱是不是真的回来了", emph: "", note: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { emph: "真的回来了" },
  controls: [
    { key: "text", label: "这句话", type: "textarea", rows: 3 },
    { key: "emph", label: "要强调的词(可空,多个用逗号隔开)", type: "text" },
    { key: "note", label: "出处或一句话(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "一页纸", value: "leaf" }, { label: "摊开的书", value: "spread" }, { label: "抽条", value: "slip" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinPage,
};
