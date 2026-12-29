# Browsing, search and layered navigation

As a shopper
I want to find products by browsing, searching and filtering
So that I can reach the product I need without native Luma JavaScript

## when-browsing-a-category
Given a category with more products than fit on one page
When I change the sorting, direction, view mode or page size
Then the listing reloads with that setting, keeps my filters and starts at the first page

## when-filtering-with-layered-navigation
Given a category with filters
When I open or close a filter with the mouse, Enter or Space
Then its options are shown or hidden and the expanded state is announced
And choosing an option or swatch reloads the filtered listing

## when-typing-a-search-term
Given the header search field
When I type at least the configured minimum number of characters
Then matching search terms are offered as suggestions
And submitting the form shows the results of the current store view

## when-opening-a-cached-search-result
Given a search result page served from full page cache
When the page loads
Then the search term is counted once

## when-adding-from-a-listing
Given a product tile
When I press Add to Cart
Then the product is added, or the product page opens when options still have to be chosen

## when-choosing-listing-swatches
Given a configurable product tile with swatches
When I choose all options
Then the tile shows the image and price of that variant
And Add to Cart adds exactly that variant

## when-opening-a-product-from-a-category
Given I came from a category listed in the menu
When the product page loads
Then the breadcrumbs show that category trail between Home and the product

## when-returning-to-recently-viewed-or-compared-products
Given a page with a recently viewed or recently compared widget
When I have viewed or compared products before
Then they are listed newest first with the price of the current store
And the widget stays hidden without history

## when-choosing-swatches-in-a-product-widget
Given a CMS products widget with a configurable product
When I choose all options and add to cart
Then exactly that variant is added

## when-filtering-on-a-small-screen
Given a category page on a phone
When I choose Shop By
Then the filters open, and Escape closes them
And I can expand the applied filters to remove them
