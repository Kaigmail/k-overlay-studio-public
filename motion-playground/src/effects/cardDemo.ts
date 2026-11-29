import { createElement } from "react";
import { CARD_FN } from "./cardFn";
import type { EffectDef, EffectProps } from "./types";

/**
 * 示范文案的公共做法,四套风格通用:
 * - defaults 里只有必填内容带默认值,选填内容和卡自己的额外文案一律写空;
 * - 想在开箱时给人看的配套示范写进 def.demo;
 * - 只有内容一点都没动(必填还是默认那份、选填和示范字段都空着)时才把 demo 填进去。
 * 动了任何一项就全部退掉,所以只填必填内容、或者换卡带内容过来,都不会留下对不上的默认文案。
 */
type Params = Record<string, unknown>;
type DemoDef = Pick<EffectDef<any>, "fn" | "defaults" | "demo">;

const blank = (v: unknown) => String(v ?? "").replace(/[|,，\s]/g, "") === "";

/** 这张卡这一帧真正用的参数;所有内容都被清空时返回 null,什么都不画(不留空纸条和笔迹) */
export function cardContent(def: DemoDef, params: Params): Params | null {
  const spec = def.fn ? CARD_FN[def.fn] : null;
  if (!spec) return params;
  const dflt = def.defaults as Params;
  const demo = def.demo ?? {};
  const keys = [...spec.optional, ...Object.keys(demo)];
  const same = (k: string) => String(params[k] ?? dflt[k] ?? "") === String(dflt[k] ?? "");
  // __noDemo:这份内容是人或 AI 明写的,哪怕恰好和默认值一样,也不是「没动过」,不填示范(见 overlay/types.ts)
  if (!params.__noDemo && spec.required.every(same) && keys.every(same)) {
    const filled = { ...params };
    for (const [k, v] of Object.entries(demo)) filled[k] = v;
    return filled;
  }
  const texts = spec.required.filter((k) => typeof dflt[k] === "string" && !blank(dflt[k]));
  const cleared = texts.length > 0 && texts.every((k) => blank(params[k] ?? dflt[k]));
  return cleared && keys.every((k) => typeof (params[k] ?? dflt[k]) !== "string" || blank(params[k] ?? dflt[k])) ? null : params;
}

/** 给一张卡接上这套做法。在每套风格的入口统一包,不用逐张写判断 */
export function withDemo<P extends Params>(def: EffectDef<P>): EffectDef<P> {
  const Inner = def.Component;
  const Component = (props: EffectProps<P>) => {
    const params = cardContent(def, props.params);
    return params ? createElement(Inner, { ...props, params: params as P }) : null;
  };
  Component.displayName = `Demo(${def.name})`;
  return { ...def, Component };
}
