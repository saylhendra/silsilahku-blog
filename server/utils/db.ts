import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as schema from '../db/schema'

export type Db = NodePgDatabase<typeof schema>

let pool: pg.Pool | undefined
let db: Db | undefined

/** Shared connection pool. The URL comes from NUXT_DATABASE_URL. */
export function useDb(): Db {
  if (db) return db
  const { databaseUrl } = useRuntimeConfig()
  if (!databaseUrl) {
    throw createError({ status: 500, message: 'Database is not configured' })
  }
  pool = new pg.Pool({ connectionString: databaseUrl, max: 10, idleTimeoutMillis: 30_000 })
  pool.on('error', err => console.error('[db] idle client error:', err.message))
  db = drizzle(pool, { schema })
  return db
}

export { schema }
