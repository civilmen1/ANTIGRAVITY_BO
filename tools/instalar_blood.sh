#!/usr/bin/env bash
# Instala Blood en ~/.blood con versión y suma fijas. El lenguaje no mantiene compatibilidad antes de la 1.0:
# subir de versión es una decisión, no algo automático. Necesita clang 18 y wasm-ld (paquete lld).
set -euo pipefail
V=0.0.30
SUMA=634709a5df3dcea0b6922ad6d48c426cfe92987f1457c4a13e678ab4915cf1ab
DIR="$HOME/.blood"; T="$DIR/toolchains/v$V"
if [ "$(uname -sm)" != "Linux x86_64" ]; then echo "Este guion es para Linux x86-64"; exit 1; fi
if [ ! -x "$T/blood" ]; then
  tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
  curl -fsSL --proto '=https' -o "$tmp/b.tgz" "https://github.com/anomalyco/blood/releases/download/v$V/blood-$V-linux-x86_64.tar.gz"
  echo "$SUMA  $tmp/b.tgz" | sha256sum -c --quiet -
  mkdir -p "$tmp/x" "$DIR/toolchains" "$DIR/bin"; tar -xzpf "$tmp/b.tgz" -C "$tmp/x" --no-same-owner
  b="$(find "$tmp/x" -maxdepth 2 -name blood -type f | head -1)"; [ -n "$b" ] || { echo "El paquete no trae blood"; exit 1; }
  rm -rf "$T"; mv "$(dirname "$b")" "$T"
fi
mkdir -p "$DIR/bin"; ln -sfn "$T/blood" "$DIR/bin/blood"
"$DIR/bin/blood" --version
command -v wasm-ld > /dev/null || echo "Falta wasm-ld: sudo apt-get install -y lld"
