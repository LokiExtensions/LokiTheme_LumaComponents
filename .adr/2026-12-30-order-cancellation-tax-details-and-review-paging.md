# Order cancellation, tax details, pager and review paging without legacy JavaScript

## Status
Accepted

## Context
Core drives order cancellation, fixed product tax details and the pager page size with RequireJS widgets, which the replacement removes. Review pages were inserted with `innerHTML` and any same origin link could be loaded.

## Decision
- Order cancellation shows the core reason list in a native `dialog` and calls the core `cancelOrder` GraphQL mutation with the customer session and the current store code.
- Tax details and the pager page size are handled with delegated event listeners.
- Review paging only requests the review list path, removes scripts, event handler attributes and `javascript:` URLs from the response, and moves focus to the list heading.

## Consequences
Order cancellation requires `Magento_OrderCancellationGraphQl` and session authentication for GraphQL, both core defaults.
