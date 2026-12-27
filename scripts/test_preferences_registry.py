"""Preferences use a verified independent helper row and never overwrite malformed state."""
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import smx_dev
from plugin import taxonomy


class PreferencesRegistry(unittest.TestCase):
    def test_read_default_without_creating_store_and_verified_commit(self):
        smx_dev.owned()
        with tempfile.TemporaryDirectory(dir=smx_dev.D / "tmp") as lab:
            path = Path(lab) / "registry.sqlite"
            with patch.object(taxonomy, "registry_path", return_value=path):
                initial = taxonomy.operation({"mode": "preferences.read"})
                self.assertEqual(initial, taxonomy.preference_defaults())
                self.assertFalse(path.exists())
                queue = {"version": 1, "revision": 1, "profile": "quick", "ids": ["2"], "cursor": 0}
                self.assertEqual(taxonomy.operation({"mode": "queue.commit", "document": json.dumps(queue)}), queue)
                values = initial["values"]
                values["display"]["theme"] = "light"
                values["browse"]["song"] = {"view": "list", "size": 210}
                values["dashboard"] = list(reversed(values["dashboard"]))
                values["dashboard"][0]["visible"] = False
                staged = dict(initial, revision=1, values=values)
                write = {"mode": "preferences.commit", "document": json.dumps(staged)}
                self.assertEqual(taxonomy.operation(write), staged)
                self.assertEqual(taxonomy.operation({"mode": "preferences.read"}), staged)
                self.assertEqual(taxonomy.operation(write), {"conflict": True})
                self.assertEqual(taxonomy.operation({"mode": "queue.read"}), queue)
                with sqlite3.connect(path) as db:
                    rows = db.execute("SELECT id, body FROM taxonomy ORDER BY id").fetchall()
                    self.assertEqual([row[0] for row in rows], [5, 6])
                    self.assertEqual(json.loads(rows[1][1]), staged)

    def test_rejects_invalid_shape_values_bounds_size_and_stale_revision(self):
        smx_dev.owned()
        with tempfile.TemporaryDirectory(dir=smx_dev.D / "tmp") as lab:
            path = Path(lab) / "registry.sqlite"
            with patch.object(taxonomy, "registry_path", return_value=path):
                initial = taxonomy.operation({"mode": "preferences.read"})
                invalid = []
                invalid.append(dict(initial, version=2))
                invalid.append(dict(initial, extra=True))
                invalid.append(dict(initial, revision=-1))
                invalid.append(dict(initial, revision=2**53))
                invalid.append(dict(initial, revision=True))
                bad = json.loads(json.dumps(initial))
                bad["values"]["display"]["theme"] = "sepia"
                invalid.append(bad)
                bad = json.loads(json.dumps(initial))
                bad["values"]["browse"]["song"]["size"] = 301
                invalid.append(bad)
                bad = json.loads(json.dumps(initial))
                bad["values"]["browse"]["scene"]["size"] = 99
                invalid.append(bad)
                bad = json.loads(json.dumps(initial))
                bad["values"]["tagging"]["playerShare"] = 34
                invalid.append(bad)
                bad = json.loads(json.dumps(initial))
                bad["values"]["tagging"]["profile"] = ""
                invalid.append(bad)
                bad = json.loads(json.dumps(initial))
                bad["values"]["dashboard"] = bad["values"]["dashboard"][:4]
                invalid.append(bad)
                bad = json.loads(json.dumps(initial))
                bad["values"]["dashboard"][1]["kind"] = bad["values"]["dashboard"][0]["kind"]
                invalid.append(bad)
                bad = json.loads(json.dumps(initial))
                bad["values"]["dashboard"][0]["visible"] = 1
                invalid.append(bad)
                for document in invalid:
                    with self.assertRaises(ValueError):
                        taxonomy.operation({
                            "mode": "preferences.commit",
                            "document": json.dumps(document),
                        })
                good = dict(initial, revision=1)
                oversized = json.dumps(good)
                padded = oversized[:-1] + (" " * (taxonomy.PREFERENCE_LIMIT - len(oversized) + 2)) + "}"
                with self.assertRaises(ValueError):
                    taxonomy.operation({"mode": "preferences.commit", "document": padded})
                self.assertEqual(taxonomy.operation({"mode": "preferences.read"}), initial)
                self.assertFalse(path.exists())

    def test_malformed_or_future_stored_document_is_read_only(self):
        smx_dev.owned()
        with tempfile.TemporaryDirectory(dir=smx_dev.D / "tmp") as lab:
            path = Path(lab) / "registry.sqlite"
            with patch.object(taxonomy, "registry_path", return_value=path):
                with sqlite3.connect(path) as db:
                    db.execute("CREATE TABLE taxonomy (id INTEGER PRIMARY KEY, body TEXT)")
                    db.execute("INSERT INTO taxonomy VALUES (6, ?)", ("{not valid json",))
                with self.assertRaises(ValueError):
                    taxonomy.operation({"mode": "preferences.read"})
                with self.assertRaises(ValueError):
                    taxonomy.operation({
                        "mode": "preferences.commit",
                        "document": json.dumps(dict(taxonomy.preference_defaults(), revision=1)),
                    })
                future = dict(taxonomy.preference_defaults(), revision=2, version=2)
                with sqlite3.connect(path) as db:
                    db.execute("INSERT OR REPLACE INTO taxonomy VALUES (6, ?)", (json.dumps(future),))
                with self.assertRaises(ValueError):
                    taxonomy.operation({"mode": "preferences.read"})
                with self.assertRaises(ValueError):
                    taxonomy.operation({
                        "mode": "preferences.commit",
                        "document": json.dumps(dict(taxonomy.preference_defaults(), revision=3)),
                    })
                with sqlite3.connect(path) as db:
                    stored = db.execute("SELECT body FROM taxonomy WHERE id = 6").fetchone()[0]
                self.assertEqual(json.loads(stored), future)
