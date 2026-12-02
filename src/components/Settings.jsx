import { useState } from 'react'
import { DEFAULT_MAX_SCORE, FIT_CATEGORIES } from '../constants.js'
import { testApiKey } from '../lib/anthropic.js'
import { cloudLoad, cloudConfigured } from '../lib/cloud.js'
import { uid } from '../lib/storage.js'
import { useToast } from './Toast.jsx'

const SYNC_LABEL = {
  off: 'Local only (not connected)',
  connecting: 'Connecting…',
  synced: 'Connected — synced with your team',
  error: 'Connection error — check the fields below',
}

export default function Settings({ settings, onSave, onResetAll, syncStatus }) {
  const toast = useToast()
  const [draft, setDraft] = useState(() => structuredClone(settings))
  const [keyTest, setKeyTest] = useState({ status: 'idle', message: '' })
  const [cloudTest, setCloudTest] = useState({ status: 'idle', message: '' })
  const [showKey, setShowKey] = useState(false)

  async function copy(text, label) {
    const value = (text || '').trim()
    if (!value) {
      toast('Nothing to copy yet — fill this in first.', 'error')
      return
    }
    try {
      await navigator.clipboard.writeText(value)
      toast(`${label} copied`, 'success')
    } catch {
      toast('Could not copy automatically. Tap Show, then press and hold to copy.', 'error')
    }
  }

  function copyShareInvite() {
    if (!draft.supabaseUrl?.trim() || !draft.supabaseKey?.trim() || !draft.boardCode?.trim()) {
      toast('Fill in all three Team Cloud Sync fields first.', 'error')
      return
    }
    const msg = [
      'Join our Play Scoring Guide board. Open the app, go to Settings → Team Cloud Sync, enter your name, paste these three values, then Test connection and Save:',
      '',
      `Supabase Project URL: ${draft.supabaseUrl.trim()}`,
      `Supabase anon key: ${draft.supabaseKey.trim()}`,
      `Board code: ${draft.boardCode.trim()}`,
      '',
      'Use your own Anthropic API key for research (do not use mine).',
    ].join('\n')
    copy(msg, 'Invite')
  }

  async function handleTestCloud() {
    setCloudTest({ status: 'testing', message: '' })
    if (!cloudConfigured(draft)) {
      setCloudTest({ status: 'fail', message: 'Fill in all three fields first.' })
      return
    }
    try {
      const row = await cloudLoad(draft)
      setCloudTest({
        status: 'ok',
        message: row
          ? 'Connected — found an existing board with this code.'
          : 'Connected — no board with this code yet; saving will create it.',
      })
    } catch (err) {
      setCloudTest({ status: 'fail', message: err.message })
    }
  }

  async function handleTestKey() {
    setKeyTest({ status: 'testing', message: '' })
    try {
      await testApiKey(draft.apiKey)
      setKeyTest({ status: 'ok', message: 'Key works — the Anthropic API responded successfully.' })
    } catch (err) {
      setKeyTest({ status: 'fail', message: err.message })
    }
  }

  function set(field, value) {
    setDraft((d) => ({ ...d, [field]: value }))
  }

  // ---- Past productions (box-office benchmark) ----
  const pastProductions = Array.isArray(draft.pastProductions) ? draft.pastProductions : []

  function addProduction() {
    set('pastProductions', [
      ...pastProductions,
      { id: uid(), title: '', season: '', genre: '', tickets: '', revenue: '', notes: '' },
    ])
  }

  function updateProduction(id, field, value) {
    set(
      'pastProductions',
      pastProductions.map((p) => (p.id === id ? { ...p, [field]: value } : p)),
    )
  }

  function removeProduction(id) {
    set(
      'pastProductions',
      pastProductions.filter((p) => p.id !== id),
    )
  }

  function handleSave() {
    const max = Number(draft.maxScore)
    if (!Number.isFinite(max) || max <= 0) {
      toast('Maximum score must be a positive number.', 'error')
      return
    }
    onSave({ ...draft, maxScore: max })
    toast('Settings saved', 'success')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h2 className="text-xl font-bold text-slate-800">Settings</h2>

      <div className="card p-5">
        <h3 className="mb-4 text-base font-semibold text-slate-800">Theater</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label">Theater Name</label>
            <input
              className="field-input"
              value={draft.theaterName}
              onChange={(e) => set('theaterName', e.target.value)}
              placeholder="e.g. Riverside Community Theater"
            />
            <p className="mt-1 text-xs text-slate-400">Used on the report cover page.</p>
          </div>
          <div>
            <label className="field-label">Season Year</label>
            <input
              className="field-input"
              value={draft.seasonYear}
              onChange={(e) => set('seasonYear', e.target.value)}
              placeholder="e.g. 2026"
            />
          </div>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="mb-2 text-base font-semibold text-slate-800">Scoring</h3>
        <p className="mb-4 text-sm text-slate-500">
          Plays are scored against your rubric outside the app, and you enter each play's total
          here. Set the maximum possible score so rankings and color badges scale correctly.
        </p>
        <div className="flex items-end gap-3">
          <div>
            <label className="field-label">Maximum score</label>
            <input
              type="number"
              min="1"
              step="1"
              className="field-input w-32 text-lg font-semibold"
              value={draft.maxScore}
              onChange={(e) => set('maxScore', e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn-ghost mb-0.5"
            onClick={() => set('maxScore', DEFAULT_MAX_SCORE)}
          >
            Reset to {DEFAULT_MAX_SCORE}
          </button>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="mb-2 text-base font-semibold text-slate-800">Venue Profile</h3>
        <p className="mb-4 text-sm text-slate-500">
          Used to compute each play's <strong>Venue Fit Score</strong> during research — how well it
          suits your specific space and audience.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label">Venue type</label>
            <input
              className="field-input"
              value={draft.venueType}
              onChange={(e) => set('venueType', e.target.value)}
              placeholder="e.g. Black box theatre"
            />
          </div>
          <div>
            <label className="field-label">Location</label>
            <input
              className="field-input"
              value={draft.venueLocation}
              onChange={(e) => set('venueLocation', e.target.value)}
              placeholder="e.g. Lindenhurst, Long Island, NY"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="field-label">Audience &amp; space notes</label>
            <textarea
              className="field-input min-h-[90px]"
              value={draft.audienceNotes}
              onChange={(e) => set('audienceNotes', e.target.value)}
              placeholder="Seats, demographics, budget, staging constraints…"
            />
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Fit is scored 1–10 in five categories: {FIT_CATEGORIES.map((c) => c.label).join(', ')}.
        </p>
      </div>

      <div className="card p-5">
        <h3 className="mb-2 text-base font-semibold text-slate-800">Past Productions (Box Office)</h3>
        <p className="mb-4 text-sm text-slate-500">
          Your real ticket sales and revenue from past shows. The AI uses these as the{' '}
          <strong>demand benchmark for your specific audience</strong> — so Venue Fit draw scores,
          comparisons, and season recommendations are calibrated against what actually sold here, not
          just a title's national popularity. This is shared with your team.
        </p>

        {pastProductions.length === 0 && (
          <p className="mb-4 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-500">
            No past productions yet. Add one to give the AI a real-world yardstick for ticket sales.
          </p>
        )}

        <div className="space-y-4">
          {pastProductions.map((p) => (
            <div key={p.id} className="rounded-lg border border-slate-200 p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="field-label">Show title</label>
                  <input
                    className="field-input"
                    value={p.title || ''}
                    onChange={(e) => updateProduction(p.id, 'title', e.target.value)}
                    placeholder="e.g. To Kill a Mockingbird"
                  />
                </div>
                <div>
                  <label className="field-label">Season / year</label>
                  <input
                    className="field-input"
                    value={p.season || ''}
                    onChange={(e) => updateProduction(p.id, 'season', e.target.value)}
                    placeholder="e.g. 2026"
                  />
                </div>
                <div>
                  <label className="field-label">Genre</label>
                  <input
                    className="field-input"
                    value={p.genre || ''}
                    onChange={(e) => updateProduction(p.id, 'genre', e.target.value)}
                    placeholder="e.g. Drama (adaptation)"
                  />
                </div>
                <div>
                  <label className="field-label">Tickets sold</label>
                  <input
                    className="field-input"
                    value={p.tickets || ''}
                    onChange={(e) => updateProduction(p.id, 'tickets', e.target.value)}
                    placeholder="e.g. 483 (477 paid + 6 comps)"
                  />
                </div>
                <div>
                  <label className="field-label">Box-office revenue</label>
                  <input
                    className="field-input"
                    value={p.revenue || ''}
                    onChange={(e) => updateProduction(p.id, 'revenue', e.target.value)}
                    placeholder="e.g. $9,661.81"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="field-label">Notes (audience makeup, lessons)</label>
                  <textarea
                    className="field-input min-h-[70px]"
                    value={p.notes || ''}
                    onChange={(e) => updateProduction(p.id, 'notes', e.target.value)}
                    placeholder="e.g. Senior 271 / Adult 186 / Student 20. Skewed older; recognizable title drove sales."
                  />
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  className="text-sm font-medium text-red-600 hover:text-red-700"
                  onClick={() => removeProduction(p.id)}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>

        <button type="button" className="btn-ghost mt-4" onClick={addProduction}>
          + Add a past production
        </button>
      </div>

      <div className="card p-5">
        <h3 className="mb-2 text-base font-semibold text-slate-800">Combined Ranking</h3>
        <p className="mb-4 text-sm text-slate-500">
          Plays are ranked by a blend of <strong>your score</strong> and the{' '}
          <strong>venue-fit score</strong>. Choose how much each counts.
        </p>
        <div className="flex items-center gap-4">
          <span className="w-28 text-sm font-medium text-slate-600">Your score {draft.scoreBlend}%</span>
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={draft.scoreBlend}
            onChange={(e) => set('scoreBlend', Number(e.target.value))}
            className="flex-1 accent-accent"
          />
          <span className="w-28 text-right text-sm font-medium text-slate-600">
            Venue fit {100 - draft.scoreBlend}%
          </span>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="mb-2 text-base font-semibold text-slate-800">Team Cloud Sync</h3>
        <p className="mb-3 text-sm text-slate-500">
          Optional. Connect a free Supabase database so your whole board shares one set of plays,
          scores, and research. Everyone who enters the same three values below sees and edits the
          same data. Leave blank to keep everything only on this device.
        </p>
        <div
          className={`mb-4 rounded-md px-3 py-2 text-sm font-medium ${
            syncStatus === 'synced'
              ? 'bg-green-50 text-green-700'
              : syncStatus === 'error'
                ? 'bg-red-50 text-red-700'
                : 'bg-slate-100 text-slate-600'
          }`}
        >
          Status: {SYNC_LABEL[syncStatus] || SYNC_LABEL.off}
        </div>
        <div className="space-y-4">
          <div>
            <label className="field-label">Your name</label>
            <input
              className="field-input"
              value={draft.memberName}
              onChange={(e) => set('memberName', e.target.value)}
              placeholder="e.g. Pat (board president)"
            />
            <p className="mt-1 text-xs text-slate-400">
              Shown to teammates as who's online and who last edited.
            </p>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="field-label">Supabase Project URL</label>
              <button
                type="button"
                className="text-xs font-medium text-accent hover:text-primary"
                onClick={() => copy(draft.supabaseUrl, 'Project URL')}
              >
                Copy
              </button>
            </div>
            <input
              className="field-input font-mono"
              value={draft.supabaseUrl}
              onChange={(e) => {
                set('supabaseUrl', e.target.value)
                setCloudTest({ status: 'idle', message: '' })
              }}
              placeholder="https://xxxxxxxx.supabase.co"
              autoComplete="off"
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="field-label">Supabase anon key</label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="text-xs font-medium text-accent hover:text-primary"
                  onClick={() => setShowKey((v) => !v)}
                >
                  {showKey ? 'Hide' : 'Show'}
                </button>
                <button
                  type="button"
                  className="text-xs font-medium text-accent hover:text-primary"
                  onClick={() => copy(draft.supabaseKey, 'Anon key')}
                >
                  Copy
                </button>
              </div>
            </div>
            <input
              type={showKey ? 'text' : 'password'}
              className="field-input font-mono"
              value={draft.supabaseKey}
              onChange={(e) => {
                set('supabaseKey', e.target.value)
                setCloudTest({ status: 'idle', message: '' })
              }}
              placeholder="eyJ… or sb_publishable_… (safe to share with your board)"
              autoComplete="off"
            />
            <p className="mt-1 text-xs text-slate-400">
              Safe to share with your board. Tap <strong>Copy</strong> to grab it (iPad won't let you
              copy from the hidden field directly).
            </p>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="field-label">Board code</label>
              <button
                type="button"
                className="text-xs font-medium text-accent hover:text-primary"
                onClick={() => copy(draft.boardCode, 'Board code')}
              >
                Copy
              </button>
            </div>
            <input
              className="field-input"
              value={draft.boardCode}
              onChange={(e) => {
                set('boardCode', e.target.value)
                setCloudTest({ status: 'idle', message: '' })
              }}
              placeholder="e.g. lindenhurst-2026 (everyone uses the same code)"
              autoComplete="off"
            />
          </div>
        </div>

        <div className="mt-4 rounded-md bg-slate-50 p-3">
          <button type="button" className="btn-accent w-full sm:w-auto" onClick={copyShareInvite}>
            Copy invite for a board member
          </button>
          <p className="mt-2 text-xs text-slate-500">
            Copies a ready-to-send message with all three values and instructions. Paste it into a
            text or email to your board member.
          </p>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            className="btn-ghost"
            onClick={handleTestCloud}
            disabled={cloudTest.status === 'testing'}
          >
            {cloudTest.status === 'testing' ? 'Testing…' : 'Test connection'}
          </button>
          {cloudTest.status === 'ok' && (
            <span className="text-sm font-medium text-green-700">✓ {cloudTest.message}</span>
          )}
          {cloudTest.status === 'fail' && (
            <span className="text-sm font-medium text-red-700">✗ {cloudTest.message}</span>
          )}
        </div>
        <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Heads up: when you <strong>Save</strong> with these filled in, this device joins that
          board. If the board already has data, it loads here and replaces the plays currently on
          this device. The very first person to use a new board code uploads their plays to it.
        </p>
      </div>

      <div className="card p-5">
        <h3 className="mb-2 text-base font-semibold text-slate-800">Anthropic API Key</h3>
        <p className="mb-3 text-sm text-slate-500">
          Required for AI market research. Stored only in this browser's localStorage and sent
          directly to the Anthropic API — never anywhere else.
        </p>
        <input
          type="password"
          className="field-input font-mono"
          value={draft.apiKey}
          onChange={(e) => {
            set('apiKey', e.target.value)
            setKeyTest({ status: 'idle', message: '' })
          }}
          placeholder="sk-ant-…"
          autoComplete="off"
        />
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            className="btn-ghost"
            onClick={handleTestKey}
            disabled={keyTest.status === 'testing' || !draft.apiKey.trim()}
          >
            {keyTest.status === 'testing' ? 'Testing…' : 'Test key'}
          </button>
          {keyTest.status === 'ok' && (
            <span className="text-sm font-medium text-green-700">✓ {keyTest.message}</span>
          )}
          {keyTest.status === 'fail' && (
            <span className="text-sm font-medium text-red-700">✗ {keyTest.message}</span>
          )}
        </div>
        <p className="mt-2 text-xs text-slate-400">
          “Test key” makes a tiny call to the Anthropic API to confirm the key works. You don't need
          to save first.
        </p>
      </div>

      <div className="flex justify-end">
        <button className="btn-primary" onClick={handleSave}>
          Save Settings
        </button>
      </div>

      <div className="card border-red-200 bg-red-50/50 p-5">
        <h3 className="mb-2 text-base font-semibold text-red-700">Danger Zone</h3>
        <p className="mb-3 text-sm text-slate-600">
          Permanently delete all plays and reset settings in this browser. This cannot be undone.
        </p>
        <button
          className="btn-danger"
          onClick={() => {
            if (confirm('Delete ALL plays and reset all settings? This cannot be undone.')) {
              onResetAll()
              toast('All data has been reset.', 'info')
            }
          }}
        >
          Reset All Data
        </button>
      </div>
    </div>
  )
}
