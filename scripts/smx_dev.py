"""Disposable local Stash lab. No configurable remote endpoint."""

import argparse
from contextlib import contextmanager
import hashlib
import http.client
import json
import os
from pathlib import Path
import platform
import secrets
import shutil
import socket
import stat
import subprocess
import sys
import time
import urllib.request
from uuid import uuid4

import psutil
import yaml

ROOT = Path(__file__).resolve().parents[1]
D = ROOT / ".dev"
WINDOWS = sys.platform == "win32"
EXE = D / "bin" / ("stash-win.exe" if WINDOWS else "stash-linux")
FFMPEG, FFPROBE = ("ffmpeg.exe", "ffprobe.exe") if WINDOWS else ("ffmpeg", "ffprobe")
if sys.platform == "win32":
    CREATE_FLAGS = subprocess.CREATE_NO_WINDOW
    BIND_OPTION = socket.SO_EXCLUSIVEADDRUSE
else:
    CREATE_FLAGS = 0
    BIND_OPTION = socket.SO_REUSEADDR
CFG = D / "config/config.yml"
PID = D / "run/process.json"
ADDRESS = ("127.0.0.1", 9998)
URL = f"https://github.com/stashapp/stash/releases/download/v0.32.1/{EXE.name}"
SHA = (
    "18f8d0dfc3a216b857bf79d9da2d37d32ca674784f4012073fc2c6420f4a82f0"
    if WINDOWS
    else "56d5ed536c31e1cebf64c0f1350d80f50bd82a9393b0a63d7d28dcf8630f0842"
)
DATA = "config database plugins media generated blobs logs cache metadata scrapers home tmp".split()
SECRETS = ("jwt_secret_key", "session_store_key")


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def inspect_tree(path):
    require(
        path.is_relative_to(D) and ".." not in path.parts and path.resolve() == path,
        f"Unsafe path {path}",
    )
    info = path.lstat()
    if sys.platform == "win32":
        require(
            not info.st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT,
            "Reparse point",
        )
    if path.is_dir():
        for child in path.iterdir():
            inspect_tree(child)
    else:
        require(stat.S_ISREG(info.st_mode), "Expected regular file")
        require(info.st_nlink == 1, "Hard link")


def owned():
    inspect_tree(D)
    require((D / "owner").read_text() == str(ROOT), "Wrong owner")


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def environment():
    env = {"PATH": str(EXE.parent)}
    if WINDOWS:
        env["SystemRoot"] = os.environ["SystemRoot"]
    else:
        env["TMPDIR"] = str(D / "tmp")
    for key in ("HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "TEMP", "TMP"):
        env[key] = str(D / ("tmp" if key in ("TEMP", "TMP") else "home"))
    env.update(HTTPS_PROXY="http://127.0.0.1:0", HTTP_PROXY="http://127.0.0.1:0")
    return env


def run(*args):
    return subprocess.check_output(
        args,
        cwd=D,
        env=environment(),
        creationflags=CREATE_FLAGS,
        text=True,
    )


def config():
    paths = dict(
        database="database/stash.sqlite",
        cache="cache",
        metadata="metadata",
        generated="generated",
        blobs_path="blobs",
        plugins_path="plugins",
        scrapers_path="scrapers",
        backup_directory_path="database",
        ffmpeg_path=f"bin/{FFMPEG}",
        ffprobe_path=f"bin/{FFPROBE}",
    )
    return {
        **{k: str(D / v) for k, v in paths.items()},
        "host": ADDRESS[0],
        "port": ADDRESS[1],
        "nobrowser": True,
        "stash": [{"path": str(D / "media")}],
        "blobs_storage": "FILESYSTEM",
        "plugins": {"package_sources": []},
        "scrapers": {"package_sources": []},
    }


def initialize():
    for directory in DATA + ["run", "backups", "bin"]:
        (D / directory).mkdir(exist_ok=True)
    if not CFG.exists():
        settings = config()
        for key in SECRETS:
            settings[key] = secrets.token_hex(32)
        CFG.write_text(yaml.safe_dump(settings), encoding="utf8")


def setup():
    initialize()
    if not EXE.exists():
        temp = EXE.with_suffix(".part")
        with (
            urllib.request.urlopen(URL, timeout=90) as response,
            temp.open("wb") as out,
        ):
            require(response.url.startswith("https://"), "Insecure redirect")
            shutil.copyfileobj(response, out)
        require(digest(temp) == SHA, "Bad download")
        temp.replace(EXE)
    require(digest(EXE) == SHA, "Wrong Stash digest")
    if not WINDOWS:
        EXE.chmod(0o700)
    print(run(EXE, "--version"))
    for name in (FFMPEG, FFPROBE):
        target = EXE.parent / name
        if not target.exists():
            source = shutil.which(name)
            if not source:
                raise RuntimeError(f"Install standalone {name} on PATH")
            shutil.copyfile(source, target)
        source = shutil.which(name)
        require(
            source and digest(Path(source)) == digest(target),
            "FFmpeg installation changed",
        )
        if not WINDOWS:
            target.chmod(0o700)
        print(run(target, "-version").splitlines()[0])
    (D / "bin/tools.json").write_text(json.dumps(tool_hashes()))


def tool_hashes():
    return {name: digest(EXE.parent / name) for name in (FFMPEG, FFPROBE)}


def verify_tools():
    require(
        json.loads((D / "bin/tools.json").read_text()) == tool_hashes(),
        "FFmpeg binaries changed",
    )


def listeners():
    return [
        (tuple(c.laddr), c.pid)
        for c in psutil.net_connections("tcp")
        if c.status == "LISTEN" and c.laddr.port == ADDRESS[1]
    ]


def free():
    require(not PID.exists() and not listeners(), "Process record or occupied port")
    for proc in psutil.process_iter(["name"]):
        if (proc.info["name"] or "").lower() == EXE.name:
            require(Path(proc.exe()) != EXE, "Untracked dev executable")
    with socket.socket() as sock:
        sock.setsockopt(socket.SOL_SOCKET, BIND_OPTION, 1)
        sock.bind(ADDRESS)


def process():
    record = json.loads(PID.read_text())
    proc = psutil.Process(record["pid"])
    require(
        proc.create_time() == record["start"]
        and Path(proc.exe()) == EXE
        and proc.cmdline()[1:] == flags(),
        "Foreign process",
    )
    return proc


def flags():
    return ["--config", str(CFG), "--host", ADDRESS[0], "--port", "9998", "--nobrowser"]


def plugin_inventory(folder):
    inspect_tree(folder)
    return {
        str(p.relative_to(folder)): digest(p) if p.is_file() else None
        for p in folder.rglob("*")
    }


def check_plugins():
    plugins = D / "plugins"
    require(not any((D / "scrapers").iterdir()), "Unexpected scrapers")
    if not any(plugins.iterdir()):
        return False
    record = D / "config/smx-files.json"
    require(
        record.is_file()
        and list(plugins.iterdir()) == [plugins / "smx"]
        and plugin_inventory(plugins / "smx") == json.loads(record.read_text()),
        "Unknown or changed plugin files",
    )
    return True


def npm(script, **extra):
    executable = shutil.which("npm.cmd" if WINDOWS else "npm")
    if not executable:
        raise RuntimeError("npm missing")
    temp = str(D / "tmp")
    subprocess.run(
        [executable, "run", script],
        cwd=ROOT,
        check=True,
        env={
            **{k: v for k, v in os.environ.items() if not k.startswith("STASH_")},
            "TMPDIR": temp,
            "TEMP": temp,
            "TMP": temp,
            "npm_config_cache": str(D / "tmp/npm"),
            **extra,
        },
    )


def deploy(*, playground=False):
    exists = check_plugins()
    if PID.exists():
        status()
        require(exists, "Stop Stash for initial deploy")
    else:
        free()
    build = D / ("run/playground" if playground else "run/build")
    if build.exists():
        shutil.rmtree(build)
    npm("build:playground" if playground else "build")
    inspect_tree(build)

    # Bind the raw operation to the locked dev interpreter. No PATH search.
    manifest = build / "smx.yml"
    settings = yaml.safe_load(manifest.read_text())
    require(
        settings["exec"] == ["python", "-I", "-B", "{pluginDir}/taxonomy.py"],
        "Unexpected helper command",
    )
    settings["exec"][0] = sys.executable
    manifest.write_text(yaml.safe_dump(settings))
    inventory = plugin_inventory(build)
    assets = build / "app/assets"
    expected = {"entry.js", "smx.yml", "taxonomy.py", "app", "app/index.html", "app/assets"}
    for extension in ("js", "css"):
        (asset,) = assets.glob(f"index-*.{extension}")
        expected.add(asset.relative_to(build).as_posix())
    require({Path(p).as_posix() for p in inventory} == expected, "Unexpected bundle")
    target = D / "plugins/smx"
    check_plugins()
    old = D / "run/previous"
    if old.exists():
        shutil.rmtree(old)
    if exists:
        target.rename(old)
    try:
        build.rename(target)
        record = D / "config/smx-files.json"
        tmp = record.with_suffix(".tmp")
        tmp.write_text(json.dumps(inventory, sort_keys=True))
        tmp.replace(record)
    except OSError:
        if target.exists():
            target.rename(build)
        if exists:
            old.rename(target)
        raise
    print("Deployed", target, flush=True)


def sources():
    files = [ROOT / "vite.config.ts", ROOT / "package.json"]
    for folder in ("src", "plugin"):
        files.extend(p for p in (ROOT / folder).rglob("*") if p.is_file())
    return {p: p.stat().st_mtime_ns for p in files}


@contextmanager
def locked():
    owned()
    with (D / "lock").open("a+b") as lock:
        if sys.platform == "win32":
            import msvcrt

            lock.seek(0)
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl

            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


def watch():
    # Keep status and stop available between builds. Bind this watcher to one run.
    with locked():
        require(PID.is_file(), "Start the deployed instance before watch")
        owner = process()
        last = sources()
        deploy()
    try:
        while owner.is_running():
            time.sleep(1)
            current = sources()
            if current != last:
                last = current
                try:
                    with locked():
                        if not PID.exists() or process() != owner:
                            return
                        deploy()
                except subprocess.CalledProcessError:
                    print("Build failed. Waiting for changes.")
    except KeyboardInterrupt:
        return


def smoke():
    free()
    require(check_plugins(), "Deploy first")
    try:
        deploy(playground=True)
        check_gallery(True)
        browser_modes(("playground",))
    finally:
        deploy()
    check_gallery(False)
    browser_modes(("normal", "disabled", "auth"))


def check_gallery(expected):
    assets = D / "plugins/smx/app/assets"
    bundle = "".join(p.read_text(encoding="utf-8") for p in assets.iterdir())
    for marker in (
        "dev/components", "Violet crossing", "Narrow preview", "swatches",
        "Fixture view", "Draft note", "Contextual conditions",
    ):
        require((marker in bundle) == expected, f"Unexpected gallery bundle: {marker}")


def browser_modes(modes):
    import bcrypt

    original = CFG.read_bytes()
    for mode in modes:
        secret = secrets.token_urlsafe(24) if mode == "auth" else ""
        hashed = (
            bcrypt.hashpw(secret.encode(), bcrypt.gensalt()).decode() if secret else ""
        )
        try:
            child = start(disabled=mode == "disabled", password_hash=hashed)
            try:
                npm("smoke", SMX_MODE=mode, SMX_TEST_SECRET=secret)
            finally:
                child.terminate()
                child.wait(10)
                PID.unlink()
        finally:
            CFG.write_bytes(original)


def start(*, disabled=False, password_hash=""):
    free()
    require(digest(EXE) == SHA, "Wrong binary")
    verify_tools()
    check_plugins()
    settings = yaml.safe_load(CFG.read_text(encoding="utf8"))
    require(
        all(isinstance(settings.get(key), str) for key in SECRETS), "Missing secret"
    )
    # Stash writes configurePlugin data under plugins.settings. Preserve only
    # the locally managed plugin, never load other plugin configuration.
    plugins = settings.get("plugins")
    require(isinstance(plugins, dict), "Invalid plugin configuration")
    saved = plugins.pop("settings", {})
    require(
        isinstance(saved, dict) and set(saved) <= {"smx"}, "Unexpected plugin settings"
    )
    require(all(settings.get(k) == v for k, v in config().items()), "Changed config")
    # Stash expands defaults. Only pass known settings back to the executable.
    safe = {
        **config(),
        **{k: settings[k] for k in SECRETS},
        "notifications_enabled": False,
    }
    if saved:
        safe["plugins"]["settings"] = saved
    if disabled:
        safe["plugins"]["disabled"] = ["smx"]
    if password_hash:
        safe.update(username="smx-test", password=password_hash)
    CFG.write_text(yaml.safe_dump(safe), encoding="utf8")
    with (D / "logs/start.log").open("ab") as out:
        child = subprocess.Popen(
            [EXE, *flags()],
            cwd=D,
            env=environment(),
            stdin=subprocess.DEVNULL,
            stdout=out,
            stderr=out,
            creationflags=CREATE_FLAGS,
            start_new_session=not WINDOWS,
        )
    try:
        PID.write_text(
            json.dumps(
                dict(pid=child.pid, start=psutil.Process(child.pid).create_time())
            )
        )
        for _ in range(120):
            require(child.poll() is None, "Startup failed, see .dev/logs/start.log")
            if listeners() == [(ADDRESS, process().pid)]:
                if not password_hash:
                    status()
                return child
            time.sleep(0.25)
        raise RuntimeError("Listener verification failed")
    except BaseException:
        # Popen retains the original Windows process handle even on PID reuse.
        if child.poll() is None:
            child.terminate()
        child.wait(10)
        PID.unlink(missing_ok=True)
        raise


@contextmanager
def owned_connection():
    proc = process()
    conn = http.client.HTTPConnection(*ADDRESS, timeout=5)
    try:
        conn.connect()
        local = conn.sock.getsockname()
        require(
            any(
                c.pid == proc.pid
                and tuple(c.laddr) == ADDRESS
                and tuple(c.raddr) == local
                for c in psutil.net_connections("tcp")
            ),
            "Foreign connection",
        )
        yield conn
    finally:
        conn.close()


def graphql_response(query, variables):
    with owned_connection() as conn:
        conn.request(
            "POST",
            "/graphql",
            json.dumps(dict(query=query, variables=variables)),
            {"Content-Type": "application/json"},
        )
        response = conn.getresponse()
        return response.status, json.load(response)


def gql(query, **variables):
    code, result = graphql_response(query, variables)
    require(code == 200 and "errors" not in result, str(result.get("errors")))
    return result["data"]


def status():
    require(listeners() == [(ADDRESS, process().pid)], "Unexpected listener")
    result = gql("""{version{version} configuration{general{
        stashes{path} databasePath generatedPath metadataPath cachePath blobsPath
        pluginsPath scrapersPath backupDirectoryPath ffmpegPath ffprobePath configFilePath
        deleteTrashPath pluginPackageSources{name} scraperPackageSources{name}
    }}}""")
    require(result["version"]["version"] == "v0.32.1", "Unexpected version")
    values = result["configuration"]["general"]
    paths = config()
    expected = dict(
        stashes=paths["stash"],
        databasePath=paths["database"],
        generatedPath=paths["generated"],
        metadataPath=paths["metadata"],
        cachePath=paths["cache"],
        blobsPath=paths["blobs_path"],
        pluginsPath=paths["plugins_path"],
        scrapersPath=paths["scrapers_path"],
        backupDirectoryPath=paths["backup_directory_path"],
        ffmpegPath=paths["ffmpeg_path"],
        ffprobePath=paths["ffprobe_path"],
        configFilePath=str(CFG),
        deleteTrashPath="",
        pluginPackageSources=[],
        scraperPackageSources=[],
    )
    require(values == expected, "Unexpected effective paths or sources")
    print("v0.32.1", ADDRESS, "PID", process().pid, "paths verified", D)


def stop():
    proc = process()
    if listeners():
        status()
        require(not gql("{jobQueue{id}}")["jobQueue"], "Jobs active")
    require(process() == proc, "Process changed")
    proc.terminate()
    proc.wait(10)
    PID.unlink()
    print("Stopped", proc.pid)


SCENES = "empty solo unknown variants defeat group multi-song legacy external ambiguous".split()
MAP = D / "database/fixtures.json"


def videos():
    for index, key in enumerate(SCENES):
        target = D / "media" / (key + ".mp4")
        if not target.exists() or not MAP.exists():
            temp = D / "tmp" / target.name
            run(
                EXE.parent / FFMPEG,
                "-nostdin",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "lavfi",
                "-i",
                f"color=c=0x{(index + 1) * 1300013:06x}:s=320x180:r=24",
                "-f",
                "lavfi",
                "-i",
                f"sine=frequency={330 + index * 44}:sample_rate=44100",
                "-t",
                "3",
                "-vf",
                "negate=enable=gte(t\\,1.5)",
                "-threads",
                "1",
                "-c:v",
                "libx264",
                "-c:a",
                "aac",
                "-fflags",
                "+bitexact",
                temp,
            )
            if target.exists():
                require(digest(target) == digest(temp), "Unrecognized fixture media")
                temp.unlink()
            else:
                temp.replace(target)


def library():
    data = gql("""{
        findScenes(filter:{per_page:50}){count scenes{id files{path} tags{id} performers{id}}}
        findTags(filter:{per_page:50}){count tags{id name}}
        findPerformers(filter:{per_page:50}){count performers{id name}}
    }""")
    result = {}
    for kind in ("scenes", "tags", "performers"):
        page = data["find" + kind.title()]
        require(page["count"] == len(page[kind]), "Fixture library exceeds limit")
        result[kind] = page[kind]
    return result


def registry(document=None):
    query = (ROOT / "src/adapters/stash/probe.graphql").read_text()
    operation = query[query.index("mutation Operation") : query.index("mutation Task")]
    args = (
        {"mode": "taxonomy.read"}
        if document is None
        else {"mode": "taxonomy.commit", "document": json.dumps(document)}
    )
    return gql(operation, plugin="smx", args=args)["runPluginOperation"]


def playground_taxonomy():
    def slot(role, subject="character", count=1):
        return dict(
            id=role.lower(), label=role, allowedTypes=[subject], min=count, max=count
        )

    wearer = [slot("Wearer", "appearance")]
    actor = [slot("Actor")]
    scene = [slot("Scene", "scene")]
    groups = {
        "Clothing": {
            "Outfits": dict.fromkeys(
                ["School Uniform", "Suit", "Dress", "Armor"], wearer
            ),
            "Outerwear": dict.fromkeys(
                ["Hoodie", "Jacket", "Cloak", "Raincoat"], wearer
            ),
            "Accessories": dict.fromkeys(["Glasses", "Scarf", "Gloves", "Hat"], wearer),
        },
        "Actions": {
            "Movement": dict.fromkeys(
                ["Running", "Jumping", "Flying", "Dancing"], actor
            ),
            "Expressions": dict.fromkeys(
                ["Smiling", "Crying", "Laughing", "Shouting"], actor
            ),
            "Interactions": {
                "Chasing": [slot("Chaser"), slot("Target")],
                "Rescuing": [slot("Rescuer"), slot("Rescued")],
                "Dueling": [slot("Duelists", count=2)],
                "Holding Hands": [slot("Participants", count=2)],
            },
        },
        "Scene": {
            "Setting": dict.fromkeys(["City", "Forest", "Beach", "Classroom"], scene),
            "Atmosphere": dict.fromkeys(["Sunset", "Night", "Rain", "Snow"], scene),
            "Editing": dict.fromkeys(
                ["Slow Motion", "Split Screen", "Flashback", "Montage"], scene
            ),
        },
    }
    categories: list[dict] = []
    tags = {}

    def category(label, parent=None):
        key = (parent or "playground") + "-" + label.lower()
        categories.append(
            dict(
                id=key,
                label=label,
                description="",
                artwork=None,
                kind="leaf" if parent else "branch",
                order=len(categories),
                primary=parent,
                secondary=[],
            )
        )
        return key

    for root, leaves in groups.items():
        parent = category(root)
        for label, definitions in leaves.items():
            leaf = category(label, parent)
            for name, slots in definitions.items():
                signature = dict(
                    id=slots[0]["id"],
                    slots=slots,
                    intervalPolicy="optional",
                    repeatable=label == "Interactions",
                    allowSameEntityAcrossSlots=False,
                )
                tags[name] = dict(primary=leaf, signatures=[signature])
    return categories, tags


def seed_tags():
    """Extend an existing lab without replaying its scene associations."""
    status()
    records = json.loads(MAP.read_text())
    require(records.get("complete"), "Run seed first")
    state = registry()
    require(state["pending"] is None, "Finish pending taxonomy edits first")
    instance = state["instanceId"] or str(uuid4())
    categories, definitions = playground_taxonomy()
    existing = {row["id"]: row for row in state["categories"]}
    missing = []
    for category in categories:
        key = category["id"]
        if key in existing:
            require(existing[key] == category, "Edited fixture category " + key)
        else:
            missing.append(category)

    tags = library()["tags"]
    require(
        len(tags) + len(definitions.keys() - records.get("playground", {}).keys()) <= 50,
        "Expanded fixture exceeds library limit",
    )
    ids = records.setdefault("playground", {})
    field = "smx.tag.v1"

    def extension(name, tag_id):
        return dict(
            version=1,
            instanceId=instance,
            tagId=tag_id,
            revision=1,
            definitionRevision=1,
            catalogKey=None,
            secondary=[],
            artwork=None,
            **definitions[name],
        )

    def read(tag_id):
        row = gql("query($id:ID!){findTag(id:$id){name custom_fields}}", id=tag_id)[
            "findTag"
        ]
        return row["name"], json.loads(row["custom_fields"].get(field, "null"))

    # Preflight every identity before creating categories or tags.
    for name in definitions:
        matches = [t["id"] for t in tags if t["name"].casefold() == name.casefold()]
        if name in ids:
            require(matches == [ids[name]], "Changed fixture mapping " + name)
            require(
                read(ids[name]) == (name, extension(name, ids[name])),
                "Edited fixture tag " + name,
            )
        else:
            require(not matches, "Unowned fixture name " + name)

    if missing:
        updated = dict(
            state,
            instanceId=instance,
            revision=state["revision"] + 1,
            categories=state["categories"] + missing,
        )
        require(
            registry(updated) == updated and registry() == updated, "Registry conflict"
        )

    for name in definitions:
        if name in ids:
            continue
        tag_id = gql(
            "mutation($i:TagCreateInput!){tagCreate(input:$i){id}}",
            i={"name": name, "ignore_auto_tag": True},
        )["tagCreate"]["id"]
        value = extension(name, tag_id)
        gql(
            "mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}",
            i={"id": tag_id, "custom_fields": {"partial": {field: json.dumps(value)}}},
        )
        require(read(tag_id) == (name, value), "Fixture verification failed " + name)
        ids[name] = tag_id
        save_mapping(records)
    print(
        "Verified",
        len(categories),
        "categories and",
        len(definitions),
        "playground tags",
    )


def save_mapping(records):
    temp = MAP.with_suffix(".tmp")
    temp.write_text(json.dumps(records, sort_keys=True, indent=2))
    temp.replace(MAP)


def seed():
    status()
    verify_tools()
    videos()
    files = {str(D / "media" / (k + ".mp4")): k for k in SCENES}
    require({str(p) for p in (D / "media").iterdir()} == set(files), "Unexpected media")
    records = json.loads(MAP.read_text()) if MAP.exists() else {}
    hashes = {key: digest(Path(path)) for path, key in files.items()}
    require(records.setdefault("hashes", hashes) == hashes, "Media changed")
    data = library()
    if len(data["scenes"]) < len(files):
        job = gql(
            "mutation($i:ScanMetadataInput!){metadataScan(input:$i)}",
            i={"paths": [str(D / "media")]},
        )["metadataScan"]
        for _ in range(90):
            time.sleep(1)
            state = gql(
                "query($i:FindJobInput!){findJob(input:$i){status}}", i={"id": job}
            )["findJob"]
            if state and state["status"] == "FINISHED":
                break
        else:
            raise RuntimeError("Scan did not complete")
        data = library()

    def remember(key, value):
        require(records.setdefault(key, value) == value, f"Changed mapping {key}")
        save_mapping(records)

    scenes = {}
    for row in data["scenes"]:
        (file,) = row["files"]
        key = files[file["path"]]
        scenes[key] = row
        remember(key, row["id"])
    require(set(scenes) == set(SCENES), "Incomplete scan")
    for kind, names in [
        ("tag", ["Action", "Legacy"]),
        ("performer", ["Ada", "Bo", "Cy"]),
    ]:
        for key in names:
            name = "SMX " + key
            matches = [
                r for r in data[kind + "s"] if r["name"].casefold() == name.casefold()
            ]
            if matches:
                (match,) = matches
                require(records.get(key) == match["id"], "Unowned or ambiguous name")
            else:
                require(key not in records, "Mapped record missing")
                operation = kind + "Create"
                query = f"mutation($i:{kind.title()}CreateInput!){{{operation}(input:$i){{id}}}}"
                remember(key, gql(query, i={"name": name})[operation]["id"])

    associations: dict[str, list[str]] = dict(
        solo=["Ada"],
        variants=["Ada"],
        defeat=["Ada", "Bo"],
        group=["Ada", "Bo", "Cy"],
        legacy=[],
    )
    for key, names in associations.items():
        row = scenes[key]
        update = {"id": row["id"]}
        for kind, keys in [
            ("performer", names),
            ("tag", ["Legacy" if key == "legacy" else "Action"]),
        ]:
            current = {item["id"] for item in row[kind + "s"]}
            wanted = {records[k] for k in keys}
            if current != wanted:
                require(
                    not current and "complete" not in records,
                    "Fixture association changed",
                )
                update[kind + "_ids"] = sorted(wanted)
        if len(update) > 1:
            gql("mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}", i=update)
    remember("complete", True)
    print("Seeded", len(scenes), "scenes, 2 tags, 3 performers", digest(MAP))


def backup():
    free()
    target = D / "backups" / secrets.token_hex(8)
    target.mkdir()
    for name in DATA:
        shutil.copytree(D / name, target / name)
    (target / "complete").write_text(str(ROOT))
    print("Stopped snapshot", target.name)


def reset(confirm, restore=None):
    owned()
    free()
    require(
        confirm == "RESET-SMX", "Pass --confirm RESET-SMX to erase development data"
    )
    if restore:
        require(
            len(restore) == 16 and all(c in "0123456789abcdef" for c in restore),
            "Invalid snapshot ID",
        )
        source = D / "backups" / restore
        require(
            (source / "complete").read_text() == str(ROOT)
            and all((source / n).is_dir() for n in DATA),
            "Incomplete snapshot",
        )
    for name in DATA:
        path = D / name
        if path.exists():
            inspect_tree(path)
            shutil.rmtree(path)
        if restore:
            shutil.copytree(source / name, path)
    initialize()
    print("Restored" if restore else "Reset", D)


def main():
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("setup").add_argument("--stash-version", choices=["0.32.1"])
    for command in (
        "start",
        "stop",
        "status",
        "seed",
        "seed-tags",
        "backup",
        "deploy",
        "playground",
        "watch",
        "test",
    ):
        commands.add_parser(command)
    destroy = commands.add_parser("reset")
    destroy.add_argument("--confirm")
    destroy.add_argument("--restore")
    args = parser.parse_args()
    try:
        require(
            (WINDOWS and platform.machine() == "AMD64")
            or (sys.platform == "linux" and platform.machine() == "x86_64"),
            "Windows or Linux x64 only",
        )
        if args.command == "setup" and not D.exists():
            D.mkdir(mode=0o700)
            (D / "owner").write_text(str(ROOT))
        if args.command == "watch":
            return watch()
        with locked():
            if args.command == "setup":
                free()
                setup()
            elif args.command == "reset":
                reset(args.confirm, args.restore)
            elif args.command in ("deploy", "playground"):
                deploy(playground=args.command == "playground")
            elif args.command == "start":
                start()
            elif args.command in ("status", "stop") and not PID.exists():
                free()
                print("Stopped")
            else:
                {
                    "test": smoke,
                    "stop": stop,
                    "status": status,
                    "seed": seed,
                    "seed-tags": seed_tags,
                    "backup": backup,
                }[args.command]()
    except (
        RuntimeError,
        ValueError,
        KeyError,
        OSError,
        psutil.Error,
        subprocess.SubprocessError,
        http.client.HTTPException,
    ) as exc:
        sys.exit(f"smx-dev: {exc}")
    except yaml.YAMLError:
        sys.exit("Invalid development config")


if __name__ == "__main__":
    main()
