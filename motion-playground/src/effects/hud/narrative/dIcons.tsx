import type { CSSProperties, ReactNode } from "react";

/**
 * 批次 D 叙事卡共用的小矢量图标(24×24 线稿,颜色跟 currentColor)。
 * 用户在参数里写图标名;不认识的名字退回一个实心圆点,不出坏画面。
 */
const P: Record<string, ReactNode> = {
  eye: (
    <>
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
      <circle cx="12" cy="12" r="3.2" />
    </>
  ),
  robot: (
    <>
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 8V4.5M9 13.5h.01M15 13.5h.01M9.5 17h5M2 13v3M22 13v3" />
      <circle cx="12" cy="3.5" r="1.2" />
    </>
  ),
  wrench: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.1L3.6 17.1a1.9 1.9 0 0 0 2.7 2.7l5.7-5.7a4 4 0 0 0 5.1-5.4l-2.6 2.6-2.4-.5-.5-2.4z" />,
  scale: (
    <>
      <path d="M12 3v17M7 20h10M5 7h14M12 5.5 5 7M12 5.5 19 7" />
      <path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
      <circle cx="12" cy="12" r="6.6" />
    </>
  ),
  brain: (
    <>
      <path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a2 2 0 0 0-3-1z" />
      <path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1" />
    </>
  ),
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16" />,
  doc: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </>
  ),
  check: <path d="M4 12.5l5 5L20 6.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  bolt: <path d="M13 2 4 14h7l-1 8 9-12h-7z" />,
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.2" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5 13.5 13.5 8.5 15.5 10.5 10.5z" />
    </>
  ),
  hand: <path d="M7 12V6a1.5 1.5 0 0 1 3 0v5V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v6V9a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-2.7L3.5 14a1.5 1.5 0 0 1 2.4-1.8z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  warn: (
    <>
      <path d="M12 3 2 20h20z" />
      <path d="M12 10v4.5M12 17.2h.01" />
    </>
  ),
  stamp: (
    <>
      <path d="M9 3h6v5l-1.5 3h-3L9 8z" />
      <path d="M4 14h16v4H4zM6 21h12" />
    </>
  ),
};

export const D_ICON_NAMES = Object.keys(P);

export function DIcon({ name, size = 24, stroke = 2, style }: { name?: string; size?: number; stroke?: number; style?: CSSProperties }) {
  const body = P[(name ?? "").trim()] ?? <circle cx="12" cy="12" r="4" fill="currentColor" />;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      aria-hidden
    >
      {body}
    </svg>
  );
}

/** 一行一个「文字/图标名」→ [{ text, icon }];没写图标名时 icon 为空 */
export function parseItems(v: string | undefined): { text: string; icon: string }[] {
  return (v ?? "")
    .split(/\n|\|/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const i = s.lastIndexOf("/");
      return i > 0 && /^[a-z]+$/.test(s.slice(i + 1).trim()) ? { text: s.slice(0, i).trim(), icon: s.slice(i + 1).trim() } : { text: s, icon: "" };
    });
}
