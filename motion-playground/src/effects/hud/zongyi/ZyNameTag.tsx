import { type ReactNode } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import {
  blinkAt, eIn, eOut, f2, fitFs, fitLines, frameControls, frameDefaults, frameGeom, Grip, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape,
  MediaEmpty, mediaControl, moveControls, moveDefaults, petalR, polar, prog, ring, rrect, safeZone, sizeControl, sizeOf, textUnits,
  useLook, useZyClock, ZyClip, type Pt, type ZyLookParams, ZyStage, ZyWindow,
} from "./kit";

export interface ZyNameTagParams extends ZyLookParams {
  name: string;
  role: string;
  org: string;
  /** 头像,空 = 一双眼睛 */
  img: string;
  titleSize: number;
  itemSize: number;
  /** 工牌 / 奖牌 / 行李牌 */
  layout: "badge" | "medal" | "luggage";
  side: "left" | "right";
  /** 来回荡的幅度,百分比 */
  swing: number;
  textDX: number; textDY: number;
  imgDX: number; imgDY: number; imgDW: number;
  __start?: number;
  __end?: number;
}

const MEDAL = polar(petalR(10, 0.1));

/** 面条挂牌:牌子拴在面条上从顶部垂下,落到头猛地一顿,来回荡,越荡越小,停住;退场被一把拽上去 */
function ZyNameTag({ params, playToken }: EffectProps<ZyNameTagParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = eIn(leaveOf(0.3));
  const sz = safeZone(stage);
  const vertical = sz.vertical;
  const layout = params.layout ?? "badge";
  const right = params.side !== "left";
  const name = (params.name ?? "").trim();
  const role = (params.role ?? "").trim();
  const org = (params.org ?? "").trim();
  const img = (params.img ?? "").trim();
  const nameFs = sizeOf(84, params.titleSize) * (vertical ? 1.08 : 1);
  const itemFs = sizeOf(42, params.itemSize) * (vertical ? 1.1 : 1);
  const dx = Number(params.textDX) || 0;
  const dy = Number(params.textDY) || 0;

  // ── 牌子的尺寸和内容排法
  const pad = 34;
  let W = 0, H = 0;
  const parts: ReactNode[] = [];
  const [plate, plateInk] = look.tile(0);
  const [chipBg, chipFg] = look.tileNot(plate, 1);
  const [avaBg] = look.tileNot(plate, 2);
  const ig = frameGeom(params, "img", 200);

  const avatar = (x: number, y: number, s: number, key: string, d: string) => (
    <div key={key} {...(img ? ig.drag : {})} style={{ position: "absolute", left: x, top: y, width: s, height: s, transform: img ? `translate(${ig.dx}px,${ig.dy}px) scale(${f2(ig.k)})` : undefined, pointerEvents: img ? "auto" : undefined }}>
      <ZyWindow
        d={d} w={s} h={s} fill={avaBg} look={look} src={img} tStart={params.__start}
        empty={<MediaEmpty size={s * 0.27} lid={Math.max(0.16, blinkAt(t, 1.3, 2.2))} gx={right ? -0.15 : 0.15} gy={0.03} />}
      />
      {img && <Grip p="img" />}
    </div>
  );
  const textLines = (lines: string[], fs: number, x: number, y: number, w: number, key: string, color: string, weight = 900, align: "center" | "left" = "center") => (
    <div key={key} className="zy-nt-line zy-big" style={{ left: x, top: y, width: w, fontSize: fs, color, fontWeight: weight, alignItems: align === "left" ? "flex-start" : "center", lineHeight: 1.16 }}>
      {lines.map((l, i) => <span key={i}>{l}</span>)}
    </div>
  );

  let attach: Pt = { x: 0, y: 0 }; // 牌子上系绳的点(牌子局部坐标)
  let shape = "";
  const holeBg = "#111014";
  if (layout === "medal") {
    W = H = vertical ? 480 : 500;
    attach = { x: W / 2, y: 24 };
    shape = "";
    const inner = W * 0.68;
    const hasAva = true;
    const av = W * 0.25;
    const nf = fitLines(name, inner, nameFs * 1.5, nameFs * 0.86, 26, 2);
    const lh = nf.fs * 1.16 * nf.lines.length;
    const rl = role ? fitLines(role, inner * 0.9, itemFs * 2, itemFs * 0.9, 16, 2) : null;
    const rh = rl ? rl.fs * 1.2 * rl.lines.length + rl.fs * 0.3 : 0;
    const total = (hasAva ? av + 10 : 0) + lh + rh;
    const top = (H - total) / 2 - (org ? H * 0.03 : 0);
    parts.push(avatar((W - av) / 2, top, av, "ava", look.shape(3)));
    parts.push(textLines(nf.lines, nf.fs, (W - inner) / 2, top + av + 10, inner, "name", plateInk));
    if (rl) parts.push(textLines(rl.lines, rl.fs, (W - inner) / 2, top + av + 10 + lh + rl.fs * 0.22, inner, "role", plateInk, 700));
    if (org) {
      const cf = fitFs(org, W * 0.74, itemFs * 0.88, 22, 1);
      const cw = (textUnits(org) + 1.2) * cf;
      parts.push(<div key="org" className="zy-nt-chip zy-big zy-surface" style={{ left: (W - cw) / 2, top: H * 0.81, width: cw, height: cf * 1.7, fontSize: cf, background: chipBg, color: chipFg, borderRadius: cf * 0.3, transform: `rotate(${f2(-4 * look.tilt + look.jit(5) * 3)}deg)` }}>{org}</div>);
    }
  } else if (layout === "luggage") {
    W = vertical ? 800 : 560;
    const av = vertical ? 210 : 164;
    const tip = 84;
    const textX = tip + 22 + av + 26;
    const textW = W - textX - 34;
    const nf = fitLines(name, textW, nameFs * 1.5, nameFs * 0.9, 26, 2);
    const rl = role ? fitLines(role, textW, itemFs * 3.4, itemFs, 16, 3) : null;
    const rh = rl ? rl.fs * 1.2 * rl.lines.length + rl.fs * 0.2 : 0;
    const ol = org ? fitFs(org, textW, itemFs * 0.84, 18, 0.2) : 0;
    const lh = nf.fs * 1.16 * nf.lines.length;
    const textH = lh + rh + (org ? ol * 1.5 : 0);
    H = Math.max(av + 56, textH + 56);
    attach = { x: 38, y: H / 2 };
    shape = `M${tip} 0H${W - 26}A26 26 0 0 1 ${W} 26V${H - 26}A26 26 0 0 1 ${W - 26} ${H}H${tip}L0 ${H * 0.72}V${H * 0.28}Z`;
    parts.push(avatar(tip + 22, (H - av) / 2, av, "ava", look.shape(1)));
    let y = (H - textH) / 2;
    parts.push(textLines(nf.lines, nf.fs, textX, y, textW, "name", plateInk, 900, "left"));
    y += lh;
    if (rl) { parts.push(textLines(rl.lines, rl.fs, textX, y + rl.fs * 0.16, textW, "role", plateInk, 700, "left")); y += rh; }
    if (org) {
      parts.push(<div key="org" className="zy-nt-chip zy-big zy-surface" style={{ left: textX, top: y + ol * 0.2, height: ol * 1.3, padding: `0 ${ol * 0.4}px`, fontSize: ol, background: chipBg, color: chipFg, borderRadius: ol * 0.26 }}>{org}</div>);
    }
  } else {
    W = vertical ? 420 : 410;
    const inner = W - pad * 2;
    const av = vertical ? 190 : 214;
    const nf = fitLines(name, inner, nameFs * 1.7, nameFs, 28, 2);
    const lh = nf.fs * 1.16 * nf.lines.length;
    const rl = role ? fitLines(role, inner, itemFs * 2.2, itemFs, 16, 2) : null;
    const rh = rl ? rl.fs * 1.2 * rl.lines.length + rl.fs * 0.3 : 0;
    const of = org ? fitFs(org, W - 40, itemFs * 0.84, 18, 0.8) : 0;
    const stripH = org ? of * 1.9 : 0;
    const top = 64;
    H = top + av + 14 + lh + rh + (org ? stripH + 34 : 0) + 30;
    attach = { x: W / 2, y: 28 };
    shape = rrect(0, 0, W, H, 34);
    parts.push(avatar((W - av) / 2, top, av, "ava", look.shape(0)));
    parts.push(textLines(nf.lines, nf.fs, pad, top + av + 14, inner, "name", plateInk));
    if (rl) parts.push(textLines(rl.lines, rl.fs, pad, top + av + 14 + lh + rl.fs * 0.2, inner, "role", plateInk, 700));
    if (org) {
      parts.push(<div key="org" className="zy-nt-chip zy-big zy-surface" style={{ left: 20, right: 20, top: H - stripH - 20, height: stripH, fontSize: of, background: chipBg, color: chipFg, borderRadius: 18 }}>{org}</div>);
    }
  }

  // ── 挂在哪:横版在人一侧垂直挂;竖版头顶到下巴没地方,面条贴着边下来,到下巴以下才转进来
  // 行李牌的绳子系在左端,系绳点要往左挪,牌身才不出画
  const luggage = layout === "luggage";
  const sideRange = right ? sz.side.right : sz.side.left;
  const tagX = luggage
    ? (vertical ? (stage.w - W) / 2 + attach.x : sideRange.x0 + Math.max(0, (sideRange.x1 - sideRange.x0 - W) / 2) + attach.x)
    : vertical ? (right ? stage.w - 70 - W / 2 : 70 + W / 2) : (sideRange.x0 + sideRange.x1) / 2;
  const tagTop = vertical ? sz.band.bottom.y0 + 18 : layout === "luggage" ? 400 : layout === "medal" ? 290 : Math.max(170, 440 - H / 2);
  const L = vertical ? 300 : tagTop + 30;
  // 竖版行李牌系绳点在左,面条也贴左边下来,不横穿牌子
  const ropeRight = right && !luggage;
  const S: Pt = { x: (vertical ? (ropeRight ? stage.w - 44 : 44) : tagX) + dx, y: -30 };
  const rest: Pt = { x: tagX + dx, y: tagTop + dy };

  // ── 下落和荡
  const fallEnd = 0.46;
  const fall = eIn(prog(t, 0, fallEnd));
  const tau = t - fallEnd;
  const swingK = (Number(params.swing) || 0) / 100;
  const amp = (vertical ? 11 : 17) * swingK * (1 + look.jit(0, 3) * 0.25);
  const sign = right ? -1 : 1;
  const theta = (s: number) => (s > 0 ? amp * Math.exp(-1.5 * s) * Math.cos(6.4 * s) : amp) * sign;
  const a = theta(tau);
  const aLag = theta(tau - 0.09);
  const stretch = ring(tau, 17, 7) * 44;
  const pull = leave * (rest.y + H + 240);
  const startY = -H - 80;
  const rad = (a * Math.PI) / 180;
  const pivotK = Math.max(L, 260);
  const swingX = Math.sin(rad) * pivotK * fall;
  const swingY = (1 - Math.cos(rad)) * -pivotK * fall;
  const baseX = vertical ? lerp(luggage ? S.x + 20 : S.x - (right ? W / 2 : -W / 2) * 0.6, rest.x, eOut(prog(t, fallEnd * 0.62, fallEnd))) : rest.x;
  const E: Pt = {
    x: baseX + swingX,
    y: lerp(startY, rest.y, fall) + stretch + swingY - pull,
  };
  const rot = a + (luggage ? 6 : 0) * (look.tilt || 0) + look.jit(1, 3) * 3;
  const pose = (rad2: number, p: Pt) => ({
    x: E.x + (p.x - attach.x) * Math.cos(rad2) - (p.y - attach.y) * Math.sin(rad2),
    y: E.y + (p.x - attach.x) * Math.sin(rad2) + (p.y - attach.y) * Math.cos(rad2),
  });
  const rr = (rot * Math.PI) / 180;
  const hook = pose(rr, attach);
  const lagX = Math.sin((aLag * Math.PI) / 180);

  // ── 面条
  const ropeLen = Math.max(120, hook.y - S.y);
  const c2: Pt = { x: hook.x - lagX * ropeLen * 0.42, y: hook.y - ropeLen * 0.42 };
  const c1: Pt = { x: S.x + (vertical ? 0 : lagX * 20), y: S.y + ropeLen * (vertical ? 0.74 : 0.35) };
  const wob = look.jit(4, 3) * 30;
  const ropes: string[] = [];
  if (layout === "badge") {
    // 工牌:两股面条,在牌子上方并成一股
    const gap = vertical ? 34 : 86;
    ropes.push(`M${f2(S.x - gap)} ${f2(S.y)}C${f2(c1.x - gap + wob)} ${f2(c1.y)} ${f2(c2.x)} ${f2(c2.y)} ${f2(hook.x)} ${f2(hook.y)}`);
    ropes.push(`M${f2(S.x + gap)} ${f2(S.y)}C${f2(c1.x + gap + wob)} ${f2(c1.y)} ${f2(c2.x)} ${f2(c2.y)} ${f2(hook.x)} ${f2(hook.y)}`);
  } else if (layout === "luggage") {
    // 行李牌:绳子中途打一个圈
    const M: Pt = { x: hook.x - lagX * 70, y: hook.y - Math.min(ropeLen * 0.42, 140) };
    const r = 86 + look.jit(6, 3) * 18;
    ropes.push(`M${f2(S.x)} ${f2(S.y)}C${f2(c1.x)} ${f2(c1.y)} ${f2(M.x - 30)} ${f2(M.y - 90)} ${f2(M.x)} ${f2(M.y)}C${f2(M.x + r)} ${f2(M.y + r * 0.9)} ${f2(M.x - r)} ${f2(M.y + r * 0.9)} ${f2(M.x)} ${f2(M.y)}L${f2(hook.x)} ${f2(hook.y)}`);
  } else {
    ropes.push(`M${f2(S.x)} ${f2(S.y)}C${f2(c1.x)} ${f2(c1.y)} ${f2(c2.x)} ${f2(c2.y)} ${f2(hook.x)} ${f2(hook.y)}`);
  }
  // 荡起来时牌子身上的一点甩动:底部比系绳点慢半拍
  const skew = (a - aLag) * 0.5;

  return (
    <ZyStage look={look} lands={f2(fallEnd)}>
      <ZyClip look={look}>
        <svg className="zy-arrow zy-mat" viewBox={`0 0 ${stage.w} ${stage.h}`} aria-hidden>
          {ropes.map((d, i) => <path key={i} className="zy-noodle" d={d} />)}
        </svg>
        <div
          className="zy-nt-tag"
          data-drag-x="textDX"
          data-drag-y="textDY"
          style={{
            left: E.x - attach.x, top: E.y - attach.y, width: W, height: H,
            transformOrigin: `${attach.x}px ${attach.y}px`,
            transform: `rotate(${f2(rot)}deg) skewX(${f2(skew)}deg)`,
          }}
        >
          {layout === "medal" && (
            <>
              <svg className="zy-mat" width={W} height={H} viewBox="0 0 100 100" aria-hidden>
                <path d="M32 74L22 112L38 102L48 114L50 80Z" fill={chipBg} />
                <path d="M68 74L78 112L62 102L52 114L50 80Z" fill={chipBg} />
                <MatShape d={MEDAL} fill={plate} look={look} viewScale={W / 100} glossK={0.3} />
              </svg>
            </>
          )}
          {layout !== "medal" && (
            <svg className="zy-mat" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
              <MatShape d={shape} fill={plate} look={look} viewScale={1} glossK={0.3} />
            </svg>
          )}
          <span
            className="zy-nt-hole"
            style={layout === "badge"
              ? { left: attach.x - 38, top: 18, width: 76, height: 20, background: holeBg }
              : { left: attach.x - 14, top: attach.y - 14, width: 28, height: 28, background: holeBg }}
          />
          {parts}
        </div>
      </ZyClip>
    </ZyStage>
  );
}

export const zyNameTagDef: EffectDef<ZyNameTagParams> = {
  id: "zy-name-tag",
  addedAt: "2026-11-01",
  name: "ZyNameTag",
  description: "面条挂牌 · 牌子拴在面条上从顶部垂下,落到头猛地一顿,来回荡着停住,退场被拽上去;工牌、奖牌、行李牌三种牌",
  tags: ["环绕循环"],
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
    layout: "badge",
    side: "right",
    swing: 100,
    ...moveDefaults("text"),
    ...frameDefaults("img"),
  } as ZyNameTagParams,
  controls: [
    { key: "name", label: "姓名", type: "text" },
    { key: "role", label: "头衔(空 = 不要)", type: "text" },
    { key: "org", label: "机构(空 = 不要)", type: "text" },
    mediaControl("img", "头像(空 = 一双眼睛)"),
    sizeControl("titleSize", "姓名字号"),
    sizeControl("itemSize", "头衔字号"),
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "牌子", type: "select",
      options: [{ label: "工牌(两股面条)", value: "badge" }, { label: "奖牌(一朵花)", value: "medal" }, { label: "行李牌(绳子打个圈)", value: "luggage" }],
    },
    { key: "side", label: "挂在哪边", type: "select", options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }] },
    { key: "swing", label: "荡的幅度", type: "range", min: 0, max: 200, step: 1, unit: "%" },
    ...moveControls("text", "牌子"),
    ...frameControls("img", "头像"),
  ],
  Component: ZyNameTag,
};
