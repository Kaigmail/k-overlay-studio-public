#!/usr/bin/env python3
"""逐字时间:每个字是第几秒说出口的。卡点全靠它,有视频就必须先跑。

SRT 只有整句的起止,按字数平均分会差 0.5–1.5 秒。

整期(编排前必跑,写出 词时间.json,check-cues --words 用它校验):
  python3 word-times.py 视频.mp4 --srt 字幕.srt --out 词时间.json [--model large-v3]
  识别出的字对齐回字幕原文,字幕里每个字都有时间;对不上的字按前后插值,标 "est": true。
  结果是整条视频里的绝对秒。

查一小段(看一眼,不落盘):
  python3 word-times.py 视频.mp4 起秒 止秒 [--model large-v3]

依赖 PATH 上的本机 Whisper 和 FFmpeg。large-v3 准但慢(3 分钟视频约十几分钟),赶时间用 small。
"""
import difflib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from srt_cues import parse_srt


def transcribe(src, model, t0=None, t1=None):
    ffmpeg = shutil.which("ffmpeg")
    whisper = shutil.which("whisper")
    if not ffmpeg or not whisper:
        raise SystemExit("缺少本机 FFmpeg 或 Whisper。请使用句级对齐，并记录精度。")
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "clip.wav"
        cut = ["-ss", str(t0), "-t", str(t1 - t0)] if t0 is not None else []
        subprocess.run([ffmpeg, "-loglevel", "error", "-y", *cut, "-i", src, "-ac", "1", "-ar", "16000", str(wav)], check=True)
        subprocess.run([whisper, str(wav), "--model", model, "--language", "zh", "--word_timestamps", "True",
                        "--output_format", "json", "--output_dir", tmp, "--fp16", "False"],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return json.loads((Path(tmp) / "clip.json").read_text(encoding="utf-8"))


def is_spoken(c):
    return c.isalnum()


def heard_chars(data):
    """识别结果拆成单字:一个词多个字时,词的时长按字平分"""
    out = []
    for seg in data["segments"]:
        for w in seg.get("words", []):
            chars = [c for c in w["word"] if is_spoken(c)]
            for i, c in enumerate(chars):
                step = (w["end"] - w["start"]) / len(chars)
                out.append((c.lower(), w["start"] + i * step, w["start"] + (i + 1) * step))
    return out


def align(cues, heard):
    """字幕的每个字配上识别时间。对不上的字插值,并夹在这条字幕的起止之内"""
    chars = [{"c": c, "cue": i} for i, (_, _, txt) in enumerate(cues) for c in txt if is_spoken(c)]
    sm = difflib.SequenceMatcher(None, [x["c"].lower() for x in chars], [h[0] for h in heard], autojunk=False)
    for m in sm.get_matching_blocks():
        for k in range(m.size):
            h = heard[m.b + k]
            chars[m.a + k].update(t=round(h[1], 3), e=round(h[2], 3))
    known = [i for i, x in enumerate(chars) if "t" in x]
    for i, x in enumerate(chars):
        if "t" in x:
            continue
        a, b, _ = cues[x["cue"]]
        prev = max((k for k in known if k < i), default=None)
        nxt = min((k for k in known if k > i), default=None)
        if prev is not None and nxt is not None:
            t = chars[prev]["t"] + (chars[nxt]["t"] - chars[prev]["t"]) * (i - prev) / (nxt - prev)
        else:
            t = a
        x.update(t=round(min(max(t, a), b), 3), est=True)
    return chars


def main(argv):
    model = argv[argv.index("--model") + 1] if "--model" in argv else "large-v3"
    if "--srt" in argv:
        src, srt, out = argv[1], argv[argv.index("--srt") + 1], argv[argv.index("--out") + 1]
        cues = parse_srt(srt)
        chars = align(cues, heard_chars(transcribe(src, model)))
        est = sum(1 for x in chars if x.get("est"))
        Path(out).write_text(json.dumps({
            "source": Path(src).name, "srt": Path(srt).name, "model": model,
            "cues": [{"start": a, "end": b, "text": t} for a, b, t in cues],
            "chars": chars,
        }, ensure_ascii=False, indent=0), encoding="utf-8")
        print(f"写好 {out}:{len(chars)} 字,其中 {est} 字没对上识别结果、按前后插值({est / max(1, len(chars)):.0%})")
        if est / max(1, len(chars)) > 0.2:
            print("⚠️ 超过两成的字没对上,字幕和这条视频可能不是同一版,先核对再用")
        return 0
    if len(argv) < 4:
        sys.exit(__doc__)
    t0, t1 = float(argv[2]), float(argv[3])
    for seg in transcribe(argv[1], model, t0, t1)["segments"]:
        print("  ".join(f"{w['word'].strip()}@{w['start'] + t0:.2f}" for w in seg.get("words", [])))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
