#!/usr/bin/env bash
set -euo pipefail

if [[ -n ${PLAYWRIGHT_THEME:-} && -n ${COMPOSER_NAME:-} ]]; then
    export LUMA_E2E_FIXTURES=1
    MAGENTO_ROOT="${MAGENTO_ROOT:-$PWD}"
fi

if [[ ${LUMA_E2E_FIXTURES:-} != 1 ]]; then
    echo 'Set LUMA_E2E_FIXTURES=1 to prepare a disposable shop' >&2
    exit 1
fi

: "${MAGENTO_ROOT:?MAGENTO_ROOT must point to a Magento installation}"
export MAGENTO_ROOT
cd "$MAGENTO_ROOT"

composer show loki-checkout/magento2-sample-data >/dev/null 2>&1 \
    || composer require -n --prefer-dist loki-checkout/magento2-sample-data
composer show loki-checkout/magento2-functional-tests >/dev/null 2>&1 \
    || composer require -n --prefer-dist loki-checkout/magento2-functional-tests:dev-main
bin/magento module:enable LokiCheckout_SampleData LokiCheckout_FunctionalTests
bin/magento setup:upgrade
bin/magento loki-checkout:sample-data:install
php "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/fixtures/install.php"
