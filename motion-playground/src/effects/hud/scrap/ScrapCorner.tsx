import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { camFlip, cl, holdsOf, eIn, eOut, f2, flowRows, frameControls, HAND_CONTROL, HandText, KIT_CONTROLS, KIT_DEFAULTS, polyCss, prog, resolveKit, ScrapBlock, ScrapStage, useScrapClock, type ScrapHand } from "./kit";
import { chapterAt, parseChapters, persistEnv, PERSIST_FIELDS } from "./persist";

export interface ScrapCornerParams extends Record<string, unknown> {
  hand: ScrapHand;
  items: string;
  label: string;
  current: number;
  /** 版式:撕页本 / 胶带纸片(没有厚度,换段时被揭走) */
  layout: "pad" | "slip";
  position: "left" | "right";
  /** 外观:硬卡索引卡 / 折角便签 / 层叠纸 / 旧撕边纸 */
  skin: "card" | "curl" | "layer" | "torn";
  titleSize: number;
  __start?: number;
  __end?: number;
}

/** 一本贴在角上的撕页小本:讲完一段撕掉一页,本子肉眼可见地变薄 */
function ScrapCorner({ params, playToken }: EffectProps<ScrapCornerParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const list = parseChapters(params.items, D);
  const idx = chapterAt(list, t, params.current);
  if (!list.length || idx < 0) return null;
  const pad = params.layout !== "slip";
  const ts = (Number(params.titleSize) || 100) / 100;
  const skin = params.skin === "torn" ? "" : String(params.skin || "card");
  const side = skin === "curl" || skin === "layer"; // 大数字在左,字在右
  const W = (v ? 340 : 390) + (side ? (v ? 100 : 120) : 0);
  const label = String(params.label ?? "").trim();
  // 纸的高度按最长那章定,整片不跳;短章名不留一大片空纸
  // 竖版上沿紧贴额头,字小一号、最多两行
  const nameFs = (v ? 34 : 42) * ts, nameRows = v ? 2 : 3;
  const flowOf = (name: string) => flowRows([name], W - 44 - (side ? (v ? 100 : 120) : 0), nameRows * nameFs * 1.22, nameFs, 28, 1.22);
  const rowsMax = Math.max(...list.map((c) => { const f = flowOf(c.name); return f.blocks[0].length * f.fs * 1.22; }));
  const H = Math.round(rowsMax + (skin ? (v ? 96 : 104) : label ? 82 : 52));
  const baseY = v ? 170 : 54;
  const xAt = (r: boolean) => (r ? stage.w - W - (v ? 170 : 56) : v ? 36 : 56);
  // 同屏有不让的块(比如尺子):落到它下面,不叠
  const Y = holdsOf(params).reduce((y, r) => (r.y < y + H && y < r.y + r.h && r.y < stage.h / 2 ? r.y + r.h + 26 : y), baseY);
  // 同屏有运镜窗:常驻层不跟内容卡抢地方,换到另一个角;两个角都压窗(竖版)就贴在窗角上
  const want = params.position === "right";
  const flip = camFlip(params, (hit) => (hit({ x: xAt(want), y: Y, w: W, h: H }) && !hit({ x: xAt(!want), y: Y, w: W, h: H }) ? !want : want));
  const right = flip.v;
  const X = xAt(right);
  const env = persistEnv(list, t, D) * flip.k;
  const sheet = (i: number, k: number, peel = 0) => {
    const inW = W - 44;
    void inW;
    const f = flowOf(list[i].name);
    return (
      <div key={i} className="skb-cn-sheet" style={{ height: H, clipPath: polyCss(kit.tornRect(W, H, 12 + i * 3, 2, 12)), opacity: peel ? f2(1 - cl((peel - 0.55) / 0.45)) : 1, transformOrigin: right ? "100% 0" : "0 0", transform: peel ? `rotate(${f2((right ? 1 : -1) * peel * 24)}deg) translateY(${f2(peel * peel * 90)}px)` : undefined }}>
        <div className="skb-cn-perf" />
        {label && <div className="skb-cn-label">{label}</div>}
        <div className="skb-cn-name" style={{ fontSize: f.fs }}>
          {f.blocks[0].map((row, j) => <div key={j}><HandText text={row} t={k} at={0} step={0.03} rise={6} /></div>)}
        </div>
        <div className="skb-cn-no">{i + 1}/{list.length}</div>
      </div>
    );
  };
  const no = (i: number) => String(i + 1).padStart(2, "0");
  const nameOf = (i: number, k: number) => {
    const f = flowOf(list[i].name);
    return (
      <div className="skb-cn2-name" style={{ fontSize: f.fs }}>
        {f.blocks[0].map((row, j) => <div key={j}><HandText text={row} t={k} at={0} step={0.03} rise={6} /></div>)}
      </div>
    );
  };
  const dots = (i: number) => <span className="skb-cn2-dots">{list.map((_, j) => <i key={j} data-on={j === i ? "2" : j < i ? "1" : undefined} />)}</span>;
  // A 硬卡索引卡:厚卡纸、顶上两只活页环,换章时这张绕顶边翻上去
  const cardSheet = (i: number, k: number, peel = 0) => (
    <div key={i} className="skb-cn2 skb-cn2-card" style={{ height: H, transformOrigin: "50% 0", transform: peel ? `perspective(900px) rotateX(${f2(-eIn(peel) * 120)}deg)` : undefined, opacity: peel ? f2(1 - cl((peel - 0.75) / 0.25)) : 1 }}>
      <div className="skb-cn2-head"><b>{no(i)}</b>{label && <span>{label}</span>}{dots(i)}</div>
      {nameOf(i, k)}
      <i className="skb-cn2-shade" style={{ opacity: f2(peel * 0.6) }} />
    </div>
  );
  // B 折角便签:右下角折起一个角,换章时这个角越掀越大,整页掀走
  const curlSheet = (i: number, k: number, peel = 0) => {
    const c = 38 + eIn(peel) * Math.max(W, H) * 1.25;
    const vis = polyCss([[0, 0], [W, 0], [W, H - c], [W - c, H], [0, H]]);
    return (
      <div key={i} className="skb-cn2-curlwrap" style={{ height: H, opacity: peel ? f2(1 - cl((peel - 0.7) / 0.3)) : 1, transform: peel ? `translate(${f2(-peel * 30)}px,${f2(-peel * 20)}px) rotate(${f2(-peel * 6)}deg)` : undefined }}>
        <div className="skb-cn2 skb-cn2-curl" style={{ height: H, clipPath: vis }}>
          <div className="skb-cn2-big">{no(i)}</div>
          <div className="skb-cn2-side">{label && <span className="skb-cn2-lab">{label}</span>}{nameOf(i, k)}</div>
        </div>
        <svg className="skb-cn2-flap" width={W} height={H} aria-hidden>
          <defs><linearGradient id={`cf${i}`} x1={W - c} y1={H - c} x2={W - c / 2} y2={H - c / 2} gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="var(--skb-card)" /><stop offset="1" stopColor="color-mix(in srgb, var(--skb-card) 78%, #000)" /></linearGradient></defs>
          <polygon points={`${W},${H - c} ${W - c},${H} ${W - c},${H - c}`} fill={`url(#cf${i})`} />
        </svg>
      </div>
    );
  };
  // C 层叠纸:三层彩纸错开叠出厚度,数字压成凹字,换章时顶层整张滑走
  const layerSheet = (i: number, k: number, peel = 0) => (
    <div key={i} className="skb-cn2-layers" style={{ height: H, transform: peel ? `translate(${f2(eIn(peel) * (right ? 1 : -1) * (W + 120))}px,${f2(-peel * 30)}px) rotate(${f2((right ? 1 : -1) * peel * 10)}deg)` : undefined }}>
      <div className="skb-cn2 skb-cn2-layer" style={{ height: H }}>
        <div className="skb-cn2-deb" style={{ color: kit.accent }}>{no(i)}</div>
        <div className="skb-cn2-side">{label && <span className="skb-cn2-lab">{label}</span>}{nameOf(i, k)}{dots(i)}</div>
      </div>
    </div>
  );
  const draw = skin === "card" ? cardSheet : skin === "curl" ? curlSheet : skin === "layer" ? layerSheet : sheet;
  // 上一页:切章后 0.42 秒内被撕走
  const s = list[idx].start;
  const fixed = Number(params.current) >= 1;
  const dt = fixed ? 9 : t - s;
  const peel = idx > 0 ? (skin ? prog(dt, 0, 0.55) : eIn(prog(dt, 0, 0.42))) : 1;
  const left = list.length - 1 - idx;
  const thick = pad && skin !== "layer" ? Math.min(6, left) : 0;
  return (
    <ScrapStage kit={kit} lands="0.36" className="skb-cn" style={kit.sheetVars}>
      <div style={{ position: "absolute", inset: 0, zIndex: 8, pointerEvents: "none" }}>
        <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={H + 40} avoid={false}>
          <div style={{ position: "absolute", inset: 0, opacity: f2(cl(env * 2)), transform: `translateY(${f2((1 - eOut(env)) * -40)}px) rotate(${f2(kit.rot(right ? 1.4 : -1.4, 1, 1.5))}deg)` }}>
            {/* 本子的厚度:还剩几页就露几道纸边 */}
            {Array.from({ length: thick }, (_, i) => <i key={i} className={skin ? "skb-cn2-edge" : "skb-cn-edge"} style={{ top: H - 6 + i * 6, left: 3 + i * 0.5, right: 3 + i * 0.5, opacity: 1 - i * 0.12 }} />)}
            {draw(idx, Math.max(0, dt - 0.08) + (fixed ? 9 : 0))}
            {idx > 0 && peel < 1 && draw(idx - 1, 9, peel + 0.001)}
            {skin === "layer" && <><i className="skb-cn2-ply" style={{ top: 14, left: 14, right: -14, height: H, zIndex: -1, background: kit.accent3 }} /><i className="skb-cn2-ply" style={{ top: 7, left: 7, right: -7, height: H, zIndex: -1, background: kit.accent }} /></>}
            {skin === "card" && <><i className="skb-cn2-ring" style={{ left: "22%" }} /><i className="skb-cn2-ring" style={{ right: "22%" }} /></>}
            {!pad && <i className="skb-tape skb-cn-tape" style={{ transform: `rotate(${f2(kit.rot(-4, 2, 3))}deg)` }} />}
          </div>
        </ScrapBlock>
      </div>
    </ScrapStage>
  );
}

export const scrapCornerDef: EffectDef<ScrapCornerParams> = {
  id: "scrap-corner",
  hideControls: ["kAccent", "kDisplay", "kTexture"],
  addedAt: "2026-11-01",
  name: "ScrapCorner",
  description: "撕页小本 · 角上常驻一本便签,讲到哪段写哪段,换段撕掉一页,本子越撕越薄",
  tags: ["翻转轮换"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "persistent",
  demo: { label: "这期在讲" },
  defaults: { ...KIT_DEFAULTS, hand: "", items: "第一段,0|第二段,6|第三段,12", label: "", current: 0, layout: "pad", position: "left", skin: "card", titleSize: 100 },
  controls: [
    ...PERSIST_FIELDS,
    { key: "layout", label: "版式", type: "select", options: [{ label: "撕页小本", value: "pad" }, { label: "胶带纸片", value: "slip" }] },
    { key: "position", label: "放哪个角", type: "select", options: [{ label: "左上", value: "left" }, { label: "右上", value: "right" }] },
    { key: "skin", label: "外观", type: "select", options: [{ label: "硬卡索引卡", value: "card" }, { label: "折角便签", value: "curl" }, { label: "层叠纸", value: "layer" }, { label: "撕边纸(旧)", value: "torn" }] },
    { key: "titleSize", label: "字大小", type: "range", min: 70, max: 140, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapCorner,
};
