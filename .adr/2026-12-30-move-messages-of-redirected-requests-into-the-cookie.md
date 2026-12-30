# Move the messages of redirected requests into the cookie

## Status
Accepted

## Context
Loading the `messages` section removes the messages from the session. Core moves them into the `mage-messages` cookie only when a controller returns a result object. A redirect set on the response, such as a rejected CAPTCHA, leaves them in the session. A section request that is waiting for the session lock then reads them before the next page is rendered, and its response goes to the page that is being left, so the message is never shown.

## Decision
While the replacement is active, an observer on `controller_front_send_response_before` moves pending session messages into the cookie for every redirect, using core's `MessagePlugin`. This happens while the session is still locked.

Holding form submissions in the browser until section requests finished was rejected: it delayed every submission, and navigating away during the delay dropped the post.

## Consequences
Messages survive redirects regardless of which script loads sections. The observer relies on the public `afterRenderResult` method of a core plugin.

## Failure handling
When the cookie cannot be written, for example because the messages are too large for it, the error is logged, the messages are put back into the session and the redirect is still sent.
