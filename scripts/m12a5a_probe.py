"""M12A.5a song collection, recording-scoped detail and catalog safeguards."""

import base64
import hashlib
import json
import struct
import zlib
from uuid import uuid4

from m1_probe import dev, running, sandbox, verify_schema

KEY = "smx.scene.v1"
SENTINEL = "m12a5a.sentinel"


def png_bytes():
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(
            ">I", zlib.crc32(kind + data) & 0xFFFFFFFF
        )

    raw = b"".join(b"\x00" + bytes(row) for row in (
        [28, 46, 64, 112, 185, 189],
        [112, 185, 189, 28, 46, 64],
    ))
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", 2, 2, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw))
        + chunk(b"IEND", b"")
    )


def operation(args):
    return dev.gql(
        "mutation($args:Map!){runPluginOperation(plugin_id:\"smx\",args:$args)}",
        args=args,
    )["runPluginOperation"]


def scene_rows(ids):
    rows = dev.gql(
        "query{findScenes(filter:{per_page:50}){scenes{id title files{id} custom_fields}}}"
    )["findScenes"]["scenes"]
    by_id = {row["id"]: row for row in rows}
    return {key: by_id[scene_id] for key, scene_id in ids.items() if key in (
        "empty", "solo", "unknown", "variants", "defeat", "group",
        "multi-song", "legacy", "external", "ambiguous",
    )}


def write_document(scene_id, file_id, instance, overrides=None, raw=None):
    if raw is not None:
        doc = raw
    else:
        doc = dict(
            schema_version=1, revision=1, sceneId=scene_id, fileId=file_id,
            instanceId=instance, characters=[], appearances=[], songUsages=[],
            assignments=[], externalNativeTagKeys=[], reviewStates=[],
        )
        doc.update(overrides or {})
        doc = json.dumps(doc)
    dev.gql(
        "mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}",
        i={"id": scene_id, "custom_fields": {"partial": {KEY: doc}}},
    )


def browser(stage, **env):
    dev.owned()
    assert (dev.D / "m1-only").is_file()
    dev.npm(
        "smoke", SMX_MODE="m12a5a-" + stage, SMX_LAB_DB=dev.config()["database"], **env
    )


def native_snapshot(ids):
    rows = dev.gql(
        "query{findScenes(filter:{per_page:50}){scenes{id title date details director code"
        " rating100 organized urls tags{id} performers{id} custom_fields}}}"
    )["findScenes"]["scenes"]
    return {row["id"]: row for row in rows}


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            dev.seed()
            ids = json.loads(dev.MAP.read_text())
            scene = scene_rows(ids)
            state = dev.registry()
            instance = str(uuid4())
            dev.registry(dict(state, instanceId=instance, revision=max(1, state["revision"] + 1)))

            art = png_bytes()
            art_key = "png:" + hashlib.sha256(art).hexdigest()
            operation({"mode": "artwork.put", "key": art_key, "data": base64.b64encode(art).decode()})

            works = [
                dict(id="work-a", title="Duplicate Title", artists=["Artist One"],
                     aliases=["Evening"], description="First work description",
                     artwork=art_key, release="2026", rating=80),
                dict(id="work-b", title="Duplicate Title", artists=["Artist Two"],
                     aliases=["Night Signal"], description="Second description"),
                dict(id="work-c", title="Archive Only", artists=["Archive Artist"], archived=True),
                dict(id="work-flow", title="Workflow Work", artists=["Workflow Artist"],
                     description="Workflow description"),
            ]
            for i in range(60):
                works.append(dict(id=f"filler-{i:02d}", title=f"Filler {i:02d}",
                                  artists=["Filler Artist"]))
            recordings = [
                dict(id="rec-a1", songId="work-a", version="Same Take", artists=["Artist One"],
                     bpm=120, key="C minor", release="2026"),
                dict(id="rec-a2", songId="work-a", version="Same Take", bpm=100,
                     key="D minor", isrc="US-SMX-26-00002"),
                dict(id="rec-b1", songId="work-b", version="Studio"),
                dict(id="rec-c1", songId="work-c", version="Old Version", archived=True),
                dict(id="rec-d1", songId="work-flow", version="Original"),
            ]
            for i in range(60):
                recordings.append(dict(id=f"rec-filler-{i:02d}", songId=f"filler-{i:02d}",
                                       version="Original"))
            initial_catalog = dict(schema_version=1, revision=1, songs=works, recordings=recordings)
            committed = operation({"mode": "songs.commit", "document": json.dumps(initial_catalog)})
            assert committed["revision"] == 1

            # Keep a sentinel on every native scene to verify unrelated fields are untouched.
            for row in scene.values():
                dev.gql(
                    "mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}",
                    i={"id": row["id"], "custom_fields": {"partial": {SENTINEL: "keep"}}},
                )
            docs = {
                "solo": {"songUsages": [
                    dict(id="solo-1", identityStatus="identified", recordingId="rec-a1",
                         intervals=[dict(start=0.5, end=1.0), dict(start=1.5, end=2.0)]),
                    dict(id="solo-2", identityStatus="identified", recordingId="rec-a1",
                         intervals=[dict(start=0.2, end=0.4)]),
                ]},
                "variants": {"songUsages": [
                    dict(id="variants-1", identityStatus="identified", recordingId="rec-a1",
                         intervals=[]),
                ]},
                "legacy": {"songUsages": [
                    dict(id="legacy-1", identityStatus="identified", recordingId="rec-a2",
                         intervals=[dict(start=0.25, end=0.75)]),
                ]},
                "unknown": {"songUsages": [
                    dict(id="local-unknown-1", identityStatus="unknown", recordingId=None,
                         label="Mystery cue", intervals=[dict(start=0.1, end=0.3)]),
                ]},
                "empty": {
                    "assignments": [
                        dict(id="a-ref", tagKey="native:1", signatureId="base",
                             origin="manual", status="confirmed", intervals=[],
                             slots={"target": [
                                 dict(type="recording", id="rec-a2"),
                                 dict(type="song", id="work-a"),
                             ]}),
                    ],
                    "reviewStates": [
                        dict(questionId="direct-ref", entity=dict(type="recording", id="rec-a2"),
                             status="reviewed-unknown"),
                    ],
                },
            }
            for key, override in docs.items():
                row = scene[key]
                write_document(row["id"], row["files"][0]["id"], instance, override)

            before = native_snapshot(ids)
            before_catalog = operation({"mode": "songs.read"})
            env = dict(
                SMX_INSTANCE=instance, SMX_IDS=json.dumps(ids), SMX_SCENE_ROWS=json.dumps({
                    key: {"id": row["id"], "fileId": row["files"][0]["id"]}
                    for key, row in scene.items()
                }),
            )
            browser("main", **env)

            after = native_snapshot(ids)
            for scene_id, row in before.items():
                now = after[scene_id]
                assert row["custom_fields"].get(SENTINEL) == "keep", scene_id
                assert now["custom_fields"].get(SENTINEL) == "keep", scene_id
                for field in ("title", "date", "details", "director", "code", "rating100",
                              "organized", "urls", "tags", "performers"):
                    assert row[field] == now[field], (scene_id, field)
                if scene_id != ids["group"]:
                    assert row["custom_fields"].get(KEY) == now["custom_fields"].get(KEY), scene_id

            catalog = operation({"mode": "songs.read"})
            flow = next(song for song in catalog["songs"] if song["id"] == "work-flow")
            assert flow.get("description") == "Workflow updated description"
            assert flow.get("archived", False) is False
            flow_recordings = [r for r in catalog["recordings"] if r["songId"] == "work-flow"]
            assert len(flow_recordings) == 2
            assert {r["version"] for r in flow_recordings} == {"Original", "Remastered"}
            assert next(r for r in flow_recordings if r["version"] == "Remastered")["bpm"] == 140
            filler = next(song for song in catalog["songs"] if song["id"] == "filler-00")
            assert filler.get("archived", False) is False
            filler_rec = next(r for r in catalog["recordings"] if r["id"] == "rec-filler-00")
            assert filler_rec.get("archived", False) is False
            assert filler_rec["version"] == "Original" and filler_rec["songId"] == "filler-00"
            assert next(song for song in catalog["songs"] if song["id"] == "work-external")["title"] == "External Change"
            assert catalog["revision"] == 7
            for key in ("work-a", "work-b", "work-c"):
                old = next(song for song in before_catalog["songs"] if song["id"] == key)
                new = next(song for song in catalog["songs"] if song["id"] == key)
                assert old == new, key

            browser("light", **env)

            # Inject malformed, foreign-instance, mismatched-file, duplicate and dangling
            # evidence only after the clean transfer/archive checks.
            foreign = str(uuid4())
            write_document(scene["multi-song"]["id"], scene["multi-song"]["files"][0]["id"],
                           foreign, {"songUsages": [
                               dict(id="foreign-use", identityStatus="identified",
                                    recordingId="rec-a1", intervals=[]) ]})
            write_document(scene["defeat"]["id"], "wrong-file-id", instance, {"songUsages": [
                dict(id="wrong-file-use", identityStatus="identified", recordingId="rec-a1",
                     intervals=[]) ]})
            write_document(scene["external"]["id"], scene["external"]["files"][0]["id"],
                           instance, {"songUsages": [
                               dict(id="missing-use", identityStatus="identified",
                                    recordingId="missing-recording", intervals=[]) ]})
            write_document(scene["ambiguous"]["id"], scene["ambiguous"]["files"][0]["id"],
                           instance, {"songUsages": [
                               dict(id="dup-use", identityStatus="identified",
                                    recordingId="rec-a1", intervals=[]),
                               dict(id="dup-use", identityStatus="identified",
                                    recordingId="rec-a2", intervals=[]),
                           ]})
            write_document(scene["group"]["id"], scene["group"]["files"][0]["id"], instance,
                           raw="{not valid json")
        with running():
            browser("evidence", **env)
            after_evidence = native_snapshot(ids)
            for key in ("empty", "solo", "unknown", "variants", "multi-song", "defeat",
                        "external", "ambiguous", "group"):
                scene_id = ids[key]
                assert after_evidence[scene_id]["custom_fields"].get(SENTINEL) == "keep", key
            assert operation({"mode": "songs.read"})["revision"] == 7
    print("M12A.5a songs, evidence and safeguards verified")


if __name__ == "__main__":
    main()
