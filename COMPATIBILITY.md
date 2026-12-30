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

The replacement activates only for a configured theme that is, or inherits from, `Magento/blank` or `Magento/luma`, and only when all of these modules are enabled:

| Module | Purpose |
|--------|---------|
| `Loki_Base` | Alpine, local storage and messages |
| `LokiCheckout_Core`, `LokiCheckout_Luma` | Checkout replacing the Knockout checkout |
| `LokiCheckout_Csp` | CSP-compatible Alpine build on checkout. It enforces the strict checkout policy for every theme |
| `Magento_Swatches` | Swatch rendering |
| `Yireo_CspUtilities` | Script authorization |
| `Yireo_PageCacheCspNonceRegenerator` | Valid script nonces on built-in full-page cache hits. Varnish is not covered |

Gift messages, minimum advertised price, reCAPTCHA and PayPal Express buttons are optional and handled when their modules are enabled.

PayPal Express buttons redirect to PayPal. There is no in-context popup, PayPal JavaScript SDK or Smart Button funding choice; button styling and Pay Later messages configured for Smart Buttons do not apply. On the product page the button adds the product to the cart first. With `allow_ba_signup` set to *Ask Customer*, a signed-in customer without a billing agreement is asked in a browser dialog before continuing; declining or closing it continues without an agreement.

Link prefetching by `MageOS_ThemeOptimization` is disabled for links that change state: multishipping, PayPal, persistent "Not you?", currency switch and `___store` URLs.

## Where the legacy Luma storefront is kept

These cases are de-scoped: they are not replaced and keep the unmodified Luma JavaScript.

| Case | What keeps legacy JavaScript |
|------|------------------------------|
| Payflow Express review page | `paypal_payflowexpress_*` routes. The Payflow Express buttons elsewhere are still replaced |
| Payflow Link, Payflow Advanced, Payflow Pro and Hosted Pro form, return and iframe pages | `paypal_payflow_*`, `paypal_payflowadvanced_*`, `paypal_transparent_*` and `paypal_hostedpro_*` routes |
| Multishipping billing with a payment method other than bank transfer, cash on delivery, check / money order, purchase order or zero total | That billing page only |
| Braintree PayPal, Apple Pay or Google Pay is active | The whole store, because their buttons and messages appear on every page |
| Braintree without those methods | `braintree_*` routes and the stored payment methods page |
| A configured theme that does not inherit from `Magento/blank` or `Magento/luma` | The whole theme |

Replaced pages mark the customer sections they change as stale, so that a following legacy page reloads them.

## Known limits

- On the PayPal Express review page a changed shipping method is saved with the Update Shipping Method button; the page does not update totals without a reload. The review page shows no billing address, matching core.
- Billing agreements: signing one during PayPal Express Checkout, and listing, viewing and canceling it in the account are verified in the PayPal sandbox. Creating one from the account page is de-scoped: the form reaches PayPal, but on return the sandbox answers `GetBillingAgreementCustomerDetails` with error 10001, and Magento 2.4.9 reuses a closed cURL handle for the following NVP call. Both happen on the server, so keeping the legacy page would not help.
- Paying with a billing agreement in the checkout belongs to the checkout module (`LokiCheckout_Paypal`) and is not covered here; the same Magento 2.4.9 cURL bug makes these orders fail.
- Gift wrapping options added by other modules to the multishipping gift message form are not shown.
- The gallery has no hover magnifier, and upsell products are not shuffled.
- Recently viewed and recently compared widgets have no Add to Cart button.
- Breadcrumbs show a category trail only when arriving from a category listed in the menu.
- Accessibility has been reviewed statically and tested in part; full WCAG 2.1 AA conformance is not claimed.

Theme-specific third-party extensions that depend on RequireJS, jQuery widgets, Knockout, `data-mage-init` or `text/x-magento-init` require a separate compatibility implementation and tests. Do not weaken CSP to make these integrations execute.

## Version evidence

The repository's compile workflow currently lists Magento `2.4.7-p10`, `2.4.8-p5` and `2.4.9`. Unit-test CI defaults to `2.4.8-p5`; integration-test CI defaults to `2.4.9`. Repository variables may override those defaults. `MODULE.json` lists PHP `8.2`, `8.3`, `8.4` and `8.5`.

A configured CI matrix is not execution evidence. Test results must identify the Magento, PHP and PHPUnit versions actually run; other combinations remain unverified until their jobs succeed. The historical README badge also includes Magento `2.4.6`, which is not part of the current compile matrix.

## Tested versions

Executed on 2026-12-30 against a clean clone of commit `6cdbcde` (the 2.4.8-p5 row: `1be0bcc`), in the `yireo/magento2installed` images (the PHP version is fixed by the image) and, for PHP 8.5, in the Hersir environment (MageOS 4.0.0, framework 103.0.9). "Unit" is `Test/Unit` plus `Test/Eris`; "Integration" is `Test/Integration` in the layout of `integration-tests.yml`.

| Magento | PHP | PHPUnit | Unit | Eris | Integration | Browser (Playwright) |
|---------|-----|---------|------|------|-------------|----------------------|
| 2.4.7-p10 | 8.2.35 | 9.6.39 | **Fails**: 93 tests run, 18 errors | **Fails**: 2 tests, 2 errors | NOT RUN | NOT RUN |
| 2.4.8 | 8.2.35 | 10.5.67 | OK (188 tests, 429 assertions) | OK (2 tests, 500 assertions) | NOT RUN | NOT RUN |
| 2.4.8-p5 | 8.3.36 | 10.5.67 | OK (196 tests, 446 assertions) | OK (2 tests, 500 assertions) | OK (12 tests, 37 assertions) | 120 passed, 5 failed, 4 skipped (see below) |
| 2.4.9 | 8.4.27 | 10.5.67 | OK (188 tests, 429 assertions); the Magento image's `phpunit.xml.dist` loads an Allure extension that is incompatible with PHPUnit 10 and adds one runner warning | OK (2 tests, 500 assertions); same runner warning | OK (12 tests, 37 assertions) | NOT RUN here |
| MageOS 4.0.0 | 8.5.12 | 10.5.67 | OK (188 tests, 429 assertions) | OK (2 tests, 500 assertions) | NOT RUN on this commit. An earlier run on the Hersir working tree, not on this commit, gave OK (12 tests, 36 assertions) | NOT RUN here (see below) |

Why the other cells are not run or fail:

- **2.4.7-p10 unit failures.** The image bundles PHPUnit 9.6, while the tests use the PHPUnit 10 `#[DataProvider]` attribute and the module requires `phpunit/phpunit ^10.5`. PHPUnit 9 ignores the attribute, so the 18 data-provider tests receive no arguments (`ArgumentCountError`) and the Eris tests fail in `seed()`. The 75 other tests pass. Upgrading PHPUnit inside the 2.4.7-p10 image is not possible without removing Magento's functional-testing framework, whose Allure dependency requires PHPUnit 9. These failures concern the test suite, not the shipped code; the Composer constraints of the module and of the Loki dependencies (`magento/framework ^103.0`, PHP `>=8.2 <8.6`) do allow 2.4.7.
- **2.4.7-p10 and 2.4.8 integration.** Not run: the Docker partition (`/data/docker`) had about 5 GB free, below the 12 GB needed to start another set of database, search and Magento containers; the 2.4.8 image had also been removed to free space. The workflow's PHPUnit 9 branch for these Magento versions has not been exercised.
- **PHP 8.5 integration.** No `magento2installed` image exists for PHP 8.5; the Hersir environment was in use for browser tests during this run.
- **Browser tests.** Besides 2.4.8-p5, the suite was run in the Hersir environment on PHP 8.5 with MageOS 4.0.0 (see the coverage matrix). No browser tests were run on the other rows.
- **2.4.8-p5 browser run.** The steps of the `playwright` job (developer mode, Luma, built-in full-page cache, harness `loki/magento2-functional-tests` at `d9a788c`) were reproduced with Docker containers and the `mcr.microsoft.com/playwright:v1.56.1-noble` runner, not on GitHub Actions. The 4 skipped tests need PayPal sandbox credentials.
- **The 5 browser failures** are the currency switch, store view switch, account menu, mobile account links and cookie consent tests. They pass with the full-page cache disabled. In Magento 2.4.8-p5 `Magento_PageCache` uses `IdentifierForSave` to look up cached pages, which ignores the `X-Magento-Vary` cookie: a request with an arbitrary vary cookie is served as a cache hit. This is core code; the same tests were not run on a shop without this module.
- Each passing result applies to the one Magento and PHP pair of its row. Other patch levels, such as 2.4.8-p1 to p4, and other pairings are unverified.

## Acceptance checks

Use fresh guest contexts and distinct customer sessions to detect full-page-cache or browser-storage leakage. Exercise login and logout without relying on a manually refreshed page to correct private state. Repeat store/currency changes with store codes in URLs and check request targets and displayed state.

Test keyboard-only use and a narrow mobile viewport, including focus restoration when navigation or cart panels close. Test strict CSP with the CSP-compatible Alpine build; a report-only policy or an unrestricted Alpine build does not prove compatibility.

Product tests must verify the selected configuration and quantity in the cart, not just an HTTP success code. Form tests must include invalid input, server rejection, redirect responses and disabled/unchecked controls. File options must submit actual files rather than browser fake paths.
