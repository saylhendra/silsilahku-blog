import { describe, expect, it } from 'vitest'
import type { PrivatePerson } from '../shared/types/family'
import { buildChartFor, type ChartNode } from '../shared/utils/chart'
import { chartCardMeta, chartCardName, chartLabelLines, chartPrintDate, missingSpouseLabel } from '../shared/utils/chart-view'
import { flatten, publicPersons } from './chart-fixtures'
import { marriages } from './fixtures'

/**
 * Every text the chart page renders for a chart, in DOM order (cards, spouse cards, missing-spouse labels).
 * Mirrors ChartBranch/ChartPersonCard: they print only these helpers' output plus nickname and nasab.
 */
const pageTexts = (root: ChartNode): string[] => flatten(root).flatMap(n => [
  chartCardName(n.card), n.card.nickname ?? '', n.card.nasab ?? '', chartCardMeta(n.card, { isReference: n.isReference }).join(' · '),
  ...n.unions.flatMap(u => u.spouse
    ? [chartCardName(u.spouse), u.spouse.nickname ?? '', u.spouse.nasab ?? '', chartCardMeta(u.spouse, { isSpouse: true }).join(' · ')]
    : [missingSpouseLabel(n.card.gender)]),
])

describe('chartCardName', () => {
  it('prefixes the deceased marker', () => {
    expect(chartCardName({ deceasedMarker: 'Alm.', fullName: 'Ahmad Contoh' })).toBe('Alm. Ahmad Contoh')
    expect(chartCardName({ deceasedMarker: 'Almh.', fullName: 'Siti Contoh' })).toBe('Almh. Siti Contoh')
  })

  it('shows the plain name for a living person', () => {
    expect(chartCardName({ deceasedMarker: '', fullName: 'Budi Contoh' })).toBe('Budi Contoh')
  })
})

describe('chartCardMeta', () => {
  it('lists generation, birth order, age and the reference note in order', () => {
    expect(chartCardMeta({ generation: 3, birthOrder: 2, ageText: 'Usia 40 tahun' }, { isReference: true }))
      .toEqual(['Generasi 3', 'Anak ke-2', 'Usia 40 tahun', 'lihat di cabang lain'])
  })

  it('skips unknown birth order and age', () => {
    expect(chartCardMeta({ generation: 1, birthOrder: null, ageText: null })).toEqual(['Generasi 1'])
  })

  it('shows only the age on a spouse card (no generation, no birth order)', () => {
    expect(chartCardMeta({ generation: 2, birthOrder: 3, ageText: 'Usia 52 tahun' }, { isSpouse: true }))
      .toEqual(['Usia 52 tahun'])
    expect(chartCardMeta({ generation: 2, birthOrder: 1, ageText: null }, { isSpouse: true })).toEqual([])
  })

  it('keeps generation and birth order on a non-spouse card', () => {
    expect(chartCardMeta({ generation: 2, birthOrder: 1, ageText: null }, { isSpouse: false }))
      .toEqual(['Generasi 2', 'Anak ke-1'])
  })
})

describe('chartPrintDate', () => {
  it('uses the Asia/Jakarta calendar date, not UTC', () => {
    // 30 June 18:00 UTC is already 1 July 01:00 in Jakarta (UTC+7).
    expect(chartPrintDate(new Date('2024-06-30T18:00:00Z'))).toBe('1 Juli 2024')
    expect(chartPrintDate(new Date('2024-06-30T16:59:00Z'))).toBe('30 Juni 2024')
  })

  it('defaults to the current moment', () => {
    expect(chartPrintDate()).toMatch(/^\d{1,2} \S+ \d{4}$/)
  })
})

describe('missingSpouseLabel', () => {
  it('names the missing parent by the gender of the known one', () => {
    expect(missingSpouseLabel('L')).toBe('ibu belum dicatat')
    expect(missingSpouseLabel('P')).toBe('ayah belum dicatat')
  })
})

describe('chart page text for visitors and members (D5)', () => {
  const privateViews: PrivatePerson[] = publicPersons.map(x => ({
    ...x,
    birthDate: '1971-02-03',
    birthPlace: 'Kota Rahasia Contoh',
    deathDate: x.isDeceased ? '2020-09-08' : null,
    deathPlace: x.isDeceased ? 'Desa Rahasia Contoh' : null,
    bio: 'Catatan Rahasia Contoh',
    updatedAt: '2024-06-01T00:00:00.000Z',
  }))

  it('renders the same texts from public and private payloads', () => {
    const visitor = pageTexts(buildChartFor('root', publicPersons, marriages)!)
    const member = pageTexts(buildChartFor('root', privateViews, marriages)!)
    expect(member).toEqual(visitor)
    expect(visitor).toContain('ibu belum dicatat')
  })

  it('never shows generation or birth order on spouse cards', () => {
    const root = buildChartFor('root', publicPersons, marriages)!
    const spouses = flatten(root).flatMap(n => n.unions.flatMap(u => u.spouse ? [u.spouse] : []))
    expect(spouses.length).toBeGreaterThan(0)
    for (const s of spouses) {
      expect(chartCardMeta(s, { isSpouse: true }).join(' · ')).not.toMatch(/Generasi|Anak ke-/)
    }
  })

  it('never renders dates, places or notes', () => {
    const text = pageTexts(buildChartFor('root', privateViews, marriages)!).join('\n')
    for (const secret of ['1971', '2020-09-08', 'Kota Rahasia Contoh', 'Desa Rahasia Contoh', 'Catatan Rahasia Contoh', '2024-06-01']) {
      expect(text).not.toContain(secret)
    }
  })
})

describe('chartLabelLines', () => {
  const card = { nickname: 'Mbah Uji', birthOrder: 2, ageText: 'Usia 51 tahun' }

  it('lists nickname, birth order and age', () => {
    expect(chartLabelLines(card)).toEqual(['(Mbah Uji)', 'Anak ke-2', 'Usia 51 tahun'])
  })

  it('leaves out the birth order of a spouse', () => {
    expect(chartLabelLines(card, true)).toEqual(['(Mbah Uji)', 'Usia 51 tahun'])
  })

  it('leaves out unknown values', () => {
    expect(chartLabelLines({ nickname: null, birthOrder: null, ageText: null })).toEqual([])
  })
})
