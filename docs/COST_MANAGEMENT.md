# Cost controls

The AWS CLI reported a Free account plan on the deployment date. Credits, expiry and service eligibility are account-specific. Neither the estimate nor the alarms guarantee zero cost.

| Component | What drives use | Current choice |
| --- | --- | --- |
| Amplify | Stored assets, transfer and build minutes | Local static build, manual ZIP, default domain |
| Gateway and Lambda | API volume, runtime and memory | HTTP API 5 requests/s steady, burst 15, one 256 MB ARM function, 12 s timeout |
| DynamoDB | Reads, transactional writes, storage, recovery | On demand with 30 read and 40 write request units/s maximum. TTL on transient records. No dev point-in-time recovery |
| Cognito | Active users and email delivery | Lite user pool, no SMS |
| S3 | Storage, uploads, downloads | Private, small WebP assets, release expiry after 30 days |
| CloudWatch | Ingestion, retention, alarms | One error alarm and 7-day Lambda logs |
| Optional services | Mail, live geocoding, model calls | No application SES, Amazon Location or Bedrock calls |

The largest routine expenses to watch are public downloads, repeated catalog loads, group refreshes, events and transactional booking writes. Request limits apply to the whole classroom. They may throttle simultaneous tests. Use small supervised sessions and monitor 429 responses. Keep image sizes small and avoid repeated test deployments.

**Alerts.** The optional CDK budget is account-wide and disabled unless BUDGET_EMAIL is provided. Set BUDGET_USD to a monthly dollar threshold, default 5, and set BUDGET_EMAIL to a verified recipient authorized to receive alerts. Run the backend deployment once. It requests email at 80% actual spend. No recipient was assumed, so no billing alert was configured. The CloudWatch alarm records Lambda errors but has no email action. Budget alerts can be delayed and do not stop usage.

Check the AWS Billing console for remaining Free plan credit, expiry, actual spend and forecasts before each event. See [AWS Free Tier](https://aws.amazon.com/free/), [Amplify pricing](https://aws.amazon.com/amplify/pricing/) and [AWS Budgets](https://aws.amazon.com/aws-cost-management/aws-budgets/). Follow the removal checklist in DEPLOYMENT.md after the course.
