"""Configuration registry version and revision checks."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import smx_dev
from plugin import taxonomy


class RulesRegistry(unittest.TestCase):
    def test_revision_and_independent_rows(self):
        smx_dev.owned()
        with tempfile.TemporaryDirectory(dir=smx_dev.D / "tmp") as lab, patch.object(
            taxonomy, "registry_path", return_value=Path(lab) / "registry.sqlite"
        ):
            self.assertEqual(taxonomy.operation({"mode": "rules.read"}), {"builtin": True})
            doc = dict(schema_version=1, revision=2, questions=[], profiles=[], rules=[])
            write = dict(mode="rules.commit", document=json.dumps(doc))
            self.assertEqual(taxonomy.operation(write), doc)
            self.assertEqual(taxonomy.operation(write), {"conflict": True})
            self.assertEqual(taxonomy.operation({"mode": "rules.read"}), doc)
            self.assertEqual(taxonomy.operation({"mode": "taxonomy.read"}), taxonomy.EMPTY)
            self.assertEqual(taxonomy.operation({"mode": "search.read"})["items"], [])
            with self.assertRaises(ValueError):
                taxonomy.operation(dict(write, document=json.dumps(dict(doc, schema_version=2, revision=3))))
