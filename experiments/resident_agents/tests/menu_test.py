"""Exercise finite-menu decoding without weights or a GPU."""
import importlib.util
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[2] / "eight_intentions/model.py"
spec = importlib.util.spec_from_file_location("menu_worker", path)
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)


class FakeTokens:
    eos_token_id = 0

    @staticmethod
    def encode(text, add_special_tokens):
        return list(map(ord, text))


class FakeMLX:
    # Choose the last allowed token when the menu branches.
    uint32 = int

    @staticmethod
    def array(ids, dtype=None):
        return ids

    @staticmethod
    def argmax(scores):
        class Last:
            def item(self):
                return len(scores) - 1
        return Last()

    def __getitem__(self, key):
        return key[1]


class MenuTests(unittest.TestCase):
    def test_batch_retirement_can_ask_for_end_again(self):
        mx = FakeMLX()
        choose = worker.menu_sampler(mx, FakeTokens(), ["存|采1|高", "存|采2|低"])
        for ch in "存|采2|低":
            self.assertEqual(choose(mx), [ord(ch)])
        self.assertEqual(choose(mx), [0])
        self.assertEqual(choose(mx), [0])

    def test_independent_prefixes_and_empty_menu(self):
        mx = FakeMLX()
        a = worker.menu_sampler(mx, FakeTokens(), ["无|休|免"])
        b = worker.menu_sampler(mx, FakeTokens(), ["存|木3|中"])
        self.assertEqual(a(mx), [ord("无")])
        self.assertEqual(b(mx), [ord("存")])
        self.assertEqual(a(mx), [ord("|")])
        with self.assertRaises(ValueError):
            worker.menu_sampler(mx, FakeTokens(), [])


if __name__ == "__main__":
    unittest.main()
