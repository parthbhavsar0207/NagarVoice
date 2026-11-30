import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { updateCitizenProfile } from '../data/authStore.ts'
import type { CitizenUser } from '../data/authStore.ts'

export function CitizenProfileModal({
  user,
  onClose,
  onUpdated,
}: {
  user: CitizenUser
  onClose: () => void
  onUpdated: (updated: CitizenUser) => void
}) {
  const [fullName, setFullName] = useState(user.fullName)
  const [contact, setContact] = useState(user.contact)
  const [city, setCity] = useState(user.city)
  const [stateName, setStateName] = useState(user.state)
  const [newPassword, setNewPassword] = useState('')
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
      const res = await updateCitizenProfile({
        id: user.id,
        fullName,
        contact,
        city,
        state: stateName,
        newPassword: newPassword.trim() ? newPassword : undefined,
      })
      if (!res.ok) {
        setError(res.error)
        return
      }
      onUpdated(res.user)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="citizen-profile-modal-title"
        className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-space-lg shadow-2xl space-y-4 animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="citizen-profile-modal-title"
              className="font-headline-sm text-headline-sm text-on-surface font-bold"
            >
              Edit Profile Information
            </h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Update your name, contact details, default city/state, or password.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close profile editor"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-variant flex items-center justify-center shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="profile-fullname" className="block font-label-sm text-label-sm font-semibold mb-1">
              Full Name
            </label>
            <input
              id="profile-fullname"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label htmlFor="profile-contact" className="block font-label-sm text-label-sm font-semibold mb-1">
              Email or Mobile Number
            </label>
            <input
              id="profile-contact"
              type="text"
              autoComplete="username"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="profile-city" className="block font-label-sm text-label-sm font-semibold mb-1">
                City
              </label>
              <input
                id="profile-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label htmlFor="profile-state" className="block font-label-sm text-label-sm font-semibold mb-1">
                State / UT
              </label>
              <input
                id="profile-state"
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-new-password" className="block font-label-sm text-label-sm font-semibold mb-1">
              New Password <span className="text-on-surface-variant font-normal">(optional)</span>
            </label>
            <input
              id="profile-new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep current password"
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-error-container/60 text-on-error-container font-label-sm text-label-sm">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md font-semibold hover:bg-surface-variant"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-label-md text-label-md font-bold hover:bg-primary-container shadow-sm disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
