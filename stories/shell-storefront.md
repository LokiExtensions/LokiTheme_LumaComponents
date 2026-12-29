%title: Storefront shell without the legacy JavaScript runtime
%status: pending
---

**As a** shopper,
**I want to** use navigation, cart, account, wish list, compare, reviews, newsletter and store or currency switching without the legacy JavaScript runtime,
**So that** I can shop using a keyboard or touch device.

## Acceptance Criteria

### when-opening-navigation
**Given** desktop or mobile navigation
**When** I activate a submenu control and press Escape
**Then** the category link stays navigable and focus returns
**And** closed mobile navigation is inert.

### when-posting-storefront-actions
**Given** a same-origin wishlist, compare, currency, store or cart action
**When** I submit it
**Then** it is posted once with the current form key
**And** foreign-origin data-post actions are rejected.

### when-managing-an-account
**Given** a registration, login, password, account or address form
**When** I submit invalid input
**Then** native validation blocks submission
**And** Magento stays authoritative for password policy, ownership and authentication.

### when-managing-cart
**Given** a private cart section
**When** I open the minicart or cart page
**Then** product names show as text and native cart, coupon and shipping forms work.

### when-private-state-changes
**Given** a section request started before logout, or a second tab
**When** invalidation occurs
**Then** old private data is not restored.

### when-subscribing-or-reviewing
**Given** a newsletter or review form
**When** required values or ratings are missing
**Then** the form is not submitted.

### when-required-input-is-invalid
**Given** a login, registration, account or address form
**When** I submit invalid input
**Then** native validation blocks the submission.

### when-captcha-is-reloaded
**Given** a form with a captcha
**When** I reload the image
**Then** a new image is shown and the answer field is cleared.

### when-address-is-deleted
**Given** an additional address
**When** I delete it and confirm
**Then** it is removed; cancelling keeps it.

### when-session-changes-in-another-tab
**Given** a second tab or a delayed section response
**When** I log out, log in or switch store
**Then** previous private data is not shown again.

### when-contact-form-is-submitted
**Given** the contact page
**When** required fields are empty
**Then** the form is not submitted.

### when-minicart-is-opened
**Given** a filled cart
**When** I open the minicart
**Then** product names show as text and I can update quantities; zero removes an item.

### when-coupon-is-submitted
**Given** the cart page
**When** I apply or cancel a coupon
**Then** Magento updates the totals and shows its message.

### when-shipping-is-estimated
**Given** a non-virtual cart
**When** I estimate with a country, region and postcode
**Then** rates with prices are listed and a selected method is persisted.

### when-proceeding-to-checkout
**Given** a valid cart
**When** I use "Proceed to Checkout"
**Then** Loki Checkout opens.

### when-gift-message-is-saved
**Given** gift messages are enabled
**When** I save or remove an order or item message
**Then** Magento stores the change and a status text is shown.

### when-compare-list-changes
**Given** products in the compare list
**When** I remove one or clear all
**Then** the list and sidebar reflect it.

### when-compared-product-is-bought
**Given** the compare page
**When** I add a saleable product to the cart
**Then** it is added.

### when-comparison-is-printed
**Given** the compare page
**When** I choose "Print This Page"
**Then** the print dialog opens.

### when-submenu-is-toggled
**Given** a category with subcategories
**When** I activate its submenu button and press Escape
**Then** the submenu opens and closes, focus returns, and the category link stays navigable.

### when-mobile-navigation-is-closed
**Given** a narrow viewport
**When** the navigation is closed
**Then** its links are not focusable
**And** resizing to desktop restores access.

### when-email-is-invalid
**Given** the footer form
**When** I submit an invalid email address
**Then** the browser blocks submission.

### when-subscription-is-submitted
**Given** a valid email address
**When** I subscribe
**Then** Magento processes it and shows a message.

### when-reviews-become-visible
**Given** a product page
**When** the reviews tab is opened
**Then** reviews load and pager links replace the list.

### when-review-link-is-used
**Given** the product summary
**When** I follow the review or add-review link
**Then** the reviews tab opens and focus moves to the target.

### when-rating-is-missing
**Given** the review form
**When** I submit without rating, nickname, summary or text
**Then** the review is not submitted.

### when-currency-is-switched
**Given** several currencies
**When** I select another one with keyboard or pointer
**Then** prices and private sections show that currency.

### when-store-is-switched
**Given** several store views
**When** I select another one
**Then** I land on the equivalent page without data from the previous store.

### when-product-is-added
**Given** a product page with selected options
**When** I add it to my wish list
**Then** the options and quantity are stored.

### when-item-is-removed
**Given** a wish list item
**When** I remove it
**Then** it disappears from the page and sidebar.

### when-items-are-moved-to-cart
**Given** wish list items
**When** I add one or all to the cart with edited quantities
**Then** the cart receives those quantities.

### when-wishlist-is-shared
**Given** a wish list
**When** I submit valid recipients
**Then** Magento sends the share email.

## Verification boundaries
Node regressions cover component transitions and template contracts, not rendered Magento routes. Browser acceptance must verify each scenario on the activated storefront, including strict CSP.
