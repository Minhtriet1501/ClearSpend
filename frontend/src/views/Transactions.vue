<script setup>
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { searchTransactions, fetchFlags, fetchStats, fetchAgencies, fetchOverview } from '../api.js'
import { money, nfmt, compact, sourceLabel, agencyIcon } from '../lib/format.js'
import AppHeader from '../components/AppHeader.vue'
import AgencyIcons from '../components/AgencyIcons.vue'

const route = useRoute()
const SIZE = 20

const rows = ref([])
const info = ref({ number: 0, totalPages: 0, totalElements: 0, first: true, last: true })
const page = ref(0)
const loading = ref(false)
const error = ref('')

const q = reactive({ agency: '', recipient: '', minAmount: '', maxAmount: '', source: '', dateFrom: '', dateTo: '', sort: 'amount,desc' })
const severity = ref('')
const activeChip = ref('all')
const txAgencies = ref([])

const flags = ref([])
const flagsByTx = ref({})
const flagsFull = ref({})

const stats = ref(null)
const overview = ref(null)
const selected = ref(null)

// responsive + sheet state
const isPhone = ref(false)
const filtersOpen = ref(false)
let mq

async function load() {
  loading.value = true; error.value = ''
  try {
    const d = await searchTransactions({ ...q, severity: severity.value, page: page.value, size: SIZE })
    rows.value = d.content; info.value = d
  } catch (e) { error.value = e.message } finally { loading.value = false }
}
async function loadFlags() {
  try {
    const f = await fetchFlags(); flags.value = f
    const sev = {}, full = {}
    for (const x of f) {
      (full[x.transactionId] ||= []).push(x)
      sev[x.transactionId] = (sev[x.transactionId] === 'HIGH' || x.severity === 'HIGH') ? 'HIGH' : x.severity
    }
    flagsByTx.value = sev; flagsFull.value = full
  } catch (e) { /* ignore */ }
}
async function loadStats() { try { stats.value = await fetchStats() } catch (e) { stats.value = null } }
async function loadOverview() { try { overview.value = await fetchOverview(q.source) } catch (e) { overview.value = null } }
async function loadTxAgencies() { try { txAgencies.value = await fetchAgencies(q.source) } catch (e) { txAgencies.value = [] } }
async function onSourceChange() { q.agency = ''; await Promise.all([loadTxAgencies(), loadOverview()]); doSearch() }

function sevOf(t) { return flagsByTx.value[t.id] || null }
const selectedFlags = computed(() => selected.value ? (flagsFull.value[selected.value.id] || []) : [])
const detailStatus = computed(() => {
  const fs = selectedFlags.value
  return fs.length ? (fs.some(f => f.severity === 'HIGH') ? 'High' : 'Medium') : 'Normal'
})

function doSearch() { page.value = 0; load() }
function prev() { if (!info.value.first) { page.value--; load() } }
function next() { if (!info.value.last) { page.value++; load() } }

function chip(key) {
  activeChip.value = key
  // chips collectively own these fields; clear them first so switching chips never leaves a stale filter
  severity.value = ''; q.minAmount = ''; q.dateFrom = ''; q.dateTo = ''
  if (key === 'flagged') { severity.value = 'ANY' }
  else if (key === 'high') { severity.value = 'HIGH' }
  else if (key === 'big') { q.minAmount = '100000000' }
  else if (key === 'year') { const y = new Date().getFullYear(); q.dateFrom = `${y}-01-01`; q.dateTo = `${y}-12-31` }
  doSearch()
}
function resetFilters() {
  q.agency = ''; q.recipient = ''; q.minAmount = ''; q.maxAmount = ''; q.source = ''; q.dateFrom = ''; q.dateTo = ''; q.sort = 'amount,desc'
  severity.value = ''; activeChip.value = 'all'; page.value = 0
  loadTxAgencies(); loadOverview(); load()
}
function pickAgency(name) { q.agency = name; filtersOpen.value = false; doSearch() }

const sTransactions = computed(() => stats.value?.transactions ?? info.value.totalElements)
const sTotalValue = computed(() => stats.value ? compact(stats.value.totalValue) : '…')
const sFlagged = computed(() => stats.value?.flags ?? flags.value.length)
const sHigh = computed(() => stats.value?.flagsHigh ?? flags.value.filter(f => f.severity === 'HIGH').length)

const yearBars = computed(() => {
  const ys = overview.value?.byYear || []
  if (!ys.length) return []
  const max = Math.max(...ys.map(y => y.total), 1)
  return ys.map((y, i) => ({ h: Math.max(8, Math.round(y.total / max * 100)) + '%', color: i === ys.length - 1 ? 'var(--red)' : 'var(--ink)' }))
})
const topAgencies = computed(() => {
  const a = overview.value?.topAgencies || []
  if (!a.length) return []
  const max = Math.max(...a.map(x => x.total), 1)
  return a.slice(0, 5).map(x => ({ name: x.agency, val: compact(x.total), w: Math.max(4, Math.round(x.total / max * 100)) + '%' }))
})

const SORT_LABELS = {
  'amount,desc': 'Amount ↓', 'amount,asc': 'Amount ↑',
  'actionDate,desc': 'Date, newest', 'actionDate,asc': 'Date, oldest',
}
const sortLabel = computed(() => SORT_LABELS[q.sort] || 'Amount ↓')
const activeCount = computed(() => {
  let n = 0
  if (q.source) n++; if (q.agency) n++; if (q.recipient) n++
  if (q.minAmount) n++; if (q.maxAmount) n++; if (q.dateFrom) n++; if (q.dateTo) n++
  if (severity.value) n++
  return n
})

function onKey(e) { if (e.key === 'Escape') { selected.value = null; filtersOpen.value = false } }
onMounted(() => {
  mq = matchMedia('(max-width: 560px)')
  isPhone.value = mq.matches
  mq.addEventListener('change', e => { isPhone.value = e.matches })
  if (route.query.chip) chip(String(route.query.chip))
  loadStats(); loadFlags(); loadTxAgencies(); loadOverview(); load()
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => { window.removeEventListener('keydown', onKey); mq && mq.removeEventListener('change', () => {}) })
</script>

<template>
  <div class="page">
    <AppHeader active="transactions" />

    <div class="wrap">
      <!-- summary bar -->
      <section class="summary-bar" aria-label="Summary">
        <div class="sb-stmt">
          <span class="lbl">Statement</span>
          <span class="sb-sub">FY 1993–2024 · No. 0001</span>
        </div>
        <span class="vline"></span>
        <div class="stat"><div class="lbl">Transactions</div><div class="big">{{ nfmt(sTransactions) }}</div></div>
        <div class="stat"><div class="lbl">Total value</div><div class="big">{{ sTotalValue }}</div></div>
        <div class="stat"><div class="lbl red">Flagged</div><div class="big red">{{ nfmt(sFlagged) }}</div></div>
        <div class="stat"><div class="lbl red">High severity</div><div class="big red">{{ nfmt(sHigh) }}</div></div>
        <div class="sb-spark" v-if="yearBars.length">
          <span class="lbl">Spend by year</span>
          <div class="bars"><span v-for="(b, i) in yearBars" :key="i" class="bar" :style="{ height: b.h, background: b.color }"></span></div>
        </div>
      </section>

      <div class="layout">
        <!-- FILTERS -->
        <aside class="filters" :class="{ open: filtersOpen }" aria-label="Filters">
          <div class="fhead">
            <span class="ftitle">Filters</span>
            <button class="link" @click="resetFilters">Reset</button>
            <button class="xbtn only-phone" @click="filtersOpen = false" aria-label="Close filters"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
          </div>
          <label class="fld"><span class="lbl">Government</span>
            <select class="ipt" v-model="q.source" @change="onSourceChange">
              <option value="">All governments</option>
              <option value="USAspending">US Federal</option>
              <option value="MesaAZ">City of Mesa, AZ</option>
            </select>
          </label>
          <label class="fld"><span class="lbl">Agency</span>
            <select class="ipt" v-model="q.agency" @change="doSearch">
              <option value="">All agencies</option>
              <option v-for="a in txAgencies" :key="a" :value="a">{{ a }}</option>
            </select>
          </label>
          <div class="fld"><span class="lbl">Amount (USD)</span>
            <div class="pair">
              <input class="ipt" v-model="q.minAmount" inputmode="numeric" @keyup.enter="doSearch" placeholder="Min">
              <input class="ipt" v-model="q.maxAmount" inputmode="numeric" @keyup.enter="doSearch" placeholder="Max">
            </div>
          </div>
          <div class="fld"><span class="lbl">Date</span>
            <div class="pair">
              <input class="ipt" type="date" v-model="q.dateFrom" @change="doSearch">
              <input class="ipt" type="date" v-model="q.dateTo" @change="doSearch">
            </div>
          </div>
          <label class="fld"><span class="lbl">Sort</span>
            <select class="ipt" v-model="q.sort" @change="doSearch">
              <option value="amount,desc">Amount high to low</option>
              <option value="amount,asc">Amount low to high</option>
              <option value="actionDate,desc">Date newest</option>
              <option value="actionDate,asc">Date oldest</option>
            </select>
          </label>

          <div v-if="topAgencies.length" class="topagencies">
            <div class="divider"></div>
            <span class="lbl">Top agencies</span>
            <button v-for="a in topAgencies" :key="a.name" class="ta" @click="pickAgency(a.name)">
              <span class="tip">{{ a.name }}</span>
              <div class="ta-row"><span class="ta-name">{{ a.name }}</span><span class="ta-val">{{ a.val }}</span></div>
              <div class="ta-track"><div class="ta-fill" :style="{ width: a.w }"></div></div>
            </button>
          </div>

          <button class="apply only-phone" @click="filtersOpen = false">Apply filters</button>
        </aside>

        <!-- MAIN -->
        <main class="main">
          <div class="toolbar">
            <button class="fbtn only-phone" @click="filtersOpen = true" aria-label="Open filters">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>
              Filters<span v-if="activeCount" class="badge">{{ activeCount }}</span>
            </button>
            <div class="searchbox">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
              <input v-model="q.recipient" @keyup.enter="doSearch" placeholder="Search recipient…" aria-label="Search recipient">
            </div>
            <div class="chips">
              <button class="chip" :class="{ active: activeChip === 'all' }" @click="chip('all')">All</button>
              <button class="chip" :class="{ active: activeChip === 'flagged' }" @click="chip('flagged')">Flagged</button>
              <button class="chip" :class="{ active: activeChip === 'high' }" @click="chip('high')">High severity</button>
              <button class="chip" :class="{ active: activeChip === 'big' }" @click="chip('big')">Over $100M</button>
              <button class="chip" :class="{ active: activeChip === 'year' }" @click="chip('year')">This year</button>
            </div>
            <span class="sortnote">Sort: {{ sortLabel }}</span>
          </div>

          <p v-if="loading" class="state">Loading…</p>
          <p v-else-if="error" class="state">Could not load transactions. Is the API running? ({{ error }})</p>
          <template v-else>
            <!-- table (tablet / desktop) -->
            <div v-if="!isPhone" class="table-wrap">
              <table>
                <thead><tr><th>Agency / Recipient</th><th class="num">Amount</th><th>Date</th><th class="num">Status</th></tr></thead>
                <tbody>
                  <tr v-for="t in rows" :key="t.id" :class="{ sel: selected && selected.id === t.id }" @click="selected = t">
                    <td>
                      <div class="agency"><svg class="aic"><use :href="agencyIcon(t.agency)"/></svg>{{ t.agency ?? '' }}</div>
                      <div class="recipient" :title="t.recipient">{{ t.recipient ?? '' }}</div>
                    </td>
                    <td class="num amount">{{ compact(t.amount) }}</td>
                    <td class="date">{{ t.actionDate ?? '' }}</td>
                    <td class="num">
                      <span v-if="sevOf(t) === 'HIGH'" class="tag high">High</span>
                      <span v-else-if="sevOf(t) === 'MEDIUM'" class="tag med">Medium</span>
                      <span v-else class="tag normal">Normal</span>
                    </td>
                  </tr>
                  <tr v-if="rows.length === 0"><td colspan="4" class="state">No results.</td></tr>
                </tbody>
              </table>
            </div>

            <!-- cards (phone) -->
            <div v-else class="cards">
              <button v-for="t in rows" :key="t.id" class="card" @click="selected = t">
                <div class="c-top"><span class="c-agency">{{ t.agency ?? '' }}</span><span class="c-amt">{{ compact(t.amount) }}</span></div>
                <div class="c-sub"><span class="c-recipient">{{ t.recipient ?? '' }}</span><span class="c-date">{{ t.actionDate ?? '' }}</span></div>
                <div v-if="sevOf(t)" class="c-flag">
                  <span class="tag" :class="sevOf(t) === 'HIGH' ? 'high' : 'med'">{{ sevOf(t) === 'HIGH' ? 'High' : 'Medium' }}</span>
                </div>
              </button>
              <p v-if="rows.length === 0" class="state">No results.</p>
            </div>

            <div class="subtotal"><span>Showing {{ rows.length }}</span><span class="dots"></span><span>of {{ nfmt(info.totalElements) }}</span></div>
            <div class="pager">
              <button :disabled="info.first" @click="prev">&lsaquo; Prev</button>
              <span class="pos">Page {{ info.number + 1 }} / {{ info.totalPages || 1 }}</span>
              <button :disabled="info.last" @click="next">Next &rsaquo;</button>
            </div>
          </template>
        </main>

        <!-- DETAIL -->
        <aside class="detail" :class="{ open: !!selected }" aria-label="Transaction detail">
          <div v-if="selected" :key="selected.id" class="dcontent">
            <div class="dhead">
              <span class="eyebrow">Transaction detail</span>
              <span class="tag" :class="detailStatus === 'High' ? 'high' : detailStatus === 'Medium' ? 'med' : 'normal'">{{ detailStatus }}</span>
              <button class="xbtn" @click="selected = null" aria-label="Close detail"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
            </div>
            <div class="dparty">
              <svg class="aic"><use :href="agencyIcon(selected.agency)"/></svg>
              <div><span class="dagency">{{ selected.agency }}</span><span class="drecipient">{{ selected.recipient }}</span></div>
            </div>
            <div class="damt">{{ selected.amount != null ? money.format(selected.amount) : '' }}</div>
            <hr class="dash">
            <div class="summary">
              <div class="trow"><span class="k">Government</span><span class="dots"></span><span class="v">{{ sourceLabel(selected.source) }}</span></div>
              <div class="trow"><span class="k">Action date</span><span class="dots"></span><span class="v">{{ selected.actionDate ?? '' }}</span></div>
              <div class="trow"><span class="k">External ID</span><span class="dots"></span><span class="v dwrap">{{ selected.externalId }}</span></div>
            </div>
            <hr class="dash">
            <div class="dsec-label">Anomaly flags</div>
            <div v-if="selectedFlags.length === 0" class="dnone">No anomalies flagged on this transaction.</div>
            <div v-for="fl in selectedFlags" :key="fl.id" class="dflag" :class="{ high: fl.severity === 'HIGH' }">
              <div class="top"><span class="tag" :class="fl.severity === 'HIGH' ? 'high' : 'med'">{{ fl.severity === 'HIGH' ? 'High' : 'Medium' }}</span><span class="rule">{{ fl.rule }}</span></div>
              <p>{{ fl.explanation }}</p>
            </div>
          </div>
          <div v-else class="detail-empty">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/><path d="M10 12.5h6M10 15.5h6"/></svg>
            <p>Select a transaction to see its receipt.</p>
          </div>
        </aside>
      </div>

      <footer class="foot">CLEARSPEND © 2026 · Public spending transparency</footer>
    </div>

    <div class="backdrop bd-filters" :class="{ open: filtersOpen }" @click="filtersOpen = false"></div>
    <div class="backdrop bd-detail" :class="{ open: !!selected }" @click="selected = null"></div>

    <AgencyIcons />
  </div>
</template>

<style scoped>
.page { min-height: 100vh; font-family: var(--mono); color: var(--ink); font-size: 13px; }
.wrap { max-width: 1440px; margin: 0 auto; padding: 20px 24px 32px; display: flex; flex-direction: column; gap: 16px; box-sizing: border-box; }
.lbl { font-size: 10.5px; letter-spacing: .14em; text-transform: uppercase; color: var(--ink-2); }
.red { color: var(--red); }
.divider { border-top: 1px dashed var(--line-2); margin: 4px 0; }

/* summary bar */
.summary-bar { position: relative; background: var(--paper); border: 1px solid var(--line); border-bottom: none; border-radius: var(--radius) var(--radius) 0 0; padding: 16px 20px; display: flex; flex-wrap: wrap; gap: 28px; align-items: center; }
.summary-bar::after { content: ""; position: absolute; left: 0; right: 0; bottom: -8px; height: 8px; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='8' viewBox='0 0 16 8'%3E%3Cpath d='M0 0 L8 8 L16 0 Z' fill='%23ffffff'/%3E%3C/svg%3E") repeat-x; background-size: 16px 8px; }
.sb-stmt { display: flex; flex-direction: column; gap: 3px; }
.sb-sub { font-size: 12px; }
.vline { align-self: stretch; border-left: 1px dashed var(--line-2); }
.stat .big { font-size: 22px; font-weight: 600; font-variant-numeric: tabular-nums; }
.sb-spark { flex: 1 1 240px; display: flex; flex-direction: column; gap: 6px; min-width: 200px; }
.sb-spark .bars { display: flex; align-items: flex-end; gap: 3px; height: 34px; }
.sb-spark .bar { flex: 1; border-radius: 1px; min-height: 3px; }

/* layout */
.layout { display: grid; grid-template-columns: 240px minmax(0, 1fr) 332px; gap: 16px; align-items: start; }

/* filters */
.filters { background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius); padding: 16px; display: flex; flex-direction: column; gap: 14px; box-sizing: border-box; }
.fhead { display: flex; align-items: center; gap: 10px; }
.ftitle { font-size: 11px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; }
.link { all: unset; cursor: pointer; font-size: 11px; color: var(--ink-2); margin-left: auto; }
.link:hover { color: var(--ink); }
.fld { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.pair { display: flex; gap: 6px; }
.ipt { height: 38px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--paper); padding: 0 10px; font-family: var(--mono); font-size: 12px; color: var(--ink); width: 100%; min-width: 0; box-sizing: border-box; transition: border-color .12s; }
.ipt::placeholder { color: var(--ink-3); }
.ipt:hover { border-color: var(--ink-3); }
.ipt:focus-visible { outline: none; border-color: var(--ink); box-shadow: 0 0 0 2px rgba(20,20,20,.1); }
select.ipt { appearance: none; -webkit-appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%235c5a55' stroke-width='1.3'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 11px center; padding-right: 26px; cursor: pointer; }

.topagencies { display: flex; flex-direction: column; gap: 10px; }
.ta { all: unset; position: relative; cursor: pointer; display: flex; flex-direction: column; gap: 4px; }
.tip { position: absolute; left: 0; bottom: 100%; margin-bottom: 6px; max-width: 260px; background: var(--ink); color: var(--paper); font-size: 11px; line-height: 1.35; padding: 6px 9px; border-radius: 4px; white-space: normal; opacity: 0; pointer-events: none; transform: translateY(3px); transition: opacity .12s, transform .12s; z-index: 10; box-shadow: 0 6px 16px rgba(0,0,0,.16); }
.ta:hover .tip, .ta:focus-visible .tip { opacity: 1; transform: none; }
.ta-row { display: flex; justify-content: space-between; gap: 8px; font-size: 11.5px; }
.ta-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ta-val { color: var(--ink-2); flex: none; }
.ta-track { height: 5px; background: var(--bg); border-radius: 2px; }
.ta-fill { height: 5px; background: var(--ink); border-radius: 2px; }
.ta:hover .ta-fill { background: var(--red); }

/* main */
.main { min-width: 0; background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius); padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }
.toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.searchbox { flex: 1 1 240px; display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 11px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--paper); min-width: 0; }
.searchbox svg { width: 15px; height: 15px; flex: none; fill: none; stroke: var(--ink-3); stroke-width: 1.8; stroke-linecap: round; }
.searchbox input { flex: 1; min-width: 0; border: 0; background: transparent; font-family: var(--mono); font-size: 13px; color: var(--ink); }
.searchbox input:focus { outline: none; }
.searchbox:focus-within { border-color: var(--ink); box-shadow: 0 0 0 2px rgba(20,20,20,.1); }
.chips { display: flex; gap: 6px; flex-wrap: wrap; }
.chip { white-space: nowrap; height: 30px; padding: 0 12px; border: 1px solid var(--line); border-radius: 999px; background: var(--paper); color: var(--ink-2); font-family: var(--mono); font-size: 11px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; cursor: pointer; transition: background .12s, color .12s, border-color .12s; }
.chip:hover { background: var(--hover); border-color: var(--ink-3); color: var(--ink); }
.chip:active { transform: translateY(1px); }
.chip:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
.chip.active { background: var(--ink); border-color: var(--ink); color: var(--paper); }
.sortnote { font-size: 11px; color: var(--ink-2); margin-left: auto; }

.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; min-width: 560px; }
thead th { text-align: left; font-size: 10.5px; letter-spacing: .12em; text-transform: uppercase; color: var(--ink-2); font-weight: 600; padding: 0 12px 10px 0; border-bottom: 1.5px solid var(--ink); white-space: nowrap; }
thead th:last-child, td:last-child { padding-right: 0; }
th.num, td.num { text-align: right; }
tbody tr { cursor: pointer; transition: background .1s; }
tbody tr:hover { background: var(--hover); }
tbody tr.sel { background: var(--press); }
tbody td { padding: 11px 12px 11px 0; border-bottom: 1px dashed var(--line-2); vertical-align: baseline; }
tbody tr:last-child td { border-bottom: 0; }
.agency { font-weight: 500; display: flex; align-items: center; gap: 8px; }
.recipient { color: var(--ink-2); font-size: 11.5px; padding-left: 32px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
td.amount { font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
td.date { font-size: 11.5px; color: var(--ink-2); white-space: nowrap; }
.aic { width: 24px; height: 24px; flex: none; color: var(--ink); fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; border: 1px solid var(--line); border-radius: var(--radius); padding: 4px; background: var(--paper); box-sizing: border-box; }

.tag { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: 4px; font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.tag.high { background: #fbe4e2; color: #9e1f17; }
.tag.med { background: #fbefd9; color: #8a5200; }
.tag.normal { background: var(--bg); color: var(--ink-2); }

/* cards (phone) */
.cards { display: flex; flex-direction: column; }
.card { all: unset; cursor: pointer; display: flex; flex-direction: column; gap: 6px; padding: 14px 4px; border-bottom: 1px dashed var(--line-2); }
.card:last-of-type { border-bottom: 0; }
.c-top { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
.c-agency { font-weight: 500; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.c-amt { font-weight: 600; flex: none; font-variant-numeric: tabular-nums; }
.c-sub { display: flex; justify-content: space-between; gap: 12px; font-size: 11px; color: var(--ink-2); }
.c-recipient { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.c-date { flex: none; }

.subtotal { display: flex; align-items: baseline; gap: 8px; font-size: 11.5px; color: var(--ink-2); }
.subtotal .dots { flex: 1; border-bottom: 1.5px dotted var(--line-2); transform: translateY(-4px); }
.pager { display: flex; align-items: center; justify-content: center; gap: 16px; }
.pager button { border: 1px solid var(--line); background: var(--paper); color: var(--ink); font-family: var(--mono); font-size: 13px; padding: 6px 12px; border-radius: var(--radius); cursor: pointer; transition: background .12s; }
.pager button:hover:not(:disabled) { background: var(--hover); border-color: var(--ink-3); }
.pager button:disabled { color: var(--ink-3); cursor: not-allowed; opacity: .55; }
.pager .pos { color: var(--ink-2); }

.state { font-size: 13px; color: var(--ink-3); text-align: center; padding: 28px 0; }

/* detail */
.detail { background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius); padding: 18px; box-sizing: border-box; position: sticky; top: 16px; }
.dcontent { display: flex; flex-direction: column; gap: 12px; animation: paperDrop .22s cubic-bezier(.2,.7,.3,1); }
@keyframes paperDrop { 0% { opacity: 0; transform: translateY(-8px); } 100% { opacity: 1; transform: none; } }
.dhead { display: flex; align-items: center; gap: 8px; }
.eyebrow { font-size: 10.5px; letter-spacing: .14em; text-transform: uppercase; color: var(--ink-2); }
.dhead .tag { margin-left: auto; }
.xbtn { width: 30px; height: 30px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--paper); color: var(--ink); display: grid; place-items: center; cursor: pointer; transition: background .12s; }
.xbtn:hover { background: var(--hover); border-color: var(--ink-3); }
.xbtn svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
.dparty { display: flex; align-items: flex-start; gap: 9px; }
.dparty .aic { width: 32px; height: 32px; padding: 6px; }
.dagency { font-weight: 600; display: block; font-size: 15px; }
.drecipient { color: var(--ink-2); font-size: 11.5px; display: block; }
.damt { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; }
.dash { border: 0; border-top: 1px dashed var(--line-2); margin: 2px 0; width: 100%; }
.summary { display: grid; gap: 8px; font-size: 12px; }
.trow { display: flex; align-items: baseline; gap: 8px; }
.trow .k { color: var(--ink-2); }
.trow .dots { flex: 1; border-bottom: 1px dotted var(--line-2); transform: translateY(-4px); }
.trow .v { font-variant-numeric: tabular-nums; }
.trow .v.dwrap { overflow-wrap: anywhere; text-align: right; }
.dsec-label { font-size: 10.5px; letter-spacing: .12em; text-transform: uppercase; color: var(--ink-3); }
.dnone { font-size: 12px; color: var(--ink-3); }
.dflag { border: 1px solid var(--line); border-left: 3px solid var(--line); border-radius: var(--radius); padding: 10px 12px; }
.dflag.high { border-left-color: var(--red); }
.dflag .top { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.dflag .rule { font-size: 11px; color: var(--ink-3); letter-spacing: .05em; }
.dflag p { margin: 0; font-size: 12px; line-height: 1.55; }
.detail-empty { display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; padding: 28px 8px; color: var(--ink-3); }
.detail-empty svg { width: 34px; height: 34px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; opacity: .8; }
.detail-empty p { margin: 0; font-size: 12px; }

.foot { text-align: center; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--ink-3); padding-top: 8px; }

.backdrop { position: fixed; inset: 0; background: rgba(20,20,20,.42); opacity: 0; pointer-events: none; transition: opacity .18s; z-index: 40; display: none; }
.backdrop.open { opacity: 1; pointer-events: auto; }
.only-phone { display: none; }
.fbtn, .fbtn .badge { display: none; }

/* ---- tablet: drop detail to a bottom sheet ---- */
@media (max-width: 1199px) {
  .layout { grid-template-columns: 220px minmax(0, 1fr); }
  .detail { position: fixed; left: 0; right: 0; bottom: 0; top: auto; max-height: 82vh; overflow-y: auto; border-radius: 16px 16px 0 0; border: 1px solid var(--line); border-bottom: 0; transform: translateY(100%); transition: transform .24s ease; z-index: 41; padding: 18px 20px 28px; }
  .detail.open { transform: translateY(0); }
  .detail-empty { display: none; }
  .bd-detail { display: block; }
}

/* ---- phone: single column, filters as a left sheet ---- */
@media (max-width: 767px) {
  .wrap { padding: 14px 16px 28px; }
  .summary-bar { gap: 16px 24px; }
  .layout { grid-template-columns: 1fr; }
  .filters { position: fixed; top: 0; left: 0; height: 100%; width: min(360px, 90vw); border: 0; border-right: 1px solid var(--line); border-radius: 0; overflow-y: auto; transform: translateX(-100%); transition: transform .24s ease; z-index: 42; }
  .filters.open { transform: translateX(0); }
  .bd-filters { display: block; }
  .only-phone { display: flex; }
  .fbtn { display: inline-flex; align-items: center; gap: 7px; height: 38px; padding: 0 12px; border: 1px solid var(--ink); border-radius: var(--radius); background: var(--paper); color: var(--ink); font-family: var(--mono); font-size: 12px; cursor: pointer; }
  .fbtn svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
  .fbtn .badge { display: inline-flex; align-items: center; justify-content: center; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px; background: var(--ink); color: var(--paper); font-size: 10px; font-weight: 700; }
  .searchbox { flex: 1 1 100%; order: 2; }
  .chips { order: 3; flex-wrap: nowrap; overflow-x: auto; width: 100%; padding-bottom: 2px; }
  .sortnote { order: 4; margin-left: 0; }
  .apply { margin-top: 2px; height: 46px; width: 100%; align-items: center; justify-content: center; border: 0; border-radius: var(--radius); background: var(--ink); color: var(--paper); font-family: var(--mono); font-weight: 600; font-size: 13px; letter-spacing: .04em; cursor: pointer; }
  .apply:active { background: #000; }
}

@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
</style>
