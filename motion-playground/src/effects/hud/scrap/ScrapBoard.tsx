import type { EffectDef, EffectProps } from "../../types";
import { MediaImg } from "../MediaImg";
import { boxEm, clipEm, emW, fitBox, frameControls, frameDefaults, frameGeom, Grip, HAND_CONTROL, KIT_CONTROLS, KIT_DEFAULTS, KitBox, listRows, mediaControl, PAPER_CONTROL, PaperBg, resolveKit, ScrapStage, Stroke, useScrapClock, type ScrapHand, type ScrapPaper } from "./kit";
import { CAM_CONTROLS, CAM_DEFAULTS, camPip, ScrapCam, type CamSafe } from "./cam";
import { useStageRatio } from "../../../stage";
import { itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";

export interface ScrapBoardParams extends Record<string, unknown> {
  paper: ScrapPaper;
  /** 版式:上标题下素材 / 左字右素材 / 素材铺满标题压上面 */
  layout: "classic" | "split" | "full";
  /** 素材框:圆角投影 / 白边相纸 */
  frame: "rounded" | "photo";
  /** 素材比例:横屏 / 竖屏(手机录屏、人像照片) */
  mediaShape: "wide" | "tall";
  hand: ScrapHand;
  startNo: number;
  /** 夹板上写的总标题 */
  title: string;
  /** 底部手写小字 */
  note: string;
  /** 当前第几步,从 1 数:填了就只放这一页,0 = 按时间一页页撕 */
  current: number;
  /** 步骤:标题,说明。各项用 | 分开 */
  items: string;
  /** 逐条秒数:第几秒翻到第几步,优先级低于 at2-at4。空 = 平分卡长 */
  times?: string;
  /** 标题大小(%) */
  titleSize: number;
  showAvatar: boolean;
  avatar: string;
  img1: string; clip1: number;
  img2: string; clip2: number; at2: number;
  img3: string; clip3: number; at3: number;
  img4: string; clip4: number; at4: number;
  __start?: number;
  __end?: number;
}

const cl = (v: number) => Math.max(0, Math.min(1, v));
const prog = (t: number, a: number, b: number) => cl((t - a) / (b - a));
const eOut = (x: number) => 1 - Math.pow(1 - x, 4);
const eIn = (x: number) => x * x * x;
const eBack = (x: number) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const f2 = (v: number) => v.toFixed(2);

/** 拆成逐字动画的小块:英文单词不拆,句末标点跟着上一个字,不落到行首 */
const tokens = (s: string) => s.match(/(?:[A-Za-z0-9]+|\S)[，。！？、：；,.!?:;）)」”]*|\s/gu) ?? [];

/** 太长先换行、再缩字:两行放得下就不动字号 */
const fitSize = (n: number, base: number, min: number, perLine: number) =>
  n <= perLine * 2 ? base : Math.max(min, Math.floor((base * perLine * 2) / n));

const PAPER_IN = 0.5;
const SWAP_OUT = 0.46;

const SAFE: CamSafe = (p, ratio) => {
  const layout = String(p.layout || "classic");
  if (ratio === "v") {
    if (layout === "split") return { x: 620, y: 1330, w: 430, h: 280 };
    if (layout === "full") return { x: 690, y: 190, w: 340, h: 400 };
    return p.mediaShape === "tall" ? { x: 40, y: 1400, w: 340, h: 200 } : { x: 600, y: 1240, w: 440, h: 360 };
  }
  if (layout === "split") return { x: 96, y: 730, w: 620, h: 310 };
  if (layout === "full") return { x: 1460, y: 130, w: 400, h: 380 };
  return { x: 1450, y: 96, w: 430, h: 390 };
};

/**
 * 写字夹板:夹子夹着一叠纸,每一步一页;念到下一步这页被撕走,下面一页接着写,顶上小格子打勾。
 * 这一步填了素材就放素材;没填就是一整页大字,下一步的标题从纸背透出来。不放假界面、假头像。
 * 全部是 t 的纯函数,预览和导出同一帧画面一致。
 */
function ScrapBoard({ params, playToken }: EffectProps<ScrapBoardParams>) {
  const ratio = useStageRatio();
  const tall = params.mediaShape === "tall";
  const kit = resolveKit(params);
  const layout = params.layout || "classic";
  const g = frameGeom(params, "media", ratio === "v" ? (tall ? 740 : 952) : tall ? 500 : 1120);
  const { t, D } = useScrapClock(params, playToken);

  const media = [
    { img: params.img1, clip: params.clip1, at: 0 },
    { img: params.img2, clip: params.clip2, at: params.at2 },
    { img: params.img3, clip: params.clip3, at: params.at3 },
    { img: params.img4, clip: params.clip4, at: params.at4 },
  ];
  const cur = Math.round(Number(params.current) || 0);
  const all = listRows(params.items, 4, 2).map(([title, note], i) => ({ title, note, no: i, ...media[i] }));
  const raw = cur > 0 && cur <= all.length ? [{ ...all[cur - 1], at: 0 }] : all;
  // 切换秒填 0 = 按卡长平分;效果库单卡预览没有卡长,每步 3 秒
  const span = Number.isFinite(D) ? Math.max(1, D - SWAP_OUT) / Math.max(1, raw.length) : 3;
  const timesAt = itemTimes(params.times, raw.length, (i) => span * i);
  const steps = raw.map((s, i) => ({ ...s, ts: i === 0 ? 0 : Number(s.at) > 0 ? Number(s.at) : timesAt[i] }));

  const paperK = eOut(prog(t, 0, PAPER_IN));
  const exit = Number.isFinite(D) ? eIn(prog(t, D - 0.32, D)) : 0;
  const curIdx = steps.reduce((a, s, i) => (t >= s.ts ? i : a), 0);
  const curNo = steps[curIdx]?.no ?? 0;
  const lands = steps.map((s, i) => f2(s.ts + (i === 0 ? 0.92 : 0.48))).join(",");

  const noOp = eOut(prog(t, 0.34, 0.6));
  const avK = prog(t, 0.46, 0.86);
  const avSc = t < 0.46 ? 0 : eBack(avK);
  const footOp = eOut(prog(t, 0.7, 1));
  const v = ratio === "v";
  const camOn = params.camOn === true;
  // 顶上那条:小格子 + 总标题,放不下就缩字、再截断加省略号
  // 金属夹子占正中,总标题只放右半边
  const nameRoom = v ? 310 : 660;
  const nameEm = Math.max(1, emW(String(params.title ?? "")));
  const nameFs = Math.max(26, Math.min(v ? 34 : 40, nameRoom / nameEm));

  return (
    <ScrapStage kit={kit} lands={lands} itemLands={steps.map((s, i) => s.ts + (i === 0 ? 0.92 : 0.48))} className="skb-brd" style={{ background: "none" }} data={{ "data-shape": params.mediaShape, "data-frame": params.frame, "data-layout": layout, ...(params.camOn === true ? { "data-cam": "1" } : {}) }}>
      <div className="skb-sheet" style={{ transform: `translateY(${f2((1 - paperK) * 104 - exit * 104)}%)`, background: kit.cover }}>
        <KitBox params={params}>
        <div className="skb-brd-clip" />
        <div className="skb-tags" style={{ opacity: f2(noOp), color: kit.on(kit.cover) }}>
          <span className="skb-brd-rail">
            {all.map((_, i) => {
              const done = i < curNo;
              const passAt = steps.find((x) => x.no === i + 1)?.ts ?? 0;
              return (
                <i key={i} data-on={i === curNo ? "1" : undefined}>
                  {(Number(params.startNo) || 1) + i}
                  <svg viewBox="0 0 40 40" aria-hidden><Stroke k={done ? eOut(prog(t, passAt, passAt + 0.3)) : 0} d="M6 22c4 3 8 8 11 12 6-11 11-20 18-28" /></svg>
                </i>
              );
            })}
          </span>
          {params.title && <span className="skb-brd-name" style={{ fontSize: nameFs }}>{clipEm(params.title, nameRoom / nameFs)}</span>}
        </div>
        {[...steps].reverse().map((s) => {
          const i = steps.indexOf(s);
          const next = steps[i + 1]?.ts ?? 1e9;
          const base = i === 0 ? PAPER_IN - 0.18 : s.ts + 0.1;
          // 换步:这一页被撕走,下面一页本来就垫着,字接着写上去
          const out = prog(t, next, next + SWAP_OUT);
          const vis = out < 1 && (i === 0 || t >= steps[i - 1].ts - 0.01);
          const lead = 0;
          const no = eBack(prog(t, base + lead + 0.02, base + lead + 0.42));
          const title = tokens((s.title ?? "").trim());
          const note = tokens((s.note ?? "").trim());
          const titleFs = Math.round(fitSize(title.length, 66, 46, 12) * ((Number(params.titleSize) || 100) / 100));
          const noteFs = fitSize(note.length, 42, 30, 12);
          const ulK = eOut(prog(t, base + lead + 0.14 + title.length * 0.045, base + lead + 0.5 + title.length * 0.045));
          const mediaAt = base + 0.1;
          const mediaIn = prog(t, mediaAt, mediaAt + 0.5);
          const my = (1 - eBack(mediaIn)) * 70;
          const rot = kit.rot(i % 2 === 0 ? -1.4 : 1.2, i) + (1 - eOut(mediaIn)) * 3;
          const rip = eIn(out);
          const tug = prog(t, next, next + 0.1);
          const arrowK = eOut(prog(t, base + lead + 0.56, base + lead + 0.94));
          const noteAt = base + lead + 0.5;

          return (
            <div key={i} className="skb-step" style={{ visibility: vis ? "visible" : "hidden", transformOrigin: i % 2 ? "100% 0" : "0 0", transform: `translate(${f2((i % 2 ? 1 : -1) * rip * 360)}px,${f2(tug * 10 - rip * 1500)}px) rotate(${f2((i % 2 ? 1 : -1) * rip * 16)}deg)` }}>
              <div className="skb-brd-sheet"><PaperBg /></div>
              {!s.img && (() => {
                // 只有文字:一整页大字。数字、标题、旁注排成一个流式容器,长了先换行再缩字
                const nextTitle = (steps[i + 1]?.title ?? "").trim();
                const boxW = v ? 940 : camOn ? 1030 : 1300;
                const titleRoomH = v ? (camOn ? 480 : 620) : camOn ? 440 : 500;
                const bigFs = fitBox(s.title ?? "", boxW, titleRoomH, (v ? 136 : 138) * ((Number(params.titleSize) || 100) / 100), 48, 1.2);
                const shownTitle = clipEm(s.title ?? "", boxEm(boxW, titleRoomH, bigFs, 1.2));
                const noteRoomH = v ? 260 : 190;
                const smallFs = fitBox(s.note ?? "", boxW - 60, noteRoomH, v ? 62 : 58, 30, 1.3);
                const shownNote = clipEm(s.note ?? "", boxEm(boxW - 60, noteRoomH, smallFs, 1.3));
                const titleToks = tokens(shownTitle), noteToks = tokens(shownNote);
                const bigUl = eOut(prog(t, base + 0.14 + titleToks.length * 0.045, base + 0.5 + titleToks.length * 0.045));
                const left = v ? 70 : 480;
                const top = v ? (camOn ? 590 : 480) : 210;
                return (
                  <>
                    <div className="skb-brd-bignum" style={v ? { left: 70, top: camOn ? 300 : 210, fontSize: 260 } : { left: 150, top: 190, fontSize: 340 }}>
                      <span style={{ display: "inline-block", opacity: f2(cl(no * 2)), transform: `translateY(${f2((1 - no) * 56)}px) rotate(${f2((1 - no) * 9 + kit.jit(i + 20, 4))}deg)` }}>{(Number(params.startNo) || 1) + s.no}</span>
                    </div>
                    <div className="skb-brd-flow" style={{ left, top, width: boxW }}>
                      <div className="skb-brd-bigtitle" style={{ fontSize: bigFs }}>
                        {titleToks.map((w, j) => {
                          const k = eOut(prog(t, base + 0.14 + j * 0.045, base + 0.34 + j * 0.045));
                          return <span key={j} style={{ opacity: f2(k), transform: `translateY(${f2((1 - k) * 12)}px)` }}>{w}</span>;
                        })}
                      </div>
                      <svg className="skb-brd-bigul" viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden>
                        <Stroke k={bigUl} d="M3 8c60-7 118 5 180 0s130-5 214 1" />
                      </svg>
                      {noteToks.length > 0 && (
                        <div className="skb-brd-bignote" style={{ fontSize: smallFs }}>
                          {noteToks.map((w, j) => {
                            const k = eOut(prog(t, noteAt + j * 0.03, noteAt + 0.2 + j * 0.03));
                            return <span key={j} style={{ opacity: f2(k), transform: `translateY(${f2(lerp(8, 0, k))}px)` }}>{w}</span>;
                          })}
                        </div>
                      )}
                    </div>
                    {/* 下一页的字透过来:这一页撕掉就轮到它 */}
                    {nextTitle && !camOn && (
                      <div className="skb-brd-ghost" style={{ ...(v ? { left: 70, top: 1400, width: 940 } : { left: 480, bottom: 90, width: 1300 }), fontSize: v ? 64 : 62, opacity: f2(0.26 * eOut(prog(t, base + 0.6, base + 1))) }}>{clipEm(nextTitle, (v ? 940 : 1300) / (v ? 64 : 62))}</div>
                    )}
                  </>
                );
              })()}
              {s.img && (
                <>
                  <div className="skb-head">
                <div className="skb-no" style={{ opacity: f2(cl(no * 2)), transform: `translateY(${f2((1 - no) * 56)}px) rotate(${f2((1 - no) * 9 + kit.jit(i + 20, 4))}deg)` }}>
                  {(Number(params.startNo) || 1) + s.no}
                </div>
                <div className="skb-title" style={{ fontSize: titleFs }}>
                  {title.map((w, j) => {
                    const k = eOut(prog(t, base + lead + 0.14 + j * 0.045, base + lead + 0.34 + j * 0.045));
                    return <span key={j} style={{ opacity: f2(k), transform: `translateY(${f2((1 - k) * 10)}px)` }}>{w}</span>;
                  })}
                  <svg className="skb-ul" viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden>
                    <path pathLength={1} strokeDasharray="1" strokeDashoffset={f2(1 - ulK)} opacity={ulK > 0 ? 1 : 0} d="M3 8c60-7 118 5 180 0s130-5 214 1" />
                  </svg>
                </div>
              </div>

              <div
                className="skb-media skb-drag"
                {...g.drag}
                data-fx-role="frame"
                style={{ opacity: f2(cl(mediaIn * 4)), transform: `translate(${f2(g.dx)}px,${f2(g.dy + my)}px) rotate(${f2(rot)}deg) scale(${f2(g.k)})` }}
              >
                {params.frame === "photo" && <i className="skb-tape" />}
                <div className="skb-media-in">
                  <MediaImg src={s.img} tStart={(params.__start ?? 0) + s.ts} clipStart={Number(s.clip) || 0} />
                </div>
                <Grip p="media" />
              </div>

              {note.length > 0 && (
                <div className="skb-note">
                  <svg className="skb-arrow" viewBox="0 0 90 60" aria-hidden>
                    <path pathLength={1} strokeDasharray="1" strokeDashoffset={f2(1 - arrowK)} opacity={arrowK > 0 ? 1 : 0} d="M84 8C58 4 26 14 12 46" />
                    <path pathLength={1} strokeDasharray="1" strokeDashoffset={f2(1 - prog(arrowK, 0.8, 1))} opacity={arrowK > 0.8 ? 1 : 0} d="M4 30l8 18 17-10" />
                  </svg>
                  <div style={{ fontSize: noteFs }}>
                    {note.map((w, j) => {
                      const k = eOut(prog(t, noteAt + j * 0.03, noteAt + 0.2 + j * 0.03));
                      return <span key={j} style={{ opacity: f2(k), transform: `translateY(${f2(lerp(8, 0, k))}px)` }}>{w}</span>;
                    })}
                  </div>
                </div>
              )}
                </>
              )}
            </div>
          );
        })}

        {params.note && (
          <div className="skb-foot" style={{ opacity: f2(footOp), maxWidth: params.camOn === true ? 500 : 1100 }}>
            <svg viewBox="0 0 40 20" width="40" height="20" aria-hidden><path d="M2 12c6-8 10 6 16-2s10 4 20 0" /></svg>
            {clipEm(params.note, 30)}
          </div>
        )}
        {params.showAvatar && params.avatar && params.camOn !== true && (
          <div className="skb-avatar" data-fx-role="icon" style={{ opacity: f2(cl(avK * 3)), transform: `scale(${f2(avSc)}) rotate(${f2((1 - avK) * -14)}deg)` }}>
            <div className="skb-avatar-in">
              <MediaImg src={params.avatar} tStart={params.__start} />
            </div>
          </div>
        )}

        </KitBox>
      </div>
      <ScrapCam params={params} t={t} D={D} safe={SAFE} />
    </ScrapStage>
  );
}

const stepControls = (n: 1 | 2 | 3 | 4) => [
  mediaControl(`img${n}`, `第 ${n} 步 · 图片/视频`),
  { key: `clip${n}`, label: `第 ${n} 步 · 视频从第几秒播`, type: "range" as const, min: 0, max: 600, step: 0.1, unit: "s" },
  ...(n > 1 ? [{ key: `at${n}`, label: `第 ${n} 步 · 第几秒切过来(0 = 平分)`, type: "range" as const, min: 0, max: 120, step: 0.1, unit: "s" }] : []),
];

export const scrapBoardDef: EffectDef<ScrapBoardParams> = {
  id: "scrap-board",
  hideControls: ["kDisplay"],
  addedAt: "2026-10-31",
  name: "ScrapBoard",
  description: "写字夹板 · 素材和步骤写在夹板的纸上,念到下一步这页被一把撕走,下面一页接着写,顶上的小格子跟着打勾",
  tags: ["翻转轮换"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  fn: "steps",
  ...camPip(SAFE),
  demo: { title: "照着做", note: "照着做一遍就会了" },
  defaults: {
    ...KIT_DEFAULTS, ...TIMES_DEFAULTS,
    ...CAM_DEFAULTS,
    camStyle: "sticker",
    paper: "",
    layout: "classic",
    frame: "rounded",
    mediaShape: "wide",
    hand: "",
    startNo: 1,
    title: "",
    note: "",
    current: 0,
    items: "先把素材放进来,截图、录屏都可以|选一个合适的比例,横版竖版都支持|导出前再看一遍,重点看开头三秒",
    titleSize: 100,
    ...frameDefaults("media"),
    showAvatar: true,
    avatar: "",
    img1: "", clip1: 0,
    img2: "", clip2: 0, at2: 0,
    img3: "", clip3: 0, at3: 0,
    img4: "", clip4: 0, at4: 0,
  },
  controls: [
    { key: "items", label: "步骤(写法:标题,手写旁注)", type: "text", list: { max: 4 } },
    { key: "layout", label: "版式", type: "select", options: [{ label: "上标题下素材", value: "classic" }, { label: "左字右素材", value: "split" }, { label: "素材铺满", value: "full" }] },
    PAPER_CONTROL, HAND_CONTROL,
    {
      key: "frame", label: "素材框", type: "select",
      options: [{ label: "圆角投影", value: "rounded" }, { label: "白边相纸", value: "photo" }],
    },
    {
      key: "mediaShape", label: "素材比例", type: "select",
      options: [{ label: "横屏", value: "wide" }, { label: "竖屏", value: "tall" }],
    },
    ...frameControls("media", "素材"),
    TIMES_CONTROL,
    { key: "titleSize", label: "标题大小", type: "range", min: 60, max: 180, step: 1, unit: "%" },
    { key: "startNo", label: "起始编号", type: "range", min: 1, max: 20, step: 1, unit: "" },
    { key: "title", label: "夹板上的总标题", type: "text" },
    { key: "current", label: "只放第几步(0 = 按时间一页页撕)", type: "range", min: 0, max: 4, step: 1, unit: "" },
    { key: "note", label: "底部手写小字", type: "text" },
    { key: "showAvatar", label: "显示头像(填了头像才有)", type: "toggle" },
    mediaControl("avatar", "头像图片/视频"),
    ...stepControls(1),
    ...stepControls(2),
    ...stepControls(3),
    ...stepControls(4),
    ...CAM_CONTROLS,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapBoard,
};
