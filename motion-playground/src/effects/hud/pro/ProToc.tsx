// 落位滑竿的 --hud-ox / --hud-oy / --hud-scale 由 .pro-lens 消费
import type { EffectDef, EffectProps } from "../../types";
import { useStageRatio } from "../../../stage";
import { OFFSET_CONTROLS, OFFSET_DEFAULTS, offsetVars } from "../accent";
import { NUM, ProBand, ProLabel, ProPlate, ProSpace, SANS, SIDE_CONTROL, depth, eInOut, eOut, f2, prog, proControls, proDefaults, proItems, proPalette, shapeCss, titleFont, usePro, type ProCommon, type ProSide } from "./libraryKit";

export interface ProTocParams extends ProCommon {
  side: ProSide;
  /** 约定内容:当前章名(可空,空时看下面的序号)、小标题 */
  title: string;
  label: string;
  /** 这张卡自己的:整份目录,用 | 隔开;现在讲到第几章,从 1 数 */
  items: string;
  current: number;
  barStyle: "solid" | "line";
  density: "roomy" | "tight";
  numbers: "on" | "off";
  offsetX?: number;
  offsetY?: number;
}

const LAYOUTS = ["list", "focus", "rail"] as const;


/** title 优先:目录里有这一章就定位过去;没有也不顶替目录里的项(那样内容就丢了),当标题写在目录上面。目录也空时,目录就是这一章 */
function resolve(params: ProTocParams) {
  const items = proItems(params.items, 7).map((p) => p[0]);
  const title = (params.title ?? "").trim();
  if (!items.length) return { items: title ? [title] : [], cur: 0, head: "" };
  const pick = Math.min(items.length, Math.max(1, Math.round(Number(params.current) || 1))) - 1;
  if (!title) return { items, cur: pick, head: "" };
  const found = items.indexOf(title);
  if (found >= 0) return { items, cur: found, head: "" };
  return { items, cur: pick, head: title };
}

/**
 * 目录定位:整份目录先从深处到位,一块实心定位条滑到当前章,盖到哪哪行反色。
 * 版式:整份竖排 / 只放大当前章、前后章作注 / 通栏横排。
 */
function ProToc({ params, playToken }: EffectProps<ProTocParams>) {
  const vertical = useStageRatio() === "v";
  const k = usePro(params, "pro-toc", LAYOUTS, playToken);
  const { t, look, carrier, material, shape, layout, v, titleK, itemK } = k;
  const out = eOut(k.exit(0.75));
  const c = proPalette(carrier, look);
  const solidBar = params.barStyle !== "line";
  const tight = params.density === "tight";
  const showNum = params.numbers !== "off";
  const { items, cur, head } = resolve(params);
  const side = params.side ?? "right";
  const n = items.length;
  const maxLen = Math.max(1, ...items.map((s) => s.length));
  const rowH = Math.round((vertical ? (n > 5 ? 104 : 130) : n > 5 ? 82 : 104) * (tight ? 0.8 : 1) * itemK);
  const font = Math.floor(Math.min((vertical ? 68 : 54) * titleK, (showNum ? (vertical ? 730 : 372) : (vertical ? 820 : 440)) / maxLen));
  const barAt = 0.5 + n * 0.1 + v.delay(1);
  const move = prog(t, barAt + 0.15, 0.55 + cur * 0.16);
  const stretch = Math.sin(move * Math.PI) * rowH * 0.28;
  const barIn = eOut(prog(t, barAt, 0.4));
  const settled = eInOut(prog(t, barAt + 0.7 + cur * 0.16, 0.6));
  const front = carrier === "plate" ? 60 : 0;
  const barInk = c.onPop;
  const plate = carrier === "plate" && <ProPlate t={t} out={out} color={c.solid} line={c.acc} material={material} shape={shape} />;
  const label = <ProLabel text={[params.label, head].filter(Boolean).join(" · ")} shape={shape} color={c.acc} ink={c.onAcc} tracking={v.tracking + 0.04} font={`500 ${Math.round((vertical ? 34 : 28) * itemK)}px ${SANS}`} style={{ marginBottom: 26, ...depth(t, 0.25, front, out) }} />;
  const numText = (i: number) => String(i + 1).padStart(2, "0");
  const land = f2(barAt + 0.7 + cur * 0.16);

  if (layout === "rail") {
    const each = 100 / Math.max(1, n);
    const x = cur * each * eInOut(move);
    return (
      <ProBand t={t} out={out} carrier={carrier} vars={offsetVars(params)} look={look} v={v} land={land}>
        {plate}
        {label}
        {vertical ? (
          <div style={{ position: "relative", transformStyle: "preserve-3d", paddingLeft: 44 }}>
            <div style={{ position: "absolute", left: 8, top: 0, bottom: 0, width: v.rule, background: c.line, opacity: f2(1 - out) }} />
            <div style={{ position: "absolute", left: 3, top: `${f2(cur * each * eInOut(move))}%`, height: `${f2(each)}%`, width: 10 + v.rule, background: c.pop, opacity: f2(barIn * (1 - out)), ...shapeCss(shape, 6) }} />
            {items.map((text, i) => (
              <div key={i} style={{ height: rowH * 0.9, display: "flex", alignItems: "center", gap: 20, whiteSpace: "nowrap", color: i === cur ? c.ink : c.sub, ...depth(t, 0.35 + i * 0.08, front, out, i === cur ? 1 : 1 - settled * 0.45) }}>
                {showNum && <span style={{ font: `400 ${Math.round(34 * itemK)}px ${NUM}`, fontVariantNumeric: "lining-nums" }}>{numText(i)}</span>}
                <span style={{ font: `500 ${font}px/1.2 ${titleFont(look)}` }}>{text}</span>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ position: "relative", transformStyle: "preserve-3d" }}>
            <div style={{ display: "flex", transformStyle: "preserve-3d" }}>
              {items.map((text, i) => {
                const d = depth(t, 0.35 + i * 0.08, front, out, i === cur ? 1 : 1 - settled * 0.45);
                return (
                  <div key={i} style={{ width: `${each}%`, paddingBottom: 24, paddingRight: 24, color: i === cur ? c.ink : c.sub, ...d }}>
                    {showNum && <div style={{ font: `400 ${Math.round(30 * itemK)}px ${NUM}`, fontVariantNumeric: "lining-nums", color: c.acc, marginBottom: 10 }}>{numText(i)}</div>}
                    <div style={{ font: `500 ${Math.floor(Math.min(46 * titleK, ((1700 / Math.max(1, n)) - 30) / maxLen))}px/1.25 ${titleFont(look)}`, whiteSpace: "nowrap" }}>{text}</div>
                  </div>
                );
              })}
            </div>
            <div style={{ position: "relative", height: 6, transform: `translateZ(${front}px)`, opacity: f2(1 - out) }}>
              <div style={{ position: "absolute", left: 0, right: 0, top: 3, height: v.rule, background: c.line }} />
              <div style={{ position: "absolute", left: `${f2(x)}%`, width: `calc(${f2(each)}% - 24px)`, top: 0, height: 7, background: c.pop, opacity: f2(barIn * (1 - out)), ...shapeCss(shape, 4) }} />
            </div>
          </div>
        )}
      </ProBand>
    );
  }

  if (layout === "focus") {
    const size = Math.floor(Math.min((vertical ? 108 : 92) * titleK, (vertical ? 860 : 480) / Math.max(1, items[cur]?.length ?? 1)));
    const near = (i: number, at: number) => items[i] && (
      <div style={{ font: `400 ${Math.round((vertical ? 40 : 32) * itemK)}px/1.4 ${SANS}`, color: c.sub, whiteSpace: "nowrap", ...depth(t, at, front - 60, out, 0.62) }}>
        {showNum && <span style={{ fontFamily: NUM, fontVariantNumeric: "lining-nums", marginRight: 16 }}>{numText(i)}</span>}
        {items[i]}
      </div>
    );
    return (
      <ProSpace look={look} v={v} t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} land="1.4">
        {plate}
        {label}
        {near(cur - 1, 0.35)}
        <div style={{ display: "flex", alignItems: "baseline", gap: 22, margin: "40px 0 30px", borderTop: `${v.rule}px solid ${c.pop}`, borderBottom: `${v.rule}px solid ${c.pop}`, padding: "22px 0", ...depth(t, 0.5, front + 40, out) }}>
          {showNum && <span style={{ font: `400 ${Math.round(size * 0.7)}px ${NUM}`, fontVariantNumeric: "lining-nums", color: c.pop }}>{numText(cur)}</span>}
          <span style={{ font: `600 ${size}px/1.2 ${titleFont(look)}`, whiteSpace: "nowrap" }}>{items[cur]}</span>
        </div>
        {near(cur + 1, 0.65)}
      </ProSpace>
    );
  }

  const y = cur * rowH * eInOut(move);
  const barH = rowH - 10 + stretch;
  const top = y + 5 - stretch / 2;
  const row = (text: string, i: number) => (
    <>
      {showNum && <span style={{ font: `400 ${Math.round((vertical ? 36 : 30) * itemK)}px ${NUM}`, fontVariantNumeric: "lining-nums", width: vertical ? 70 : 58, flex: "none" }}>{numText(i)}</span>}
      <span style={{ font: `500 ${font}px/1.2 ${titleFont(look)}` }}>{text}</span>
    </>
  );
  return (
    <ProSpace look={look} v={v} t={t} out={out} carrier={carrier} side={side} vars={offsetVars(params)} land={land}>
      {plate}
      {label}
      <div style={{ position: "relative", height: rowH * n, transformStyle: "preserve-3d" }}>
        {items.map((text, i) => {
          const away = i === cur ? 0 : settled;
          const d = depth(t, 0.35 + i * 0.1, front - away * 60, out, i === cur ? 1 - settled : 1 - away * 0.34);
          return (
            <div key={i} className="pro-toc-row" style={{ top: i * rowH, height: rowH, paddingLeft: 18, color: c.ink, ...d }}>
              {row(text, i)}
            </div>
          );
        })}
        {/* 定位条浮在目录前面,里面放一份反色的目录,露出来的部分正好是条盖住的那行 */}
        <div
          style={{
            position: "absolute", left: 0, right: 0, top: 0, height: rowH * n, overflow: "visible",
            transform: `translateZ(${f2(front + 36 + settled * 40)}px) translateX(${f2(settled * (side === "left" ? 14 : -14))}px)`,
            clipPath: `inset(${f2(top)}px ${f2((1 - barIn) * 100)}% ${f2(rowH * n - top - barH)}px 0${shape === "soft" ? " round 14px" : ""})`,
            opacity: f2(1 - out),
            background: solidBar ? c.pop : "none",
            color: solidBar ? barInk : c.acc,
          }}
        >
          {items.map((text, i) => (
            <div key={i} className="pro-toc-row" style={{ top: i * rowH, height: rowH, paddingLeft: 18 }}>{row(text, i)}</div>
          ))}
          {!solidBar && <div style={{ position: "absolute", left: 0, right: 0, top: top + barH - 3, height: 3, background: c.pop }} />}
        </div>
      </div>
    </ProSpace>
  );
}

export const proTocDef: EffectDef<ProTocParams> = {
  id: "pro-toc",
  fn: "chapter",
  addedAt: "2026-11-01",
  name: "ProToc",
  description: "目录定位 · 整份目录出现,实心定位条滑到当前章并反色,其余退后变淡",
  tags: ["逐条落位", "3D 浮屏"],
  selfPosition: true,
  vTier: "half",

  selfExit: true,
  demo: { label: "本期目录", items: "先讲第一件事|再讲第二件事|最容易错的地方|到底该怎么办" },
  defaults: {
    side: "left",
    title: "",
    label: "",
    items: "",
    current: 3,
    barStyle: "solid",
    density: "roomy",
    numbers: "on",
    ...proDefaults("carrier"),
    ...OFFSET_DEFAULTS,
  },
  controls: [
    ...proControls("carrier", [{ label: "整份竖排", value: "list" }, { label: "只放大当前章", value: "focus" }, { label: "通栏横排", value: "rail" }]),
    SIDE_CONTROL,
    { key: "barStyle", label: "定位条样式", type: "select", options: [{ label: "实心反色", value: "solid" }, { label: "细线下划", value: "line" }] },
    { key: "density", label: "疏密", type: "select", options: [{ label: "疏", value: "roomy" }, { label: "密", value: "tight" }] },
    { key: "numbers", label: "章节编号", type: "select", options: [{ label: "显示", value: "on" }, { label: "不显示", value: "off" }] },
    { key: "label", label: "小标题", type: "text" },
    { key: "title", label: "当前章名(目录里有就定位过去,没有就写成目录上方的标题,不顶替任何一项)", type: "text" },
    { key: "items", label: "目录(用 | 隔开,最多 7 章)", type: "textarea", rows: 4 },
    { key: "current", label: "现在讲到第几章", type: "range", min: 1, max: 7, step: 1 },
    ...OFFSET_CONTROLS,
  ],
  Component: ProToc,
};
