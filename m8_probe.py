"""M8 guided and free-form journeys in a disposable synthetic lab."""
import json
from pathlib import Path

from m1_probe import dev, running, sandbox, verify_schema
from m4a_probe import fixtures
from m5_probe import browser, native
from m6_probe import document


def journey(stage, scene):
    dev.owned()
    assert (dev.D / "m1-only").is_file()
    dev.npm("smoke", SMX_MODE="m8-" + stage, SMX_SCENE=scene,
            SMX_EMPTY=json.loads(dev.MAP.read_text())["group"], SMX_LAB_DB=dev.config()["database"])


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            fixtures()
            scene = json.loads(dev.MAP.read_text())["solo"]
            browser("create", scene)
            baseline = native(scene)
            doc = document(scene)
            definitions = json.loads(Path("fixtures/tag-definitions.json").read_text())["definitions"]
            glasses = definitions[0]
            tag = dev.gql(
                "mutation($i:TagCreateInput!){tagCreate(input:$i){id}}", i={"name": "Glasses"}
            )["tagCreate"]["id"]
            ext = dict(version=1, instanceId=doc["instanceId"], tagId=tag, revision=1,
                       definitionRevision=1, catalogKey=None, primary=None, secondary=[],
                       artwork=None, signatures=glasses["signatures"])
            dev.gql("mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}", i={
                "id": tag, "custom_fields": {"partial": {"smx.tag.v1": json.dumps(ext)}}
            })
            empty = json.loads(dev.MAP.read_text())["group"]
            untouched = native(empty)
            journey("cancel", scene)
            assert native(empty) == untouched
            assert native(scene) == baseline
            journey("save", scene)
            saved = document(scene)
            assert saved["revision"] == doc["revision"] + 1
            assert len(saved["assignments"]) == 1
            assert saved["assignments"][0]["slots"]["wearer"][0]["id"] == doc["appearances"][-1]["id"]
            assert tag in [t["id"] for t in native(scene)["tags"]]
            assert saved["characters"] == doc["characters"]
            assert {r["status"] for r in saved["reviewStates"]} == {
                "answered", "reviewed-unknown", "not-applicable"
            }
        with running():
            assert document(scene) == saved
            journey("restart", scene)
            assert document(scene) == saved


if __name__ == "__main__":
    main()
