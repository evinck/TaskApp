import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Status, Task } from './model'
import { palette } from './model'
import './dialog.css'

const colorNames = ['Lavender', 'Mint', 'Peach', 'Sky blue', 'Sand', 'Pink']

const statusOptions: [Status, string][] = [
  ['maybe', 'Maybe/New'],
  ['working', 'Working'],
  ['waiting', 'Waiting'],
  ['done', 'Completed'],
]

function newTask(): Task {
  return {
    id: crypto.randomUUID(),
    title: '',
    description: '',
    steps: [],
    importance: 50,
    createdAt: Date.now(),
    deadline: null,
    status: 'maybe',
    color: palette[Math.floor(Math.random() * palette.length)],
  }
}

function localDateTime(value: number | null) {
  if (value === null) return ''
  const date = new Date(value)
  const local = new Date(value - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

type Props = {
  task: Task | null
  onSave: (task: Task) => void
  onClose: () => void
}

export default function TaskDialog({ task, onSave, onClose }: Props) {
  const [draft, setDraft] = useState<Task>(() => task ?? newTask())
  const [deadline, setDeadline] = useState(() => localDateTime(task?.deadline ?? null))
  const [error, setError] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const deadlineRef = useRef<HTMLInputElement>(null)
  const newStepId = useRef('')
  const stepInputs = useRef(new Map<string, HTMLInputElement>())

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    titleRef.current?.focus()
    return () => dialog?.close()
  }, [])

  useEffect(() => {
    if (newStepId.current) {
      stepInputs.current.get(newStepId.current)?.focus()
      newStepId.current = ''
    }
  }, [draft.steps])

  function addStep() {
    const id = crypto.randomUUID()
    newStepId.current = id
    setDraft({ ...draft, steps: [...draft.steps, { id, label: '', done: false }] })
  }

  function changeStep(id: string, update: Partial<Task['steps'][number]>) {
    setDraft({
      ...draft,
      steps: draft.steps.map(step => step.id === id ? { ...step, ...update } : step),
    })
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (!draft.title.trim()) {
      setError('Enter a task title.')
      titleRef.current?.focus()
      return
    }
    if (deadlineRef.current?.validity.badInput) {
      setError('Enter a complete date and time.')
      deadlineRef.current.focus()
      return
    }
    const createdAt = task?.createdAt ?? Date.now()
    // Retain the original timestamp if the minute shown in the field is unchanged.
    const deadlineAt = deadline === localDateTime(task?.deadline ?? null)
      ? task?.deadline ?? null
      : deadline ? new Date(deadline).getTime() : null
    if (deadlineAt !== null && (!Number.isFinite(deadlineAt) || deadlineAt <= createdAt)) {
      setError('Choose a deadline after the task’s creation time.')
      deadlineRef.current?.focus()
      return
    }
    onSave({
      ...draft,
      createdAt,
      title: draft.title.trim(),
      description: draft.description.trim(),
      steps: draft.steps.map(step => ({ ...step, label: step.label.trim() })).filter(step => step.label),
      deadline: deadlineAt,
    })
  }

  return (
    <dialog
      className="task-dialog"
      ref={dialogRef}
      aria-labelledby="task-dialog-heading"
      onCancel={event => { event.preventDefault(); onClose() }}
    >
      <form noValidate onSubmit={save} onChange={() => { if (error) setError('') }}>
        <header className="td-header">
          <div>
            <h2 id="task-dialog-heading">{task ? 'Edit task' : 'New task'}</h2>
            {task && <p>Created on {new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short' }).format(task.createdAt)}</p>}
          </div>
          <button className="td-icon" type="button" aria-label="Close task editor" onClick={onClose}>×</button>
        </header>
        <div className="td-body">
          <label className="td-field">
            <span>Title</span>
            <input ref={titleRef} required value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} />
          </label>
          <label className="td-field">
            <span>Description</span>
            <textarea rows={2} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} />
          </label>
          <fieldset className="td-steps">
            <legend>Steps</legend>
            {draft.steps.map((step, i) => (
              <div className="td-step" key={step.id}>
                <input type="checkbox" checked={step.done} aria-label={`Step ${i + 1} complete`} onChange={e => changeStep(step.id, { done: e.target.checked })} />
                <input type="text" className={step.done ? 'td-checked' : ''} aria-label={`Step ${i + 1} label`} value={step.label}
                  ref={node => { if (node) stepInputs.current.set(step.id, node); else stepInputs.current.delete(step.id) }}
                  onChange={e => changeStep(step.id, { label: e.target.value })} />
                <button className="td-icon" type="button" aria-label={`Remove step ${i + 1}`}
                  onClick={() => setDraft({ ...draft, steps: draft.steps.filter(s => s.id !== step.id) })}>×</button>
              </div>
            ))}
            <button className="td-add" type="button" onClick={addStep}><span aria-hidden="true">+</span> Add a step</button>
          </fieldset>
          <div className="td-pair">
            <label className="td-field">
              <span>Status</span>
              <select disabled={!task} value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as Status })}>
                {statusOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="td-field">
              <span>Deadline</span>
              <input ref={deadlineRef} type="datetime-local" value={deadline} onChange={e => setDeadline(e.target.value)} />
            </label>
          </div>
          <label className="td-field">
            <span className="td-range-heading">Importance <output>{draft.importance} / 100</output></span>
            <input type="range" min="0" max="100" value={draft.importance} onChange={e => setDraft({ ...draft, importance: Number(e.target.value) })} />
          </label>
          <fieldset>
            <legend>Bubble color</legend>
            <div className="td-palette">
              {palette.map((color, index) => (
                <label key={color} title={colorNames[index]}>
                  <input type="radio" aria-label={colorNames[index]} name="task-color" checked={draft.color === color} onChange={() => setDraft({ ...draft, color })} />
                  <span style={{ backgroundColor: color }} aria-hidden="true">{draft.color === color ? '✓' : ''}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {error && <p className="td-error" role="alert">{error}</p>}
        </div>
        <footer className="td-actions">
          <button className="td-cancel" type="button" onClick={onClose}>Cancel</button>
          <button className="td-save" type="submit">{task ? 'Save changes' : 'Create task'}</button>
        </footer>
      </form>
    </dialog>
  )
}
