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
- Templates for the minimum advertised price, listing and widget swatches, and the recently viewed and recently compared widgets are swapped by an observer on `view_block_abstract_to_html_before`, because price and widget renderers use layouts that theme specific handles do not reach.
- The price popup and the fullscreen gallery viewer are native `<dialog>` elements.
- Recently viewed and compared product ids are kept in `localStorage` per origin. Product data is read from the anonymous `products-render-info` REST endpoint of the current store, so no product data is cached in the browser.
- Core widgets put a redirect target in `data-mage-init`. The cleanup observer keeps that one value as `data-loki-redirect`, and the catalog script follows it on click.
- YouTube and Vimeo product videos play in the gallery viewer through their embed URL. Other video URLs keep opening as a link.
- Swatch media responses are kept per page, and recently viewed or compared product data is kept in `sessionStorage` for five minutes.
- Upsell shuffling is not replaced, because only Adobe Commerce target rules enable it.
- Cart and wishlist reconfigure pages include the product layout through an update handle, which adds no `loki_theme_` handle. Their own layout files include the replaced product layout, and the cart page also replaces the update button template and removes the core RequireJS files from its head.
- Search suggestions use a `<datalist>`, not a custom dropdown.

## Consequences
- Backward compatibility: breaking for themes that customise the replaced core templates of an activated theme.
- Templates and layout: templates in `view/frontend/templates/catalog/` replace the core templates named above.
- Behavior: the gallery has no hover magnifier, only a fullscreen viewer with zoom. Recently viewed widgets show image, name and price without add to cart buttons. Breadcrumbs only show a category trail when the referring page is listed in the menu.

## Upgrade notes
Move theme overrides of the replaced core templates to the templates of this module.
