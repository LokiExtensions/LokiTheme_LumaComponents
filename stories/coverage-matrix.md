# Feature coverage matrix

Written from one full browser run on an unchanged, clean revision: **96 tests, 96 passed, 0 failed, 0 skipped**, no retries.

| | |
|---|---|
| Revision | `1db23521972ad6c97101356259ab0abe69271203` |
| Platform | Mage-OS 4.0.0 (Magento 2.4.9 base), PHP 8.5.12 |
| Theme | `Hersir/luma`, developer mode, full page cache on |
| Browser | Chromium, one worker |

Result values:

- `passed`: at least one test for the row passed. The last column names what that test does not verify.
- `unmet`: no test covers the row. This says nothing about whether it works.

Rows: 58 passed, 14 unmet.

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
| when-address-is-deleted | none | unmet |  |
| when-session-changes-in-another-tab | `privacy`: logout in another tab, delayed response | passed | Login and store switch in another tab |
| when-contact-form-is-submitted | `store-features`: contact form | passed |  |
| when-minicart-is-opened | `cart`: minicart update, removal, Escape | passed | Product names with markup |
| when-coupon-is-submitted | `cart`: coupons | passed |  |
| when-shipping-is-estimated | `cart`: estimate | passed |  |
| when-proceeding-to-checkout | none | unmet | Specs open `/checkout/` directly |
| when-gift-message-is-saved | `store-features`: order message; `multishipping`: order and item message | passed | Item message in the single-address cart, logged-in cart |
| when-compare-list-changes | `engagement`: remove a compared product | passed | Clear all, sidebar |
| when-compared-product-is-bought | none | unmet |  |
| when-comparison-is-printed | none | unmet |  |
| when-submenu-is-toggled | `keyboard-mobile`: submenu | passed |  |
| when-mobile-navigation-is-closed | `keyboard-mobile`: off-canvas navigation | passed |  |
| when-email-is-invalid | `engagement`: newsletter | passed |  |
| when-subscription-is-submitted | `engagement`: newsletter | passed |  |
| when-reviews-become-visible | `engagement`: review tab | passed | Review pager |
| when-review-link-is-used | none | unmet |  |
| when-rating-is-missing | `engagement`: review | passed | Missing nickname, summary or text |
| when-currency-is-switched | `engagement`: currency | passed | Private sections in the new currency |
| when-store-is-switched | `engagement`: store view | passed | Equivalent page, data of the previous store |
| when-product-is-added | none | unmet | The wishlist specs add a product without options |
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
| when-returning-to-recently-viewed-or-compared-products | none | unmet |  |
| when-choosing-swatches-in-a-product-widget | none | unmet |  |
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
| when-typing-a-limited-text-option | none | unmet |  |
| when-editing-a-configured-cart-item | `cart`: edit configured item | passed |  |
| when-playing-a-product-video | none | unmet |  |

## Feature surface

| Feature | Test | Result | Not verified |
|---|---|---|---|
| Enforced CSP without inline or eval | `activation-csp`; every spec fails on a violation | passed | Varnish |
| Loki Checkout | `account`, `activation-csp`, `review-findings`: guest and customer order with check/money order | passed | Saved addresses, other payment methods, redirects |
| Order history and reorder | `account` | passed |  |
| Guest order lookup | `review-findings`: by email; postcode field toggle | passed | Submitting by postcode |
| Order tracking link, narrow screen | `review-findings`: shipped order, tracking popup | passed | Guest order view, shipment view |
| Multishipping checkout with offline payment | `multishipping`: two addresses, regions, shipping, payment, order; gift messages | passed | Editing addresses, registration during checkout, virtual products, agreements |
| Multishipping payment methods that render their form with Knockout | none | unmet | Not supported (see the multishipping ADR); only check/money order was run |
| reCAPTCHA | `recaptcha`: sign in (checkbox), contact (invisible), server rejection of sign in, contact and newsletter without a token | passed | Other forms, reCAPTCHA v3, checkout and PayPal; Google test keys only |
| Image CAPTCHA | `store-features`, second store view | passed | Forms other than contact |
| Date of birth and password widgets | `account-widgets` | passed | Non-default date formats |
| Password reset | `store-features`: request, invalid link | passed | Completing a reset from the emailed link |
| Cookie restriction notice | `store-features`, second store view | passed |  |
| Keyboard focus and mobile access | `review-findings`, `keyboard-mobile` | passed | Screen readers, axe, contrast, zoom, mobile checkout |
| Order cancellation, tax details, pager size | none | unmet |  |
| Payment buttons such as PayPal and Braintree | none | unmet |  |
| Hyva or other non-Luma themes | none | unmet | Only `Hersir/luma` was tested |

## Product failures

None in this run.

## Limits of the evidence

- Specs assert that replacement mode is active: no RequireJS, `data-mage-init`, `x-magento-init`, `data-bind`, jQuery or Knockout globals, and the replacement minicart on pages that have a header minicart.
- They fail on CSP violations and uncaught page errors. Chromium's aborted view transition message is ignored, and so are violations inside Google's own reCAPTCHA frame documents.
- Mail delivery and password reset throttling are disabled on the test shop.
- No other Magento or PHP version has been tested in a browser.

## Running the specs

`Test/Playwright/fixtures/install.php` runs after `bin/magento loki-checkout:sample-data:install`. It changes store configuration and places a shipped test order, so use it only on a disposable shop:

```bash
LUMA_E2E_FIXTURES=1 MAGENTO_ROOT=<magento-root> php Test/Playwright/fixtures/install.php
```

Run the suite with one worker. The reCAPTCHA spec changes settings for the whole shop and fails otherwise. It leaves reCAPTCHA off, and it assumes reCAPTCHA is off before the run.

This run used a private harness root inside the Playwright container, because `hersir playwright` resolves the module to the main checkout rather than a git worktree. `Test/Playwright/prepare-ci.sh`, the CI hook, has never been executed.
