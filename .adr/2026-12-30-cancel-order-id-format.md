# Send the order ID in the format the installed cancelOrder resolver expects

- Date: 2026-12-30
- Status: Accepted

## Context
The replacement for the order cancellation dialog calls the `cancelOrder` GraphQL mutation. Magento 2.4.7 reads `order_id` as the plain entity ID and rejects an encoded one. Magento 2.4.8 and later decode it with `Magento\Framework\GraphQl\Query\Uid`, as does their own storefront script.

## Decision
The storefront view model inspects the constructor of the installed `CancelOrder` resolver: the ID is encoded when the resolver depends on the `Uid` decoder, and sent plain otherwise. The installed code decides, not the Magento version number, so backports are covered.

## Consequences
- Orders can be cancelled on Magento 2.4.7 as well as on later releases.
- A third-party replacement of the resolver class itself through a DI preference is not inspected.
