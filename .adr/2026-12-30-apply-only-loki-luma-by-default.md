# Apply only Loki/luma by default

Date: 2026-12-30

## Status

Accepted

## Context

The default of *Applied Themes* listed `Loki/luma` and `Loki/base`. No theme is registered as `Loki/base`: it was renamed to `Loki/fylgja`. That theme has no parent theme, so it is not derived from `Magento/blank` or `Magento/luma` and is not replaced.

## Decision

The default is `Loki/luma`.

## Consequences

Nothing changes for installed themes. A theme of your own that is registered as `Loki/base` must be added under *Applied Themes*.
