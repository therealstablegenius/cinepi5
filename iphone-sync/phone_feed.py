"""Blueback Radio Phone Contribution signaling, reused in CinePi5."""
import secrets
from threading import Lock
from time import monotonic

LEASE_SECONDS = 90

class FeedError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status

class Signals:
    def __init__(self):
        self.rooms = {}
        self.lock = Lock()

    def handle(self, data):
        with self.lock:
            return self._handle(data)

    def _handle(self, data):
        now = monotonic()
        for code, room in list(self.rooms.items()):
            if room["expires"] <= now:
                del self.rooms[code]
        action = data["action"]
        if action == "create":
            if len(self.rooms) >= 32:
                raise FeedError(429, "Receiver limit reached. Close an unused feed.")
            code = secrets.token_hex(4)
            while code in self.rooms:
                code = secrets.token_hex(4)
            key = secrets.token_urlsafe(24)
            self.rooms[code] = {
                "receiver": key, "sender": None, "offer": None, "answer": None,
                "expires": now + LEASE_SECONDS, "sender_seen": 0,
            }
            return {"code": code, "key": key}

        code = data["code"].strip().lower()
        room = self.rooms.get(code)
        if not room:
            raise FeedError(404, "Receiver expired or closed. Create a new code.")

        if action == "offer":
            if room["sender"] and now - room["sender_seen"] < LEASE_SECONDS:
                raise FeedError(409, "This receiver already has a phone connected.")
            room["offer"] = self.description(data, "offer")
            room["answer"] = None
            room["sender"] = secrets.token_urlsafe(24)
            room["sender_seen"] = now
            return {"key": room["sender"]}

        key = data["key"]
        if isinstance(key, str) and secrets.compare_digest(key.encode(), room["receiver"].encode()):
            room["expires"] = now + LEASE_SECONDS
            if action == "close":
                del self.rooms[code]
                return {"closed": True}
            if action == "answer":
                if room["sender"] != data.get("sender"):
                    raise FeedError(409, "The phone changed. Wait for the new offer.")
                room["answer"] = self.description(data, "answer")
                return {"ok": True}
            if action == "poll":
                if now - room["sender_seen"] > LEASE_SECONDS:
                    room.update(sender=None, offer=None, answer=None)
                return {"offer": room["offer"], "sender": room["sender"]}
        elif room["sender"] and isinstance(key, str) and secrets.compare_digest(key.encode(), room["sender"].encode()):
            room["sender_seen"] = now
            if action == "close":
                room.update(sender=None, offer=None, answer=None)
                return {"closed": True}
            if action == "poll":
                return {"answer": room["answer"]}
        raise FeedError(403, "This device does not control the feed.")

    @staticmethod
    def description(data, kind):
        value = data["description"]
        sdp = value["sdp"]
        if value["type"] != kind or not isinstance(sdp, str) or not sdp.startswith("v=0") or len(sdp) > 24000:
            raise FeedError(400, "Invalid WebRTC session description.")
        return {"type": kind, "sdp": sdp}

signals = Signals()
