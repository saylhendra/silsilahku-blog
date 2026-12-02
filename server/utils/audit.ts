import type { Db } from './db'

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export async function writeAudit(
  db: Db | Tx,
  entry: { userId: string | null, entity: string, entityId: string | null, action: string, before?: unknown, after?: unknown },
) {
  await db.insert(schema.auditLog).values({
    userId: entry.userId,
    entity: entry.entity,
    entityId: entry.entityId,
    action: entry.action,
    before: entry.before ?? null,
    after: entry.after ?? null,
  })
}
