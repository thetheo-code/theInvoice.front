<script setup lang="ts" generic="T extends Record<string, any>">
// Spalten: key (Feldname oder Slot-Name), label, width (z. B. '28%'), align ('right' für Zahlen)
// Zelle anpassen: <template #cell-KEY="{ row }">; ohne Slot wird row[key] angezeigt
// Sortieren: sortable an der Spalte + v-model:sort; Klick auf den Kopf wählt die Spalte, erneuter Klick dreht die Richtung
defineProps<{
  columns: { key: string, label: string, width?: string, align?: 'right', sortable?: boolean }[]
  rows: T[]
  rowKey: keyof T
  error?: string
  empty?: string
}>()

const sort = defineModel<{ key: string, dir: 'asc' | 'desc' }>('sort')

function sortieren(key: string) {
  sort.value = { key, dir: sort.value?.key === key && sort.value.dir === 'asc' ? 'desc' : 'asc' }
}
</script>

<template>
  <div class="scroll" :class="{ 'scroll--leer': !error && !rows.length }">
    <p v-if="error" role="alert" class="alert leer">{{ error }}</p>
    <!-- eigener Inhalt über <template #empty>, sonst nur der Text aus empty -->
    <div v-else-if="!rows.length" class="leer leer--zustand">
      <slot name="empty"><p>{{ empty ?? 'Keine Einträge.' }}</p></slot>
    </div>
    <table v-else>
      <colgroup><col v-for="c in columns" :key="c.key" :style="{ width: c.width }"></colgroup>
      <thead>
        <tr>
          <th
            v-for="c in columns" :key="c.key" :class="{ nr: c.align === 'right' }"
            :aria-sort="sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined"
          >
            <button v-if="c.sortable" type="button" class="sortieren" :class="{ aktiv: sort?.key === c.key }" @click="sortieren(c.key)">
              {{ c.label }}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" :class="{ ab: sort?.key === c.key && sort.dir === 'desc' }">
                <path d="M12 19V5M6 11l6-6 6 6" />
              </svg>
            </button>
            <template v-else>{{ c.label }}</template>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row[rowKey]">
          <td v-for="c in columns" :key="c.key" :class="{ nr: c.align === 'right' }">
            <slot :name="`cell-${c.key}`" :row="row">{{ row[c.key] }}</slot>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.scroll { padding: 0 6px 6px; border-radius: 16px; background: #f4f4f4; }
/* leere Liste: ohne grauen Rahmen, der Hinweis steht frei auf der Seite */
.scroll--leer { padding: 0; background: none; }
.leer { margin: 0; padding: var(--space-m); border-radius: 10px; background: var(--color-bg); }
.leer--zustand { display: flex; flex-direction: column; align-items: center; gap: var(--space-xs); padding: 72px var(--space-m); text-align: center; animation: einblenden 300ms cubic-bezier(0.23, 1, 0.32, 1); }
.leer--zustand > p { margin: 0; color: var(--color-muted); }
@keyframes einblenden { from { opacity: 0; transform: translateY(4px); } }
@media (prefers-reduced-motion: reduce) { .leer--zustand { animation-name: einblenden-ruhig; } }
@keyframes einblenden-ruhig { from { opacity: 0; } }
table { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; font-size: 15px; }
th { position: sticky; top: var(--header-height); z-index: 1; background: #f4f4f4; padding: var(--space-s); text-align: left; font-size: 13px; font-weight: var(--font-weight-semibold); color: #666; white-space: nowrap; }
td { padding: var(--space-s); vertical-align: top; overflow-wrap: anywhere; transition: background var(--transition); }
.sortieren { display: inline-flex; align-items: center; gap: 4px; padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
.sortieren svg { opacity: 0; transition: opacity var(--transition), transform var(--transition); }
.sortieren.aktiv { color: var(--color-text); }
.sortieren.aktiv svg { opacity: 1; }
.sortieren svg.ab { transform: rotate(180deg); }
@media (hover: hover) and (pointer: fine) {
  .sortieren:hover svg { opacity: 0.4; }
  .sortieren.aktiv:hover svg { opacity: 1; }
}
.nr .sortieren { flex-direction: row-reverse; }
.nr { text-align: right; color: var(--color-muted); font-variant-numeric: tabular-nums; white-space: nowrap; }

@media (min-width: 721px) {
  td { background: var(--color-bg); }
  tbody tr + tr td { border-top: 1px solid var(--color-border); }
  tbody tr:hover td { background: #fafafa; }
  tbody tr:first-child td:first-child { border-top-left-radius: 10px; }
  tbody tr:first-child td:last-child { border-top-right-radius: 10px; }
  tbody tr:last-child td:first-child { border-bottom-left-radius: 10px; }
  tbody tr:last-child td:last-child { border-bottom-right-radius: 10px; }
}

/* Handy: jede Zeile wird eine eigene Karte */
@media (max-width: 720px) {
  thead { display: none; }
  table, tbody, tr, td { display: block; }
  tr { margin-top: 6px; padding: var(--space-s); border-radius: 10px; background: var(--color-bg); }
  td { padding: 2px 0; }
  td.nr { text-align: left; }
}
</style>
