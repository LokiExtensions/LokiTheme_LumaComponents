# Strict Content Security Policy companions and body initializer

- Date: 2026-12-29
- Status: Accepted

## Context
Under an enforced Content Security Policy without `unsafe-eval` and `unsafe-inline`:

- The checkout loaded an Alpine.js build that needs `unsafe-eval`, so no order could be placed.
- On hits of the built-in page cache, Magento sends a CSP header without the nonce that the cached page still carries, which blocks core inline scripts. This also happens without this module.
- Magento's root template puts a RequireJS initializer on the `body` element, outside of any block.

## Decision
**BREAKING:** `loki-checkout/magento2-csp` and `yireo/magento2-page-cache-csp-nonce-regenerator` become requirements and are declared in the module sequence.

`LokiCheckout_Csp` is part of the activation gate, because the replaced storefront cannot complete an order without it. `Yireo_PageCacheCspNonceRegenerator` is not part of the gate: with it disabled the native storefront has the same defect.

A plugin on the page result removes `data-mage-init` from the `body` element before the page cache stores the response. The CSP is never relaxed.

## Consequences
- `LokiCheckout_Csp` enforces the restrictive policy on the checkout for every theme, not only for configured themes.
- Run `bin/magento module:enable` for both modules and `setup:upgrade`, then flush the full page cache.
- The nonce regenerator only covers the built-in page cache. With Varnish, cached pages keep a stale or shared nonce.
