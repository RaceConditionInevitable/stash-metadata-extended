"""M4 storage and browser gate. Only mutates a new marked synthetic lab."""

import json
import shutil
from uuid import uuid4

from m1_probe import dev, running, sandbox, verify_schema


def registry(document=None):
    query = (dev.ROOT / "src/adapters/stash/probe.graphql").read_text()
    operation = query[query.index("mutation Operation") : query.index("mutation Task")]
    args = (
        {"mode": "taxonomy.read"}
        if document is None
        else {"mode": "taxonomy.commit", "document": json.dumps(document)}
    )
    return dev.gql(operation, plugin="smx", args=args)["runPluginOperation"]


def check_native():
    ids = json.loads(dev.MAP.read_text())
    row = dev.gql(
        "query($id:ID!){findTag(id:$id){parents{id} custom_fields}}",
        id=ids["Action"],
    )["findTag"]
    assert row["parents"] == [{"id": ids["Legacy"]}]
    assert row["custom_fields"]["sentinel"] == "keep"
    extension = json.loads(row["custom_fields"]["smx.tag.v1"])
    assert extension["catalogKey"] == "independent/content/action.svg"
    assert extension["instanceId"] == registry()["instanceId"]


def browser(stage):
    dev.owned()
    assert (dev.D / "m1-only").is_file()
    dev.npm("smoke", SMX_MODE="m4-" + stage, SMX_LAB_DB=dev.config()["database"])


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            dev.seed()
            first = registry()
            assert first == dict(
                version=1, revision=0, instanceId=None, categories=[], pending=None
            )
            saved = dict(first, revision=1, instanceId=str(uuid4()))
            assert registry(saved) == saved
            assert registry(saved) == {"conflict": True}
            assert registry() == saved
            for name in ("Pop", "Rap"):
                dev.gql("mutation($n:String!){tagCreate(input:{name:$n}){id}}", n=name)
            ids = json.loads(dev.MAP.read_text())
            dev.gql(
                "mutation($input:TagUpdateInput!){tagUpdate(input:$input){id}}",
                input={
                    "id": ids["Action"],
                    "parent_ids": [ids["Legacy"]],
                    "custom_fields": {"partial": {"sentinel": "keep"}},
                },
            )
            browser("write")
            check_native()
            saved = registry()
            assert not saved["pending"]
        dev.backup()
        (snapshot,) = (dev.D / "backups").iterdir()
        with running():
            assert registry() == saved
            browser("restart")
            check_native()
            assert (
                registry(dict(saved, revision=saved["revision"] + 1))["revision"]
                > saved["revision"]
            )
        dev.owned()
        dev.free()
        original = dev.D / "run/before-restore"
        original.mkdir()
        for name in dev.DATA:
            (dev.D / name).rename(original / name)
            shutil.copytree(snapshot / name, dev.D / name)
        with running():
            assert registry() == saved
            browser("restore")
            check_native()
    print("M4 registry, revision conflict, restart and restore verified. Lab removed.")


if __name__ == "__main__":
    main()
