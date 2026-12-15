# Crave

**Less deciding. More enjoying.** A Yerevan university project for choosing a meal without scrolling a restaurant feed.

[Open the AWS demonstration](https://dev.dfhw5i5mwaoke.amplifyapp.com) · [Implementation report](DEVELOPMENT_STATUS.md) · [Test evidence](docs/TEST_RESULTS.md)

Try **Help me decide** or **Choose for me** as a guest. A booking requires an account. All venues, prices and bookings are simulations. Use fictional contact details. Use Profile to opt into a study or edit settings.

## Local setup

Install Node.js 24 or a compatible newer version and npm. No AWS configuration is needed locally.

```bash
npm ci
npm run seed
npm run dev
```

Open http://127.0.0.1:3000. The local API listens at 127.0.0.1:4000. From Profile choose **Sign in or register** and pick Customer, Second customer, Restaurant manager or Administrator. The manager controls Apricot & Thyme. Use a second browser context for guest invitations. No passwords are needed locally. Persistent state lives in .local/db.json. The optional seed command regenerates .local/catalog.json without overwriting menu overrides. Restart the API after seeding.

## Checks and AWS

```bash
npm test
npm run typecheck
npm run lint
npx playwright install chromium
npm run e2e
npm run build
npm run synth
```

Run browser tests in an isolated checkout or with disposable local state. They create local demo data. Production builds require the three NEXT_PUBLIC values in .env.example for online actions. The AWS script writes them from stack outputs. It never includes AWS credentials in the browser. To deploy with authorized AWS credentials, review the synthesized templates and run `AWS_REGION=eu-north-1 STAGE=dev npm run deploy`. Review [deployment](docs/DEPLOYMENT.md) and [cost management](docs/COST_MANAGEMENT.md) first.

## Project map

| Path | Responsibility |
| --- | --- |
| apps/web | Next.js, React, responsive CSS, local assets and browser authentication |
| packages | Shared Zod contracts, ranking, refinement and study calculations |
| backend | API, local and Lambda entry points, bookings, transactional storage |
| infrastructure | CDK hosting and API stacks |
| data, scripts | Reproducible catalog, startup, deployment and smoke tests |
| tests | Vitest, Playwright and axe checks |
| docs | Technical and academic evidence |

Read the [architecture](docs/ARCHITECTURE.md), [data model](docs/DATABASE.md), [API contract](docs/API.md), [security](docs/SECURITY.md), [ranking rules](docs/RECOMMENDATION_ENGINE.md), [flows](docs/USER_FLOWS.md), [design system](docs/DESIGN_SYSTEM.md), [HCI evidence](docs/HCI.md) and [evaluation protocol](docs/USABILITY_TESTING.md).
