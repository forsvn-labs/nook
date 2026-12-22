#!/usr/bin/env bash
# System packages for Linux WebKit, from a folder that CI caches.
# `playwright install-deps` downloads and installs them in 40-57 s on each run.
#   webkit-libs.sh seed   download the packages that the runner image lacks
#   webkit-libs.sh use    install them, then prove that WebKit starts
# Run from app/ on a throwaway Linux machine.
set -euo pipefail
debs="${WEBKIT_LIBS:-$HOME/.cache/webkit-libs}"
starts() {
  bun -e 'import { webkit } from "@playwright/test"; await (await webkit.launch()).close(); console.log("WebKit starts")'
}
case "${1:-}" in
  seed)
    # The Ubuntu mirror can stop in the middle of a download. Without a limit, one
    # seed hung for 6 min. This retries the download, not a check.
    network=(-o Acquire::http::Timeout=10 -o Acquire::https::Timeout=10 -o Acquire::Retries=3)
    sudo apt-get update -qq "${network[@]}"
    # The dry run exits 1 when packages are missing, and prints one per line.
    packages=$({ bunx playwright install-deps --dry-run webkit || true; } | sed -n 's/^  \([a-z0-9][a-z0-9.+-]*\)$/\1/p')
    [ -n "$packages" ] || { echo "Playwright listed no packages" >&2; exit 1; }
    mkdir -p "$debs/partial"
    # shellcheck disable=SC2086
    sudo apt-get install -yqq --no-install-recommends --download-only "${network[@]}" \
      -o Dir::Cache::archives="$debs" $packages >/dev/null
    sudo rm -rf "$debs/partial" "$debs/lock"
    sudo chown -R "$(id -u)" "$debs"
    # Drop upgrades of packages that the image has: compilers are half of the size.
    for deb in "$debs"/*.deb; do
      name=$(dpkg-deb --field "$deb" Package)
      if dpkg-query --show --showformat='${db:Status-Status}' "$name" 2>/dev/null | grep -q '^installed'; then
        rm "$deb"
      fi
    done
    du -sh "$debs"
    ;;
  use)
    # The manual page index takes longer than the packages. CI does not read it.
    sudo rm -f /var/lib/man-db/auto-update
    # Dependency versions can be older than the package asks for, because the
    # upgrades are not in the folder. The start check below is the real proof.
    if sudo DEBIAN_FRONTEND=noninteractive dpkg --force-unsafe-io --force-depends \
      --path-exclude='/usr/share/doc/*' --path-exclude='/usr/share/man/*' --path-exclude='/usr/share/locale/*' \
      --install "$debs"/*.deb >"$debs.log" 2>&1 && starts; then
      exit 0
    fi
    tail -20 "$debs.log"
    echo "::warning::The cached WebKit packages do not fit this image. Installing them with apt."
    sudo apt-get install -yqq --fix-broken >/dev/null
    bunx playwright install-deps webkit
    starts
    ;;
  *)
    echo "Use: webkit-libs.sh seed | use" >&2
    exit 2
    ;;
esac
