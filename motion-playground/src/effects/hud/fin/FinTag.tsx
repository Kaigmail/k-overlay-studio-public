import type { EffectDef, EffectProps } from "../../types";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { FIN_STYLE_DEFAULTS, cl, eCam, f2, finCurrent, finRows, finStyleControls, finTextW, prog, useLinKit, type FinKit } from "./kit";

export interface FinTagParams {
  /** 章节名,开始秒(从卡片开始算)。行用 | 或换行隔开 */
  items: string;
  label: string;
  /** 固定显示第几章(从 1 数),留空就按开始秒自动换 */
  current: string;
  offsetX?: number;
  offsetY?: number;
  __start?: number;
  __end?: number;
  [key: string]: unknown;
}

interface Chapter { text: string; at: number }
interface Ctx { kit: FinKit; items: Chapter[]; cur: number; prev: number; u: number; label: string; dir: number }

/** 版式一 · 斜切牌:框不动,文字纵向滚动换掉,牌宽跟着平滑变化 */
function Slash({ kit, items, cur, prev, u, label, dir }: Ctx) {
  const size = kit.item(42);
  const lineH = Math.round(size * 1.35);
  const widthOf = (s: string) => finTextW(s, size, 0.02);
  const before = prev >= 0 ? items[prev] : null;
  const textW = before ? widthOf(before.text) + (widthOf(items[cur].text) - widthOf(before.text)) * u : widthOf(items[cur]?.text ?? "");
  const cut = Math.round(kit.r("tag-cut", 14, 30));
  const shaped = kit.theme.panelShape === "pill" || kit.theme.panelShape === "round";
  return (
    <>
      {label && <div className="fin-tag-brand" style={{ font: `600 ${kit.title(18)}px ${kit.num}`, color: kit.line }}>{label}</div>}
      <div
        className="fin-tag"
        style={{
          ...kit.panel(1),
          width: textW + 74,
          ...(shaped ? { clipPath: "none" } : { clipPath: `polygon(0 0,100% 0,calc(100% - ${cut}px) 100%,0 100%)` }),
        }}
      >
        <div style={{ position: "relative", height: lineH, overflow: "hidden", font: `${kit.zhWeight} ${size}px/${lineH}px ${kit.sans}`, color: kit.ink, letterSpacing: ".02em" }}>
          {before && u < 1 && <div style={{ position: "absolute", transform: `translateY(${f2(-u * lineH * dir)}px)`, opacity: f2(1 - u) }}>{before.text}</div>}
          <div style={{ position: "absolute", transform: `translateY(${f2((before ? 1 - u : 0) * lineH * dir)}px)`, opacity: f2(before ? u : 1) }}>{items[cur]?.text}</div>
        </div>
      </div>
    </>
  );
}

/** 版式二 · 编号旗:没有底板,一个大编号 + 金色竖线 + 章节名,靠字本身立住 */
function Flag({ kit, items, cur, prev, u, label }: Ctx) {
  const num = kit.title(88);
  const size = kit.item(40);
  const before = prev >= 0 ? items[prev] : null;
  const pad = (i: number) => String(i + 1).padStart(2, "0");
  const shadow = "0 2px 18px rgba(0,0,0,.7)";
  const roll = (text: string, a: number, y: number, st: React.CSSProperties) => (
    <div style={{ position: "absolute", left: 0, top: 0, opacity: f2(a), transform: `translateY(${f2(y)}px)`, whiteSpace: "nowrap", textShadow: shadow, ...st }}>{text}</div>
  );
  const wNum = finTextW("00", num);
  const wText = Math.max(...items.map((c) => finTextW(c.text, size, 0.04)), 80);
  return (
    <div className="fin-flag">
      <div style={{ position: "relative", width: wNum + 8, height: num * 1.1, font: `${kit.numWeight} ${num}px/1.1 ${kit.num}`, color: kit.ink }}>
        {before && u < 1 && roll(pad(prev), 1 - u, -u * 36, {})}
        {roll(pad(cur), before ? u : 1, (before ? 1 - u : 0) * 36, {})}
      </div>
      <div style={{ width: 2, background: kit.line, margin: "6px 18px", transform: `scaleY(${f2(before ? 0.6 + 0.4 * u : 1)})` }} />
      <div style={{ position: "relative", width: wText, alignSelf: "center" }}>
        {label && <div style={{ font: `500 ${kit.title(17)}px ${kit.num}`, letterSpacing: ".26em", color: kit.line, textTransform: "uppercase", marginBottom: 6, textShadow: shadow }}>{label}</div>}
        <div style={{ position: "relative", height: size * 1.3, font: `${kit.zhWeight} ${size}px/1.3 ${kit.sans}`, color: kit.ink, letterSpacing: ".04em" }}>
          {before && u < 1 && roll(before.text, 1 - u, -u * 30, {})}
          {roll(items[cur]?.text ?? "", before ? u : 1, (before ? 1 - u : 0) * 30, {})}
        </div>
      </div>
    </div>
  );
}

/** 版式三 · 小目录:所有章节都在,当前亮,金色标记滑过去,过去和未来都压暗 */
function Stack({ kit, items, cur, prev, u, label }: Ctx) {
  const size = kit.item(30);
  const rowH = Math.round(size * 1.6);
  const pos = prev >= 0 ? prev + (cur - prev) * u : cur;
  const show = 5;
  const w = Math.max(...items.map((c) => finTextW(c.text, size, 0.04)), 120) + 66;
  const off = items.length > show ? Math.max(0, Math.min(items.length - show, pos - 2)) : 0;
  const h = Math.min(items.length, show) * rowH;
  return (
    <>
      {label && <div className="fin-tag-brand" style={{ font: `600 ${kit.title(18)}px ${kit.num}`, color: kit.line }}>{label}</div>}
      <div className="fin-tagstack" style={{ ...kit.panel(0.2), clipPath: "none", borderRadius: kit.theme.panelShape === "sharp" ? 0 : 8, width: w, height: h + 20, padding: "10px 0" }}>
        <div style={{ position: "absolute", left: 16, top: 10 + (pos - off) * rowH + rowH * 0.2, width: 3, height: rowH * 0.6, background: kit.hi, boxShadow: `0 0 12px ${kit.hi}` }} />
        {items.map((c, i) => {
          const near = cl(1 - Math.abs(i - pos));
          return (
            <div key={i} style={{ position: "absolute", left: 34, top: 10 + (i - off) * rowH, height: rowH, font: `${near > 0.5 ? kit.zhWeight : 400} ${size}px/${rowH}px ${kit.sans}`, color: kit.ink, opacity: f2(cl(show - Math.abs(i - off - 2)) * (0.38 + near * 0.62)), whiteSpace: "nowrap", letterSpacing: ".04em" }}>
              {c.text}
            </div>
          );
        })}
      </div>
    </>
  );
}

const LAYOUTS = ["slash", "flag", "stack"] as const;

/** 常驻话题角标:从画外滑入,整段都在,换话题时框不动、内容换掉,退场再滑出去 */
function FinTag({ params, playToken }: EffectProps<FinTagParams>) {
  const kit = useLinKit(params, playToken);
  const { t, D, V, W, H } = kit;
  const items: Chapter[] = finRows(params.items).map((r, i) => ({ text: r.parts[0], at: Number(r.parts[1]) || (i === 0 ? 0 : i * 4) })).sort((a, b) => a.at - b.at).slice(0, 24);
  const fixed = finCurrent(params.current, items.length);
  let cur = 0;
  if (fixed >= 0) cur = fixed;
  else items.forEach((it, i) => { if (t >= it.at) cur = i; });
  const u = fixed >= 0 ? 1 : eCam(prog(t, items[cur]?.at ?? 0, 0.5));
  const prev = fixed < 0 && cur > 0 ? cur - 1 : -1;
  const inK = eCam(prog(t, kit.r("tag-in", 0, 0.15), 0.6));
  const out = Number.isFinite(D) ? eCam(cl((t - (D - 0.45)) / 0.45)) : 0;
  const x = (V ? 60 : 56) - (1 - inK + out) * 760;
  const dir = kit.r("tag-dir") > 0.5 ? 1 : -1;
  const ctx: Ctx = { kit, items, cur, prev, u, label: String(params.label ?? ""), dir };
  const layout = kit.layout(LAYOUTS);
  return (
    <div className="hud fin-free" style={{ width: W, height: H, pointerEvents: "none", ...offsetVars(params) }}>
      <div
        className="fin-tag-wrap" data-drag-x="offsetX" data-drag-y="offsetY" data-fx-role="label"
        style={{ left: x, top: (V ? 210 : 56) + kit.sway("tag-b", 1.5, 0.5), transform: `rotate(${f2(kit.r("tag-rot", -1, 1))}deg)`, transformOrigin: "0 50%" }}
      >
        {layout === "slash" && <Slash {...ctx} />}
        {layout === "flag" && <Flag {...ctx} />}
        {layout === "stack" && <Stack {...ctx} />}
      </div>
    </div>
  );
}

export const finTagDef: EffectDef<FinTagParams> = {
  id: "fin-tag",
  addedAt: "2026-11-01",
  name: "FinTag",
  description: "常驻话题角标 · 斜切牌、编号旗、小目录三种版式,滑入后整段都在,换话题时框不动、内容换掉",
  tags: ["逐条落位"],
  fn: "persistent",
  selfPosition: true,
  vTier: "still",
  selfExit: true,

  defaults: {
    items: "为什么要融资,0|融来的钱花在哪,4",
    label: "",
    current: "",
    ...FIN_STYLE_DEFAULTS,
    ...OFFSET_DEFAULTS,
  },
  demo: { label: "Chapter 02" },
  controls: [
    { key: "items", label: "章节(章节名,开始秒;行用 | 或换行隔开)", type: "textarea", rows: 4 },
    { key: "label", label: "顶部小字(可空)", type: "text" },
    { key: "current", label: "固定第几章(从 1 数,留空按时间换)", type: "text" },
    ...finStyleControls([{ label: "斜切牌", value: "slash" }, { label: "编号旗", value: "flag" }, { label: "小目录", value: "stack" }]),
    ...OFFSET_CONTROLS,
  ],
  Component: FinTag,
};
