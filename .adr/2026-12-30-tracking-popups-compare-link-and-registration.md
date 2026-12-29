# Tracking links, header compare link and success page registration without legacy JavaScript

## Status
Accepted

## Context
These three core elements were driven by RequireJS and Knockout, so they did nothing on the replaced storefront.

## Decision
- `RemoveLegacyHtmlBindings` turns a `popupWindow` anchor into an ordinary link to the same web URL, opened in a new tab. This covers every core shipment tracking link without copying their templates.
- The header compare link is rendered from the `compare-products` private section.
- The success page offers account creation as a link to `checkout/account/delegateCreate`, as the core template does.

## Consequences
Tracking opens in a new tab instead of a sized popup window.
