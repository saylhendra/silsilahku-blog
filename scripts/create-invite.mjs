// Creates a single-use invite link. Use it once to create the first admin:
//   node scripts/create-invite.mjs --role admin --note "Pengelola utama"
// A member invite needs the tree it gives access to:
//   node scripts/create-invite.mjs --role member --family <slug>
import { createHash, randomBytes } from 'node:crypto'
import { arg, connect } from './_db.mjs'

const role = arg('role', 'member')
if (!['admin', 'member'].includes(role)) {
  console.error('--role must be admin or member')
  process.exit(1)
}
const family = arg('family', null)
if (role === 'member' && !family) {
  console.error('A member invite needs --family <slug>')
  process.exit(1)
}
const days = Number(arg('days', '3'))
const note = arg('note', null)
const token = randomBytes(24).toString('base64url')
const tokenHash = createHash('sha256').update(token).digest('hex')

const pool = connect()
try {
  const found = role === 'member' ? (await pool.query('select id from families where slug = $1', [family])).rows[0] : null
  if (role === 'member' && !found) throw new Error(`Family "${family}" not found`)
  await pool.query(
    `insert into invites (token_hash, role, note, expires_at, family_id) values ($1, $2, $3, now() + ($4 || ' days')::interval, $5)`,
    [tokenHash, role, note, String(days), found?.id ?? null],
  )
  const base = process.env.APP_BASE_URL ?? 'http://localhost:3000'
  console.log(`Invite (${role}, valid ${days} days, single use). Share it privately:`)
  console.log(`${base}/daftar?token=${token}`)
}
finally {
  await pool.end()
}
