import { and, eq, isNull } from 'drizzle-orm'

/**
 * Deletes a tree (admin only). A tree that shares people only loses its own link: the people stay in the main tree.
 * A family with its own people can be deleted only while nobody but the root is recorded, so real data cannot
 * disappear in one step. A gallery that still has photos blocks both.
 */
export default defineEventHandler(async (event) => {
  const admin = await requireAdmin(event)
  const slug = getRouterParam(event, 'slug') ?? ''
  const { families, persons, photos } = schema
  const conflict = (message: string) => createError({ status: 409, message })

  const files = await useDb().transaction(async (tx) => {
    const family = await findFamilyBySlug(tx, slug)
    // Lock first: adding a person or a gallery photo needs this row too, so nothing slips in after the checks.
    await tx.select({ id: families.id }).from(families).where(eq(families.id, family.id)).for('update')

    const gallery = await tx.select({ id: photos.id }).from(photos).where(and(eq(photos.familyId, family.id), isNull(photos.personId)))
    if (gallery.length) throw conflict(`Galeri pohon ini masih berisi ${gallery.length} foto. Hapus fotonya dulu.`)

    // Both are empty for a tree that shares people: its people belong to the main tree.
    const people = await tx.select().from(persons).where(eq(persons.familyId, family.id))
    const active = people.filter(p => !p.deletedAt)
    if (active.length > 1) throw conflict(`Keluarga ini masih berisi ${active.length} anggota. Hapus anggota lain dulu.`)
    const sharing = (await treesOver(tx, family.id)).filter(t => t.id !== family.id)
    if (sharing.length) throw conflict(`Masih ada pohon lain yang memakai data keluarga ini: ${sharing.map(t => t.name).join(', ')}.`)

    const extra = await tx.select({ fileName: photos.fileName }).from(photos).where(eq(photos.familyId, family.id))
    await tx.delete(families).where(eq(families.id, family.id))
    await writeAudit(tx, {
      userId: admin.id,
      entity: 'family',
      entityId: family.id,
      action: 'delete',
      before: { slug, name: family.name, rootPersonId: family.rootPersonId, peopleFamilyId: family.peopleFamilyId, persons: active.map(auditSnapshot) },
    })
    return [...extra.map(p => p.fileName), ...people.flatMap(p => p.photoPath ?? [])]
  })
  await Promise.all(files.map(removePhotoFile))
  return { ok: true }
})
