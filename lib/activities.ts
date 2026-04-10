// Built-in activity templates and helpers.
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  Timestamp
} from 'firebase/firestore'
import { db } from './firebase'

export type FieldType = 'text' | 'number' | 'select' | 'textarea'

export interface TemplateField {
  key: string
  label: string
  type: FieldType
  options?: string[]
  unit?: string
  required?: boolean
}

export interface ActivityTemplate {
  id: string
  name: string
  icon: string
  // Tailwind color tokens for the quick-log card
  bg: string
  hoverBg: string
  text: string
  hasTimer: boolean
  fields: TemplateField[]
}

export const BUILT_IN_TEMPLATES: ActivityTemplate[] = [
  {
    id: 'feeding',
    name: 'Feeding',
    icon: '🍼',
    bg: 'bg-orange-50',
    hoverBg: 'hover:bg-orange-100',
    text: 'text-orange-700',
    hasTimer: true,
    fields: [
      {
        key: 'method',
        label: 'Method',
        type: 'select',
        options: ['Bottle', 'Breast - Left', 'Breast - Right', 'Solids']
      },
      { key: 'amount', label: 'Amount', type: 'number', unit: 'oz' }
    ]
  },
  {
    id: 'sleep',
    name: 'Sleep',
    icon: '😴',
    bg: 'bg-purple-50',
    hoverBg: 'hover:bg-purple-100',
    text: 'text-purple-700',
    hasTimer: true,
    fields: [
      {
        key: 'location',
        label: 'Where',
        type: 'select',
        options: ['Crib', 'Bassinet', 'Stroller', 'Car Seat', 'Held']
      }
    ]
  },
  {
    id: 'diaper',
    name: 'Diaper',
    icon: '👶',
    bg: 'bg-green-50',
    hoverBg: 'hover:bg-green-100',
    text: 'text-green-700',
    hasTimer: false,
    fields: [
      {
        key: 'kind',
        label: 'Type',
        type: 'select',
        options: ['Wet', 'Dirty', 'Both'],
        required: true
      }
    ]
  },
  {
    id: 'tummytime',
    name: 'Tummy Time',
    icon: '🎯',
    bg: 'bg-blue-50',
    hoverBg: 'hover:bg-blue-100',
    text: 'text-blue-700',
    hasTimer: true,
    fields: []
  }
]

export const ONE_OFF_TEMPLATE: ActivityTemplate = {
  id: 'oneoff',
  name: 'One-off Event',
  icon: '📝',
  bg: 'bg-gray-50',
  hoverBg: 'hover:bg-gray-100',
  text: 'text-gray-700',
  hasTimer: false,
  fields: [
    { key: 'title', label: 'Title', type: 'text', required: true }
  ]
}

export function getTemplate(id: string, customTemplates: ActivityTemplate[] = []): ActivityTemplate | undefined {
  if (id === 'oneoff') return ONE_OFF_TEMPLATE
  return BUILT_IN_TEMPLATES.find(t => t.id === id) || customTemplates.find(t => t.id === id)
}

// Custom templates stored in Firestore (per family)
export interface CustomTemplateDoc {
  id: string
  familyId: string
  name: string
  icon: string
  hasTimer: boolean
  fields: TemplateField[]
  createdBy: string
}

const PALETTE = [
  { bg: 'bg-pink-50', hoverBg: 'hover:bg-pink-100', text: 'text-pink-700' },
  { bg: 'bg-cyan-50', hoverBg: 'hover:bg-cyan-100', text: 'text-cyan-700' },
  { bg: 'bg-amber-50', hoverBg: 'hover:bg-amber-100', text: 'text-amber-700' },
  { bg: 'bg-emerald-50', hoverBg: 'hover:bg-emerald-100', text: 'text-emerald-700' },
  { bg: 'bg-violet-50', hoverBg: 'hover:bg-violet-100', text: 'text-violet-700' },
  { bg: 'bg-rose-50', hoverBg: 'hover:bg-rose-100', text: 'text-rose-700' }
]

function colorFor(id: string) {
  let hash = 0
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) & 0xffffffff
  return PALETTE[Math.abs(hash) % PALETTE.length]
}

export function customDocToTemplate(d: CustomTemplateDoc): ActivityTemplate {
  const c = colorFor(d.id)
  return {
    id: d.id,
    name: d.name,
    icon: d.icon || '📝',
    bg: c.bg,
    hoverBg: c.hoverBg,
    text: c.text,
    hasTimer: d.hasTimer,
    fields: d.fields || []
  }
}

export async function listCustomTemplates(familyId: string): Promise<CustomTemplateDoc[]> {
  const q = query(collection(db, 'templates'), where('familyId', '==', familyId))
  const snap = await getDocs(q)
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as CustomTemplateDoc))
}

export async function createCustomTemplate(
  familyId: string,
  createdBy: string,
  data: { name: string; icon: string; hasTimer: boolean; fields: TemplateField[] }
): Promise<string> {
  const ref = await addDoc(collection(db, 'templates'), {
    ...data,
    familyId,
    createdBy,
    createdAt: Timestamp.now()
  })
  return ref.id
}

export async function updateCustomTemplate(
  id: string,
  data: { name: string; icon: string; hasTimer: boolean; fields: TemplateField[] }
): Promise<void> {
  await updateDoc(doc(db, 'templates', id), data)
}

export async function deleteCustomTemplate(id: string): Promise<void> {
  await deleteDoc(doc(db, 'templates', id))
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  const mins = Math.floor(seconds / 60)
  const hours = Math.floor(mins / 60)
  const remMins = mins % 60
  if (hours > 0) return `${hours}h ${remMins}m`
  return `${mins}m`
}
