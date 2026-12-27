"""M12A.5d integrated A.5 acceptance verification."""

import base64
import hashlib
import json
import secrets
import shutil
from uuid import uuid4

import bcrypt
import yaml

from m1_probe import dev, running, sandbox, verify_schema
from m12a5a_probe import png_bytes

SCENE_KEY = "smx.scene.v1"
TAG_KEY = "smx.tag.v1"
SENTINEL = "m12a5d.sentinel"
DEFAULT_VALUES = {
    "display": {"theme": "dark", "density": "compact", "navigation": "collapsed"},
    "browse": {
        "scene": {"view": "grid", "size": 310},
        "character": {"view": "grid", "size": 250},
        "tag": {"view": "grid", "size": 170},
        "category": {"view": "grid", "size": 260},
        "song": {"view": "grid", "size": 180},
    },
    "tagging": {"profile": "quick", "mode": "guided", "playerShare": 54},
    "dashboard": [
        {"kind": kind, "visible": True}
        for kind in ("resume", "progress", "contexts", "identification", "pending")
    ],
}
CUSTOM_VALUES = {
    "display": {"theme": "light", "density": "comfortable", "navigation": "expanded"},
    "browse": {
        "scene": {"view": "list", "size": 220},
        "character": {"view": "grid", "size": 250},
        "tag": {"view": "grid", "size": 170},
        "category": {"view": "grid", "size": 260},
        "song": {"view": "list", "size": 210},
    },
    "tagging": {"profile": "detailed", "mode": "free-form", "playerShare": 45},
    "dashboard": [
        {"kind": "resume", "visible": True},
        {"kind": "identification", "visible": True},
        {"kind": "progress", "visible": True},
        {"kind": "contexts", "visible": True},
        {"kind": "pending", "visible": False},
    ],
}


def operation(args):
    return dev.gql(
        'mutation($args:Map!){runPluginOperation(plugin_id:"smx",args:$args)}',
        args=args,
    )["runPluginOperation"]


def scene_snapshot(scene_id):
    return dev.gql(
        "query($id:ID!){findScene(id:$id){id title date details director code rating100 "
        "organized urls tags{id name} performers{id name gender} custom_fields files{id}}}",
        id=scene_id,
    )["findScene"]


def native_snapshot():
    return dev.gql(
        "query{"
        "findScenes(filter:{per_page:50}){scenes{id title date details director code rating100 "
        "organized urls tags{id name} performers{id name gender} custom_fields files{id}}}"
        "findTags(filter:{per_page:50}){tags{id name description custom_fields}}"
        "findPerformers(filter:{per_page:50}){performers{id name gender details alias_list custom_fields}}"
        "}"
    )


def config_snapshot():
    data = yaml.safe_load(dev.CFG.read_text()) or {}
    keys = set(dev.config()) | set(dev.SECRETS) | {"plugins"}
    return {key: data.get(key) for key in sorted(keys)}


def document(scene_id):
    raw = scene_snapshot(scene_id)["custom_fields"].get(SCENE_KEY)
    return json.loads(raw) if raw else None


def write_scene(scene_id, document_value=None, *, raw=None, tag_ids=None):
    fields = {}
    if raw is not None:
        fields[SCENE_KEY] = raw
    elif document_value is not None:
        fields[SCENE_KEY] = json.dumps(document_value)
    update = {"id": scene_id, "custom_fields": {"partial": fields}} if fields else {"id": scene_id}
    if tag_ids is not None:
        update["tag_ids"] = tag_ids
    dev.gql(
        "mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}",
        i=update,
    )


def setup_integrated_instance():
    verify_schema()
    dev.seed()
    ids = json.loads(dev.MAP.read_text())
    state = dev.registry()
    instance = str(uuid4())
    dev.registry(dict(state, instanceId=instance, revision=max(1, state["revision"] + 1)))

    scenes = dev.gql(
        "query{findScenes(filter:{per_page:50}){scenes{id files{id} tags{id}}}}"
    )["findScenes"]["scenes"]
    by_scene = {row["id"]: row for row in scenes}
    # Protect unrelated native data with sentinels before exercising any writes.
    for row in scenes:
        dev.gql(
            "mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}",
            i={"id": row["id"], "custom_fields": {"partial": {SENTINEL: "keep"}}},
        )
    for tag in dev.gql("query{findTags(filter:{per_page:50}){tags{id}}}")["findTags"]["tags"]:
        dev.gql(
            "mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}",
            i={"id": tag["id"], "custom_fields": {"partial": {SENTINEL: "keep"}}},
        )
    for person in dev.gql(
        "query{findPerformers(filter:{per_page:50}){performers{id}}}"
    )["findPerformers"]["performers"]:
        dev.gql(
            "mutation($i:PerformerUpdateInput!){performerUpdate(input:$i){id}}",
            i={"id": person["id"], "custom_fields": {"partial": {SENTINEL: "keep"}}},
        )

    art = png_bytes()
    art_key = "png:" + hashlib.sha256(art).hexdigest()
    operation({"mode": "artwork.put", "key": art_key, "data": base64.b64encode(art).decode()})
    works = [
        dict(id="work-a", title="Night Signal", artists=["Metadata Band"], aliases=["Evening"],
             description="First work description", artwork=art_key, release="2026", rating=82),
        dict(id="work-b", title="Second Work", artists=["Metadata Band"], aliases=["Evening Echo"],
             description="Second work description"),
        dict(id="work-c", title="Archived Work", artists=["Archive Artist"], archived=True),
    ]
    recordings = [
        dict(id="rec-a1", songId="work-a", version="Radio Edit", artists=["Metadata Band"],
             bpm=120, key="C minor", release="2026"),
        dict(id="rec-a2", songId="work-a", version="Slowed", bpm=90, key="D minor",
             isrc="US-SMX-26-00002"),
        dict(id="rec-b1", songId="work-b", version="Original", artists=["Metadata Band"]),
        dict(id="rec-c1", songId="work-c", version="Old Version", archived=True),
    ]
    committed = operation(
        {
            "mode": "songs.commit",
            "document": json.dumps(
                dict(schema_version=1, revision=1, songs=works, recordings=recordings)
            ),
        }
    )
    assert committed["revision"] == 1

    decision_tag = dev.gql(
        'mutation($i:TagCreateInput!){tagCreate(input:$i){id}}',
        i={"name": "M12A Decision"},
    )["tagCreate"]["id"]
    extension = dict(
        version=1,
        instanceId=instance,
        tagId=decision_tag,
        revision=1,
        definitionRevision=1,
        catalogKey=None,
        primary=None,
        secondary=[],
        artwork=None,
        signatures=[
            dict(
                id="base",
                distinctBy="character",
                slots=[
                    dict(
                        id="subject",
                        label="Subject",
                        allowedTypes=["character"],
                        min=1,
                        max=1,
                    )
                ],
            )
        ],
    )
    dev.gql(
        "mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}",
        i={
            "id": decision_tag,
            "custom_fields": {
                "partial": {TAG_KEY: json.dumps(extension), SENTINEL: "keep"}
            },
        },
    )

    def base_doc(key, row):
        return dict(
            schema_version=1,
            revision=1,
            sceneId=row["id"],
            fileId=row["files"][0]["id"],
            instanceId=instance,
            characters=[],
            appearances=[],
            songUsages=[],
            assignments=[],
            externalNativeTagKeys=[],
            reviewStates=[],
        )

    for key, scene_id in ids.items():
        if not isinstance(scene_id, str) or scene_id not in by_scene:
            continue
        row = by_scene[scene_id]
        if key == "empty":
            continue
        if key == "group":
            write_scene(scene_id, raw="{not valid json")
            continue
        doc = base_doc(key, row)
        if key == "solo":
            doc["characters"] = [
                dict(id="solo-u1", label="Unknown 1", identityStatus="unknown", performerId=None)
            ]
            doc["appearances"] = [
                dict(id="solo-a1", characterId="solo-u1", label="Default", intervals=[])
            ]
            doc["songUsages"] = [
                dict(
                    id="solo-1",
                    identityStatus="identified",
                    recordingId="rec-a1",
                    intervals=[dict(start=0.5, end=1.0), dict(start=1.5, end=2.0)],
                ),
                dict(
                    id="solo-2",
                    identityStatus="identified",
                    recordingId="rec-a1",
                    intervals=[dict(start=0.2, end=0.4)],
                ),
            ]
            doc["assignments"] = [
                dict(
                    id="decision-fact",
                    tagKey="native:" + decision_tag,
                    signatureId="base",
                    definitionRevision=1,
                    origin="manual",
                    status="confirmed",
                    intervals=[],
                    slots={"subject": [dict(type="character", id="solo-u1")]},
                )
            ]
            doc["lastProjection"] = {
                "tagIds": sorted([ids["Action"], decision_tag]),
                "performerIds": [],
                "owners": [
                    dict(kind="tag", nativeId=ids["Action"], source="external"),
                    dict(kind="tag", nativeId=decision_tag, source="context", localId="decision-fact"),
                ],
            }
            write_scene(scene_id, doc, tag_ids=sorted([ids["Action"], decision_tag]))
            continue
        if key == "variants":
            doc["characters"] = [
                dict(
                    id="variants-c1",
                    label="Ada lead",
                    identityStatus="identified",
                    performerId=ids["Ada"],
                )
            ]
            doc["appearances"] = [
                dict(id="variants-a1", characterId="variants-c1", label="Default", intervals=[])
            ]
            doc["songUsages"] = [
                dict(id="variants-1", identityStatus="identified", recordingId="rec-a1", intervals=[])
            ]
            doc["reviewStates"] = [
                dict(
                    questionId="roster",
                    entity=dict(type="scene", id=scene_id),
                    status="answered",
                    explicitNone=False,
                    excludedTagKeys=[],
                ),
                dict(
                    questionId="appearance",
                    entity=dict(type="appearance", id="variants-a1"),
                    status="answered",
                    explicitNone=False,
                    excludedTagKeys=[],
                ),
                dict(
                    questionId="scene",
                    entity=dict(type="scene", id=scene_id),
                    status="answered",
                    explicitNone=False,
                    excludedTagKeys=[],
                ),
            ]
        elif key == "unknown":
            doc["characters"] = [
                dict(id="unknown-u1", label="Unknown 1", identityStatus="unknown", performerId=None)
            ]
            doc["appearances"] = [
                dict(id="unknown-a1", characterId="unknown-u1", label="Default", intervals=[])
            ]
            doc["songUsages"] = [
                dict(
                    id="local-unknown-1",
                    identityStatus="unknown",
                    recordingId=None,
                    label="Mystery cue",
                    intervals=[dict(start=0.1, end=0.3)],
                ),
                dict(
                    id="local-unknown-2",
                    identityStatus="unknown",
                    recordingId=None,
                    label="Mystery two",
                    intervals=[],
                ),
            ]
        elif key == "legacy":
            doc["characters"] = [
                dict(id="legacy-u1", label="Unknown local", identityStatus="unknown", performerId=None)
            ]
            doc["appearances"] = [
                dict(id="legacy-a1", characterId="legacy-u1", label="Default", intervals=[])
            ]
            doc["songUsages"] = [
                dict(
                    id="legacy-1",
                    identityStatus="identified",
                    recordingId="rec-a2",
                    intervals=[dict(start=0.25, end=0.75)],
                )
            ]
            doc["reviewStates"] = [
                dict(
                    questionId="roster",
                    entity=dict(type="scene", id=scene_id),
                    status="reviewed-unknown",
                ),
                dict(
                    questionId="scene",
                    entity=dict(type="scene", id=scene_id),
                    status="not-applicable",
                ),
            ]
        write_scene(scene_id, doc)
    return ids, instance, decision_tag


def assert_protected_state(ids):
    native = native_snapshot()
    assert all(row["custom_fields"].get(SENTINEL) == "keep" for row in native["findScenes"]["scenes"])
    assert all(row["custom_fields"].get(SENTINEL) == "keep" for row in native["findTags"]["tags"])
    assert all(
        row["custom_fields"].get(SENTINEL) == "keep"
        for row in native["findPerformers"]["performers"]
    )
    assert native["findScenes"]["scenes"] and native["findTags"]["tags"] and native["findPerformers"]["performers"]
    solo = scene_snapshot(ids["solo"])
    assert {tag["id"] for tag in solo["tags"]} == {ids["Action"]}
    assert json.loads(solo["custom_fields"][SCENE_KEY])["assignments"] == []
    assert solo["organized"] is True
    variants = scene_snapshot(ids["variants"])
    assert variants["organized"] is True
    assert variants["details"] == "External edit during review"
    variant_doc = json.loads(variants["custom_fields"][SCENE_KEY])
    assert any(
        row["questionId"] == "roster"
        and row["entity"] == {"type": "scene", "id": ids["variants"]}
        and row["status"] == "reviewed-unknown"
        for row in variant_doc["reviewStates"]
    )
    assert all("gender" not in row and "name" not in row for row in variant_doc["characters"])
    unknown = scene_snapshot(ids["unknown"])
    unknown_doc = json.loads(unknown["custom_fields"][SCENE_KEY])
    usage = next(row for row in unknown_doc["songUsages"] if row["id"] == "local-unknown-1")
    assert usage["identityStatus"] == "identified"
    assert usage["recordingId"] == "rec-b1"
    assert usage["label"] == "Mystery cue"
    assert usage["intervals"] == [{"start": 0.1, "end": 0.3}]
    assert any(row["id"] == "local-unknown-2" for row in unknown_doc["songUsages"])
    assert unknown["tags"] == []
    catalog = operation({"mode": "songs.read"})
    assert catalog["revision"] == 1
    assert len(catalog["songs"]) == 3 and len(catalog["recordings"]) == 4
    assert next(song for song in catalog["songs"] if song["id"] == "work-a")["title"] == "Night Signal"
    queue = operation({"mode": "queue.read"})
    assert queue["version"] == 1
    assert queue["profile"] == "quick"
    assert queue["ids"] == [ids["solo"], ids["variants"]]
    assert queue["cursor"] == 0
    rules = operation({"mode": "rules.read"})
    assert any(profile["id"] == "zero" for profile in rules["profiles"])


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            ids, instance, decision_tag = setup_integrated_instance()
            config_before = config_snapshot()
            (dev.D / "run/m12a5d-review").mkdir(parents=True, exist_ok=True)
            env = dict(
                SMX_LAB_DB=dev.config()["database"],
                SMX_IDS=json.dumps(ids),
                SMX_INSTANCE=instance,
                SMX_DECISION_TAG=decision_tag,
            )
            dev.npm("smoke", SMX_MODE="m12a5d-main", **env)
            assert config_snapshot() == config_before
            assert_protected_state(ids)
            preferences = operation({"mode": "preferences.read"})
            assert preferences["values"] == CUSTOM_VALUES, preferences
            assert preferences["revision"] == 2, preferences["revision"]
        secret = secrets.token_urlsafe(24)
        with running(
            bcrypt.hashpw(secret.encode(), bcrypt.gensalt()).decode()
        ):
            dev.npm(
                "smoke",
                SMX_MODE="m12a5d-auth",
                SMX_TEST_SECRET=secret,
                **env,
            )
        with running():
            verify_schema()
            # The auth stage reset saved defaults after verifying the custom restart state.
            preferences = operation({"mode": "preferences.read"})
            assert preferences["values"] == DEFAULT_VALUES, preferences
            assert preferences["revision"] == 3, preferences["revision"]
            assert_protected_state(ids)
            assert config_snapshot() == config_before
        dev.backup()
        (snapshot,) = (dev.D / "backups").iterdir()
        dev.owned()
        dev.free()
        original = dev.D / "run/before-restore"
        original.mkdir()
        for name in dev.DATA:
            (dev.D / name).rename(original / name)
            shutil.copytree(snapshot / name, dev.D / name)
        with running():
            verify_schema()
            dev.npm("smoke", SMX_MODE="m12a5d-restored", **env)
            preferences = operation({"mode": "preferences.read"})
            assert preferences["values"] == DEFAULT_VALUES, preferences
            assert_protected_state(ids)
    print("M12A.5d integrated settings, songs, dashboard, queue, batch, layouts and restore verified")


if __name__ == "__main__":
    main()
