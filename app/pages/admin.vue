<template>
  <main class="container page">
    <h1>Admin</h1>

    <section class="card stack">
      <h2 class="mt0">
        Undang anggota
      </h2>
      <p class="small muted">
        Tautan hanya bisa dipakai sekali. Kirim secara pribadi (mis. japri WhatsApp), jangan di grup.
      </p>
      <label class="field">
        <span>Catatan (untuk siapa)</span>
        <input
          v-model="note"
          class="input"
          maxlength="120"
          placeholder="mis. Cucu dari Bude Siti"
        >
      </label>
      <label class="field">
        <span>Peran</span>
        <select
          v-model="role"
          class="input"
        >
          <option value="member">Anggota (boleh menambah dan mengubah data)</option>
          <option value="admin">Admin (semua pohon, juga menghapus dan mengundang)</option>
        </select>
      </label>
      <label
        v-if="role === 'member'"
        class="field"
      >
        <span>Pohon keluarga</span>
        <select
          v-model="familyId"
          class="input"
        >
          <option
            value=""
            disabled
          >Pilih pohon…</option>
          <option
            v-for="f in families"
            :key="f.id"
            :value="f.id"
          >{{ f.name }}</option>
        </select>
      </label>
      <button
        class="btn btn-primary"
        type="button"
        :disabled="busy"
        @click="createInvite"
      >
        Buat tautan undangan
      </button>
      <div
        v-if="inviteUrl"
        class="alert alert-info"
      >
        <p class="small mt0">
          Tautan (berlaku 7 hari, sekali pakai):
        </p>
        <input
          class="input"
          readonly
          :value="inviteUrl"
          @focus="($event.target as HTMLInputElement).select()"
        >
        <button
          class="btn"
          type="button"
          @click="copy"
        >
          {{ copied ? 'Tersalin' : 'Salin' }}
        </button>
      </div>
      <p
        v-if="message"
        class="field-error"
      >
        {{ message }}
      </p>
    </section>

    <section class="card stack new-family">
      <h2 class="mt0">
        Buat keluarga baru
      </h2>
      <p class="small muted">
        Untuk keluarga yang belum punya anggota di sini. Kalau leluhurnya sudah tercatat, buka profilnya lalu pilih “Buat pohon baru dari sini”, supaya datanya tidak dobel. Setelah dibuat, undang anggotanya atau atur di “Akses anggota”.
      </p>
      <NewTreeForm />
    </section>

    <AdminTrees />
    <AdminMembers />

    <h2>Undangan terakhir</h2>
    <ul
      v-if="invites?.data.length"
      class="list card"
    >
      <li
        v-for="i in invites.data"
        :key="i.id"
        class="row"
      >
        <span>
          <strong>{{ i.note || '(tanpa catatan)' }}</strong> <span class="chip">{{ i.familyName ?? i.role }}</span><br>
          <span class="small muted">
            <template v-if="i.usedAt">Dipakai oleh {{ i.usedByName ?? '—' }}</template>
            <template v-else-if="new Date(i.expiresAt) < new Date()">Kedaluwarsa</template>
            <template v-else>Berlaku sampai {{ fmt(i.expiresAt) }}</template>
          </span>
        </span>
      </li>
    </ul>
    <p
      v-else
      class="muted"
    >
      Belum ada undangan.
    </p>

    <h2>Log perubahan</h2>
    <ul
      v-if="audit.length"
      class="list card"
    >
      <li
        v-for="a in audit"
        :key="a.id"
        class="row"
      >
        <span>
          <strong>{{ a.userName ?? 'Sistem' }}</strong> · {{ actionLabel(a.entity, a.action) }}
          <template v-if="subject(a)"> · {{ subject(a) }}</template><br>
          <span class="small muted">{{ fmt(a.createdAt, true) }}</span>
        </span>
      </li>
    </ul>
    <p
      v-else
      class="muted"
    >
      Belum ada perubahan.
    </p>
    <button
      v-if="nextCursor"
      class="btn"
      type="button"
      @click="loadAudit(nextCursor)"
    >
      Muat lebih banyak
    </button>
  </main>
</template>

<script setup lang="ts">
definePageMeta({ middleware: 'auth' })

interface AuditRow { id: string, entity: string, entityId: string | null, action: string, before: unknown, after: unknown, createdAt: string, userName: string | null }

const { user } = useUserSession()
if (user.value?.role !== 'admin') await navigateTo('/')

const note = ref('')
const role = ref<'member' | 'admin'>('member')
const { families } = useAdminFamilies()
const familyId = ref('')
// One tree: no need to choose.
watch(families, (list) => {
  if (list.length === 1) familyId.value = list[0]!.id
  else if (!list.some(f => f.id === familyId.value)) familyId.value = ''
}, { immediate: true })
const busy = ref(false)
const message = ref('')
const inviteUrl = ref('')
const copied = ref(false)

const { data: invites, refresh: refreshInvites } = await useFetch<{ data: { id: string, role: string, note: string | null, familyName: string | null, expiresAt: string, usedAt: string | null, usedByName: string | null }[] }>('/api/v1/admin/invites')

const audit = ref<AuditRow[]>([])
const nextCursor = ref<string | null>(null)
async function loadAudit(cursor?: string) {
  const res = await $fetch<{ data: AuditRow[], nextCursor: string | null }>('/api/v1/admin/audit', { query: { cursor } })
  audit.value = cursor ? [...audit.value, ...res.data] : res.data
  nextCursor.value = res.nextCursor
}
onMounted(() => loadAudit())

async function createInvite() {
  busy.value = true
  message.value = ''
  copied.value = false
  try {
    const res = await $fetch<{ data: { path: string } }>('/api/v1/admin/invites', { method: 'POST', body: { role: role.value, familyId: familyId.value, note: note.value } })
    inviteUrl.value = `${window.location.origin}${res.data.path}`
    note.value = ''
    await refreshInvites()
  }
  catch (err) {
    message.value = apiFieldErrors(err).familyId ?? apiErrorMessage(err)
  }
  finally {
    busy.value = false
  }
}

async function copy() {
  await navigator.clipboard.writeText(inviteUrl.value)
  copied.value = true
}

const LABELS: Record<string, string> = {
  'person.create': 'menambah anggota',
  'person.update': 'mengubah data',
  'person.delete': 'menghapus anggota',
  'person.photo_upload': 'mengunggah foto',
  'person.photo_delete': 'menghapus foto',
  'person.gallery_add': 'menambah foto tambahan',
  'person.gallery_delete': 'menghapus foto tambahan',
  'marriage.create': 'mencatat pernikahan',
  'marriage.update': 'mengubah pernikahan',
  'marriage.delete': 'menghapus pernikahan',
  'invite.create': 'membuat undangan',
  'user.register': 'mendaftar',
  'family.create': 'membuat keluarga',
  'family.set_root': 'mengganti leluhur utama',
  'family.join_people': 'menghubungkan data keluarga',
  'family.rename': 'mengganti nama pohon',
  'family.delete': 'menghapus pohon',
  'user.set_access': 'mengatur akses',
  'family.gallery_add': 'menambah foto galeri',
  'family.gallery_delete': 'menghapus foto galeri',
}
const actionLabel = (entity: string, action: string) => LABELS[`${entity}.${action}`] ?? `${entity} ${action}`
function subject(a: AuditRow): string {
  const pick = (v: unknown) => {
    const o = v as { fullName?: string, name?: string, person?: { fullName?: string } } | null
    return o?.fullName ?? o?.person?.fullName ?? o?.name
  }
  return pick(a.after) ?? pick(a.before) ?? ''
}
const fmt = (d: string, time = false) =>
  new Date(d).toLocaleString('id-ID', time ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' })
</script>

<style scoped>
.mt0 { margin-top: 0; }
.new-family { margin-top: 16px; }
.row { padding: 12px 4px; }
.alert .btn { margin-top: 8px; }
</style>
