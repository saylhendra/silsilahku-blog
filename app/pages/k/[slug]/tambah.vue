<template>
  <main class="container page">
    <NuxtLink
      :to="backTo"
      class="small back"
    >‹ Kembali</NuxtLink>
    <h1>{{ title }}</h1>
    <p
      v-if="note"
      class="muted small"
    >
      {{ note }}
    </p>
    <div
      v-if="data && hasRelation"
      class="btn-row modes"
      role="group"
      aria-label="Cara menambah"
    >
      <button
        class="btn"
        type="button"
        :aria-pressed="!existing"
        @click="existing = false"
      >
        Orang baru
      </button>
      <button
        class="btn"
        type="button"
        :aria-pressed="existing"
        @click="existing = true"
      >
        Sudah tercatat
      </button>
    </div>
    <p
      v-else-if="data"
      class="muted small"
    >
      Orangnya sudah tercatat di keluarga lain? Buka profil pasangan atau orang tuanya di pohon ini, pilih “+ Tambah istri/suami” atau “+ Tambah anak”, lalu “Sudah tercatat”.
    </p>
    <LinkPersonForm
      v-if="data && hasRelation && existing"
      :gender="initial.gender"
      :exclude-ids="relatedIds"
      :on-save="linkExisting"
    />
    <PersonForm
      v-else-if="data"
      :key="String(route.fullPath)"
      :persons="persons"
      :initial="initial"
      :gender-locked="!!spouse || !!parentGender"
      submit-label="Simpan anggota"
      :on-save="save"
    />
    <p
      v-else-if="error"
      class="alert"
      role="alert"
    >
      Data keluarga belum bisa dimuat.
    </p>
    <LoadingSkeleton
      v-else-if="!data"
      message="Memuat formulir anggota…"
    />
  </main>
</template>

<script setup lang="ts">
import type { Gender } from '#shared/types/family'

definePageMeta({ middleware: 'auth' })

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const { data, error, persons, byId, refresh } = useFamily(slug)

const q = (k: string) => (typeof route.query[k] === 'string' ? (route.query[k] as string) : null)
// "+ Tambah ayah/ibu": the new person becomes the father (L) or mother (P) of `childOf`.
const child = computed(() => (q('childOf') ? byId.value.get(q('childOf')!) ?? null : null))
const parentGender = computed<Gender | null>(() => (child.value && (q('gender') === 'L' || q('gender') === 'P') ? q('gender') as Gender : null))
// A new parent is also recorded as the spouse of the child's other parent, when that parent exists.
const spouse = computed(() => {
  const otherParentId = child.value && parentGender.value ? (parentGender.value === 'L' ? child.value.motherId : child.value.fatherId) : null
  const spouseId = parentGender.value ? otherParentId : q('spouseOf')
  return spouseId ? byId.value.get(spouseId) ?? null : null
})
const initial = computed(() => ({
  fatherId: q('fatherId'),
  motherId: q('motherId'),
  gender: (parentGender.value ?? (spouse.value ? (spouse.value.gender === 'L' ? 'P' : 'L') : undefined)) as Gender | undefined,
}))
const spouseWord = computed(() => (spouse.value?.gender === 'L' ? 'istri' : 'suami'))
const title = computed(() => {
  if (parentGender.value) return `Tambah ${parentGender.value === 'L' ? 'ayah' : 'ibu'}`
  if (spouse.value) return `Tambah ${spouseWord.value}`
  return q('fatherId') || q('motherId') ? 'Tambah anak' : 'Tambah anggota'
})
const note = computed(() => {
  const asSpouse = spouse.value ? `${spouseWord.value} dari ${spouse.value.fullName}` : ''
  if (child.value && parentGender.value) {
    const asParent = `${parentGender.value === 'L' ? 'ayah' : 'ibu'} dari ${child.value.fullName}`
    return `Akan dicatat sebagai ${asParent}${asSpouse ? ` dan ${asSpouse}` : ''}.`
  }
  return asSpouse ? `Akan dicatat sebagai ${asSpouse}.` : ''
})
const backTo = computed(() => {
  const ref = q('childOf') ?? q('spouseOf') ?? q('fatherId') ?? q('motherId')
  return ref ? `/k/${slug.value}/orang/${ref}` : `/k/${slug.value}`
})

/** Who the person is linked to: the same fields for a new person and for someone already recorded. */
const relation = computed(() => ({
  spouseOfId: spouse.value?.id ?? null,
  childOfId: parentGender.value ? child.value!.id : null,
}))
const existing = ref(false)
const relatedIds = computed(() => [relation.value.spouseOfId, relation.value.childOfId, q('fatherId'), q('motherId')].filter(id => id !== null))
const hasRelation = computed(() => relatedIds.value.length > 0)

/** Opens the right profile after saving; after "+ Tambah ayah/ibu" the child, so the other parent is one tap away. */
async function finish(personId: string) {
  await refresh()
  await navigateTo(`/k/${slug.value}/orang/${relation.value.childOfId ?? personId}`)
}

/** Links someone already recorded, in this family or another one. */
async function linkExisting(personId: string) {
  await $fetch(`/api/v1/families/${slug.value}/links`, {
    method: 'POST',
    body: { personId, ...relation.value, fatherId: q('fatherId'), motherId: q('motherId') },
  })
  await finish(personId)
}

/** Creates a new person with the relation. */
async function save(body: Record<string, unknown>) {
  const res = await $fetch<{ data: { id: string } }>(`/api/v1/families/${slug.value}/persons`, {
    method: 'POST',
    body: { ...body, ...relation.value },
  })
  await finish(res.data.id)
}
</script>

<style scoped>
.modes { margin: 12px 0 16px; }
.modes .btn { flex: 1; }
.modes [aria-pressed=true] { background: var(--accent); color: var(--accent-text); }
.back { display: inline-flex; min-height: 44px; align-items: center; text-decoration: none; color: var(--text-muted); }
</style>
