# Browser tests warm the stylesheets and drop sessions without pending requests

- Date: 2026-12-30
- Status: Accepted

## Context
In developer mode the first request of a store view compiles its stylesheet, which can block rendering for longer than the assertion timeout. Separately, clearing the cookies while the page still had requests in flight let a late response restore the session cookie of the just registered customer. Both made two Playwright tests flaky on a fresh environment. The server rejects a sign in without a reCAPTCHA token before the login controller runs, so neither was a defect of the module.

## Decision
A worker-scoped fixture requests the home page and the stylesheets of both store views before the first test, and `forgetSession()` leaves the page before clearing cookies. Retries stay at zero.

## Consequences
- A fresh environment passes the full suite without retries.
- Specs that need an anonymous visitor after registering use `forgetSession()`.
