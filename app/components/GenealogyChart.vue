<template>
  <div class="genealogy">
    <header class="chart-head">
      <h1>{{ familyName }}</h1>
      <p class="subtitle">
        Bagan silsilah
      </p>
      <p
        v-if="chart"
        class="stats"
      >
        {{ stats.people }} orang · {{ stats.generations }} generasi
      </p>
      <p class="small muted">
        Hanya data publik: nama, hubungan, foto, dan usia.
      </p>
      <p
        v-if="printedOn"
        class="printed small muted"
      >
        Dicetak {{ printedOn }}
      </p>
    </header>

    <template v-if="chart">
      <div class="controls">
        <label
          class="photo-toggle"
          for="chart-show-photos"
        >
          <input
            id="chart-show-photos"
            v-model="showPhotos"
            type="checkbox"
          >
          Tampilkan foto
        </label>
        <button
          type="button"
          class="btn"
          @click="printChart"
        >
          Cetak / Simpan PDF
        </button>
      </div>
      <p class="scroll-hint small muted">
        Geser ke samping untuk melihat generasi berikutnya.
      </p>
      <div
        class="chart-scroll"
        :style="{ '--gens': stats.generations }"
      >
        <ul
          class="chart"
          aria-label="Bagan silsilah dari leluhur utama"
        >
          <ChartBranch
            :node="chart"
            :slug="slug"
            :show-photo="showPhotos"
          />
        </ul>
      </div>
    </template>
    <p
      v-else
      class="muted"
    >
      Leluhur utama belum ditetapkan, jadi bagan silsilah belum bisa dibuat.
    </p>
  </div>
</template>

<script setup lang="ts">
import { chartStats, type ChartNode } from '#shared/utils/chart'
import { chartPrintDate } from '#shared/utils/chart-view'

const props = defineProps<{ chart: ChartNode | null, familyName: string, slug: string }>()

const showPhotos = ref(true)
/** Print date (Asia/Jakarta calendar, D4); set only after mount so server and client HTML match. */
const printedOn = ref('')
/** People and generation counts of the chart. */
const stats = computed(() => chartStats(props.chart))

onMounted(() => {
  printedOn.value = chartPrintDate()
})

/** Opens the browser print dialog (print or save as PDF, D5). */
function printChart() {
  window.print()
}
</script>

<style scoped>
.chart-head h1 { margin-bottom: 0; }
.subtitle { margin: 0; font-family: Georgia, serif; font-size: 1.2rem; }
.chart-head p { margin: 4px 0 0; }
.stats { font-weight: 600; }
.printed { display: none; }
.controls { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; margin: 16px 0 8px; }
.photo-toggle { display: inline-flex; align-items: center; gap: 8px; min-height: 48px; font-weight: 600; cursor: pointer; }
.photo-toggle input { width: 22px; height: 22px; margin: 0; accent-color: var(--text); }
.scroll-hint { margin: 0 0 8px; }
@media (min-width: 1100px) { .scroll-hint { display: none; } }
.chart-scroll {
  --card-w: 11rem; --g: 2.25rem; --vs: 14px; --chart-avatar: 72px;
  --o: calc(12px + var(--chart-avatar) / 2);
  font-size: .95rem; max-width: 100%; overflow-x: auto; padding: 12px 8px 16px;
  /* Inline padding >= 6px: room for the 3px focus outline + 2px offset of the first card. */
  border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg);
}
.chart { margin: 0; padding: 0; width: max-content; list-style: none; }

@media print {
  .controls, .scroll-hint { display: none; }
  .printed { display: block; }
  .chart-head { margin-bottom: 6mm; }
  .chart-scroll {
    /* Fit all generations into the A3 landscape printable width (420 mm - 2 x 10 mm margin;
       the A3 @page rule is added by the bagan page, see bagan.vue). The 28 mm floor keeps
       cards legible; a chart deep enough to hit it (12+ generations) is printed wider than
       the page and spills over. That is accepted (GEN-T2 review N1). */
    --g: 6mm; --vs: 3mm;
    --card-w: max(28mm, min(85mm, calc((396mm - (var(--gens) - 1) * var(--g)) / var(--gens))));
    /* Avatar shrinks with the card: at most 15 mm and about 40% of the card width. */
    --chart-avatar: min(15mm, calc(var(--card-w) * .4));
    overflow: visible; padding: 0; border: 0; background: none; font-size: 8.5pt;
  }
}
</style>

<style>
/* Unscoped: the app header and page colours live outside this component. Active only while
   the chart page sets the body class. The A3 @page rule is NOT here: bagan.vue adds it via
   useHead so it is removed when leaving the chart page. */
@media print {
  body.chart-print {
    /* Force a light palette in print, also in dark mode. --bg, --bg-alt and --surface are
       deliberately white for print (not the :root values). --text, --text-muted and --border
       copy the light :root values from main.css and must be kept in sync with it. */
    --bg: #FFFFFF; --bg-alt: #FFFFFF; --surface: #FFFFFF; --text: #2B2A28;
    --text-muted: #6B675F; --border: #DDD7CA; --shadow: none;
    color-scheme: light; background: var(--bg); color: var(--text); font-size: 10pt;
  }
  body.chart-print .app-header, body.chart-print .chart-back { display: none; }
  body.chart-print .chart-page { max-width: none; padding: 0; }
}
</style>
