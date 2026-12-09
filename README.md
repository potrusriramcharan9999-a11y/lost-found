# FINDORA — AI Lost & Found Detective

> *Every lost item has a story. Let AI find its way home.*

- **Live Deployment (Vercel):** [https://findora-mauve.vercel.app/](https://findora-mauve.vercel.app/)
- **GitHub Repository:** [https://github.com/potrusriramcharan9999-a11y/lost-found](https://github.com/potrusriramcharan9999-a11y/lost-found)

FINDORA is an intelligent, multi-agent lost-and-found investigation and recovery platform built for college campuses, public spaces, and large events. Rather than acting as a static bulletin board, FINDORA analyzes item photographs with Google Gemini Vision, discovers bidirectional lost/found matches via transparent weighted scoring, verifies ownership through sealed private clues, and coordinates end-to-end physical recovery.

For a deep-dive technical reference, see [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

---

## Core Capabilities

- **AI Vision Detective**: Upload JPEG, PNG, or WebP item photographs (up to 5 MB). When `GEMINI_API_KEY` is configured, Gemini Vision (`gemini-2.5-flash`) extracts structured category, colors, brand, shape, material, and distinctive features. When unconfigured, FINDORA switches transparently to manual/metadata fallback mode without fabricating AI results.
- **Intelligent Bidirectional Matching**: Evaluates unresolved reports across six weighted dimensions (Category 25%, Description & Features 25%, Color 15%, Location Proximity 15%, Time Proximity 10%, Brand & Attributes 10%), explains matching and conflicting characteristics, and triggers automatic **Reverse Discovery** in both directions while preventing duplicate match pairs.
- **Privacy-Shielded Ownership Verification**: Finders record confidential identifying clues that remain hidden from public listings and API responses. Claimants answer tailored prompts evaluated by the Verification Agent (semantic Gemini check or deterministic comparator), with manual coordinator review when uncertain.
- **Five-Agent Orchestrator**: Coordinates **Vision Agent**, **Matching Agent**, **Verification Agent**, **Notification Agent**, and **Recovery Coordinator**, persisting real execution logs in SQLite.
- **Recovery Tracking**: Full stage progression (`reported → matched → verification_pending → verified → handover_arranged → recovered`) with campus pickup codes (`FND-XXXX`).

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 6, Tailwind CSS v4, React Router v7, Lucide React |
| Backend | Node.js 24, Express 4, Multer 1.4 |
| Database | SQLite (`node:sqlite` built-in `DatabaseSync`, WAL mode, foreign keys) |
| AI Services | Google Gemini API (`gemini-2.5-flash`) |

---

## Installation & Configuration

### 1. Prerequisites
- **Node.js 22.5+** (recommended: **Node.js 24.x**)
- **npm 10+**

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` in the **repository root** (`server/src/env.js` loads both root `.env` and `server/.env`):
```bash
cp .env.example .env
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `PORT` | No | `3001` | Backend Express server port |
| `GEMINI_API_KEY` | Recommended | *(empty)* | Google AI Studio API key for live Gemini Vision & semantic verification |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model name |
| `DATABASE_PATH` | No | `./server/data/findora.db` | SQLite database file path |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Allowed CORS origin in development |

> **Getting a Gemini API Key:** Create a key at [Google AI Studio](https://aistudio.google.com/apikey) and paste it as `GEMINI_API_KEY=...` in `.env`.

### 4. Run Locally (Development)
```bash
npm run dev
```
*(On Windows PowerShell if `npm.ps1` execution is blocked, run `npm.cmd run dev`.)*
- Frontend: `http://localhost:5173` (proxies `/api` and `/uploads` to `3001`)
- Backend API: `http://localhost:3001`

### 5. Build & Run Production
```bash
npm run build
npm start
```
In production, Express serves the compiled static bundle from `client/dist` alongside `/api/*` and `/uploads/*`.

### 6. Run Automated Tests
```bash
npm --prefix server test
```

---

## Judge Demonstration Walkthrough

Seeded campus items (Black Backpack, Cobalt Water Bottle, Leather Wallet, Wireless Earbuds, Navy Notebook, Student ID Card) are labeled **`DEMO DATA`**.

### Walkthrough: Claim & Recover Matched Backpack (`MAT-201`)
1. Open **Workspace** (`/workspace`) or **Matches** (`/matches`) and click **Investigation `MAT-201`** (*Matte Black Canvas Commuter Backpack*).
2. Inspect the side-by-side item photos, weighted scoring breakdown, matching/conflicting traits, and sealed clue notice.
3. Click **Start Ownership Verification**, enter claimant details (`Maya Lin` / `maya.lin@campus.edu`), and navigate to `/verification`.
4. Answer the two confidential questions:
   - Q1 (front organizer keychain): `orange climbing carabiner with brass dorm key`
   - Q2 (laptop sleeve contents): `linear algebra spiral folder`
5. Submit to pass Verification Agent evaluation.
6. Return to **Investigation `MAT-201`**, arrange a campus handover (e.g., `Main Library Circulation Desk`, `Today, 5:00 PM`) to generate pickup code `FND-XXXX`, and click **Confirm Handover & Mark Recovered**.

### Walkthrough: Reverse Discovery on a New Found Report
1. Navigate to `/report/found`.
2. Upload your own photo (or click **Prefill Demo Notebook**).
3. Submit the report with a private clue — **Matching Agent** automatically pairs it with the open lost notebook (`REP-L-109`), dispatches an alert in `/notifications`, and logs every agent execution.

Use **Reset Demo Data** in `/workspace` at any time to restore the initial campus demonstration state.

---

## Deployment

FINDORA ships with a production `start` script and `render.yaml` blueprint for single-service deployment (Express serving `client/dist` + `/api` + SQLite). Note that serverless platforms without persistent disks will reset SQLite between cold starts; use a persistent disk mount (e.g., `/var/data/findora.db`) when deploying to production.

---

## Known Limitations
- **External Email/SMS:** Notifications are persisted in-app inside SQLite; email/SMS gateways are intentionally not integrated.
- **Vision AI without API Key:** Without `GEMINI_API_KEY`, uploaded photos are validated, stored, and inspected for dimensions/MIME metadata, with manual attribute confirmation rather than fake AI inference.
- **Open Campus Demo Access:** Reports and verification workflows are directly accessible without login gating so judges can test the entire lifecycle immediately.
