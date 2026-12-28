# TRAMSUI — Fleet, Rental & AI Operations Frontend

Frontend Single Page Application for **TRAMS** (*Tractor Rental and Accounts Management System*), built with **React 18**, **TypeScript**, **Vite**, **Tailwind CSS**, and **Zustand**, integrated with **TRAMSAPI** (`.NET 10`) and **TRAMS AI** (`FastAPI`).

- [Full Frontend Architecture, Responsive Design & AI UI Guide](./docs/TRAMS_UI_DOCUMENTATION.md)

![TRAMSUI Responsive Architecture](./docs/images/trams-ui-responsive-architecture.jpg)

![TRAMS Total System Architecture](./docs/images/trams-total-system-architecture.jpg)

## Quick Start (PowerShell)

```powershell
cd d:\workspace\NavShift\TRAMSUI
npm install
npm run dev
```

By default, [vite.config.ts](./vite.config.ts) starts on `http://localhost:3000` (override with `VITE_PORT`) and proxies `/api` to `VITE_API_ORIGIN` / `VITE_API_BASE_URL` (default `http://localhost:5292`).

### Build & Typecheck

```powershell
npm run build
```

Runs `tsc --noEmit`, `tsc --noEmit -p tsconfig.node.json`, and `vite build`.

## Key Modules & Configuration

- **Layout Shells**: [DashboardLayout.tsx](./src/layouts/DashboardLayout.tsx) (collapsible desktop sidebar + mobile drawer), [DriverLayout.tsx](./src/layouts/DriverLayout.tsx), and global [AiQuickDrawer.tsx](./src/features/ai/AiQuickDrawer.tsx).
- **TRAMS AI UI (`src/features/ai/`)**: Full-screen & drawer chat ([AiAssistantPage.tsx](./src/features/ai/AiAssistantPage.tsx)), confirmation & inline `/revise` cards ([AiProposalCard.tsx](./src/features/ai/AiProposalCard.tsx)), meter/bill/DL photo review ([AiMeterPhotoModal.tsx](./src/features/ai/AiMeterPhotoModal.tsx)), and hands-free Siri/Gemini voice overlay ([AiVoiceOverlay.tsx](./src/features/ai/AiVoiceOverlay.tsx)).
- **Routing & State**: [AppRoutes.tsx](./src/routes/AppRoutes.tsx), [api.ts](./src/services/api.ts), and [constants/index.ts](./src/constants/index.ts).
- **Vercel Deployment**: [vercel.json](./vercel.json) rewrites SPA routes to `/index.html`. Set `VITE_API_BASE_URL` in Vercel environment variables to your deployed `TRAMSAPI` `/api` URL before building/deploying.
