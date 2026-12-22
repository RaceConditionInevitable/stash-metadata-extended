"""Rule/profile editing on disposable Stash with synthetic metadata."""
import json
from uuid import uuid4

from m1_probe import dev, running, sandbox, verify_schema
from m4a_probe import fixtures
from m9_probe import setup


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            fixtures()
            tags, ids = setup()
            root, leaf, clothing, outfits, scene_root, scene_leaf, empty_leaf = (str(uuid4()) for _ in range(7))
            state = dev.registry()
            artwork = "independent/content/character-tribute.svg"
            categories = [
                dict(id=root, label="Visual traits", kind="branch", primary=None, secondary=[],
                     order=0, description="Visual character traits", artwork=artwork),
                dict(id=leaf, label="Eyewear", kind="leaf", primary=root, secondary=[],
                     order=0, description="Eyewear options", artwork=artwork),
                dict(id=clothing, label="Clothing", kind="branch", primary=None, secondary=[],
                     order=1, description="Clothing options", artwork=None),
                dict(id=outfits, label="Outfits", kind="leaf", primary=clothing, secondary=[],
                     order=0, description="Outfit choices", artwork=None),
                dict(id=empty_leaf, label="Empty leaf", kind="leaf", primary=clothing, secondary=[],
                     order=1, description="No tag definitions", artwork=None),
                dict(id=scene_root, label="Scene metadata", kind="branch", primary=None, secondary=[],
                     order=2, description="Scene-level choices", artwork=artwork),
                dict(id=scene_leaf, label="Scene style", kind="leaf", primary=scene_root, secondary=[],
                     order=0, description="Scene-only tags", artwork=artwork),
            ]
            # Exercise the shared browser through a second, five-level path to
            # the same Eyewear leaf in the disposable integration fixture.
            parent = None
            for depth in range(1, 5):
                branch = str(uuid4())
                categories.append(dict(id=branch, label=f"Alternate level {depth}",
                    kind="branch", primary=parent, secondary=[], order=10,
                    description="Secondary navigation path", artwork=artwork))
                parent = branch
            categories[1]["secondary"] = [parent]
            dev.registry(dict(state, revision=state["revision"] + 1, categories=categories))
            tag = tags["Glasses"]
            row = dev.gql("query($id:ID!){findTag(id:$id){custom_fields}}", id=tag)["findTag"]
            extension = json.loads(row["custom_fields"]["smx.tag.v1"])
            extension.update(primary=leaf, artwork=artwork, revision=extension["revision"] + 1)
            dev.gql("mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}", i={
                "id": tag, "custom_fields": {"partial": {"smx.tag.v1": json.dumps(extension)}}
            })
            scene_tag = dev.gql("mutation($i:TagCreateInput!){tagCreate(input:$i){id}}",
                                i={"name": "Cinematic"})["tagCreate"]["id"]
            scene_ext = dict(extension, tagId=scene_tag, primary=scene_leaf, revision=1,
                             signatures=[dict(id="scene", slots=[
                                 dict(id="target", label="Target", allowedTypes=["scene"], min=1, max=1)
                             ])])
            dev.gql("mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}", i={
                "id": scene_tag, "custom_fields": {"partial": {"smx.tag.v1": json.dumps(scene_ext)}}
            })
            # Two distinct outfits across appearances belonging to one linked performer.
            performer = dev.gql(
                "mutation($i:PerformerCreateInput!){performerCreate(input:$i){id}}",
                i={"name": "SMX Outfit Performer"},
            )["performerCreate"]["id"]
            scene_id = ids[0]
            scene = dev.gql("query($id:ID!){findScene(id:$id){custom_fields performers{id}}}",
                            id=scene_id)["findScene"]
            doc = json.loads(scene["custom_fields"]["smx.scene.v1"])
            doc["characters"][0].update(identityStatus="identified", performerId=performer)
            for name, appearance in (("School Uniform", "a"), ("Suit", "aa")):
                tag_id = dev.gql("mutation($i:TagCreateInput!){tagCreate(input:$i){id}}",
                                 i={"name": name})["tagCreate"]["id"]
                outfit_ext = dict(extension, tagId=tag_id, primary=outfits, artwork=None, revision=1)
                dev.gql("mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}", i={
                    "id": tag_id, "custom_fields": {"partial": {"smx.tag.v1": json.dumps(outfit_ext)}}
                })
                doc["assignments"].append(dict(id=name, tagKey="native:" + tag_id, signatureId="base",
                    definitionRevision=1, origin="manual", status="confirmed",
                    slots={"wearer": [dict(type="appearance", id=appearance)]}))
            dev.gql("mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}", i={
                "id": scene_id, "performer_ids": [p["id"] for p in scene["performers"]] + [performer],
                "custom_fields": {"partial": {"smx.scene.v1": json.dumps(doc)}},
            })
            dev.npm("smoke", SMX_MODE="m10-create", SMX_LAB_DB=dev.config()["database"],
                    SMX_IDS=json.dumps(ids), SMX_TAGS=json.dumps(tags))
        with running():
            dev.npm("smoke", SMX_MODE="m10-reopen", SMX_LAB_DB=dev.config()["database"],
                    SMX_IDS=json.dumps(ids), SMX_TAGS=json.dumps(tags))


if __name__ == "__main__":
    main()
