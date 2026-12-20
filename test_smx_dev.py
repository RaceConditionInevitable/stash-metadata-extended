"""Run after setup with the dev instance stopped."""

import json
import os
import socket
import sys
import tempfile
import unittest
from unittest.mock import patch

import psutil
import smx_dev as lab


class Guards(unittest.TestCase):
    def setUp(self):
        lab.owned()
        lab.free()
        tmp = tempfile.TemporaryDirectory(dir=lab.D / "tmp")
        self.addCleanup(tmp.cleanup)
        self.root = lab.Path(tmp.name)
        self.dev = self.root / "isolated"
        self.dev.mkdir()
        (self.dev / "owner").write_text(str(self.root))
        self.pid = self.dev / "pid"
        self.enterContext(
            patch.multiple(
                lab,
                ROOT=self.root,
                D=self.dev,
                PID=self.pid,
                CFG=self.dev / "config/config.yml",
            )
        )

    def test_plugin_integrity(self):
        lab.initialize()
        self.assertFalse(lab.check_plugins())
        folder = self.dev / "plugins/smx"
        folder.mkdir()
        script = folder / "entry.js"
        script.write_text("test")
        with self.assertRaises(RuntimeError):
            lab.check_plugins()
        record = self.dev / "config/smx-files.json"
        record.write_text(json.dumps(lab.plugin_inventory(folder)))
        self.assertTrue(lab.check_plugins())
        script.write_text("changed")
        with self.assertRaises(RuntimeError):
            lab.check_plugins()
        script.write_text("test")
        (self.dev / "plugins/foreign").mkdir()
        with self.assertRaises(RuntimeError):
            lab.check_plugins()

    def test_port(self):
        with socket.socket() as other:
            other.bind(lab.ADDRESS)
            other.listen()
            with self.assertRaises(RuntimeError):
                lab.start()
            self.assertIn((lab.ADDRESS, os.getpid()), lab.listeners())

    def test_foreign(self):
        proc = psutil.Process()
        self.pid.write_text(json.dumps(dict(pid=proc.pid, start=proc.create_time())))
        with patch.object(psutil.Process, "terminate") as terminate:
            with self.assertRaisesRegex(RuntimeError, "Foreign"):
                lab.stop()
            terminate.assert_not_called()
        with self.assertRaises(RuntimeError):
            lab.reset("RESET-SMX")

    def test_owner_and_confirmation(self):
        lab.initialize()
        with self.assertRaises(RuntimeError):
            lab.reset(None)
        (self.dev / "owner").write_text("wrong")
        with self.assertRaises(RuntimeError):
            lab.reset("RESET-SMX")
        self.assertTrue(lab.CFG.exists())

    def test_junction(self):
        link = self.dev / "media"
        if sys.platform == "win32":
            import _winapi

            _winapi.CreateJunction(str(self.root), str(link))
        else:
            link.symlink_to(self.root, target_is_directory=True)
        try:
            with self.assertRaises(RuntimeError):
                lab.reset("RESET-SMX")
        finally:
            if sys.platform == "win32":
                link.rmdir()
            else:
                link.unlink()

    def test_lock_contention(self):
        with lab.locked(), self.assertRaises(OSError), lab.locked():
            self.fail("Second lock acquired")

    def test_traversal(self):
        with self.assertRaises(RuntimeError):
            lab.reset("RESET-SMX", "../outside")
        with self.assertRaises(RuntimeError):
            lab.inspect_tree(self.dev / "..")

    def test_hardlink(self):
        (self.dev / "other").hardlink_to(self.dev / "owner")
        with self.assertRaises(RuntimeError):
            lab.owned()

    def test_environment(self):
        with patch.dict(os.environ, STASH_PORT="9999"):
            self.assertNotIn("STASH_PORT", lab.environment())
            self.assertEqual(lab.environment()["USERPROFILE"], str(self.dev / "home"))


class PlaygroundTags(unittest.TestCase):
    def test_paths_and_roles(self):
        rows, tags = lab.playground_taxonomy()
        categories = {row["id"]: row for row in rows}
        self.assertEqual(len(categories), 12)
        self.assertEqual(len(tags), 36)
        for tag in tags.values():
            leaf = categories[tag["primary"]]
            root = categories[leaf["primary"]]
            self.assertEqual((root["kind"], leaf["kind"]), ("branch", "leaf"))
            subject = {
                "Clothing": "appearance",
                "Actions": "character",
                "Scene": "scene",
            }[root["label"]]
            (signature,) = tag["signatures"]
            for slot in signature["slots"]:
                self.assertEqual(slot["allowedTypes"], [subject])
            self.assertFalse(signature["allowSameEntityAcrossSlots"])
        chase = tags["Chasing"]["signatures"][0]["slots"]
        self.assertEqual([s["id"] for s in chase], ["chaser", "target"])
        (pair,) = tags["Holding Hands"]["signatures"][0]["slots"]
        self.assertEqual((pair["min"], pair["max"]), (2, 2))

    def test_name_conflict_prevents_writes(self):
        with (
            patch.object(lab, "status"),
            patch.object(lab, "MAP") as mapping,
            patch.object(
                lab,
                "registry",
                return_value={"pending": None, "categories": [], "instanceId": None},
            ) as registry,
            patch.object(
                lab, "library", return_value={"tags": [{"id": "42", "name": "montage"}]}
            ),
            patch.object(lab, "gql") as gql,
        ):
            mapping.read_text.return_value = '{"complete":true}'
            with self.assertRaisesRegex(RuntimeError, "Unowned fixture name Montage"):
                lab.seed_tags()
            registry.assert_called_once_with()
            gql.assert_not_called()


if __name__ == "__main__":
    unittest.main()
