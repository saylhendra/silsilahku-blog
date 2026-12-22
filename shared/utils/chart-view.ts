import type { Gender } from '../types/family'
import type { ChartCard } from './chart'

/**
 * Name line of a chart card: the deceased marker (if any) followed by the full name.
 * Reads ChartCard fields only, so nothing private can reach the printed chart (D5).
 * @param card A chart card.
 * @returns For example "Alm. Ahmad Contoh" or "Siti Contoh".
 */
export function chartCardName(card: Pick<ChartCard, 'deceasedMarker' | 'fullName'>): string {
  return card.deceasedMarker ? `${card.deceasedMarker} ${card.fullName}` : card.fullName
}

/** Options for {@link chartCardMeta}. */
export interface ChartCardMetaOptions {
  /** True when the person is shown in full elsewhere on the chart. */
  isReference?: boolean
  /** True for a spouse card: only the age is shown (no generation, no birth order). */
  isSpouse?: boolean
}

/**
 * Meta parts shown under the name on a chart card, in display order:
 * "Generasi N", "Anak ke-N" (when known), the age text (when known) and,
 * for a reference node, "lihat di cabang lain". A spouse card shows only the age text.
 * @param card A chart card.
 * @param options Card role: reference node and/or spouse card.
 * @returns The parts; the card joins them with " · " (may be empty for a spouse card).
 */
export function chartCardMeta(
  card: Pick<ChartCard, 'generation' | 'birthOrder' | 'ageText'>,
  { isReference = false, isSpouse = false }: ChartCardMetaOptions = {},
): string[] {
  if (isSpouse) return card.ageText ? [card.ageText] : []
  const parts = [`Generasi ${card.generation}`]
  if (card.birthOrder !== null) parts.push(`Anak ke-${card.birthOrder}`)
  if (card.ageText) parts.push(card.ageText)
  if (isReference) parts.push('lihat di cabang lain')
  return parts
}

/**
 * Short lines under the name on a 3D chart label: nickname, "Anak ke-N" and age, each only when
 * known. A spouse has no birth order here, same rule as {@link chartCardMeta}.
 * @param card A chart card.
 * @param isSpouse True for a spouse card.
 * @returns The lines in display order (may be empty).
 */
export function chartLabelLines(card: Pick<ChartCard, 'nickname' | 'birthOrder' | 'ageText'>, isSpouse = false): string[] {
  const lines: string[] = []
  if (card.nickname) lines.push(`(${card.nickname})`)
  if (card.birthOrder !== null && !isSpouse) lines.push(`Anak ke-${card.birthOrder}`)
  if (card.ageText) lines.push(card.ageText)
  return lines
}

const jakartaLongDate = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric',
})

/**
 * Print date shown on the chart ("Dicetak <tanggal>"), as the Asia/Jakarta calendar date
 * (same rule as the public age, D4), so it does not depend on the device time zone.
 * @param now The current moment (injectable for tests).
 * @returns For example "1 Juli 2024".
 */
export function chartPrintDate(now = new Date()): string {
  return jakartaLongDate.format(now)
}

/**
 * Label for a union without a recorded spouse (same wording as the tree view).
 * @param gender Gender of the person whose spouse is missing.
 * @returns "ibu belum dicatat" for a man, "ayah belum dicatat" for a woman.
 */
export function missingSpouseLabel(gender: Gender): string {
  return gender === 'L' ? 'ibu belum dicatat' : 'ayah belum dicatat'
}
