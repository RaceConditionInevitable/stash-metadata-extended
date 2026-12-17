"""Run after setup with the dev instance stopped."""

import _winapi
import json
import os
import socket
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
        _winapi.CreateJunction(str(self.root), str(link))
        try:
            with self.assertRaises(RuntimeError):
                lab.reset("RESET-SMX")
        finally:
            link.rmdir()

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


if __name__ == "__main__":
    unittest.main()
