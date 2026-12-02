<template>
  <details class="archive card">
    <summary>
      <strong>Ringkasan keluarga</strong>
      <span class="muted">52 orang menurut arsip keluarga</span>
    </summary>

    <p>Dari 52 anggota keluarga, 6 telah wafat (2 laki-laki dan 4 perempuan).</p>
    <h3>Susunan keluarga</h3>
    <dl>
      <div
        v-for="[label, value] in composition"
        :key="label"
      >
        <dt>{{ label }}</dt>
        <dd>{{ value }}</dd>
      </div>
    </dl>
    <h3>Domisili saat pendataan</h3>
    <dl>
      <div><dt>Jabodetabek dan Karawang</dt><dd>31 orang</dd></div>
      <div><dt>Malang</dt><dd>15 orang</dd></div>
    </dl>
  </details>
</template>

<script setup lang="ts">
const composition = [
  ['Orang tua (ayah dan ibu)', '2 orang'],
  ['Anak', '10 orang (4 laki-laki dan 6 perempuan)'],
  ['Menantu (pasangan anak)', '10 orang'],
  ['Cucu', '18 orang'],
  ['Pasangan cucu', '5 orang'],
  ['Buyut', '7 orang'],
] as const
</script>

<style scoped>
.archive { margin-top: 1rem; }
summary { cursor: pointer; min-height: 44px; align-content: center; }
summary::marker { color: var(--accent); }
summary span { display: block; margin-left: 1.2em; }
h3 { font-size: 1.05rem; margin: 1rem 0 .25rem; }
dl { margin: 0; }
dl > div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .25rem 1rem; padding: .55rem 0; border-bottom: 1px solid var(--border); }
dd { margin: 0; font-weight: 600; }
</style>
