<script setup lang="ts">
interface Rechnung {
  id: number
  rechnungsnummer: string
  kontakt: string
  datum: string
  betrag: number
}

const spalten = [
  { key: 'rechnungsnummer', label: 'Nr.', width: '20%' },
  { key: 'kontakt', label: 'Lieferant', width: '40%' },
  { key: 'datum', label: 'Datum', width: '20%' },
  { key: 'betrag', label: 'Betrag', width: '20%', align: 'right' as const }
]

// TODO: aus der API laden, sobald das Backend Rechnungen liefert
const rechnungen = ref<Rechnung[]>([])

const euro = (n: number) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(-n)
</script>

<template>
  <h1 class="heading">Eingangsrechnungen</h1>
  <DataTable :columns="spalten" :rows="rechnungen" row-key="id" empty="Keine Rechnungen gefunden.">
    <template #cell-betrag="{ row: r }">
      <span class="betrag">{{ euro(r.betrag) }}</span>
    </template>
  </DataTable>
</template>

<style scoped>
.betrag { color: #b91c1c; font-weight: var(--font-weight-semibold); }
</style>
