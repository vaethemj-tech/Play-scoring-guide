// Shows the venue's real past-production box-office results as a visual
// benchmark — proportional bars by revenue (or tickets) — so plays under
// consideration can be weighed against what actually drew here. When given
// `candidates` (shows being proposed, each with a 1–10 venue-fit draw score),
// it also projects a rough expected gross for each and flags how close it lands
// to a past result. Reused in the Compare and Season Balance tabs.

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
  return n == null ? null : '$' + Math.round(n).toLocaleString()
}

// Maps a 1–10 venue-fit draw score onto the observed box-office range. The AI
// is instructed to score draw so that matching/beating the best past result is
// 8–10, so a linear map between the lowest and highest real result is a
// reasonable (clearly-labeled) estimate.
function project(draw, maxV, minV, multi) {
  const d = Number(draw)
  if (!d || maxV == null) return null
  const t = (Math.min(10, Math.max(1, d)) - 1) / 9
  const lo = multi && minV != null ? minV : 0
  return lo + t * (maxV - lo)
}

export default function BenchmarkPanel({ settings, className = '', emptyHint = false, candidates = [] }) {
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
  const withRev = sorted.filter((p) => p._rev != null)
  const maxRev = Math.max(...sorted.map((p) => p._rev ?? 0), 1)
  const maxTix = Math.max(...sorted.map((p) => p._tix ?? 0), 1)
  const minRev = withRev.length ? Math.min(...withRev.map((p) => p._rev)) : null
  const minTix = (() => {
    const t = sorted.filter((p) => p._tix != null)
    return t.length ? Math.min(...t.map((p) => p._tix)) : null
  })()

  // Builds the projected-vs-past line for one candidate.
  const projectCandidate = (c) => {
    const projRev = project(c.draw, withRev.length ? maxRev : null, minRev, withRev.length >= 2)
    const projTix = project(c.draw, minTix != null ? maxTix : null, minTix, true)
    let tag = null
    if (!c.draw) {
      tag = { text: 'Run research to project draw', tone: 'none' }
    } else if (projRev != null && withRev.length) {
      let nearest = withRev[0]
      let best = Infinity
      for (const p of withRev) {
        const diff = Math.abs(p._rev - projRev)
        if (diff < best) {
          best = diff
          nearest = p
        }
      }
      const top = withRev[0]
      const low = withRev[withRev.length - 1]
      const rel = nearest._rev ? best / nearest._rev : 1
      if (projRev >= top._rev * 0.9) tag = { text: 'On par with your strongest draw', tone: 'good' }
      else if (projRev <= low._rev * 1.1) tag = { text: 'Near your lowest draw', tone: 'low' }
      else if (rel <= 0.15) tag = { text: `≈ ${nearest.title.trim()}`, tone: 'good' }
      else tag = { text: `Closest to ${nearest.title.trim()}`, tone: 'mid' }
    }
    return { projRev, projTix, tag }
  }

  const TONE = {
    good: 'bg-green-100 text-green-800',
    mid: 'bg-amber-100 text-amber-800',
    low: 'bg-red-100 text-red-800',
    none: 'bg-slate-100 text-slate-500',
  }

  const cands = (candidates || []).filter((c) => c && c.title)

  return (
    <div className={`card p-4 ${className}`}>
      <h3 className="text-base font-semibold text-slate-800">Past Productions — Box-Office Benchmark</h3>
      <p className="mb-4 mt-1 text-sm text-slate-500">
        Your real results here (blue). Use them as the yardstick. Edit these in{' '}
        <strong>Settings → Past Productions</strong>.
      </p>

      <div className="space-y-3">
        {sorted.map((p, i) => {
          const pct = Math.max(
            6,
            Math.round(((p._rev != null ? p._rev / maxRev : (p._tix ?? 0) / maxTix) || 0) * 100),
          )
          const label = i === 0 ? 'Strongest draw' : i === sorted.length - 1 ? 'Lowest draw' : null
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
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${i === 0 ? 'bg-primary' : 'bg-accent/70'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="truncate">
                  {[p._tix != null ? `${p._tix.toLocaleString()} tickets` : p.tickets?.trim(), p.genre?.trim()]
                    .filter(Boolean)
                    .join('  ·  ')}
                </span>
                {label && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 font-medium ${
                      i === 0 ? 'bg-primary/10 text-primary' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {label}
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {cands.length > 0 && (
        <div className="mt-5 border-t border-slate-200 pt-4">
          <h4 className="text-sm font-semibold text-slate-700">
            Shows under consideration — projected draw
          </h4>
          <p className="mb-3 mt-0.5 text-xs text-slate-400">
            Rough estimate (amber) from each show's venue-fit draw score, placed on the same scale as
            your real results above. A projection, not a guarantee.
          </p>
          <div className="space-y-3">
            {cands.map((c) => {
              const { projRev, projTix, tag } = projectCandidate(c)
              const pct =
                projRev != null ? Math.max(6, Math.round((projRev / maxRev) * 100)) : 0
              return (
                <div key={c.id || c.title}>
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-800">
                      {c.title}
                      {c.draw ? (
                        <span className="ml-1 font-normal text-slate-400">· draw {c.draw}/10</span>
                      ) : null}
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-slate-700">
                      {projRev != null ? `~${money(projRev)}` : '—'}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span className="truncate">
                      {projTix != null ? `~${Math.round(projTix).toLocaleString()} tickets projected` : 'projected'}
                    </span>
                    {tag && (
                      <span className={`shrink-0 rounded-full px-2 py-0.5 font-medium ${TONE[tag.tone]}`}>
                        {tag.text}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
