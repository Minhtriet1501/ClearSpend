<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { Chart, registerables } from 'chart.js'
import { fetchStats, fetchFlags, fetchAgencies, fetchOverview, fetchAgencyStats } from '../api.js'
import { money, nfmt, compact, fmtDate, agencyIcon } from '../lib/format.js'
import AppHeader from '../components/AppHeader.vue'
import AgencyIcons from '../components/AgencyIcons.vue'

Chart.register(...registerables)
Chart.defaults.font.family = "'IBM Plex Mono', monospace"
Chart.defaults.font.size = 11
Chart.defaults.color = '#5c5a55'
const INK = '#141414', GRID = '#e4e1da', RED = '#b3261e', GREY = '#c6c5c0'

const stats = ref(null)
const flags = ref([])
const statsSource = ref('')
const statsAgency = ref('')
const statsAgencies = ref([])
const overview = ref(null)
const agencyStats = ref(null)

let charts = {}
function killCharts() { Object.values(charts).forEach(c => c && c.destroy()); charts = {} }

// ---- summary ----
const sTransactions = computed(() => stats.value?.transactions ?? 0)
const sTotalValue = computed(() => stats.value ? compact(stats.value.totalValue) : '…')
const totalRaw = computed(() => stats.value?.totalValue ?? 0)
const sFlagged = computed(() => stats.value?.flags ?? 0)
const sHigh = computed(() => stats.value?.flagsHigh ?? 0)

// ---- overview derived ----
const topAgencies = computed(() => {
  const a = overview.value?.topAgencies || []
  if (!a.length) return []
  const max = Math.max(...a.map(x => x.total), 1)
  const total = totalRaw.value || a.reduce((s, x) => s + x.total, 0)
  return a.map(x => ({
    name: x.agency, val: compact(x.total),
    w: Math.max(2, Math.round(x.total / max * 100)) + '%',
    pct: total ? (x.total / total * 100).toFixed(1) + '%' : '',
  }))
})
const flagHigh = computed(() => overview.value?.flags?.high ?? sHigh.value)
const flagMed = computed(() => overview.value?.flags?.medium ?? Math.max(0, sFlagged.value - sHigh.value))
const flagTotal = computed(() => flagHigh.value + flagMed.value)
const highPct = computed(() => flagTotal.value ? Math.round(flagHigh.value / flagTotal.value * 100) : 0)
const medPct = computed(() => flagTotal.value ? 100 - highPct.value : 0)
const peak = computed(() => {
  const ys = overview.value?.byYear || []
  if (!ys.length) return null
  return ys.reduce((m, y) => y.total > m.total ? y : m, ys[0])
})
const flagReasons = computed(() => {
  const by = {}
  for (const f of flags.value) by[f.rule] = (by[f.rule] || 0) + 1
  return Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([rule, n], i) => ({ n: String(i + 1).padStart(2, '0'), rule, count: n }))
})
const ddRecipients = computed(() => {
  const r = agencyStats.value?.topRecipients || []
  if (!r.length) return []
  const max = Math.max(...r.map(x => x.total), 1)
  return r.map(x => ({
    name: x.recipient, val: compact(x.total),
    w: Math.max(2, Math.round(x.total / max * 100)) + '%',
    pct: (x.share * 100).toFixed(1) + '%',
  }))
})

// ---- Chart.js ----
function lineChart(id, labels, data) {
  const el = document.getElementById(id); if (!el) return
  const max = data.length ? data.indexOf(Math.max(...data)) : -1
  charts[id] = new Chart(el, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        data, borderColor: INK, backgroundColor: 'rgba(20,20,20,.06)', fill: true, tension: .35,
        borderWidth: 2.5,
        pointRadius: data.map((_, i) => i === max ? 5 : 3),
        pointBackgroundColor: data.map((_, i) => i === max ? RED : INK),
        pointBorderColor: '#fff', pointBorderWidth: 1.5,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false, animation: { duration: 700 },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => compact(c.raw) } } },
      scales: {
        x: { grid: { display: false }, border: { color: '#9a968e' }, ticks: { maxRotation: 0, autoSkipPadding: 16 } },
        y: { grid: { color: GRID }, border: { display: false }, ticks: { callback: compact } },
      },
    },
  })
}
function donutChart(id, high, med) {
  const el = document.getElementById(id); if (!el) return
  charts[id] = new Chart(el, {
    type: 'doughnut',
    data: { labels: ['High', 'Medium'], datasets: [{ data: [high, med], backgroundColor: [RED, GREY], borderWidth: 2, borderColor: '#fff' }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '64%', animation: { duration: 650 }, plugins: { legend: { display: false }, tooltip: { enabled: true } } },
  })
}

async function renderOverview() {
  killCharts(); await nextTick()
  const o = overview.value; if (!o) return
  lineChart('c-year', o.byYear.map(y => String(y.year)), o.byYear.map(y => y.total))
  donutChart('c-flags', flagHigh.value, flagMed.value)
}
async function renderDeepDive() {
  killCharts(); await nextTick()
  const a = agencyStats.value; if (!a) return
  lineChart('c-ddyear', a.byYear.map(y => String(y.year)), a.byYear.map(y => y.total))
}

async function loadStatsAgencies() { try { statsAgencies.value = await fetchAgencies(statsSource.value) } catch (e) { statsAgencies.value = [] } }
async function openAgency(name) {
  statsAgency.value = name
  if (name) {
    try { agencyStats.value = await fetchAgencyStats(name) } catch (e) { agencyStats.value = null }
    renderDeepDive()
  } else {
    try { overview.value = await fetchOverview(statsSource.value) } catch (e) { overview.value = null }
    renderOverview()
  }
}
async function onSourceChange() { statsAgency.value = ''; await loadStatsAgencies(); await openAgency('') }

onMounted(async () => {
  const [, f] = await Promise.all([
    fetchStats().then(s => stats.value = s).catch(() => {}),
    fetchFlags().then(x => flags.value = x).catch(() => {}),
    loadStatsAgencies(),
  ])
  await openAgency('')
})
onUnmounted(() => killCharts())
</script>

<template>
  <div class="page">
    <AppHeader active="statistics" />

    <div class="wrap">
      <!-- summary + scope -->
      <section class="summary-bar" aria-label="Summary">
        <div class="sb-stmt"><span class="lbl">Statement</span><span class="sb-sub">FY 1993–2024 · No. 0001</span></div>
        <span class="vline"></span>
        <div class="stat"><div class="lbl">Transactions</div><div class="big">{{ nfmt(sTransactions) }}</div></div>
        <div class="stat"><div class="lbl">Total value</div><div class="big">{{ sTotalValue }}</div></div>
        <div class="stat"><div class="lbl red">Flagged</div><div class="big red">{{ nfmt(sFlagged) }}</div></div>
        <div class="stat"><div class="lbl red">High severity</div><div class="big red">{{ nfmt(sHigh) }}</div></div>
        <div class="scope">
          <label class="sfld"><span class="lbl">Government</span>
            <select class="ipt" v-model="statsSource" @change="onSourceChange">
              <option value="">All governments</option>
              <option value="USAspending">US Federal</option>
              <option value="MesaAZ">City of Mesa, AZ</option>
            </select>
          </label>
          <label class="sfld"><span class="lbl">Agency</span>
            <select class="ipt" v-model="statsAgency" @change="openAgency(statsAgency)">
              <option value="">All agencies</option>
              <option v-for="a in statsAgencies" :key="a" :value="a">{{ a }}</option>
            </select>
          </label>
        </div>
      </section>

      <!-- OVERVIEW -->
      <template v-if="!statsAgency">
        <section class="card">
          <div class="chead"><h2>Spend by year</h2><span class="note" v-if="peak">Peak {{ peak.year }} · {{ compact(peak.total) }} · hover a point</span></div>
          <div class="chart-box tall"><canvas id="c-year"></canvas></div>
          <p class="foottxt">Years with no records show as $0.</p>
        </section>

        <div class="grid">
          <section class="card">
            <div class="chead"><h2>Top agencies by spend</h2><span class="note">Share of {{ sTotalValue }}</span></div>
            <div v-if="topAgencies.length" class="bars">
              <button v-for="a in topAgencies" :key="a.name" class="barrow click" @click="openAgency(a.name)" :aria-label="`View ${a.name}`">
                <span class="tip">{{ a.name }}</span>
                <span class="bl">{{ a.name }}</span>
                <div class="btrack"><div class="bfill" :style="{ width: a.w }"></div></div>
                <span class="bv"><b>{{ a.val }}</b><span class="muted"> · {{ a.pct }}</span></span>
              </button>
            </div>
            <p v-else class="state">No data.</p>
          </section>

          <div class="stack">
            <section class="card">
              <div class="chead"><h2>Flags by severity</h2><span class="note">{{ nfmt(sFlagged) }} flagged of {{ nfmt(sTransactions) }}</span></div>
              <div class="donut-row">
                <div class="donut-wrap">
                  <canvas id="c-flags"></canvas>
                  <div class="donut-center"><span class="dc-num">{{ nfmt(sFlagged) }}</span><span class="lbl">Flagged</span></div>
                </div>
                <div class="legend">
                  <div class="lg"><span class="sw" style="background:var(--red)"></span>High<span class="dots"></span><b>{{ nfmt(flagHigh) }}</b><span class="muted">{{ highPct }}%</span></div>
                  <div class="lg"><span class="sw" style="background:#c6c5c0"></span>Medium<span class="dots"></span><b>{{ nfmt(flagMed) }}</b><span class="muted">{{ medPct }}%</span></div>
                </div>
              </div>
            </section>

            <section class="card">
              <div class="chead"><h2>Top flag reasons</h2><span class="note">Across all flags</span></div>
              <div v-if="flagReasons.length" class="reasons">
                <div v-for="r in flagReasons" :key="r.rule" class="reason"><span class="muted">{{ r.n }}</span><span class="rtxt">{{ r.rule }}</span><span class="dots"></span><b>{{ r.count }}</b></div>
              </div>
              <p v-else class="state">No flags.</p>
            </section>
          </div>
        </div>
      </template>

      <!-- AGENCY DEEP-DIVE -->
      <template v-else-if="agencyStats">
        <section class="card">
          <div class="dd-head"><svg class="aic"><use :href="agencyIcon(agencyStats.agency)"/></svg><span>{{ agencyStats.agency }}</span></div>
          <div class="dd-summary">
            <div class="stat"><div class="lbl">Total spent</div><div class="big">{{ money.format(agencyStats.total) }}</div></div>
            <div class="stat"><div class="lbl">Transactions</div><div class="big">{{ nfmt(agencyStats.count) }}</div></div>
            <div class="stat"><div class="lbl red">Flags</div><div class="big red">{{ agencyStats.flags.length }}</div></div>
          </div>
        </section>

        <section class="card">
          <div class="chead"><h2>Spend by year</h2></div>
          <div class="chart-box"><canvas id="c-ddyear"></canvas></div>
        </section>

        <div class="grid">
          <section class="card">
            <div class="chead"><h2>Top recipients</h2><span class="note">Share of agency spend</span></div>
            <div v-if="ddRecipients.length" class="bars">
              <div v-for="r in ddRecipients" :key="r.name" class="barrow">
                <span class="tip">{{ r.name }}</span>
                <span class="bl">{{ r.name }}</span>
                <div class="btrack"><div class="bfill" :style="{ width: r.w }"></div></div>
                <span class="bv"><b>{{ r.val }}</b><span class="muted"> · {{ r.pct }}</span></span>
              </div>
            </div>
            <p v-else class="state">No recipient data.</p>
          </section>

          <section class="card">
            <div class="chead"><h2>Flags</h2></div>
            <div v-if="agencyStats.flags.length === 0" class="state">No anomalies flagged for this agency.</div>
            <div v-else class="flaglist">
              <div v-for="f in agencyStats.flags" :key="f.id" class="slip" :class="{ high: f.severity === 'HIGH' }">
                <div class="top"><span class="tag" :class="f.severity === 'HIGH' ? 'high' : 'med'">{{ f.severity === 'HIGH' ? 'High' : 'Medium' }}</span><span class="rule">{{ f.rule }}</span></div>
                <p class="explain">{{ f.explanation }}</p>
                <div class="meta">Flagged {{ fmtDate(f.createdAt) }}</div>
              </div>
            </div>
          </section>
        </div>
      </template>

      <footer class="foot">CLEARSPEND © 2026 · Public spending transparency</footer>
    </div>

    <AgencyIcons />
  </div>
</template>

<style scoped>
.page { min-height: 100vh; font-family: var(--mono); color: var(--ink); font-size: 13px; font-variant-numeric: tabular-nums; }
.wrap { max-width: 1320px; margin: 0 auto; padding: 20px 24px 32px; display: flex; flex-direction: column; gap: 16px; box-sizing: border-box; }
.lbl { font-size: 10.5px; letter-spacing: .14em; text-transform: uppercase; color: var(--ink-2); }
.red { color: var(--red); }
.muted { color: var(--ink-2); }
.card { background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius); padding: 18px 20px; box-sizing: border-box; min-width: 0; }

/* summary */
.summary-bar { position: relative; background: var(--paper); border: 1px solid var(--line); border-bottom: none; border-radius: var(--radius) var(--radius) 0 0; padding: 16px 20px; display: flex; flex-wrap: wrap; gap: 28px; align-items: center; }
.summary-bar::after { content: ""; position: absolute; left: 0; right: 0; bottom: -8px; height: 8px; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='8' viewBox='0 0 16 8'%3E%3Cpath d='M0 0 L8 8 L16 0 Z' fill='%23ffffff'/%3E%3C/svg%3E") repeat-x; background-size: 16px 8px; }
.sb-stmt { display: flex; flex-direction: column; gap: 3px; }
.sb-sub { font-size: 12px; }
.vline { align-self: stretch; border-left: 1px dashed var(--line-2); }
.stat .big { font-size: 22px; font-weight: 600; }
.scope { margin-left: auto; display: flex; gap: 8px; flex-wrap: wrap; }
.sfld { display: flex; flex-direction: column; gap: 4px; }
.ipt { height: 38px; border: 1px solid var(--line); border-radius: var(--radius); background: var(--paper); padding: 0 10px; font-family: var(--mono); font-size: 12px; color: var(--ink); cursor: pointer; appearance: none; -webkit-appearance: none; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%235c5a55' stroke-width='1.3'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 11px center; padding-right: 26px; }
.ipt:hover { border-color: var(--ink-3); }
.ipt:focus-visible { outline: none; border-color: var(--ink); box-shadow: 0 0 0 2px rgba(20,20,20,.1); }

/* card head */
.chead { display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; align-items: baseline; margin-bottom: 14px; }
.chead h2 { margin: 0; font-size: 12px; font-weight: 600; letter-spacing: .16em; text-transform: uppercase; }
.note { font-size: 11px; color: var(--ink-2); }
.foottxt { margin: 8px 0 0; font-size: 11px; color: var(--ink-2); }

.chart-box { position: relative; width: 100%; height: 200px; }
.chart-box.tall { height: 270px; }

.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 440px), 1fr)); gap: 16px; }
.stack { display: flex; flex-direction: column; gap: 16px; min-width: 0; }

/* horizontal bars */
.bars { display: flex; flex-direction: column; gap: 11px; }
.barrow { position: relative; display: grid; grid-template-columns: minmax(64px, 110px) minmax(0, 1fr) 118px; gap: 12px; align-items: center; }
button.barrow { cursor: pointer; font: inherit; color: inherit; text-align: left; border: 0; background: none; padding: 1px 0; width: 100%; box-sizing: border-box; }
button.barrow:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; border-radius: 4px; }
.barrow.click:hover .bfill { background: var(--red); }
.bl { font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 12px; }
.tip { position: absolute; left: 0; bottom: 100%; margin-bottom: 6px; max-width: 300px; background: var(--ink); color: var(--paper); font-size: 11px; line-height: 1.35; padding: 6px 9px; border-radius: 4px; white-space: normal; opacity: 0; pointer-events: none; transform: translateY(3px); transition: opacity .12s, transform .12s; z-index: 10; box-shadow: 0 6px 16px rgba(0,0,0,.16); }
.barrow:hover .tip, button.barrow:focus-visible .tip { opacity: 1; transform: none; }
.btrack { height: 14px; background: #f3f1ec; border-radius: 2px; }
.bfill { height: 14px; background: var(--ink); border-radius: 2px; min-width: 3px; }
.bv { text-align: right; font-size: 12px; white-space: nowrap; }

/* donut */
.donut-row { display: flex; flex-wrap: wrap; gap: 28px; align-items: center; }
.donut-wrap { position: relative; width: 160px; height: 160px; flex: none; }
.donut-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.dc-num { font-size: 24px; font-weight: 600; }
.legend { display: flex; flex-direction: column; gap: 12px; font-size: 13px; flex: 1; min-width: 150px; }
.lg { display: flex; align-items: center; gap: 10px; }
.sw { width: 12px; height: 12px; border-radius: 2px; flex: none; }
.lg .dots { flex: 1; border-bottom: 1px dotted var(--line-2); transform: translateY(-3px); }

/* reasons */
.reasons { display: flex; flex-direction: column; gap: 10px; }
.reason { display: flex; gap: 10px; align-items: baseline; font-size: 12px; }
.reason .rtxt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.reason .dots { flex: 1; border-bottom: 1px dotted var(--line-2); transform: translateY(-3px); }

/* deep-dive */
.dd-head { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 16px; margin-bottom: 14px; }
.aic { width: 30px; height: 30px; flex: none; color: var(--ink); fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; border: 1px solid var(--line); border-radius: var(--radius); padding: 5px; background: var(--paper); box-sizing: border-box; }
.dd-summary { display: flex; flex-wrap: wrap; gap: 28px; }

.flaglist { display: flex; flex-direction: column; gap: 10px; }
.slip { border: 1px solid var(--line); border-left: 3px solid var(--line); border-radius: var(--radius); padding: 12px 14px; }
.slip.high { border-left-color: var(--red); }
.slip .top { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
.slip .rule { font-size: 11px; color: var(--ink-3); letter-spacing: .05em; }
.slip .explain { margin: 0; font-size: 13px; line-height: 1.5; }
.slip .meta { margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--line-2); font-size: 11px; color: var(--ink-3); }

.tag { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: 4px; font-size: 10px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.tag.high { background: #fbe4e2; color: #9e1f17; }
.tag.med { background: #fbefd9; color: #8a5200; }

.state { font-size: 13px; color: var(--ink-3); text-align: center; padding: 20px 0; }
.foot { text-align: center; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--ink-3); padding-top: 8px; }

@media (max-width: 767px) {
  .wrap { padding: 14px 16px 28px; }
  .summary-bar { gap: 14px 24px; }
  .scope { margin-left: 0; width: 100%; }
  .sfld { flex: 1; }
  .sfld .ipt { width: 100%; }
  .chart-box.tall { height: 220px; }
  .barrow { grid-template-columns: minmax(56px, 92px) minmax(0, 1fr) 96px; gap: 8px; }
}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
</style>
