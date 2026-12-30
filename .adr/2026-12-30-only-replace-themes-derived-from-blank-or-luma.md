# Only replace themes derived from blank or Luma

Date: 2026-12-30

## Status

Accepted

## Context

The replacement overrides templates and removes scripts of the storefront that `Magento/blank` and `Magento/luma` render. An administrator could apply it to any theme, including one with its own templates and JavaScript, which would then be stripped.

## Decision

A configured theme is only replaced when it is, or inherits from, `Magento/blank` or `Magento/luma`.

## Consequences

Other themes keep their own behaviour even when listed under Applied Themes. A theme without that ancestry is not replaced, whatever its name.

The default is `Loki/luma`, which inherits from `Magento/luma`. The former second default, `Loki/base`, is removed: that theme was renamed to `Loki/fylgja`, which has no parent theme.
