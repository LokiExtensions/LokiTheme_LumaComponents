# Keep legacy scripts where they cannot be replaced

Date: 2026-12-30

## Status

Accepted. Supersedes the replacement of the Payflow Express review page in `2026-12-30-paypal-review-and-billing-agreement-pages.md`.

## Context

Some storefront features need their own Luma scripts and have no tested replacement: the Payflow and Hosted Pro pages of PayPal, multishipping billing with a payment method that renders its own form, and Braintree. Removing the legacy scripts there breaks them.

## Decision

These cases keep the unmodified Luma storefront.

- By route: `paypal_payflow_*`, `paypal_payflowadvanced_*`, `paypal_payflowexpress_*`, `paypal_hostedpro_*`, `paypal_transparent_*` and `braintree_*`, plus `vault_cards_listaction` when `PayPal_Braintree` is enabled.
- By quote: `multishipping_checkout_billing` when an available payment method is not one of the offline methods.
- By store configuration: the whole store when `PayPal_Braintree` is enabled and its PayPal, Apple Pay or Google Pay method is active, because these put buttons and messages on product, cart and minicart, which is every page. Braintree cards alone only affect the routes above.

The store result is memoized per store and theme; the route and quote result is memoized per route within one request. Redirect messages keep moving into the cookie on legacy routes, because the redirect usually leads to a replaced page.

## Consequences

The listed pages are not replaced. A store using a Braintree wallet gets no replacement at all. Payment methods added by other modules to multishipping make that step legacy.
