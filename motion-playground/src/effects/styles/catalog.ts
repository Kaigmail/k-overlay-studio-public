/** 工程级风格。颜色保持语义区分；材质、形状、字体层级由同名 CSS 规则定义。 */
export const MOTION_STYLES = [
  { value: "modular", label: "模块构成", note: "模块索引 · 横向拼装", ink: "#181a1d", paper: "#faf7ef", accent: "#145bdf", secondary: "#eaa14b", radius: "0px", shadow: "none", ease: "cubic-bezier(.2,.8,.2,1)" },
  { value: "paper", label: "纸感拼贴", note: "撕纸摘录 · 分层贴合", ink: "#30291f", paper: "#f6eddb", accent: "#ae5135", secondary: "#65745a", radius: "2px 5px 3px 6px", shadow: "2px 5px 9px #30291f24, 7px 9px 0 #d3b992", ease: "cubic-bezier(.22,1,.36,1)" },
  { value: "soft3d", label: "柔光立体", note: "圆润体积 · 珠粒落位", ink: "#252c39", paper: "#f8f9fb", accent: "#526ec2", secondary: "#bc8050", radius: "28px", shadow: "inset 2px 3px 4px #fff, inset -3px -5px 8px #bfc7d45c, 0 7px 0 #cbd1db, 0 18px 26px #192b4524", ease: "cubic-bezier(.16,1,.3,1)" },
  { value: "organic", label: "温暖有机", note: "有机色迹 · 舒展生长", ink: "#293328", paper: "#f7efdf", accent: "#617752", secondary: "#c87942", radius: "38px 20px 34px 24px", shadow: "none", ease: "cubic-bezier(.25,.8,.25,1)" },
  { value: "type-stage", label: "文字舞台", note: "大字主导 · 压缩展开", ink: "#191919", paper: "#f8f7f3", accent: "#cc452d", secondary: "#565656", radius: "0px", shadow: "none", ease: "cubic-bezier(.76,0,.24,1)" },
  { value: "minimal", label: "极简专业", note: "无框留白 · 轻移呈现", ink: "#26313b", paper: "#fafbfc", accent: "#2d5873", secondary: "#7a6854", radius: "2px", shadow: "none", ease: "cubic-bezier(.2,.7,.3,1)" },
  { value: "clinical", label: "清透科普", note: "观察焦点 · 分层读数", ink: "#203d43", paper: "#f4fcfb", accent: "#167e88", secondary: "#3b719e", radius: "18px", shadow: "0 5px 18px #145a6514", ease: "cubic-bezier(.22,1,.36,1)" },
  { value: "editorial", label: "杂志编辑", note: "衬线首字 · 跨栏阅读", ink: "#23201d", paper: "#f9f5ed", accent: "#ac382b", secondary: "#77644c", radius: "0px", shadow: "none", ease: "cubic-bezier(.65,0,.35,1)" },
  { value: "ribbon", label: "Duo 双色错位", note: "主次字块 · 错位分拍", ink: "#202538", paper: "#fff8ed", accent: "#e8a04a", secondary: "#95c8aa", radius: "2px 18px 2px 18px", shadow: "8px 7px 0 #e9ac59", ease: "cubic-bezier(.12,.85,.25,1)" },
  { value: "bubble", label: "观点气泡", note: "对话轮廓 · 弹性应答", ink: "#242d26", paper: "#f5f8ec", accent: "#477547", secondary: "#b37c1c", radius: "32px 32px 32px 6px", shadow: "0 5px 0 #d2dec3", ease: "cubic-bezier(.2,1.25,.45,1)" },
  { value: "blueprint", label: "工程标注", note: "尺寸刻度 · 逐格测绘", ink: "#e6eff3", paper: "#193747", accent: "#a9d8e6", secondary: "#edb964", radius: "0px", shadow: "0 0 0 1px #608697", ease: "cubic-bezier(.4,0,.2,1)" },
] as const;
export type MotionStyle = (typeof MOTION_STYLES)[number];
export function motionStyle(id?: string): MotionStyle | undefined {
  return MOTION_STYLES.find((s) => s.value === id);
}
export function motionStyleVars(id?: string): Record<string, string> {
  const s = motionStyle(id);
  if (!s) return {};
  return {
    "--fx-ink": s.ink, "--fx-paper": s.paper, "--fx-accent": s.accent,
    "--fx-secondary": s.secondary, "--fx-radius": s.radius,
    "--fx-shadow": s.shadow, "--fx-ease": s.ease,
  };
}
