#!/usr/bin/env bash
set -euo pipefail

cd "${MAGENTO_ROOT:-/tmp/magento}"

composer show loki-checkout/magento2-sample-data >/dev/null 2>&1 \
    || composer require -n --prefer-dist loki-checkout/magento2-sample-data
bin/magento module:enable LokiCheckout_SampleData
bin/magento setup:upgrade
bin/magento loki-checkout:sample-data:install
php "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/fixtures/install.php" "$PWD"
