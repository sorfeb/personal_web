#!/bin/sh
# Rebuilds src/lib/emulators/tetanes. Its output is committed, because Vercel has no Rust.
#
# Needs Rust with the wasm32-unknown-unknown target, and the wasm-bindgen that Cargo.toml pins:
#   cargo install wasm-bindgen-cli --version 0.2.131
set -e
cd "$(dirname "$0")"
out=../../src/lib/emulators/tetanes

# The binary is public: without this it names the folders of whoever built it.
native() { if command -v cygpath >/dev/null; then cygpath -w "$1"; else echo "$1"; fi; }
cargo=$(native "${CARGO_HOME:-$HOME/.cargo}")
rust=$(native "$(rustc --print sysroot)")
export RUSTFLAGS="--remap-path-prefix=$cargo=cargo --remap-path-prefix=$rust=rust"

cargo build --release --locked --target wasm32-unknown-unknown
wasm-bindgen --target web --remove-producers-section --out-dir "$out" \
  target/wasm32-unknown-unknown/release/nes.wasm
npx -y -p binaryen@134.0.0 wasm-opt -O3 \
  --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext \
  --enable-mutable-globals --enable-reference-types --enable-multivalue \
  -o "$out/nes_bg.wasm" "$out/nes_bg.wasm"
rm "$out/nes_bg.wasm.d.ts"
