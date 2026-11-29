import type { EffectDef, EffectProps } from "../types";
import { easeOutExpo, useEnter } from "../useAnimation";
import { BARE_SHADOW, EMPH_CONTROL, useEmph, usePlateBare } from "../styles/emph";
import { useStageRatio } from "../../stage";
import { useCardElapsed, usePlateSpeed } from "./useTimelineTime";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
  lockFit,
} from "./accent";
import { motionControl, withMotion } from "./motion";

export interface ChatVolleyParams {
  theme: "dark" | "light";
  position: "left" | "right" | "center";
  /** 两端头徽文字(填了图就只显示图) */
  leftLabel: string;
  rightLabel: string;
  /** 左端头像图(/demo/xxx.png,空=显示文字) */
  leftImg?: string;
  /** 右端头像图(/logos/xxx.png,空=显示文字) */
  rightImg?: string;
  /** 收尾戳旁边的小图标(如 /logos/chatcut.png) */
  stampIcon?: string;
  /** 消息,一行一条:「L|文字」从左发出,「R|文字」从右发回 */
  msgs: string;
  /** 卡点(相对本卡 start,秒):每条消息的发出时刻;可多给一位 = 收尾戳的时刻 */
  times: string;
  /** 顶部往返计数标签(空 = 不显示) */
  counter: string;
  /** 收尾戳文字(绿色,空 = 不显示) */
  stampText: string;
  /** 新动效结论卡上方的小标签(空 = 不显示) */
  stampLabel?: string;
  /** 动法:arc 弧线穿梭(原版) / zip 直线快递带残影 / toss 高抛旋转 / chat 聊天记录(先打字再冒泡);缺省 = arc */
  motion?: "arc" | "zip" | "toss" | "chat";
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** 直线快递用:两头慢中间快,像被弹射出去再刹停 */
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** 聊天记录模式:打字指示「···」先出现这么久,再换成消息 */
const TYPING = 0.5;

const W = 620;
const LANE_Y = 58;
const LX = 56;
const RX = W - 56;
const FLY = 0.85;

function ChatVolley({ params, playToken }: EffectProps<ChatVolleyParams>) {
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params as unknown as { __t?: number; __start?: number }, playToken);
  const { leftLabel, rightLabel, counter, stampText, accent, position } = params;
  const motion = params.motion ?? "arc";

  const msgs = (params.msgs ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [dir = "L", ...rest] = l.split("|");
      return { fromLeft: dir.trim().toUpperCase() !== "R", text: rest.join("|").trim() };
    });
  const ts = (params.times ?? "")
    .split("|")
    .map((s) => parseFloat(s.trim()))
    .filter((v) => Number.isFinite(v));
  const launch = msgs.map((_, i) => ts[i] ?? 0.3 + i * 2);
  const stampAt = ts[msgs.length] ?? (launch.length ? Math.max(...launch) + 1.2 : 1.2);

  const bob = Math.sin(elapsed * 2.1) * 3;
  // 接收端脉冲:任一消息刚落地 0.3s 内
  const pulseL = msgs.some((m, i) => !m.fromLeft && elapsed >= launch[i] + FLY && elapsed < launch[i] + FLY + 0.3);
  const pulseR = msgs.some((m, i) => m.fromLeft && elapsed >= launch[i] + FLY && elapsed < launch[i] + FLY + 0.3);
  const stampOn = elapsed >= stampAt;
  const stampK = easeOutExpo(clamp01((elapsed - stampAt) / 0.45));
  const plate = useEmph() === "plate";

  // 醒目 · 垫底板:整段动法逐条照搬隔离 Opus 的一次性作品(对话往返 board.html 的 renderAt),
  // 画面全是 elapsed 的纯函数,写在下面 ChatVolleyPlate 里。只在开了垫底板时走这里,关着时下面的原版一点不变
  if (plate) {
    const p = params as unknown as { __start?: number; __end?: number };
    const dur = typeof p.__end === "number" ? p.__end - (p.__start ?? 0) : null;
    return (
      <div
        className={`hud cvlx hud-anchor hud-anchor--${position} is-in`}
        // 右锚点从右边缘放大(右缘固定往左长);换卡居中时交给 CSS 的中心缩放
        style={{ ...offsetVars(params), ...(position === "right" && (params as { centerOnStage?: boolean }).centerOnStage !== true ? { transformOrigin: "100% 50%" } : null) }}
      >
        <ChatVolleyPlate
          t={elapsed}
          rightFrame={position === "right" ? { s: Number((params as { scale?: number }).scale) || 1, ox: params.offsetX ?? 0, reflow: !!params.reflowOnDrag } : null}
          dur={dur}
          msgs={msgs}
          launch={launch}
          stampAt={stampAt}
          leftLabel={leftLabel}
          rightLabel={rightLabel}
          leftImg={params.leftImg}
          rightImg={params.rightImg}
          counter={counter}
          stampText={stampText}
          stampLabel={params.stampLabel ?? "结论 · RESULT"}
          stampIcon={params.stampIcon}
          acc={ACCENT_VAR[accent] ?? ACCENT_VAR.orange}
        />
      </div>
    );
  }

  return (
    <div
      className={`hud cvl cvl-m-${motion} hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""}`}
      style={{ ["--hud-acc" as string]: ACCENT_VAR[accent], ...offsetVars(params) }}
    >
      <div className="cvl-box" style={{ width: W }}>
        {counter && <div className="cvl-counter">{counter}</div>}
        <div className="cvl-lane" style={{ top: LANE_Y }} />
        <div
          data-fx-role="item" className={`cvl-chip cvl-chip--l ${pulseL ? "is-pulse" : ""} ${params.leftImg ? "has-img" : ""}`}
          style={{ left: LX, top: LANE_Y + bob }}
        >
          {params.leftImg ? <img className="cvl-face" src={params.leftImg} alt="" /> : leftLabel}
        </div>
        <div
          data-fx-role="item" className={`cvl-chip cvl-chip--r ${pulseR ? "is-pulse" : ""} ${params.rightImg ? "has-img" : ""}`}
          style={{ left: RX, top: LANE_Y - bob }}
        >
          {params.rightImg ? <img className="cvl-face" src={params.rightImg} alt="" /> : rightLabel}
        </div>

        {msgs.map((m, i) => {
          const t = launch[i];
          if (motion === "chat") {
            // 聊天记录:不飞,发送方那侧先冒「···」,再换成消息气泡,按左右对齐排成记录
            if (elapsed < t) return null;
            const side = m.fromLeft ? LX - 31 : RX + 31;
            const align = m.fromLeft ? "0%" : "-100%";
            if (elapsed < t + TYPING) {
              const k = easeOutExpo(clamp01((elapsed - t) / 0.2));
              return (
                <div
                  key={i}
                  data-fx-role="item" className={`cvl-bub is-dock is-typing ${m.fromLeft ? "" : "is-r"}`}
                  style={{ left: side, top: 118 + i * 56, opacity: k, transform: `translate(${align}, -50%) scale(${(0.6 + 0.4 * k).toFixed(3)})`, transformOrigin: m.fromLeft ? "left center" : "right center" }}
                >
                  <i /><i /><i />
                </div>
              );
            }
            const pop = clamp01((elapsed - t - TYPING) / 0.42);
            // 回弹:先冲过一点再回到 1
            const sc = pop < 1 ? 0.7 + 0.3 * easeOutExpo(pop) + Math.sin(pop * Math.PI) * 0.06 : 1;
            const newer = msgs.filter((_, j) => j > i && elapsed >= launch[j] + TYPING).length;
            return (
              <div
                key={i}
                data-fx-role="item" className={`cvl-bub is-dock ${m.fromLeft ? "" : "is-r"}`}
                style={{
                  left: side,
                  top: 118 + i * 56,
                  opacity: (newer > 0 ? 0.45 : 1) * clamp01(pop * 3),
                  transform: `translate(${align}, -50%) scale(${sc.toFixed(3)})`,
                  transformOrigin: m.fromLeft ? "left center" : "right center",
                }}
              >
                {m.text}
              </div>
            );
          }
          const d = clamp01((elapsed - t) / FLY);
          if (d <= 0) return null;
          const e = easeOutExpo(d);
          const x0 = m.fromLeft ? LX : RX;
          const x1 = m.fromLeft ? RX : LX;
          if (d < 1 && motion === "zip") {
            // 直线快递:贴着虚线走,身后拖两道残影
            const at = (dd: number) => x0 + (x1 - x0) * easeInOutCubic(clamp01(dd));
            return [0.16, 0.08, 0].map((lag, g) => (
              <div
                key={`${i}-${g}`}
                data-fx-role="item" className={`cvl-bub is-fly ${lag ? "is-ghost" : ""} ${m.fromLeft ? "" : "is-r"}`}
                style={{ left: at(d - lag), top: LANE_Y, opacity: lag ? (lag > 0.1 ? 0.18 : 0.38) : 1 }}
              >
                {m.text}
              </div>
            ));
          }
          if (d < 1 && motion === "toss") {
            // 高抛:弧线拉高一倍多,气泡在空中转半圈落地摆正
            const x = x0 + (x1 - x0) * e;
            const y = LANE_Y - Math.sin(e * Math.PI) * 96;
            const rot = (1 - e) * (m.fromLeft ? -22 : 22);
            return (
              <div
                key={i}
                data-fx-role="item" className={`cvl-bub is-fly ${m.fromLeft ? "" : "is-r"}`}
                style={{ left: x, top: y, transform: `translate(-50%, -50%) rotate(${rot.toFixed(2)}deg)` }}
              >
                {m.text}
              </div>
            );
          }
          if (d < 1) {
            // 飞行中:弧线穿梭
            const x = x0 + (x1 - x0) * e;
            const y = LANE_Y - Math.sin(e * Math.PI) * 40;
            return (
              <div
                key={i}
                data-fx-role="item" className={`cvl-bub is-fly ${m.fromLeft ? "" : "is-r"}`}
                style={{ left: x, top: y }}
              >
                {m.text}
              </div>
            );
          }
          // 落地:叠进中间的对话记录,新的亮、旧的压暗
          const settle = easeOutExpo(clamp01((elapsed - t - FLY) / 0.35));
          const newerLanded = msgs.filter((_, j) => j > i && elapsed >= launch[j] + FLY).length;
          return (
            <div
              key={i}
              data-fx-role="item" className={`cvl-bub is-dock ${m.fromLeft ? "" : "is-r"}`}
              style={{
                left: W / 2,
                top: 118 + i * 56,
                opacity: (newerLanded > 0 ? 0.45 : 1) * settle,
                transform: `translate(-50%, -50%) scale(${(0.9 + 0.1 * settle).toFixed(3)})`,
              }}
            >
              {m.text}
            </div>
          );
        })}

        {stampOn && stampText && (
          <div
            className="cvl-stamp"
            style={{
              top: 118 + msgs.length * 56,
              opacity: stampK.toFixed(2),
              transform: `translate(-50%, -50%) scale(${(0.7 + 0.3 * stampK).toFixed(3)})`,
            }}
          >
            {params.stampIcon ? <img className="cvl-stamp-ic" src={params.stampIcon} alt="" /> : "✓"} {stampText}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
 * 醒目 · 垫底板版:逐条照搬隔离 Opus 的一次性作品(对话往返 board.html 的 renderAt)
 * 每条消息的几拍:打字三点(发出前 0.45s)→ 带编号气泡弹簧弹出 → 光点沿虚线通道飞到对面头像,
 *   对面头像亮一圈 → 打上 ✓✓ 已收到,计数 +1;发送方头像同时亮一圈
 * 结论:前文退成背景 → 右侧括号自上而下收拢 → 引线落下 → 浅色结论卡弹上来 → 逐字弹起 → 一道薄荷光扫过
 * 停留小生命:标签圆点呼吸、虚线通道一直往右流、接收方头像缓慢呼吸
 * 退场(时间轴上有 __end 时):最后 0.3s 整板左移、微缩、淡出
 * 只用行内样式,不依赖 hud.css;所有数值都是 t 的纯函数
 * ============================================================ */
const MINT = "#7CF0D0";
const MONO = '"SF Mono", Menlo, Consolas, "PingFang SC", monospace';
const SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
const clampN = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const prog = (t: number, a: number, d: number) => clampN((t - a) / d, 0, 1);
const easeOut3 = (p: number) => 1 - Math.pow(1 - p, 3);
/** 阻尼弹簧:x 为秒,0→1 带轻微过冲(和原作同一条公式) */
const spring = (x: number, k = 9, w = 14) => (x <= 0 ? 0 : 1 - Math.exp(-k * x) * Math.cos(w * x));
/** 估字宽:中日韩 1em,其余约 0.62em,再加 1px 字距 */
const textW = (s: string, fs: number) =>
  [...s].reduce((w, c) => w + (c.charCodeAt(0) > 0x2e80 ? fs : fs * 0.62) + 1, 0);

const OUT = 0.3;
const ROW0 = 210;

function ChatVolleyPlate(props: {
  t: number;
  /** 右锚点时的真实大小 / 偏移,用来算「放大后左缘不出画」 */
  rightFrame: { s: number; ox: number; reflow: boolean } | null;
  dur: number | null;
  msgs: { fromLeft: boolean; text: string }[];
  launch: number[];
  stampAt: number;
  leftLabel: string;
  rightLabel: string;
  leftImg?: string;
  rightImg?: string;
  counter: string;
  stampText: string;
  stampLabel: string;
  stampIcon?: string;
  acc: string;
}) {
  const { t, dur, msgs, launch, stampAt, counter, stampText, acc } = props;
  const bare = usePlateBare(); // 新动效·无底板:去掉深色板身和进场扫光;气泡、头像、结论浅色卡都是内容,保留
  const spd = usePlateSpeed(); // 动画速度:卡点(launch / stampAt)秒数不动,卡点之后的动作按它加快
  // 以卡点 a 为起点的动作:o 秒后开始、d 秒做完(按 1 倍速写,自动除以速度)
  const P = (a: number, o: number, d: number) => prog(t, a + o / spd, d / spd);
  const n = msgs.length;
  const hasStamp = !!stampText;
  const hasR = msgs.some((m) => !m.fromLeft);

  // ---- 版式:原作 5 条时行距 88、气泡高 70;条数多了整体等比压,板子总高不超过 900 ----
  const tail = hasStamp ? 38 + 112 + 30 : 30;
  const k = Math.min(1, (900 - ROW0 - tail) / (Math.max(n - 1, 0) * 88 + 70));
  const ROWH = 88 * k;
  const BH = 70 * k;
  let FS = 34 * k;
  const rInset = 32 + (hasStamp ? 30 : 0); // 右发的行给右侧括号让位
  const fixedRow = 20 + 22 + 14 + 26 + 14 + 32; // 气泡内边距 + 编号 + 间距 + ✓✓
  const maxText = Math.max(0, ...msgs.map((m) => textW(m.text, FS)));
  const sideL = 32;
  const sideR = hasStamp ? 62 : 32;
  // 右锚点从右边缘放大:右缘固定在 SW−120+ox,左缘 = 右缘 − W·s 离画面边留 48(默认大小时远大于 620,不影响)
  const vertical = useStageRatio() === "v";
  const rf = props.rightFrame;
  // 锁住版式(默认):字号按没拖动时算,拖到哪样子都不变,拖到边上整体缩;打开 reflowOnDrag 才按拖动后剩多宽重新排
  const capAt = (x: number) => (rf ? Math.min(620, ((vertical ? 1080 : 1920) - 120 + x - 48) / rf.s) : 620);
  const capW = rf && rf.reflow ? capAt(rf.ox) : capAt(0);
  let W = Math.max(540, sideL + fixedRow + maxText + Math.max(sideR, hasR ? rInset : 0));
  if (W > capW) {
    const room = capW - (W - maxText);
    FS *= room / maxText;
    W = capW;
  }
  const fitX = rf ? lockFit(rf.reflow, capAt(rf.ox), capAt(0), W) : 1;
  const rowTop = (i: number) => ROW0 + i * ROWH;
  const rowsBottom = n ? rowTop(n - 1) + BH : ROW0;
  const H = rowsBottom + tail;
  const wireW = W - 224;
  const conclW = W - 64;
  const CF = hasStamp ? Math.min(42, (conclW - 52) / (textW(stampText, 42) / 42)) : 42;

  // ---- 面板进出场 ----
  const pin = spring(t * spd, 10, 9);
  const pout = dur != null ? easeInOutCubic(P(dur, -OUT, OUT)) : 0;
  const tg = spring(t * spd - 0.15, 9, 13);
  const ab = spring(t * spd - 0.3, 9, 15);
  const aa = spring(t * spd - 0.45, 9, 15);
  const wl = easeOut3(P(0.55, 0, 0.5));

  // ---- 消息 ----
  let received = 0;
  let packetX = -1;
  let packetA = 0;
  let packetL = true;
  let sendL = 0;
  let sendR = 0;
  let arriveL = 0;
  let arriveR = 0;
  let typingOn = 0;
  let typingI = 0;
  const dim = hasStamp ? easeOut3(P(stampAt, 0, 0.4)) : 0;
  const rows = msgs.map((m, i) => {
    const dt = (t - launch[i]) * spd; // 发送后经过的秒数(按 1 倍速计)
    if (dt > -0.45 && dt < 0.02) {
      typingOn = Math.min(prog(dt, -0.45, 0.12), 1 - prog(dt, -0.04, 0.06));
      typingI = i;
    }
    const s = spring(dt, 8, 13);
    const pp = prog(dt, 0.05, 0.42);
    if (pp > 0 && pp < 1) {
      packetX = easeInOutCubic(pp);
      packetA = Math.min(pp * 6, 1, (1 - pp) * 8);
      packetL = m.fromLeft;
    }
    if (dt > 0) {
      const sp = 1 - prog(dt, 0, 0.5);
      if (m.fromLeft) sendL = Math.max(sendL, sp);
      else sendR = Math.max(sendR, sp);
    }
    const arr = dt - 0.47;
    if (arr > 0) {
      received++;
      const ap = 1 - prog(arr, 0, 0.6);
      if (m.fromLeft) arriveR = Math.max(arriveR, ap);
      else arriveL = Math.max(arriveL, ap);
    }
    const rc = spring(arr, 10, 16);
    const col = m.fromLeft ? acc : MINT;
    const L = m.fromLeft;
    return (
      <div
        key={i}
        style={{
          position: "absolute",
          top: rowTop(i),
          ...(L ? { left: sideL } : { right: rInset }),
          height: BH,
          display: "flex",
          flexDirection: L ? "row" : "row-reverse",
          alignItems: "center",
          gap: 14,
          transformOrigin: L ? "0 50%" : "100% 50%",
          opacity: clampN(dt / 0.12, 0, 1),
          transform: `translateX(${(1 - s) * (L ? -36 : 36)}px) scale(${0.88 + 0.12 * s})`,
        }}
      >
        <div
          style={{
            height: BH,
            display: "flex",
            alignItems: "center",
            gap: 14,
            padding: L ? "0 26px 0 20px" : "0 20px 0 26px",
            borderRadius: L ? "6px 22px 22px 22px" : "22px 6px 22px 22px",
            background: `rgba(255,255,255,${0.08 - 0.03 * dim})`,
            boxShadow: `inset ${L ? 3 : -3}px 0 0 ${col}`,
            color: `rgba(255,255,255,${1 - (bare ? 0.12 : 0.35) * dim})`, // 无底板时前文只退到 0.88,压亮画面也看得清
            fontSize: FS,
            fontWeight: 600,
            letterSpacing: 1,
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ fontFamily: MONO, fontSize: 16, color: col, letterSpacing: 1, fontWeight: 500 }}>
            {String(i + 1).padStart(2, "0")}
          </span>
          <span>{m.text}</span>
        </div>
        <span
          style={{
            fontSize: 18,
            color: MINT,
            letterSpacing: -3,
            fontWeight: 700,
            whiteSpace: "nowrap",
            opacity: clampN(arr / 0.1, 0, 1),
            transform: `scale(${0.4 + 0.6 * rc})`,
          }}
        >
          ✓✓
        </span>
      </div>
    );
  });
  const ringL = Math.max(sendL, arriveL);
  const ringR = Math.max(sendR, arriveR);
  const breathe = 1 + 0.025 * Math.sin((t * spd * Math.PI * 2) / 2.2);
  const typingFromL = n ? msgs[typingI].fromLeft : true;
  const TH = 52 * k;

  const who = (side: "l" | "r") => {
    const L = side === "l";
    const label = L ? props.leftLabel : props.rightLabel;
    const img = L ? props.leftImg : props.rightImg;
    const sc = L ? ab : aa;
    const ring = L ? ringL : ringR;
    const avScale = L ? 1 + 0.08 * arriveL : breathe + 0.08 * arriveR;
    return (
      <div
        style={{
          position: "absolute",
          top: 88,
          width: 120,
          textAlign: "center",
          ...(L ? { left: 12 } : { right: 12 }),
          opacity: P(L ? 0.3 : 0.45, 0, 0.15),
          transform: `scale(${0.6 + 0.4 * sc})`,
        }}
      >
        <div
          style={{
            position: "relative",
            width: 64,
            height: 64,
            margin: "0 auto",
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 800,
            fontSize: 26,
            background: L ? acc : MINT,
            color: L ? "rgba(0,0,0,0.8)" : "#062A22",
            transform: `scale(${avScale})`,
          }}
        >
          {img ? (
            <img src={img} alt="" style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover" }} />
          ) : (
            // 头徽取头一个字;开头是英文/数字就取前两个(如 AI)
            (/^[A-Za-z0-9]{2}/.test(label) ? label.slice(0, 2) : Array.from(label).slice(0, 1).join(""))
          )}
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: 64,
              height: 64,
              margin: "-32px 0 0 -32px",
              borderRadius: "50%",
              border: `3px solid ${L ? acc : MINT}`,
              boxSizing: "border-box",
              opacity: ring * 0.9,
              transform: `scale(${1 + (1 - ring) * 0.7})`,
            }}
          />
        </div>
        <div
          style={{
            marginTop: 10,
            color: "rgba(255,255,255,0.88)",
            fontSize: 20,
            fontWeight: 600,
            letterSpacing: 1,
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </div>
      </div>
    );
  };

  const [tagHead, ...tagRest] = counter.split("·");
  const c0 = stampAt;
  const cs = spring((t - c0) * spd - 0.5, 8, 12);

  return (
    <div
      style={{
        position: "relative",
        width: W,
        height: H,
        zoom: fitX < 1 ? fitX : undefined,
        borderRadius: 28,
        background: bare ? undefined : "linear-gradient(160deg, rgba(24,26,31,.90), rgba(14,15,19,.86))",
        boxShadow: bare ? undefined : "0 30px 80px rgba(0,0,0,.35), inset 0 0 0 1px rgba(255,255,255,.08)",
        filter: bare ? BARE_SHADOW : undefined,
        transformOrigin: "0 50%",
        overflow: "hidden",
        boxSizing: "border-box",
        fontFamily: SANS,
        WebkitFontSmoothing: "antialiased",
        color: "#fff",
        opacity: P(0, 0, 0.25) * (1 - pout),
        transform: `translateX(${(1 - pin) * -60 - pout * 40}px) scale(${0.94 + 0.06 * pin - 0.04 * pout})`,
      }}
    >
      {/* 进场时一道高光扫过板面 */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 28,
          pointerEvents: "none",
          display: bare ? "none" : undefined,
          background: "linear-gradient(115deg, transparent 40%, rgba(255,255,255,.07) 50%, transparent 60%)",
          transform: `translateX(${(-700 + 1400 * easeOut3(P(0.15, 0, 0.9))) * (W / 620)}px)`,
        }}
      />
      {counter && (
        <div
          style={{
            position: "absolute",
            left: 32,
            top: 28,
            height: 36,
            padding: "0 16px 0 14px",
            borderRadius: 18,
            display: "flex",
            alignItems: "center",
            gap: 10,
            background: `color-mix(in srgb, ${acc} 12%, transparent)`,
            boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${acc} 35%, transparent)`,
            color: `color-mix(in srgb, ${acc} 65%, white)`,
            fontSize: 17,
            letterSpacing: 2,
            fontWeight: 600,
            whiteSpace: "nowrap",
            boxSizing: "border-box",
            opacity: P(0.15, 0, 0.2),
            transform: `translateY(${(1 - tg) * -14}px)`,
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: "50%",
              background: acc,
              opacity: 0.45 + 0.55 * (0.5 + 0.5 * Math.cos((t * spd * Math.PI * 2) / 1.4)),
            }}
          />
          <span style={{ fontFamily: MONO }}>{tagHead.trim()}</span>
          {tagRest.length > 0 && <span>· {tagRest.join("·").trim()}</span>}
        </div>
      )}
      <div
        style={{
          position: "absolute",
          right: 32,
          top: 34,
          fontFamily: MONO,
          fontSize: 16,
          color: "rgba(124,240,208,.85)",
          letterSpacing: 2,
          opacity: P(0.6, 0, 0.3) * (0.7 + 0.3 * Math.max(arriveL, arriveR)),
        }}
      >
        {received}/{n}
      </div>
      {who("l")}
      {who("r")}
      {/* 通道:虚线一直往右流,光点沿它飞到对面 */}
      <div style={{ position: "absolute", left: 112, top: 118, width: wireW, height: 4 }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 2,
            transformOrigin: "0 50%",
            backgroundImage: "repeating-linear-gradient(90deg, rgba(255,255,255,.28) 0 10px, transparent 10px 20px)",
            backgroundPosition: `${t * spd * 36}px 0`,
            transform: `scaleX(${wl})`,
          }}
        />
        <div
          style={{
            position: "absolute",
            top: -7,
            width: 18,
            height: 18,
            marginLeft: -9,
            borderRadius: "50%",
            background: packetL ? `color-mix(in srgb, ${acc} 35%, white)` : "#D6FFF2",
            boxShadow: `0 0 16px 6px ${packetL ? `color-mix(in srgb, ${acc} 65%, transparent)` : "rgba(124,240,208,.65)"}`,
            opacity: packetX >= 0 ? packetA : 0,
            left: (packetL ? Math.max(packetX, 0) : 1 - Math.max(packetX, 0)) * wireW,
          }}
        />
      </div>
      {/* 打字中三点 */}
      <div
        style={{
          position: "absolute",
          ...(typingFromL ? { left: sideL } : { right: rInset }),
          top: (n ? rowTop(typingI) : ROW0) + (BH - TH) / 2,
          height: TH,
          padding: "0 20px",
          borderRadius: typingFromL ? "6px 20px 20px 20px" : "20px 6px 20px 20px",
          display: "flex",
          alignItems: "center",
          gap: 8,
          background: "rgba(255,255,255,.08)",
          transformOrigin: typingFromL ? "0 50%" : "100% 50%",
          opacity: typingOn,
          transform: `scale(${0.8 + 0.2 * typingOn})`,
        }}
      >
        {[0, 1, 2].map((j) => {
          const ph = (t * spd * 2.6 - j * 0.18) * Math.PI * 2;
          const up = Math.max(0, Math.sin(ph));
          return (
            <i
              key={j}
              style={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                display: "block",
                background: typingFromL ? acc : MINT,
                transform: `translateY(${-5 * up}px)`,
                opacity: 0.5 + 0.5 * up,
              }}
            />
          );
        })}
      </div>
      {rows}
      {hasStamp && (
        <>
          <div
            style={{
              position: "absolute",
              left: W - 44,
              top: ROW0,
              width: 14,
              height: rowsBottom - ROW0,
              border: "2px solid rgba(124,240,208,.8)",
              borderLeft: "none",
              borderRadius: "0 10px 10px 0",
              boxSizing: "border-box",
              transformOrigin: "50% 0",
              opacity: P(c0, 0, 0.1),
              transform: `scaleY(${easeOut3(P(c0, 0, 0.45))})`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: W - 31,
              top: rowsBottom,
              width: 2,
              height: 38,
              background: "rgba(124,240,208,.8)",
              transformOrigin: "50% 0",
              opacity: P(c0, 0.35, 0.05),
              transform: `scaleY(${easeOut3(P(c0, 0.35, 0.2))})`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 32,
              top: rowsBottom + 38,
              width: conclW,
              height: 112,
              borderRadius: 20,
              background: "#F4EFE6",
              color: "#15161A",
              padding: "16px 26px",
              boxSizing: "border-box",
              transformOrigin: "50% 0",
              overflow: "hidden",
              opacity: P(c0, 0.5, 0.12),
              transform: `translateY(${(1 - cs) * 24}px) scale(${0.92 + 0.08 * cs})`,
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "linear-gradient(100deg, transparent 30%, rgba(124,240,208,.45) 50%, transparent 70%)",
                transform: `translateX(${(-600 + 1200 * easeInOutCubic(P(c0, 1.1, 0.8))) * (conclW / 556)}px)`,
              }}
            />
            {(props.stampLabel || props.stampIcon) && (
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  height: 18,
                  fontFamily: MONO,
                  fontSize: 15,
                  letterSpacing: 3,
                  color: "#0E8A6C",
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                }}
              >
                {props.stampIcon && <img src={props.stampIcon} alt="" style={{ width: 18, height: 18, borderRadius: 4, objectFit: "cover" }} />}
                {props.stampLabel}
              </div>
            )}
            <div
              style={{
                position: "relative",
                marginTop: props.stampLabel || props.stampIcon ? 6 : 10, // 没小标签时大字往中间挪一点
                fontSize: CF,
                fontWeight: 800,
                letterSpacing: 1,
                whiteSpace: "pre",
              }}
            >
              {[...stampText].map((ch, j) => {
                const at = c0 + (0.62 + j * 0.045) / spd;
                return (
                  <span
                    key={j}
                    style={{
                      display: "inline-block",
                      opacity: clampN(((t - at) * spd) / 0.08, 0, 1),
                      transform: `translateY(${(1 - spring((t - at) * spd, 10, 15)) * 18}px)`,
                    }}
                  >
                    {ch}
                  </span>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export const chatVolleyDef: EffectDef<ChatVolleyParams> = {
  id: "chat-volley",
  vTier: "half",
  name: "ChatVolley",
  description: "对话往返 · 气泡在两端头徽间穿梭,落成记录,绿戳收尾(卡点)",
  tags: ["聚散飞行", "堆叠累积"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    leftLabel: "我",
    rightLabel: "AI",
    leftImg: "",
    rightImg: "",
    stampIcon: "",
    msgs: "L|左边说的话写这行\nR|右边回的话写这行",
    times: "0.3|2",
    counter: "来回 2 轮",
    stampText: "达成",
    stampLabel: "结论 · RESULT",
    motion: "arc",
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "leftLabel", label: "左端头徽(文字)", type: "text" },
    { key: "leftImg", label: "左端头像图(填了就用图)", type: "text", accept: "image/*" },
    { key: "rightLabel", label: "右端头徽(文字)", type: "text" },
    { key: "rightImg", label: "右端图标(填了就用图)", type: "text", accept: "image/*" },
    { key: "stampIcon", label: "收尾戳小图标(空=用✓)", type: "text" },
    {
      key: "msgs",
      label: "消息(一行一条:L|文字 左发出,R|文字 右发回)",
      type: "textarea",
      rows: 3,
    },
    { key: "times", label: "卡点秒:每条发出时刻,末尾可多给一位=收尾戳", type: "text" },
    { key: "counter", label: "顶部计数标签(空=不显示)", type: "text" },
    { key: "stampText", label: "收尾戳文字(绿,空=不显示)", type: "text" },
    { key: "stampLabel", label: "结论卡小标签(精修版用,空=不显示)", type: "text" },
    { key: "theme", label: "底色", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "左侧", value: "left" },
        { label: "右侧", value: "right" },
        { label: "居中", value: "center" },
      ],
    },
    { key: "accent", label: "强调色", type: "select", options: ACCENT_OPTIONS },
    EMPH_CONTROL,
    motionControl([
      { label: "弧线穿梭(原版)", value: "arc" },
      { label: "直线快递 · 贴着虚线弹射过去,拖两道残影", value: "zip" },
      { label: "高抛 · 抛得更高,空中转半圈落地", value: "toss" },
      { label: "聊天记录 · 不飞,先打字「···」再冒泡,左右对齐", value: "chat" },
    ]),
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: withMotion(ChatVolley, "arc"),
};
