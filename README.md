# NagarVoice — Civic Voice Reporting & Triage Platform

NagarVoice is a multilingual civic grievance reporting and municipal triage web application built with React, TypeScript, Vite, and Tailwind CSS v4. Citizens can speak or type road, drainage, waterlogging, streetlight, obstruction, and traffic-safety issues in regional Indian languages, attach camera photos, pin exact GPS or manual addresses on a live map, inspect automatic English translations, and track resolution progress — while municipal administrators manage dispatch and ward advisories from a dedicated console.

---

## Core Features

### 1. Voice-First Citizen Reporting & Modular Transcription
- **Voice Capture & Waveform Monitoring** (`src/useSpeechRecognition.ts`): Handles microphone permissions (`prompt` / `granted` / `denied`), captures audio via `MediaRecorder` alongside live `Web Speech API` recognition, renders a real-time 24-bar audio frequency waveform (`AudioContext` + `AnalyserNode`), tracks recording duration (`MM:SS`), and supports `Retry Recording` / `Reprocess Audio` recovery on errors.
- **Modular Transcription Architecture** (`src/services/transcription/`):
  - `WebSpeechAudioProvider`: Active local browser provider supporting English (`en-IN`), Hindi (`hi-IN`), and Indian state/UT locales (`src/data/indianLanguages.ts`).
  - `WisprFlowProvider`: Disabled adapter seam reserved strictly for future official Wispr Flow Voice Interface API credentials behind a server-side proxy (no client-side secrets or unauthorized endpoints).
- **Live Regional-to-English Translation** (`src/services/translationService.ts`): Automatically translates regional Indian language transcripts (Telugu, Hindi, Marathi, Tamil, Kannada, Bengali, Gujarati, Malayalam, Punjabi, etc.) into English right beneath the original transcript with an on-demand **Translate to English** trigger.
- **Post-Transcription AI Complaint Processor** (`src/services/civicAiProcessor.ts`): Extracts civic category, generates a concise complaint title and structured description, highlights English and Hindi location mentions, calculates multi-factor boundary-aware severity (`0–100` urgency score & SLA target), detects missing details, and prompts contextual clarification questions.

### 2. Location, Live Mapping & Camera Evidence
- **GPS, Search & Manual Address** (`src/components/LocationAddressControl.tsx`): Detects browser/IP geolocation, searches locations via OpenStreetMap Nominatim, or accepts structured manual street/area/city/state/pincode inputs.
- **Dynamic Live Map Previews** (`src/components/DynamicMapPreview.tsx`): Centers interactive Esri World Street Map tiles directly on the citizen's coordinates, manual city/state, or inspected ticket across all views.
- **Camera Capture & Photo Upload** (`src/components/PhotoCaptureControl.tsx`): Live device camera capture modal (`getUserMedia`) plus photo upload (up to 4 compressed JPEG images per report).

### 3. Unified Auth, Profile Editing & Grievance Tracking
- **Unified Sign In & Citizen Accounts** (`src/data/authStore.ts`, `src/components/CitizenAuthModal.tsx`, `src/components/CitizenProfileModal.tsx`): Salted `SHA-256` local citizen Sign Up / Sign In and an **Edit Profile** modal (name, contact, city, state, optional password update).
- **Track Reports** (`src/views/TrackReportsView.tsx`): Filterable ticket timeline, English & regional transcript inspection with audio read-aloud (`SpeechSynthesis`), photo evidence management, citizen follow-up notes, withdrawal, share link, and CSV formula-safe export (`src/utils/exportCsv.ts`).

### 4. Admin Authority Console (`#overview`)
- **Role-Separated Access**: Citizens never see admin controls in public navigation. Municipal officers can sign in either via the main **Sign In** dialog or directly at `#overview` (`src/components/AdminAuthGate.tsx`).
  - Officer IDs: `officer@bbmp.gov.in`, `admin`, or `ward112`
  - PIN: `1120` *(override via `VITE_ADMIN_PIN` environment variable)*
- **Control Room Operations** (`src/views/AuthorityDashboardView.tsx`): Real-time triage queue filtering (date window, ward zone, severity), crew **Dispatch** & **Resolve** actions, **Operating State** & **Set Address Manually** jurisdiction controls, full-width Geo-Triage Hotspot Map, category analytics, live **Broadcast Ward Advisory** alerts to citizens, and CSV queue exports.

---

## Running with Docker

Run the full production app using a single Docker Compose command (no API keys or `.env` file required):

```bash
git clone https://github.com/parthbhavsar0207/Suno.git
cd Suno
docker compose up --build
```

Open **http://localhost:3000** in desktop Chrome or Edge *(use `localhost` so browser `isSecureContext` enables microphone recording)*.

To stop the container:

```bash
docker compose down
```

### Environment Variables & Prototype Limitations

- **Zero Secrets Required:** The container builds and launches with no `.env` file or API keys. Optional configuration (`VITE_ADMIN_PIN`) is documented in `.env.example` with a placeholder value; because `VITE_*` variables are bundled client-side at build time, `VITE_ADMIN_PIN` is only a UI demo convenience and not secure authentication.
- **Browser Persistence & Speech Limitations:** Reports, citizen accounts, and advisories persist locally in browser `localStorage`/`sessionStorage` (no backend database). Live speech dictation depends on browser `Web Speech API` / `MediaRecorder` support over `localhost`/HTTPS and falls back cleanly to typed input when unavailable. `WisprFlowProvider` remains intentionally disabled until authorized server-side credentials are provisioned.

---

## Getting Started (Local Development)

1. **Install dependencies**

   ```bash
   npm install
   ```

   > **Windows PowerShell note:** Use `npm.cmd` and `npx.cmd` if script execution policy restricts `npm`.

2. **Start the development server**

   ```bash
   npm run dev
   ```

   Open `http://localhost:5173` in desktop Chrome/Edge for full microphone & Web Speech support (`localhost` or HTTPS is required for microphone APIs).

3. **Typecheck & production build**

   ```bash
   npx tsc --noEmit
   npm run build
   ```

---

## Project Structure

```text
src/
├── App.tsx                                   # App state, routing, cross-tab sync & modals
├── main.tsx                                  # Root mount wrapped in ErrorBoundary
├── index.css                                 # Calm Civic Clarity theme tokens & styles
├── useSpeechRecognition.ts                   # MediaRecorder, AnalyserNode & Speech hook
├── demoTickets.ts                            # Ticket ID generator & timestamp formatter
├── components/
│   ├── AdminAuthGate.tsx                     # Dedicated #overview admin login gate
│   ├── CitizenAuthModal.tsx                  # Unified Citizen & Officer Sign In / Sign Up
│   ├── CitizenProfileModal.tsx               # Citizen profile & password editor modal
│   ├── DynamicMapPreview.tsx                 # Coordinate/geocoded Esri street tile renderer
│   ├── ErrorBoundary.tsx                     # App-level React error boundary
│   ├── LocationAddressControl.tsx            # GPS, Nominatim search & manual address UI
│   ├── PhotoCaptureControl.tsx               # Live camera modal & JPEG upload control
│   └── ShellNav.tsx                          # Sticky header, notifications, nav & footer
├── data/
│   ├── authStore.ts                          # Salted SHA-256 auth, session & profile store
│   ├── brandAssets.ts                        # Brand logo & reference photo URLs
│   ├── indianLanguages.ts                    # 28 Indian state/UT language definitions
│   └── reportsStore.ts                       # Civic reports store & urgency scoring engine
├── services/
│   ├── civicAiProcessor.ts                   # Post-transcription NLP extraction & prompts
│   ├── translationService.ts                 # Regional-to-English live translation helper
│   └── transcription/
│       ├── types.ts                          # Provider interface & metadata contracts
│       ├── transcriptionService.ts           # Interchangeable provider registry
│       └── providers/
│           ├── webSpeechAudioProvider.ts     # Active local audio + speech provider
│           └── wisprFlowProvider.ts          # Disabled server-proxy adapter seam
├── utils/
│   └── exportCsv.ts                          # CSV injection-safe exporter
└── views/
    ├── CitizenPortalView.tsx                 # Voice/quick-report home, map & recent cards
    ├── VoiceReportStudioView.tsx             # Full studio, AI extraction & triage preview
    ├── TrackReportsView.tsx                  # Ticket audit trail, photos & CSV export
    └── AuthorityDashboardView.tsx            # Municipal triage queue, hotspot map & advisories
```
