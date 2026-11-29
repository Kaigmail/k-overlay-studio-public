import type { EffectDef, EffectProps } from "../../types";
import {
  FIN_OVERLAY_DEFAULTS, FIN_SHADOW, FinOverlay, FinScrim, cl, eBack, eCam, eOut, f2, finDrag, finFit, finOverlayControls, finPos, finShares, finWhen, mix, prog, useLinKit, type FinKit, finCap,
} from "./kit";

export interface FinRingParams {
  items: string;
  title: string;
  note: string;
  times: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Row { name: string; v: number; known: boolean; text: string }
interface Ctx { kit: FinKit; rows: Row[]; total: number; when: number[]; pos: number; cur: number; title: string; note: string; out: number }

const colorsOf = (kit: FinKit) => [kit.hi, kit.line, kit.a, kit.b, "rgba(245,240,228,.55)"];
/** 细线、细环用:主色太暗时在深底上看不见 */
const thinOf = (kit: FinKit) => [kit.hi, kit.line, "rgba(245,240,228,.9)", `${kit.hi}99`, `${kit.line}99`];
const pct = (v: number) => `${Math.round(v * 10) / 10}`;

/** 把一段环投影成倾斜的扁环(k 是压扁比例),出纯路径 */
function arcPath(cx: number, cy: number, R: number, r: number, k: number, a0: number, a1: number) {
  const N = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.09));
  const pts: string[] = [];
  for (let i = 0; i <= N; i++) { const a = mix(a0, a1, i / N); pts.push(`${f2(cx + R * Math.cos(a))} ${f2(cy + R * k * Math.sin(a))}`); }
  for (let i = N; i >= 0; i--) { const a = mix(a0, a1, i / N); pts.push(`${f2(cx + r * Math.cos(a))} ${f2(cy + r * k * Math.sin(a))}`); }
  return `M${pts.join("L")}Z`;
}

/** 版式一 · 厚环:一个有厚度的倾斜圆环,扇区依次长出,念到的那块抬起来;退场所有扇区收回起点 */
function Thick({ kit, rows, total, when, cur, title, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const colors = colorsOf(kit);
  const ringW = V ? 400 : Math.min(z.w, 520);
  const R = ringW / 2 - 6, r = R * 0.56, k = 0.62;
  const thick = 26;
  const svgH = R * k * 2 + thick + 50;
  const cx = ringW / 2, cy = R * k + 30;
  const spin = -Math.PI * 0.62 + 0.05 * Math.sin(t * 0.35 + kit.r("ring-p", 0, 6));
  const shut = 1 - eCam(cl(out * 1.5));
  let acc = 0;
  const segs = rows.map((row, i) => {
    const a0 = spin + (acc / total) * Math.PI * 2;
    acc += row.v;
    const full = (row.v / total) * Math.PI * 2;
    const g = eCam(prog(t, when[i], 0.75)) * shut;
    const lift = (eBack(prog(t, when[i] + 0.35, 0.5)) * (i === cur ? 1 : 0) + (i === cur ? 0 : 0)) * 20;
    return { a0, a1: a0 + full * g, lift, color: colors[i % colors.length], i };
  });
  const rowsH = rows.length * (V ? 62 : 58);
  const totalH = (title ? 66 : 0) + svgH + (V ? 0 : rowsH + 16) + (note ? 44 : 0);
  const legend = (
    <div style={{ width: V ? 420 : z.w }}>
      {rows.map((row, i) => {
        const seen = cl((t - when[i]) / 0.35) * (1 - out);
        const on = i === cur;
        return (
          <div key={i} style={{ display: "flex", alignItems: "baseline", height: V ? 62 : 58, whiteSpace: "nowrap", opacity: f2(seen * (on ? 1 : 0.72)), transform: `translateX(${f2((1 - eOut(cl((t - when[i]) / 0.5))) * -z.dir * 20)}px)` }}>
            <span style={{ width: 14, height: 14, background: colors[i % colors.length], marginRight: 14, alignSelf: "center", flexShrink: 0 }} />
            <span style={{ font: `${on ? kit.zhWeight : 500} ${kit.item(on ? 34 : 30)}px ${kit.sans}`, color: kit.ink, flex: 1 }}>{row.name}</span>
            <span style={{ font: `${kit.numWeight} ${kit.item(on ? 44 : 34)}px ${kit.num}`, color: kit.ink, fontVariantNumeric: "tabular-nums" }}>{row.known ? <>{pct(row.v)}<span style={{ fontSize: "55%", marginLeft: 3 }}>%</span></> : row.text}</span>
          </div>
        );
      })}
      {note && <div style={{ font: `400 ${kit.item(24)}px/44px ${kit.sans}`, color: "rgba(245,240,228,.72)", opacity: f2(cl((t - 1.5) / 0.4) * (1 - out)) }}>{note}</div>}
    </div>
  );
  return (
    <>
      <FinScrim kit={kit} opacity={0.82 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: z.x, top: V ? z.y : z.y + Math.max(0, (z.h - totalH) / 2), width: z.w, textShadow: FIN_SHADOW }}>
        {title && <div style={{ font: `${kit.zhWeight} ${kit.title(38)}px/66px ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, textAlign: z.align, whiteSpace: "nowrap", opacity: f2(cl((t - 0.15) / 0.4) * (1 - out)) }}>{title}</div>}
        <div style={{ display: V ? "flex" : "block", alignItems: "center", gap: 28 }}>
          <svg width={ringW} height={svgH} style={{ display: "block", overflow: "visible", flexShrink: 0, marginLeft: !V && z.dir < 0 ? z.w - ringW : undefined, transform: `rotate(${f2(z.dir * (V ? -5 : -8))}deg)` }}>
            <path d={arcPath(cx, cy, R, r, k, 0, Math.PI * 2 - 0.001)} style={{ fill: "rgba(245,240,228,.07)", stroke: "rgba(245,240,228,.22)", strokeWidth: 1, opacity: f2(cl(t / 0.4) * (1 - out)) }} />
            <g style={{ filter: "brightness(.42)" }}>
              {Array.from({ length: 13 }, (_, n) => 13 - n).map((n) => segs.map((s) => s.a1 > s.a0 + 0.001 && <path key={`${n}-${s.i}`} d={arcPath(cx, cy + n * 2 - s.lift, R, r, k, s.a0, s.a1)} style={{ fill: s.color, stroke: s.color, strokeWidth: 1 }} />))}
            </g>
            {segs.map((s) => s.a1 > s.a0 + 0.001 && <path key={s.i} d={arcPath(cx, cy - s.lift, R, r, k, s.a0, s.a1)} style={{ fill: s.color, stroke: "rgba(8,9,13,.8)", strokeWidth: 1.5 }} />)}
          </svg>
          {legend}
        </div>
      </div>
    </>
  );
}

/** 版式二 · 刻度盘:一圈细刻度按比例依次亮起,中间大数字换成当前项,换项时上下滚动;底部缺口放说明 */
function Dial({ kit, rows, total, when, pos, cur, title, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const colors = thinOf(kit);
  const size = V ? 420 : Math.min(z.w, 520);
  const c = size / 2, R = c - 8;
  const N = 84, sweep = Math.PI * 1.5, start = Math.PI * 0.75;
  let acc = 0;
  const bounds = rows.map((r) => { const a = acc; acc += r.v; return [a / total, acc / total]; });
  const shut = eCam(cl(out * 1.4));
  const single = rows.length === 1 && rows[0].v < 100;
  const span = single ? rows[0].v / 100 : 1;
  const numH = kit.title(V ? 116 : 110) * 1.15;
  const x = z.dir > 0 ? z.x : z.x + z.w - size;
  const y = V ? z.y + 34 : z.y + (z.h - size - 60) / 2;
  return (
    <>
      <FinScrim kit={kit} opacity={0.8 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: x, top: y, width: size, height: size, textShadow: FIN_SHADOW }}>
        {title && <div style={{ position: "absolute", left: 0, right: 0, top: V ? -42 : -62, textAlign: "center", font: `${kit.zhWeight} ${kit.title(36)}px ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, whiteSpace: "nowrap", opacity: f2(cl((t - 0.15) / 0.4) * (1 - out)) }}>{title}</div>}
        <svg width={size} height={size} style={{ position: "absolute", overflow: "visible" }}>
          {Array.from({ length: N }, (_, i) => {
            const u = i / (N - 1);
            const a = start + u * sweep;
            const idx = single ? (u <= span ? 0 : -1) : bounds.findIndex((b) => u >= b[0] && u <= b[1] + 1e-6);
            const lit = idx >= 0 ? eCam(prog(t, when[idx] + (single ? u : (u - bounds[idx][0]) / Math.max(0.01, bounds[idx][1] - bounds[idx][0])) * 0.6, 0.25)) : 0;
            const gone = cl(shut * 1.6 - (1 - u) * 0.6);
            const on = idx === cur;
            const inner = R - (on ? 40 : 26) * lit - 10;
            return <line key={i} x1={f2(c + R * Math.cos(a))} y1={f2(c + R * Math.sin(a))} x2={f2(c + inner * Math.cos(a))} y2={f2(c + inner * Math.sin(a))} style={{ stroke: lit > 0.05 ? colors[idx % colors.length] : "rgba(245,240,228,.3)", strokeOpacity: (lit > 0.05 ? mix(0.75, 1, on ? 1 : 0) : 0.7) * cl(t * 4) * (1 - gone), strokeWidth: on && lit > 0.5 ? 5 : 3 }} />;
          })}
        </svg>
        <div style={{ position: "absolute", left: 0, right: 0, top: c - numH / 2 - 26, height: numH + 60, overflow: "hidden", textAlign: "center", whiteSpace: "nowrap", opacity: f2(cl((t - when[0]) / 0.3) * (1 - out)) }}>
          {rows.map((r, i) => {
            const d = i - pos;
            if (Math.abs(d) > 1) return null;
            return (
              <div key={i} style={{ position: "absolute", left: 0, right: 0, top: 0, transform: `translateY(${f2(d * 110)}%)`, opacity: f2(1 - Math.abs(d)) }}>
                <div style={{ font: `${kit.numWeight} ${kit.title(V ? 116 : 110)}px/1.15 ${kit.num}`, color: kit.ink, fontVariantNumeric: "tabular-nums" }}>{!r.known ? r.text : <>{pct(r.v)}<span style={{ fontSize: "38%", color: kit.line, marginLeft: 4 }}>%</span></>}</div>
                <div style={{ font: `500 ${kit.item(28)}px/60px ${kit.sans}`, letterSpacing: ".08em", color: kit.ink, marginTop: -6 }}>{r.name}</div>
              </div>
            );
          })}
        </div>
        {note && <div style={{ position: "absolute", left: 0, right: 0, top: size - (V ? 46 : 54), textAlign: "center", font: `400 ${kit.item(24)}px ${kit.sans}`, color: "rgba(245,240,228,.76)", whiteSpace: "nowrap", opacity: f2(cl((t - 1.5) / 0.4) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

/** 版式三 · 同心跑道:每项一条细环,从 12 点起跑,名字写在起跑线左边的空象限里;退场从内到外收回 */
function Nest({ kit, rows, when, cur, title, note, out }: Ctx) {
  const { t, V, zone: z } = kit;
  const colors = thinOf(kit);
  const list = finCap(rows, 5, (_, rest) => {
    const v = rest.reduce((s, r) => s + r.v, 0);
    return { name: `其余 ${rest.length} 项`, v, known: true, text: `${pct(v)}%` };
  });
  const size = V ? 430 : Math.min(z.w, 540);
  const c = size / 2;
  const pitch = Math.min(46, (c - 60) / Math.max(1, list.length));
  const sw = Math.round(pitch * 0.56);
  const x = z.dir > 0 ? z.x : z.x + z.w - size;
  const y = V ? z.y + (title ? 42 : 8) : z.y + (z.h - size) / 2;
  return (
    <>
      <FinScrim kit={kit} opacity={0.8 * cl(t / 0.5) * (1 - out)} />
      <div className="fin-drag" {...finDrag} style={{ left: x, top: y, width: size, height: size, textShadow: FIN_SHADOW }}>
        {title && <div style={{ position: "absolute", left: 0, top: V ? -58 : -66, font: `${kit.zhWeight} ${kit.title(36)}px ${kit.sans}`, letterSpacing: ".14em", color: kit.ink, whiteSpace: "nowrap", opacity: f2(cl((t - 0.15) / 0.4) * (1 - out)) }}>{title}</div>}
        <svg width={size} height={size} style={{ position: "absolute", overflow: "visible" }}>
          {list.map((row, i) => {
            const R = c - sw / 2 - i * pitch;
            const shut = eCam(cl(out * 1.7 - (list.length - 1 - i) * 0.12));
            const g = eCam(prog(t, when[i], 0.95)) * (1 - shut);
            const len = (Math.min(100, row.v) / 100) * 0.75 * g;
            const on = i === cur;
            return (
              <g key={i} transform={`rotate(-90 ${c} ${c})`}>
                <circle cx={c} cy={c} r={R} pathLength={1} fill="none" style={{ stroke: "rgba(245,240,228,.08)", strokeWidth: sw, strokeDasharray: "0.75 1", opacity: f2(cl(t / 0.4) * (1 - out)) }} />
                {len > 0.001 && <circle cx={c} cy={c} r={R} pathLength={1} fill="none" style={{ stroke: colors[i % colors.length], strokeWidth: sw, strokeDasharray: `${len.toFixed(4)} 1`, filter: on ? `drop-shadow(0 0 9px ${colors[i % colors.length]})` : undefined }} />}
              </g>
            );
          })}
        </svg>
        {list.map((row, i) => {
          const on = i === cur;
          return (
            <div key={i} style={{ position: "absolute", right: c + 12, top: i * pitch + sw / 2, transform: "translateY(-50%)", whiteSpace: "nowrap", font: `${on ? kit.zhWeight : 500} ${finFit(`${row.name} 100%`, kit.item(Math.min(28, Math.round(pitch * 0.66))), x + c - 36)}px ${kit.sans}`, color: kit.ink, opacity: f2(cl((t - when[i]) / 0.35) * (on ? 1 : 0.62) * (1 - out)) }}>
              {row.name}<span style={{ font: `${kit.numWeight} 1em ${kit.num}`, color: on ? kit.line : "inherit", marginLeft: 10, fontVariantNumeric: "tabular-nums" }}>{row.text}</span>
            </div>
          );
        })}
        {note && <div style={{ position: "absolute", right: c + 12, top: c + 40, whiteSpace: "nowrap", font: `400 ${finFit(note, kit.item(22), x + c - 36)}px ${kit.sans}`, color: "rgba(245,240,228,.72)", opacity: f2(cl((t - 1.5) / 0.4) * (1 - out)) }}>{note}</div>}
      </div>
    </>
  );
}

const LAYOUTS = ["thick", "dial", "nest"] as const;

/** 占比:人留在画面里,环站在人的一侧。厚环、刻度盘、同心跑道三种版式 */
function FinRing({ params, playToken }: EffectProps<FinRingParams>) {
  const kit = useLinKit(params, playToken);
  const rows: Row[] = finShares(params.items).rows.map((r) => ({ name: r.name, v: r.pct, known: r.known, text: r.text }));
  const safe = rows.length ? rows : [{ name: "", v: 0, known: false, text: "" }];
  const when = finWhen(params.times, safe.length, kit.D, 0.5, 1.3);
  const pos = finPos(when, kit.t);
  const ctx: Ctx = { kit, rows: safe, total: 100, when, pos, cur: Math.round(pos), title: String(params.title ?? ""), note: String(params.note ?? ""), out: kit.out(0.65) };
  const layout = kit.layout(LAYOUTS);
  return (
    <FinOverlay kit={kit} params={params}>
      {layout === "thick" && <Thick {...ctx} />}
      {layout === "dial" && <Dial {...ctx} />}
      {layout === "nest" && <Nest {...ctx} />}
    </FinOverlay>
  );
}

export const finRingDef: EffectDef<FinRingParams> = {
  id: "fin-ring",
  hideControls: ["material",  "panelShape"],
  addedAt: "2026-11-01",
  name: "FinRing",
  description: "占比 · 叠在人一侧不压脸:厚环(倾斜有厚度,扇区长出并抬起)、刻度盘(细刻度依次亮,中间数字滚动)、同心跑道(每项一条细环)三种版式",
  tags: ["生长描画", "滚动计数"],
  fn: "share",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: { items: "头部平台,46|第二梯队,28|腰部玩家,16|其他,10", title: "", note: "", times: "", ...FIN_OVERLAY_DEFAULTS },
  demo: { title: "市场份额" },
  controls: [
    { key: "items", label: "占比(名称,百分比;行用 | 或换行隔开)", type: "textarea", rows: 5 },
    { key: "title", label: "标题(可空)", type: "text" },
    { key: "note", label: "一句话(可空)", type: "text" },
    { key: "times", label: "每项念到的秒数(可空,逗号隔开)", type: "text" },
    ...finOverlayControls([{ label: "厚环", value: "thick" }, { label: "刻度盘", value: "dial" }, { label: "同心跑道", value: "nest" }]),
  ],
  Component: FinRing,
};
