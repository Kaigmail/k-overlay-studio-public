/** 按卡内秒数读取卡点。留空或非法位置由卡片自己的节奏补齐。 */
export function secList(value?: string): number[] {
  return value?.split("|").map((part) => part.trim() ? Number(part) : NaN) ?? [];
}
