'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/AuthContext'
import { db } from '@/lib/firebase'
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  Timestamp
} from 'firebase/firestore'
import { getOrCreateUserProfile, getFamilyInfo, listMyFamilies, switchActiveFamily, Family } from '@/lib/family'
import {
  ActivityTemplate,
  BUILT_IN_TEMPLATES,
  ONE_OFF_TEMPLATE,
  formatDuration,
  getTemplate,
  listCustomTemplates,
  customDocToTemplate
} from '@/lib/activities'
import ActivityModal from '@/components/activities/ActivityModal'
import ActivityDetailModal from '@/components/activities/ActivityDetailModal'

const VIEW_ALL = '__all__'

interface Child {
  id: string
  name: string
  birthDate: string
  familyId: string
}

interface Activity {
  id: string
  childId: string
  type: string
  userId: string
  userName?: string
  userEmail?: string
  startTime: Date
  endTime?: Date
  durationSeconds?: number
  notes?: string
  details?: Record<string, string | number>
  isActive?: boolean
}

export default function DashboardPage() {
  const router = useRouter()
  const { user, loading, signOut } = useAuth()
  const [familyId, setFamilyId] = useState<string | null>(null)
  const [familyName, setFamilyName] = useState<string>('')
  const [myFamilies, setMyFamilies] = useState<Family[]>([])
  const [children, setChildren] = useState<Child[]>([])
  const [activities, setActivities] = useState<Activity[]>([])
  const [selectedChild, setSelectedChild] = useState<string | null>(null)
  const [showAddChild, setShowAddChild] = useState(false)
  const [newChildName, setNewChildName] = useState('')
  const [newChildBirthDate, setNewChildBirthDate] = useState('')
  const [activeTemplate, setActiveTemplate] = useState<ActivityTemplate | null>(null)
  const [detailActivity, setDetailActivity] = useState<Activity | null>(null)
  const [now, setNow] = useState(Date.now())
  const [customTemplates, setCustomTemplates] = useState<ActivityTemplate[]>([])

  // Tick every second so running timers stay current
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (!loading && !user) {
      router.push('/auth')
    }
  }, [user, loading, router])

  // Load user's active family + family list for switcher
  useEffect(() => {
    if (!user) return
    const loadFamily = async () => {
      const profile = await getOrCreateUserProfile(
        user.uid,
        user.email || '',
        user.displayName || user.email || ''
      )
      setFamilyId(profile.activeFamilyId)
      if (profile.activeFamilyId) {
        const info = await getFamilyInfo(profile.activeFamilyId)
        setFamilyName(info?.familyName || '')
      }
      const fams = await listMyFamilies(user.uid)
      setMyFamilies(fams)
    }
    loadFamily()
  }, [user])

  // Load custom templates for the active family
  useEffect(() => {
    if (!familyId || familyId === VIEW_ALL) {
      setCustomTemplates([])
      return
    }
    listCustomTemplates(familyId)
      .then(docs => setCustomTemplates(docs.map(customDocToTemplate)))
      .catch(err => console.error('Error loading custom templates:', err))
  }, [familyId])

  const handleSwitchFamily = async (newFamilyId: string) => {
    if (!user) return
    setSelectedChild(null)
    if (newFamilyId === VIEW_ALL) {
      setFamilyId(VIEW_ALL)
      setFamilyName('All Families')
      return
    }
    await switchActiveFamily(user.uid, newFamilyId)
    setFamilyId(newFamilyId)
    const info = await getFamilyInfo(newFamilyId)
    setFamilyName(info?.familyName || '')
  }

  // Load children. When viewing a single family, query by familyId.
  // When viewing all families, query by `familyId in [...]` (Firestore allows up to 30).
  useEffect(() => {
    if (!user || !familyId) return

    if (familyId === VIEW_ALL) {
      const ids = myFamilies.map(f => f.id).slice(0, 30)
      if (ids.length === 0) {
        setChildren([])
        return
      }
      const q = query(collection(db, 'children'), where('familyId', 'in', ids))
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const childrenData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Child[]
        setChildren(childrenData)
        if (childrenData.length > 0 && !selectedChild) {
          setSelectedChild(childrenData[0].id)
        }
      }, (error) => console.error('Error loading children:', error))
      return unsubscribe
    }

    const q = query(collection(db, 'children'), where('familyId', '==', familyId))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const childrenData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Child[]
      setChildren(childrenData)
      if (childrenData.length > 0 && !selectedChild) {
        setSelectedChild(childrenData[0].id)
      }
    }, (error) => console.error('Error loading children:', error))
    return unsubscribe
  }, [user, familyId, myFamilies, selectedChild])

  // Load activities for selected child
  useEffect(() => {
    if (!user || !selectedChild) return
    const q = query(collection(db, 'activities'), where('childId', '==', selectedChild))
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => {
        const d = doc.data()
        return {
          id: doc.id,
          ...d,
          startTime: d.startTime?.toDate() || new Date(),
          endTime: d.endTime?.toDate()
        }
      }) as Activity[]
      data.sort((a, b) => b.startTime.getTime() - a.startTime.getTime())
      setActivities(data)
    }, (error) => console.error('Error loading activities:', error))
    return unsubscribe
  }, [user, selectedChild])

  const addChild = async () => {
    if (!user || !familyId || familyId === VIEW_ALL || !newChildName.trim()) return
    await addDoc(collection(db, 'children'), {
      userId: user.uid,
      familyId,
      name: newChildName.trim(),
      birthDate: newChildBirthDate || null,
      createdAt: Timestamp.now()
    })
    setNewChildName('')
    setNewChildBirthDate('')
    setShowAddChild(false)
  }

  const handleSaveActivity = async (
    template: ActivityTemplate,
    payload: {
      details: Record<string, string | number>
      notes: string
      startTimer: boolean
      startTime: Date
      endTime: Date | null
    }
  ) => {
    if (!user || !selectedChild) return
    // For All view, use the child's familyId; otherwise use the active familyId
    const child = children.find(c => c.id === selectedChild)
    const targetFamilyId = familyId === VIEW_ALL ? child?.familyId : familyId

    const startTs = Timestamp.fromDate(payload.startTime)
    const endTs = payload.endTime ? Timestamp.fromDate(payload.endTime) : null
    const durationSeconds = payload.endTime
      ? Math.max(0, Math.floor((payload.endTime.getTime() - payload.startTime.getTime()) / 1000))
      : null

    await addDoc(collection(db, 'activities'), {
      familyId: targetFamilyId,
      childId: selectedChild,
      type: template.id,
      userId: user.uid,
      userName: user.displayName || user.email || '',
      userEmail: user.email || '',
      startTime: startTs,
      endTime: payload.startTimer ? null : endTs,
      durationSeconds: payload.startTimer ? null : durationSeconds,
      details: payload.details,
      notes: payload.notes,
      isActive: payload.startTimer,
      createdAt: Timestamp.now()
    })
  }

  const stopTimer = async (activity: Activity) => {
    const end = new Date()
    const duration = Math.floor((end.getTime() - activity.startTime.getTime()) / 1000)
    await updateDoc(doc(db, 'activities', activity.id), {
      endTime: Timestamp.fromDate(end),
      durationSeconds: duration,
      isActive: false
    })
  }

  const deleteActivity = async (activityId: string) => {
    await deleteDoc(doc(db, 'activities', activityId))
  }

  const csvEscape = (v: unknown): string => {
    if (v == null) return ''
    const s = String(v)
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
    return s
  }

  const downloadCSV = () => {
    if (!selectedChild || activities.length === 0) return
    const child = children.find(c => c.id === selectedChild)
    const childName = child?.name || 'child'

    // Collect every detail key that appears anywhere
    const detailKeys = new Set<string>()
    activities.forEach(a => {
      if (a.details) Object.keys(a.details).forEach(k => detailKeys.add(k))
    })
    const detailCols = Array.from(detailKeys)

    const headers = [
      'Type',
      'Start',
      'End',
      'Duration (seconds)',
      'Notes',
      'Logged By',
      ...detailCols
    ]

    const rows = activities.map(a => {
      const tpl = getTemplate(a.type, customTemplates)
      return [
        tpl?.name || a.type,
        a.startTime.toISOString(),
        a.endTime ? a.endTime.toISOString() : '',
        a.durationSeconds ?? '',
        a.notes || '',
        a.userName || a.userEmail || '',
        ...detailCols.map(k => (a.details && a.details[k] != null ? a.details[k] : ''))
      ].map(csvEscape).join(',')
    })

    const csv = [headers.map(csvEscape).join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const stamp = new Date().toISOString().slice(0, 10)
    a.href = url
    a.download = `${childName.toLowerCase().replace(/\s+/g, '-')}-activities-${stamp}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const formatTime = (date: Date) =>
    date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

  const formatDateLabel = (date: Date) => {
    const today = new Date()
    if (date.toDateString() === today.toDateString()) return 'Today'
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  const activeTimers = activities.filter(a => a.isActive && !a.endTime)

  if (loading) {
    return (
      <div className="bb-bg flex items-center justify-center">
        <div className="text-center">
          <span className="text-5xl animate-bounce inline-block">👶</span>
          <p className="text-pink-400 mt-4 font-bold">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="bb-bg text-pink-900">
      <header className="bb-card mx-auto max-w-3xl mt-6 px-8 py-6 flex items-center justify-between">
        <div className="flex items-center gap-5">
          <img
            src="/baby-buddy-logo.png"
            alt="Baby Buddy"
            className="w-20 h-20 rounded-full object-cover bb-pill-shadow"
          />
          <div>
            <h1 className="font-display text-3xl font-bold text-pink-600 leading-tight">Baby Buddy</h1>
            <p className="text-sm text-pink-400 mt-0.5">Hi {user.displayName || user.email}! 👋</p>
          </div>
        </div>
        <nav className="flex items-center gap-5 text-base font-bold">
          <button
            onClick={() => router.push('/settings')}
            className="text-pink-500 hover:text-pink-600"
          >
            Settings
          </button>
          <button
            onClick={() => signOut()}
            className="text-pink-300 hover:text-pink-400"
          >
            Sign Out
          </button>
        </nav>
      </header>

      <main className="max-w-3xl mx-auto px-4 mt-6 pb-12 space-y-5">
        {/* Active Timers */}
        {activeTimers.length > 0 && (
          <div className="space-y-3">
            {activeTimers.map(timer => {
              const tpl = getTemplate(timer.type, customTemplates)
              const elapsed = Math.floor((now - timer.startTime.getTime()) / 1000)
              return (
                <div key={timer.id} className="rounded-3xl p-5 bg-gradient-to-r from-amber-100 to-orange-100 border-2 border-amber-200 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="text-4xl animate-pulse">{tpl?.icon || '⏱'}</div>
                    <div>
                      <p className="font-display text-lg font-bold text-amber-900">{tpl?.name || timer.type} in progress</p>
                      <p className="font-display text-3xl font-bold text-amber-600">{formatDuration(elapsed)}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => stopTimer(timer)}
                    className="px-5 py-3 bg-white text-amber-700 rounded-full text-sm font-bold bb-pill-shadow hover:scale-105 transition"
                  >
                    ■ Stop
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {/* Child Selector */}
        <section className="bb-card p-7">
          <div className="flex items-start justify-between mb-5 gap-3">
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-2xl font-bold text-pink-600">My Little Ones ✨</h2>
              {myFamilies.length > 1 ? (
                <select
                  value={familyId || ''}
                  onChange={(e) => handleSwitchFamily(e.target.value)}
                  className="mt-2 px-4 py-2 bg-pink-50 border-2 border-pink-200 text-pink-600 rounded-full text-sm font-bold outline-none focus:ring-2 focus:ring-pink-400 cursor-pointer"
                >
                  {myFamilies.map(f => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                  <option value={VIEW_ALL}>View all families</option>
                </select>
              ) : (
                familyName && <p className="text-sm text-pink-400 mt-0.5">{familyName}</p>
              )}
            </div>
            <button
              onClick={() => setShowAddChild(true)}
              disabled={familyId === VIEW_ALL}
              className="px-4 py-2 bb-grad-pink text-white rounded-full text-sm font-bold bb-pill-shadow disabled:opacity-40 disabled:cursor-not-allowed hover:scale-105 transition"
              title={familyId === VIEW_ALL ? 'Switch to a single family to add a child' : ''}
            >
              + Add
            </button>
          </div>

          {showAddChild && (
            <div className="mb-5 p-5 rounded-3xl bg-pink-50/60 border-2 border-pink-100">
              <input
                type="text"
                placeholder="Child's name"
                value={newChildName}
                onChange={(e) => setNewChildName(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-pink-200 bg-white rounded-2xl mb-3 outline-none focus:ring-2 focus:ring-pink-400 font-bold text-pink-900 placeholder:text-pink-300"
              />
              <input
                type="date"
                value={newChildBirthDate}
                onChange={(e) => setNewChildBirthDate(e.target.value)}
                className="w-full px-4 py-2.5 border-2 border-pink-200 bg-white rounded-2xl mb-3 outline-none focus:ring-2 focus:ring-pink-400 text-pink-900"
              />
              <div className="flex gap-2">
                <button
                  onClick={addChild}
                  className="px-5 py-2.5 bb-grad-pink text-white rounded-full text-sm font-bold bb-pill-shadow"
                >
                  Add
                </button>
                <button
                  onClick={() => setShowAddChild(false)}
                  className="px-5 py-2.5 bg-pink-100 text-pink-600 rounded-full text-sm font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {children.length === 0 ? (
            <p className="text-pink-400 text-sm font-bold">No children added yet. Add your first one to start tracking! 🌸</p>
          ) : (
            <div className="flex gap-3 flex-wrap">
              {children.map((child) => {
                const childFamily = myFamilies.find(f => f.id === child.familyId)
                const isSelected = selectedChild === child.id
                return (
                  <button
                    key={child.id}
                    onClick={() => setSelectedChild(child.id)}
                    className={`px-6 py-3 rounded-full text-sm font-bold transition flex items-center gap-2 ${
                      isSelected
                        ? 'bb-grad-pink text-white bb-pill-shadow'
                        : 'bg-pink-50 text-pink-500 hover:bg-pink-100'
                    }`}
                  >
                    <span className="text-lg">🧸</span>
                    {child.name}
                    {familyId === VIEW_ALL && childFamily && (
                      <span className={`text-xs font-normal ${isSelected ? 'text-pink-100' : 'text-pink-300'}`}>
                        · {childFamily.name}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </section>

        {/* Quick Log */}
        {selectedChild && (
          <section className="bb-card p-7">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl font-bold text-pink-600">Quick Log 💖</h2>
              <button
                onClick={() => setActiveTemplate(ONE_OFF_TEMPLATE)}
                className="text-sm font-bold text-pink-500 hover:text-pink-600"
              >
                + Surprise!
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[...BUILT_IN_TEMPLATES, ...customTemplates].map(tpl => (
                <button
                  key={tpl.id}
                  onClick={() => setActiveTemplate(tpl)}
                  className={`flex flex-col items-center gap-3 p-5 rounded-3xl ${tpl.bg} ${tpl.hoverBg} hover:scale-105 transition transform`}
                >
                  <div className="text-5xl">{tpl.icon}</div>
                  <span className={`text-sm font-bold ${tpl.text}`}>{tpl.name}</span>
                </button>
              ))}
            </div>
            <div className="mt-4 text-right">
              <button
                onClick={() => router.push('/templates')}
                className="text-xs font-bold text-pink-300 hover:text-pink-500"
              >
                Manage templates →
              </button>
            </div>
          </section>
        )}

        {/* Recent Activities */}
        {selectedChild && (
          <section className="bb-card p-7">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl font-bold text-pink-600">Today 🌷</h2>
              {activities.length > 0 && (
                <button
                  onClick={downloadCSV}
                  className="text-sm font-bold text-pink-500 hover:text-pink-600"
                >
                  ↓ Export
                </button>
              )}
            </div>
            {activities.length === 0 ? (
              <p className="text-pink-400 text-sm text-center py-8 font-bold">
                No activities logged yet. Use the quick log buttons above! ✨
              </p>
            ) : (
              <div className="space-y-3">
                {activities.map((activity) => {
                  const tpl = getTemplate(activity.type, customTemplates)
                  return (
                    <button
                      key={activity.id}
                      onClick={() => setDetailActivity(activity)}
                      className="w-full flex items-center gap-4 p-4 rounded-2xl bg-gradient-to-r from-pink-50/60 to-transparent hover:from-pink-100/60 cursor-pointer text-left transition"
                    >
                      <div className="text-3xl flex-shrink-0">{tpl?.icon || '📝'}</div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-pink-900">
                          {tpl?.name || activity.type}
                          {activity.isActive && (
                            <span className="ml-2 text-xs text-amber-600 font-bold">● running</span>
                          )}
                        </p>
                        <p className="text-xs text-pink-400">
                          {activity.userName && <span>{activity.userName}</span>}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-display text-sm font-bold text-pink-600">{formatTime(activity.startTime)}</p>
                        <p className="text-xs text-pink-400">
                          {formatDateLabel(activity.startTime)}
                          {activity.durationSeconds != null && activity.durationSeconds > 0 && (
                            <span> · {formatDuration(activity.durationSeconds)}</span>
                          )}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {activeTemplate && (
        <ActivityModal
          template={activeTemplate}
          onSave={(payload) => handleSaveActivity(activeTemplate, payload)}
          onClose={() => setActiveTemplate(null)}
        />
      )}

      {detailActivity && (
        <ActivityDetailModal
          activity={detailActivity}
          onClose={() => setDetailActivity(null)}
          onDelete={() => deleteActivity(detailActivity.id)}
        />
      )}
    </div>
  )
}
