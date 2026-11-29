import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eIn, eOut, Eyes, f2, fitFs, frameControls, frameDefaults, frameGeom, Grip, lerp, LOOK_CONTROLS, LOOK_DEFAULTS,
  mediaControl, moveControls, moveDefaults, prog, ring, safeZone, sizeControl, sizeOf, textUnits, Tile, tileOut, tileRest, tokens, unitsOf,
  useLook, useZyClock, ZyClip, type Pt, type ZyLookParams, ZyStage, ZyWindow,
} from "./kit";

export interface ZyNameBounceParams extends ZyLookParams {
  name: string;
  role: string;
  org: string;
  /** 头像,空 = 没有这一块 */
  img: string;
  titleSize: number;
  itemSize: number;
  /** 一排,胶囊吊在下面 / 走台阶,胶囊从旁边拖进来 / 竖一列靠在人的一侧 */
  layout: "under" | "stairs" | "column";
  side: "left" | "right";
  /** 眼睛站在字块上,跟着胶囊看 */
  eyes: boolean;
  textDX: number; textDY: number;
  imgDX: number; imgDY: number; imgDW: number;
  __start?: number;
  __end?: number;
}

const AVA = 1.5; // 头像占几个字宽
const tileW = (w: string) => (unitsOf(w) > 1.2 ? unitsOf(w) * 0.8 + 0.52 : 1.19);
/** 被绳子拽的那股劲:冲过头再回来 */
const yank = (tau: number) => (tau > 0 ? 1 - Math.exp(-6.5 * tau) * Math.cos(14 * tau) : 0);

/** 名字蹦出:字块一个个蹦上来,落定后整排再蹦一下把绳子绷紧,头衔胶囊晚半拍被它从画外拽出来,冲过头、吊着晃 */
function ZyNameBounce({ params, playToken }: EffectProps<ZyNameBounceParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.32);
  const sz = safeZone(stage);
  const vertical = sz.vertical;
  const layout = params.layout ?? "under";
  const right = params.side === "right";

  const words = tokens((params.name ?? "").trim()).filter((w) => w.trim());
  const img = (params.img ?? "").trim();
  const widths = words.map(tileW);
  const units = widths.reduce((a, b) => a + b, 0) + (img ? AVA + 0.1 : 0);
  const caps = [params.role, params.org].map((s) => (s ?? "").trim()).filter(Boolean);
  const want = sizeOf(layout === "column" ? 128 : 136, params.titleSize) * (vertical ? 1.06 : 1);

  // ── 名字的落位(相对舞台)
  const m = vertical ? 64 : 84;
  const rowW = vertical ? stage.w - m * 2 : 1180;
  let fs: number;
  const centers: Pt[] = [];
  const count = words.length + (img ? 1 : 0);
  const sizes = [...(img ? [AVA] : []), ...widths];
  const capWant = sizeOf(46, params.itemSize) * (vertical ? 1.12 : 1);
  if (layout === "column") {
    const room = vertical ? 540 : 700;
    const hUnits = sizes.reduce((n, s) => n + (s === AVA && img ? AVA + 0.1 : 1.22), 0);
    const maxWide = Math.max(1.22, ...sizes);
    fs = Math.min(want, room / Math.max(hUnits, 1), (vertical ? 420 : 380) / maxWide);
    const x = vertical ? (right ? stage.w - m - (fs * maxWide) / 2 : m + (fs * maxWide) / 2) : right ? stage.w - m - (fs * maxWide) / 2 : m + (fs * maxWide) / 2;
    const capsH = caps.length && !vertical ? caps.length * (capWant * 1.7 + 24) + 16 : 0;
    const top = vertical ? sz.band.bottom.y0 + 20 : Math.max(70, (stage.h - hUnits * fs - capsH) / 2);
    let y = top;
    sizes.forEach((s) => {
      const h = (s === AVA && img ? AVA + 0.1 : 1.22) * fs;
      centers.push({ x, y: y + h / 2 });
      y += h;
    });
  } else {
    fs = Math.min(want, rowW / Math.max(units + 0.1, 1));
    const totalW = sizes.reduce((n, s) => n + s * fs, 0);
    const stairs = layout === "stairs";
    const step = stairs ? fs * 0.4 : 0;
    const capsRoom = caps.length ? capWant * 1.7 + fs * 0.42 : 0;
    const lastY = vertical
      ? sz.band.bottom.y0 + 40 + fs * 0.6 + Math.max(count - 1, 0) * step
      : stage.h - 56 - capsRoom - fs * 0.62;
    const x0 = right ? stage.w - m - totalW : m;
    let x = x0;
    sizes.forEach((s, i) => {
      const w = s * fs;
      // 靠左时一路往下走(不往人脸上爬),靠右时一路往上走
      const y = right ? lastY - i * step : lastY - (count - 1 - i) * step;
      centers.push({ x: x + w / 2, y });
      x += w;
    });
  }

  // ── 时间
  const stepT = Math.min(0.11, 0.6 / Math.max(count, 1));
  const landAt = centers.map((_, i) => 0.06 + i * stepT + 0.34);
  const lastLand = landAt[landAt.length - 1] ?? 0.4;
  const yankAt = lastLand + 0.1;

  // ── 胶囊:落位、从哪边被拽进来、绳子系在哪
  const dir: Pt = layout === "stairs" ? { x: right ? 1 : -1, y: 0 }
    : layout === "column" && vertical ? { x: right ? -1 : 1, y: 0 }
    : { x: 0, y: 1 };
  const colW = fs * Math.max(1.22, ...sizes);
  const capFs = caps.map((c) => {
    const room = layout === "column" ? (vertical ? stage.w - m * 2 - colW - 40 : sz.side.left.x1 - sz.side.left.x0) : vertical ? stage.w - m * 2 : 620;
    return fitFs(c, room, capWant, 18, 1.4);
  });
  const capW = caps.map((c, i) => (textUnits(c) + 1.3) * capFs[i]);
  const capH = capFs.map((f) => f * 1.7);
  const rects: { x: number; y: number; w: number; h: number }[] = [];
  const nameBottom = Math.max(...centers.map((c) => c.y), 0) + fs * 0.62;
  caps.forEach((_, i) => {
    const w = capW[i], h = capH[i];
    if (layout === "column" && vertical) {
      const colEdge = (centers[0]?.x ?? 0) + (right ? -1 : 1) * colW / 2;
      const x = right ? colEdge - 36 - w : colEdge + 36;
      rects.push({ x, y: (centers[0]?.y ?? 0) + i * (h + 40), w, h });
      return;
    }
    if (layout === "column") {
      const x = right ? stage.w - m - w : m;
      rects.push({ x, y: nameBottom + 32 + i * (h + 24), w, h });
      return;
    }
    // 第二条放得下就排在第一条旁边,放不下才另起一行
    if (i === 1) {
      const a = rects[0];
      const room = right ? a.x - w - 30 > m : a.x + a.w + 30 + w < stage.w - m;
      if (room) { rects.push({ x: right ? a.x - w - 30 : a.x + a.w + 30, y: a.y + 6, w, h }); return; }
      rects.push({ x: right ? stage.w - m - w : m, y: a.y + a.h + 18, w, h });
      return;
    }
    rects.push({ x: right ? stage.w - m - w : m + fs * 0.1, y: nameBottom + fs * 0.26, w, h });
  });

  const hop = prog(t, yankAt, yankAt + 0.32);
  const hopK = hop > 0 && hop < 1 ? Math.sin(hop * Math.PI) : 0;
  const hopAmp = Math.min(fs * 0.46, 64);
  const groupOff = { x: -dir.x * hopK * hopAmp, y: -dir.y * hopK * hopAmp };
  const gazeK = eOut(prog(t, yankAt - 0.12, yankAt + 0.1)) * (1 - eOut(prog(t, yankAt + 0.75, yankAt + 1.05)));
  const out = eIn(leave);

  // 名字这边系绳子的点
  const tieName = (): Pt => {
    if (layout === "column" && vertical) return { x: (centers[0]?.x ?? 0) + (right ? -1 : 1) * fs * 0.5, y: centers[0]?.y ?? 0 };
    if (layout === "column") return { x: centers[centers.length - 1]?.x ?? 0, y: (centers[centers.length - 1]?.y ?? 0) + fs * 0.46 };
    if (layout === "stairs") return right ? { x: centers[centers.length - 1]?.x ?? 0, y: (centers[centers.length - 1]?.y ?? 0) + fs * 0.5 } : { x: centers[0]?.x ?? 0, y: (centers[0]?.y ?? 0) + fs * 0.5 };
    const a = centers[right ? centers.length - 1 : 0] ?? { x: 0, y: 0 };
    return { x: a.x, y: a.y + fs * 0.46 };
  };

  const ig = frameGeom(params, "img", fs * AVA);
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;

  const capsPose = rects.map((r, i) => {
    const tau = t - (yankAt + 0.08 + i * 0.17);
    const dist = dir.x ? (dir.x > 0 ? stage.w - r.x + 90 : r.x + r.w + 90) : stage.h - r.y + 90;
    const p = yank(tau);
    const back = eIn(prog(leave, 0, 0.8)) * dist;
    const off = dist * (1 - p) + back;
    const swing = ring(tau, 10, 3.4) * 15 * (i % 2 ? -1 : 1);
    return {
      tau, off,
      x: r.x + dir.x * off, y: r.y + dir.y * off,
      rot: (i % 2 ? 2.4 : -2.4) * look.tilt + look.jit(i, 7) * 3 + swing,
    };
  });

  const ropes = rects.map((r, i) => {
    const pose = capsPose[i];
    if (pose.tau <= 0 || leave > 0.985) return null; // 退场到头不留绳子
    const nextTo = i === 1 && r.y <= rects[0].y + 10;
    const from = !nextTo
      ? (i === 0 ? { x: tieName().x + groupOff.x, y: tieName().y + groupOff.y } : { x: capsPose[0].x + rects[0].w / 2, y: capsPose[0].y + rects[0].h - 6 })
      : { x: capsPose[0].x + (right ? 8 : rects[0].w - 8), y: capsPose[0].y + rects[0].h / 2 };
    const sideways = dir.x !== 0;
    const to = nextTo
      ? { x: pose.x + (right ? r.w - 8 : 8), y: pose.y + r.h / 2 }
      : sideways
        ? { x: pose.x + (dir.x > 0 ? 8 : r.w - 8), y: pose.y + r.h / 2 }
        : { x: pose.x + Math.min(r.w * 0.3, 90), y: pose.y + 6 };
    // 拉紧时几乎是直线,松下来才垂
    const slack = Math.min(1, Math.max(0, pose.tau - 0.12) * 2.4);
    const sag = lerp(0, 34 + look.jit(i, 9) * 18, slack);
    const mid = { x: (from.x + to.x) / 2 + (sideways || nextTo ? 0 : (i % 2 ? -1 : 1) * sag), y: (from.y + to.y) / 2 + (sideways || nextTo ? sag : 0) };
    return `M${f2(from.x)} ${f2(from.y)}Q${f2(mid.x)} ${f2(mid.y)} ${f2(to.x)} ${f2(to.y)}`;
  });

  const eyeBase = layout === "under"
    ? centers[right ? 0 : centers.length - 1]
    : layout === "stairs" ? centers[right ? centers.length - 1 : 0] : centers[0];
  const eyeAt = landAt[layout === "under" && right ? 0 : layout === "under" ? centers.length - 1 : layout === "stairs" && !right ? 0 : layout === "stairs" ? centers.length - 1 : 0] ?? 0;
  const eyePop = eOut(prog(t, eyeAt, eyeAt + 0.16));

  return (
    <ZyStage look={look} lands={f2(lastLand)}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${dx}px,${dy}px)` }}>
          <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
            {ropes.map((d, i) => d && <path key={i} className="zy-noodle" style={{ strokeWidth: 11 }} d={d} />)}
          </svg>
          {centers.map((c, i) => {
            const at = landAt[i] - 0.34;
            const p = prog(t, at, at + 0.34);
            const tau = t - landAt[i];
            const chain = layout === "stairs" && i > 0;
            const from: Pt = chain
              ? { x: centers[i - 1].x - c.x, y: centers[i - 1].y - c.y }
              : layout === "column" && !vertical && c.y < stage.h / 2
                ? { x: 0, y: -(c.y + fs) }
                : { x: 0, y: stage.h - c.y + fs };
            const apex = chain ? fs * 0.9 : fs * 0.8 + Math.max(0, from.y) * 0.18;
            const x = from.x * (1 - p);
            const y = from.y * (1 - p) - apex * 4 * p * (1 - p);
            const bounce = tau > 0 ? Math.abs(Math.sin(tau * 11)) * Math.exp(-tau * 7) * fs * 0.17 : 0;
            const squash = tau > 0 ? ring(tau, 24, 10) * 0.22 : -(1 - p) * 0.1;
            let shove = 0;
            for (let n = i + 1; n < Math.min(landAt.length, i + 3); n++) {
              const d = t - landAt[n];
              if (d > 0) shove += (Math.exp(-d * 10) * Math.sin(d * 26) * 8) / (n - i);
            }
            const yankSq = hopK * 0.06;
            const { rot, lift } = tileRest(i, fs, look.tilt, look.seed);
            const off = tileOut(leave, i, centers.length);
            const isAva = img && i === 0;
            const k = (chain ? lerp(0.82, 1, p) : 1) * (1 - off);
            const tf = `translate(${f2(c.x + groupOff.x + x)}px,${f2(c.y + groupOff.y + y + lift - bounce)}px) rotate(${f2(rot + shove + (1 - p) * (i % 2 ? 26 : -26))}deg) scale(${f2(k * (1 - squash - yankSq))},${f2(k * (1 + squash + yankSq))})`;
            if (isAva) {
              const a = fs * AVA;
              const [bg] = look.tile(4);
              return (
                <div
                  key="ava"
                  {...ig.drag}
                  className="zy-nb-ava"
                  style={{ left: -a / 2, top: -a / 2, width: a, height: a, opacity: t >= at ? 1 : 0, transform: `translate(${ig.dx}px,${ig.dy}px) ${tf} scale(${f2(ig.k)})` }}
                >
                  <ZyWindow d={look.shape(3)} w={a} h={a} fill={bg} look={look} src={img} tStart={(params.__start ?? 0) + at} />
                  <Grip p="img" />
                </div>
              );
            }
            const wi = i - (img ? 1 : 0);
            const word = words[wi];
            const tw = tileW(word) * fs;
            return (
              <div key={i} className="zy-nb-tile" data-drag-x="textDX" data-drag-y="textDY" style={{ left: 0, top: 0, fontSize: fs, opacity: t >= at ? 1 : 0, transform: tf }}>
                <Tile word={word} index={wi} look={look} style={{ left: -tw / 2, top: -fs * 0.61 }} />
              </div>
            );
          })}
          {params.eyes !== false && eyeBase && !out && (
            <div style={{ position: "absolute", left: eyeBase.x + groupOff.x, top: eyeBase.y + groupOff.y - fs * 0.62, width: 0, height: 0, opacity: eyePop > 0 ? 1 : 0 }}>
              <Eyes
                lid={Math.max(0.12, blinkAt(t, yankAt + 1, 2.3))}
                gx={dir.x * 0.16 * gazeK}
                gy={dir.y * 0.16 * gazeK}
                style={{ position: "absolute", left: -fs * 0.34, top: -fs * 0.52 * eyePop, fontSize: fs * 0.29, transform: `scale(${f2(eyePop)})`, transformOrigin: "50% 100%" }}
              />
            </div>
          )}
          {rects.map((r, i) => {
            const pose = capsPose[i];
            const [bg, fg] = look.tile(i === 0 ? words.length + 1 : words.length + 3);
            return (
              <div
                key={i}
                className="zy-nb-cap zy-big zy-surface"
                data-drag-x="textDX"
                data-drag-y="textDY"
                style={{
                  left: pose.x, top: pose.y, width: r.w, height: r.h, fontSize: capFs[i], background: bg, color: fg,
                  opacity: pose.tau > 0 ? 1 : 0,
                  transform: `rotate(${f2(pose.rot)}deg)`, transformOrigin: dir.x ? (dir.x > 0 ? "100% 50%" : "0 50%") : "30% 0",
                }}
              >
                {caps[i]}
              </div>
            );
          })}
        </div>
      </ZyClip>
    </ZyStage>
  );
}

export const zyNameBounceDef: EffectDef<ZyNameBounceParams> = {
  id: "zy-name-bounce",
  addedAt: "2026-11-01",
  name: "ZyNameBounce",
  description: "名字蹦出 · 姓名字块一个个蹦上来,落定后整排再蹦一下,把绳子那头的头衔胶囊从画外拽出来,冲过头再吊着晃",
  tags: ["堆叠累积"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "person",
  selfExit: true,
  demo: { role: "这里写头衔" },
  defaults: {
    ...LOOK_DEFAULTS,
    name: "你的名字",
    role: "",
    org: "",
    img: "",
    titleSize: 100,
    itemSize: 100,
    layout: "under",
    side: "left",
    eyes: true,
    ...moveDefaults("text"),
    ...frameDefaults("img"),
  } as ZyNameBounceParams,
  controls: [
    { key: "name", label: "姓名", type: "text" },
    { key: "role", label: "头衔(空 = 不要)", type: "text" },
    { key: "org", label: "机构(空 = 不要)", type: "text" },
    mediaControl("img", "头像(空 = 不要)"),
    sizeControl("titleSize", "姓名字号"),
    sizeControl("itemSize", "头衔字号"),
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "一排,胶囊吊在下面", value: "under" }, { label: "走台阶,胶囊从旁边拖进来", value: "stairs" }, { label: "竖一列靠在人的一侧", value: "column" }],
    },
    { key: "side", label: "放在哪边", type: "select", options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }] },
    { key: "eyes", label: "字块上站一双眼睛", type: "toggle" },
    ...moveControls("text", "名字和胶囊"),
    ...frameControls("img", "头像"),
  ],
  Component: ZyNameBounce,
};
