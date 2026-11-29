// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { ProBand, ProPlate, ProSpace, SANS, SIDE_CONTROL, eOut, f2, prog, proControls, proDefaults, proPalette, titleFont, usePro, type ProCommon, type ProSide } from "./libraryKit";

export interface ProContactParams extends ProCommon {
  side: ProSide;
  /** 约定内容:关注号召、姓名、方向小字 */
  title: string;
  name: string;
  note: string;
  /** 这张卡自己的:机构和职务 */
  org: string;
  ruleSide: "outer" | "inner";
  showRule: "on" | "off";
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["rule", "stack", "footer"] as const;

/**
 * 署名页:像文章落款。一根线写下去,走到哪一行,那一行就从线后面滑出来。
 * 版式:竖线落款 / 横线在顶的落款块 / 贴下沿一行通栏。只填关注号召时,它自己当主角。
 */
const DEMO_NAME = "你的名字";

function ProContact({ params, playToken }: EffectProps<ProContactParams>) {
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-contact", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const side = params.side ?? "right";
  const c = proPalette(carrier, look);
  const alignRight = layout === "rule" && (side === "right") === (params.ruleSide !== "inner");
  const dir = alignRight ? 1 : -1;
  const org = params.org || "";
  const hero = params.name || params.title;
  const heroLen = Math.max(1, (hero ?? "").length);
  const nameSize = Math.floor(Math.min((vertical ? 150 : 118) * titleK, (vertical ? 800 : 430) / heroLen));
  const fit = (base: number, text: string) => Math.floor(Math.max(base * 0.6, Math.min(base, (vertical ? 800 : 430) / Math.max(1, (text ?? "").length))) * itemK);
  const plated = carrier === "plate";
  const heroRow = { text: hero, at: 0.45, z: plated ? 24 : 80, font: `600 ${nameSize}px/1.25 ${titleFont(look)}`, color: c.ink, gap: 0 };
  const rows = [
    heroRow,
    { text: org, at: 0.95, z: 30, font: `400 ${fit(vertical ? 48 : 40, org)}px/1.45 ${SANS}`, color: c.ink, gap: 22 },
    { text: params.note, at: 1.25, z: 0, font: `400 ${fit(vertical ? 42 : 34, params.note)}px/1.45 ${SANS}`, color: c.sub, gap: 8 },
    { text: params.name ? params.title : "", at: 1.6, z: plated ? 12 : 50, font: `500 ${fit(vertical ? 42 : 34, params.title)}px/1.45 ${titleFont(look)}`, color: c.pop, gap: 44 },
  ].filter((r) => r.text).map((r, i) => ({ ...r, at: r.at + v.delay(i) }));
  const lastAt = rows[rows.length - 1]?.at ?? 1;
  const grow = eOut(prog(t, 0.25, lastAt + 0.35));
  const plate = plated && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;

  if (layout === "footer") {
    const bits = rows.slice(0, 4);
    return (
      <ProBand t={t} out={out} carrier={carrier} vars={offsetVars(params)} look={look} v={v} land={f2(lastAt + 0.5)}>
        {plate}
        <div style={{ height: v.rule, background: c.pop, width: `${f2(grow * 100)}%`, opacity: f2(1 - out), marginBottom: 26, transform: `translateZ(${plated ? 60 : 0}px)` }} />
        <div style={{ display: "flex", flexDirection: vertical ? "column" : "row", alignItems: vertical ? "flex-start" : "baseline", gap: vertical ? 14 : 44, flexWrap: vertical ? "nowrap" : "wrap", transformStyle: "preserve-3d" }}>
          {bits.map((r, i) => {
            const m = eOut(prog(t, r.at, 0.75));
            return (
              <div key={i} className="pro-mask-line" style={{ font: i === 0 ? `600 ${Math.floor(Math.min((vertical ? 120 : 92) * titleK, (vertical ? 860 : 560) / heroLen))}px/1.25 ${titleFont(look)}` : `${i === bits.length - 1 && params.name ? 500 : 400} ${Math.round((vertical ? 40 : 30) * itemK)}px/1.45 ${SANS}`, color: r.color, transform: `translateZ(${plated ? 60 : 0}px)`, opacity: f2(1 - out) }}>
                <div style={{ transform: `translateY(${f2((1 - m) * 104)}%)` }}>{r.text}</div>
              </div>
            );
          })}
        </div>
      </ProBand>
    );
  }

  const stack = layout === "stack";
  const ruleOn = params.showRule !== "off";
  return (
    <ProSpace look={look} v={v} t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} land={f2(lastAt + 0.5)}>
      {plate}
      <div style={{ position: "relative", transformStyle: "preserve-3d", padding: stack ? `30px ${plated ? 30 : 0}px 6px` : alignRight ? `6px 34px 6px ${plated ? 30 : 0}px` : `6px ${plated ? 30 : 0}px 6px 34px`, textAlign: alignRight ? "right" : "left" }}>
        {ruleOn && (stack ? (
          <div style={{ position: "absolute", left: 0, top: 0, right: 0, height: v.rule + 1, background: c.pop, transformOrigin: out > 0 ? "100% 50%" : "0% 50%", transform: `translateZ(${plated ? 60 : 0}px) scaleX(${f2(out > 0 ? grow * (1 - out) : grow)})` }} />
        ) : (
          <div
            style={{
              position: "absolute", top: 0, bottom: 0, width: v.rule + 1, background: c.pop,
              [alignRight ? "right" : "left"]: 0,
              transformOrigin: out > 0 ? "50% 100%" : "50% 0%",
              transform: `translateZ(${plated ? 60 : 0}px) scaleY(${f2(out > 0 ? grow * (1 - out) : grow)})`,
            }}
          />
        ))}
        {rows.map((r, i) => {
          const m = eOut(prog(t, r.at, 0.75));
          return (
            <div key={i} className="pro-mask-line" style={{ marginTop: r.gap, font: r.font, color: r.color, whiteSpace: "normal", transform: `translateZ(${r.z * (vertical ? 0.25 : 1) + (plated ? 60 : 0)}px)`, opacity: f2(1 - out) }}>
              <div style={stack ? { transform: `translateY(${f2((1 - m) * 104)}%)` } : { transform: `translateX(${f2((1 - m) * dir * 104)}%)` }}>{r.text}</div>
            </div>
          );
        })}
      </div>
    </ProSpace>
  );
}

export const proContactDef: EffectDef<ProContactParams> = {
  id: "pro-contact",
  fn: "cta",
  addedAt: "2026-11-01",
  name: "ProContact",
  description: "署名页 · 竖线向下写,姓名、机构、方向依次从线后滑出,像文章落款",
  tags: ["逐条落位", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { name: DEMO_NAME, note: "专注方向一、方向二", org: "机构名称 · 职务" },
  defaults: {
    side: "right",
    title: "关注我，下期接着讲",
    name: "",
    note: "",
    org: "",
    ruleSide: "outer",
    showRule: "on",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "竖线落款", value: "rule" }, { label: "横线在顶的落款块", value: "stack" }, { label: "贴下沿一行通栏", value: "footer" }]),
    SIDE_CONTROL,
    { key: "ruleSide", label: "竖线和文字靠哪", type: "select", options: [{ label: "远离人物一侧", value: "outer" }, { label: "靠近人物一侧", value: "inner" }] },
    { key: "showRule", label: "线", type: "select", options: [{ label: "显示", value: "on" }, { label: "不显示", value: "off" }] },
    { key: "name", label: "姓名(可空)", type: "text" },
    { key: "org", label: "机构和职务(可空)", type: "text" },
    { key: "note", label: "方向(可空)", type: "text" },
    { key: "title", label: "关注号召", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProContact,
};
