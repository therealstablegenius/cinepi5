import unittest
from phone_feed import Signals, FeedError

class SignalingTest(unittest.TestCase):
    def test_pair_and_disconnect(self):
        s = Signals()
        rx = s.handle({"action":"create"})
        offer = {"type":"offer","sdp":"v=0\r\n"}
        answer = {"type":"answer","sdp":"v=0\r\n"}
        tx = s.handle({"action":"offer","code":rx["code"],"description":offer})
        self.assertEqual(s.handle({"action":"poll",**rx})["offer"],offer)
        with self.assertRaises(FeedError):
            s.handle({"action":"offer","code":rx["code"],"description":offer})
        s.handle({"action":"answer",**rx,"sender":tx["key"],"description":answer})
        self.assertEqual(s.handle({"action":"poll","code":rx["code"],**tx})["answer"],answer)
        with self.assertRaises(FeedError):
            s.handle({"action":"close","code":rx["code"],"key":"bad"})
        s.handle({"action":"close","code":rx["code"],**tx})
        self.assertIsNone(s.handle({"action":"poll",**rx})["offer"])
        s.handle({"action":"close",**rx})
        with self.assertRaises(FeedError):
            s.handle({"action":"poll",**rx})

    def test_invalid_description(self):
        s = Signals()
        rx = s.handle({"action":"create"})
        with self.assertRaises(FeedError):
            s.handle({"action":"offer","code":rx["code"],"description":{"type":"answer","sdp":"bad"}})

if __name__ == "__main__":
    unittest.main()
