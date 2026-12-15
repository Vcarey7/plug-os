#!/usr/bin/env bash
# Plug GPU server setup — run this once on a rented GPU server (RunPod, Vast.ai, Lambda, your own box…).
# Installs the AI engine, downloads a model that fits the GPU, puts it behind a secret token,
# and prints a connection code to paste into Plug OS. Safe to run again (e.g. after a restart).
#
#   curl -fsSL https://raw.githubusercontent.com/Vcarey7/plug-os/main/gpu-server/plug-gpu-server.sh | bash
#
# Options (environment variables):
#   PLUG_GPU_MODEL=qwen3:14b   pick the model yourself
#   PLUG_GPU_PORT=8000         port the gate listens on
#   PLUG_GPU_URL=https://…     the server's public address for that port, if you already have one
set -euo pipefail
PORT="${PLUG_GPU_PORT:-8000}"
DIR="$HOME/.plug-gpu"
REPO="https://raw.githubusercontent.com/Vcarey7/plug-os/main/gpu-server"
mkdir -p "$DIR"; chmod 700 "$DIR"
say() { printf '\033[1;35m▶\033[0m %s\n' "$*"; }
SUDO=""; [ "$(id -u)" -ne 0 ] && command -v sudo >/dev/null && SUDO="sudo"

# 1. GPU check
if command -v nvidia-smi >/dev/null; then
  VRAM=$(nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits | head -1 | tr -d ' ')
  say "GPU: $(nvidia-smi --query-gpu=name --format=csv,noheader | head -1) (${VRAM} MB)"
else
  VRAM=0; say "No NVIDIA GPU found — this will run, but slowly, on the CPU."
fi

# 2. AI engine (Ollama), listening only on this machine
command -v curl >/dev/null || { $SUDO apt-get update -qq && $SUDO apt-get install -y -qq curl; }
command -v zstd >/dev/null || { $SUDO apt-get install -y -qq zstd 2>/dev/null || true; }
if ! command -v ollama >/dev/null; then say "Installing the AI engine…"; curl -fsSL https://ollama.com/install.sh | $SUDO sh; fi
if ! curl -fsS http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
  say "Starting the AI engine…"
  OLLAMA_HOST=127.0.0.1:11434 OLLAMA_KEEP_ALIVE=30m nohup ollama serve >"$DIR/engine.log" 2>&1 &
  for _ in $(seq 1 30); do curl -fsS http://127.0.0.1:11434/api/tags >/dev/null 2>&1 && break; sleep 1; done
fi

# 3. A model that fits the GPU
if [ -z "${PLUG_GPU_MODEL:-}" ]; then
  if   [ "$VRAM" -ge 40000 ]; then PLUG_GPU_MODEL="qwen3:32b"
  elif [ "$VRAM" -ge 20000 ]; then PLUG_GPU_MODEL="qwen3:14b"
  elif [ "$VRAM" -ge 10000 ]; then PLUG_GPU_MODEL="qwen3:8b"
  else PLUG_GPU_MODEL="qwen3:4b"; fi
fi
say "Downloading $PLUG_GPU_MODEL (first time only)…"
ollama pull "$PLUG_GPU_MODEL"

# 4. Secret token + the gate (the only way in)
[ -s "$DIR/token" ] || { python3 -c 'import secrets;print(secrets.token_urlsafe(32))' >"$DIR/token"; chmod 600 "$DIR/token"; }
curl -fsSL "$REPO/gpu_gate.py" -o "$DIR/gpu_gate.py"
pkill -f "$DIR/gpu_gate.py" 2>/dev/null || true
PLUG_GPU_PORT="$PORT" nohup python3 "$DIR/gpu_gate.py" >"$DIR/gate.log" 2>&1 &
sleep 1

# 5. A public https address for the gate
URL="${PLUG_GPU_URL:-}"
if [ -z "$URL" ] && [ -n "${RUNPOD_POD_ID:-}" ]; then
  URL="https://${RUNPOD_POD_ID}-${PORT}.proxy.runpod.net"
  say "RunPod detected. Make sure port $PORT is listed under 'Expose HTTP Ports' in the pod settings."
fi
if [ -z "$URL" ]; then
  say "Opening a secure tunnel (no account needed)…"
  if ! command -v cloudflared >/dev/null; then
    curl -fsSL -o "$DIR/cloudflared" https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
    chmod +x "$DIR/cloudflared"; CF="$DIR/cloudflared"
  else CF=cloudflared; fi
  pkill -f "cloudflared tunnel --url http://127.0.0.1:$PORT" 2>/dev/null || true
  nohup "$CF" tunnel --url "http://127.0.0.1:$PORT" >"$DIR/tunnel.log" 2>&1 &
  for _ in $(seq 1 30); do URL=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$DIR/tunnel.log" | head -1 || true); [ -n "$URL" ] && break; sleep 1; done
  [ -n "$URL" ] || { echo "Couldn't open the tunnel. See $DIR/tunnel.log, or set PLUG_GPU_URL."; exit 1; }
  say "Note: this quick tunnel gets a new address each time it restarts — just paste the new code."
fi

# 6. The connection code
CODE=$(URL="$URL" TOKEN="$(cat "$DIR/token")" python3 -c 'import base64,json,os;print("plug-gpu:"+base64.urlsafe_b64encode(json.dumps({"url":os.environ["URL"],"token":os.environ["TOKEN"]}).encode()).decode().rstrip("="))')
echo
say "Your GPU is ready. Paste this code into Plug OS (Remy → settings → Your GPU, or 'plug-gpu connect <code>'):"
echo
echo "$CODE"
echo
echo "Keep it private — anyone with this code can use your GPU."
