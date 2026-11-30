import { useState } from 'react'
import type { FormEvent } from 'react'
import { verifyAdminCredentials } from '../data/authStore.ts'
import { LOGO_URL } from '../data/brandAssets.ts'
import { SafeImage } from './ShellNav.tsx'

export function AdminAuthGate({
  onAuthenticate,
  onBackToCitizen,
}: {
  onAuthenticate: (officerName: string, ward: string) => void
  onBackToCitizen: () => void
}) {
  const [officerId, setOfficerId] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const res = verifyAdminCredentials(officerId, pin)
    if (res.ok) {
      setError('')
      onAuthenticate(res.officerName, res.ward)
      return
    }
    setError(res.error)
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-surface-container-lowest rounded-2xl shadow-xl p-space-lg space-y-space-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <SafeImage
              src={LOGO_URL}
              alt="NagarVoice Logo"
              className="h-9 w-9 rounded-lg object-contain"
              fallback={
                <span className="h-9 w-9 rounded-lg bg-primary text-on-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">shield_person</span>
                </span>
              }
            />
            <div>
              <h1 className="font-headline-sm text-headline-sm text-primary">
                Authority Console
              </h1>
              <p className="font-label-sm text-label-sm text-on-surface-variant">
                Restricted Municipal Officer Access
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label-sm text-label-sm font-bold flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">lock</span>
            Admin Only
          </span>
        </div>

        <p className="font-body-sm text-body-sm text-on-surface-variant">
          This triage dashboard is restricted to authorized municipal ward officers. Citizens can submit and track grievances from the Citizen Portal.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-id" className="block font-label-md text-label-md text-on-surface">
              Officer ID / Email
            </label>
            <input
              id="admin-id"
              type="text"
              autoComplete="username"
              value={officerId}
              onChange={(e) => setOfficerId(e.target.value)}
              placeholder="Enter municipal officer ID"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-pin" className="block font-label-md text-label-md text-on-surface">
              Department Access PIN
            </label>
            <input
              id="admin-pin"
              type="password"
              autoComplete="current-password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter department access PIN"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-sm text-body-sm ring-1 ring-outline-variant focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-error-container/60 text-on-error-container font-label-sm text-label-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg font-bold hover:bg-primary-container transition-colors flex items-center justify-center gap-2 shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">admin_panel_settings</span>
            Sign In to Authority Console
          </button>
        </form>

        <button
          type="button"
          onClick={onBackToCitizen}
          className="w-full py-2.5 rounded-xl bg-surface-container text-on-surface-variant hover:text-on-surface font-label-md text-label-md font-semibold flex items-center justify-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[18px]">arrow_back</span>
          Return to Citizen Portal
        </button>
      </div>
    </div>
  )
}
