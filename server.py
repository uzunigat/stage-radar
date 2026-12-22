"""Serve the local dashboard and stream manual refresh progress."""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

from backend.leads import with_leads
from backend.repository import data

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
            self.reply(json.dumps(with_leads(data())).encode())
        elif self.path in ASSETS:
            filename, mime = ASSETS[self.path]
            self.reply((FRONTEND / filename).read_bytes(), mime)
        else:
            self.send_error(404)

    def do_POST(self):
        if self.path != "/refresh" or self.headers.get("X-Radar") != "1":
            self.send_error(403)
            return

        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson")
        self.end_headers()

        def emit(event):
            self.wfile.write((json.dumps(event) + "\n").encode())
            self.wfile.flush()

        emit(dict(result=with_leads(data(True, progress=emit))))


if __name__ == "__main__":
    with HTTPServer(("127.0.0.1", 5173), Handler) as server:
        print("http://127.0.0.1:5173", flush=True)
        server.serve_forever()
