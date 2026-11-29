import { useId } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { cl, eInOut, emW, eOut, f2, fitClock, fitBox, HAND_CONTROL, HandText, listRows, PAPER_CONTROL, prog, ScrapStage, tokens, useScrapClock, type ScrapHand, type ScrapPaper, colorControl, KIT_CONTROLS, KIT_DEFAULTS, resolveKit, frameControls, KitBox } from "./kit";
import { CAM_CONTROLS, CAM_DEFAULTS, CamRoom, camPip, ScrapCam, type CamSafe } from "./cam";

export interface ScrapTicketsParams extends Record<string, unknown> {
  paper: ScrapPaper;
  hand: ScrapHand;
  /** 版式:一卷滚开 / 散票一张张摔在桌上 */
  layout: "roll" | "loose";
  title: string;
  /** 票根:票面大字,标题,小字。各项用 | 分开 */
  items: string;
  stamp: string;
  ink: string;
  desk: string;
  startAt: number;
  gap: number;
  /** 逐条秒数:念到第几站滚出第几张。空 = 等距 */
  times: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

const STAMP_AFTER = 0.26;
const SAFE: CamSafe = (_p, ratio) => (ratio === "v"
  ? { x: 790, y: 500, w: 280, h: 700, room: { dx: 0, dy: 170, k: 0.78 } }
  : { x: 1540, y: 290, w: 360, h: 500, room: { dx: 0, dy: 110, k: 0.8 } });

/** 票根时间线:一卷连张票在桌上滚开,每滚出一张就重重盖一个戳,整条票被砸得一沉 */
function ScrapTickets({ params, playToken }: EffectProps<ScrapTicketsParams>) {
  const stage = useStageSize();
  const v = stage.h > stage.w;
  const kit = resolveKit(params);
  const loose = params.layout === "loose";
  const ink = params.ink || kit.accent;
  const clock = useScrapClock(params, playToken);
  const fid = `skb-tk-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const rows = listRows(params.items, 5, 3);
  const n = Math.max(1, rows.length);
  const start = Number(params.startAt) || 0;
  const gap = Math.max(0.2, Number(params.gap) || 0.8);
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, rows.length, (i) => start + gap * i);
  const lastAt = ats[ats.length - 1] ?? start;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, lastAt + STAMP_AFTER + 0.6);
  const sheet = eOut(prog(clock.t, 0, 0.4));
  const out = clock.exit(0.32);
  const size = (Number(params.itemSize) || 100) / 100;

  // 票带的主轴:横版往右滚,竖版往下滚。along = 主轴长,across = 票宽
  const S = v ? { x: 90, y: 340, along: 1250, across: 900 } : { x: 70, y: 270, along: 1740, across: 640 };
  const cell = S.along / n;

  let head = 0;
  const keys = [{ at: start - 0.3, p: 0 }, ...ats.map((a, i) => ({ at: a, p: (i + 1) * cell }))];
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i].at) head = keys[i].p + (keys[i + 1].p - keys[i].p) * eInOut(prog(t, keys[i].at, keys[i + 1].at));
  }
  if (rows.length && t >= lastAt) head = S.along;
  const used = head / S.along;
  const rollD = 120 - 56 * used;
  const appear = cl((t - (start - 0.42)) / 0.14);

  const pulses = ats.map((a) => (t >= a + STAMP_AFTER ? Math.exp(-(t - a - STAMP_AFTER) * 10) * cl((t - a - STAMP_AFTER) / 0.04) : 0));
  const pulse = pulses.reduce((a, b) => Math.max(a, b), 0);
  const titleTokens = tokens(params.title);
  const titleFs = fitBox(params.title ?? "", v ? 900 : 1700, v ? 150 : 170, (v ? 92 : 96) * ((Number(params.titleSize) || 100) / 100), 44, 1.14);
  void titleTokens;
  const lands = ats.map((a) => f2(a + STAMP_AFTER + 0.08)).join(",");
  // 票带从画面边上连过来:横版贴左边,用斜切不用旋转,左边才不露缝;竖版上端是平切
  const lead = v ? 0 : S.x;
  const st = (params.stamp ?? "").trim();

  return (
    <ScrapStage kit={kit} lands={lands} itemLands={ats.map((a) => a + STAMP_AFTER + 0.08)} className="skb-tk" style={{ ["--skb-stamp" as string]: ink, ["--skb-desk" as string]: params.desk || kit.accent }}>
      <div className="skb-sheet" style={{ transform: `translateY(${f2((1 - sheet) * 104 - out * 104)}%)`, background: params.desk || kit.accent }}>
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
          <filter id={fid} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.3" numOctaves="3" seed="7" result="n" />
            <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -7 4.7" result="m" />
            <feComposite in="SourceGraphic" in2="m" operator="in" />
          </filter>
        </svg>
        <KitBox params={params}>
        <div className="skb-tk-title" style={{ color: kit.on(params.desk || kit.accent), ...(v ? { left: 90, top: 172, width: 900, fontSize: titleFs } : { left: 70, top: 78, width: 1700, fontSize: titleFs }) }}>
          <HandText text={params.title} t={t} at={0.26} step={0.05} />
        </div>

        <CamRoom params={params} safe={SAFE}>
        <div style={{ position: "absolute", inset: 0, transform: `${v ? `rotate(${f2(kit.rot(0.7, 1))}deg)` : `skewY(${f2(kit.rot(-1.4, 1))}deg)`} translateY(${f2(pulse * 12)}px)`, transformOrigin: "50% 50%" }}>
          <div
            className={loose ? undefined : "skb-tk-strip"}
            style={loose ? { position: "absolute", inset: 0 } : v
              ? { left: S.x, top: S.y, width: S.across, height: head, overflow: "hidden" }
              : { left: S.x - lead, top: S.y, width: head + lead, height: S.across, overflow: "hidden", opacity: appear }}
          >
            {rows.map(([big, name, note], i) => {
              const hitAt = ats[i] + STAMP_AFTER;
              const s = prog(t, hitAt, hitAt + 0.11);
              // 散票:每张自己落在桌上,摔下来带一点转
              const drop = loose ? eOut(prog(t, ats[i], ats[i] + 0.22)) : 1;
              const left = loose ? (v ? S.x : S.x + cell * i + 6) : v ? 0 : lead + cell * i;
              const top = loose ? (v ? S.y + cell * i : S.y + (i % 2 ? 46 : -14)) : v ? cell * i : 0;
              const w = v ? S.across : cell;
              const h = v ? cell : S.across;
              const stampSz = v ? Math.min(h * 0.68, 180) : Math.min(w * 0.42, 170);
              const stampSide = v ? { right: 30, top: (h - stampSz) / 2 } : { right: 24, top: h - stampSz - 30 };
              const bigFs = v
                ? Math.min(h * 0.5, 190 / Math.max(1, emW(big ?? "") * 1.2))
                : Math.min(150, (w - 66) / Math.max(1, emW(big ?? "") * 1.2));
              const textL = v ? 246 : 34;
              const textW = v ? S.across - 246 - stampSz - 46 : w - 60;
              // 事件名和小字排在一个竖向流里,一长就换行、缩字,不会叠在一起
              const flowTop = v ? 10 : 44 + bigFs + 18;
              const flowH = v ? h - 20 : (loose ? h - 60 : h) - flowTop - stampSz - 36;
              const nameFs = fitBox(name ?? "", textW, flowH * (note ? 0.62 : 1), (v ? Math.min(h * 0.26, 70) : 76) * size, 30, 1.14);
              const noteFs = fitBox(note ?? "", textW, flowH * 0.36, (v ? Math.min(h * 0.15, 42) : 44) * size, 26, 1.26);
              return (
                <div key={i} className={`skb-tk-cell${loose ? " skb-tk-strip" : ""}`} style={{ left, top, width: loose && !v ? w - 12 : w, height: loose ? (v ? h - 14 : h - 60) : h, ...(loose ? { opacity: t < ats[i] ? 0 : 1, borderRadius: "var(--skb-r)", transform: `rotate(${f2(kit.rot(i % 2 ? 2.4 : -2.2, i + 3) + (1 - drop) * (i % 2 ? 12 : -12))}deg) scale(${f2(1.5 - 0.5 * drop)})` } : {}) }}>
                  {i > 0 && !loose && (
                    <div className="skb-tk-perf" style={{ left: 0, top: 0, width: v ? w : 0, height: v ? 0 : h }}>
                      <b style={v ? { left: 30, right: 30, top: -2, borderTopWidth: 4 } : { top: 30, bottom: 30, left: -2, borderLeftWidth: 4 }} />
                      <i style={v ? { left: -22, top: -22 } : { left: -22, top: -22 }} />
                      <i style={v ? { right: -22, top: -22 } : { left: -22, bottom: -22 }} />
                    </div>
                  )}
                  <div className="skb-tk-big" style={v ? { left: 40, top: (h - bigFs * 0.92) / 2, fontSize: bigFs } : { left: 34, top: 44, fontSize: bigFs }}>{big}</div>
                  <div className="skb-tk-flow" style={{ left: textL, top: flowTop, width: textW, height: flowH, justifyContent: v ? "center" : "flex-start" }}>
                    <div className="skb-tk-name" style={{ fontSize: nameFs }}>{name}</div>
                    {note && <div className="skb-tk-note" style={{ fontSize: noteFs }}>{note}</div>}
                  </div>
                  {st && (
                    <div
                      className="skb-tk-stamp"
                      style={{
                        ...stampSide, width: stampSz, height: stampSz,
                        filter: `url(#${fid})`,
                        mixBlendMode: kit.on(kit.paper) === "#1d1a14" ? "multiply" : "normal",
                        opacity: t < hitAt ? 0 : f2(cl(s * 3)),
                        transform: `rotate(${f2(kit.rot(i % 2 ? 12 : -14, i + 11, 8) + (1 - s) * 16)}deg) scale(${f2(2.3 - 1.3 * eOut(s))})`,
                      }}
                    >
                      <svg viewBox="0 0 120 120" aria-hidden>
                        <circle cx="60" cy="60" r="55" className="skb-tk-ring" />
                        <circle cx="60" cy="60" r="46" className="skb-tk-ring2" />
                      </svg>
                      <span style={{ fontSize: Math.min(stampSz * 0.3, (stampSz * 0.62) / Math.max(1, emW(st))) }}>{st}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div
            className="skb-tk-roll"
            hidden={loose}
            style={{
              ...(v
                ? { left: S.x - 10, top: S.y + head - rollD / 2, width: S.across + 20, height: rollD, borderRadius: rollD / 2, background: `linear-gradient(180deg,#a89a7c,${"#f6efdd"} 34%,#fffaf0 48%,#d8ccb0 78%,#8d7f62)` }
                : { left: S.x + head - rollD / 2, top: S.y - 10, width: rollD, height: S.across + 20, borderRadius: rollD / 2, background: `linear-gradient(90deg,#a89a7c,${"#f6efdd"} 34%,#fffaf0 48%,#d8ccb0 78%,#8d7f62)` }),
              opacity: appear,
            }}
          />
        </div>
        </CamRoom>
        </KitBox>
      </div>
      <ScrapCam params={params} t={clock.t} D={clock.D} safe={SAFE} />
    </ScrapStage>
  );
}

export const scrapTicketsDef: EffectDef<ScrapTicketsParams> = {
  id: "scrap-tickets",
  addedAt: "2026-11-01",
  name: "ScrapTickets",
  description: "票根时间线 · 一卷连张票在桌上滚开,每滚出一张就重重盖一个戳,讲经历、进度、几个阶段",
  tags: ["逐条落位", "生长描画"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  fn: "timeline",
  ...camPip(SAFE),
  demo: { title: "一路走到现在", stamp: "到站" },
  defaults: {
    ...KIT_DEFAULTS, ...CAM_DEFAULTS, camHome: "tr", camStyle: "stamp", paper: "", hand: "", layout: "roll", title: "",
    items: "01,有了想法,先随手记下来|02,开始动手,做个最小的版本|03,拿去试用,听听别人怎么说|04,改到能用,留下有用的部分",
    stamp: "", ink: "", desk: "", startAt: 0.6, gap: 0.8, ...TIMES_DEFAULTS, titleSize: 100, itemSize: 100,
  },
  controls: [
    { key: "layout", label: "版式", type: "select", options: [{ label: "一卷滚开", value: "roll" }, { label: "散票摔桌上", value: "loose" }] },
    PAPER_CONTROL, HAND_CONTROL,
    { key: "title", label: "手写标题", type: "text" },
    { key: "items", label: "票根(写法:票面大字,标题,小字)", type: "text", list: { max: 5 } },
    { key: "stamp", label: "印章上的字(空 = 不盖)", type: "text" },
    colorControl("ink", "印泥颜色(空 = 强调色)"),
    colorControl("desk", "桌面颜色(空 = 强调色)"),
    TIMES_CONTROL,
    { key: "startAt", label: "第一站(s)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "gap", label: "每站间隔(s)", type: "range", min: 0.2, max: 8, step: 0.05, unit: "s" },
    { key: "titleSize", label: "标题大小", type: "range", min: 50, max: 150, step: 1, unit: "%" },
    { key: "itemSize", label: "票面字大小", type: "range", min: 60, max: 130, step: 1, unit: "%" },
    ...CAM_CONTROLS,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapTickets,
};
