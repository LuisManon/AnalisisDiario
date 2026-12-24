import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock

from scripts.vercel_usage import METRICS, TEAM, monitor


class UsageTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.state = Path(tmp.name) / "state"
        self.send = Mock()
        self.rows = [dict(metric=m, used=0, limit=100, unit="GB", period="rolling_30_days")
                     for m in METRICS]
        self.report = dict(context=TEAM, plan="hobby", allowances=self.rows)

    def check_usage(self, used, test=False):
        self.rows[0]["used"] = used
        monitor(self.report, self.state, "fixture", self.send, test)

    def test_thresholds_and_reset(self):
        for value in [49.99, 50, 60, 70, 85, 90, 65, 70]:
            self.check_usage(value)
        self.assertEqual(self.send.call_count, 4)
        self.assertNotIn("fluid", self.state.read_text())
        self.assertNotIn("fixture", self.state.read_text())

    def test_group_jump_and_retry(self):
        self.rows[1]["used"] = 51
        self.send.side_effect = OSError()
        with self.assertRaises(OSError):
            self.check_usage(86)
        self.assertFalse(self.state.exists())
        self.send.side_effect = None
        self.check_usage(86)
        self.check_usage(86)
        self.assertEqual(self.send.call_count, 2)
        self.assertIn("50%, 70%, 85%", self.send.call_args.args[1])
        self.assertIn("Memoria", self.send.call_args.args[1])

    def test_invalid_reading_preserves_state(self):
        self.check_usage(55)
        before = self.state.read_bytes()
        self.rows.pop()
        with self.assertRaises(ValueError):
            self.check_usage(0)
        self.assertEqual(self.state.read_bytes(), before)

    def test_manual_test(self):
        self.check_usage(0, True)
        self.send.assert_called_once()
        self.assertEqual(json.loads(self.state.read_text()), [])
