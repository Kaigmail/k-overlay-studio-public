import type { EffectDef, EffectProps } from "../types";
import { useCardElapsed } from "./useTimelineTime";
import { FxVideo, isVideoSrc } from "./MediaImg";
import { imgRetry } from "./imgRetry";
import { ACCENT_OPTIONS, ACCENT_VAR, THEME_OPTIONS } from "./accent";
import { useStageRatio, useStageSize } from "../../stage";
import { dustFieldDef } from "./DustField";
import { useEmph } from "../styles/emph";
import { ClipParadePlate } from "./ClipParadePlate";

export interface ClipParadeParams {
  theme: "dark" | "light";
  /** 排布:整墙平铺 / 原比例拼贴双列收队 / 自由摆放 */
  layout: "grid" | "mixed" | "free";

  /* ── 整墙模式 ── */
  /** 一行一块:「路径 | 素材起始秒 | 标签 | 横/竖」;横竖标记仅用于横竖混排 */
  tiles: string;
  /** 铺墙列数 */
  cols: number;

  /* ── 自由摆放模式(最多 3 块,每块都能在画布上直接拖) ── */
  img1: string;
  clip1: number;
  label1: string;
  x1: number;
  y1: number;
  w1: number;
  img2: string;
  clip2: number;
  label2: string;
  x2: number;
  y2: number;
  w2: number;
  img3: string;
  clip3: number;
  label3: string;
  img4: string;
  clip4: number;
  label4: string;
  x3: number;
  y3: number;
  w3: number;
  x4: number;
  y4: number;
  w4: number;
  /** 自由摆放时的随手歪斜(度,0 = 摆正) */
  tileTilt: number;

  /** 左上角标(EN 等宽) */
  kicker: string;
  /** 角标中文小字 */
  kickerZh: string;
  /** 第一块铺上来的时刻(秒,距卡片 start) */
  buildAt: number;
  /** 逐块进场间隔(ms,按你报名字的节奏) */
  buildStepMs: number;
  /** 开始收队的时刻(秒,距卡片 start) */
  paradeAt: number;
  /** 逐块飞进侧栏的间隔(ms) */
  paradeStepMs: number;
  /** 收队后侧栏落在哪一侧 */
  listSide: "right" | "left";
  /** 收队后缩略图宽度(px):0 = 按块数自动;想让收进侧栏的视频还看得清就调大 */
  listW: number;
  /** ④ 晚进场秒(距卡片 start):0 = 和大家一起进场并收队;>0 = 等别人收队完,
   *  ④ 才在自己的 x4/y4/w4 位置单独进场,并且**不进侧栏**,留在原位常驻。
   *  用法:前几块收到一侧后,另一侧再放一条「对比 / 别人的效果」 */
  lateAt: number;
  /** ④ 往上让位的秒(相对卡起点,0 = 不让;新素材压上来时用) */
  lateShiftAt?: number;
  /** ④ 让位上移多少 px */
  lateShiftY?: number;
  /** 收队后第 n 块的横移 / 纵移 / 加宽(px,相对自动排好的位置;0 = 不动)。
   *  收进侧栏后在画布上拖这一块 = 改 rdx/rdy,拖右下角把手 = 改 rdw。
   *  存成增量而不是绝对坐标:默认 0 就是自动位置,拖动从当前位置累加,不会跳 */
  rdx1: number;
  rdy1: number;
  rdw1: number;
  rdx2: number;
  rdy2: number;
  rdw2: number;
  rdx3: number;
  rdy3: number;
  rdw3: number;
  rdx4: number;
  rdy4: number;
  rdw4: number;
  /** 霓虹边框加在第几块(自由摆放的 1-4;0 = 不加):两段光弧沿这一块的边缘相对绕圈 */
  neonTile: number;
  /** 光弧绕一圈的秒数 */
  neonLapSec: number;
  /** 光弧粗细(px) */
  neonWidth: number;
  /** 外圈柔光强度(0-1,0 = 只要细光弧) */
  neonGlow: number;
  /** 第 n 块下方的大字说明(铺开时显示,收队时淡出;空 = 不要) */
  cap1: string;
  cap2: string;
  cap3: string;
  cap4: string;
  /** 大字说明的样式:plain 普通 / gradient 蓝紫渐变字(会流动)/ code 代码示意图(等宽字 + 光标 + 逐段画出的小示意图) */
  capFx1: "plain" | "gradient" | "code";
  capFx2: "plain" | "gradient" | "code";
  capFx3: "plain" | "gradient" | "code";
  capFx4: "plain" | "gradient" | "code";
  /** 收队后另一侧的大标题(EN 小字 / 大标题 / 中文小字,都可空) */
  titleEn: string;
  title: string;
  titleZh: string;
  /** 顶部安全区(px):避开章节导航条,默认 64 */
  safeTop: number;
  /** 底部字幕安全区(%画面高):原片烧录字幕露出来 */
  safeBottom: number;
  /** 底幕颜色(盖住原片那层) */
  bg: "dark" | "ink" | "cream" | "accent" | "gradient" | "none";
  /** 底幕素材:循环视频或图,铺满底幕当动态背景;空 = 纯色。收队时跟底幕一起淡出 */
  bgSrc: string;
  /** 底幕叠光尘:在底幕上画 dust-field 光尘(颜色跟强调色),压在录屏窗下面,收队时一起淡出。
   *  不能拿单独一张 dust-field 卡垫在下面:那张卡是透明的,垫下面会被本卡底幕盖住,
   *  放上面又会飘到录屏窗上 */
  bgDust: boolean;
  /** 底幕不透明度(0.2-1,越小越透出原片) */
  bgAlpha: number;
  /** 底幕边缘羽化(px):0 = 硬边(生硬),给到 80-160 就化开了 */
  bgFeather: number;
  /** 底幕左右内缩(px):不铺满整宽,收成一条带 */
  bgInsetX: number;
  accent: string;
}

interface Placed {
  src: string;
  clip: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  orientation?: "landscape" | "portrait";
  /** 素材原始宽高比。mixed 模式填了它就按原比例拼贴，不再塞进横/竖模板。 */
  aspect?: number;
  z?: number;
  /** 这块在画布上拖动时写回的参数名(自由摆放模式才有) */
  keyX?: string;
  keyY?: string;
  /** 晚进场的那块:不参加收队,自己按 lateAt 进场后留在原位 */
  late?: boolean;
  /** 自由摆放时这是第几块(1-4),收队后的拖动/缩放参数按它取名 */
  num?: number;
}

const parseTiles = (raw: string) =>
  (raw ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 12)
    .map((line) => {
      const [src = "", clip = "0", label = "", rawOrientation = ""] = line
        .split("|")
        .map((part) => part.trim());
      const portrait = ["v", "竖", "竖版", "portrait"].includes(rawOrientation.toLowerCase());
      const dim = rawOrientation.match(/^(\d+(?:\.\d+)?)\s*[x×:]\s*(\d+(?:\.\d+)?)$/i);
      const numericAspect = Number(rawOrientation);
      const aspect = dim
        ? Number(dim[1]) / Math.max(1, Number(dim[2]))
        : Number.isFinite(numericAspect) && numericAspect > 0
          ? numericAspect
          : undefined;
      return {
        src,
        clip: parseFloat(clip) || 0,
        label,
        orientation: portrait ? ("portrait" as const) : ("landscape" as const),
        aspect,
      };
    });

const MIXED_SLOTS = {
  landscape: [
    [2, 0, 2, 1],
    [2, 1, 2, 1],
    [0, 2, 2, 1],
    [2, 2, 2, 1],
    [4, 2, 2, 1],
  ],
  portrait: [
    [0, 0, 1, 2],
    [1, 0, 1, 2],
    [4, 0, 1, 2],
    [5, 0, 1, 2],
  ],
} as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** 飞行曲线:起步快、落位稳(收队要"排得整齐",不能软绵绵) */
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** 自由摆放的随手歪斜:三块各歪一点,不规整才像"摆上去的" */
const FREE_ROT = [-1, 0.7, -0.5, 1.1];

/**
 * 素材墙收队:
 * 视频片段逐块进场各自播放(每块带名字标签),讲完之后按顺序飞进
 * 一侧的竖排清单缩成缩略图常驻,人物重新露出,另一侧砸出结论大标题。
 * 两种排布:整墙平铺(素材多)/ 自由摆放(2-3 条,每块直接在画布上拖)。
 * 独占全屏,勿与其他卡同屏;safeTop 避开章节条,safeBottom 留出烧录字幕。
 * listW 可把收队后的缩略图放大到看得清;lateAt 让 ④ 在收队之后才从另一侧进场
 * 并留在原位(「左右两块→收到右边上下排→左边再进一条对比」的三拍就是这么排)。
 */
function ClipParadeClassic({ params, playToken }: EffectProps<ClipParadeParams>) {
  const { w: STAGE_W, h: STAGE_H } = useStageSize();
  const V = useStageRatio() === "v";
  const elapsed = useCardElapsed(params as any, playToken);
  const {
    layout,
    cols,
    kicker,
    kickerZh,
    buildAt,
    buildStepMs,
    paradeAt,
    paradeStepMs,
    listSide,
    listW,
    lateAt,
    lateShiftAt,
    lateShiftY,
    titleEn,
    title,
    titleZh,
    safeTop,
    safeBottom,
    tileTilt,
    bg,
    bgSrc,
    bgDust,
    bgAlpha,
    bgFeather,
    bgInsetX,
    accent,
  } = params;

  const top = Math.max(0, safeTop ?? 64);
  const wallBottom = STAGE_H * (1 - Math.max(0, Math.min(30, safeBottom)) / 100);
  const wallH = Math.max(120, wallBottom - top);

  // ── 每块的"进场位置"(整墙 = 算出来的格子;自由 = 你拖出来的坐标) ──
  const placed: Placed[] = [];
  if (layout === "free") {
    const p = params as unknown as Record<string, string | number>;
    for (let i = 1; i <= 4; i++) {
      const src = String(p[`img${i}`] ?? "");
      const label = String(p[`label${i}`] ?? "");
      if (!src && !label) continue;
      const w = Number(p[`w${i}`]) || 720;
      placed.push({
        src,
        clip: Number(p[`clip${i}`]) || 0,
        label,
        x: Number(p[`x${i}`]) || 0,
        y: Number(p[`y${i}`]) || 0,
        w,
        h: (w * 9) / 16,
        // 晚进场的 ④ 是单独立着的对比窗,摆正不歪(它不参加收队,歪了会一直歪着)
        rot: i === 4 && (lateAt ?? 0) > 0 ? 0 : (FREE_ROT[i - 1] ?? 0) * (tileTilt ?? 0),
        keyX: `x${i}`,
        keyY: `y${i}`,
        late: i === 4 && (lateAt ?? 0) > 0,
        num: i,
      });
    }
  } else if (layout === "mixed") {
    const list = parseTiles(params.tiles);
    const native = list.some((t) => t.aspect);
    if (native && !V) {
      // 两排无重叠拼贴:第一排 4 块,第二排 5 块,口播放在第二排正中。
      // 每排用源宽高比反算统一行高,横向恰好填进安全宽度;两排再整体垂直居中。
      const rows = [[1, 2, 3, 4], [5, 6, 0, 7, 8]];
      const gapX = 18;
      const gapY = 24;
      const side = 40;
      const availableW = STAGE_W - side * 2;
      const rowMetrics = rows.map((indices) => {
        const aspects = indices.map((i) => list[i]?.aspect ?? (list[i]?.orientation === "portrait" ? 0.68 : 1.68));
        const h = (availableW - gapX * Math.max(0, indices.length - 1)) / aspects.reduce((sum, a) => sum + a, 0);
        return { indices, aspects, h };
      });
      const naturalH = rowMetrics.reduce((sum, row) => sum + row.h, 0) + gapY;
      const scale = Math.min(1, wallH / naturalH);
      const totalH = rowMetrics.reduce((sum, row) => sum + row.h * scale, 0) + gapY;
      let y = top + (wallH - totalH) / 2;
      rowMetrics.forEach((row) => {
        const h = row.h * scale;
        const widths = row.aspects.map((aspect) => h * aspect);
        const rowW = widths.reduce((sum, w) => sum + w, 0) + gapX * Math.max(0, widths.length - 1);
        let x = (STAGE_W - rowW) / 2;
        row.indices.forEach((sourceIndex, rank) => {
          const t = list[sourceIndex];
          if (!t) return;
          const aspect = row.aspects[rank];
          const w = widths[rank];
          placed.push({ ...t, aspect, x, y, w, h, rot: 0, z: 1 });
          x += w + gapX;
        });
        y += h + gapY;
      });
    } else {
      const gap = 8;
      const cellW = STAGE_W / 6;
      const cellH = wallH / 3;
      const used = { landscape: 0, portrait: 0 };
      list.forEach((t, i) => {
        const orientation = t.orientation ?? "landscape";
        const slot = MIXED_SLOTS[orientation][used[orientation]++];
        if (!slot) {
          const w = STAGE_W / 3;
          const h = wallH / 3;
          placed.push({ ...t, x: (i % 3) * w, y: top + Math.floor(i / 3) * h, w, h, rot: 0 });
          return;
        }
        const [col, row, colSpan, rowSpan] = slot;
        placed.push({
          ...t,
          x: col * cellW + gap / 2,
          y: top + row * cellH + gap / 2,
          w: colSpan * cellW - gap,
          h: rowSpan * cellH - gap,
          rot: 0,
        });
      });
    }
  } else {
    const list = parseTiles(params.tiles);
    const nCols = Math.max(1, Math.min(4, Math.round(cols) || 3));
    const rows = Math.ceil((list.length || 1) / nCols);
    const gap = 6;
    const cellW = STAGE_W / nCols;
    const cellH = wallH / rows;
    list.forEach((t, i) => {
      placed.push({
        ...t,
        x: (i % nCols) * cellW + gap / 2,
        y: top + Math.floor(i / nCols) * cellH + gap / 2,
        w: cellW - gap,
        h: cellH - gap,
        rot: 0,
      });
    });
  }

  // 侧栏只排"参加收队"的块;晚进场的 ④ 不占侧栏位置
  const railIdx = new Map<number, number>();
  placed.forEach((t, i) => { if (!t.late) railIdx.set(i, railIdx.size); });
  const n = Math.max(railIdx.size, 1);
  // 收队落位 —— 横版收进侧栏(缩略图竖排),竖版收到底部(横排一条)。
  // 竖版只有 1080 宽,留不出侧栏:一条 470 宽的侧栏要吃掉 44% 画面,
  // 剩下的墙面根本铺不开。所以竖版一律收到下面横着排。
  const rail = V
    ? (() => {
        const pad = 60;
        const gap = 14;
        const w = Math.min(280, (STAGE_W - pad * 2 - gap * (n - 1)) / n);
        const h = w / 1.68;
        const span = w * n + gap * (n - 1);
        return {
          w,
          h,
          x0: Math.round((STAGE_W - span) / 2),
          y0: Math.round(wallBottom - h - 32),
          dx: w + gap,
          dy: 0,
        };
      })()
    : (() => {
        // 块数少就让缩略图大一点;填了 listW 就按它来(想看清内容时调大)
        const itemCap = n <= 2 ? 158 : n <= 4 ? 122 : 96;
        const custom = (listW ?? 0) > 0;
        const itemH = custom ? listW / 1.68 : Math.min(itemCap, (wallH - 80) / n);
        const w = itemH * 1.68;
        return {
          w,
          h: itemH - 8,
          // 自定义宽度时右边多留 140px:标签挂在缩略图右侧,不留就被画面边裁掉
          x0: listSide === "right" ? (custom ? STAGE_W - w - 230 : STAGE_W - 470) : 60,
          y0: top + (wallH - n * itemH) / 2,
          dx: 0,
          dy: itemH,
        };
      })();

  // 横竖混排的收队终态:竖版一列、横版一列。两列作为一个整体靠左/右放置,
  // 给同时出现的结论文字留下画面主体区。
  const mixedRailTargets = new Map<number, { x: number; y: number; w: number; h: number }>();
  if (layout === "mixed" && !V) {
    const gap = 12;
    const columnGap = 18;
    if (placed.some((t) => t.aspect)) {
      const columns: Array<Array<{ t: Placed; i: number }>> = [[], []];
      const units = [0, 0];
      placed.forEach((t, i) => {
        if (t.late) return;
        const col = units[0] <= units[1] ? 0 : 1;
        columns[col].push({ t, i });
        units[col] += 1 / Math.max(0.35, t.aspect ?? 1.68);
      });
      const maxCount = Math.max(columns[0].length, columns[1].length);
      const columnW = Math.min(220, (wallH - gap * Math.max(0, maxCount - 1)) / Math.max(units[0], units[1], 1));
      const groupW = columnW * 2 + columnGap;
      const groupX = listSide === "right" ? STAGE_W - groupW - 60 : 60;
      columns.forEach((items, col) => {
        const totalH = items.reduce((sum, { t }) => sum + columnW / Math.max(0.35, t.aspect ?? 1.68), 0) + gap * Math.max(0, items.length - 1);
        let y = top + (wallH - totalH) / 2;
        items.forEach(({ t, i }) => {
          const h = columnW / Math.max(0.35, t.aspect ?? 1.68);
          mixedRailTargets.set(i, { x: groupX + col * (columnW + columnGap), y, w: columnW, h });
          y += h + gap;
        });
      });
    } else {
      const portraitItems = placed.map((t, i) => ({ t, i })).filter(({ t }) => t.orientation === "portrait" && !t.late);
      const landscapeItems = placed.map((t, i) => ({ t, i })).filter(({ t }) => t.orientation !== "portrait" && !t.late);
      const portraitH = Math.min(196, (wallH - gap * Math.max(0, portraitItems.length - 1)) / Math.max(1, portraitItems.length));
      const portraitW = portraitH * 0.72;
      const landscapeH = Math.min(136, (wallH - gap * Math.max(0, landscapeItems.length - 1)) / Math.max(1, landscapeItems.length));
      const landscapeW = landscapeH * 1.68;
      const groupW = portraitW + columnGap + landscapeW;
      const groupX = listSide === "right" ? STAGE_W - groupW - 60 : 60;
      const portraitY = top + (wallH - (portraitH * portraitItems.length + gap * Math.max(0, portraitItems.length - 1))) / 2;
      const landscapeY = top + (wallH - (landscapeH * landscapeItems.length + gap * Math.max(0, landscapeItems.length - 1))) / 2;
      portraitItems.forEach(({ i }, rank) => mixedRailTargets.set(i, { x: groupX, y: portraitY + rank * (portraitH + gap), w: portraitW, h: portraitH }));
      landscapeItems.forEach(({ i }, rank) => mixedRailTargets.set(i, { x: groupX + portraitW + columnGap, y: landscapeY + rank * (landscapeH + gap), w: landscapeW, h: landscapeH }));
    }
  }

  const paradeSpan = ((n - 1) * paradeStepMs) / 1000 + 0.85;
  const paradeAll = clamp01((elapsed - paradeAt) / Math.max(paradeSpan, 0.4));
  const titleP = clamp01((elapsed - paradeAt - paradeSpan * 0.55) / 0.7);
  const kickerP = clamp01((elapsed - buildAt) / 0.5) * (1 - clamp01((elapsed - paradeAt) / 0.5));

  return (
    <div
      className="clp hud"
      data-side={listSide}
      data-layout={layout}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent] }}
    >
      {(bg !== "none" || bgSrc || bgDust) && (
        <div
          className="clp-backdrop"
          data-bg={bg}
          style={{
            opacity: (1 - paradeAll) * (bgAlpha ?? 0.92),
            top,
            height: wallH,
            left: bgInsetX ?? 0,
            right: bgInsetX ?? 0,
            ["--clp-f" as string]: `${bgFeather ?? 0}px`,
            // 蓝紫渐变:两团光斑按时间轴缓慢漂动(不用 CSS 动画,导出逐帧一致)
            ...(bg === "gradient"
              ? {
                  background: [
                    `radial-gradient(60% 70% at ${(30 + Math.sin(elapsed * 0.6) * 8).toFixed(2)}% ${(35 + Math.cos(elapsed * 0.5) * 6).toFixed(2)}%, rgba(64, 110, 255, 0.55), transparent 70%)`,
                    `radial-gradient(55% 65% at ${(72 + Math.cos(elapsed * 0.55) * 8).toFixed(2)}% ${(68 + Math.sin(elapsed * 0.45) * 7).toFixed(2)}%, rgba(150, 80, 255, 0.55), transparent 70%)`,
                    "linear-gradient(160deg, #0a0d24, #120a2a 55%, #07060f)",
                  ].join(", "),
                }
              : {}),
          }}
        >
          {bgSrc &&
            (isVideoSrc(bgSrc) ? (
              <FxVideo className="clp-bgmedia" src={bgSrc} tStart={(params as any).__start ?? 0} loop />
            ) : (
              <img className="clp-bgmedia" src={bgSrc} alt="" onError={imgRetry(bgSrc)} />
            ))}
          {bgDust && (
            <dustFieldDef.Component
              params={{ ...dustFieldDef.defaults, theme: "dark", accent }}
              playToken={playToken}
            />
          )}
        </div>
      )}

      {placed.map((t, i) => {
        const r = railIdx.get(i) ?? 0;
        // 晚进场的块:到 lateAt 才进,不参加收队(p 恒为 0,留在自己的位置)
        const b = t.late
          ? clamp01((elapsed - lateAt) / 0.45)
          : clamp01((elapsed - buildAt - (i * buildStepMs) / 1000) / 0.45);
        const p = t.late ? 0 : clamp01((elapsed - paradeAt - (r * paradeStepMs) / 1000) / 0.85);
        const e = easeInOut(p);
        // 收队后的手调增量:每块各记各的,默认 0 = 自动排好的位置和大小
        const k = t.num;
        const pp = params as unknown as Record<string, number>;
        const rdx = k ? Number(pp[`rdx${k}`]) || 0 : 0;
        const rdy = k ? Number(pp[`rdy${k}`]) || 0 : 0;
        const rdw = k ? Number(pp[`rdw${k}`]) || 0 : 0;
        const mixedTarget = mixedRailTargets.get(i);
        const targetW = mixedTarget?.w ?? rail.w;
        const targetH = mixedTarget?.h ?? rail.h;
        const targetX = mixedTarget?.x ?? rail.x0 + r * rail.dx;
        const targetY = mixedTarget?.y ?? rail.y0 + r * rail.dy;
        const railW = Math.max(120, targetW + rdw);
        const railH = railW * (targetH / targetW);
        const x = t.x + (targetX + rdx - t.x) * e;
        // ④ 让位:新素材压上来时,晚进场的那块缓缓上移腾出下面
        const shift =
          t.late && (lateShiftAt ?? 0) > 0
            ? (lateShiftY ?? 0) * (1 - Math.pow(1 - clamp01((elapsed - (lateShiftAt ?? 0)) / 0.5), 3))
            : 0;
        const y = t.y + (targetY + rdy - t.y) * e - shift;
        const w = t.w + (railW - t.w) * e;
        const h = t.h + (railH - t.h) * e;
        const inList = p > 0.5;
        // 拖动写哪个参数:铺开时改进场位置 x/y,收进侧栏后改收队增量 rdx/rdy
        const dragX = inList && k ? `rdx${k}` : t.keyX;
        const dragY = inList && k ? `rdy${k}` : t.keyY;
        // 右下角把手:铺开时改 w,收进侧栏后改 rdw(整墙模式没有把手)
        const gripKey = !k ? undefined : inList ? `rdw${k}` : `w${k}`;
        return (
          <div
            key={i}
            className={`clp-tile ${inList ? "is-list" : ""}`}
            data-drag-x={dragX}
            data-drag-y={dragY}
            style={{
              left: x,
              top: y,
              width: w,
              height: h,
              zIndex: t.z ?? 1,
              opacity: b,
              transform: `translateY(${(1 - b) * 26}px) rotate(${t.rot * (1 - e)}deg)`,
            }}
          >
            <div data-fx-role="frame" className="clp-screen">
              {t.src ? (
                isVideoSrc(t.src) ? (
                  <FxVideo
                    src={t.src}
                    tStart={(params as any).__start ?? 0}
                    clipStart={t.clip}
                    loop
                  />
                ) : (
                  <img src={t.src} alt="" onError={imgRetry(t.src)} />
                )
              ) : (
                <div className="clp-empty">上传视频(右栏「选择图/视频」)</div>
              )}
            </div>
            {t.label && <span data-fx-role="label" className="clp-label">{t.label}</span>}
            {gripKey && (
              <span
                className="clp-grip"
                /* 横向拖 = 改宽度(高度按比例跟着走);纵向那一路 clipGripDY 没人读,
                   只是 Canvas 认把手要成对的 data-drag-x/y */
                data-drag-x={gripKey}
                data-drag-y="clipGripDY"
                title="拖我改大小"
              />
            )}
            {k !== undefined && k === (Number((params as unknown as { neonTile?: number }).neonTile) || 0) && (() => {
              // 霓虹边框:按「沿周长走了多少」均匀推进光弧,再换算成从中心看过去的角度,
              // 交给 conic-gradient 画;环形遮罩只留边缘一圈。进度全由时间轴算,导出逐帧一致
              const np = params as unknown as { neonLapSec?: number; neonWidth?: number; neonGlow?: number };
              const lapSec = Math.max(0.5, Number(np.neonLapSec) || 4);
              const since = elapsed - (t.late ? lateAt : buildAt);
              const u = (((since / lapSec) % 1) + 1) % 1;
              let run = u * 2 * (w + h);
              let px = 0;
              let py = 0;
              if (run < w) { px = run; py = 0; }
              else if ((run -= w) < h) { px = w; py = run; }
              else if ((run -= h) < w) { px = w - run; py = h; }
              else { run -= w; px = 0; py = h - run; }
              const ang = (Math.atan2(px - w / 2, h / 2 - py) * 180) / Math.PI;
              const span = 80;
              const arc = (base: number) =>
                `transparent ${base}deg, var(--hud-acc) ${base + span * 0.35}deg, var(--hud-acc) ${base + span * 0.65}deg, transparent ${base + span}deg`;
              const grad = `conic-gradient(from ${(ang - span / 2).toFixed(2)}deg, ${arc(0)}, transparent 180deg, ${arc(180)}, transparent 360deg)`;
              const nw = Math.max(1, Number(np.neonWidth) || 4);
              const glowRaw = Number(np.neonGlow);
              const glow = Number.isFinite(glowRaw) ? Math.max(0, Math.min(1, glowRaw)) : 0.8;
              return (
                <span className="clp-neon" style={{ ["--clp-nw" as string]: `${nw}px` }}>
                  <i className="clp-neon-base" />
                  {glow > 0 && <i className="clp-neon-ring clp-neon-glow" style={{ background: grad, opacity: glow }} />}
                  <i className="clp-neon-ring" style={{ background: grad }} />
                </span>
              );
            })()}
            {k !== undefined && (() => {
              const cp = params as unknown as Record<string, string>;
              const text = String(cp[`cap${k}`] ?? "").trim();
              if (!text) return null;
              const fx = cp[`capFx${k}`] || "plain";
              // 跟着这一块一起进场,收队开始就淡出(收进侧栏后没地方放大字)
              const appearAt = t.late ? lateAt : buildAt + (i * buildStepMs) / 1000;
              const since = Math.max(0, elapsed - appearAt);
              const capOp = 1 - clamp01(p * 2.5);
              if (fx === "gradient") {
                return (
                  <div
                    data-fx-role="label"
                    className="clp-cap clp-cap--gradient"
                    style={{ opacity: capOp, backgroundPosition: `${((since * 40) % 200).toFixed(1)}% 50%` }}
                  >
                    {text}
                  </div>
                );
              }
              if (fx === "code") {
                const draw = clamp01((since - 0.15) / 0.7);
                const node = (n: number) => clamp01((since - 0.1 - n * 0.2) / 0.25);
                const caretOn = Math.floor(since * 2.4) % 2 === 0;
                return (
                  <div data-fx-role="label" className="clp-cap clp-cap--code" style={{ opacity: capOp }}>
                    <span className="clp-cap-code">
                      <b>&lt;/&gt;</b> {text}
                      <i className="clp-caret" style={{ opacity: caretOn ? 1 : 0 }} />
                    </span>
                    <svg className="clp-cap-diagram" viewBox="0 0 264 72" aria-hidden="true">
                      {[4, 102, 200].map((x, n) => (
                        <g key={n} style={{ opacity: node(n) }}>
                          <rect x={x} y={16} width={60} height={40} rx={8} />
                          <line x1={x + 12} y1={30} x2={x + 48} y2={30} />
                          <line x1={x + 12} y1={42} x2={x + 36} y2={42} />
                        </g>
                      ))}
                      {[
                        [64, 102],
                        [162, 200],
                      ].map(([x1, x2], n) => (
                        <path
                          key={`c${n}`}
                          className="clp-cap-link"
                          d={`M${x1} 36 L${x2 - 6} 36 M${x2 - 12} 30 L${x2 - 4} 36 L${x2 - 12} 42`}
                          pathLength={1}
                          style={{ strokeDasharray: 1, strokeDashoffset: 1 - clamp01(draw * 2 - n) }}
                        />
                      ))}
                    </svg>
                  </div>
                );
              }
              return (
                <div data-fx-role="label" className="clp-cap" style={{ opacity: capOp }}>
                  {text}
                </div>
              );
            })()}
          </div>
        );
      })}

      {(kicker || kickerZh) && (
        <div className="clp-kicker" style={{ opacity: kickerP, top: top + 16 }}>
          {kicker && <b data-small-text="kicker">{kicker}</b>}
          {kickerZh && <i data-small-text="kickerZh">{kickerZh}</i>}
        </div>
      )}

      {(title || titleEn || titleZh) && (
        <div
          data-fx-role="label" className="clp-title"
          style={{ opacity: titleP, transform: `translateY(calc(-50% + ${(1 - titleP) * 26}px))` }}
        >
          {titleEn && <b>{titleEn}</b>}
          {title && <strong>{title}</strong>}
          {titleZh && <i>{titleZh}</i>}
        </div>
      )}
    </div>
  );
}

/** 醒目=垫底板 / 精修·无底板时换成 ClipParadePlate(逐帧动画版);其余情况原卡原样 */
function ClipParade(props: EffectProps<ClipParadeParams>) {
  return useEmph() === "plate" && props.params.layout !== "mixed"
    ? <ClipParadePlate {...props} />
    : <ClipParadeClassic {...props} />;
}

export const clipParadeDef: EffectDef<ClipParadeParams> = {
  id: "clip-parade",
  /** 不吃「卡片大小」:每块自带 x/y/宽,整卡缩放会把拖拽坐标算错 */
  scalable: false,
  movable: false,
  name: "ClipParade",
  description: "素材墙收队 · 视频铺开 → 依次排队进侧栏",
  tags: ["聚散飞行", "塌缩收拢"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    layout: "free",
    tiles: "",
    cols: 3,
    img1: "",
    clip1: 0,
    label1: "",
    x1: 90,
    y1: 150,
    w1: 720,
    img2: "",
    clip2: 0,
    label2: "",
    x2: 950,
    y2: 130,
    w2: 800,
    img3: "",
    clip3: 0,
    label3: "",
    img4: "",
    clip4: 0,
    label4: "",
    x4: 980,
    y4: 470,
    w4: 700,
    x3: 430,
    y3: 520,
    w3: 700,
    tileTilt: 2,
    kicker: "",
    kickerZh: "",
    buildAt: 0.2,
    buildStepMs: 400,
    paradeAt: 6,
    paradeStepMs: 140,
    listSide: "right",
    listW: 0,
    lateAt: 0,
    lateShiftAt: 0,
    lateShiftY: 0,
    rdx1: 0,
    rdy1: 0,
    rdw1: 0,
    rdx2: 0,
    rdy2: 0,
    rdw2: 0,
    rdx3: 0,
    rdy3: 0,
    rdw3: 0,
    rdx4: 0,
    rdy4: 0,
    rdw4: 0,
    neonTile: 0,
    neonLapSec: 4,
    neonWidth: 4,
    neonGlow: 0.8,
    cap1: "",
    cap2: "",
    cap3: "",
    cap4: "",
    capFx1: "plain",
    capFx2: "plain",
    capFx3: "plain",
    capFx4: "plain",
    titleEn: "",
    title: "",
    titleZh: "",
    safeTop: 64,
    safeBottom: 12,
    bg: "dark",
    bgSrc: "",
    bgDust: false,
    bgAlpha: 0.92,
    bgFeather: 90,
    bgInsetX: 0,
    accent: "blue",
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "layout",
      label: "排布",
      type: "select",
      options: [
        { label: "自由摆放(2-4 条 · 每块可拖)", value: "free" },
        { label: "整墙平铺(素材多)", value: "grid" },
        { label: "原比例拼贴 · 双列收队(9 条)", value: "mixed" },
      ],
    },

    { key: "img1", label: "① 视频/图", type: "text" },
    { key: "label1", label: "① 标签", type: "text" },
    { key: "clip1", label: "① 从第几秒开始播", type: "range", min: 0, max: 600, step: 0.01, unit: "s" },
    { key: "w1", label: "① 大小(宽 px)", type: "range", min: 240, max: 1400, step: 20, unit: "px" },
    { key: "x1", label: "① 横向(px)", type: "range", min: -200, max: 1800, step: 10, unit: "px" },
    { key: "y1", label: "① 纵向(px)", type: "range", min: 0, max: 980, step: 10, unit: "px" },

    { key: "img2", label: "② 视频/图", type: "text" },
    { key: "label2", label: "② 标签", type: "text" },
    { key: "clip2", label: "② 从第几秒开始播", type: "range", min: 0, max: 600, step: 0.01, unit: "s" },
    { key: "w2", label: "② 大小(宽 px)", type: "range", min: 240, max: 1400, step: 20, unit: "px" },
    { key: "x2", label: "② 横向(px)", type: "range", min: -200, max: 1800, step: 10, unit: "px" },
    { key: "y2", label: "② 纵向(px)", type: "range", min: 0, max: 980, step: 10, unit: "px" },

    { key: "img3", label: "③ 视频/图", type: "text" },
    { key: "label3", label: "③ 标签", type: "text" },
    { key: "clip3", label: "③ 从第几秒开始播", type: "range", min: 0, max: 600, step: 0.01, unit: "s" },
    { key: "w3", label: "③ 大小(宽 px)", type: "range", min: 240, max: 1400, step: 20, unit: "px" },
    { key: "x3", label: "③ 横向(px)", type: "range", min: -200, max: 1800, step: 10, unit: "px" },
    { key: "y3", label: "③ 纵向(px)", type: "range", min: 0, max: 980, step: 10, unit: "px" },

    { key: "img4", label: "④ 视频/图", type: "text" },
    { key: "label4", label: "④ 标签", type: "text" },
    { key: "clip4", label: "④ 从第几秒开始播", type: "range", min: 0, max: 600, step: 1, unit: "s" },
    { key: "w4", label: "④ 大小(宽 px)", type: "range", min: 240, max: 1400, step: 20, unit: "px" },
    { key: "x4", label: "④ 横向(px)", type: "range", min: -200, max: 1800, step: 10, unit: "px" },
    { key: "y4", label: "④ 纵向(px)", type: "range", min: 0, max: 980, step: 10, unit: "px" },
    {
      key: "lateAt",
      label: "④ 晚进场秒(0 = 一起进;>0 = 别人收队后才进,且不进侧栏)",
      type: "range",
      min: 0,
      max: 40,
      step: 0.1,
      unit: "s",
    },
    { key: "lateShiftAt", label: "④ 让位的秒(0 = 不让)", type: "range", min: 0, max: 20, step: 0.1, unit: "s" },
    { key: "lateShiftY", label: "④ 让位上移", type: "range", min: 0, max: 400, step: 10, unit: "px" },
    { key: "tileTilt", label: "随手歪斜(度)", type: "range", min: 0, max: 6, step: 0.5, unit: "°" },

    {
      key: "tiles",
      label: "整墙模式的素材(一行一块:路径|起始秒|标签)",
      type: "textarea",
    },
    { key: "cols", label: "整墙列数", type: "range", min: 2, max: 4, step: 1, unit: "列" },

    { key: "kicker", label: "左上角标(EN)", type: "text" },
    { key: "kickerZh", label: "角标中文小字", type: "text" },
    { key: "buildAt", label: "开始进场(s)", type: "range", min: 0, max: 10, step: 0.1, unit: "s" },
    {
      key: "buildStepMs",
      label: "逐块进场间隔",
      type: "range",
      min: 80,
      max: 1600,
      step: 20,
      unit: "ms",
    },
    { key: "paradeAt", label: "开始收队(s)", type: "range", min: 0, max: 40, step: 0.1, unit: "s" },
    {
      key: "paradeStepMs",
      label: "逐块收队间隔",
      type: "range",
      min: 40,
      max: 600,
      step: 20,
      unit: "ms",
    },
    {
      key: "listSide",
      label: "收队到哪一侧",
      type: "select",
      options: [
        { label: "右侧", value: "right" },
        { label: "左侧", value: "left" },
      ],
    },
    { key: "listW", label: "收队后缩略宽度(px,0 = 自动)", type: "range", min: 0, max: 900, step: 10, unit: "px" },
    { key: "rdx1", label: "① 收队后横移(也可直接在画布上拖)", type: "range", min: -1600, max: 600, step: 10, unit: "px" },
    { key: "rdy1", label: "① 收队后纵移", type: "range", min: -800, max: 800, step: 10, unit: "px" },
    { key: "rdw1", label: "① 收队后加宽(拖右下角把手也行)", type: "range", min: -400, max: 1000, step: 10, unit: "px" },
    { key: "rdx2", label: "② 收队后横移", type: "range", min: -1600, max: 600, step: 10, unit: "px" },
    { key: "rdy2", label: "② 收队后纵移", type: "range", min: -800, max: 800, step: 10, unit: "px" },
    { key: "rdw2", label: "② 收队后加宽", type: "range", min: -400, max: 1000, step: 10, unit: "px" },
    { key: "rdx3", label: "③ 收队后横移", type: "range", min: -1600, max: 600, step: 10, unit: "px" },
    { key: "rdy3", label: "③ 收队后纵移", type: "range", min: -800, max: 800, step: 10, unit: "px" },
    { key: "rdw3", label: "③ 收队后加宽", type: "range", min: -400, max: 1000, step: 10, unit: "px" },
    { key: "rdx4", label: "④ 收队后横移", type: "range", min: -1600, max: 600, step: 10, unit: "px" },
    { key: "rdy4", label: "④ 收队后纵移", type: "range", min: -800, max: 800, step: 10, unit: "px" },
    { key: "rdw4", label: "④ 收队后加宽", type: "range", min: -400, max: 1000, step: 10, unit: "px" },
    { key: "neonTile", label: "霓虹边框加在第几块(0 = 不加)", type: "range", min: 0, max: 4, step: 1, unit: "" },
    { key: "neonLapSec", label: "霓虹光弧绕一圈(秒)", type: "range", min: 1, max: 12, step: 0.5, unit: "s" },
    { key: "neonWidth", label: "霓虹光弧粗细", type: "range", min: 1, max: 10, step: 1, unit: "px" },
    { key: "neonGlow", label: "霓虹外圈柔光", type: "range", min: 0, max: 1, step: 0.05, unit: "" },
    ...[1, 2, 3, 4].flatMap((n) => [
      { key: `cap${n}`, label: `${"①②③④"[n - 1]} 下方大字说明(铺开时显示,空 = 不要)`, type: "text" as const },
      {
        key: `capFx${n}`,
        label: `${"①②③④"[n - 1]} 大字样式`,
        type: "select" as const,
        options: [
          { label: "普通", value: "plain" },
          { label: "蓝紫渐变字(会流动)", value: "gradient" },
          { label: "代码示意图(光标 + 画出小图)", value: "code" },
        ],
      },
    ]),
    { key: "titleEn", label: "收队后·EN 小字", type: "text" },
    { key: "title", label: "收队后·大标题", type: "text" },
    { key: "titleZh", label: "收队后·中文小字", type: "text" },
    { key: "safeTop", label: "顶部安全区(避开章节条 px)", type: "range", min: 0, max: 200, step: 4, unit: "px" },
    {
      key: "safeBottom",
      label: "底部字幕安全区(%)",
      type: "range",
      min: 0,
      max: 25,
      step: 1,
      unit: "%",
    },
    {
      key: "bg",
      label: "底幕颜色",
      type: "select",
      options: [
        { label: "暗黑", value: "dark" },
        { label: "墨蓝", value: "ink" },
        { label: "米白", value: "cream" },
        { label: "跟点缀色", value: "accent" },
        { label: "蓝紫渐变(光斑会漂动)", value: "gradient" },
        { label: "不要底幕(透出原片)", value: "none" },
      ],
    },
    { key: "bgSrc", label: "底幕素材(循环视频/图,空 = 纯色)", type: "text" },
    { key: "bgDust", label: "底幕叠光尘(dust-field,颜色跟强调色)", type: "toggle" },
    { key: "bgAlpha", label: "底幕透明度", type: "range", min: 0.2, max: 1, step: 0.02, unit: "" },
    { key: "bgFeather", label: "底幕边缘羽化(px)", type: "range", min: 0, max: 240, step: 10, unit: "px" },
    { key: "bgInsetX", label: "底幕左右内缩(px)", type: "range", min: 0, max: 420, step: 10, unit: "px" },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
  ],
  Component: ClipParade,
};
