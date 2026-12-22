"""Serve the local dashboard and stream manual refresh progress."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock

from backend import tracking
from backend.leads import with_leads
from backend.repository import data

MAX_BODY = 5_000_000
# Tracking stays available during a refresh, but listing reads and refreshes take turns.
LISTINGS = Lock()
FRONTEND = Path(__file__).resolve().parent / "frontend"
ASSETS = {
    "/": ("index.html", "text/html"),
    "/app.js": ("app.js", "text/javascript"),
    "/style.css": ("style.css", "text/css"),
}


class Handler(BaseHTTPRequestHandler):
    def reply(self, body, mime="application/json"):
        self.send_response(200)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api":
            with LISTINGS:
                result = with_leads(data())
            self.reply(json.dumps(result).encode())
        elif self.path == "/tracking":
            self.reply(json.dumps(tracking.load()).encode())
        elif self.path in ASSETS:
            filename, mime = ASSETS[self.path]
            self.reply((FRONTEND / filename).read_bytes(), mime)
        else:
            self.send_error(404)

    def do_POST(self):
        if self.path not in ("/refresh", "/tracking") or self.headers.get("X-Radar") != "1":
            self.send_error(403)
            return
        if self.path == "/tracking":
            Handler.save_tracking(self)
            return

        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson")
        self.end_headers()

        def emit(event):
            self.wfile.write((json.dumps(event) + "\n").encode())
            self.wfile.flush()

        with LISTINGS:
            emit(dict(result=with_leads(data(True, progress=emit))))

    def save_tracking(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
            if not 0 < length <= MAX_BODY:
                raise ValueError("Invalid size")
            body = json.loads(self.rfile.read(length))
            records = body["records"]
            if not all(url.startswith("https://") and isinstance(record, dict) for url, record in records.items()):
                raise ValueError("Invalid record")
        except (ValueError, KeyError, TypeError, AttributeError):
            self.send_error(400)
            return
        tracking.save(records, keep_existing=body.get("import") is True)
        self.reply(b"{}")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 5173), Handler) as server:
        print("http://127.0.0.1:5173", flush=True)
        server.serve_forever()
