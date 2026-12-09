"""Consistent SQLite snapshots and audit. Existing database is opened read-only.

Usage: python scripts/backup.py /absolute/store.db /absolute/backup-dir
For PostgreSQL use pg_dump --format=custom with server-side credentials.
"""
import argparse
import datetime
import hashlib
import json
import pathlib
import sqlite3

parser = argparse.ArgumentParser()
parser.add_argument("database", type=pathlib.Path)
parser.add_argument("destination", type=pathlib.Path)
args = parser.parse_args()
source = args.database.resolve(strict=True)
stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
destination = args.destination.resolve() / stamp
destination.mkdir(parents=True, exist_ok=False)
target = destination / source.name
with sqlite3.connect(source.as_uri() + "?mode=ro", uri=True) as db:
    # Pin a consistent read snapshot for the counters and Backup API.
    db.execute("BEGIN")
    tables = [row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")]
    counts = {table: db.execute('SELECT COUNT(*) FROM "' + table.replace('"', '""') + '"').fetchone()[0] for table in tables}
    integrity = [row[0] for row in db.execute("PRAGMA integrity_check")]
    foreign_keys = db.execute("PRAGMA foreign_key_check").fetchall()
    migrations = {}
    for table in ("_prisma_migrations", "schema_migrations"):
        if table in tables:
            db.row_factory = sqlite3.Row
            migrations[table] = [dict(row) for row in db.execute('SELECT * FROM "' + table + '"')]
            db.row_factory = None
    with sqlite3.connect(target) as backup:
        db.backup(backup)
with sqlite3.connect(target) as check:
    restored_integrity = [row[0] for row in check.execute("PRAGMA integrity_check")]
    restored_counts = {table: check.execute('SELECT COUNT(*) FROM "' + table.replace('"', '""') + '"').fetchone()[0] for table in tables}
manifest = {"source": str(source), "backup": str(target), "counts": counts, "integrity": integrity,
            "foreign_key_violations": foreign_keys, "migrations": migrations,
            "backup_integrity": restored_integrity, "backup_counts": restored_counts,
            "sha256": hashlib.sha256(target.read_bytes()).hexdigest()}
(destination / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
if integrity != ["ok"] or restored_integrity != ["ok"] or counts != restored_counts or foreign_keys:
    raise SystemExit("Backup saved; integrity/count verification requires attention. Do not migrate.")
print(json.dumps({"backup": str(target), "manifest": str(destination / "manifest.json"), "integrity": "ok", "counts": counts}, ensure_ascii=False))
