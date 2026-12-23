"""Exercise the read-only browser on disposable native media only."""

import json
import secrets
import time

import bcrypt

from m1_probe import dev, running, sandbox, verify_schema


def fixtures():
    dev.seed()
    ids = json.loads(dev.MAP.read_text())
    # Merge only in the new lab. Keep the four Action/Ada scenes for pagination.
    dev.gql(
        "mutation($i:SceneMergeInput!){sceneMerge(input:$i){id}}",
        i={"source": [ids["ambiguous"]], "destination": ids["empty"]},
    )
    selected = []
    for key in dev.SCENES:
        if key == "ambiguous":
            continue
        selected.append(ids[key])
        dev.gql(
            "mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}",
            i={"id": ids[key], "title": "Sample " + key},
        )
    job = dev.gql(
        "mutation($i:GenerateMetadataInput!){metadataGenerate(input:$i)}",
        i=dict(
            sceneIDs=selected,
            covers=True,
        ),
    )["metadataGenerate"]
    for _ in range(90):
        time.sleep(1)
        state = dev.gql(
            "query($i:FindJobInput!){findJob(input:$i){status}}", i={"id": job}
        )["findJob"]
        if state and state["status"] == "FINISHED":
            break
    else:
        raise RuntimeError("Generating test media failed")
    row = dev.gql(
        "query($id:ID!){findScene(id:$id){files{id basename}}}", id=ids["empty"]
    )["findScene"]
    print("Multi-file order", row)
    assert len(row["files"]) == 2
    alternate = row["files"][1]["id"]
    for kind in ("stream", f"stream?file_id={alternate}", "screenshot"):
        with dev.owned_connection() as conn:
            conn.request("GET", f"/scene/{ids['empty']}/{kind}")
            response = conn.getresponse()
            print(kind, response.status, response.getheader("Content-Type"))
            assert response.status == 200
            if kind.startswith("stream"):
                assert response.read() == (dev.D / "media" / "empty.mp4").read_bytes()
                assert row["files"][0]["basename"] == "empty.mp4"


def main():
    with dev.locked(), sandbox(probe_helper=False):
        with running():
            verify_schema()
            fixtures()
        secret = secrets.token_urlsafe(24)
        with running(bcrypt.hashpw(secret.encode(), bcrypt.gensalt()).decode()):
            dev.npm(
                "smoke", SMX_MODE="m4a", SMX_LAB_DB=dev.config()["database"],
                SMX_TEST_SECRET=secret,
            )
    print("M4A lab stopped and removed")


if __name__ == "__main__":
    main()
