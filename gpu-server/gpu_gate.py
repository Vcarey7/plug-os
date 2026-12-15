#!/usr/bin/env python3
"""Plug GPU gate: the only door into the AI engine on a GPU server.

Checks the secret token on every request, allows only AI endpoints, and streams the AI
engine's replies back. The AI engine itself (Ollama) listens on 127.0.0.1 and is never
exposed directly.
"""
import hmac
import http.client
import http.server
import json
import os
import sys

TOKEN = open(os.environ.get("PLUG_GPU_TOKEN_FILE", os.path.expanduser("~/.plug-gpu/token"))).read().strip()
PORT = int(os.environ.get("PLUG_GPU_PORT", "8000"))
ENGINE = ("127.0.0.1", int(os.environ.get("PLUG_GPU_ENGINE_PORT", "11434")))
ALLOWED = ("/api/", "/v1/")
BLOCKED = ("/api/delete", "/api/push", "/api/create", "/api/copy", "/api/blobs")
HOP = {"connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailers",
       "transfer-encoding", "upgrade", "host", "authorization", "content-length"}


class Gate(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *a):
        sys.stderr.write("%s %s\n" % (self.address_string(), fmt % a))

    def fail(self, code, msg):
        b = json.dumps({"error": msg}).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def handle_any(self):
        got = self.headers.get("Authorization", "")
        if not hmac.compare_digest(got.encode(), ("Bearer " + TOKEN).encode()):
            return self.fail(401, "wrong or missing token")
        path = self.path.split("?")[0]
        if not path.startswith(ALLOWED) or path.startswith(BLOCKED):
            return self.fail(403, "not allowed")
        n = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(n) if n else None
        headers = {k: v for k, v in self.headers.items() if k.lower() not in HOP}
        if body is not None:
            headers["Content-Length"] = str(len(body))
        try:
            up = http.client.HTTPConnection(*ENGINE, timeout=900)
            up.request(self.command, self.path, body=body, headers=headers)
            r = up.getresponse()
        except Exception as e:
            return self.fail(502, f"AI engine not ready: {e}")
        self.send_response(r.status)
        for k, v in r.getheaders():
            if k.lower() not in HOP:
                self.send_header(k, v)
        self.send_header("Transfer-Encoding", "chunked")
        self.end_headers()
        try:
            while True:
                chunk = r.read1(65536)
                if not chunk:
                    break
                self.wfile.write(b"%x\r\n%s\r\n" % (len(chunk), chunk))
                self.wfile.flush()
            self.wfile.write(b"0\r\n\r\n")
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            up.close()

    do_GET = do_POST = do_HEAD = handle_any


if __name__ == "__main__":
    http.server.ThreadingHTTPServer(("0.0.0.0", PORT), Gate).serve_forever()
