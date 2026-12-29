# Native storefront forms and private shell components

- Date: 2026-12-29
- Status: Accepted

## Context
Removing the legacy JavaScript runtime leaves form validation, navigation toggles, cart summaries and private account greetings without their original behavior. Rendering customer data as HTML also creates an avoidable injection risk.

## Decision
Keep Magento's native POST controllers and server-rendered account forms. Add narrowly scoped form enhancement, keyboard navigation and a text-only Alpine minicart. Replace cart totals, coupon and shipping placeholders with server templates. Use current form keys and same-origin action validation.

Private customer/cart state uses the store supplied by Loki Base rather than data embedded in cacheable pages. The shell keeps an endpoint-scoped sessionStorage cache, checked against store, currency, private-content version and section-ID cookies and section lifetime. Shell requests are scoped to missing customer, cart, wishlist and messages sections. Invalidation generations discard delayed responses, including responses spanning a cookie-context change. Cross-tab markers clear in-memory state; changed context after a redirect broadcasts again so other tabs do not rely solely on pre-submit invalidation. Focus and restored-page events revalidate the context before reusing data. No separate Alpine LocalStorage companion is required.

Cookie consent uses the native website-specific helper configuration. Country/region choices use directory data rather than hardcoded country lists.

Behaviour that core templates only provided through legacy initializers is replaced explicitly: one delegated handler posts `data-post` and `data-post-remove` actions (including selected product options for wishlist additions); plain delegated listeners cover captcha reload, address deletion, compare actions, order gift message toggles and lazy review loading; compare, wishlist and reorder sidebars read their own private section; cart gift messages use Magento's REST endpoints; the cart checkout button is a plain link to Loki Checkout.

Inline script blocks are registered in the `allowedBlocks` argument of `Yireo\CspUtilities\Plugin\AddCspInlineScripts`, following the convention of the Loki modules, instead of relaxing the Content Security Policy. Layout object arguments use `ViewModel\Storefront`.

## Consequences
- Existing theme overrides must preserve the native field names and semantic controls used by the enhancements.
- Native account and wishlist templates stay in use; their legacy initializers are stripped from the output.
- reCAPTCHA, the date-of-birth calendar widget and the password strength meter depend on the removed JavaScript runtime and are not replaced.
- Cart rendering uses `cart/totals.phtml`, `cart/coupon.phtml`, `cart/shipping.phtml` and `cart/minicart.phtml`.
- Minicart quantity zero removes an item through Magento's standard cart update action.
- Backend authorization, password policy, ownership checks and validation remain unchanged.
- No database schema changes. `ViewModel\Storefront` is new.
