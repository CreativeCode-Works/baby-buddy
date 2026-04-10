import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  arrayUnion,
  arrayRemove,
  Timestamp
} from 'firebase/firestore'
import { db } from './firebase'

export type Role = 'owner' | 'admin' | 'member'

export interface Family {
  id: string
  name: string
  code: string
  ownerId: string
}

export interface FamilyMember {
  uid: string
  email: string
  displayName: string
  role: Role
}

export interface UserProfile {
  uid: string
  email: string
  displayName: string
  activeFamilyId: string | null
  familyIds: string[]
}

// Generate a 6-char shareable code (uppercase alphanumeric, no ambiguous chars)
export function generateFamilyCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

// Internal: actually create a family + owner membership
async function createFamilyDoc(
  familyId: string,
  name: string,
  code: string,
  ownerUid: string,
  ownerEmail: string,
  ownerName: string
) {
  await setDoc(doc(db, 'families', familyId), {
    id: familyId,
    name,
    code,
    ownerId: ownerUid,
    createdAt: Timestamp.now()
  })
  await setDoc(doc(db, 'families', familyId, 'members', ownerUid), {
    uid: ownerUid,
    email: ownerEmail,
    displayName: ownerName,
    role: 'owner' as Role,
    joinedAt: Timestamp.now()
  })
}

// Ensure a user profile exists. Migrates legacy profiles, creates new ones with a fresh family.
export async function getOrCreateUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfile> {
  const ref = doc(db, 'users', uid)
  const snap = await getDoc(ref)

  if (snap.exists()) {
    const data = snap.data() as Partial<UserProfile> & {
      familyId?: string
      familyName?: string
      familyCode?: string
    }

    // Already migrated to the new schema
    if (data.activeFamilyId && Array.isArray(data.familyIds)) {
      return {
        uid,
        email: data.email || email,
        displayName: data.displayName || displayName,
        activeFamilyId: data.activeFamilyId,
        familyIds: data.familyIds
      }
    }

    // Legacy schema → migrate
    const legacyFamilyId = data.familyId || uid
    const legacyName = data.familyName || `${displayName || email}'s Family`
    const legacyCode = data.familyCode || generateFamilyCode()

    // Create the family doc if it doesn't exist yet (first migrator wins)
    const familySnap = await getDoc(doc(db, 'families', legacyFamilyId))
    if (!familySnap.exists()) {
      await createFamilyDoc(
        legacyFamilyId,
        legacyName,
        legacyCode,
        legacyFamilyId, // owner's uid == legacy familyId
        // We don't necessarily know the owner's email/name if a non-owner migrates first.
        // Use the current user's info as a placeholder; the owner will overwrite when they log in.
        legacyFamilyId === uid ? email : '',
        legacyFamilyId === uid ? displayName : ''
      )
    }

    // Make sure this user has a member doc in the legacy family
    const memberSnap = await getDoc(doc(db, 'families', legacyFamilyId, 'members', uid))
    if (!memberSnap.exists()) {
      await setDoc(doc(db, 'families', legacyFamilyId, 'members', uid), {
        uid,
        email,
        displayName,
        role: legacyFamilyId === uid ? 'owner' : 'member',
        joinedAt: Timestamp.now()
      })
    }

    // Update user doc with new schema fields
    await updateDoc(ref, {
      activeFamilyId: legacyFamilyId,
      familyIds: [legacyFamilyId],
      email,
      displayName
    })

    return {
      uid,
      email,
      displayName,
      activeFamilyId: legacyFamilyId,
      familyIds: [legacyFamilyId]
    }
  }

  // Brand new user — create them and their first family
  const newFamilyId = uid
  await createFamilyDoc(
    newFamilyId,
    `${displayName || email}'s Family`,
    generateFamilyCode(),
    uid,
    email,
    displayName
  )
  await setDoc(ref, {
    uid,
    email,
    displayName,
    activeFamilyId: newFamilyId,
    familyIds: [newFamilyId],
    createdAt: Timestamp.now()
  })

  return {
    uid,
    email,
    displayName,
    activeFamilyId: newFamilyId,
    familyIds: [newFamilyId]
  }
}

// Create a brand-new family owned by this user, and switch them into it.
export async function createNewFamily(
  uid: string,
  email: string,
  displayName: string,
  name: string
): Promise<string> {
  const newRef = doc(collection(db, 'families'))
  const familyId = newRef.id
  await createFamilyDoc(familyId, name, generateFamilyCode(), uid, email, displayName)
  await updateDoc(doc(db, 'users', uid), {
    familyIds: arrayUnion(familyId),
    activeFamilyId: familyId
  })
  return familyId
}

// List all families this user belongs to
export async function listMyFamilies(uid: string): Promise<Family[]> {
  const userSnap = await getDoc(doc(db, 'users', uid))
  if (!userSnap.exists()) return []
  const familyIds: string[] = userSnap.data().familyIds || []
  const results = await Promise.all(
    familyIds.map(async fid => {
      const fSnap = await getDoc(doc(db, 'families', fid))
      if (!fSnap.exists()) return null
      const d = fSnap.data()
      return { id: fid, name: d.name, code: d.code, ownerId: d.ownerId } as Family
    })
  )
  return results.filter((f): f is Family => f !== null)
}

export async function getFamilyMembers(familyId: string): Promise<FamilyMember[]> {
  const snap = await getDocs(collection(db, 'families', familyId, 'members'))
  return snap.docs.map(d => ({
    uid: d.id,
    email: d.data().email,
    displayName: d.data().displayName,
    role: d.data().role
  }))
}

export async function getMyRole(uid: string, familyId: string): Promise<Role | null> {
  const snap = await getDoc(doc(db, 'families', familyId, 'members', uid))
  return snap.exists() ? (snap.data().role as Role) : null
}

export async function switchActiveFamily(uid: string, familyId: string): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { activeFamilyId: familyId })
}

// Look up a family by code
export async function findFamilyByCode(code: string): Promise<Family | null> {
  const q = query(collection(db, 'families'), where('code', '==', code.toUpperCase()))
  const snap = await getDocs(q)
  if (snap.empty) return null
  const d = snap.docs[0]
  return { id: d.id, name: d.data().name, code: d.data().code, ownerId: d.data().ownerId }
}

// Add a user as a member of an existing family (used by code-join and invite-accept)
export async function joinFamily(
  uid: string,
  familyId: string,
  email: string,
  displayName: string,
  role: Role = 'member'
): Promise<void> {
  await setDoc(doc(db, 'families', familyId, 'members', uid), {
    uid,
    email,
    displayName,
    role,
    joinedAt: Timestamp.now()
  })
  await updateDoc(doc(db, 'users', uid), {
    familyIds: arrayUnion(familyId),
    activeFamilyId: familyId
  })
}

export async function leaveFamily(uid: string, familyId: string): Promise<void> {
  const memberSnap = await getDoc(doc(db, 'families', familyId, 'members', uid))
  if (memberSnap.exists() && memberSnap.data().role === 'owner') {
    throw new Error('Transfer ownership before leaving this family.')
  }
  await deleteDoc(doc(db, 'families', familyId, 'members', uid))
  await updateDoc(doc(db, 'users', uid), { familyIds: arrayRemove(familyId) })

  const userSnap = await getDoc(doc(db, 'users', uid))
  if (userSnap.exists() && userSnap.data().activeFamilyId === familyId) {
    const remaining: string[] = (userSnap.data().familyIds || []).filter((f: string) => f !== familyId)
    await updateDoc(doc(db, 'users', uid), { activeFamilyId: remaining[0] || null })
  }
}

export async function removeMember(familyId: string, uid: string): Promise<void> {
  await deleteDoc(doc(db, 'families', familyId, 'members', uid))
  await updateDoc(doc(db, 'users', uid), { familyIds: arrayRemove(familyId) })
}

export async function changeRole(familyId: string, uid: string, newRole: 'admin' | 'member'): Promise<void> {
  await updateDoc(doc(db, 'families', familyId, 'members', uid), { role: newRole })
}

export async function transferOwnership(
  familyId: string,
  fromUid: string,
  toUid: string
): Promise<void> {
  await updateDoc(doc(db, 'families', familyId, 'members', fromUid), { role: 'admin' })
  await updateDoc(doc(db, 'families', familyId, 'members', toUid), { role: 'owner' })
  await updateDoc(doc(db, 'families', familyId), { ownerId: toUid })
}

export async function renameFamily(familyId: string, newName: string): Promise<void> {
  await updateDoc(doc(db, 'families', familyId), { name: newName })
}

export async function getFamilyInfo(
  familyId: string
): Promise<{ familyName: string; familyCode: string; ownerId: string } | null> {
  const snap = await getDoc(doc(db, 'families', familyId))
  if (!snap.exists()) return null
  const d = snap.data()
  return { familyName: d.name, familyCode: d.code, ownerId: d.ownerId }
}

// For invite-accept flow
export async function getFamilyIdForUser(uid: string): Promise<string | null> {
  const snap = await getDoc(doc(db, 'users', uid))
  if (!snap.exists()) return null
  return (snap.data() as UserProfile).activeFamilyId || null
}
