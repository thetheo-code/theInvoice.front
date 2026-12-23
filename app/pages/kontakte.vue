<script setup lang="ts">
interface Kontakt {
  id: number
  typ: 'kunde' | 'lieferant' | 'beides'
  kontaktnummer: string
  firmenname: string | null
  ansprechpartner: string | null
  strasse: string
  plz: string
  ort: string
  land: string
  email: string | null
  telefon: string | null
  notizen: string | null
}

const { token } = useAuth()
const { public: { apiBase } } = useRuntimeConfig()

const typen = { alle: 'Alle', kunde: 'Kunden', lieferant: 'Lieferanten' } as const
const typ = ref<keyof typeof typen>('alle')
const eingabe = ref('')
const suche = ref('')
const page = ref(1)

// erst suchen, wenn kurz nicht mehr getippt wird
let timer: ReturnType<typeof setTimeout>
watch(eingabe, (wert) => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    suche.value = wert.trim()
    page.value = 1
  }, 300)
})

const offen = ref(false)
const filterOffen = ref(false)
const feld = useTemplateRef<HTMLInputElement>('feld')
const lupe = useTemplateRef<HTMLButtonElement>('lupe')

async function umschalten() {
  if (offen.value) return schliessen()
  offen.value = true
  await nextTick()
  feld.value?.focus()
}

function schliessen() {
  offen.value = false
  eingabe.value = ''
}

function escape() {
  schliessen()
  lupe.value?.focus()
}

// leeres Suchfeld klappt beim Verlassen wieder ein
function verlassen(e: FocusEvent) {
  if (!eingabe.value && !(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) offen.value = false
}

function filtern(key: keyof typeof typen) {
  typ.value = key
  page.value = 1
}

const { data, error, status } = await useFetch<{ data: Kontakt[], meta: { current_page: number, last_page: number, total: number } }>(`${apiBase}/kontakte`, {
  headers: { Accept: 'application/json', Authorization: `Bearer ${token.value}` },
  query: computed(() => ({
    page: page.value,
    suche: suche.value || undefined,
    typ: typ.value === 'alle' ? undefined : typ.value
  }))
})

// Seite 1 ersetzt die Liste (neue Suche/Filter), weitere Seiten werden angehängt
const kontakte = ref<Kontakt[]>([])
watch(data, (d) => {
  if (!d) return
  kontakte.value = d.meta.current_page === 1 ? d.data : [...kontakte.value, ...d.data]
}, { immediate: true })
const meta = computed(() => data.value?.meta)

// Endlos scrollen: erreicht das Ende der Liste den Sichtbereich, kommt die nächste Seite
const ende = useTemplateRef<HTMLElement>('ende')
let beobachter: IntersectionObserver | undefined
function nachladen() {
  if (status.value !== 'pending' && meta.value && page.value < meta.value.last_page) page.value++
}
onMounted(() => {
  beobachter = new IntersectionObserver(([e]) => e?.isIntersecting && nachladen(), { rootMargin: '400px' })
  watch(ende, (el, alt) => {
    if (alt) beobachter?.unobserve(alt)
    if (el) beobachter?.observe(el)
  }, { immediate: true })
  // Ende ist nach dem Laden noch sichtbar (großer Bildschirm): erneut prüfen
  watch(kontakte, async () => {
    await nextTick()
    if (ende.value) { beobachter?.unobserve(ende.value); beobachter?.observe(ende.value) }
  })
})
onBeforeUnmount(() => beobachter?.disconnect())
</script>

<template>
  <h1 class="heading">Kontakte</h1>
  <div class="toolbar">
    <div v-if="filterOffen" id="typfilter" class="filtergruppe" role="group" aria-label="Nach Typ filtern">
      <button v-for="(label, key) in typen" :key="key" type="button" class="filter" :aria-pressed="typ === key" @click="filtern(key)">
        {{ label }}
      </button>
    </div>
    <!-- gefülltes Symbol: ein Filter ist aktiv, auch wenn die Auswahl zugeklappt ist -->
    <button
      type="button" class="symbol" :aria-label="typ === 'alle' ? 'Filter' : `Filter, aktiv: ${typen[typ]}`"
      :aria-expanded="filterOffen" aria-controls="typfilter" @click="filterOffen = !filterOffen"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" :fill="typ === 'alle' ? 'none' : 'currentColor'" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 5h18l-7 8v6l-4-2v-4z" />
      </svg>
    </button>
    <div class="suche" :class="{ 'suche--offen': offen }" @focusout="verlassen" @keydown.esc="escape">
      <input ref="feld" v-model="eingabe" class="field" type="search" placeholder="Suchen" aria-label="Kontakte suchen" :inert="!offen">
      <!-- mousedown.prevent: sonst klappt focusout das Feld vor dem Klick ein -->
      <button ref="lupe" type="button" class="symbol" aria-label="Suche" :aria-expanded="offen" @mousedown.prevent @click="umschalten">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
        </svg>
      </button>
    </div>
  </div>

  <p v-if="error" role="alert" class="alert">Kontakte konnten nicht geladen werden.</p>
  <p v-else-if="!kontakte.length">Keine Kontakte gefunden.</p>
  <div v-else class="scroll">
    <table>
      <thead>
        <tr><th>Name</th><th>Typ</th><th>Ort</th><th>Kontakt</th><th class="nr">Nr.</th></tr>
      </thead>
      <tbody>
        <tr v-for="k in kontakte" :key="k.id">
          <td class="name">
            <strong>{{ k.firmenname || k.ansprechpartner }}</strong>
            <span v-if="k.firmenname && k.ansprechpartner" class="sub">{{ k.ansprechpartner }}</span>
            <span v-if="k.notizen" class="sub notiz" :title="k.notizen">{{ k.notizen }}</span>
          </td>
          <td><span class="typ">{{ k.typ === 'beides' ? 'Kunde & Lieferant' : k.typ === 'kunde' ? 'Kunde' : 'Lieferant' }}</span></td>
          <td>
            {{ k.ort }}<template v-if="k.land !== 'DE'"> ({{ k.land }})</template>
            <span class="sub">{{ k.strasse }}, {{ k.plz }}</span>
          </td>
          <td>
            <a v-if="k.email" :href="`mailto:${k.email}`">{{ k.email }}</a>
            <span v-if="k.telefon" class="sub">{{ k.telefon }}</span>
            <span v-if="!k.email && !k.telefon" class="sub">–</span>
          </td>
          <td class="nr">{{ k.kontaktnummer }}</td>
        </tr>
      </tbody>
    </table>
  </div>

  <div v-if="kontakte.length && !error" ref="ende" class="pager">
    <span>{{ kontakte.length }} von {{ meta?.total }} Kontakten</span>
  </div>
</template>

<style scoped>
.toolbar { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: var(--space-s); margin-bottom: var(--space-m); }
.suche { display: flex; align-items: center; gap: var(--space-xs); }
.filtergruppe { display: flex; flex-wrap: wrap; gap: var(--space-xs); }
.suche .field { width: 0; opacity: 0; transition: width var(--transition), opacity var(--transition); }
.suche--offen .field { width: min(280px, 60vw); opacity: 1; }
.symbol { display: flex; padding: var(--space-xs); border: 0; background: none; color: inherit; cursor: pointer; }
.filter { padding: var(--space-xs) var(--space-s); border: 1px solid var(--color-border); border-radius: var(--radius-pill); background: none; color: inherit; font: inherit; font-size: var(--font-size-nav); cursor: pointer; }
.filter[aria-pressed='true'] { border-color: var(--color-primary); background: var(--color-primary); color: var(--color-on-primary); }
.pager { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: var(--space-s); margin-top: var(--space-m); font-size: var(--font-size-nav); }
.pager span { margin-right: auto; color: var(--color-muted); }
table { width: 100%; border-collapse: collapse; font-size: 15px; }
th { position: sticky; top: var(--header-height); background: var(--color-bg); padding: var(--space-xs) var(--space-s); border-bottom: 1px solid var(--color-text); text-align: left; font-size: var(--font-size-nav); font-weight: var(--font-weight-semibold); color: var(--color-muted); white-space: nowrap; }
td { padding: var(--space-s); border-bottom: 1px solid var(--color-border); vertical-align: top; overflow-wrap: anywhere; }
tbody tr { transition: background var(--transition); }
tbody tr:hover { background: #f7f7f7; }
td > .sub, .name .sub { display: block; margin-top: 2px; font-size: 13px; }
.name strong { font-weight: var(--font-weight-semibold); }
.notiz { max-width: 28ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.typ { display: inline-block; padding: 2px 10px; border: 1px solid var(--color-border); border-radius: var(--radius-pill); font-size: 13px; white-space: nowrap; }
.nr { text-align: right; color: var(--color-muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
a { color: inherit; text-decoration-color: var(--color-line); text-underline-offset: 3px; }
a:hover { text-decoration-color: currentColor; }
.sub { color: var(--color-muted); }

/* Handy: jede Zeile wird ein kleiner Block */
@media (max-width: 720px) {
  thead { display: none; }
  table, tbody, tr, td { display: block; }
  tr { padding: var(--space-s) 0; border-bottom: 1px solid var(--color-border); }
  td { padding: 2px 0; border: 0; }
  td.nr { text-align: left; }
}
</style>
