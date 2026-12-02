// Shows the venue's real past-production box-office results as a visual
// benchmark — proportional bars by revenue (or tickets) — so plays under
// consideration can be weighed against what actually drew here. Reused in the
// Compare and Season Balance tabs. Renders nothing if no past productions.

export function parseMoney(s) {
  if (!s) return null
  const n = parseFloat(String(s).replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) ? n : null
}

export function parseTickets(s) {
  if (!s) return null
  const m = String(s).match(/[\d,]+/)
  if (!m) return null
  const n = parseInt(m[0].replace(/,/g, ''), 10)
  return Number.isFinite(n) ? n : null
}

function money(n) {
  return n == null ? null : '$' + n.toLocaleString(undefined, { maximumFractionDigits: 0 })
}

export default function BenchmarkPanel({ settings, className = '', emptyHint = false }) {
  const list = (Array.isArray(settings?.pastProductions) ? settings.pastProductions : [])
    .filter((p) => p && p.title?.trim())
    .map((p) => ({ ...p, _rev: parseMoney(p.revenue), _tix: parseTickets(p.tickets) }))

  if (!list.length) {
    if (!emptyHint) return null
    return (
      <div className={`card p-4 ${className}`}>
        <h3 className="text-base font-semibold text-slate-800">
          Past Productions — Box-Office Benchmark
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          No past productions yet. Add your real ticket sales in{' '}
          <strong>Settings → Past Productions</strong> and they'll show here as a draw benchmark.
        </p>
      </div>
    )
  }

  const sorted = [...list].sort((a, b) => (b._rev ?? b._tix ?? 0) - (a._rev ?? a._tix ?? 0))
  const maxRev = Math.max(...sorted.map((p) => p._rev ?? 0), 1)
  const maxTix = Math.max(...sorted.map((p) => p._tix ?? 0), 1)

  const body = (
    <div className="space-y-3">
      {sorted.map((p, i) => {
        const useRev = p._rev != null
        const pct = Math.max(
          6,
          Math.round(((useRev ? p._rev / maxRev : (p._tix ?? 0) / maxTix) || 0) * 100),
        )
        const tag = i === 0 ? 'Strongest draw' : i === sorted.length - 1 ? 'Lowest draw' : null
        return (
          <div key={p.id || p.title}>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-semibold text-slate-800">
                {p.title.trim()}
                {p.season?.trim() && (
                  <span className="ml-1 font-normal text-slate-400">· {p.season.trim()}</span>
                )}
              </span>
              <span className="shrink-0 text-sm font-semibold text-slate-700">
                {money(p._rev) || (p.revenue?.trim() ? p.revenue.trim() : '—')}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${i === 0 ? 'bg-primary' : 'bg-accent/70'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-400">
              <span className="truncate">
                {[p._tix != null ? `${p._tix.toLocaleString()} tickets` : p.tickets?.trim(), p.genre?.trim()]
                  .filter(Boolean)
                  .join('  ·  ')}
              </span>
              {tag && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 font-medium ${
                    i === 0 ? 'bg-primary/10 text-primary' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {tag}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )

  return (
    <div className={`card p-4 ${className}`}>
      <h3 className="text-base font-semibold text-slate-800">Past Productions — Box-Office Benchmark</h3>
      <p className="mb-4 mt-1 text-sm text-slate-500">
        Your real results here. Use them as the yardstick: how is each show likely to draw against
        what actually sold? Edit these in <strong>Settings → Past Productions</strong>.
      </p>
      {body}
    </div>
  )
}
