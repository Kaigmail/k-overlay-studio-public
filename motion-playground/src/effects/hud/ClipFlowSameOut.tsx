import type { CSSProperties, ReactNode } from "react";
import { hasVecIcon, VecIcon } from "./vecIcons";
import { BARE_SHADOW, usePlateBare } from "../styles/emph";
import { ACCENT_SWATCH } from "./accent";
import { FxVideo, isVideoSrc } from "./MediaImg";
import { imgRetry } from "./imgRetry";

/* ---------- sameout 同款出厂:不同的料(强模型 / 弱模型…)依次上传送带进同一台机器,
     出来的都是同一张卡(outSrc),并排落在出货台上、中间亮「=」;
     stampAt 时一枚结论大章砸在出货台上。
     全部是 t 的纯函数;传送带+机器 与 出货台 各自可拖(flowX/Y、trayX/Y)。 ---------- */

export interface SameOutParams {
  items: string;
  label: string;
  inLabel?: string;
  outLabel?: string;
  times?: string;
  zoneIcon?: string;
  outSrc?: string;
  stampText?: string;
  stampAt?: number;
  flowX?: number;
  flowY?: number;
  trayX?: number;
  trayY?: number;
  accent: string;
  __start?: number;
  __end?: number;
}

const cl = (v: number) => Math.max(0, Math.min(1, v));
const prog = (t: number, a: number, b: number) => cl((t - a) / (b - a));
const eOut = (x: number) => 1 - Math.pow(1 - x, 3);
const eIn = (x: number) => x * x * x;
const eInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eBack = (x: number, s = 1.7) => { const c = s + 1; return 1 + c * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const f2 = (v: number) => v.toFixed(2);
const em = (ch: string) => (/[⺀-￿]/.test(ch) ? 1 : /[A-Z0-9]/.test(ch) ? 0.62 : ch === " " ? 0.3 : 0.52);
const isImg = (s: string) => /^(\/|https?:|data:)/.test(s) || /\.(png|svg|jpe?g|webp|gif)$/i.test(s);
const hexA = (hex: string, a: number) => {
  const m = hex.replace("#", "");
  const n = parseInt(m.length === 3 ? m.split("").map((c) => c + c).join("") : m.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// 版面(px):上排传送带 → 右上机器;成品往下落到下排出货台(两格 + 中间「=」)
const W = 570;
const H = 450;
const BELT_Y = 112;
const MX = 478; // 机器中心
const MW = 150;
const MH = 150;
const CW = 236; // 出货卡
const CH = 180;
const SLOT_X = [128, 442]; // 两张卡的中心
const TRAY_Y = 340;
const MOVE = 0.45; // 料从入口走到机器
const MAKE = 0.08; // 机器里停一下
const FLY = 0.42; // 成品飞到出货台

export function SameOut({ p, t: tRaw }: { p: SameOutParams; t: number }) {
  const bare = usePlateBare();
  const acc = ACCENT_SWATCH[p.accent] ?? (/^#[0-9a-f]{3,8}$/i.test(p.accent) ? p.accent : ACCENT_SWATCH.orange);
  const D = typeof p.__end === "number" ? Math.max(0, p.__end - (p.__start ?? 0)) : Infinity;
  const t = Math.min(tRaw, D);
  const items = (p.items || "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const sp = s.indexOf(" ");
      return sp > 0 ? { ic: s.slice(0, sp), lb: s.slice(sp + 1).trim() } : { ic: "", lb: s };
    })
    .slice(0, 2);
  const ts = (p.times ?? "").split("|").map((s) => parseFloat(s)).filter((v) => Number.isFinite(v));
  const enterAt = (i: number) => ts[i] ?? 0.4 + i * 0.6;
  const landAt = (i: number) => enterAt(i) + MOVE + MAKE + FLY;
  const fx = Number(p.flowX) || 0;
  const fy = Number(p.flowY) || 0;
  const tx = Number(p.trayX) || 0;
  const ty = Number(p.trayY) || 0;

  const appear = eOut(prog(t, 0, 0.35));
  const exit = Number.isFinite(D) ? eIn(prog(t, D - 0.3, D)) : 0;
  const gear = t * 160;
  const pulse = Math.max(0, ...items.map((_, i) => { const d = t - (enterAt(i) + MOVE); return d > 0 && d < 0.5 ? (1 - d / 0.5) : 0; }));

  // 结论大章(和 reuse-slots 的「精准还原」同一套砸法)
  const stamp = (p.stampText ?? "").trim();
  const vt = t - (Number(p.stampAt) || 0);
  const vIn = prog(vt, 0, 0.13);
  const vSc = vt < 0.13 ? lerp(2.6, 0.9, eInOut(vIn)) : 1 - 0.1 * Math.exp(-9 * (vt - 0.13)) * Math.cos(26 * (vt - 0.13));
  const vOp = stamp && vt >= 0 ? cl(vIn * 1.5) : 0;
  const vRot = lerp(-22, -7, eOut(vIn));
  const vrp = prog(vt, 0.11, 0.65);
  const vHit = stamp && vt >= 0.13 ? Math.exp(-10 * (vt - 0.13)) * Math.sin(30 * (vt - 0.13)) : 0;
  const vFs = 50;
  const vChars = Array.from(stamp);
  const vW = vChars.reduce((w, c) => w + em(c) * vFs, 0) + Math.max(0, vChars.length - 1) * 8 + 70;
  const vH = 96;
  const vCx = (SLOT_X[0] + SLOT_X[1]) / 2;

  const text = bare ? "#fff" : "#F4F1EC";
  const sub = bare ? "rgba(255,255,255,.88)" : "rgba(244,241,236,.7)";
  const media = (src: string, style: CSSProperties) =>
    !src ? <div style={{ ...style, background: `linear-gradient(135deg, ${hexA(acc, 0.35)}, #15161b)` }} />
      : isVideoSrc(src) ? <FxVideo src={src} tStart={p.__start} loop style={style} />
      : <img src={src} alt="" onError={imgRetry(src)} style={style} />;

  const card = (i: number, x: number, y: number, s: number, rot: number, op: number, ring: number, drag: boolean) => (
    <div
      key={`c${i}`}
      data-drag-x={drag ? "trayX" : undefined}
      data-drag-y={drag ? "trayY" : undefined}
      data-fx-role="frame"
      style={{
        position: "absolute", left: 0, top: 0, width: CW, height: CH, pointerEvents: drag ? "auto" : "none", cursor: drag ? "grab" : undefined,
        opacity: f2(op), transform: `translate(${f2(x - CW / 2)}px,${f2(y - CH / 2)}px) rotate(${f2(rot)}deg) scale(${s.toFixed(4)})`,
      }}
    >
      <div style={{ position: "absolute", inset: 0, borderRadius: 14, background: "#fff", boxShadow: "0 14px 30px rgba(0,0,0,.35)", overflow: "hidden" }}>
        {media(p.outSrc ?? "", { position: "absolute", left: 8, top: 8, width: CW - 16, height: CH - 44, borderRadius: 10, objectFit: "contain", background: "#0B0E15", display: "block" })}
        <div style={{ position: "absolute", left: 10, right: 10, bottom: 9, height: 24, display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 18, fontWeight: 800, color: "#14213D", letterSpacing: 1, whiteSpace: "nowrap" }}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{p.outLabel || ""}</span>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: acc, flex: "none" }} />
        </div>
      </div>
      <div style={{ position: "absolute", inset: -6, borderRadius: 18, border: `3px solid ${acc}`, opacity: f2(ring > 0 && ring < 1 ? (1 - ring) * 0.9 : 0), transform: `scale(${f2(1 + ring * 0.08)})` }} />
    </div>
  );

  const nodes: ReactNode[] = [];
  items.forEach((it, i) => {
    const e0 = enterAt(i);
    // 料:入口淡入 → 沿传送带进机器 → 被吸进去
    const mv = eInOut(prog(t, e0, e0 + MOVE));
    const inOp = prog(t, e0 - 0.12, e0) * (1 - prog(t, e0 + MOVE - 0.06, e0 + MOVE + 0.04));
    if (inOp > 0) {
      const solid = i === 0;
      const x = lerp(70, MX - 70, mv) + fx;
      nodes.push(
        <div
          key={`in${i}`}
          data-fx-role="item"
          style={{
            position: "absolute", left: 0, top: 0, height: 46, padding: "0 16px 0 12px", borderRadius: 23, display: "flex", alignItems: "center", gap: 8,
            boxSizing: "border-box", whiteSpace: "nowrap", fontSize: 21, fontWeight: 800, letterSpacing: 1,
            background: solid ? acc : "rgba(20,20,24,.55)", color: solid ? "#1a1310" : text,
            border: solid ? "none" : `2px dashed ${hexA(acc, 0.85)}`,
            opacity: f2(inOp * (solid ? 1 : 0.92)),
            transform: `translate(${f2(x)}px, ${f2(BELT_Y + fy - 23)}px) translateX(-50%) scale(${f2((solid ? 1.06 : 0.9) * (1 - 0.35 * prog(t, e0 + MOVE - 0.08, e0 + MOVE)))})`,
          }}
        >
          {it.ic && (isImg(it.ic)
            ? <img src={it.ic} alt="" style={{ width: 24, height: 24, objectFit: "contain" }} />
            : hasVecIcon(it.ic) ? <VecIcon name={it.ic} size={24} /> : <span>{it.ic}</span>)}
          <span>{it.lb}</span>
        </div>,
      );
    }
    // 成品:从机器里弹出,弧线飞到出货台第 i 格,落地回弹 + 描边一闪
    const o0 = e0 + MOVE + MAKE;
    const fp = prog(t, o0, o0 + FLY);
    if (t >= o0) {
      const land = landAt(i);
      const sx = MX + fx, sy = BELT_Y + fy;
      const ex = SLOT_X[i] + tx, ey = TRAY_Y + ty + vHit * 6;
      const k = eOut(fp);
      const x = lerp(sx, ex, k);
      const y = lerp(sy, ey, k) - Math.sin(Math.PI * fp) * 90;
      const s = fp < 1 ? lerp(0.35, 1, eBack(fp, 1.4)) : 1 + 0.05 * Math.exp(-10 * (t - land)) * Math.sin(26 * (t - land));
      nodes.push(card(i, x, y, s, (1 - k) * (i ? 10 : -10), cl(fp * 4), prog(t, land, land + 0.45), fp >= 1));
    }
  });
  const eqAt = items.length > 1 ? landAt(1) : Infinity;
  const eq = eBack(prog(t, eqAt, eqAt + 0.3), 2);

  return (
    <div style={{ position: "relative", width: W, height: H, fontFamily: '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif', opacity: f2(appear * (1 - exit)), filter: bare ? BARE_SHADOW : undefined }}>
      {/* 传送带 + 机器(整组可拖) */}
      <div data-drag-x="flowX" data-drag-y="flowY" style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transform: `translate(${fx}px,${fy}px)` }}>
        {p.inLabel && (
          <div style={{ position: "absolute", left: 6, top: BELT_Y - 72, fontSize: 18, fontWeight: 700, letterSpacing: 4, color: sub, whiteSpace: "nowrap", pointerEvents: "auto", cursor: "grab" }}>{p.inLabel}</div>
        )}
        <div
          style={{
            position: "absolute", left: 0, top: BELT_Y + 30, width: MX - MW / 2, height: 10, borderRadius: 5, pointerEvents: "auto", cursor: "grab",
            background: `repeating-linear-gradient(90deg, ${hexA(acc, 0.85)} 0 18px, transparent 18px 34px)`,
            backgroundPositionX: `${f2((t * 120) % 34)}px`, opacity: 0.8, transform: `scaleX(${f2(appear)})`, transformOrigin: "0 50%",
          }}
        />
        <div
          style={{
            position: "absolute", left: MX - MW / 2, top: BELT_Y - MH / 2 - 10, width: MW, height: MH, borderRadius: 26, boxSizing: "border-box", pointerEvents: "auto", cursor: "grab",
            background: "linear-gradient(160deg, rgba(36,30,26,.92), rgba(16,14,13,.92))", border: `3px solid ${acc}`,
            boxShadow: `0 0 ${f2(18 + 40 * pulse)}px ${hexA(acc, 0.25 + 0.5 * pulse)}`,
            transform: `scale(${f2(1 + 0.06 * pulse)})`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10,
          }}
        >
          <div style={{ position: "relative", width: 62, height: 62, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width={62} height={62} viewBox="0 0 62 62" style={{ position: "absolute", inset: 0, transform: `rotate(${f2(gear)}deg)` }}>
              <circle cx={31} cy={31} r={28} fill="none" stroke={acc} strokeWidth={3} strokeDasharray="10 7" opacity={0.75} />
            </svg>
            {p.zoneIcon && isImg(p.zoneIcon)
              ? <img src={p.zoneIcon} alt="" style={{ width: 38, height: 38, objectFit: "contain" }} />
              : hasVecIcon(p.zoneIcon ?? "") ? <span style={{ color: acc }}><VecIcon name={p.zoneIcon ?? ""} size={34} /></span> : null}
          </div>
          <div data-fx-role="label" style={{ fontSize: 17, fontWeight: 800, color: "#fff", letterSpacing: 1, whiteSpace: "nowrap", maxWidth: MW - 16, overflow: "hidden", textOverflow: "ellipsis" }}>{p.label}</div>
        </div>
      </div>

      {/* 出货台(整组可拖):两格虚线位 + 「=」 */}
      <div data-drag-x="trayX" data-drag-y="trayY" style={{ position: "absolute", left: 0, top: 0, width: 0, height: 0, transform: `translate(${tx}px,${f2(ty + vHit * 6)}px)` }}>
        {items.map((_, i) => (
          <div
            key={i}
            style={{
              position: "absolute", left: SLOT_X[i] - CW / 2, top: TRAY_Y - CH / 2, width: CW, height: CH, borderRadius: 14, boxSizing: "border-box", pointerEvents: "auto", cursor: "grab",
              border: `2px dashed ${bare ? "rgba(255,255,255,.6)" : "rgba(255,255,255,.35)"}`, opacity: f2(appear * (1 - prog(t, landAt(i), landAt(i) + 0.2))),
            }}
          />
        ))}
        {items.length > 1 && (
          <div style={{ position: "absolute", left: (SLOT_X[0] + SLOT_X[1]) / 2 - 20, top: TRAY_Y - 30, width: 40, height: 60, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 54, fontWeight: 900, color: acc, opacity: f2(cl(eq)), transform: `scale(${f2(eq)})` }}>=</div>
        )}
        {stamp && (
          <>
            <div style={{ position: "absolute", left: vCx - vW / 2, top: TRAY_Y - vH / 2, width: vW, height: vH, borderRadius: 18, border: `3px solid ${acc}`, boxSizing: "border-box", opacity: f2(vt >= 0 && vrp > 0 && vrp < 1 ? (1 - vrp) * 0.9 : 0), transform: `rotate(-7deg) scale(${f2(lerp(1, 1.35, eOut(vrp)))})` }} />
          </>
        )}
      </div>

      {nodes}

      {stamp && (
        <svg
          data-fx-role="label"
          viewBox={`0 0 ${f2(vW)} ${vH}`} width={vW} height={vH}
          style={{ position: "absolute", left: vCx + tx - vW / 2, top: TRAY_Y + ty - vH / 2 + 4, overflow: "visible", pointerEvents: "none", opacity: f2(vOp), transform: `rotate(${f2(vRot)}deg) scale(${f2(vSc)})` }}
        >
          <rect x={3} y={3} width={vW - 6} height={vH - 6} rx={16} fill={hexA(acc, 0.2)} stroke={acc} strokeWidth={5} />
          <rect x={13} y={13} width={vW - 26} height={vH - 26} rx={10} fill="none" stroke={acc} strokeWidth={1.8} strokeDasharray="3 4" />
          <text x={vW / 2} y={vH / 2 + vFs * 0.35} textAnchor="middle" fontSize={vFs} fontWeight={900} fill={acc} fontFamily="PingFang SC, Hiragino Sans GB, sans-serif" letterSpacing={8}>
            {stamp}
          </text>
        </svg>
      )}
    </div>
  );
}
