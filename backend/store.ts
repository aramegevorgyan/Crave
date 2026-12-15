import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb'
import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'
export class Conflict extends Error {}
export type Row = { pk: string; sk: string; v: number; data: any; ttl?: number }
export const row = (pk: string, sk: string, data: any, ttl?: number): Row => ({
  pk,
  sk,
  data,
  v: 0,
  ttl,
})
export type Change = Row & { remove?: boolean; check?: boolean }
export interface Store {
  read(pk: string, sk: string): Promise<Row | undefined>
  list(pk: string): Promise<Row[]>
  commit(...rows: Change[]): Promise<void>
}
const live = (r: Row | undefined) => !!r && (!r.ttl || r.ttl > Date.now() / 1000)
export class Local implements Store {
  records: Record<string, Row> = {}
  constructor(private file?: string) {
    if (file && existsSync(file)) this.records = JSON.parse(readFileSync(file, 'utf8'))
  }
  async read(pk: string, sk: string) {
    const r = this.records[pk + '|' + sk]
    return live(r) ? structuredClone(r) : undefined
  }
  async list(pk: string) {
    return structuredClone(Object.values(this.records).filter((r) => r.pk === pk && live(r)))
  }
  async commit(...changes: Change[]) {
    const copy = { ...this.records }
    for (const { remove, check, ...r } of changes) {
      const k = r.pk + '|' + r.sk
      if ((live(copy[k]) ? copy[k].v : 0) !== r.v) throw new Conflict()
      if (check) continue
      if (remove) delete copy[k]
      else copy[k] = structuredClone({ ...r, v: r.v + 1 })
    }
    for (const key in copy) if (!live(copy[key])) delete copy[key]
    if (this.file) {
      mkdirSync('.local', { recursive: true })
      writeFileSync(this.file + '.tmp', JSON.stringify(copy), { mode: 0o600 })
      renameSync(this.file + '.tmp', this.file)
    }
    this.records = copy
  }
}
export class Dynamo implements Store {
  client = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
    marshallOptions: { removeUndefinedValues: true },
  })
  constructor(private TableName: string) {}
  async read(pk: string, sk: string) {
    const r = (
      await this.client.send(
        new GetCommand({ TableName: this.TableName, Key: { pk, sk }, ConsistentRead: true })
      )
    ).Item as Row | undefined
    return live(r) ? r : undefined
  }
  async list(pk: string) {
    const rows: Row[] = []
    let cursor: Record<string, any> | undefined
    do {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.TableName,
          KeyConditionExpression: 'pk = :pk',
          ExpressionAttributeValues: { ':pk': pk },
          ConsistentRead: true,
          ExclusiveStartKey: cursor,
        })
      )
      rows.push(...((result.Items || []) as Row[]))
      cursor = result.LastEvaluatedKey
    } while (cursor)
    return rows.filter(live)
  }
  async commit(...changes: Change[]) {
    try {
      await this.client.send(
        new TransactWriteCommand({
          TransactItems: changes.map(({ remove, check, ...r }) => {
            const Key = { pk: r.pk, sk: r.sk },
              config = {
                TableName: this.TableName,
                ConditionExpression: r.v ? 'v = :v' : 'attribute_not_exists(pk) OR #expiry <= :now',
                ExpressionAttributeNames: r.v ? undefined : { '#expiry': 'ttl' },
                ExpressionAttributeValues: r.v
                  ? { ':v': r.v }
                  : { ':now': Math.floor(Date.now() / 1000) },
              }
            return check
              ? { ConditionCheck: { ...config, Key } }
              : remove
                ? { Delete: { ...config, Key } }
                : { Put: { ...config, Item: { ...r, v: r.v + 1 } } }
          }),
        })
      )
    } catch (e) {
      if (e instanceof Error && e.name === 'TransactionCanceledException') throw new Conflict()
      throw e
    }
  }
}
