"""Verify canonical character identity and reviewed synchronization on disposable Stash."""

import base64
import json
import shutil

from m1_probe import dev, running, sandbox, verify_schema
from m4a_probe import fixtures
from m5_probe import native, thumbnail

SCENE_KEY = "smx.scene.v1"
PERFORMER_KEY = "smx.performer.v1"


def write_scene(scene, **values):
    dev.gql("mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}", i={"id": scene, **values})


def write_performer(performer, **values):
    dev.gql("mutation($i:PerformerUpdateInput!){performerUpdate(input:$i){id}}", i={"id": performer, **values})


def profile(performer):
    return dev.gql(
        "query($id:ID!){findPerformer(id:$id){id name gender details alias_list tags{id} custom_fields}}",
        id=performer,
    )["findPerformer"]


def portrait_bytes(performer):
    with dev.owned_connection() as conn:
        conn.request("GET", f"/performer/{performer}/image")
        response = conn.getresponse()
        assert response.status == 200 and response.getheader("Content-Type") == "image/png"
        return response.read()


def stage_facts(scene, document, person, unknown):
    art = "data:image/jpeg;base64," + base64.b64encode(thumbnail(scene)).decode()
    look = next(a["id"] for a in document["appearances"] if a["characterId"] == unknown)
    tags, facts = {}, []
    for label, assignment_id, roles in [
        ("Clash", "clash", {"winner": ("character", person), "loser": ("character", unknown)}),
        ("Cape", "cape", {"wearer": ("appearance", look)}),
        ("Ribbon", "ribbon", {"wearer": ("appearance", look)}),
    ]:
        tag = dev.gql("mutation($i:TagCreateInput!){tagCreate(input:$i){id}}",
                      i={"name": label, "image": art})["tagCreate"]["id"]
        tags[assignment_id] = tag
        signature = dict(id="base", distinctBy="character", slots=[
            dict(id=role, label=role.title(), allowedTypes=[kind], min=1, max=1)
            for role, (kind, _) in roles.items()
        ])
        extension = dict(version=1, instanceId=document["instanceId"], tagId=tag, revision=1,
                         definitionRevision=1, catalogKey=None, primary=None, secondary=[], artwork=None,
                         signatures=[signature])
        dev.gql("mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}",
                i={"id": tag, "custom_fields": {"partial": {"smx.tag.v1": json.dumps(extension)}}})
        facts.append(dict(id=assignment_id, tagKey="native:"+tag, signatureId="base", definitionRevision=1,
                          origin="manual", status="confirmed", intervals=[dict(start=0.25, end=1)],
                          slots={role: [dict(type=kind, id=entry)] for role, (kind, entry) in roles.items()}))
    document["assignments"] = facts
    document["reviewStates"] = [
        dict(questionId="character", entity=dict(type="character", id=person), status="not-applicable"),
        dict(questionId="character", entity=dict(type="character", id=unknown), status="reviewed-unknown"),
    ]
    projection = document["lastProjection"]
    projection["tagIds"] = sorted([*projection["tagIds"], *tags.values()])
    projection["owners"] = [
        dict(kind="tag", nativeId=tag, source="context", localId=key) for key, tag in tags.items()
    ] + projection["owners"]
    document["revision"] += 1
    write_scene(scene, tag_ids=projection["tagIds"],
                custom_fields={"partial": {SCENE_KEY: json.dumps(document)}})
    return tags


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            fixtures()
            ids = json.loads(dev.MAP.read_text())
            scene, other, ada, bo = (ids[k] for k in ("solo", "variants", "Ada", "Bo"))
            write_performer(ada, alias_list=["Leader alias"], gender="MALE", tag_ids=[ids["Legacy"]],
                            custom_fields={"partial": {"sentinel": "keep"}})
            dev.gql("mutation($i:PerformerCreateInput!){performerCreate(input:$i){id}}", i={"name": "SMX No scenes"})
            write_scene(scene, performer_ids=[ada, bo], custom_fields={"partial": {"sentinel": "keep"}})
            env = dict(SMX_LAB_DB=dev.config()["database"], SMX_SCENE=scene, SMX_OTHER=other, SMX_ADA=ada)

            def browser(stage):
                dev.npm("smoke", SMX_MODE="m12a4a-" + stage, **env)

            browser("roster")
            row = native(scene)
            doc = json.loads(row["custom_fields"][SCENE_KEY])
            assert profile(ada)["custom_fields"] == {"sentinel": "keep"}
            assert PERFORMER_KEY not in profile(bo)["custom_fields"]
            write_performer(ada, custom_fields={"partial": {PERFORMER_KEY: json.dumps(
                dict(version=1, instanceId=doc["instanceId"], performerId=ada, revision=1))}})
            assert {c["performerId"] for c in doc["characters"]} == {ada, bo, None}
            assert not doc["assignments"] and not doc["reviewStates"]
            assert all(not c["label"] and "gender" not in c for c in doc["characters"] if c["performerId"])
            assert row["tags"] == [{"id": ids["Action"]}]
            person = next(c["id"] for c in doc["characters"] if c["performerId"] == ada)
            unknown = next(c["id"] for c in doc["characters"] if not c["performerId"])
            env["SMX_OLD_OCCURRENCE"] = unknown
            env["SMX_MOVED_APPEARANCE"] = next(a["id"] for a in doc["appearances"] if a["characterId"] == unknown)
            tags = stage_facts(scene, doc, person, unknown)

            browser("merge")
            after = json.loads(native(scene)["custom_fields"][SCENE_KEY])
            assert {c["id"] for c in after["characters"]} == {c["id"] for c in doc["characters"] if c["id"] != unknown}
            assert after["appearances"] == [
                dict(a, characterId=person) if a["characterId"] == unknown else a for a in doc["appearances"]
            ]
            assert after["assignments"] == doc["assignments"][1:]
            assert after["reviewStates"] == doc["reviewStates"][:1]
            assert tags["clash"] not in after["lastProjection"]["tagIds"]

            dev.gql('mutation($a:Map!){runPluginOperation(plugin_id:"smx",args:$a)}',
                    a={"mode": "queue.commit", "document": json.dumps({
                        "version": 1, "revision": 1, "ids": [scene, other], "profile": "quick", "cursor": 0,
                    })})
            browser("tags")
            row = native(scene)
            assert {t["id"] for t in row["tags"]} == {ids["Action"], tags["cape"]}
            assert row["custom_fields"]["sentinel"] == "keep"
            assert not json.loads(row["custom_fields"][SCENE_KEY])["assignments"]
            assert dev.gql("query($id:ID!){findTag(id:$id){id}}", id=tags["ribbon"])["findTag"]["id"]
            queue = dev.gql('mutation{runPluginOperation(plugin_id:"smx",args:{mode:"queue.read"})}')["runPluginOperation"]
            assert queue["cursor"] == 1

            duplicate = json.loads(row["custom_fields"][SCENE_KEY])
            survivor = next(c for c in duplicate["characters"] if c["id"] == person)
            duplicate["characters"].append(dict(survivor, id="duplicate", label="Extra occurrence"))
            duplicate["appearances"].append(dict(id="duplicate-look", characterId="duplicate", label="Travel look", intervals=[]))
            duplicate["lastProjection"]["owners"].append(
                dict(kind="performer", nativeId=ada, source="character", localId="duplicate")
            )
            duplicate["revision"] += 1
            write_scene(scene, custom_fields={"partial": {SCENE_KEY: json.dumps(duplicate)}})
            browser("duplicate")
            repaired = json.loads(native(scene)["custom_fields"][SCENE_KEY])
            assert [c["id"] for c in repaired["characters"]] == [c["id"] for c in duplicate["characters"][:-1]]
            assert repaired["appearances"][-1] == dict(duplicate["appearances"][-1], characterId=person)
            assert repaired["reviewStates"] == duplicate["reviewStates"]
            assert native(scene)["performers"] == row["performers"]

            browser("create")
            new = dev.gql('{findPerformers(filter:{q:"SMX New character",per_page:10}){performers{id name}}}')["findPerformers"]
            assert len(new["performers"]) == 1
            linked = json.loads(native(other)["custom_fields"][SCENE_KEY])
            assert linked["characters"][0]["performerId"] == new["performers"][0]["id"]
            assert linked["characters"][0]["label"] == "Unknown 1"
            assert PERFORMER_KEY not in profile(new["performers"][0]["id"])["custom_fields"]
            before = native(scene)
            before_profile = profile(ada)
            browser("profile")
            assert native(scene) == before
            edited = profile(ada)
            assert edited["custom_fields"] == before_profile["custom_fields"]
            assert edited["alias_list"] == ["Leader alias", "Second alias"]
            assert {tag["id"] for tag in edited["tags"]} == {ids["Legacy"], tags["clash"]}
            browser("profile-drift")
            browser("unlink")
            assert native(other)["performers"] == [{"id": ada}]
            assert profile(new["performers"][0]["id"])["name"] == "SMX New character"
            portrait = portrait_bytes(ada)
        dev.backup()
        (snapshot,) = (dev.D / "backups").iterdir()
        with running():
            browser("restart")
            assert profile(ada)["custom_fields"] == before_profile["custom_fields"]
            assert profile(ada)["gender"] == "FEMALE"
            restored_profile = profile(ada)
        dev.owned()
        dev.free()
        original = dev.D / "run/before-restore"
        original.mkdir()
        for name in dev.DATA:
            (dev.D / name).rename(original / name)
            shutil.copytree(snapshot / name, dev.D / name)
        with running():
            assert profile(ada) == restored_profile
            assert portrait_bytes(ada) == portrait
            assert native(scene) == before
            assert native(other)["performers"] == [{"id": ada}]
    print("M12A.4a: native library, merge, link decisions, creation recovery, profile import and stopped restore")


if __name__ == "__main__":
    main()
