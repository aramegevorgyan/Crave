import * as c from 'aws-cdk-lib'
import {
  aws_amplify as amplify,
  aws_s3 as s3,
  aws_cognito as cog,
  aws_dynamodb as dynamo,
  aws_logs as logs,
  aws_lambda as lambda,
  aws_iam as iam,
  aws_apigatewayv2 as api,
  aws_cloudwatch as cw,
  aws_budgets as budgets,
} from 'aws-cdk-lib'
import { writeFileSync, mkdirSync } from 'node:fs'
const stage = process.env.STAGE || 'dev'
if (!['dev', 'prod'].includes(stage)) throw Error('Use dev or prod')
const app = new c.App({ analyticsReporting: false })
const stack = (name: string) =>
  new c.Stack(app, 'Crave-' + stage + '-' + name, {
    synthesizer: new c.BootstraplessSynthesizer(),
    terminationProtection: stage === 'prod',
  })
const front = stack('Hosting'),
  back = stack('Service')
const param = (name: string) => new c.CfnParameter(back, name, { type: 'String' }).valueAsString
const out = (s: c.Stack, name: string, value: string) => new c.CfnOutput(s, name, { value })
const bucket = new s3.Bucket(front, 'Assets', {
  blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
  encryption: s3.BucketEncryption.S3_MANAGED,
  enforceSSL: true,
  objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
  lifecycleRules: [{ prefix: 'releases/', expiration: c.Duration.days(30) }],
  removalPolicy: c.RemovalPolicy.RETAIN,
})
const site = new amplify.CfnApp(front, 'Web', {
  name: 'crave-' + stage,
  platform: 'WEB',
  customHeaders: JSON.stringify({
    customHeaders: [
      {
        pattern: '**/*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://*.execute-api." +
              c.Aws.REGION +
              '.amazonaws.com https://cognito-idp.' +
              c.Aws.REGION +
              '.amazonaws.com; frame-src https://www.openstreetmap.org',
          },
        ],
      },
    ],
  }),
})
new amplify.CfnBranch(front, 'Branch', {
  appId: site.attrAppId,
  branchName: stage,
  enableAutoBuild: false,
})
out(front, 'AssetBucket', bucket.bucketName)
out(front, 'AppId', site.attrAppId)
out(front, 'Origin', 'https://' + stage + '.' + site.attrDefaultDomain)
const pool = new cog.UserPool(back, 'Users', {
  selfSignUpEnabled: true,
  signInAliases: { email: true },
  autoVerify: { email: true },
  accountRecovery: cog.AccountRecovery.EMAIL_ONLY,
  featurePlan: cog.FeaturePlan.LITE,
  passwordPolicy: {
    minLength: 10,
    requireDigits: true,
    requireLowercase: true,
    requireUppercase: true,
    requireSymbols: false,
  },
  removalPolicy: c.RemovalPolicy.RETAIN,
})
const client = pool.addClient('Browser', {
  generateSecret: false,
  authFlows: { userSrp: true },
  preventUserExistenceErrors: true,
  accessTokenValidity: c.Duration.minutes(30),
  refreshTokenValidity: c.Duration.days(1),
  enableTokenRevocation: true,
})
for (const name of ['admin', 'manager-r0'])
  new cog.CfnUserPoolGroup(back, name, { userPoolId: pool.userPoolId, groupName: name })
const table = new dynamo.Table(back, 'Data', {
  partitionKey: { name: 'pk', type: dynamo.AttributeType.STRING },
  sortKey: { name: 'sk', type: dynamo.AttributeType.STRING },
  billingMode: dynamo.BillingMode.PAY_PER_REQUEST,
  maxReadRequestUnits: 30,
  maxWriteRequestUnits: 40,
  timeToLiveAttribute: 'ttl',
  pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: stage === 'prod' },
  removalPolicy: c.RemovalPolicy.RETAIN,
  encryption: dynamo.TableEncryption.DEFAULT,
})
const log = new logs.LogGroup(back, 'Logs', {
  retention: logs.RetentionDays.ONE_WEEK,
  removalPolicy: c.RemovalPolicy.DESTROY,
})
const role = new iam.Role(back, 'FunctionRole', {
  assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
})
role.addToPolicy(
  new iam.PolicyStatement({
    actions: ['logs:CreateLogStream', 'logs:PutLogEvents'],
    resources: [log.logGroupArn + ':*', log.logGroupArn],
  })
)
role.addToPolicy(
  new iam.PolicyStatement({
    actions: [
      'dynamodb:GetItem',
      'dynamodb:Query',
      'dynamodb:PutItem',
      'dynamodb:UpdateItem',
      'dynamodb:DeleteItem',
      'dynamodb:ConditionCheckItem',
    ],
    resources: [table.tableArn],
  })
)
const fn = new lambda.CfnFunction(back, 'Handler', {
  role: role.roleArn,
  code: { s3Bucket: param('AssetBucket'), s3Key: param('Release') },
  runtime: 'nodejs24.x',
  handler: 'index.handler',
  memorySize: 256,
  timeout: 12,
  architectures: ['arm64'],
  loggingConfig: { logGroup: log.logGroupName },
  environment: {
    variables: { TABLE: table.tableName, POOL: pool.userPoolId, CLIENT: client.userPoolClientId },
  },
})
const http = new api.CfnApi(back, 'HttpApi', {
  protocolType: 'HTTP',
  name: 'crave-' + stage,
  corsConfiguration: {
    allowHeaders: ['content-type', 'x-guest', 'authorization'],
    allowOrigins: [param('Origin')],
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    maxAge: 600,
  },
})
const route = new api.CfnIntegration(back, 'Backend', {
  apiId: http.ref,
  integrationType: 'AWS_PROXY',
  integrationUri: fn.attrArn,
  payloadFormatVersion: '2.0',
})
new api.CfnRoute(back, 'Route', {
  apiId: http.ref,
  routeKey: '$default',
  target: 'integrations/' + route.ref,
})
new api.CfnStage(back, 'DefaultStage', {
  apiId: http.ref,
  stageName: '$default',
  autoDeploy: true,
  defaultRouteSettings: { throttlingRateLimit: 5, throttlingBurstLimit: 15 },
})
new lambda.CfnPermission(back, 'Invoke', {
  action: 'lambda:InvokeFunction',
  functionName: fn.ref,
  principal: 'apigateway.amazonaws.com',
  sourceArn:
    'arn:' +
    c.Aws.PARTITION +
    ':execute-api:' +
    c.Aws.REGION +
    ':' +
    c.Aws.ACCOUNT_ID +
    ':' +
    http.ref +
    '/*',
})
new cw.Alarm(back, 'ErrorAlarm', {
  metric: new cw.Metric({
    namespace: 'AWS/Lambda',
    metricName: 'Errors',
    dimensionsMap: { FunctionName: fn.ref },
    statistic: 'Sum',
    period: c.Duration.minutes(5),
  }),
  threshold: 3,
  evaluationPeriods: 1,
  treatMissingData: cw.TreatMissingData.NOT_BREACHING,
})
if (process.env.BUDGET_EMAIL)
  new budgets.CfnBudget(back, 'Budget', {
    budget: {
      budgetType: 'COST',
      timeUnit: 'MONTHLY',
      budgetLimit: { amount: Number(process.env.BUDGET_USD || 5), unit: 'USD' },
    },
    notificationsWithSubscribers: [
      {
        notification: {
          comparisonOperator: 'GREATER_THAN',
          notificationType: 'ACTUAL',
          threshold: 80,
          thresholdType: 'PERCENTAGE',
        },
        subscribers: [{ subscriptionType: 'EMAIL', address: process.env.BUDGET_EMAIL }],
      },
    ],
  })
out(back, 'Api', http.attrApiEndpoint)
out(back, 'Pool', pool.userPoolId)
out(back, 'Client', client.userPoolClientId)
mkdirSync('build', { recursive: true })
const assembly = app.synth()
for (const s of [front, back]) {
  const t = assembly.getStackArtifact(s.artifactId).template
  writeFileSync('build/' + s.stackName + '.json', JSON.stringify(t, null, 2))
  console.log(
    s.stackName,
    Object.values<any>(t.Resources)
      .map((v) => v.Type.replace('AWS::', ''))
      .join(', ')
  )
}
