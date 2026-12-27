"""M12A.5c settings persistence, precedence and reset verification."""

import json
import yaml
from m1_probe import dev, running, sandbox, verify_schema


def operation(args):
    return dev.gql(
        "mutation($args:Map!){runPluginOperation(plugin_id:\"smx\",args:$args)}",
        args=args,
    )["runPluginOperation"]


def native_snapshot():
    return dev.gql(
        "query{"
        "findScenes(filter:{per_page:50}){scenes{id title date details director code rating100 organized urls "
        "tags{id} performers{id} custom_fields files{id}}}"
        "findTags(filter:{per_page:50}){tags{id name description custom_fields}}"
        "findPerformers(filter:{per_page:50}){performers{id name gender details alias_list custom_fields}}"
        "}"
    )


def config_snapshot():
    data = yaml.safe_load(dev.CFG.read_text()) or {}
    keys = set(dev.config()) | set(dev.SECRETS) | {"plugins"}
    return {key: data.get(key) for key in sorted(keys)}


def helper_snapshot():
    return {
        mode: operation({"mode": mode})
        for mode in (
            "taxonomy.read", "rules.read", "songs.read", "search.read", "queue.read", "preferences.read"
        )
    }


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            dev.seed()
            ids = json.loads(dev.MAP.read_text())
            queue = {"version": 1, "revision": 1, "profile": "quick",
                     "ids": [ids["solo"], ids["variants"]], "cursor": 0}
            assert operation({"mode": "queue.commit", "document": json.dumps(queue)}) == queue
            config_before = config_snapshot()
            native_before = native_snapshot()
            helpers_before = helper_snapshot()
            (dev.D / "run/m12a5c-review").mkdir(parents=True, exist_ok=True)
            env = dict(SMX_LAB_DB=dev.config()["database"], SMX_IDS=json.dumps(ids))
            dev.npm("smoke", SMX_MODE="m12a5c-main", **env)
            assert config_snapshot() == config_before
            assert native_snapshot() == native_before
            helpers_after = helper_snapshot()
            assert helpers_after["queue.read"] == queue
            for mode in ("taxonomy.read", "rules.read", "songs.read", "search.read"):
                assert helpers_after[mode] == helpers_before[mode], mode
            preferences = helpers_after["preferences.read"]
            assert preferences["revision"] == 1
            values = preferences["values"]
            assert values["display"] == {"theme": "light", "density": "comfortable", "navigation": "expanded"}
            assert values["browse"]["scene"] == {"view": "list", "size": 220}
            assert values["browse"]["song"] == {"view": "list", "size": 210}
            assert values["tagging"] == {"profile": "detailed", "mode": "free-form", "playerShare": 45}
            assert values["dashboard"] == [
                {"kind": "resume", "visible": True},
                {"kind": "identification", "visible": True},
                {"kind": "contexts", "visible": True},
                {"kind": "progress", "visible": False},
                {"kind": "pending", "visible": True},
            ]
        with running():
            dev.npm("smoke", SMX_MODE="m12a5c-restart", **env)
            assert config_snapshot() == config_before
            assert native_snapshot() == native_before
            helpers_after_restart = helper_snapshot()
            assert helpers_after_restart["queue.read"] == queue
            for mode in ("taxonomy.read", "rules.read", "songs.read", "search.read"):
                assert helpers_after_restart[mode] == helpers_after[mode], mode
            preferences = helpers_after_restart["preferences.read"]
            values = preferences["values"]
            assert preferences["revision"] > 1
            assert values["display"] == {"theme": "dark", "density": "compact", "navigation": "collapsed"}
            assert values["browse"]["scene"] == {"view": "grid", "size": 310}
            assert values["browse"]["song"] == {"view": "grid", "size": 180}
            assert values["tagging"] == {"profile": "quick", "mode": "guided", "playerShare": 54}
            assert all(row["visible"] for row in values["dashboard"])
            assert [row["kind"] for row in values["dashboard"]] == [
                "resume", "progress", "contexts", "identification", "pending"
            ]
        print("M12A.5c settings persistence, consumers, reset and safety passed")


if __name__ == "__main__":
    main()
