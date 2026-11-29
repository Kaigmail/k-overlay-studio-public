import type { EffectDef } from './types';

const HAS_CHINESE = /[\u3400-\u9fff]/;
const toPascalCase = (id: string) =>
  id.split("-").filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");

export function effectLabels(def: EffectDef<any> | undefined, kind: string) {
  const name = def?.name?.trim() || kind;
  const descriptionName = def?.description?.split(" · ")[0]?.trim() || "";
  return {
    zh: HAS_CHINESE.test(name) ? name : (HAS_CHINESE.test(descriptionName) ? descriptionName : "未知卡片"),
    en: HAS_CHINESE.test(name) ? toPascalCase(def?.id || kind) : name,
  };
}
