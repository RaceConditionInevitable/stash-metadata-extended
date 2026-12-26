import json
import os
import subprocess
from uuid import uuid4

from m1_probe import dev, running, sandbox, verify_schema
from m4a_probe import fixtures

with dev.locked(), sandbox(probe_helper=False), running():
    verify_schema()
    fixtures()
    ids = json.loads(dev.MAP.read_text())
    instance = str(uuid4())
    dev.registry(dict(dev.registry(), instanceId=instance, revision=1))
    a, b, u = (ids[k] for k in ("solo", "variants", "unknown"))
    song, original, alternate = (str(uuid4()) for _ in range(3))

    def op(mode, doc):
        returned = dev.gql(
            'mutation($a:Map!){runPluginOperation(plugin_id:"smx",args:$a)}',
            a={"mode": mode, "document": json.dumps(doc)},
        )["runPluginOperation"]
        assert returned["revision"] == doc["revision"]

    op("songs.commit", dict(
        schema_version=1, revision=1, songs=[dict(id=song, title="Planning work", artists=["Sample artist"])],
        recordings=[dict(id=original, songId=song, version="Original", bpm=140),
                    dict(id=alternate, songId=song, version="Alternate", bpm=112)],
    ))
    for i, (scene, recording) in enumerate([(a, original), (b, alternate), (u, None)]):
        file = dev.gql("query($id:ID!){findScene(id:$id){files{id}}}", id=scene)["findScene"]["files"][0]["id"]
        doc = dict(schema_version=1, revision=1, instanceId=instance, sceneId=scene, fileId=file, characters=[],
                   appearances=[], assignments=[], reviewStates=[], externalNativeTagKeys=[], songUsages=[
                       dict(id=f"usage-{i}", identityStatus="identified" if recording else "unknown",
                            recordingId=recording, label="Planning unknown", intervals=[])
                   ])
        dev.gql("mutation($i:SceneUpdateInput!){sceneUpdate(input:$i){id}}",
                i=dict(id=scene, custom_fields={"partial": {"smx.scene.v1": json.dumps(doc)}}))
    op("queue.commit", dict(version=1, revision=1, profile="quick", ids=[a, b], cursor=0))
    subprocess.run(["node", "docs/implementation/m12a.5/evidence/capture.mjs", "actual"], check=True,
                   env={**os.environ, "SMX_LAB_DB": dev.config()["database"], "SMX_USAGE_SCENE": u})
