import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import type { FamilyPayload, PersonMatch } from '../../shared/types/family'
import { peopleOfTree } from '../../shared/utils/tree-scope'
import { createClient, createInvite } from './harness'

type Client = ReturnType<typeof createClient>
const tag = randomUUID().slice(0, 8)
const admin = createClient()
const member = createClient()
const PNG = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0, 0x49, 0x45, 0x4E, 0x44, 0, 0, 0, 0])

const post = (c: Client, path: string, json: unknown) => c(path, { method: 'POST', json })
const link = (c: Client, slug: string, json: object) => post(c, `/api/v1/families/${slug}/links`, json)
const family = async (slug: string, c: Client = admin) => (await c(`/api/v1/families/${slug}`)).data as FamilyPayload
const add = async (slug: string, json: object) => (await post(admin, `/api/v1/families/${slug}/persons`, json)).data.data.id as string
const shown = async (slug: string) => {
  const f = await family(slug)
  return peopleOfTree(slug, f.trees, f.persons, f.marriages).map(p => p.fullName).sort()
}
const register = (c: Client, token: string, name: string) =>
  post(c, '/api/v1/auth/register', { token, name, email: `${name.toLowerCase()}-${tag}@example.test`, password: randomUUID() })

/** A separate family of its own: root, son and the son's wife, daughter. */
async function separate(name: string) {
  const slug = (await post(admin, '/api/v1/families', { name: `${name} ${tag}`, root: { fullName: `${name} Kakek`, gender: 'L' } })).data.data.slug as string
  const root = (await family(slug)).family.rootPersonId!
  const son = await add(slug, { fullName: `${name} Putra`, gender: 'L', fatherId: root })
  const daughter = await add(slug, { fullName: `${name} Putri`, gender: 'P', fatherId: root })
  const inLaw = await add(slug, { fullName: `${name} Mantu`, gender: 'L', spouseOfId: daughter })
  const grandchild = await add(slug, { fullName: `${name} Cucu`, gender: 'P', fatherId: inLaw, motherId: daughter })
  return { slug, root, son, daughter, inLaw, grandchild }
}
let a: Awaited<ReturnType<typeof separate>>
let b: Awaited<ReturnType<typeof separate>>

beforeAll(async () => {
  expect((await register(admin, createInvite('admin'), 'Penghubung')).status).toBe(200)
  a = await separate('Alfa')
  b = await separate('Beta')
  expect((await register(member, createInvite('member', a.slug), 'Alfaanggota')).status).toBe(200)
}, 30_000)

describe('linking people already recorded in another family', () => {
  it('finds people in every family for an admin, only in own trees for a member', async () => {
    const find = async (c: Client, q: string, extra = '') => (await c(`/api/v1/people?q=${encodeURIComponent(q)}${extra}`)).data.data as PersonMatch[]
    const hit = (await find(admin, 'beta cucu')).find(m => m.person.id === b.grandchild)!
    expect(hit).toMatchObject({ fatherName: 'Beta Mantu', trees: [`Beta ${tag}`] })
    expect(hit.person).not.toHaveProperty('birthDate')
    expect((await find(admin, 'beta', '&gender=L')).every(m => m.person.gender === 'L')).toBe(true)
    expect(await find(member, 'beta')).toEqual([])
    expect((await find(member, 'alfa cucu')).some(m => m.person.id === a.grandchild)).toBe(true)
    expect((await admin('/api/v1/people?q=a')).status).toBe(422)
    expect((await admin('/api/v1/people?q=beta', { auth: false })).status).toBe(401)
  })

  it('refuses members without access to the other family, and leaves both families apart', async () => {
    expect((await link(member, a.slug, { personId: b.daughter, spouseOfId: a.son })).status).toBe(403)
    expect((await post(createClient(), `/api/v1/families/${a.slug}/links`, { personId: b.daughter, spouseOfId: a.son })).status).toBe(401)
    expect((await family(b.slug)).trees).toHaveLength(1)
  })

  it('adds a son of another family as a child, with his whole branch', async () => {
    const c = await separate('Gama')
    const d = await separate('Delta')
    const fd = new FormData()
    fd.append('photo', new Blob([PNG], { type: 'image/png' }), 'x.png')
    const personPhoto = await admin(`/api/v1/persons/${d.inLaw}/photos`, { method: 'POST', body: fd })
    const gallery = await admin(`/api/v1/families/${d.slug}/photos`, { method: 'POST', body: fd })
    expect([personPhoto.status, gallery.status]).toEqual([201, 201])

    // Delta's son-in-law has no father yet: he turns out to be a son of Gama's root.
    expect((await link(admin, c.slug, { personId: d.inLaw, fatherId: c.root })).status).toBe(200)
    expect(await shown(c.slug)).toEqual(['Delta Cucu', 'Delta Kakek', 'Delta Mantu', 'Delta Putri', 'Gama Cucu', 'Gama Kakek', 'Gama Mantu', 'Gama Putra', 'Gama Putri'])
    expect(await shown(d.slug)).toEqual(['Delta Cucu', 'Delta Kakek', 'Delta Mantu', 'Delta Putra', 'Delta Putri', 'Gama Kakek'])

    // Both trees keep their own root and gallery; photos moved with the person and can still be managed.
    expect((await family(d.slug)).family.rootPersonId).toBe(d.root)
    expect((await admin(`/api/v1/families/${d.slug}/photos`)).data.data).toHaveLength(1)
    expect((await admin(`/api/v1/families/${c.slug}/photos`)).data.data).toHaveLength(0)
    expect((await admin(`/api/v1/photos/${personPhoto.data.data.id}`, { method: 'DELETE' })).status).toBe(200)
    expect((await family(c.slug)).trees.map(t => t.slug).sort()).toEqual([c.slug, d.slug].sort())

    // His father is recorded now: a second one is refused, and nobody becomes their own ancestor.
    expect((await link(admin, c.slug, { personId: d.inLaw, fatherId: c.son })).status).toBe(409)
    expect((await link(admin, c.slug, { personId: d.inLaw, fatherId: c.root })).status).toBe(409)
    expect((await link(admin, c.slug, { personId: c.root, fatherId: d.inLaw })).status).toBe(422)
  })

  it('marries people of two families; member access follows the trees', async () => {
    expect((await link(admin, a.slug, { personId: b.root, spouseOfId: a.son })).status).toBe(422) // both male
    expect((await family(b.slug)).trees).toHaveLength(1) // the refused link did not join the families

    // Someone no tree reaches keeps Beta the main tree, so Alfa members do not get to see them.
    const loose = await add(b.slug, { fullName: 'Beta Lepas', gender: 'L' })
    expect((await link(admin, a.slug, { personId: b.daughter, spouseOfId: a.son })).status).toBe(200)
    expect((await link(admin, a.slug, { personId: b.daughter, spouseOfId: a.son })).status).toBe(409)
    expect((await family(b.slug)).trees.find(t => t.isMain)!.slug).toBe(b.slug)
    expect(await shown(b.slug)).toContain('Beta Lepas')

    const seen = (await family(a.slug, member)).persons.filter(p => 'updatedAt' in p).map(p => p.id)
    expect(seen).toContain(b.daughter)
    expect(seen).not.toContain(loose)
    expect(seen).not.toContain(b.son)
    expect(seen).not.toContain(b.grandchild)
    // Within the own tree a member can link people too.
    const child = await add(a.slug, { fullName: 'Alfa Baru', gender: 'L', fatherId: a.son })
    expect((await link(member, a.slug, { personId: child, motherId: b.daughter })).status).toBe(200)
  })

  it('refuses to join two families that both have unconnected people', async () => {
    const [x, y] = [await separate('Eta'), await separate('Teta')]
    await add(x.slug, { fullName: 'Eta Lepas', gender: 'L' })
    await add(y.slug, { fullName: 'Teta Lepas', gender: 'L' })
    const res = await link(admin, x.slug, { personId: y.daughter, spouseOfId: x.son })
    expect(res.status).toBe(409)
    expect(res.data.message).toContain('belum terhubung')
    expect((await family(y.slug)).trees).toHaveLength(1)
  })
})
