import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FIN_SHADOW, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finFitBox, finFitLines, finPipAt, finPos, finRows, finStyleControls, finTextW, finWhen, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinFocusParams {
  items: string;
  note: string;
  camSrc?: string;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; words: string[]; note: string; when: number[]; pos: number; out: number }

const LAYOUTS = ["rack", "finder", "floor"] as const;

const Lines = ({ lines, px, kit, color = kit.ink, lh = 1.12 }: { lines: string[]; px: number; kit: FinKit; color?: string; lh?: number }) => (
  <>{lines.map((l, i) => <div key={i} style={{ font: `${Math.max(kit.zhWeight, 700)} ${px}px/${lh} ${kit.sans}`, letterSpacing: ".06em", marginRight: "-.06em", color, whiteSpace: "nowrap" }}>{l}</div>)}</>
);

function Note({ kit, note, a, left, top, w, align = "left" }: { kit: FinKit; note: string; a: number; left: number; top: number; w: number; align?: "left" | "center" }) {
  if (!note) return null;
  const n = finFitLines(note, kit.item(kit.V ? 50 : 46), w, 0.08, 2);
  return <div style={{ position: "absolute", left, top, width: w, textAlign: align, opacity: f2(a), textShadow: FIN_SHADOW }}>{n.lines.map((l, i) => <div key={i} style={{ font: `400 ${n.px}px/1.5 ${kit.sans}`, letterSpacing: ".08em", color: "rgba(245,240,228,.76)", whiteSpace: "nowrap" }}>{l}</div>)}</div>;
}

/** 版式一 · 纵深:新词从镜头跟前的大光斑里拉实,旧词退到身后虚掉;退场时当前词冲出镜头 */
function Rack({ kit, words, note, when, pos, out }: Ctx) {
  const { t, V, W } = kit;
  const cx = V ? W / 2 : 840, cy = V ? 1010 : 500;
  const dirX = kit.r("back-x") > 0.5 ? 1 : -1;
  const boxW = V ? 930 : 1320, boxH = V ? 620 : 520;
  const fly = eCam(cl(out / 0.9));
  return (
    <>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const size = kit.r(`bk${i}`, 150, 420);
        return <div key={i} style={{ position: "absolute", left: kit.r(`bx${i}`, 0, kit.W) + kit.sway(`bs${i}`, 40) - size / 2, top: kit.r(`by${i}`, V ? 500 : 0, V ? 1500 : kit.H) - size / 2, width: size, height: size, borderRadius: "50%", background: i % 3 === 0 ? kit.hi : kit.a, opacity: f2((i % 3 === 0 ? 0.1 : 0.34) * cl(t / 0.6)), filter: `blur(${f2(14 + (1 - cl(t / 1.2)) * 40)}px)` }} />;
      })}
      {words.map((w, i) => {
        const d = pos - i; // >0 已退到身后,<0 还没到
        const arrive = eCam(prog(t, when[i] - 0.25, 0.8));
        if (arrive <= 0 || d > 3.2) return null;
        const box = finFitBox(w, kit.title(V ? 290 : 400), boxW, boxH, 0.06, 1.12);
        const past = Math.max(0, d);
        const isCur = past < 0.5;
        const blur = (1 - arrive) * 34 + past * 11 + (isCur ? fly * 30 : 0);
        const k = (arrive < 1 ? mix(2.1, 1, arrive) : 1) * Math.pow(0.62, past) * (isCur ? 1 + fly * 1.5 : 1) * (1 + 0.025 * cl((t - when[i]) / 4));
        const dx = past * dirX * (V ? 150 : 340), dy = -past * (V ? 300 : 190);
        const a = arrive * (past > 0 ? Math.max(0, 0.72 - past * 0.2) : 1) * (isCur ? 1 - cl((fly - 0.45) / 0.55) : 1 - fly);
        return (
          <div key={i} data-audit-skip={isCur ? undefined : ""} style={{ position: "absolute", left: cx + dx, top: cy + dy, transform: `translate(-50%,-50%) scale(${f2(k)})`, textAlign: "center", opacity: f2(a), filter: blur > 0.15 ? `blur(${f2(blur)}px)` : undefined, zIndex: 20 - i + Math.round(words.length * (isCur ? 2 : 0)) }}>
            <Lines lines={box.lines} px={box.px} kit={kit} color={isCur ? kit.ink : kit.hi} />
          </div>
        );
      })}
      <Note kit={kit} note={note} a={eOut(prog(t, when[0] + 0.8, 0.6)) * (1 - cl(out / 0.4))} left={V ? 66 : 120} top={V ? 1450 : 900} w={V ? 948 : 1320} align={V ? "center" : "left"} />
    </>
  );
}

/** 版式二 · 取景:一整列词在取景框里上下走,对焦框咬住当前词;底下对焦环的刻度跟着转;退场是快门帘合上 */
function Finder({ kit, words, note, when, pos, out }: Ctx) {
  const { t, V, W, H } = kit;
  const x0 = V ? 76 : 150, cy = V ? 1000 : 450;
  const maxW = V ? 900 : 1230;
  const gap = V ? 400 : 450;
  const curtain = eCam(cl(out / 0.75));
  const inA = eOut(prog(t, 0, 0.6));
  const iCur = Math.min(words.length - 1, Math.round(pos));
  const fits = words.map((w) => finFitBox(w, kit.title(V ? 300 : 400), maxW, V ? 360 : 400, 0.06, 1.12));
  const cur = fits[iCur];
  const bw = Math.max(...cur.lines.map((l) => finTextW(l, cur.px, 0.06)));
  const bh = cur.lines.length * cur.px * 1.12;
  const snap = eOut(prog(t, when[iCur] + 0.2, 0.32));
  const pad = mix(70, 26, snap);
  const corner = (cl2: string) => <div style={{ position: "absolute", width: 34, height: 34, borderColor: kit.hi, borderStyle: "solid", borderWidth: 0, ...Object.fromEntries(cl2.split(" ").map((k) => [k, k.startsWith("border") ? 3 : -pad])) }} />;
  const rulerY = V ? 1420 : 846;
  const rulerW = V ? 948 : 1300;
  const frameB = V ? 1540 : 1010;
  const inset = V ? 40 : 56;
  return (
    <>
      <div style={{ position: "absolute", left: inset, top: V ? 490 : 50, right: inset, height: frameB - (V ? 490 : 50), border: "1px solid rgba(245,240,228,.22)", opacity: f2(inA) }}>
        {[1, 2].map((k) => <div key={`h${k}`} style={{ position: "absolute", left: 0, right: 0, top: `${(k * 100) / 3}%`, height: 1, background: "rgba(245,240,228,.07)" }} />)}
        {[1, 2].map((k) => <div key={`v${k}`} style={{ position: "absolute", top: 0, bottom: 0, left: `${(k * 100) / 3}%`, width: 1, background: "rgba(245,240,228,.07)" }} />)}
      </div>
      <div style={{ position: "absolute", left: 0, top: V ? 500 : 60, width: W, height: rulerY - (V ? 530 : 90), overflow: "hidden" }}>
        {words.map((_, i) => {
          const d = i - pos;
          if (Math.abs(d) > 1.6) return null;
          const f = fits[i];
          const blur = Math.min(16, Math.abs(d) * 16);
          const a = Math.max(0, 1 - Math.abs(d) * 0.55) * inA;
          const y = cy - (V ? 500 : 60) + d * gap;
          return (
            <div key={i} data-audit-skip={Math.abs(d) > 0.4 ? "" : undefined} style={{ position: "absolute", left: x0, top: y, transform: `translateY(-50%)`, opacity: f2(a), filter: blur > 0.3 ? `blur(${f2(blur)}px)` : undefined }}>
              <Lines lines={f.lines} px={f.px} kit={kit} />
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: x0, top: cy - bh / 2, width: bw, height: bh, opacity: f2(inA) }}>
        {corner("left top borderLeftWidth borderTopWidth")}
        {corner("right top borderRightWidth borderTopWidth")}
        {corner("left bottom borderLeftWidth borderBottomWidth")}
        {corner("right bottom borderRightWidth borderBottomWidth")}
      </div>
      <svg width={rulerW} height={70} style={{ position: "absolute", left: inset + 20, top: rulerY, overflow: "hidden", opacity: f2(inA) }}>
        {Array.from({ length: 90 }, (_, k) => {
          const x = ((k * 34 - pos * 190 - t * 6) % 3060 + 3060) % 3060 - 200;
          const major = k % 5 === 0;
          return <line key={k} x1={x} x2={x} y1={major ? 16 : 28} y2={52} stroke={kit.ink} strokeOpacity={major ? 0.7 : 0.3} strokeWidth={major ? 2 : 1} />;
        })}
        <path d={`M ${rulerW / 2 - 9} 0 L ${rulerW / 2 + 9} 0 L ${rulerW / 2} 15 Z`} fill={kit.hi} />
        <line x1={rulerW / 2} x2={rulerW / 2} y1={12} y2={60} stroke={kit.hi} strokeWidth={2} />
      </svg>
      <Note kit={kit} note={note} a={eOut(prog(t, when[0] + 0.8, 0.6))} left={inset + 20} top={rulerY + 72} w={V ? 948 : 1300} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: (H / 2) * curtain, background: "#050609", borderBottom: curtain > 0 ? `2px solid ${kit.line}` : undefined, zIndex: 30 }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, width: W, height: (H / 2) * curtain, background: "#050609", borderTop: curtain > 0 ? `2px solid ${kit.line}` : undefined, zIndex: 30 }} />
    </>
  );
}

/** 版式三 · 景深地面:词平铺在一块倾斜的地面上往纵深排,一条亮带是焦平面,镜头往前走;退场时地面立起来翻走 */
function Floor({ kit, words, note, when, pos, out }: Ctx) {
  const { t, V, W } = kit;
  const cx = V ? W / 2 : 800, cy = V ? 1110 : 620;
  const spacing = V ? 620 : 560;
  const tip = eCam(cl(out / 0.9));
  const rx = mix(56, 92, tip) - (1 - eCam(prog(t, 0, 0.9))) * 26;
  const boxW = V ? 960 : 1400;
  const glow = kit.hi;
  const a = eOut(prog(t, 0, 0.5)) * (1 - cl((tip - 0.6) / 0.4));
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: kit.H, perspective: V ? 1500 : 1300, perspectiveOrigin: `${cx}px ${V ? 620 : 120}px` }}>
        <div className="fin-plane" style={{ left: cx, top: cy, transform: `rotateX(${f2(rx)}deg) translateY(${f2(tip * -220)}px)`, opacity: f2(a) }}>
          <div style={{ position: "absolute", left: -1800, top: -6000, width: 3600, height: 7500, backgroundImage: `linear-gradient(${kit.line}33 2px,transparent 2px),linear-gradient(90deg,rgba(245,240,228,.09) 2px,transparent 2px)`, backgroundSize: "200px 200px", backgroundPosition: `0 ${f2(pos * spacing)}px` }} />
          <div style={{ position: "absolute", left: -1800, top: -150, width: 3600, height: 300, background: `linear-gradient(transparent,${glow}3d,transparent)` }} />
          <div style={{ position: "absolute", left: -1800, top: -1, width: 3600, height: 3, background: glow, boxShadow: `0 0 26px ${glow}` }} />
          {words.map((w, i) => {
            const d = i - pos;
            if (d < -1.1 || d > 3.6) return null;
            const f = finFitBox(w, kit.title(V ? 250 : 320), boxW, 330, 0.06, 1.1);
            const blur = Math.abs(d) * (d > 0 ? 7 : 14);
            return (
              <div key={i} data-audit-skip={Math.abs(d) > 0.35 ? "" : undefined} style={{ position: "absolute", left: 0, top: d * -spacing, transform: "translate(-50%,-50%)", textAlign: "center", opacity: f2(cl(1.3 + d) * (d > 2.4 ? cl(3.6 - d) : 1)), filter: blur > 0.3 ? `blur(${f2(blur)}px)` : undefined }}>
                <Lines lines={f.lines} px={f.px} kit={kit} color={Math.abs(d) < 0.4 ? kit.ink : kit.hi} lh={1.1} />
              </div>
            );
          })}
        </div>
      </div>
      <Note kit={kit} note={note} a={eOut(prog(t, when[0] + 0.8, 0.6)) * (1 - cl(out / 0.4))} left={V ? 66 : 120} top={V ? 1450 : 930} w={V ? 948 : 1320} align={V ? "center" : "left"} />
    </>
  );
}

function FinFocus({ params, playToken }: EffectProps<FinFocusParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const words = finRows(params.items).map((r) => r.parts.join(",")).filter(Boolean);
  if (!words.length) words.push("");
  const room = Number.isFinite(kit.D) ? kit.D - 1 : 9;
  const when = finWhen("", words.length, room, 0.5, 1.9);
  const ctx: Ctx = { kit, words, note: String(params.note || ""), when, pos: finPos(when, kit.t, 0.8), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(kit.tail())}>
        {layout === "rack" && <Rack {...ctx} />}
        {layout === "finder" && <Finder {...ctx} />}
        {layout === "floor" && <Floor {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finFocusDef: EffectDef<FinFocusParams> = {
  id: "fin-focus",
  hideControls: ["panelShape",  "colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinFocus",
  description: "关键词移焦 · 纵深、取景、景深地面三种版式,词从虚焦拉到实焦,前一个词退成虚化后景;人缩成小头像",
  tags: ["取景重构", "推近定格"],
  fn: "keyword",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { items: "认知|复利|杠杆", note: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { note: "三个词,记住就够" },
  controls: [
    { key: "items", label: "关键词,每行一个(也可用 | 隔开)", type: "textarea", rows: 4 },
    { key: "note", label: "一句话(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "纵深", value: "rack" }, { label: "取景", value: "finder" }, { label: "景深地面", value: "floor" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinFocus,
};
