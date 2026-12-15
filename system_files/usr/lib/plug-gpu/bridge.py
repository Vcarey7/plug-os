#!/usr/bin/python3
"""Plug GPU bridge: makes a remote GPU server look like a local AI engine.

Listens on 127.0.0.1 (a per-user port, written to ~/.config/plug-gpu/endpoint) and forwards
Ollama-style (/api/...) and OpenAI-style (/v1/...) requests to the GPU server saved in
~/.config/plug-gpu/connection.json, adding its secret token. Replies stream straight through,
so apps on Plug OS can point at the bridge exactly as they would at a local Ollama.
"""
import http.client
import http.server
import json
import os
import ssl
import sys
import urllib.parse

HOME = os.path.expanduser("~")
CONF = os.path.join(os.environ.get("XDG_CONFIG_HOME", HOME + "/.config"), "plug-gpu")
CONN_F = os.path.join(CONF, "connection.json")
ENDPOINT_F = os.path.join(CONF, "endpoint")
PORT = int(os.environ.get("PLUG_GPU_BRIDGE_PORT", 30000 + (os.getuid() % 20000)))
HOP = {"connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailers",
       "transfer-encoding", "upgrade", "host", "authorization", "content-length"}


def connection():
    try:
        with open(CONN_F) as f:
            c = json.load(f)
        if c.get("url") and c.get("token"):
            return c
    except (OSError, ValueError):
        pass
    return None


class Bridge(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *a):
        pass

    def fail(self, code, msg):
        b = json.dumps({"error": msg}).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def forward(self):
        c = connection()
        if not c:
            return self.fail(503, "No GPU connected. Run 'plug-gpu connect <code>' or paste the code in Remy's settings.")
        if self.path == "/" and self.command in ("GET", "HEAD"):
            return self.fail(200, "Plug GPU bridge is running (connected to " + urllib.parse.urlsplit(c["url"]).netloc + ").")
        u = urllib.parse.urlsplit(c["url"].rstrip("/"))
        n = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(n) if n else None
        headers = {k: v for k, v in self.headers.items() if k.lower() not in HOP}
        headers["Authorization"] = "Bearer " + c["token"]
        if body is not None:
            headers["Content-Length"] = str(len(body))
        conn_cls = http.client.HTTPSConnection if u.scheme == "https" else http.client.HTTPConnection
        kw = {"context": ssl.create_default_context()} if u.scheme == "https" else {}
        try:
            up = conn_cls(u.hostname, u.port or (443 if u.scheme == "https" else 80), timeout=900, **kw)
            up.request(self.command, (u.path or "") + self.path, body=body, headers=headers)
            r = up.getresponse()
        except Exception as e:
            return self.fail(502, f"Can't reach your GPU server: {e}")
        self.send_response(r.status)
        for k, v in r.getheaders():
            if k.lower() not in HOP:
                self.send_header(k, v)
        self.send_header("Transfer-Encoding", "chunked")
        self.end_headers()
        try:
            while True:
                chunk = r.read1(65536) if hasattr(r, "read1") else r.read(65536)
                if not chunk:
                    break
                self.wfile.write(b"%x\r\n%s\r\n" % (len(chunk), chunk))
                self.wfile.flush()
            self.wfile.write(b"0\r\n\r\n")
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            up.close()

    do_GET = do_POST = do_DELETE = do_HEAD = forward


def main():
    os.makedirs(CONF, mode=0o700, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), Bridge)
    with open(ENDPOINT_F, "w") as f:
        f.write(f"http://127.0.0.1:{PORT}\n")
    print(f"Plug GPU bridge on http://127.0.0.1:{PORT}", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    sys.exit(main())
