import type { CSSProperties } from "react";
import type { EffectDef, EffectProps } from "../../types";
import {
  CAM_CONTROL, FIN_CONTENT_CONTROLS, FIN_CONTENT_DEFAULTS, FIN_PIP_CONTROLS, FIN_PIP_DEFAULTS, FIN_STYLE_DEFAULTS, FinBackdrop, FinHeading, FinPip,
  cl, eBack, eCam, f2, finCurrent, finPipAt, finRows, finStyleControls, finTextW, finWhen, mediaControl, mix, prog, useLinKit, finPipSpeed,
  type FinKit, finWipe, finCap,
} from "./kit";

export interface FinTreeParams {
  /** 一行一个节点:名称,英文。行用 | 或换行隔开;行首每两个空格算一层 */
  items: string;
  title: string;
  label: string;
  note: string;
  /** 停在第几项(从 1 数),留空就按时间一项项走 */
  current: string;
  times: string;
  image: string;
  camSrc?: string;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Node { name: string; en: string; depth: number; parent: number; kids: number[]; x: number; y: number; w: number; h: number; num: string }

const SIZE = [{ w: 620, h: 150 }, { w: 380, h: 132 }, { w: 270, h: 118 }];
const FONT = [58, 46, 36];
const GAP_X = 44;
const GAP_Y = 128;

/** 解析缩进并建树。多个顶层项时:填了 title 就拿它当根,没填就并排摆 */
function buildTree(src: unknown, title: string, kit: FinKit) {
  const rows = finCap(finRows(src), 14, (text, rest) => ({ depth: rest[0].depth, parts: [text] }));
  const nodes: Node[] = [];
  const stack: number[] = [];
  const multiRoot = rows.filter((r) => r.depth === 0).length !== 1;
  const synth = multiRoot && !!title;
  const shift = synth ? 1 : 0;
  const make = (name: string, en: string, depth: number, parent: number) => {
    const d = Math.min(2, depth);
    const px = kit.item(FONT[d]);
    const w = Math.max(SIZE[d].w, finTextW(name, px, 0.14) + 72);
    const h = SIZE[d].h * Math.max(1, kit.item(100) / 100);
    nodes.push({ name, en, depth: d, parent, kids: [], x: 0, y: 0, w, h, num: "" });
    if (parent >= 0) nodes[parent].kids.push(nodes.length - 1);
    return nodes.length - 1;
  };
  if (synth) stack[0] = make(title, "", 0, -1);
  for (const r of rows) {
    const depth = Math.min(2, r.depth + shift);
    stack.length = depth;
    const parent = depth > 0 ? (stack[depth - 1] ?? -1) : -1;
    stack[depth] = make(r.parts[0], r.parts[1] ?? "", depth, parent);
  }
  // 层级编号:1、1.1、1.2……
  const count = new Map<number, number>();
  nodes.forEach((n, i) => {
    const c = (count.get(n.parent) ?? 0) + 1;
    count.set(n.parent, c);
    n.num = n.parent >= 0 && nodes[n.parent].num ? `${nodes[n.parent].num}.${c}` : String(c).padStart(2, "0");
    void i;
  });
  // 叶子从左到右排,父节点居中于子节点上方
  let cursor = 0;
  const tops = [0, 0, 0];
  for (let d = 1; d < 3; d++) tops[d] = tops[d - 1] + SIZE[d - 1].h / 2 + GAP_Y + SIZE[d].h / 2;
  const place = (i: number): void => {
    const n = nodes[i];
    n.y = tops[n.depth];
    if (!n.kids.length) { n.x = cursor + n.w / 2; cursor += n.w + GAP_X; return; }
    n.kids.forEach(place);
    n.x = (nodes[n.kids[0]].x + nodes[n.kids[n.kids.length - 1]].x) / 2;
    cursor = Math.max(cursor, n.x + n.w / 2 + GAP_X);
  };
  nodes.forEach((n, i) => { if (n.parent < 0) place(i); });
  return { nodes, shift, title: synth ? "" : title };
}

const lineageOf = (nodes: Node[], i: number) => {
  const s = new Set<number>();
  for (let k = i; k >= 0 && nodes[k]; k = nodes[k].parent) s.add(k);
  return s;
};

const pathTo = (a: Node, b: Node) => {
  const y1 = a.y + a.h / 2;
  const y2 = b.y - b.h / 2;
  const m = (y1 + y2) / 2;
  const s = Math.sign(b.x - a.x);
  const r = Math.min(16, Math.abs(b.x - a.x));
  return s === 0
    ? `M${a.x} ${y1}V${y2}`
    : `M${a.x} ${y1}V${m - r}Q${a.x} ${m} ${a.x + s * r} ${m}H${b.x - s * r}Q${b.x} ${m} ${b.x} ${m + r}V${y2}`;
};

interface Ctx { kit: FinKit; nodes: Node[]; when: number[]; cur: number; prev: number; u: number; lit: (i: number) => number; focus: (i: number) => number; out: number; label: string; title: string }

/** 版式一 · 结构板:一整块倾斜的板,镜头顺着连线走到念到的节点 */
function Board({ kit, nodes, when, cur, prev, u, lit, focus, label, title }: Ctx) {
  const { t, V, W, H } = kit;
  const tops = nodes.filter((n) => n.parent < 0);
  const midX = tops.length ? (tops[0].x + tops[tops.length - 1].x) / 2 : 0;
  const pose = (i: number) => {
    const n = nodes[i];
    if (!n) return { x: 0, y: 0, k: 1, tilt: 0 };
    // 没有根的一排并列项:退远一点,让整排都在画面里
    if (tops.length > 1 && n.parent < 0) return { x: mix(n.x, midX, 0.55), y: n.y, k: V ? 0.82 : 1.05, tilt: 1 };
    const p = n.parent >= 0 ? nodes[n.parent] : n;
    return { x: mix(n.x, p.x, 0.22), y: mix(n.y, p.y, 0.22), k: n.parent < 0 ? (V ? 1.05 : 1.4) : V ? 1.3 : 1.62, tilt: n.parent < 0 ? 0 : 1 };
  };
  const from = pose(prev);
  const to = pose(cur);
  const tilt = mix(from.tilt, to.tilt, u);
  const camX = mix(from.x, to.x, u);
  const camY = mix(from.y, to.y, u);
  const camK = mix(from.k, to.k, u) * (1 + 0.012 * t / Math.max(6, (when[when.length - 1] ?? 0) + 3));
  const rx = kit.r("tilt-x", 18, 27) + kit.sway("sw-x", 1.2);
  const ry = (kit.r("tilt-side") > 0.5 ? 1 : -1) * kit.r("tilt-y", 9, 17) + kit.sway("sw-y", 1.6);
  const rz = (ry < 0 ? 1 : -1) * kit.r("tilt-z", 3, 8);
  const minX = Math.min(0, ...nodes.map((n) => n.x - n.w / 2)) - 40;
  const maxX = Math.max(0, ...nodes.map((n) => n.x + n.w / 2)) + 40;
  const maxY = Math.max(0, ...nodes.map((n) => n.y + n.h / 2)) + 40;
  const rootW = nodes[0]?.w ?? 620;
  return (
    <div
      className="fin-plane"
      style={{
        left: W / 2, top: H * (V ? 0.56 : 0.47),
        transform: `rotateX(${f2(tilt * rx)}deg) rotateY(${f2(tilt * ry)}deg) rotateZ(${f2(tilt * rz)}deg) scale(${camK.toFixed(3)}) translate(${f2(-camX)}px,${f2(-camY)}px)`,
      }}
    >
      <svg className="fin-tree-lines" width={maxX - minX} height={maxY + 240} viewBox={`${minX} -100 ${maxX - minX} ${maxY + 240}`} style={{ left: minX, top: -100 }}>
        {nodes.map((n, i) => {
          if (n.parent < 0) return null;
          const k = eCam(prog(t, when[i] - 0.45, 0.6));
          return <path key={i} d={pathTo(nodes[n.parent], n)} fill="none" pathLength={1} strokeDasharray={`${f2(k)} 1`} style={{ stroke: kit.ink, strokeWidth: 3, opacity: f2(0.2 + lit(i) * 0.7) }} />;
        })}
      </svg>
      {nodes.map((n, i) => {
        const k = eBack(prog(t, when[i] - 0.1, 0.65));
        const a = cl((t - (when[i] - 0.1)) / 0.3);
        const f = focus(i);
        const dist = Math.hypot(n.x - camX, n.y - camY);
        const blur = Math.min(3.5, Math.max(0, dist - 620) / 240) * tilt;
        const lv = lit(i);
        return (
          <div
            key={i} className="fin-chipnode" data-fx-role="label"
            style={{
              ...kit.panel(f),
              left: n.x - n.w / 2, top: n.y - n.h / 2, width: n.w, height: n.h, opacity: f2(a),
              filter: `brightness(${f2(0.38 + lv * 0.62)}) saturate(${f2(0.55 + lv * 0.45)})${blur > 0.2 ? ` blur(${f2(blur)}px)` : ""}`,
              transform: `translateZ(${f2((1 - k) * -180 + f * 52)}px) scale(${f2(1 + f * 0.05)})`,
            }}
          >
            <span className="fin-sheen" style={{ transform: `translateX(${f2(mix(-130, 130, eCam(prog(t, when[i] + 0.15, 0.9))))}%) skewX(-18deg)` }} />
            <div style={{ font: `${kit.zhWeight} ${kit.item(FONT[n.depth])}px ${kit.sans}`, letterSpacing: ".14em", marginRight: "-.14em", color: kit.ink }}>{n.name}</div>
            {n.en && <div style={{ font: `500 ${n.depth === 2 ? 15 : 18}px ${kit.num}`, letterSpacing: ".24em", marginTop: 8, color: "rgba(245,240,228,.72)", textTransform: "uppercase" }}>{n.en}</div>}
          </div>
        );
      })}
      {(label || title) && (
        <div style={{ position: "absolute", left: (nodes[0]?.x ?? 0) - Math.max(rootW, 900) / 2, width: Math.max(rootW, 900), top: -(SIZE[0].h / 2 + 150), opacity: f2(cl((t - 0.5) / 0.4) * (V ? 1 - cl((t - 2.4) / 0.4) : 1)) }}>{/* 竖版镜头一走标题就会经过头像,先淡掉 */}
          <FinHeading t={t} at={0.5} out={0} zh={title} en={label} size={kit.title(V ? 52 : 56)} kit={kit} />
        </div>
      )}
    </div>
  );
}

/** 版式二 · 目录:左边一根金线串起缩进目录,念到的那项在右边放成巨字,像翻杂志 */
function Spine({ kit, nodes, when, cur, prev, u, lit, focus, label, title }: Ctx) {
  const { t, V, W, H } = kit;
  const rowH = kit.item(V ? 84 : 92);
  const anchorY = V ? H * 0.66 : H * 0.52;
  const railX = V ? 90 : 150;
  const pos = mix(prev, cur, u);
  const big = (i: number, a: number) => {
    const n = nodes[i];
    if (!n || a <= 0.01) return null;
    const room = V ? W - 140 : W * 0.52;
    const base = kit.title(V ? 118 : 150);
    const px = Math.min(base, room / Math.max(1, finTextW(n.name, 1, 0.06)));
    const y = (1 - a) * (i === cur ? 46 : -46);
    return (
      <div key={i} className="fin-big" style={{ left: V ? 70 : W * 0.41, top: V ? 500 : H * 0.5 - px * 0.72, opacity: f2(a), transform: `translateY(${f2(y)}px)` }}>
        <div style={{ font: `${kit.numWeight} ${kit.title(V ? 30 : 34)}px ${kit.num}`, letterSpacing: ".24em", color: kit.line, marginBottom: 12 }}>{n.num}</div>
        <div style={{ font: `${kit.zhWeight} ${px}px/1.12 ${kit.sans}`, letterSpacing: ".06em", color: kit.ink, textShadow: `0 0 70px ${kit.a}` }} data-fx-role="label">{n.name}</div>
        {n.en && <div style={{ font: `500 ${kit.title(24)}px ${kit.num}`, letterSpacing: ".3em", color: "rgba(245,240,228,.66)", marginTop: 14, textTransform: "uppercase" }}>{n.en}</div>}
      </div>
    );
  };
  const rule = eCam(prog(t, 0.2, 0.9));
  return (
    <>
      <div style={{ position: "absolute", left: railX + 34, top: V ? 200 : 66, maxWidth: V ? 620 : 1100 }}>
        <FinHeading t={t} at={0.45} out={0} zh={title} en={label} size={kit.title(V ? 44 : 46)} kit={kit} align="left" />
      </div>
      <div className="fin-plane" style={{ left: railX, top: anchorY, transform: `rotateY(${f2(V ? 0 : kit.r("sp-y", 7, 15) + kit.sway("sp-s", 1.2))}deg) rotateZ(${f2(kit.sway("sp-z", 0.3))}deg)`, transformOrigin: "0 0" }}>
        <div style={{ position: "absolute", left: 0, width: 2, top: -H * rule, height: H * 2 * rule, background: kit.line, opacity: 0.65 }} />
        {nodes.map((n, i) => {
          const d = i - pos;
          const a = cl((t - (when[i] - 0.2)) / 0.3) * cl(d < 0 ? (V ? 5 : 3.6) + d : 4 - d);
          const f = focus(i);
          return (
            <div key={i} className="fin-spine-row" style={{ top: d * rowH - rowH / 2, height: rowH, paddingLeft: 34 + n.depth * 44, opacity: f2(a * (0.3 + lit(i) * 0.7)), transform: `translateX(${f2(f * 18 + (1 - eBack(prog(t, when[i] - 0.2, 0.6))) * -50)}px)` }}>
              <span style={{ font: `${kit.numWeight} ${kit.item(24)}px ${kit.num}`, color: kit.line, marginRight: 18, letterSpacing: ".1em" }}>{n.num}</span>
              <span style={{ font: `${kit.zhWeight} ${kit.item(n.depth === 0 ? 50 : 42)}px ${kit.sans}`, color: kit.ink, letterSpacing: ".08em" }}>{n.name}</span>
            </div>
          );
        })}
        <div style={{ position: "absolute", left: -7, top: -7, width: 14, height: 14, borderRadius: 7, background: kit.hi, boxShadow: `0 0 18px ${kit.hi}` }} />
      </div>
      {prev !== cur && big(prev, 1 - u)}
      {big(cur, prev !== cur ? u : cl((t - 0.6) / 0.5))}
    </>
  );
}

/** 版式三 · 楼层:每一层是一块横板,一层层摞起来,镜头像电梯在楼层间走,铅垂线连起上下级 */
function Strata({ kit, nodes, when, cur, prev, u, lit, focus, label, title }: Ctx) {
  const { t, V, W, H } = kit;
  const floors = Math.max(1, ...nodes.map((n) => n.depth + 1));
  const step = kit.item(V ? 330 : 300);
  const viewW = V ? 820 : 1240;
  const camD = mix(nodes[prev]?.depth ?? 0, nodes[cur]?.depth ?? 0, u);
  const line = lineageOf(nodes, cur);
  const pos = nodes.map(() => ({ x: 0, y: 0, w: 0, h: 0 }));
  const gap = 22;
  for (let d = 0; d < floors; d++) {
    const ids = nodes.map((_, i) => i).filter((i) => nodes[i].depth === d);
    const px = kit.item(d === 0 ? 46 : 34);
    const widths = ids.map((i) => Math.max(180, finTextW(nodes[i].name, px, 0.1) + 64));
    const total = widths.reduce((a, b) => a + b, 0) + gap * (ids.length - 1);
    let x = -total / 2;
    const fx = ids.findIndex((i) => line.has(i));
    let shift = 0;
    if (total > viewW && fx >= 0) {
      const center = x + widths.slice(0, fx).reduce((a, b) => a + b + gap, 0) + widths[fx] / 2;
      shift = -center * eCam(prog(t, when[cur] ?? 0, 0.8));
    }
    ids.forEach((i, k) => {
      pos[i] = { x: x + shift, y: (d - camD) * step - kit.item(44), w: widths[k], h: kit.item(d === 0 ? 112 : 88) };
      x += widths[k] + gap;
    });
  }
  const ry = (kit.r("st-side") > 0.5 ? 1 : -1) * kit.r("st-y", 8, 16);
  return (
    <>
      <div style={{ position: "absolute", left: V ? 70 : 90, top: V ? 200 : 60, maxWidth: V ? 620 : 1200 }}>
        <FinHeading t={t} at={0.45} out={0} zh={title} en={label} size={kit.title(V ? 44 : 46)} kit={kit} align="left" />
      </div>
      <div className="fin-plane" style={{ left: W / 2, top: H * (V ? 0.6 : 0.5), transform: `rotateX(${f2(kit.r("st-x", 12, 20) + kit.sway("st-sx", 1))}deg) rotateY(${f2(V ? ry * 0.4 : ry + kit.sway("st-sy", 1.2))}deg) scale(${V ? 1.2 : 1.42})` }}>
        {Array.from({ length: floors }, (_, d) => {
          const near = cl(1 - Math.abs(d - camD));
          const y = (d - camD) * step;
          const a = cl((t - 0.25 - d * 0.2) / 0.4) * cl(2.4 - Math.abs(d - camD));
          return (
            <div key={d} className="fin-slab" style={{ left: -viewW / 2 - 70, width: viewW + 140, top: y - step * 0.36, height: step * 0.72, opacity: f2(a * mix(0.25, 1, near)), borderTop: `1px solid ${kit.line}`, background: `linear-gradient(180deg,${kit.a}${near > 0.5 ? "55" : "22"},transparent)` }}>
              <div style={{ position: "absolute", left: V ? 90 : 170, top: 10, font: `500 ${kit.item(16)}px ${kit.num}`, letterSpacing: ".3em", color: kit.line }}>{String(d + 1).padStart(2, "0")}</div>
            </div>
          );
        })}
        <svg className="fin-tree-lines" width={10} height={10} style={{ left: 0, top: 0 }}>
          {nodes.map((n, i) => {
            if (n.parent < 0) return null;
            const p = pos[n.parent];
            const c = pos[i];
            const k = eCam(prog(t, when[i] - 0.35, 0.5));
            const x1 = p.x + p.w / 2, y1 = p.y + p.h, x2 = c.x + c.w / 2, y2 = c.y;
            return <path key={i} d={`M${f2(x1)} ${f2(y1)}C${f2(x1)} ${f2((y1 + y2) / 2)} ${f2(x2)} ${f2((y1 + y2) / 2)} ${f2(x2)} ${f2(y2)}`} fill="none" pathLength={1} strokeDasharray={`${f2(k)} 1`} style={{ stroke: kit.line, strokeWidth: 2, opacity: f2(0.15 + lit(i) * 0.75) }} />;
          })}
        </svg>
        {nodes.map((n, i) => {
          const b = pos[i];
          const f = focus(i);
          const k = eBack(prog(t, when[i] - 0.1, 0.6));
          const lv = lit(i);
          const blur = Math.min(3, Math.max(0, Math.abs(n.depth - camD) - 0.6) * 3);
          const st: CSSProperties = {
            ...kit.panel(f),
            left: b.x, top: b.y, width: b.w, height: b.h,
            opacity: f2(cl((t - (when[i] - 0.1)) / 0.3) * cl(2.4 - Math.abs(n.depth - camD))),
            filter: `brightness(${f2(0.4 + lv * 0.6)})${blur > 0.2 ? ` blur(${f2(blur)}px)` : ""}`,
            transform: `translateY(${f2((1 - k) * 40)}px) translateZ(${f2(f * 46)}px) scale(${f2(1 + f * 0.06)})`,
          };
          return (
            <div key={i} className="fin-chipnode" data-fx-role="label" style={st}>
              <div style={{ font: `${kit.zhWeight} ${kit.item(n.depth === 0 ? 46 : 34)}px ${kit.sans}`, color: kit.ink, letterSpacing: ".1em" }}>{n.name}</div>
              {n.en && <div style={{ font: `500 ${kit.item(14)}px ${kit.num}`, letterSpacing: ".2em", marginTop: 5, color: "rgba(245,240,228,.7)", textTransform: "uppercase" }}>{n.en}</div>}
            </div>
          );
        })}
      </div>
    </>
  );
}

const LAYOUTS = ["board", "spine", "strata"] as const;

/** 结构与目录:当前节点亮,其余压暗但都还在;人连续缩成小头像 */
function FinTree({ params, playToken }: EffectProps<FinTreeParams>) {
  const kit = useLinKit(params, playToken, finPipSpeed(params));
  const { t, D, V, W } = kit;
  const { nodes, shift, title } = buildTree(params.items, String(params.title ?? ""), kit);
  const when = finWhen(params.times, nodes.length, D);
  const out = Number.isFinite(D) ? cl((t - (D - 0.6)) / 0.5) : 0;
  const fixed = finCurrent(params.current, nodes.length - shift);
  let cur = 0;
  if (fixed >= 0) { if (t >= when[0]) cur = fixed + shift; }
  else when.forEach((w, i) => { if (t >= w) cur = i; });
  const prev = fixed >= 0 ? 0 : Math.max(0, cur - 1);
  const u = eCam(prog(t, fixed >= 0 ? when[0] : when[cur] ?? 0, 0.95));
  const curLine = lineageOf(nodes, cur);
  const prevLine = lineageOf(nodes, prev);
  const lift = (i: number, s: Set<number>, f: number) => (i === f ? 1 : s.has(i) ? 0.62 : 0.3);
  const ctx: Ctx = {
    kit, nodes, when, cur, prev, u, out, title, label: String(params.label ?? ""),
    lit: (i) => mix(lift(i, prevLine, prev), lift(i, curLine, cur), u),
    focus: (i) => (i === cur ? u : 0) + (i === prev && prev !== cur ? 1 - u : 0),
  };
  const layout = kit.layout(LAYOUTS);
  const note = String(params.note ?? "");
  return (
    <FinBackdrop t={t} D={D} image={params.image} glow={kit.a} material={kit.material} seed={kit.seed}>
      <div className="fin-lens" style={{ ...kit.lens(cl((t - 0.25) / 0.45)), ...finWipe(out, "close") }}>
        {layout === "board" && <Board {...ctx} />}
        {layout === "spine" && <Spine {...ctx} />}
        {layout === "strata" && <Strata {...ctx} />}
      </div>
      {note && (
        <div className="fin-note" style={{ top: V ? 1400 : 980, padding: V ? "0 90px" : "0 420px", font: `400 ${kit.item(V ? 30 : 28)}px ${kit.sans}`, letterSpacing: ".1em", maxWidth: W, opacity: f2(cl((t - 1.2) / 0.5) * (1 - out)) }}>
          {note}
        </div>
      )}
      <FinPip kit={kit} params={params} side="right" src={params.camSrc} />
    </FinBackdrop>
  );
}

export const finTreeDef: EffectDef<FinTreeParams> = {
  id: "fin-tree",
  addedAt: "2026-11-01",
  scalable: false,
  movable: false,
  name: "FinTree",
  description: "倾斜结构板 · 层级结构摆成结构板、目录或楼层三种版式,镜头走到念到的节点,当前项亮、其余压暗;人连续缩成小头像",
  tags: ["3D 浮屏", "推近定格", "逐条落位"],
  fn: "outline",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  pipAt: finPipAt("right"),
  defaults: {
    items: "母公司,Holding|  商业板块,Commercial|    酒店,Hotels|    开发,Development|    运营,Operations|  文化板块,Culture|    院线,Cinema|    乐园,Parks",
    title: "",
    label: "",
    note: "",
    current: "",
    times: "",
    image: "",
    camSrc: "",
    ...FIN_STYLE_DEFAULTS,
    ...FIN_CONTENT_DEFAULTS,
    ...FIN_PIP_DEFAULTS,
  },
  demo: { title: "业务结构", label: "Structure" },
  controls: [
    { key: "items", label: "结构(一行一项:名称,英文;行用 | 或换行隔开,行首两个空格算一层,最多三层)", type: "textarea", rows: 8 },
    { key: "title", label: "标题(有多个顶层项时当中心词,可空)", type: "text" },
    { key: "label", label: "英文小字(可空)", type: "text" },
    { key: "note", label: "底部一句话(可空)", type: "text" },
    { key: "current", label: "停在第几项(从 1 数,留空就逐项走)", type: "text" },
    { key: "times", label: "每项亮起的秒(逗号分隔,可空)", type: "text" },
    mediaControl("image", "背景照片(可空,会压暗虚化)"),
    CAM_CONTROL,
    ...finStyleControls([{ label: "结构板", value: "board" }, { label: "目录", value: "spine" }, { label: "楼层", value: "strata" }]),
    ...FIN_CONTENT_CONTROLS,
    ...FIN_PIP_CONTROLS,
  ],
  Component: FinTree,
};
