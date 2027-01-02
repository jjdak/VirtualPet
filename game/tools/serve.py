"""Serve the game on loopback with one fresh URL space for its module graph."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
import sys
from time import time_ns
from urllib.parse import urlsplit


class GameHandler(SimpleHTTPRequestHandler):
    # Keep the document URL (and local saves) stable. Relative imports, even
    # inside training workers, inherit this prefix instead of a cached 64² grid.
    prefix = f"/_game/{time_ns()}/"

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_head(self):
        if self.path.startswith(self.prefix):
            self.path = "/" + self.path[len(self.prefix):]
        if urlsplit(self.path).path != "/play.html":
            return super().send_head()
        html = Path(self.directory, "play.html").read_text(encoding="utf-8")
        data = html.replace('"web/lanterns/', f'"{self.prefix}web/lanterns/').encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        return BytesIO(data)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), GameHandler) as server:
        print(f"Serving http://127.0.0.1:{server.server_port}/")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
