<template>
  <div class="picker">
    <label
      class="field"
      :for="inputId"
    >
      <span>{{ label }}</span>
    </label>
    <div
      v-if="selected"
      class="selected card"
    >
      <PersonAvatar
        :person="selected"
        size="sm"
      />
      <span class="grow">
        <strong>{{ selected.fullName }}</strong>
        <NasabLine
          :person="selected"
          :by-id="byId"
        />
      </span>
      <button
        type="button"
        class="btn"
        @click="clear"
      >
        Ganti
      </button>
    </div>
    <template v-else>
      <input
        :id="inputId"
        v-model="query"
        class="input"
        type="search"
        autocomplete="off"
        :placeholder="placeholder"
        role="combobox"
        :aria-expanded="results.length > 0"
        :aria-controls="`${inputId}-list`"
      >
      <ul
        v-if="results.length"
        :id="`${inputId}-list`"
        class="results card list"
        role="listbox"
      >
        <li
          v-for="p in results"
          :key="p.id"
          role="option"
          :aria-selected="false"
        >
          <button
            type="button"
            class="result"
            @click="choose(p)"
          >
            <PersonAvatar
              :person="p"
              size="sm"
            />
            <span>
              <strong>{{ p.fullName }}</strong>
              <NasabLine
                :person="p"
                :by-id="byId"
              />
            </span>
          </button>
        </li>
      </ul>
      <p
        v-else-if="query.trim().length >= 2"
        class="small muted"
      >
        Tidak ada yang cocok.
      </p>
    </template>
    <p
      v-if="error"
      class="field-error"
    >
      {{ error }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { type Gender, isPrivatePerson, type PersonView } from '#shared/types/family'

const props = defineProps<{
  label: string
  persons: PersonView[]
  gender?: Gender
  excludeId?: string
  placeholder?: string
  error?: string
}>()
const model = defineModel<string | null>({ default: null })
const inputId = useId()
const query = ref('')

const byId = computed(() => new Map(props.persons.map(p => [p.id, p])))
const selected = computed(() => (model.value ? byId.value.get(model.value) ?? null : null))
const results = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (q.length < 2) return []
  // Only people the user may edit: the server refuses links to anyone else.
  return props.persons
    .filter(isPrivatePerson)
    .filter(p => (!props.gender || p.gender === props.gender) && p.id !== props.excludeId)
    .filter(p => p.fullName.toLowerCase().includes(q) || p.nickname?.toLowerCase().includes(q))
    .slice(0, 8)
})

function choose(p: PersonView) {
  model.value = p.id
  query.value = ''
}
function clear() {
  model.value = null
}
</script>

<style scoped>
.selected { display: flex; align-items: center; gap: 10px; padding: 8px 8px 8px 12px; }
.grow { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.results { margin-top: 4px; padding: 4px; }
.result {
  width: 100%; display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 6px 8px;
  background: none; border: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; border-radius: 8px;
}
.result:hover { background: var(--bg-alt); }
</style>
