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
// alle Länder nach ISO 3166-1, Namen auf Deutsch vom Browser, alphabetisch sortiert
const laenderNamen = new Intl.DisplayNames('de', { type: 'region' })
const laender = ('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW')
  .split(' ')
  .map(code => ({ code, name: laenderNamen.of(code) ?? code }))
  .sort((a, b) => a.name.localeCompare(b.name, 'de'))
const formTypen = { kunde: 'Kunde', lieferant: 'Lieferant', beides: 'Kunde & Lieferant' } as const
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
  nummerVorschlagen()
}

// nächste freie Nummer eintragen, solange noch nichts getippt wurde; schlägt es fehl, bleibt das Feld leer
async function nummerVorschlagen() {
  try {
    const { kontaktnummer } = await $fetch<{ kontaktnummer: string }>(`${apiBase}/kontakte/naechste-nummer`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token.value}` }
    })
    if (!form.value.kontaktnummer) form.value.kontaktnummer = kontaktnummer
  } catch {}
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
      <div class="dkopf">
        <h2 id="dialog-titel" class="dtitel">Neuer Kontakt</h2>
        <button type="button" class="symbol fleck" aria-label="Schließen" @click="dialog?.close()" @pointermove="lichtFolgen">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>

      <div class="dtyp" role="group" aria-label="Typ">
        <button v-for="(label, key) in formTypen" :key="key" type="button" class="filter" :aria-pressed="form.typ === key" @click="form.typ = key">
          {{ label }}
        </button>
      </div>

      <section class="dgruppe">
        <h3 class="dlabel">Kontakt</h3>
        <div class="karte">
          <div class="zeile zeile--nr">
            <label class="zelle">
              <span>Nr. <i aria-hidden="true">*</i></span>
              <input v-model="form.kontaktnummer" class="eingabe" required>
              <small v-for="m in fehler.kontaktnummer" :key="m" class="alert">{{ m }}</small>
            </label>
            <label class="zelle">
              <span>Firmenname</span>
              <input v-model="form.firmenname" class="eingabe" autocomplete="organization" autofocus>
              <small v-for="m in fehler.firmenname" :key="m" class="alert">{{ m }}</small>
            </label>
          </div>
          <div class="zeile">
            <label class="zelle">
              <span>Ansprechpartner</span>
              <input v-model="form.ansprechpartner" class="eingabe" autocomplete="name">
              <small v-for="m in fehler.ansprechpartner" :key="m" class="alert">{{ m }}</small>
            </label>
          </div>
        </div>
      </section>

      <section class="dgruppe">
        <h3 class="dlabel">Adresse</h3>
        <div class="karte">
          <div class="zeile">
            <label class="zelle">
              <span>Straße <i aria-hidden="true">*</i></span>
              <input v-model="form.strasse" class="eingabe" required autocomplete="street-address">
              <small v-for="m in fehler.strasse" :key="m" class="alert">{{ m }}</small>
            </label>
          </div>
          <div class="zeile zeile--ort">
            <label class="zelle">
              <span>PLZ <i aria-hidden="true">*</i></span>
              <input v-model="form.plz" class="eingabe" required autocomplete="postal-code" inputmode="numeric">
              <small v-for="m in fehler.plz" :key="m" class="alert">{{ m }}</small>
            </label>
            <label class="zelle">
              <span>Ort <i aria-hidden="true">*</i></span>
              <input v-model="form.ort" class="eingabe" required autocomplete="address-level2">
              <small v-for="m in fehler.ort" :key="m" class="alert">{{ m }}</small>
            </label>
            <label class="zelle">
              <span>Land <i aria-hidden="true">*</i></span>
              <select v-model="form.land" class="eingabe" required autocomplete="country">
                <option v-for="l in laender" :key="l.code" :value="l.code">{{ l.name }}</option>
              </select>
              <small v-for="m in fehler.land" :key="m" class="alert">{{ m }}</small>
            </label>
          </div>
        </div>
      </section>

      <section class="dgruppe">
        <h3 class="dlabel">Erreichbarkeit</h3>
        <div class="karte">
          <div class="zeile">
            <label class="zelle">
              <span>E-Mail</span>
              <input v-model="form.email" class="eingabe" type="email" autocomplete="email">
              <small v-for="m in fehler.email" :key="m" class="alert">{{ m }}</small>
            </label>
            <label class="zelle">
              <span>Telefon</span>
              <input v-model="form.telefon" class="eingabe" type="tel" autocomplete="tel">
              <small v-for="m in fehler.telefon" :key="m" class="alert">{{ m }}</small>
            </label>
          </div>
          <div class="zeile">
            <label class="zelle">
              <span>Notizen</span>
              <textarea v-model="form.notizen" class="eingabe" rows="2" />
            </label>
          </div>
        </div>
      </section>

      <div class="dfuss">
        <p v-if="meldung" role="alert" class="alert dmeldung">{{ meldung }}</p>
        <button type="button" class="abbrechen fleck" @click="dialog?.close()" @pointermove="lichtFolgen"><span>Abbrechen</span></button>
        <button type="submit" class="btn speichern" :disabled="speichert">{{ speichert ? 'Speichert …' : 'Kontakt speichern' }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
.kopf { display: flex; align-items: center; gap: var(--space-s); margin-bottom: var(--space-m); }
/* Dialog im Stil der Tabelle: grauer Rahmen, weiße Karten, Trennlinien */
.dialog {
  width: min(600px, calc(100vw - 24px)); max-height: calc(100dvh - 48px);
  padding: 0; border: 0; border-radius: 16px;
  background: #f4f4f4; color: inherit;
  box-shadow: 0 24px 64px -12px rgb(0 0 0 / 0.25), 0 2px 8px rgb(0 0 0 / 0.06);
  overscroll-behavior: contain;
}
.dialog::backdrop { background: rgb(0 0 0 / 0.32); }
.dform { padding: 6px 14px 14px; }
.dkopf { display: flex; align-items: center; justify-content: space-between; padding: var(--space-xs) var(--space-xs) 0 var(--space-s); }
.dtitel { margin: 0; font-size: 17px; font-weight: var(--font-weight-semibold); }
.dtyp { display: flex; flex-wrap: wrap; gap: 6px; padding: var(--space-xs) var(--space-s) 0; }
.dtyp .filter { background: var(--color-bg); border-color: transparent; transition: background var(--transition), color var(--transition); }
.dtyp .filter[aria-pressed='true'] { background: var(--color-primary); color: var(--color-on-primary); }
.dlabel { margin: 0; padding: var(--space-s) var(--space-s) var(--space-xs); font-size: 13px; font-weight: var(--font-weight-semibold); color: #666; }
.karte { border-radius: 10px; background: var(--color-bg); overflow: hidden; }
.zeile { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); }
.zeile--nr { grid-template-columns: 7.5rem 1fr; }
.zeile--ort { grid-template-columns: 7.5rem 1fr 11rem; }
.zeile + .zeile { border-top: 1px solid var(--color-border); }
.zelle { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 10px var(--space-s); cursor: text; transition: background var(--transition); }
.zelle + .zelle { border-left: 1px solid var(--color-border); }
.zelle > span { font-size: 13px; font-weight: var(--font-weight-semibold); color: #666; transition: color var(--transition); }
.zelle i { font-style: normal; color: var(--color-muted); }
.zelle:focus-within { background: #fafafa; }
.zelle:focus-within > span { color: var(--color-text); }
@media (hover: hover) and (pointer: fine) { .zelle:hover { background: #fafafa; } }
.eingabe { width: 100%; padding: 2px 0; border: 0; outline: 0; background: none; color: var(--color-text); font: inherit; font-size: 15px; caret-color: var(--color-text); resize: vertical; }
.zelle small { font-size: 13px; }
/* Aktionen bleiben bei wenig Höhe unten sichtbar */
.dfuss { position: sticky; bottom: 0; z-index: 1; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--space-xs); margin-bottom: -14px; padding: var(--space-s) 0 14px; background: #f4f4f4; }
.dmeldung { margin-right: auto; padding-left: var(--space-xs); font-size: 13px; }
.abbrechen { padding: 10px 16px; border: 0; background: transparent; color: var(--color-text); font: inherit; font-size: 15px; font-weight: var(--font-weight-semibold); cursor: pointer; }
.speichern { padding: 10px 20px; font-size: 15px; }
@media (max-width: 560px) {
  .zeile, .zeile--nr, .zeile--ort { grid-template-columns: 1fr; }
  .zelle + .zelle { border-left: 0; border-top: 1px solid var(--color-border); }
}

/* Öffnen: von leicht unten und etwas kleiner einblenden, Karten folgen kurz nacheinander.
   Schließen läuft über dieselbe Transition rückwärts (display/overlay halten den Dialog so lange sichtbar). */
.dialog, .dialog::backdrop {
  transition:
    opacity 200ms cubic-bezier(0.23, 1, 0.32, 1),
    transform 200ms cubic-bezier(0.23, 1, 0.32, 1),
    display 200ms allow-discrete, overlay 200ms allow-discrete;
}
.dialog:not([open]) { opacity: 0; transform: translateY(6px) scale(0.98); }
.dialog:not([open])::backdrop { opacity: 0; }
.dialog[open] { opacity: 1; transform: none; transition-duration: 320ms; }
.dialog[open]::backdrop { opacity: 1; transition-duration: 320ms; }
@starting-style {
  .dialog[open] { opacity: 0; transform: translateY(16px) scale(0.96); }
  .dialog[open]::backdrop { opacity: 0; }
}
.dialog[open] :is(.dtyp, .dgruppe, .dfuss) { animation: aufsteigen 360ms cubic-bezier(0.23, 1, 0.32, 1) backwards; }
.dialog[open] .dgruppe:nth-of-type(1) { animation-delay: 40ms; }
.dialog[open] .dgruppe:nth-of-type(2) { animation-delay: 80ms; }
.dialog[open] .dgruppe:nth-of-type(3) { animation-delay: 120ms; }
.dialog[open] .dfuss { animation-delay: 160ms; }
@keyframes aufsteigen { from { opacity: 0; transform: translateY(8px); } }
@media (prefers-reduced-motion: reduce) {
  .dialog:not([open]), .dialog[open] { transform: none; }
  @starting-style { .dialog[open] { transform: none; } }
  .dialog[open] :is(.dtyp, .dgruppe, .dfuss) { animation-name: einblenden-ruhig; }
}
@keyframes einblenden-ruhig { from { opacity: 0; } }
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
