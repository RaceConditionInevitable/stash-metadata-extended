"""M1 only. Use a fresh lab, never target the existing dev database."""

import io
import json
import os
import secrets
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlsplit

import bcrypt
import yaml

import smx_dev as dev

SOURCE = dev.ROOT / "tests/m1"


@contextmanager
def sandbox(*, probe_helper=True):
    dev.free()
    dev.require(dev.check_plugins(), "Deploy the reviewed shell first")
    dev.verify_tools()
    base = dev.D
    lab = Path(tempfile.mkdtemp(dir=base / "run", prefix="m1-")).resolve()
    dev.require(lab.parent == base / "run", "Unsafe temporary lab")
    (lab / "owner").write_text(str(dev.ROOT))
    (lab / "m1-only").touch()
    with patch.multiple(
        dev,
        D=lab,
        PID=lab / "run/process.json",
        CFG=lab / "config/config.yml",
        EXE=lab / "bin" / dev.EXE.name,
        MAP=lab / "database/fixtures.json",
    ):
        try:
            dev.initialize()
            shutil.copytree(base / "bin", lab / "bin", dirs_exist_ok=True)
            plugin = lab / "plugins/smx"
            shutil.copytree(base / "plugins/smx", plugin)
            if probe_helper:
                shutil.copyfile(SOURCE / "helper.py", plugin / "helper.py")
                manifest = plugin / "smx.yml"
                settings = yaml.safe_load(manifest.read_text())
                settings.update(
                    interface="raw",
                    exec=[sys.executable, "-I", "{pluginDir}/helper.py"],
                    tasks=[{"name": "Ping", "defaultArgs": {"mode": "ping"}}],
                )
                manifest.write_text(yaml.safe_dump(settings))
            (lab / "config/smx-files.json").write_text(
                json.dumps(dev.plugin_inventory(plugin))
            )
            yield
        finally:
            dev.owned()
            dev.free()
            dev.require((lab / "m1-only").is_file(), "Missing lab marker")
            for attempt in range(40):
                try:
                    shutil.rmtree(lab)
                    break
                except PermissionError:
                    if attempt == 39:
                        raise
                    dev.inspect_tree(lab)
                    time.sleep(0.25)


@contextmanager
def running(password_hash=""):
    dev.owned()
    child = dev.start(password_hash=password_hash)
    try:
        yield
    finally:
        if child.poll() is None:
            child.terminate()
        child.wait(10)
        dev.PID.unlink()


def verify_schema():
    tool = ["node", str(SOURCE / "schema.mjs")]
    query = subprocess.check_output([*tool, "query"], text=True)
    subprocess.run(tool, input=json.dumps(dev.gql(query)), text=True, check=True)


def inspect_export(url):
    path = urlsplit(url)
    dev.require(
        path.path.startswith("/downloads/") and ".." not in path.path,
        "Unexpected download",
    )
    with dev.owned_connection() as conn:
        conn.request("GET", path.path)
        response = conn.getresponse()
        dev.require(response.status == 200, "Bad export status")
        archive = io.BytesIO(response.read(4 * 1024 * 1024))
    found = set()
    with zipfile.ZipFile(archive) as data:
        for entry in data.infolist():
            if entry.filename.endswith(".json") and entry.file_size < 1024 * 1024:
                obj = json.loads(data.read(entry))
                fields = obj.get("custom_fields", {}) if isinstance(obj, dict) else {}
                for key in ("smx.scene.v1", "smx.tag.v1"):
                    if key in fields:
                        dev.require(
                            fields["sentinel"] == "other"
                            and json.loads(fields[key])
                            == {"version": 1, "value": "M1-test"},
                            "Wrong exported data",
                        )
                        found.add(key)
    dev.require(len(found) == 2, "Incomplete object ZIP")
    (dev.D / "run/objects.zip").write_bytes(archive.getvalue())


def exchange(request):
    status, body = dev.graphql_response(request["query"], request["variables"])
    if (body.get("data") or {}).get("exportObjects"):
        inspect_export(body["data"]["exportObjects"])
    if "errors" in body:
        print(
            "API rejection",
            status,
            [e["message"][:100] for e in body["errors"]],
            flush=True,
        )
    return {"status": status, "body": body}


def exercise(stage):
    ids = json.loads(dev.MAP.read_text())
    command = [
        "node",
        str(SOURCE.parent / "m3/live.ts" if stage == "sync" else SOURCE / "live.ts"),
        stage,
        ids["solo"],
        ids["Action"],
        ids["Legacy"],
        *([ids["Bo"]] if stage == "sync" else []),
    ]
    with subprocess.Popen(
        command,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
        encoding="utf8",
    ) as runner:
        assert runner.stdout and runner.stdin
        try:
            for line in runner.stdout:
                requests = json.loads(line)
                dev.require(1 <= len(requests) <= 2, "Unbounded batch")
                with ThreadPoolExecutor(max_workers=2) as pool:
                    results = list(pool.map(exchange, requests))
                runner.stdin.write(json.dumps(results) + "\n")
                runner.stdin.flush()
        finally:
            runner.stdin.close()
        dev.require(runner.wait(10) == 0, f"{stage} experiment failed")


def main():
    with dev.locked(), sandbox():
        with running():
            verify_schema()
            dev.seed()
            exercise("write")
        with running():
            exercise("restart")
        dev.backup()
        (snapshot,) = (dev.D / "backups").iterdir()
        # Restore the complete stopped copy at the same absolute paths.
        dev.owned()
        dev.free()
        original = dev.D / "run/before-restore"
        original.mkdir()
        for name in dev.DATA:
            (dev.D / name).rename(original / name)
            shutil.copytree(snapshot / name, dev.D / name)
        with running():
            exercise("restore")
        ids = json.loads(dev.MAP.read_text())
        secret = secrets.token_urlsafe(24)
        with running(bcrypt.hashpw(secret.encode(), bcrypt.gensalt()).decode()):
            temp = str(dev.D / "tmp")
            subprocess.run(
                [
                    "node",
                    str(SOURCE / "browser.ts"),
                    ids["solo"],
                    ids["Action"],
                    str(dev.D / "run/objects.zip"),
                ],
                env={
                    **os.environ,
                    "TMPDIR": temp,
                    "TEMP": temp,
                    "TMP": temp,
                    "SMX_TEST_SECRET": secret,
                },
                check=True,
                timeout=60,
            )
    print("M1 disposable lab removed. Original development instance stopped.")


if __name__ == "__main__":
    main()
