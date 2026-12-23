"""Soundtrack catalog revision and identity checks."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from plugin import taxonomy


class SoundtrackRegistry(unittest.TestCase):
    def test_revision_and_references(self):
        with tempfile.TemporaryDirectory() as lab, patch.object(
            taxonomy, "registry_path", return_value=Path(lab) / "registry.sqlite"
        ):
            empty = taxonomy.operation({"mode": "songs.read"})
            self.assertEqual(empty["revision"], 0)
            catalog = dict(empty, revision=1, songs=[{"id": "song", "title": "Work", "artists": []}],
                           recordings=[{"id": "r", "songId": "song", "version": "Original"}])

            def commit(doc):
                return taxonomy.operation({"mode": "songs.commit", "document": json.dumps(doc)})

            self.assertEqual(commit(catalog), catalog)
            self.assertEqual(commit(catalog), {"conflict": True})
            with self.assertRaises(ValueError):
                commit(dict(catalog, revision=2, recordings=[]))
            with self.assertRaises(ValueError):
                commit(dict(catalog, revision=2, recordings=[{"id": "r", "songId": "missing", "version": "Original"}]))
            self.assertEqual(taxonomy.operation({"mode": "songs.read"}), catalog)
