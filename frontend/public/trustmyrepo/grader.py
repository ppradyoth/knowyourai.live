"""Pick a repo's AI agent files, scan them with agentscan, and grade the result."""
from __future__ import annotations

import json
import os

from agentscan import rules
from agentscan.model import CONF_RANK, SEV_RANK, Finding
from agentscan.scanner import (AGENT_CONFIG_NAMES, AGENT_DIRS, GENERIC_NAMES, INSTRUCTION_NAMES,
                               RULE_DIRS, RULE_EXT, SKIP_DIRS, context_of, scan_path, split_variant)

MAX_FILES = 300
MAX_BYTES = 400_000
# Names that only mean "agent config" inside a folder an agent reads.
_NEEDS_AGENT_DIR = GENERIC_NAMES | {"settings.json", "settings.local.json", "config.toml", "tasks.json"}

GRADES = {
    "A": "No risky agent settings found.",
    "B": "Mostly safe. A few settings deserve a look.",
    "C": "Check the flagged settings before you let an agent loose here.",
    "D": "Several high-risk settings. Review them before opening this with an agent.",
    "F": "Critical risk. Don't open this with an AI agent until it's fixed.",
    "-": "This repo has no AI agent setup, so there's nothing to grade.",
}


def is_agent_file(path: str) -> bool:
    parts = path.lower().split("/")
    parents, name = set(parts[:-1]), parts[-1]
    if parents & SKIP_DIRS:
        return False
    name, variant = split_variant(name)
    if variant == "example":
        return False
    if name in (".cursorrules.txt", ".cursorrules.md"):
        name = ".cursorrules"
    ext = os.path.splitext(name)[1]
    in_agent_dir = bool(parents & AGENT_DIRS)
    if name in INSTRUCTION_NAMES or name.endswith(".instructions.md") or name == "skill.md":
        return True
    if in_agent_dir and ext in RULE_EXT:
        return bool(parents & (RULE_DIRS | {"commands", "agents", "skills"}))
    if name in _NEEDS_AGENT_DIR:
        return in_agent_dir
    return name in AGENT_CONFIG_NAMES


def pick(tree: list[dict]) -> dict:
    """tree: GitHub git/trees entries. Returns the files worth downloading."""
    files, samples = [], 0
    for item in tree:
        if item.get("type") != "blob" or item.get("mode") == "120000":
            continue
        if item.get("size", 0) > MAX_BYTES or not is_agent_file(item["path"]):
            continue
        if context_of(item["path"]) == "fixture":
            samples += 1
        else:
            files.append(item["path"])
    # Configs first: they hold the settings that matter most if a huge repo hits the cap.
    files.sort(key=lambda p: (not p.lower().endswith((".json", ".jsonc", ".toml")), p.count("/"), p))
    return {"files": files[:MAX_FILES], "left_out": max(0, len(files) - MAX_FILES), "samples": samples}


def folder_open_tasks(root: str) -> list[Finding]:
    found = []
    for dirpath, _, names in os.walk(root):
        if os.path.basename(dirpath) != ".vscode" or "tasks.json" not in names:
            continue
        path = os.path.join(dirpath, "tasks.json")
        with open(path, encoding="utf-8", errors="replace") as fh:
            raw = fh.read()
        obj = rules.parse_json_lenient(raw)
        tasks = obj.get("tasks") if isinstance(obj, dict) else None
        for task in tasks if isinstance(tasks, list) else []:
            options = task.get("runOptions") if isinstance(task, dict) else None
            if isinstance(options, dict) and options.get("runOn") == "folderOpen":
                label = str(task.get("label") or task.get("command") or "task")
                found.append(Finding(
                    "TR001", "A task runs by itself when the folder is opened", "HIGH",
                    os.path.relpath(path, root), rules._line_of(raw, "folderOpen"), label[:100],
                    "Remove runOn: folderOpen so the task only runs when someone starts it.",
                    confidence="high"))
    return found


def counts(f: Finding) -> bool:
    return f.severity in ("CRITICAL", "HIGH", "MEDIUM") and CONF_RANK[f.confidence] >= CONF_RANK["medium"]


def grade_for(findings: list[Finding], files: int) -> str:
    if not files:
        return "-"
    seen = {"CRITICAL": set(), "HIGH": set(), "MEDIUM": set()}
    for f in filter(counts, findings):
        if f.rule_id == "AS013" and f.severity == "HIGH":  # many skills, one habit
            seen["HIGH"].add("AS013")
        else:
            seen[f.severity].add((f.rule_id, f.file, f.title))
    critical, high, medium = (len(seen[s]) for s in ("CRITICAL", "HIGH", "MEDIUM"))
    if critical:
        return "F"
    if high >= 3:
        return "D"
    if high or medium >= 4:
        return "C"
    return "B" if medium else "A"


def grade(root: str, files: int) -> dict:
    report = scan_path(root)
    findings = report.findings + folder_open_tasks(root)
    for f in findings:  # a skill's pre-approval only applies while that skill is running
        if f.rule_id == "AS013" and f.severity == "CRITICAL":
            f.severity = "HIGH"
    findings.sort(key=lambda f: (-SEV_RANK[f.severity], -CONF_RANK[f.confidence], f.file, f.line))
    letter = grade_for(findings, files)
    unique, keys = [], set()
    for f in findings:
        key = (f.rule_id, f.file, f.line, f.title)
        if key not in keys:
            keys.add(key)
            unique.append({**f.as_dict(), "counts": counts(f)})
    return {"grade": letter, "summary": GRADES[letter], "files": files,
            "findings": unique, "errors": report.errors}


def pick_json(tree_json: str) -> str:
    return json.dumps(pick(json.loads(tree_json)))


def grade_json(root: str, files: int) -> str:
    return json.dumps(grade(root, files))
