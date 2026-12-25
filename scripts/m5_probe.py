"""M5 integration checks. All test writes run in a newly marked synthetic lab."""

import base64
import hashlib
import json
import secrets
import shutil

import bcrypt

from m1_probe import dev, running, sandbox, verify_schema
from m4a_probe import fixtures


def browser(stage, scene, **env):
    dev.owned()
    assert (dev.D / "m1-only").is_file()
    dev.npm(
        "smoke", SMX_MODE="m5-" + stage, SMX_LAB_DB=dev.config()["database"],
        SMX_SCENE=scene, **env,
    )


def native(scene):
    return dev.gql(
        "query($id:ID!){findScene(id:$id){title date details director code rating100"
        " organized urls performers{id} tags{id} custom_fields}}",
        id=scene,
    )["findScene"]


def thumbnail(scene):
    with dev.owned_connection() as conn:
        conn.request("GET", f"/scene/{scene}/screenshot")
        response = conn.getresponse()
        assert response.status == 200 and response.getheader("Content-Type") == "image/jpeg"
        return response.read()


def field(scene, partial):
    dev.gql(
        "mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}",
        i={"id": scene, "custom_fields": {"partial": partial}},
    )


def add_existing_fact(ids, document):
    key = "independent/content/action.svg"
    extension = dict(
        version=1, instanceId=document["instanceId"], tagId=ids["Action"],
        revision=1, definitionRevision=1, catalogKey=key, primary=None, secondary=[],
        artwork=None, signatures=[dict(id="look", slots=[dict(
            id="subject", label="Subject", allowedTypes=["appearance"], min=1, max=1
        )])],
    )
    dev.gql(
        "mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}",
        i={"id": ids["Action"], "custom_fields": {
            "partial": {"smx.tag.v1": json.dumps(extension)}
        }},
    )
    extension.update(tagId=ids["Legacy"], catalogKey=None, signatures=[dict(
        id="scene", slots=[dict(id="target", label="Target", allowedTypes=["scene"], min=1, max=1)]
    )])
    dev.gql(
        "mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}",
        i={"id": ids["Legacy"], "custom_fields": {
            "partial": {"smx.tag.v1": json.dumps(extension)}
        }},
    )
    ref = {"type": "appearance", "id": document["appearances"][-1]["id"]}
    document["assignments"].append(dict(
        id="prior", tagKey=key, signatureId="look", definitionRevision=1,
        slots={"subject": [ref]}, origin="manual", status="draft", intervals=[],
    ))
    document["reviewStates"].append(
        dict(questionId="prior-question", entity=ref, status="reviewed-unknown")
    )
    document["revision"] += 1
    field(ids["solo"], {"smx.scene.v1": json.dumps(document)})


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            fixtures()
            ids = json.loads(dev.MAP.read_text())
            scene = ids["solo"]
            field(scene, {"sentinel": "keep"})
            cover = thumbnail(scene)
            dev.gql(
                "mutation($i:PerformerUpdateInput!){performerUpdate(input:$i){id}}",
                i={"id": ids["Bo"], "image": "data:image/jpeg;base64," +
                   base64.b64encode(thumbnail(ids["group"])).decode(), "gender": "FEMALE"},
            )
            dev.gql(
                "mutation($i:PerformerUpdateInput!){performerUpdate(input:$i){id}}",
                i={"id": ids["Cy"], "gender": "MALE"},
            )
            browser("create", scene)
            row = native(scene)
            assert row["title"] == "Night train" and row["details"] == "Two passengers"
            assert row["date"] == "2026-04-01" and row["organized"]
            assert row["rating100"] == 85 and row["code"] == "TEST-5" and row["director"] == "Sample"
            assert row["performers"] == [{"id": ids["Ada"]}]
            first = json.loads(row["custom_fields"]["smx.scene.v1"])
            assert len(first["characters"]) == 2 and len(first["appearances"]) == 3
            assert all(c["identityStatus"] == "unknown" for c in first["characters"])
            assert first["characters"][1]["references"] == [{"timestamp": 0.5}]
            assert first["appearances"][-1]["intervals"] == [{"start": 0.5, "end": 2}]
            assert first["appearances"][-1]["references"][0]["assetId"].startswith("png:")
            add_existing_fact(ids, first)
            browser("tags", scene)
            browser("identify", scene)
        dev.backup()
        (snapshot,) = (dev.D / "backups").iterdir()
        with running():
            row = native(scene)
            assert row["custom_fields"]["sentinel"] == "keep"
            assert {t["id"] for t in row["tags"]} == {ids["Action"], ids["Legacy"]}
            assert set(row["urls"]) == {"https://example.invalid/a", "https://example.invalid/b"}
            backed_up = row
            browser("untag", scene)
            row = native(scene)
            assert row["tags"] == [{"id": ids["Action"]}]
            assert row["urls"] == []
            assert {p["id"] for p in row["performers"]} == {ids["Ada"], ids["Bo"]}
            doc = json.loads(row["custom_fields"]["smx.scene.v1"])
            expected = first["characters"]
            expected[0].update(identityStatus="identified", performerId=ids["Bo"], label="SMX Bo", gender="FEMALE")
            for key in ("characters", "appearances", "assignments", "reviewStates"):
                assert doc[key] == first[key], key
            assert thumbnail(scene) == cover
            assert dev.gql("{findPerformers(filter:{per_page:1}){count}}")["findPerformers"]["count"] == 3
            browser("restart", scene)
            browser("add", scene)
            added = json.loads(native(scene)["custom_fields"]["smx.scene.v1"])
            assert added["characters"][2]["performerId"] == ids["Ada"]
            assert added["appearances"][-1]["characterId"] == added["characters"][2]["id"]
            browser("unlink", scene)
            unlinked = native(scene)
            assert unlinked["performers"] == [{"id": ids["Bo"]}]
            unlinked_doc = json.loads(unlinked["custom_fields"]["smx.scene.v1"])
            assert unlinked_doc["characters"] == doc["characters"]
            assert unlinked_doc["appearances"] == doc["appearances"]
            dev.gql(
                "mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}",
                i={"id": scene, "performer_ids": [ids["Ada"], ids["Bo"]]},
            )
            browser("add", scene)
            added = json.loads(native(scene)["custom_fields"]["smx.scene.v1"])
            assert added["characters"][2]["performerId"] == ids["Ada"]
            assert added["appearances"][-1]["characterId"] == added["characters"][2]["id"]
            dev.gql(
                "mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}",
                i={"id": scene, "performer_ids": [ids["Ada"]]},
            )
            browser("relink", scene)
            assert {p["id"] for p in native(scene)["performers"]} == {ids["Ada"], ids["Bo"]}
            dev.gql(
                "mutation($i:PerformerDestroyInput!){performerDestroy(input:$i)}",
                i={"id": ids["Ada"]},
            )
            browser("remove", scene)
            removed = json.loads(native(scene)["custom_fields"]["smx.scene.v1"])
            assert removed["characters"] == doc["characters"]
            assert removed["appearances"] == doc["appearances"]
            dev.gql(
                "mutation($i:PerformerDestroyInput!){performerDestroy(input:$i)}",
                i={"id": ids["Bo"]},
            )
            browser("missing", scene)
            repaired = json.loads(native(scene)["custom_fields"]["smx.scene.v1"])
            assert repaired["characters"][0] == {**doc["characters"][0], "performerId": ids["Cy"], "label": "SMX Cy", "gender": "MALE"}
            for key in ("appearances", "assignments", "reviewStates"):
                assert repaired[key] == doc[key]
            assert native(scene)["performers"] == [{"id": ids["Cy"]}]
        dev.owned()
        dev.free()
        original = dev.D / "run/before-restore"
        original.mkdir()
        for name in dev.DATA:
            (dev.D / name).rename(original / name)
            shutil.copytree(snapshot / name, dev.D / name)
        with running():
            restored = native(scene)
            assert restored["custom_fields"] == backed_up["custom_fields"]
            assert restored["urls"] == backed_up["urls"]
            assert restored["tags"] == backed_up["tags"]
            asset = doc["appearances"][-1]["references"][0]["assetId"]
            result = dev.gql(
                "mutation($args:Map!){runPluginOperation(plugin_id:\"smx\",args:$args)}",
                args={"mode": "artwork.get", "key": asset},
            )["runPluginOperation"]
            assert "png:" + hashlib.sha256(base64.b64decode(result["data"])).hexdigest() == asset
            assert thumbnail(scene) == cover
        secret = secrets.token_urlsafe(24)
        with running(bcrypt.hashpw(secret.encode(), bcrypt.gensalt()).decode()):
            browser("restored", scene, SMX_TEST_SECRET=secret, SMX_FRAME=asset)
    print("M5 fields, identities, frame, references, restart, missing performer and restore verified")


if __name__ == "__main__":
    main()
