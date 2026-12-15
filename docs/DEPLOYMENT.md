# AWS deployment and recovery

The active classroom environment is the dev branch in eu-north-1. Its [Amplify URL](https://dev.dfhw5i5mwaoke.amplifyapp.com) uses the default HTTPS certificate. No Route 53, custom domain, EC2, NAT or public S3 website is involved. Only the dev environment was provisioned.

## Rebuild

Use Node 24 or a compatible newer Node, npm, zip, Bash, curl, sha256sum and AWS CLI v2. Supply a least-privilege deployment profile for the intended account. The CloudFormation caller needs access to the services defined in infrastructure/main.ts, including creation and passing of the scoped Lambda role. Never place access keys in the project.

```bash
npm ci
npm run seed
npm test
npm run typecheck
export AWS_REGION=eu-north-1 STAGE=dev
aws sts get-caller-identity
npm run synth
# Inspect build/Crave-dev-Hosting.json and build/Crave-dev-Service.json.
npm run deploy
```

The deploy script creates or updates Hosting, stages the Lambda bundle in private S3, deploys Service, verifies health and cross-origin preflight, generates apps/web/.env.production.local, builds static HTML with two workers and publishes a ZIP via the Amplify API. The website is publicly reachable. No local data, credentials or test identities enter the archive. The AWS SDK loads local credentials through its normal provider chain.

Use `bash scripts/deploy.sh backend` for service changes or `bash scripts/deploy.sh web` for browser-only changes. Verify with `node scripts/smoke.mjs` and `node scripts/check.mjs https://dev.dfhw5i5mwaoke.amplifyapp.com`. The first creates short-lived guest decisions. scripts/auth-smoke.mjs is a separate live test that creates a temporary Cognito customer without sending email, books and cancels a simulated table and removes the account. Run it only against a dedicated test environment with permission to manage users.

The hosting outputs are AppId, Origin and AssetBucket. Service outputs are Api, Pool and Client. NEXT_PUBLIC_API, NEXT_PUBLIC_USER_POOL and NEXT_PUBLIC_CLIENT_ID contain those last three public identifiers. Never prefix secrets with NEXT_PUBLIC. Set STAGE=prod only after an explicit cost and access review. It creates separate stacks and enables paid recovery. The data is still fictional until you implement verified onboarding.

## Staff accounts

Register and verify the intended email through the app. In Cognito, open the User Pool from the Service stack and add that specific user to admin or manager-r0. Sign out and back in so a fresh access token carries the group. The manager group maps to Apricot & Thyme. Other assignments require a manager-rN Cognito group with a valid seeded restaurant ID. Do not assign administrative rights to all registrants. There are no default cloud staff credentials.

An operator can also use the following commands after setting STAFF_EMAIL to their own verified account.

```bash
POOL=$(aws cloudformation describe-stacks --region eu-north-1 --stack-name Crave-dev-Service --query "Stacks[0].Outputs[?OutputKey=='Pool'].OutputValue" --output text)
aws cognito-idp admin-add-user-to-group --region eu-north-1 --user-pool-id "$POOL" --username "$STAFF_EMAIL" --group-name manager-r0
```

Cognito supplies built-in verification and recovery under its email quota. For larger audiences, configure an authorized verified SES identity and adjust the pool's email settings. Booking emails are not sent. External providers require an agreement, a server-only token, schema mapping, idempotency checks and integration tests.

## Optional Git publishing

The active manual deployment has no remote repository connection. For a Git-managed environment, connect an authorized repository through the Amplify console using the Git provider installation, choose the project root, build as a static WEB app with amplify.yml, and set the three public variables as branch variables. Configure the Service Origin parameter for that branch through the infrastructure program before routing traffic. Keep only one publishing pipeline per branch. The GitHub workflow runs verification only.

## Rollback and removal

For the site, redeploy the last successful artifact from Amplify history or run the web deployment script from the previous Git revision. For the API, redeploy the previous revision with the same stage and region. The template points at a content-addressed release. Old S3 releases expire after 30 days. CloudFormation rolls back failed updates unless explicitly disabled. Re-run health, preflight, guest and sign-in tests after recovery.

For a planned shutdown, review and export required research data first. Identify the physical table, user pool and asset bucket in CloudFormation. Delete Service before Hosting. The table, pool and bucket have retention policies and can still incur costs. Independently confirm no data is required before deleting retained resources, including S3 objects. Verify in Billing that no services remain in use.
