# Plug GPU — connect Plug OS to a GPU server

Rent any GPU server (RunPod, Vast.ai, Lambda, your own machine). Open its terminal and run:

```
curl -fsSL https://raw.githubusercontent.com/Vcarey7/plug-os/main/gpu-server/plug-gpu-server.sh | bash
```

It installs the AI engine, downloads a model sized for the GPU (4B–32B), locks it behind a secret
token, opens a secure https address, and prints a code like `plug-gpu:eyJ1cmwiOi…`.

On Plug OS, paste the code in **Remy → settings → Your GPU → Connect** (or run `plug-gpu connect <code>`).
Remy then thinks on the GPU first. Any other AI app on Plug OS can use it too: point it at the
address `plug-gpu address` prints — it works like a local Ollama, no key needed.

- Run the same command again after the server restarts (it reuses the model and token).
- The quick tunnel's address changes on restart; paste the new code. On RunPod, expose port 8000 as
  an HTTP port instead and the address stays the same.
- Anyone with the code can use the GPU. Treat it like a password.
