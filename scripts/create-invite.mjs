// Creates a single-use invite link. Use it once to create the first admin:
//   node scripts/create-invite.mjs --role admin --note "Pengelola utama"
import { createHash, randomBytes } from 'node:crypto'
import { arg, connect } from './_db.mjs'

const role = arg('role', 'member')
if (!['admin', 'member'].includes(role)) {
  console.error('--role must be admin or member')
  process.exit(1)
}
const days = Number(arg('days', '3'))
const note = arg('note', null)
const token = randomBytes(24).toString('base64url')
const tokenHash = createHash('sha256').update(token).digest('hex')

const pool = connect()
try {
  await pool.query(
    `insert into invites (token_hash, role, note, expires_at) values ($1, $2, $3, now() + ($4 || ' days')::interval)`,
    [tokenHash, role, note, String(days)],
  )
  const base = process.env.APP_BASE_URL ?? 'http://localhost:3000'
  console.log(`Invite (${role}, valid ${days} days, single use). Share it privately:`)
  console.log(`${base}/daftar?token=${token}`)
}
finally {
  await pool.end()
}
