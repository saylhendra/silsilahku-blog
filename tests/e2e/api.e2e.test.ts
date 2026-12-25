import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import type { FamilyPayload, PrivatePerson } from '../../shared/types/family'
import { BASE, createClient, createInvite, SLUG } from './harness'

const email = `e2e-${randomUUID().slice(0, 8)}@example.test`
const password = `e2e-${randomUUID()}`
const call = createClient()

const anon = { auth: false } as const
let fam: FamilyPayload
const idOf = (name: string) => fam.persons.find(p => p.fullName === name)!.id

beforeAll(async () => {
  const health = await call('/api/health', anon)
  if (health.status !== 200) throw new Error(`Server not ready at ${BASE}`)
  fam = (await call(`/api/v1/families/${SLUG}`, anon)).data
  if (!fam?.family) throw new Error('Seed missing: run npm run db:seed')
})

describe('anonymous visitor', () => {
  it('sees names and links but no private fields', () => {
    expect(fam.detailed).toBe(false)
    expect(fam.persons[0]).not.toHaveProperty('birthDate')
    expect(fam.persons[0]).not.toHaveProperty('updatedAt')
    expect(fam.persons[0]).not.toHaveProperty('bio')
    expect(fam.persons[0]).toHaveProperty('hasPhoto')
    expect(fam.persons[0]).toHaveProperty('photoVersion')
    expect(fam.persons[0]).toHaveProperty('ageYears')
    expect(fam.persons[0]).not.toHaveProperty('deathDate')
    expect(fam.persons[0]).not.toHaveProperty('birthPlace')
    expect(fam.marriages[0]).not.toHaveProperty('status')
  })

  it('can read photos but cannot write, upload photos or read the audit log', async () => {
    expect((await call(`/api/v1/families/${SLUG}/persons`, { ...anon, method: 'POST', json: { fullName: 'X Y', gender: 'L' } })).status).toBe(401)
    // Photos are public (D3); the seed root may have no photo, so 404 is fine.
    expect([200, 404]).toContain((await call(`/api/v1/persons/${fam.family.rootPersonId}/photo`, anon)).status)
    const malformed = (await call('/api/v1/persons/not-a-uuid/photo', anon)).status
    expect(malformed >= 400 && malformed < 500).toBe(true)
    expect(malformed).not.toBe(401)
    expect((await call('/api/v1/persons/00000000-0000-4000-8000-000000000000/photo', anon)).status).toBe(404)
    expect((await call(`/api/v1/persons/${fam.family.rootPersonId}/photo`, { ...anon, method: 'POST' })).status).toBe(401)
    expect((await call('/api/v1/admin/audit', anon)).status).toBe(401)
  })

  it('is blocked without a same-origin header', async () => {
    expect((await call('/api/v1/auth/login', { ...anon, method: 'POST', origin: null, json: {} })).status).toBe(403)
    expect((await call('/api/v1/auth/login', { ...anon, method: 'POST', origin: 'https://evil.example', json: {} })).status).toBe(403)
  })

  it('gets noindex and security headers on pages', async () => {
    const res = await call(`/k/${SLUG}`, anon)
    expect(res.status).toBe(200)
    expect(res.headers.get('x-robots-tag')).toContain('noindex')
    expect(res.headers.get('x-frame-options')).toBe('DENY')
    expect(String(res.data)).toContain('Sastro Contoh')
    expect(String(res.data)).not.toContain('1920-03-01')
  })
})

describe('invite and member flows', () => {
  it('registers once with an invite and rejects reuse', async () => {
    const token = createInvite('admin')
    const first = await call('/api/v1/auth/register', { method: 'POST', json: { token, name: 'Admin E2E', email, password } })
    expect(first.status).toBe(200)
    const reuse = await call('/api/v1/auth/register', { auth: false, method: 'POST', json: { token, name: 'Lain', email: `x-${email}`, password } })
    expect(reuse.status).toBe(400)
  })

  it('sees private fields after login', async () => {
    const res = await call(`/api/v1/families/${SLUG}`)
    expect(res.data.detailed).toBe(true)
    const root = res.data.persons.find((p: PrivatePerson) => p.id === res.data.family.rootPersonId)
    expect(root.birthDate).toBe('1920-03-01')
  })

  it('creates a child, a spouse with marriage, and enforces data rules', async () => {
    const root = fam.family.rootPersonId!
    const wife = idOf('Painem Contoh')
    const child = await call(`/api/v1/families/${SLUG}/persons`, { method: 'POST', json: { fullName: 'Anak E2E', gender: 'P', fatherId: root, motherId: wife } })
    expect(child.status).toBe(201)
    const childId = child.data.data.id

    expect((await call(`/api/v1/families/${SLUG}/persons`, { method: 'POST', json: { fullName: 'Salah', gender: 'L', fatherId: wife } })).status).toBe(422)
    expect((await call(`/api/v1/persons/${root}`, { method: 'PATCH', json: { fatherId: childId } })).status).toBe(422)
    expect((await call(`/api/v1/persons/${root}`, { method: 'PATCH', json: { fatherId: root } })).status).toBe(422)
    expect((await call(`/api/v1/persons/${root}`, { method: 'PATCH', json: { gender: 'P' } })).status).toBe(422)
    expect((await call(`/api/v1/persons/${idOf('Zahra Fiktif')}`, { method: 'PATCH', json: { deathPlace: 'X' } })).status).toBe(422)

    const patched = await call(`/api/v1/persons/${root}`, { method: 'PATCH', json: { nickname: 'Mbah Sastro' } })
    expect(patched.data.data.isDeceased).toBe(true)

    const spouse = await call(`/api/v1/families/${SLUG}/persons`, { method: 'POST', json: { fullName: 'Suami E2E', gender: 'L', spouseOfId: childId } })
    expect(spouse.status).toBe(201)
    const dup = await call('/api/v1/marriages', { method: 'POST', json: { husbandId: spouse.data.data.id, wifeId: childId } })
    expect(dup.status).toBe(409)

    expect((await call(`/api/v1/persons/${spouse.data.data.id}`, { method: 'DELETE' })).status).toBe(200)
    expect((await call(`/api/v1/persons/${root}`, { method: 'DELETE' })).status).toBe(422)
  })

  it('adds a father and a mother to a spouse who married in', async () => {
    const post = (json: unknown) => call(`/api/v1/families/${SLUG}/persons`, { method: 'POST', json })
    const root = fam.family.rootPersonId!
    // A fresh descendant and her husband, so repeated runs do not pile up on seed persons.
    const daughter = (await post({ fullName: 'Putri E2E', gender: 'P', fatherId: root })).data.data.id
    const inLaw = (await post({ fullName: 'Menantu E2E', gender: 'L', spouseOfId: daughter })).data.data.id

    const father = await post({ fullName: 'Ayah Menantu E2E', gender: 'L', childOfId: inLaw })
    expect(father.status).toBe(201)
    // The second parent is also recorded as the spouse of the first one, as the form does.
    const mother = await post({ fullName: 'Ibu Menantu E2E', gender: 'P', childOfId: inLaw, spouseOfId: father.data.data.id })
    expect(mother.status).toBe(201)

    const after = (await call(`/api/v1/families/${SLUG}`)).data as FamilyPayload
    const linked = after.persons.find(x => x.id === inLaw)!
    expect([linked.fatherId, linked.motherId]).toEqual([father.data.data.id, mother.data.data.id])
    expect(after.marriages.some(m => m.husbandId === father.data.data.id && m.wifeId === mother.data.data.id)).toBe(true)

    // The slot is taken: a second father is refused and not created.
    expect((await post({ fullName: 'Ayah Kedua E2E', gender: 'L', childOfId: inLaw })).status).toBe(409)
    // Unknown child; and a loop: the new parent may not be the child's own child.
    expect((await post({ fullName: 'Tanpa Anak E2E', gender: 'L', childOfId: randomUUID() })).status).toBe(404)
    const lone = (await post({ fullName: 'Sendiri E2E', gender: 'L' })).data.data.id
    expect((await post({ fullName: 'Lingkar E2E', gender: 'L', fatherId: lone, childOfId: lone })).status).toBe(422)
    // Every refused request rolled back: no person was created.
    const names = ((await call(`/api/v1/families/${SLUG}`)).data as FamilyPayload).persons.map(x => x.fullName)
    expect(names.filter(n => ['Ayah Kedua E2E', 'Tanpa Anak E2E', 'Lingkar E2E'].includes(n))).toEqual([])
    // Only members may link parents.
    expect((await call(`/api/v1/families/${SLUG}/persons`, { method: 'POST', json: { fullName: 'Anon', gender: 'L', childOfId: inLaw }, auth: false })).status).toBe(401)
  })

  it('starts another tree from an in-law family, moves its root up and keeps the people shared', async () => {
    const post = (path: string, json: unknown, opts = {}) => call(path, { method: 'POST', json, ...opts })
    const tag = randomUUID().slice(0, 8)
    const person = async (json: object) => (await post(`/api/v1/families/${SLUG}/persons`, json)).data.data.id as string
    const daughter = await person({ fullName: 'Putri Pohon E2E', gender: 'P', fatherId: fam.family.rootPersonId })
    const husband = await person({ fullName: 'Menantu Pohon E2E', gender: 'L', spouseOfId: daughter })
    const father = await person({ fullName: 'Besan Pohon E2E', gender: 'L', childOfId: husband })

    const body = { name: `Bani E2E ${tag}`, rootPersonId: father }
    expect((await post('/api/v1/families', body, anon)).status).toBe(401)
    const created = await post('/api/v1/families', body)
    expect(created.status).toBe(201)
    const slug = created.data.data.slug
    expect(slug).toBe(`bani-e2e-${tag}`)
    // One tree per root, one tree per link name.
    expect((await post('/api/v1/families', { ...body, name: `Lain ${tag}` })).status).toBe(409)
    expect((await post('/api/v1/families', { ...body, rootPersonId: husband })).status).toBe(409)

    // Adding through the new tree lands in the shared people, visible from both trees.
    const elder = (await post(`/api/v1/families/${slug}/persons`, { fullName: 'Leluhur Pohon E2E', gender: 'L', childOfId: father })).data.data.id
    expect((await call(`/api/v1/families/${slug}`, { method: 'PATCH', json: { rootPersonId: elder } })).status).toBe(200)
    const tree = (await call(`/api/v1/families/${slug}`)).data as FamilyPayload
    const main = (await call(`/api/v1/families/${SLUG}`)).data as FamilyPayload
    expect(tree.family.rootPersonId).toBe(elder)
    expect(tree.persons.length).toBe(main.persons.length)
    expect(main.family.rootPersonId).toBe(fam.family.rootPersonId)
    expect(main.trees[0]).toMatchObject({ slug: SLUG, isMain: true })
    expect(main.trees).toContainEqual({ slug, name: body.name, rootPersonId: elder, isMain: false })
    expect((await call(`/api/v1/persons/${elder}`, { method: 'DELETE' })).status).toBe(422)
    // elder, father, husband, daughter and the daughter's father.
    const listed = (await call('/api/v1/families', anon)).data.data.find((f: { slug: string }) => f.slug === slug)
    expect(listed.members).toBe(5)
    // The public list shows the ancestor by name and photo only: no dates, age, places or notes.
    expect(listed.root.id).toBe(elder)
    expect(Object.keys(listed.root).sort()).toEqual(['fullName', 'gender', 'hasPhoto', 'id', 'isDeceased', 'nickname', 'photoVersion'])

    // A separate family has its own people, and its root cannot come from another family.
    const separate = await post('/api/v1/families', { name: `Terpisah ${tag}`, root: { fullName: 'Leluhur Terpisah E2E', gender: 'P' } })
    expect(separate.status).toBe(201)
    const other = (await call(`/api/v1/families/${separate.data.data.slug}`)).data as FamilyPayload
    expect(other.persons.map(x => x.id)).toEqual([other.family.rootPersonId])
    expect((await call(`/api/v1/families/${separate.data.data.slug}`, { method: 'PATCH', json: { rootPersonId: husband } })).status).toBe(422)
  })

  it('accepts real images only and serves them to members', async () => {
    const id = idOf('Hamzah Fiktif')
    const upload = (bytes: Uint8Array) => {
      const fd = new FormData()
      fd.append('photo', new Blob([bytes], { type: 'image/png' }), 'x.png')
      return call(`/api/v1/persons/${id}/photo`, { method: 'POST', body: fd })
    }
    expect((await upload(new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0]))).status).toBe(200)
    expect((await upload(new TextEncoder().encode('<svg onload=alert(1)>'))).status).toBe(415)
    const plain = await call(`/api/v1/persons/${id}/photo`)
    expect(plain.status).toBe(200)
    // Only the current version may be kept for long; a plain or old URL can show a new photo later.
    const cacheOf = async (v: string) => (await call(`/api/v1/persons/${id}/photo?v=${v}`)).headers.get('cache-control')
    const { photoVersion } = (await call(`/api/v1/families/${SLUG}`)).data.persons.find((p: { id: string }) => p.id === id)
    expect(plain.headers.get('cache-control')).toBe('private, max-age=3600')
    expect(await cacheOf('000000000000')).toBe('private, max-age=3600')
    expect(await cacheOf(photoVersion)).toBe('private, max-age=2592000, immutable')
  })

  it('paginates search and the audit log with cursors', async () => {
    const p1 = (await call(`/api/v1/families/${SLUG}/search?q=fiktif&limit=3`, anon)).data
    const p2 = (await call(`/api/v1/families/${SLUG}/search?q=fiktif&limit=3&cursor=${p1.nextCursor}`, anon)).data
    expect(p1.data).toHaveLength(3)
    const ids = new Set(p1.data.map((x: { id: string }) => x.id))
    expect(p2.data.some((x: { id: string }) => ids.has(x.id))).toBe(false)
    expect((await call(`/api/v1/families/${SLUG}/search?q=%25`, anon)).data.data).toHaveLength(0)

    const a1 = (await call('/api/v1/admin/audit?limit=2')).data
    expect(a1.data).toHaveLength(2)
    const a2 = (await call(`/api/v1/admin/audit?limit=2&cursor=${a1.nextCursor}`)).data
    expect(a2.data[0].id).not.toBe(a1.data[1].id)
  })
})

describe('login', () => {
  it('rejects a wrong password, rate-limits, and accepts the right one', async () => {
    expect((await call('/api/v1/auth/login', { ...anon, method: 'POST', json: { email, password: 'wrong' } })).status).toBe(401)
    const victim = `rl-${randomUUID().slice(0, 8)}@example.test`
    for (let i = 0; i < 8; i++) await call('/api/v1/auth/login', { ...anon, method: 'POST', json: { email: victim, password: 'x' } })
    expect((await call('/api/v1/auth/login', { ...anon, method: 'POST', json: { email: victim, password: 'x' } })).status).toBe(429)
    expect((await call('/api/v1/auth/login', { ...anon, method: 'POST', json: { email, password } })).status).toBe(200)
  })
})
