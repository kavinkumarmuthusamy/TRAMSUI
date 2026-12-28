# TRAMSUI — Frontend Architecture, Responsive Design & TRAMS AI Guide

**Document Version:** 3.0 (`2026-12-28`)  
**Stack:** React `18.3.1` · TypeScript `5.7` · Vite `5.4.11` · Tailwind CSS `3.4.17` · Zustand `5.0.3` · Axios `1.7.9` · Motion `15.0.1` · Lucide Icons  
**Companion Backend Docs:** See `TRAMSAPI/Document/AIDOCUMENT.md` and `TRAMSAPI/Document/TRAMS_API_Layer_And_Folder_Structure.md` (and [README.md](../README.md)).

![TRAMSUI Responsive Layout & Global AI Drawer Architecture](./images/trams-ui-responsive-architecture.jpg)

---

## 1. Responsive Layout & Navigation Shells

`TRAMSUI` adapts across mobile phones, tablets, and wide desktop monitors without horizontal overflow (`overflow-x: clip` enforced on `html` and `body` in `src/index.css`):

| Component | File | Desktop (`lg:` / `1024px+`) | Tablet & Mobile (`< 1024px`) |
| --- | --- | --- | --- |
| **Management Shell** | [DashboardLayout.tsx](../src/layouts/DashboardLayout.tsx) | Sticky collapsible sidebar (`64px` collapsed / `232px` expanded) + overlapping sticky top header (`h-14`) | Full-height slide-over mobile drawer (`fixed inset-0 z-50 lg:hidden`) + menu hamburger trigger |
| **Driver Portal** | [DriverLayout.tsx](../src/layouts/DriverLayout.tsx) | Compact top header with `My Jobs` and `TRAMS AI` nav pills (`max-w-6xl`) | Compact `Jobs` & `AI` buttons with brand seal & account menu |
| **Global AI Drawer** | [AiQuickDrawer.tsx](../src/features/ai/AiQuickDrawer.tsx) | Right-aligned dock drawer (`sm:w-[460px] md:w-[540px]`, hidden automatically when already on `/ai-assistant` or `/driver/ai`) | Bottom sheet drawer (`h-[90dvh] rounded-t-2xl`) with safe-area bottom inset & floating launch orb (`fixed bottom-4 right-4`) |
| **AI Chat Workspace** | [AiAssistantPage.tsx](../src/features/ai/AiAssistantPage.tsx) | Collapsible conversation history panel (`w-64`), dynamic viewport height `calc(100dvh - 140px)` | Slide-over history drawer (`md:hidden`), stacked compact controls, `calc(100dvh - 195px)` height |
| **Data Grids** | [DataTable.tsx](../src/components/common/DataTable.tsx) | Sticky synchronized header & filter bar (`--trams-header-h` + toolbar offset), pagination (`5, 10, 20, 50, 100`) | Horizontal-safe table container, touch-friendly pagination & toolbar controls |

![TRAMS Total System Architecture](./images/trams-total-system-architecture.jpg)

---

## 2. TRAMS AI Frontend Modules (`src/features/ai/`)

Every chat, voice, proposal revision, and meter OCR flow connects exclusively to `TRAMSAPI` (`src/services/ai.service.ts`) using the user's JWT + active tenant header (`X-Tenant-Id`):

| File | Responsibility |
| --- | --- |
| [AiQuickDrawer.tsx](../src/features/ai/AiQuickDrawer.tsx) | Global floating launcher orb and responsive bottom-sheet / side-panel drawer. Automatically detects screen context (`expenses`, `maintenance`, `vehicles`, `implements`, `jobs`, `financials`, `reports`, `drivers`, `dashboard`) from `location.pathname` and supports seamless expand-to-fullscreen (`/ai-assistant` or `/driver/ai`). |
| [AiAssistantPage.tsx](../src/features/ai/AiAssistantPage.tsx) | Main AI conversation workspace (`compact` mode for drawer, full mode for page). Includes language switcher (`tanglish`, `en`, `ta`, `hi`), provider/model status, TTS voice toggle/voice picker/tone preset (`Natural Voice`, `Soft / Female Tone`, `Deep / Male Tone`, `Fast Assistant`), prompt starters, correction/local-AI feedback (`Save to Local AI (0 tokens)`), and `Wake & Retry` cold-start recovery. |
| [AiProposalCard.tsx](../src/features/ai/AiProposalCard.tsx) | Renders write confirmations (`Confirmation Required` orange border or `Confirm Deletion` red border) with inline `Edit Details` (`onReviseProposal` -> `/revise`), before/after diff rows, expiration timer, and inline voice confirm/cancel toggle. |
| [AiMeterPhotoModal.tsx](../src/features/ai/AiMeterPhotoModal.tsx) | Uploads & analyzes photos across `auto`, `odometer`, `hour_meter`, `fuel_gauge`, `expense_bill`, and `driver_license` modes. Displays extracted reading, bill vendor/amount, or license details for human review before generating a write confirmation proposal — never auto-saves unverified OCR values. |
| [AiVoiceOverlay.tsx](../src/features/ai/AiVoiceOverlay.tsx) | Hands-free voice overlay with CSS/keyframe `.trams-siri-orb` (`listening`, `speaking`) and `.trams-wave-bar` animations (automatically disabled when `prefers-reduced-motion: reduce`), inline voice confirmation, clarification selection, and transcript editing. |
| [useAiVoiceAssistant.ts](../src/features/ai/useAiVoiceAssistant.ts) | Browser speech synthesis (`SpeechSynthesisVoice` sorting prioritizing `en-IN`, `ta-IN`, `hi-IN`) + multilingual voice decision parser (`confirm`, `cancel`, Tamil/Tanglish `venam`/`illai`/`thooku confirm`, Hindi `नहीं`/`रद्द`) + clarifying option voice matcher. |
| [AiUsageAndGovernanceTab.tsx](../src/features/ai/AiUsageAndGovernanceTab.tsx) | Admin/owner governance dashboard displaying AI token usage, feedback moderation queue, and AI write audit trail. |
| [AiMessageContent.tsx](../src/features/ai/AiMessageContent.tsx) | Rich structured markdown/list/value rendering inside assistant chat bubbles. |

![TRAMS Write Safety & Meter OCR Pipeline](./images/trams-write-safety-meter-ocr.jpg)

---

## 3. Domain Modules, Routing & State (`src/`)

### 3.1 Route Map & Access Guards (`src/routes/AppRoutes.tsx`)

- **Public Auth Routes (`AuthLayout`)**: `/login`, `/register`, `/forgot-password`
- **Management Workspace (`RoleBasedRoute` + `MenuRouteGuard` + `DashboardLayout`)**:
  - `/` (`DashboardPage`) · `/ai-assistant` (`AiAssistantPage`) · `/organizations` (`OrganizationsPage`, `systemOnly`)
  - `/vehicles` (`VehiclesPage`) · `/implements` (`ImplementsPage`) · `/drivers` (`DriversPage`)
  - `/jobs` (`JobsPage`) · `/maintenance` (`MaintenancePage`) · `/expenses` (`ExpensesPage`)
  - `/financials` (`FinancialsPage`) · `/reports` (`ReportsPage`) · `/audit-logs` (`AuditLogsPage`) · `/settings` (`SettingsPage`)
- **Driver Portal (`RoleBasedRoute` + `DriverLayout`)**:
  - `/driver` (`JobsPage`) · `/driver/ai` (`AiAssistantPage`)

### 3.2 Zustand Stores (`src/store/`) & API Client (`src/services/api.ts`)

- `authStore.ts`: Session hydration, JWT token storage (`trams_token`), user object (`trams_user`), and active tenant override (`trams_active_tenant_id`).
- `preferencesStore.ts`: Persists UI theme (`trams_theme`), display language (`trams_language`: `en`, `ta`, `hi`), and voice input locale (`trams_voice_lang`: `auto`, `en-IN`, `ta-IN`, `hi-IN`), updating `document.documentElement.dataset.theme`, `.dark`, and `lang`.
- `cacheStore.ts` & `toastStore.ts`: Client-side lookup cache + toast notifications.
- `api.ts`: Axios instance with `45s` timeout, automatic `Authorization: Bearer ...` and `X-Tenant-Id` injection, `FormData` multipart handling, automatic `ngrok-skip-browser-warning` header when `IS_NGROK_API` is detected, 401 redirect protection (excluding `/auth/login`), and automatic client error reporting (`>= 500` or `408`) via `errorLogger.service.ts`.

---

## 4. Theme System & Multilingual i18n

Defined in [themes.ts](../src/constants/themes.ts) and [index.css](../src/index.css) using semantic RGB CSS custom properties (`--trams-bg`, `--trams-surface`, `--trams-sidebar`, `--trams-accent`, etc.):

- **Light SaaS & Classic Themes**: `Ocean Cyan` (`glass-curve`, default), `Copper Bronze` (`corporate-blue`), `Royal Violet` (`aurora-indigo`), `Carbon Lime` (`industrial-lime`), `Emerald Harvest` (`forest-green`), `Corporate Light` (`light`)
- **Dark SaaS & Classic Themes**: `Obsidian Gold` (`minimal-slate`), `Midnight Teal` (`midnight-teal`), `Corporate Dark Navy` (`dark`, plus legacy IDs `midnight-indigo` and `dark-obsidian`)
- **UI Languages**: English (`en`), Tamil (`ta`), and Hindi (`hi`) with Noto Sans Tamil / Devanagari fallback typography and line-height adjustments.

---

## 5. Development, Proxy & Vercel Deployment

- **Vite Dev / Preview Proxy (`vite.config.ts`)**: Proxies `/api` requests to `VITE_API_ORIGIN` or `VITE_API_BASE_URL` origin (defaulting to `http://localhost:5292`, listening on `VITE_PORT` or `3000`).
- **Remote / ngrok Loopback Protection (`src/constants/index.ts`)**: When the SPA is opened from a non-loopback host (e.g., Vercel or ngrok) while env vars point to `localhost`/`127.0.0.1`, `API_BASE_URL` falls back to `/api` so Chromium Private Network Access does not block requests.
- **Vercel SPA Routing (`vercel.json`)**: Rewrites non-`/api/` paths to `/index.html`. Production Vercel deployments must define `VITE_API_BASE_URL` pointing to the deployed `TRAMSAPI` `/api` URL (or configure an external `/api` rewrite); otherwise `isRemoteUnconfiguredApi()` warns that no API backend is connected.
