import type { ComponentType } from "react";
import type { CardFn } from "./cardFn";

export type SpotRect = { x: number; y: number; w: number; h: number };

/** 动效在画布里的落位:左侧 / 右侧 */
export type Side = "left" | "right";

/** 预设中的参数用途；未明确归为样式的字段不会覆盖目标卡内容。 */
export type PresetRole = "style" | "content" | "media" | "timing";

/** 参数控件类型 */
export type Control = { presetRole?: PresetRole } & (
  | {
      key: string;
      label: string;
      type: "range";
      min: number;
      max: number;
      step: number;
      unit?: string;
    }
  | { key: string; label: string; type: "text"; accept?: string; list?: { max: number; labels?: string[] } }
  | {
      key: string;
      label: string;
      type: "textarea";
      rows?: number;
      /** 语法速查表(多行预格式化文本):渲染成折叠面板,label 只留一句话 */
      help?: string;
    }
  | {
      key: string;
      label: string;
      type: "select";
      options: { label: string; value: string }[];
    }
  | { key: string; label: string; type: "toggle" }
  | { key: string; label: string; type: "color" });

/** 每个动效组件收到的属性:参数 + 一个用于重放动画的 token */
export interface EffectProps<P> {
  params: P;
  /** 每次「播放」自增,用来重启动画 */
  playToken: number;
  /** Studio 画布上的可视化编辑器回写参数；导出时不提供。 */
  onParamChange?: (key: string, value: unknown) => void;
}

/**
 * 视觉标签词汇表 · 描述「这张卡看起来怎么动」
 * 与 EFFECT_GROUPS 的分组(「这张卡是干什么的」)是两个正交维度:
 * 组是互斥的,每张卡只属于一个;标签可以有多个,跨组检索。
 */
export const VISUAL_TAGS = {
  // 运动机制 · 怎么动
  "滚动计数": "数字滚轮、递增计数",
  "逐条落位": "一条条依次出现并留下",
  "堆叠累积": "越堆越多、不消失",
  "生长描画": "线条/曲线/图形自己画出来",
  "对撞并置": "两个东西并排或对撞比较",
  "翻转轮换": "卡片翻面、词槽轮换",
  "聚散飞行": "元素飞聚或四散",
  "扫过点亮": "光/马克笔/对焦框扫过高亮",
  // 2026-09-12 补的两类:原来没有对应词,结果这几张卡只能挑个最近的错标 ——
  // 环绕循环缺位时 photo-halo/clip-ring/page-waterfall-wall/flying-words 被塞进「聚散飞行」
  // 或「逐条落位」;塌缩收拢缺位时 cost-collapse 被塞进「堆叠累积」(正好是它的反面)。
  "环绕循环": "绕圈公转、传送带、无缝循环流过",
  "塌缩收拢": "缩小、塌下去、收回退场",
  // 镜头空间 · 画面怎么变
  "推近定格": "镜头快推后定住",
  "3D 浮屏": "浮窗倾斜、立体展示",
  "取景重构": "人物缩框、留白给内容",
  // 质感氛围 · 看起来什么感觉
  "玻璃虚化": "毛玻璃、羽化、压暗底板",
  "光效发光": "光环、放射线、发光描边",
  "故障噪点": "glitch、乱码、扫描线",
  "粒子流场": "粒子、星轨、流体、点阵漂浮",
} as const;

/** 视觉标签(取自 VISUAL_TAGS 的键) */
export type VisualTag = keyof typeof VISUAL_TAGS;

/** 一个动效的完整定义 */
export interface EffectDef<P = Record<string, unknown>> {
  id: string;
  name: string;
  description: string;
  defaults: P;
  controls: Control[];
  /** 卡内素材变速、跳段时，返回该槽位在指定卡长内需要的最晚源秒数。 */
  videoSourceEnd?: (key: string, params: Record<string, unknown>, elapsed: number) => number | undefined;
  Component: ComponentType<EffectProps<P>>;
  /** HUD 族:组件自己用锚点定位,不放进左右槽;并启用主题底色 */
  selfPosition?: boolean;
  /** 视觉标签:这张卡「看起来怎么动」,可多个,用于跨组检索 */
  tags?: VisualTag[];
  /** 这张卡是干什么的(功能约定见 cardFn.ts),同功能的卡内容名称相同,可以互换 */
  fn?: CardFn;
  /** 同功能换卡时把内容转成约定写法。这张卡的约定内容是自动算出来的才要写(比如留空的总数),别的卡才接得到 */
  contentOut?: (params: Record<string, unknown>) => Record<string, unknown>;
  /** 这张卡自己演完退场(在 end 时已离开画面),时间轴不要再叠一层整卡淡出,否则手工退场会变成半透明 */
  selfExit?: boolean;
  /**
   * 面板里收起的控件键:共用控件组(比如手账的 KIT_CONTROLS)里这张卡画不出效果的项。
   * 只是不显示,参数照旧;面板和 check-dead-controls 都按它过滤。
   */
  hideControls?: string[];
  /** 开箱才显示的配套示范(见 cardDemo.ts):内容一点没动时填进选填和额外文案,动了就全部退掉。defaults 里这些写空 */
  demo?: Record<string, string>;
  /** 可机器读取的 Style → Component → Variants；旧卡无需补填。 */
  stylePack?: { id: string; component: string; variants: { label: string; value: string }[]; semanticHints: string[] };
  /**
   * 竖版让位档:这张卡在场时,口播人像该退到哪(只在 9:16 竖版生效,横版忽略)。
   * ⚠ 9-8 起这只是「建议档」:运行时一律按不让,面板默认项后面提示建议,
   *   用户在那张卡的「落位与大小」里自己选才生效(stage.ts effectiveTier)。
   *   still 不让 = 小卡,整个待在上下安全带里,人不动(缺省值)
   *   half  半让 = 中型卡,人下沉到下方,上半屏让给特效
   *   full  全让 = 大卡,人缩成角落小窗,特效近乎占满
   * 同屏多张卡时取最重的一档(full > half > still)。
   *
   * **新卡必须显式写**,哪怕写的就是 "still" —— 类型上留成可选只为兼容豁免的老卡,
   * 实际由 `npm run check:vtier` 强制(名单 scripts/vtier-grandfathered.json)。
   * 不知道该写哪档就量一下(先 npm run dev):
   *     node scripts/measure-stage.mjs <effectId> --ratio v
   */
  vTier?: "still" | "half" | "full";
  /** 不查压脸的理由。只给尖要到用户指定目标的指向卡;其余卡任何时刻都不许进 faceGuard(verify-face 量) */
  faceExempt?: string;
  /**
   * 加进卡库的日期,格式 YYYY-MM-DD。侧栏「最近新增」靠它自动列出最近 30 天的卡,
   * 过期自动移出,不用手动维护名单。
   *
   * **新卡必须写**,由 `npm run check:added` 强制
   * (老卡名单 scripts/added-grandfathered.json,不许再往里加)。写注册那天的日期。
   */
  addedAt?: string;
  /**
   * 这张卡吃不吃通用的「卡片大小」滑杆。
   *
   * 满屏布局卡(素材墙/录屏运镜/人物落位框这类)的坐标要和口播小窗严格对齐,
   * 整卡缩放会把对齐关系搞坏,所以它们**故意**不吃 --hud-scale。
   * 但面板过去照样把滑杆画出来 —— 拖了没反应,只能靠人肉发现(2026-09-04 就撞上过)。
   *
   * 写 false = 面板不再显示那根滑杆(这张卡本来就该用自己的尺寸参数)。
   * 不写 = 默认吃,`npm run check:offsets` 会去 CSS 里核实是不是真的接了。
   */
  scalable?: boolean;
  /**
   * 口播窗此刻落在哪(画布坐标)—— 给「口播窗会随时间挪位置」的满屏运镜卡用。
   * 画布预览按它把舞台上那条真口播挪过去;卡片导出时自己用同一个函数画口播窗,
   * 预览和成片就是同一个位置。返回 null = 这一刻口播不出镜。
   * 返回 undefined = 这一刻卡不接管口播,人像照常(小头像开关关着、还没到出现的时候)。
   * mask / opacity / rot / focus 是可选的外形:遮罩、透明度、旋转角、人像取景点。
   * elapsed 是距卡片 start 的秒数,total 是卡片时长。
   * 不写 = 画布按老办法处理(PIP_KINDS 里点名的卡),和以前一样。
   */
  pipAt?: (
    params: Record<string, unknown>,
    ratio: "h" | "v" | "4:3",
    elapsed: number,
    total: number,
    /** false = 单卡预览,没有时间轴:返回停稳的位置 */
    timed?: boolean,
    /** 动画速度（全局 × 本卡），与本卡动效共用。 */
    speed?: number,
  ) => {
    x: number; y: number; w: number; h: number; r: number | string; rot?: number; clip?: string;
    /** 人像取景点(object-position 的另一种写法,综艺运镜卡用) */
    focus?: string;
    /** 窗口遮罩和透明度,进退场动画用 */
    mask?: string; opacity?: number;
    /** 人物在窗口里的取景(object-position),预览和导出同一份 */
    pos?: string;
    /** 这一刻人是整屏的、垫在卡下面(卡还没盖严或已开始退场) */
    view?: string; under?: boolean;
  } | null | undefined;
  /** 有 pipAt 的卡这一刻要不要动口播。不写 = 一直要;返回 false = 这张卡这次不动人物(小头像这类开关卡关着时),画布照常放满屏口播,导出也不烤人 */
  pipWhen?: (params: Record<string, unknown>) => boolean;
  /** 运镜卡这一刻人占哪块(停稳的框,不含收放过程),同屏的内容卡据此让开。版式会随时间变的卡才需要 elapsed */
  camZoneAt?: (params: Record<string, unknown>, ratio: "h" | "v" | "4:3", elapsed: number) => { x: number; y: number; w: number; h: number };
  /** 这张卡大概落在画面哪几块,lint 查同屏相撞用。不写就不参加这项检查 */
  spotAt?: (params: Record<string, unknown>, ratio: "h" | "v" | "4:3") => SpotRect[];
  /** 常驻层会自己换的另一个位置:和内容卡相交时换过去。这里也压着,lint 才报同位 */
  spotAlt?: (params: Record<string, unknown>, ratio: "h" | "v" | "4:3") => SpotRect[];
  /** 常驻章节条占的一条:字幕和内容块都躲开它,withStyleDoc 读。常驻层自己不让 */
  barZone?: (params: Record<string, unknown>, ratio: "h" | "v" | "4:3") => { x: number; y: number; w: number; h: number } | null;
  /** 字幕卡占的底部一条,同屏的内容卡据此抬上去 */
  captionZone?: (params: Record<string, unknown>, ratio: "h" | "v" | "4:3") => { x: number; y: number; w: number; h: number };
  /**
   * 这块不肯让(例如贴底的尺子):字幕和同屏的卡躲开它。只在这张卡在场时生效。
   * scene.cam = 同屏有运镜窗,capH = 同屏字幕多高(没有是 0)。返回 null = 这回愿意让;follow = 块跟着卡一起躲运镜窗,字幕躲它躲完的地方
   */
  holdZone?: (params: Record<string, unknown>, ratio: "h" | "v" | "4:3", scene: { cam: boolean; capH: number }) => { x: number; y: number; w: number; h: number; follow?: boolean } | null;
  /** 内容块落定时占的地方(整张卡一起挪)。edge = 贴着哪条边伸进来,让开时不离开它。写了它 withStyleDoc 才会算 __move */
  blockZone?: (params: Record<string, unknown>, ratio: "h" | "v" | "4:3") => { x: number; y: number; w: number; h: number; edge?: "left" | "right" | "bottom" } | undefined;
  /**
   * 满屏/自管落位的卡不吃通用的「水平/垂直位置」(offsetX/offsetY)。
   * 写 false = 面板不显示这两根滑杆(拖了没反应比没有更糟;2026-10-11 滑杆扫描发现 7 张)。
   */
  movable?: boolean;
}
