import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eBack, eCam, eOut, f2, finFit, finFitBox, finPipAt, finStyleControls, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinChapterParams {
  title: string;
  label: string;
  /** 章节号,留空显示 01(约定外) */
  no: string;
  /** 上一章的名字,写在倒下去的旧板上,可空(约定外) */
  prev: string;
  camSrc?: string;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; title: string; label: string; no: string; prev: string; out: number }

const LAYOUTS = ["wall", "dividers", "louver"] as const;

const big = (kit: FinKit, px: number, lh = 1.16): CSSProperties => ({ font: `${Math.max(kit.zhWeight, 600)} ${px}px/${lh} ${kit.sans}`, letterSpacing: ".06em", color: kit.ink, whiteSpace: "nowrap" });
const small = (kit: FinKit, px: number): CSSProperties => ({ font: `500 ${kit.item(px)}px/1.4 ${kit.num}`, letterSpacing: ".3em", color: kit.line, textTransform: "uppercase", whiteSpace: "nowrap" });
const prevNo = (no: string) => { const n = parseInt(no, 10); return Number.isFinite(n) && n > 1 ? String(n - 1).padStart(no.length, "0") : "00"; };

/** 版式一 · 翻墙:旧板以底边为轴向后倒下,新板从观众这边立起来,像翻过一面墙;退场新板也向后倒 */
function Wall({ kit, title, label, no, prev, out }: Ctx) {
  const { t, V } = kit;
  const w = V ? 960 : 1340, h = V ? 720 : 640;
  const x = V ? 60 : 96, y = V ? 590 : 120;
  const fall = eCam(prog(t, 0.2, 0.85));
  const riseU = prog(t, 0.72, 0.95);
  const rise = eBack(riseU);
  const newA = riseU > 0 ? -90 * (1 - rise) + 78 * eCam(cl(out / 0.9)) : -90;
  const box = finFitBox(title, kit.title(V ? 190 : 200), w - 130, h - 330, 0.06, 1.16);
  const light = 1 - Math.abs(newA) / 90;
  const face: CSSProperties = { position: "absolute", left: x, top: y, width: w, height: h, boxSizing: "border-box", transformOrigin: "50% 100%", ...kit.sheet(1) };
  const hinge = eCam(prog(t, 0.05, 0.6)) * (1 - cl((out - 0.7) / 0.3));
  return (
    <>
      <div style={{ position: "absolute", inset: 0, perspective: 1500, perspectiveOrigin: `${x + w / 2}px ${y + h * 0.4}px` }}>
        <div style={{ position: "absolute", left: x - 900, width: w + 1800, top: y + h, height: 900, transformOrigin: "50% 0", transform: "rotateX(80deg)", opacity: f2(0.8 * hinge), backgroundImage: `linear-gradient(${kit.line}44 2px,transparent 2px),linear-gradient(90deg,${kit.line}33 2px,transparent 2px)`, backgroundSize: "110px 110px" }} />
        {fall < 1 && (
          <div style={{ ...face, transform: `rotateX(${f2(fall * 90)}deg)`, filter: `brightness(${f2(1 - fall * 0.55)})`, border: "1px solid rgba(245,240,228,.25)" }}>
            <div data-audit="skip" style={{ position: "absolute", left: 60, top: 54, ...small(kit, 28), opacity: 0.6 }}>{prevNo(no)}</div>
            {prev && <div data-audit="skip" style={{ position: "absolute", left: 60, bottom: 70, ...big(kit, finFit(prev, kit.title(V ? 90 : 100), w - 120, 0.06)), opacity: 0.42 }}>{prev}</div>}
          </div>
        )}
        {riseU > 0 && out < 0.98 && (
          <div style={{ ...face, transform: `rotateX(${f2(newA)}deg)`, filter: `brightness(${f2(0.55 + 0.45 * light)})`, opacity: f2(1 - cl((out - 0.7) / 0.28)) }}>
            <div style={{ position: "absolute", left: 0, top: 0, width: 8, height: "100%", background: `linear-gradient(180deg,${kit.hi},${kit.a})` }} />
            <div data-audit="skip" style={{ position: "absolute", right: 46, top: 26, font: `${Math.max(kit.numWeight, 500)} ${V ? 300 : 320}px/1 ${kit.num}`, color: "transparent", WebkitTextStroke: `1.5px ${kit.line}88`, whiteSpace: "nowrap" }}>{no}</div>
            {label && <div style={{ position: "absolute", left: 64, top: 62, ...small(kit, finFit(label, V ? 32 : 30, w * 0.5, 0.3)) }}>{label}</div>}
            <div style={{ position: "absolute", left: 64, top: 112, width: 96, height: 3, background: kit.line }} />
            <div style={{ position: "absolute", left: 64, bottom: 60 }}>
              {box.lines.map((l, i) => <div key={i} style={big(kit, box.px)}>{l}</div>)}
            </div>
          </div>
        )}
        <div style={{ position: "absolute", left: x - 40, top: y + h - 1, width: (w + 80) * hinge, height: 3, background: kit.line, boxShadow: `0 0 16px ${kit.line}` }} />
      </div>
    </>
  );
}

/** 版式二 · 档案隔板:一排斜放的隔板,翻到这一章,前面的依次倒向左边,这一张抽高发亮;章名直接写在画面上 */
function Dividers({ kit, title, label, no, out }: Ctx) {
  const { t, V, W } = kit;
  const n = Math.max(1, parseInt(no, 10) || 1);
  const count = 7;
  const cur = 3; // 永远翻过三张,第一章也有翻的动作;编号小于 1 的隔板不写号
  const bw = V ? 420 : 520, bh = V ? 500 : 700;
  const gap = V ? 58 : 74;
  const ox = V ? 40 : 40, oy = V ? 640 : 240;
  const flip = (i: number) => eCam(prog(t, 0.25 + i * 0.26, 0.5));
  const pull = eBack(prog(t, 1.05, 0.7));
  const sink = eCam(cl(out / 0.7));
  const tx = V ? 66 : 830;
  const tw = V ? W - 130 : 980;
  const box = finFitBox(title, kit.title(V ? 170 : 170), tw, V ? 340 : 400, 0.06, 1.16);
  const reveal = eCam(prog(t, 1.15, 0.8)) * (1 - sink);
  const ty = V ? 1180 : 170;
  return (
    <>
      <div style={{ position: "absolute", inset: 0, perspective: 1300, perspectiveOrigin: V ? "30% 40%" : "25% 45%" }}>
        {Array.from({ length: count }, (_, i) => {
          const on = i === cur;
          const past = i < cur ? flip(i) : 0;
          const rest = i > cur ? 62 : 62;
          const angle = mix(rest, 84, past) + (on ? -26 * pull * (1 - sink) : 0);
          const lift = on ? -92 * pull * (1 - sink) : 0;
          const shift = i < cur ? -past * 16 : 0;
          const a = eOut(prog(t, 0.05 + i * 0.03, 0.4)) * (1 - cl((sink - i * 0.05) / 0.7));
          return (
            <div key={i} style={{ position: "absolute", left: ox + i * gap + shift, top: oy + lift, width: bw, height: bh, transformOrigin: "0 100%", transform: `rotateY(${f2(angle)}deg)`, opacity: f2(a), zIndex: on ? 40 : count - i, filter: on ? undefined : `brightness(${f2(i < cur ? 0.7 : 1 - (i - cur) * 0.12)})` }}>
              <div style={{ position: "absolute", left: 28 + (i % 3) * 58, top: -42, width: 96, height: 44, display: "flex", alignItems: "center", justifyContent: "center", font: `500 ${V ? 22 : 24}px ${kit.num}`, letterSpacing: ".08em", color: on ? "#0b0c10" : "rgba(245,240,228,.55)", background: on ? kit.line : "#1b1d24", clipPath: "polygon(10% 0,90% 0,100% 100%,0 100%)" }} data-audit="skip">{n + i - cur >= 1 ? String(n + i - cur).padStart(2, "0") : ""}</div>
              <div style={{ position: "absolute", inset: 0, boxSizing: "border-box", border: `1px solid ${on ? kit.line : "rgba(245,240,228,.2)"}`, background: on ? `linear-gradient(150deg,${kit.a},${kit.b})` : `linear-gradient(150deg,#252832,#0f1016)`, boxShadow: on ? `0 0 44px ${kit.hi}44` : "none" }}>
                {on && <div data-audit="skip" style={{ position: "absolute", right: 28, bottom: 12, font: `${Math.max(kit.numWeight, 400)} ${bw * 0.5}px/1 ${kit.num}`, color: "rgba(245,240,228,.86)" }}>{no}</div>}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: tx, top: ty, width: tw + 40, clipPath: `inset(-10px ${f2((1 - reveal) * 100)}% -10px 0)` }}>
        {label && <div style={{ ...small(kit, finFit(label, V ? 32 : 30, tw, 0.3)), marginBottom: 18 }}>{label}</div>}
        <div style={{ width: 120, height: 3, background: kit.line, marginBottom: 26 }} />
        {box.lines.map((l, i) => <div key={i} style={big(kit, box.px)}>{l}</div>)}
      </div>
    </>
  );
}

/** 版式三 · 三面翻广告牌:横贯全屏的一排竖条依次转过来,拼出新章名;退场再转走一面 */
function Louver({ kit, title, label, no, out }: Ctx) {
  const { t, V, W } = kit;
  const y = V ? 640 : 190, h = V ? 560 : 480;
  const n = V ? 12 : 18;
  const sw = W / n;
  const box = finFitBox(title, kit.title(V ? 230 : 260), W - (V ? 100 : 200), h - 70, 0.06, 1.16);
  const blockH = box.lines.length * box.px * 1.16;
  const dir = kit.r("dir", 0, 1) > 0.5;
  const face = (i: number, front: boolean) => (
    <div style={{ position: "absolute", left: -i * sw, top: 0, width: W, height: h, background: front ? `radial-gradient(ellipse 90% 150% at 24% 40%,${kit.a},${kit.b})` : `linear-gradient(100deg,#15161c,#0b0c11)` }}>
      {front && (
        <div style={{ position: "absolute", left: 0, right: 0, top: (h - blockH) / 2, textAlign: "center" }}>
          {box.lines.map((l, k) => <div key={k} style={big(kit, box.px)}>{l}</div>)}
        </div>
      )}
      {!front && <div style={{ position: "absolute", inset: 0, backgroundImage: `linear-gradient(90deg,rgba(245,240,228,.08) 1px,transparent 1px)`, backgroundSize: `${sw / 2}px 100%` }} />}
    </div>
  );
  const metaA = eOut(prog(t, 1.5, 0.6)) * (1 - cl(out / 0.5));
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: y, width: W, height: h }}>
        {Array.from({ length: n }, (_, i) => {
          const ord = dir ? i : n - 1 - i;
          const inU = eCam(prog(t, 0.25 + ord * 0.05, 0.62));
          const outU = eCam(cl((out - (ord / n) * 0.45) / 0.55));
          const ang = 180 * (1 - inU) - 180 * outU; // 180 旧面 → 0 新面 → -180 旧面
          const front = Math.abs(ang) < 90;
          const shown = front ? ang : ang > 0 ? ang - 180 : ang + 180;
          const shade = Math.abs(Math.sin((shown * Math.PI) / 180));
          const a = cl(t / 0.3) * (1 - cl((out - 0.82) / 0.18));
          return (
            <div key={i} style={{ position: "absolute", left: i * sw, top: 0, width: sw + 0.6, height: h, overflow: "hidden", opacity: f2(a), transform: `perspective(1500px) rotateY(${f2(shown)}deg)` }}>
              {face(i, front)}
              <div style={{ position: "absolute", inset: 0, background: "#000", opacity: f2(shade * 0.7) }} />
              <div style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: 1.5, background: "rgba(0,0,0,.55)" }} />
              <div style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 1, background: "rgba(255,255,255,.12)" }} />
              <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: f2(Math.pow(Math.max(0, Math.sin(t * 0.9 - (i / n) * 3.6)), 12) * 0.1) }} />
            </div>
          );
        })}
        <div style={{ position: "absolute", left: 0, right: 0, top: -2, height: 2, background: kit.line, opacity: f2(cl(t / 0.5) * (1 - out)) }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: -2, height: 2, background: kit.line, opacity: f2(cl(t / 0.5) * (1 - out)) }} />
      </div>
      <div style={{ position: "absolute", left: V ? 60 : 96, top: y + h + (V ? 40 : 34), display: "flex", alignItems: "baseline", gap: 28, opacity: f2(metaA) }}>
        <span style={{ font: `${kit.numWeight} ${kit.title(V ? 100 : 96)}px/1 ${kit.num}`, color: kit.line }}>{no}</span>
        {label && <span style={small(kit, finFit(label, V ? 30 : 28, V ? 780 : 1200, 0.3))}>{label}</span>}
      </div>
    </>
  );
}

function FinChapter({ params, playToken }: EffectProps<FinChapterParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, title: String(params.title || ""), label: String(params.label || ""), no: String(params.no || "").trim() || "01", prev: String(params.prev || ""), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "wall" && <Wall {...ctx} />}
        {layout === "dividers" && <Dividers {...ctx} />}
        {layout === "louver" && <Louver {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finChapterDef: EffectDef<FinChapterParams> = {
  id: "fin-chapter",
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinChapter",
  description: "翻过一面墙的章节切换 · 翻墙、档案隔板、三面翻广告牌三种版式,旧的倒下、新章立起;人缩成小头像",
  tags: ["翻转轮换", "3D 浮屏"],
  fn: "chapter",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  pipAt: finPipAt("right"),
  defaults: { title: "现金流才是命", label: "", no: "", prev: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { label: "Chapter" },
  controls: [
    { key: "title", label: "章名", type: "text" },
    { key: "label", label: "英文小字(可空)", type: "text" },
    { key: "no", label: "章节号(留空显示 01)", type: "text" },
    { key: "prev", label: "上一章名字,写在倒下去的旧板上(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "翻墙", value: "wall" }, { label: "档案隔板", value: "dividers" }, { label: "三面翻", value: "louver" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinChapter,
};
