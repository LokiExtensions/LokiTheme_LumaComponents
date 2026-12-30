# PayPal review and billing agreement pages without legacy JavaScript

## Status
Accepted

## Context
After returning from PayPal, core's review page relies on the `orderReview` widget: Place Order is a plain button, the shipping method is saved through AJAX and the forms carry no form key. The coupon form and the billing agreement Cancel button are widgets as well. The storefront also uses speculation rules, which prefetch same-origin links on hover and do not exclude PayPal paths.

## Decision
- Both review routes (Express and Payflow Express) render native POST forms with a form key, and reuse the module's coupon and agreement templates.
- The shipping method is saved with an explicit button. A small script blocks Place Order while the selection is unsaved and prevents a second submission.
- The billing agreement Cancel button becomes a link behind a `<details>` confirmation.
- Links that call PayPal or change state carry `rel="nofollow"` and `do-not-prerender`, so they are never prefetched.

## Consequences
The flow works without RequireJS. Totals change only after the page reloads. Any new GET link with side effects needs the same prefetch guard.
