# Minicart item details and actions without legacy JavaScript

## Status
Accepted

## Context
The replacement minicart only listed product names and quantities. Core also shows the image, price, options, subtotal, edit and remove.

## Decision
Render the details from the `cart` private section. Removal posts to the core `checkout/cart/delete` controller with the form key, and edit links to the item configuration page. The price and subtotal strings are inserted as the server formatted markup, as core does, so tax and fixed product tax display settings keep working. Option values are shown as plain text.

## Consequences
Removing an item reloads the page. Links inside file option values are not clickable in the minicart.
