import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { clipEm, colorControl, eIn, emW, eOut, f2, frameControls, HAND_CONTROL, holdsOf, KIT_CONTROLS, KIT_DEFAULTS, mediaControl, prog, resolveKit, ScrapBlock, ScrapStage, sideFlip, Stroke, useScrapClock, type ScrapHand } from "./kit";

export interface ScrapBadgeParams extends Record<string, unknown> {
  hand: ScrapHand;
  name: string;
  role: string;
  org: string;
  img: string;
  /** 版式:票根滑进来 / 挂绳证件从顶上垂下来 */
  layout: "ticket" | "tag";
  position: "left" | "right";
  color: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

/** 票根外形:上下一对半圆缺口,打孔后多一个圆洞(evenodd 挖穿,透出后面的画面) */
const ticketPath = (w: number, h: number, stub: number, hole: { x: number; y: number; r: number } | null) => {
  const n = 15;
  const outer = `M0 0H${stub - n}A${n} ${n} 0 0 0 ${stub + n} 0H${w}V${h}H${stub + n}A${n} ${n} 0 0 0 ${stub - n} ${h}H0Z`;
  return hole ? `${outer}M${f2(hole.x - hole.r)} ${f2(hole.y)}a${f2(hole.r)} ${f2(hole.r)} 0 1 0 ${f2(hole.r * 2)} 0a${f2(hole.r)} ${f2(hole.r)} 0 1 0 ${f2(-hole.r * 2)} 0Z` : outer;
};

/** 手写证件:票根滑进来,检票钳「咔」地打一个真的孔,纸屑掉下去,名字现写在横线上,头衔跟着填;第三方身份,不指向出镜的人 */
function ScrapBadge({ params, playToken }: EffectProps<ScrapBadgeParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const { t, D } = useScrapClock(params, playToken);
  const tag = params.layout === "tag";
  const wantRight = !v && params.position !== "left";
  const ts = (Number(params.titleSize) || 100) / 100, is = (Number(params.itemSize) || 100) / 100;
  const name = String(params.name ?? "").trim(), role = String(params.role ?? "").trim(), org = String(params.org ?? "").trim();
  const hasImg = !!params.img;
  const photoW = hasImg ? (tag ? (v ? 120 : 150) : v ? 96 : 128) : 0;
  // 带照片的票根加宽,名字的地方不被照片吃掉
  const W = tag ? (v ? 500 : 440) : (v ? 760 : 540) + (hasImg ? photoW + 14 : 0);
  const stub = tag ? 0 : v ? 92 : 104;
  const innerX = stub + 26;
  const innerW = W - innerX - 24 - (hasImg && !(tag && !v) ? photoW + 14 : 0);
  const roleBase = (v ? 30 : 36) * is, nameBase = (tag ? (v ? 56 : 66) : v ? 58 : 72) * ts;
  const orgInStub = !tag && !v && !!org;
  // 竖版票根矮,机构跟在头衔后面,不竖排
  const roleLine = !tag && v && org ? [role, org].filter(Boolean).join(" · ") : role;
  const nameFs = Math.max(30, Math.min(nameBase, innerW / Math.max(1, emW(name) * 1.1)));
  const shownName = clipEm(name, innerW / (nameFs * 1.1));
  const roleFs = Math.max(26, Math.min(roleBase, innerW / Math.max(1, emW(roleLine) * 1.08)));
  const shownRole = clipEm(roleLine, innerW / (roleFs * 1.08));
  const ticketH = v ? 150 : 230;
  const orgFs = Math.max(26, Math.min(28, (tag ? innerW : ticketH - 34) / Math.max(1, emW(org) * 1.06)));
  const shownOrg = clipEm(org, (tag ? innerW : ticketH - 34) / (orgFs * 1.06));
  // 横版挂绳证件的高度按内容算:照片、名字、横线、头衔、机构都放得下,不切
  const tagTextH = nameFs * 1.2 + 14 + (roleLine ? roleFs * 1.3 + 8 : 0) + (org ? orgFs * 1.3 : 0);
  const H = tag ? (v ? 180 : (hasImg ? photoW * 1.1 + 44 : 42) + tagTextH + 26) : ticketH;
  // 竖版票根下面是字幕的下面,靠左;和气泡同屏时气泡在上,票根在下,两张不碰
  // 竖版挂绳证件在上沿:同屏有贴上边的尺子就落到它下面
  const Y = tag ? (v ? holdsOf(params).reduce((y, r) => (r.y < y + H && y < r.y + r.h && r.y < stage.h / 2 ? r.y + r.h + 20 : y), 150) : 0) : v ? 1566 : 610;
  const cardTop = tag ? (v ? 0 : 150) : 0;
  const blockH = tag && !v ? cardTop + H : H;
  // 票根贴边滑进来:被运镜窗压住先换边
  const side = !tag && !v ? sideFlip(params, wantRight, (r) => ({ x: r ? stage.w - W - 72 : 72, y: Y, w: W, h: blockH })) : { v: wantRight, k: 1 };
  const right = side.v;
  const X = tag ? (v ? 40 : right ? stage.w - W - 80 : 80) : v ? 40 : right ? stage.w - W - 72 : 72;

  const slideEnd = 0.36;
  const punchAt = slideEnd + 0.08;
  const writeAt = punchAt + 0.14;
  const slide = eOut(prog(t, 0, slideEnd));
  const exR = Number.isFinite(D) ? prog(t, D - 0.36, D - 0.02) : 0;
  const ex = eIn(prog(exR, 0.22, 1));
  const windup = Math.sin(prog(exR, 0, 0.34) * Math.PI) * (1 - ex); // 退场先往里顿一下,像被人一把抽走
  const dirX = right || v && !tag ? (v ? -1 : 1) : -1;
  const offX = tag ? 0 : dirX * ((W + 120) * (1 - slide * side.k + ex) - windup * 26);
  const offY = tag ? -(Y + cardTop + H + 40) * (1 - slide + ex) + windup * 34 : 0;
  const tau = Math.max(0, t - slideEnd);
  const swing = tag ? kit.rot(5, 2, 1) * Math.exp(-2.2 * tau) * Math.cos(6.5 * tau) : 0;
  const kick = t >= punchAt ? Math.exp(-11 * (t - punchAt)) * Math.sin((t - punchAt) * 34) * 1.6 : 0;
  const punched = t >= punchAt;
  const hole = stub ? { x: stub / 2, y: 40, r: 15 } : { x: W / 2, y: 26, r: 13 };
  const chipT = Math.max(0, t - punchAt);
  const chipY = hole.y + 420 * chipT * chipT + 40 * chipT;
  const chipOp = punched ? 1 - prog(chipT, 0.42, 0.62) : 0;
  const writeK = eOut(prog(t, writeAt, writeAt + 0.42));
  const lineK = eOut(prog(t, writeAt + 0.3, writeAt + 0.52));
  const roleK = eOut(prog(t, writeAt + 0.32, writeAt + 0.58));
  const col = params.color || kit.sheet;
  const ink = kit.on(col);
  const path = ticketPath(W, H, stub, punched ? hole : null);
  const bars = Array.from({ length: Math.max(6, Math.round((H - 90) / 13)) }, (_, i) => ({ y: 62 + i * 13, w: 14 + kit.rnd(i * 1.3) * 26, h: 3 + Math.round(kit.rnd(i * 2.7) * 5) }));
  const accent = kit.readable(col, kit.accent, ink);

  return (
    <ScrapStage kit={kit} lands={f2(writeAt + 0.4)} className="skb-bdg">
      <ScrapBlock params={params} stage={stage} x={X} y={Y} w={W} h={blockH} edge={tag ? undefined : v ? "left" : right ? "right" : "left"} ways={v ? [] : tag ? ["shrink"] : ["shrink", "lift"]}>
        <div style={{ position: "absolute", inset: 0, transformOrigin: `${f2(W / 2)}px ${tag ? -Y : 0}px`, transform: `translate(${f2(offX)}px,${f2(offY)}px) rotate(${f2(swing + kit.rot(tag ? 0 : right ? -1.4 : 1.4, 1, 1.2) + kick + (tag ? ex * (right ? -14 : 14) : dirX * ex * 7))}deg)` }}>
          {tag && (
            <svg width={W} height={cardTop + 60} viewBox={`0 0 ${W} ${cardTop + 60}`} style={{ position: "absolute", left: 0, top: -Y, overflow: "visible", height: Y + cardTop + 60 }} aria-hidden>
              <g transform={`translate(0 ${Y})`}>
                <path d={`M${f2(W / 2 - 56)} ${-Y - 10}L${f2(W / 2)} ${f2(cardTop + 24)}L${f2(W / 2 + 56)} ${-Y - 10}`} fill="none" stroke="rgba(20,12,4,.35)" strokeWidth="24" transform="translate(4 6)" />
                <path d={`M${f2(W / 2 - 56)} ${-Y - 10}L${f2(W / 2)} ${f2(cardTop + 24)}L${f2(W / 2 + 56)} ${-Y - 10}`} fill="none" stroke={kit.accent} strokeWidth="22" />
              </g>
            </svg>
          )}
          <div style={{ position: "absolute", left: 0, top: cardTop, width: W, height: H, filter: "drop-shadow(0 8px 12px rgba(20,12,4,.42))" }}>
            <div style={{ position: "absolute", inset: 0, background: col, clipPath: `path(evenodd, "${path}")`, borderRadius: tag ? 14 : 0 }}>
              {stub > 0 && <>
                <i className="skb-bdg-stub" style={{ width: stub, background: `color-mix(in srgb, ${kit.accent} 26%, ${col})` }} />
                <svg width={stub} height={H} style={{ position: "absolute", left: 0, top: 0 }} aria-hidden>
                  {!orgInStub && bars.map((b, i) => <rect key={i} x={(stub - b.w) / 2} y={b.y} width={b.w} height={b.h} fill={ink} opacity=".72" />)}
                  <path d={`M${stub} 12V${H - 12}`} stroke={ink} strokeOpacity=".5" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
                </svg>
                {orgInStub && <div className="skb-bdg-org" style={{ left: 0, top: 62, width: stub, height: H - 72, fontSize: orgFs, color: ink }}>{shownOrg}</div>}
              </>}
              <div style={{ position: "absolute", left: innerX, right: hasImg && !(tag && !v) ? photoW + 30 : 24, top: tag && !v && hasImg ? photoW * 1.1 + 44 : tag ? 42 : 0, bottom: 0, color: ink, display: "flex", flexDirection: "column", justifyContent: "center" }}>
                <div className="skb-bdg-name" style={{ fontSize: nameFs, clipPath: `inset(-8px ${f2((1 - writeK) * 100)}% -8px -8px)` }}>{shownName}</div>
                <svg width="100%" height="10" style={{ display: "block", overflow: "visible" }} preserveAspectRatio="none" viewBox="0 0 400 10" aria-hidden>
                  <Stroke k={lineK} d="M0 5C100 2 240 8 400 4" style={{ fill: "none", stroke: accent, strokeWidth: 4, strokeLinecap: "round", vectorEffect: "non-scaling-stroke" }} />
                </svg>
                {roleLine && <div className="skb-bdg-role" style={{ fontSize: roleFs, marginTop: v ? 2 : 8, opacity: f2(roleK), transform: `translateY(${f2((1 - roleK) * 8)}px)` }}>{shownRole}</div>}
                {tag && org && <div className="skb-bdg-role" style={{ fontSize: orgFs, opacity: f2(roleK * 0.8) }}>{shownOrg}</div>}
              </div>
              {hasImg && <div className="skb-bdg-photo" style={tag && !v ? { left: (W - photoW) / 2, top: 42, width: photoW, height: photoW * 1.1 } : { right: 14, top: 14, width: photoW, height: H - 28 }}><MediaImg src={params.img} tStart={params.__start} /></div>}
            </div>
          </div>
          {punched && chipOp > 0 && (
            <div className="skb-bdg-chip" style={{ left: hole.x - hole.r, top: cardTop + chipY - hole.r, width: hole.r * 2, height: hole.r * 2, background: col, opacity: f2(chipOp), transform: `rotate(${f2(chipT * 340)}deg) scale(${f2(1 - chipT * 0.3)})` }} />
          )}
        </div>
      </ScrapBlock>
    </ScrapStage>
  );
}

export const scrapBadgeDef: EffectDef<ScrapBadgeParams> = {
  id: "scrap-badge",
  hideControls: ["kInk", "kDisplay", "kTexture", "kShape", "kEdge"],
  addedAt: "2026-11-02",
  name: "ScrapBadge",
  description: "手写证件 · 票根滑进来,检票钳打一个真的孔,纸屑掉下去,名字现写在横线上,头衔跟着填;也可换挂绳证件从顶上垂下来;用于不在画面里的第三方,和手写气泡同屏不撞",
  tags: ["逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  selfExit: true,
  fn: "person",
  holdZone: (p, ratio) => (ratio !== "v" ? null : p.layout === "tag" ? { x: 40, y: 150, w: 500, h: 180, follow: true } : { x: 40, y: 1566, w: p.img ? 870 : 760, h: 150, follow: true }),
  demo: { role: "一句话身份" },
  defaults: { ...KIT_DEFAULTS, hand: "", name: "某某某", role: "", org: "", img: "", layout: "ticket", position: "right", color: "", titleSize: 100, itemSize: 100 },
  controls: [
    { key: "name", label: "人名", type: "text" },
    { key: "role", label: "头衔(可空)", type: "text" },
    { key: "org", label: "机构(可空)", type: "text" },
    mediaControl("img", "小照片(可空)"),
    { key: "layout", label: "版式", type: "select", options: [{ label: "票根", value: "ticket" }, { label: "挂绳证件", value: "tag" }] },
    { key: "position", label: "放哪边(横版)", type: "select", options: [{ label: "左", value: "left" }, { label: "右", value: "right" }] },
    colorControl("color", "证件颜色(空 = 跟随)"),
    { key: "titleSize", label: "人名大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "头衔大小", type: "range", min: 60, max: 150, step: 1, unit: "%" },
    HAND_CONTROL,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapBadge,
};
