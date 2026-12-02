import { isPrivatePerson, type PersonView } from '../types/family'

const jakartaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
})

export function ageLabel(person: PersonView, now = new Date()): string | null {
  if (!isPrivatePerson(person) || !person.birthDate) return null
  const today = jakartaDate.format(now)
  const end = person.isDeceased ? person.deathDate : today
  const birth = person.birthDate
  if (!end || end < birth || end > today) return null

  let years = Number(end.slice(0, 4)) - Number(birth.slice(0, 4))
  if (end.slice(5) < birth.slice(5)) years -= 1
  const age = years === 0 ? 'kurang dari 1 tahun' : `${years} tahun`
  return person.isDeceased ? `Wafat pada usia ${age}` : `Usia ${age}`
}
