import { useLayoutEffect, useRef } from "react";
import type { EffectDef, EffectProps } from "../types";
import { useCountUp, useEnter } from "../useAnimation";
import { useBreathOn } from "../styles/breath";
import { useEmph } from "../styles/emph";
import { useCardElapsed } from "./useTimelineTime";
import { CardElapsedMsContext } from "../previewClock";
import { MediaImg } from "./MediaImg";
import { hasVecIcon, VecIcon } from "./vecIcons";
import {
  ACCENT_OPTIONS,
  ACCENT_VAR,
  OFFSET_CONTROLS,
  OFFSET_DEFAULTS,
  offsetVars,
  THEME_OPTIONS,
  REFLOW_CONTROL,
} from "./accent";
import { motionControl, withMotion } from "./motion";
import { InfoBoardPlate } from "./InfoBoardPlate";

export interface InfoBoardParams {
  theme: "dark" | "light";
  position: "center" | "left" | "right";
  /** 一行一条,格式「类型|字段…」,支持 10 种类型(见 controls 说明) */
  rows: string;
  /** 每行点亮时刻(距卡片开始的秒数,| 分隔,按 SRT 卡点填) */
  times: string;
  /** 玻璃底板:dark 黑玻璃 / light 白玻璃 / none 无(画面本身够暗时) */
  bg: "dark" | "light" | "none";
  /** 行强调方式:讲到某行时 lit 点亮(默认) / zoom 稍微放大 / both 点亮+放大 */
  rowFx?: "lit" | "zoom" | "both";
  /** 底板透明度(0.2-1,越小越透);预览与导出一致 */
  bgAlpha?: number;
  /** 随讲述长高:还没点亮的行不占位,板跟着内容一行行"长"出来(默认关 = 预留全高) */
  grow?: boolean;
  /** 气质:loose 少行大字(金句/结论) / normal / dense 一板多行(数据组) */
  density?: "loose" | "normal" | "dense";
  /** 行进场动法:rise 上浮(原版) / focus 虚焦浮现 / wipe 刷出 / flip 翻牌;缺省 = rise */
  motion?: "rise" | "focus" | "wipe" | "flip";
  /**
   * 活力(试用):落定后呼吸 + 每行落地余震 + 指示条在行间接力 + 镜头跟着当前行 + 进场过冲
   * + 讲完清场(各行收进标题、标题缩到左上角)+ 导出时每行点亮配一声。默认关,老编排不变
   */
  live?: boolean;
  /** 醒目版面:实心深底、字放大一档、讲过的行只轻微压暗(压在花画面上也读得清)。默认关 = 原版玻璃 */
  bold?: boolean;
  /** 数字配图:大数字从 0 数上去,60 以内的整数旁边配同样多的小格逐个填满;前后对比先划掉旧值、画箭头、再弹出新值 */
  viz?: boolean;
  /** 转折行(第几行,从 1 数;0 = 不用):从这一行起换成转折色,颜色本身讲「从贵变省」这类反转 */
  turnAt?: number;
  /** 转折色 */
  turnAccent?: string;
  __t?: number;
  __start?: number;
  __end?: number;
  accent: string;
  offsetX?: number;
  offsetY?: number;
  /** 拖动时跟着位置重新排版;默认关 = 锁住版式 */
  reflowOnDrag?: boolean;
}

interface Row {
  type: string;
  a: string;
  b: string;
  c: string;
  /** 行级缩放(类型后加 @倍数,如 kv@1.4):只放大/缩小这一行,不影响别的行 */
  size?: number;
}

function parseRows(raw: string): Row[] {
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [typeRaw = "", a = "", b = "", c = ""] = l.split("|").map((s) => s.trim());
      // 类型段支持 @倍数 后缀:kv@1.4 = 这行放大到 1.4 倍(0.5~2.5 之外视为笔误忽略)
      const [type, sizeRaw] = typeRaw.split("@");
      const parsed = parseFloat(sizeRaw);
      const size = Number.isFinite(parsed) && parsed >= 0.5 && parsed <= 2.5 ? parsed : undefined;
      return { type: type.trim(), a, b, c, size };
    });
}

/** 与章节标题相同，用 *重点词* 明确指定行内强调，避免自动猜测关键词。 */
function renderMark(text: string) {
  return text.split(/(\*[^*]+\*)/).filter(Boolean).map((part, i) =>
    part.startsWith("*") && part.endsWith("*")
      ? <strong className="ibd-keyword" key={i}>{part.slice(1, -1)}</strong>
      : part,
  );
}

/** 滚动计数行的数字部分:行点亮时开始滚(吃倍速,导出虚拟时间安全) */
function CountRow({ r, on }: { r: Row; on: boolean }) {
  // a=前缀(可空) b=目标数字(可带千分位) c=后缀/单位
  const target = parseFloat(r.b.replace(/[,\s]/g, "")) || 0;
  const shown = useCountUp(on ? target : 0, 1400, on ? 1 : 0);
  return (
    <div data-fx-role="reading" className="ibd-count">
      {r.a && <em>{r.a}</em>}
      <b>{Math.round(shown).toLocaleString()}</b>
      {r.c && <i>{r.c}</i>}
    </div>
  );
}

/** 数字配图版大数字行:数字从 0 数上去,60 以内的整数配同样多的小格 */
function KvViz({ r, on }: { r: Row; on: boolean }) {
  const m = r.b.match(/^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/);
  const target = m ? parseFloat(m[2].replace(/,/g, "")) : 0;
  const shown = useCountUp(on ? target : 0, 900, on ? 1 : 0);
  const decimals = m && m[2].includes(".") ? m[2].split(".")[1].length : 0;
  const cells = m && Number.isInteger(target) && target > 0 && target <= 60 ? target : 0;
  return (
    <div data-fx-role="item" className="ibd-kv ibd-kv--viz">
      <span className="ibd-kv-label">{r.a}</span>
      <span data-fx-role="reading" className="ibd-kv-num">
        {m ? `${m[1]}${shown.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${m[3]}` : r.b}
      </span>
      {cells > 0 && (
        <span className="ibd-kv-grid" style={{ ["--cols" as string]: Math.ceil(Math.sqrt(cells)) }}>
          {Array.from({ length: cells }, (_, i) => (
            <i key={i} style={{ ["--c" as string]: i }} />
          ))}
        </span>
      )}
      {r.c && <span className="ibd-kv-note">{r.c}</span>}
    </div>
  );
}

function RowView({ r, on, viz }: { r: Row; on: boolean; viz?: boolean }) {
  if (viz && r.type === "kv") return <KvViz r={r} on={on} />;
  switch (r.type) {
    case "count":
      return <CountRow r={r} on={on} />;
    case "chip":
      // 中性胶囊行:a=文字 b=矢量图标名(可空)——产品名/版本号("DeepSeek V4 PRO · API"式)
      return (
        <div data-fx-role="label" className="ibd-chip">
          {r.b && hasVecIcon(r.b) && <VecIcon name={r.b} size={18} />}
          <span>{r.a}</span>
        </div>
      );
    case "note":
      // mono 小注行:来源/口径("NEWS · 7/14 · 一个人手搓"式)
      return <div data-fx-role="label" className="ibd-note">{r.a}</div>;
    case "mult":
      // 倍数徽章行:a=名目 b=主值 c=×N 徽章("≈333万 · 差 ×34"式量级差)
      return (
        <div data-fx-role="item" className="ibd-mult">
          <span className="ibd-mult-label">{r.a}</span>
          <b>{r.b}</b>
          {r.c && <i>{r.c}</i>}
        </div>
      );
    case "icons": {
      // 横排图标行:a=逗号分隔,每个是矢量图标名或图片路径("Codex+OpenAI logo 一排"式)
      // 每一项可以再跟一个空格 + 标注("target 位置"),标注就落在这枚图标正下方,
      // 比把一串词堆在行尾更好读;不写标注就还是老样子,b 当行尾小注
      const items = r.a.split(",").map((s) => s.trim()).filter(Boolean).map((entry) => {
        const sp = entry.indexOf(" ");
        return sp > 0
          ? { src: entry.slice(0, sp), label: entry.slice(sp + 1).trim() }
          : { src: entry, label: "" };
      });
      const labeled = items.some((it) => it.label);
      return (
        <div className={`ibd-icons${labeled ? " is-labeled" : ""}`}>
          {items.map((it, i) => (
            <span data-fx-role="frame" className="ibd-icons-slot" key={i}>
              <span data-fx-role="icon" className={`ibd-icons-cell${hasVecIcon(it.src) ? " is-vec" : ""}`}>
                {hasVecIcon(it.src) ? (
                  <VecIcon name={it.src} size={labeled ? 32 : 30} />
                ) : (
                  <MediaImg src={it.src} className="ibd-icons-img" />
                )}
              </span>
              {it.label && <span data-fx-role="label" className="ibd-icons-lab">{it.label}</span>}
            </span>
          ))}
          {r.b && <span data-fx-role="label" className="ibd-icons-note">{r.b}</span>}
        </div>
      );
    }
    case "spark": {
      // 迷你趋势行:a=名目 b=up/down c=幅度注
      // 基线 + 渐隐面积 + 画出的曲线 + 末端光点,比一根斜杠像个图表
      const up = r.b !== "down";
      const line = up
        ? "M3 30 C 26 27, 46 20, 72 13 S 104 6, 121 4"
        : "M3 4 C 26 7, 46 14, 72 21 S 104 28, 121 30";
      const area = `${line} L121 34 L3 34 Z`;
      const endY = up ? 4 : 30;
      return (
        <div className="ibd-spark">
          <span className="ibd-spark-label">{r.a}</span>
          <svg className="ibd-spark-svg" width="126" height="38" viewBox="0 0 126 38" style={{ overflow: "visible" }}>
            <line data-fx-role="trace" className="ibd-spark-base" x1="3" y1="34" x2="121" y2="34" />
            <path data-fx-role="pigment" className={`ibd-spark-area ${up ? "is-up" : "is-down"}`} d={area} />
            <path data-fx-role="trace" className={`ibd-spark-path ${up ? "is-up" : "is-down"}`} d={line} pathLength={1} />
            <circle data-fx-role="decoration" className={`ibd-spark-halo ${up ? "is-up" : "is-down"}`} cx={121} cy={endY} r={7.5} />
            <circle data-fx-role="pigment" className={`ibd-spark-dot ${up ? "is-up" : "is-down"}`} cx={121} cy={endY} r={3.4} />
          </svg>
          {r.c && <b data-fx-role="reading" className={`ibd-spark-val ${up ? "is-up" : "is-down"}`}>{r.c}</b>}
        </div>
      );
    }
    case "ring": {
      // 迷你圆环占比行:a=名目 b=百分比(0-100) c=数值文字(空=显示 b%)
      const pct = Math.max(0, Math.min(100, parseFloat(r.b) || 0));
      return (
        <div className="ibd-ringrow">
          <svg width="46" height="46" viewBox="0 0 46 46">
            <circle className="ibd-ringrow-bg" cx="23" cy="23" r="18" />
            <circle
              data-fx-role="trace" className="ibd-ringrow-fg"
              cx="23"
              cy="23"
              r="18"
              pathLength={100}
              style={{ ["--ring-off" as string]: 100 - pct }}
            />
          </svg>
          <div data-fx-role="reading" className="ibd-ringrow-txt">
            <b>{r.c || `${pct}%`}</b>
            <span>{r.a}</span>
          </div>
        </div>
      );
    }
    case "dots": {
      // 点阵比例行:a=名目 b=总点数 c=点亮数——"10 个里 8 个"具象化,点逐个亮
      const total = Math.max(1, Math.min(30, parseInt(r.b) || 10));
      const hot = Math.max(0, Math.min(total, parseInt(r.c) || 0));
      return (
        <div className="ibd-dotsrow">
          <span className="ibd-dotsrow-label">{r.a}</span>
          <span className="ibd-dotsrow-grid">
            {Array.from({ length: total }, (_, i) => (
              <i
                key={i}
                className={i < hot ? "is-hot" : ""}
                style={{ transitionDelay: `${i * 55}ms` }}
              />
            ))}
          </span>
          <b data-fx-role="reading" className="ibd-dotsrow-val">
            {hot}/{total}
          </b>
        </div>
      );
    }
    case "head":
      return (
        <div className="ibd-head">
          <div data-fx-role="label" className="ibd-head-a">{renderMark(r.a)}</div>
          <div data-fx-role="label" className="ibd-head-b">
            <span className="ibd-head-focus">{renderMark(r.b)}</span>
            {r.c && <span className="ibd-head-en">{r.c}</span>}
          </div>
        </div>
      );
    case "tag":
      return (
        <div data-fx-role="label" className="ibd-tag">
          <i />
          <span>{r.a}</span>
        </div>
      );
    case "bar": {
      const pct = Math.max(0, Math.min(100, parseFloat(r.b) || 0));
      return (
        <div className="ibd-bar">
          <span className="ibd-bar-label">{r.a}</span>
          <span data-fx-role="bar" className="ibd-bar-track" style={{ ["--bar-pct" as string]: `${pct}%` }}>
            <i />
          </span>
          <span data-fx-role="reading" className="ibd-bar-val">{r.c}</span>
        </div>
      );
    }
    case "kv":
      return (
        <div data-fx-role="item" className="ibd-kv">
          <span className="ibd-kv-label">{r.a}</span>
          <span data-fx-role="reading" className="ibd-kv-num">{r.b}</span>
          {r.c && <span className="ibd-kv-note">{r.c}</span>}
        </div>
      );
    case "quote":
      return (
        <div className="ibd-quote">
          <div data-fx-role="excerpt" className="ibd-quote-text">
            <em>“</em>
            {renderMark(r.a)}
          </div>
          {r.b && <div data-fx-role="excerpt" className="ibd-quote-tag">{r.b}</div>}
        </div>
      );
    case "shift":
      return (
        <div data-fx-role="item" className="ibd-shift">
          <span className="ibd-shift-label">{r.a}</span>
          <span className="ibd-shift-from">{r.b}</span>
          <span data-fx-role="connector" className="ibd-shift-arrow">→</span>
          <span className="ibd-shift-to">{r.c}</span>
        </div>
      );
    case "line": {
      // 时间线行:a = 「标签 ✗/✓ 说明 ; 标签 ✗/✓ 说明 ; …」(✗ 红 ✓ 绿,其余中性)
      const nodes = r.a.split(";").map((seg) => {
        const parts = seg.trim().split(/\s+/);
        const si = parts.findIndex((w) => w === "✗" || w === "✓");
        return {
          label: si >= 0 ? parts.slice(0, si).join(" ") : parts[0] ?? "",
          mark: si >= 0 ? parts[si] : "",
          note: si >= 0 ? parts.slice(si + 1).join(" ") : parts.slice(1).join(" "),
        };
      });
      return (
        <div className="ibd-line">
          <i data-fx-role="bar" className="ibd-line-track" />
          {nodes.map((n, i) => (
            <div data-fx-role="connector" className="ibd-line-node" key={i}>
              <span data-fx-role="label" className="ibd-line-label">{n.label}</span>
              <i className={`ibd-line-dot ${n.mark === "✗" ? "is-no" : n.mark === "✓" ? "is-yes" : ""}`} />
              {n.note && (
                <span data-fx-role="label" className={`ibd-line-note ${n.mark === "✗" ? "is-no" : n.mark === "✓" ? "is-yes" : ""}`}>
                  {n.note}
                </span>
              )}
            </div>
          ))}
        </div>
      );
    }
    case "vs": {
      // 比分行:a=左值 b=右值 c=名目;大的绿、小的红、平局金
      const l = parseFloat(r.a);
      const rr = parseFloat(r.b);
      const cls = (v: number, o: number) => (v > o ? "is-win" : v < o ? "is-lose" : "is-tie");
      return (
        <div data-fx-role="item" className="ibd-vs">
          {r.c && <span className="ibd-vs-label">{r.c}</span>}
          <b className={cls(l, rr)}>{r.a}</b>
          <i>:</i>
          <b className={cls(rr, l)}>{r.b}</b>
        </div>
      );
    }
    case "ent":
      return (
        <div className="ibd-ent">
          {r.a ? (
            <MediaImg src={r.a} className="ibd-ent-img" />
          ) : (
            <span data-fx-role="icon" className="ibd-ent-ph">{(r.b || "?").slice(0, 1)}</span>
          )}
          <div>
            <div data-fx-role="label" className="ibd-ent-name">{r.b}</div>
            {r.c && <div data-fx-role="label" className="ibd-ent-sub">{r.c}</div>}
          </div>
        </div>
      );
    case "formula": {
      // 公式行:a=矢量图标名(可空) b=公式文本(= 和 → 分节自动配色:首白/中间点缀色/→后绿)
      const segs: { op: string | null; text: string }[] = [];
      let buf = "";
      let op: string | null = null;
      for (const ch of r.b) {
        if (ch === "=" || ch === "→") {
          segs.push({ op, text: buf.trim() });
          buf = "";
          op = ch;
        } else buf += ch;
      }
      segs.push({ op, text: buf.trim() });
      const shown = segs.filter((s) => s.text || s.op);
      const lastArrow = shown.map((s) => s.op).lastIndexOf("→");
      return (
        <div className="ibd-formula">
          {r.a && hasVecIcon(r.a) && (
            <span data-fx-role="icon" className="ibd-formula-ic">
              <VecIcon name={r.a} size={20} />
            </span>
          )}
          {shown.map((s, i) => (
            <span key={i} data-fx-role="item" className="ibd-formula-seg">
              {s.op && <em>{s.op}</em>}
              <b className={i === 0 ? "is-a" : lastArrow >= 0 && i >= lastArrow ? "is-c" : "is-b"}>
                {s.text}
              </b>
            </span>
          ))}
        </div>
      );
    }
    case "img":
      // 证据图行:a=图/视频路径(空=虚线占位) b=标注小字
      return (
        <div className="ibd-img">
          {r.a ? (
            <MediaImg src={r.a} className="ibd-img-media" />
          ) : (
            <div className="ibd-img-ph">证据图/视频(右栏上传)</div>
          )}
          {r.b && <div className="ibd-img-cap">{r.b}</div>}
        </div>
      );
    case "strike": {
      // 反转行(strike-flip 板内版):a=被划掉的旧认知 b=砸出的真相
      return (
        <div data-fx-role="item" className="ibd-strike">
          <span className="ibd-strike-old">{r.a}</span>
          <b className="ibd-strike-new">{r.b}</b>
        </div>
      );
    }
    case "check": {
      // 打勾行(checklist 板内版):a=文字 b=x 则为红叉(默认绿勾),一项一行按卡点亮
      const bad = r.b === "x" || r.b === "✗";
      return (
        <div data-fx-role="item" className="ibd-checkrow">
          <span data-fx-role="icon" className={`ibd-checkrow-ic ${bad ? "is-bad" : ""}`}>
            <VecIcon name={bad ? "x" : "check"} size={17} />
          </span>
          <span className="ibd-checkrow-txt">{r.a}</span>
        </div>
      );
    }
    case "compare": {
      // 双条对比行(compare-split 板内版):a="强调项 数值" b="对照项 数值" c=名目(可空)
      const pa = r.a.match(/^(.*?)\s+([\d.]+)$/);
      const pb = r.b.match(/^(.*?)\s+([\d.]+)$/);
      const la = pa ? pa[1] : r.a;
      const va = pa ? parseFloat(pa[2]) : 0;
      const lb = pb ? pb[1] : r.b;
      const vb = pb ? parseFloat(pb[2]) : 0;
      const max = Math.max(va, vb, 1);
      return (
        <div className="ibd-cmp">
          {r.c && <div className="ibd-cmp-title">{r.c}</div>}
          <div className="ibd-cmp-line">
            <span className="ibd-cmp-label">{la}</span>
            <span data-fx-role="bar" className="ibd-cmp-track">
              <i className="ibd-cmp-a" style={{ width: `${(va / max) * 100}%` }} />
            </span>
            <b data-fx-role="reading" className="ibd-cmp-va">{va}</b>
          </div>
          <div className="ibd-cmp-line">
            <span className="ibd-cmp-label">{lb}</span>
            <span data-fx-role="bar" className="ibd-cmp-track">
              <i className="ibd-cmp-b" style={{ width: `${(vb / max) * 100}%` }} />
            </span>
            <b data-fx-role="reading" className="ibd-cmp-vb">{vb}</b>
          </div>
        </div>
      );
    }
    case "term": {
      // 术语行(term-card 板内版):a=EN b=术语 c=一句话定义
      return (
        <div data-fx-role="label" className="ibd-term">
          <em>{r.a}</em>
          <b>{renderMark(r.b)}</b>
          {r.c && <span>{renderMark(r.c)}</span>}
        </div>
      );
    }
    case "pill": {
      // 胶囊标签行(Levi 黑卡顶部的 COST 式小标签):a/b/c 各一枚,强调色底黑字
      return (
        <div data-fx-role="label" className="ibd-pill">
          {[r.a, r.b, r.c].filter(Boolean).map((t, i) => (
            <b key={i}>{t}</b>
          ))}
        </div>
      );
    }
    case "stat":
      return (
        <div data-fx-role="warning" className="ibd-stat">
          {r.c && hasVecIcon(r.c) && (
            <span data-fx-role="icon" className="ibd-stat-ic">
              <VecIcon name={r.c} size={24} />
            </span>
          )}
          <span className="ibd-stat-txt">
            {r.a && <em>{r.a}</em>}
            <b>{r.b}</b>
          </span>
          <span className="ibd-stat-warn">
            <VecIcon name="warn" size={22} />
          </span>
        </div>
      );
    case "stamp":
      return (
        <div data-fx-role="warning" className="ibd-stamp">
          <div className="ibd-stamp-zh">{r.a}</div>
          {r.b && <div className="ibd-stamp-en">{r.b}</div>}
        </div>
      );
    // seal 和 stamp 说的是同一件事(给论点盖个定论),但视觉语言正好相反:
    // stamp 是「描边 + 倾斜 + 辉光 + 砸下来」,seal 是「实心 + 摆正 + 反白 + 横着抹开」。
    // 同一板里别混用,挑一个。
    case "seal":
      return (
        <div data-fx-role="warning" className="ibd-seal">
          <span className="ibd-seal-zh">{r.a}</span>
          {r.b && <span className="ibd-seal-en">{r.b}</span>}
        </div>
      );
    default:
      return <div data-fx-role="label" className="ibd-plain">{r.a}</div>;
  }
}

/**
 * 累积信息板:一块常驻在画面一侧的"论点板",
 * 随讲述按 times 逐行点亮——大标题、红框标签、数据条、大数字、
 * 引语、前后对比、红章。已讲过的行压暗,正在讲的行最亮,
 * 整板陪跑一个论点(常 15~30s),代替"加一堆快闪小卡"。
 */
/** 活力:清场提前多少秒开始;指示条预备/移动时长;镜头跟随比例、晚半拍、移动时长 */
const CLEAR_LEAD = 0.85;
const PTR_PRE = 0.08;
const PTR_MOVE = 0.5;
const CAM_FOLLOW = 0.07;
const CAM_LAG = 0.12;
const CAM_MOVE = 0.55;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
/** 带一点过冲的减速(12 原则「夸张」) */
const easeOutBack = (t: number) => {
  const c = 1.4;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

function InfoBoardClassic({ params, playToken }: EffectProps<InfoBoardParams>) {
  const { position, rows, times, bg, rowFx, bgAlpha, grow, density, accent } = params;
  const motion = params.motion ?? "rise";
  const entered = useEnter(playToken);
  const elapsed = useCardElapsed(params, playToken);
  const list = parseRows(rows);
  const ts = times.split("|").map((s) => parseFloat(s.trim()));
  const rowAt = (i: number) => (Number.isFinite(ts[i]) ? ts[i] : i * 2.5);

  let latest = -1;
  list.forEach((_, i) => {
    if (elapsed >= rowAt(i)) latest = i;
  });

  // 转折行:从第 turnAt 行起换色;讲到转折行时整板(指示条、底部光)也跟着换
  const turnIdx = params.turnAt && params.turnAt > 0 ? Math.round(params.turnAt) - 1 : -1;
  const turned = turnIdx >= 0 && latest >= turnIdx;

  // ── 活力(live)──
  const live = useBreathOn(params);
  const span = params.__end != null ? params.__end - (params.__start ?? 0) : Infinity;
  const clearing = live && elapsed >= span - CLEAR_LEAD;
  const panelRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<HTMLElement>(null);
  // 指示条接力 + 镜头跟当前行:每帧按时间直接算,写样式(不走 state,导出逐帧确定)
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const ptr = pointerRef.current;
    if (!live || !panel || !ptr) return;
    const rowEls = [...panel.querySelectorAll<HTMLElement>(":scope > .ibd-row")];
    const box = (i: number) => {
      const el = rowEls[Math.max(0, Math.min(i, rowEls.length - 1))];
      return el ? { top: el.offsetTop, h: el.offsetHeight } : { top: 0, h: 0 };
    };
    if (latest < 0 || !rowEls.length) {
      ptr.style.opacity = "0";
      panel.style.setProperty("--ibd-cam", "0px");
      return;
    }
    const cur = box(latest);
    const prev = latest > 0 ? box(latest - 1) : null;
    const s = elapsed - rowAt(latest);
    // 预备:先往反方向缩 6px(前 80ms),再弹过去带一点过冲
    const dir = prev ? Math.sign(cur.top - prev.top) || 1 : 1;
    const pre = s < PTR_PRE ? Math.sin((s / PTR_PRE) * Math.PI) * -6 * dir : 0;
    const e = prev ? easeOutBack(clamp01((s - PTR_PRE) / PTR_MOVE)) : 1;
    const top = prev ? prev.top + (cur.top - prev.top) * e : cur.top;
    const h = prev ? prev.h + (cur.h - prev.h) * clamp01(e) : cur.h;
    const grow = prev ? 1 : easeOutBack(clamp01(s / PTR_MOVE));
    ptr.style.opacity = "1";
    ptr.style.height = `${h.toFixed(1)}px`;
    ptr.style.transform = `translateY(${(top + pre).toFixed(1)}px) scaleY(${grow.toFixed(3)})`;
    // 镜头跟主角:晚半拍起步,快到快停(硬停),把当前行往画面中线拉一点
    const camFor = (b: { top: number; h: number }) => -(b.top + b.h / 2 - panel.offsetHeight / 2) * CAM_FOLLOW;
    const c = easeOutExpo(clamp01((s - CAM_LAG) / CAM_MOVE));
    const cam = prev ? camFor(prev) + (camFor(cur) - camFor(prev)) * c : camFor(cur) * c;
    panel.style.setProperty("--ibd-cam", `${cam.toFixed(2)}px`);
  });

  return (
    <div
      className={`hud ibd hud-anchor hud-anchor--${position} ${entered ? "is-in" : ""} ${
        bg === "none" ? "ibd--nobg" : bg === "light" ? "ibd--light" : ""
      } ${rowFx === "zoom" || rowFx === "both" ? `ibd--fx-${rowFx}` : ""} ${grow ? "ibd--grow" : ""} ${
        density === "loose" || density === "dense" ? `ibd--${density}` : ""
      } ibd-m-${motion} ${live ? "ibd-live" : ""} ${clearing ? "is-clearing" : ""} ${params.bold ? "ibd--bold" : ""} ${
        params.viz ? "ibd--viz" : ""
      } ${turned ? "is-turned" : ""}`}
      /* 落地时刻交给呼吸层,每行点亮那一下镜头震一下 */
      data-land={live ? list.map((_, i) => (rowAt(i) + 0.05).toFixed(2)).join(",") : undefined}
      style={{
        ["--hud-acc" as string]: ACCENT_VAR[accent],
        ...(typeof bgAlpha === "number" ? { ["--ibd-bg-alpha" as string]: bgAlpha } : {}),
        ...(turnIdx >= 0 ? { ["--ibd-turn" as string]: ACCENT_VAR[params.turnAccent ?? "green"] ?? ACCENT_VAR.green } : {}),
        ...offsetVars(params),
      }}
    >
      <div data-fx-role="group" className="ibd-panel" ref={panelRef}>
        {live && <i className="ibd-pointer" ref={pointerRef} />}
        {(grow ? list.slice(0, latest + 1) : list).map((r, i, shown) => (
          <div
            /* 原版只有这些行自身带承载面，其余内容直接叠在画面上。 */
            data-fx-surface={["chip", "tag", "stat", "stamp", "seal", "img", "pill"].includes(r.type) ? "paper" : "bare"}
            className={`ibd-row ${i <= latest ? "is-on" : ""} ${
              i < latest ? "is-past" : ""
            }`}
            key={i}
            /* zoom 参与布局(行不会互相压住),预览与导出同为 Chromium,表现一致 */
            style={{
              ...(r.size ? { zoom: r.size } : {}),
              // 清场时倒着收:最后一行最先走
              ...(live ? { ["--ibd-rev" as string]: shown.length - 1 - i } : {}),
              // 转折行起换转折色:行内所有用强调色的地方一起换
              ...(turnIdx >= 0 && i >= turnIdx ? { ["--hud-acc" as string]: "var(--ibd-turn)", ["--ibd-gold" as string]: "var(--ibd-turn)" } : {}),
            }}
          >
            <CardElapsedMsContext.Provider value={params.__t === undefined ? null : Math.max(0, elapsed - rowAt(i)) * 1000}>
              <RowView r={r} on={i <= latest} viz={params.viz === true} />
            </CardElapsedMsContext.Provider>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 醒目开「垫底板 / 新动效·无底板」时走精修版(隔离 Opus 原作移植),否则原卡一行不变 */
function InfoBoard(props: EffectProps<InfoBoardParams>) {
  return useEmph() === "plate" ? <InfoBoardPlate {...props} /> : <InfoBoardClassic {...props} />;
}

export const infoBoardDef: EffectDef<InfoBoardParams> = {
  id: "info-board",
  vTier: "full",
  name: "InfoBoard",
  description: "累积信息板 · 论点板逐行点亮长驻留",
  tags: ["逐条落位", "生长描画", "滚动计数"],
  selfPosition: true,
  defaults: {
    theme: "dark",
    position: "left",
    rows:
      "head|大标题写这一行|强调词变红|HEADLINE\n" +
      "tag|红框标签 · 给论点定性\n" +
      "bar|数据条的名目|72|72%\n" +
      "kv|大数字|¥1,000 万|小注跟在后面\n" +
      "quote|引语放这一行 一句就好|署名 · 出处写在这\n" +
      "vs|72|28|比分行写名目\n" +
      "shift|前后对比|之前的值|之后的值\n" +
      "stamp|盖章定论|STAMP\n" +
      "seal|实心定论条|SEAL",
    times: "0.3|2|3.6|5.2|6.8|8.4|10|11.6|13.2",
    bg: "dark",
    rowFx: "lit",
    bgAlpha: 0.6,
    grow: false,
    density: "normal",
    motion: "rise",
    live: false,
    bold: false,
    viz: false,
    turnAt: 0,
    turnAccent: "green",
    accent: "blue",
    ...OFFSET_DEFAULTS,
  },
  controls: [
    { key: "theme", label: "底色(此卡独立生效)", type: "select", options: THEME_OPTIONS },
    {
      key: "position",
      label: "落位",
      type: "select",
      options: [
        { label: "左侧", value: "left" },
        { label: "居中", value: "center" },
        { label: "右侧", value: "right" },
      ],
    },
    {
      key: "rows",
      label: "板上各行(一行一条,格式「类型|字段…」;类型后加 @倍数 单独缩放该行,如 kv@1.4)",
      help: [
        "━━ 标题 · 文字 ━━",
        "head/quote/term 的正文可用 *重点词* 指定强调，如 quote|*好的问题*，比答案更重要|署名",
        "大标题     head|主行|强调行|右上EN",
        "定性标签   tag|文字",
        "引语       quote|引语|署名·出处",
        "来源小字   note|mono小字(来源/口径)",
        "术语       term|EN|术语|定义",
        "盖章定论   stamp|中文|EN      (描边斜章,砸下来)",
        "实心定论   seal|中文|EN       (实心反白条,横着抹开)",
        "",
        "━━ 数字 · 数据 ━━",
        "大数字     kv|名目|大数字|小注",
        "滚动计数   count|前缀|数字|单位",
        "数据条     bar|名目|0-100|数值文字",
        "圆环占比   ring|名目|百分比|数值文字",
        "点阵比例   dots|名目|总数|点亮数",
        "迷你趋势   spark|名目|up或down|幅度注",
        "倍数徽章   mult|名目|主值|×N",
        "",
        "━━ 对比 · 变化 ━━",
        "比分       vs|左值|右值|名目(大绿小红)",
        "双条对比   compare|强调项 数值|对照项 数值|名目",
        "前后对比   shift|名目|之前|之后",
        "划线反转   strike|旧认知|真相",
        "时间线     line|标签 ✗ 说明;标签 ✓ 说明(;分隔节点)",
        "",
        "━━ 实体 · 证据 ━━",
        "人物名牌   ent|头像图|名字|身份",
        "证据图     img|图或视频路径|标注",
        "横排logo   icons|图标路径逗号分隔|小注",
        "           每项可跟标注:icons|target 位置,palette 颜色|(字落在图标下)",
        "中性胶囊   chip|文字|图标名",
        "公式       formula|图标名|A = B → C",
        "状态行     stat|EN标签|中文|图标名(带⚠)",
        "",
        "━━ 清单 · 点缀 ━━",
        "打勾行     check|文字|空或x(一项一行)",
        "胶囊标签   pill|标签1|标签2(彩底黑字)",
        "",
        "━━ 行级缩放 ━━",
        "类型@倍数  kv@1.4|…重点放大  note@0.8|…次要缩小",
        "           范围 0.5~2.5;一块板最多放大 1-2 行",
      ].join("\n"),
      type: "textarea",
      rows: 7,
    },
    { key: "times", label: "每行点亮秒数(距卡片开始,| 分隔,卡点用)", type: "text" },
    {
      key: "bg",
      label: "玻璃底板",
      type: "select",
      options: [
        { label: "黑玻璃", value: "dark" },
        { label: "白玻璃", value: "light" },
        { label: "无(画面够暗时)", value: "none" },
      ],
    },
    {
      key: "rowFx",
      label: "行强调(讲到那行时)",
      type: "select",
      options: [
        { label: "点亮", value: "lit" },
        { label: "稍微放大", value: "zoom" },
        { label: "点亮 + 放大", value: "both" },
      ],
    },
    { key: "grow", label: "随讲述长高(未点亮的行不占位)", type: "toggle" },
    {
      key: "density",
      label: "气质(字号 · 行距 · 一板几行)",
      type: "select",
      options: [
        { label: "疏 · 3-5 行大字(金句/结论)", value: "loose" },
        { label: "常规 · 5-7 行", value: "normal" },
        { label: "密 · 6-9 行(一组数据)", value: "dense" },
      ],
    },
    { key: "bold", label: "醒目版面(实心深底、字大一档,花画面上也读得清)", type: "toggle" },
    { key: "viz", label: "数字配图(大数字数上去+配小格;前后对比先划掉再弹出)", type: "toggle" },
    { key: "turnAt", label: "转折行(从第几行起换色,0 = 不用)", type: "range", min: 0, max: 12, step: 1, unit: "" },
    { key: "turnAccent", label: "转折色", type: "select", options: ACCENT_OPTIONS },
    { key: "live", label: "活力(试用):呼吸 + 余震 + 指示条接力 + 镜头跟随 + 讲完清场", type: "toggle" },
    {
      // 精修版每类行有自己的进场动作,这四种动法只在原版生效
      ...motionControl([
        { label: "上浮(原版)", value: "rise" },
        { label: "虚焦浮现 · 从模糊里对上焦", value: "focus" },
        { label: "刷出 · 一道色线从左扫过露出整行", value: "wipe" },
        { label: "翻牌 · 像机场翻牌一样翻下来", value: "flip" },
      ]),
      label: "动法(仅原版)",
    },
    { key: "bgAlpha", label: "底板透明度(越小越透)", type: "range", min: 0.2, max: 1, step: 0.05, unit: "" },
    { key: "accent", label: "强调色(标签/红章/对比后值)", type: "select", options: ACCENT_OPTIONS },
    ...OFFSET_CONTROLS,
    REFLOW_CONTROL,
  ],
  Component: withMotion(InfoBoard, "rise"),
};
