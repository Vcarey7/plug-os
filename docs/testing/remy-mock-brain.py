# Test helper: fake Ollama server so the Remy panel can be tried before the real model downloads.
import http.server, json, sys
STATE={"n":0}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def j(self,o):
        b=json.dumps(o).encode(); self.send_response(200); self.send_header("Content-Length",str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        self.j({"models":[{"name":"qwen3:4b","model":"qwen3:4b"}]})
    def do_POST(self):
        b=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        msgs=b["messages"]; last=msgs[-1]
        assert b["tools"] and b["think"] is False
        if last["role"]=="tool":
            return self.j({"message":{"role":"assistant","content":"Done: "+last["content"][:60]}})
        t=last["content"].lower()
        if "firefox" in t: call={"name":"open_app","arguments":{"name":"Firefox"}}
        elif "echo" in t: call={"name":"run_command","arguments":{"command":"echo hello-from-remy"}}
        elif "remind" in t: call={"name":"create_automation","arguments":{"name":"Stretch","schedule":{"type":"once","in_minutes":0},"steps":[{"tool":"notify","args":{"message":"Stretch!"}}]}}
        elif "battery" in t: call={"name":"system_info","arguments":{}}
        else: return self.j({"message":{"role":"assistant","content":"<think>x</think>Hi, I'm Remy."}})
        self.j({"message":{"role":"assistant","content":"","tool_calls":[{"function":call}]}})
http.server.ThreadingHTTPServer(("127.0.0.1",11434),H).serve_forever()
