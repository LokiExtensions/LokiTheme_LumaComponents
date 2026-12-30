# Multishipping gift messages without JavaScript

## Status
Accepted

## Context
The core gift message form on the multishipping shipping step keeps its fields hidden until a RequireJS widget opens them, and its "Gift Message" buttons submit the shipping form. The form is created on a separate layout instance, so a layout handle cannot replace its template.

## Decision
The template observer replaces the core template only for the gift message block with checkout type `multishipping_address`, which core uses solely on the multishipping shipping step. The replacement uses native `<details>` elements and keeps the core field names, so the core save logic is unchanged.

## Consequences
No script or CSP entry is needed. Gift wrapping extras that other modules add to the core form are not rendered.
