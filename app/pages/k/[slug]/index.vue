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
        to="/"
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
      <header class="family-head">
        <div class="head-copy">
          <h1>{{ data.family.name }}</h1>
          <p v-if="data.family.description">
            {{ data.family.description }}
          </p>
          <p class="family-stats">
            {{ persons.length }} profil tercatat <span v-if="maxGeneration"> · {{ maxGeneration }} generasi</span>
          </p>
        </div>
        <div
          aria-hidden="true"
          class="tree-mark"
        >
          <i /><i /><i />
        </div>
      </header>
      <FamilyArchiveSummary
        :slug="slug"
        :root-person-id="data.family.rootPersonId"
        :persons="persons"
        :marriages="data.marriages"
      />

      <div class="browse">
        <label for="search">Cari anggota keluarga</label>
        <div class="search-row">
          <input
            id="search"
            ref="searchInput"
            v-model="query"
            class="input"
            type="search"
            placeholder="Nama lengkap atau nama panggilan"
            autocomplete="off"
          >
          <button
            v-if="query"
            type="button"
            class="btn"
            @click="clearSearch"
          >
            Hapus pencarian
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
            Pohon silsilah
          </button>
          <button
            class="btn"
            :aria-pressed="directory && !searching"
            @click="changeView(true)"
          >
            Daftar anggota
          </button>
          <NuxtLink
            :to="`/k/${slug}/bagan`"
            class="btn"
          >Bagan silsilah (cetak)</NuxtLink>
          <NuxtLink
            :to="`/k/${slug}/galeri`"
            class="btn"
          >Galeri keluarga</NuxtLink>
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

      <section v-else>
        <h2>Pohon silsilah</h2>
        <template v-if="tree">
          <p class="muted">
            Pilih nama untuk melihat profil. Gunakan tombol + untuk melihat keturunannya.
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
              Buka semua cabang
            </button>
            <button
              class="btn"
              type="button"
              @click="collapseAll"
            >
              Tutup semua cabang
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
        v-if="loggedIn"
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
const { loggedIn } = useUserSession()
const { data, error, refresh, persons, byId, tree } = useFamily(slug)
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
const unlinked = computed(() => persons.value.filter(p => !stats.value.inTree.has(p.id)))

function expandAll() {
  expansion.value = setAll(true)
}
function collapseAll() {
  expansion.value = setAll(false)
}

const results = computed(() => {
  const q = query.value.trim().toLowerCase()
  return persons.value
    .filter(p => p.fullName.toLowerCase().includes(q) || p.nickname?.toLowerCase().includes(q))
    .sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'))
})
</script>

<style scoped>
.family-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: clamp(20px, 4vw, 40px); background: #244c40; color: #fff9e9; border-radius: 18px; }
.head-copy { min-width: 0; overflow-wrap: anywhere; }
.family-head h1 { margin: 0; font-size: clamp(1.8rem, 4vw, 2.7rem); }
.family-head p { margin: .55rem 0 0; }
.family-stats { color: #dbe8d7; }
.tree-mark { position: relative; width: 94px; height: 64px; flex: none; color: #cfdaaf; }
.tree-mark::before { content: ''; position: absolute; inset: 30px 14px 14px; border: 2px solid; border-bottom: 0; border-radius: 5px 5px 0 0; }
.tree-mark::after { content: ''; position: absolute; left: 46px; top: 17px; height: 14px; border-left: 2px solid; }
.tree-mark i { position: absolute; width: 20px; height: 20px; border: 2px solid; border-radius: 50%; background: #244c40; }
.tree-mark i:first-child { left: 37px; }
.tree-mark i:nth-child(2) { left: 5px; bottom: 0; }
.tree-mark i:last-child { right: 5px; bottom: 0; }
.browse { margin: 1.4rem 0; }
.browse label { display: block; font-weight: 700; margin-bottom: 6px; }
.search-row, .views { display: flex; flex-wrap: wrap; gap: 8px; }
.search-row input { flex: 1 1 14rem; }
.views { margin-top: 16px; }
.views [aria-pressed=true] { background: var(--accent); color: var(--accent-text); border-color: var(--accent); }
.tree { margin: 0; padding: clamp(6px, 2vw, 18px); }
.tree-tools { margin-bottom: 12px; }
.result-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.more { margin-top: 16px; }
.text-action { background: none; border: 0; color: var(--accent); font: inherit; text-decoration: underline; min-height: 44px; cursor: pointer; }
@media (max-width: 480px) { .tree-mark { display: none; } }
</style>
