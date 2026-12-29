# Single activation gate and in-place legacy binding removal

- Date: 2026-12-29
- Status: Accepted

## Context
Removing RequireJS, stripping legacy bindings and adding replacements used separate conditions, so a storefront could lose its loader without getting a replacement. Legacy bindings were stripped with regular expressions that could cross script boundaries, and stripping depended on a route allowlist.

## Decision
All observers ask one gate, `ActivationConfig`. It is active when the current theme is configured and every module in `ReplacementConfig::REQUIRED_MODULES` is enabled. Replacement files ship with the module, so they are not checked at runtime. A unit test keeps the inventory of files per feature and fails when a listed file is missing or a storefront file is not listed.

Block HTML is edited in place by a single-pass tokenizer. Only `data-bind` and `data-mage-init` attributes, Knockout comments, `text/x-magento-init` scripts and inline JavaScript starting with a RequireJS call are removed. All other bytes are kept, including templates, JSON, table and list fragments and Alpine shorthand attributes. An HTML parser round trip was rejected because it rewrites unrelated markup.

## Consequences
- **BREAKING:** `Config\RequestConfig` and its `allowedRoutes` argument are removed. The activation applies to all routes of a configured theme. Dependency injection configuration for that class has no effect and can be deleted.
- **BREAKING:** The `patterns` argument of `RemoveLegacyHtmlBindings` is removed.
- A disabled required module leaves the native storefront unchanged.
- The test inventory declares replacements; it does not prove their behavior, which needs browser tests.
- A new storefront file has to be added to the test inventory.
- Scripts that call RequireJS after other statements are kept and must be replaced by templates.
- Block HTML is only tokenized when it contains a legacy marker, such as a `data-bind` attribute or a `require(` call.
- The gate result is kept per store and theme for the duration of a request, and observers that only act on named blocks check the name first.
