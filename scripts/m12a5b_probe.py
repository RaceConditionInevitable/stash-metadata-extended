"""M12A.5b dashboard, queue membership/order and verified advancement."""

import json
import shutil
import sys
from uuid import uuid4

import yaml

from m1_probe import dev, running, sandbox, verify_schema

SCENE_KEY = "smx.scene.v1"
SENTINEL = "m12a5b.sentinel"


def write_document(scene_id, file_id, instance, overrides=None, raw=None):
    if raw is not None:
        value = raw
    else:
        doc = dict(
            schema_version=1, revision=1, sceneId=scene_id, fileId=file_id,
            instanceId=instance, characters=[], appearances=[], songUsages=[],
            assignments=[], externalNativeTagKeys=[], reviewStates=[],
        )
        doc.update(overrides or {})
        value = json.dumps(doc)
    dev.gql(
        "mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}",
        i={"id": scene_id, "custom_fields": {"partial": {SCENE_KEY: value}}},
    )


def operation(args):
    return dev.gql(
        "mutation($args:Map!){runPluginOperation(plugin_id:\"smx\",args:$args)}",
        args=args,
    )["runPluginOperation"]


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            dev.seed()
            ids = json.loads(dev.MAP.read_text())
            state = dev.registry()
            instance = str(uuid4())
            dev.registry(dict(state, instanceId=instance, revision=max(1, state["revision"] + 1)))
            rows = dev.gql(
                "query{findScenes(filter:{per_page:50}){scenes{id files{id}}}}"
            )["findScenes"]["scenes"]
            by_scene = {row["id"]: row for row in rows}
            # Keep unrelated custom fields intact and verify that later.
            for row in rows:
                dev.gql(
                    "mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}",
                    i={"id": row["id"], "custom_fields": {"partial": {SENTINEL: "keep"}}},
                )
            for key, scene_id in ids.items():
                if not isinstance(scene_id, str) or scene_id not in by_scene:
                    continue
                file_id = by_scene[scene_id]["files"][0]["id"]
                if key == "empty":
                    continue
                if key == "group":
                    write_document(scene_id, file_id, instance, raw="{not valid json")
                    continue
                overrides = {}
                if key == "solo":
                    overrides = {
                        "characters": [dict(id="solo-u1", label="Unknown 1", identityStatus="unknown", performerId=None)],
                        "appearances": [dict(id="solo-a1", characterId="solo-u1", label="Default", intervals=[])],
                        "songUsages": [dict(id="solo-usage", identityStatus="unknown", recordingId=None,
                                            label="Solo mystery", intervals=[])],
                    }
                elif key == "variants":
                    overrides = {
                        "characters": [dict(id="variants-c1", label="Ada lead", identityStatus="identified",
                                            performerId=ids["Ada"])],
                        "appearances": [dict(id="variants-a1", characterId="variants-c1", label="Default", intervals=[])],
                        "reviewStates": [
                            dict(questionId="roster", entity=dict(type="scene", id=scene_id), status="answered",
                                 explicitNone=False, excludedTagKeys=[]),
                            dict(questionId="appearance", entity=dict(type="appearance", id="variants-a1"),
                                 status="answered", explicitNone=False, excludedTagKeys=[]),
                            dict(questionId="scene", entity=dict(type="scene", id=scene_id), status="answered",
                                 explicitNone=False, excludedTagKeys=[]),
                        ],
                    }
                elif key == "unknown":
                    overrides = {
                        "characters": [dict(id="unknown-u1", label="Unknown 1", identityStatus="unknown", performerId=None)],
                        "appearances": [dict(id="unknown-a1", characterId="unknown-u1", label="Default", intervals=[])],
                        "songUsages": [
                            dict(id="unknown-usage-1", identityStatus="unknown", recordingId=None,
                                 label="Mystery cue", intervals=[]),
                            dict(id="unknown-usage-2", identityStatus="unknown", recordingId=None,
                                 label="Mystery two", intervals=[]),
                        ],
                    }
                elif key == "legacy":
                    overrides = {
                        "characters": [dict(id="legacy-u1", label="Unknown local", identityStatus="unknown", performerId=None)],
                        "appearances": [dict(id="legacy-a1", characterId="legacy-u1", label="Default", intervals=[])],
                        "reviewStates": [
                            dict(questionId="roster", entity=dict(type="scene", id=scene_id),
                                 status="reviewed-unknown"),
                            dict(questionId="scene", entity=dict(type="scene", id=scene_id),
                                 status="not-applicable"),
                        ],
                    }
                write_document(scene_id, file_id, instance, overrides)

            operation({"mode": "queue.commit", "document": json.dumps({
                "version": 1, "revision": 1, "profile": "quick",
                "ids": [ids["solo"], ids["variants"], ids["unknown"]], "cursor": 0,
            })})
            (dev.D / "run/m12a5b-review").mkdir(parents=True, exist_ok=True)
            env = dict(
                SMX_LAB_DB=dev.config()["database"],
                SMX_IDS=json.dumps(ids),
                SMX_INSTANCE=instance,
            )
            dev.npm("smoke", SMX_MODE="m12a5b-browser", **env)
        # Verify unrelated fields and scene evidence were not touched outside reviewed saves.
        with running():
            verify_schema()
            rows = dev.gql(
                "query{findScenes(filter:{per_page:50}){scenes{id custom_fields}}}"
            )["findScenes"]["scenes"]
            for row in rows:
                assert row["custom_fields"].get(SENTINEL) == "keep", row["id"]
            queue = operation({"mode": "queue.read"})
            assert queue["version"] == 1 and queue["profile"] in ("quick", "detailed")
            assert len(queue["ids"]) >= 1
        # Actual Light scheme through the playground colour-scheme control.
        dev.npm("build:playground")
        built = dev.ROOT / ".dev/run/playground"
        lab_build = dev.D / "run/playground"
        if lab_build.exists():
            shutil.rmtree(lab_build)
        shutil.copytree(built, lab_build)
        manifest = lab_build / "smx.yml"
        settings = yaml.safe_load(manifest.read_text())
        assert settings["exec"] == ["python", "-I", "-B", "{pluginDir}/taxonomy.py"]
        settings["exec"][0] = sys.executable
        manifest.write_text(yaml.safe_dump(settings))
        target = dev.D / "plugins/smx"
        shutil.rmtree(target)
        shutil.copytree(lab_build, target)
        record = dev.D / "config/smx-files.json"
        record.write_text(json.dumps(dev.plugin_inventory(target), sort_keys=True))
        with running():
            dev.npm("smoke", SMX_MODE="m12a5b-light", **env)
        print("M12A.5b dashboard, queue and verified advancement passed")


if __name__ == "__main__":
    main()
