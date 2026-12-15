# Trust and privacy

AWS serves HTTPS. The API has one browser origin and no cookie credentials. The API validates access token signatures, token use, expiration, pool and client, then derives staff privileges from verified group membership. Object ownership is checked again by handlers. A random guest ID is hashed on the server. Protect group links like passwords. They expire in 24 hours. The account-free browser uses per-tab storage. A refresh in the same tab preserves the identity.

Local identities exist only in backend/local.ts. That process binds loopback, rejects production and Lambda and is excluded from the deployment entry point. The public code has no client secret. Never put a credential into NEXT_PUBLIC variables, logs or commits. Rotate a compromised IAM credential immediately. Use short-lived AWS access and separate deploy and runtime roles.

The runtime role permits scoped table access and log writes. S3 blocks public access and requires TLS. Database and bucket encryption are enabled. Approved local image files ship with the release. There is no public file upload. Add restricted presigned uploads, size/type verification, image re-encoding and moderation before offering that feature. No provider tokens are installed.

The CSP blocks framing, third-party scripts and arbitrary network targets. It permits inline scripts for Next.js export and inline styles. React escapes menu text. CSP hashes and tighter endpoint allowlists should precede sensitive production use. API Gateway throttles traffic. The limit is shared and is not a per-person abuse defense.

## Data lifecycle

- Browse without registration. Location is rounded to three decimal places in the browser. Ordinary decisions discard coordinates before persistence. Private group context may retain rounded coordinates until expiry. External map providers receive the selected venue coordinates.
- User-selected profile data is retained until reset or deletion. History is bounded to 50 choices. Simulated bookings expire 90 days after a slot. Enter fictional contacts only.
- Users can cancel future reservations and then delete their account. This clears booking projections, profile and decision records and calls Cognito deletion. Short-lived revocation records prevent access-token replay after deletion. Group entries expire separately. Administrative audit and unlinked feedback have 90-day retention. Expired TTL records can remain physically stored until cleanup.
- Study events contain task and pseudonymous session identifiers, event kind, mode, server time, assignment and optional ratings. Do not send contact, exact location, ingredients or dietary details. No study opt-in is preselected. Treat CSV exports as research data and delete them on the approved schedule.
- Failures log error types only. Operational logs expire after seven days. No access tokens or request bodies are deliberately logged. Configure incident response, independent security review, a research consent protocol and backup tests before real use.
