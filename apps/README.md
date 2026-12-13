# Plug Apps — the Digital Plug Co. catalog

Apps here are built into a signed Flatpak repository and published at
`https://vcarey7.github.io/plug-os/repo/` by `.github/workflows/plug-apps.yml`.
Plug OS adds this catalog automatically (`/etc/flatpak/remotes.d/plug-apps.flatpakrepo`), and the
Plug Store shows a "Plug Apps" row at the top.

## Add an app
1. Make a folder `apps/<app-id>/` (app id like `io.github.vcarey7.SovereignBrowser`).
2. Add a Flatpak manifest `<app-id>.yml`, a `.desktop` file, a `.metainfo.xml` (name, summary,
   description, screenshots) and a 256×256 PNG icon. `io.github.vcarey7.PlugVoice` is a working example.
3. Add the app id to the "Plug Apps" row in `system_files/usr/share/plug-os/store/plug-rows.yaml`.
4. Push. The catalog rebuilds; Plug OS machines see the app in the store.

Web apps (Plug Voice, Plug Wallet…) use the small launcher pattern in PlugVoice: the app opens in
an installed browser's app window. Desktop apps (Tauri/Electron, e.g. Sovereign Browser, Remy) ship
their built files inside the manifest.

## Paid apps
Keep downloads free and sell access with accounts or license keys on your own site (Stripe or
$PLUG); the app checks the license when it starts.

## Signing key (one-time)
The repository secret `PLUG_APPS_GPG_KEY` holds the private signing key (ASCII-armored, no
passphrase). Plug OS trusts the matching public key in `plug-apps.flatpakrepo`. Never commit the
private key.
