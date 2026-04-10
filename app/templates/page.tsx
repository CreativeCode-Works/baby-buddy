'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/AuthContext'
import {
  CustomTemplateDoc,
  TemplateField,
  FieldType,
  listCustomTemplates,
  createCustomTemplate,
  updateCustomTemplate,
  deleteCustomTemplate
} from '@/lib/activities'
import { getOrCreateUserProfile, getFamilyInfo } from '@/lib/family'

interface DraftField extends TemplateField {
  _localId: string
}

interface Draft {
  id?: string
  name: string
  icon: string
  hasTimer: boolean
  fields: DraftField[]
}

const FIELD_TYPES: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Dropdown' },
  { value: 'textarea', label: 'Long text' }
]

const blankDraft = (): Draft => ({
  name: '',
  icon: '📝',
  hasTimer: false,
  fields: []
})

export default function TemplatesPage() {
  const router = useRouter()
  const { user, loading } = useAuth()
  const [familyId, setFamilyId] = useState<string | null>(null)
  const [familyName, setFamilyName] = useState('')
  const [templates, setTemplates] = useState<CustomTemplateDoc[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!loading && !user) router.push('/auth')
  }, [user, loading, router])

  const loadAll = useCallback(async () => {
    if (!user) return
    const profile = await getOrCreateUserProfile(
      user.uid,
      user.email || '',
      user.displayName || user.email || ''
    )
    setFamilyId(profile.activeFamilyId)
    if (profile.activeFamilyId) {
      const info = await getFamilyInfo(profile.activeFamilyId)
      setFamilyName(info?.familyName || '')
      const list = await listCustomTemplates(profile.activeFamilyId)
      setTemplates(list)
    }
  }, [user])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const startNew = () => setDraft(blankDraft())

  const startEdit = (t: CustomTemplateDoc) => {
    setDraft({
      id: t.id,
      name: t.name,
      icon: t.icon,
      hasTimer: t.hasTimer,
      fields: (t.fields || []).map((f, i) => ({ ...f, _localId: `${i}-${Date.now()}` }))
    })
  }

  const addField = () => {
    if (!draft) return
    setDraft({
      ...draft,
      fields: [
        ...draft.fields,
        { _localId: `${Date.now()}`, key: '', label: '', type: 'text' }
      ]
    })
  }

  const updateField = (idx: number, patch: Partial<DraftField>) => {
    if (!draft) return
    const fields = [...draft.fields]
    fields[idx] = { ...fields[idx], ...patch }
    setDraft({ ...draft, fields })
  }

  const removeField = (idx: number) => {
    if (!draft) return
    setDraft({ ...draft, fields: draft.fields.filter((_, i) => i !== idx) })
  }

  const saveDraft = async () => {
    if (!user || !familyId || !draft) return
    if (!draft.name.trim()) {
      alert('Name is required')
      return
    }
    setSaving(true)
    try {
      const cleanFields: TemplateField[] = draft.fields
        .filter(f => f.label.trim())
        .map(f => {
          const base: TemplateField = {
            key: (f.key || f.label).toLowerCase().replace(/\s+/g, '_'),
            label: f.label.trim(),
            type: f.type,
            required: !!f.required
          }
          if (f.type === 'select' && f.options) {
            const opts = typeof f.options === 'string'
              ? (f.options as unknown as string).split(',').map(o => o.trim()).filter(Boolean)
              : f.options
            if (opts.length > 0) base.options = opts
          }
          if (f.unit && f.unit.trim()) {
            base.unit = f.unit.trim()
          }
          return base
        })

      if (draft.id) {
        await updateCustomTemplate(draft.id, {
          name: draft.name.trim(),
          icon: draft.icon || '📝',
          hasTimer: draft.hasTimer,
          fields: cleanFields
        })
      } else {
        await createCustomTemplate(familyId, user.uid, {
          name: draft.name.trim(),
          icon: draft.icon || '📝',
          hasTimer: draft.hasTimer,
          fields: cleanFields
        })
      }
      setDraft(null)
      await loadAll()
    } catch (e) {
      console.error(e)
      alert('Failed to save template')
    }
    setSaving(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this template? Existing logged activities will keep their data.')) return
    await deleteCustomTemplate(id)
    await loadAll()
  }

  if (loading || !user) {
    return (
      <div className="bb-bg flex items-center justify-center">
        <div className="text-center">
          <span className="text-5xl animate-bounce inline-block">👶</span>
          <p className="text-pink-400 mt-4 font-bold">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bb-bg text-pink-900">
      <header className="bb-card mx-auto max-w-3xl mt-6 px-7 py-5 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={() => router.push('/dashboard')} className="text-pink-400 hover:text-pink-600 font-bold">← Back</button>
          <div className="h-8 w-px bg-pink-100" />
          <h1 className="font-display text-2xl font-bold text-pink-600">Activity Templates</h1>
        </div>
        <span className="text-sm text-pink-400 font-bold">{familyName}</span>
      </header>

      <main className="max-w-3xl mx-auto px-4 mt-6 pb-12 space-y-5">
        <section className="bb-card p-7">
          <p className="text-sm text-pink-400 mb-4 font-medium">
            Create custom activity types for your family. They&apos;ll appear in the Quick Log alongside the built-in ones. ✨
          </p>
          {!draft && (
            <button
              onClick={startNew}
              className="px-5 py-2.5 bb-grad-pink text-white rounded-full text-sm font-bold bb-pill-shadow"
            >
              + New Template
            </button>
          )}
        </section>

        {/* Draft editor */}
        {draft && (
          <div className="bb-card p-7">
            <h2 className="font-display text-2xl font-bold text-pink-600 mb-5">{draft.id ? 'Edit Template' : 'New Template'}</h2>

            <div className="space-y-4">
              <div className="grid grid-cols-[80px_1fr] gap-3">
                <div>
                  <label className="block text-xs text-pink-400 font-bold mb-1">Icon</label>
                  <input
                    type="text"
                    value={draft.icon}
                    onChange={(e) => setDraft({ ...draft, icon: e.target.value })}
                    maxLength={4}
                    className="w-full px-3 py-2 border-2 border-pink-200 bg-white rounded-2xl text-2xl text-center outline-none focus:ring-2 focus:ring-pink-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-pink-400 font-bold mb-1">Name</label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="e.g. Bath Time"
                    className="w-full px-3 py-2 border-2 border-pink-200 bg-white rounded-2xl outline-none focus:ring-2 focus:ring-pink-400 text-pink-900 placeholder:text-pink-300 font-medium"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.hasTimer}
                  onChange={(e) => setDraft({ ...draft, hasTimer: e.target.checked })}
                  className="w-4 h-4 accent-pink-500"
                />
                <span className="text-sm text-pink-700 font-medium">Show &quot;Start Timer&quot; option for this activity</span>
              </label>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-bold text-pink-700">Fields</label>
                  <button
                    onClick={addField}
                    className="text-xs text-pink-500 hover:text-pink-600 font-bold"
                  >
                    + Add Field
                  </button>
                </div>

                {draft.fields.length === 0 ? (
                  <p className="text-xs text-pink-400 italic font-medium">No custom fields. Add one if you want to capture extra info beyond notes and timestamps.</p>
                ) : (
                  <div className="space-y-3">
                    {draft.fields.map((f, idx) => (
                      <div key={f._localId} className="p-3 bg-pink-50/60 rounded-2xl space-y-2">
                        <div className="grid grid-cols-[1fr_120px_auto] gap-2">
                          <input
                            type="text"
                            value={f.label}
                            onChange={(e) => updateField(idx, { label: e.target.value })}
                            placeholder="Field label"
                            className="px-3 py-1.5 border-2 border-pink-200 bg-white rounded-xl text-sm outline-none focus:ring-2 focus:ring-pink-400 text-pink-900 placeholder:text-pink-300"
                          />
                          <select
                            value={f.type}
                            onChange={(e) => updateField(idx, { type: e.target.value as FieldType })}
                            className="px-2 py-1.5 border-2 border-pink-200 bg-white rounded-xl text-sm outline-none focus:ring-2 focus:ring-pink-400 text-pink-900"
                          >
                            {FIELD_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                          </select>
                          <button
                            onClick={() => removeField(idx)}
                            className="text-red-500 hover:text-red-600 text-lg px-2 font-bold"
                            title="Remove field"
                          >
                            ✕
                          </button>
                        </div>
                        {f.type === 'select' && (
                          <input
                            type="text"
                            value={(f.options as unknown as string) || ''}
                            onChange={(e) => updateField(idx, { options: e.target.value as unknown as string[] })}
                            placeholder="Comma-separated options (e.g. Wet, Dirty, Both)"
                            className="w-full px-3 py-1.5 border-2 border-pink-200 bg-white rounded-xl text-sm outline-none focus:ring-2 focus:ring-pink-400 text-pink-900 placeholder:text-pink-300"
                          />
                        )}
                        {f.type === 'number' && (
                          <input
                            type="text"
                            value={f.unit || ''}
                            onChange={(e) => updateField(idx, { unit: e.target.value })}
                            placeholder="Unit (e.g. oz, ml)"
                            className="w-full px-3 py-1.5 border-2 border-pink-200 bg-white rounded-xl text-sm outline-none focus:ring-2 focus:ring-pink-400 text-pink-900 placeholder:text-pink-300"
                          />
                        )}
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!f.required}
                            onChange={(e) => updateField(idx, { required: e.target.checked })}
                            className="w-3 h-3 accent-pink-500"
                          />
                          <span className="text-xs text-pink-600 font-medium">Required</span>
                        </label>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  onClick={saveDraft}
                  disabled={saving}
                  className="px-5 py-2.5 bb-grad-pink text-white rounded-full text-sm font-bold bb-pill-shadow disabled:opacity-50"
                >
                  {saving ? 'Saving...' : draft.id ? 'Save Changes' : 'Create Template'}
                </button>
                <button
                  onClick={() => setDraft(null)}
                  className="px-5 py-2.5 bg-pink-100 hover:bg-pink-200 text-pink-600 rounded-full text-sm font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Existing templates */}
        <div>
          <h2 className="font-display text-2xl font-bold text-pink-600 mb-3 px-2">Your Templates</h2>
          {templates.length === 0 ? (
            <div className="bb-card p-7">
              <p className="text-sm text-pink-400 text-center font-bold">
                No custom templates yet. ✨
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              {templates.map(t => (
                <div key={t.id} className="bb-card p-5 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <span className="text-4xl">{t.icon}</span>
                    <div>
                      <p className="font-display text-lg font-bold text-pink-600">{t.name}</p>
                      <p className="text-xs text-pink-400 font-medium">
                        {t.fields?.length || 0} field{(t.fields?.length || 0) === 1 ? '' : 's'}
                        {t.hasTimer && ' · timer'}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => startEdit(t)}
                      className="px-3 py-1.5 bg-pink-50 hover:bg-pink-100 text-pink-600 rounded-full text-sm font-bold"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(t.id)}
                      className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-full text-sm font-bold"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
