import { useEffect, useMemo, useState } from 'react'
import { formatShortDate, localDateString } from '../lib/dates'
import { useLocalState } from '../lib/storage'
import { supabase } from '../lib/supabase'
import {
  MUSCLE_GROUPS,
  addDays,
  formatSets,
  statusFor,
  tallyWeek,
  weekStartOf,
  type MuscleMap,
  type VolumeStatus,
} from '../lib/volume'

const STATUS_LABEL: Record<VolumeStatus, string> = {
  low: 'Under floor',
  building: 'Building',
  'on-target': 'On target',
}

export default function Week() {
  const thisWeek = weekStartOf(localDateString())
  const [start, setStart] = useState(thisWeek)
  const [floor, setFloor] = useLocalState<number>('wt-vol-floor', 4)
  const [target, setTarget] = useLocalState<number>('wt-vol-target', 8)
  const [sets, setSets] = useState<{ exercise_id: string }[]>([])
  const [exercises, setExercises] = useState<Map<string, { name: string; muscles: MuscleMap | null }>>(new Map())
  const [open, setOpen] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const end = addDays(start, 6)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const w = await supabase
          .from('workouts')
          .select('id')
          .gte('performed_on', start)
          .lte('performed_on', end)
        if (w.error) throw new Error(w.error.message)
        const ids = (w.data ?? []).map((r) => r.id as string)
        let rows: { exercise_id: string }[] = []
        if (ids.length > 0) {
          const s = await supabase.from('sets').select('exercise_id').in('workout_id', ids).limit(5000)
          if (s.error) throw new Error(s.error.message)
          rows = (s.data ?? []) as { exercise_id: string }[]
        }
        const e = await supabase.from('exercises').select('id, name, muscles')
        if (e.error) throw new Error(e.error.message)
        if (cancelled) return
        setSets(rows)
        setExercises(
          new Map((e.data ?? []).map((x) => [x.id as string, { name: x.name as string, muscles: x.muscles as MuscleMap | null }])),
        )
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the week')
      }
      if (!cancelled) setLoading(false)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [start, end])

  const { totals, unmapped } = useMemo(() => tallyWeek(sets, exercises), [sets, exercises])
  const low = MUSCLE_GROUPS.flatMap((g) => g.muscles).filter((m) => (totals.get(m.key)?.total ?? 0) < floor)
  const isCurrent = start === thisWeek
  const scaleMax = Math.max(target * 1.5, ...[...totals.values()].map((t) => t.total))

  return (
    <div>
      <h1>Week</h1>
      <div className="row week-nav">
        <button className="secondary" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}>‹</button>
        <div className="week-range">
          <strong>{isCurrent ? 'This week' : start === addDays(thisWeek, -7) ? 'Last week' : 'Week of'}</strong>
          <div className="muted small">{formatShortDate(start)} – {formatShortDate(end)}</div>
        </div>
        <button className="secondary" aria-label="Next week" disabled={isCurrent} onClick={() => setStart(addDays(start, 7))}>›</button>
      </div>

      {error && <p className="error">{error}</p>}
      {loading ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          <div className="card" data-testid="week-summary">
            {low.length === 0 ? (
              <p><strong>Every muscle is at {floor}+ sets.</strong></p>
            ) : (
              <p>
                <strong>Under {floor} sets:</strong> {low.map((m) => m.label).join(', ')}
              </p>
            )}
            <p className="muted small">Every logged set counts. Assisting muscles get half a set.</p>
          </div>

          {MUSCLE_GROUPS.map((g) => (
            <section key={g.title}>
              <h2>{g.title}</h2>
              {g.muscles.map((m) => {
                const t = totals.get(m.key)
                const total = t?.total ?? 0
                const status = statusFor(total, floor, target)
                const isOpen = open === m.key
                return (
                  <div key={m.key} className="card vol-row">
                    <button
                      className="vol-head"
                      aria-expanded={isOpen}
                      onClick={() => setOpen(isOpen ? null : m.key)}
                    >
                      <span className="vol-name">{m.label}</span>
                      <span className="vol-count">{formatSets(total)} sets</span>
                      <span className={`vol-chip vol-${status}`}>{STATUS_LABEL[status]}</span>
                    </button>
                    <div className="vol-bar" aria-hidden="true">
                      <div className={`vol-fill vol-${status}`} style={{ width: `${Math.min(100, (total / scaleMax) * 100)}%` }} />
                      <span className="vol-tick" style={{ left: `${(floor / scaleMax) * 100}%` }} />
                      <span className="vol-tick" style={{ left: `${(target / scaleMax) * 100}%` }} />
                    </div>
                    {isOpen && (
                      <ul className="vol-parts">
                        {(t?.parts ?? []).length === 0 && <li className="muted">No sets this week.</li>}
                        {(t?.parts ?? []).map((p) => (
                          <li key={p.exerciseId}>
                            {p.name}: {p.direct > 0 && `${p.direct} set${p.direct === 1 ? '' : 's'}`}
                            {p.direct > 0 && p.indirect > 0 && ' + '}
                            {p.indirect > 0 && `${p.indirect} assisting (counts ${formatSets(p.indirect * 0.5)})`}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )
              })}
            </section>
          ))}

          {unmapped > 0 && <p className="muted small">{unmapped} logged set{unmapped === 1 ? '' : 's'} not counted (exercise has no muscle info).</p>}

          <div className="card stack">
            <h3>Targets</h3>
            <label>
              Floor (minimum sets per muscle)
              <select value={floor} onChange={(e) => setFloor(Number(e.target.value))}>
                {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label>
              Target
              <select value={target} onChange={(e) => setTarget(Number(e.target.value))}>
                {[6, 7, 8, 9, 10, 12].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <p className="muted small">Applies to this device.</p>
          </div>
        </>
      )}
    </div>
  )
}
