#!/usr/bin/env python3
"""Local player host for desktops opened from disk. Hosted desktops do not need it."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class Player(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != '/waterwolf/youtube.html':
            self.send_error(404)
            return
        page = Path(__file__).with_name('youtube.html').read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(page)))
        self.end_headers()
        self.wfile.write(page)


with ThreadingHTTPServer(('127.0.0.1', 8785), Player) as server:
    print('Waterwolf YouTube player ready. Keep this window open while using the local desktop.')
    server.serve_forever()
