# Never prefetch links that change state

## Status
Accepted

## Context
`MageOS_ThemeOptimization` adds speculation rules that prefetch same-origin links on hover. Its path exclusions do not cover multishipping address selection, PayPal actions, the persistent "Not you?" link, currency switching or `___store` URLs, so hovering such a link could change the quote, start or cancel a PayPal session, or switch the store.

## Decision
A plugin on the `SpeculationRules` view model adds one case-insensitive selector exclusion for these URL parts while the replacement is active. It replaces the per-link `nofollow` and `do-not-prerender` attributes added for PayPal.

## Consequences
The whole `multishipping` and `paypal` areas are never prefetched. A new GET link with side effects outside these URL parts must be added to the plugin. Installations with compiled interceptors must regenerate the generated code after deployment, as for any new plugin.
