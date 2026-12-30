# PayPal Express buttons redirect without the PayPal SDK

## Status
Accepted

## Context
Core PayPal Express buttons depend on RequireJS widgets, and the in-context variants on the PayPal JavaScript SDK. On the replaced storefront they did nothing, rendered empty containers, or only added the product to the cart. The minicart never showed them, because core delivers them as `extra_actions` HTML in the cart section.

## Decision
- The template observer replaces the four core shortcut templates with one server-rendered control, for classic, in-context, Payflow and PayPal Credit variants.
- In the cart and minicart it is a link to the core start action of the variant.
- On the product page it is a `return_url` submit button of the add-to-cart form, which core's add action follows.
- The minicart renders `extra_actions` through the shared HTML sanitizer.

## Consequences
No PayPal SDK, script or additional CSP entry is needed. The in-context popup and Smart Button options are not available. The review page after returning from PayPal is not covered by this decision.

Script-dependent markup that other modules add to `extra_actions` is displayed without behavior.
