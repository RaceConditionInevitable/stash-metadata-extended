"""Exercise M6 with explicit, synthetic mappings in a disposable lab."""

import json
from pathlib import Path

from m1_probe import dev, running, sandbox, verify_schema
from m4a_probe import fixtures
from m5_probe import browser, native


def document(scene):
    return json.loads(native(scene)["custom_fields"]["smx.scene.v1"])


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            fixtures()
            scene = json.loads(dev.MAP.read_text())["solo"]
            browser("create", scene)
            initial = native(scene)
            doc = document(scene)
            definitions = json.loads(Path("fixtures/tag-definitions.json").read_text())["definitions"]
            glasses = definitions[0]["signatures"]
            defeat = definitions[3]["signatures"]
            fight = dict(id="fight", distinctBy="character", slots=[dict(
                id="participants", label="Participants", allowedTypes=["character"], min=2, max=None
            )], perspectiveTemplates={"participants": "Fights {other:participants}"})
            ordered = dict(id="sequence", slots=[dict(
                id="order", label="Order", allowedTypes=["character"], min=2, max=2, ordered=True
            )])
            direct = dict(id="content", slots=[dict(
                id="target", label="Scene", allowedTypes=["scene"], min=1, max=1
            )])
            ids = {}
            for name, key, signatures in [
                ("Glasses", None, glasses),
                ("Defeat", None, defeat),
                ("Fighting", "independent/content/fighting.svg", [fight, ordered, direct]),
            ]:
                tag = dev.gql(
                    "mutation($i:TagCreateInput!){tagCreate(input:$i){id}}", i={"name": name}
                )["tagCreate"]["id"]
                ids[name] = tag
                ext = dict(version=1, instanceId=doc["instanceId"], tagId=tag, revision=1,
                           definitionRevision=1, catalogKey=key, primary=None, secondary=[],
                           artwork=None, signatures=signatures)
                dev.gql("mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}", i={
                    "id": tag, "custom_fields": {"partial": {"smx.tag.v1": json.dumps(ext)}}
                })
            dev.npm("smoke", SMX_MODE="m6", SMX_SCENE=scene, SMX_LAB_DB=dev.config()["database"])
            facts = document(scene)["assignments"]
            assert {a["tagKey"] for a in facts} == {"native:" + tag for tag in ids.values()}
            assert len(facts[2]["slots"]["participants"]) == 2
            assert len(facts) == 7
            assert len({a["id"] for a in facts}) == 7
            assert facts[3]["slots"]["order"] == facts[4]["slots"]["defeated"] + facts[4]["slots"]["victor"]
            assert facts[6]["slots"]["target"] == [{"type": "scene", "id": scene}]
            assert facts[2]["slots"]["participants"] == sorted(
                facts[2]["slots"]["participants"], key=lambda ref: ref["id"])
            assert len(facts[4]["intervals"]) == 2
        with running():
            assert document(scene)["assignments"] == facts
            dev.npm("smoke", SMX_MODE="m6-remove", SMX_SCENE=scene,
                    SMX_LAB_DB=dev.config()["database"], SMX_FACT=facts[4]["id"],
                    SMX_CHARACTER=doc["characters"][1]["id"],
                    SMX_LOOK=doc["appearances"][1]["id"])
            final = document(scene)
            assert final["assignments"] == facts[:4] + facts[5:]
            owners = final["lastProjection"]["owners"]
            assert [o["localId"] for o in owners if o["nativeId"] == ids["Defeat"]
                    and o["kind"] == "tag"] == [facts[5]["id"]]
            assert sorted(t["id"] for t in native(scene)["tags"]) == sorted(
                [t["id"] for t in initial["tags"]] + list(ids.values()))
            assert doc["characters"] == final["characters"]
            # A.2 verifies independent role arrays and new language fields through
            # the real native custom-field boundary, without changing old facts.
            def slot(role, label, minimum, maximum):
                return dict(id=role, label=label, allowedTypes=["character"], min=minimum, max=maximum)

            mixed = [
                dict(id="one-many", slots=[slot("leader", "Leader", 1, 1), slot("team", "Team", 1, None)]),
                dict(id="many-one", slots=[slot("team", "Team", 2, None), slot("leader", "Leader", 1, 1)]),
                dict(id="many-many", slots=[slot("protectors", "Protectors", 2, None), slot("protected", "Protected", 1, 2)],
                     descriptionTemplate="{smx:role:protectors} protect {smx:role:protected}",
                     roleDescriptions={"protectors": "{smx:subject} protects {smx:role:protected} together with {smx:peers}",
                                       "protected": "{smx:subject} is protected by {smx:role:protectors} together with {smx:peers}"}),
                dict(id="custom", slots=[slot("protectors", "Protectors", 2, None), slot("protected", "Protected", 1, 2),
                                         slot("witness", "Witness", 0, 1)]),
            ]
            for sig in mixed:
                sig["allowSameEntityAcrossSlots"] = True
            mixed_tag = dev.gql("mutation($i:TagCreateInput!){tagCreate(input:$i){id}}", i={"name": "Protects"})["tagCreate"]["id"]
            mixed_ext = dict(version=1, instanceId=doc["instanceId"], tagId=mixed_tag, revision=1,
                             definitionRevision=1, catalogKey=None, primary=None, secondary=[], artwork=None, signatures=mixed)
            dev.gql("mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}", i={
                "id": mixed_tag, "custom_fields": {"partial": {"smx.tag.v1": json.dumps(mixed_ext)}}})
            dev.npm("smoke", SMX_MODE="m6-mixed", SMX_SCENE=scene, SMX_LAB_DB=dev.config()["database"])
            actual = document(scene)
            new = [a for a in actual["assignments"] if a["tagKey"] == "native:" + mixed_tag]
            assert len(new) == 4 and len({a["id"] for a in new}) == 4
            assert [list(map(len, a["slots"].values())) for a in new] == [[1, 2], [1, 2], [2, 2], [2, 2, 0]]
            assert actual["assignments"][:len(final["assignments"])] == final["assignments"]
            assert mixed_tag in [t["id"] for t in native(scene)["tags"]]
            stored = dev.gql("query($id:ID!){findTag(id:$id){custom_fields}}", id=mixed_tag)["findTag"]
            assert json.loads(stored["custom_fields"]["smx.tag.v1"]) == mixed_ext



if __name__ == "__main__":
    main()
