# FINDORA — AI Lost & Found Detective

> *Every lost item has a story. Let AI find its way home.*

- **Live Application:** [https://findora-mauve.vercel.app/](https://findora-mauve.vercel.app/)
- **API Health Check:** [https://findora-mauve.vercel.app/api/health](https://findora-mauve.vercel.app/api/health)
- **GitHub Repository:** [https://github.com/potrusriramcharan9999-a11y/lost-found](https://github.com/potrusriramcharan9999-a11y/lost-found)
- **Technical Reference:** [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)

FINDORA is an AI-powered, multi-agent lost-and-found investigation and recovery platform built for college campuses, public venues, and large events. Rather than acting as a static bulletin board, FINDORA analyzes item photographs with **Google Gemini Vision (`gemini-2.5-flash`)**, discovers bidirectional matches via transparent weighted scoring, verifies ownership through sealed private clues, and coordinates physical recovery from report to handover.

---

## Live Demonstration Walkthrough

Try the complete workflow directly on **[https://findora-mauve.vercel.app/](https://findora-mauve.vercel.app/)**.  
Pre-seeded campus items (Black Backpack, Cobalt Water Bottle, Leather Wallet, Wireless Earbuds, Navy Notebook, Student ID Card) are labeled **`DEMO DATA`**.

### 1. Claim & Recover the Matched Backpack (`MAT-201`)
1. Open **Workspace** (`/workspace`) or **Matches** (`/matches`) and select **Investigation `MAT-201`** (*Matte Black Canvas Commuter Backpack*).
2. Review the side-by-side photography, weighted similarity breakdown, matching/conflicting traits, and sealed clue indicator.
3. Click **Start Ownership Verification**, enter claimant details (e.g., `Maya Lin` / `maya.lin@campus.edu`), and open **Verification** (`/verification`).
4. Submit the confidential identifying answers:
   - **Q1** (keychain inside front organizer): `orange climbing carabiner with brass dorm key`
   - **Q2** (folder in laptop sleeve): `linear algebra spiral folder`
5. Return to **Investigation `MAT-201`**, schedule a campus handover (e.g., `Main Library Circulation Desk`, `Today, 5:00 PM`) to generate pickup code `FND-XXXX`, and click **Confirm Handover & Mark Recovered**.

### 2. Trigger Reverse Discovery with a New Found Report
1. Open **Found Item** (`/report/found`).
2. Upload your own photo (JPEG, PNG, or WebP up to 5 MB) for live **Gemini Vision** trait extraction, or click **Prefill Demo Notebook**.
3. Add a confidential clue and submit — **Matching Agent** automatically scans open lost reports, pairs matching items, dispatches an alert in **Notifications**, and records every agent step in the orchestrator timeline.

Use **Reset Demo Data** inside **Workspace** (`/workspace`) at any time to restore the initial campus demonstration dataset.

---

## Core Architecture & Five-Agent System

| Agent | Responsibility |
| --- | --- |
| **1. Vision Agent** | Analyzes uploaded photographs via Gemini Vision (`gemini-2.5-flash`) into structured JSON (`category`, `itemType`, `primaryColor`, `secondaryColors`, `brand`, `shape`, `material`, `distinctiveFeatures`). Falls back transparently to metadata/manual mode when unconfigured. |
| **2. Matching Agent** | Scores unresolved lost vs. found items across 6 weighted dimensions (**Category 25%**, **Description & Features 25%**, **Color 15%**, **Location 15%**, **Time 10%**, **Brand & Attributes 10%**), handles **Reverse Discovery** in both directions, and prevents duplicate pairs. |
| **3. Verification Agent** | Generates non-leading questions from sealed finder clues (never exposed in public responses) and evaluates claimant answers via Gemini semantic comparison or deterministic matching. Never approves ownership on match score alone. |
| **4. Notification Agent** | Persists real in-app alerts linked to match, verification, handover, and recovery events. |
| **5. Recovery Coordinator** | Enforces valid stage transitions (`reported → matched → verification_pending → verified → handover_arranged → recovered`), records history, and issues handover confirmation codes. |

---

## Google Gemini API Configuration

FINDORA connects securely to Google Gemini on the backend using environment variables (**never commit real API keys into a public repository**):

1. Generate a free Gemini API key from **[Google AI Studio](https://aistudio.google.com/apikey)**.
2. Set the environment variables in your deployment platform or local `.env` file:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. **On Vercel:** Project **Settings → Environment Variables** → add `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-2.5-flash` → **Redeploy**.
4. **Verify live status:** Check [https://findora-mauve.vercel.app/api/health](https://findora-mauve.vercel.app/api/health) — `"aiAvailable": true` confirms Gemini Vision is active.

### All Environment Variables (`.env.example`)
| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Recommended | *(empty)* | Google AI Studio key for live Vision AI & semantic verification |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model ID |
| `PORT` | No | `3001` | Backend Express port |
| `DATABASE_PATH` | No | `./server/data/findora.db` (or OS temp on Vercel) | SQLite database file path |
| `CLIENT_ORIGIN` | No | *(auto)* | Optional comma-separated allowed CORS origins |

---

## Technology Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS v4, React Router v7, Lucide React
- **Backend:** Node.js 24, Express 4, Multer 1.4
- **Database:** SQLite (`node:sqlite` `DatabaseSync` with WAL mode, foreign keys, and `uploads_store` binary persistence)
- **AI:** Google Gemini API (`gemini-2.5-flash`)
- **Deployment:** Vercel Multi-Service (`vercel.json` for `client` + `server`) & Render Blueprint (`render.yaml`)

---

## Local Setup & Testing (Optional)

```bash
# 1. Install root, server, and client dependencies
npm run install:all

# 2. Configure environment variables
cp .env.example .env

# 3. Run automated backend & E2E tests
npm --prefix server test

# 4. Build frontend production bundle & start server
npm run build
npm start
```

For local development with hot reload, run `npm run dev` (or `npm.cmd run dev` on Windows PowerShell).

---

## Deployment & Known Limitations

- **Vercel Multi-Service (`vercel.json`):** Hosts the Vite frontend (`client/`) and Express API (`server/`) together. Because Vercel Serverless Functions use an ephemeral `/tmp` filesystem, SQLite records added on Vercel persist only while the warm container stays active and reset on cold starts.
- **Persistent Cloud Hosting (`render.yaml`):** For permanent SQLite persistence across restarts, deploy via `render.yaml` on Render with a Persistent Disk mounted to `DATABASE_PATH`.
- **In-App Notifications:** Alerts are persisted inside SQLite and displayed in-app; external email/SMS gateways are not connected.
