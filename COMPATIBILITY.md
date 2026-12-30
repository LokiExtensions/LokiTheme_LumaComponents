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
- Billing agreements: signing one during PayPal Express Checkout, and listing, viewing and canceling it in the account are verified in the PayPal sandbox. Creating one from the account page is de-scoped: the form reaches PayPal, but on return the sandbox answered `GetBillingAgreementCustomerDetails` with error 10001. That happens on the server, so keeping the legacy page would not help. A suspected cause in Magento 2.4.9 (the NVP client reusing a closed cURL handle) is an unverified hypothesis.
- Paying with a billing agreement in the checkout belongs to the checkout module (`LokiCheckout_Paypal`) and is not covered or tested here.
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

Executed on 2026-12-30 in the `yireo/magento2installed` Docker images (the PHP version is fixed by the image) and, for PHP 8.5, in a local Magento test environment (MageOS 4.0.0, framework 103.0.9). Each run used a clean clone of the module branch as it was at that time. The rows were run at different revisions, which is why the unit test counts differ (188 tests on the earlier revision, 196 on the later one). "Unit" is `Test/Unit` plus `Test/Eris`; "Integration" is `Test/Integration` in the layout of `integration-tests.yml`.

| Magento | PHP | PHPUnit | Unit | Eris | Integration | Browser (Playwright) |
|---------|-----|---------|------|------|-------------|----------------------|
| 2.4.7-p10 | 8.2.35 | 9.6.39 | OK (196 tests, 446 assertions) | OK (2 tests, 500 assertions), Eris 0.14.1 | OK (12 tests, 37 assertions) | NOT RUN |
| 2.4.8 | 8.2.35 | 10.5.67 | OK (196 tests, 446 assertions) | OK (2 tests, 500 assertions) | OK (12 tests, 37 assertions) | NOT RUN |
| 2.4.8-p5 | 8.3.36 | 10.5.67 | OK (196 tests, 446 assertions) | OK (2 tests, 500 assertions) | OK (12 tests, 37 assertions) | **120 passed, 5 FAILED, 4 skipped** (129 tests, see below) |
| 2.4.9 | 8.4.27 | 10.5.67 | OK (196 tests, 446 assertions); the Magento image's `phpunit.xml.dist` loads an Allure extension that is incompatible with PHPUnit 10 and adds one runner warning | OK (2 tests, 500 assertions); same runner warning | OK (12 tests, 37 assertions) | NOT RUN here |
| MageOS 4.0.0 | 8.5.12 | 10.5.67 | OK (196 tests, 446 assertions) | OK (2 tests, 500 assertions) | OK (12 tests, 37 assertions) | 129 passed, 0 failed, 0 skipped (129 tests, `--retries=0`; see below) |

Notes per row and result:

- **2.4.7-p10 unit with PHPUnit 9.6.** The image bundles PHPUnit 9.6. Before the tests also carried `@dataProvider` docblocks, 18 data-provider tests received no arguments (`ArgumentCountError`) and the Eris tests failed in `seed()`. With the docblocks and with Eris 0.14.1, `Test/Unit` and `Test/Eris` pass on PHPUnit 9.6.39. PHPUnit 10 cannot be installed in that image without removing Magento's functional-testing framework, whose Allure dependency requires PHPUnit 9. The module therefore allows `phpunit/phpunit ^9.6 || ^10.5` and `giorgiosironi/eris ^0.14.1 || ^1.0` for development. Only the unit and Eris suites were run on 2.4.7-p10, and the Composer constraints of the module and of the Loki dependencies (`magento/framework ^103.0`, PHP `>=8.2 <8.6`) allow 2.4.7.
- **2.4.7-p10 and 2.4.8 integration.** Ran the `integration-tests` job locally with `act` and placeholder secrets: 12 tests and 37 assertions pass on both (PHPUnit 9.6.39 on 2.4.7-p10, 10.5.67 on 2.4.8). These images lack the test-framework fixes that newer images ship (MariaDB TLS requirement, BusyBox `ps`, the non-deterministic `esconfig.xsd`), so `.github/workflows/composer-2.4.7-p10.sh` and `composer-2.4.8.sh` apply them through the optional per-version hook of `composer-setup.sh`; they affect only these test images. These runs have not been done in GitHub Actions.
- **PHP 8.5 integration.** No `magento2installed` image exists for PHP 8.5.
- **Which run the browser results come from.**
  - The coverage matrix header (123 tests, 123 passed) comes from the first full run on MageOS 4.0.0 with PHP 8.5.12. It predates the later rows.
  - A later run on that environment, after the PayPal billing agreement spec was added, ran 129 tests: 128 passed and 1 failed (the multishipping gift message test). That test was fixed afterwards (a payment method was never chosen and the page was clicked before hydration). The whole suite was then rerun on the final functional revision (`f0486fc`, later commits changed only documentation, a unit test, `require-dev` and CI hook scripts): 129 tests, 129 passed, 0 failed, 0 skipped, no retries; the unit, Eris and integration figures of this row come from that revision as well. The PayPal sandbox tests ran in these runs.
  - The 2.4.8-p5 run is described below. It is the only run that follows the steps of the `playwright` CI job.
  - No browser tests were run on the other rows.
- **2.4.8-p5 browser run.** The steps of the `playwright` job (developer mode, Luma, built-in full-page cache, the Loki functional-test harness at its `main`) were reproduced with Docker containers, the PHP built-in server (`php -S`) and the `mcr.microsoft.com/playwright:v1.56.1-noble` runner, not on GitHub Actions. The 4 skipped tests need PayPal sandbox credentials. `Test/Playwright/prepare-ci.sh` was executed in this run with placeholder values for the CI secrets, so its steps ran to completion; it has not run in GitHub Actions.
- **The 5 browser tests that FAIL on 2.4.8-p5** are the currency switch, store view switch, account menu, mobile account links and cookie consent tests. This is an open failure in that environment, not a pass. The cause is not confirmed:
  - They pass with the full-page cache disabled.
  - In this setup a request carrying an arbitrary `X-Magento-Vary` cookie was still answered as a cache hit, so the vary cookie appears to be ignored by the cache lookup under `php -S`. Whether this is core behavior or a defect of the replacement was not established.
  - No control run without this module (or with the theme unreplaced) was made on 2.4.8-p5, so a fault in the replacement is not excluded. The failing flows are the ones that depend on the vary cookie and private content.
- Each passing result applies to the one Magento and PHP pair of its row. Other patch levels, such as 2.4.8-p1 to p4, and other pairings are unverified.

## Acceptance checks

Use fresh guest contexts and distinct customer sessions to detect full-page-cache or browser-storage leakage. Exercise login and logout without relying on a manually refreshed page to correct private state. Repeat store/currency changes with store codes in URLs and check request targets and displayed state.

Test keyboard-only use and a narrow mobile viewport, including focus restoration when navigation or cart panels close. Test strict CSP with the CSP-compatible Alpine build; a report-only policy or an unrestricted Alpine build does not prove compatibility.

Product tests must verify the selected configuration and quantity in the cart, not just an HTTP success code. Form tests must include invalid input, server rejection, redirect responses and disabled/unchecked controls. File options must submit actual files rather than browser fake paths.
