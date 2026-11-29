import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinPip,
  cl, eCam, eOut, f2, finFit, finFitLines, finHash, finPipAt, finStyleControls, mix, prog, useLinKit, finPipSpeed, type FinKit,
} from "./kit";

export interface FinTickerParams {
  value: string;
  unit: string;
  label: string;
  note: string;
  camSrc?: string;
  [key: string]: unknown;
}

interface Ctx { kit: FinKit; value: string; unit: string; label: string; note: string; out: number }

const LAYOUTS = ["tape", "grid", "ladder"] as const;

/** 暗数:只由随机码决定,不是任何真实数据 */
const noise = (seed: number, salt: string) => {
  const h = finHash(seed, salt);
  const big = Math.floor(h * 9000 + 100);
  return finHash(seed, `${salt}f`) > 0.5 ? `${big}.${Math.floor(finHash(seed, `${salt}g`) * 90 + 10)}` : big.toLocaleString("en-US");
};

/** 大数字这一组:数字 + 小单位 + 标签 + 来源 */
function Figure({ kit, value, unit, label, note, w, a, align = "left", ink }: Ctx & { w: number; a: number; align?: "left" | "center"; ink?: string }) {
  const { t } = kit;
  const unitPx = unit ? kit.title(kit.V ? 84 : 110) : 0;
  const unitW = unit ? Math.min(w * 0.3, Array.from(unit).length * unitPx * 1.08) : 0;
  const px = finFit(value, kit.title(kit.V ? 270 : 360), w - unitW - 24, 0.02);
  const up = unit ? finFit(unit, unitPx, unitW, 0.08) : 0;
  const lf = label ? finFitLines(label, kit.title(kit.V ? 62 : 66), w, 0.14, 2) : null;
  const nf = note ? finFitLines(note, kit.item(kit.V ? 44 : 42), w, 0.08, 2) : null;
  const justify = align === "center" ? "center" : "flex-start";
  return (
    <div style={{ width: w, textAlign: align, opacity: f2(a) }}>
      {lf && lf.lines.map((l, i) => <div key={i} style={{ font: `${kit.zhWeight} ${lf.px}px/1.3 ${kit.sans}`, letterSpacing: ".14em", color: ink ?? kit.ink, whiteSpace: "nowrap" }}>{l}</div>)}
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: justify, gap: 16, whiteSpace: "nowrap" }}>
        <span style={{ font: `${Math.max(kit.numWeight, 500)} ${px}px/1.08 ${kit.num}`, color: ink ?? kit.hi, letterSpacing: ".01em", textShadow: ink ? undefined : `0 0 ${f2(40 + 10 * Math.sin(t * 1.3))}px ${kit.hi}66` }}>{value}</span>
        {unit && <span style={{ font: `${kit.zhWeight} ${up}px ${kit.sans}`, color: ink ?? kit.ink, letterSpacing: ".08em" }}>{unit}</span>}
      </div>
      {nf && nf.lines.map((l, i) => <div key={i} style={{ font: `400 ${nf.px}px/1.5 ${kit.sans}`, letterSpacing: ".08em", color: ink ?? "rgba(245,240,228,.72)", opacity: ink ? 0.78 : 1, whiteSpace: "nowrap", marginTop: i ? 0 : 12 }}>{l}</div>)}
    </div>
  );
}

/** 版式一 · 行情带:一屏倾斜的数字带各走各的,慢慢刹住;正中那个数亮起,冲出平面放大,其余沉下去。退场时数字带重新提速,把大数带走 */
function Tape(c: Ctx) {
  const { kit, out } = c;
  const { t, V, W, H } = kit;
  const rowsN = V ? 21 : 13;
  const rowH = V ? 90 : 88;
  const lock = 1.5;
  const brake = eCam(prog(t, 0.1, lock));
  const blast = eCam(cl(out / 0.9));
  const pop = eOut(prog(t, lock, 0.8));
  const dim = 1 - 0.62 * pop;
  const cx = V ? W / 2 : 800, cy = V ? 1000 : 480;
  const w = V ? 950 : 1340;
  const scroll = (i: number) => {
    const sp = finHash(kit.seed, `sp${i}`) * 500 + 240;
    const dir = i % 2 ? 1 : -1;
    return dir * (brake * sp * 1.1 + 0.4 * Math.min(t, lock) * 40 + blast * blast * 3200);
  };
  const cells = V ? 14 : 22;
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, perspective: 1500, perspectiveOrigin: `${cx}px ${cy}px` }}>
        <div data-audit-skip="" style={{ position: "absolute", left: cx, top: cy, transform: `rotateX(${f2(18 + kit.sway("rx", 0.5))}deg) rotateZ(${f2(V ? -8 : -7)}deg) scale(${f2(1.25 + 0.05 * cl(t / 8))})`, opacity: f2(dim * cl(t / 0.3)) }}>
          {Array.from({ length: rowsN }, (_, i) => (
            <div key={i} style={{ position: "absolute", left: -2200, width: 4400, top: (i - (rowsN - 1) / 2) * rowH - rowH / 2, height: rowH, display: "flex", alignItems: "center", gap: 70, whiteSpace: "nowrap", transform: `translateX(${f2(scroll(i))}px)`, borderBottom: "1px solid rgba(245,240,228,.08)", font: `${kit.numWeight} 50px ${kit.num}`, color: i % 3 === 0 ? kit.hi : kit.ink, opacity: i % 3 === 0 ? 0.4 : 0.26 }}>
              {Array.from({ length: cells }, (_, k) => <span key={k}>{noise(kit.seed, `t${i}.${k}`)}</span>)}
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, top: cy - (V ? 300 : 280), width: W, height: V ? 600 : 560, background: "linear-gradient(transparent,rgba(5,6,9,.82) 24%,rgba(5,6,9,.82) 76%,transparent)", opacity: f2(pop * (1 - blast)) }} />
      <div style={{ position: "absolute", left: cx - w / 2, top: cy, transform: `translate(${f2(blast * (V ? 0 : -1500))}px,-50%) rotate(${f2((1 - pop) * -7)}deg) scale(${f2(mix(0.22, 1, pop))})`, transformOrigin: "50% 50%" }}>
        <Figure {...c} w={w} a={cl((t - lock) / 0.15)} />
      </div>
    </>
  );
}

/** 版式二 · 数字矩阵:横竖两条准星在暗数表里搜,锁住一格;这一格涨成一整块主色实面,大数站在上面。退场时实面缩回那一格,准星飞走 */
function Grid(c: Ctx) {
  const { kit, out } = c;
  const { t, V, W, H } = kit;
  const cw = V ? 216 : 240, ch = V ? 88 : 80;
  const cols = Math.ceil(W / cw), rows = Math.ceil(H / ch);
  const tx = V ? 2 : 3, ty = V ? 11 : 6;
  const seek = (salt: string, a: number, target: number) => {
    const r1 = kit.r(`${salt}1`, 0, a), r2 = kit.r(`${salt}2`, 0, a);
    const u = eCam(prog(t, 0.2, 0.6)), v = eCam(prog(t, 0.8, 0.5)), w = eCam(prog(t, 1.3, 0.5));
    return mix(mix(mix(0, r1, u), r2, v), target, w);
  };
  const lx = seek("sx", cols, tx), ly = seek("sy", rows, ty);
  const grow = eCam(prog(t, 1.85, 0.75));
  const shrink = eCam(cl(out / 0.7));
  const g = grow * (1 - shrink);
  const fx = tx * cw, fy = ty * ch;
  const bx = V ? 40 : 90, by = V ? 720 : 170, bw = V ? W - 80 : 1370, bh = V ? 640 : 700;
  const x = mix(fx, bx, g), y = mix(fy, by, g), w = mix(cw, bw, g), h = mix(ch, bh, g);
  const crossA = cl(t / 0.2) * (1 - cl(g * 2)) * (1 - shrink);
  const figA = cl((grow - 0.7) / 0.3) * (1 - cl(shrink * 3));
  return (
    <>
      <div data-audit-skip="" style={{ position: "absolute", inset: 0, opacity: f2(cl(t / 0.3) * (1 - shrink * 0.8)) }}>
        {Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, q) => {
          const near = Math.max(0, 1 - Math.hypot(q - lx, r - ly) / 2.2);
          return <div key={`${r}.${q}`} style={{ position: "absolute", left: q * cw, top: r * ch, width: cw, height: ch, display: "flex", alignItems: "center", justifyContent: "center", font: `${kit.numWeight} 36px ${kit.num}`, color: near > 0.3 ? kit.hi : kit.ink, opacity: f2(0.16 + near * (1 - g) * 0.7), boxShadow: "inset 0 0 0 .5px rgba(245,240,228,.08)" }}>{noise(kit.seed, `g${r}.${q}`)}</div>;
        }))}
      </div>
      <div style={{ position: "absolute", left: 0, width: W, top: ly * ch, height: ch, background: `${kit.hi}1c`, borderTop: `1px solid ${kit.hi}`, borderBottom: `1px solid ${kit.hi}`, opacity: f2(crossA) }} />
      <div style={{ position: "absolute", top: 0, height: H, left: lx * cw, width: cw, background: `${kit.hi}1c`, borderLeft: `1px solid ${kit.hi}`, borderRight: `1px solid ${kit.hi}`, opacity: f2(crossA) }} />
      {grow > 0 && shrink < 1 && (
        <div style={{ position: "absolute", left: x, top: y, width: w, height: h, background: kit.line, boxShadow: "0 40px 90px rgba(0,0,0,.6)", overflow: "hidden" }}>
          <div style={{ position: "absolute", left: V ? 50 : 80, right: V ? 50 : 80, top: 0, bottom: 0, display: "flex", alignItems: "center" }}>
            <Figure {...c} w={V ? W - 180 : bw - 160} a={figA} ink="#0b0c11" />
          </div>
        </div>
      )}
    </>
  );
}

/** 版式三 · 盘口:价格一档档往上滚,两侧是深度条;滚动刹住,中间一档撑开成一条贯穿全屏的亮带。退场时亮带上下合拢,盘口继续滚走 */
function Ladder(c: Ctx) {
  const { kit, out } = c;
  const { t, V, W, H } = kit;
  const rowH = V ? 74 : 62;
  const cy = V ? 1000 : 470;
  const rows = Math.ceil(H / rowH) + 3;
  const lock = 1.6;
  const brake = eCam(prog(t, 0, lock));
  const leave = eCam(cl(out / 0.95));
  const scroll = brake * rowH * 20 + leave * leave * rowH * 26;
  const open = eCam(prog(t, lock, 0.7));
  const close = eCam(cl(out / 0.6));
  const bandH = (V ? 680 : 640) * open * (1 - close);
  const midX = V ? W / 2 : 800;
  const pad = V ? 66 : 120;
  return (
    <>
      <div data-audit-skip="" style={{ position: "absolute", inset: 0, overflow: "hidden", opacity: f2(cl(t / 0.3)) }}>
        {Array.from({ length: rows + 26 }, (_, i) => {
          const k = i - 26;
          const y = cy + k * rowH + scroll - rowH / 2 - 0;
          if (y < -rowH || y > H) return null;
          const up = k < 0;
          const depth = finHash(kit.seed, `d${i}`) * 0.75 + 0.1;
          const span = V ? W / 2 : 760;
          return (
            <div key={i} style={{ position: "absolute", left: 0, width: W, top: y, height: rowH }}>
              <div style={{ position: "absolute", top: 5, bottom: 5, [up ? "left" : "right"]: up ? midX + 120 : W - midX + 120, width: span * depth, background: up ? kit.a : kit.b, opacity: 0.55 }} />
              <div style={{ position: "absolute", top: 0, height: rowH, lineHeight: `${rowH}px`, left: midX - 100, width: 200, textAlign: "center", font: `${kit.numWeight} 34px/${rowH}px ${kit.num}`, color: up ? kit.hi : kit.line, opacity: 0.8 }}>{noise(kit.seed, `p${i}`)}</div>
              <div style={{ position: "absolute", top: 0, height: rowH, left: up ? pad : undefined, right: up ? undefined : pad, lineHeight: `${rowH}px`, font: `${kit.numWeight} 28px/${rowH}px ${kit.num}`, color: kit.ink, opacity: 0.4 }}>{noise(kit.seed, `q${i}`)}</div>
              <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 1, background: "rgba(245,240,228,.07)" }} />
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 0, width: W, top: cy - bandH / 2, height: bandH, overflow: "hidden", background: "rgba(7,8,12,.96)", borderTop: bandH > 2 ? `2px solid ${kit.line}` : undefined, borderBottom: bandH > 2 ? `2px solid ${kit.line}` : undefined, boxShadow: `0 0 70px ${kit.a}` }}>
        <div style={{ position: "absolute", left: pad, top: bandH / 2, transform: "translateY(-50%)" }}>
          <Figure {...c} w={V ? W - pad * 2 : 1300} a={cl((open - 0.5) / 0.4)} />
        </div>
      </div>
    </>
  );
}

function FinTicker({ params, playToken }: EffectProps<FinTickerParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const layout = kit.layout(LAYOUTS);
  const ctx: Ctx = { kit, value: String(params.value ?? ""), unit: String(params.unit || ""), label: String(params.label || ""), note: String(params.note || ""), out: kit.out(1.05) };
  return (
    <FinBackdrop t={kit.t} D={kit.D} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={kit.lens(1)}>
        {layout === "tape" && <Tape {...ctx} />}
        {layout === "grid" && <Grid {...ctx} />}
        {layout === "ladder" && <Ladder {...ctx} />}
      </div>
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finTickerDef: EffectDef<FinTickerParams> = {
  id: "fin-ticker",
  hideControls: ["panelShape"],
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinTicker",
  description: "行情屏亮数 · 行情带、数字矩阵、盘口三种版式,数字在成排暗数中亮起放大;暗数是随机码生成的纹理;人缩成小头像",
  tags: ["滚动计数", "推近定格"],
  fn: "metric",
  selfPosition: true,
  selfExit: true,
  vTier: "still",

  pipAt: finPipAt("right"),
  defaults: { value: "92.4", unit: "", label: "", note: "", camSrc: "", ...FIN_STYLE_DEFAULTS, ...FIN_CONTENT_DEFAULTS, ...FIN_PIP_DEFAULTS },
  demo: { unit: "%", label: "用户留存率" },
  controls: [
    { key: "value", label: "数字", type: "text" },
    { key: "unit", label: "单位(可空)", type: "text" },
    { key: "label", label: "这是什么数(可空)", type: "text" },
    { key: "note", label: "来源或一句话(可空)", type: "text" },
    CAM_CONTROL,
    ...finStyleControls([{ label: "行情带", value: "tape" }, { label: "数字矩阵", value: "grid" }, { label: "盘口", value: "ladder" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinTicker,
};
