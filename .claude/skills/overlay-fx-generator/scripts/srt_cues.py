"""卡点检查和逐字对齐共用的 SRT 读取。"""

import re
from pathlib import Path


TIMESTAMP = r"(\d+):(\d+):(\d+)[,.](\d+)"
TIMING_ROW = re.compile(rf"\s*{TIMESTAMP}\s*-->\s*{TIMESTAMP}\s*")


def seconds(parts):
    hours, minutes, whole_seconds, milliseconds = map(int, parts)
    return hours * 3600 + minutes * 60 + whole_seconds + milliseconds / 1000


def parse_srt(path):
    text = Path(path).read_text(encoding="utf-8-sig")
    cues = []
    for block in re.split(r"\n\s*\n", text):
        rows = block.splitlines()
        for i, row in enumerate(rows):
            timing = TIMING_ROW.fullmatch(row)
            if timing is None:
                continue
            body = " ".join(line for line in rows[i + 1:] if line.strip()).strip()
            if body:
                parts = timing.groups()
                cues.append((seconds(parts[:4]), seconds(parts[4:]), body))
            break
    if not cues:
        raise SystemExit(f"字幕没有可读时间码和正文：{path}")
    return sorted(cues, key=lambda cue: cue[0])
