// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { CSSProperties, ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio, useStageSize } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { ProField, SANS, cl, eOut, eSoft, f2, fillCss, prog, proControls, proDefaults, proPalette, proTextW, shapeCss, titleFont, usePro, type ProCommon } from "./libraryKit";

export interface ProNameplateParams extends ProCommon {
  name: string;
  role: string;
  org: string;
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["rule", "tab", "center"] as const;

/**
 * 下方名牌:姓名先出,再从姓名尾巴拉出一根细线,头衔骑在线上跟着线走出来,机构在线下。
 * 版式:姓名后面横拉一根线 / 两块错开的色条,姓名块先开,头衔条从它下面翻下来 / 居中在下巴下,线从中间向两边开。
 * 下沿停在字幕区上面(横版 y≤850,竖版 y≤1290)。
 */
function ProNameplate({ params, playToken }: EffectProps<ProNameplateParams>) {
  const vertical = useStageRatio() === "v";
  const stage = useStageSize();
  const k = usePro(params, "pro-nameplate", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const c = proPalette(carrier, look);
  const out = eOut(k.exit(0.6));
  const font = titleFont(look);
  const name = params.name ?? "";
  const role = params.role ?? "";
  const org = params.org ?? "";
  const x0 = vertical ? 56 : 96;
  const yB = vertical ? 1290 : 850;
  const roleAll = [role, org].filter(Boolean).join("  ·  ");
  const roleS0 = Math.round((vertical ? 36 : 30) * itemK);
  // 头衔长时缩字,不出画:左右各留出名牌的内边距和人身前的余量
  const roleS = Math.floor(Math.max(roleS0 * 0.5, Math.min(roleS0, (stage.w - (vertical ? 280 : 420)) / Math.max(1, proTextW(roleAll, 1, 0.08)))));
  const orgS = Math.round((vertical ? 30 : 24) * itemK);
  const nameIn = eOut(prog(t, 0.08 + v.delay(0), 0.6));
  const lineGo = eOut(prog(t, 0.5 + v.delay(1), 0.75));
  const roleIn = eOut(prog(t, 0.72 + v.delay(2), 0.6));
  const orgIn = eOut(prog(t, 0.92 + v.delay(3), 0.6));
  const a = cl(t / 0.45) * (1 - out);
  const sway = Math.sin((t / 14 + v.phase) * Math.PI * 2) * v.swayDir * v.swayK;
  const rule = Math.max(1.5, v.rule);
  const shadow = carrier === "plate" ? "none" : `0 1px 6px rgba(${c.wash},.7)`;
  const plated = carrier === "plate";
  const roleW = proTextW(role, roleS, 0.08), orgW = proTextW(org, orgS, 0.06);
  const mask = (text: string, font2: string, color: string, inK: number, axis: "x" | "y", extra?: CSSProperties) => text ? (
    <div className="pro-mask-line" style={{ font: font2, color, ...extra }}>
      <div style={{ transform: axis === "x" ? `translateX(${f2((inK - 1) * 104)}%)` : `translateY(${f2((1 - inK) * 104)}%)` }}>{text}</div>
    </div>
  ) : null;

  let inner;
  let patch: CSSProperties | null = null;
  if (layout === "tab") {
    const nameS = Math.round(Math.min((vertical ? 66 : 56) * titleK, (vertical ? 640 : 460) / Math.max(1, name.length)));
    const nameBoxW = proTextW(name, nameS, 0.05) + 56;
    const roleRow = [role, org].filter(Boolean).join("  ·  ");
    const roleBoxW = proTextW(roleRow, roleS, 0.08) + 56;
    const h1 = Math.round(nameS * 1.5), h2 = Math.round(roleS * 1.75);
    const hasRole = !!roleRow;
    const openA = eSoft(prog(t, 0.08 + v.delay(0), 0.55));
    const flip = eOut(prog(t, 0.55 + v.delay(1), 0.6));
    const alpha = material === "sheer" ? 0.7 : material === "hairline" ? 0.5 : 0.88;
    inner = (
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: x0, top: yB - h1 - (hasRole ? h2 : 0), width: Math.max(nameBoxW, roleBoxW), color: c.ink, opacity: f2(1 - out), transformStyle: "preserve-3d", transformOrigin: "0% 100%", transform: `translateZ(${f2(out * -180)}px) rotateY(${f2(vertical ? 0 : 7 + sway * 1.4)}deg)` }}>
        <div style={{ position: "relative", height: h1, width: nameBoxW * openA, overflow: "hidden", background: c.solid, boxShadow: `inset 6px 0 0 ${c.pop}`, ...shapeCss(shape === "bevel" ? "square" : shape, 8) }}>
          <div style={{ position: "absolute", left: 28, top: 0, font: `600 ${nameS}px/${h1}px ${font}`, color: carrier === "fog" ? c.onAcc : c.ink, letterSpacing: "0.05em", whiteSpace: "nowrap", opacity: f2(cl((t - 0.28) / 0.25)) }}>{name}</div>
        </div>
        {hasRole && (
          <div style={{ position: "relative", height: h2, width: roleBoxW, overflow: "hidden", marginLeft: vertical ? 0 : 18, background: `rgba(${c.wash},${f2(alpha)})`, boxShadow: material === "hairline" ? `inset 0 0 0 1.5px ${c.line}` : undefined, transformOrigin: "50% 0%", transform: `rotateX(${f2((1 - flip) * -88)}deg)`, opacity: f2(cl(flip * 4)), ...shapeCss(shape === "bevel" ? "square" : shape, 8) }}>
            <div style={{ position: "absolute", left: 28, top: 0, font: `400 ${roleS}px/${h2}px ${SANS}`, color: c.ink, letterSpacing: "0.08em", whiteSpace: "nowrap" }}>{roleRow}</div>
          </div>
        )}
      </div>
    );
  } else if (layout === "center") {
    const nameS = Math.round(Math.min((vertical ? 68 : 54) * titleK, (vertical ? 760 : 700) / Math.max(1, name.length)));
    const under = [role, org].filter(Boolean).join("  ·  ");
    const span = Math.max(proTextW(name, nameS, 0.12), proTextW(under, roleS, 0.08)) + 80;
    const lineW = span * lineGo * (1 - out);
    const nh = Math.round(nameS * 1.3), uh = Math.round(roleS * 1.5);
    const top = yB - nh - (under ? uh + 18 : 8);
    patch = { left: stage.w / 2 - span / 2 - 120, top: top - 4, width: span + 240, height: yB - top + 40 };
    inner = (
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: 0, top, width: stage.w, color: c.ink, textAlign: "center", opacity: f2(1 - out), textShadow: shadow, transformStyle: "preserve-3d", transformOrigin: "50% 100%", transform: `translateZ(${f2(out * -180)}px) rotateX(${f2(sway * 1.2)}deg)` }}>
        {mask(name, `600 ${nameS}px/${nh}px ${font}`, c.ink, nameIn, "y", { letterSpacing: "0.12em", transform: `translateZ(${f2((1 - nameIn) * -120)}px)` })}
        <div style={{ height: rule, width: lineW, margin: "6px auto 0", background: c.pop }} />
        {under && mask(under, `400 ${roleS}px/${uh}px ${SANS}`, c.sub, roleIn, "y", { letterSpacing: "0.08em", marginTop: 10 })}
      </div>
    );
  } else {
    const nameS = Math.round(Math.min((vertical ? 80 : 68) * titleK, (vertical ? 420 : 380) / Math.max(1, name.length)));
    const nameW = proTextW(name, nameS, 0.06);
    const nh = Math.round(nameS * 1.3);
    const room = Math.max(roleW, orgW, 80) + 34;
    const lineW = room * lineGo * (1 - out * 0.6);
    const top = yB - nh;
    const lineY = Math.round(nh * 0.58);
    patch = { left: Math.max(0, x0 - 90), top: top - 14, width: nameW + room + 200, height: nh + 44 };
    inner = (
      <div className="pro-world" data-drag-x="offsetX" data-drag-y="offsetY" style={{ left: x0, top, width: nameW + room + 30, height: nh, color: c.ink, opacity: f2(1 - out), textShadow: shadow, transformStyle: "preserve-3d", transformOrigin: "0% 100%", transform: `translateZ(${f2(out * -180)}px) rotateY(${f2(vertical ? 0 : 9 + sway * 1.5)}deg)` }}>
        <div style={{ position: "absolute", left: 0, top: 0, ...{} }}>
          {mask(name, `600 ${nameS}px/${nh}px ${font}`, c.ink, nameIn, "y", { letterSpacing: "0.06em", transform: `translateZ(${f2(40 + (1 - nameIn) * -160)}px)` })}
        </div>
        <div style={{ position: "absolute", left: nameW + 18, top: lineY, width: lineW, height: rule, background: c.pop, transform: `translateZ(10px)` }} />
        <div style={{ position: "absolute", left: nameW + 22, bottom: nh - lineY + 4 }}>
          {mask(role, `500 ${roleS}px/1.3 ${SANS}`, c.ink, roleIn, "x", { letterSpacing: "0.08em" })}
        </div>
        <div style={{ position: "absolute", left: nameW + 22, top: lineY + rule + 4 }}>
          {mask(org, `400 ${orgS}px/1.3 ${SANS}`, c.sub, orgIn, "y", { letterSpacing: "0.06em" })}
        </div>
      </div>
    );
  }
  const under: ReactNode = patch && (plated ? (
    <div style={{ position: "absolute", left: (patch.left as number) + 70, top: (patch.top as number) + 34, width: (patch.width as number) - 170, height: Math.min((patch.height as number) - 58, yB + 6 - ((patch.top as number) + 34)), ...fillCss(material, c.solid, c.line), ...shapeCss(shape, 12), outline: "none", opacity: f2(a) }} />
  ) : (
    <div style={{ position: "absolute", ...patch, background: `radial-gradient(closest-side,rgba(${c.wash},${f2(0.62 * a)}) 40%,rgba(${c.wash},0))` }} />
  ));
  return (
    <ProField vars={offsetVars(params)} land="1.4" fill={c.wash} wash="none" perspective={1500} origin={layout === "center" ? "50% 80%" : "10% 80%"}>
      {under}
      {inner}
    </ProField>
  );
}

export const proNameplateDef: EffectDef<ProNameplateParams> = {
  id: "pro-nameplate",
  fn: "person",
  addedAt: "2026-11-01",
  name: "ProNameplate",
  description: "下方名牌 · 姓名先出,细线从姓名尾巴拉出来,头衔骑在线上跟着走出来,不压字幕区",
  tags: ["逐条落位", "生长描画"],
  selfPosition: true,
  vTier: "still",

  selfExit: true,
  demo: { role: "执业律师", org: "某某律师事务所" },
  defaults: {
    name: "张明远",
    role: "",
    org: "",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "姓名后横拉一根线", value: "rule" }, { label: "两块错开的色条", value: "tab" }, { label: "居中在下巴下", value: "center" }]),
    { key: "name", label: "姓名", type: "text" },
    { key: "role", label: "头衔(可空)", type: "text" },
    { key: "org", label: "机构(可空)", type: "text" },
    ...OFFSET_CONTROLS,
  ],
  Component: ProNameplate,
};
