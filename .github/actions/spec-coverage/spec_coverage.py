#!/usr/bin/env python3
"""Check that every spec identifier a repository owns is cited by a test.

The repository lists the identifiers it owns in a JSON file at its root
(spec-coverage.json by default):

    {
      "paths": ["tests"],
      "owned": ["RG-01.16", "CA-01.15"],
      "pending": ["RG-02.03"]
    }

- owned: identifiers this repository must cover. Each one must appear in at
  least one file under `paths` (a test name, a data set name, a docblock).
  A missing one fails the check.
- pending: identifiers this repository will own once their feature is built.
  They are reported, never fail the check.
- paths: test directories searched, relative to the repository root
  (default ["tests"]). Symbolic links are never followed, and nothing
  outside the repository is read.

Identifiers: RG-xx.yy (business rule), CA-xx.yy (acceptance criterion),
CN-xx (nominal case of feature xx), CP-xx.n (particular case n of feature
xx), CX-0n (cross scenario). An identifier is matched as a whole: RG-01.1 is
not cited by RG-01.15, CN-01 is not cited by CN-01.2. In a PHP method name,
where "-" and "." are not allowed, the snake form counts too:
test_rg_01_16_offer_paused cites RG-01.16.

Exit codes: 0 when every owned identifier is cited (or with --no-fail),
1 when an owned identifier is missing, 2 when the configuration is invalid.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

ID_PATTERN = r"(?:(?:RG|CA)-\d{2}\.\d{2}|CN-\d{2}|CP-\d{2}\.\d+|CX-\d{2})"
VALID_ID = re.compile(rf"^{ID_PATTERN}$")
# Not preceded by a letter, digit or dot; not followed by a digit, nor by a
# dot and a digit (CN-01.2 is not CN-01, CP-01.12 is not CP-01.1).
CITED_ID = re.compile(rf"(?<![A-Za-z0-9.]){ID_PATTERN}(?!\d|\.\d)")
# The same identifiers in a PHP method name, where "-" and "." are not
# allowed: test_rg_01_16_offer_paused, test_CP_01_3. Any case; not preceded by
# a letter or digit, not followed by a digit or by "_" and a digit.
CITED_SNAKE_ID = re.compile(
    r"(?<![A-Za-z0-9])((?:RG|CA)_\d{2}_\d{2}|CN_\d{2}|CP_\d{2}_\d+|CX_\d{2})(?!\d|_\d)",
    re.IGNORECASE,
)

ALLOWED_KEYS = {"$comment", "paths", "owned", "pending"}
SKIPPED_DIRS = {".git", "node_modules", "vendor", "__pycache__"}
MAX_FILE_BYTES = 2_000_000


class ConfigError(Exception):
    pass


@dataclass
class Config:
    paths: list[str]
    owned: list[str]
    pending: list[str]


@dataclass
class Report:
    found: dict[str, list[str]] = field(default_factory=dict)
    missing: list[str] = field(default_factory=list)
    pending_cited: dict[str, list[str]] = field(default_factory=dict)
    pending_uncited: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.missing


def _id_list(data: dict, key: str) -> list[str]:
    value = data.get(key, [])
    if not isinstance(value, list) or not all(isinstance(v, str) for v in value):
        raise ConfigError(f'"{key}" must be a list of strings')
    invalid = [v for v in value if not VALID_ID.match(v)]
    if invalid:
        raise ConfigError(
            f'"{key}" holds malformed identifiers: {", ".join(invalid)} '
            "(expected RG-xx.yy, CA-xx.yy, CN-xx, CP-xx.n or CX-xx)"
        )
    duplicates = sorted({v for v in value if value.count(v) > 1})
    if duplicates:
        raise ConfigError(f'"{key}" lists some identifiers twice: {", ".join(duplicates)}')
    return value


def load_config(path: Path) -> Config:
    if not path.is_file():
        raise ConfigError(f"{path} not found")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        raise ConfigError(f"{path} is not valid JSON: {error}") from error
    if not isinstance(data, dict):
        raise ConfigError(f"{path} must hold a JSON object")
    unknown = sorted(set(data) - ALLOWED_KEYS)
    if unknown:
        raise ConfigError(f"unknown keys in {path}: {', '.join(unknown)}")

    paths = data.get("paths", ["tests"])
    if (
        not isinstance(paths, list)
        or not paths
        or not all(isinstance(p, str) and p for p in paths)
    ):
        raise ConfigError('"paths" must be a non-empty list of directories')
    for p in paths:
        if Path(p).is_absolute() or ".." in Path(p).parts:
            raise ConfigError(f'"paths" must stay inside the repository: {p}')

    owned = _id_list(data, "owned")
    pending = _id_list(data, "pending")
    both = sorted(set(owned) & set(pending))
    if both:
        raise ConfigError(f'identifiers both owned and pending: {", ".join(both)}')
    return Config(paths=paths, owned=owned, pending=pending)


def _snake_to_id(snake: str) -> str:
    prefix, *numbers = snake.upper().split("_")
    if len(numbers) == 1:
        return f"{prefix}-{numbers[0]}"
    return f"{prefix}-{numbers[0]}.{numbers[1]}"


def find_ids(text: str) -> set[str]:
    """Identifiers cited in a text, in their canonical form (RG-01.16)."""
    ids = set(CITED_ID.findall(text))
    ids.update(_snake_to_id(m) for m in CITED_SNAKE_ID.findall(text))
    return ids


def cited_ids(root: Path, paths: list[str]) -> dict[str, list[str]]:
    """Map each identifier cited under the given directories to its files."""
    citations: dict[str, set[str]] = {}
    real_root = root.resolve()
    for rel in paths:
        base = root / rel
        if not base.exists():
            raise ConfigError(f"test directory {rel} does not exist")
        if not _inside(base, real_root):
            raise ConfigError(f'"paths" must stay inside the repository: {rel}')
        files = [base] if base.is_file() else _walk(base)
        for file in files:
            # A symbolic link could make the check read, and echo in its
            # report, a file outside the repository: never followed.
            if file.is_symlink() or not _inside(file, real_root):
                continue
            try:
                if file.stat().st_size > MAX_FILE_BYTES:
                    continue
                text = file.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            name = file.relative_to(root).as_posix()
            for match in find_ids(text):
                citations.setdefault(match, set()).add(name)
    return {k: sorted(v) for k, v in citations.items()}


def _inside(path: Path, real_root: Path) -> bool:
    return path.resolve().is_relative_to(real_root)


def _walk(base: Path):
    for dirpath, dirnames, filenames in os.walk(base):
        dirnames[:] = sorted(d for d in dirnames if d not in SKIPPED_DIRS)
        for filename in sorted(filenames):
            yield Path(dirpath) / filename


def check(root: Path, config: Config) -> Report:
    citations = cited_ids(root, config.paths)
    report = Report()
    for id_ in sorted(config.owned):
        if id_ in citations:
            report.found[id_] = citations[id_]
        else:
            report.missing.append(id_)
    for id_ in sorted(config.pending):
        if id_ in citations:
            report.pending_cited[id_] = citations[id_]
        else:
            report.pending_uncited.append(id_)
    return report


def render_markdown(report: Report, config: Config) -> str:
    lines = [
        "## Spec coverage",
        "",
        f"Searched: {', '.join(f'`{p}`' for p in config.paths)}",
        "",
        f"- Owned and cited by a test: **{len(report.found)}**",
        f"- Owned but cited by no test: **{len(report.missing)}**",
        f"- Pending (not checked): **{len(report.pending_cited) + len(report.pending_uncited)}**",
        "",
    ]
    if report.missing:
        lines += ["### Missing", "", " ".join(f"`{i}`" for i in report.missing), ""]
    if report.pending_cited:
        lines += [
            "### Pending but already cited",
            "",
            "Move them to `owned` so a later change cannot drop their test silently.",
            "",
            " ".join(f"`{i}`" for i in report.pending_cited),
            "",
        ]
    if report.pending_uncited:
        lines += ["### Pending", "", " ".join(f"`{i}`" for i in report.pending_uncited), ""]
    if report.found:
        lines += ["### Covered", "", "| Identifier | Files |", "| --- | --- |"]
        for id_, files in report.found.items():
            shown = ", ".join(f"`{f}`" for f in files[:3])
            if len(files) > 3:
                shown += f" and {len(files) - 3} more"
            lines.append(f"| `{id_}` | {shown} |")
        lines.append("")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", default=".", help="repository root")
    parser.add_argument("--config", default="spec-coverage.json", help="relative to --root")
    parser.add_argument(
        "--no-fail",
        action="store_true",
        help="report missing identifiers as warnings and exit 0",
    )
    parser.add_argument("--summary", help="file the Markdown report is appended to")
    args = parser.parse_args(argv)

    root = Path(args.root)
    try:
        config = load_config(root / args.config)
        report = check(root, config)
    except ConfigError as error:
        print(f"::error::spec-coverage: {error}")
        return 2

    for id_, files in report.found.items():
        print(f"ok       {id_}  {files[0]}" + (f" (+{len(files) - 1})" if len(files) > 1 else ""))
    for id_ in report.pending_cited:
        print(f"::notice::{id_} is pending but already cited by a test: move it to \"owned\".")
    for id_ in report.pending_uncited:
        print(f"pending  {id_}")
    level = "warning" if args.no_fail else "error"
    for id_ in report.missing:
        print(f"::{level}::{id_} is owned by this repository but no test under "
              f"{', '.join(config.paths)} cites it.")

    print(
        f"\n{len(report.found)} owned cited, {len(report.missing)} owned missing, "
        f"{len(report.pending_cited) + len(report.pending_uncited)} pending."
    )
    if args.summary:
        with open(args.summary, "a", encoding="utf-8") as summary:
            summary.write(render_markdown(report, config) + "\n")

    if report.ok or args.no_fail:
        return 0
    return 1


if __name__ == "__main__":
    sys.exit(main())
