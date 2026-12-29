# Stop rendering Knockout only blocks and region data on every page

## Status
Accepted

## Context
Core authentication popup, customer section and page cache blocks were rendered on every page and then stripped. The region list of every country was embedded in every page.

## Decision
- Remove `authentication-popup`, `customer.section.config`, `customer.customer.data`, `customer.data.invalidation.rules` and `pageCache`. Loki_Base and this module handle sections and form keys.
- Load the region data through the `loki_theme_luma_regions` handle, only on account creation, address forms and the cart.

## Consequences
Another page with a country select must include the `loki_theme_luma_regions` handle.
