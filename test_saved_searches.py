"""Saved search revisions are independent from taxonomy edits."""

import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

import smx_dev
from plugin import taxonomy


class SavedSearches(unittest.TestCase):
    def test_conflict_and_version(self):
        smx_dev.owned()
        with tempfile.TemporaryDirectory(dir=smx_dev.D / "tmp") as lab, patch.object(
            taxonomy, "registry_path", return_value=Path(lab) / "registry.sqlite"
        ):
            query = dict(version=1, search="x", sort="Newest ID", tags=[], performers=[],
                         advanced=dict(scope="scene", quantifier="some", op="and", terms=[]))
            item = dict(id=str(uuid4()), name="Find x", query=query)
            doc = dict(version=1, revision=1, items=[item])
            write = dict(mode="search.commit", document=json.dumps(doc))
            self.assertEqual(taxonomy.operation(write), doc)
            self.assertEqual(taxonomy.operation(write), {"conflict": True})
            with self.assertRaises(ValueError):
                taxonomy.operation(dict(write, document=json.dumps(dict(doc, version=2, revision=2))))
            registry = dict(taxonomy.EMPTY, revision=1, instanceId=str(uuid4()))
            taxonomy.operation(dict(mode="taxonomy.commit", document=json.dumps(registry)))
            self.assertEqual(taxonomy.operation(dict(mode="search.read")), doc)
            self.assertEqual(taxonomy.operation(dict(mode="taxonomy.read")), registry)
