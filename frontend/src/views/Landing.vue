<script setup>
import { ref, onMounted } from 'vue'
import { fetchStats } from '../api.js'

// Live statement figures, with the design values as fallback until /stats loads.
const txCount = ref('3,206')
const totalValue = ref('$3.80T')
const flagged = ref('231')
const highSev = ref('79')

const nfmt = v => (v ?? 0).toLocaleString('en-US')
function compact(v) {
  const a = Math.abs(v)
  if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'
  if (a >= 1e9) return '$' + (v / 1e9).toFixed(1) + 'B'
  if (a >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M'
  if (a >= 1e3) return '$' + (v / 1e3).toFixed(0) + 'K'
  return '$' + v
}

onMounted(async () => {
  try {
    const s = await fetchStats()
    if (s) {
      if (s.transactions != null) txCount.value = nfmt(s.transactions)
      if (s.totalValue != null) totalValue.value = compact(s.totalValue)
      if (s.flags != null) flagged.value = nfmt(s.flags)
      if (s.flagsHigh != null) highSev.value = nfmt(s.flagsHigh)
    }
  } catch (e) { /* keep fallback values */ }
})
</script>

<template>
  <div class="landing" id="top">
    <header class="nav">
      <a href="#top" class="brand">
        <span class="mark">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h5" /><path d="M14 3v5h5" />
            <path d="M8 9h3M8 13h4" /><circle cx="16.5" cy="16.5" r="3" /><path d="M19 19l2 2" />
          </svg>
        </span>
        <span class="word">CLEARSPEND</span>
      </a>
      <nav class="links">
        <a href="#how">HOW IT WORKS</a>
        <a href="https://github.com/Minhtriet1501" target="_blank" rel="noopener">GITHUB ↗</a>
      </nav>
    </header>

    <main class="hero">
      <p class="eyebrow print">PUBLIC SPENDING, ITEMIZED</p>
      <h1 class="print d1">Every government dollar, on one receipt.</h1>
      <p class="sub print d2">Search {{ txCount }} public spending transactions by agency, recipient and amount, and see which ones were flagged as unusual.</p>
      <div class="ctas print d3">
        <RouterLink class="cta" to="/transactions">EXPLORE TRANSACTIONS →</RouterLink>
        <RouterLink class="ghost" :to="{ path: '/transactions', query: { chip: 'flagged' } }">VIEW FLAGGED</RouterLink>
      </div>

      <section class="statement print d4" aria-label="Statement summary">
        <div class="shead"><span>STATEMENT · FY 1993–2024</span><span>NO. 0001</span></div>
        <hr class="dash" />
        <div class="lines">
          <div class="line"><span>TRANSACTIONS</span><span class="dots"></span><b>{{ txCount }}</b></div>
          <div class="line"><span>TOTAL VALUE</span><span class="dots"></span><b>{{ totalValue }}</b></div>
          <div class="line red"><span>FLAGGED</span><span class="dots red"></span><b>{{ flagged }}</b></div>
          <div class="line red"><span>HIGH SEVERITY</span><span class="dots red"></span><b>{{ highSev }}</b></div>
        </div>
        <hr class="dash" />
        <p class="thanks">*** THANK YOU FOR AUDITING ***</p>
      </section>
    </main>

    <section id="how" class="how">
      <div class="htitle"><h2>HOW IT WORKS</h2><span class="rule"></span></div>
      <div class="steps">
        <article class="step">
          <span class="num">01 / INGEST</span>
          <h3>Collect the records</h3>
          <p>Public spending records are loaded and normalized into one searchable store, with agency, recipient, amount and date on every row.</p>
        </article>
        <article class="step">
          <span class="num red">02 / FLAG</span>
          <h3>Spot the unusual</h3>
          <p>Each transaction is checked against anomaly rules and given a severity, so the strange ones rise to the top.</p>
        </article>
        <article class="step">
          <span class="num">03 / EXPLORE</span>
          <h3>Search and filter</h3>
          <p>Filter by agency, recipient, amount or date, sort the results, and open the statistics view for the big picture.</p>
        </article>
      </div>
      <p class="builtwith">BUILT WITH SPRING BOOT · MONGODB · AWS CLOUDFRONT</p>
    </section>

    <footer class="foot">
      <span>CLEARSPEND · A PROJECT BY TRIET NGUYEN</span>
      <RouterLink to="/transactions">OPEN THE APP →</RouterLink>
    </footer>
  </div>
</template>

<style scoped>
.landing {
  width: 100%; min-height: 100vh; box-sizing: border-box;
  background: var(--bg); color: var(--ink);
  font-family: var(--mono);
  display: flex; flex-direction: column; align-items: center;
}

/* ---- top nav ---- */
.nav {
  width: 100%; max-width: 1120px; box-sizing: border-box;
  padding: 24px 32px; display: flex; flex-wrap: wrap; gap: 16px;
  align-items: center; justify-content: space-between;
}
.brand { display: flex; align-items: center; gap: 12px; text-decoration: none; }
.mark { width: 36px; height: 36px; border-radius: 8px; background: var(--ink); display: flex; align-items: center; justify-content: center; }
.mark svg { width: 20px; height: 20px; }
.word { font-size: 15px; font-weight: 600; letter-spacing: 0.22em; }
.links { display: flex; gap: 24px; align-items: center; font-size: 13px; letter-spacing: 0.08em; }
.links a { text-decoration: none; }
.links a:hover { color: var(--red); }

/* ---- hero ---- */
.hero {
  width: 100%; max-width: 1120px; box-sizing: border-box;
  padding: 72px 32px 40px; display: flex; flex-direction: column;
  align-items: center; text-align: center; gap: 24px;
}
.eyebrow { margin: 0; font-size: 12px; letter-spacing: 0.3em; color: var(--ink-2); }
h1 { margin: 0; font-size: clamp(36px, 6vw, 76px); line-height: 1.05; font-weight: 600; letter-spacing: -0.02em; max-width: 900px; }
.sub { margin: 0; font-size: 17px; line-height: 1.65; color: var(--body); max-width: 700px; }

.ctas { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; margin-top: 8px; }
.cta, .ghost {
  min-height: 52px; box-sizing: border-box; padding: 16px 28px;
  border: 1.5px solid var(--ink); border-radius: 10px; text-decoration: none;
  font-size: 14px; font-weight: 500; letter-spacing: 0.12em;
  display: flex; align-items: center; justify-content: center; gap: 10px;
  transition: background .14s, color .14s, border-color .14s, transform .04s;
}
.cta { background: var(--ink); color: var(--paper); }
.cta:hover { background: var(--red); border-color: var(--red); color: var(--paper); }
.ghost { background: transparent; color: var(--ink); padding: 16px 24px; }
.ghost:hover { background: var(--ink); color: var(--paper); }
.cta:active, .ghost:active { transform: translateY(1px); }
.cta:focus-visible, .ghost:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }

/* ---- statement receipt ---- */
.statement {
  position: relative;
  width: 100%; max-width: 560px; margin-top: 48px;
  background: var(--paper); border-left: 1px solid var(--line); border-right: 1px solid var(--line);
  padding: 32px 36px 28px; box-sizing: border-box; text-align: left;
}
.statement::before, .statement::after {
  content: ""; position: absolute; left: 0; right: 0; height: 8px;
  background-repeat: repeat-x; background-size: 16px 8px;
}
.statement::before {
  top: -8px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='8' viewBox='0 0 16 8'%3E%3Cpath d='M0 8 L8 0 L16 8 Z' fill='%23ffffff'/%3E%3C/svg%3E");
}
.statement::after {
  bottom: -8px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='8' viewBox='0 0 16 8'%3E%3Cpath d='M0 0 L8 8 L16 0 Z' fill='%23ffffff'/%3E%3C/svg%3E");
}
.shead { display: flex; justify-content: space-between; font-size: 12px; letter-spacing: 0.14em; color: var(--ink-2); }
.dash { border: 0; border-top: 1.5px dashed var(--ink-3); margin: 18px 0; }
.lines { display: flex; flex-direction: column; gap: 14px; font-size: 15px; }
.line { display: flex; align-items: baseline; gap: 8px; letter-spacing: 0.08em; }
.line b { font-weight: 600; font-variant-numeric: tabular-nums; }
.line .dots { flex: 1; border-bottom: 1.5px dotted #b5b1a8; transform: translateY(-4px); }
.line.red { color: var(--red); }
.line .dots.red { border-bottom-color: #e0a49f; }
.thanks { margin: 0; font-size: 12px; letter-spacing: 0.2em; color: var(--ink-2); text-align: center; }

/* ---- how it works ---- */
.how {
  width: 100%; max-width: 1120px; box-sizing: border-box;
  padding: 64px 32px 80px; display: flex; flex-direction: column; gap: 32px;
}
.htitle { display: flex; align-items: center; gap: 16px; }
.htitle h2 { margin: 0; font-size: 13px; font-weight: 500; letter-spacing: 0.24em; }
.htitle .rule { flex: 1; border-top: 1.5px dashed var(--ink-3); }
.steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 20px; }
.step { background: var(--paper); border: 1px solid var(--line); border-radius: 4px; padding: 28px; display: flex; flex-direction: column; gap: 12px; }
.step .num { font-size: 12px; color: var(--ink-2); letter-spacing: 0.14em; }
.step .num.red { color: var(--red); }
.step h3 { margin: 0; font-size: 19px; font-weight: 600; }
.step p { margin: 0; font-size: 14px; line-height: 1.65; color: var(--body); }
.builtwith { margin: 8px 0 0; font-size: 12px; letter-spacing: 0.14em; color: var(--ink-2); text-align: center; }

/* ---- footer ---- */
.foot {
  width: 100%; max-width: 1120px; box-sizing: border-box;
  padding: 24px 32px 40px; border-top: 1.5px dashed var(--ink-3);
  display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between;
  font-size: 12px; letter-spacing: 0.1em; color: var(--ink-2);
}
.foot a { text-decoration: none; }
.foot a:hover { color: var(--red); }

/* ---- print-in animation ---- */
@keyframes printIn { from { opacity: 0; transform: translateY(-14px); } to { opacity: 1; transform: none; } }
.print { animation: printIn 700ms ease-out both; }
.d1 { animation-delay: 150ms; } .d2 { animation-delay: 300ms; } .d3 { animation-delay: 450ms; } .d4 { animation-delay: 600ms; }

/* ---- mobile ---- */
@media (max-width: 560px) {
  .nav { padding: 16px 20px; }
  .hero { padding: 40px 20px 24px; }
  .sub { font-size: 14px; }
  .ctas { flex-direction: column; width: 100%; }
  .cta, .ghost { width: 100%; }
  .statement { padding: 22px 20px 18px; margin-top: 24px; }
  .how { padding: 32px 20px; gap: 14px; }
  .foot { padding: 20px; }
}
@media (prefers-reduced-motion: reduce) { .print { animation: none; } }
</style>
