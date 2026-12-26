import { useContext, useEffect, useRef, useState } from 'react'
import { addDays, addHabit, deleteHabit, isHabitEnded, updateHabit, type HabitDoc } from './db'
import { useHabits } from './hooks'
import { Close } from './Icons'
import QuickAdd from './QuickAdd'
import { TodayContext } from './useToday'

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function HabitEditor({ habit, onError }: { habit: HabitDoc; onError: (err: unknown) => void }) {
  const today = useContext(TodayContext)
  const [body, setBody] = useState(habit.body)

  const save = (fields: Parameters<typeof updateHabit>[1]) => updateHabit(habit, fields).catch(onError)
  const saveBody = () => {
    const text = body.trim()
    if (!text) setBody(habit.body)
    else if (text !== habit.body) save({ body: text })
  }
  const toggleDay = (day: number) => {
    const days = habit.days.includes(day) ? habit.days.filter((d) => d !== day) : [...habit.days, day]
    // A habit for no day at all is a stopped habit: use "Stop" for that
    if (days.length > 0) save({ days })
  }

  return (
    <li className="habit-editor">
      <input
        type="text"
        value={body}
        aria-label="Recurring task"
        onChange={(e) => setBody(e.target.value)}
        onBlur={saveBody}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
      <div className="habit-editor-row">
        <div className="habit-days" role="group" aria-label="Days of the week">
          {DAY_LETTERS.map((letter, i) => (
            <button
              key={i}
              type="button"
              className="habit-day"
              aria-pressed={habit.days.includes(i + 1)}
              aria-label={DAY_NAMES[i]}
              title={DAY_NAMES[i]}
              onClick={() => toggleDay(i + 1)}
            >
              {letter}
            </button>
          ))}
        </div>
        {/* Its last day is yesterday: today is no longer asked for */}
        <button type="button" className="btn" onClick={() => save({ end: addDays(today, -1) })}>
          Stop
        </button>
      </div>
    </li>
  )
}

function StoppedHabit({ habit, onError }: { habit: HabitDoc; onError: (err: unknown) => void }) {
  // Deleting takes the history with it: asked twice
  const [confirming, setConfirming] = useState(false)
  return (
    <li className="habit-stopped">
      <span>{habit.body}</span>
      <button type="button" className="btn" onClick={() => updateHabit(habit, { end: null }).catch(onError)}>
        Resume
      </button>
      <button
        type="button"
        className="btn btn-danger"
        onClick={() => (confirming ? deleteHabit(habit).catch(onError) : setConfirming(true))}
        onBlur={() => setConfirming(false)}
      >
        {confirming ? 'Delete its history?' : 'Delete'}
      </button>
    </li>
  )
}

/** Every habit: what it is called, which days it is for, and stopping, resuming or deleting it. */
export default function HabitsDialog({ onClose }: { onClose: () => void }) {
  const today = useContext(TodayContext)
  const habits = useHabits()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const onError = (err: unknown) => setError(err instanceof Error && err.message ? err.message : 'Something went wrong')
  const active = (habits ?? []).filter((h) => !isHabitEnded(h, today))
  const stopped = (habits ?? []).filter((h) => isHabitEnded(h, today))

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby="habits-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="sheet-content">
        <header className="sheet-header">
          <h2 id="habits-title">Recurring tasks</h2>
          <button type="button" className="icon-btn icon-btn-plain" onClick={onClose} aria-label="Close">
            <Close />
          </button>
        </header>
        <p className="hint habits-hint">
          Something to do again and again, ticked off day by day. A day it was not done is not carried forward.
        </p>

        {active.length > 0 && (
          <ul className="habit-editors">
            {active.map((habit) => (
              <HabitEditor key={habit._id} habit={habit} onError={onError} />
            ))}
          </ul>
        )}

        {adding ? (
          <QuickAdd
            placeholder="New recurring task…"
            onAdd={(body) => addHabit(body, { start: today })}
            onDone={() => setAdding(false)}
          />
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            Add a recurring task
          </button>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        {stopped.length > 0 && (
          <>
            <h3 className="shortcuts-title habits-stopped-title">Stopped</h3>
            <ul className="habit-editors">
              {stopped.map((habit) => (
                <StoppedHabit key={habit._id} habit={habit} onError={onError} />
              ))}
            </ul>
          </>
        )}
      </div>
    </dialog>
  )
}
