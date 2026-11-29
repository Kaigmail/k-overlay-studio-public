#!/usr/bin/env python3
"""读一份 SRT,给「用哪个编排模板」出推荐 + 字幕原句依据。

用法:python3 recommend-template.py <字幕.srt>

只是给模型推荐时的依据,不替用户做决定:
- 动画分段型光看字幕判断不了(要看有没有每条的 auto-motion 动画),命中规则并列时一律提示要问素材;
- 录屏有没有也要问:发布型 / 教程型的「谁扛信息」取决于有没有真录屏。
判断顺序和信号表的说明写在 ../编排模板.md「从 SRT 推荐模板」。
"""
import re, sys

SIGNALS = {
    "教程演示型": r"点击|点一下|点这里|打开|输入|粘贴|复制|选中|拖到|按住|下一步|第[一二三四五六七八九十\d]步|接下来我们|然后我们|演示一下|操作|设置|安装|运行|跑一下|配置|新建",
    "产品发布型": r"开源|发布|上线|免费|领取|评论区|私信|链接|GitHub|下载|新功能|我做了|做了一个|推出|版本|更新了|一键",
    "观点分析型": r"为什么|我认为|我觉得|本质|原因|数据|百分之|%|增长|复盘|趋势|行业|问题是|结论|判断|其实|说明了",
    "概念框架型": r"框架|模型|象限|维度|坐标|分成|两种|三种|四种|层次|光谱|矩阵|定义|概念|分类",
}
ENUM = r"第[一二三四五六七八九十\d]+(?!步)(?:点|条|个|呢|，|,|是|就|\s)|首先|其次|最后一点"
RULE = r"规则|原则|边界|方法|不要|别用|要用|千万"
TURN = r"以前|之前|原来|每次都|痛点|太麻烦|很麻烦|现在只要|现在我|不用再"


def load(path):
    cues = []
    for block in open(path, encoding="utf-8-sig").read().strip().split("\n\n"):
        lines = block.strip().split("\n")
        if len(lines) < 3 or "-->" not in lines[1]:
            continue
        a = lines[1].split("-->")[0].strip()
        h, m, s = a.split(":")
        t = int(h) * 3600 + int(m) * 60 + float(s.replace(",", "."))
        cues.append((t, "".join(lines[2:]).strip()))
    return cues


def mmss(t):
    return f"{int(t // 60)}:{int(t % 60):02d}"


def main():
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(1)
    cues = load(sys.argv[1])
    if not cues:
        print("没读到字幕"); sys.exit(1)
    dur_min = max(1 / 60, (cues[-1][0] + 2) / 60)

    hits = {}
    for name, pat in SIGNALS.items():
        hits[name] = [(t, x) for t, x in cues if re.search(pat, x, re.I)]
    enum = [(t, x) for t, x in cues if re.search(ENUM, x)]
    rules = [(t, x) for t, x in cues if re.search(RULE, x)]
    turns = [(t, x) for t, x in cues if re.search(TURN, x)]
    rate = {k: len(v) / dur_min for k, v in hits.items()}

    # 判断顺序(和 编排模板.md 一致)
    ask = []
    step_like = sum(1 for _, x in hits["教程演示型"] if re.search(r"第[一二三四五六七八九十\d]步|下一步|点击|点这里|打开|输入", x))
    if rate["教程演示型"] >= 3 and step_like >= 3:
        pick, why = "教程演示型", "操作动词密集,有「第几步 / 点这里」这类手把手指令"
        ask.append("这期有没有完整录屏?哪几段是录屏主导?")
    elif len(hits["产品发布型"]) >= 3 and turns:
        pick, why = "产品发布型", "有发布 / 领取类说法,且有「以前…现在…」的痛点转折"
        ask.append("开场有没有「你做的 vs 别人做的」对比素材?演示段有没有真录屏?")
    elif len(enum) >= 3 and rules:
        pick, why = "动画分段型 或 观点分析型(要问素材)", f"用「第一 / 第二 / 第三…」并列讲了 {len(enum)} 处,内容是规则 / 方法"
        ask.append("后面几条有没有对应的 auto-motion 全屏动画?有 → 动画分段型;没有 → 观点分析型")
    elif rate["概念框架型"] >= 2 and len(enum) < 3:
        pick, why = "概念框架型", "框架 / 维度 / 分类词多,并列编号少,像是一个框架讲到底"
        ask.append("有没有一张能装下核心的框架图(象限 / 坐标 / 分层)?")
    else:
        pick, why = "观点分析型", "以判断和论证为主,没有明显的操作指令或发布动作"
        ask.append("有没有数据截图 / 证据素材可以背书?")

    print(f"字幕 {len(cues)} 条 · 约 {dur_min:.1f} 分钟")
    print("\n信号(每分钟命中句数):")
    for k in SIGNALS:
        print(f"  {k:6s} {rate[k]:4.1f}")
    print(f"  并列编号 {len(enum)} 处 · 规则词 {len(rules)} 处 · 痛点转折 {len(turns)} 处")
    print(f"\n推荐:{pick}\n理由:{why}")
    evidence = {"教程演示型": hits["教程演示型"], "产品发布型": hits["产品发布型"] + turns,
                "概念框架型": hits["概念框架型"], "观点分析型": hits["观点分析型"]}.get(pick.split(" ")[0], enum + rules)
    seen = set(); shown = 0
    print("字幕原句:")
    for t, x in sorted(evidence, key=lambda z: z[0]):
        if x in seen: continue
        seen.add(x); print(f"  [{mmss(t)}] {x}"); shown += 1
        if shown >= 4: break
    print("\n要问用户:")
    for q in ask:
        print(f"  - {q}")


if __name__ == "__main__":
    main()
