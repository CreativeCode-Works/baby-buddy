'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/AuthContext'

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const { signIn, signUp, sendPasswordReset } = useAuth()
  const [resetMessage, setResetMessage] = useState('')
  const [resetting, setResetting] = useState(false)

  const handleForgot = async () => {
    if (!email.trim()) {
      setResetMessage('Enter your email above first.')
      return
    }
    setResetting(true)
    setResetMessage('')
    try {
      await sendPasswordReset(email.trim())
      setResetMessage('Password reset email sent! Check your inbox (and spam folder).')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : ''
      if (message.includes('user-not-found')) {
        setResetMessage('No account found with that email.')
      } else if (message.includes('invalid-email')) {
        setResetMessage('Please enter a valid email address.')
      } else {
        setResetMessage('Failed to send reset email.')
      }
    }
    setResetting(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (isLogin) {
        await signIn(email, password)
      } else {
        await signUp(email, password, name)
      }
      router.push('/dashboard')
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An error occurred'
      const cleaned = message.replace('Firebase: ', '').replace(/\.\s*$/, '').trim()
      let friendly = cleaned
      if (cleaned.includes('email-already-in-use')) friendly = 'An account with this email already exists. Try signing in instead.'
      else if (cleaned.includes('wrong-password') || cleaned.includes('invalid-credential')) friendly = 'Incorrect email or password.'
      else if (cleaned.includes('user-not-found')) friendly = 'No account found with this email.'
      else if (cleaned.includes('weak-password')) friendly = 'Password should be at least 6 characters.'
      else if (cleaned.includes('invalid-email')) friendly = 'Please enter a valid email address.'
      setError(friendly)
    } finally {
      setLoading(false)
    }
  }

  const inputCls = "w-full px-4 py-2.5 border-2 border-pink-200 bg-white rounded-2xl outline-none focus:ring-2 focus:ring-pink-400 text-pink-900 placeholder:text-pink-300 font-medium"

  return (
    <div className="bb-bg flex items-center justify-center p-4">
      <div className="bb-card w-full max-w-md p-8">
        <div className="text-center mb-8">
          <img
            src="/baby-buddy-logo.png"
            alt="Baby Buddy"
            className="w-24 h-24 rounded-full object-cover mx-auto bb-pill-shadow"
          />
          <h1 className="font-display text-3xl font-bold text-pink-600 mt-4">Baby Buddy</h1>
          <p className="text-pink-400 mt-1 font-medium">Track your baby&apos;s activities 💖</p>
        </div>

        <div className="flex mb-6 bg-pink-50 rounded-full p-1">
          <button
            onClick={() => setIsLogin(true)}
            className={`flex-1 py-2.5 rounded-full text-sm font-bold transition ${
              isLogin ? 'bg-white text-pink-600 bb-pill-shadow' : 'text-pink-400'
            }`}
          >
            Sign In
          </button>
          <button
            onClick={() => setIsLogin(false)}
            className={`flex-1 py-2.5 rounded-full text-sm font-bold transition ${
              !isLogin ? 'bg-white text-pink-600 bb-pill-shadow' : 'text-pink-400'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border-2 border-red-200 text-red-600 rounded-2xl text-sm font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <div>
              <label className="block text-sm font-bold text-pink-700 mb-1.5">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required={!isLogin}
                className={inputCls}
                placeholder="Your name"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-pink-700 mb-1.5">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={inputCls}
              placeholder="you@example.com"
            />
          </div>

          <div>
            <div className="flex items-baseline justify-between mb-1.5">
              <label className="block text-sm font-bold text-pink-700">Password</label>
              {isLogin && (
                <button
                  type="button"
                  onClick={handleForgot}
                  disabled={resetting}
                  className="text-xs text-pink-500 hover:text-pink-600 font-bold disabled:opacity-50"
                >
                  {resetting ? 'Sending...' : 'Forgot password?'}
                </button>
              )}
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className={inputCls}
              placeholder="••••••••"
            />
            {resetMessage && (
              <p className={`text-xs mt-2 font-bold ${resetMessage.includes('sent') ? 'text-green-600' : 'text-red-500'}`}>
                {resetMessage}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bb-grad-pink text-white rounded-full font-bold disabled:opacity-50 disabled:cursor-not-allowed bb-pill-shadow hover:scale-[1.02] transition transform"
          >
            {loading ? 'Please wait...' : isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  )
}
