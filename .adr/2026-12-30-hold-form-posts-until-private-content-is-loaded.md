# Hold form posts until private content has loaded

## Status
Accepted

## Context
Loading the `messages` section removes the messages from the session. A request that is still running when a form is posted waits for the session lock and then reads the messages of that post, before the next page is rendered. Its response goes to the page that is being left, so the message is never shown. This happens where the controller redirects without a result object, such as a rejected CAPTCHA. `Loki_Base` starts such a request on a first visit, before this module replaces its loader.

## Decision
A same-origin POST submission is held until the running section requests, including those of `Loki_Base`, have settled, for at most five seconds. It is then submitted again with the same submit button. Later submit handlers only see that second submission.

## Consequences
Submitting during the first load of a page can take as long as that request. Forms posted with `form.submit()` are not held. After five seconds a slow request can still consume a message.
