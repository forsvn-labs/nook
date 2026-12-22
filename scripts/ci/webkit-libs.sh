#!/usr/bin/env bash
# System packages for Linux WebKit, as one archive that CI caches.
# `playwright install-deps` takes 40-57 s on each run. The archive takes a few.
#   webkit-libs.sh seed   install the packages, then archive every file they changed
#   webkit-libs.sh use    unpack the archive, then prove that WebKit starts
# Run from app/ on a throwaway Linux machine.
set -euo pipefail
dir="${WEBKIT_LIBS:-$HOME/.cache/webkit-libs}"
# The Ubuntu mirror stops answering in about 1 of 8 downloads, and apt then waits
# without end. Stop it and connect again. This retries a download, not a check.
fetch() {
  for try in 1 2 3; do
    sudo timeout --kill-after=5 60 apt-get -qq "$@" >/dev/null && return
    echo "Download $try of 3 failed or took more than 60 s" >&2
  done
  return 1
}
install() {
  # The dry run exits 1 when packages are missing, and prints one per line.
  local packages
  packages=$({ bunx playwright install-deps --dry-run webkit || true; } | sed -n 's/^  \([a-z0-9][a-z0-9.+-]*\)$/\1/p')
  [ -n "$packages" ] || { echo "Playwright listed no packages" >&2; exit 1; }
  # The manual page index takes longer than the packages. CI does not read it.
  sudo rm -f /var/lib/man-db/auto-update
  fetch update
  # shellcheck disable=SC2086
  fetch install -y --no-install-recommends --download-only $packages
  # shellcheck disable=SC2086
  sudo DEBIAN_FRONTEND=noninteractive apt-get -qq install -y --no-install-recommends --no-download $packages >/dev/null
}
starts() {
  bun -e 'import { webkit } from "@playwright/test"; await (await webkit.launch()).close(); console.log("WebKit starts")'
}
case "${1:-}" in
  seed)
    mkdir -p "$dir"
    touch "$dir/before"
    dpkg-query --show --showformat='${Package}\n' | sort -u >"$dir/had"
    sleep 1
    install
    # Skip upgrades of packages that the image has: compilers are half of the size.
    added=$(dpkg-query --show --showformat='${Package}\n' | sort -u | comm -13 "$dir/had" -)
    [ -n "$added" ] || { echo "apt installed no packages" >&2; exit 1; }
    # The packages' files, plus the links and the font, schema, and module caches that
    # their install scripts made. A search of all of /usr takes minutes on this image.
    # shellcheck disable=SC2086
    {
      dpkg --listfiles $added
      sudo find /etc /usr/share/fonts /usr/share/glib-2.0 /usr/share/icons /usr/share/mime \
        /var/cache/fontconfig -xdev -cnewer "$dir/before"
      sudo find /usr/bin /usr/lib/x86_64-linux-gnu -xdev -cnewer "$dir/before" \
        \( -lname '/etc/alternatives/*' -o -name '*.cache' \)
    } | sort -u |
      grep -Ev '^/usr/(share/(doc|man|locale)|include|libexec/gcc|lib/gcc)/|\.a$' |
      while IFS= read -r file; do
        # Files and links only. A folder would bring its other content.
        if [ -L "$file" ] || [ -f "$file" ]; then printf '%s\0' "$file"; fi
      done >"$dir/files"
    sudo tar --create --null --files-from "$dir/files" --absolute-names | zstd -q -T0 -3 -f -o "$dir/files.tar.zst"
    rm "$dir/before" "$dir/had" "$dir/files"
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
