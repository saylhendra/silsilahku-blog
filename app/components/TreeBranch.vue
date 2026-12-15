<template>
  <li class="branch">
    <div
      class="row"
      :class="{ ref: node.isReference }"
    >
      <button
        v-if="hasChildren"
        type="button"
        class="toggle"
        :aria-expanded="open"
        :aria-label="`${open ? 'Tutup' : 'Buka'} keturunan ${node.person.fullName}`"
        @click="toggle"
      >
        <span aria-hidden="true">{{ open ? '−' : '+' }}</span>
      </button>
      <span
        v-else
        class="toggle-spacer"
        aria-hidden="true"
      />
      <NuxtLink
        :to="`/k/${slug}/orang/${node.person.id}`"
        class="person"
      >
        <PersonAvatar
          :person="node.person"
          size="tree"
        />
        <span class="text">
          <span class="name">
            <span
              v-if="node.person.isDeceased"
              class="muted small"
            >{{ `${deceasedPrefix(node.person)} ` }}</span>{{ node.person.fullName }}
          </span>
          <span class="meta muted small">
            <span class="badge-gen">Generasi {{ node.generation }}</span>
            <template v-if="node.person.birthOrder != null"> · <strong class="birth-order">Anak ke-{{ node.person.birthOrder }}</strong></template>
            <template v-if="age"> · {{ age }}</template>
            <template v-if="node.isReference"> · lihat di cabang lain</template>
            <template v-else-if="node.descendantCount"> · {{ node.descendantCount }} keturunan</template>
            <template v-if="spouseNames"> · Pasangan: {{ spouseNames }}</template>
          </span>
        </span>
      </NuxtLink>
    </div>

    <template v-if="open && hasChildren">
      <div
        v-for="(union, i) in visibleUnions"
        :key="union.spouse?.id ?? `unknown-${i}`"
        class="union"
        :class="{ compact: node.generation >= 4 }"
      >
        <p
          v-if="showUnionLabel"
          class="union-label small muted"
        >
          <template v-if="union.spouse">
            dengan {{ union.spouse.fullName }}
          </template>
          <template v-else>
            {{ node.person.gender === 'L' ? 'ibu' : 'ayah' }} belum dicatat
          </template>
        </p>
        <ul class="children">
          <TreeBranch
            v-for="child in union.children"
            :key="child.person.id"
            :node="child"
            :slug="slug"
          />
        </ul>
      </div>
    </template>
  </li>
</template>

<script setup lang="ts">
import type { PersonView } from '#shared/types/family'
import { isNodeOpen, toggleNode, type ExpansionState } from '#shared/utils/expansion'
import type { TreeNode } from '#shared/utils/tree'

const props = defineProps<{ node: TreeNode<PersonView>, slug: string }>()
const age = computed(() => ageLabel(props.node.person))
const expansion = inject<Ref<ExpansionState>>('tree-expansion')!

const visibleUnions = computed(() => props.node.unions.filter(u => u.children.length))
const hasChildren = computed(() => visibleUnions.value.length > 0)
const showUnionLabel = computed(() => props.node.unions.length > 1 || visibleUnions.value.some(u => !u.spouse))
const spouseNames = computed(() => props.node.unions.map(u => u.spouse?.fullName).filter(Boolean).join(', '))
const open = computed(() => isNodeOpen(expansion.value, props.node))

function toggle() {
  expansion.value = toggleNode(expansion.value, props.node)
}
</script>

<style scoped>
.branch { list-style: none; }
.row { display: flex; align-items: center; gap: 4px; min-height: 52px; }
.row { border-bottom: 1px solid var(--border); padding: 6px 0; }
.person:hover { background: var(--bg-alt); }
.toggle, .toggle-spacer { flex: none; width: 44px; height: 44px; }
.toggle[aria-expanded=true] { background: var(--bg-alt); color: var(--accent); border-color: transparent; }
.toggle {
  border: 1px solid var(--border); border-radius: 50%; background: var(--surface);
  color: var(--text); font: inherit; font-size: 1.1rem; line-height: 1; cursor: pointer;
}
.person { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; padding: 6px 4px; text-decoration: none; border-radius: 8px; }
.person::after { content: '›'; margin-left: auto; padding-right: 6px; font-size: 1.35rem; color: var(--text-muted); }
.text { min-width: 0; display: flex; flex-direction: column; }
.name { font-weight: 600; overflow-wrap: anywhere; }
.badge-gen { font-weight: 600; color: var(--accent); }
.meta { overflow-wrap: anywhere; }
.birth-order { color: var(--text); white-space: nowrap; }
.union { margin-left: 17px; padding-left: 12px; border-left: 2px solid var(--border); }
.union.compact { margin-left: 0; padding-left: 0; border-left: 0; }
@media (max-width: 560px) { .union { margin-left: 5px; padding-left: 4px; } }
.union-label { margin: 4px 0 0; padding: 6px 10px; background: var(--bg-alt); border-radius: 8px; overflow-wrap: anywhere; }
.children { margin: 0; padding: 0; }
@media (max-width: 480px) {
  .person { gap: 7px; }
  .person::after { display: none; }
  .toggle-spacer { width: 14px; }
  .birth-order { white-space: normal; }
}
</style>
