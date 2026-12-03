import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { getScore, maxScore, fitTotal, combinedScore } from './scoring.js'
import { FIT_CATEGORIES, FIT_MAX, SEASON_FACTORS } from '../constants.js'

const PRIMARY = [27, 79, 138] // #1B4F8A
const ACCENT = [46, 117, 182] // #2E75B6
const GRAY = [100, 116, 139]

// Converts simple Markdown to clean plain text for the PDF (no **, #, or raw -).
function stripMd(text) {
  return String(text || '')
    .split('\n')
    .map((l) =>
      l
        .replace(/^#{1,6}\s+/, '')
        .replace(/^\s*[-*•]\s+/, '  •  ')
        .replace(/^\s*(\d+[.)])\s+/, '  $1 ')
        .replace(/\*\*/g, ''),
    )
    .join('\n')
}

// Trims a paragraph to a short, scannable line (first sentence, or clipped).
function condenseText(text, maxLen = 220) {
  if (!text) return ''
  const t = text.trim()
  const firstSentence = t.match(/^.*?[.!?](\s|$)/)?.[0]?.trim()
  let out = firstSentence && firstSentence.length <= maxLen + 40 ? firstSentence : t
  if (out.length > maxLen) out = out.slice(0, maxLen).replace(/\s+\S*$/, '') + '…'
  return out
}

function formatCast(play) {
  if (play.castMin && play.castMax) return `${play.castMin}–${play.castMax}`
  if (play.castMin) return `${play.castMin}+`
  if (play.castMax) return `up to ${play.castMax}`
  return '—'
}

// Generates a board-ready PDF report and triggers a download.
// options: { topN: number|null }
export function generateReport(rankedPlays, settings, options = {}) {
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const max = maxScore(settings)

  const plays =
    options.topN && options.topN > 0 ? rankedPlays.slice(0, options.topN) : rankedPlays

  // ---- Cover page ----
  doc.setFillColor(...PRIMARY)
  doc.rect(0, 0, pageW, 220, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(30)
  doc.text('Season Play Evaluation', 48, 110)
  doc.setFontSize(16)
  doc.setFont('helvetica', 'normal')
  doc.text('Board Report', 48, 140)

  doc.setTextColor(30, 41, 59)
  doc.setFontSize(18)
  doc.setFont('helvetica', 'bold')
  doc.text(settings.theaterName || 'Theater Board', 48, 290)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(12)
  doc.setTextColor(...GRAY)
  const dateStr = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  doc.text(`Season: ${settings.seasonYear || '—'}`, 48, 314)
  doc.text(`Generated: ${dateStr}`, 48, 332)
  doc.text(`Plays included: ${plays.length}`, 48, 350)

  // ---- Ranked summary table ----
  doc.addPage()
  sectionHeading(doc, 'Ranked Plays', 56)

  autoTable(doc, {
    startY: 76,
    head: [['#', 'Title', 'Combined', 'Your score', 'Venue fit', 'Rights cost']],
    body: plays.map((p, i) => [
      String(i + 1),
      p.title || '(untitled)',
      `${Math.round(combinedScore(p, settings))} / 100`,
      `${getScore(p)} / ${max}`,
      fitTotal(p) == null ? '—' : `${fitTotal(p)} / ${FIT_MAX}`,
      p.research ? p.research.rightsCost || 'Not listed' : '—',
    ]),
    styles: { fontSize: 10, cellPadding: 6 },
    headStyles: { fillColor: PRIMARY, textColor: 255 },
    alternateRowStyles: { fillColor: [241, 245, 249] },
    margin: { left: 48, right: 48 },
  })

  // ---- Past box-office benchmark (the basis for the draw scores) ----
  addBenchmarkSection(doc, settings)

  // ---- Season Balance Matrix pages (optional, one per chosen option) ----
  if (Array.isArray(options.matrices) && options.matrices.length) {
    if (options.matrices.length > 1) addMatricesSummaryPage(doc, options.matrices)
    options.matrices.forEach(({ matrix, shows }) => addMatrixPage(doc, matrix, shows || []))
  }

  // ---- Per-play detail ----
  plays.forEach((p, i) => {
    doc.addPage()
    sectionHeading(doc, `${i + 1}. ${p.title || '(untitled)'}`, 56)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(11)
    doc.setTextColor(...GRAY)
    const meta = [
      p.playwright ? `By ${p.playwright}` : null,
      p.genre || null,
      p.yearWritten ? `Written ${p.yearWritten}` : null,
      p.runtime ? `${p.runtime} min` : null,
      `Cast ${formatCast(p)}`,
    ]
      .filter(Boolean)
      .join('  •  ')
    doc.text(meta, 48, 76)

    let y = 100

    // Synopsis (the play's own, or the one research generated)
    const synopsis = p.synopsis || p.research?.synopsis
    if (synopsis) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.setTextColor(...PRIMARY)
      doc.text('Synopsis', 48, y)
      y += 14
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.setTextColor(51, 65, 85)
      doc.splitTextToSize(synopsis, pageW - 96).forEach((ln) => {
        y = ensureSpace(doc, y, 14, pageH)
        doc.text(ln, 48, y)
        y += 13
      })
      y += 8
    }

    if (p.staging) {
      doc.setFontSize(10)
      doc.setTextColor(51, 65, 85)
      const stagingLines = doc.splitTextToSize(`Staging notes: ${p.staging}`, pageW - 96)
      stagingLines.forEach((ln) => {
        y = ensureSpace(doc, y, 14, pageH)
        doc.text(ln, 48, y)
        y += 13
      })
      y += 6
    }

    // Score callout — combined rank with the two components
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(...PRIMARY)
    doc.text(`Combined rank: ${Math.round(combinedScore(p, settings))} / 100`, 48, y)
    y += 18
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(...GRAY)
    const fitStr = fitTotal(p) == null ? 'not scored' : `${fitTotal(p)} / ${FIT_MAX}`
    doc.text(`Your score: ${getScore(p)} / ${max}     Venue fit: ${fitStr}`, 48, y)
    y += 20

    // Venue-fit breakdown
    if (p.research?.fit) {
      const f = p.research.fit
      const line = FIT_CATEGORIES.map((c) => `${c.label}: ${f[c.id] || 0}/10`).join('   ')
      doc.setFontSize(9)
      doc.setTextColor(51, 65, 85)
      doc.splitTextToSize(line, pageW - 96).forEach((ln) => {
        y = ensureSpace(doc, y, 13, pageH)
        doc.text(ln, 48, y)
        y += 12
      })
      if (f.notes) {
        y = ensureSpace(doc, y, 13, pageH)
        doc.setFont('helvetica', 'italic')
        doc.splitTextToSize(f.notes, pageW - 96).forEach((ln) => {
          doc.text(ln, 48, y)
          y += 12
        })
        doc.setFont('helvetica', 'normal')
      }
      y += 8
    }

    // Rights & production quick facts
    if (p.research) {
      const r = p.research
      const facts = [
        `Rights cost: ${r.rightsCost || 'Not listed'}${r.rightsHolder ? ` (${r.rightsHolder})` : ''}`,
        `Rights availability: ${r.rightsAvailability || 'Unknown'}`,
        `Production complexity: ${r.complexityRating || 'Unknown'}`,
        `Audience appeal: ${r.audienceAppealRating || 'Unknown'}`,
      ]
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.setTextColor(...PRIMARY)
      doc.text('Rights & Production', 48, y)
      y += 15
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      doc.setTextColor(51, 65, 85)
      facts.forEach((f) => {
        y = ensureSpace(doc, y, 14, pageH)
        doc.text(f, 48, y)
        y += 13
      })
      y += 10
    }

    // Research summary
    if (p.research) {
      const r = p.research
      const condensed = (options.researchDetail || 'condensed') !== 'full'
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(12)
      doc.setTextColor(...PRIMARY)
      doc.text(condensed ? 'Market Research (summary)' : 'Market Research', 48, y)
      y += 16

      const blocks = condensed
        ? [
            ['Summary', r.summary],
            ['Playwright Recognition', condenseText(r.playwrightNotoriety)],
            ['Source Material & Draw', condenseText(r.sourceMaterial)],
          ]
        : [
            ['Summary', r.summary],
            ['Playwright Recognition', r.playwrightNotoriety],
            ['Source Material & Draw', r.sourceMaterial],
            ['Licensing & Royalties', r.licensing],
            ['Recent Production History', r.productionHistory],
            ['Audience Reception', r.audienceReception],
            ['Production Complexity & Budget', r.complexity],
          ]
      doc.setFontSize(10)
      blocks.forEach(([label, body]) => {
        if (!body) return
        y = ensureSpace(doc, y, 60, pageH)
        doc.setFont('helvetica', 'bold')
        doc.setTextColor(30, 41, 59)
        doc.text(label, 48, y)
        y += 14
        doc.setFont('helvetica', 'normal')
        doc.setTextColor(51, 65, 85)
        const lines = doc.splitTextToSize(body, pageW - 96)
        lines.forEach((line) => {
          y = ensureSpace(doc, y, 14, pageH)
          doc.text(line, 48, y)
          y += 13
        })
        y += 8
      })

      if (p.researchedAt) {
        doc.setFontSize(8)
        doc.setTextColor(...GRAY)
        doc.text(`Research last run: ${new Date(p.researchedAt).toLocaleString()}`, 48, y)
      }
    } else {
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(10)
      doc.setTextColor(...GRAY)
      doc.text('No market research has been run for this play.', 48, y)
    }
  })

  // ---- Footers ----
  const pages = doc.internal.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(...GRAY)
    doc.text(settings.theaterName || 'Play Scoring Guide', 48, pageH - 24)
    doc.text(`Page ${i} of ${pages}`, pageW - 48, pageH - 24, { align: 'right' })
  }

  const safeName = (settings.theaterName || 'theater').replace(/[^a-z0-9]+/gi, '-').toLowerCase()
  doc.save(`${safeName}-play-report-${settings.seasonYear || ''}.pdf`)
}

// Renders the venue's real past-production box-office results — the benchmark
// the AI calibrates draw / audience-appeal against — below the ranked summary.
function addBenchmarkSection(doc, settings) {
  const list = Array.isArray(settings.pastProductions)
    ? settings.pastProductions.filter((p) => p && p.title?.trim())
    : []
  if (!list.length) return

  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  let y = (doc.lastAutoTable?.finalY || 76) + 36
  // Keep the heading, note, and at least a couple of rows together.
  if (y > pageH - 200) {
    doc.addPage()
    y = 56
  }

  sectionHeading(doc, 'Past Box-Office Results', y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...GRAY)
  const note =
    'Real results from recent productions at this venue — the local demand benchmark the venue-fit draw scores are measured against.'
  let ny = y + 24
  doc.splitTextToSize(note, pageW - 96).forEach((ln) => {
    doc.text(ln, 48, ny)
    ny += 12
  })

  autoTable(doc, {
    startY: ny + 8,
    head: [['Production', 'Season', 'Genre', 'Tickets sold', 'Revenue']],
    body: list.map((p) => [
      p.title?.trim() || '—',
      p.season?.trim() || '—',
      p.genre?.trim() || '—',
      p.tickets?.trim() || '—',
      p.revenue?.trim() || '—',
    ]),
    styles: { fontSize: 9, cellPadding: 5, valign: 'top' },
    headStyles: { fillColor: PRIMARY, textColor: 255 },
    alternateRowStyles: { fillColor: [241, 245, 249] },
    columnStyles: { 0: { fontStyle: 'bold' }, 4: { halign: 'right' } },
    margin: { left: 48, right: 48 },
  })
}

function addMatricesSummaryPage(doc, items) {
  doc.addPage()
  sectionHeading(doc, 'Season Options at a Glance', 56)
  autoTable(doc, {
    startY: 76,
    head: [['Option', 'Show 1', 'Show 2', 'Show 3', 'Wildcard']],
    body: items.map(({ matrix, shows }) => [
      matrix.name || 'Option',
      shows[0]?.title || '—',
      shows[1]?.title || '—',
      shows[2]?.title || '—',
      matrix.wildcardLabel?.trim() || '(open)',
    ]),
    styles: { fontSize: 10, cellPadding: 6, valign: 'top' },
    headStyles: { fillColor: PRIMARY, textColor: 255 },
    columnStyles: { 0: { fontStyle: 'bold' } },
    alternateRowStyles: { fillColor: [241, 245, 249] },
    margin: { left: 48, right: 48 },
  })
}

function addMatrixPage(doc, matrix, shows) {
  doc.addPage()
  sectionHeading(doc, `Season Balance — ${matrix.name || 'Option'}`, 56)
  const wildcardLabel = matrix.wildcardLabel?.trim() || 'Wildcard'
  const head = [
    [
      'Factor',
      shows[0]?.title || 'Show 1',
      shows[1]?.title || 'Show 2',
      shows[2]?.title || 'Show 3',
      wildcardLabel,
    ],
  ]
  const v = (fid, slot) => matrix.values?.[fid]?.[slot] || ''
  const body = SEASON_FACTORS.map((f) => [
    f.label,
    v(f.id, 'show1'),
    v(f.id, 'show2'),
    v(f.id, 'show3'),
    v(f.id, 'wildcard'),
  ])
  autoTable(doc, {
    startY: 76,
    head,
    body,
    styles: { fontSize: 8, cellPadding: 4, valign: 'top' },
    headStyles: { fillColor: PRIMARY, textColor: 255 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 120 } },
    alternateRowStyles: { fillColor: [241, 245, 249] },
    margin: { left: 36, right: 36 },
  })

  // AI write-ups beneath the grid, if present.
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  let y = doc.lastAutoTable.finalY + 22
  const blocks = [
    ['Recommended Season (AI)', matrix.recommendationText],
    ['Balance Review (AI)', reviewToText(matrix.reviewText)],
  ]
  blocks.forEach(([label, text]) => {
    if (!text) return
    y = ensureSpace(doc, y, 44, pageH)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...PRIMARY)
    doc.text(label, 36, y)
    y += 16
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(51, 65, 85)
    doc.splitTextToSize(stripMd(text), pageW - 72).forEach((line) => {
      y = ensureSpace(doc, y, 14, pageH)
      doc.text(line, 36, y)
      y += 13
    })
    y += 12
  })
}

// Flattens a structured balance review (or a legacy string) into plain text
// with simple labels and dash bullets for the PDF.
function reviewToText(r) {
  if (!r) return ''
  if (typeof r === 'string') return r
  if (r.raw) return r.raw
  const parts = []
  if (r.balanceLabel) parts.push(`Overall: ${r.balanceLabel}`)
  if (r.assessment) parts.push(r.assessment)
  if (Array.isArray(r.strengths) && r.strengths.length) {
    parts.push('Strengths:\n' + r.strengths.map((s) => `- ${s}`).join('\n'))
  }
  if (Array.isArray(r.gaps) && r.gaps.length) {
    parts.push('Watch-outs & gaps:\n' + r.gaps.map((s) => `- ${s}`).join('\n'))
  }
  if (Array.isArray(r.boxOffice) && r.boxOffice.length) {
    parts.push('Box-office outlook vs. past productions:\n' + r.boxOffice.map((s) => `- ${s}`).join('\n'))
  }
  if (r.wildcard) parts.push(`Wildcard recommendation: ${r.wildcard}`)
  return parts.join('\n\n')
}

function sectionHeading(doc, text, y) {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.setTextColor(...PRIMARY)
  doc.text(text, 48, y)
  doc.setDrawColor(...ACCENT)
  doc.setLineWidth(1.5)
  doc.line(48, y + 8, doc.internal.pageSize.getWidth() - 48, y + 8)
}

function ensureSpace(doc, y, needed, pageH) {
  if (y + needed > pageH - 48) {
    doc.addPage()
    return 56
  }
  return y
}
