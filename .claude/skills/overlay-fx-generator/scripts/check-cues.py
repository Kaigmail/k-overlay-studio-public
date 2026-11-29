#!/usr/bin/env python3
"""卡点校验 + 溯源校验:overlay JSON 对 SRT 的两道机械检查。

用法:  python3 check-cues.py <字幕.srt> <overlay.json> [--words 词时间.json]

有可靠词时间时带 --words(词时间.json 由 word-times.py 生成)。
估算的词或缺少词时间时按句级检查，并标记未核准范围。

**第零道 · 落点对词**(只有带 --words 才跑):卡上写的 cue / itemCues,这张卡的落点
(落定、写完、亮出那一刻,不是卡开始那一刻;卡渲染时自己写的,scripts/cues.ts land 读出来)
和这个词的真实开口秒差多少。差超过 TOL_LAND 算错。

**第一道 · 卡点**:每个点亮时刻/进场时刻是不是落在 SRT 的真实开口秒上。
  lint 查不出这个 —— 它只知道时间有没有越界,不知道 3.65s 这个卡点
  对应的到底是不是那句话开口的那一刻。

**第二道 · 溯源**:卡上的中文,在不在这张卡自己时间窗内的原话里。
  第一道有个抓不到的盲区:把第 121 条的起点当成第 120 条的,新位置**也是**
  一个真实开口秒,卡点检查照样放行,但整段动效已经晚了一句。只有回头对
  "这张卡上的字是不是这段时间口播说的话"才抓得住。这就是溯源铁律的机械版。

〔2026-08-20 8月20日期:方法一/方法二整体晚 2.17s,第一道放行、第二道抓到〕
"""
import json, re, shutil, subprocess, sys
from pathlib import Path

from srt_cues import parse_srt

TOL_TIMES = 0.35   # 板内行/步骤点亮:必须精确踩开口
TOL_START = 0.60   # 段头/独立卡进场:允许提前一点起手
TOL_LAND = 0.15    # 落点对词:识别的时间本身有约 0.1 秒的误差,再严没有意义

def norm(s):
    return "".join(c for c in s.lower() if c.isalnum())


def word_time(chars, word, near, not_before=float("-inf")):
    """这个词在 near 附近第几秒开口。规则和 scripts/card-landing.ts 的 wordTime 一样"""
    w = norm(word)
    all_text = "".join(x["c"].lower() for x in chars)
    best, i = (None, False), all_text.find(w) if w else -1
    while i >= 0:
        at = chars[i]["t"]
        if at >= not_before and (best[0] is None or abs(at - near) < abs(best[0] - near)):
            best = at, any(x.get("est") for x in chars[i:i+len(w)])
        i = all_text.find(w, i + 1)
    return best


def read_landings(json_path):
    """落点卡自己算,这里只读。工具跑不了时返回 None,不猜"""
    tool = Path(__file__).resolve().parents[4] / "motion-playground"
    try:
        out = subprocess.run([shutil.which("node") or "node", "node_modules/tsx/dist/cli.mjs", "--tsconfig", "tsconfig.app.json", "scripts/cues.ts", "land", str(Path(json_path).resolve())],
                             cwd=tool, capture_output=True, encoding="utf-8", check=True).stdout
        return {c["id"]: c for c in json.loads(out)}
    except (OSError, subprocess.CalledProcessError, ValueError):
        return None


def check_landings(doc, chars, lands):
    """第零道。返回错误数和已成功测到词级差值的逐条落点。"""
    bad, checked, errs, free = 0, 0, [], []
    checked_items = set()
    for c in doc["cards"]:
        got = lands.get(c["id"]) or {}
        if c.get("itemCues"):
            words = [x.strip() for x in str(c["itemCues"]).split("|")]
            prev = float("-inf")
            for i, w in enumerate(words):
                if not w:
                    continue
                at, estimated = word_time(chars, w, c["start"] + 1, prev)
                if estimated:
                    print(f"⚠ {c['id']} 第{i+1}条「{w}」只有估算词时间，按句级检查")
                    prev = at
                    continue
                items = got.get("items") or []
                if at is None or i >= len(items):
                    bad += 1
                    print(f"✗ {c['id']:8s} {c['kind']:14s} 第{i+1}条:" + (f"口播里找不到「{w}」" if at is None else "这张卡没有这一条的落点"))
                    continue
                prev = at
                checked += 1
                checked_items.add((c["id"], i))
                errs.append(abs(items[i] - at))
                if abs(items[i] - at) > TOL_LAND:
                    bad += 1
                    print(f"✗ {c['id']:8s} {c['kind']:14s} 第{i+1}条「{w}」落点 {items[i]:7.2f}s,词在 {at:7.2f}s(差{items[i]-at:+.2f})")
        elif c.get("cue"):
            at, estimated = word_time(chars, c["cue"], c["start"] + 1)
            land, items = got.get("land") or [], got.get("items") or []
            k = c.get("cueLand") or 0
            if k >= len(land):
                land = items
            if estimated:
                print(f"⚠ {c['id']}「{c['cue']}」只有估算词时间，按句级检查")
            elif at is None or k >= len(land):
                bad += 1
                print(f"✗ {c['id']:8s} {c['kind']:14s} " + (f"口播里找不到「{c['cue']}」" if at is None else "这张卡没写落点"))
            else:
                checked += 1
                errs.append(abs(land[k] - at))
                if abs(land[k] - at) > TOL_LAND:
                    bad += 1
                    print(f"✗ {c['id']:8s} {c['kind']:14s} 「{c['cue']}」落点 {land[k]:7.2f}s,词在 {at:7.2f}s(差{land[k]-at:+.2f})")
        elif not c.get("atCues") and (got.get("land") or got.get("items")) and not c["kind"].startswith("caption"):
            free.append(c["id"])
        for a in c.get("atCues") or []:
            at, estimated = word_time(chars, a["word"], (c["start"] + c["end"]) / 2)
            if estimated:
                print(f"⚠ {c['id']} {a['param']}「{a['word']}」只有估算词时间，按句级检查")
                continue
            land = got.get("land") or []
            k = a.get("land") or 0
            if at is None or k >= len(land):
                bad += 1
                print(f"✗ {c['id']:8s} {c['kind']:14s} " + (f"口播里找不到「{a['word']}」" if at is None else f"没有第 {k+1} 个落点"))
                continue
            checked += 1
            errs.append(abs(land[k] - at))
            if abs(land[k] - at) > TOL_LAND:
                bad += 1
                print(f"✗ {c['id']:8s} {c['kind']:14s} {a['param']}「{a['word']}」落点 {land[k]:7.2f}s,词在 {at:7.2f}s(差{land[k]-at:+.2f})")
    if errs:
        print(f"[0/2] 落点对词  {checked} 处,最大差 {max(errs):.2f}s,平均差 {sum(errs)/len(errs):.2f}s" + ("  ✅" if not bad else f"  ❌ {bad} 处超过 {TOL_LAND}s"))
    else:
        print("[0/2] 落点对词  ⚠️ 没有可核准的词级落点")
    if free:
        print(f"      没写 cue 的卡(未核准,常驻层和运镜可以不写):{', '.join(free)}")
    return bad, checked_items


def main(srt_path, json_path, words_path=None):
    cues = parse_srt(srt_path)
    starts = [c[0] for c in cues]
    text = {c[0]: c[2] for c in cues}
    def near(t, tol):
        best = min(starts, key=lambda s: abs(s - t))
        return abs(best - t) <= tol, best, text[best]

    def locate(item, a, b):
        """这条文字在 [a,b] 附近第几秒说出口:按字数在字幕条里插值,找不到返回 None"""
        grams = [run[i:i+2] for run in re.findall(r'[\u4e00-\u9fff]{2,}', item) for i in range(len(run)-1)]
        best, hits = None, 0
        for s, e, txt in cues:
            if e < a - 1 or s > b + 1: continue
            found = [txt.find(g) for g in grams if g in txt]
            # 命中字最多的那条字幕才是这句,不被「的时」这种碎词带到前面去
            if len(found) > hits:
                hits, best = len(found), s + (e - s) * min(found) / max(1, len(txt))
        return best

    def item_names(c):
        return [x.split(',')[0].split('，')[0].strip()
                for x in str((c.get('params') or {}).get('items') or '').split('|') if x.strip()]

    doc = json.load(open(json_path, encoding='utf-8-sig'))
    bad = 0
    chars, lands, checked_items = [], None, set()
    if words_path:
        try:
            chars = json.loads(Path(words_path).read_text(encoding="utf-8-sig")).get("chars", [])
        except (OSError, ValueError):
            print("无法读取词时间，按句级检查")
        if any(not x.get("est") for x in chars):
            lands = read_landings(json_path)
    if lands is not None:
        bad, checked_items = check_landings(doc, chars, lands)
    else:
        print("⚠️ 卡点未核准:没有逐字时间,下面只和字幕整句开口比,一句里的词差多少看不出来。"
              "当前为句级精度。取得可靠词时间并确认落点工具可用后可复核。\n")
    for c in doc['cards']:
        tl = c.get('params', {}).get('times')
        if not tl: continue
        names = item_names(c)
        slots = re.split(r'[|,，]', str(tl))
        if names and len(slots) != len(names) and c['kind'] != 'scrap-strike':  # 划掉重写的 times 是「开始划|写新说法」,不按条
            bad += 1
            print(f"✗ {c['id']:8s} {c['kind']:12s} times 写了 {len(slots)} 个,items 有 {len(names)} 条")
        for i, v in enumerate(slots):
            if (c["id"], i) in checked_items: continue  # 已按词级核准
            v = v.strip()
            if not v: continue
            at = c['start'] + float(v)
            ok, cue, txt = near(at, TOL_TIMES)
            # 一句话里说几条:开口秒对不上时,看这条的字实际在第几秒说出口
            said = locate(names[i], c['start'], c['end']) if i < len(names) else None
            if said is not None:
                ok = abs(at - said) <= 1.0
                if not ok: cue, txt = said, names[i]
            if not ok:
                bad += 1
                print(f"✗ {c['id']:8s} {c['kind']:12s} 第{i+1}个点亮 {at:7.2f}s  "
                      f"最近开口 {cue:7.2f}s(差{at-cue:+.2f}) 「{txt}」")

    # 没填 times、靠 startAt/gap(或 tickAt/tickGap)等距的列表:算出每条的时刻,和口播差太多就提醒换成 times
    drift = 0
    for c in doc['cards']:
        p = c.get('params') or {}
        if p.get('times') or not ('gap' in p or 'tickGap' in p): continue
        names = item_names(c)
        first, step = (p.get('tickAt'), p.get('tickGap')) if p.get('tickAt') else (p.get('startAt', 0), p.get('gap'))
        if step is None: continue
        for i, name in enumerate(names):
            said = locate(name, c['start'], c['end'])
            if said is None: continue
            at = c['start'] + float(first or 0) + i * float(step)
            if abs(at - said) > 1.2:
                drift += 1
                print(f"~ {c['id']:8s} {c['kind']:12s} 第{i+1}条「{name}」等距算出 {at:7.2f}s,口播在 {said:7.2f}s(差{at-said:+.2f}) —— 改用 times")
    if drift:
        print(f"   ⚠️ {drift} 条等距节奏对不上口播(提醒,人判)")

    ANCHORED = ("section-head", "duo-title", "stat-proof", "quote-cite", "char-assemble",
                "hand-lift", "screen-demo", "demo-tour", "cam-pan", "icon-veto", "strike-flip")
    # 专业风没有段头,内容卡和运镜卡的起点都要落在开口秒上;字幕和常驻层全程挂着,不算
    PRO_FLOATING = ("pro-sub", "pro-subbar", "pro-subfocus", "pro-sectionbar", "pro-topic", "pro-progress")
    def anchored(kind):
        return kind in ANCHORED or (kind.startswith("pro-") and kind not in PRO_FLOATING)
    for c in doc['cards']:
        if not anchored(c['kind']): continue
        ok, cue, txt = near(c['start'], TOL_START)
        if not ok:
            bad += 1
            print(f"✗ {c['id']:8s} {c['kind']:12s} start {c['start']:7.2f}s  "
                  f"最近开口 {cue:7.2f}s(差{c['start']-cue:+.2f}) 「{txt}」")

    print("\n[1/2] 卡点  " + ("✅ 全部落在 SRT 真实开口秒上" if bad == 0
          else f"❌ {bad} 处对不上,回去核时间码"))

    # ── 第二道:溯源。卡上的中文,该能在这张卡时间窗内的原话里找到出处 ──
    # 只查中文二字词;英文小标/mono 标签/图标名/红章 EN 本来就不是原话,跳过。
    NOT_SPEECH = {"theme", "en", "kicker", "footEn", "subEn", "tag", "scene", "bullet",
                  "position", "accent", "bg", "mode", "size", "icon", "style", "motion",
                  "chapters", "videoSrc", "img1", "img2", "img3", "imgSrc", "stops",
                  "leftIcon", "rightIcon", "avatar", "source", "src", "chipShape", "chipDeco"}
    CJK = re.compile(r'[\u4e00-\u9fff]{2,}')
    def spoken(a, b):
        return "".join(c[2] for c in cues if c[1] > a and c[0] < b)

    weak = []
    for c in doc['cards']:
        if c['kind'] in ("chapter-bar", "caption-track", "ambient-wash", "glass-pane",
                         "frost-screen", "light-sweep"):
            continue
        said = spoken(c['start'], c['end'])
        if not said:
            continue
        grams, hit = 0, 0
        for k, v in (c.get('params') or {}).items():
            if k in NOT_SPEECH or not isinstance(v, str):
                continue
            for run in CJK.findall(v):
                for i in range(len(run) - 1):
                    g = run[i:i+2]
                    grams += 1
                    if g in said:
                        hit += 1
        if grams >= 6:
            ratio = hit / grams
            if ratio < 0.5:
                shown = " / ".join(
                    v for k, v in (c.get('params') or {}).items()
                    if k not in NOT_SPEECH and isinstance(v, str) and CJK.search(v))
                weak.append((ratio, c['start'], c, grams, hit, shown[:120], said[:120]))

    weak.sort(key=lambda row: (row[0], row[1]))
    for ratio, _, c, grams, hit, shown, said_s in weak:
        print(f"\n~ {c['id']} ({c['kind']}) {c['start']:.2f}–{c['end']:.2f}s  "
              f"命中 {hit}/{grams} = {ratio:.0%}")
        print(f"    卡上写的:{shown}")
        print(f"    这段原话:{said_s}")
    if weak:
        print(f"\n[2/2] 溯源  ⚠️ {len(weak)} 张需人判 —— 段头/金句是提炼,命中率天然低,"
              f"不一定是错;\n            但凡卡上出现原话里**没有**的词组,就要查是不是从隔壁段借来的。")
    else:
        print("\n[2/2] 溯源  ✅ 每张卡的字都能在自己时间窗的原话里找到出处")

    return 1 if bad else 0

if __name__ == '__main__':
    args = sys.argv[1:]
    words = None
    if "--words" in args:
        i = args.index("--words")
        words = args[i + 1]
        del args[i:i + 2]
    if len(args) != 2:
        print(__doc__); sys.exit(2)
    sys.exit(main(args[0], args[1], words))
