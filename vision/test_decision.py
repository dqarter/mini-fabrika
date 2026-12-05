"""Karar kuralı testleri. Çalıştırma: py -m unittest discover -s vision -p "test_*.py" """
import unittest

from decision import Det, Stabilizer, frame_decision


def d(cls, conf, cx=0.5, cy=0.5):
    return Det(cls, conf, cx, cy)


class FrameDecision(unittest.TestCase):
    def test_ok(self):
        self.assertEqual(frame_decision([d("ok", 0.9)])[0], "OK")

    def test_hatali_wins_over_ok(self):
        self.assertEqual(frame_decision([d("ok", 0.95), d("hatali", 0.6)])[0], "HATALI")

    def test_low_confidence_ignored(self):
        self.assertEqual(frame_decision([d("ok", 0.2)]), (None, 0.0))

    def test_outside_roi_ignored(self):
        self.assertEqual(frame_decision([d("hatali", 0.9, cx=0.02)]), (None, 0.0))

    def test_empty(self):
        self.assertEqual(frame_decision([]), (None, 0.0))


class Stabilize(unittest.TestCase):
    def test_emits_once_after_stable_frames(self):
        s = Stabilizer(frames=3)
        outs = [s.push("OK", 0.9) for _ in range(5)]
        self.assertEqual([o is not None for o in outs], [False, False, True, False, False])
        self.assertEqual(outs[2]["sonuc"], "OK")

    def test_flicker_resets(self):
        s = Stabilizer(frames=3)
        self.assertIsNone(s.push("OK", 0.9))
        self.assertIsNone(s.push("HATALI", 0.8))
        self.assertIsNone(s.push("OK", 0.9))
        self.assertIsNone(s.push("OK", 0.9))
        self.assertIsNotNone(s.push("OK", 0.9))

    def test_new_product_after_empty(self):
        s = Stabilizer(frames=2)
        s.push("OK", 0.9); self.assertIsNotNone(s.push("OK", 0.9))
        self.assertIsNone(s.push(None, 0.0))
        s.push("HATALI", 0.7); self.assertEqual(s.push("HATALI", 0.7)["sonuc"], "HATALI")


if __name__ == "__main__":
    unittest.main()
