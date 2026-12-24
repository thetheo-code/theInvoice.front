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

const spalten = [
  { key: 'name', label: 'Name', width: '28%', sortable: true },
  { key: 'typ', label: 'Typ', width: '16%', sortable: true },
  { key: 'ort', label: 'Ort', width: '20%', sortable: true },
  { key: 'kontakt', label: 'Kontakt', width: '26%' },
  { key: 'kontaktnummer', label: 'Nr.', width: '10%', align: 'right' as const, sortable: true }
]

const { token } = useAuth()
const { public: { apiBase } } = useRuntimeConfig()

const typen = { alle: 'Alle', kunde: 'Kunden', lieferant: 'Lieferanten' } as const
const typ = ref<keyof typeof typen>('alle')
const eingabe = ref('')
const suche = ref('')
const page = ref(1)
const sortierung = ref<{ key: string, dir: 'asc' | 'desc' }>({ key: 'kontaktnummer', dir: 'asc' })
watch(sortierung, () => { page.value = 1 })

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

const gefiltert = computed(() => !!suche.value || typ.value !== 'alle')

function zuruecksetzen() {
  schliessen()
  suche.value = ''
  typ.value = 'alle'
  page.value = 1
}

function filtern(key: keyof typeof typen) {
  typ.value = key
  page.value = 1
}

const leer = () => ({ typ: 'kunde', kontaktnummer: '', firmenname: '', ansprechpartner: '', strasse: '', plz: '', ort: '', land: 'DE', email: '', telefon: '', notizen: '' })
const form = ref(leer())
const dialog = useTemplateRef<HTMLDialogElement>('dialog')
const fehler = ref<Record<string, string[]>>({})
const meldung = ref('')
const speichert = ref(false)

// weicher Fleck im Button folgt der Maus (Position direkt als CSS-Variable, ohne Vue-Rendering)
function lichtFolgen(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  el.style.setProperty('--x', `${e.clientX - r.left}px`)
  el.style.setProperty('--y', `${e.clientY - r.top}px`)
}

function neu() {
  form.value = leer()
  fehler.value = {}
  meldung.value = ''
  dialog.value?.showModal()
}

async function speichern() {
  speichert.value = true
  fehler.value = {}
  meldung.value = ''
  try {
    await $fetch(`${apiBase}/kontakte`, {
      method: 'POST',
      headers: { Accept: 'application/json', Authorization: `Bearer ${token.value}` },
      body: form.value
    })
    dialog.value?.close()
    // Liste ab Seite 1 neu laden (Suche/Filter bleiben)
    page.value === 1 ? await refresh() : (page.value = 1)
  } catch (e: any) {
    fehler.value = e?.data?.errors ?? {}
    meldung.value = e?.data?.message ?? 'Kontakt konnte nicht gespeichert werden.'
  } finally {
    speichert.value = false
  }
}

const { data, error, status, refresh } = await useFetch<{ data: Kontakt[], meta: { current_page: number, last_page: number, total: number } }>(`${apiBase}/kontakte`, {
  headers: { Accept: 'application/json', Authorization: `Bearer ${token.value}` },
  query: computed(() => ({
    page: page.value,
    suche: suche.value || undefined,
    typ: typ.value === 'alle' ? undefined : typ.value,
    sortierung: sortierung.value.key,
    richtung: sortierung.value.dir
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
  <div class="kopf">
    <h1 class="heading">Kontakte</h1>
  <div class="toolbar">
    <div v-if="filterOffen" id="typfilter" class="filtergruppe" role="group" aria-label="Nach Typ filtern">
      <button v-for="(label, key) in typen" :key="key" type="button" class="filter" :aria-pressed="typ === key" @click="filtern(key)">
        {{ label }}
      </button>
    </div>
    <!-- gefülltes Symbol: ein Filter ist aktiv, auch wenn die Auswahl zugeklappt ist -->
    <button
      type="button" class="symbol fleck" :aria-label="typ === 'alle' ? 'Filter' : `Filter, aktiv: ${typen[typ]}`"
      :aria-expanded="filterOffen" aria-controls="typfilter" @click="filterOffen = !filterOffen" @pointermove="lichtFolgen"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" :fill="typ === 'alle' ? 'none' : 'currentColor'" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 5h18l-7 8v6l-4-2v-4z" />
      </svg>
    </button>
    <div class="suche" :class="{ 'suche--offen': offen }" @focusout="verlassen" @keydown.esc="escape">
      <input ref="feld" v-model="eingabe" class="field" type="search" placeholder="Suchen" aria-label="Kontakte suchen" :inert="!offen">
      <!-- mousedown.prevent: sonst klappt focusout das Feld vor dem Klick ein -->
      <button ref="lupe" type="button" class="symbol fleck" aria-label="Suche" :aria-expanded="offen" @mousedown.prevent @click="umschalten" @pointermove="lichtFolgen">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
        </svg>
      </button>
    </div>
  </div>
    <button type="button" class="neu fleck" @click="neu" @pointermove="lichtFolgen">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" aria-hidden="true">
        <path d="M12 5v14M5 12h14" />
      </svg>
      <span>Neuer Kontakt</span>
    </button>
  </div>

  <DataTable v-model:sort="sortierung" :columns="spalten" :rows="kontakte" row-key="id" :error="error ? 'Kontakte konnten nicht geladen werden.' : ''" empty="Keine Kontakte gefunden.">
    <template #empty>
      <span class="leer-symbol" aria-hidden="true">
        <svg v-if="gefiltert" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.5A6.5 6.5 0 0 1 21.5 20" /></svg>
      </span>
      <template v-if="gefiltert">
        <h2 class="leer-titel">Keine Treffer</h2>
        <p class="leer-text">
          <template v-if="suche">Nichts gefunden für „{{ suche }}“<template v-if="typ !== 'alle'"> unter {{ typen[typ] }}</template>.</template>
          <template v-else>Es gibt noch keine {{ typen[typ] }}.</template>
        </p>
        <button type="button" class="filter leer-aktion" @click="zuruecksetzen">
          {{ suche && typ !== 'alle' ? 'Suche & Filter' : suche ? 'Suche' : 'Filter' }} zurücksetzen
        </button>
      </template>
      <template v-else>
        <h2 class="leer-titel">Noch keine Kontakte</h2>
        <p class="leer-text">Hier erscheinen Kunden und Lieferanten, sobald sie angelegt sind.</p>
        <button type="button" class="btn leer-aktion" @click="neu">Kontakt anlegen</button>
      </template>
    </template>
    <template #cell-name="{ row: k }">
      <strong class="name">{{ k.firmenname || k.ansprechpartner }}</strong>
      <span v-if="k.firmenname && k.ansprechpartner" class="sub">{{ k.ansprechpartner }}</span>
      <span v-if="k.notizen" class="sub notiz" :title="k.notizen">{{ k.notizen }}</span>
    </template>
    <template #cell-typ="{ row: k }">
      <span v-if="k.typ !== 'lieferant'" class="typ typ--kunde">Kunde</span>
      <span v-if="k.typ !== 'kunde'" class="typ">Lieferant</span>
    </template>
    <template #cell-ort="{ row: k }">
      {{ k.ort }}<template v-if="k.land !== 'DE'"> ({{ k.land }})</template>
      <span class="sub">{{ k.strasse }}, {{ k.plz }}</span>
    </template>
    <template #cell-kontakt="{ row: k }">
      <a v-if="k.email" :href="`mailto:${k.email}`">{{ k.email }}</a>
      <span v-if="k.telefon" class="sub">{{ k.telefon }}</span>
      <span v-if="!k.email && !k.telefon" class="sub">–</span>
    </template>
  </DataTable>

  <div v-if="kontakte.length && !error" ref="ende" class="pager">
    <span>{{ kontakte.length }} von {{ meta?.total }} Kontakten</span>
  </div>

  <dialog ref="dialog" class="dialog" aria-labelledby="dialog-titel" @click.self="dialog?.close()">
    <form class="dform" @submit.prevent="speichern">
      <h2 id="dialog-titel" class="dtitel">Neuer Kontakt</h2>
      <label>Typ
        <select v-model="form.typ" class="field">
          <option value="kunde">Kunde</option>
          <option value="lieferant">Lieferant</option>
          <option value="beides">Kunde &amp; Lieferant</option>
        </select>
      </label>
      <label>Kontaktnummer *
        <input v-model="form.kontaktnummer" class="field" required>
        <small v-for="m in fehler.kontaktnummer" :key="m" class="alert">{{ m }}</small>
      </label>
      <label>Firmenname
        <input v-model="form.firmenname" class="field" autocomplete="organization">
        <small v-for="m in fehler.firmenname" :key="m" class="alert">{{ m }}</small>
      </label>
      <label>Ansprechpartner
        <input v-model="form.ansprechpartner" class="field" autocomplete="name">
        <small v-for="m in fehler.ansprechpartner" :key="m" class="alert">{{ m }}</small>
      </label>
      <label class="voll">Straße *
        <input v-model="form.strasse" class="field" required autocomplete="street-address">
      </label>
      <label>PLZ *
        <input v-model="form.plz" class="field" required autocomplete="postal-code">
      </label>
      <label>Ort *
        <input v-model="form.ort" class="field" required autocomplete="address-level2">
      </label>
      <label>Land (2 Buchstaben) *
        <input v-model="form.land" class="field" required minlength="2" maxlength="2" autocomplete="country">
        <small v-for="m in fehler.land" :key="m" class="alert">{{ m }}</small>
      </label>
      <label>E-Mail
        <input v-model="form.email" class="field" type="email" autocomplete="email">
        <small v-for="m in fehler.email" :key="m" class="alert">{{ m }}</small>
      </label>
      <label>Telefon
        <input v-model="form.telefon" class="field" type="tel" autocomplete="tel">
      </label>
      <label class="voll">Notizen
        <textarea v-model="form.notizen" class="field" rows="3" />
      </label>
      <p v-if="meldung" role="alert" class="alert voll">{{ meldung }}</p>
      <div class="aktionen voll">
        <button type="button" class="filter" @click="dialog?.close()">Abbrechen</button>
        <button type="submit" class="btn" :disabled="speichert">{{ speichert ? '…' : 'Speichern' }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.kopf { display: flex; align-items: center; gap: var(--space-s); margin-bottom: var(--space-m); }
.dialog { width: min(640px, 92vw); max-height: 90vh; padding: var(--space-l); border: 1px solid var(--color-border); border-radius: 12px; background: var(--color-bg); color: inherit; }
.dialog::backdrop { background: rgb(0 0 0 / 0.4); }
.dform { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-s) var(--space-m); }
.dform label { display: flex; flex-direction: column; gap: 2px; font-size: var(--font-size-nav); color: var(--color-muted); }
.dform small { font-size: 13px; }
.dtitel { grid-column: 1 / -1; margin: 0; }
.voll { grid-column: 1 / -1; }
.aktionen { display: flex; justify-content: flex-end; gap: var(--space-s); }
@media (max-width: 720px) { .dform { grid-template-columns: 1fr; } }
.kopf .heading { margin: 0; }
.neu {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 10px 16px 10px 12px; border: 0;
  background: transparent; color: var(--color-text);
  font: inherit; font-weight: var(--font-weight-semibold); cursor: pointer;
}
/* Hover-Effekt der Kopf-Buttons: hellgrauer Hintergrund, dazu ein weicher dunklerer Fleck unter der Maus */
.fleck {
  position: relative; overflow: hidden; isolation: isolate; border-radius: 10px;
  transition: background 300ms cubic-bezier(0.23, 1, 0.32, 1), transform 200ms cubic-bezier(0.23, 1, 0.32, 1);
}
.fleck > * { position: relative; z-index: 1; }
.fleck::before {
  content: ''; position: absolute; top: 0; left: 0; z-index: 0;
  width: 80px; height: 80px; border-radius: 50%;
  background: rgb(0 0 0 / 0.07); filter: blur(16px);
  transform: translate(calc(var(--x, 50%) - 50%), calc(var(--y, 50%) - 50%));
  opacity: 0; transition: opacity 350ms cubic-bezier(0.23, 1, 0.32, 1);
  pointer-events: none;
}
/* kleine Symbol-Buttons: kleinerer Fleck, sonst füllt er den ganzen Button und das Wandern ist nicht zu sehen */
.symbol.fleck::before { width: 32px; height: 32px; filter: blur(8px); }
.fleck:active { transform: scale(0.97); }
@media (hover: hover) and (pointer: fine) {
  .fleck:hover { background: #f4f4f4; }
  .fleck:hover::before { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .fleck:active { transform: none; }
}
.toolbar { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: var(--space-s); margin-left: auto; }
.suche { display: flex; align-items: center; gap: var(--space-xs); }
.filtergruppe { display: flex; flex-wrap: wrap; gap: var(--space-xs); }
.suche .field { width: 0; opacity: 0; transition: width var(--transition), opacity var(--transition); }
.suche--offen .field { width: min(280px, 60vw); opacity: 1; }
.symbol { display: flex; padding: var(--space-xs); border: 0; background: none; color: inherit; cursor: pointer; }
.filter { padding: var(--space-xs) var(--space-s); border: 1px solid var(--color-border); border-radius: var(--radius-pill); background: none; color: inherit; font: inherit; font-size: var(--font-size-nav); cursor: pointer; }
.filter[aria-pressed='true'] { border-color: var(--color-primary); background: var(--color-primary); color: var(--color-on-primary); }
.pager { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: var(--space-s); margin-top: var(--space-m); font-size: var(--font-size-nav); }
.pager span { margin-right: auto; color: var(--color-muted); }
td > .sub, .name .sub { display: block; margin-top: 2px; font-size: 13px; }
.name { font-weight: var(--font-weight-semibold); }
.leer-symbol { display: grid; place-items: center; width: 52px; height: 52px; margin-bottom: var(--space-xs); border-radius: 50%; background: #f4f4f4; color: var(--color-muted); }
.leer-titel { margin: 0; font-size: 17px; font-weight: var(--font-weight-semibold); }
.leer-text { max-width: 40ch; margin: 0; color: var(--color-muted); overflow-wrap: anywhere; }
.leer-aktion { margin-top: var(--space-s); }
.notiz { max-width: 28ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.typ { display: inline-block; margin: 0 4px 4px 0; padding: 2px 10px; border: 1px solid #d4d4d4; border-radius: var(--radius-pill); font-size: 13px; white-space: nowrap; }
.typ--kunde { border-color: transparent; background: #f0f0f0; }
a { color: inherit; text-decoration-color: var(--color-line); text-underline-offset: 3px; }
a:hover { text-decoration-color: currentColor; }
.sub { color: var(--color-muted); }
</style>
