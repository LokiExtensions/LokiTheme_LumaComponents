# Loki Checkout is a required companion

- Date: 2026-12-29
- Status: Accepted

## Context
Removing the legacy JavaScript runtime also removes the native Knockout checkout. A storefront without a replacement checkout cannot take orders.

## Decision
**BREAKING:** `loki-checkout/magento2-core` (^2.0) and `loki-checkout/magento2-luma` (^1.0) become Composer requirements, and both modules are declared in the module sequence. The previously suggested Alpine companion packages are no longer needed.

`LokiCheckout_Luma` only suggests this module, so there is no circular dependency. Some of these requirements and `Magento_Csp` are not visible to static dependency analysis and are listed in `.yireo-extension-checker.json`.

## Consequences
- Installations without access to Loki Checkout cannot install or update this module.
- Run `bin/magento module:enable` for the companion modules and `setup:upgrade` when upgrading; otherwise the native storefront stays active.
- `magento/module-swatches` is required and `Magento_Swatches` is part of the activation gate, because the product layout creates a swatch block. With the module disabled the native storefront stays active.
- `magento/module-msrp` is optional. Its replacement is only applied when the module renders its own price template.
- `yireo/magento2-csp-utilities`, already required by Loki Checkout, is declared and gated, because inline scripts are allowed through it under an enforced Content Security Policy.
- Catalog, Directory, Quote, Tax and Theme are declared because replacement templates and their view model use them.
- Checkout and Customer are declared for the account and cart replacements. `magento/module-re-captcha-ui` is optional and only used when reCAPTCHA renders.
