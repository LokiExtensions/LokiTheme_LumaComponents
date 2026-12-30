# Feature coverage matrix

The rows below were written from one full browser run on an unchanged, clean revision: **123 tests, 123 passed, 0 failed, 0 skipped**, no retries. That run predates the later rows and the later runs listed under "Runs after the header run".

| | |
|---|---|
| Revision | `61511a36861788398ecc64dd2b6f200c10201c28` |
| Platform | Mage-OS 4.0.0 (Magento 2.4.9 base), PHP 8.5.12 |
| Theme | A Luma child theme, developer mode, full page cache on |
| Browser | Chromium, one worker |

### Runs after the header run

- A later full run on the same platform, after fixes to redirect messages and the PayPal review page, ran the same 123 tests: 122 passed and one (the narrow-screen order tracking link) passed only on retry. The table is not regenerated from that run.
- The PayPal billing agreement rows (signing, account list, view, cancel, and the account page form) come from a later run on the same platform, after the `paypal-billing-agreement` spec and the PayPal sandbox cases were added: 129 tests, 128 passed, 1 failed (the multishipping gift message test, fixed afterwards by choosing a payment method and waiting for hydration; the whole suite was then rerun: 129 tests, 129 passed, 0 skipped, no retries; this table was not regenerated from that run, and module code changed after it). A later `check:all --force` on `2dda6b2`, which includes that code, passed all checks with 129 of 129 Playwright tests, no skips, no retries and no flaky tests; this table was not regenerated from it either.
- The rows marked `de-scoped, legacy fallback` were added after the header run. They are covered by unit and integration tests, plus the routes named in each row, not by that browser run.
- A run of the CI `playwright` job's steps on Magento 2.4.8-p5, PHP 8.3 (Docker containers, PHP built-in server, Playwright runner image v1.56.1): 129 tests, 120 passed, 0 failed, 9 skipped (4 PayPal sandbox, 5 because of a core full-page cache defect, see `COMPATIBILITY.md`). The same steps on 2.4.7-p10, PHP 8.2: 125 passed, 0 failed, 4 skipped.

Result values:

- `passed`: at least one test for the row passed. The last column names what that test does not verify.
- `unmet`: no test covers the row. This says nothing about whether it works.
- `de-scoped, legacy fallback`: not replaced on purpose; the named test proves that the legacy storefront is kept. These tests were added after the browser run above.
- `de-scoped`: not covered on purpose and not fixable by keeping legacy JavaScript; the last column says why.

Rows: 82 in total: 75 passed, 2 de-scoped, 5 de-scoped with legacy fallback.

Spec names refer to `Test/Playwright/<name>.spec.ts`.

## Shell story (`shell-storefront.md`)

| Scenario | Test | Result | Not verified |
|---|---|---|---|
| when-opening-navigation | `keyboard-mobile`: submenu, off-canvas navigation | passed | Nested levels beyond one |
| when-posting-storefront-actions | `engagement`: wishlist, compare, currency, store | passed | Foreign-origin `data-post` rejection, single form key |
| when-managing-an-account | `account`: registration, sign in, account edit, address | passed | Server-side ownership checks |
| when-managing-cart | `cart` | passed | Product names with markup rendering as text |
| when-private-state-changes | `privacy` | passed |  |
| when-subscribing-or-reviewing | `engagement`: review, newsletter | passed |  |
| when-required-input-is-invalid | `account`: invalid registration | passed | Login and address forms |
| when-captcha-is-reloaded | `store-features`: CAPTCHA reload | passed |  |
| when-address-is-deleted | `account-features`: cancel and confirm | passed |  |
| when-session-changes-in-another-tab | `privacy`: logout in another tab, delayed response | passed | Login and store switch in another tab |
| when-contact-form-is-submitted | `store-features`: contact form | passed |  |
| when-minicart-is-opened | `cart`: minicart update, removal, Escape | passed | Product names with markup |
| when-coupon-is-submitted | `cart`: coupons | passed |  |
| when-shipping-is-estimated | `cart`: estimate | passed |  |
| when-proceeding-to-checkout | `storefront-features`: cart page and minicart | passed |  |
| when-gift-message-is-saved | `store-features`: order message; `multishipping`: order and item message | passed | Item message in the single-address cart, logged-in cart |
| when-compare-list-changes | `engagement`: remove a compared product | passed | Clear all, sidebar |
| when-compared-product-is-bought | `storefront-features`: add to cart from compare | passed | Product with required options |
| when-comparison-is-printed | `storefront-features`: print link calls `window.print` (stubbed) | passed | Print layout |
| when-submenu-is-toggled | `keyboard-mobile`: submenu | passed |  |
| when-mobile-navigation-is-closed | `keyboard-mobile`: off-canvas navigation | passed |  |
| when-email-is-invalid | `engagement`: newsletter | passed |  |
| when-subscription-is-submitted | `engagement`: newsletter | passed |  |
| when-reviews-become-visible | `engagement`: review tab | passed | Review pager |
| when-review-link-is-used | `storefront-features`: add-review link | passed | Review count link of a reviewed product |
| when-rating-is-missing | `engagement`: review | passed | Missing nickname, summary or text |
| when-currency-is-switched | `engagement`: currency | passed | Private sections in the new currency |
| when-store-is-switched | `engagement`: store view | passed | Equivalent page, data of the previous store |
| when-product-is-added | `account-features`: configurable product with quantity, then to cart | passed | Bundle and custom options |
| when-item-is-removed | `engagement`: remove wishlist item | passed | Sidebar |
| when-items-are-moved-to-cart | `engagement`: add all to cart | passed | Single item, edited quantities |
| when-wishlist-is-shared | `engagement`: share | passed | Mail delivery is disabled |

## Catalog stories (`catalog-browsing-and-search.md`, `catalog-product-page.md`)

| Scenario | Test | Result | Not verified |
|---|---|---|---|
| when-browsing-a-category | `browsing`: pagination, sorting, list mode, page size | passed | Keeping filters while sorting |
| when-filtering-with-layered-navigation | `browsing`: filter, clear, Enter and Space | passed | Swatch filters |
| when-typing-a-search-term | `browsing`: suggestions, empty result, short query | passed | Results per store view, advanced search |
| when-opening-a-cached-search-result | `browsing`: search term counted once | passed |  |
| when-adding-from-a-listing | `browsing`: add from listing | passed |  |
| when-choosing-listing-swatches | `browsing`: listing swatches | passed | Colour and image swatches, tile image |
| when-opening-a-product-from-a-category | `browsing`: category trail | passed |  |
| when-returning-to-recently-viewed-or-compared-products | `storefront-features`: CMS page widgets, order and empty state | passed | Sidebar layouts, other currency |
| when-choosing-swatches-in-a-product-widget | `storefront-features`: products widget | passed | Colour and image swatches |
| when-filtering-on-a-small-screen | `review-findings`: Shop By and Escape | passed | Expanding and removing applied filters |
| when-viewing-the-gallery | `product-types`: switch images | passed | Arrow keys, full size link, fullscreen viewer |
| when-switching-tabs | `keyboard-mobile`: arrow keys | passed | Reviews link |
| when-adding-a-simple-or-virtual-product | `product-types`; `cart`: maximum quantity | passed | Minimum quantity, increments |
| when-adding-a-configurable-product | `product-types`: dropdowns, text swatch, price | passed | Impossible combinations, tier prices, images |
| when-adding-a-grouped-product | `product-types`: quantities | passed | All quantities zero |
| when-adding-a-bundle-product | `product-types`: selections | passed | Changed bundle quantities |
| when-adding-a-downloadable-product | `product-types`: purchased links | passed | Select all, samples |
| when-using-custom-options | `product-types`: text, select, file, date, time | passed | Radio, checkbox, multiselect, area |
| when-reconfiguring-a-cart-item | `cart`: edit configured item | passed |  |
| when-adding-related-products | `product-types`: related products | passed |  |
| when-the-price-is-hidden-by-minimum-advertised-price | `product-types`: price dialog | passed | Closing with Escape |
| when-typing-a-limited-text-option | `storefront-features`: counter and limit | passed | Text area option |
| when-editing-a-configured-cart-item | `cart`: edit configured item | passed |  |
| when-playing-a-product-video | `storefront-features`: YouTube viewer, requests stubbed | passed | Real playback, Vimeo |

## Feature surface

| Feature | Test | Result | Not verified |
|---|---|---|---|
| Enforced CSP without inline or eval | `activation-csp`; every spec fails on a violation | passed | Varnish |
| Loki Checkout | `account`, `activation-csp`, `review-findings`: guest and customer order with check/money order | passed | Saved addresses, other payment methods, redirects |
| Order history and reorder | `account` | passed |  |
| Guest order lookup | `review-findings`: by email; postcode field toggle | passed | Submitting by postcode |
| Order tracking link, narrow screen | `review-findings`: shipped order, tracking popup | passed | Guest order view, shipment view |
| Multishipping checkout with offline payment | `multishipping`: two addresses, regions, shipping, payment, order; gift messages | passed | Editing addresses, registration during checkout, virtual products, agreements |
| Multishipping payment methods that render their form with Knockout | `LegacyFallbackTest` (integration), `MultishippingPaymentConfigTest` | de-scoped, legacy fallback | Submitting a real gateway form; checked in a browser session only up to the legacy billing page with a test method |
| reCAPTCHA | `recaptcha`: sign in (checkbox), contact (invisible), server rejection of sign in, contact and newsletter without a token | passed | Other forms, reCAPTCHA v3, checkout and PayPal; Google test keys only |
| Image CAPTCHA | `store-features`, second store view | passed | Forms other than contact |
| Date of birth and password widgets | `account-widgets` | passed | Non-default date formats |
| Password reset | `store-features`: request, invalid link | passed | Completing a reset from the emailed link |
| Cookie restriction notice | `store-features`, second store view | passed |  |
| Keyboard focus and mobile access | `review-findings`, `keyboard-mobile` | passed | Screen readers, axe, contrast, zoom, mobile checkout |
| Order cancellation | `account-features`: pending order | passed | Guest orders, rejected cancellation |
| Fixed product tax details | `storefront-features`: cart toggle by click and keyboard | passed | Order view, tax summary |
| Pager page size | `account-features`: order history | passed | Reviews and wish list pagers; more than one page |
| PayPal Express buttons: classic, in-context setting on, Payflow Express | `paypal`: product page, cart and minicart request the PayPal start URL; cart hover starts nothing | passed | Dummy credentials, so arrival at PayPal is not checked; PayPal Credit link only by its `href`; Pay Later; configurable products |
| PayPal Express return and review page | `paypal`: sandbox order from the cart with shipping method updates; sandbox cancel; review and cancel without a session | passed | Classic setting only; virtual products, declined payment, agreement checkboxes not confirmed to be present |
| No prefetch of state-changing links | `multishipping`: address links and speculation rules; `paypal`: cart link hover | passed | Currency switch, `___store` and persistent "Not you?" links |
| Payflow Express review page | `LegacyFallbackTest`: route and merged layout keep the core template | de-scoped, legacy fallback | The review page with a PayPal token |
| PayPal billing agreements: signing with Express Checkout, account list, view and cancel | `paypal-billing-agreement`: question on cart and product page, sandbox order, view, list, cancel | passed | Agreements in admin, guest order with later registration |
| Creating a billing agreement from the account page | `paypal-billing-agreement`: the form reaches PayPal | de-scoped | Completing it: the sandbox answered with error 10001 on return; the cause is not established |
| Paying with a billing agreement in the checkout | none | de-scoped | Owned by `LokiCheckout_Paypal`; not tested here |
| Payflow Link, Payflow Advanced, Payflow Pro and Hosted Pro pages | `LegacyFallbackTest`, `LegacyFallbackConfigTest` | de-scoped, legacy fallback | A gateway round trip |
| Braintree | `BraintreeConfigTest`, `LegacyFallbackConfigTest`, `ActivationConfigTest` (unit) | de-scoped, legacy fallback | Button behaviour with Braintree credentials |
| Hyva or other non-Luma themes | `ThemeConfigTest` (unit), `ActivationConfigTest` (integration) | de-scoped, legacy fallback | A browser run on such a theme |

## Product failures

- On the platform of the header run: none.
- None known in this module. On Magento 2.4.8-p5 the core full-page cache ignores the vary cookie, so 5 tests (currency switch, store view switch, account menu, mobile account links, cookie consent) are skipped there; see `COMPATIBILITY.md`.

## Limits of the evidence

- Specs assert that replacement mode is active: no RequireJS, `data-mage-init`, `x-magento-init`, `data-bind`, jQuery or Knockout globals, and the replacement minicart on pages that have a header minicart.
- They fail on CSP violations and uncaught page errors. Chromium's aborted view transition message is ignored, and so are violations inside Google's own reCAPTCHA frame documents.
- Mail delivery and password reset throttling are disabled on the test shop.
- Three browser environments have been used: Mage-OS 4.0.0 on PHP 8.5.12 (all rows), and Magento 2.4.7-p10 on PHP 8.2 and 2.4.8-p5 on PHP 8.3 in runs that follow the CI `playwright` job. No other Magento or PHP version has been tested in a browser.

## Running the specs

`Test/Playwright/fixtures/install.php` runs after `bin/magento loki-checkout:sample-data:install`. It changes store configuration and places a shipped test order, so use it only on a disposable shop:

```bash
LUMA_E2E_FIXTURES=1 MAGENTO_ROOT=<magento-root> php Test/Playwright/fixtures/install.php
```

The specs also need, on the shop under test:

- developer mode (they have never run in production mode);
- the sample data of `loki-checkout/magento2-sample-data`;
- a Luma-derived theme as the default store theme before the fixtures run;
- network access to `google.com` for reCAPTCHA; YouTube requests are stubbed;
- for the four PayPal sandbox cases (two in `paypal`, two in `paypal-billing-agreement`), `PAYPAL_NVI_API_USERNAME`, `_PASSWORD` and `_SIGNATURE`, `PAYPAL_BUYER_EMAIL` and `_PASSWORD` in the test environment, and network access to the PayPal sandbox. The account page case needs no buyer login. Without the credentials these cases are skipped and the other billing agreement cases (question on the cart page and product page, guest) still run. All four ran in the billing agreement run, on Mage-OS 4.0.0; they were skipped in the 2.4.8-p5 run.

The fixtures set enforced CSP without `unsafe-inline` and `unsafe-eval`, and turn full page cache on. The suite cannot run the fixtures itself: the test harness cannot create most of them.

Run the suite with one worker. The reCAPTCHA spec changes settings for the whole shop and fails otherwise. It leaves reCAPTCHA off, and it assumes reCAPTCHA is off before the run. The PayPal spec does the same with PayPal, Payflow and free shipping, and leaves their rows in `core_config_data`.

`Test/Playwright/prepare-ci.sh`, the CI hook, was executed in the 2.4.8-p5 run with placeholder values for the CI secrets and ran to completion (it installs the sample data and the functional-test harness, then runs the fixtures). It has not run in GitHub Actions. That run used the harness `main`. The hook has since pinned `loki-checkout/magento2-functional-tests` to `2.1.5`, which has not been run; `loki/magento2-functional-tests` and the sample data are not pinned by this module.
