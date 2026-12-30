#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $(uname -s) == Darwin && $(uname -m) == arm64 ]] || { echo 'This preview targets Apple Silicon Macs.' >&2; exit 1; }
python_version=3.14.9
uv python install "$python_version"
python=$(uv python find --managed-python "$python_version")
mkdir -p build
stage=$(mktemp -d "$PWD/build/gateway.XXXXXX")
trap 'rm -rf "$stage"' EXIT
source_root=$(cd "$(dirname "$python")/.." && pwd -P)
ditto "$source_root" "$stage/python"
site="$stage/python/lib/python3.14/site-packages"
uv pip install --python "$stage/python/bin/python3.14" --target "$site" --requirements gateway-lock.txt --only-binary :all: --link-mode copy
# uv's script wrappers in a target directory use absolute build paths. The app
# invokes the Python module instead; don't distribute the unused wrappers.
rm -rf "$site/bin"
"$stage/python/bin/python3.14" -I -m nanobot --version
rm -rf build/gateway
mv "$stage" build/gateway
