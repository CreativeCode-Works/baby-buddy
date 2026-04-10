'use client'

import { useEffect, useState } from 'react'
import { User } from 'firebase/auth'
import { db } from '@/lib/firebase'
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  Timestamp
} from 'firebase/firestore'
import {
  Family,
  FamilyMember,
  Role,
  changeRole,
  getFamilyMembers,
  leaveFamily,
  removeMember,
  renameFamily,
  switchActiveFamily,
  transferOwnership
} from '@/lib/family'

interface Invite {
  id: string
  email: string
  status: 'pending' | 'accepted' | 'declined'
  emailSent: boolean
  invitedBy: string
  createdAt: Date
}

interface Props {
  family: Family
  user: User
  isActive: boolean
  myRole: Role
  onSwitch: () => void
  onChanged: () => void
}

const ROLE_BADGE: Record<Role, string> = {
  owner: 'bg-amber-100 text-amber-700',
  admin: 'bg-sky-100 text-sky-700',
  member: 'bg-pink-100 text-pink-600'
}

export default function FamilyCard({ family, user, isActive, myRole, onSwitch, onChanged }: Props) {
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [invites, setInvites] = useState<Invite[]>([])
  const [editingName, setEditingName] = useState(false)
  const [draftName, setDraftName] = useState(family.name)
  const [inviteEmail, setInviteEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')

  const isOwner = myRole === 'owner'
  const canManage = myRole === 'owner' || myRole === 'admin'

  const loadMembers = async () => {
    const m = await getFamilyMembers(family.id)
    setMembers(m)
  }

  useEffect(() => {
    loadMembers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [family.id])

  useEffect(() => {
    const q = query(collection(db, 'invites'), where('familyId', '==', family.id))
    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map(d => ({
        id: d.id,
        ...d.data(),
        createdAt: d.data().createdAt?.toDate() || new Date()
      })) as Invite[]
      data.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      setInvites(data)
    }, (err) => console.error(err))
    return unsub
  }, [family.id])

  const handleRename = async () => {
    if (!draftName.trim()) return
    await renameFamily(family.id, draftName.trim())
    setEditingName(false)
    onChanged()
  }

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(family.code)
      setMessage('Code copied!')
      setTimeout(() => setMessage(''), 2000)
    } catch {}
  }

  const handleSendInvite = async () => {
    if (!inviteEmail.trim()) return
    setSending(true)
    setMessage('')
    try {
      // Check duplicate
      const existingQ = query(
        collection(db, 'invites'),
        where('familyId', '==', family.id),
        where('email', '==', inviteEmail.toLowerCase())
      )
      const existing = await getDocs(existingQ)
      if (!existing.empty) {
        setMessage('Already invited.')
        setSending(false)
        return
      }

      const inviteDoc = await addDoc(collection(db, 'invites'), {
        familyId: family.id,
        email: inviteEmail.toLowerCase(),
        invitedBy: user.email,
        invitedByName: user.displayName || user.email,
        invitedByUid: user.uid,
        status: 'pending',
        emailSent: false,
        createdAt: Timestamp.now()
      })

      const res = await fetch('/api/send-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: inviteEmail.toLowerCase(),
          inviterName: user.displayName || user.email,
          inviterEmail: user.email,
          inviteId: inviteDoc.id,
          familyId: family.id,
          familyName: family.name
        })
      })
      const result = await res.json()
      if (result.emailSent) {
        await updateDoc(doc(db, 'invites', inviteDoc.id), { emailSent: true })
      }
      setInviteEmail('')
      setMessage(result.emailSent ? 'Invite sent!' : 'Invite saved (email pending).')
    } catch (e) {
      console.error(e)
      setMessage('Failed to send invite.')
    }
    setSending(false)
  }

  const cancelInvite = async (id: string) => {
    await deleteDoc(doc(db, 'invites', id))
  }

  const handleMakeAdmin = async (uid: string) => {
    await changeRole(family.id, uid, 'admin')
    loadMembers()
  }
  const handleMakeMember = async (uid: string) => {
    await changeRole(family.id, uid, 'member')
    loadMembers()
  }
  const handleRemove = async (uid: string) => {
    if (!confirm('Remove this member from the family?')) return
    await removeMember(family.id, uid)
    loadMembers()
  }
  const handleTransfer = async (uid: string) => {
    if (!confirm('Transfer ownership? You will become an admin.')) return
    await transferOwnership(family.id, user.uid, uid)
    loadMembers()
    onChanged()
  }
  const handleLeave = async () => {
    if (!confirm(`Leave ${family.name}?`)) return
    try {
      await leaveFamily(user.uid, family.id)
      onChanged()
    } catch (e) {
      alert((e as Error).message)
    }
  }

  return (
    <div className={`bb-card p-6 ${isActive ? 'ring-4 ring-pink-200' : ''}`}>
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          {editingName ? (
            <div className="flex gap-2">
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                className="flex-1 px-3 py-1.5 border-2 border-pink-200 bg-white rounded-2xl text-sm outline-none focus:ring-2 focus:ring-pink-400 text-pink-900 font-bold"
                autoFocus
              />
              <button onClick={handleRename} className="px-4 py-1.5 bb-grad-pink text-white rounded-full text-sm font-bold bb-pill-shadow">Save</button>
              <button onClick={() => { setEditingName(false); setDraftName(family.name) }} className="px-4 py-1.5 bg-pink-100 text-pink-600 rounded-full text-sm font-bold">Cancel</button>
            </div>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-xl font-bold text-pink-600">{family.name}</h3>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${ROLE_BADGE[myRole]}`}>{myRole}</span>
              {isActive && <span className="px-2.5 py-0.5 bg-pink-100 text-pink-600 rounded-full text-xs font-bold">Active</span>}
              {isOwner && (
                <button onClick={() => setEditingName(true)} className="text-xs text-pink-500 hover:text-pink-600 font-bold">Edit</button>
              )}
            </div>
          )}
        </div>
        {!isActive && (
          <button
            onClick={onSwitch}
            className="px-4 py-1.5 bg-pink-50 hover:bg-pink-100 text-pink-600 rounded-full text-xs font-bold"
          >
            Switch to
          </button>
        )}
      </div>

      {/* Family code */}
      <div className="mb-4">
        <label className="block text-xs text-pink-400 font-bold mb-1">Family code</label>
        <div className="flex gap-2">
          <div className="flex-1 px-3 py-2 bg-pink-50 border-2 border-pink-200 rounded-2xl font-mono text-sm tracking-widest text-pink-600 text-center font-bold">
            {family.code}
          </div>
          <button onClick={handleCopyCode} className="px-4 py-2 bg-pink-100 hover:bg-pink-200 text-pink-600 rounded-full text-xs font-bold">Copy</button>
        </div>
      </div>

      {/* Members */}
      <div className="mb-4">
        <label className="block text-xs text-pink-400 font-bold mb-2">Members ({members.length})</label>
        <div className="space-y-2">
          {members.map(m => (
            <div key={m.uid} className="flex items-center justify-between p-3 bg-pink-50/60 rounded-2xl gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold text-pink-900 truncate">
                    {m.displayName || m.email}
                    {m.uid === user.uid && <span className="text-pink-400 ml-1 font-medium">(you)</span>}
                  </p>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${ROLE_BADGE[m.role]}`}>{m.role}</span>
                </div>
                <p className="text-xs text-pink-400 truncate font-medium">{m.email}</p>
              </div>
              {isOwner && m.uid !== user.uid && (
                <div className="flex gap-1 flex-wrap justify-end">
                  {m.role === 'member' && (
                    <button onClick={() => handleMakeAdmin(m.uid)} className="text-xs px-2.5 py-1 bg-sky-100 hover:bg-sky-200 text-sky-700 rounded-full font-bold">Make admin</button>
                  )}
                  {m.role === 'admin' && (
                    <button onClick={() => handleMakeMember(m.uid)} className="text-xs px-2.5 py-1 bg-pink-100 hover:bg-pink-200 text-pink-600 rounded-full font-bold">Demote</button>
                  )}
                  {(m.role === 'admin' || m.role === 'member') && (
                    <button onClick={() => handleTransfer(m.uid)} className="text-xs px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-700 rounded-full font-bold">Make owner</button>
                  )}
                  <button onClick={() => handleRemove(m.uid)} className="text-xs px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-full font-bold">Remove</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Invite */}
      {canManage && (
        <div className="mb-4">
          <label className="block text-xs text-pink-400 font-bold mb-1">Invite by email</label>
          <div className="flex gap-2">
            <input
              type="email"
              placeholder="email@example.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendInvite()}
              className="flex-1 px-3 py-2 border-2 border-pink-200 bg-white rounded-2xl text-sm outline-none focus:ring-2 focus:ring-pink-400 text-pink-900 placeholder:text-pink-300"
            />
            <button
              onClick={handleSendInvite}
              disabled={sending || !inviteEmail.trim()}
              className="px-4 py-2 bb-grad-pink text-white rounded-full text-sm font-bold bb-pill-shadow disabled:opacity-50"
            >
              {sending ? '...' : 'Send'}
            </button>
          </div>
          {message && (
            <p className={`text-xs mt-1 font-bold ${message.includes('Failed') || message.includes('Already') ? 'text-red-500' : 'text-green-600'}`}>{message}</p>
          )}
        </div>
      )}

      {/* Sent Invites */}
      {invites.length > 0 && (
        <div className="mb-4">
          <label className="block text-xs text-pink-400 font-bold mb-2">Sent invites</label>
          <div className="space-y-1">
            {invites.map(inv => (
              <div key={inv.id} className="flex items-center justify-between text-sm p-3 bg-pink-50/60 rounded-2xl">
                <div className="flex-1 min-w-0">
                  <p className="text-pink-900 truncate font-bold">{inv.email}</p>
                  <p className="text-xs text-pink-400 font-medium">
                    {inv.createdAt.toLocaleDateString()} {inv.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    inv.status === 'accepted' ? 'bg-green-100 text-green-700'
                    : inv.status === 'declined' ? 'bg-red-100 text-red-700'
                    : 'bg-amber-100 text-amber-700'
                  }`}>{inv.status}</span>
                  {inv.status === 'pending' && canManage && (
                    <button onClick={() => cancelInvite(inv.id)} className="text-xs text-red-500 hover:text-red-600 font-bold">Cancel</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Leave family */}
      {!isOwner && (
        <button
          onClick={handleLeave}
          className="text-xs text-red-500 hover:text-red-600 font-bold"
        >
          Leave family
        </button>
      )}
    </div>
  )
}
