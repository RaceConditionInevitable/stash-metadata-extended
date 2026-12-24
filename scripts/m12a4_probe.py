"""M12A.4 browser and native persistence checks on disposable Stash only."""

import json
from uuid import uuid4

from m1_probe import dev, running, sandbox, verify_schema
from m4a_probe import fixtures
from m9_probe import setup


def save_tag(tag, extension):
    dev.gql(
        "mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}",
        i={"id": tag, "custom_fields": {"partial": {
            "smx.tag.v1": json.dumps(extension), "m12a4.sentinel": "keep",
        }}},
    )


def tag_fields(tag):
    return dev.gql("query($id:ID!){findTag(id:$id){custom_fields}}", id=tag)["findTag"]["custom_fields"]


def scene_snapshot(scene):
    return dev.gql(
        "query($id:ID!){findScene(id:$id){title custom_fields tags{id} performers{id} updated_at}}", id=scene
    )["findScene"]


def seed_definitions(tags, scene):
    instance = dev.registry()["instanceId"]
    roots = []

    def category(label, parent=None, leaf=False, secondary=()):
        record = dict(id=str(uuid4()), label=label, primary=parent, secondary=list(secondary),
                      kind="leaf" if leaf else "branch", description="Synthetic source", order=0,
                      artwork="independent/content/character-tribute.svg")
        roots.append(record)
        return record["id"]

    primary = category("Appearance")
    alternate = None
    for level in range(1, 5):
        alternate = category(f"Alternate level {level}", alternate)
    eyewear = category("Eyewear", primary, leaf=True, secondary=[alternate])
    state = dev.registry()
    dev.registry(dict(state, categories=roots, revision=state["revision"] + 1))

    def slot(role, label, low=1, high=1, kind="character"):
        return dict(id=role, label=label, min=low, max=high, allowedTypes=[kind])

    def signature(roles, default=None, perspective=None, legacy=None):
        value = dict(id="base", slots=roles)
        if default:
            value["descriptionTemplate"] = default
        if perspective:
            value["roleDescriptions"] = perspective
        if legacy:
            value["perspectiveTemplates"] = legacy
        return value

    descriptions = {
        "Glasses": signature([slot("wearer", "Wearer", kind="appearance")], "{smx:role:wearer} is wearing glasses"),
        "Sword": signature([slot("holder", "Holder", kind="appearance")], "{smx:role:holder} is holding a sword"),
        "Defeats": signature([slot("winner", "Winner", kind="appearance"), slot("loser", "Defeated", kind="appearance")],
                             "{smx:role:winner} defeats {smx:role:loser}", legacy={"loser": "Defeated by {winner}"}),
        "Fighting": signature([slot("participants", "Participants", 2, None)],
                              "{smx:role:participants} are fighting",
                              {"participants": "{smx:subject} is fighting {smx:peers}"}),
        "Gives": signature([slot("giver", "Giver", 1, None), slot("recipient", "Recipient", 1, 3),
                            slot("object", "Object", kind="appearance"), slot("witness", "Witness", 0, None)],
                           "{smx:role:giver} give {smx:role:object} to {smx:role:recipient}",
                           {"recipient": "{smx:subject} receives {smx:role:object} from {smx:role:giver}",
                            "object": "{smx:role:object} is given to {smx:role:recipient}"}),
        "Protects": signature([slot("protectors", "Protectors", 2, None), slot("protected", "Protected", 1, None)],
                              "{smx:role:protectors} protect {smx:role:protected}",
                              {"protectors": "{smx:subject} protects {smx:role:protected} together with {smx:peers}",
                               "protected": "{smx:subject} is protected by {smx:role:protectors}, together with {smx:peers}"}),
    }
    artwork = {
        "Glasses": "independent/content/character-tribute.svg",
        "Sword": "independent/content/action.svg",
        "Protects": "independent/content/drama.svg",
        "Fighting": "independent/content/fighting.svg",
    }
    for name, definition in descriptions.items():
        if name not in tags:
            tags[name] = dev.gql(
                "mutation($i:TagCreateInput!){tagCreate(input:$i){id}}", i={"name": name, "aliases": [name+" alias"]}
            )["tagCreate"]["id"]
        tag = tags[name]
        defs = [definition]
        if name == "Fighting":
            defs.append(dict(signature([slot("target", "Scene", kind="scene")]), id="content"))
        save_tag(tag, dict(version=1, instanceId=instance, tagId=tag, revision=1, definitionRevision=1,
                          catalogKey=None, artwork=artwork.get(name), secondary=[],
                          primary=eyewear if name=="Glasses" else None, signatures=defs))
    doc = json.loads(scene_snapshot(scene)["custom_fields"]["smx.scene.v1"])
    for key, name in (("c", "Kai"), ("d", "Mio")):
        doc["characters"].append(dict(id=key, label=name, identityStatus="unknown"))
        doc["appearances"].append(dict(id=key, characterId=key, label="Default"))
    doc["assignments"].append(dict(id="protects", tagKey="native:"+tags["Protects"], signatureId="base",
                                  definitionRevision=1, origin="manual", status="confirmed", slots={
                                      "protectors": [dict(type="character", id=k) for k in ("a", "b")],
                                      "protected": [dict(type="character", id=k) for k in ("c", "d")],
                                  }))
    dev.gql("mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}", i={
        "id": scene, "custom_fields": {"partial": {"smx.scene.v1": json.dumps(doc), "m12a4.sentinel": "keep"}},
    })


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            fixtures()
            tags, ids = setup()
            scene = ids[0]
            seed_definitions(tags, scene)
            before = scene_snapshot(scene)
            env = dict(SMX_LAB_DB=dev.config()["database"], SMX_IDS=json.dumps(ids), SMX_TAGS=json.dumps(tags))
            dev.npm("smoke", SMX_MODE="m12a4-create", **env)
            assert scene_snapshot(scene) == before
            protect = tag_fields(tags["Protects"])
            assert protect["m12a4.sentinel"] == "keep"
            definition = json.loads(protect["smx.tag.v1"])
            assert definition["revision"] == 3 and definition["definitionRevision"] == 1
            assert definition["signatures"][0]["slots"][1]["max"] == 3
            assert "defend" in definition["signatures"][0]["descriptionTemplate"]
        with running():
            assert scene_snapshot(scene) == before
            assert tag_fields(tags["Protects"]) == protect
            dev.npm("smoke", SMX_MODE="m12a4-reopen", **env)
            assert scene_snapshot(scene) == before
            assert tag_fields(tags["Protects"]) == protect
    print("M12A.4: configuration and tag definition persisted; scene bytes and native links unchanged.")


if __name__ == "__main__":
    main()
