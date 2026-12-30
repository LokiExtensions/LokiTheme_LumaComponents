#!/bin/bash
# Apply the Playwright fixtures to the disposable Hersir shop (never in production).
# Hersir runs this as www-data from the Magento root, right after `composer require` of the module.
set -euo pipefail

cd "${MAGENTO_ROOT:-$PWD}"

if [[ ! -f app/etc/env.php ]]; then
  echo 'Skipping the Luma E2E fixtures: Magento is not installed' >&2
  exit 0
fi

if bin/magento deploy:mode:show | grep -qi 'production'; then
  echo 'Skipping the Luma E2E fixtures: the shop runs in production mode' >&2
  exit 0
fi

applied=$(magerun2 db:query "SELECT COUNT(*) FROM sales_shipment_track WHERE track_number = 'LUMA-E2E-TRACK'" 2>/dev/null | tail -n 1 || true)
if [[ "${applied}" =~ ^[1-9][0-9]*$ ]]; then
  echo 'The Luma E2E fixtures are already applied'
  exit 0
fi

export LUMA_E2E_FIXTURES=1
export MAGENTO_ROOT="$PWD"
exec bash "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/Test/Playwright/prepare-ci.sh"
