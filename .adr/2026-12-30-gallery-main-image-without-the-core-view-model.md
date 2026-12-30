# Gallery main image on Magento versions without the gallery view model

## Status
Accepted

## Context
`catalog/gallery.phtml` read the main image from the `view_model` argument of the gallery block. Only Magento 2.4.9 sets that view model, so the product page failed with a fatal error on 2.4.8.

## Decision
The template uses the view model when it is present. Otherwise it picks the main image, then the first image, then the placeholder from the block itself, as the core template of 2.4.8 does.

## Consequences
Product pages with and without images render on 2.4.8 and 2.4.9. The `___store` parameter that the 2.4.9 view model appends for store codes in URLs is not added on 2.4.8.
