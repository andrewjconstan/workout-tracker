import { useEffect, useRef } from 'react'

/**
 * One-time reminder shown when an exercise comes up in a workout. It stays until acknowledged:
 * tapping outside does nothing, so it can't be dismissed by accident.
 */
export default function ReminderDialog({
  exerciseName,
  text,
  onAcknowledge,
}: {
  exerciseName: string
  text: string
  onAcknowledge: () => void
}) {
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    button.current?.focus()
  }, [])
  return (
    <div className="sheet-backdrop reminder-backdrop">
      <div className="reminder" role="alertdialog" aria-modal="true" aria-labelledby="reminder-title" aria-describedby="reminder-text">
        <h2 id="reminder-title">{exerciseName}</h2>
        <p id="reminder-text">{text}</p>
        <button ref={button} className="primary big" onClick={onAcknowledge}>Got it</button>
      </div>
    </div>
  )
}
