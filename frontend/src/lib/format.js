// Shared formatting + lookup helpers for the ClearSpend views.

export const money = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0,
})

export const nfmt = v => (v ?? 0).toLocaleString('en-US')

export function compact(v) {
  if (v == null) return ''
  const a = Math.abs(v)
  if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T'
  if (a >= 1e9) return '$' + (v / 1e9).toFixed(1) + 'B'
  if (a >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M'
  if (a >= 1e3) return '$' + (v / 1e3).toFixed(0) + 'K'
  return '$' + v
}

export const fmtDate = s => s ? new Date(s).toISOString().slice(0, 10) : ''

export const sourceLabel = s =>
  s === 'USAspending' ? 'US Federal' : s === 'MesaAZ' ? 'City of Mesa, AZ' : (s || '')

export function agencyIcon(name) {
  const n = (name || '').toLowerCase()
  if (n.includes('defense') || n.includes('army') || n.includes('navy') || n.includes('air force')) return '#ic-defense'
  if (n.includes('energy')) return '#ic-energy'
  if (n.includes('health') || n.includes('human services')) return '#ic-health'
  if (n.includes('agricultur')) return '#ic-agri'
  if (n.includes('transport')) return '#ic-transport'
  if (n.includes('veteran')) return '#ic-veterans'
  if (n.includes('justice')) return '#ic-justice'
  if (n.includes('treasury') || n.includes('financ')) return '#ic-finance'
  if (n.includes('city of') || n.includes('mesa') || n.includes('county') || n.includes('town') || n.includes('public') || n.includes('parks') || n.includes('water')) return '#ic-city'
  return '#ic-doc'
}
