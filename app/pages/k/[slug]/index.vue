<template>
  <main class="container page">
    <div
      v-if="error"
      class="alert"
      role="alert"
    >
      <p>{{ error.statusCode === 404 ? 'Keluarga tidak ditemukan.' : 'Data keluarga belum bisa dimuat.' }}</p>
      <NuxtLink
        v-if="error.statusCode === 404"
        to="/?pilih"
        class="btn"
      >Pilih keluarga</NuxtLink>
      <button
        v-else
        type="button"
        class="btn"
        @click="refresh()"
      >
        Coba lagi
      </button>
    </div>
    <template v-else-if="data">
      <NuxtLink
        to="/?pilih"
        class="change-family small"
      >⇄ Ganti keluarga</NuxtLink>
      <header class="family-head">
        <div class="head-copy">
          <span class="eyebrow">Silsilah keluarga</span>
          <h1>{{ data.family.name }}</h1>
          <p v-if="data.family.description">
            {{ data.family.description }}
          </p>
          <p class="family-stats">
            {{ people.length }} profil tercatat <span v-if="maxGeneration"> · {{ maxGeneration }} generasi</span>
          </p>
        </div>
      </header>
      <FamilyTreeSwitcher
        :trees="data.trees"
        :slug="slug"
      />
      <FamilyArchiveSummary
        :slug="slug"
        :root-person-id="data.family.rootPersonId"
        :persons="people"
        :marriages="data.marriages"
      />

      <div class="browse">
        <label
          class="sr-only"
          for="search"
        >Cari anggota keluarga</label>
        <div class="search-row">
          <BrowseIcon name="search" />
          <input
            id="search"
            ref="searchInput"
            v-model="query"
            class="input"
            type="search"
            placeholder="Cari nama atau panggilan"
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
        <div
          class="views"
          role="group"
          aria-label="Tampilan keluarga"
        >
          <button
            class="btn"
            :aria-pressed="!directory && !searching"
            @click="changeView(false)"
          >
            <BrowseIcon name="tree" />
            Pohon
          </button>
          <button
            class="btn"
            :aria-pressed="directory && !searching"
            @click="changeView(true)"
          >
            <BrowseIcon name="people" />
            Anggota
          </button>
          <NuxtLink
            :to="`/k/${slug}/bagan`"
            class="btn"
            aria-label="Bagan silsilah (cetak)"
          >
            <BrowseIcon name="chart" />
            Bagan
          </NuxtLink>
          <NuxtLink
            :to="`/k/${slug}/galeri`"
            class="btn"
            aria-label="Galeri keluarga"
          >
            <BrowseIcon name="gallery" />
            Galeri
          </NuxtLink>
        </div>
      </div>

      <section v-if="searching || directory">
        <h2>{{ searching ? 'Hasil pencarian' : 'Daftar anggota' }}</h2>
        <p
          class="muted"
          role="status"
        >
          {{ results.length }} anggota{{ searching ? ' ditemukan' : ' keluarga' }}
        </p>
        <ul
          v-if="results.length"
          class="list card"
        >
          <li
            v-for="p in results.slice(0, limit)"
            :key="p.id"
          >
            <NuxtLink
              :to="`/k/${slug}/orang/${p.id}`"
              class="list-link"
            >
              <PersonAvatar
                :person="p"
                size="md"
              />
              <span class="result-name"><strong>{{ displayName(p) }}</strong>
                <NasabLine
                  :person="p"
                  :by-id="byId"
                  :depth="4"
                />
              </span>
              <span aria-hidden="true">›</span>
            </NuxtLink>
          </li>
        </ul>
        <button
          v-if="results.length > limit"
          class="btn more"
          @click="limit += 30"
        >
          Tampilkan lebih banyak
        </button>
        <p v-if="searching && !results.length">
          Coba potongan nama atau nama panggilan.
        </p>
      </section>

      <section
        v-else
        class="tree-view"
      >
        <h2>Pohon silsilah</h2>
        <template v-if="tree">
          <p class="muted">
            Pilih nama untuk melihat profil atau + untuk membuka cabang.
          </p>
          <div
            v-if="maxGeneration > 1"
            class="btn-row tree-tools"
          >
            <button
              class="btn"
              type="button"
              @click="expandAll"
            >
              Buka semua
            </button>
            <button
              class="btn"
              type="button"
              @click="collapseAll"
            >
              Tutup semua
            </button>
          </div>
          <ul class="tree card">
            <TreeBranch
              :node="tree"
              :slug="slug"
            />
          </ul>
        </template>
        <p
          v-else
          class="muted"
        >
          Leluhur utama belum ditetapkan.
        </p>
        <p
          v-if="unlinked.length"
          class="muted"
        >
          {{ unlinked.length }} anggota belum terhubung ke pohon.
          <button
            class="text-action"
            @click="changeView(true)"
          >
            Lihat daftar anggota
          </button>
        </p>
      </section>
      <NuxtLink
        v-if="data.detailed"
        :to="`/k/${slug}/tambah`"
        class="btn btn-primary more"
      >+ Tambah anggota</NuxtLink>
    </template>
    <LoadingSkeleton
      v-else
      message="Memuat silsilah keluarga…"
    />
  </main>
</template>

<script setup lang="ts">
import type { PersonView } from '#shared/types/family'
import { initialExpansion, setAll } from '#shared/utils/expansion'
import type { TreeNode } from '#shared/utils/tree'

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const { data, error, refresh, people, byId, tree } = useFamily(slug)
definePageMeta({ key: route => String(route.params.slug) })
const query = useState(`member-query-${slug.value}`, () => '')
const directory = useState(`member-directory-${slug.value}`, () => false)
const limit = useState(`member-limit-${slug.value}`, () => 30)
const searchInput = ref<HTMLInputElement>()
const searching = computed(() => Boolean(query.value.trim()))
watch(query, () => {
  limit.value = 30
})

function clearSearch() {
  query.value = ''
  searchInput.value?.focus()
}
function changeView(list: boolean) {
  query.value = ''
  directory.value = list
}

useHead(() => ({ title: data.value && data.value.family.name !== 'Silsilahku' ? `${data.value.family.name} · Silsilahku` : 'Silsilahku' }))

const expansion = useState(`tree-expansion-${slug.value}`, initialExpansion)
provide('tree-expansion', expansion)

function walk(node: TreeNode<PersonView> | null, fn: (n: TreeNode<PersonView>) => void) {
  if (!node) return
  fn(node)
  node.unions.forEach(u => u.children.forEach(c => walk(c, fn)))
}

const stats = computed(() => {
  let max = 0
  const inTree = new Set<string>()
  walk(tree.value, (n) => {
    max = Math.max(max, n.generation)
    inTree.add(n.person.id)
    n.unions.forEach(u => u.spouse && inTree.add(u.spouse.id))
  })
  return { max, inTree }
})
const maxGeneration = computed(() => stats.value.max)
const unlinked = computed(() => people.value.filter(p => !stats.value.inTree.has(p.id)))

function expandAll() {
  expansion.value = setAll(true)
}
function collapseAll() {
  expansion.value = setAll(false)
}

const results = computed(() => {
  const q = query.value.trim().toLowerCase()
  return people.value
    .filter(p => p.fullName.toLowerCase().includes(q) || p.nickname?.toLowerCase().includes(q))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'))
})
</script>

<style scoped src="~/assets/css/family.css"></style>
