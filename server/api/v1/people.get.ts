import { isNull } from 'drizzle-orm'
import { peopleQuerySchema } from '#shared/schemas/family'
import type { PersonMatch, PublicPerson } from '#shared/types/family'
import { peopleOfTree } from '#shared/utils/tree-scope'

const MAX_RESULTS = 20

/**
 * Finds people by name in every family the caller can edit, to link someone already recorded instead of
 * entering them twice. Members only; returns public fields. Typeahead: the first matches, no paging.
 */
export default defineEventHandler(async (event): Promise<{ data: PersonMatch[] }> => {
  const user = await requireMember(event)
  const { q, gender } = parseQuery(event, peopleQuerySchema)
  const needle = q.toLowerCase()
  const db = useDb()
  const owners = await db.select({ id: schema.families.id }).from(schema.families).where(isNull(schema.families.peopleFamilyId))

  const found: PersonMatch[] = []
  for (const { id } of owners) {
    const access = await loadAccess(db, user, id)
    if (user.role !== 'admin' && !access.treeIds.size) continue
    const { refs, people, links } = await loadTrees(db, id)
    const hits = people.filter(p => (!gender || p.gender === gender) && access.canSeePerson(p.id)
      && (p.fullName.toLowerCase().includes(needle) || p.nickname?.toLowerCase().includes(needle)))
    if (!hits.length) continue
    const shown = refs.map(t => ({ name: t.name, ids: new Set(peopleOfTree(t.slug, refs, people, links).map(p => p.id)) }))
    found.push(...hits.map(p => ({
      person: toPersonView(p, false) as PublicPerson,
      fatherName: people.find(f => f.id === p.fatherId)?.fullName ?? null,
      trees: shown.filter(t => t.ids.has(p.id)).map(t => t.name),
    })))
  }
  setHeader(event, 'Cache-Control', 'private, no-store')
  return { data: found.sort((a, b) => a.person.fullName.localeCompare(b.person.fullName, 'id')).slice(0, MAX_RESULTS) }
})
