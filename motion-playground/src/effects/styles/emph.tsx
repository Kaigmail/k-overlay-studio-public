import { createContext, useContext } from "react";
import type { ReactNode } from "react";

/**
 * 醒目:压在花、亮的画面上也读得清。两种做法,按画面选:
 *   plate   垫底板 —— 深色实底 + 字大一档
 *   outline 不垫底板 —— 字大一档 + 深色描边 + 硬投影,画面保持通透
 *   bare    精修·无底板 —— 和 plate 走同一套新动效,只是不画深色底,靠投影托住字
 * 整期一个设置(doc.emph),单张卡可以用 params.emph 改成别的或关掉。
 * 这里只往卡外包一层 data-emph,具体每张卡怎么垫、怎么描,写在 hud.css 末尾「醒目」一节。
 */
export type EmphMode = "plate" | "outline" | "bare";
export const EmphContext = createContext<EmphMode | undefined>(undefined);

/** 卡片参数 emph:auto 跟整期走(缺省) / plate / outline / off 这张不要 */
export type EmphParam = "auto" | EmphMode | "off";

export const isEmphMode = (v: unknown): v is EmphMode => v === "plate" || v === "outline" || v === "bare";

export const resolveEmph = (param: unknown, doc?: EmphMode): EmphMode | undefined =>
  param === "off" ? undefined : isEmphMode(param) ? param : doc;

/** 这张卡最终用哪种醒目(整期设置 + 单卡覆盖之后的结果);卡里要按醒目换版式时读它 */
const ResolvedEmph = createContext<EmphMode | undefined>(undefined);
/** bare 对卡来说就是 plate(走新动效分支),所以这里报 plate;要知道「别画底」用 usePlateBare */
export const useEmph = (): "plate" | "outline" | undefined => {
  const m = useContext(ResolvedEmph);
  return m === "bare" ? "plate" : m;
};
export const usePlateBare = () => useContext(ResolvedEmph) === "bare";
/** 无底板时给卡身的投影:贴字的硬影 + 外圈柔影,花画面上也托得住字(用 filter,编辑台关辉光清不掉) */
export const BARE_SHADOW = "drop-shadow(0 2px 2px rgba(0,0,0,0.7)) drop-shadow(0 0 16px rgba(0,0,0,0.45))";

export function EmphScope({ param, children }: { param?: EmphParam; children: ReactNode }) {
  const doc = useContext(EmphContext);
  const mode = resolveEmph(param, doc);
  return (
    <ResolvedEmph.Provider value={mode}>
      {mode ? (
        <div data-emph={mode} style={{ display: "contents" }}>
          {children}
        </div>
      ) : (
        children
      )}
    </ResolvedEmph.Provider>
  );
}

/** 参数面板里的「卡片样式」:每张精修卡都有(ParamsPanel 按精修名单自动加),单卡盖过顶栏「醒目」 */
export const EMPH_CONTROL = {
  key: "emph",
  label: "卡片样式(新卡/旧卡、要不要底板)",
  type: "select" as const,
  options: [
    { label: "跟随全局", value: "auto" },
    { label: "精修·有底板", value: "plate" },
    { label: "精修·无底板", value: "bare" },
    { label: "原版", value: "off" },
    { label: "原版·描边", value: "outline" },
  ],
};
