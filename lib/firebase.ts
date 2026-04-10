import { initializeApp, getApps } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: "AIzaSyCKn10eGcyksNglIjpJ_chiza1VtujceQ4",
  authDomain: "baby-buddy-f22aa.firebaseapp.com",
  projectId: "baby-buddy-f22aa",
  storageBucket: "baby-buddy-f22aa.firebasestorage.app",
  messagingSenderId: "516166295090",
  appId: "1:516166295090:web:53c53767ea94af37d6a62b"
}

// Initialize Firebase (prevent multiple initializations)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0]

export const auth = getAuth(app)
export const db = getFirestore(app)
export default app
