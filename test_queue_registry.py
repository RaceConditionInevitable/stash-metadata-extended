"""Queue state is revision-checked and independent from the taxonomy."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import smx_dev
from plugin import taxonomy


class QueueRegistry(unittest.TestCase):
    def test_queue_revision_and_validation(self):
        smx_dev.owned()
        with tempfile.TemporaryDirectory(dir=smx_dev.D / "tmp") as lab, patch.object(
            taxonomy, "registry_path", return_value=Path(lab) / "registry.sqlite"
        ):
            read = {"mode": "queue.read"}
            initial = taxonomy.operation(read)
            self.assertEqual(initial["ids"], [])
            staged = dict(initial, revision=1, ids=["2", "1"], cursor=1)
            write = {"mode": "queue.commit", "document": json.dumps(staged)}
            self.assertEqual(taxonomy.operation(write), staged)
            self.assertEqual(taxonomy.operation(write), {"conflict": True})
            for bad in (dict(staged, cursor=3), dict(staged, ids=["2", "2"]), dict(staged, ids=["0"])):
                with self.assertRaises(ValueError):
                    taxonomy.operation(dict(write, document=json.dumps(dict(bad, revision=2))))
            self.assertEqual(taxonomy.operation(read), staged)
            self.assertEqual(taxonomy.operation({"mode": "taxonomy.read"}), taxonomy.EMPTY)
