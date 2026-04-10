'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/lib/AuthContext'
import { db, auth } from '@/lib/firebase'
import { doc, getDoc, updateDoc, Timestamp } from 'firebase/firestore'
import { getOrCreateUserProfile, getFamilyIdForUser, joinFamily } from '@/lib/family'

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <span className="text-5xl animate-bounce inline-block">👶</span>
          <p className="text-gray-500 mt-4">Loading...</p>
        </div>
      </div>
    }>
      <AcceptInviteInner />
    </Suspense>
  )
}

function AcceptInviteInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { signUp, signIn, signOut, user } = useAuth()

  const inviteId = searchParams.get('inviteId') || ''
  const emailParam = searchParams.get('email') || ''

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'signup' | 'signin'>('signup')
  const [inviterName, setInviterName] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')

  // Verify invite on mount
  useEffect(() => {
    async function verify() {
      if (!inviteId || !emailParam) {
        setError('Invalid invite link.')
        setLoading(false)
        return
      }

      try {
        const inviteSnap = await getDoc(doc(db, 'invites', inviteId))
        if (!inviteSnap.exists()) {
          setError('This invite no longer exists.')
          setLoading(false)
          return
        }

        const data = inviteSnap.data()
        if (data.email !== emailParam.toLowerCase()) {
          setError('Invite email mismatch.')
          setLoading(false)
          return
        }
        if (data.status !== 'pending') {
          setError('This invite has already been used.')
          setLoading(false)
          return
        }

        setInviterName(data.invitedByName || data.invitedBy || 'Someone')
        setLoading(false)
      } catch (e) {
        console.error(e)
        setError('Failed to load invite.')
        setLoading(false)
      }
    }
    verify()
  }, [inviteId, emailParam])

  const acceptInvite = async () => {
    // Re-read the invite (we need familyId / invitedByUid)
    const inviteSnap = await getDoc(doc(db, 'invites', inviteId))
    const inviteData = inviteSnap.data() || {}
    const invitedByUid = inviteData.invitedByUid as string | undefined

    // Prefer explicit familyId on the invite (new invites carry it). Fall back
    // to looking up the inviter's active family for older invites.
    let targetFamilyId = (inviteData.familyId as string | undefined) || null
    if (!targetFamilyId && invitedByUid) {
      targetFamilyId = await getFamilyIdForUser(invitedByUid)
    }

    const currentUser = auth.currentUser
    if (!currentUser || !targetFamilyId) {
      // Still mark accepted to clear it from the inviter's list
      await updateDoc(doc(db, 'invites', inviteId), {
        status: 'accepted',
        acceptedAt: Timestamp.now()
      })
      return
    }

    // Make sure the invitee has a profile, then add them to the inviter's family
    await getOrCreateUserProfile(
      currentUser.uid,
      currentUser.email || emailParam,
      currentUser.displayName || name || emailParam
    )
    await joinFamily(
      currentUser.uid,
      targetFamilyId,
      currentUser.email || emailParam,
      currentUser.displayName || name || emailParam,
      'member'
    )

    await updateDoc(doc(db, 'invites', inviteId), {
      status: 'accepted',
      acceptedAt: Timestamp.now()
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      // If a different user is signed in, sign them out first
      if (user && user.email !== emailParam) {
        await signOut()
      }

      if (mode === 'signup') {
        try {
          await signUp(emailParam, password, name)
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : ''
          if (msg.includes('email-already-in-use')) {
            setMode('signin')
            setError('An account with this email already exists. Sign in to accept the invite.')
            setSubmitting(false)
            return
          }
          throw err
        }
      } else {
        await signIn(emailParam, password)
      }

      await acceptInvite()
      router.push('/dashboard')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An error occurred'
      setError(message.replace('Firebase: ', '').replace(/\(auth\/.*\)/, '').trim())
      setSubmitting(false)
    }
  }

  const inputCls = "w-full px-4 py-2.5 border-2 border-pink-200 bg-white rounded-2xl outline-none focus:ring-2 focus:ring-pink-400 text-pink-900 placeholder:text-pink-300 font-medium"

  if (loading) {
    return (
      <div className="bb-bg flex items-center justify-center">
        <div className="text-center">
          <span className="text-5xl animate-bounce inline-block">👶</span>
          <p className="text-pink-400 mt-4 font-bold">Loading invite...</p>
        </div>
      </div>
    )
  }

  if (error && !inviterName) {
    return (
      <div className="bb-bg flex items-center justify-center p-4">
        <div className="bb-card w-full max-w-md p-8 text-center">
          <span className="text-5xl">⚠️</span>
          <h1 className="font-display text-2xl font-bold text-pink-600 mt-3">Invite Problem</h1>
          <p className="text-pink-400 mt-3 font-medium">{error}</p>
          <button
            onClick={() => router.push('/auth')}
            className="mt-6 px-6 py-3 bb-grad-pink text-white rounded-full font-bold bb-pill-shadow"
          >
            Go to Sign In
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="bb-bg flex items-center justify-center p-4">
      <div className="bb-card w-full max-w-md p-8">
        <div className="text-center mb-6">
          <img
            src="/baby-buddy-logo.png"
            alt="Baby Buddy"
            className="w-24 h-24 rounded-full object-cover mx-auto bb-pill-shadow"
          />
          <h1 className="font-display text-3xl font-bold text-pink-600 mt-4">Baby Buddy</h1>
          <p className="text-pink-700 mt-3 font-medium">
            <strong className="text-pink-600">{inviterName}</strong> invited you to join their family! 💖
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border-2 border-red-200 text-red-600 rounded-2xl text-sm font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-pink-700 mb-1.5">Email</label>
            <input
              type="email"
              value={emailParam}
              readOnly
              className="w-full px-4 py-2.5 border-2 border-pink-100 bg-pink-50 rounded-2xl text-pink-400 font-medium"
            />
          </div>

          {mode === 'signup' && (
            <div>
              <label className="block text-sm font-bold text-pink-700 mb-1.5">Your Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className={inputCls}
                placeholder="Your name"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-pink-700 mb-1.5">
              {mode === 'signup' ? 'Set a Password' : 'Password'}
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className={inputCls}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bb-grad-pink text-white rounded-full font-bold disabled:opacity-50 disabled:cursor-not-allowed bb-pill-shadow hover:scale-[1.02] transition transform"
          >
            {submitting ? 'Please wait...' : mode === 'signup' ? 'Join Family' : 'Sign In & Join'}
          </button>
        </form>
      </div>
    </div>
  )
}
