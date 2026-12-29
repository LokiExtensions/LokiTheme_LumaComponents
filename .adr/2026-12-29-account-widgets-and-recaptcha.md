# Native replacements for reCAPTCHA, date of birth and password widgets

- Date: 2026-12-29
- Status: Accepted

## Context
Removing the legacy loader also removed the reCAPTCHA component, the date of birth calendar, the password strength indicator and the "Show Password" toggle. With reCAPTCHA enabled, the server rejected every protected form.

## Decision
Core reCAPTCHA and date of birth templates are swapped for module templates. The reCAPTCHA template keeps the core UI configuration, so all captcha types and protected forms are covered by one script, which never submits a protected form without a token. The reCAPTCHA modules stay optional: without them or when a form is not protected, nothing is rendered or loaded.

Date of birth uses a native date input. The value posted to the server keeps the locale format, and the text input stays in place when the stored value cannot be read. A calendar library was rejected as unnecessary.

Password rules are reported through native form validation. Strength is scored by the `zxcvbn` library shipped with `Magento_Customer`, loaded when a password is typed.

## Consequences
- Themes that override the replaced core templates keep their own templates.
- The native date picker follows the browser locale for display.
- reCAPTCHA in checkout and PayPal flows is not covered by this module.
