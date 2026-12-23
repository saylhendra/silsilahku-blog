import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import type { FamilyPayload } from '../../shared/types/family'
import { createClient, createInvite, SLUG } from './harness'

type Client = ReturnType<typeof createClient>
const tag = randomUUID().slice(0, 8)
const admin = createClient()
const mainMember = createClient()
const fatherMember = createClient()
const FATHER_TREE = `bani-akses-${tag}`
/** Smallest file the server accepts as a clean PNG: the signature and an IEND chunk. */
const PNG = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0, 0x49, 0x45, 0x4E, 0x44, 0, 0, 0, 0])

const post = (c: Client, path: string, json: unknown) => c(path, { method: 'POST', json })
const patch = (c: Client, path: string, json: unknown) => c(path, { method: 'PATCH', json })
const add = (c: Client, slug: string, json: object) => post(c, `/api/v1/families/${slug}/persons`, json)
const family = async (c: Client, slug: string) => (await c(`/api/v1/families/${slug}`)).data as FamilyPayload
const register = (c: Client, token: string, name: string) =>
  post(c, '/api/v1/auth/register', { token, name, email: `${name.toLowerCase().replace(/ /g, '-')}-${tag}@example.test`, password: randomUUID() })

/** Ids: main root; her daughter; the daughter's husband; his father (root of the second tree) and his brother; the root's other child. */
const id: Record<'root' | 'daughter' | 'husband' | 'father' | 'uncle' | 'son', string> = { root: '', daughter: '', husband: '', father: '', uncle: '', son: '' }

beforeAll(async () => {
  expect((await register(admin, createInvite('admin'), 'Admin Akses')).status).toBe(200)
  const make = async (json: object) => (await add(admin, SLUG, json)).data.data.id as string
  id.root = (await family(admin, SLUG)).family.rootPersonId!
  id.son = await make({ fullName: 'Putra Akses', gender: 'L', fatherId: id.root })
  id.daughter = await make({ fullName: 'Putri Akses', gender: 'P', fatherId: id.root })
  id.husband = await make({ fullName: 'Suami Akses', gender: 'L', spouseOfId: id.daughter })
  id.father = await make({ fullName: 'Besan Akses', gender: 'L', childOfId: id.husband })
  id.uncle = await make({ fullName: 'Paman Akses', gender: 'L', fatherId: id.father, birthDate: '1960-01-01' })
  expect((await post(admin, '/api/v1/families', { name: `Bani Akses ${tag}`, rootPersonId: id.father })).data.data.slug).toBe(FATHER_TREE)

  // One member through the operator script, one through the admin API.
  expect((await register(mainMember, createInvite('member', SLUG), 'Anggota Utama')).status).toBe(200)
  const listed = (await admin('/api/v1/families')).data.data.find((f: { slug: string }) => f.slug === FATHER_TREE)
  expect((await post(admin, '/api/v1/admin/invites', { role: 'member' })).status).toBe(422)
  const invite = await post(admin, '/api/v1/admin/invites', { role: 'member', familyId: listed.id })
  expect((await register(fatherMember, invite.data.data.path.replace(/.*token=/, ''), 'Anggota Ayah')).status).toBe(200)
}, 30_000)

describe('member access per tree', () => {
  it('shows private fields only for people in the own tree', async () => {
    const seen = async (c: Client, slug: string) => {
      const f = await family(c, slug)
      return { detailed: f.detailed, ids: f.persons.filter(p => 'updatedAt' in p).map(p => p.id) }
    }
    const fromFather = await seen(fatherMember, SLUG)
    expect(fromFather.detailed).toBe(false)
    expect(fromFather.ids.sort()).toEqual([id.father, id.uncle, id.husband, id.daughter, id.root].sort())
    expect((await seen(fatherMember, FATHER_TREE)).detailed).toBe(true)

    const fromMain = await seen(mainMember, FATHER_TREE)
    expect(fromMain.detailed).toBe(false)
    expect(fromMain.ids).toContain(id.son)
    expect(fromMain.ids).toContain(id.father)
    expect(fromMain.ids).not.toContain(id.uncle)

    const found = (await mainMember(`/api/v1/families/${SLUG}/search?q=Paman Akses`)).data.data
    expect(found.every((p: object) => !('birthDate' in p))).toBe(true)
  })

  it('refuses edits, links and photos outside the own tree', async () => {
    const photo = (c: Client, path: string) => {
      const fd = new FormData()
      fd.append('photo', new Blob([PNG], { type: 'image/png' }), 'x.png')
      return c(path, { method: 'POST', body: fd })
    }
    expect((await patch(fatherMember, `/api/v1/persons/${id.son}`, { nickname: 'X' })).status).toBe(403)
    expect((await patch(mainMember, `/api/v1/persons/${id.uncle}`, { nickname: 'X' })).status).toBe(403)
    expect((await add(fatherMember, SLUG, { fullName: 'Tamu Akses', gender: 'L', fatherId: id.son })).status).toBe(403)
    expect((await post(fatherMember, '/api/v1/marriages', { husbandId: id.son, wifeId: id.daughter })).status).toBe(403)
    expect((await photo(fatherMember, `/api/v1/persons/${id.son}/photo`)).status).toBe(403)
    expect((await photo(fatherMember, `/api/v1/persons/${id.son}/photos`)).status).toBe(403)
    expect((await fatherMember(`/api/v1/persons/${id.son}/photo`, { method: 'DELETE' })).status).toBe(403)
    expect((await photo(fatherMember, `/api/v1/families/${SLUG}/photos`)).status).toBe(403)
    expect((await fatherMember('/api/v1/admin/members')).status).toBe(403)
    expect((await patch(fatherMember, `/api/v1/families/${FATHER_TREE}`, { name: 'Ganti Nama' })).status).toBe(403)
    expect((await fatherMember(`/api/v1/families/${FATHER_TREE}`, { method: 'DELETE' })).status).toBe(403)
  })

  it('refuses links that would pull the other family in or cut people off', async () => {
    // The root is visible as the daughter's father, but making him a descendant would open his whole family.
    expect((await patch(fatherMember, `/api/v1/persons/${id.root}`, { fatherId: id.father })).status).toBe(403)
    expect((await patch(fatherMember, `/api/v1/persons/${id.daughter}`, { fatherId: null })).status).toBe(403)
    const f = await family(admin, SLUG)
    expect(f.persons.find(p => p.id === id.root)!.fatherId).toBeNull()
    expect(f.persons.find(p => p.id === id.daughter)!.fatherId).toBe(id.root)
  })

  it('lets members work inside their own tree, but not add unconnected people to a shared one', async () => {
    expect((await patch(fatherMember, `/api/v1/persons/${id.uncle}`, { nickname: 'Paklik' })).status).toBe(200)
    expect((await add(fatherMember, FATHER_TREE, { fullName: 'Sepupu Akses', gender: 'P', fatherId: id.uncle })).status).toBe(201)
    expect((await add(fatherMember, FATHER_TREE, { fullName: 'Bibi Akses', gender: 'P', spouseOfId: id.uncle })).status).toBe(201)
    expect((await add(fatherMember, FATHER_TREE, { fullName: 'Lepas Akses', gender: 'L' })).status).toBe(422)
    expect((await family(admin, SLUG)).persons.some(p => p.fullName === 'Lepas Akses')).toBe(false)
    expect((await add(mainMember, SLUG, { fullName: 'Cucu Akses', gender: 'L', fatherId: id.son })).status).toBe(201)
  })

  it('lets an admin change access, effective at once', async () => {
    const members = (await admin('/api/v1/admin/members')).data.data as { id: string, email: string, familyIds: string[] }[]
    const m = members.find(x => x.email.startsWith('anggota-ayah') && x.email.includes(tag))!
    const put = (familyIds: string[]) => admin(`/api/v1/admin/members/${m.id}/families`, { method: 'PUT', json: { familyIds } })
    const main = (await family(admin, SLUG)).family.id
    expect((await put([...m.familyIds, main])).status).toBe(200)
    expect((await patch(fatherMember, `/api/v1/persons/${id.son}`, { nickname: 'Mas' })).status).toBe(200)
    expect((await put([randomUUID()])).status).toBe(422)
    expect((await put([])).status).toBe(200)
    expect((await family(fatherMember, FATHER_TREE)).persons.some(p => 'updatedAt' in p)).toBe(false)
    expect((await patch(fatherMember, `/api/v1/persons/${id.uncle}`, { nickname: 'X' })).status).toBe(403)
  })
})

describe('rename and delete a tree', () => {
  it('renames without changing the link', async () => {
    expect((await patch(admin, `/api/v1/families/${FATHER_TREE}`, { name: 'Bani Nama Baru' })).status).toBe(200)
    expect((await family(admin, FATHER_TREE)).family.name).toBe('Bani Nama Baru')
  })

  it('keeps people and refuses to delete a tree that still holds data', async () => {
    const del = (slug: string) => admin(`/api/v1/families/${slug}`, { method: 'DELETE' })
    expect((await del(SLUG)).status).toBe(409)

    const fd = new FormData()
    fd.append('photo', new Blob([PNG], { type: 'image/png' }), 'x.png')
    const photo = await admin(`/api/v1/families/${FATHER_TREE}/photos`, { method: 'POST', body: fd })
    expect(photo.status).toBe(201)
    expect((await del(FATHER_TREE)).status).toBe(409)
    expect((await admin(`/api/v1/photos/${photo.data.data.id}`, { method: 'DELETE' })).status).toBe(200)

    const before = (await family(admin, SLUG)).persons.length
    expect((await del(FATHER_TREE)).status).toBe(200)
    expect((await admin(`/api/v1/families/${FATHER_TREE}`)).status).toBe(404)
    const after = await family(admin, SLUG)
    expect(after.persons.length).toBe(before)
    expect(after.trees.some(t => t.slug === FATHER_TREE)).toBe(false)
  })

  it('deletes a separate family only while its root is alone', async () => {
    const { slug } = (await post(admin, '/api/v1/families', { name: `Salah Buat ${tag}`, root: { fullName: 'Leluhur Salah', gender: 'L' } })).data.data
    const root = (await family(admin, slug)).family.rootPersonId
    const child = (await add(admin, slug, { fullName: 'Anak Salah', gender: 'L', fatherId: root })).data.data.id
    const token = createInvite('member', slug)
    expect((await admin(`/api/v1/families/${slug}`, { method: 'DELETE' })).status).toBe(409)
    expect((await admin(`/api/v1/persons/${child}`, { method: 'DELETE' })).status).toBe(200)
    expect((await admin(`/api/v1/families/${slug}`, { method: 'DELETE' })).status).toBe(200)
    // The open invite to the deleted tree no longer works.
    expect((await register(createClient(), token, 'Terlambat')).status).toBe(400)
  })
})
