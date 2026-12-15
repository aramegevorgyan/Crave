# Verification on 15 December 2026

| Check | Result |
| --- | --- |
| Seed validation | 20 fictional restaurants, 160 menu items parsed successfully |
| Vitest | 20 passed across domain, API integration and Lambda preflight tests |
| Playwright | 10 local journeys passed in 21.2 s with one Chromium worker |
| axe-core | No violations under the selected WCAG A/AA tags on home, cravings, results and chosen-meal screens in the local run |
| TypeScript, ESLint, Next.js export, CDK synthesis | Passed |
| npm audit --omit=dev | Zero reported production vulnerabilities at the time of the check |
| AWS stacks | Hosting and Service deployed in eu-north-1. HTTPS health returned 200 |
| Hosted browser | Home, quick recommendation, selection, sign-in gate and menu API verified. Layout widths equaled 320, 390 and 1366 CSS pixels in those viewports |
| Hosted identity | Temporary customer signed in with Cognito SRP, read profile, replayed booking without duplication, cancelled and deleted account. No email sent |
| Restricted access | Guest /me rejected with 401. Lambda test rejects a local role header. Staff ownership verified with local identities |

The automated browser cases cover an undecided guest, custom budget, vegetarian filtering, replacement, comparison, meal and restaurant details, booking and cancellation, joining a second browser group, voting, the final group selection, manager edits, admin filtering and CSV, permission denial, keyboard-only choice, 320px search, no match, connection failure recovery, and both study conditions with skipped ratings. Unit and integration tests cover strict missing data, scoring, diversification, date validation, concurrent seat requests, ownership, expiry, denied operations, storage failures, event privacy and SUS arithmetic. All study-interface automation used local test data. No human outcomes are reported.

The first hosted browser run exposed a 401 on OPTIONS. API Gateway sent its default route to the signed request handler. An explicit empty preflight response and a regression test resolved it. The deployment now checks the allowed origin before publishing. A separate test assumed a cheaper eligible dish must exist after rejecting the lowest price. It now checks the new constraint and exercises replacement in a fresh session.

## Performance observations

A single headless Chromium page load of the AWS URL on this Linux workstation, unthrottled at 1366 × 900, recorded a 568 ms largest-contentful-paint candidate and 0.00042 cumulative non-input layout shift before resizing. Five sequential live recommendation, refinement and selection requests in the smoke script took 319, 239, 178, 220 and 145 ms to response headers. The same run fetched catalog headers in 670 ms. An earlier cold catalog request took 1.94 s. These are spot observations with variable cache and network state. They do not establish percentile targets. No INP field measurement was taken.

Remaining checks include human screen-reader use, physical devices, higher zoom, slow networks, true simultaneous classroom traffic, real inbox verification and recovery, account-plan quotas, provider integration, backup restoration and an independent security review. No real restaurant transactions were attempted.

A follow-up hosted test at 390 × 844 completed an undecided guest journey with a 3,500 AMD cap and vegetarian requirement, replaced a meal, selected a revised option, then created a group with a second isolated browser, submitted constraints, voted and checked the shared final decision. The live mobile results view had zero violations under the selected axe tags. Run scripts/hosted-journey.mjs with the HTTPS origin to repeat this demonstration. It does not opt into research.
