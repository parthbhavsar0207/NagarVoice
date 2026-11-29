import { useEffect, useRef, useState } from 'react'
import type { FormEvent, MouseEvent } from 'react'
import { createDemoTicket, formatTicketTime, loadDemoTickets, saveDemoTicket } from './demoTickets.ts'
import type { DemoTicket } from './demoTickets.ts'
import { useSpeechRecognition } from './useSpeechRecognition.ts'
import type { SpeechActivity, SpeechField, SpeechLanguage } from './useSpeechRecognition.ts'

type Step = 'report' | 'location' | 'review' | 'success' | 'tickets' | 'ticket'

const speechAction = {
  starting: 'Cancel',
  listening: 'Stop',
  stopping: 'Cancel',
}

function MicrophoneIcon() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  )
}

function VoiceButton({
  field,
  inputId,
  phase,
  onToggle,
  unavailable = false,
  large = false,
}: {
  field: SpeechField
  inputId: string
  phase?: SpeechActivity['phase']
  onToggle: () => void
  unavailable?: boolean
  large?: boolean
}) {
  const className = large ? 'mic-button' : 'field-mic-button'
  const action = phase ? speechAction[phase] : 'Dictate'
  const fieldLabel = field === 'issue' ? 'pothole description' : 'location'
  const label = !phase ? `Dictate ${fieldLabel}` : `${action} dictation for ${fieldLabel}`

  return (
    <button
      type="button"
      className={className}
      data-phase={phase}
      aria-label={large ? undefined : label}
      aria-controls={inputId}
      aria-describedby="speech-status"
      disabled={unavailable}
      onClick={onToggle}
    >
      <span className={large ? 'mic-icon-ring' : undefined}>
        <MicrophoneIcon />
      </span>
      <span className={large ? 'mic-label' : undefined}>
        {large ? (unavailable ? 'Dictation unavailable' : label) : action}
      </span>
    </button>
  )
}

export default function App() {
  const [step, setStep] = useState<Step>('report')
  const [issue, setIssue] = useState('')
  const [location, setLocation] = useState('')
  const [tickets, setTickets] = useState(loadDemoTickets)
  const [selectedTicket, setSelectedTicket] = useState<DemoTicket | null>(null)
  const [unsavedReferences, setUnsavedReferences] = useState<string[]>([])
  const [speechField, setSpeechField] = useState<SpeechField>('issue')
  const [speechLanguage, setSpeechLanguage] = useState<SpeechLanguage>('en-IN')
  const [inlineSpeechStatus, setInlineSpeechStatus] = useState<SpeechField | null>(null)
  const previousStep = useRef(step)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const transcriptInput = useRef<HTMLTextAreaElement>(null)
  const hasIssue = Boolean(issue.trim())
  const hasLocation = Boolean(location.trim())
  const speech = useSpeechRecognition((field, text) => {
    const setField = field === 'issue' ? setIssue : setLocation
    setField((previous) => previous && !/\s$/.test(previous) ? `${previous} ${text}` : previous + text)
  })
  const isDictating = speech.activity !== null
  const dictationGuard = isDictating ? {
    'aria-disabled': true,
    'aria-describedby': 'speech-status',
    onClick: (event: MouseEvent<HTMLButtonElement>) => event.preventDefault(),
  } : undefined

  useEffect(() => {
    if (previousStep.current !== step) {
      previousStep.current = step
      stepHeading.current?.focus()
    }
  }, [step])

  function goToStep(nextStep: Step) {
    speech.resetSpeech()
    setInlineSpeechStatus(null)
    setSpeechField(nextStep === 'location' ? 'location' : 'issue')
    setStep(nextStep)
  }

  function focusField(field: SpeechField) {
    if (speech.activity && speech.activity.field !== field) {
      speech.cancelSpeech()
      setInlineSpeechStatus(field)
    }
    setSpeechField(field)
  }

  function toggleFieldSpeech(field: SpeechField, inline: boolean) {
    setSpeechField(field)
    setInlineSpeechStatus(inline ? field : null)
    speech.toggleSpeech(field, speechLanguage)
  }

  function phaseFor(field: SpeechField) {
    return speech.activity?.field === field ? speech.activity.phase : undefined
  }

  function fieldMic(field: SpeechField, inputId: string) {
    if (speech.unavailable) return null

    return (
      <VoiceButton
        field={field}
        inputId={inputId}
        phase={phaseFor(field)}
        onToggle={() => toggleFieldSpeech(field, true)}
      />
    )
  }

  function fieldSpeechStatus(field: SpeechField) {
    if (inlineSpeechStatus !== field || !speech.status) return null

    return <p className="speech-status" data-tone={speech.tone} aria-hidden="true">{speech.status}</p>
  }

  function handleReportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!hasIssue || isDictating) return
    goToStep(hasLocation ? 'review' : 'location')
  }

  function handleLocationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (hasLocation && !isDictating) goToStep('review')
  }

  function handleConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!hasIssue || !hasLocation || isDictating) return

    const ticket = createDemoTicket(issue, location)
    if (!saveDemoTicket(ticket)) {
      setUnsavedReferences((previous) => [...previous, ticket.reference])
    }
    setTickets((previous) => [ticket, ...previous])
    setSelectedTicket(ticket)
    setIssue('')
    setLocation('')
    goToStep('success')
  }

  function openTicket(ticket: DemoTicket) {
    setSelectedTicket(ticket)
    goToStep('ticket')
  }

  const speechSettings = (
    <div className="speech-settings">
      {!speech.unavailable && (
        <>
          <div className="speech-language">
            <label htmlFor="speech-language">Speech language</label>
            <select
              id="speech-language"
              className="report-input"
              aria-describedby="speech-hint"
              value={speechLanguage}
              disabled={isDictating}
              onChange={(event) => {
                speech.resetSpeech()
                setSpeechLanguage(event.target.value === 'hi-IN' ? 'hi-IN' : 'en-IN')
              }}
            >
              <option value="en-IN">English (India)</option>
              <option value="hi-IN" lang="hi">हिन्दी (Hindi)</option>
            </select>
          </div>
          <p className="mic-hint" id="speech-hint">Choose one language per recording. You can type in either field.</p>
        </>
      )}
      <p
        className={`speech-status${inlineSpeechStatus ? ' visually-hidden' : ''}`}
        id="speech-status"
        role="status"
        data-tone={speech.tone}
      >
        {speech.status}
      </p>
    </div>
  )

  return (
    <div className="page">
      <main className="app-shell">
        <header className="header">
          <h1 className="brand-title">Suno</h1>
          <div className="brand-badge">Pothole reporting prototype</div>
        </header>

        {step === 'report' && (
          <section className="report-panel report-step" aria-labelledby="report-title">
            <div className="step-intro">
              <h2 className="step-title" id="report-title" ref={stepHeading} tabIndex={-1}>
                <span className="step-kicker">Step 1 of 3</span>
                Report a pothole
              </h2>
              <p className="step-description">Describe the pothole and tell us where to find it.</p>
              {tickets.length > 0 && (
                <button type="button" className="report-button report-button--secondary" onClick={() => goToStep('tickets')}>
                  View demo tickets
                </button>
              )}
            </div>
            <section className="mic-section" aria-label="Speech input">
              <VoiceButton
                field={speechField}
                inputId={`report-${speechField}`}
                phase={phaseFor(speechField)}
                unavailable={Boolean(speech.unavailable)}
                onToggle={() => toggleFieldSpeech(speechField, false)}
                large
              />
              {speechSettings}
            </section>

            <form
              className="report-form"
              onSubmit={handleReportSubmit}
            >
              <div className="report-field">
                <div className="report-field-header">
                  <label htmlFor="report-issue">Pothole description</label>
                  {fieldMic('issue', 'report-issue')}
                </div>
                <textarea
                  id="report-issue"
                  className="report-input"
                  ref={transcriptInput}
                  rows={4}
                  placeholder="e.g. A deep pothole in the left lane"
                  value={issue}
                  onFocus={() => focusField('issue')}
                  onChange={(event) => setIssue(event.target.value)}
                  required
                />
                {fieldSpeechStatus('issue')}
                {issue && (
                  <button
                    type="button"
                    className="clear-button"
                    onClick={() => {
                      if (speech.activity?.field !== 'location') speech.resetSpeech()
                      setIssue('')
                      transcriptInput.current?.focus()
                    }}
                  >
                    Clear description
                  </button>
                )}
              </div>

              <div className="report-location">
                <div className="report-field">
                  <div className="report-field-header">
                    <label htmlFor="report-location">Location</label>
                    {fieldMic('location', 'report-location')}
                  </div>
                  <input
                    id="report-location"
                    className="report-input"
                    type="text"
                    placeholder="e.g. Indiranagar 100 Feet Road"
                    aria-describedby="report-location-hint"
                    value={location}
                    onFocus={() => focusField('location')}
                    onChange={(event) => setLocation(event.target.value)}
                  />
                  <p className="field-hint" id="report-location-hint">Leave this blank to add a nearby landmark in the next step.</p>
                  {fieldSpeechStatus('location')}
                </div>
                <button
                  type="submit"
                  className="report-button"
                  disabled={!hasIssue && !isDictating}
                  {...dictationGuard}
                >
                  {hasLocation ? 'Review report' : 'Add location'}
                </button>
              </div>
            </form>
          </section>
        )}

        {step === 'location' && (
          <form className="report-panel" aria-labelledby="location-title" onSubmit={handleLocationSubmit}>
            <h2 className="step-title" id="location-title" ref={stepHeading} tabIndex={-1}>
              <span className="step-kicker">Step 1 of 3</span>
              Where is the pothole?
            </h2>
            <p className="step-description" id="location-hint">
              Enter a nearby road, shop, bus stop, or landmark.
            </p>
            {speechSettings}
            <div className="report-field">
              <div className="report-field-header">
                <label htmlFor="follow-up-location">Location</label>
                {fieldMic('location', 'follow-up-location')}
              </div>
              <input
                id="follow-up-location"
                className="report-input"
                type="text"
                aria-describedby="location-hint"
                value={location}
                onFocus={() => focusField('location')}
                onChange={(event) => setLocation(event.target.value)}
                required
              />
              {fieldSpeechStatus('location')}
            </div>
            <div className="report-actions">
              <button type="button" className="report-button report-button--secondary" onClick={() => goToStep('report')}>
                Back to report details
              </button>
              <button
                type="submit"
                className="report-button"
                disabled={!hasLocation && !isDictating}
                {...dictationGuard}
              >
                Review report
              </button>
            </div>
          </form>
        )}

        {step === 'review' && (
          <form className="report-panel review-panel" aria-labelledby="review-title" onSubmit={handleConfirm}>
            <h2 className="step-title" id="review-title" ref={stepHeading} tabIndex={-1}>
              <span className="step-kicker">Step 2 of 3</span>
              Review your report
            </h2>
            <p className="step-description">Check the description and location. You can edit both here.</p>
            {speechSettings}
            <div className="report-field">
              <div className="report-field-header">
                <label htmlFor="review-issue">Pothole description</label>
                {fieldMic('issue', 'review-issue')}
              </div>
              <textarea
                id="review-issue"
                className="report-input"
                rows={4}
                value={issue}
                onFocus={() => focusField('issue')}
                onChange={(event) => setIssue(event.target.value)}
                required
              />
              {fieldSpeechStatus('issue')}
            </div>
            <div className="report-field">
              <div className="report-field-header">
                <label htmlFor="review-location">Location</label>
                {fieldMic('location', 'review-location')}
              </div>
              <input
                id="review-location"
                className="report-input"
                type="text"
                value={location}
                onFocus={() => focusField('location')}
                onChange={(event) => setLocation(event.target.value)}
                required
              />
              {fieldSpeechStatus('location')}
            </div>
            <p className="ticket-notice" id="review-demo-notice">
              <strong>Demo only.</strong> Suno does not send reports to government departments or track real repairs.
            </p>
            <div className="report-actions">
              <button type="button" className="report-button report-button--secondary" onClick={() => goToStep('report')}>
                Back to report details
              </button>
              <button
                type="submit"
                className="report-button"
                disabled={(!hasIssue || !hasLocation) && !isDictating}
                {...dictationGuard}
                aria-describedby={isDictating ? 'speech-status review-demo-notice' : 'review-demo-notice'}
              >
                Create demo ticket
              </button>
            </div>
          </form>
        )}

        {(step === 'success' || step === 'ticket') && selectedTicket && (
          <section className={`report-panel${step === 'success' ? ' ticket-panel--created' : ''}`} aria-labelledby="success-title">
            <div className="ticket-heading">
              <h2 className="step-title" id="success-title" ref={stepHeading} tabIndex={-1}>
                {step === 'success' && <span className="step-kicker">Step 3 of 3</span>}
                {step === 'success' ? 'Demo ticket created' : 'Demo ticket'}
              </h2>
              {step === 'success' && <span className="ticket-created-mark" aria-hidden="true" />}
            </div>
            <p className="ticket-notice">
              <strong>Demo only.</strong> Suno has not sent this report to a government department and cannot track a real repair.
            </p>
            <dl className="report-summary">
              <div className="ticket-reference">
                <dt>Reference number</dt>
                <dd>{selectedTicket.reference}</dd>
              </div>
              <div className="ticket-created-at">
                <dt>Created</dt>
                <dd>
                  <time dateTime={selectedTicket.createdAt}>{formatTicketTime(selectedTicket.createdAt)}</time>
                </dd>
              </div>
              <div>
                <dt>Pothole description</dt>
                <dd>{selectedTicket.issue}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>{selectedTicket.location}</dd>
              </div>
            </dl>
            <div>
              <h3 className="section-title" id="ticket-timeline-title">Status timeline</h3>
              <ol className="ticket-timeline" role="list" aria-labelledby="ticket-timeline-title">
                <li>Report confirmed</li>
                <li aria-current="step">{selectedTicket.status}</li>
              </ol>
            </div>
            {unsavedReferences.includes(selectedTicket.reference) && (
              <p className="step-description">
                Browser storage is unavailable. This ticket is available until you refresh or close this tab.
              </p>
            )}
            <button type="button" className="report-button" onClick={() => goToStep('tickets')}>
              {step === 'success' ? 'View demo tickets' : 'Back to demo tickets'}
            </button>
            {step === 'success' && (
              <button type="button" className="report-button report-button--secondary" onClick={() => goToStep('report')}>
                Start another report
              </button>
            )}
          </section>
        )}

        {step === 'tickets' && (
          <section className="report-panel" aria-labelledby="ticket-history-title">
            <h2 className="step-title" id="ticket-history-title" ref={stepHeading} tabIndex={-1}>
              Demo tickets
            </h2>
            <p className="step-description">Choose a ticket to view its report details and demo status.</p>
            <ul className="ticket-list" role="list">
              {tickets.map((ticket) => (
                <li key={ticket.reference}>
                  <button
                    type="button"
                    className="report-button report-button--secondary ticket-list-button"
                    onClick={() => openTicket(ticket)}
                  >
                    <span className="ticket-list-location">{ticket.location}</span>
                    <span className="ticket-list-reference">{ticket.reference}</span>
                    <time dateTime={ticket.createdAt}>{formatTicketTime(ticket.createdAt)}</time>
                    {unsavedReferences.includes(ticket.reference) && <span className="ticket-list-reference">This session only</span>}
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="report-button report-button--secondary" onClick={() => goToStep('report')}>
              Back to report
            </button>
          </section>
        )}
      </main>
    </div>
  )
}
