# Storefront compatibility

## Intended scope

The replacement targets Magento Open Source storefronts using a configured Luma-derived theme and Loki Checkout. Native Knockout checkout, Adobe Commerce-only features, and arbitrary third-party JavaScript integrations are outside this contract.

The required storefront surface includes:

- Category browsing, search, layered navigation, sorting and pagination.
- Desktop/mobile navigation and keyboard operation.
- Product galleries, simple, virtual, configurable, grouped, bundle and downloadable products, and required/custom options.
- Cart editing, removal, coupons, totals and minicart state.
- Registration, login, logout, account details, addresses and order history.
- Wishlist, compare, reviews, newsletter and store/currency switching.
- Full-page caching, customer-section invalidation, multiple stores and strict CSP.

This list defines the acceptance scope, not a claim that every feature has passed verification. See [the feature coverage matrix](stories/coverage-matrix.md) for executable scenarios and outstanding gaps.

## Dependency contract

Installing a package and enabling a Magento module are separate operations. A `<sequence>` entry controls load order; it does not ensure the dependency is enabled. Replacement behavior must not remove a working legacy component when its required replacement is unavailable.

`Loki_Base` supplies the base Alpine, local-storage and messages fallback. Suggested packages are not installed automatically by Composer and must not be presented as guaranteed functionality.

Theme-specific third-party extensions that depend on RequireJS, jQuery widgets, Knockout, `data-mage-init` or `text/x-magento-init` require a separate compatibility implementation and tests. Do not weaken CSP to make these integrations execute.

## Version evidence

The repository's compile workflow currently lists Magento `2.4.7-p10`, `2.4.8-p5` and `2.4.9`. Unit-test CI defaults to `2.4.8-p5`; integration-test CI defaults to `2.4.9`. Repository variables may override those defaults. `MODULE.json` lists PHP `8.2`, `8.3`, `8.4` and `8.5`.

A configured CI matrix is not execution evidence. Test results must identify the Magento, PHP and PHPUnit versions actually run; other combinations remain unverified until their jobs succeed. The historical README badge also includes Magento `2.4.6`, which is not part of the current compile matrix.

## Acceptance checks

Use fresh guest contexts and distinct customer sessions to detect full-page-cache or browser-storage leakage. Exercise login and logout without relying on a manually refreshed page to correct private state. Repeat store/currency changes with store codes in URLs and check request targets and displayed state.

Test keyboard-only use and a narrow mobile viewport, including focus restoration when navigation or cart panels close. Test strict CSP with the CSP-compatible Alpine build; a report-only policy or an unrestricted Alpine build does not prove compatibility.

Product tests must verify the selected configuration and quantity in the cart, not just an HTTP success code. Form tests must include invalid input, server rejection, redirect responses and disabled/unchecked controls. File options must submit actual files rather than browser fake paths.
