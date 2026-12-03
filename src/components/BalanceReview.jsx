// Renders a structured AI season-balance review as clean, scannable blocks:
// an overall verdict, Strengths and Watch-outs columns, and a highlighted
// Wildcard recommendation. Falls back to plain rich text for older/raw reviews.
import RichText from './RichText.jsx'

const LABEL_TONE = {
  'Well balanced': 'bg-green-100 text-green-800 border border-green-300',
  'Mostly balanced': 'bg-amber-100 text-amber-800 border border-amber-300',
  'Needs work': 'bg-red-100 text-red-800 border border-red-300',
}

function PointList({ items, dot }) {
  if (!items?.length) return <p className="text-sm italic text-slate-400">None noted.</p>
  return (
    <ul className="space-y-1.5">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2 text-sm text-slate-700">
          <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
          <span className="leading-snug">{t}</span>
        </li>
      ))}
    </ul>
  )
}

export default function BalanceReview({ data, wildcardLabel, className = '' }) {
  if (!data) return null
  // Backward compatibility: a plain string, or a raw fallback object.
  if (typeof data === 'string') {
    return (
      <RichText
        text={data}
        className={`rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700 ${className}`}
      />
    )
  }
  if (data.raw) {
    return (
      <RichText
        text={data.raw}
        className={`rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700 ${className}`}
      />
    )
  }

  const { balanceLabel, assessment, strengths = [], gaps = [], boxOffice = [], wildcard } = data
  const slot = wildcardLabel?.trim() || 'Wildcard'

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Verdict */}
      {(balanceLabel || assessment) && (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          {balanceLabel && (
            <span
              className={`mb-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                LABEL_TONE[balanceLabel] || 'bg-slate-100 text-slate-700 border border-slate-300'
              }`}
            >
              {balanceLabel}
            </span>
          )}
          {assessment && <p className="text-sm leading-relaxed text-slate-700">{assessment}</p>}
        </div>
      )}

      {/* Strengths & gaps */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-green-200 bg-green-50/50 p-4">
          <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-green-700">
            Strengths
          </h4>
          <PointList items={strengths} dot="bg-green-500" />
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4">
          <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-amber-700">
            Watch-outs &amp; gaps
          </h4>
          <PointList items={gaps} dot="bg-amber-500" />
        </div>
      </div>

      {/* Box-office outlook vs. past productions */}
      {boxOffice.length > 0 && (
        <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-4">
          <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-sky-700">
            Box-office outlook vs. past productions
          </h4>
          <PointList items={boxOffice} dot="bg-sky-500" />
        </div>
      )}

      {/* Wildcard recommendation */}
      {wildcard && (
        <div className="rounded-lg border border-accent/30 bg-accent/5 p-4">
          <h4 className="mb-1 text-xs font-bold uppercase tracking-wide text-primary">
            {slot} recommendation
          </h4>
          <p className="text-sm leading-relaxed text-slate-700">{wildcard}</p>
        </div>
      )}
    </div>
  )
}
