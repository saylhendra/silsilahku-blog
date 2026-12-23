<template>
  <section>
    <h2>Pohon keluarga</h2>
    <p
      v-if="message"
      class="field-error"
      role="alert"
    >
      {{ message }}
    </p>
    <ul class="list card">
      <li
        v-for="f in families"
        :key="f.id"
        class="tree-row"
      >
        <form
          v-if="editing === f.id"
          class="edit"
          @submit.prevent="rename(f.slug)"
        >
          <label class="field">
            <span>Nama pohon</span>
            <input
              v-model="name"
              class="input"
              maxlength="120"
            >
          </label>
          <div class="btn-row">
            <button
              class="btn btn-primary"
              type="submit"
              :disabled="busy"
            >
              Simpan nama
            </button>
            <button
              class="btn"
              type="button"
              @click="editing = ''"
            >
              Batal
            </button>
          </div>
        </form>
        <template v-else>
          <span class="name">
            <NuxtLink :to="`/k/${f.slug}`"><strong>{{ f.name }}</strong></NuxtLink><br>
            <span class="small muted">{{ f.members }} anggota · /k/{{ f.slug }}</span>
          </span>
          <span class="btn-row">
            <button
              class="btn"
              type="button"
              :aria-label="`Ganti nama ${f.name}`"
              @click="startRename(f)"
            >
              Ganti nama
            </button>
            <button
              class="btn btn-danger"
              type="button"
              :disabled="busy"
              :aria-label="`Hapus ${f.name}`"
              @click="remove(f)"
            >
              Hapus
            </button>
          </span>
        </template>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
/** Admin list of all trees: rename (the link stays the same) and delete. The server decides whether a tree may go. */
const { families, refresh } = useAdminFamilies()
const editing = ref('')
const name = ref('')
const busy = ref(false)
const message = ref('')

/** Opens the name field of one tree. */
function startRename(f: { id: string, name: string }) {
  message.value = ''
  editing.value = f.id
  name.value = f.name
}

/** Runs one change, shows the reason when the server refuses it, and reloads the list. */
async function run(change: () => Promise<unknown>) {
  busy.value = true
  message.value = ''
  try {
    await change()
    editing.value = ''
    await refresh()
  }
  catch (err) {
    message.value = apiFieldErrors(err).name ?? apiErrorMessage(err)
  }
  finally {
    busy.value = false
  }
}

const rename = (slug: string) => run(() => $fetch(`/api/v1/families/${slug}`, { method: 'PATCH', body: { name: name.value } }))

/** Asks first, then deletes the tree. */
async function remove(f: { slug: string, name: string }) {
  if (!window.confirm(`Hapus pohon ${f.name}? Tautannya tidak bisa dibuka lagi. Orang yang juga ada di pohon utama tetap tersimpan.`)) return
  await run(() => $fetch(`/api/v1/families/${f.slug}`, { method: 'DELETE' }))
}
</script>

<style scoped>
.tree-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 12px 4px; }
.name { flex: 1 1 200px; min-width: 0; overflow-wrap: anywhere; }
.edit { flex: 1; display: grid; gap: 8px; }
</style>
