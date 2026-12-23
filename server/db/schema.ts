import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

export const genderEnum = pgEnum('gender', ['L', 'P'])
export const userRoleEnum = pgEnum('user_role', ['admin', 'member'])
export const marriageStatusEnum = pgEnum('marriage_status', ['married', 'divorced', 'widowed'])

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}

export const families = pgTable('families', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: varchar('slug', { length: 60 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  description: text('description'),
  // The ancestor at the top of the tree. Set after the root person exists.
  rootPersonId: uuid('root_person_id').references((): AnyPgColumn => persons.id, { onDelete: 'set null' }),
  // Null: this tree has its own people. Set: the tree shows the people of that family from another root (never chained).
  peopleFamilyId: uuid('people_family_id').references((): AnyPgColumn => families.id, { onDelete: 'cascade' }),
  ...timestamps,
}, t => [
  uniqueIndex('families_root_uq').on(t.rootPersonId),
  index('families_people_idx').on(t.peopleFamilyId),
  check('families_not_own_people', sql`${t.peopleFamilyId} is null or ${t.peopleFamilyId} <> ${t.id}`),
])

export const persons = pgTable(
  'persons',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id').notNull().references(() => families.id, { onDelete: 'cascade' }),
    fullName: varchar('full_name', { length: 120 }).notNull(),
    nickname: varchar('nickname', { length: 60 }),
    gender: genderEnum('gender').notNull(),
    // Biological father. The "bin/binti" name follows this link.
    fatherId: uuid('father_id').references((): AnyPgColumn => persons.id, { onDelete: 'set null' }),
    motherId: uuid('mother_id').references((): AnyPgColumn => persons.id, { onDelete: 'set null' }),
    // Order among siblings (anak ke-n). Optional.
    birthOrder: smallint('birth_order'),
    birthDate: date('birth_date', { mode: 'string' }),
    birthPlace: varchar('birth_place', { length: 100 }),
    isDeceased: boolean('is_deceased').notNull().default(false),
    deathDate: date('death_date', { mode: 'string' }),
    deathPlace: varchar('death_place', { length: 100 }),
    bio: text('bio'),
    photoPath: varchar('photo_path', { length: 200 }),
    createdBy: uuid('created_by').references((): AnyPgColumn => users.id, { onDelete: 'set null' }),
    updatedBy: uuid('updated_by').references((): AnyPgColumn => users.id, { onDelete: 'set null' }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    ...timestamps,
  },
  t => [
    index('persons_family_idx').on(t.familyId).where(sql`${t.deletedAt} is null`),
    index('persons_father_idx').on(t.fatherId),
    index('persons_mother_idx').on(t.motherId),
    index('persons_name_idx').on(t.familyId, t.fullName),
    check('persons_not_own_father', sql`${t.fatherId} is null or ${t.fatherId} <> ${t.id}`),
    check('persons_not_own_mother', sql`${t.motherId} is null or ${t.motherId} <> ${t.id}`),
    check('persons_birth_order_range', sql`${t.birthOrder} is null or ${t.birthOrder} between 1 and 50`),
  ],
)

export const marriages = pgTable(
  'marriages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id').notNull().references(() => families.id, { onDelete: 'cascade' }),
    husbandId: uuid('husband_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
    wifeId: uuid('wife_id').notNull().references(() => persons.id, { onDelete: 'cascade' }),
    status: marriageStatusEnum('status').notNull().default('married'),
    marriedOn: date('married_on', { mode: 'string' }),
    endedOn: date('ended_on', { mode: 'string' }),
    createdBy: uuid('created_by').references((): AnyPgColumn => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  t => [
    uniqueIndex('marriages_pair_uq').on(t.husbandId, t.wifeId),
    index('marriages_wife_idx').on(t.wifeId),
    check('marriages_distinct', sql`${t.husbandId} <> ${t.wifeId}`),
  ],
)

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 254 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  passwordHash: text('password_hash').notNull(),
  role: userRoleEnum('role').notNull().default('member'),
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
  ...timestamps,
})

// The trees a member may see in detail and edit. Admins have access to every tree and need no rows here.
export const familyMembers = pgTable(
  'family_members',
  {
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id').notNull().references(() => families.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  t => [primaryKey({ columns: [t.userId, t.familyId] }), index('family_members_family_idx').on(t.familyId)],
)

export const invites = pgTable('invites', {
  id: uuid('id').primaryKey().defaultRandom(),
  // SHA-256 of the token. The raw token is shown once and never stored.
  tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
  role: userRoleEnum('role').notNull().default('member'),
  // The tree a new member gets access to. Null for admins, or when the tree was deleted.
  familyId: uuid('family_id').references(() => families.id, { onDelete: 'set null' }),
  note: varchar('note', { length: 120 }),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  usedBy: uuid('used_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const auditLog = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    entity: varchar('entity', { length: 30 }).notNull(),
    entityId: uuid('entity_id'),
    action: varchar('action', { length: 30 }).notNull(),
    before: jsonb('before'),
    after: jsonb('after'),
    // Millisecond precision so the pagination cursor (a JS Date) matches exactly.
    createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
  },
  t => [index('audit_created_idx').on(t.createdAt, t.id), index('audit_entity_idx').on(t.entity, t.entityId)],
)

// Extra photos: a person's extra photos (person_id set) or the family gallery (person_id null).
// The main profile photo stays in persons.photo_path. Limits are enforced by the API.
export const photos = pgTable(
  'photos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    familyId: uuid('family_id').notNull().references(() => families.id, { onDelete: 'cascade' }),
    personId: uuid('person_id').references(() => persons.id, { onDelete: 'cascade' }),
    // Server-chosen random name under runtimeConfig.uploadDir. Never sent to the client.
    fileName: varchar('file_name', { length: 200 }).notNull(),
    createdBy: uuid('created_by').references((): AnyPgColumn => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  t => [index('photos_person_idx').on(t.personId), index('photos_family_idx').on(t.familyId)],
)
