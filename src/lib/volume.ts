import { localDateString } from './dates'

export interface Muscle {
  key: string
  label: string
}

export const MUSCLE_GROUPS: { title: string; muscles: Muscle[] }[] = [
  {
    title: 'Upper body',
    muscles: [
      { key: 'chest', label: 'Chest' },
      { key: 'lats', label: 'Lats' },
      { key: 'upper_back', label: 'Upper back and traps' },
      { key: 'front_delts', label: 'Front delts' },
      { key: 'side_delts', label: 'Side delts' },
      { key: 'rear_delts', label: 'Rear delts' },
    ],
  },
  {
    title: 'Arms',
    muscles: [
      { key: 'biceps', label: 'Biceps' },
      { key: 'triceps', label: 'Triceps' },
      { key: 'forearms', label: 'Forearms' },
    ],
  },
  {
    title: 'Legs',
    muscles: [
      { key: 'quads', label: 'Quads' },
      { key: 'glutes', label: 'Glutes' },
      { key: 'hamstrings', label: 'Hamstrings' },
      { key: 'calves', label: 'Calves' },
    ],
  },
  { title: 'Core', muscles: [{ key: 'abs', label: 'Abs' }] },
]

export const SECONDARY_CREDIT = 0.5

export interface MuscleMap {
  primary?: string[]
  secondary?: string[]
}

export interface Contribution {
  exerciseId: string
  name: string
  /** Sets that counted fully (the muscle is a prime mover). */
  direct: number
  /** Sets that counted half (the muscle assists). */
  indirect: number
}

export interface MuscleTotal {
  total: number
  parts: Contribution[]
}

/** Monday of the week containing the given local date (YYYY-MM-DD). */
export function weekStartOf(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const back = (date.getDay() + 6) % 7 // Monday = 0
  date.setDate(date.getDate() - back)
  return localDateString(date)
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d + days)
  return localDateString(date)
}

/**
 * Hard sets per muscle. Every logged set counts as a hard set. A muscle that is a prime mover gets one
 * full set, a muscle that assists gets half a set.
 */
export function tallyWeek(
  sets: { exercise_id: string }[],
  exercises: Map<string, { name: string; muscles: MuscleMap | null }>,
): { totals: Map<string, MuscleTotal>; unmapped: number } {
  const totals = new Map<string, MuscleTotal>()
  let unmapped = 0
  const add = (muscle: string, exerciseId: string, name: string, kind: 'direct' | 'indirect') => {
    const t = totals.get(muscle) ?? { total: 0, parts: [] }
    let part = t.parts.find((p) => p.exerciseId === exerciseId)
    if (!part) {
      part = { exerciseId, name, direct: 0, indirect: 0 }
      t.parts.push(part)
    }
    part[kind] += 1
    t.total += kind === 'direct' ? 1 : SECONDARY_CREDIT
    totals.set(muscle, t)
  }
  for (const s of sets) {
    const ex = exercises.get(s.exercise_id)
    const m = ex?.muscles
    if (!ex || !m || ((m.primary?.length ?? 0) === 0 && (m.secondary?.length ?? 0) === 0)) {
      unmapped += 1
      continue
    }
    for (const k of m.primary ?? []) add(k, s.exercise_id, ex.name, 'direct')
    for (const k of m.secondary ?? []) add(k, s.exercise_id, ex.name, 'indirect')
  }
  for (const t of totals.values()) t.parts.sort((a, b) => b.direct + b.indirect * SECONDARY_CREDIT - (a.direct + a.indirect * SECONDARY_CREDIT))
  return { totals, unmapped }
}

export type VolumeStatus = 'low' | 'building' | 'on-target'

export function statusFor(total: number, floor: number, target: number): VolumeStatus {
  if (total < floor) return 'low'
  if (total < target) return 'building'
  return 'on-target'
}

export function formatSets(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}
