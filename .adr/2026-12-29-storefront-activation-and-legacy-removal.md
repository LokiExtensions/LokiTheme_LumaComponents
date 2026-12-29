# Single activation gate and in-place legacy binding removal

- Date: 2026-12-29
- Status: Accepted

## Context
Removing RequireJS, stripping legacy bindings and adding replacements used separate conditions, so a storefront could lose its loader without getting a replacement. Legacy bindings were stripped with regular expressions that could cross script boundaries, and stripping depended on a route allowlist.

## Decision
All observers ask one gate, `ActivationConfig`. It is active when the current theme is configured, every module in `ReplacementConfig::REQUIRED_MODULES` is enabled, and every feature in `ReplacementConfig::REQUIRED_FEATURES` lists a replacement in `etc/frontend/di.xml`. A unit test verifies that the listed files exist.

Block HTML is edited in place by a single-pass tokenizer. Only `data-bind` and `data-mage-init` attributes, Knockout comments, `text/x-magento-init` scripts and inline JavaScript starting with a RequireJS call are removed. All other bytes are kept, including templates, JSON, table and list fragments and Alpine shorthand attributes. An HTML parser round trip was rejected because it rewrites unrelated markup.

## Consequences
- **BREAKING:** `Config\RequestConfig` and its `allowedRoutes` argument are removed. The activation applies to all routes of a configured theme. Dependency injection configuration for that class has no effect and can be deleted.
- **BREAKING:** The `patterns` argument of `RemoveLegacyHtmlBindings` is removed.
- A required feature without a listed replacement, or a disabled required module, leaves the native storefront unchanged.
- The inventory declares replacements; it does not prove their behavior, which needs browser tests.
- Scripts that call RequireJS after other statements are kept and must be replaced by templates.
