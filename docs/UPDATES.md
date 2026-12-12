# Hosting, downloads and updates

## Where the files are

Everything is built locally into `dist/` and mirrored into `site/downloads/`:

| File | For |
| --- | --- |
| `safi-0.1.0.zip` | Chrome / Edge / Brave (load unpacked, or a signed `.crx`) |
| `safi-0.1.0-firefox.zip` | Firefox (desktop and Android) |
| `safi-android-0.1.0.apk` | Android (signed) |
| `safi-everything-0.1.0.zip` | One bundle with all of the above + source + docs + videos |
| `SHA256SUMS` | Checksums for all six files |

The public site serves them under `/downloads/`. The link changes when the host
changes: a Vercel **preview** URL (like the sandbox one) is temporary. A
**production** deployment on your own Vercel project, or GitHub Pages, gives a
stable link.

## Does it update itself?

Only if it is installed in a way that allows it:

- **Load unpacked (developer mode): no.** You replace the folder and press
  Reload. This is how a `.zip` is used today.
- **Chrome Web Store / Firefox AMO: yes**, automatically.
- **Self-hosted (your own Vercel): yes, for Chrome-family browsers**, once two
  things are true: the packaged manifest carries `update_url`, and a file at that
  URL lists the new version. Firefox self-hosting additionally needs a signed
  `.xpi` from AMO.

### Self-hosted updates on Vercel — the exact steps

1. Deploy the `site/` folder to your Vercel project. Its public root is, say,
   `https://safi.example`.
2. Build a release that points at that root and generates the manifests:

   ```bash
   SAFI_UPDATE_BASE=https://safi.example \
   SAFI_CHROME_EXTENSION_ID=<your-extension-id> \
     bash scripts/package.sh
   SAFI_UPDATE_BASE=https://safi.example \
   SAFI_CHROME_EXTENSION_ID=<your-extension-id> \
     node scripts/updates.mjs
   bash scripts/bundle.sh
   cp dist/* site/downloads/ && (cd site/downloads && sha256sum *.zip *.apk > SHA256SUMS)
   ```

   `scripts/package.sh` now adds `update_url` to the Chrome manifest and to the
   Firefox `browser_specific_settings.gecko` block, but only when
   `SAFI_UPDATE_BASE` is set — a plain dev build never phones home.
   `scripts/updates.mjs` writes `site/updates.xml` (Chrome) and
   `site/updates.json` (Firefox).
3. Deploy again. To ship a new version: bump `version` in
   `extension/manifest.json`, repeat step 2. Browsers on the self-hosted channel
   poll `updates.xml` (about every few hours) and pick it up.

`site/vercel.json` sets the right content types for `.zip`, `.xpi`, `.crx`,
`updates.xml` and `updates.json`, and a short cache so a fresh release is served
soon after deploy.

### The Chrome extension id

`updates.xml` must name the id the browser actually has. You get a fixed id once
the extension has a `key` in its manifest (a store publish, or a self-generated
packing key). An unpacked copy without a `key` gets a per-machine id, and
self-hosted updates do not apply to it — that is a Chrome rule, not ours. The
simplest reliable route stays the Chrome Web Store.

## Source on GitHub

Recommended, and easy: the whole project is one folder. Publishing it gives you
versioned releases, the Actions-free build you already have, and a stable place
to attach `safi-everything-0.1.0.zip` to each release. Nothing in the build
needs CI — `setup.sh` fetches the pinned model, then `scripts/package.sh` and
`scripts/bundle.sh` produce the artifacts, and you upload them to a GitHub
Release.

## Honest summary

- The **current** link is the sandbox preview and is temporary.
- **Unpacked installs do not auto-update**; a store or a signed self-host does.
- Vercel **can** act as the update server; the plumbing (`update_url`,
  `updates.xml`, `updates.json`, `vercel.json`) is in place and only needs your
  production domain and extension id.
