"""Fixed-input M1 experiment. Only installed in a fresh disposable lab."""

import base64
import hashlib
import json
import sqlite3
import sys
from pathlib import Path

# One known synthetic image, no arbitrary uploads, paths or executable arguments.
PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="


REGISTRY = json.dumps(
    {
        "version": 1,
        "items": [
            {"id": i, "label": f"Synthetic {i}", "notes": "a" * 100} for i in range(210)
        ],
    },
    separators=(",", ":"),
)


def operation(args):
    folder = Path(__file__).resolve().parent
    lab = folder.parents[1]
    if not (lab / "m1-only").is_file() or not lab.name.startswith("m1-"):
        raise ValueError()
    mode = args.get("mode")
    if mode in ("ping", "read") and set(args) != {"mode"}:
        raise ValueError()
    if mode == "ping":
        # Verify the real plugin installation directory's write permission.
        check = folder / "permission.tmp"
        with check.open("xb") as stream:
            stream.write(b"ok")
        check.unlink()
        return {"pong": True}
    file = lab / "config/m1-probe.sqlite"
    if file.is_symlink() or file.resolve() != file:
        raise ValueError()
    with sqlite3.connect(file, timeout=2) as db:
        db.execute(
            "CREATE TABLE IF NOT EXISTS sample (rev INTEGER, value TEXT, image BLOB)"
        )
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("SELECT rev, value, image FROM sample").fetchone()
        if mode == "read":
            if not row:
                return {"revision": 0}
            return {
                "revision": row[0],
                "value": row[1],
                "image": base64.b64encode(row[2]).decode(),
                "sha256": hashlib.sha256(row[2]).hexdigest(),
            }
        if (
            mode != "write"
            or set(args) != {"mode", "revision", "value", "image"}
            or args["image"] != PIXEL
            or args["value"] not in ("alpha", "beta", REGISTRY)
        ):
            raise ValueError()
        revision = row[0] if row else 0
        if args["revision"] != revision:
            return {"conflict": True}
        db.execute("DELETE FROM sample")
        db.execute(
            "INSERT INTO sample VALUES (?,?,?)",
            (revision + 1, args["value"], base64.b64decode(PIXEL, validate=True)),
        )
        return {"revision": revision + 1}


if __name__ == "__main__":
    try:
        print(json.dumps({"output": operation(json.load(sys.stdin)["args"])}))
    except Exception:
        print(json.dumps({"error": "M1 operation refused"}))
