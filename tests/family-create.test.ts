import { describe, expect, it } from 'vitest'
import { familyCreateSchema, familyUpdateSchema, memberFamiliesSchema } from '../shared/schemas/family'
import { familySlug } from '../shared/utils/slug'

const uuid = '0b9f2a4e-7c1d-4f3a-9b2e-1a2b3c4d5e6f'

describe('familySlug', () => {
  it('makes a link name from a tree name', () => {
    expect(familySlug('Keluarga Besar Mbah Contoh')).toBe('keluarga-besar-mbah-contoh')
    expect(familySlug('  Bani Sa’id & Zoë (Kota) ')).toBe('bani-said-zoe-kota')
    expect(familySlug('../../etc')).toBe('etc')
    expect(familySlug('!!!')).toBe('')
  })

  it('stays within 60 characters without a trailing dash', () => {
    const slug = familySlug(`${'a'.repeat(59)} bcd`)
    expect(slug).toBe('a'.repeat(59))
  })
})

describe('family schemas', () => {
  it('needs exactly one root: an existing person or a new one', () => {
    const root = { fullName: 'Wiryo Contoh', gender: 'L' }
    expect(familyCreateSchema.safeParse({ name: 'Bani Contoh', rootPersonId: uuid }).success).toBe(true)
    expect(familyCreateSchema.safeParse({ name: 'Bani Contoh', root }).success).toBe(true)
    expect(familyCreateSchema.safeParse({ name: 'Bani Contoh' }).success).toBe(false)
    expect(familyCreateSchema.safeParse({ name: 'Bani Contoh', rootPersonId: uuid, root }).success).toBe(false)
  })

  it('rejects names without a usable link, bad roots and bad ids', () => {
    expect(familyCreateSchema.safeParse({ name: '!!!', rootPersonId: uuid }).success).toBe(false)
    expect(familyCreateSchema.safeParse({ name: 'Bani Contoh', root: { fullName: 'A', gender: 'L' } }).success).toBe(false)
    expect(familyUpdateSchema.safeParse({ rootPersonId: 'x' }).success).toBe(false)
    expect(familyUpdateSchema.safeParse({}).success).toBe(false)
    expect(familyUpdateSchema.safeParse({ name: '!!' }).success).toBe(false)
    expect(familyUpdateSchema.parse({ name: ' Bani Baru ' })).toEqual({ name: 'Bani Baru' })
    expect(memberFamiliesSchema.safeParse({ familyIds: ['x'] }).success).toBe(false)
    expect(memberFamiliesSchema.safeParse({ familyIds: [] }).success).toBe(true)
  })
})
