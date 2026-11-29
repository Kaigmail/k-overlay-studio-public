/** 一句字幕按行切开,每行再切成「普通段 / 强调段」。精修版字幕用这份匹配规则。 */
export type CaptionSegment = { clean: string; keyword: boolean };

/**
 * keyword 给了(哪怕是空串)= 卡片模式:按原文找强调词,keywordMode 决定强调首次 / 全部 / 第几次;只认换行分行。
 * keyword 没给 = 字幕表模式:认 *词* 标记,`/` 和换行都算分行。
 */
export function captionRows(text: string, keyword: string | undefined, keywordMode = 'first', keywordIndex = 1): CaptionSegment[][] {
  const literal = keyword !== undefined;
  let matchIndex = 0;
  return text.split(literal ? /\r?\n/ : /[/\n]/).map(row => {
    if (!literal) return row.split(/(\*[^*]+\*)/).filter(Boolean).map(value => ({
      clean: value.startsWith('*') && value.endsWith('*') ? value.slice(1, -1) : value,
      keyword: value.startsWith('*') && value.endsWith('*'),
    }));
    if (!keyword) return [{ clean: row, keyword: false }];
    const result: CaptionSegment[] = [];
    let from = 0, at = 0;
    while ((at = row.indexOf(keyword, from)) >= 0) {
      if (at > from) result.push({ clean: row.slice(from, at), keyword: false });
      matchIndex++;
      result.push({ clean: keyword, keyword: keywordMode === 'all' || (keywordMode === 'index' ? matchIndex === keywordIndex : matchIndex === 1) });
      from = at + keyword.length;
    }
    if (from < row.length) result.push({ clean: row.slice(from), keyword: false });
    return result;
  });
}
