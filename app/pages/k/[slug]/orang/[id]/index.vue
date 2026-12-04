<template>
  <main class="container page">
    <NuxtLink
      :to="`/k/${slug}`"
      class="small back"
    >‹ Kembali ke keluarga</NuxtLink>
    <p
      v-if="error"
      class="alert"
    >
      Data belum bisa dimuat.
    </p>
    <p
      v-else-if="data && !person"
      class="alert"
    >
      Anggota keluarga tidak ditemukan.
    </p>

    <template v-else-if="person">
      <section class="hero">
        <PersonPhotoZoom
          :person="person"
          size="lg"
          :extra-urls="extraUrls"
        />
        <div>
          <h1>
            <span
              v-if="person.isDeceased"
              class="muted"
            >{{ `${deceasedPrefix(person)} ` }}</span>{{ person.fullName }}
          </h1>
          <p
            v-if="person.nickname"
            class="muted"
          >
            “{{ person.nickname }}”
          </p>
          <NasabLine
            :person="person"
            :by-id="byId"
            :depth="12"
          />
          <p class="small muted">
            {{ person.gender === 'L' ? 'Laki-laki' : 'Perempuan' }}
            <template v-if="generation">
              · Generasi ke-{{ generation }}
            </template>
            <template v-if="person.birthOrder">
              · Anak ke-{{ person.birthOrder }}
            </template>
            <template v-if="age">
              · {{ age }}
            </template>
          </p>
        </div>
      </section>
      <PersonPhotoSection :person="person" />

      <section
        v-if="detail"
        class="card stack"
      >
        <dl class="facts">
          <template v-if="detail.birthDate || detail.birthPlace">
            <dt>Lahir</dt>
            <dd>{{ [detail.birthPlace, formatDate(detail.birthDate)].filter(Boolean).join(', ') }}</dd>
          </template>
          <template v-if="detail.isDeceased">
            <dt>Wafat</dt>
            <dd>{{ [detail.deathPlace, formatDate(detail.deathDate)].filter(Boolean).join(', ') || '—' }}</dd>
          </template>
        </dl>
        <p
          v-if="detail.bio"
          class="bio"
        >
          {{ detail.bio }}
        </p>
        <p
          v-if="!detail.birthDate && !detail.birthPlace && !detail.isDeceased && !detail.bio"
          class="muted small"
        >
          Belum ada detail.
        </p>
      </section>
      <p
        v-else
        class="alert alert-info small"
      >
        <NuxtLink :to="{ path: '/masuk', query: { redirect: route.fullPath } }">Masuk</NuxtLink> untuk melihat tanggal lahir dan catatan.
      </p>

      <h2>Orang tua</h2>
      <ul class="list card">
        <PersonRow
          v-if="father"
          :person="father"
          :slug="slug"
          :by-id="byId"
          label="Ayah"
        />
        <li
          v-else
          class="empty muted small"
        >
          Ayah belum dicatat
          <NuxtLink
            v-if="canAddParent"
            class="add-parent"
            :to="{ path: `/k/${slug}/tambah`, query: { childOf: person.id, gender: 'L' } }"
          >+ Tambah ayah</NuxtLink>
        </li>
        <PersonRow
          v-if="mother"
          :person="mother"
          :slug="slug"
          :by-id="byId"
          label="Ibu"
        />
        <li
          v-else
          class="empty muted small"
        >
          Ibu belum dicatat
          <NuxtLink
            v-if="canAddParent"
            class="add-parent"
            :to="{ path: `/k/${slug}/tambah`, query: { childOf: person.id, gender: 'P' } }"
          >+ Tambah ibu</NuxtLink>
        </li>
      </ul>

      <template v-if="node && node.unions.length">
        <h2>Pasangan &amp; anak</h2>
        <div
          v-for="(u, i) in node.unions"
          :key="u.spouse?.id ?? `u${i}`"
          class="card union"
        >
          <p class="union-head">
            <NuxtLink
              v-if="u.spouse"
              :to="`/k/${slug}/orang/${u.spouse.id}`"
              class="spouse-link"
            >
              <PersonAvatar :person="u.spouse" />
              <span class="spouse-text">
                <strong>{{ u.spouse.fullName }}</strong>
                <span class="small muted">{{ person.gender === 'L' ? 'Istri' : 'Suami' }}{{ marriageLabel(u.marriageId) }}</span>
              </span>
            </NuxtLink>
            <span
              v-else
              class="muted"
            >{{ person.gender === 'L' ? 'Ibu' : 'Ayah' }} belum dicatat</span>
          </p>
          <ul
            v-if="u.children.length"
            class="list"
          >
            <PersonRow
              v-for="c in u.children"
              :key="c.person.id"
              :person="c.person"
              :slug="slug"
              :by-id="byId"
              :depth="3"
              :label="c.person.birthOrder ? `Anak ke-${c.person.birthOrder}` : 'Anak'"
            />
          </ul>
          <p
            v-else
            class="small muted"
          >
            Belum ada anak tercatat.
          </p>
          <NuxtLink
            v-if="loggedIn && u.spouse"
            class="btn add-child"
            :to="{ path: `/k/${slug}/tambah`, query: person.gender === 'L' ? { fatherId: person.id, motherId: u.spouse.id } : { fatherId: u.spouse.id, motherId: person.id } }"
          >
            + Tambah anak
          </NuxtLink>
        </div>
      </template>

      <template v-if="siblings.full.length || siblings.half.length">
        <h2>Saudara</h2>
        <ul class="list card">
          <PersonRow
            v-for="s in siblings.full"
            :key="s.id"
            :person="s"
            :slug="slug"
            :by-id="byId"
            :show-relation="false"
            label="Saudara kandung"
          />
          <PersonRow
            v-for="s in siblings.half"
            :key="s.id"
            :person="s"
            :slug="slug"
            :by-id="byId"
            :show-relation="false"
            label="Saudara se-ayah/se-ibu"
          />
        </ul>
      </template>

      <section
        v-if="loggedIn"
        class="actions"
      >
        <h2>Kelola</h2>
        <div class="btn-row">
          <NuxtLink
            class="btn"
            :to="`/k/${slug}/orang/${person.id}/ubah`"
          >Ubah data</NuxtLink>
          <NuxtLink
            class="btn"
            :to="{ path: `/k/${slug}/tambah`, query: { spouseOf: person.id, gender: person.gender === 'L' ? 'P' : 'L' } }"
          >
            + Tambah {{ person.gender === 'L' ? 'istri' : 'suami' }}
          </NuxtLink>
          <NuxtLink
            v-if="!node?.unions.length"
            class="btn"
            :to="{ path: `/k/${slug}/tambah`, query: person.gender === 'L' ? { fatherId: person.id } : { motherId: person.id } }"
          >
            + Tambah anak
          </NuxtLink>
        </div>
      </section>
    </template>
    <LoadingSkeleton
      v-else
      message="Memuat profil keluarga…"
    />
  </main>
</template>

<script setup lang="ts">
import { isPrivatePerson, type PrivateMarriage } from '#shared/types/family'

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const id = computed(() => String(route.params.id))
const { loggedIn } = useUserSession()
const { data, error, persons, byId } = useFamily(slug)

const person = computed(() => byId.value.get(id.value) ?? null)
const { urls: extraUrls } = usePhotoList(() => `/api/v1/persons/${id.value}/photos`)
const age = computed(() => person.value && ageLabel(person.value))
const detail = computed(() => (person.value && isPrivatePerson(person.value) ? person.value : null))
const father = computed(() => (person.value?.fatherId ? byId.value.get(person.value.fatherId) : undefined))
const mother = computed(() => (person.value?.motherId ? byId.value.get(person.value.motherId) : undefined))
const node = computed(() => (person.value ? buildDescendantTree(person.value.id, persons.value, data.value?.marriages ?? [], 1) : null))
const siblings = computed(() => (person.value ? siblingsOf(person.value, persons.value) : { full: [], half: [] }))
// Shortcut for an empty parent slot: members only, descendants and their spouses only (one level out).
const canAddParent = computed(() => loggedIn.value && !!person.value
  && canAddParentTo(person.value.id, data.value?.family.rootPersonId ?? null, byId.value, data.value?.marriages ?? []))
const generation = computed(() => {
  const root = data.value?.family.rootPersonId
  return root && person.value ? generationOf(person.value.id, root, byId.value) : null
})

useHead(() => ({ title: person.value ? `${person.value.fullName} · Silsilahku` : 'Silsilahku' }))

const STATUS: Record<string, string> = { married: '', divorced: ' (cerai)', widowed: ' (wafat)' }
function marriageLabel(marriageId: string | null) {
  const m = data.value?.marriages.find(x => x.id === marriageId) as PrivateMarriage | undefined
  return m?.status ? STATUS[m.status] : ''
}

function formatDate(d: string | null) {
  if (!d) return ''
  return new Date(`${d}T00:00:00Z`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}
</script>

<style scoped>
.back { display: inline-flex; min-height: 44px; align-items: center; text-decoration: none; color: var(--text-muted); }
.hero { display: flex; gap: 16px; align-items: flex-start; margin-bottom: 16px; }
.hero h1 { margin-top: 4px; overflow-wrap: anywhere; }
.hero p { margin: 2px 0; }
.facts { display: grid; grid-template-columns: max-content 1fr; gap: 6px 16px; margin: 0; }
.facts dt { font-weight: 600; }
.facts dd { margin: 0; }
.bio { white-space: pre-line; margin: 0; }
.empty { padding: 12px 4px; }
.add-parent { display: inline-flex; min-height: 44px; align-items: center; margin-left: 8px; font-weight: 600; }
.union + .union { margin-top: 12px; }
.union { padding: 0 16px 16px; }
.union-head {
  margin: 0 -16px 4px;
  padding: 12px 16px;
  background: var(--bg-alt);
  border-radius: var(--radius) var(--radius) 0 0;
  border-bottom: 2px solid color-mix(in srgb, var(--accent) 45%, var(--border));
}
.spouse-link { display: inline-flex; align-items: center; gap: 10px; max-width: 100%; min-height: 44px; text-decoration: none; }
.spouse-link:hover strong { text-decoration: underline; }
.spouse-text { display: grid; min-width: 0; overflow-wrap: anywhere; }
.add-child { margin-top: 8px; }
.actions { margin-top: 8px; }
</style>
