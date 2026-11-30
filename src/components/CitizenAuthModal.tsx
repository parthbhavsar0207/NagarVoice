import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  isReservedAdminId,
  signInCitizen,
  signUpCitizen,
  verifyAdminCredentials,
} from '../data/authStore.ts'
import type { CitizenUser } from '../data/authStore.ts'

export function CitizenAuthModal({
  initialMode = 'signin',
  onClose,
  onSuccess,
  onAdminSuccess,
}: {
  initialMode?: 'signin' | 'signup'
  onClose: () => void
  onSuccess: (user: CitizenUser, isNew: boolean) => void
  onAdminSuccess: (officerName: string) => void
}) {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode)
  const [fullName, setFullName] = useState('')
  const [contact, setContact] = useState('')
  const [password, setPassword] = useState('')
  const [city, setCity] = useState('Bengaluru')
  const [stateName, setStateName] = useState('Karnataka')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (submitting) return
    setError('')
    setSubmitting(true)

    try {
      if (mode === 'signup') {
        const res = await signUpCitizen({
          fullName,
          contact,
          password,
          city,
          state: stateName,
        })
        if (!res.ok) {
          setError(res.error)
          return
        }
        onSuccess(res.user, true)
        return
      }

      if (isReservedAdminId(contact)) {
        const adminRes = verifyAdminCredentials(contact, password)
        if (!adminRes.ok) {
          setError('Incorrect PIN or password for this administrator account.')
          return
        }
        onAdminSuccess(adminRes.officerName)
        return
      }

      const res = await signInCitizen({ contact, password })
      if (!res.ok) {
        setError(res.error)
        return
      }
      onSuccess(res.user, false)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="citizen-auth-title"
        className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-space-lg shadow-2xl space-y-4 animate-scaleUp max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 id="citizen-auth-title" className="font-headline-sm text-headline-sm text-primary">
              {mode === 'signin' ? 'Sign In to NagarVoice' : 'Create Citizen Account'}
            </h2>
            <p className="font-label-sm text-label-sm text-on-surface-variant">
              Citizens &amp; municipal officers can sign in here
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-variant flex items-center justify-center text-on-surface-variant"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="grid grid-cols-2 p-1 rounded-xl bg-surface-container-low">
          <button
            type="button"
            onClick={() => {
              setMode('signin')
              setError('')
            }}
            className={`py-2 rounded-lg font-label-md text-label-md font-semibold transition-colors ${
              mode === 'signin'
                ? 'bg-surface-container-lowest text-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup')
              setError('')
            }}
            className={`py-2 rounded-lg font-label-md text-label-md font-semibold transition-colors ${
              mode === 'signup'
                ? 'bg-surface-container-lowest text-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block font-label-sm text-label-sm font-semibold mb-1">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-contact" className="block font-label-sm text-label-sm font-semibold mb-1">
              Email or Mobile Number
            </label>
            <input
              id="auth-contact"
              type="text"
              autoComplete="username"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="e.g. aarav@example.com or 9876543210"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block font-label-sm text-label-sm font-semibold mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 4 characters"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {mode === 'signup' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="auth-city" className="block font-label-sm text-label-sm font-semibold mb-1">
                  City
                </label>
                <input
                  id="auth-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bengaluru"
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label htmlFor="auth-state" className="block font-label-sm text-label-sm font-semibold mb-1">
                  State / UT
                </label>
                <input
                  id="auth-state"
                  type="text"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="Karnataka"
                  className="w-full px-3 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-error-container/60 text-on-error-container font-label-sm text-label-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg font-bold hover:bg-primary-container transition-colors shadow-sm disabled:opacity-60"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  )
}
