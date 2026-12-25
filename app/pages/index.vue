<template>
  <main class="container page">
    <header class="family-head">
      <div class="head-copy">
        <span class="eyebrow">Silsilah keluarga</span>
        <h1>Pilih keluarga</h1>
        <p>Buka pohon silsilah keluarga besar Anda.</p>
        <p
          v-if="families.length"
          class="family-stats"
        >
          {{ families.length }} keluarga tercatat
        </p>
      </div>
    </header>

    <div
      v-if="error"
      class="alert notice"
      role="alert"
    >
      <p>Data keluarga belum bisa dimuat.</p>
      <button
        type="button"
        class="btn"
        :disabled="status === 'pending'"
        @click="refresh()"
      >
        Coba lagi
      </button>
    </div>
    <LoadingSkeleton
      v-else-if="!data || opening"
      class="notice"
      message="Memuat daftar keluarga…"
    />
    <div
      v-else-if="!families.length"
      class="card notice"
    >
      <strong>Belum ada keluarga yang tercatat.</strong>
      <p class="small muted">
        Pengelola dapat menambahkan keluarga pertama dari halaman Admin.
      </p>
    </div>
    <template v-else>
      <div
        v-if="families.length >= FAMILY_SEARCH_MIN"
        class="browse"
      >
        <label
          class="sr-only"
          for="family-search"
        >Cari keluarga</label>
        <div class="search-row">
          <BrowseIcon name="search" />
          <input
            id="family-search"
            ref="searchInput"
            v-model="query"
            class="input"
            type="search"
            placeholder="Cari nama keluarga atau leluhur"
            autocomplete="off"
          >
          <button
            v-if="query"
            type="button"
            class="clear"
            aria-label="Hapus pencarian"
            @click="clearSearch"
          >
            <BrowseIcon name="close" />
          </button>
        </div>
      </div>

      <section
        v-if="lastOpened && !searching"
        class="notice"
        aria-label="Terakhir dibuka"
      >
        <FamilyCard
          :family="lastOpened"
          last
        />
      </section>

      <section v-if="searching || listed.length">
        <h2 class="list-title">
          {{ searching ? 'Hasil pencarian' : lastOpened ? 'Keluarga lainnya' : 'Semua keluarga' }}
        </h2>
        <p
          class="small muted found"
          role="status"
        >
          {{ searching ? `${listed.length} keluarga ditemukan` : '' }}
        </p>
        <ul
          v-if="listed.length"
          class="family-grid"
        >
          <li
            v-for="f in listed"
            :key="f.id"
          >
            <FamilyCard :family="f" />
          </li>
        </ul>
        <div
          v-else
          class="card"
        >
          <p class="none">
            Tidak ada keluarga yang cocok. Coba potongan nama keluarga atau nama leluhurnya.
          </p>
          <button
            type="button"
            class="btn"
            @click="clearSearch"
          >
            Tampilkan semua keluarga
          </button>
        </div>
      </section>
    </template>
  </main>
</template>

<script setup lang="ts">
import type { FamilySummary } from '#shared/types/family'
import { FAMILY_SEARCH_MIN, searchFamilies } from '#shared/utils/family-choice'

const { data, error, refresh, status } = await useLazyFetch<{ data: FamilySummary[] }>('/api/v1/families')
const route = useRoute()
/** Set by "Ganti keluarga": show the list, also when a tree is remembered. */
const choosing = computed(() => route.query.pilih !== undefined)
const opening = ref(false)
const query = ref('')
const searchInput = ref<HTMLInputElement>()
/** Link name of the tree this browser opened last; known only after mount (localStorage). */
const lastSlug = ref<string | null>(null)

const families = computed(() => data.value?.data ?? [])
const searching = computed(() => Boolean(query.value.trim()))
const lastOpened = computed(() => families.value.find(f => f.slug === lastSlug.value) ?? null)
/** The search results, or every family except the one already shown on top. */
const listed = computed(() => searching.value
  ? searchFamilies(families.value, query.value)
  : families.value.filter(f => f !== lastOpened.value))

/** Empties the search box and keeps the cursor in it. */
function clearSearch() {
  query.value = ''
  searchInput.value?.focus()
}

/** Goes straight to the only tree, or to the one this browser opened last. */
function openFamily(saved: string | null) {
  const slug = familyToOpen(families.value.map(f => f.slug), saved, choosing.value)
  if (!slug) return
  opening.value = true
  return navigateTo(`/k/${slug}`, { replace: true })
}
// The server cannot read localStorage: it only handles the single tree, the browser does the rest once mounted.
if (data.value) await openFamily(null)
onMounted(() => {
  lastSlug.value = lastFamily()
  watch(data, () => openFamily(lastSlug.value), { immediate: true })
})

useHead(() => ({ title: choosing.value ? 'Pilih keluarga · Silsilahku' : 'Silsilahku' }))
</script>

<style scoped src="~/assets/css/family.css"></style>

<style scoped>
.notice { margin-top: 20px; }
.notice p { margin: 4px 0 10px; }
.list-title { font-size: 1.2rem; margin: 24px 0 0; }
.found { margin: 0 0 10px; }
.none { margin: 0 0 12px; }
.family-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 12px; }
/* Phones: a lower banner than the family page, so the families start higher on the screen. */
@media (max-width: 600px) {
  .family-head { background-size: 160px auto; }
  .head-copy { padding: 14px 18px 18px; background: linear-gradient(#12453e calc(100% - 58px), transparent); }
  .family-stats { max-width: 55%; }
}
</style>
