// Creates a family with its root ancestor. Example:
//   node scripts/create-family.mjs --slug mbah-priyo --name "Keluarga Besar Mbah Priyo" \
//     --root "<nama lengkap Mbah Priyo>" --gender L --nickname "Mbah Priyo"
import { arg, connect } from './_db.mjs'

const slug = arg('slug')
const name = arg('name')
const root = arg('root')
const gender = arg('gender', 'L')
const nickname = arg('nickname', null)
if (!slug || !/^[a-z0-9-]{3,60}$/.test(slug) || !name || !root || !['L', 'P'].includes(gender)) {
  console.error('Usage: --slug <a-z0-9-> --name "<family name>" --root "<root full name>" [--gender L|P] [--nickname "..."]')
  process.exit(1)
}

const pool = connect()
const client = await pool.connect()
try {
  await client.query('begin')
  const fam = await client.query('insert into families (slug, name) values ($1, $2) returning id', [slug, name])
  const familyId = fam.rows[0].id
  const person = await client.query(
    'insert into persons (family_id, full_name, nickname, gender) values ($1, $2, $3, $4) returning id',
    [familyId, root, nickname, gender],
  )
  await client.query('update families set root_person_id = $1 where id = $2', [person.rows[0].id, familyId])
  await client.query(
    `insert into audit_log (entity, entity_id, action, after) values ('family', $1, 'create', $2)`,
    [familyId, JSON.stringify({ slug, name })],
  )
  await client.query('commit')
  console.log(`Family "${name}" created at /k/${slug}`)
}
catch (err) {
  await client.query('rollback')
  console.error(err.code === '23505' ? `Slug "${slug}" already exists.` : err.message)
  process.exitCode = 1
}
finally {
  client.release()
  await pool.end()
}
