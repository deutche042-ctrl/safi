#!/usr/bin/env bash
# Build the everything bundle: dist/safi-everything-<version>.zip
#
# Assumes ./scripts/package.sh has already produced the extension zips and
# dist/ holds the android apk. Excludes build outputs and caches so the source
# archive reproduces what a contributor needs to build.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION="$(node -p "require('./extension/manifest.json').version")"
BUNDLE="release-bundle"
ZIP="dist/safi-everything-${VERSION}.zip"

python3 - "$VERSION" <<'PY'
import hashlib, os, shutil, sys, zipfile

version = sys.argv[1]
root = os.getcwd()
dist = os.path.join(root, "dist")
bundle = os.path.join(root, "release-bundle")

def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()

# 1. Regenerate the source zip: everything needed to build, no outputs/caches.
SOURCE_EXCLUDE_DIRS = {".git", "node_modules", ".tools", ".shots", ".mockups",
                       "dist", "videos", "release-bundle", ".work",
                       "build", ".gradle", "model_out"}
# Build outputs reproduced by ./setup.sh or gradle, plus bulky test media.
SOURCE_EXCLUDE_REL = {"site/downloads", "android/app/build", "android/.gradle",
                      "android/app/src/main/assets",
                      "extension/model", "extension/vendor",
                      "marketing/demo", "video/node_modules",
                      "tests/.work", "video/public"}
def source_files():
    out = []
    for base, dirs, names in os.walk(root):
        rel_base = os.path.relpath(base, root)
        dirs[:] = [d for d in dirs if d not in SOURCE_EXCLUDE_DIRS
                   and os.path.normpath(os.path.join(rel_base, d)) not in SOURCE_EXCLUDE_REL]
        for n in names:
            rel = os.path.normpath(os.path.join(rel_base, n))
            if rel.startswith(("dist/", "videos/", "release-bundle/")):
                continue
            out.append(rel)
    return sorted(out)

src_out = os.path.join(dist, f"safi-{version}-source.zip")
with zipfile.ZipFile(src_out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for rel in source_files():
        info = zipfile.ZipInfo(rel, date_time=(1980, 1, 1, 0, 0, 0))
        info.external_attr = 0o644 << 16
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, open(os.path.join(root, rel), "rb").read(), compresslevel=9)
print(f"source: {src_out} ({len(source_files())} files, {os.path.getsize(src_out)/2**20:.2f} MiB)")

# 2. Refresh the bundle folders from dist + site + marketing + videos + android docs.
shutil.rmtree(bundle, ignore_errors=True)
os.makedirs(os.path.join(bundle, "1-extension-chrome"))
os.makedirs(os.path.join(bundle, "2-extension-firefox"))
os.makedirs(os.path.join(bundle, "3-android"))
os.makedirs(os.path.join(bundle, "4-website"))
os.makedirs(os.path.join(bundle, "5-videos"))
os.makedirs(os.path.join(bundle, "6-marketing"))
os.makedirs(os.path.join(bundle, "7-source"))

shutil.copy(os.path.join(dist, f"safi-{version}.zip"),
            os.path.join(bundle, "1-extension-chrome", f"safi-{version}.zip"))
shutil.copy(os.path.join(dist, f"safi-{version}-firefox.zip"),
            os.path.join(bundle, "2-extension-firefox", f"safi-{version}-firefox.zip"))

shutil.copy(os.path.join(dist, f"safi-android-{version}.apk"),
            os.path.join(bundle, "3-android", f"safi-android-{version}.apk"))
shutil.copy(os.path.join(dist, f"safi-android-{version}-source.zip"),
            os.path.join(bundle, "3-android", f"safi-android-{version}-source.zip"))
for doc in ("README.md", "TRUST.md"):
    p = os.path.join(root, "android", doc)
    if os.path.exists(p):
        shutil.copy(p, os.path.join(bundle, "3-android", doc))

def copy_tree(src, dst, skip_dirs=()):
    skip_dirs = set(skip_dirs)
    for base, dirs, names in os.walk(src):
        dirs[:] = [d for d in dirs if d not in skip_dirs]
        rel = os.path.relpath(base, src)
        target = os.path.join(dst, rel) if rel != "." else dst
        os.makedirs(target, exist_ok=True)
        for n in names:
            shutil.copy(os.path.join(base, n), os.path.join(target, n))

copy_tree(os.path.join(root, "site"), os.path.join(bundle, "4-website"), skip_dirs=("downloads",))
os.makedirs(os.path.join(bundle, "4-website", "downloads"))
for f in (f"safi-{version}.zip", f"safi-{version}-firefox.zip",
          f"safi-android-{version}.apk", f"safi-{version}-source.zip"):
    shutil.copy(os.path.join(dist, f), os.path.join(bundle, "4-website", "downloads", f))
# Generate the website's own checksum file from the files we just placed.
dl = os.path.join(bundle, "4-website", "downloads")
dl_files = sorted(f for f in os.listdir(dl) if f != "SHA256SUMS")
with open(os.path.join(dl, "SHA256SUMS"), "w") as f:
    for name in dl_files:
        f.write(f"{sha(os.path.join(dl, name))}  {name}\n")

copy_tree(os.path.join(root, "videos"), os.path.join(bundle, "5-videos"))

# Marketing: just the publishable copy and final images (no build tooling/fonts).
mk_out = os.path.join(bundle, "6-marketing")
os.makedirs(mk_out, exist_ok=True)
for f in ("copy-ar.md", "copy-en.md"):
    src = os.path.join(root, "marketing", f)
    if os.path.exists(src):
        shutil.copy(src, os.path.join(mk_out, f))
mk_imgs = os.path.join(root, "marketing", "out")
if os.path.isdir(mk_imgs):
    for f in sorted(os.listdir(mk_imgs)):
        if f.endswith(".png"):
            shutil.copy(os.path.join(mk_imgs, f), os.path.join(mk_out, f))

# Bundle index (bilingual).
readme = os.path.join(root, "release-bundle-README.md")
if os.path.exists(readme):
    shutil.copy(readme, os.path.join(bundle, "README.md"))

shutil.copy(os.path.join(root, "ENGINE.md"), os.path.join(bundle, "7-source", "ENGINE.md"))
shutil.copy(os.path.join(root, "LICENSE"), os.path.join(bundle, "7-source", "LICENSE"))
shutil.copy(src_out, os.path.join(bundle, "7-source", f"safi-{version}-source.zip"))

# 3. SHA256SUMS covering the whole bundle.
entries = []
for base, _, names in os.walk(bundle):
    for n in names:
        if n == "SHA256SUMS":
            continue
        p = os.path.join(base, n)
        rel = os.path.relpath(p, bundle)
        entries.append((rel, sha(p)))
entries.sort()
with open(os.path.join(bundle, "SHA256SUMS"), "w") as f:
    for rel, h in entries:
        f.write(f"{h}  {rel}\n")
print(f"SHA256SUMS: {len(entries)} entries")

# 4. Zip the bundle, excluding itself.
out = os.path.join(root, "dist", f"safi-everything-{version}.zip")
if os.path.exists(out):
    os.remove(out)
count = 0
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for base, dirs, names in os.walk(bundle):
        dirs.sort()
        for n in sorted(names):
            p = os.path.join(base, n)
            rel = os.path.join("release-bundle", os.path.relpath(p, bundle))
            info = zipfile.ZipInfo(rel, date_time=(1980, 1, 1, 0, 0, 0))
            info.external_attr = 0o644 << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, open(p, "rb").read(), compresslevel=6)
            count += 1
print(f"{out}: {count} files, {os.path.getsize(out)/2**20:.1f} MiB")
print(f"sha256 {sha(out)}")
PY
