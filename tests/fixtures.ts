import type { TreeMarriage, TreePerson } from '../shared/utils/tree'

// Dummy names only. Never put real family data in tests.
export const p = (id: string, fullName: string, gender: 'L' | 'P', fatherId: string | null = null, motherId: string | null = null, birthOrder: number | null = null, birthDate: string | null = null): TreePerson & { nickname: null, isDeceased: boolean } =>
  ({ id, fullName, gender, fatherId, motherId, birthOrder, birthDate, nickname: null, isDeceased: false })

export const persons = [
  p('root', 'Priyo Contoh', 'L'),
  p('w1', 'Sri Contoh', 'P'),
  p('w2', 'Lastri Contoh', 'P'),
  p('a', 'Ahmad Contoh', 'L', 'root', 'w1', 1),
  p('b', 'Siti Contoh', 'P', 'root', 'w1', 2),
  p('c', 'Budi Contoh', 'L', 'root', 'w2', 1),
  p('d', 'Dewi Contoh', 'P', 'root', null),
  p('a-w', 'Rina Luar', 'P'),
  p('a1', 'Fatimah Contoh', 'P', 'a', 'a-w', null, '2001-05-01'),
  p('a2', 'Umar Contoh', 'L', 'a', 'a-w', null, '1999-01-01'),
  p('b-h', 'Joko Luar', 'L'),
  p('b1', 'Hasan Luar', 'L', 'b-h', 'b'),
]

export const marriages: TreeMarriage[] = [
  { id: 'm1', husbandId: 'root', wifeId: 'w1' },
  { id: 'm2', husbandId: 'root', wifeId: 'w2' },
  { id: 'm3', husbandId: 'a', wifeId: 'a-w' },
  { id: 'm4', husbandId: 'b-h', wifeId: 'b' },
]
