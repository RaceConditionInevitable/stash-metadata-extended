"""Contextual search and saved filters on isolated synthetic media."""
import json
from uuid import uuid4

from m1_probe import dev, running, sandbox, verify_schema
from m4a_probe import fixtures


def setup():
    instance = str(uuid4())
    state = dev.registry()
    dev.registry(dict(state, instanceId=instance, revision=1))
    tags = {}
    for name in ("Glasses", "Hair", "Defeats"):
        tag = dev.gql(
            "mutation($i:TagCreateInput!){tagCreate(input:$i){id}}", i={"name": name}
        )["tagCreate"]["id"]
        tags[name] = tag
        roles = ["winner", "loser"] if name == "Defeats" else ["wearer"]
        slots = [dict(id=r, label=r, allowedTypes=["appearance"], min=1, max=1) for r in roles]
        ext = dict(version=1, instanceId=instance, tagId=tag, revision=1,
                   definitionRevision=1, catalogKey=None, primary=None, secondary=[],
                   artwork=None, signatures=[dict(id="base", slots=slots)])
        dev.gql("mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}", i={
            "id": tag, "custom_fields": {"partial": {"smx.tag.v1": json.dumps(ext)}}
        })
    rows = dev.gql("query{findScenes(filter:{per_page:20,sort:\"id\",direction:DESC})"
                   "{scenes{id files{id}}}}")["findScenes"]["scenes"]

    def fact(name, **roles):
        return dict(id=name, tagKey="native:" + tags[name], signatureId="base",
                    definitionRevision=1, origin="manual", status="confirmed",
                    slots={k: [dict(type="appearance", id=v)] for k, v in roles.items()})

    for i, row in enumerate(rows):
        facts = []
        reviews = []
        if i in (0, 2, 5, 1, 3):
            facts = [fact("Glasses", wearer="a"),
                     fact("Hair", wearer={1: "aa", 3: "b"}.get(i, "a"))]
        if i == 0:
            facts.append(fact("Defeats", winner="a", loser="b"))
        if i == 4:
            reviews.append(dict(questionId="appearance", entity=dict(type="appearance", id="a"),
                                status="answered", excludedTagKeys=["native:" + tags["Glasses"]]))
        doc = dict(schema_version=1, revision=1, sceneId=row["id"], instanceId=instance,
                   fileId=row["files"][0]["id"], songUsages=[], externalNativeTagKeys=[],
                   assignments=facts, reviewStates=reviews,
                   characters=[dict(id=k, label={"a": "Aki", "b": "Ren"}[k], gender=g, identityStatus="unknown")
                               for k, g in [("a", "Female"), ("b", "Male")]],
                   appearances=[dict(id=k, label={"a": "Default", "aa": "Second appearance", "b": "Default"}[k], characterId=k[0]) for k in ("a", "aa", "b")])
        dev.gql("mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}", i={
            "id": row["id"], "custom_fields": {"partial": {"smx.scene.v1": json.dumps(doc)}}
        })
    return tags, [r["id"] for r in rows]


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            fixtures()
            tags, ids = setup()
            native_only = dev.gql(
                'query{findScenes(filter:{per_page:20}){scenes{id performers{id}}}}'
            )["findScenes"]["scenes"]
            unadopted = [row["id"] for row in native_only if row["performers"]]
            dev.npm("smoke", SMX_MODE="m9-create", SMX_LAB_DB=dev.config()["database"],
                    SMX_IDS=json.dumps(ids), SMX_TAGS=json.dumps(tags), SMX_UNADOPTED=json.dumps(unadopted))
        with running():
            dev.npm("smoke", SMX_MODE="m9-reopen", SMX_LAB_DB=dev.config()["database"],
                    SMX_IDS=json.dumps(ids), SMX_TAGS=json.dumps(tags))


if __name__ == "__main__":
    main()
