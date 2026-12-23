import { describe, expect, it } from 'vitest'
import { inviteCreateSchema, loginSchema, marriageCreateSchema, peopleQuerySchema, personCreateSchema, personLinkSchema, personRecordSchema, personUpdateSchema, registerSchema, searchQuerySchema } from '../shared/schemas/family'

const uuid = '0b9f2a4e-7c1d-4f3a-9b2e-1a2b3c4d5e6f'
const uuid2 = '1c8e3b5f-8d2e-4a4b-8c3f-2b3c4d5e6f70'

describe('person schemas', () => {
  it('accepts a minimal person and normalises empty strings to null', () => {
    const r = personCreateSchema.parse({ fullName: '  Ahmad  ', gender: 'L', nickname: '', fatherId: '', birthDate: '', birthOrder: '' })
    expect(r.fullName).toBe('Ahmad')
    expect(r.nickname).toBeNull()
    expect(r.fatherId).toBeNull()
    expect(r.birthDate).toBeNull()
    expect(r.birthOrder).toBeNull()
    expect(r.isDeceased).toBe(false)
  })

  it('rejects bad names, genders and dates', () => {
    expect(personCreateSchema.safeParse({ fullName: 'A', gender: 'L' }).success).toBe(false)
    expect(personCreateSchema.safeParse({ fullName: 'Ahmad', gender: 'X' }).success).toBe(false)
    expect(personCreateSchema.safeParse({ fullName: 'Ahmad', gender: 'L', birthDate: '2020-02-30' }).success).toBe(false)
    expect(personCreateSchema.safeParse({ fullName: 'Ahmad', gender: 'L', birthDate: '3000-01-01' }).success).toBe(false)
  })

  it('requires the deceased flag for death data and a sane order of dates', () => {
    expect(personCreateSchema.safeParse({ fullName: 'Ahmad', gender: 'L', deathDate: '2020-01-01' }).success).toBe(false)
    expect(personCreateSchema.safeParse({ fullName: 'Ahmad', gender: 'L', isDeceased: true, birthDate: '2020-01-02', deathDate: '2020-01-01' }).success).toBe(false)
    expect(personCreateSchema.safeParse({ fullName: 'Ahmad', gender: 'L', isDeceased: true, birthDate: '1950-01-01', deathDate: '2020-01-01', birthOrder: 3 }).success).toBe(true)
  })

  it('accepts an optional child link for a new parent', () => {
    expect(personCreateSchema.parse({ fullName: 'Ahmad', gender: 'L', childOfId: uuid }).childOfId).toBe(uuid)
    expect(personCreateSchema.parse({ fullName: 'Ahmad', gender: 'L', childOfId: '' }).childOfId).toBeNull()
    expect(personCreateSchema.safeParse({ fullName: 'Ahmad', gender: 'L', childOfId: 'x' }).success).toBe(false)
  })

  it('links an existing person only with a relation to someone else', () => {
    expect(personLinkSchema.safeParse({ personId: uuid, spouseOfId: uuid2 }).success).toBe(true)
    expect(personLinkSchema.safeParse({ personId: uuid, fatherId: uuid2, motherId: '' }).success).toBe(true)
    expect(personLinkSchema.safeParse({ personId: uuid }).success).toBe(false)
    expect(personLinkSchema.safeParse({ personId: uuid, childOfId: uuid }).success).toBe(false)
    expect(peopleQuerySchema.safeParse({ q: ' a ' }).success).toBe(false)
    expect(peopleQuerySchema.safeParse({ q: 'ahmad', gender: 'L' }).success).toBe(true)
  })

  it('rejects the same person as father and mother', () => {
    expect(personCreateSchema.safeParse({ fullName: 'Ahmad', gender: 'L', fatherId: uuid, motherId: uuid }).success).toBe(false)
  })

  it('allows partial updates', () => {
    expect(personUpdateSchema.parse({ nickname: 'Mamad' })).toEqual({ nickname: 'Mamad' })
  })

  it('validates a merged record', () => {
    expect(personRecordSchema.safeParse({ fullName: 'Ahmad', gender: 'L', isDeceased: false, deathPlace: 'Kota' }).success).toBe(false)
  })
})

describe('other schemas', () => {
  it('validates marriages', () => {
    expect(marriageCreateSchema.parse({ husbandId: uuid, wifeId: uuid2 }).status).toBe('married')
    expect(marriageCreateSchema.safeParse({ husbandId: uuid, wifeId: uuid }).success).toBe(false)
  })

  it('normalises login email and enforces password length on register', () => {
    expect(loginSchema.parse({ email: ' A@Example.COM ', password: 'x' }).email).toBe('a@example.com')
    expect(registerSchema.safeParse({ token: 'x'.repeat(30), name: 'Ahmad', email: 'a@example.com', password: 'short' }).success).toBe(false)
  })

  it('applies defaults to invite and search queries', () => {
    expect(inviteCreateSchema.parse({ familyId: uuid })).toEqual({ role: 'member', familyId: uuid, expiresInDays: 7 })
    expect(inviteCreateSchema.safeParse({}).success).toBe(false)
    expect(inviteCreateSchema.parse({ role: 'admin', familyId: '' }).role).toBe('admin')
    expect(searchQuerySchema.parse({ limit: '5' })).toEqual({ q: '', limit: 5 })
  })
})
