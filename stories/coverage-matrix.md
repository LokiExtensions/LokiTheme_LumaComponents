# Feature coverage matrix

Status values:

- `not run`: a browser test exists and compiles (`playwright test --list`), but it has never executed against the replacement. The behaviour is **unverified**.
- `unmet`: no test covers it.

No row is `verified`. The activated storefront returns HTTP 500 and its HTTPS endpoint is unreachable, so no browser test has executed. See [Execution evidence](#execution-evidence).

Spec paths are relative to `Test/Playwright/`. Every spec asserts that replacement mode is active (no RequireJS, `data-mage-init`, `x-magento-init`, `data-bind`, jQuery or Knockout globals, plus the replacement minicart), so native Luma behaviour cannot pass. Every test also fails on CSP violations and uncaught page errors.

## Shell story (`shell-storefront.md`)

| Scenario | Test | Status | Gaps |
|---|---|---|---|
| when-opening-navigation | `keyboard-mobile.spec.ts`: submenu; off-canvas navigation | not run | Nested levels beyond one |
| when-posting-storefront-actions | `engagement.spec.ts`: guest wishlist, wishlist, compare, currency, store | not run | Foreign-origin `data-post` rejection and single form key: unmet in browser |
| when-managing-an-account | `account.spec.ts`: registration validation, login, account edit, address | not run | Forgot/reset password: unmet |
| when-managing-cart | `cart.spec.ts`: cart page, minicart, coupon, estimate | not run | Product names with markup rendering as text: unmet in browser |
| when-private-state-changes | `privacy.spec.ts`: FPC, cross-tab logout, delayed response | not run | Expired session, account switch A to B, store switch during a request, BFCache |
| when-subscribing-or-reviewing | `engagement.spec.ts`: review, newsletter | not run | |

## Catalog story (`catalog-browsing-and-search.md`)

| Scenario | Test | Status | Gaps |
|---|---|---|---|
| when-browsing-a-category | `browsing.spec.ts`: pagination, sorting and list mode, page size | not run | Keeping active filters while sorting: unmet |
| when-filtering-with-layered-navigation | `browsing.spec.ts`: filter and clear, Enter/Space | not run | Swatch filters: unmet |
| when-typing-a-search-term | `browsing.spec.ts`: suggestions, empty result, short query | not run | Current store view results, advanced search: unmet |
| when-opening-a-cached-search-result | none | unmet | Search term counted once |
| when-adding-from-a-listing | `browsing.spec.ts`: add from listing | not run | Redirect for products with required options: unmet |
| when-choosing-listing-swatches | `browsing.spec.ts`: listing swatches | not run | Needs swatch-type attributes (fixture missing); tile image and price not asserted |
| when-opening-a-product-from-a-category | `browsing.spec.ts`: category trail | not run | |

## Feature surface (`COMPATIBILITY.md`)

| Feature | Test | Status | Gaps |
|---|---|---|---|
| Simple, virtual, configurable, grouped, bundle, downloadable | `product-types.spec.ts` | not run | Variant price and image change, bundle quantity and tier price, downloadable samples |
| Custom options and file upload | `product-types.spec.ts` | not run | Date, time, area, radio, checkbox, multiselect options; editing a configured cart item |
| Gallery | `product-types.spec.ts`: switch images | not run | Fullscreen, video, touch swipe |
| Product tabs | `keyboard-mobile.spec.ts` | not run | |
| Cart errors | `cart.spec.ts`: stock limit | not run | Server rejection with stale form key |
| Loki Checkout | `account.spec.ts`: guest and customer order; `activation-csp.spec.ts` | not run | Saved-address selection, payment redirects, checkout errors |
| Order history and reorder | `account.spec.ts` | not run | Invoices, shipments, downloadable products page, guest order lookup |
| Wishlist | `engagement.spec.ts`: add, share, add all, remove | not run | Quantity and comment update; sidebar |
| Compare | `engagement.spec.ts`: add, remove | not run | Clear all; sidebar |
| Currency and store switching | `engagement.spec.ts` | not run | Store codes in URLs |
| Enforced CSP | `activation-csp.spec.ts` and the CSP listener in every test | not run | |
| Narrow viewport and touch | `keyboard-mobile.spec.ts` | not run | Mobile checkout; screen-reader and axe scans |
| Contact form | `activation-csp.spec.ts` loads the page only | unmet | Submission and validation |
| CAPTCHA | none | unmet | The fixture script disables CAPTCHA |
| Gift messages | none | unmet | |
| MSRP | none | unmet | |
| Cookie restriction notice | none | unmet | |

## Fixtures

`Test/Playwright/fixtures/install.php` runs after `bin/magento loki-checkout:sample-data:install` and changes store configuration, so use it only on a disposable shop:

```bash
php Test/Playwright/fixtures/install.php <magento-root>
```

It creates products with custom options, two gallery images and priced downloadable links, a category with a subcategory, a second store view and a EUR/USD rate. It enables the replacement for the default store's theme, enforces CSP without inline or eval scripts, disables CAPTCHA and selects the one-step checkout.

CI does not run this script yet, so these specs cannot pass in CI.

## Execution evidence

Environment: Mage-OS 4.0.0 (Magento 2.4.9 base), PHP 8.5.12, isolated shop.

| Check | Result |
|---|---|
| `playwright test --project=LokiTheme_LumaComponents --list` | 62 tests listed |
| Fixture script | Completed |
| Browser execution | Not run: storefront returns HTTP 500 (template path validation), and port 443 refuses connections |

No other Magento or PHP version has been checked.
