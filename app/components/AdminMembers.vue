<template>
  <section>
    <h2>Akses anggota</h2>
    <p class="small muted">
      Anggota hanya bisa melihat tanggal lahir dan catatan, serta mengubah data, di pohon yang dicentang. Admin selalu punya akses ke semua pohon.
    </p>
    <p
      v-if="message"
      class="field-error"
      role="alert"
    >
      {{ message }}
    </p>
    <ul
      v-if="members?.data.length"
      class="list card"
    >
      <li
        v-for="m in members.data"
        :key="m.id"
        class="member"
      >
        <fieldset :disabled="busy">
          <legend>
            <strong>{{ m.name }}</strong> <span class="small muted">{{ m.email }}</span>
          </legend>
          <label
            v-for="f in families"
            :key="f.id"
            class="check"
          >
            <input
              type="checkbox"
              :checked="m.familyIds.includes(f.id)"
              @change="toggle(m, f.id, $event)"
            > {{ f.name }}
          </label>
        </fieldset>
      </li>
    </ul>
    <p
      v-else
      class="muted"
    >
      Belum ada anggota selain admin.
    </p>
  </section>
</template>

<script setup lang="ts">
interface Member { id: string, name: string, email: string, familyIds: string[] }

/** Admin list of member accounts with a checkbox per tree. Each change is saved at once. */
const { families } = useAdminFamilies()
const { data: members, refresh } = useFetch<{ data: Member[] }>('/api/v1/admin/members')
const busy = ref(false)
const message = ref('')

/** Gives or removes access to one tree; a refused change puts the checkbox back. */
async function toggle(m: Member, familyId: string, e: Event) {
  const box = e.target as HTMLInputElement
  const known = m.familyIds.filter(id => id !== familyId && families.value.some(f => f.id === id))
  busy.value = true
  message.value = ''
  try {
    await $fetch(`/api/v1/admin/members/${m.id}/families`, { method: 'PUT', body: { familyIds: box.checked ? [...known, familyId] : known } })
    await refresh()
  }
  catch (err) {
    box.checked = !box.checked
    message.value = apiErrorMessage(err)
  }
  finally {
    busy.value = false
  }
}
</script>

<style scoped>
.member { padding: 12px 4px; }
fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0 20px; min-width: 0; }
legend { padding: 0; overflow-wrap: anywhere; }
.check { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; overflow-wrap: anywhere; }
.check input { width: 20px; height: 20px; accent-color: var(--accent); }
</style>
