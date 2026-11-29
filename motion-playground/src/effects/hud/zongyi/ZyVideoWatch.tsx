import type { EffectDef, EffectProps } from "../../types";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { textUnits,
  blinkAt, eBack, eIn, eOut, f2, fitFs, fitTag, frameControls, frameDefaults, frameGeom, Grip, lerp, LOOK_CONTROLS, LOOK_DEFAULTS, MatShape, MediaEmpty, mediaControl, moveControls, moveDefaults, prog, ring, rrect, safeZone,
  sizeControl, sizeOf, useLook, useZyClock, ZyClip, type ZyLookParams, ZyStage,
} from "./kit";
import { FIT_OPTIONS, resolveFit, screenRatio, useMediaRatio } from "./kit";

export interface ZyVideoWatchParams extends ZyLookParams {
  img: string;
  line1: string;
  line2: string;
  note: string;
  titleSize: number;
  /** 趴在窗顶 / 从窗边探头 / 坐在窗前看背影 */
  layout: "top" | "side" | "seats";
  side: "left" | "right";
  ratio: "auto" | "wide" | "classic" | "tall";
  fit: "auto" | "cover" | "contain";
  /** 多久瞟你一眼(秒) */
  glanceEvery: number;
  clip: number;
  textDX: number; textDY: number;
  imgDX: number; imgDY: number; imgDW: number;
  __start?: number;
  __end?: number;
}

const RATIO = { wide: 16 / 9, classic: 4 / 3, tall: 9 / 16 };

/** 一起看:视频窗边趴着一个眼睛角色,眼珠跟着画面看,隔一会儿抬头瞟你一眼,再转回去接着看 */
function ZyVideoWatch({ params, playToken }: EffectProps<ZyVideoWatchParams>) {
  const stage = useStageSize();
  const look = useLook(params);
  const { t, leave: leaveOf } = useZyClock(params, playToken);
  const leave = leaveOf(0.5);
  const sz = safeZone(stage);
  const vertical = sz.vertical;
  const layout = params.layout ?? "top";
  const right = params.side !== "left";
  const side = right ? 1 : -1;
  const src = (params.img ?? "").trim();
  const mr = useMediaRatio(src);
  const ratio = screenRatio(params.ratio, RATIO, mr.ratio);
  const line1 = (params.line1 ?? "").trim();
  const line2 = (params.line2 ?? "").trim();
  const note = (params.note ?? "").trim();
  const clip = Math.max(0, Number(params.clip) || 0);
  const cs = params.__start ?? 0;

  const sideBar = sz.side[right ? "right" : "left"];
  const area = vertical
    ? { x0: 60, x1: stage.w - 60, y0: sz.band.bottom.y0, y1: sz.band.bottom.y1 }
    : { x0: sideBar.x0, x1: sideBar.x1, y0: 44, y1: stage.h - 40 };
  const textRoom = area.x1 - area.x0;
  const want = sizeOf(56, params.titleSize) * (vertical ? 1.1 : 1);
  const tag1 = fitTag(line1, textRoom, want, 26);
  const tag2 = fitTag(line2, textRoom, want * 0.84, 24);
  const textH = tag1.h + tag2.h + 6;
  const noteFs = note ? fitFs(note, textRoom * 0.62, want * 0.56, 22, 1.2) : 0;

  // ── 窗和角色的大小:先按宽算,高度放不下再按高算
  const pad = 12;
  const isSide = layout === "side";
  const headRoomK = layout === "top" ? 0.3 : 0;
  const aw = area.x1 - area.x0 - (isSide ? 120 : 0), ah = area.y1 - area.y0 - textH - 10;
  let W = aw - pad * 2, H = W / ratio;
  const need = () => H + pad * 2 + W * headRoomK * 0.62;
  if (need() > ah) { const f = ah / need(); W *= f; H *= f; }
  const FW = W + pad * 2, FH = H + pad * 2;
  const headTop = W * headRoomK * 0.62;
  const cx = isSide ? (right ? area.x1 - FW / 2 : area.x0 + FW / 2) : (area.x0 + area.x1) / 2;
  const blockH = headTop + FH + textH;
  const winY = vertical ? area.y0 + headTop + (ah + textH + 10 - blockH) * 0.4 : Math.min(area.y1 - textH - FH - 6, (stage.h - blockH) / 2 + headTop + 60);
  const winX = cx - FW / 2;
  const ig = frameGeom(params, "img", FW);

  // ── 时间
  const winIn = eBack(prog(t, 0, 0.32));
  const headIn = eOut(prog(t, 0.28, 0.54));
  const pawLand = 0.58;
  const pawIn = eBack(prog(t, 0.46, pawLand));
  const dent = ring(t - pawLand, 20, 9) * 5;
  const pawOut = eIn(prog(leave, 0, 0.2));
  const duck = eIn(prog(leave, 0.05, 0.4));
  const winOut = eIn(prog(leave, 0.36, 0.96));

  // 瞟你一眼:眼珠从看窗转到正中,抬头、半眯
  const period = Math.max(1.2, Number(params.glanceEvery) || 2.8);
  const gp = t - 1.2 + look.jit(0) * 0.3;
  const phase = gp > 0 ? gp % period : 99;
  const glance = phase < 1 ? (phase < 0.2 ? eOut(phase / 0.2) : phase > 0.8 ? 1 - eIn((phase - 0.8) / 0.2) : 1) : 0;
  const follow = Math.sin(t * 1.3 + look.jit(1) * 3) * 0.11;
  const lid = Math.max(lerp(0.12, 0.42, glance), blinkAt(t, 1.9, 3.3));

  const [frameBg] = look.tile(0);
  const [headBg] = look.tileNot(frameBg, 1);
  const pawBg = headBg;
  const [bubBg, bubFg] = look.tileNot(frameBg, 3);

  // ── 角色
  const heads: { x: number; y: number; w: number; h: number; bg: string; d: string; turn: boolean; bob: number; order: number }[] = [];
  let bubbleX = 0, bubbleY = 0, bubbleAlign = 0;
  let headEl = null;
  let pawEl = null;
  if (layout === "seats") {
    const hw = FW * 0.27;
    const pick = 1 + (Math.abs(Math.round(look.seed)) % 3 === 2 ? 1 : 0);
    [0, 1, 2].forEach((i) => {
      const scale = [0.92, 1.08, 0.86][i];
      const w = hw * scale;
      const x = FW * [0.2, 0.5, 0.79][i] - w / 2 + look.jit(i) * 14;
      const h = w * 0.98;
      heads.push({ x, y: FH - h * 0.68 + pad, w, h, bg: i === pick ? headBg : look.tileNot(frameBg, i * 2 + 2)[0], d: look.shape(i === 1 ? 3 : i === 0 ? 2 : 1), turn: i === pick, bob: i * 1.7, order: i });
    });
    const hp = heads[pick];
    bubbleX = winX + hp.x + hp.w / 2;
    bubbleY = winY + hp.y - noteFs * 2;
    bubbleAlign = 0.5;
  } else if (isSide) {
    const w = Math.min(FH * 0.72, FW * 0.5), h = w * 0.9;
    const out = 112;
    const x = right ? -out : FW + out - w;
    const y = FH * 0.5 - h * 0.5 + look.jit(0) * 16;
    const lift = (1 - headIn) * (right ? 1 : -1) * (out + 30) + duck * (right ? 1 : -1) * (out + 30);
    const eyeD = out * 0.42;
    const eyeX = right ? eyeD * 0.14 : w - eyeD * 2.24;
    headEl = (
      <div className="zy-vw-head" style={{ left: x + lift, top: y - lerp(0, 12, glance), width: w, height: h, transform: `rotate(${f2(side * -5 * look.tilt + glance * side * 3)}deg)` }}>
        <svg className="zy-mat" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><MatShape d={look.shape(3)} fill={headBg} look={look} /></svg>
        {[0, 1].map((e) => (
          <span className="zy-eye" key={e} style={{ position: "absolute", left: eyeX + e * eyeD * 1.08, top: h * 0.5 - eyeD * 0.6, fontSize: eyeD / 1.16 }}>
            <span className="zy-pupil" style={{ transform: `translate(${f2(lerp(side * 0.24, 0, glance))}em,${f2(lerp(follow, 0, glance))}em)` }} />
            <span className="zy-lid" style={{ transform: `scaleY(${f2(lid)})` }} />
          </span>
        ))}
      </div>
    );
    pawEl = (
      <>
        {[0, 1].map((e) => {
          const px = right ? -14 : FW - 28, py = FH * (0.28 + e * 0.34);
          return <span key={e} className="zy-vw-paw zy-surface" style={{ left: px, top: py, width: 42, height: 56, borderRadius: 22, background: pawBg, zIndex: 3, opacity: pawIn > 0 && pawOut < 1 ? 1 : 0, transform: `scale(${f2(Math.max(0, pawIn) * (1 - pawOut))})` }} />;
        })}
      </>
    );
    bubbleX = winX + (right ? -10 : FW + 10);
    bubbleY = winY - noteFs * 1.8;
    bubbleAlign = right ? 0 : 1;
  } else {
    const w = FW * 0.42, h = w * 0.72;
    const hx = FW * (right ? 0.22 : 0.78) - w / 2 + look.jit(0) * 30;
    const visible = h * 0.62;
    const hy = -visible;
    const rise = (1 - headIn) * h * 0.9 + duck * h * 0.9;
    const lift = lerp(0, 14, glance);
    const eyeD = h * 0.4;
    const tiltG = glance * side * -3;
    headEl = (
      <div className="zy-vw-head" style={{ left: hx, top: hy + rise - lift, width: w, height: h, transformOrigin: "50% 100%", transform: `rotate(${f2(tiltG + look.jit(2) * 3)}deg)` }}>
        <svg className="zy-mat" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden><MatShape d={rrect(0, 0, w, h, h * 0.5)} fill={headBg} look={look} viewScale={1} /></svg>
        {[0, 1].map((e) => (
          <span key={e} className="zy-eye" style={{ position: "absolute", left: w / 2 + (e ? 0.05 : -1.05) * eyeD, top: visible * 0.5 - eyeD * 0.46, fontSize: eyeD / 1.16 }}>
            <span className="zy-pupil" style={{ transform: `translate(${f2(lerp(follow, 0, glance))}em,${f2(lerp(0.26, 0, glance))}em)` }} />
            <span className="zy-lid" style={{ transform: `scaleY(${f2(lid)})` }} />
          </span>
        ))}
      </div>
    );
    pawEl = (
      <>
        {[0, 1].map((e) => {
          const pw = w * 0.2, ph = pw * 1.34;
          return <span key={e} className="zy-vw-paw zy-surface" style={{ left: hx + w * (e ? 0.72 : 0.08), top: -pw * 0.3, width: pw, height: ph, borderRadius: pw * 0.5, background: pawBg, opacity: pawIn > 0 && pawOut < 1 ? 1 : 0, transformOrigin: "50% 0", transform: `translateY(${f2(-(1 - Math.min(1, pawIn)) * 40)}px) scale(${f2(1 - pawOut)})` }} />;
        })}
      </>
    );
    bubbleX = winX + hx + (right ? w + 14 : -14);
    bubbleY = winY - noteFs * 1.9;
    bubbleAlign = right ? 0 : 1;
  }

  const shown = t > 0 && winOut < 1;
  const tx = Number(params.textDX) || 0, ty = Number(params.textDY) || 0;
  const textOut = 1 - eIn(prog(leave, 0, 0.34));
  const rows = [
    { text: line1, tag: tag1, c: look.tileNot(frameBg, 0), rot: -1.6, at: 0.5 },
    { text: line2, tag: tag2, c: look.tileNot(frameBg, 2), rot: 1.3, at: 0.6 },
  ];
  let yy = winY + FH + 8;
  // 第一眼瞟过来时冒出小字气泡,之后一直在
  const bubP = eBack(prog(t, 1.2, 1.46)) * textOut;

  // 小字太长就折行,整块留在画内,往上长,不压窗
  const bubbleMax = Math.min(textRoom * 0.7, stage.w - 60);
  const bubbleW = Math.min(bubbleMax, (textUnits(note) + 1.2) * noteFs);
  const bubbleLines = note ? Math.ceil(((textUnits(note) + 1.2) * noteFs) / bubbleMax) : 1;
  const bubbleLeft = Math.max(bubbleW * bubbleAlign + 20, Math.min(stage.w - 20 - bubbleW * (1 - bubbleAlign), bubbleX));
  return (
    <ZyStage look={look} lands={f2(pawLand)} bind={mr.bind}>
      <ZyClip look={look}>
        <div style={{ position: "absolute", inset: 0, transformOrigin: `${f2(winX + FW / 2)}px ${f2(winY + FH)}px`, transform: `translate(${ig.dx}px,${ig.dy}px) scale(${f2(ig.k)})` }}>
          <div
            className="zy-vw-win"
            {...ig.drag}
            style={{
              left: winX, top: winY, width: FW, height: FH, opacity: shown ? 1 : 0, transformOrigin: "50% 100%",
              transform: `translateY(${f2(dent)}px) rotate(${f2(side * -1.2 * look.tilt + look.jit(4) * 2)}deg) scale(${f2(Math.max(0, winIn) * (1 + winOut * 0.3))},${f2(Math.max(0, winIn) * (1 - winOut))})`,
            }}
          >
            {headEl}
            <div className="zy-vw-frame zy-surface" style={{ background: frameBg, borderRadius: 30 }} />
            <div className="zy-tv-screen" style={{ left: pad, top: pad, width: W, height: H, borderRadius: 20 }}>
              <div className={`zy-tv-media${resolveFit(params.fit, mr.ratio, ratio, 1) === "contain" ? " zy-tv-media--contain" : ""}`}>
                {src ? <MediaImg src={src} tStart={cs} clipStart={clip} /> : <MediaEmpty size={Math.min(W, H) * 0.13} lid={lid} gx={0} />}
              </div>
            </div>
            {pawEl}
            {heads.map((h) => {
              const bobY = Math.sin(t * 2.1 + h.bob) * 3;
              const sink = (1 - eBack(prog(t, 0.26 + h.order * 0.09, 0.5 + h.order * 0.09))) * h.h + duck * h.h;
              const eyeD = h.w * 0.27;
              const turn = h.turn ? glance : 0;
              return (
                <div key={h.order} style={{ position: "absolute", left: 0, top: 0, width: FW, height: FH, overflow: "hidden", borderRadius: 30, pointerEvents: "none", zIndex: 2 }}>
                  <div className="zy-vw-head" style={{ left: h.x, top: h.y + sink + bobY - (h.turn ? glance * 16 : 0), width: h.w, height: h.h, transform: `rotate(${f2((h.order - 1) * 3 * look.tilt + look.jit(h.order, 3) * 5)}deg)` }}>
                    <svg className="zy-mat" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><MatShape d={h.d} fill={h.bg} look={look} /></svg>
                    {h.turn && turn > 0.01 && [0, 1].map((e) => (
                      <span key={e} className="zy-eye" style={{ position: "absolute", left: h.w / 2 + (e ? 0.05 : -1.05) * eyeD + (1 - turn) * h.w * 0.34 * -side, top: h.h * 0.26, fontSize: eyeD / 1.16, opacity: Math.min(1, turn * 2) }}>
                        <span className="zy-pupil" style={{ transform: `translate(${f2((1 - turn) * side * 0.2)}em,0)` }} />
                        <span className="zy-lid" style={{ transform: `scaleY(${f2(lid)})` }} />
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
            <div style={{ position: "absolute", right: 0, bottom: 0, width: 1, height: 1, opacity: t > 0.4 ? 1 : 0 }}><Grip p="img" /></div>
          </div>
          {note && (
            <div className="zy-vw-bubble zy-big zy-surface" style={{ left: bubbleLeft, top: bubbleY - (bubbleLines - 1) * noteFs * 1.2, fontSize: noteFs, whiteSpace: "normal", width: "max-content", maxWidth: bubbleMax, background: bubBg, color: bubFg, opacity: bubP > 0 ? 1 : 0, transformOrigin: `${bubbleAlign * 100}% 100%`, transform: `translateX(${-bubbleAlign * 100}%) rotate(${f2((bubbleAlign ? 2 : -2) * look.tilt)}deg) scale(${f2(Math.max(0, bubP))})` }}>
              {note}
            </div>
          )}
        </div>
        {rows.map((r, i) => {
          if (!r.text) return null;
          const y0 = yy;
          yy += r.tag.h;
          const w = r.tag.w;
          const p = eBack(prog(t, r.at, r.at + 0.24)) * textOut;
          return (
            <div
              key={i} className="zy-ss-tag zy-big zy-surface" data-drag-x="textDX" data-drag-y="textDY"
              style={{ left: Math.max(area.x0, Math.min(area.x1 - w, cx - w / 2 + (i ? 26 : -18) * side)) + tx, top: y0 + ty, fontSize: r.tag.fs, background: r.c[0], color: r.c[1], pointerEvents: "auto", cursor: "move", opacity: p > 0 ? 1 : 0, transform: `rotate(${f2(r.rot * look.tilt + look.jit(6 + i) * 2)}deg) scale(${f2(Math.max(0, p))})` }}
            >
              {r.tag.lines.map((l, j) => <span key={j} style={{ display: "block" }}>{l}</span>)}
            </div>
          );
        })}
      </ZyClip>
    </ZyStage>
  );
}

export const zyVideoWatchDef: EffectDef<ZyVideoWatchParams> = {
  id: "zy-video-watch",
  addedAt: "2026-11-01",
  name: "ZyVideoWatch",
  description: "一起看 · 视频窗边趴着一个眼睛角色,爪子搭在窗沿,眼珠跟着画面看,隔一会儿抬头瞟你一眼;也能换成观众背影坐在窗前",
  tags: ["3D 浮屏"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "video",
  selfExit: true,
  defaults: {
    ...LOOK_DEFAULTS,
    img: "",
    line1: "",
    line2: "",
    note: "",
    titleSize: 100,
    layout: "top",
    side: "right",
    ratio: "auto",
    fit: "auto",
    glanceEvery: 2.8,
    clip: 0,
    ...moveDefaults("text"),
    ...frameDefaults("img"),
  } as ZyVideoWatchParams,
  controls: [
    mediaControl("img", "视频(图片也行)"),
    { key: "line1", label: "第一行(空 = 不要)", type: "text" },
    { key: "line2", label: "第二行(空 = 不要)", type: "text" },
    { key: "note", label: "角色说的小字(空 = 不要)", type: "text" },
    sizeControl("titleSize", "字号"),
    ...LOOK_CONTROLS,
    {
      key: "layout", label: "版式", type: "select",
      options: [{ label: "趴在窗顶", value: "top" }, { label: "从窗边探头", value: "side" }, { label: "坐在窗前看背影", value: "seats" }],
    },
    { key: "side", label: "放在哪边", type: "select", options: [{ label: "右边", value: "right" }, { label: "左边", value: "left" }] },
    { key: "ratio", label: "窗的比例", type: "select", options: [{ label: "跟着素材", value: "auto" }, { label: "横屏 16:9", value: "wide" }, { label: "4:3", value: "classic" }, { label: "竖屏 9:16", value: "tall" }] },
    { key: "fit", label: "素材怎么放", type: "select", options: FIT_OPTIONS },
    { key: "glanceEvery", label: "多久瞟你一眼", type: "range", min: 1.2, max: 8, step: 0.1, unit: "s" },
    { key: "clip", label: "从素材第几秒开始放", type: "range", min: 0, max: 600, step: 0.5, unit: "s" },
    ...frameControls("img", "视频窗"),
    ...moveControls("text", "文字"),
  ],
  Component: ZyVideoWatch,
};
