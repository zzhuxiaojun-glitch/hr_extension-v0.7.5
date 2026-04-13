#!/usr/bin/env python3
"""
从 CHANGELOG.md 提取指定版本的 section。

Usage:
    python3 scripts/extract-changelog-section.py v0.6.3
    python3 scripts/extract-changelog-section.py 0.6.3       # 自动加 v 前缀
    python3 scripts/extract-changelog-section.py v0.6.3 --file CHANGELOG.md

Behavior:
    - 匹配 `## v<version>` 或 `## <version>` 的 section
    - 提取该 section 到下一个 `## ` 之前（或 EOF）的内容
    - trim 前后空白
    - 找不到时 exit 1 + stderr 提示

用于:
    1. CI release job 生成 GitLab Release description（替代硬编码套话）
    2. 本地 one-shot 脚本回填老 release 的描述
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path


def extract_section(changelog_text: str, version: str) -> str | None:
    """
    Extract the markdown section for `## v{version}` or `## {version}` until the
    next `## ` heading (or EOF).

    Returns the body (without the heading line) stripped of leading/trailing
    whitespace. Returns None if the version section is not found.
    """
    # normalize: allow caller to pass "0.6.3" or "v0.6.3"
    v = version.lstrip("v")
    # match either "## v0.6.3" or "## 0.6.3" at start of line
    heading_re = rf"^## v?{re.escape(v)}\s*$"

    lines = changelog_text.splitlines()
    start = None
    for i, line in enumerate(lines):
        if re.match(heading_re, line):
            start = i + 1  # skip the heading itself
            break
    if start is None:
        return None

    # find end: next `## ` at start of line
    end = len(lines)
    for j in range(start, len(lines)):
        if re.match(r"^## ", lines[j]):
            end = j
            break

    body = "\n".join(lines[start:end]).strip()
    return body if body else None


def main() -> int:
    ap = argparse.ArgumentParser(description="Extract a CHANGELOG section by version")
    ap.add_argument(
        "version",
        help="Version tag, e.g. v0.6.3 or 0.6.3",
    )
    ap.add_argument(
        "--file",
        default="CHANGELOG.md",
        help="Path to CHANGELOG file (default: CHANGELOG.md)",
    )
    args = ap.parse_args()

    path = Path(args.file)
    if not path.exists():
        print(f"error: {path} not found", file=sys.stderr)
        return 1

    body = extract_section(path.read_text(encoding="utf-8"), args.version)
    if body is None:
        print(
            f"error: version section '{args.version}' not found in {path}",
            file=sys.stderr,
        )
        return 1

    sys.stdout.write(body + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
