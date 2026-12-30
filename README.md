# Nanobot Desktop

An unofficial macOS wrapper for the [HKUDS/nanobot](https://github.com/HKUDS/nanobot) WebUI. The v0.1 preview targets Apple Silicon and bundles Nanobot v0.5.1 and Python; you do not need a separate Nanobot or Python installation to launch it.

- **Launch bundled gateway** starts Nanobot on loopback in an app-specific home, without touching `~/.nanobot`. On first launch, choose a provider and model in **Settings → Models**. The app keeps the local gateway available while it is open and releases it when it quits. Local config, workspace and logs are under `~/Library/Application Support/Nanobot Desktop/gateway`.
- **Connect to a gateway** opens the WebUI of an existing gateway, without launching or stopping it. Paste the full HTTPS WebUI or login URL, including any login fragment; HTTP is accepted only on loopback. Treat login URLs like passwords. The wrapper does not save the pasted URL in its own settings, but WebUI session state can persist in the browser profile.
- **File → Gateway Chooser** (⌘⇧G) switches modes; **File → New Session** (⌘N) invokes the WebUI’s new-topic shortcut.

This is not an upstream Nanobot release. Cross-origin sign-in redirects, browser permissions and provider integrations have not all been tested in this preview. If a gateway uses a sign-in flow that does not work here, use its WebUI in your browser instead.

## Build and test

On an Apple Silicon Mac with Node.js 22.12+ and [uv](https://docs.astral.sh/uv/):

```sh
npm ci
npm test
npm run package:mac
node scripts/smoke-mac.cjs dist/nanobot-desktop-0.1.0-macos-arm64.zip
```

The ZIP and its SHA-256 checksum go in `dist/`. The build is ad-hoc signed, **not** Developer ID signed or notarized, so macOS may block opening a downloaded copy. This is a developer preview, not a notarized installer. For development, `bash scripts/bundle-gateway.sh` followed by `npm start` runs the same launcher from source.

Electron/Chromium notices are in the app’s `Contents/Resources/notices`; Python and the gateway dependencies carry their upstream license files inside `Contents/Resources/gateway`.
