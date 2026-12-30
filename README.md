# Nanobot Desktop

Run [Nanobot](https://github.com/HKUDS/nanobot) on your Mac, or connect to a gateway you already use. This is an unofficial preview for Apple Silicon Macs. It comes with Nanobot 0.5.1 and Python, so you don’t have to install either separately.

## Install

Download the ZIP from the [v0.1.0 preview](https://github.com/vivekmyers/nanobot-desktop/releases/tag/v0.1.0). Unzip it and move **Nanobot Desktop.app** to Applications.

The v0.1.0 download is ad-hoc signed, not signed with an Apple Developer ID or notarized. macOS may block it from opening.

## Choose a gateway

- **Launch bundled gateway** if you want to run Nanobot on this Mac. On your first run, choose a provider and model in **Settings → Models**. The gateway accepts only local connections and stops when you quit. Your settings, workspace, and logs live in `~/Library/Application Support/Nanobot Desktop/gateway`. Your existing `~/.nanobot` setup stays untouched.
- **Connect to a gateway** if you already have one running. Paste its full WebUI or sign-in URL, including anything after `#`. Use HTTPS for remote gateways; plain HTTP only works for loopback addresses such as `127.0.0.1`. Treat sign-in links like passwords. The launcher doesn’t save the pasted link, but the WebUI can keep you signed in. Quitting the app won’t stop that gateway.

Use **File → Gateway Chooser** (⌘⇧G) to switch gateways or **File → New Session** (⌘N) to start a new conversation. Some sign-in flows, browser permissions, and provider integrations haven’t been tested in the desktop app. If sign-in doesn’t work, open the gateway’s WebUI in your browser.

## Build from source

You’ll need an Apple Silicon Mac, Node.js 22.12 or newer, and [uv](https://docs.astral.sh/uv/).

```sh
npm ci
npm test
npm run package:mac
node scripts/smoke-mac.cjs dist/nanobot-desktop-0.1.0-macos-arm64.zip
```

The build ad-hoc signs the app and puts the ZIP and its SHA-256 checksum in `dist/`. The smoke test opens the packaged app and checks both gateway modes. To run the launcher from source instead, run `bash scripts/bundle-gateway.sh`, then `npm start`.

Electron and Chromium notices are in `Contents/Resources/notices` inside the app. Python and the bundled gateway dependencies include their upstream licenses in `Contents/Resources/gateway`.
