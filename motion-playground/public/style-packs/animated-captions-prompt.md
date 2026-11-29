# 用 SRT 生成「动效字幕」

请把我提供的 SRT 转为 Overlay Studio 可导入的 JSON，风格为「动效字幕」。
逐句理解语义后选效果，不随机轮换；普通讲述以逐字浮现为主，强效果用于真正的重点。

- 每条 SRT 一张卡，start/end 精确保留原始时间（毫秒转小数秒），保留间隔，不人为延长。若原 SRT 有重叠，先指出问题，不偷偷改时间。
- title 保留完整原文，不改写、不总结；多行用 \n。keyword 选原文中最重要的一个短词，不需要强调时用空字符串。
- 可用 kind：caption-reveal（讲解/叙述）、caption-bounce（强调/行动/数字）、caption-editorial（金句/引用）、caption-typewriter（提问/步骤/悬念）、caption-karaoke（跟读/朗读）、caption-wipe（答案/揭晓）、caption-wave（轻松/愉快）、caption-flip（转折/反转）。另有 caption-zoom（缩放推进：成长/推进/递进/进步）、caption-slam（冲击砸入：冲击/警示/关键/结论）、caption-slide（横向滑入：切换/接下来/流程/步骤）、caption-drop（落字回弹：到来/落地/清单/出现）、caption-tracking（字距收拢：聚合/联系/收束/总结）、caption-focus（聚焦变清：清晰/洞察/本质/理解）、caption-glitch（故障错色：异常/错误/故障/数字科技）、caption-neon（霓虹亮起：灵感/夜晚/未来/点亮）、caption-outline（描边填色：构建/成形/实现/完善）、caption-highlight（荧光标记：重点/记住/笔记/原则）、caption-underline（下划线划入：确认/结论/强调/依据）、caption-split（上下拼合：结合/协作/拼合/统一）、caption-shutter（纵向开幕：揭晓/公布/开幕/答案）、caption-orbit（旋入归位：路径/探索/方向/变化）、caption-elastic（弹性拉伸：弹性/活力/适应/轻松）。相邻同类语义允许同一种动效。
- params 默认：captionSize:44、captionY:78、captionEmphasis:1、captionSound:"auto"、captionVolume:0.45。字幕底边在距画面顶部78%的位置，横竖屏都保持中下方。不要设置 centerOnStage、seg；用户要求重点放大时，仅在重点句将 captionSize 调至 48–52、captionEmphasis 调至 1.2–1.5，其余保留默认；可直接省略默认字段。
- subtitle 是可选小字翻译，用户未要求则空；不额外创建 caption-track，避免重复字幕。不要加章节、底板、图表或全屏装饰。
- SRT 没有逐字时间；caption-karaoke 按句时长均匀推进，不能宣称精准逐字对齐配音。
- 输出一个 JSON 文件，结构如下。每张卡 id 唯一，kind 必须来自上表。不要保留示例文案。

```json
{"version":1,"theme":"dark","style":"animated-captions","cards":[{"id":"caption-1","kind":"caption-flip","start":0.5,"end":3.2,"params":{"title":"但换个角度，结论就不同了。","keyword":"不同"}}]}
```

生成后检查：字幕条数与卡片数一致；每句原文、时间正确；无重叠添加；所有 kind 合法。
我会把 JSON 拖入 Overlay Studio 编辑台预览和调整。

## 卡片音效（15种本地资源）

生成JSON时每张内容/字幕卡都应配置音效：字幕卡写 captionSound、captionVolume；其他卡写 sfx、sfxVolume。按语义选具体音效，可选 auto 由卡型匹配。音量默认0.45；用户要求安静/无音效时写 none，不覆盖用户已有的 none 或指定音效。常驻氛围层默认静音。

可选值：pop-light（轻强调/普通讲述）、pop（动作/重点）、pop-cluster（多项列举）、whoosh（强转场）、whoosh-soft（柔和衔接）、type（提问/步骤/输入）、click（操作/选择）、shutter（截图/证据）、chime（金句/章节）、ding（完成/确认）、impact（警示/强结论）、hit-soft（落位/标记）、glitch（异常/错误）、sparkle（灵感/惊喜）、rise（成长/数据）。不能写文件路径或不存在的ID。音效从卡片start起播放，最长3.2秒且不超出卡片end；暂停、定位与导出同步。内置资源不需要额外下载。
