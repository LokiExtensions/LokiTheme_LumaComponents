# LokiTheme_LumaComponents

<!-- badges.specs.start -->
<div class="github-specs-badges">

![Magento version](https://img.shields.io/badge/Magento-2.4.6%20%7C%202.4.9-orange)
![PHP version](https://img.shields.io/badge/PHP-8.2%E2%80%938.5-777BB4)
![License](https://img.shields.io/badge/License-OSL--3.0-blue)
![Latest Version](https://img.shields.io/packagist/v/loki-theme/magento2-luma-components)

</div>
<!-- badges.specs.end -->

> Replace Magento Luma's legacy JavaScript stack with lightweight, CSP-friendly JavaScript and Alpine.js components.

## Links
- [Loki Theme Kit](https://loki-extensions.com/theme-kit)
- [Documentation](https://docs.loki-extensions.com/checkout/dev/modules/LokiTheme_LumaComponents)
- [Issues](https://github.com/LokiExtensions/LokiTheme_LumaComponents/issues)

## Installation
```bash
composer require loki-theme/magento2-luma-components
bin/magento module:enable LokiTheme_LumaComponents
```

Enable the required companion modules too, then select your theme under *Applied Themes*. The replacement stays inactive, and Luma keeps working unchanged, until these modules are all enabled: `Loki_Base`, `LokiCheckout_Core`, `LokiCheckout_Csp`, `LokiCheckout_Luma`, `Magento_Swatches`, `Yireo_CspUtilities` and `Yireo_PageCacheCspNonceRegenerator`. See [compatibility and verification requirements](COMPATIBILITY.md).

Some features are not replaced and keep the legacy Luma JavaScript: the Payflow and Hosted Pro pages of PayPal, multishipping billing with a method that is not offline, Braintree, and themes not derived from `Magento/blank` or `Magento/luma`. See [where the legacy storefront is kept](COMPATIBILITY.md#where-the-legacy-luma-storefront-is-kept).

## What this is
This module removes legacy Luma JavaScript (RequireJS, Knockout.js, jQuery, jQuery UI) and replaces it with custom JavaScript where needed. The following variations for this rewrite exist - taking in mind that this module tries to make as little template override as possible:

- No JavaScript, just plain HTML and CSS;
- Simple JavaScript functions;
- Alpine.js components (with or without custom template);

## Replacement surface

The table below describes the replacement surface, not a verification result. A file, a passing isolated JavaScript test, or a successful native Luma page does not establish that the replacement works on an activated route. See [compatibility and verification requirements](COMPATIBILITY.md) and the [feature coverage matrix](stories/coverage-matrix.md).

| Component | Replacement |
|-----------|-------------|
| Messages | Loki Base fallback |
| Cookie Notice | Alpine.js |
| Desktop Navigation | Alpine.js |
| Mobile Navigation | Alpine.js |
| Customer Top Links | Alpine.js |
| Mini Cart | Private customer-section state |
| Newsletter Subscribe | Native form validation |
| Add to Cart (PDP) | Native form data and product configuration |
| Add to Cart (PLP) | Native cart endpoints |
| Wishlist / Compare | Native authenticated endpoints |
| Product Tabs | Alpine.js |
| Currency Switcher | Native store endpoint |

> The goal is to replace legacy JavaScript with the smallest possible number of template overrides.

## Current status

<!-- badges.test.start -->
<div class="github-pipeline-badges">

![Static Tests](https://img.shields.io/github/actions/workflow/status/LokiExtensions/LokiTheme_LumaComponents/static-tests.yml?label=static-tests)
![Unit Tests](https://img.shields.io/github/actions/workflow/status/LokiExtensions/LokiTheme_LumaComponents/unit-tests.yml?label=unit-tests)
![Integration Tests](https://img.shields.io/github/actions/workflow/status/LokiExtensions/LokiTheme_LumaComponents/integration-tests.yml?label=integration-tests)
![Playwright](https://img.shields.io/github/actions/workflow/status/LokiExtensions/LokiTheme_LumaComponents/playwright.yml?label=playwright)
![DI Compilation](https://img.shields.io/github/actions/workflow/status/LokiExtensions/LokiTheme_LumaComponents/compile.yml?label=compile)

</div>
<!-- badges.test.end -->
