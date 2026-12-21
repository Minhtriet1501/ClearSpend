<script setup>
defineProps({ active: { type: String, default: 'transactions' } })
</script>

<template>
  <header class="apphdr">
    <RouterLink to="/" class="brand" aria-label="ClearSpend home">
      <span class="mark">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h5" /><path d="M14 3v5h5" />
          <circle cx="16.5" cy="16.5" r="3" /><path d="M19 19l2 2" />
        </svg>
      </span>
      <span class="word">CLEARSPEND</span>
    </RouterLink>

    <nav class="seg" aria-label="Views">
      <RouterLink to="/transactions" class="tab" :class="{ on: active === 'transactions' }">Transactions</RouterLink>
      <RouterLink to="/statistics" class="tab" :class="{ on: active === 'statistics' }">Statistics</RouterLink>
    </nav>

    <a class="gh" href="https://github.com/Minhtriet1501" target="_blank" rel="noopener">GITHUB ↗</a>
  </header>
</template>

<style scoped>
.apphdr {
  background: var(--paper); border-bottom: 1px solid var(--line);
  padding: 12px 24px; display: flex; flex-wrap: wrap; gap: 16px;
  align-items: center; justify-content: space-between;
  font-family: var(--mono);
}
.brand { display: flex; align-items: center; gap: 10px; text-decoration: none; color: var(--ink); }
.mark { width: 28px; height: 28px; border-radius: 6px; background: var(--ink); display: flex; align-items: center; justify-content: center; }
.mark svg { width: 16px; height: 16px; }
.word { font-size: 13px; font-weight: 600; letter-spacing: 0.22em; }

.seg { display: flex; border: 1px solid var(--ink); border-radius: 8px; overflow: hidden; font-size: 12px; }
.tab {
  padding: 7px 16px; text-decoration: none; color: var(--ink);
  transition: background .12s, color .12s;
}
.tab:hover { background: var(--hover); }
.tab.on { background: var(--ink); color: var(--paper); }
.tab.on:hover { background: #000; }
.tab:focus-visible { outline: 2px solid var(--ink); outline-offset: -2px; }

.gh { font-size: 11px; letter-spacing: 0.12em; text-decoration: none; color: var(--ink); }
.gh:hover { color: var(--red); }

@media (max-width: 560px) {
  .apphdr { padding: 10px 16px; gap: 10px; }
  .seg { order: 3; width: 100%; }
  .tab { flex: 1; text-align: center; }
}
</style>
