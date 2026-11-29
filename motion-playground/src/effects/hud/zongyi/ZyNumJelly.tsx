import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { parseCardNumber, withUnit } from "../../cardNumber";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, prog, ring,
  safeZone, SHAPES, textUnits, useLook, useZyClock, type ZyLookParams, ZyStage,
  sizeOf,
} from "./kit";

export interface ZyNumJellyParams extends ZyLookParams {
  value: string;
  unit: string;
  label: string;
  note: string;
  /** 一排横着挤 / 一摞从底下顶 / 端在托盘上 */
  layout: "row" | "tower" | "tray";
  side: "left" | "right";
  titleSize: number;
  /** 每一位隔多久砸进来 */
  hitGap: number;
  /** 果冻有多软 */
  soft: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

/** 把 100×100 的外形拆成一串点,果冻才能真的变形,不是整块缩放 */
const ARCH_PTS: [number, number][] = [
  ...Array.from({ length: 28 }, (_, i): [number, number] => {
    const a = Math.PI + (i / 27) * Math.PI;
    return [50 + 46 * Math.cos(a), 52 + 46 * Math.sin(a)];
  }),
  [96, 90], [95, 95], [90, 96], [10, 96], [5, 95], [4, 90],
];
const shapePts = (d: string): [number, number][] => {
  if (d === SHAPES.arch) return ARCH_PTS;
  const nums = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  const pts: [number, number][] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
  return pts;
};
/** 软块:底边中点是原点。sx、sy 整体压扁;bulge 让腰鼓出来;skew 让上半截晃(只晃上面,底粘着) */
const jellyPath = (pts: [number, number][], w: number, h: number, sx: number, sy: number, bulge: number, skew: number) =>
  `M${pts.map(([x, y]) => {
    const v = (100 - y) / 100;
    return `${f2(((x - 50) / 100) * w * sx * (1 + bulge * Math.sin(Math.PI * v)) + skew * v * v * h)} ${f2(-v * h * sy)}`;
  }).join("L")}Z`;

type Cell = { text: string; kind: "digit" | "sep" | "unit"; w: number; h: number; pts: [number, number][]; bg: string; fg: string; size: number };

/** 果冻大数:每一位是一块果冻,后一位砸进来,把前面的一路挤过去,整排抖半天才停。退场化成一滩 */
function ZyNumJelly({ params, playToken }: EffectProps<ZyNumJellyParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const value = String(params.value ?? "").trim();
  if (!value) return null;
  // 数里已经带了单位(92%、3万元)就不再接一个,防止「92%%」
  const unit = withUnit(value, parseCardNumber(value), (params.unit ?? "").trim()).slice(value.length);
  const label = (params.label ?? "").trim();
  const note = (params.note ?? "").trim();
  const zone = safeZone(stage);
  const vertical = zone.vertical;
  const layout = params.layout ?? "row";
  const onRight = params.side === "right";
  const soft = Math.max(0.2, Number(params.soft) || 1);
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;

  // 先按 1 号字量每块多大,再按这一版最多能占多少往回算字号
  const chars = Array.from(value);
  const isDigit = (c: string) => /^[0-9A-Za-z]$/.test(c);
  const unitW = unit ? textUnits(unit) * 0.56 + 0.56 : 0;
  const tower = layout === "tower";
  const tray = layout === "tray";
  const sumW = chars.reduce((n, c) => n + (isDigit(c) ? 1.02 : 0.52), 0) + unitW;
  const sumH = chars.reduce((n, c) => n + (isDigit(c) ? 1.2 : 0.54), 0) + (unit ? 0.68 : 0);
  const want = sizeOf(250, params.titleSize) * (vertical ? 1.2 : 1);
  const fs = tower
    ? Math.min(want * 0.92, (vertical ? 590 : 980) / sumH, (vertical ? 460 : zone.side.left.x1 - zone.side.left.x0) / Math.max(1.02, unitW))
    : Math.min(want * (tray ? 0.84 : 1), (vertical ? 960 : tray ? 900 : 1060) / sumW);

  const cells: Cell[] = chars.map((c, i) => {
    const d = isDigit(c);
    const [bg, fg] = look.tile(i);
    return {
      text: c, kind: d ? "digit" : "sep", bg, fg,
      w: (d ? 1.02 : 0.52) * fs, h: (d ? 1.2 : 0.54) * fs, size: (d ? 0.9 : 0.5) * fs,
      pts: shapePts(d ? look.shape(i) : SHAPES.circle),
    };
  });
  if (unit) {
    const [bg, fg] = look.tile(chars.length);
    cells.push({ text: unit, kind: "unit", bg, fg, w: unitW * fs, h: 0.68 * fs, size: 0.48 * fs, pts: shapePts(SHAPES.squircle) });
  }
  const n = cells.length;

  const firstHit = 0.3;
  const gap = Math.min(Number(params.hitGap) || 0.26, 1.5 / Math.max(n, 1));
  const hits = cells.map((_, i) => firstHit + i * gap);
  const allIn = hits[n - 1];
  const lands = hits.map(f2).join(",");

  const totalW = cells.reduce((s, c) => s + c.w, 0);
  const margin = vertical ? 60 : 64;
  const cx = (vertical ? stage.w / 2 : onRight ? stage.w - margin - totalW / 2 : margin + totalW / 2) + dx + look.jit(1) * 12;
  const trayH = tray ? Math.max(70, fs * 0.42) : 0;
  const baseY = (vertical ? 1500 : tower ? 1040 : tray ? 1040 - trayH : 1032) + dy;
  const towerX = (vertical ? (onRight ? stage.w - margin - fs * 0.6 : margin + fs * 0.6) : onRight ? stage.w - margin - fs * 0.6 : margin + fs * 0.6) + dx;

  // 每次撞击往回传的一个波:离得越远越晚、越弱
  const settle = (u: number) => (u <= 0 ? 0 : 1 - Math.exp(-u * 9) * Math.cos(u * 21));
  const waveAt = (j: number, k: number) => t - hits[k] - Math.max(0, k - j - 1) * 0.04;
  const trayTilt = tray ? cells.reduce((s, _, k) => s + ring(t - hits[k], 15, 5) * ((k - (n - 1) / 2) / Math.max(n, 1)) * 11, 0) : 0;
  const trayDip = tray ? cells.reduce((s, _, k) => s + (t > hits[k] ? Math.exp(-(t - hits[k]) * 7) * Math.sin((t - hits[k]) * 22) * 15 : 0), 0) : 0;

  let left = cx - totalW / 2;
  const leftOf = cells.map((c) => {
    const x = left;
    left += c.w;
    return x;
  });
  let bottom = baseY;
  const bottomOf: number[] = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    bottomOf[i] = bottom;
    bottom -= cells[i].h;
  }

  const blocks = cells.map((c, j) => {
    const T = hits[j];
    const flyP = prog(t, T - 0.17, T);
    if (flyP <= 0) return null;
    // 这一块被撞几下:q 是被压扁多少,sway 是甩头的量
    let q = 0;
    let sway = 0;
    for (let k = j; k < n; k++) {
      const tau = k === j ? t - T : waveAt(j, k);
      if (tau <= 0) continue;
      const a = (k === j ? 0.28 : 0.3 * Math.pow(0.74, k - j - 1)) * soft;
      q += a * Math.exp(-tau * 5.2) * Math.cos(tau * 19);
      sway += a * 0.66 * Math.exp(-tau * 3.4) * Math.sin(tau * 13);
    }
    const breathe = t > allIn ? Math.sin(t * 2.3 + j * 1.3) * 0.012 * soft : 0;
    const melt = eIn(prog(leaveOf(0.42), ((n - 1 - j) / Math.max(n, 1)) * 0.36, 1));

    let x: number;
    let y: number;
    if (tower) {
      const lift = cells.reduce((s, m, k) => (k > j ? s + m.h * (1 - settle(waveAt(j, k))) : s), 0);
      x = towerX + look.jit(j, 8) * 8 * look.tilt;
      y = bottomOf[j] + lift + (1 - eOut(flyP)) * (stage.h - baseY + c.h + 40);
    } else if (tray) {
      x = leftOf[j] + c.w / 2;
      y = baseY - (1 - eIn(flyP)) * Math.max(160, 300 - j * 20) + trayDip;
    } else {
      const shift = cells.reduce((s, m, k) => (k > j ? s + (m.w / 2) * (1 - settle(waveAt(j, k))) : s), 0);
      // 从右下方斜着撞过来:撞的方向就是挤的方向
      x = leftOf[j] + c.w / 2 + shift + (1 - eIn(flyP)) * 520;
      y = baseY + (1 - eOut(flyP)) * (stage.h - baseY + c.h) - Math.sin(flyP * Math.PI) * 40;
    }
    const sq = q + breathe;
    const sx = tower ? 1 + sq * 0.62 : 1 - sq;
    const sy = tower ? 1 - sq : 1 + sq * 0.62;
    const rest = (tower ? 0.6 : 1) * (look.tilt * (j % 2 ? 1.4 : -1.4) + look.jit(j, 4) * 2.5);
    const swayPx = tower
      ? sway * (0.5 + (n - j) / n) * 0.55
      : sway * 0.5 + (flyP < 1 ? (1 - flyP) * -0.14 : 0);
    const meltSx = sx * (1 + melt * 0.9);
    const meltSy = sy * (1 - melt);
    const d = jellyPath(c.pts, c.w, c.h, meltSx, meltSy, q * 0.28 + melt * 0.3, swayPx);
    const midX = swayPx * 0.34 * c.h;
    const trayX = tray ? (x - cx) : 0;
    const tiltY = tray ? trayX * Math.tan((trayTilt * Math.PI) / 180) : 0;
    return (
      <div key={j} className="zy-nj-block" style={{ left: x, top: y + tiltY, zIndex: n - j, opacity: melt >= 0.97 ? 0 : 1, transform: `rotate(${f2(rest + trayTilt)}deg)` }}>
        <svg className="zy-nj-svg zy-mat" aria-hidden>
          <MatShape d={d} fill={c.bg} look={look} />
          <ellipse cx={f2(-c.w * 0.2 * meltSx + midX * 1.5)} cy={f2(-c.h * 0.74 * meltSy)} rx={f2(c.w * 0.1)} ry={f2(c.h * 0.055)} fill="#ffffff" fillOpacity={0.55 * (1 - melt)} transform={`rotate(-28 ${f2(-c.w * 0.2)} ${f2(-c.h * 0.74)})`} />
        </svg>
        <span
          className="zy-nj-num zy-big"
          style={{
            width: c.w, height: c.h, marginLeft: -c.w / 2, top: -c.h, color: c.fg, fontSize: c.size,
            transform: `translateX(${f2(midX)}px) scale(${f2(meltSx)},${f2(Math.max(0.01, meltSy))})`,
          }}
        >
          {c.text === "." ? "" : c.text}
        </span>
      </div>
    );
  });

  // 眼睛趴在最后一块头上,跟着最后那块一起颠,盯着正在挤的方向
  const lastIn = eBack(prog(t, allIn + 0.02, allIn + 0.3));
  const eyeSize = Math.max(26, fs * 0.17);
  const lastC = cells[n - 1];
  const eyesHop = ring(t - allIn, 19, 5.2) * fs * 0.1;
  const crewSize = Math.max(30, fs * 0.2);
  const crewIn = eBack(prog(t, 0.12, 0.4));
  const noteIn = eBack(prog(t, allIn + 0.1, allIn + 0.36));
  const outAll = eIn(leaveOf(0.3));
  const eyesPos = tower
    ? { left: towerX, top: bottomOf[0] - cells[0].h - eyeSize * 1.3 }
    : { left: leftOf[n - 1] + lastC.w / 2, top: baseY - lastC.h - eyeSize * 1.2 };
  const shownEyes = params.showEyes && lastIn > 0 && outAll < 1;

  // 名称和小字:一排、托盘放在数字头顶;一摞放在脚边靠人那一侧
  const towerInner = onRight ? towerX - fs * 0.72 : towerX + fs * 0.72;
  const anchor = onRight ? "-100%" : "0";
  const crewBase = tower
    ? { left: towerInner, top: baseY - crewSize * 1.8 }
    : { left: onRight ? cx + totalW / 2 : cx - totalW / 2, top: baseY - fs * 1.2 - (params.showEyes ? eyeSize * 1.5 : 0) - crewSize * 1.9 };

  return (
    <ZyStage look={look} lands={lands}>
      <div className="zy-nj" data-drag-x="textDX" data-drag-y="textDY">
        {tray && (
          <div
            className="zy-panel zy-surface zy-big"
            style={{
              left: cx - totalW / 2 - fs * 0.2, top: baseY - 2 + trayDip, width: totalW + fs * 0.4, height: trayH,
              background: look.panel, color: look.panelInk, borderRadius: `${f2(trayH * 0.2)}px ${f2(trayH * 0.2)}px ${f2(trayH * 0.5)}px ${f2(trayH * 0.5)}px`,
              fontSize: Math.min(trayH * 0.56, (totalW * 0.9) / Math.max(textUnits(`${label}  ${note}`), 1)), flexDirection: "row", gap: "0.8em", whiteSpace: "nowrap",
              opacity: t > 0 ? 1 : 0,
              transform: `rotate(${f2(trayTilt)}deg) scale(${f2(eBack(prog(t, 0, 0.26)) * (1 - outAll))})`,
            }}
          >
            {label && <span>{label}</span>}
            {note && <span style={{ fontWeight: 700, opacity: 0.84 }}>{note}</span>}
          </div>
        )}
        {blocks}
        {shownEyes && (
          <span className="zy-ns-eyes" style={{ ...eyesPos, marginLeft: -eyeSize * 1.2, transform: `translateY(${f2(eyesHop)}px) scale(${f2(lastIn * (1 - outAll))})`, zIndex: n + 2 }}>
            <Eyes lid={Math.max(0.16, blinkAt(t, allIn + 0.9, 2.2))} gx={tower ? 0.12 * (onRight ? -1 : 1) : -0.17} gy={tower ? 0.1 : 0.12} style={{ fontSize: eyeSize }} />
          </span>
        )}
        {!tray && label && (
          <div className="zy-crew" style={{ position: "absolute", margin: 0, ...crewBase, fontSize: crewSize, padding: "0.26em 0.66em", translate: `${anchor} 0`, opacity: crewIn > 0 ? 1 : 0, transform: `rotate(${f2(-1.5 * look.tilt + look.jit(5) * 2)}deg) scale(${f2(crewIn * (1 - outAll))})` }}>
            {label}
          </div>
        )}
        {!tray && note && (
          <div
            className="zy-crew"
            style={{
              position: "absolute", margin: 0, fontSize: crewSize * 0.86, padding: "0.26em 0.66em", translate: `${anchor} 0`, opacity: noteIn > 0 ? 1 : 0,
              left: tower ? crewBase.left : onRight ? crewBase.left - (label ? textUnits(label) * crewSize + crewSize * 1.8 : 0) : crewBase.left + (label ? textUnits(label) * crewSize + crewSize * 1.8 : 0),
              top: tower ? crewBase.top - crewSize * 1.7 : crewBase.top + crewSize * 0.12,
              transform: `rotate(${f2(1.5 * look.tilt + look.jit(6) * 2)}deg) scale(${f2(noteIn * (1 - outAll))})`,
            }}
          >
            {note}
          </div>
        )}
      </div>
    </ZyStage>
  );
}

export const zyNumJellyDef: EffectDef<ZyNumJellyParams> = {
  id: "zy-num-jelly",
  addedAt: "2026-11-01",
  name: "ZyNumJelly",
  description: "果冻大数 · 每位数是一块真会变形的果冻,后一位砸进来把前面的一路挤过去,抖半天才停,退场化成一滩",
  tags: ["对撞并置"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "metric",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    value: "92.4",
    unit: "",
    label: "",
    note: "",
    layout: "row",
    side: "left",
    titleSize: 100,
    hitGap: 0.26,
    soft: 1,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyNumJellyParams,
  controls: [
    { key: "value", label: "数字(92.4、1,200 这样写,逗号小数点是小圆珠)", type: "text" },
    { key: "unit", label: "单位(最后砸进来,空 = 不要)", type: "text" },
    { key: "label", label: "名称(空 = 不要)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "长什么样", type: "select",
      options: [{ label: "一排,后来的把前面的横着挤开", value: "row" }, { label: "一摞,新的从底下把整摞顶高", value: "tower" }, { label: "端在托盘上,落一块歪一下", value: "tray" }],
    },
    {
      key: "side", label: "放在哪边", type: "select",
      options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }],
    },
    { key: "titleSize", label: "字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "hitGap", label: "每一位隔几秒砸进来", type: "range", min: 0.1, max: 0.8, step: 0.02, unit: "s" },
    { key: "soft", label: "果冻有多软", type: "range", min: 0.3, max: 2, step: 0.1, unit: "倍" },
    { key: "showEyes", label: "眼睛", type: "toggle" },
    ...moveControls("text", "果冻"),
  ],
  Component: ZyNumJelly,
};
