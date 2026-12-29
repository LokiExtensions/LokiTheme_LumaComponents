# Multishipping checkout without legacy JavaScript

## Status
Accepted

## Context
The core multishipping checkout relies on RequireJS widgets and Knockout for its address, billing, agreement and review steps, so it could not be completed on the replaced storefront. Layout handles that core includes with `<update>` never receive a `loki_theme_` counterpart, and the saved region of an address was only passed to a removed initializer.

## Decision
- A small script, loaded on the address, billing and overview handles, sets the continue and new address flags, controls the payment method, and blocks double order submission.
- The address selection and agreement templates are replaced with links and ordinary checkboxes.
- Every route handle with a country select loads `loki_theme_luma_regions` itself.
- The address form passes the saved region ID of the core `customer_address_edit` block to the region script.

## Consequences
Payment methods that render their form with Knockout are not supported in the multishipping checkout; offline methods work. A new route with a country select needs its own `loki_theme_` handle.
