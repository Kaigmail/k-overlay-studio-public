import { useId } from "react";
import type { EffectDef, EffectProps } from "../../types";
import { CamAvoid } from "./kit";
import { useStageSize } from "../../../stage";
import { MediaImg } from "../MediaImg";
import { clipEm, emW, eOut, fitBox, f2, fitClock, frameControls, frameDefaults, frameGeom, Grip, HAND_CONTROL, HandText, mediaControl, PAPER_CONTROL, PaperFace, type PaperSkin, prog, SKIN_CONTROL, ScrapStage, Stroke, useScrapClock, type ScrapHand, type ScrapPaper, colorControl, KIT_CONTROLS, KIT_DEFAULTS, resolveKit } from "./kit";

const DEF_TITLE = "+ 关注";
export interface ScrapFollowParams extends Record<string, unknown> {
  paper: ScrapPaper;
  hand: ScrapHand;
  /** 版式:左贴纸右字 / 上贴纸下字 / 只留贴纸和按钮 */
  layout: "wide" | "stack" | "badge";
  img: string;
  name: string;
  note: string;
  title: string;
  btnDone: string;
  line: string;
  pen: string;
  /** 第几秒开始圈「关注」,0 = 写完自动 */
  circleAt: number;
  skin: PaperSkin;
  textSize: number;
  __start?: number;
  __end?: number;
}

/** 模切贴纸的花边 */
function scallop(r: number, n: number, depth: number) {
  let d = "";
  for (let i = 0; i <= n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : r + depth;
    const x = 150 + Math.cos(a) * rr, y = 150 + Math.sin(a) * rr;
    if (i === 0) d += `M${x.toFixed(1)} ${y.toFixed(1)}`;
    else if (i % 2 === 1) d += `Q${x.toFixed(1)} ${y.toFixed(1)} `;
    else d += `${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}Z`;
}

/** 关注贴纸:花边头像贴纸拍在撕下的纸片上,手写「关注」被红笔狠狠圈两圈,一个印章盖上去 */
function ScrapFollow({ params, playToken }: EffectProps<ScrapFollowParams>) {
  const stage = useStageSize();
  const kit = resolveKit(params);
  const layout = params.layout || "wide";
  const badge = layout === "badge";
  const v = stage.h > stage.w || layout === "stack";
  const clock = useScrapClock(params, playToken);
  const fid = `skb-fol-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const size = (Number(params.textSize) || 100) / 100;
  const manual = Number(params.circleAt) > 0;
  const circleAt = manual ? Number(params.circleAt) : 1.05;
  // 印章字没填就盖不说话的勾章
  const btnDone = params.btnDone || "✓";
  const lineText = params.line;
  const stampAt = circleAt + 0.62;
  const lineAt = stampAt + 0.26;
  const t = fitClock(clock.t, clock.D, lineAt + 0.5);
  const out = clock.exit(0.34);

  // 横版:贴纸在左,字在右,一张横纸片。竖版:贴纸压在纸片上沿居中,字在下面,一张高纸片
  // 横版整张卡收在脸左边(x < 640),任何时刻都不进脸:近景口播的下巴能到 850,下面没有地方放一张纸
  const L = v
    ? stage.h > stage.w
      // 竖版只有下巴以下这一条:贴纸靠左,字在右,扁纸片
      ? { box: [1000, 540], paper: [0, 70, 1000, 470], av: [10, 0, 230], name: [250, 84, 730], sub: [250, 158, 730], btn: 215, align: "left" as const }
      : { box: [900, 960], paper: [0, 170, 900, 770], av: [270, 0, 360], name: [40, 372, 820], sub: [40, 458, 820], btn: 540, align: "center" as const }
    : { box: [570, 640], paper: [0, 120, 570, 520], av: [-10, 0, 240], name: [236, 140, 310], sub: [30, 256, 510], btn: 350, align: "left" as const };
  const [pX, pY, pW, pH] = L.paper;
  // 横版选了上贴纸下字:高纸片缩小靠左,不站到画面中间
  const hStack = v && stage.w > stage.h;
  const fit = hStack ? 0.62 : 1;
  const boxX = hStack ? 30 : v ? (stage.w - L.box[0]) / 2 : 40;
  const boxY = stage.h > stage.w ? 1320 : hStack ? stage.h - L.box[1] * fit - 40 : stage.h - L.box[1] - 40;
  const g = frameGeom(params, "fol", L.box[0]);

  const paperK = eOut(prog(t, 0, 0.26));
  const slap = prog(t, 0.14, 0.34);
  const slapB = eOut(slap);
  const tremble = t > 0.34 ? Math.exp(-(t - 0.34) * 11) * Math.cos((t - 0.34) * 30) : 0;

  const nameFs = fitBox(params.name ?? "", L.name[2], 84, 66 * size, 34, 1.2);
  const subFs = fitBox(params.note ?? "", L.sub[2], 76, 36 * size, 26, 1.2);
  const stampText = btnDone;
  const stampEm = emW(stampText);
  const stampFs = Math.min(v ? 72 : 60, (v ? 320 : 270) / Math.max(1, stampEm));
  const stampW = stampEm * stampFs + 56;
  // 横版红圈左右要多占约 1.3 个字宽,算进去
  const btnRoom = v ? 800 - stampW * 0.8 : ((510 - stampW * 0.8) * emW(clipEm(params.title ?? "", 30))) / (emW(clipEm(params.title ?? "", 30)) + 1.3);
  // 号召语一行放得下就大写,放不下折两行,红圈跟着字走
  const titleText = clipEm(params.title ?? "", 30);
  const titleEm = emW(titleText);
  const oneFs = Math.min((v ? 150 : 124) * size, btnRoom / Math.max(1, titleEm));
  const twoFs = Math.min((v ? 100 : 76) * size, (btnRoom * 1.8) / Math.max(1, titleEm));
  const twoLines = titleEm > 5 && oneFs < twoFs && oneFs < 74; // 「+ 关注」这种短句不拆行
  const btnFs = twoLines ? twoFs : oneFs;
  const btnW = twoLines ? Math.min(btnRoom, (titleEm * btnFs) / 1.45) : titleEm * btnFs;
  const btnH = btnFs * 1.3 * (twoLines ? 2 : 1);
  const ringPad = btnFs * (twoLines ? 0.8 : 0.42);
  const btnX = v ? Math.max(40, (L.box[0] - btnW - stampW) / 2) : 30 + ringPad + btnFs * 0.45;

  // 红圈按实际像素画,不拉伸,笔画粗细不变
  const ringL = ringPad + btnFs * 0.45;
  const rW = btnW + ringPad + ringL, rH = btnH + ringPad;
  const q = (x: number, y: number) => `${f2((x / 300) * rW)} ${f2((y / 130) * rH)}`;
  const ring = `M${q(226, 14)}C${q(150, -6)} ${q(40, 4)} ${q(14, 52)}C${q(-6, 94)} ${q(74, 122)} ${q(164, 118)}C${q(244, 114)} ${q(300, 88)} ${q(292, 50)}C${q(284, 12)} ${q(196, 2)} ${q(112, 12)}C${q(62, 18)} ${q(10, 40)} ${q(18, 72)}C${q(26, 106)} ${q(108, 120)} ${q(194, 112)}`;
  const ringK = prog(t, circleAt, circleAt + 0.52);
  const stampK = prog(t, stampAt, stampAt + 0.14);
  const stampB = eOut(stampK);
  const hit = t >= stampAt + 0.14 ? Math.exp(-(t - stampAt - 0.14) * 12) * Math.cos((t - stampAt - 0.14) * 34) : 0;
  const lineFs = fitBox(lineText, v ? 800 : 510, v ? 150 : 60, v ? 56 : 46, 30, 1.2);
  // 「一」这种横一笔的字单放在贴纸上像减号,换下一个字
  const initial = Array.from((params.name ?? "").trim()).find((c) => !"一二丨乙丶-_—~".includes(c)) ?? "+";
  const lands = `0.34,${f2(stampAt + 0.14)}`;

  return (
    <ScrapStage kit={kit} lands={lands} className="skb-fol" style={{ ["--skb-pen" as string]: params.pen || kit.accent }}>
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
        <filter id={fid} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="4" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.6 2.3" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" result="ink" />
          <feDisplacementMap in="ink" in2="n" scale="3" />
        </filter>
      </svg>
      <CamAvoid params={params} stage={stage} box={{ x: boxX + g.dx, y: boxY + g.dy, w: L.box[0] * g.k * fit, h: L.box[1] * g.k * fit }}>
      <div className="skb-drag" {...g.drag} data-fx-role="frame" style={{
        position: "absolute", left: boxX, top: boxY, width: L.box[0], height: L.box[1], transformOrigin: "0 0",
        transform: `translate(${f2(g.dx)}px,${f2(g.dy + out * (stage.h - boxY + 40))}px) scale(${f2(g.k * fit)}) rotate(${f2(out * -7)}deg)`,
      }}>
        {badge && <div className="skb-fol-paperwrap" style={{ left: btnX - 40, top: L.btn - 34, width: btnW + stampW + 110, height: btnH + 68, opacity: t <= 0 ? 0 : 1, transform: `translateY(${f2((1 - paperK) * 70)}px) rotate(${f2(kit.rot(-1, 2))}deg)` }}>
          <PaperFace kit={kit} skin={params.skin} w={btnW + stampW + 110} h={btnH + 68} seed={6} bg={kit.paper} />
        </div>}
        {!badge && <div className="skb-fol-paperwrap" style={{ left: pX, top: pY, width: pW, height: pH, opacity: t <= 0 ? 0 : 1, transform: `translateY(${f2((1 - paperK) * 70)}px) rotate(${f2(kit.rot(v ? -0.8 : -1.4, 2) + hit * 0.3)}deg) translate(${f2(hit * 2)}px,${f2(hit * 4)}px)` }}>
          <PaperFace kit={kit} skin={params.skin} w={pW} h={pH} seed={6} bg={kit.paper} />
        </div>}

        <div style={{ position: "absolute", left: 0, top: 0, width: L.box[0], height: L.box[1], transform: `rotate(${f2(v ? -0.8 : -1.4)}deg) translate(${f2(hit * 2)}px,${f2(hit * 4)}px)`, transformOrigin: "50% 50%" }}>
          {!badge && <div className="skb-fol-name" style={{ left: L.name[0], top: L.name[1], width: L.name[2], fontSize: nameFs, textAlign: L.align }}>
            <HandText text={params.name} t={t} at={0.36} step={0.04} />
          </div>}
          {params.note && !badge && (
            <div className="skb-fol-sub" style={{ left: L.sub[0], top: L.sub[1], width: L.sub[2], fontSize: subFs, textAlign: L.align }}>
              <HandText text={params.note} t={t} at={0.5} step={0.018} rise={5} />
            </div>
          )}
          <div className="skb-fol-btn" style={{ left: btnX, top: L.btn, width: btnW, height: btnH, fontSize: btnFs, whiteSpace: twoLines ? "normal" : "nowrap" }}>
            <HandText text={titleText} t={t} at={0.66} step={Math.min(0.07, 0.4 / Math.max(1, titleEm))} />
            <svg className="skb-fol-ring" viewBox={`0 0 ${f2(rW)} ${f2(rH)}`} style={{ left: -ringL, top: -ringPad * 0.5, width: rW, height: rH }} aria-hidden>
              <Stroke k={ringK} d={ring} />
            </svg>
          </div>
          {stampText && (
            <div className="skb-fol-stamp" style={{
              left: btnX + btnW + ringPad * (v ? 0.2 : 0.1), top: L.btn + btnH * 0.5 - stampFs * 0.86, fontSize: stampFs,
              opacity: t < stampAt ? 0 : 1,
              filter: `url(#${fid})`,
              transform: `rotate(-11deg) scale(${f2(1.5 - 0.5 * stampB)})`,
            }}>{stampText}</div>
          )}
          {lineText && !badge && (
            <div className="skb-fol-line" style={v ? { left: 0, right: 0, top: L.btn + btnH + ringPad * 0.6 + 16, fontSize: lineFs, textAlign: "center" } : { left: 30, width: 510, top: L.btn + btnH + ringPad * 0.35 + 14, fontSize: lineFs }}>
              <HandText text={clipEm(lineText, v ? 40 : (510 / lineFs) * (twoLines ? 0.9 : 1.8))} t={t} at={lineAt} step={0.04} rise={6} />
            </div>
          )}
        </div>

        <div className="skb-fol-sticker" style={{
          left: L.av[0], top: L.av[1], width: L.av[2], height: L.av[2],
          opacity: t < 0.14 ? 0 : 1,
          transform: `translate(${f2(hit * 3)}px,${f2((1 - slapB) * -30)}px) rotate(${f2(kit.rot(-7, 3, 5) + (1 - slapB) * -26 + tremble * 2.4)}deg) scale(${f2(1.35 - 0.35 * slapB + tremble * 0.018)})`,
        }}>
          <svg viewBox="0 0 300 300" aria-hidden><path d={scallop(134, 16, 13)} fill="#fffdf6" /></svg>
          <div className="skb-fol-face">
            {params.img
              ? <MediaImg src={params.img} tStart={params.__start} />
              : <div className="skb-fol-init" style={{ background: kit.accent3 }}>{initial}</div>}
          </div>
          <svg className="skb-fol-stitch" viewBox="0 0 300 300" aria-hidden><circle cx="150" cy="150" r="122" /></svg>
          <i className="skb-fol-curl" />
        </div>
        <Grip p="fol" />
      </div>
      </CamAvoid>
    </ScrapStage>
  );
}

export const scrapFollowDef: EffectDef<ScrapFollowParams> = {
  id: "scrap-follow",
  addedAt: "2026-11-01",
  name: "ScrapFollow",
  description: "关注贴纸 · 花边头像贴纸拍在撕下的纸片上,手写「关注」被红笔圈两圈,印章盖上已关注,片尾号召",
  tags: ["生长描画", "逐条落位"],
  selfPosition: true,
  scalable: false,
  movable: false,
  vTier: "still",

  fn: "cta",
  demo: { name: "你的名字", note: "一句话说清你在讲什么", btnDone: "已关注", line: "下一期接着聊" },
  defaults: {
    ...KIT_DEFAULTS, paper: "", hand: "", layout: "wide", img: "", name: "", note: "",
    title: DEF_TITLE, btnDone: "", line: "", pen: "", circleAt: 0, skin: "curl", textSize: 100, ...frameDefaults("fol"),
  },
  controls: [
    mediaControl("img", "头像图片/视频(空 = 用名字首字)"),
    { key: "layout", label: "版式", type: "select", options: [{ label: "左贴纸右字", value: "wide" }, { label: "上贴纸下字", value: "stack" }, { label: "只留贴纸和按钮", value: "badge" }] },
    { key: "name", label: "名字", type: "text" },
    { key: "note", label: "一句话介绍", type: "text" },
    { key: "title", label: "号召语(一句话,会被红笔圈起来)", type: "text" },
    { key: "btnDone", label: "印章上的字(空 = 默认号召语配「已关注」,否则盖勾)", type: "text" },
    { key: "line", label: "盖完手写一句(可空)", type: "text" },
    { key: "circleAt", label: "第几秒开始圈(0 = 写完自动)", type: "range", min: 0, max: 60, step: 0.1, unit: "s" },
    colorControl("pen", "红笔和印章颜色(空 = 强调色)"),
    { key: "textSize", label: "字的大小", type: "range", min: 60, max: 140, step: 1, unit: "%" },
    PAPER_CONTROL, SKIN_CONTROL, HAND_CONTROL,
    ...frameControls("fol", "整组"),
    ...KIT_CONTROLS,
  ],
  Component: ScrapFollow,
};
