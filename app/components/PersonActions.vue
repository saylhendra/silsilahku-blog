<template>
  <section class="actions">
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
        v-if="!hasUnions"
        class="btn"
        :to="{ path: `/k/${slug}/tambah`, query: person.gender === 'L' ? { fatherId: person.id } : { motherId: person.id } }"
      >
        + Tambah anak
      </NuxtLink>
      <template v-if="canBeRoot">
        <NuxtLink
          class="btn"
          :to="`/k/${slug}/orang/${person.id}/pohon`"
        >
          Buat pohon baru dari sini
        </NuxtLink>
        <button
          v-if="isAboveRoot"
          class="btn"
          type="button"
          :disabled="saving"
          @click="setRoot"
        >
          Jadikan leluhur utama pohon ini
        </button>
      </template>
    </div>
    <p
      v-if="message"
      class="field-error"
      role="alert"
    >
      {{ message }}
    </p>
  </section>
</template>

<script setup lang="ts">
import type { FamilyPayload, PersonView } from '#shared/types/family'

/** Member actions on the person page. Admins can also start a tree here or move this tree's root up to here. */
const props = defineProps<{ person: PersonView, family: FamilyPayload, hasUnions: boolean, refresh: () => Promise<void> }>()

const { user } = useUserSession()
const slug = computed(() => props.family.family.slug)
const canBeRoot = computed(() => user.value?.role === 'admin' && !props.family.trees.some(t => t.rootPersonId === props.person.id))
const isAboveRoot = computed(() => {
  const root = props.family.family.rootPersonId
  return !root || ancestorIds(root, new Map(props.family.persons.map(p => [p.id, p]))).includes(props.person.id)
})
const saving = ref(false)
const message = ref('')

/** Makes this older ancestor the root of the current tree, then shows the tree. */
async function setRoot() {
  if (!window.confirm(`Jadikan ${props.person.fullName} leluhur utama ${props.family.family.name}? Nomor generasi akan bergeser.`)) return
  saving.value = true
  message.value = ''
  try {
    await $fetch(`/api/v1/families/${slug.value}`, { method: 'PATCH', body: { rootPersonId: props.person.id } })
    await props.refresh()
    await navigateTo(`/k/${slug.value}`)
  }
  catch (err) {
    message.value = apiErrorMessage(err)
  }
  finally {
    saving.value = false
  }
}
</script>

<style scoped>
.actions { margin-top: 8px; }
</style>
