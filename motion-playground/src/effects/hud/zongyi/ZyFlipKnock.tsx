import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eBack, eIn, eOut, Eyes, f2, fitLines, wrapStyle, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, moveControls, moveDefaults, parseRows, prog, ring, safeZone, SHAPES, textUnits, Tile, tokens, unitsOf, useLook, useZyClock,
  ZyClip, type ZyLookParams, ZyStage,
  sizeOf, foldRows } from "./kit";

export interface ZyFlipKnockParams extends ZyLookParams {
  /** 旧说法,| 隔开,超过 4 条的并进最后一条 */
  items: string;
  /** 新说法。空 = 冲进来的是一个只有眼睛的圆块 */
  text: string;
  note: string;
  /** 横冲直撞 / 从下面顶飞 / 把旧说法撞成一地字块 */
  layout: "ram" | "uppercut" | "pins";
  from: "left" | "right";
  titleSize: number;
  /** 旧说法站多久才挨撞(秒) */
  hold: number;
  /** 撞飞时转几圈 */
  spin: number;
  showEyes: boolean;
  textDX: number; textDY: number;
  __start?: number;
  __end?: number;
}

const tileW = (w: string) => (unitsOf(w) > 1.2 ? unitsOf(w) * 0.8 + 0.52 : 1.19);

/** 撞飞旧说法:旧的站着发抖,新的加速冲进来一撞,旧的打着转飞出画面,新的压扁回弹站到原位 */
function ZyFlipKnock({ params, playToken }: EffectProps<ZyFlipKnockParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, D, leave: leaveOf } = useZyClock(params, playToken);
  const olds = foldRows(parseRows(params.items).filter((r) => r[0]), 4).map((r) => r[0]);
  if (!olds.length) return null;
  const safe = safeZone(stage);
  const vertical = safe.vertical;
  const layout = params.layout ?? "ram";
  const up = layout === "uppercut";
  // 一地字块:单字排不下一行时(字太多)退回成一条一层,不出画
  const pinsAsked = layout === "pins";
  const d = params.from === "right" ? -1 : 1;
  const fresh = (params.text ?? "").trim();
  const note = (params.note ?? "").trim();
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;
  const fs0 = sizeOf(110, params.titleSize) * (vertical ? 1.08 : 1);
  const spin = Number(params.spin) || 1.5;

  // 位置:顶飞版在人的一侧(竖版一侧太窄,放下巴下面);其余贴底
  const col = d > 0 ? safe.side.left : safe.side.right;
  const cx = (up && !vertical ? (col.x0 + col.x1) / 2 : stage.w / 2) + dx + look.jit(0) * 14;
  const cy = (vertical ? 1400 : up ? 480 : 880) + dy + look.jit(1) * 10;
  const room = up && !vertical ? col.x1 - col.x0 - 10 : vertical ? 920 : 1040;

  // 时间:旧的落地 → 站一会发抖 → 撞。卡太短就提前撞
  const hold = Math.max(0.2, Number(params.hold) || 0.7);
  // 旧说法字多就多站一会,不然还没看清就被撞飞了
  const readMore = Math.min(1.6, olds.reduce((n, s) => n + textUnits(s), 0) / 30);
  const T = Math.min(0.34 + hold + 0.24 + readMore, Number.isFinite(D) ? Math.max(0.55, D * 0.55) : Infinity);
  const tau = t - T;
  const hit = tau >= 0;
  const out = eIn(leaveOf(0.3));

  // 旧说法:一条一层;撞字块版把一条拆成单字,多条就每条一块
  const pinWords = olds.length > 1 ? olds : tokens(olds[0]).filter((w) => w.trim());
  const pinUnits = pinWords.reduce((n, w) => n + tileW(w), 0);
  const pins = pinsAsked && (room - 60) / pinUnits >= 34;
  const pinFs = Math.max(34, Math.min(fs0 * 1.05, (room - 60) / pinUnits));
  const rowH0 = (vertical || !up ? (vertical ? 400 : 300) : 460) / olds.length;
  const rows = olds.map((text) => {
    // 超限并进来的那条会很长,折行而不是出画
    const { lines, fs } = fitLines(text, room * 0.92, rowH0 - 16, Math.min(fs0, rowH0 / 1.5), 24, 4);
    const w = (Math.max(...lines.map((l) => textUnits(l))) + 0.9) * fs;
    return { text, lines, fs, w, h: lines.length * fs * 1.14 + fs * 0.32 };
  });
  const stackH = rows.reduce((n, r) => n + r.h + 8, -8);
  const stackW = pins ? pinUnits * pinFs : Math.max(...rows.map((r) => r.w));

  // 新说法
  const freshFit = fresh ? fitLines(fresh, room * 0.92, vertical || up ? 340 : 250, fs0 * 1.18, 36, 4) : null;
  const freshFs = freshFit ? freshFit.fs : 0;
  const nW = freshFit ? (Math.max(...freshFit.lines.map((l) => textUnits(l))) + 1) * freshFs : fs0 * 2.1;
  const nH = freshFit ? freshFit.lines.length * freshFs * 1.14 + freshFs * 0.46 : fs0 * 2.1;
  // 冲进来的路线:撞之前加速,撞上之后减速滑到原位。alongNew 是相对原位的偏移
  const contact = up ? (pins ? 0 : stackH / 2 + nH / 2) : stackW / 2 + nW / 2;
  const startAway = up ? stage.h - cy + nH : d > 0 ? cx + nW : stage.w - cx + nW;
  const pinChain = pins ? Math.min(0.07, 0.42 / pinWords.length) : 0;
  const settle = pins ? Math.max(0.24, pinChain * pinWords.length * 0.6) : 0.22;
  const along = !hit
    ? lerp(startAway, contact, eIn(prog(t, T - 0.24, T)))
    : lerp(contact, 0, eBack(prog(tau, 0, settle)));
  const rushing = t >= T - 0.24;
  const speedK = rushing && !hit ? eIn(prog(t, T - 0.24, T)) : 0;
  const sq = hit ? ring(tau, 24, 8) * 0.3 : -speedK * 0.16;
  const nX = up ? cx : cx - d * along;
  const nY = up ? cy + along : cy;
  const nScale = up ? `scale(${f2(1 + sq * 0.7)},${f2(1 - sq)})` : `scale(${f2(1 - sq)},${f2(1 + sq * 0.7)})`;
  const [nBg, nFg] = look.tile(0);
  const rayOp = rushing && t < T + 0.14 ? 1 - prog(t, T, T + 0.14) : 0;

  // 挨撞前发抖,全画面在撞的一刻震一下
  const fear = eOut(prog(t, T - 0.5, T - 0.1)) * (hit ? 0 : 1);
  const tremble = Math.sin(t * 58) * fear * 5;
  const shake = hit ? Math.exp(-tau * 10) * Math.sin(tau * 52) * 18 : 0;
  // 撞击点的爆炸星
  const blast = prog(tau, 0, 0.26);
  const blastX = up ? cx : cx - d * (stackW / 2);
  const blastY = up ? cy + stackH / 2 : cy;
  const blastR = (pins ? 170 : 240) * (blast < 0.45 ? eOut(blast / 0.45) : 1 - eIn((blast - 0.45) / 0.55));
  const lands = [T, T + settle].map(f2).join(",");

  // 被撞飞的路线:竖版和横版贴底都从侧面出画,不从脸上过
  const fly = (i: number, k: number) => {
    const e = 1 - (1 - k) * (1 - k);
    const lift = [240, 110, 320, 60][i % 4] * (1 + look.jit(i, 3) * 0.4);
    const r = (i % 2 ? -1 : 1) * 0.1;
    if (up && !vertical) return { x: (d > 0 ? -1 : 1) * 240 * e * (i % 2 ? 0.4 : 1), y: -(cy + 500) * e, rot: (d > 0 ? -1 : 1) * spin * 360 * k };
    if (up) return { x: (i % 2 ? -1 : 1) * d * 1200 * e, y: -(220 + lift * 0.3) * e, rot: (i % 2 ? -1 : 1) * d * spin * 360 * k };
    return { x: d * (stage.w + 400) * e * (1 + r), y: -lift * e + 180 * k * k, rot: d * spin * 360 * k };
  };

  const oldEls = !pins && rows.map((r, i) => {
    let y = cy - stackH / 2;
    for (let j = 0; j < i; j++) y += rows[j].h + 8;
    const at = 0.04 + i * 0.07;
    const inK = prog(t, at, at + 0.2);
    const landTau = t - (at + 0.2);
    const k = prog(tau, i * 0.018, 0.58);
    const f = fly(i, k);
    if (k >= 1 || inK <= 0) return null;
    const [bg, fg] = look.tile(1 + i);
    const dropSq = landTau > 0 && !hit ? ring(landTau, 24, 10) * 0.18 : 0;
    return (
      <div
        key={i}
        className="zy-panel zy-surface zy-big"
        data-drag-x="textDX"
        data-drag-y="textDY"
        style={{
          left: cx - r.w / 2 + look.jit(i, 5) * 10 + tremble, top: y, width: r.w, height: r.h, fontSize: r.fs, background: bg, color: fg, borderRadius: r.fs * 0.3, whiteSpace: "nowrap", zIndex: 2,
          transform: `translate(${f2(f.x)}px,${f2(f.y - (1 - eIn(inK)) * 280)}px) rotate(${f2(f.rot + (i % 2 ? 1.4 : -1.4) * look.tilt)}deg) scale(${f2(1 + dropSq)},${f2(1 - dropSq)})`,
        }}
      >
        {r.lines.map((l, li) => <div key={li} style={{ lineHeight: 1.14 }}>{l}</div>)}
      </div>
    );
  });

  // 没写新说法时,不能撞完就只剩一个空球:被撞飞的旧说法划掉,落回球旁边留着
  const wreckIn = !fresh && hit ? prog(tau, 0.52, 0.82) : 0;
  const wreckBelow = up && !vertical;
  const wrecks = wreckIn > 0 && (
    <div
      className="zy-fk-wreck"
      style={{
        fontSize: Math.max(32, fs0 * 0.4), zIndex: 2,
        ...(wreckBelow
          ? { left: cx - room / 2, width: room, top: cy + nH / 2 + 30, alignItems: "center" }
          : d > 0
            ? { left: cx + nW / 2 + 24, width: Math.max(240, stage.w - 40 - (cx + nW / 2 + 24)), top: cy, translate: "0 -50%", alignItems: "flex-start" }
            : { right: stage.w - (cx - nW / 2 - 24), width: Math.max(240, cx - nW / 2 - 64), top: cy, translate: "0 -50%", alignItems: "flex-end" }),
        transform: `translateY(${f2(out * (vertical ? 1900 : 1200))}px)`,
      }}
    >
      {olds.map((s, i) => {
        const k = eBack(prog(tau, 0.52 + i * 0.06, 0.78 + i * 0.06));
        return (
          <div key={i} className="zy-crew" style={{ margin: 0, fontSize: Math.max(32, fs0 * 0.4), padding: "0.2em 0.6em", whiteSpace: "normal", borderRadius: "0.6em", textDecoration: "line-through", opacity: k > 0 ? 1 : 0, transform: `rotate(${f2((i % 2 ? 1.6 : -1.6) * look.tilt + look.jit(i, 8) * 2)}deg) scale(${f2(k)})` }}>
            {s}
          </div>
        );
      })}
    </div>
  );

  // 一地字块:从撞进来那边开始一块接一块飞,飞的方向朝前、朝上散开
  let px = cx - stackW / 2;
  const pinEls = pins && pinWords.map((w, i) => {
    const wPx = tileW(w) * pinFs;
    const center = px + wPx / 2;
    px += wPx;
    const at = 0.04 + i * 0.05;
    const inK = prog(t, at, at + 0.2);
    const hitAt = (d > 0 ? i : pinWords.length - 1 - i) * pinChain;
    const k = prog(tau, hitAt, hitAt + 0.56);
    if (k >= 1 || inK <= 0) return null;
    const e = 1 - (1 - k) * (1 - k);
    const up0 = (i % 2 ? 150 : 300) * (1 + look.jit(i, 4) * 0.4);
    const fx = d * (stage.w * 0.9) * e;
    const fy = vertical ? -Math.min(up0, 260) * e : -up0 * e + 260 * k * k;
    const wob = Math.sin(t * 58 + i * 1.7) * fear * 4;
    const rest = (i % 2 ? 3 : -3) * look.tilt + look.jit(i, 6) * 5;
    return (
      <div
        key={i}
        style={{
          position: "absolute", left: center, top: cy, width: 0, height: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: pinFs, zIndex: 2,
          transform: `translate(${f2(fx + wob)}px,${f2(fy - (1 - eIn(inK)) * 280)}px) rotate(${f2(rest + d * spin * 360 * k)}deg)`,
        }}
      >
        <Tile word={w} index={i + 1} look={look} style={{ flex: "none" }} />
      </div>
    );
  });

  const showEyes = params.showEyes !== false;
  const lid = Math.max(0.08, blinkAt(t, T + 1.2, 2.2));
  const glance = hit ? (up && !vertical ? 0 : d * 0.18) * (1 - prog(tau, 0.8, 1.1)) : -d * 0.18;
  const eyeFs = fresh ? Math.max(26, freshFs * 0.4) : fs0 * 0.56;
  const rushIn = hit || rushing;

  return (
    <ZyStage look={look} lands={lands}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(${f2(up ? 0 : d * shake)}px,${f2(up ? shake : 0)}px)` }}>
          {oldEls}
          {pinEls}
          {wrecks}
          {blast > 0 && blast < 1 && (
            <svg className="zy-arrow" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ zIndex: 1 }}>
              <g transform={`translate(${f2(blastX - blastR)} ${f2(blastY - blastR)}) scale(${f2((blastR * 2) / 100)}) rotate(${f2(look.jit(9) * 40)} 50 50)`}>
                <MatShape d={SHAPES.burst} fill={look.line} look={look} viewScale={(blastR * 2) / 100} />
              </g>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
                const a = (i / 8) * Math.PI * 2 + look.jit(i, 7) * 0.3;
                const r0 = (pins ? 170 : 240) * eOut(blast) + 26;
                const r1 = r0 + 90 * (1 - blast);
                return <path key={i} className="zy-ray" d={`M${f2(blastX + r0 * Math.cos(a))} ${f2(blastY + r0 * Math.sin(a))}L${f2(blastX + r1 * Math.cos(a))} ${f2(blastY + r1 * Math.sin(a))}`} />;
              })}
            </svg>
          )}
          {rayOp > 0 && !up && (
            <svg className="zy-arrow" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden style={{ opacity: f2(rayOp) }}>
              {[-0.34, 0, 0.34].map((u, i) => {
                const y = nY + u * nH;
                const x0 = nX - d * (nW / 2 + 30);
                return <path key={i} className="zy-ray" d={`M${f2(x0)} ${f2(y)}L${f2(x0 - d * (320 + i * 90))} ${f2(y)}`} />;
              })}
            </svg>
          )}
          {rushIn && (
            <div style={{ position: "absolute", left: nX, top: nY, width: 0, height: 0, zIndex: 3, transform: `translateY(${f2(out * (vertical ? 1900 : 1200))}px)` }}>
              <div style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transform: nScale }}>
                {fresh ? (
                  <div
                    className="zy-panel zy-surface zy-big"
                    data-drag-x="textDX"
                    data-drag-y="textDY"
                    style={{ left: -nW / 2, top: -nH / 2, width: nW, height: nH, fontSize: freshFs, lineHeight: 1.14, background: nBg, color: nFg, borderRadius: freshFs * 0.32, whiteSpace: "nowrap", transform: `rotate(${f2(hit ? (-1.6 * look.tilt + look.jit(2) * 2.5) : 0)}deg)` }}
                  >
                    {freshFit?.lines.map((l, li) => <div key={li}>{l}</div>)}
                  </div>
                ) : (
                  <svg className="zy-mat" viewBox="0 0 100 100" aria-hidden data-drag-x="textDX" data-drag-y="textDY" style={{ position: "absolute", left: -nW / 2, top: -nH / 2, width: nW, height: nH, overflow: "visible", pointerEvents: "auto", cursor: "move" }}>
                    <MatShape d={look.shape(3)} fill={nBg} look={look} viewScale={nW / 100} />
                  </svg>
                )}
                {showEyes && (
                  <span className="zy-ns-eyes" style={{ left: -eyeFs * 1.21, top: fresh ? -nH / 2 - eyeFs * 0.8 : -eyeFs * 0.58 }}>
                    <Eyes lid={lid} gx={glance} gy={0.04} style={{ fontSize: eyeFs }} />
                  </span>
                )}
              </div>
              {note && (
                <div
                  className="zy-crew"
                  style={{
                    position: "absolute", margin: 0, left: 0, top: nH / 2 + 10, fontSize: Math.max(28, fs0 * 0.36), translate: "-50% 0", padding: "0.26em 0.66em", ...wrapStyle(stage.w - 160),
                    opacity: prog(tau, 0.26, 0.27), transform: `rotate(${f2(-1.5 * look.tilt + look.jit(4) * 2.5)}deg) scale(${f2(eBack(prog(tau, 0.26, 0.5)))})`,
                  }}
                >
                  {note}
                </div>
              )}
            </div>
          )}
        </div>
      </ZyClip>
    </ZyStage>
  );
}

export const zyFlipKnockDef: EffectDef<ZyFlipKnockParams> = {
  id: "zy-flip-knock",
  addedAt: "2026-11-01",
  name: "ZyFlipKnock",
  description: "撞飞旧说法 · 旧说法站着发抖,新说法加速冲进来一撞,旧的打着转飞出画面,新的压扁回弹站到原位",
  tags: ["对撞并置"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "flip",
  selfExit: true,
  demo: { text: "其实正好相反" },
  defaults: {
    ...LOOK_DEFAULTS,
    items: "以前都这么说",
    text: "",
    note: "",
    layout: "ram",
    from: "left",
    titleSize: 100,
    hold: 0.7,
    spin: 1.5,
    showEyes: true,
    ...moveDefaults("text"),
  } as ZyFlipKnockParams,
  controls: [
    { key: "items", label: "旧说法(| 隔开,超过 4 条的并进最后一条)", type: "text" },
    { key: "text", label: "新说法(空 = 冲进来一个只有眼睛的圆块)", type: "text" },
    { key: "note", label: "小字(空 = 不要)", type: "text" },
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "怎么撞", type: "select",
      options: [{ label: "贴底横着撞飞", value: "ram" }, { label: "人一侧,从下面顶飞", value: "uppercut" }, { label: "把旧说法撞成一地字块", value: "pins" }],
    },
    {
      key: "from", label: "从哪边来(顶飞版:放在人的哪边)", type: "select",
      options: [{ label: "左边", value: "left" }, { label: "右边", value: "right" }],
    },
    { key: "titleSize", label: "字号(放不下会缩)", type: "range", min: 40, max: 250, step: 1, unit: "%" },
    { key: "hold", label: "旧说法站多久才挨撞", type: "range", min: 0.2, max: 3, step: 0.1, unit: "秒" },
    { key: "spin", label: "撞飞时转几圈", type: "range", min: 0, max: 4, step: 0.5, unit: "圈" },
    { key: "showEyes", label: "新说法头上的眼睛", type: "toggle" },
    ...moveControls("text", "整块"),
  ],
  Component: ZyFlipKnock,
};
