# Replace the catalog scripts of Luma with server rendered forms and one vanilla script

- Date: 2026-12-29
- Status: Accepted

## Context
The module removes RequireJS, jQuery widgets and Knockout from Luma based themes. Without them, core catalog templates keep their markup but lose behaviour: product options stay empty, related and upsell items stay hidden, product breadcrumbs are empty and the gallery, tabs, swatches and price updates do nothing.

## Decision
- Add to cart and search stay native HTML form submissions. Magento validates them server side. The script only adds client side validation and refreshes the form key.
- All catalog behaviour lives in `view/frontend/web/js/catalog.js`, loaded from the `loki_theme_default` handle. It works on the DOM and needs no inline expressions, so it runs under a strict content security policy.
- Templates are replaced only where the core markup cannot work without the legacy scripts: gallery, configurable options, custom options, date options, bundle options and summary, downloadable links, listing swatches, breadcrumbs, search form and search term logging.
- Swatches are buttons that drive the underlying `<select>` elements, so the submitted data is the same with and without swatches.
- The minimum advertised price template is swapped by an observer on `view_block_abstract_to_html_before`, because price renderers use a separate layout that theme specific handles do not reach. The price is revealed with a `<details>` element instead of a popup.
- Search suggestions use a `<datalist>`, not a custom dropdown.

## Consequences
- Backward compatibility: breaking for themes that customise the replaced core templates of an activated theme.
- Templates and layout: templates in `view/frontend/templates/catalog/` replace the core templates named above.
- Behavior: the gallery has no zoom or fullscreen viewer, minimum advertised price has no popup, and breadcrumbs only show a category trail when the referring page is listed in the menu.

## Upgrade notes
Move theme overrides of the replaced core templates to the templates of this module.
