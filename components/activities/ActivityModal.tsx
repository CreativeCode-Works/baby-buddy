'use client'

import { useState } from 'react'
import { ActivityTemplate } from '@/lib/activities'

interface ActivityModalProps {
  template: ActivityTemplate
  onSave: (data: {
    details: Record<string, string | number>
    notes: string
    startTimer: boolean
    startTime: Date
    endTime: Date | null
  }) => Promise<void>
  onClose: () => void
}

// Format a Date as a value for <input type="datetime-local"> (local time, no TZ)
function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function ActivityModal({ template, onSave, onClose }: ActivityModalProps) {
  const nowStr = toLocalInputValue(new Date())
  const [details, setDetails] = useState<Record<string, string | number>>({})
  const [notes, setNotes] = useState('')
  const [fromStr, setFromStr] = useState(nowStr)
  const [toStr, setToStr] = useState(nowStr)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const setField = (key: string, value: string | number) => {
    setDetails(prev => ({ ...prev, [key]: value }))
  }

  const handleSave = async (startTimer: boolean) => {
    // Required field check
    for (const f of template.fields) {
      if (f.required && !details[f.key]) {
        setError(`${f.label} is required`)
        return
      }
    }
    const startTime = startTimer ? new Date() : new Date(fromStr)
    const endTime = startTimer ? null : new Date(toStr)
    if (!startTimer && endTime && endTime < startTime) {
      setError('"To" must be after "From"')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave({ details, notes, startTimer, startTime, endTime })
      onClose()
    } catch (e) {
      console.error(e)
      setError('Failed to save')
      setSaving(false)
    }
  }

  const inputCls = "w-full px-4 py-2.5 border-2 border-pink-200 bg-white rounded-2xl outline-none focus:ring-2 focus:ring-pink-400 text-pink-900 placeholder:text-pink-300"

  return (
    <div className="fixed inset-0 bg-pink-900/30 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bb-card w-full max-w-md p-7">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <span className="text-4xl">{template.icon}</span>
            <h2 className="font-display text-2xl font-bold text-pink-600">{template.name}</h2>
          </div>
          <button
            onClick={onClose}
            className="text-pink-300 hover:text-pink-500 text-2xl font-bold"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border-2 border-red-200 text-red-600 rounded-2xl text-sm font-bold">
            {error}
          </div>
        )}

        <div className="space-y-4">
          {template.fields.map(field => (
            <div key={field.key}>
              <label className="block text-sm font-bold text-pink-700 mb-1.5">
                {field.label}
                {field.unit && <span className="text-pink-400 ml-1 font-normal">({field.unit})</span>}
              </label>
              {field.type === 'select' && field.options ? (
                <select
                  value={(details[field.key] as string) || ''}
                  onChange={(e) => setField(field.key, e.target.value)}
                  className={inputCls}
                >
                  <option value="">Select...</option>
                  {field.options.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : field.type === 'number' ? (
                <input
                  type="number"
                  step="any"
                  value={(details[field.key] as number) ?? ''}
                  onChange={(e) => setField(field.key, e.target.value === '' ? '' : Number(e.target.value))}
                  className={inputCls}
                />
              ) : (
                <input
                  type="text"
                  value={(details[field.key] as string) || ''}
                  onChange={(e) => setField(field.key, e.target.value)}
                  className={inputCls}
                />
              )}
            </div>
          ))}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-bold text-pink-700 mb-1.5">From</label>
              <input
                type="datetime-local"
                value={fromStr}
                onChange={(e) => setFromStr(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-pink-700 mb-1.5">To</label>
              <input
                type="datetime-local"
                value={toStr}
                onChange={(e) => setToStr(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-pink-700 mb-1.5">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className={`${inputCls} resize-none`}
              placeholder="Optional"
            />
          </div>
        </div>

        <div className="flex gap-2 mt-6">
          {template.hasTimer && (
            <button
              onClick={() => handleSave(true)}
              disabled={saving}
              className="flex-1 py-3 bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-500 hover:to-orange-500 text-white rounded-full font-bold disabled:opacity-50 bb-pill-shadow"
            >
              ▶ Start Timer
            </button>
          )}
          <button
            onClick={() => handleSave(false)}
            disabled={saving}
            className="flex-1 py-3 bb-grad-pink text-white rounded-full font-bold disabled:opacity-50 bb-pill-shadow"
          >
            {saving ? 'Saving...' : 'Log Now'}
          </button>
        </div>
      </div>
    </div>
  )
}
