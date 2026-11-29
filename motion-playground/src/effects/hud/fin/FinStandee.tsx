import type { EffectDef, EffectProps } from "../../types";
import { MediaImg } from "../MediaImg";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_SHADOW, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eBack, eCam, eOut, f2, finFit, finFitBox, finPipAt, finStyleControls, mediaControl, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinStandeeParams {
  name: string;
  role: string;
  org: string;
  img: string;
  camSrc?: string;
  __start?: number;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; name: string; role: string; org: string; img: string; start: number; out: number }

const LAYOUTS = ["tilt", "poster", "fold"] as const;

/** 没有肖像时不画假人:名字的第一个字刻在牌面上,和人像一样顶破上框 */
function Monogram({ kit, name, size }: { kit: FinKit; name: string; size: number }) {
  const ch = Array.from(name)[0] ?? "";
  return <div data-audit-skip="" style={{ position: "absolute", left: 0, right: 0, top: "1%", textAlign: "center", font: `${Math.max(kit.zhWeight, 700)} ${size}px/1 ${kit.sans}`, color: "transparent", WebkitTextStroke: `2px ${kit.line}`, backgroundImage: `linear-gradient(180deg,${kit.hi}66,${kit.a}22 75%)`, WebkitBackgroundClip: "text", backgroundClip: "text" }}>{ch}</div>;
}

const Lines = ({ kit, role, org, w, a, align = "left", size }: { kit: FinKit; role: string; org: string; w: number; a: number; align?: "left" | "right" | "center"; size: number }) => (
  <div style={{ width: w, textAlign: align, whiteSpace: "nowrap", opacity: f2(a), textShadow: FIN_SHADOW }}>
    {role && <div style={{ font: `500 ${f2(finFit(role, kit.item(size), w, 0.08))}px/1.4 ${kit.sans}`, letterSpacing: ".08em", color: kit.ink }}>{role}</div>}
    {org && <div style={{ font: `400 ${f2(finFit(org, kit.item(size * 0.72), w, 0.1))}px/1.5 ${kit.sans}`, letterSpacing: ".1em", color: kit.line }}>{org}</div>}
  </div>
);

/** 版式一 · 倾斜立牌:一块牌子斜立在地面上,人(或首字)顶破上框,名字在牌子底座。退场牌子朝后倒平在地上 */
function Tilt({ kit, name, role, org, img, start, out }: Ctx) {
  const { t, V, W, H } = kit;
  const side = !!(role || org);
  const fw = V ? 660 : 640, fh = V ? 720 : 680;
  const fx = V ? (W - fw) / 2 : side ? 130 : 440, fy = V ? 660 : 210;
  const baseH = V ? 136 : 130;
  const fall = eCam(cl(out / 0.9));
  const up = eBack(prog(t, 0.05, 0.85));
  const pop = eBack(prog(t, 0.45, 0.8));
  const ry = (V ? -10 : 18) + kit.sway("st", 1.2);
  const px = finFit(name, kit.title(V ? 92 : 88), fw - 70, 0.1);
  return (
    <>
      <div style={{ position: "absolute", left: fx - 90, top: fy + fh + baseH - 34, width: fw + 180, height: 90, borderRadius: "50%", background: `radial-gradient(ellipse,${kit.hi}44,transparent 68%)`, opacity: f2(cl(up) * (1 - fall * 0.6)) }} />
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, perspective: 1700, perspectiveOrigin: `${fx + fw / 2}px ${fy + fh / 2 + 120}px` }}>
        <div style={{ position: "absolute", left: fx, top: fy, width: fw, height: fh + baseH, transformStyle: "preserve-3d", transformOrigin: "50% 100%", transform: `rotateY(${f2(ry * (1 - fall * 0.4))}deg) rotateX(${f2((1 - cl(up)) * 74 + fall * -84)}deg)`, opacity: f2(cl(up * 2) * (1 - cl((fall - 0.75) / 0.25))) }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: fw, height: fh, boxSizing: "border-box", background: `linear-gradient(160deg,${kit.a}c8,#14151c 66%,#0c0d12)`, border: `2px solid ${kit.line}`, boxShadow: "inset 0 2px 0 rgba(255,255,255,.2)" }}>
            <div style={{ position: "absolute", inset: 14, border: "1px solid rgba(245,240,228,.26)" }} />
          </div>
          {img && <div style={{ position: "absolute", left: 0, top: 0, width: fw, height: fh, overflow: "hidden", opacity: f2(0.6 * cl(pop * 2)) }}><div className="fin-fitback"><MediaImg className="fin-cover" src={img} tStart={start} /></div></div>}
          <div style={{ position: "absolute", left: 0, top: 0, width: fw, height: fh, clipPath: "inset(-34% -6% 0 -6%)" }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: `${f2(-16 + (1 - cl(pop)) * 22)}%`, bottom: 0, opacity: f2(cl(pop * 2)) }}>
              {img ? <MediaImg className="fin-contain" src={img} tStart={start} /> : <Monogram kit={kit} name={name} size={fw * 0.94} />}
            </div>
          </div>
          <div style={{ position: "absolute", left: -18, right: -18, top: fh, height: baseH, display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", background: "linear-gradient(180deg,#191b22,#0b0c11)", borderTop: `3px solid ${kit.line}`, boxShadow: "0 28px 50px rgba(0,0,0,.6)", font: `${Math.max(kit.zhWeight, 700)} ${f2(px)}px/1 ${kit.sans}`, letterSpacing: ".1em", color: kit.ink }}>{name}</div>
        </div>
      </div>
      {side && (
        <div style={{ position: "absolute", left: V ? 60 : fx + fw + 110, top: V ? fy + fh + baseH + 44 : fy + fh * 0.46 }}>
          <div style={{ width: mix(0, V ? 300 : 280, eCam(prog(t, 0.8, 0.6))) * (1 - fall), height: 3, background: kit.line, marginBottom: 18 }} />
          <Lines kit={kit} role={role} org={org} w={V ? 960 : 1430 - fx - fw - 110} a={eOut(prog(t, 0.95, 0.55)) * (1 - cl(out / 0.45))} size={V ? 66 : 76} />
        </div>
      )}
    </>
  );
}

/** 版式二 · 海报:名字巨大地铺在后面,人站在名字前面,金色拱门框住人。退场名字的字一上一下错开飞走,拱门收成一根线 */
function Poster({ kit, name, role, org, img, start, out }: Ctx) {
  const { t, V, W } = kit;
  const leave = eCam(cl(out / 0.9));
  const bx = V ? 40 : 60, bw = V ? W - 80 : 1400;
  const by = V ? 620 : 150, bh = V ? 500 : 620;
  const box = finFitBox(name, kit.title(V ? 320 : 420), bw, bh, 0.02, 1.08);
  const textH = box.lines.length * box.px * 1.08;
  const reveal = eCam(prog(t, 0.1, 0.9));
  const archW = V ? 560 : 620, archH = V ? 820 : 800;
  const archX = V ? (W - archW) / 2 : 760 - archW / 2, archY = V ? 640 : 180;
  const arch = eCam(prog(t, 0.3, 0.9));
  const fig = eBack(prog(t, 0.55, 0.8));
  let idx = 0;
  return (
    <>
      <div style={{ position: "absolute", left: bx, top: by + (bh - textH) / 2, width: bw, textAlign: "center", whiteSpace: "nowrap" }}>
        {box.lines.map((l, n) => (
          <div key={n}>{Array.from(l).map((ch, i) => {
            const k = idx++;
            const dir = k % 2 ? 1 : -1;
            return <span key={i} style={{ display: "inline-block", font: `${Math.max(kit.zhWeight, 800)} ${box.px}px/1.08 ${kit.sans}`, letterSpacing: ".02em", color: img ? "transparent" : kit.ink, WebkitTextStroke: img ? `2px ${kit.line}` : undefined, opacity: f2(cl(reveal * 2 - k * 0.08) * (1 - cl(leave * 1.6))), transform: `translateY(${f2((1 - reveal) * 90 * dir + leave * 760 * dir)}px)`, textShadow: img ? undefined : FIN_SHADOW }}>{ch}</span>;
          })}</div>
        ))}
      </div>
      <svg width={archW + 40} height={archH + 40} style={{ position: "absolute", left: archX - 20, top: archY - 20, overflow: "visible" }}>
        <path d={`M 20 ${archH + 20} L 20 ${archW / 2 + 20} A ${archW / 2} ${archW / 2} 0 0 1 ${archW + 20} ${archW / 2 + 20} L ${archW + 20} ${archH + 20}`} pathLength={1} fill={`${kit.a}${img ? "55" : "22"}`} stroke={kit.line} strokeWidth={3} strokeDasharray={`${f2(arch * (1 - leave))} 2`} fillOpacity={f2(arch * (1 - leave))} style={{ filter: `drop-shadow(0 0 16px ${kit.line}66)` }} />
        <line x1={archW * leave / 2 + 20 - 80} x2={archW + 20 - archW * leave / 2 + 80} y1={archH + 20} y2={archH + 20} stroke={kit.line} strokeWidth={4} opacity={f2(cl(arch * 2) * (1 - cl((leave - 0.7) / 0.3)))} />
      </svg>
      {img && (
        <div style={{ position: "absolute", left: archX, top: archY, width: archW, height: archH, overflow: "hidden", borderRadius: `${archW / 2}px ${archW / 2}px 0 0`, opacity: f2(cl(fig * 2) * (1 - leave)), transform: `translateY(${f2((1 - cl(fig)) * 70)}px) scale(${f2(1 - leave * 0.08)})` }}>
          <div className="fin-fitback"><MediaImg className="fin-cover" src={img} tStart={start} /></div><MediaImg className="fin-fit" src={img} tStart={start} />
        </div>
      )}
      {img && <div style={{ position: "absolute", left: bx, top: V ? 1480 : 985, width: bw, textAlign: "center", whiteSpace: "nowrap", opacity: f2(eOut(prog(t, 0.9, 0.5)) * (1 - cl(out / 0.4))), font: `${kit.zhWeight} ${f2(finFit(name, kit.title(V ? 52 : 44), bw, 0.14))}px ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, textShadow: FIN_SHADOW }}>{name}</div>}
      {(role || org) && (
        <div style={{ position: "absolute", left: V ? 60 : 90, top: V ? (img ? 1548 : 1370) : (img ? 840 : 790) }}>
          <Lines kit={kit} role={role} org={org} w={V ? 960 : img ? 340 : 1330} a={eOut(prog(t, 1, 0.55)) * (1 - cl(out / 0.4))} size={V ? 52 : img ? 44 : 56} align={V || !img ? "center" : "left"} />
        </div>
      )}
    </>
  );
}

/** 版式三 · 屏风:三扇折屏一字排开,人跨在三扇上。立起时从合着的状态打开,退场又一折折合回中间;底下一条长台写名字 */
function Fold({ kit, name, role, org, img, start, out }: Ctx) {
  const { t, V, W, H } = kit;
  const pw = V ? 318 : 410, ph = V ? 700 : 660;
  const cx = V ? W / 2 : 760, py = V ? 660 : 130;
  const open = eCam(prog(t, 0.05, 1)) * (1 - eCam(cl(out / 0.85)));
  const fig = eOut(prog(t, 0.65, 0.7));
  const ang = mix(80, 15, open);
  const span = pw * 3;
  const pxName = finFit(name, kit.title(V ? 92 : 84), V ? 900 : 1040, 0.12);
  const chars = Array.from(name);
  const a = cl(open * 3);
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, perspective: 1900, perspectiveOrigin: `${cx}px ${py + ph / 2}px` }}>
        {[-1, 0, 1].map((d) => {
          const i = d + 1;
          const rot = d === 0 ? 0 : d * -ang;
          const x = cx - pw / 2 + d * pw * Math.cos((ang * Math.PI) / 180);
          const z = d === 0 ? 0 : -pw * 0.5 * Math.sin((ang * Math.PI) / 180);
          return (
            <div key={d} style={{ position: "absolute", left: x, top: py, width: pw, height: ph, transform: `translateZ(${f2(z)}px) rotateY(${f2(rot)}deg)`, opacity: f2(a) }}>
              <div style={{ position: "absolute", inset: 0, boxSizing: "border-box", background: `linear-gradient(${150 + d * 24}deg,${kit.a}c8,#14151c 66%,#0c0d12)`, border: `1.5px solid ${kit.line}`, boxShadow: "0 26px 60px rgba(0,0,0,.55)" }} />
              {img && (
                <div style={{ position: "absolute", left: 0, top: 0, width: pw, height: ph, clipPath: "inset(-22% 0 0 0)", opacity: f2(fig) }}>
                  <div style={{ position: "absolute", left: -i * pw, top: `${f2(-18 + (1 - fig) * 16)}%`, width: span, height: "118%" }}><MediaImg className="fin-contain" src={img} tStart={start} /></div>
                </div>
              )}
              {!img && d === 0 && <div style={{ position: "absolute", left: -40, right: -40, top: "-12%", bottom: 0, opacity: f2(fig) }}><Monogram kit={kit} name={name} size={pw * 1.12} /></div>}
              <div style={{ position: "absolute", inset: 0, background: `linear-gradient(90deg,rgba(0,0,0,${d < 0 ? 0.34 : 0}),transparent 40%,transparent 60%,rgba(0,0,0,${d > 0 ? 0.34 : 0}))`, pointerEvents: "none" }} />
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: cx - (span * 1.04) / 2, top: py + ph + (V ? 6 : 4), width: span * 1.04 * Math.max(0.02, open), transformOrigin: "0 0", marginLeft: (span * 1.04 * (1 - Math.max(0.02, open))) / 2, height: V ? 124 : 114, display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", background: "linear-gradient(180deg,#171920,#0a0b10)", borderTop: `3px solid ${kit.line}`, opacity: f2(a) }}>
        <div style={{ font: `${Math.max(kit.zhWeight, 700)} ${f2(pxName)}px/1 ${kit.sans}`, letterSpacing: ".12em", color: kit.ink, opacity: f2(cl((t - 0.4) / 0.5) * (1 - cl(out / 0.4))) }}>{chars.join("")}</div>
      </div>
      {(role || org) && (
        <div style={{ position: "absolute", left: V ? 60 : cx - span * 0.52, top: py + ph + (V ? 144 : 124) }}>
          <Lines kit={kit} role={role} org={org} w={V ? 960 : span * 1.04} a={eOut(prog(t, 0.95, 0.5)) * (1 - cl(out / 0.4))} size={V ? 54 : 40} align="center" />
        </div>
      )}
    </>
  );
}

function FinStandee({ params, playToken }: EffectProps<FinStandeeParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, name: String(params.name ?? ""), role: String(params.role || ""), org: String(params.org || ""), img: String(params.img || ""), start: Number(params.__start) || 0, out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "tilt" && <Tilt {...ctx} />}
        {layout === "poster" && <Poster {...ctx} />}
        {layout === "fold" && <Fold {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finStandeeDef: EffectDef<FinStandeeParams> = {
  id: "fin-standee",
  hideControls: ["panelShape",  "colorB"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinStandee",
  description: "人物立牌 · 倾斜立牌、海报、屏风三种版式,人像顶破牌框;没放肖像时用名字首字,不画假人;口播缩成小头像",
  tags: ["3D 浮屏", "推近定格"],
  fn: "person",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { name: "张三", role: "", org: "", img: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { role: "创始人", org: "某某公司" },
  controls: [
    { key: "name", label: "名字", type: "text" },
    { key: "role", label: "身份(可空)", type: "text" },
    { key: "org", label: "机构(可空)", type: "text" },
    mediaControl("img", "人物像(可空,抠好的透明图最好)"),
    CAM_CONTROL,
    ...finStyleControls([{ label: "倾斜立牌", value: "tilt" }, { label: "海报", value: "poster" }, { label: "屏风", value: "fold" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinStandee,
};
