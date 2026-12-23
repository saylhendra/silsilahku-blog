import { eq } from 'drizzle-orm'
import { familyCreateSchema } from '#shared/schemas/family'
import { familySlug } from '#shared/utils/slug'

/**
 * Creates a tree (admin only). With `rootPersonId` the tree shows the people of that person's family from
 * that person down; nothing is copied. With `root` it starts a separate family with a new root person.
 */
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const input = await parseBody(event, familyCreateSchema)
  const { families, persons } = schema
  const slug = familySlug(input.name)

  const created = await useDb().transaction(async (tx) => {
    const existing = input.rootPersonId ? await findActivePerson(tx, input.rootPersonId) : null
    if (existing) await assertRootIsFree(tx, existing.id)

    const [family] = await tx
      .insert(families)
      .values({ slug, name: input.name, rootPersonId: existing?.id, peopleFamilyId: existing?.familyId })
      .onConflictDoNothing({ target: families.slug })
      .returning()
    if (!family) throw createError({ status: 409, message: `Alamat /k/${slug} sudah dipakai. Pakai nama lain.` })

    let rootPersonId = existing?.id
    if (input.root) {
      const [root] = await tx.insert(persons)
        .values({ ...input.root, familyId: family.id, createdBy: admin.id, updatedBy: admin.id }).returning()
      await tx.update(families).set({ rootPersonId: root!.id }).where(eq(families.id, family.id))
      await writeAudit(tx, { userId: admin.id, entity: 'person', entityId: root!.id, action: 'create', after: auditSnapshot(root!) })
      rootPersonId = root!.id
    }
    const after = { slug, name: family.name, rootPersonId, peopleFamilyId: family.peopleFamilyId }
    await writeAudit(tx, { userId: admin.id, entity: 'family', entityId: family.id, action: 'create', after })
    return { slug, name: family.name }
  })

  setResponseStatus(event, 201)
  return { data: created }
})
