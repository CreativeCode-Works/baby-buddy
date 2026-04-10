'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/AuthContext'
import {
  getOrCreateUserProfile,
  listMyFamilies,
  createNewFamily,
  findFamilyByCode,
  joinFamily,
  switchActiveFamily,
  getMyRole,
  Family,
  Role
} from '@/lib/family'
import FamilyCard from '@/components/family/FamilyCard'

export default function SettingsPage() {
  const router = useRouter()
  const { user, loading, signOut } = useAuth()
  const [activeFamilyId, setActiveFamilyId] = useState<string | null>(null)
  const [families, setFamilies] = useState<Family[]>([])
  const [roles, setRoles] = useState<Record<string, Role>>({})
  const [showCreate, setShowCreate] = useState(false)
  const [newFamilyName, setNewFamilyName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [joinMessage, setJoinMessage] = useState('')
  const [joining, setJoining] = useState(false)

  useEffect(() => {
    if (!loading && !user) router.push('/auth')
  }, [user, loading, router])

  const reload = useCallback(async () => {
    if (!user) return
    const profile = await getOrCreateUserProfile(
      user.uid,
      user.email || '',
      user.displayName || user.email || ''
    )
    setActiveFamilyId(profile.activeFamilyId)
    const fams = await listMyFamilies(user.uid)
    setFamilies(fams)
    const roleMap: Record<string, Role> = {}
    await Promise.all(fams.map(async f => {
      const r = await getMyRole(user.uid, f.id)
      if (r) roleMap[f.id] = r
    }))
    setRoles(roleMap)
  }, [user])

  useEffect(() => {
    reload()
  }, [reload])

  const handleCreateFamily = async () => {
    if (!user || !newFamilyName.trim()) return
    await createNewFamily(
      user.uid,
      user.email || '',
      user.displayName || user.email || '',
      newFamilyName.trim()
    )
    setNewFamilyName('')
    setShowCreate(false)
    reload()
  }

  const handleSwitch = async (familyId: string) => {
    if (!user) return
    await switchActiveFamily(user.uid, familyId)
    setActiveFamilyId(familyId)
  }

  const handleJoinByCode = async () => {
    if (!user || !joinCode.trim()) return
    setJoining(true)
    setJoinMessage('')
    try {
      const found = await findFamilyByCode(joinCode.trim())
      if (!found) {
        setJoinMessage('No family found with that code.')
        setJoining(false)
        return
      }
      await joinFamily(
        user.uid,
        found.id,
        user.email || '',
        user.displayName || user.email || '',
        'member'
      )
      setJoinCode('')
      setJoinMessage(`Joined ${found.name}!`)
      reload()
    } catch (e) {
      console.error(e)
      setJoinMessage('Failed to join family.')
    }
    setJoining(false)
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
          <button
            onClick={() => router.push('/dashboard')}
            className="text-pink-400 hover:text-pink-600 font-bold"
          >
            ← Back
          </button>
          <div className="h-8 w-px bg-pink-100" />
          <h1 className="font-display text-2xl font-bold text-pink-600">Settings</h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-pink-400 font-bold">{user.displayName || user.email}</span>
          <button onClick={() => signOut()} className="text-sm text-pink-300 hover:text-pink-500 font-bold">Sign Out</button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 mt-6 pb-12 space-y-5">
        {/* Profile */}
        <section className="bb-card p-7">
          <h2 className="font-display text-2xl font-bold text-pink-600 mb-3">Profile</h2>
          <p className="text-sm font-medium"><span className="text-pink-400">Name:</span> <span className="text-pink-900 font-bold ml-1">{user.displayName || 'Not set'}</span></p>
          <p className="text-sm font-medium mt-1"><span className="text-pink-400">Email:</span> <span className="text-pink-900 font-bold ml-1">{user.email}</span></p>
        </section>

        {/* Join by code */}
        <section className="bb-card p-7">
          <h2 className="font-display text-2xl font-bold text-pink-600 mb-1">Join a Family ✨</h2>
          <p className="text-sm text-pink-400 mb-4 font-medium">Enter a family code shared with you to join.</p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="ENTER FAMILY CODE"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && handleJoinByCode()}
              maxLength={6}
              className="flex-1 px-4 py-2.5 border-2 border-pink-200 bg-white rounded-2xl text-sm font-mono tracking-widest uppercase outline-none focus:ring-2 focus:ring-pink-400 text-pink-900 placeholder:text-pink-300"
            />
            <button
              onClick={handleJoinByCode}
              disabled={joining || joinCode.trim().length < 4}
              className="px-5 py-2.5 bb-grad-pink text-white rounded-full text-sm font-bold bb-pill-shadow disabled:opacity-50"
            >
              {joining ? 'Joining...' : 'Join'}
            </button>
          </div>
          {joinMessage && (
            <p className={`text-xs mt-2 font-bold ${joinMessage.includes('Failed') || joinMessage.includes('No family') ? 'text-red-500' : 'text-green-600'}`}>{joinMessage}</p>
          )}
        </section>

        {/* My Families */}
        <div>
          <div className="flex items-center justify-between mb-3 px-2">
            <h2 className="font-display text-2xl font-bold text-pink-600">My Families 💖</h2>
            <button
              onClick={() => setShowCreate(!showCreate)}
              className="text-sm font-bold text-pink-500 hover:text-pink-600"
            >
              + Create New Family
            </button>
          </div>

          {showCreate && (
            <div className="bb-card p-5 mb-4">
              <input
                type="text"
                placeholder="Family name"
                value={newFamilyName}
                onChange={(e) => setNewFamilyName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateFamily()}
                className="w-full px-4 py-2.5 border-2 border-pink-200 bg-white rounded-2xl text-sm outline-none focus:ring-2 focus:ring-pink-400 mb-3 text-pink-900 placeholder:text-pink-300 font-medium"
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  onClick={handleCreateFamily}
                  disabled={!newFamilyName.trim()}
                  className="px-5 py-2.5 bb-grad-pink text-white rounded-full text-sm font-bold disabled:opacity-50 bb-pill-shadow"
                >
                  Create
                </button>
                <button onClick={() => setShowCreate(false)} className="px-5 py-2.5 bg-pink-100 text-pink-600 rounded-full text-sm font-bold">Cancel</button>
              </div>
            </div>
          )}

          <div className="space-y-4">
            {families.map(f => (
              <FamilyCard
                key={f.id}
                family={f}
                user={user}
                isActive={f.id === activeFamilyId}
                myRole={roles[f.id] || 'member'}
                onSwitch={() => handleSwitch(f.id)}
                onChanged={reload}
              />
            ))}
            {families.length === 0 && (
              <p className="text-sm text-pink-400 text-center py-6 font-bold">You&apos;re not in any families yet. ✨</p>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
