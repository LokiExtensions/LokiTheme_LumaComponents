# Product page

As a shopper
I want to inspect and configure a product
So that exactly what I chose ends up in my cart

## when-viewing-the-gallery
Given a product with several images
When I select a thumbnail with the mouse or arrow keys
Then the main image changes and links to the full size image or video
And opening the image shows a fullscreen viewer with previous, next, zoom and close

## when-switching-tabs
Given the product information tabs
When I click a tab, use the arrow keys, or follow the reviews link
Then only the matching panel is shown and the active tab is announced

## when-adding-a-simple-or-virtual-product
Given a saleable simple or virtual product
When I enter an allowed quantity and press Add to Cart
Then that quantity is added
And a quantity below the minimum, above the maximum or outside the increment is refused

## when-adding-a-configurable-product
Given a configurable product with swatch and dropdown attributes
When I choose options
Then only existing combinations stay selectable
And price, tier prices and images follow the chosen variant
And the cart contains that variant

## when-adding-a-grouped-product
Given a grouped product
When all quantities are zero
Then submitting is refused
And entering quantities adds exactly those products

## when-adding-a-bundle-product
Given a bundle product with required and optional selections
When I change selections or quantities
Then the price and the summary follow
And the cart contains those selections and quantities

## when-adding-a-downloadable-product
Given a downloadable product whose links are sold separately
When I select links, or all links
Then the price follows
And submitting without a required link is refused

## when-using-custom-options
Given a product with text, select, radio, checkbox, date, time and file options
When I fill them in and press Add to Cart
Then required options are enforced, prices follow and the chosen values and uploaded file reach the cart

## when-reconfiguring-a-cart-item
Given an item in the cart
When I edit it
Then the previous options are preselected and saving updates that item

## when-adding-related-products
Given related products that can be added directly
When I check some of them, or select all, and add the main product
Then the checked products are added too

## when-the-price-is-hidden-by-minimum-advertised-price
Given a product with a hidden price
When I activate "Click for price"
Then a popup shows the actual price, which closes with Close or Escape

## when-typing-a-limited-text-option
Given a text option with a maximum length
When I type
Then the remaining characters are counted and no more can be entered

## when-editing-a-configured-cart-item
Given a configured product in my cart
When I choose Edit
Then my options and quantity are filled in and I can update the cart

## when-playing-a-product-video
Given a product with a YouTube or Vimeo video
When I open it from the gallery
Then it plays in the viewer and stops when I close the viewer
