"""Stash raw operation. Only the SMX taxonomy and its pending change set live here."""

import json
import sqlite3
import sys
from pathlib import Path
from uuid import UUID
from typing import Any

EMPTY: dict[str, Any] = {
    "version": 1,
    "revision": 0,
    "instanceId": None,
    "categories": [],
    "pending": None,
}
LIMIT = 2_000_000


def registry_path():
    # Fixed sibling of the configured plugins directory in the verified layout.
    here = Path(__file__).absolute()
    root = here.parents[2]
    folder = root / "config"
    if (
        here.resolve() != here
        or here.parent != root / "plugins" / "smx"
        or folder.resolve() != folder
        or not folder.is_dir()
    ):
        raise ValueError()
    file = folder / "smx-taxonomy.sqlite"
    for suffix in ("", "-journal", "-wal", "-shm"):
        path = Path(str(file) + suffix)
        if (
            path.resolve() != path
            or path.is_symlink()
            or (path.exists() and (not path.is_file() or path.stat().st_nlink != 1))
        ):
            raise ValueError()
    return file


def validate(value):
    if (
        set(value) != set(EMPTY)
        or value["version"] != 1
        or type(value["revision"]) is not int
        or value["revision"] < 1
        or str(UUID(value["instanceId"])) != value["instanceId"]
        or not isinstance(value["categories"], list)
    ):
        raise ValueError()
    pending = value["pending"]
    if pending is not None and (
        set(pending) != {"id", "categories", "writes"}
        or str(UUID(pending["id"])) != pending["id"]
        or not isinstance(pending["writes"], list)
        or not pending["writes"]
    ):
        raise ValueError()


def operation(args):
    read = args == {"mode": "taxonomy.read"}
    if not read and (
        set(args) != {"mode", "document"}
        or args["mode"] != "taxonomy.commit"
        or len(args["document"].encode("utf-8")) > LIMIT
    ):
        raise ValueError()
    path = registry_path()
    if read and not path.exists():
        return EMPTY
    with sqlite3.connect(path, timeout=3) as db:
        db.execute("BEGIN" if read else "BEGIN IMMEDIATE")
        if not read:
            db.execute(
                "CREATE TABLE IF NOT EXISTS taxonomy (id INTEGER PRIMARY KEY, body TEXT)"
            )
        row = db.execute("SELECT body FROM taxonomy WHERE id = 1").fetchone()
        current = json.loads(row[0]) if row else EMPTY
        if row:
            validate(current)
        if read:
            return current
        new = json.loads(args["document"])
        validate(new)
        pending = current["pending"]
        if (
            new["revision"] != current["revision"] + 1
            or (row and current["instanceId"] != new["instanceId"])
            or (
                new["pending"]
                and (pending or new["categories"] != current["categories"])
            )
            or (
                pending
                and new["categories"]
                not in (current["categories"], pending["categories"])
            )
        ):
            return {"conflict": True}
        db.execute("INSERT OR REPLACE INTO taxonomy VALUES (1, ?)", (args["document"],))
        return new


if __name__ == "__main__":
    try:
        request = json.loads(sys.stdin.buffer.read())
        print(json.dumps({"output": operation(request["args"])}, allow_nan=False))
    except Exception:
        print(json.dumps({"error": "SMX taxonomy storage refused the request"}))
