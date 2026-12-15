# Crave development status

**15 December 2026** · [Hosted classroom demonstration](https://dev.dfhw5i5mwaoke.amplifyapp.com) · AWS eu-north-1

## Implemented and exercised

- Responsive guest assistant, single quick choice, guided shortlist, editable constraints, explanations, refinement, comparison, meal details, filtering, maps and directions.
- Deterministic scoring, 20 fictional venues and 160 simulated meals. Original AI-generated illustrative imagery is packaged locally.
- Cognito account UI and validated access tokens, local demonstration roles, preferences, favorites, feedback and bounded history.
- Capacity-checked demonstration bookings, partner-style request workflow, cancellations, staff management, admin review, audit trail and data reset.
- Expiring group invitations, private constraints, fairness ranking, votes and owner finalization.
- Opt-in event capture, random AB or BA tasks, post-task questionnaires, SUS, separate dashboards, date filtering and CSV.
- CDK templates, static Next.js deployment, scoped AWS permissions, monitoring, documentation, local persistence, automated tests and CI configuration.

## Boundaries and remaining work

- This is a university demonstration. Venue addresses, data, availability, allergy labels and bookings are fictional. Even partner mode remains simulated. The external booking adapter has not been connected or certified. No real reviews or restaurant partnerships are claimed.
- English is the primary interface. Armenian is available for core home text and navigation only. Some screens use English. Map view highlights the first visible result with a list alternative. Location search accepts the supplied neighborhoods and landmarks. Distances are straight-line estimates. Live routing, SES booking notifications and AI interpretation are disabled.
- Hosted staff require group assignment in Cognito. No permanent staff account was created. Verification and recovery emails were not tested against a real mailbox. The public project uses no production demo-login shortcut.
- Group updates are refreshed by participants. Invitations are capability links. One catalog snapshot and bounded in-memory reporting suit a small course cohort. Partition events by date, tighten anti-abuse controls and add research enrollment validation before a larger trial.
- The study is self-guided. The dashboard measures decisions and booking events. A facilitator should check individual task success, participant eligibility and protocol compliance. No usability target has been proven. Accessibility checks are partial.
- No custom DNS, EC2, NAT gateway or paid AI. The AWS Free account plan is subject to quotas and expiration. Budget email is configurable and currently unset. Git-based hosting is documented but disconnected.

Verification totals are 20 automated unit/integration tests and 10 browser journeys. See [test results](docs/TEST_RESULTS.md) for actual observations, corrections and limitations. Prioritize human accessibility checks, full Armenian copy, pilot research and reviewed real menu data next.
