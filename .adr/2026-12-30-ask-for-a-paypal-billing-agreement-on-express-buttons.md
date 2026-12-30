# Ask for a PayPal billing agreement on Express buttons

Date: 2026-12-30

## Status

Accepted

## Context

With `payment/paypal_express/allow_ba_signup` set to *Ask Customer*, the core `paypalCheckout` widget asks a signed-in customer without an agreement whether to sign one, using the `paypal-billing-agreement` customer section. The replaced Express buttons do not load that widget, so the question was never asked.

## Decision

A small script intercepts clicks on the replaced PayPal Express and PayPal Credit buttons. It is only rendered when the setting is *Ask Customer*. It loads the customer section at the moment of the click and asks with the browser's `confirm` dialog; accepting adds `paypal_ec_create_ba=1` to the start URL. The section is not cached, so an agreement that was just signed or canceled is taken into account without invalidation. If the section cannot be loaded, the customer continues without the question.

Creating an agreement from the account page is left as core provides it. Completing it failed in the PayPal sandbox on return, with NVP error 10001. That happens on the server, which keeping legacy JavaScript cannot solve. A suspected cause in Magento 2.4.9 (the NVP client reusing a closed cURL handle) is a hypothesis that has not been verified.

## Consequences

Each click on these buttons costs one extra request while the setting is *Ask Customer*. Unlike core, closing the dialog continues to PayPal without an agreement.
