"""M5A character galleries in a disposable, verified Stash lab."""

import base64
import copy
import hashlib
import json
import os
import subprocess

from m1_probe import dev, running, sandbox, verify_schema
from m4a_probe import fixtures
from m5_probe import browser, field, native

KEY = "smx.scene.v1"


def check_gallery(mode, ids, doc):
    dev.owned()
    assert (dev.D / "m1-only").is_file()
    dev.npm(
        "smoke", SMX_MODE=mode, SMX_LAB_DB=dev.config()["database"],
        SMX_SCENE=ids["solo"], SMX_OTHER=ids["group"],
        SMX_LOCAL=doc["characters"][0]["id"], SMX_VARIANT=doc["appearances"][-1]["id"],
    )


def reference_portraits():
    temp = str(dev.D / "tmp")
    data = subprocess.check_output(
        ["node", "tests/m5a/portraits.mjs"], text=True,
        env={**os.environ, "TEMP": temp, "TMP": temp, "TMPDIR": temp},
    )
    portraits = json.loads(data)
    for i, image in enumerate(portraits[:-1]):
        key = "png:" + hashlib.sha256(base64.b64decode(image)).hexdigest()
        result = dev.gql(
            'mutation($args:Map!){runPluginOperation(plugin_id:"smx",args:$args)}',
            args={"mode": "artwork.put", "key": key, "data": image},
        )["runPluginOperation"]
        assert result["key"] == key
        portraits[i] = key
    return portraits


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            fixtures()
            ids = json.loads(dev.MAP.read_text())
            scene, other = ids["solo"], ids["group"]
            field(scene, {"sentinel": "keep"})
            browser("create", scene)
            original = json.loads(native(scene)["custom_fields"][KEY])
            # Copy local IDs deliberately. Only the group character starts identified.
            clone = copy.deepcopy(original)
            file = dev.gql(
                "query($id:ID!){findScene(id:$id){files{id}}}", id=other
            )["findScene"]["files"][0]["id"]
            clone.update(sceneId=other, fileId=file)
            clone.pop("lastProjection", None)
            clone["characters"][0].update(
                identityStatus="identified", performerId=ids["Bo"], label="Conductor",
            )
            clone["appearances"][-1]["label"] = "Uniform"
            clone["appearances"][-1]["references"] = [{"assetId": "png:" + "0" * 64}]
            portraits = reference_portraits()
            clone["characters"][1]["references"] = [{"assetId": portraits[0]}]
            for i in range(12):
                clone["characters"].append(dict(
                    id=f"extra-{i}", label=f"Traveller {i + 1}", identityStatus="unknown",
                    references=[{"assetId": portraits[i + 1]}],
                ))
                clone["appearances"].append(dict(
                    id=f"look-{i}", characterId=f"extra-{i}", label="Default", intervals=[],
                ))
            field(other, {KEY: json.dumps(clone)})
            dev.gql(
                "mutation($i:PerformerUpdateInput!){performerUpdate(input:$i){id}}",
                i={"id": ids["Bo"], "image": "data:image/png;base64," + portraits[-1], "gender": "FEMALE"},
            )
            check_gallery("m5a-identify", ids, original)
        with running():
            row = native(scene)
            assert row["custom_fields"]["sentinel"] == "keep"
            assert {p["id"] for p in row["performers"]} == {ids["Ada"], ids["Bo"]}
            expected = copy.deepcopy(original)
            expected["characters"][0].update(identityStatus="identified", performerId=ids["Bo"], label="SMX Bo", gender="FEMALE")
            saved = json.loads(row["custom_fields"][KEY])
            for key in ("characters", "appearances", "reviewStates", "assignments"):
                assert saved[key] == expected[key], key
            assert json.loads(native(other)["custom_fields"][KEY]) == clone
            check_gallery("m5a-restart", ids, original)
    print("M5A galleries, scoped identification, variants and restart verified")


if __name__ == "__main__":
    main()
