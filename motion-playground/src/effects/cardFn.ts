/**
 * 卡片功能约定:每套风格的卡都按这 24 个功能归类,同功能的卡用同一组内容名称。
 * 这样一期片子换风格时,kind 换掉、内容原样带过去,不用重写。
 *
 * 只管「内容」。配色、字体、形状、版式、卡点时间这些样式参数各套自己定,可以随便加。
 *
 * 通用写法:
 * - 列表 items:每行用 | 隔开,一行里的几段用逗号隔开(中英文逗号都算)。
 * - 媒体:单个叫 img,多个叫 img1、img2…。都走 mediaControl,图片和视频都能传。
 * - 字号:titleSize、itemSize(百分比,100 = 默认)。不许用像素,否则换卡时大小不对。
 * - optional 的内容可以留空,留空时卡要照样好看,不留空位。卡用不上的 optional 可以不做。
 * - 卡需要约定之外的内容时可以加,但只填约定内容也要能正常播,而且不能留下和它对不上的默认文案:
 *   选填和额外内容默认写空,配套示范写进 def.demo,内容一点没动时才显示(见 cardDemo.ts)。
 */
export const CARD_FN = {
  "opening-title": { label: "开头大标题", required: ["line1"], optional: ["line2", "label", "note"] },
  chapter: { label: "章节切换", required: ["title"], optional: ["label"] },
  cta: { label: "关注号召", required: ["title"], optional: ["name", "note", "img"] }, // title:号召语,一句话(「+ 关注」「你遇到过吗?」都算);额外的印章字、答案小条不在约定里
  quote: { label: "金句", required: ["text"], optional: ["emph", "note"] }, // emph:句子里要强调的词
  verdict: { label: "结论定调", required: ["text"], optional: ["note"] },
  keyword: { label: "关键词砸屏", required: ["items"], optional: ["note"] }, // items:每行一个词
  metric: { label: "一个关键数", required: ["value"], optional: ["unit", "label", "note"] }, // value 是字符串,如 "92.4"
  share: { label: "占比", required: ["items"], optional: ["title", "note"] }, // items:名称,百分比。只讲一个比例就写一行
  rank: { label: "排名比大小", required: ["items"], optional: ["title", "unit", "note"] }, // items:名称,数值
  trend: { label: "趋势与累计", required: ["items"], optional: ["title", "unit", "note"] }, // items:标签,数值(按时间先后)
  versus: { label: "两边对比", required: ["nameA", "nameB"], optional: ["title", "pointsA", "pointsB", "valueA", "valueB", "verdict"] }, // points:每行用 | 隔开
  flip: { label: "反转与痛点", required: ["items"], optional: ["text", "note"] }, // items:旧说法或痛点;text:新说法
  steps: { label: "步骤流程", required: ["items"], optional: ["title", "note", "current"] }, // items:步骤,说明;current:当前第几步,从 1 数
  checklist: { label: "清单打勾", required: ["items"], optional: ["title", "note"] }, // items:每行一条
  timeline: { label: "时间线", required: ["items"], optional: ["title", "note"] }, // items:时间,事件,说明
  outline: { label: "结构与目录", required: ["items"], optional: ["title", "label", "note", "current"] }, // items:每行一项;title 也是关系图的中心词
  points: { label: "多要点并列", required: ["items"], optional: ["title", "note"] }, // items:要点,说明。分几类这类信息走额外参数,不写进 items
  term: { label: "术语与旁注", required: ["text"], optional: ["title", "note"] }, // title:术语;text:解释或那句旁注
  pointer: { label: "指重点", required: ["targetX", "targetY"], optional: ["text", "targetW", "targetH"] }, // target:画面上要指的地方,单位 px,能在画布上拖
  person: { label: "人名与身份", required: ["name"], optional: ["role", "org", "img"] },
  shot: { label: "放一张截图", required: ["img"], optional: ["title", "note"] },
  gallery: { label: "放一堆作品", required: ["img1"], optional: ["title", "note", "count", "img2", "img3", "img4", "img5", "img6"] },
  video: { label: "放视频", required: ["img"], optional: ["line1", "line2", "note"] },
  persistent: { label: "常驻层", required: ["items"], optional: ["label", "current"] }, // items:章节名,开始秒。进度条也属于这里
  camera: { label: "运镜画中画", required: ["camSrc"], optional: ["side", "size", "note"] }, // 口播视频,走 pipAt 或 camGeom,预览和导出共用一份几何;size 是百分比,100 = 默认
  caption: { label: "字幕", required: ["lines"], optional: ["charTimes"] }, // lines 和 caption-stream 同一写法:起|止|文字,一行一条
} as const satisfies Record<string, { label: string; required: readonly string[]; optional: readonly string[] }>;

export type CardFn = keyof typeof CARD_FN;
