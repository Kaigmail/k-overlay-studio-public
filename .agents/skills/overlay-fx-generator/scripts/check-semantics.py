"""语义闸门:查 lint 和 check-cues 都查不到的那一类错。

用法:  python3 check-semantics.py <overlay.json> [分段脚本.md]

三道检查各管一段:

  lint             时间越界 / 占位文案 / 底板叠层     —— 工程正确性
  check-cues       卡点有没有踩在字幕真实开口秒上     —— 时间正确性
  check-semantics  说明书里写了、但编排时没执行的规则 —— 语义正确性

最后一类最容易漏:规则齐全、也读过,照样会漏。所以做成闸门。

八条规则:
  1 段头复述     段头和同段内容卡在说同一句话(提纲板除外,那是导航)
  2 零素材       全片没有一处真素材,也没留占位
  3 缺单位       点阵/格子类卡没说明「一格代表多少」
  4 比例无出处   纯视觉的条长/占比,卡上找不到它的依据
  5 段头无编号   并列的第 N 点没有 num 编号
  6 缺关系字段   分段脚本里没记关系类型(集合/流程/对照…)
  7 段头不在首位 seg 组的第一张不是段头,标题会被挤下去且跟着板往下掉
  8 关系对不上   段上标的关系(集合/对照/举证…)和板上的行型不匹配

规则 1 和 4 经过校准:成品里存在合理例外,所以只报「人判」不报「必须修」。
"""
import json, re, sys, os

CJK = re.compile(r'[一-鿿]{2,}')
RESIDENT = {"chapter-bar", "caption-track", "glass-pane", "ambient-wash",
            "frost-screen", "light-sweep", "dust-field", "letter-glitch"}
# 成套风格没有 section-head,段头走自己的章节卡
HEADS = {"section-head", "duo-title", "stroke-title", "scrap-chapterstrip", "scrap-chapter", "scrap-tear"}
# 成套风格的素材位都叫 img / img1…,这些卡没写这个键也是留了空图位(卡上是字条或「待放素材」)
MEDIA_SLOT_KINDS = {"scrap-clip": "img", "scrap-frame": "img", "scrap-band": "img", "scrap-wall": "img1", "scrap-polaroid": "img", "scrap-album": "img1"}

# 不是"卡面口播文案"的字段:英文小标、图标名、路径、枚举值
NOT_COPY = {
    "en","kicker","kickerEn","kickerZh","footEn","subEn","solveEn","punchEn","libEn","aEn","bEn",
    "headEn","titleEn","captionEn","accent","accentA","accentB","position","side","bg","mode",
    "size","icon","solveIcon","leftIcon","rightIcon","stampIcon","newIcon","style","theme","src",
    "num","img1","img2","img3","img4","img5","img6","videoSrc","videoSrc2","videoSrc3","camSrc",
    "imgSrc","bImg","chapters","lines","tag","fill","look","layer","chipShape","chipDeco",
    "chip1Bg","shadow","source","avatar","tiles","clips","palette","origin","bullet","scene",
    "fit","aspect","layout","dimMode","progMode","progAccent","rowFx","winAspect","listSide",
}
ASSET_FIELDS = ("img","img1","img2","img3","img4","img5","img6","videoSrc","videoSrc2","videoSrc3",
                "camSrc","imgSrc","bImg","tiles","clips","leftIcon","rightIcon","stampIcon","src")
#    空着会画占位框的素材位。camSrc 留空 = 用全局口播,图标位留空 = 默认图标,都不算占位
SLOT_FIELDS = set(ASSET_FIELDS) - {"camSrc", "leftIcon", "rightIcon", "stampIcon"}

def is_asset_field(card, k, v):
    """section-head 的 src 是「来源行」文字(SOURCE·出处·日期),空着不算占位、有这个键也不算图位;
    只有填的是 / 开头的路径才按素材算(成品里有段头这么用过)。"""
    if k == "src" and card["kind"] == "section-head":
        return isinstance(v, str) and v.strip().startswith("/")
    return k in ASSET_FIELDS

def board_rows(card):
    """info-board 的行 → [(行型, [其余格])]。
    必须和 InfoBoard.tsx 的 parseRows 同一套切法:逐行 trim、丢空行、按 | 切、
    行型剥掉 `@倍数`(`bar@1.4`)。切法不一致就会假报。"""
    rows = (card.get("params") or {}).get("rows")
    if not isinstance(rows, str):
        return []
    out = []
    for ln in rows.split("\n"):
        ln = ln.strip()
        if not ln:
            continue
        cells = [s.strip() for s in ln.split("|")]
        out.append((cells[0].split("@", 1)[0].strip(), cells[1:]))
    return out

def copy_text(card):
    """这张卡上真正给观众读的中文。"""
    out = []
    for k, v in (card.get("params") or {}).items():
        if k in NOT_COPY or not isinstance(v, str):
            continue
        out.append(v)
    return " ".join(out)

def bigrams(text):
    s = set()
    for run in CJK.findall(text):
        for i in range(len(run) - 1):
            s.add(run[i:i+2])
    return s

def overlaps(a, b):
    return a["start"] < b["end"] and b["start"] < a["end"]

def main(json_path, script_path=None):
    doc = json.load(open(json_path, encoding="utf-8"))
    cards = doc.get("cards", [])
    content = [c for c in cards if c["kind"] not in RESIDENT]
    findings = []          # (级别, 规则名, 说明)

    # ── 规则 1:段头不许复述段内卡 ────────────────────────────────
    #    出处:SKILL.md【先分段,再配卡】——「段头不许复述段内卡」
    #    ⚠️ 已校准:「常驻提纲 ↔ 段头」是导航不是复读(像目录和章标题的关系),
    #    所以①跨 2 个以上段头的卡当提纲,跳过;②只报「人判」——成品里存在合理例外。
    heads_all = [c for c in cards if c["kind"] in HEADS]
    def is_outline(c):
        return sum(1 for h in heads_all if overlaps(c, h)) >= 2
    for h in heads_all:
        hg = bigrams(copy_text(h))
        if not hg:
            continue
        for c in content:
            if c is h or c["kind"] in HEADS or not overlaps(h, c) or is_outline(c):
                continue
            ov = hg & bigrams(copy_text(c))
            if len(ov) >= 2:
                findings.append(("提醒", "段头复述",
                    f"{h['id']}({h['kind']}) 和 {c['id']}({c['kind']}) 在说同一句:"
                    f"「{'、'.join(sorted(ov))}」—— 段头该往上走一层"))

    # ── 规则 2:一期不能一处真素材都没有 ──────────────────────────
    #    出处:SKILL.md【素材盘点】——真素材是「说服力」的主要来源
    #    ⚠️ 占位也算过了盘点:用户答「有,但还没拍/还没截」时,规定就是卡照排、图位留空。
    #    所以只有「既没真素材、也没留一处占位」才报错;全是占位只提醒补。
    #    占位有两种写法:带图位的卡把素材字段留空;info-board 写 `img||标注`(版式预设.md 证据板)。
    real, placeholder = [], []
    for c in cards:
        for k, v in (c.get("params") or {}).items():
            if not is_asset_field(c, k, v) or not isinstance(v, str):
                continue
            if v.strip().startswith("/"):
                real.append((c["id"], c["kind"], k))
            elif k in SLOT_FIELDS:
                placeholder.append((c["id"], c["kind"], k))
        for typ, cells in board_rows(c):
            if typ == "img":
                path = cells[0] if cells else ""
                (real if path.startswith("/") else placeholder).append((c["id"], c["kind"], "img行"))
    for c in cards:
        slot = MEDIA_SLOT_KINDS.get(c["kind"])
        if slot and slot not in (c.get("params") or {}):
            placeholder.append((c["id"], c["kind"], slot))
    non_logo = [r for r in real if "/logos/" not in str(r)]
    if not real and not placeholder:
        if "--no-media" in sys.argv:
            findings.append(("说明", "零素材", "用户确认这期没有素材(--no-media)"))
        else:
            findings.append(("错", "零素材",
                "全片没有一处素材,也没有留占位 —— 素材盘点这一步做了吗?确实没有素材就加 --no-media"))
    elif not real:
        findings.append(("提醒", "只有占位",
            f"全片 {len(placeholder)} 处素材位都还是占位,没有一处真素材 —— 素材到位后记得补进去"))
    elif not non_logo:
        findings.append(("提醒", "只有logo",
            f"真素材只有 {len(real)} 处而且全是 logo;录屏/截图/往期成片一处都没有"))
    if placeholder:
        findings.append(("说明", "占位",
            f"{len(placeholder)} 处留了占位(交付说明里要列清单):" +
            "、".join(f"{i}·{k}" for i, kd, k in placeholder[:6]) +
            ("…" if len(placeholder) > 6 else "")))

    # ── 规则 3:点阵/格子类卡必须先定义单位 ───────────────────────
    #    出处:连续场景编排.md 第 39 行「先定义全集与单位」
    #    ⚠️ 已校准:单位常常钉在段头而不是卡上(参考片就是这么做的),而「段头不许复述」
    #    又要求别写两遍 —— 所以查的是「同一时间窗里有没有」,不是「这张卡上有没有」。
    UNIT_WORDS = ("一格", "每格", "一个格", "一点代表", "每点", "一块代表", "一人代表")
    for c in cards:
        if c["kind"] != "dot-crowd":
            continue
        scope = [c] + [h for h in cards if h["kind"] in HEADS and overlaps(c, h)]
        allt = " ".join(str(v) for x in scope
                        for v in (x.get("params") or {}).values() if isinstance(v, str))
        if not any(w in allt for w in UNIT_WORDS):
            findings.append(("错", "缺单位",
                f"{c['id']}(dot-crowd)和它的段头都没写「一格/每格代表多少」—— "
                f"没有单位,面积变化只剩视觉大小,解释不了数量"))

    # ── 规则 4:比例数值要有出处 ─────────────────────────────────
    #    出处:连续场景编排.md「应拒绝:颜色装饰而无比例依据」
    #    做法:0-100 的比例参数,其数字要能在同卡文案里找到
    # 只查"条长/占比"这种纯视觉比例;不查 value 这类"口播报出来的数"
    PCT_KEYS = {"pctA", "pctB", "barAPct", "barBPct", "markPct", "pct"}
    for c in cards:
        p = c.get("params") or {}
        cand = []
        if c["kind"] == "dot-crowd" and isinstance(p.get("sub1"), str):
            parts = p["sub1"].split("|")          # 红条:强调|小注|0-100
            if len(parts) >= 3 and parts[2].strip().replace(".", "").isdigit():
                cand.append(("sub1 的条长", parts[2].strip(), "sub1"))
        for k in sorted(PCT_KEYS & set(p)):
            v = p[k]
            if isinstance(v, (int, float)) and 1 < float(v) <= 100:
                cand.append((k, str(int(v)) if float(v) == int(float(v)) else str(v), k))
        for label, num, own in cand:
            #    ⚠️ 已校准:口径常常就写在同一字段的小注里(如 sub1 的「占八成多 · 82% ≈ 66亿人」),
            #    所以自己这个字段里除了数值本身的其余部分也算依据,不能整段排除。
            same = str(p.get(own, ""))
            if own == "sub1":
                parts = same.split("|")
                same = "|".join(parts[:2])          # 名目 + 小注,不含末尾的条长数值
            others = " ".join([same] + [str(v) for kk, v in p.items()
                              if isinstance(v, str) and kk != own])
            if num not in others:
                findings.append(("提醒", "比例无出处",
                    f"{c['id']}({c['kind']}) 的 {label} = {num},这张卡上没有任何文字"
                    f"说明它从哪来 —— 是推算就把口径写进去,不是就别填"))

    # ── 规则 5:并列的第 N 点要编号同构 ──────────────────────────
    #    出处:SKILL.md【先分段,再配卡】——「并列的第 N 点必须同构」
    #    ⚠️ 已校准:段头本身按顺序推进时不需要编号(参考样片的段头也没有)。
    #    真正该编号的场景是「提纲板先列 N 条,后面逐条展开」—— 没有提纲板就不报。
    OUTLINE_KINDS = {"pin-board", "step-timeline", "checklist", "focus-takeover"}
    outlines = [c for c in cards if c["kind"] in OUTLINE_KINDS
                and len([x for x in str((c.get("params") or {}).get("items", "")).split("|") if x.strip()]) >= 3]
    heads = [c for c in cards if c["kind"] == "section-head"]
    numbered = [c for c in heads if str((c.get("params") or {}).get("num", "")).strip()]
    if outlines and len(heads) >= 3 and not numbered:
        findings.append(("提醒", "段头无编号",
            f"{outlines[0]['id']} 立了一块提纲({outlines[0]['kind']}),但后面 {len(heads)} 张段头"
            f"没有一张填 num 编号 —— 观众看不出「这是提纲里的第几条」"))

    # ── 规则 6:分段脚本里要记关系类型 ───────────────────────────
    #    出处:连续场景编排.md「先定关系,后定卡」
    REL = ("set_partition","nested_subset","sequence","causal_chain","parallel",
           "contrast_pair","total_to_unit","accumulation","evidence_for_claim",
           "关系类型","scene_id")
    if script_path and os.path.exists(script_path):
        txt = open(script_path, encoding="utf-8").read()
        if not any(r in txt for r in REL):
            findings.append(("错", "缺关系字段",
                f"分段脚本里没记任何关系类型 —— 「先定关系,后定卡」这一步跳过了。"
                f"涉及流程/对照/集合/多阶段变化的段落必须记"))
    elif script_path:
        findings.append(("说明", "找不到脚本", f"分段脚本不存在:{script_path}"))

    # ── 规则 7:seg 组的首成员必须是段头 ─────────────────────────
    #    同 seg 的卡按数组顺序(= start 顺序)竖排,首成员既是最上面那张、
    #    也是整组的拖拽把手。板的 start 若比段头早(常见于「板不空转」把 start
    #    提前 0.15s),段头就会被挤到板下面,而且板每长一行标题就往下掉一次。
    segs = {}
    for c in cards:
        if c.get("seg"):
            segs.setdefault(c["seg"], []).append(c)
    for name, members in segs.items():
        if not any(m["kind"] == "section-head" for m in members):
            continue
        if members[0]["kind"] != "section-head":
            findings.append(("错", "段头不在首位",
                f"seg「{name}」的首成员是 {members[0]['id']}({members[0]['kind']}) 而不是段头 —— "
                f"段头会被挤到下面,而且板每长一行标题就往下掉一次。"
                f"把段头的 start 提到不晚于组内任何一张,并让它在 JSON 数组里排最前"))


    # ── 规则 8:关系对不上板型 ───────────────────────────────────
    #    出处:版式预设.md 每个预设里**加粗**的那几条骨架条款。
    #
    #    只查观众「看不懂」的,不查「好不好看」——
    #    这是这条规则的边界,越界就把 AI 管死了(2026-09-11 用户本人的担心)。
    #      set_partition / nested_subset  没有带分母的行 → 观众不知道占多少
    #      total_to_unit                  没有总量+单位   → 「2500 格」不知道一格代表啥
    #      contrast_pair                  只有一边        → 一边不叫对比
    #      evidence_for_claim             没有素材位      → 说「你看这个截图」却没图
    #    流程 / 并列 / 因果**故意不查**:环节用 `tag` 还是 `line`,观众都看得懂,
    #    那是口味不是手艺,归 版式预设.md 建议,不归闸门。
    #
    #    关系写在卡上:"rel": "set_partition"(写在该段的段头卡上,管整个 seg)
    #    要破例:同一张卡再写 "relWhy": "为什么不按预设来" —— 写了就放行,
    #    但理由会原样打出来给人看。挡的是随手乱选,不是想清楚了另选。
    #    (沿用缓动检查的「登记豁免」路子;lintOff 是用户在 Studio 里亲手点的,
    #     AI 不许自己写,所以这里另起一个字段。)
    #    连续场景编排.md 里的九种关系,名字拼错要报;认识但不在 NEED 里的直接放行
    KNOWN = {"set_partition","nested_subset","sequence","causal_chain","parallel",
             "contrast_pair","total_to_unit","accumulation","evidence_for_claim"}
    NEED = {
        "set_partition":     (("dots", "ring", "bar"), "带分母的行(dots/ring/bar)", "观众没有分母,看不懂占多少"),
        "nested_subset":     (("dots", "ring", "bar"), "带分母的行(dots/ring/bar)", "观众没有分母,看不懂占多少"),
        "total_to_unit":     (("count",),              "总量+单位行(count)",        "不交代一格/一份代表多少,数字没有意义"),
        "contrast_pair":     (("compare", "shift", "strike", "vs"), "两边对照的行(compare/shift/strike/vs)", "只有一边,观众看不出在跟谁比"),
        #    举证 = 截图/录屏/**他人说法**,所以 quote 行也算(版式预设.md 证据板原话)
        "evidence_for_claim":(("img", "quote"),        "素材位或引述行(img/quote)", "说「你看这个截图」却没有图位也没引述,证据落空"),
    }
    #    板外也能满足骨架的卡型 —— 这几张卡本身就长着分母/两边/图位
    KIND_OK = {
        "dots": {"dot-crowd", "multiply-grid", "stack-share", "ring-metric"},
        "ring": {"ring-metric", "stack-share"},
        "bar":  {"rank-bars", "compare-bars", "stair-bars", "column-stack", "stack-share"},
        "count": {"metric-focus", "dot-crowd", "multiply-grid"},
        "compare": {"compare-split", "compare-bars", "scale-swap"},
        "shift": {"scale-swap"},
        #    icon-veto 是卡级的「划线反转」,和 strike 行一回事
        "strike": {"icon-veto", "punch-pill"}, "vs": {"compare-split"},
        "img":  set(),      # 见下:图位不数卡型,直接看这张卡上有没有真的素材字段
        "quote": {"quote-cite", "quote-lockup"},
    }
    for c in cards:
        rel = str(c.get("rel", "")).strip()
        if not rel:
            continue
        if rel not in KNOWN:
            findings.append(("提醒", "关系名不认识",
                f"{c['id']} 的 rel = 「{rel}」不在已知关系里 —— 拼错了,还是该往 版式预设.md 加一种?"))
            continue
        if rel not in NEED:
            continue                                   # 认识,但故意不查(流程/并列/因果)
        if c.get("seg") in segs:
            scope = segs[c["seg"]]                     # 写在段头上就管整段
        else:
            #    没用 seg 分组时按时间窗认段:和这张卡重叠超过一半(按两者中较短的算)的
            #    内容卡都算同一段。跨 2 个以上段头的常驻提纲不算(同规则 1)。
            #    不分左右:对照段常常就是左一块、右一块。
            def olen(a, b):
                return min(a["end"], b["end"]) - max(a["start"], b["start"])
            def dur(x):
                return x["end"] - x["start"]
            scope = [c] + [m for m in content if m is not c and not is_outline(m)
                           and olen(c, m) > 0 and olen(c, m) >= 0.5 * min(dur(c), dur(m))]
        have_kinds = {m["kind"] for m in scope}
        #    行型可以带放大倍数(`bar@1.4`),board_rows 和 InfoBoard.tsx 的 parseRows
        #    同一套解析剥掉,否则一写倍数就假报「关系对不上板型」。(2026-09-11 code-review 抓到)
        have_rows = {typ for m in scope for typ, _ in board_rows(m)}
        want, human, why = NEED[rel]
        #    "img" 特判:任何一张卡**长着**素材位就算有图位 —— 空着也算,
        #    因为素材盘点规定「还没截」的必须留空占位。看的是键在不在,不是值填没填;
        #    section-head 的 src(来源行文字)、camSrc(口播)、图标位不是证据图位,不算。
        #    维护「哪些卡型有图」等于维护第二份名单,一定会漂(2026-09-11 图标名单刚漂过)
        has_slot = any(k in SLOT_FIELDS and is_asset_field(m, k, v)
                       for m in scope for k, v in (m.get("params") or {}).items())
        ok = any((w == "img" and has_slot) or w in have_rows
                 or (have_kinds & KIND_OK.get(w, set())) for w in want)
        if ok:
            continue
        why_said = str(c.get("relWhy", "")).strip()
        if why_said:
            findings.append(("说明", "破例放行",
                f"{c['id']} 标了 {rel} 但没有{human},理由:「{why_said}」—— 放行,你自己看一眼对不对"))
        else:
            findings.append(("错", "关系对不上板型",
                f"{c['id']} 标的是 {rel},但这一段里找不到{human} —— {why}。"
                f"按 版式预设.md 补一行;确实不该有就在这张卡上写 relWhy 说明理由"))

    # ── 输出 ────────────────────────────────────────────────────
    order = {"错": 0, "提醒": 1, "说明": 2}
    findings.sort(key=lambda f: order[f[0]])
    print(f"🔎 语义闸门:{os.path.basename(json_path)} · {len(cards)} 张卡"
          f"(内容卡 {len(content)})\n")
    if not findings:
        print("  ✅ 八条规则全过")
    for lvl, rule, msg in findings:
        mark = {"错": "❌", "提醒": "⚠️ ", "说明": "ℹ️ "}[lvl]
        print(f"  {mark} [{rule}] {msg}")
    hard = sum(1 for f in findings if f[0] == "错")
    print(f"\n共 {hard} 个必须修、"
          f"{sum(1 for f in findings if f[0]=='提醒')} 个人判、"
          f"{sum(1 for f in findings if f[0]=='说明')} 条说明")
    return 1 if hard else 0

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(2)
    sys.exit(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None))
