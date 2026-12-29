# Wishlist and compare links use the data-post delegation only

- Date: 2026-12-30
- Status: Accepted

## Context
Category pages bound wishlist and compare links twice: per element, through a `data-js-component` marker added by the `AddJsComponents` observer, and through the delegated `data-post` handler that is loaded on every page. The core templates already render `data-post`.

## Decision
The delegated `data-post` handler is the only binding. The per-element templates, their layout handle, the `AddJsComponents` observer and its `componentDefinitions` argument are removed.

## Consequences
- **BREAKING:** `Observer\AddJsComponents` and its dependency injection argument are removed, and blocks no longer receive a `data-js-component` attribute.
- The `loki_theme_catalog_category_view` layout handle is removed.
- Custom code that needs its own binding on these links can select them by `data-post`.
