"""Produce the GitHub source ZIP with explicit paths and no runtime data."""
from pathlib import Path
import hashlib
import json
import zipfile

root = Path(__file__).resolve().parent.parent
output = root / "dist"
output.mkdir(exist_ok=True)
archive = output / "tabakotop-unified-github.zip"
excluded = {"node_modules", ".next", ".git", "__pycache__", "data", "data-test", "data-test-phase1", "logs", "backups", "coverage", "generated"}
roots = ["store", "crm", "scripts", ".github"]
files = ["README.md", "DEPLOYMENT.md", "package.json", "package-lock.json", ".gitignore", ".gitattributes", ".nvmrc",
         "audit/ARCHITECTURE.md", "audit/RESULTS.md", "audit/npm-audit.json"]
for folder in roots:
    for item in (root / folder).rglob("*"):
        relative = item.relative_to(root)
        if not item.is_file() or excluded.intersection(relative.parts):
            continue
        if ".github" in relative.parts and relative.parts[0] == "crm":
            continue  # The repository root owns CI; old standalone workflow is not active.
        if item.name.startswith(".env") and item.name != ".env.example":
            continue
        if item.suffix in {".db", ".sqlite", ".sqlite3", ".tsbuildinfo", ".log", ".zip", ".pem", ".key"}:
            continue
        if ".db-" in item.name or item.name == "next-env.d.ts":
            continue
        if "uploads" in relative.parts and item.name != ".gitkeep":
            continue
        files.append(relative.as_posix())
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as bundle:
    for name in sorted(set(files)):
        bundle.write(root / name, "tabakotop-unified/" + name)
with zipfile.ZipFile(archive) as bundle:
    assert bundle.testzip() is None
    assert not any("node_modules/" in name or name.endswith("/.env") or name.endswith(".db") for name in bundle.namelist())
    count = len(bundle.namelist())
manifest = {"archive": archive.name, "files": count, "bytes": archive.stat().st_size,
            "sha256": hashlib.sha256(archive.read_bytes()).hexdigest()}
(output / "SHA256.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
print(json.dumps(manifest, indent=2))
