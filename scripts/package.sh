#!/usr/bin/env bash
# Package the extension for release:
#   ./scripts/package.sh  writes dist/safi-<version>.zip (Chrome/Edge)
#                         and dist/safi-<version>-firefox.zip (Firefox)
#
# Run ./setup.sh first: the model and the runtime are built, not committed.
# Packages hold the files git tracks in extension/ plus the built files,
# so nothing else in the folder can slip in. In a source archive (git
# archive, as submitted to Mozilla) the files in extension/ are the tracked
# ones. Test diagnostics live under tests/. Sorted entries and fixed
# timestamps make the zips reproducible.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ "$#" -ne 0 ]; then
  echo "Usage: $0" >&2
  exit 1
fi

# Always rebuild: source changes cannot leave a stale content script.
npm run build

python3 - <<'PY'
import hashlib, json, os, re, shutil, subprocess, sys, zipfile

BUILT = ["content.bundle.js", "model/spleeter-2stems.onnx", "vendor/ort.wasm.min.mjs",
         "vendor/ort-wasm-simd-threaded.mjs", "vendor/ort-wasm-simd-threaded.wasm"]
for name in BUILT:
    if not os.path.isfile(os.path.join("extension", name)):
        sys.exit(f"Missing extension/{name}: run ./setup.sh first.")
# Walk extension/ itself rather than asking git: a release must contain exactly
# what the folder holds, whether or not a rename or deletion has been staged.
# model/ and vendor/ are build outputs, listed in BUILT instead.
tracked = set()
for folder, _, names in os.walk("extension"):
    for name in names:
        rel = os.path.relpath(os.path.join(folder, name), "extension")
        if rel.startswith(("model/", "vendor/")) or rel.startswith(".") or "/." in rel:
            continue
        tracked.add(rel)
files = sorted(tracked | set(BUILT))

# Only the tested build goes out: the model setup.sh builds, and no test key.
manifest = json.load(open("extension/manifest.json"))
if "safi_test" in manifest:
    sys.exit("extension/manifest.json has the test harness's safi_test key.")
expected = json.load(open("tools/dependencies.json"))["model_sha256"]
model = hashlib.sha256(open("extension/model/spleeter-2stems.onnx", "rb").read()).hexdigest()
if model != expected:
    sys.exit(f"extension/model/spleeter-2stems.onnx is not the model setup.sh builds (sha256 {model}).")

version = manifest["version"]
os.makedirs("dist", exist_ok=True)

# A hosted release carries update_url so the browser can find updates.xml.
update_base = (os.environ.get("SAFI_UPDATE_BASE") or "").rstrip("/")
chrome_manifest = dict(manifest)
if update_base:
    chrome_manifest["update_url"] = update_base + "/updates.xml"

zip_files = files

def package(out, manifest_json=None):
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for name in zip_files:
            info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.external_attr = 0o644 << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            if name == "manifest.json" and manifest_json:
                data = manifest_json
            else:
                with open(os.path.join("extension", name), "rb") as source:
                    data = source.read()
            archive.writestr(info, data, compresslevel=9)
    digest = hashlib.sha256(open(out, "rb").read()).hexdigest()
    size = os.path.getsize(out) / 2**20
    print(f"{out}: {len(zip_files)} files, {size:.1f} MiB\nsha256 {digest}")

unpacked = sum(os.path.getsize(os.path.join("extension", name)) for name in zip_files) / 2**20
print(f"{len(zip_files)} files, {unpacked:.1f} MiB unpacked")
package(f"dist/safi-{version}.zip", json.dumps(chrome_manifest, indent=2).encode())
# Firefox's manifest comes from tools/firefox-manifest.mjs, which the browser
# tests use too.
package(f"dist/safi-{version}-firefox.zip", subprocess.run(
    ["node", "tools/firefox-manifest.mjs", "extension/manifest.json"], check=True, capture_output=True).stdout)
PY
