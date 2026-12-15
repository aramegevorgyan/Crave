# Architecture

```mermaid
flowchart LR
 Browser -->|HTTPS| Amplify[Amplify static Next.js]
 Browser -->|SRP| Cognito
 Browser -->|JSON| Gateway[API Gateway HTTP]
 Gateway --> Lambda[Node 24 ARM Lambda]
 Lambda -->|verified access token| Cognito
 Lambda --> DynamoDB
 Lambda --> CloudWatch
 CDK --> CloudFormation
 CloudFormation --> Gateway
 CloudFormation --> Amplify
 S3[Private S3 releases and approved images] --> Lambda
 Browser -. map on request .-> OSM[OpenStreetMap]
```

The App Router exports a static application. React renders interactive states without a running Next.js server. Public stack outputs are compiled into the client. Lambda bundles the seeded base catalog, applies versioned changes from DynamoDB and runs shared Zod validation and decision logic. The local HTTP adapter uses the same handlers with a single-process atomic JSON file and separate local identities. The deployed handler contains no development role switch.

The CDK program synthesizes two ordinary CloudFormation templates without the usual account-wide CDK bootstrap role. The first hosts static files and private deployment assets. The second owns identity, API, compute, data and monitoring. A versioned S3 key identifies each Lambda release. The web archive contains the approved optimized images.

Geography uses local coordinates. The [AWS coverage table](https://docs.aws.amazon.com/location/latest/developerguide/data-quality.html) lists fair route coverage for Armenia. This build uses a labeled approximation, an embedded map and external walking directions. It does not call Amazon Location. No SES notifications, external restaurant APIs or AI services are enabled. The external adapter in backend/booking.ts requires an authorized HTTPS provider and is disconnected from the demonstration workflow.

See [Next.js static export](https://nextjs.org/docs/app/guides/static-exports), [Lambda runtimes](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html) and [Amplify manual publishing](https://docs.aws.amazon.com/amplify/latest/userguide/manual-deploys.html).
