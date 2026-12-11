"""Private CinePi5 iPhone headend. Blueback signaling, HTTPS and operator authentication."""
import hashlib
import hmac
import json
import os
import re
import secrets
import ssl
import subprocess
import time
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import urlsplit
from phone_feed import FeedError, signals

ROOT = Path(__file__).resolve().parent / "web"
KEY = os.environ.get("CINEPI_PHONE_KEY", "")
SECRET = secrets.token_bytes(32)
ORIGIN = os.environ.get("CINEPI_ORIGIN", "")
ATTEMPTS = {}
LOCK = Lock()

def sign(value):
    return hmac.new(SECRET, value.encode(), hashlib.sha256).hexdigest()

class Handler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(15)

    def log_message(self, fmt, *args):
        # Avoid persisting pairing codes or tokens in request URLs.
        pass

    def send_data(self, code, data, mime="application/json", cookie=None):
        body = data if isinstance(data, bytes) else json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Permissions-Policy", "camera=(self), microphone=(self)")
        self.send_header("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        if cookie:
            self.send_header("Set-Cookie", cookie + "; Secure; HttpOnly; SameSite=Strict; Path=/")
        self.end_headers()
        self.wfile.write(body)

    def authenticated(self):
        try:
            jar = SimpleCookie(self.headers.get("Cookie", ""))
            value = jar["cinepi"].value
            stamp, mac = value.split(".", 1)
            return stamp.isascii() and stamp.isdecimal() and len(stamp) < 15 and int(stamp) > time.time() and hmac.compare_digest(mac.encode(), sign(stamp).encode())
        except (KeyError, ValueError):
            return False

    def do_GET(self):
        path = urlsplit(self.path).path
        if path in ("/", "/phone"):
            name = "phone.html" if self.authenticated() else "login.html"
        elif path in ("/login.js", "/style.css"):
            name = path[1:]
        elif path == "/phone.js" and self.authenticated():
            name = "phone.js"
        elif path == "/health":
            return self.send_data(200, {"service": "cinepi5-iphone-sync", "ok": True})
        elif re.fullmatch(r"/qr/[0-9a-fA-F]{8}", path) and self.authenticated():
            try:
                png = subprocess.check_output(["qrencode", "-t", "PNG", "-o", "-", ORIGIN + "/phone?code=" + path.rsplit("/", 1)[1]], timeout=3)
                return self.send_data(200, png, "image/png")
            except (OSError, subprocess.SubprocessError):
                return self.send_data(503, {"error": "QR unavailable; enter the code manually"})
        else:
            return self.send_data(404, {"error": "Not found"})
        mime = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8"}
        return self.send_data(200, (ROOT / name).read_bytes(), mime[Path(name).suffix])

    def do_POST(self):
        path = urlsplit(self.path).path
        try:
            if self.headers.get("Origin") != ORIGIN:
                return self.send_data(403, {"error": "Open the configured HTTPS address"})
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 65536 or self.headers.get_content_type() != "application/json":
                return self.send_data(400, {"error": "Invalid request"})
            data = json.loads(self.rfile.read(length))
            if not isinstance(data, dict):
                raise ValueError()
            if path == "/api/login":
                now = time.monotonic()
                ip = self.client_address[0]
                with LOCK:
                    for k, v in list(ATTEMPTS.items()):
                        if v[0] <= now:
                            del ATTEMPTS[k]
                    if ip not in ATTEMPTS and len(ATTEMPTS) >= 2048:
                        return self.send_data(429, {"error": "Try again later"})
                    expiry, count = ATTEMPTS.get(ip, (now + 60, 0))
                    if count >= 10:
                        return self.send_data(429, {"error": "Try again in one minute"})
                    ATTEMPTS[ip] = (expiry, count + 1)
                if not isinstance(data.get("key"), str) or not hmac.compare_digest(data["key"].encode(), KEY.encode()):
                    return self.send_data(401, {"error": "Invalid operator key"})
                stamp = str(int(time.time()) + 28800)
                return self.send_data(200, {"ok": True}, cookie="cinepi=" + stamp + "." + sign(stamp) + "; Max-Age=28800")
            if not self.authenticated():
                return self.send_data(401, {"error": "Sign in to CinePi5"})
            if path == "/api/phone":
                return self.send_data(200, signals.handle(data))
            if path == "/api/logout":
                return self.send_data(200, {"ok": True}, cookie="cinepi=; Max-Age=0")
            return self.send_data(404, {"error": "Not found"})
        except FeedError as exc:
            return self.send_data(exc.status, {"error": str(exc)})
        except (ValueError, TypeError, KeyError, AttributeError, UnicodeError):
            return self.send_data(400, {"error": "Invalid request values"})

def main():
    if len(KEY) < 32:
        raise SystemExit("Set a strong CINEPI_PHONE_KEY (at least 32 characters)")
    if not ORIGIN.startswith("https://") or ORIGIN.endswith("/"):
        raise SystemExit("Set CINEPI_ORIGIN to the exact HTTPS origin, without a trailing slash")
    port = int(os.environ.get("CINEPI_PORT", "8443"))
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.minimum_version = ssl.TLSVersion.TLSv1_2
    ctx.load_cert_chain(os.environ["CINEPI_TLS_CERT"], os.environ["CINEPI_TLS_KEY"])
    server = ThreadingHTTPServer((os.environ.get("CINEPI_BIND", "0.0.0.0"), port), Handler)
    server.socket = ctx.wrap_socket(server.socket, server_side=True)
    print("CinePi5 iPhone Sync: " + ORIGIN, flush=True)
    server.serve_forever()

if __name__ == "__main__":
    main()
