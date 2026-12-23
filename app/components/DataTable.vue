<script setup lang="ts" generic="T extends Record<string, any>">
// Spalten: key (Feldname oder Slot-Name), label, width (z. B. '28%'), align ('right' für Zahlen)
// Zelle anpassen: <template #cell-KEY="{ row }">; ohne Slot wird row[key] angezeigt
defineProps<{
  columns: { key: string, label: string, width?: string, align?: 'right' }[]
  rows: T[]
  rowKey: keyof T
  error?: string
  empty?: string
}>()
</script>

<template>
  <div class="scroll">
    <p v-if="error" role="alert" class="alert leer">{{ error }}</p>
    <p v-else-if="!rows.length" class="leer">{{ empty ?? 'Keine Einträge.' }}</p>
    <table v-else>
      <colgroup><col v-for="c in columns" :key="c.key" :style="{ width: c.width }"></colgroup>
      <thead>
        <tr><th v-for="c in columns" :key="c.key" :class="{ nr: c.align === 'right' }">{{ c.label }}</th></tr>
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
.leer { margin: 0; padding: var(--space-m); border-radius: 10px; background: var(--color-bg); }
table { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; font-size: 15px; }
th { position: sticky; top: var(--header-height); z-index: 1; background: #f4f4f4; padding: var(--space-s); text-align: left; font-size: 13px; font-weight: var(--font-weight-semibold); color: #666; white-space: nowrap; }
td { padding: var(--space-s); vertical-align: top; overflow-wrap: anywhere; transition: background var(--transition); }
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
