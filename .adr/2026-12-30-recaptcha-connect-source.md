# Allow the reCAPTCHA client log endpoint in connect-src

## Status
Accepted

## Context
reCAPTCHA sends requests to `https://www.google.com/recaptcha/api2/clr`. Core's reCAPTCHA CSP whitelist has no `connect-src` entry, so the browser blocks these requests under an enforced policy.

## Decision
Add one `connect-src` host source limited to `https://www.google.com/recaptcha/` in `etc/csp_whitelist.xml`. No other directive or host is widened.

## Consequences
Magento reads `csp_whitelist.xml` globally, so the source is also allowed when the Luma replacement is inactive for the current theme.
