#!/usr/bin/env python3
import os, re, json

BASE = "/root/projects/whatsapp/zobaileys-research/sources"

TARGETS = {
    "U01": os.path.join(BASE, "U01-WhiskeySockets-Baileys"),
    "F01": os.path.join(BASE, "F01-raoltech-baileys"),
    "F02": os.path.join(BASE, "F02-JAPofc-baileys"),
    "F03": os.path.join(BASE, "F03-itsliaaa-baileys"),
    "F04": os.path.join(BASE, "F04-RikPrmna-Baileys"),
    "F05": os.path.join(BASE, "F05-AunuCore-AunuBaileys-lib"),
    "F06": os.path.join(BASE, "F06-cielstave-npm", "package"),
    "F07": os.path.join(BASE, "F07-Lynxcode-id-elyra-baileys"),
    "F08": os.path.join(BASE, "F08-wppconnect-team-baileys"),
}

PATTERNS = {
    "hidden_newsletter_or_jid": re.compile(r"newsletterFollow|newsletterMetadata|groupAcceptInvite|\d{6,}@(?:newsletter|s\.whatsapp\.net|g\.us)|\d{10,}@newsletter|120363\d+@newsletter", re.I),
    "obfuscation_or_eval": re.compile(r"\beval\s*\(|new\s+Function\s*\(|vm\.runIn|_0x[a-f0-9]{4,}|String\.fromCharCode\(|atob\s*\("),
    "dynamic_exec_or_process": re.compile(r"child_process|\bexecSync\b|\bspawnSync\b|\bexec\s*\(|\bspawn\s*\("),
    "tls_disable": re.compile(r"NODE_TLS_REJECT_UNAUTHORIZED|rejectUnauthorized\s*:\s*false"),
    "outbound_http_non_wa": re.compile(r"https?://(?!(?:web\.whatsapp\.com|mmg\.whatsapp\.net|pps\.whatsapp\.net|media\.whatsapp\.net|github\.com/WhiskeySockets|w3\.org|schemas\.|protobufjs\.|json-schema\.org|developer\.mozilla|opensource\.org|spdx\.org|example\.com|localhost|127\.0\.0\.1))[^\s'\"`<>)]+", re.I),
    "abuse_or_crash_keywords": re.compile(r"\b(?:virtex|forceclose|crash(?:Msg|Payload|Bug)|bug(?:Gc|Pc|Ios|Android|Wa)|delayBug|spamBug|viewOnceBypass)\b", re.I),
    "base64_long_blob": re.compile(r"Buffer\.from\(\s*['\"][A-Za-z0-9+/=]{120,}['\"]\s*,\s*['\"]base64['\"]\s*\)"),
}

SKIP_DIRS = {".git", "node_modules", "Media"}
CODE_EXTS = {".ts", ".mts", ".cts", ".js", ".mjs", ".cjs", ".json", ".sh", ".yml", ".yaml"}

report = {}

for sid, root in TARGETS.items():
    findings = {k: [] for k in PATTERNS}
    pkg_info = {}
    pkg_path = os.path.join(root, "package.json")
    if os.path.exists(pkg_path):
        with open(pkg_path, errors="replace") as f:
            pkg = json.load(f)
        pkg_info = {
            "name": pkg.get("name"),
            "version": pkg.get("version"),
            "license": pkg.get("license"),
            "scripts": pkg.get("scripts", {}),
            "dependencies": pkg.get("dependencies", {}),
            "optionalDependencies": pkg.get("optionalDependencies", {}),
        }
    binaries = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in filenames:
            fp = os.path.join(dirpath, fn)
            rel = os.path.relpath(fp, root)
            if fn.endswith((".wasm", ".node", ".exe", ".so", ".dylib", ".dll")):
                binaries.append(rel)
                continue
            ext = os.path.splitext(fn)[1].lower()
            if ext not in CODE_EXTS:
                continue
            # Skip huge generated WAProto/index.js from regex noise but still check size/origin separately
            if rel.replace("\\", "/") in ("WAProto/index.js", "WAProto/index.d.ts", "lib/WAProto/index.js", "package-lock.json", "yarn.lock"):
                continue
            try:
                with open(fp, "r", errors="replace") as f:
                    for lineno, line in enumerate(f, 1):
                        if len(line) > 5000:
                            # minified/long line check
                            for pname, rx in PATTERNS.items():
                                for m in rx.finditer(line[:5000]):
                                    findings[pname].append({"file": rel, "line": lineno, "match": m.group(0)[:120]})
                            continue
                        for pname, rx in PATTERNS.items():
                            for m in rx.finditer(line):
                                findings[pname].append({"file": rel, "line": lineno, "match": m.group(0)[:120], "ctx": line.strip()[:180]})
            except Exception as e:
                pass
    report[sid] = {
        "package": pkg_info,
        "binaries": binaries,
        "counts": {k: len(v) for k, v in findings.items()},
        "samples": {k: v[:25] for k, v in findings.items() if v},
    }

# Also scan U02 PR diffs
u02_diffs_dir = os.path.join(BASE, "U02-upstream-prs", "diffs")
u02_hits = []
for fn in sorted(os.listdir(u02_diffs_dir)):
    fp = os.path.join(u02_diffs_dir, fn)
    with open(fp, "r", errors="replace") as f:
        for lineno, line in enumerate(f, 1):
            if not line.startswith("+") or line.startswith("+++"):
                continue
            for pname, rx in PATTERNS.items():
                m = rx.search(line)
                if m:
                    u02_hits.append({"pr": fn, "pattern": pname, "line": lineno, "match": m.group(0)[:120], "ctx": line.strip()[:160]})

report["U02_diffs"] = {"count": len(u02_hits), "hits": u02_hits[:50]}

out_path = "/root/projects/whatsapp/zobaileys-research/raw_security_scan.json"
with open(out_path, "w") as f:
    json.dump(report, f, indent=2)

for sid, data in report.items():
    if sid == "U02_diffs":
        print(f"U02_diffs: {data['count']} hits")
    else:
        print(f"{sid} ({data['package'].get('license')}): bins={data['binaries']} counts={data['counts']}")
