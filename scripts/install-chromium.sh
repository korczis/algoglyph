#!/usr/bin/env bash
# Playwright's Chromium with its system libraries, on a runner GitHub hosts. They come from Ubuntu's
# own archive: the image also lists repositories of other vendors, and a 403 from one of them failed
# the whole installation (Browser gate 8/8, run 49894779332). Those lists are put aside, and a failed
# attempt is repeated twice, since a mirror can be away for a moment.
set -euo pipefail
[ "${RUNNER_ENVIRONMENT:-}" = github-hosted ] || { echo 'install-chromium: only for a hosted runner' >&2; exit 2; }
for list in "${APT_LISTS:-/etc/apt/sources.list.d}"/*; do
  [ -f "$list" ] || continue
  case "$(basename "$list")" in ubuntu*) ;; *) sudo mv "$list" "$list.disabled" ;; esac
done
for attempt in 1 2 3; do
  npx playwright-core install --with-deps chromium && exit 0
  echo "install-chromium: attempt $attempt failed" >&2
  sleep $((attempt * 10))
done
exit 1
