import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { connect } from './_db.mjs'

const pool = connect()
try {
  await migrate(drizzle(pool), { migrationsFolder: process.env.MIGRATIONS_DIR ?? './server/db/migrations' })
  console.log('Migrations applied.')
}
finally {
  await pool.end()
}
