<template>
  <li>
    <NuxtLink
      :to="`/k/${slug}/orang/${person.id}`"
      class="list-link"
    >
      <PersonAvatar
        :person="person"
        size="sm"
      />
      <span class="text">
        <span class="small muted">{{ label }}</span>
        <strong>
          <span
            v-if="person.isDeceased"
            class="muted"
          >{{ `${deceasedPrefix(person)} ` }}</span>{{ person.fullName }}
        </strong>
        <NasabLine
          :person="person"
          :by-id="byId"
        />
      </span>
    </NuxtLink>
  </li>
</template>

<script setup lang="ts">
import type { PersonView } from '#shared/types/family'

defineProps<{ person: PersonView, slug: string, byId: ReadonlyMap<string, PersonView>, label: string }>()
</script>

<style scoped>
.text { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
</style>
