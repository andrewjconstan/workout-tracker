import assert from 'node:assert/strict'
import test from 'node:test'
import { addDays, formatSets, statusFor, tallyWeek, weekStartOf } from './volume'

test('week starts on Monday', () => {
  assert.equal(weekStartOf('2026-11-30'), '2026-11-30') // a Monday
  assert.equal(weekStartOf('2026-12-06'), '2026-11-30') // Sunday belongs to the week that began Monday
  assert.equal(weekStartOf('2026-12-07'), '2026-12-07')
  assert.equal(weekStartOf('2026-11-25'), '2026-11-23') // Wednesday
})

test('addDays crosses month and year boundaries', () => {
  assert.equal(addDays('2026-11-30', 6), '2026-12-06')
  assert.equal(addDays('2026-12-28', 7), '2027-01-04')
  assert.equal(addDays('2026-11-30', -7), '2026-11-23')
})

test('primary muscles get a full set, secondary muscles half', () => {
  const exercises = new Map([
    ['press', { name: 'Incline Press', muscles: { primary: ['chest'], secondary: ['triceps', 'front_delts'] } }],
    ['pushdown', { name: 'Pushdown', muscles: { primary: ['triceps'] } }],
  ])
  const sets = [{ exercise_id: 'press' }, { exercise_id: 'press' }, { exercise_id: 'press' }, { exercise_id: 'pushdown' }, { exercise_id: 'pushdown' }]
  const { totals, unmapped } = tallyWeek(sets, exercises)
  assert.equal(totals.get('chest')?.total, 3)
  assert.equal(totals.get('triceps')?.total, 3 * 0.5 + 2)
  assert.equal(totals.get('front_delts')?.total, 1.5)
  assert.equal(unmapped, 0)
  assert.deepEqual(totals.get('triceps')?.parts.map((p) => [p.name, p.direct, p.indirect]), [['Pushdown', 2, 0], ['Incline Press', 0, 3]])
})

test('sets without a muscle map are counted as unmapped, not dropped silently', () => {
  const exercises = new Map([['x', { name: 'Mystery', muscles: null }]])
  const { totals, unmapped } = tallyWeek([{ exercise_id: 'x' }, { exercise_id: 'gone' }], exercises)
  assert.equal(totals.size, 0)
  assert.equal(unmapped, 2)
})

test('status thresholds and formatting', () => {
  assert.equal(statusFor(3.5, 4, 8), 'low')
  assert.equal(statusFor(4, 4, 8), 'building')
  assert.equal(statusFor(8, 4, 8), 'on-target')
  assert.equal(formatSets(6), '6')
  assert.equal(formatSets(6.5), '6.5')
})
