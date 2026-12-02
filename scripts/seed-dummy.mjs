// Seeds a DEMO family with invented names, for local development only.
// It refuses to run when NODE_ENV=production.
import { connect } from './_db.mjs'

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed dummy data in production.')
  process.exit(1)
}

const SLUG = 'keluarga-contoh'
const pool = connect()
const client = await pool.connect()
try {
  await client.query('begin')
  await client.query('delete from families where slug = $1', [SLUG])
  const fam = await client.query(
    `insert into families (slug, name, description) values ($1, 'Keluarga Contoh (Demo)', 'Data contoh untuk uji coba. Semua nama fiktif.') returning id`,
    [SLUG],
  )
  const familyId = fam.rows[0].id
  const ids = {}
  const add = async (key, fullName, gender, extra = {}) => {
    const r = await client.query(
      `insert into persons (family_id, full_name, nickname, gender, father_id, mother_id, birth_order, birth_date, birth_place, is_deceased, death_date, bio)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,
      [familyId, fullName, extra.nickname ?? null, gender, ids[extra.father] ?? null, ids[extra.mother] ?? null,
        extra.order ?? null, extra.born ?? null, extra.place ?? null, extra.deceased ?? false, extra.died ?? null, extra.bio ?? null],
    )
    ids[key] = r.rows[0].id
  }
  const marry = (h, w, status = 'married') =>
    client.query('insert into marriages (family_id, husband_id, wife_id, status) values ($1,$2,$3,$4)', [familyId, ids[h], ids[w], status])

  await add('root', 'Sastro Contoh', 'L', { nickname: 'Mbah Sastro', born: '1920-03-01', place: 'Kota Contoh', deceased: true, died: '1990-07-12' })
  await add('w1', 'Painem Contoh', 'P', { nickname: 'Mbah Putri', deceased: true })
  await add('w2', 'Sumirah Contoh', 'P', { deceased: true })
  await marry('root', 'w1', 'widowed')
  await marry('root', 'w2')

  const kids1 = [['Ahmad Fiktif', 'L'], ['Siti Fiktif', 'P'], ['Bambang Fiktif', 'L'], ['Ratna Fiktif', 'P']]
  for (const [i, [n, g]] of kids1.entries()) await add(`k${i}`, n, g, { father: 'root', mother: 'w1', order: i + 1, born: `${1945 + i * 3}-01-15` })
  await add('k4', 'Joko Fiktif', 'L', { father: 'root', mother: 'w2', order: 5, born: '1958-06-20' })

  // Spouses from outside the family
  await add('s0', 'Aminah Luar', 'P')
  await add('s1', 'Hadi Luar', 'L')
  await add('s2', 'Wati Luar', 'P')
  await marry('k0', 's0')
  await marry('s1', 'k1')
  await marry('k2', 's2')

  const grand = [
    ['g0', 'Umar Fiktif', 'L', 'k0', 's0'], ['g1', 'Fatimah Fiktif', 'P', 'k0', 's0'], ['g2', 'Yusuf Fiktif', 'L', 'k0', 's0'],
    ['g3', 'Rahmat Luar', 'L', 's1', 'k1'], ['g4', 'Aisyah Luar', 'P', 's1', 'k1'],
    ['g5', 'Dimas Fiktif', 'L', 'k2', 's2'],
  ]
  for (const [i, [key, n, g, f, m]] of grand.entries()) await add(key, n, g, { father: f, mother: m, order: (i % 3) + 1, born: `${1975 + i}-04-10` })

  await add('s3', 'Nur Luar', 'P')
  await marry('g0', 's3')
  await add('c0', 'Zahra Fiktif', 'P', { father: 'g0', mother: 's3', order: 1, born: '2005-09-09', bio: 'Contoh catatan singkat.' })
  await add('c1', 'Hamzah Fiktif', 'L', { father: 'g0', mother: 's3', order: 2, born: '2008-02-02' })

  await client.query('update families set root_person_id = $1 where id = $2', [ids.root, familyId])
  await client.query('commit')
  console.log(`Seeded demo family at /k/${SLUG} (${Object.keys(ids).length} persons).`)
}
catch (err) {
  await client.query('rollback')
  console.error(err.message)
  process.exitCode = 1
}
finally {
  client.release()
  await pool.end()
}
