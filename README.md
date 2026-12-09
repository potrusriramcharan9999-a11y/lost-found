# FINDORA — AI Lost & Found Detective

> *Every lost item has a story. Let AI find its way home.*

FINDORA is an intelligent, multi-agent lost-and-found investigation and recovery platform built for college campuses, public spaces, and large events. Rather than acting as a static bulletin board, FINDORA analyzes item photographs with Google Gemini Vision, discovers bidirectional lost/found matches via transparent weighted scoring, verifies ownership through sealed private clues, and coordinates end-to-end physical recovery.

For a deep-dive technical reference, see [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

---

## Core Capabilities

- **AI Vision Detective**: Upload JPEG, PNG, or WebP item photographs (up to 5 MB). When `GEMINI_API_KEY` is set, Gemini Vision (`gemini-2.5-flash`) extracts structured category, colors, brand, shape, material, and distinctive features. When unconfigured, FINDORA switches transparently to manual/metadata fallback mode without fabricating AI results.
- **Intelligent Bidirectional Matching**: Evaluates unresolved reports across six weighted dimensions (Category 25%, Description & Features 25%, Color 15%, Location Proximity 15%, Time Proximity 10%, Brand & Attributes 10%), explains matching and conflicting characteristics, and triggers automatic **Reverse Discovery** in both directions while preventing duplicate match pairs.
- **Privacy-Shielded Ownership Verification**: Finders record confidential identifying clues that remain hidden from public listings and API responses. Claimants answer tailored prompts evaluated by the Verification Agent (semantic Gemini check or deterministic comparator), with manual coordinator review when uncertain.
- **Five-Agent Orchestrator**: Coordinates **Vision Agent**, **Matching Agent**, **Verification Agent**, **Notification Agent**, and **Recovery Coordinator**, persisting real execution logs in SQLite.
- **Authentication & Ownership Authorization**: Email/password registration and login (`scrypt` salted hashes + HMAC-SHA256 HTTP-only session cookies), Google Sign-In / Sign-Up (`GOOGLE_CLIENT_ID`), user profiles, protected routes, and strict owner/coordinator authorization on edits, claims, reviews, and handovers.
- **Recovery Tracking**: Full stage progression (`reported → matched → verification_pending → verified → handover_arranged → recovered`) with campus pickup codes (`FND-XXXX`).

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 6, Tailwind CSS v4, React Router v7, Lucide React |
| Backend | Node.js 24, Express 4, Multer 1.4, Custom HMAC-SHA256 & `scrypt` Auth |
| Database | SQLite (`node:sqlite` built-in `DatabaseSync`, WAL mode, foreign keys) |
| AI Services | Google Gemini API (`gemini-2.5-flash`) + Google Identity Services OAuth |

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
| `GOOGLE_CLIENT_ID` | Optional | *(empty)* | Google OAuth 2.0 Web Client ID for "Sign in with Google" |
| `JWT_SECRET` | Recommended in Prod | *(auto-generated locally)* | Secret key (>=16 chars) for signing auth session tokens |
| `DATABASE_PATH` | No | `./server/data/findora.db` | SQLite database file path |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Allowed CORS origin in development |

> **Getting API Credentials:**
> - **Gemini API Key:** Create a key at [Google AI Studio](https://aistudio.google.com/apikey) and paste it as `GEMINI_API_KEY=...` in `.env`.
> - **Google OAuth Client ID:** Create an OAuth 2.0 Web Client ID in [Google Cloud Console](https://console.cloud.google.com/apis/credentials), add `http://localhost:5173` and `http://localhost:3001` to Authorized JavaScript Origins, and paste it as `GOOGLE_CLIENT_ID=...` in `.env`.

### 4. Run Locally (Development)
```bash
npm run dev
```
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

### Demo Accounts (or Register Your Own Account on `/auth`)
- **Student Claimant:** `maya.lin@campus.edu` / `FindoraDemo123!`
- **Campus Recovery Coordinator:** `coordinator@campus.edu` / `Coordinator123!`

### Walkthrough: Claim & Recover Matched Backpack (`MAT-201`)
1. Sign in as **Maya Lin** on `/auth` (or register a new account).
2. Open **Investigation `MAT-201`** from `/workspace` or `/matches`.
3. Inspect the side-by-side item photos, weighted scoring breakdown, matching/conflicting traits, and sealed clue notice.
4. Click **Start Ownership Verification**, then navigate to `/verification`.
5. Answer the two confidential questions:
   - Q1 (front organizer keychain): `orange climbing carabiner with brass dorm key`
   - Q2 (laptop sleeve contents): `linear algebra spiral folder`
6. Submit to pass Verification Agent evaluation.
7. Return to **Investigation `MAT-201`**, arrange a campus handover (e.g., `Main Library Circulation Desk`, `Today, 5:00 PM`) to generate pickup code `FND-XXXX`, and click **Confirm Handover & Mark Recovered**.

### Walkthrough: Reverse Discovery on a New Found Report
1. Navigate to `/report/found`.
2. Upload your own photo (or click **Prefill Demo Notebook**).
3. Submit the report with a private clue — **Matching Agent** automatically pairs it with Maya/Sofia's open lost notebook (`REP-L-109`), dispatches an alert in `/notifications`, and logs every agent execution.

---

## Deployment

FINDORA ships with a production `start` script and `render.yaml` blueprint for single-service deployment (Express serving `client/dist` + `/api` + SQLite). Note that serverless platforms without persistent disks will reset SQLite between cold starts; use a persistent disk mount (e.g., `/var/data/findora.db`) when deploying to production.

---

## Known Limitations
- **External Email/SMS:** Notifications are persisted in-app inside SQLite; email/SMS gateways are intentionally not integrated.
- **Google OAuth & Gemini Vision:** Live Google Sign-In and Gemini Vision require configuring `GOOGLE_CLIENT_ID` and `GEMINI_API_KEY` in `.env`; without them, email/password auth works fully and image intake runs in honest manual/metadata fallback mode.
