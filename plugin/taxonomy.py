"""Stash raw operation. SMX taxonomy, artwork and saved searches."""

import base64
import hashlib
import json
import re
import struct
import sqlite3
import sys
import zlib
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


def check_png(data: bytes) -> None:
    if not data.startswith(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"):
        raise ValueError()
    width, height, depth, color, compression, filtering, interlace = struct.unpack(
        ">IIBBBBB", data[16:29]
    )
    if (
        not (0 < width <= 1024 and 0 < height <= 1024)
        or depth != 8
        or color not in (2, 6)
        or compression
        or filtering
        or interlace
    ):
        raise ValueError()
    compressed = bytearray()
    offset = 8
    while offset < len(data):
        length, kind = struct.unpack(">I4s", data[offset : offset + 8])
        end = offset + 8 + length
        checksum = struct.unpack(">I", data[end : end + 4])[0]
        if zlib.crc32(data[offset + 4 : end]) != checksum:
            raise ValueError()
        if kind == b"IDAT":
            compressed.extend(data[offset + 8 : end])
        elif kind == b"IEND":
            if length or end + 4 != len(data):
                raise ValueError()
            break
        elif offset != 8 and kind[:1].isupper():
            raise ValueError()
        offset = end + 4
    else:
        raise ValueError()
    stride = 1 + width * (4 if color == 6 else 3)
    decoder = zlib.decompressobj()
    pixels = decoder.decompress(compressed, height * stride + 1)
    if (
        not decoder.eof
        or decoder.unused_data
        or len(pixels) != height * stride
        or any(method > 4 for method in pixels[::stride])
    ):
        raise ValueError()


def artwork(args):
    key = args["key"]
    if not re.fullmatch(r"png:[0-9a-f]{64}", key):
        raise ValueError()
    path = registry_path()
    write = args["mode"] == "artwork.put"
    if write:
        if set(args) != {"mode", "key", "data"} or len(args["data"]) > 1_500_000:
            raise ValueError()
        data = base64.b64decode(args["data"], validate=True)
        check_png(data)
        if hashlib.sha256(data).hexdigest() != key[4:]:
            raise ValueError()
    elif set(args) != {"mode", "key"} or not path.exists():
        raise ValueError()
    with sqlite3.connect(path, timeout=3) as db:
        if write:
            db.execute("BEGIN IMMEDIATE")
            db.execute(
                "CREATE TABLE IF NOT EXISTS taxonomy (id INTEGER PRIMARY KEY, body TEXT)"
            )
            db.execute(
                "CREATE TABLE IF NOT EXISTS artwork (key TEXT PRIMARY KEY, data BLOB)"
            )
            db.execute("INSERT OR IGNORE INTO artwork VALUES (?, ?)", (key, data))
        stored = db.execute("SELECT data FROM artwork WHERE key=?", (key,)).fetchone()[
            0
        ]
        if hashlib.sha256(stored).hexdigest() != key[4:]:
            raise ValueError()
        return {"key": key} if write else {"data": base64.b64encode(stored).decode()}


def searches(args):
    read = args == {"mode": "search.read"}
    if not read and (
        set(args) != {"mode", "document"}
        or args["mode"] != "search.commit"
        or len(args["document"].encode("utf-8")) > LIMIT
    ):
        raise ValueError()
    empty: dict[str, Any] = {"version": 1, "revision": 0, "items": []}
    path = registry_path()
    if read and not path.exists():
        return empty
    with sqlite3.connect(path, timeout=3) as db:
        db.execute("BEGIN" if read else "BEGIN IMMEDIATE")
        if not read:
            db.execute(
                "CREATE TABLE IF NOT EXISTS taxonomy (id INTEGER PRIMARY KEY, body TEXT)"
            )
        row = db.execute("SELECT body FROM taxonomy WHERE id = 2").fetchone()
        current = json.loads(row[0]) if row else empty
        if read:
            return current
        new = json.loads(args["document"])
        for doc in (current, new):
            if (set(doc) != set(empty) or doc["version"] != 1
                    or type(doc["revision"]) is not int or doc["revision"] < 0
                    or not isinstance(doc["items"], list) or len(doc["items"]) > 256):
                raise ValueError()
            ids = set()
            for item in doc["items"]:
                if (set(item) != {"id", "name", "query"} or not item["name"].strip()
                        or item["id"] in ids or str(UUID(item["id"])) != item["id"]
                        or item["query"]["version"] != 1):
                    raise ValueError()
                ids.add(item["id"])
        if new["revision"] != current["revision"] + 1:
            return {"conflict": True}
        db.execute("INSERT OR REPLACE INTO taxonomy VALUES (2, ?)", (args["document"],))
        return new


def rules(args):
    read = args == {"mode": "rules.read"}
    if not read and (
        set(args) != {"mode", "document"}
        or args["mode"] != "rules.commit"
        or len(args["document"].encode("utf-8")) > LIMIT
    ):
        raise ValueError()
    path = registry_path()
    if read and not path.exists():
        return {"builtin": True}
    with sqlite3.connect(path, timeout=3) as db:
        db.execute("BEGIN" if read else "BEGIN IMMEDIATE")
        if not read:
            db.execute("CREATE TABLE IF NOT EXISTS taxonomy (id INTEGER PRIMARY KEY, body TEXT)")
        row = db.execute("SELECT body FROM taxonomy WHERE id = 3").fetchone()
        current = json.loads(row[0]) if row else None
        if read:
            return current or {"builtin": True}
        new = json.loads(args["document"])
        if (new.get("schema_version") != 1 or type(new.get("revision")) is not int
                or any(not isinstance(new.get(key), list) for key in ("questions", "profiles", "rules"))):
            raise ValueError()
        if new["revision"] != (current["revision"] if current else 1) + 1:
            return {"conflict": True}
        for key in ("questions", "profiles", "rules"):
            ids = [item["id"] for item in new[key]]
            if any(not isinstance(identifier, str) or not identifier.strip() for identifier in ids) or len(ids) != len(set(ids)):
                raise ValueError()
        rule_ids = {rule["id"]: rule.get("activation", "ground") for rule in new["rules"]}
        if any(activation not in ("ground", "profile") for activation in rule_ids.values()):
            raise ValueError()
        if any("enabled" in rule and type(rule["enabled"]) is not bool for rule in new["rules"]):
            raise ValueError()
        for profile in new["profiles"]:
            members = profile.get("ruleIds", [])
            if (not isinstance(members, list) or len(members) != len(set(members))
                    or any(rule_ids.get(member) != "profile" for member in members)):
                raise ValueError()
        if current:
            questions = {q["id"]: q for q in new["questions"]}
            for old in current["questions"]:
                replacement = questions.get(old["id"], {})
                if ({k: v for k, v in old.items() if k not in ("label", "archived")}
                        != {k: v for k, v in replacement.items() if k not in ("label", "archived")}):
                    raise ValueError()
            if not {p["id"] for p in current["profiles"]} <= {p["id"] for p in new["profiles"]}:
                raise ValueError()
        db.execute("INSERT OR REPLACE INTO taxonomy VALUES (3, ?)", (args["document"],))
        return new


def soundtrack(args):
    read = args == {"mode": "songs.read"}
    if not read and (
        set(args) != {"mode", "document"}
        or args["mode"] != "songs.commit"
        or len(args["document"].encode("utf-8")) > LIMIT
    ):
        raise ValueError()
    empty: dict[str, Any] = {"schema_version": 1, "revision": 0, "songs": [], "recordings": []}
    path = registry_path()
    if read and not path.exists():
        return empty
    with sqlite3.connect(path, timeout=3) as db:
        db.execute("BEGIN" if read else "BEGIN IMMEDIATE")
        if not read:
            db.execute("CREATE TABLE IF NOT EXISTS taxonomy (id INTEGER PRIMARY KEY, body TEXT)")
        row = db.execute("SELECT body FROM taxonomy WHERE id = 4").fetchone()
        current = json.loads(row[0]) if row else empty
        if read:
            return current
        new = json.loads(args["document"])
        for value in (current, new):
            if (set(value) != set(empty) or value["schema_version"] != 1
                    or type(value["revision"]) is not int or value["revision"] < 0
                    or not isinstance(value["songs"], list) or not isinstance(value["recordings"], list)):
                raise ValueError()
        if new["revision"] != current["revision"] + 1:
            return {"conflict": True}
        for key in ("songs", "recordings"):
            ids = [item["id"] for item in new[key]]
            if len(ids) != len(set(ids)) or any(not isinstance(i, str) or not i.strip() for i in ids):
                raise ValueError()
            required = "title" if key == "songs" else "version"
            if any(not isinstance(item.get(required), str) or not item[required].strip() for item in new[key]):
                raise ValueError()
            # Preserve referenced identities even when a recording is archived.
            if not {item["id"] for item in current[key]} <= set(ids):
                raise ValueError()
        song_ids = {s["id"] for s in new["songs"]}
        if any(r["songId"] not in song_ids for r in new["recordings"]):
            raise ValueError()
        old_links = {r["id"]: r["songId"] for r in current["recordings"]}
        if any(old_links.get(r["id"], r["songId"]) != r["songId"] for r in new["recordings"]):
            raise ValueError()
        for item in new["songs"] + new["recordings"]:
            key = item.get("artwork")
            if key:
                if not re.fullmatch(r"png:[0-9a-f]{64}", key):
                    raise ValueError()
                stored = db.execute("SELECT data FROM artwork WHERE key=?", (key,)).fetchone()
                if not stored or hashlib.sha256(stored[0]).hexdigest() != key[4:]:
                    raise ValueError()
        db.execute("INSERT OR REPLACE INTO taxonomy VALUES (4, ?)", (args["document"],))
        return new


def queue(args):
    read = args == {"mode": "queue.read"}
    if not read and (
        set(args) != {"mode", "document"}
        or args["mode"] != "queue.commit"
        or len(args["document"].encode("utf-8")) > LIMIT
    ):
        raise ValueError()
    empty: dict[str, Any] = {"version": 1, "revision": 0, "profile": "quick", "ids": [], "cursor": 0}
    path = registry_path()
    if read and not path.exists():
        return empty
    with sqlite3.connect(path, timeout=3) as db:
        db.execute("BEGIN" if read else "BEGIN IMMEDIATE")
        if not read:
            db.execute("CREATE TABLE IF NOT EXISTS taxonomy (id INTEGER PRIMARY KEY, body TEXT)")
        row = db.execute("SELECT body FROM taxonomy WHERE id = 5").fetchone()
        current = json.loads(row[0]) if row else empty
        if read:
            return current
        new = json.loads(args["document"])
        ids = new["ids"]
        if (set(new) != set(empty) or new["version"] != 1
                or type(new["revision"]) is not int or new["revision"] < 0
                or not isinstance(new["profile"], str) or not 1 <= len(new["profile"]) <= 512
                or not isinstance(ids, list) or len(ids) > 20000
                or any(not isinstance(i, str) or not re.fullmatch(r"[1-9][0-9]*", i) for i in ids)
                or len(set(ids)) != len(ids)
                or type(new["cursor"]) is not int or not 0 <= new["cursor"] <= len(ids)):
            raise ValueError()
        if new["revision"] != current["revision"] + 1:
            return {"conflict": True}
        db.execute("INSERT OR REPLACE INTO taxonomy VALUES (5, ?)", (args["document"],))
        return new


PREFERENCE_LIMIT = 16 * 1024
PREFERENCE_MAX_REVISION = 2**53 - 1
PREFERENCE_BROWSE_BOUNDS = {
    "scene": (100, 460),
    "character": (100, 460),
    "tag": (100, 460),
    "category": (100, 460),
    "song": (100, 300),
}
PREFERENCE_DASHBOARD_KINDS = ("resume", "progress", "contexts", "identification", "pending")


def preference_defaults() -> dict[str, Any]:
    return {
        "version": 1,
        "revision": 0,
        "values": {
            "display": {"theme": "dark", "density": "compact", "navigation": "collapsed"},
            "browse": {
                "scene": {"view": "grid", "size": 310},
                "character": {"view": "grid", "size": 250},
                "tag": {"view": "grid", "size": 170},
                "category": {"view": "grid", "size": 260},
                "song": {"view": "grid", "size": 180},
            },
            "tagging": {"profile": "quick", "mode": "guided", "playerShare": 54},
            "dashboard": [{"kind": kind, "visible": True} for kind in PREFERENCE_DASHBOARD_KINDS],
        },
    }


def validate_preferences(value: Any) -> None:
    if not isinstance(value, dict) or set(value) != {"version", "revision", "values"}:
        raise ValueError()
    revision = value["revision"]
    if (
        value["version"] != 1
        or type(revision) is not int
        or not 0 <= revision <= PREFERENCE_MAX_REVISION
    ):
        raise ValueError()
    values = value["values"]
    if not isinstance(values, dict) or set(values) != {"display", "browse", "tagging", "dashboard"}:
        raise ValueError()
    display = values["display"]
    if not isinstance(display, dict) or set(display) != {"theme", "density", "navigation"}:
        raise ValueError()
    if (
        display["theme"] not in ("dark", "light")
        or display["density"] not in ("compact", "comfortable")
        or display["navigation"] not in ("collapsed", "expanded")
    ):
        raise ValueError()
    browse = values["browse"]
    if not isinstance(browse, dict) or set(browse) != set(PREFERENCE_BROWSE_BOUNDS):
        raise ValueError()
    for kind, (low, high) in PREFERENCE_BROWSE_BOUNDS.items():
        row = browse[kind]
        if not isinstance(row, dict) or set(row) != {"view", "size"}:
            raise ValueError()
        if row["view"] not in ("grid", "list") or type(row["size"]) is not int:
            raise ValueError()
        if not low <= row["size"] <= high:
            raise ValueError()
    tagging = values["tagging"]
    if not isinstance(tagging, dict) or set(tagging) != {"profile", "mode", "playerShare"}:
        raise ValueError()
    profile = tagging["profile"]
    if not isinstance(profile, str) or not 1 <= len(profile) <= 512:
        raise ValueError()
    if tagging["mode"] not in ("guided", "free-form"):
        raise ValueError()
    share = tagging["playerShare"]
    if type(share) is not int or not 35 <= share <= 65:
        raise ValueError()
    dashboard = values["dashboard"]
    if not isinstance(dashboard, list) or len(dashboard) != 5:
        raise ValueError()
    kinds = []
    for row in dashboard:
        if not isinstance(row, dict) or set(row) != {"kind", "visible"}:
            raise ValueError()
        if row["kind"] not in PREFERENCE_DASHBOARD_KINDS or type(row["visible"]) is not bool:
            raise ValueError()
        kinds.append(row["kind"])
    if len(set(kinds)) != len(PREFERENCE_DASHBOARD_KINDS):
        raise ValueError()


def preferences(args: dict[str, Any]) -> dict[str, Any]:
    read = args == {"mode": "preferences.read"}
    if not read and (
        set(args) != {"mode", "document"}
        or args["mode"] != "preferences.commit"
        or len(args["document"].encode("utf-8")) > PREFERENCE_LIMIT
    ):
        raise ValueError()
    path = registry_path()
    if read and not path.exists():
        return preference_defaults()
    new: dict[str, Any] | None = None
    if not read:
        new = json.loads(args["document"])
        validate_preferences(new)
    with sqlite3.connect(path, timeout=3) as db:
        db.execute("BEGIN" if read else "BEGIN IMMEDIATE")
        if not read:
            db.execute(
                "CREATE TABLE IF NOT EXISTS taxonomy (id INTEGER PRIMARY KEY, body TEXT)"
            )
        try:
            row = db.execute("SELECT body FROM taxonomy WHERE id = 6").fetchone()
        except sqlite3.OperationalError:
            if read:
                return preference_defaults()
            raise
        if row:
            if len(row[0].encode("utf-8")) > PREFERENCE_LIMIT:
                raise ValueError()
            current = json.loads(row[0])
            validate_preferences(current)
        else:
            current = preference_defaults()
        if read:
            return current
        assert new is not None
        if new["revision"] != current["revision"] + 1:
            return {"conflict": True}
        db.execute("INSERT OR REPLACE INTO taxonomy VALUES (6, ?)", (args["document"],))
        return new


def operation(args):
    if args.get("mode") in ("preferences.read", "preferences.commit"):
        return preferences(args)
    if args.get("mode") in ("queue.read", "queue.commit"):
        return queue(args)
    if args.get("mode") in ("songs.read", "songs.commit"):
        return soundtrack(args)
    if args.get("mode") in ("rules.read", "rules.commit"):
        return rules(args)
    if args.get("mode") in ("search.read", "search.commit"):
        return searches(args)
    if args.get("mode") in ("artwork.put", "artwork.get"):
        return artwork(args)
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
