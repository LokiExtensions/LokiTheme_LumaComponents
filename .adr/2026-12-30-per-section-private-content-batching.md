# Batch private section requests and name invalidated sections

## Status
Accepted

## Context
Requests were deduplicated per joined section list, so one cold tab loaded sections several times. Every targeted invalidation made other tabs discard and reload everything, and a section still loading at that moment was never requested again.

## Decision
- Pending requests are tracked per section, and names requested in the same turn are sent in one request.
- The cross-tab invalidation names its sections; other tabs drop and reload only those.
- A full invalidation reloads the sections the tab holds or is still loading.

## Consequences
A request now starts one microtask after it is asked for. Loki_Base's message store still loads `messages` on its own before the replacement is installed.
