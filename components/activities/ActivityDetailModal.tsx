'use client'

import { formatDuration, getTemplate } from '@/lib/activities'

interface ActivityDetail {
  id: string
  type: string
  startTime: Date
  endTime?: Date
  durationSeconds?: number
  notes?: string
  details?: Record<string, string | number>
  userName?: string
  userEmail?: string
}

interface Props {
  activity: ActivityDetail
  onClose: () => void
  onDelete?: () => void
}

export default function ActivityDetailModal({ activity, onClose, onDelete }: Props) {
  const template = getTemplate(activity.type)
  const icon = template?.icon || '📝'
  const name = template?.name || activity.type

  const formatTime = (d: Date) =>
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const formatDate = (d: Date) => {
    const today = new Date()
    if (d.toDateString() === today.toDateString()) return 'Today'
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  return (
    <div className="fixed inset-0 bg-pink-900/30 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bb-card w-full max-w-md p-7">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <span className="text-4xl">{icon}</span>
            <h2 className="font-display text-2xl font-bold text-pink-600">{name}</h2>
          </div>
          <button onClick={onClose} className="text-pink-300 hover:text-pink-500 text-2xl font-bold">✕</button>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-pink-400 font-bold">Started</span>
            <span className="text-pink-900 font-bold">
              {formatDate(activity.startTime)} at {formatTime(activity.startTime)}
            </span>
          </div>

          {activity.endTime && (
            <div className="flex justify-between">
              <span className="text-pink-400 font-bold">Ended</span>
              <span className="text-pink-900 font-bold">
                {formatDate(activity.endTime)} at {formatTime(activity.endTime)}
              </span>
            </div>
          )}

          {activity.durationSeconds != null && activity.durationSeconds > 0 && (
            <div className="flex justify-between">
              <span className="text-pink-400 font-bold">Duration</span>
              <span className="font-display text-pink-600 font-bold">{formatDuration(activity.durationSeconds)}</span>
            </div>
          )}

          {activity.details && Object.entries(activity.details).map(([k, v]) => {
            if (v === '' || v == null) return null
            const field = template?.fields.find(f => f.key === k)
            const label = field?.label || k
            const unit = field?.unit ? ` ${field.unit}` : ''
            return (
              <div key={k} className="flex justify-between">
                <span className="text-pink-400 font-bold">{label}</span>
                <span className="text-pink-900 font-bold">{String(v)}{unit}</span>
              </div>
            )
          })}

          {activity.notes && (
            <div className="pt-3 border-t-2 border-pink-100">
              <div className="text-pink-400 font-bold mb-1">Notes</div>
              <div className="text-pink-900 whitespace-pre-wrap">{activity.notes}</div>
            </div>
          )}

          <div className="pt-3 border-t-2 border-pink-100">
            <div className="text-pink-400 font-bold mb-1">Logged by</div>
            <div className="text-pink-900 font-bold">{activity.userName || activity.userEmail || 'Unknown'}</div>
          </div>
        </div>

        <div className="flex gap-2 mt-6">
          {onDelete && (
            <button
              onClick={() => {
                onDelete()
                onClose()
              }}
              className="px-5 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-full text-sm font-bold"
            >
              Delete
            </button>
          )}
          <button
            onClick={onClose}
            className="flex-1 py-2.5 bg-pink-100 hover:bg-pink-200 text-pink-600 rounded-full text-sm font-bold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
