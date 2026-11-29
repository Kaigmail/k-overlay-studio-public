/** Card defaults are stored in params, so an explicit pick needs its own marker. */
export function localTextColor(
  params: Record<string, unknown>,
  defaults: Record<string, unknown>,
  globalColor?: string,
  globalRevision = 0,
): string | undefined {
  const key = typeof params.textColor === "string" ? "textColor" : "color";
  const color = params[key];
  if (typeof color !== "string" || !/^#[0-9a-fA-F]{3,8}$/.test(color)) return undefined;
  if (typeof defaults[key] !== "string") return undefined;
  if (params.__localTextColor !== true && !params.__textColorRev && color === defaults[key]) return undefined;
  const localRevision = Number(params.__textColorRev) || 0;
  return globalColor && globalRevision > localRevision ? undefined : color;
}

/** A logical clock keeps rapid successive color edits in their actual order. */
export function nextTextColorRevision(
  doc?: { srt?: {style?: {__textColorRev?:number}}[]; inkColorRev?: number; cards?: { params: Record<string, unknown> }[] } | null,
  extraRevisions: number[] = [],
): number {
  const revisions = [doc?.inkColorRev, ...(doc?.srt?.map(l=>l.style?.__textColorRev) ?? []), ...(doc?.cards?.map((card) => Number(card.params.__textColorRev)) ?? []), ...extraRevisions];
  const latest = revisions.reduce<number>((max, value) =>
    typeof value === "number" && Number.isFinite(value) ? Math.max(max, value) : max, 0);
  return Math.max(Date.now(), latest + 1);
}
