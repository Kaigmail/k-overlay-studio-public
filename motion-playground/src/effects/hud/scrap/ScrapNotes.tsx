import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { hasTimes, itemTimes, TIMES_CONTROL, TIMES_DEFAULTS } from "../../cardTimes";
import { eInOut, emW, eOut, f2, fitClock, fitSize, HAND_CONTROL, HandText, listItems, listRows, PAPER_CONTROL, prog, ScrapStage, tokens, useScrapClock, type ScrapHand, type ScrapPaper, colorControl, KIT_CONTROLS, KIT_DEFAULTS, resolveKit, frameControls, KitBox, PaperBg } from "./kit";
import { CAM_CONTROLS, CAM_DEFAULTS, CamRoom, camPip, ScrapCam, type CamSafe } from "./cam";

export interface ScrapNotesParams extends Record<string, unknown> {
  paper: ScrapPaper;
  hand: ScrapHand;
  /** 版式:色面竖栏 / 色面横排,纸条一条条铺开 */
  layout: "columns" | "rows";
  title: string;
  /** 栏名,最多 3 个,可空 */
  themes: string;
  /** 要点,说明。各项用 | 分开 */
  items: string;
  /** 每条归第几栏,用逗号分开,如 1,1,2,3。空 = 按顺序平分 */
  groups: string;
  startAt: number;
  gap: number;
  /** 第几秒开始归堆,0 = 飞完自动 */
  groupAt: number;
  /** 逐条秒数:念到第几条飞第几条。空 = 等距 */
  times: string;
  colorA: string;
  colorB: string;
  colorC: string;
  titleSize: number;
  itemSize: number;
  __start?: number;
  __end?: number;
}

/** 额外内容(栏名、分类)只配默认那份要点;换了要点就不留默认栏名,按条数平分 */
const DEF_ITEMS = "列一份清单|找人试用|先发一版|换个名字|重做封面|追每个热点|学所有工具";
const SAFE: CamSafe = (_p, ratio) => (ratio === "v"
  ? { x: 850, y: 600, w: 225, h: 700, room: { dx: 0, dy: 192, k: 0.79 } }
  : { x: 1580, y: 290, w: 320, h: 500, room: { dx: 0, dy: 97, k: 0.82 } });
const SCATTER_TILT = [-11, 8, -5, 13, -8, 6, 10, -13, 4];
const TILTS = [-1.2, 0.9, -0.5, 1.3, -0.9, 0.6, -1.4, 0.5, 1];
const ORDER = [4, 0, 7, 2, 5, 8, 1, 6, 3];
/** 撕开的两头:每条不一样,固定的表,导出每帧一致 */
const TORN = [
  "polygon(1% 0,99% 3%,97% 22%,100% 40%,98% 66%,100% 100%,2% 97%,0 74%,2% 48%,0 26%)",
  "polygon(0 3%,98% 0,100% 28%,97% 52%,100% 76%,98% 98%,1% 100%,3% 70%,0 44%,2% 18%)",
  "polygon(2% 2%,100% 0,98% 34%,100% 58%,97% 82%,99% 100%,0 98%,2% 62%,0 38%,3% 14%)",
];

/** 便签墙:纸条乱飞着贴满一墙;该分类时色面从下面升起把墙切开,每张纸条飞进自己那一栏,摆齐 */
function ScrapNotes({ params, playToken }: EffectProps<ScrapNotesParams>) {
  const stage = useStageSize();
  const kit = resolveKit(params, { paper: "white" });
  const flow = params.layout === "rows";
  const v = stage.h > stage.w || flow;
  const tall = stage.h > stage.w;
  const clock = useScrapClock(params, playToken);
  const themes = listItems(params.themes, 3);
  const groupsRaw = String(params.groups ?? "").split(/[,，\s]+/).map(Number).filter((x) => x > 0);
  const rows = listRows(params.items, 9, 2);
  const buckets = Math.max(1, themes.length || Math.min(3, Math.ceil(rows.length / 2)));
  const raw = rows.map(([text, note = ""], i) => {
    // 老写法「内容,2」:第二段是纯数字就当分类
    const tail = /^\d+$/.test(note);
    const g0 = tail ? Number(note) : groupsRaw[i] || Math.floor((i * buckets) / Math.max(1, rows.length)) + 1;
    return { text, note: tail ? "" : note, g: Math.max(0, Math.min(Math.round(g0) - 1, buckets - 1)) };
  });
  const used = Array.from({ length: buckets }, (_, i) => ({ name: themes[i] ?? "", i, members: raw.filter((r) => r.g === i) })).filter((g) => g.members.length);
  const G = Math.max(1, used.length);
  const N = raw.length;
  const start = Number(params.startAt) || 0;
  const gap = Math.max(0.05, Number(params.gap) || 0.2);
  const timed = hasTimes(params.times);
  const ats = itemTimes(params.times, N, (i) => start + gap * i);
  const flown = (ats[N - 1] ?? start) + 0.4;
  const groupAt = Number(params.groupAt) > 0 ? Number(params.groupAt) : flown + 0.55;
  const groupEnd = groupAt + 0.26 + N * 0.06 + 0.56;
  const t = timed ? clock.t : fitClock(clock.t, clock.D, groupEnd + 0.4);
  const sheet = eOut(prog(clock.t, 0, 0.42));
  const out = clock.exit(0.32);
  const size = (Number(params.itemSize) || 100) / 100;
  const tsize = (Number(params.titleSize) || 100) / 100;
  const colors = [params.colorA || kit.accent, params.colorB || kit.accent3, params.colorC || kit.accent4];

  // 色面铺满整屏;竖版内容避开上下平台界面
  // 竖着排时每栏的高度按条数分,一栏条多就给它多留地方,不会叠成一团
  const weight = used.map((g) => (v ? 2 + g.members.length : 1));
  // 竖版顶上和底下的平台界面区不算在内,不然头尾两栏字放不下
  const edgeT = tall ? 170 : 0, edgeB = tall ? 290 : 0;
  const areaAll = stage.h - edgeT - edgeB;
  const wSum = weight.reduce((a, b) => a + b, 0);
  const panels = used.map((g, i) => {
    const before = weight.slice(0, i).reduce((a, b) => a + b, 0);
    const px = v ? 0 : (stage.w / G) * i;
    const py = v ? (i === 0 ? 0 : edgeT + (areaAll * before) / wSum) : 0;
    const pw = v ? stage.w : stage.w / G;
    const ph = v ? (areaAll * weight[i]) / wSum + (i === 0 ? edgeT : 0) + (i === used.length - 1 ? edgeB : 0) : stage.h;
    const padTop = tall ? (i === 0 ? 170 : 44) : flow ? 26 : 86;
    const padBot = tall ? (i === G - 1 ? 290 : 30) : flow ? 20 : 70;
    return { ...g, px, py, pw, ph, padTop, padBot };
  });
  const solo = G === 1 && !flow;
  const soloFs = Math.min((tall ? 92 : 132) * tsize, (stage.w - (tall ? 140 : 200)) / Math.max(1, emW(used[0]?.name ?? "")));
  const soloThemeH = soloFs * 1.25 * (tall && emW(used[0]?.name ?? "") * soloFs > stage.w - 140 ? 2 : 1);
  const soloThemeTop = tall ? 470 : 330;
  const finals = new Map<(typeof raw)[number], { x: number; y: number; w: number; h: number; fs: number; p: number; order: number }>();
  let seq = 0;
  panels.forEach((p, pi) => {
    const m = p.members.length;
    const themeH = p.name ? (v ? 74 : 110) * tsize + (v ? 16 : 34) : 0;
    const areaH = p.ph - p.padTop - p.padBot - themeH;
    const sw = p.pw - (v ? 120 : 84);
    const hasSub = p.members.some((r) => r.note);
    const stepY = Math.min((v ? 124 : 172) * (hasSub ? 1.35 : 1), areaH / m);
    const sh = stepY * 0.86;
    // 只有一栏:结论写在正中,纸条在它下面排成一行,不再全挤在左边留 2/3 空白
    if (solo) {
      const areaW = tall ? stage.w - 140 : stage.w - 200;
      // 最长的一条放不下就少排几列,字不小于 26px(按 30px 留余量)
      const needW = Math.max(...p.members.map((r) => emW(r.text))) * 30 + 76;
      const wanted = m <= 3 ? m : Math.ceil(m / 2);
      const perRow = tall ? 1 : needW <= (areaW - (wanted - 1) * 28) / wanted ? wanted : needW <= (areaW - 28) / 2 ? Math.min(2, m) : 1;
      const nr = Math.ceil(m / perRow);
      const cellW = (areaW - (perRow - 1) * 28) / perRow;
      const areaT = p.name ? soloThemeTop + soloThemeH + (tall ? 50 : 60) : (stage.h - nr * 170) / 2;
      const cellH = Math.min(tall ? 150 : 170, ((stage.h - edgeB - 60 - areaT) - (nr - 1) * 22) / nr);
      p.members.forEach((r, j) => {
        const row = Math.floor(j / perRow), col = j % perRow;
        const inRow = row === nr - 1 ? m - perRow * (nr - 1) : perRow;
        const fs = Math.max(26, Math.round(Math.min(cellH * (r.note ? 0.36 : 0.46) * size, (cellW - 76) / Math.max(1, emW(r.text)))));
        const left = (stage.w - (inRow * cellW + (inRow - 1) * 28)) / 2;
        finals.set(r, { x: left + col * (cellW + 28) + cellW / 2, y: areaT + row * (cellH + 22) + cellH / 2, w: cellW, h: cellH, fs, p: pi, order: seq++ });
      });
      return;
    }
    // 横排铺开:主题在左,纸条从左往右排,排不下换行
    if (flow) {
      const left = p.px + (tall ? 60 : 420);
      const right = p.pw - 40;
      const top = p.py + p.padTop + (tall ? themeH : 0);
      const lines: { r: (typeof raw)[number]; w: number; fs: number }[][] = [[]];
      let cx = left;
      const areaF = p.ph - p.padTop - p.padBot - (tall ? themeH : 0);
      const base = Math.max(30, Math.min(tall ? 46 : 64, areaF * 0.3) * size);
      p.members.forEach((r) => {
        const w = Math.min(right - left, emW(r.text + (r.note ? `  ${r.note}` : "")) * base + 76);
        if (cx + w > right && lines[lines.length - 1].length) { lines.push([]); cx = left; }
        lines[lines.length - 1].push({ r, w, fs: base });
        cx += w + 18;
      });
      const lh = Math.min(areaF / lines.length, base * 2.3);
      lines.forEach((ln, li) => {
        let x = left;
        ln.forEach(({ r, w, fs }) => {
          finals.set(r, { x: x + w / 2, y: top + lh * (li + 0.5) + (areaF - lh * lines.length) / 2, w, h: lh * 0.86, fs, p: pi, order: seq++ });
          x += w + 18;
        });
      });
      return;
    }
    p.members.forEach((r, j) => {
      const fs = Math.round(Math.min(sh * (r.note ? 0.4 : 0.54) * size, (sw - 76) / Math.max(1, emW(r.text))));
      // 纸条按字数撕:长短不一才像真的,字少也不留一大截空白
      const w = Math.min(sw, Math.max(sw * 0.42, Math.max(emW(r.text) * fs, emW(r.note) * fs * 0.66) + 96));
      finals.set(r, {
        x: p.px + (v ? 60 : 42) + w / 2 + (j % 2 ? 14 : 0),
        y: p.py + p.padTop + themeH + stepY * (j + 0.5),
        w, h: sh, fs, p: pi, order: seq++,
      });
    });
  });

  const scCols = Math.max(1, (v ? 1 : Math.ceil(Math.sqrt(N * 0.9))));
  const scRows = Math.max(1, Math.ceil(N / scCols));
  const sc = v ? { x: 60, y: 350, w: 960, h: 1230 } : { x: 90, y: 230, w: 1740, h: 790 };
  const slots = ORDER.filter((o) => o < N);
  const titleTokens = tokens(params.title);
  const titleFs = Math.round(fitSize(titleTokens.length, v ? 84 : 92, 48, v ? 11 : 22) * tsize);
  const lands = [...raw.map((_, i) => f2(ats[i] + 0.26)), f2(groupEnd)].join(",");

  return (
    <ScrapStage kit={kit} lands={lands} itemLands={ats.map((a) => a + 0.26)} className="skb-nts">
      <div className="skb-sheet" style={{ transform: `translateY(${f2((1 - sheet) * 104 - out * 104)}%)` }}>
        <PaperBg />
        <KitBox params={params}><CamRoom params={params} safe={SAFE}>
        <div className="skb-nts-title" style={tall ? { left: 70, top: 176, width: 940, fontSize: titleFs } : { left: 90, top: 76, width: 1740, fontSize: titleFs }}>
          <HandText text={params.title} t={t} at={0.28} step={0.05} />
        </div>

        {panels.map((p, i) => {
          const a = groupAt + i * 0.1;
          const k = eInOut(prog(t, a, a + 0.46));
          const themeK = eOut(prog(t, a + 0.3, a + 0.62));
          const fs = solo ? soloFs : Math.min((v ? 74 : 104) * tsize, (flow && !tall ? 340 : p.pw - 110) / Math.max(1, emW(p.name)));
          return (
            <div key={i} className="skb-nts-panel" style={{ left: p.px, top: p.py, width: p.pw + 1, height: p.ph + 1 }}>
              <div className="skb-nts-fill" style={{ background: colors[p.i % 3], transform: `translateY(${f2((1 - k) * 101)}%)` }} />
              {p.name && (
                <div className="skb-nts-theme" style={{ color: kit.on(colors[p.i % 3]), ...(solo ? { left: 0, width: stage.w, textAlign: "center" as const, whiteSpace: "normal" as const, top: soloThemeTop } : { left: v ? 60 : 42, top: flow && !tall ? (p.ph - fs * 1.1) / 2 : p.padTop }), fontSize: fs, opacity: f2(themeK), transform: `translateY(${f2((1 - themeK) * 24)}px)` }}>
                  {p.name}
                </div>
              )}
            </div>
          );
        })}

        {raw.map((m, i) => {
          const f = finals.get(m);
          if (!f) return null;
          const at = ats[i];
          const cell = slots[i] ?? i;
          const col = cell % scCols;
          const row = Math.floor(cell / scCols) % scRows;
          const scW = v ? f.w * 0.86 : Math.min(f.w, (sc.w / scCols) * 0.94);
          const k0 = scW / f.w;
          const scx = sc.x + (col + 0.5) * (sc.w / scCols) + (v ? (i % 2 ? 110 : -110) : ((i * 37) % 31) - 15);
          const scy = sc.y + (row + 0.5) * (sc.h / scRows) + (((i * 53) % 37) - 18);
          const fromLeft = v ? i % 2 === 0 : col < scCols / 2;
          const fx = scx + (fromLeft ? -1 : 1) * stage.w * 0.8;
          const fy = scy + (i % 2 ? -220 : 220);
          const inK = eOut(prog(t, at, at + 0.32));
          const gAt = groupAt + 0.26 + f.order * 0.06;
          const gRaw = prog(t, gAt, gAt + 0.56);
          const gk = eInOut(gRaw);
          const x0 = fx + (scx - fx) * inK;
          const y0 = fy + (scy - fy) * inK;
          const lift = Math.sin(Math.PI * gRaw);
          const x = x0 + (f.x - x0) * gk;
          const y = y0 + (f.y - y0) * gk - lift * 46;
          const rot0 = SCATTER_TILT[i % SCATTER_TILT.length] * (v ? 0.55 : 1) + (1 - inK) * (fromLeft ? -28 : 28);
          const rot = rot0 + (kit.rot(TILTS[f.order % TILTS.length], i, 1.6) - rot0) * gk;
          const scale = (k0 + (1 - k0) * gk) * (inK < 1 ? 1.3 - 0.3 * inK : 1) * (1 + lift * 0.05);
          return (
            <div
              key={i}
              className="skb-nts-strip"
              style={{ left: x - f.w / 2, top: y - f.h / 2, width: f.w, height: f.h, opacity: t < at ? 0 : 1, zIndex: gRaw > 0 && gRaw < 1 ? 5 : 2, transform: `rotate(${f2(rot)}deg) scale(${f2(scale)})` }}
            >
              <div className="skb-nts-slip" style={{ fontSize: f.fs, clipPath: kit.edgeK > 0 ? TORN[(i + kit.seed) % TORN.length] : undefined }}>
                {flow ? <span>{m.text}{m.note && <small className="skb-nts-sub" style={{ fontSize: "0.72em", marginLeft: "0.6em" }}>{m.note}</small>}</span> : <>
                  <span>{m.text}</span>
                  {m.note && <small className="skb-nts-sub" style={{ fontSize: Math.max(26, Math.min(f.fs * 0.66, (f.w - 70) / Math.max(1, emW(m.note)))) }}>{m.note}</small>}
                </>}
              </div>
            </div>
          );
        })}
        </CamRoom></KitBox>
      </div>
      <ScrapCam params={params} t={clock.t} D={clock.D} safe={SAFE} />
    </ScrapStage>
  );
}

export const scrapNotesDef: EffectDef<ScrapNotesParams> = {
  id: "scrap-notes",
  hideControls: ["kDisplay"],
  addedAt: "2026-11-01",
  name: "ScrapNotes",
  description: "便签墙 · 纸条乱飞贴满一墙,色面升起把墙切成几栏,每张飞进自己那栏摆齐,讲分类、把乱的理清",
  tags: ["聚散飞行", "堆叠累积"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "full",

  fn: "points",
  ...camPip(SAFE),
  demo: { title: "先全写下来,再分类", themes: "马上做|下周做|不做了", groups: "1,1,1,2,2,3,3" },
  defaults: {
    ...KIT_DEFAULTS, ...CAM_DEFAULTS, camHome: "br", camStyle: "tag", paper: "", hand: "", layout: "columns",
    title: "",
    themes: "", groups: "",
    items: DEF_ITEMS,
    startAt: 0.55, gap: 0.2, groupAt: 0, ...TIMES_DEFAULTS,
    colorA: "", colorB: "", colorC: "",
    titleSize: 100, itemSize: 100,
  },
  controls: [
    { key: "layout", label: "版式", type: "select", options: [{ label: "色面竖栏", value: "columns" }, { label: "色面横排", value: "rows" }] },
    PAPER_CONTROL, HAND_CONTROL,
    { key: "title", label: "手写标题", type: "text" },
    { key: "items", label: "纸条(写法:要点,说明)", type: "text", list: { max: 9 } },
    { key: "themes", label: "栏名(最多 3 个,可空)", type: "text", list: { max: 3 } },
    { key: "groups", label: "每条归第几栏(如 1,1,2,3;空 = 平分)", type: "text" },
    { key: "startAt", label: "第一张飞入(s)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "gap", label: "每张间隔(s)", type: "range", min: 0.05, max: 3, step: 0.05, unit: "s" },
    { key: "groupAt", label: "第几秒开始归堆(0 = 飞完自动)", type: "range", min: 0, max: 60, step: 0.1, unit: "s" },
    TIMES_CONTROL,
    colorControl("colorA", "第一栏颜色(空 = 跟随)"),
    colorControl("colorB", "第二栏颜色(空 = 跟随)"),
    colorControl("colorC", "第三栏颜色(空 = 跟随)"),
    { key: "titleSize", label: "标题和主题大小", type: "range", min: 50, max: 140, step: 1, unit: "%" },
    { key: "itemSize", label: "纸条字大小", type: "range", min: 60, max: 130, step: 1, unit: "%" },
    ...CAM_CONTROLS,
    ...KIT_CONTROLS,
    ...frameControls("box", "整块内容"),
  ],
  Component: ScrapNotes,
};
