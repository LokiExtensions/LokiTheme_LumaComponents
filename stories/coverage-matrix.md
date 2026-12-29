# Feature coverage matrix

Result values:

- `passed`: the test passed in a browser against the activated replacement. See the caveats in [Execution evidence](#execution-evidence).
- `failed`: the test ran and failed because of the [product failure](#open-product-failures) named by its number.
- `partial`: some tests for the row passed and some failed.
- `unmet`: no test covers it.

Spec paths are relative to `Test/Playwright/`. Specs assert that replacement mode is active (no RequireJS, `data-mage-init` below `<body>`, `x-magento-init`, `data-bind`, jQuery or Knockout globals, plus the replacement minicart). They fail on uncaught page errors, ignoring Chromium's aborted view transition message, and on CSP violations. Outside `activation-csp.spec.ts`, inline script violations are ignored because of failure 1.

## Shell story (`shell-storefront.md`)

| Scenario | Test | Result | Gaps |
|---|---|---|---|
| when-opening-navigation | `keyboard-mobile.spec.ts`: submenu, off-canvas navigation | passed | Nested levels beyond one |
| when-posting-storefront-actions | `engagement.spec.ts`: guest wishlist, wishlist, compare, currency, store | passed | Foreign-origin `data-post` rejection and single form key |
| when-managing-an-account | `account.spec.ts`: registration, login, account edit, address; `store-features.spec.ts`: password reset request, invalid reset link | passed | Completing a password reset from the emailed link |
| when-managing-cart | `cart.spec.ts`: cart page, coupon, estimate, quantity limit; minicart | partial (3) | Product names with markup rendering as text |
| when-private-state-changes | `privacy.spec.ts`: cached pages, cross-tab logout, delayed response | passed | Expired session, account switch, store switch during a request, BFCache |
| when-subscribing-or-reviewing | `engagement.spec.ts`: review, newsletter | passed |  |

## Catalog stories (`catalog-browsing-and-search.md`, `catalog-product-page.md`)

| Scenario | Test | Result | Gaps |
|---|---|---|---|
| when-browsing-a-category | `browsing.spec.ts`: pagination, sorting, list mode, page size | passed | Keeping active filters while sorting |
| when-filtering-with-layered-navigation | `browsing.spec.ts`: filter and clear, Enter and Space | passed | Swatch filters |
| when-typing-a-search-term | `browsing.spec.ts`: suggestions, empty result, short query | passed | Results per store view, advanced search |
| when-opening-a-cached-search-result | `browsing.spec.ts`: search term counted once | passed |  |
| when-adding-from-a-listing | `browsing.spec.ts`: add from listing | passed | Redirect for products with required options |
| when-choosing-listing-swatches | `browsing.spec.ts`: listing swatches | passed | Tile image; colour and image swatches |
| when-opening-a-product-from-a-category | `browsing.spec.ts`: category trail | passed |  |
| when-viewing-the-gallery | `product-types.spec.ts`: switch images | passed | Arrow keys, full size link, video |
| when-switching-tabs | `keyboard-mobile.spec.ts`: arrow keys | passed | Reviews link |
| when-adding-a-simple-or-virtual-product | `product-types.spec.ts`; `cart.spec.ts`: maximum quantity | passed | Minimum quantity and increments |
| when-adding-a-configurable-product | `product-types.spec.ts`: dropdowns, text swatch and price | passed | Impossible combinations, tier prices, images |
| when-adding-a-grouped-product | `product-types.spec.ts`: quantities | passed | All quantities zero |
| when-adding-a-bundle-product | `product-types.spec.ts`: selections | passed | Bundle quantities |
| when-adding-a-downloadable-product | `product-types.spec.ts`: purchased links | passed | Select all, samples |
| when-using-custom-options | `product-types.spec.ts`: text, select, file, date, time | passed | Radio, checkbox, multiselect, area |
| when-reconfiguring-a-cart-item | none | unmet |  |
| when-adding-related-products | none | unmet | No fixture |
| when-the-price-is-hidden-by-minimum-advertised-price | `product-types.spec.ts`: price dialog | passed |  |

## Feature surface (`COMPATIBILITY.md`)

| Feature | Test | Result | Gaps |
|---|---|---|---|
| Enforced CSP | `activation-csp.spec.ts` | failed (1, 2, 6) |  |
| Loki Checkout | `account.spec.ts`: guest and customer order; `activation-csp.spec.ts` | failed (2) | Saved addresses, payment redirects |
| Order history and reorder | `account.spec.ts` | failed (2) | Not reached: the order cannot be placed |
| Contact form | `store-features.spec.ts` | passed | Mail delivery is disabled |
| CAPTCHA (image) | `store-features.spec.ts`, second store view | passed | Other forms |
| reCAPTCHA | none | unmet |  |
| Cookie restriction notice | `store-features.spec.ts`, second store view | failed (4) |  |
| Gift messages | `store-features.spec.ts` | failed (5) | Item-level messages, logged-in customers |
| Narrow viewport and touch | `keyboard-mobile.spec.ts` | passed | See the overflow caveat; mobile checkout; axe and screen reader checks |
| Newer account widgets (date of birth, password strength) | none | unmet |  |

## Open product failures

| No. | Owner | Failure | Reproduce |
|---|---|---|---|
| 1 | backend | With full page cache on and CSP enforced, three inline scripts of Magento and theme core (`cookiesConfig`, `authenticationPopup`, in-app browser detection) carry a stale nonce and are blocked. Whether the module can fix this is undetermined. | Load a product page twice and compare each inline script nonce and hash with the CSP header. |
| 6 | backend or shell | `<body>` keeps `data-mage-init`. | View the source of any page. |
| 2 | backend | Loki Checkout evaluates strings as JavaScript, which CSP blocks without `unsafe-eval`; no `LokiCheckout_Csp` module is installed. No order can be placed. | Add a product to the cart and open `/checkout/`. |
| 3 | shell | The minicart panel stays `display: none` after the toggle reports `aria-expanded="true"`, so Escape from inside it is impossible too. | Add a product and click the minicart toggle. |
| 4 | shell | The cookie notice shows again after consent and a reload: the template has no hidden initial state. | Enable cookie restriction, allow cookies, reload. |
| 5 | shell | Saving a guest gift message posts to `rest/default/V1/guest-carts//gift-message` (empty cart ID) and returns 404. | Enable gift messages, open the cart as a guest, save an order message. |

## Fixtures

`Test/Playwright/fixtures/install.php` runs after `bin/magento loki-checkout:sample-data:install` and changes store configuration, so use it only on a disposable shop:

```bash
php Test/Playwright/fixtures/install.php <magento-root>
```

It creates the test products (options, gallery, downloadable links, swatches, dates, minimum advertised price), a category with a subcategory, a second store view and a EUR/USD rate. It enables the replacement for the default store's theme, enforces CSP, turns full page cache on, disables mail delivery and password reset throttling, and enables image CAPTCHA and cookie restriction on the second store view only.

It does not turn reCAPTCHA off. The specs assume it is off.

`Test/Playwright/prepare-ci.sh` installs the sample data and runs the fixtures through the CI workflow's hook. It has never been executed.

## Execution evidence

Environment: Mage-OS 4.0.0 (Magento 2.4.9 base), PHP 8.5.12, isolated shop, Chromium.

The harness ran inside the playwright container with a private `MAGENTO_ROOT` pointing at the module checkout. `hersir playwright` could not be used: it resolves the module to the main checkout, which has no specs.

| Run | Result |
|---|---|
| Full suite | 54 passed, 19 failed |
| Full suite after spec fixes | 41 passed, 32 failed; reCAPTCHA was enabled on all forms during the run, so its account and form failures are not evidence |
| Single search term test after its fix | 1 passed |
| Fixture script | Completed; PHPStan level 5 passed |

Combined, 61 of 73 tests have passed and 12 fail on the failures above. This is not one clean run, and module code changed between runs, so passes need confirming on a final revision.

Caveat: in the second full run, five narrow viewport tests reported 61px horizontal overflow. They passed in the first run. The cause (module change or reCAPTCHA badge) has not been determined.

No other Magento or PHP version has been tested.
