#!/usr/bin/env bash
# System packages for Linux WebKit, as one archive that CI caches.
# `playwright install-deps` takes 40-57 s on each run. The archive takes a few.
#   webkit-libs.sh seed   install the packages, then archive every file they changed
#   webkit-libs.sh use    unpack the archive, then prove that WebKit starts
# Run from app/ on a throwaway Linux machine.
set -euo pipefail
dir="${WEBKIT_LIBS:-$HOME/.cache/webkit-libs}"
# The Ubuntu mirror can stop in the middle of a download. Without a limit, one seed
# hung for 6 min. This retries the download, not a check.
apt() {
  sudo DEBIAN_FRONTEND=noninteractive apt-get -qq -o Acquire::http::Timeout=10 \
    -o Acquire::https::Timeout=10 -o Acquire::Retries=3 "$@" >/dev/null
}
install() {
  # The dry run exits 1 when packages are missing, and prints one per line.
  local packages
  packages=$({ bunx playwright install-deps --dry-run webkit || true; } | sed -n 's/^  \([a-z0-9][a-z0-9.+-]*\)$/\1/p')
  [ -n "$packages" ] || { echo "Playwright listed no packages" >&2; exit 1; }
  # The manual page index takes longer than the packages. CI does not read it.
  sudo rm -f /var/lib/man-db/auto-update
  apt update
  # shellcheck disable=SC2086
  apt install -y --no-install-recommends $packages
}
starts() {
  bun -e 'import { webkit } from "@playwright/test"; await (await webkit.launch()).close(); console.log("WebKit starts")'
}
case "${1:-}" in
  seed)
    mkdir -p "$dir"
    touch "$dir/before"
    sleep 1
    install
    # Files, plus what the install scripts made: font, schema, and module caches.
    # Compilers and headers are not needed to run a browser.
    sudo find /etc /usr /var/cache/fontconfig /var/lib -xdev \( -type f -o -type l \) -cnewer "$dir/before" \
      -not -path '/var/lib/dpkg/*' -not -path '/var/lib/apt/*' -not -path '/var/lib/systemd/*' \
      -not -path '/usr/share/doc/*' -not -path '/usr/share/man/*' -not -path '/usr/share/locale/*' \
      -not -path '/usr/include/*' -not -path '/usr/libexec/gcc/*' -not -path '/usr/lib/gcc/*' \
      -not -name '*.a' -print0 >"$dir/files"
    sudo tar --create --null --files-from "$dir/files" --absolute-names | zstd -q -T0 -3 -f -o "$dir/files.tar.zst"
    rm "$dir/before" "$dir/files"
    du -h "$dir/files.tar.zst"
    ;;
  use)
    if zstd -dc "$dir/files.tar.zst" | sudo tar --extract --absolute-names --unlink-first &&
      sudo ldconfig && starts; then
      exit 0
    fi
    echo "::warning::The cached WebKit packages do not fit this image. Installing them with apt."
    install
    starts
    ;;
  *)
    echo "Use: webkit-libs.sh seed | use" >&2
    exit 2
    ;;
esac
