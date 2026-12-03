import { isPrivatePerson, type PersonView } from '../types/family'

const jakartaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
})

/**
 * Whole years of age, using the Asia/Jakarta calendar date. A deceased person is measured
 * up to the date of death. Only this number is public (D4); the dates stay members-only.
 * @param birthDate Birth date as 'YYYY-MM-DD', or null.
 * @param deathDate Death date as 'YYYY-MM-DD', or null.
 * @param isDeceased True when the person has died.
 * @param now The current moment (injectable for tests).
 * @returns Years (0 for infants), or null when a date is missing, out of order, or in the future.
 */
export function ageYears(birthDate: string | null, deathDate: string | null, isDeceased: boolean, now = new Date()): number | null {
  if (!birthDate) return null
  const today = jakartaDate.format(now)
  const end = isDeceased ? deathDate : today
  if (!end || end < birthDate || end > today) return null

  const years = Number(end.slice(0, 4)) - Number(birthDate.slice(0, 4))
  return end.slice(5) < birthDate.slice(5) ? years - 1 : years
}

/**
 * Indonesian age text for any person view. Uses the server-computed `ageYears`; a private
 * view without it is computed from its own dates.
 * @param person The person view (public or private).
 * @param now The current moment (injectable for tests).
 * @returns "Usia N tahun", "Usia kurang dari 1 tahun", "Wafat pada usia ...", or null when unknown.
 */
export function ageLabel(person: PersonView, now = new Date()): string | null {
  const years = typeof person.ageYears === 'number'
    ? person.ageYears
    : isPrivatePerson(person) ? ageYears(person.birthDate, person.deathDate, person.isDeceased, now) : null
  if (years === null) return null
  const age = years === 0 ? 'kurang dari 1 tahun' : `${years} tahun`
  return person.isDeceased ? `Wafat pada usia ${age}` : `Usia ${age}`
}
