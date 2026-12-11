import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
import tempfile
import socket
import cloud
import uuid
from contextlib import closing
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent / "web"
DB = os.getenv("BB_DB", str(Path.home() / ".cinepi5-cloud.sqlite3"))
ADMIN = os.getenv("BB_ADMIN_KEY") or secrets.token_urlsafe(32)
RUNNER = os.getenv("BB_SHOW_RUNNER_KEY") or secrets.token_urlsafe(32)
NODE = os.getenv("BB_NODE_KEY") or secrets.token_urlsafe(32)
SECURE = os.getenv("BB_HTTPS") == "1"
SESSION = secrets.token_bytes(32)
ID = re.compile(r"[a-zA-Z0-9_-]{1,48}")

def db():
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    return conn

def sign(value):
    return hmac.new(SESSION, value.encode(), hashlib.sha256).hexdigest()

def equal(a, b):
    return hmac.compare_digest(a.encode(), b.encode())

class Headend(BaseHTTPRequestHandler):
    def log_request(self, code="-", size="-"):
        # Cloud request URLs can contain private file names.
        self.log_message("%s %s %s", self.command, urlsplit(self.path).path, code)

    def respond(self, code, data, cookie=None):
        mime = "application/json"
        if isinstance(data, Path):
            mime = {".html":"text/html", ".js":"text/javascript", ".css":"text/css"}[data.suffix]
            content = data.read_bytes()
        else:
            content = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'")
        if cookie:
            self.send_header("Set-Cookie", cookie + "; HttpOnly; SameSite=Strict; Path=/" + ("; Secure" if SECURE else ""))
        self.end_headers()
        self.wfile.write(content)

    def role(self):
        cookies = SimpleCookie(self.headers.get("Cookie", ""))
        if "bb" not in cookies:
            return None
        stamp, _, remainder = cookies["bb"].value.partition(".")
        role, _, signature = remainder.partition(".")
        valid = (role in ("admin","runner") and stamp.isascii() and stamp.isdecimal()
                 and len(stamp) < 15 and int(stamp) > time.time()
                 and equal(signature, sign(stamp+"."+role)))
        return role if valid else None

    def cloud_request(self, path):
        if self.role() != "admin":
            return self.respond(403, {"error": "Cloud controls require admin access."})
        if self.headers.get("Sec-Fetch-Site") not in (None, "same-origin", "none"):
            return self.respond(403, {"error": "Open the Cloud Console directly."})
        try:
            query = parse_qs(urlsplit(self.path).query)
            if path == "/api/cloud/connections":
                with closing(db()) as conn, conn:
                    if self.command == "GET":
                        rows = conn.execute("SELECT * FROM cloud_connections ORDER BY label")
                        return self.respond(200, {"items": [dict(row) for row in rows]})
                    length = int(self.headers.get("Content-Length", 0))
                    if not 0 < length <= 4096 or self.headers.get_content_type() != "application/json":
                        raise ValueError("Invalid connection form.")
                    data = json.loads(self.rfile.read(length))
                    if not isinstance(data, dict) or any(not isinstance(v, str) for v in data.values()):
                        raise ValueError("Invalid connection values.")
                    cloud.save(conn, data)
                return self.respond(201, {"ok": True})

            identifier = int(query.get("id", ["0"])[0])
            with closing(db()) as conn, conn:
                record = conn.execute("SELECT * FROM cloud_connections WHERE id=?", (identifier,)).fetchone()
                if not record:
                    return self.respond(404, {"error": "Choose a saved connection."})
                if self.command == "POST" and path == "/api/cloud/remove":
                    if self.headers.get_content_type() != "application/json":
                        raise ValueError("Invalid request type.")
                    conn.execute("DELETE FROM cloud_connections WHERE id=?", (identifier,))
                    return self.respond(200, {"ok": True})
            if self.command == "GET" and path == "/api/cloud/files":
                prefix = query.get("prefix", [""])[0]
                if len(prefix.encode()) > 1024:
                    raise ValueError("The prefix exceeds 1,024 bytes.")
                return self.respond(200, cloud.storage(record, prefix))
            if self.command == "GET" and path == "/api/cloud/services":
                return self.respond(200, cloud.inventory(record, query.get("service", [""])[0]))
            if self.command == "POST" and path == "/api/cloud/upload":
                key = query.get("key", [""])[0]
                length = int(self.headers.get("Content-Length", 0))
                if not key.strip() or len(key.encode()) > 1024 or any(ord(ch) < 32 for ch in key):
                    raise ValueError("Enter a valid object key up to 1,024 bytes.")
                if not 0 < length <= 104857600 or self.headers.get_content_type() != "application/octet-stream":
                    raise ValueError("Choose a file between 1 byte and 100 MiB.")
                self.close_connection = True
                self.connection.settimeout(30)
                with tempfile.TemporaryFile() as stream:
                    remaining = length
                    while remaining:
                        block = self.rfile.read(min(remaining, 1024 * 1024))
                        if not block:
                            raise ValueError("Upload was interrupted.")
                        stream.write(block)
                        remaining -= len(block)
                    stream.seek(0)
                    cloud.upload(record, key, stream, length)
                return self.respond(201, {"ok": True})
            return self.respond(404, {"error": "Cloud operation unavailable."})
        except ValueError as error:
            return self.respond(400, {"error": str(error)})
        except ImportError:
            return self.respond(503, {"error": "Install the cloud SDKs listed in requirements.txt."})
        except (TimeoutError, socket.timeout):
            return self.respond(504, {"error": "The connection timed out."})
        except Exception as error:
            # Provider exception text may contain signed URLs and identity details.
            status = getattr(error, "status_code", None)
            if isinstance(getattr(error, "response", None), dict):
                status = error.response.get("ResponseMetadata", {}).get("HTTPStatusCode")
            if status in (409, 412):
                return self.respond(409, {"error": "The destination already exists or was modified. Choose a new key."})
            self.log_error("Cloud operation failed: %s (status %s)", type(error).__name__, status)
            return self.respond(502, {"error": "Cloud request failed. Check the server identity, resource names and permissions."})

    def do_GET(self):
        path = urlsplit(self.path).path
        if path.startswith("/api/cloud/"):
            return self.cloud_request(path)
        if path in ("/cloud", "/cloud.js"):
            if self.role() != "admin":
                return self.respond(403, {"error": "Cloud controls require admin access."})
            filename = "cloud.html" if path == "/cloud" else "cloud.js"
            return self.respond(200, ROOT / filename)
        if path == "/cloud.css":
            return self.respond(200, ROOT / "cloud.css")
        if path == "/":
            return self.respond(200, ROOT / ("index.html" if self.role() else "login.html"))
        if path == "/app.js" and not self.role():
            return self.respond(403, {"error":"Sign in to the headend"})
        files = {"/app.js":"app.js","/style.css":"style.css","/login.js":"login.js"}
        if path in files:
            return self.respond(200, ROOT / files[path])
        if path == "/api/session":
            return self.respond(200, {"role":self.role()})
        if path == "/api/beacons" and self.role():
            with closing(db()) as conn:
                nodes = [dict(row) for row in conn.execute("SELECT * FROM beacons ORDER BY name")]
            return self.respond(200, {"nodes":nodes,"now":time.time()})
        self.respond(404, {"error":"Page unavailable"})

    def do_POST(self):
        path = urlsplit(self.path).path
        if path.startswith("/api/cloud/"):
            return self.cloud_request(path)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 16384 or self.headers.get_content_type() != "application/json":
                return self.respond(400, {"error":"Invalid request"})
            data = json.loads(self.rfile.read(length))
            if path == "/api/login":
                role = "admin" if equal(data["key"], ADMIN) else "runner" if equal(data["key"], RUNNER) else None
                if not role:
                    return self.respond(401, {"error":"Invalid operator key"})
                stamp = str(int(time.time()) + 28800)
                return self.respond(200, {"role":role}, "bb="+stamp+"."+role+"."+sign(stamp+"."+role)+"; Max-Age=28800")
            if path == "/api/node":
                if not equal(self.headers.get("Authorization",""), "Bearer " + NODE):
                    return self.respond(401, {"error":"Invalid node key"})
                name = data["name"]
                if not ID.fullmatch(name):
                    raise ValueError()
                with closing(db()) as conn, conn:
                    conn.execute("""INSERT OR IGNORE INTO beacons(name,uuid,major,minor,enabled,power,revision,applied,status) VALUES (?,?,0,0,0,-59,0,0,'Awaiting configuration')""",
                                 (name,str(uuid.uuid4())))
                    conn.execute("UPDATE beacons SET seen=?, applied=?, status=? WHERE name=?",
                                 (time.time(),int(data.get("applied",0)),str(data.get("status",""))[:250],name))
                    desired = dict(conn.execute("SELECT * FROM beacons WHERE name=?", (name,)).fetchone())
                return self.respond(200, desired)
            if not self.role():
                return self.respond(401, {"error":"Sign in to the headend"})
            if path == "/api/logout":
                return self.respond(200, {"role":None}, "bb=; Max-Age=0")
            if path == "/api/beacons":
                if self.role() != "admin":
                    return self.respond(403, {"error":"Beacon configuration requires admin access"})
                identifier = str(uuid.UUID(data["uuid"]))
                major, minor, power = (int(data[field]) for field in ("major","minor","power"))
                if not 0 <= major <= 65535 or not 0 <= minor <= 65535 or not -127 <= power <= 0 or type(data["enabled"]) is not bool:
                    raise ValueError()
                with closing(db()) as conn, conn:
                    row = conn.execute("""UPDATE beacons SET uuid=?, major=?, minor=?, power=?, enabled=?,
                        revision=revision+1 WHERE name=?""", (identifier,major,minor,power,data["enabled"],data["name"]))
                return self.respond(200 if row.rowcount else 404, {"ok":bool(row.rowcount)})
            self.respond(404, {"error":"Page unavailable"})
        except (ValueError, TypeError, KeyError):
            self.respond(400, {"error":"Check the submitted values"})

if __name__ == "__main__":
    if len({ADMIN,RUNNER,NODE}) != 3:
        raise SystemExit("Use distinct keys for admins, show runners and nodes.")
    host = os.getenv("BB_BIND","127.0.0.1")
    if host not in ("127.0.0.1","::1","localhost") and (not SECURE or min(len(ADMIN),len(NODE),len(RUNNER)) < 24):
        raise SystemExit("Remote operation requires BB_HTTPS=1, strong keys and an HTTPS reverse proxy.")
    with closing(db()) as conn, conn:
        cloud.initialize(conn)
        conn.execute("""CREATE TABLE IF NOT EXISTS beacons(name TEXT PRIMARY KEY, uuid TEXT,
            major INTEGER, minor INTEGER, enabled INTEGER, power INTEGER, revision INTEGER,
            applied INTEGER, status TEXT, seen REAL DEFAULT 0)""")
    if not os.getenv("BB_ADMIN_KEY"):
        print("Operator key:",ADMIN,flush=True)
    if not os.getenv("BB_SHOW_RUNNER_KEY"):
        print("Show runner key:",RUNNER,flush=True)
    if not os.getenv("BB_NODE_KEY"):
        print("Beacon node key:",NODE,flush=True)
    port = int(os.getenv("BB_PORT","8090"))
    print(f"Blueback Radio headend at http://{host}:{port}",flush=True)
    ThreadingHTTPServer((host,port),Headend).serve_forever()
