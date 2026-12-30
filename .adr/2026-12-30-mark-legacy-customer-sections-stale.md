# Mark legacy customer sections stale

Date: 2026-12-30

## Status

Accepted

## Context

Some pages of an activated store keep the legacy Luma scripts. Those scripts cache private sections in local storage and reload them only when told to. A replaced page that changes the cart, for example, left the legacy cache untouched, so a following legacy page showed the old content.

The other direction needs no change: replaced pages drop their cache when the private content cookies change.

## Decision

Whenever a replaced page invalidates private sections, it also lists them in `mage-cache-storage-section-invalidation`, the key the legacy scripts read on page load. The `messages` section is left out, because messages travel in the cookie. The legacy section cache itself is not edited.

## Consequences

The next legacy page reloads the listed sections.
