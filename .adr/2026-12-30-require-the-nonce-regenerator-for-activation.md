# Require the nonce regenerator for activation

Date: 2026-12-30

## Status

Accepted. Supersedes the part of `2026-12-29-strict-csp-companions-and-body-initializer.md` that kept `Yireo_PageCacheCspNonceRegenerator` out of the activation gate.

## Context

The documentation states that the replacement stays inactive unless all companion modules are enabled, including `Yireo_PageCacheCspNonceRegenerator`. The gate did not check this module. The replacement depends on authorised scripts on full page cache hits, which this module provides.

## Decision

`Yireo_PageCacheCspNonceRegenerator` is part of `ReplacementConfig::REQUIRED_MODULES`.

## Consequences

A shop with the module disabled keeps the unmodified Luma storefront.
