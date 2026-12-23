import { z } from 'zod'
import { familySlug } from '../utils/slug'

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal: YYYY-MM-DD')
  .refine(v => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v), 'Tanggal tidak valid')

/** Trims text; an empty string becomes null. */
const optionalText = (max: number) =>
  z.preprocess(
    v => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v),
    z.string().max(max).nullable().optional(),
  )

const optionalDate = z.preprocess(v => (v === '' ? null : v), isoDate.nullable().optional())
const optionalId = z.preprocess(v => (v === '' ? null : v), z.uuid().nullable().optional())

export const personBaseSchema = z.object({
  fullName: z.string().trim().min(2, 'Nama minimal 2 huruf').max(120),
  nickname: optionalText(60),
  gender: z.enum(['L', 'P']),
  fatherId: optionalId,
  motherId: optionalId,
  birthOrder: z.preprocess(
    v => (v === '' || v === null || v === undefined ? null : Number(v)),
    z.number().int().min(1).max(50).nullable(),
  ).optional(),
  birthDate: optionalDate,
  birthPlace: optionalText(100),
  isDeceased: z.boolean().default(false),
  deathDate: optionalDate,
  deathPlace: optionalText(100),
  bio: optionalText(2000),
})

type PersonBase = z.infer<typeof personBaseSchema>

function checkDates(v: Partial<PersonBase>, ctx: z.RefinementCtx) {
  if (!v.isDeceased && (v.deathDate || v.deathPlace)) {
    ctx.addIssue({ code: 'custom', path: ['isDeceased'], message: 'Tandai "sudah wafat" untuk mengisi data wafat' })
  }
  if (v.birthDate && v.deathDate && v.deathDate < v.birthDate) {
    ctx.addIssue({ code: 'custom', path: ['deathDate'], message: 'Tanggal wafat sebelum tanggal lahir' })
  }
  const today = new Date().toISOString().slice(0, 10)
  if (v.birthDate && v.birthDate > today) {
    ctx.addIssue({ code: 'custom', path: ['birthDate'], message: 'Tanggal lahir di masa depan' })
  }
  if (v.fatherId && v.motherId && v.fatherId === v.motherId) {
    ctx.addIssue({ code: 'custom', path: ['motherId'], message: 'Ayah dan ibu tidak boleh orang yang sama' })
  }
}

export const personCreateSchema = personBaseSchema
  .extend({
    // Optional: also record a marriage to this existing person.
    spouseOfId: optionalId,
    // Optional: record the new person as the father (L) or mother (P) of this existing person.
    childOfId: optionalId,
  })
  .superRefine(checkDates)

/** Links someone already recorded (in any family) as the spouse, child or parent of people in a tree. */
export const personLinkSchema = z
  .object({ personId: z.uuid(), spouseOfId: optionalId, childOfId: optionalId, fatherId: optionalId, motherId: optionalId })
  .refine(v => [v.spouseOfId, v.childOfId, v.fatherId, v.motherId].some(Boolean), { message: 'Pilih hubungannya', path: ['personId'] })
  .refine(v => ![v.spouseOfId, v.childOfId, v.fatherId, v.motherId].includes(v.personId), { message: 'Tidak bisa dihubungkan dengan dirinya sendiri', path: ['personId'] })

export const peopleQuerySchema = z.object({
  q: z.string().trim().min(2, 'Ketik minimal 2 huruf').max(60),
  gender: z.enum(['L', 'P']).optional(),
})

// No defaults here: a field left out of a PATCH must stay unchanged.
export const personUpdateSchema = personBaseSchema
  .extend({ isDeceased: z.boolean().optional() })
  .partial()
  .superRefine(checkDates)

/** Validates the merged record (stored values + patch) on the server. */
export const personRecordSchema = personBaseSchema.superRefine(checkDates)

const treeName = z.string().trim().max(120).refine(v => familySlug(v).length >= 3, 'Nama pohon minimal 3 huruf atau angka')

/** A new tree: from an existing person (shares that family's people) or from a new root person (a separate family). */
export const familyCreateSchema = z
  .object({
    name: treeName,
    rootPersonId: optionalId,
    root: personBaseSchema.pick({ fullName: true, nickname: true, gender: true }).optional(),
  })
  .refine(v => !!v.rootPersonId !== !!v.root, { message: 'Pilih satu leluhur utama', path: ['rootPersonId'] })

/** Changes to a tree. Renaming keeps the link, so shared links stay valid. */
export const familyUpdateSchema = z
  .object({ name: treeName.optional(), rootPersonId: z.uuid().optional() })
  .refine(v => v.name !== undefined || v.rootPersonId !== undefined, { message: 'Tidak ada perubahan', path: ['name'] })

/** The full list of trees a member may see in detail and edit. */
export const memberFamiliesSchema = z.object({ familyIds: z.array(z.uuid()).max(200) })

export const marriageCreateSchema = z
  .object({
    husbandId: z.uuid(),
    wifeId: z.uuid(),
    status: z.enum(['married', 'divorced', 'widowed']).default('married'),
    marriedOn: optionalDate,
    endedOn: optionalDate,
  })
  .refine(v => v.husbandId !== v.wifeId, { message: 'Pasangan tidak boleh orang yang sama', path: ['wifeId'] })

export const marriageUpdateSchema = z.object({
  status: z.enum(['married', 'divorced', 'widowed']).optional(),
  marriedOn: optionalDate,
  endedOn: optionalDate,
})

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(1).max(200),
})

export const registerSchema = z.object({
  token: z.string().min(20).max(200),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(10, 'Kata sandi minimal 10 karakter').max(200),
})

export const inviteCreateSchema = z
  .object({
    role: z.enum(['admin', 'member']).default('member'),
    // The tree a member gets access to. Admins have access to every tree.
    familyId: optionalId,
    note: optionalText(120),
    expiresInDays: z.number().int().min(1).max(30).default(7),
  })
  .refine(v => v.role === 'admin' || !!v.familyId, { message: 'Pilih pohon keluarga untuk anggota ini', path: ['familyId'] })

export const searchQuerySchema = z.object({
  q: z.string().trim().max(60).default(''),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().max(200).optional(),
})

export const auditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  cursor: z.string().max(200).optional(),
})

export type PersonCreateInput = z.infer<typeof personCreateSchema>
export type PersonUpdateInput = z.infer<typeof personUpdateSchema>
