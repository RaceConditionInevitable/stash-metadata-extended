"""Soundtrack UI and durable registry verification in a disposable Stash lab."""
import json
import shutil
from uuid import uuid4
from m1_probe import dev, running, sandbox, verify_schema


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            dev.seed()
            ids = json.loads(dev.MAP.read_text())
            scenes = [ids["empty"], ids["legacy"]]
            instance = str(uuid4())
            state = dev.registry()
            dev.registry(dict(state, instanceId=instance, revision=1))
            tags = {}
            for name, types in (("Music mood", ["song", "recording", "song_usage"]), ("Usage effect", ["song_usage"])):
                tag = dev.gql("mutation($i:TagCreateInput!){tagCreate(input:$i){id}}",
                              i={"name": name})["tagCreate"]["id"]
                tags[name] = tag
                extension = dict(version=1, instanceId=instance, tagId=tag, revision=1,
                                 definitionRevision=1, catalogKey=None, primary=None, secondary=[], artwork=None,
                                 signatures=[dict(id="base", slots=[dict(id="target", label="Target",
                                                                         allowedTypes=types, min=1, max=1)])])
                dev.gql("mutation($i:TagUpdateInput!){tagUpdate(input:$i){id}}",
                        i={"id": tag, "custom_fields": {"partial": {"smx.tag.v1": json.dumps(extension)}}})
            dev.npm("smoke", SMX_MODE="m11-create", SMX_LAB_DB=dev.config()["database"],
                    SMX_IDS=json.dumps(scenes), SMX_TAGS=json.dumps(tags))
        dev.backup()
        (snapshot,) = (dev.D / "backups").iterdir()
        # Restore the disposable instance only. Preserve the snapshot for verification.
        dev.owned()
        dev.free()
        original = dev.D / "run/before-restore"
        original.mkdir()
        for name in dev.DATA:
            (dev.D / name).rename(original / name)
            shutil.copytree(snapshot / name, dev.D / name)
        with running():
            dev.npm("smoke", SMX_MODE="m11-reopen", SMX_LAB_DB=dev.config()["database"],
                    SMX_IDS=json.dumps(scenes), SMX_TAGS=json.dumps(tags))


if __name__ == "__main__":
    main()
