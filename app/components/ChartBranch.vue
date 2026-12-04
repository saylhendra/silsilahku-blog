<template>
  <li class="node">
    <ChartPersonCard
      :card="node.card"
      :slug="slug"
      :show-photo="showPhoto"
      :reference="node.isReference"
    />
    <div
      v-for="(union, i) in node.unions"
      :key="union.spouse?.id ?? `unknown-${i}`"
      class="union"
    >
      <div class="spouse-slot">
        <ChartPersonCard
          v-if="union.spouse"
          :card="union.spouse"
          :slug="slug"
          :show-photo="showPhoto"
          spouse
        />
        <p
          v-else
          class="missing small muted"
        >
          {{ missingSpouseLabel(node.card.gender) }}
        </p>
      </div>
      <ul
        v-if="union.children.length"
        class="children"
        :aria-label="`Anak ${node.card.fullName}${union.spouse ? ` dengan ${union.spouse.fullName}` : ''}`"
      >
        <ChartBranch
          v-for="child in union.children"
          :key="child.card.id"
          :node="child"
          :slug="slug"
          :show-photo="showPhoto"
        />
      </ul>
    </div>
  </li>
</template>

<script setup lang="ts">
import type { ChartNode } from '#shared/utils/chart'
import { missingSpouseLabel } from '#shared/utils/chart-view'

defineProps<{ node: ChartNode, slug: string, showPhoto: boolean }>()
</script>

<style scoped>
/* Lengths come from GenealogyChart: --card-w (card width), --g (connector gap),
   --o (offset of the connector from the top of a card), --vs (space between siblings). */
.node { list-style: none; position: relative; }
/* Stretch so the spouse column is as tall as the union (its children may be taller). */
.union { display: flex; align-items: stretch; margin-top: 8px; }
/* Spouse column. `isolation` keeps the line below (z-index -1) inside this slot, above the
   chart background but behind the opaque spouse card. */
.spouse-slot { position: relative; flex: none; isolation: isolate; }
/* Link across the 8px gap to the card above (the person or the previous union's spouse). */
.spouse-slot::before {
  content: ''; position: absolute; left: 50%; top: -8px; height: 8px;
  border-left: 2px solid var(--text-muted);
}
/* Not the last union: continue the line down the whole slot (hidden behind the card) so the
   next spouse stays connected to the person, however tall this union's children are. */
.union:not(:last-child) > .spouse-slot::after {
  content: ''; position: absolute; left: 50%; top: 0; bottom: 0; z-index: -1;
  border-left: 2px solid var(--text-muted);
}
.missing {
  display: flex; align-items: center; justify-content: center; box-sizing: border-box;
  width: var(--card-w); min-height: calc(2 * var(--o)); margin: 0; padding: 8px;
  border: 1px dashed var(--border); border-radius: 10px; font-style: italic; text-align: center;
  background: var(--surface);
}
.children { position: relative; margin: 0; padding: 0 0 0 calc(var(--g) / 2); list-style: none; }
/* Line from the couple to the sibling bus. */
.children::before {
  content: ''; position: absolute; left: 0; top: var(--o); width: calc(var(--g) / 2);
  border-top: 2px solid var(--text-muted);
}
.children > .node { padding-left: calc(var(--g) / 2); }
.children > .node + .node { padding-top: var(--vs); }
/* Stub from the bus to each child. */
.children > .node::before {
  content: ''; position: absolute; left: 0; top: var(--o); width: calc(var(--g) / 2);
  border-top: 2px solid var(--text-muted);
}
.children > .node + .node::before { top: calc(var(--o) + var(--vs)); }
/* Vertical bus joining the siblings. */
.children > .node::after {
  content: ''; position: absolute; left: 0; top: 0; bottom: 0;
  border-left: 2px solid var(--text-muted);
}
.children > .node:first-child::after { top: var(--o); }
.children > .node:last-child:not(:first-child)::after { bottom: auto; height: calc(var(--o) + var(--vs)); }
.children > .node:only-child::after { display: none; }
</style>
