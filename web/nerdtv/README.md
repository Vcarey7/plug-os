# NerdTV (Plug OS app)

The NerdTV streaming app: React + Vite, the Bebas Neue / NerdTV red design.

- **Classics**: 14 public-domain films (1894–1930) from the NerdTV rights review
  (`Vcarey7/nerdtv-player` → `catalog/RIGHTS-PD-BATCH-2026-11.md`), streamed from the exact Internet
  Archive copies that were reviewed. Silent films play muted. Titles still marked "needs more research"
  are left out. Not legal advice: counsel signs off before paid marketing.
- **Originals**: NerdTV shows, shown as "Coming soon" until an episode file exists (set `videoUrl`).
- Continue watching and My List are saved on the device. The $PLUG wallet is a preview until wagmi +
  WalletConnect are wired in.

Build: `npm ci && npm run build`. The Plug Apps workflow builds it and publishes it to
https://vcarey7.github.io/plug-os/nerdtv/ ; the Plug OS app (apps/io.github.vcarey7.NerdTV) opens that page
in its own window. To swap the catalog for a live feed, build with `VITE_CONTENT_URL=<json url>`.
