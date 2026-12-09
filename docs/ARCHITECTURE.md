# FINDORA — Complete Technical Architecture & System Guide

## 1. How FINDORA Works
FINDORA transforms lost-and-found management from a passive list of posts into an active, privacy-preserving investigation pipeline:

1. **Authenticated Intake:** A student or venue staff member signs in (email/password or Google Sign-In) and files a Lost or Found report, optionally uploading a photograph.
2. **Visual Extraction (Agent 1):** The Vision Agent validates the image, calls Google Gemini Vision (`gemini-2.5-flash`) if `GEMINI_API_KEY` is configured, and extracts structured JSON attributes (`category`, `itemType`, `primaryColor`, `secondaryColors`, `brand`, `shape`, `material`, `distinctiveFeatures`). Users can review and edit these attributes before or after saving.
3. **Bidirectional Reverse Discovery (Agent 2):** On report submission, the Central Orchestrator invokes the Matching Agent to compare the new report against all unresolved reports of the opposite type (`found → lost` or `lost → found`). Qualifying pairs are persisted with normalized weighted scores, matching traits, conflicting traits, and a plain-language explanation.
4. **Alerts & Case Opening (Agents 4 & 5):** The Recovery Coordinator initializes the case timeline at `reported` and advances matched pairs to `matched`, while the Notification Agent persists in-app alerts.
5. **Blind Ownership Verification (Agent 3):** A match score never grants ownership. Finders store sealed `private_clues` that are stripped from all public API payloads. When a claimant challenges a match, the Verification Agent issues non-leading prompts and evaluates answers against sealed evidence via Gemini semantic comparison or deterministic token/numeric matching. Uncertain cases enter `needs_review` for manual finder/coordinator approval.
6. **Coordinated Handover & Closure (Agent 5):** Once `verified`, the Recovery Coordinator schedules a campus pickup location/time, issues a confirmation code (`FND-XXXX`), and transitions both reports to `recovered`.

---

## 2. Frontend & Backend Architecture

### Frontend (`client/`)
- **Framework:** React 19 + Vite 6 + Tailwind CSS v4 + React Router v7 + Lucide React.
- **Design System:** Warm ivory (`#FAF9F6`), deep charcoal (`#151514`), muted stone (`#5C5B57`), hairline borders (`#E5E2D9`), restrained cobalt blue (`#1D4ED8`), and `Instrument Serif` + `Inter` + `JetBrains Mono` typography.
- **State & Auth:** `AuthContext` (`client/src/context/AuthContext.jsx`) fetches `/api/auth/config` and `/api/auth/me` on boot and wraps protected routes (`Workspace`, `Report Lost`, `Report Found`, `Verification`, `Notifications`, `Recovery`, `Profile`) inside `ProtectedRoute`.
- **API Client:** `client/src/api/client.js` centralizes HTTP calls with `credentials: 'include'` so HTTP-only session cookies flow automatically across Vite's `/api` dev proxy and in production.

### Backend (`server/`)
- **Runtime:** Node.js 24 ES Modules + Express 4.
- **Environment Bootstrap:** `server/src/env.js` loads `.env` from both the repository root and `server/` before `db.js` or `index.js` execute, ensuring `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `DATABASE_PATH`, and `JWT_SECRET` are always resolved regardless of working directory.
- **Modular Structure:**
  - `server/src/index.js`: Express app, Multer file validation, auth & resource endpoints, static serving of `client/dist` in production.
  - `server/src/auth.js`: `scrypt` password hashing, HMAC-SHA256 JWT signing/verification, HTTP-only cookie management, Google ID token verification, `attachUser` & `requireAuth` middleware.
  - `server/src/db.js`: SQLite initialization (`node:sqlite`), idempotent column migrations, public report serializer (`serializePublicReport`), contact masking.
  - `server/src/agents/*`: 5 specialized agent modules + central `orchestrator.js`.

---

## 3. Database Structure (SQLite)

SQLite (`node:sqlite` `DatabaseSync`, WAL mode + `PRAGMA foreign_keys = ON`) stores 7 relational tables:

| Table | Purpose | Key Columns & Constraints |
| --- | --- | --- |
| `users` | Registered email & Google OAuth accounts | `id` PK, `email` UNIQUE, `password_hash`, `password_salt`, `google_sub` UNIQUE, `role` (`user` \| `coordinator`) |
| `reports` | Lost & found item records | `id` PK, `user_id`, `type` (`lost` \| `found`), visual JSON traits, `analysis_source`, `private_clues` (sealed JSON), `status`, `is_demo` |
| `matches` | Candidate lost/found pairs | `id` PK, `lost_report_id` FK, `found_report_id` FK, `UNIQUE(lost_report_id, found_report_id)`, `score`, `confidence_tier`, `breakdown_json`, `matching_characteristics`, `conflicting_characteristics`, `discovered_direction` |
| `verifications` | Ownership challenge sessions | `id` PK, `match_id` FK, `claimant_user_id`, `questions_json` (prompts only), `claimant_answers_json`, `evaluation_json`, `status` |
| `notifications` | Real event-linked in-app alerts | `id` PK, `user_id`, `event_type`, `title`, `message`, `related_match_id`, `is_read` |
| `agent_runs` | Verifiable multi-agent execution trace | `id` PK, `workflow_id`, `agent_name`, `task_title`, `status`, `input_summary`, `output_summary`, `duration_ms` |
| `recovery_events` | Timestamped case progression ledger | `id` PK, `match_id` FK, `report_id` FK, `stage`, `handover_location`, `handover_time`, `handover_code`, `actor` |

---

## 4. Gemini API Integration
- **Location:** `server/src/agents/visionAgent.js` and `server/src/agents/verificationAgent.js`.
- **Vision Analysis:** Converts uploaded JPEG/PNG/WebP bytes to Base64 and sends a `generateContent` request to `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent` with `responseMimeType: "application/json"` and a 20-second `AbortSignal.timeout`. Code fences are stripped cleanly before `JSON.parse`.
- **Error Handling & Honesty:** If `GEMINI_API_KEY` is missing, invalid (HTTP 401/403), rate-limited (HTTP 429), or unreachable, the agent never pretends AI inference ran. It returns `aiAvailable: false`, `analysisSource: "manual_fallback"`, parses real PNG/JPEG pixel dimensions from binary headers, and provides a clear status explanation so users can fill or edit traits manually — or click **Re-run Vision AI** later on `/reports/:id`.
- **Semantic Verification:** When `GEMINI_API_KEY` is configured, `runVerificationAgent` evaluates claimant answers semantically against sealed evidence with strict instructions never to repeat or quote the secret clue in output notes.

---

## 5. Matching Algorithm (`server/src/agents/matchingAgent.js`)
Every `(lostReport, foundReport)` pair is scored deterministically across 6 weighted signals:

1. **Category Similarity (25%)**: Exact category match = `1.0`, mismatch = `0.0` (with an additional `0.45x` penalty across the final score so cross-category items never rank high).
2. **Description & Distinctive Characteristics (25%)**: Stop-word-filtered tokenization over title, description, and `distinctive_features`, combining Jaccard similarity (`0.75x`) with concrete shared-keyword bonus (`min(0.45, hits * 0.08)`).
3. **Color Similarity (15%)**: Exact match (`1.0`), color-family synonym match such as `cobalt` ↔ `blue` (`0.78`), mismatch (`0.05`).
4. **Location Proximity (15%)**: Building/room token overlap >= 0.6 (`1.0`), same campus zone (`0.78`), adjacent campus zone graph (`0.48`), distant (`0.15`).
5. **Time Proximity (10%)**: Time decay (`<=3h: 1.0`, `<=12h: 0.88`, `<=24h: 0.75`, `<=72h: 0.58`, `<=7d: 0.35`, `>7d: 0.15`) plus a chronological conflict flag if the item was found >12h before it was reported lost.
6. **Brand, Material & Shape (10%)**: Checks available attributes and flags explicit brand or material conflicts.

**Weight Normalization:** When optional fields (e.g. `brand` or `primaryColor`) are absent, `available` flags exclude them from the active weight denominator so missing optional fields do not artificially cap valid matches.

---

## 6. Ownership Verification (`server/src/agents/verificationAgent.js`)
- `serializePublicReport()` and `serializeVerification()` explicitly omit `private_clues` and clue `answer` fields.
- `buildVerificationQuestions()` turns each confidential clue into a non-leading question (`questions_json`).
- **Never auto-approves on match score:** If `privateClues.length === 0`, the case automatically routes to `needs_review` (`score: 0`).
- **Evaluation:** Combines Gemini semantic scoring (if configured) or deterministic token recall + exact numeric verification (`4829`, `2026`). Scores `>=75%` with zero mismatches become `verified`; `35%–74%` become `needs_review`; `<35%` become `rejected`.
- **Authorization:** Only the claimant can submit answers; only the found-item owner or a `coordinator` can approve/reject a `needs_review` claim.

---

## 7. Multi-Agent System & Orchestration
All 5 agents live under `server/src/agents/` and are coordinated by `orchestrator.js`:

- **`Vision Agent`**: Extracts visual features from uploads & logs analysis source (`completed` vs `fallback`).
- **`Matching Agent`**: Runs bidirectional discovery (`found_to_lost` & `lost_to_found`) and logs candidate counts and top scores.
- **`Verification Agent`**: Issues challenges, evaluates answers without leaking secrets, and records manual reviews.
- **`Notification Agent`**: Inserts event-tied rows into `notifications`.
- **`Recovery Coordinator`**: Validates stage transitions via `VALID_STAGE_TRANSITIONS`, prevents invalid jumps, issues pickup codes, and syncs both `matches` and `reports` statuses.

Every orchestrator function (`orchestrateReportSubmission`, `orchestrateFullMatchScan`, `orchestrateVerificationStart`, `orchestrateVerificationSubmit`, `orchestrateVerificationReview`, `orchestrateHandover`, `orchestrateRecoveryComplete`) writes timestamped `agent_runs` rows with real input/output summaries and measured millisecond durations.

---

## 8. Authentication & Google OAuth (`server/src/auth.js`)
- **Email/Password:** Passwords are salted with 16 random bytes and hashed using `crypto.scryptSync(..., 64)`; verification uses `crypto.timingSafeEqual`.
- **Sessions:** Signed HMAC-SHA256 JWT tokens stored in `HttpOnly`, `SameSite=Lax` cookies (`findora_token`), also accepted via `Authorization: Bearer` headers.
- **Google Sign-In / Sign-Up:** Frontend loads Google Identity Services (`https://accounts.google.com/gsi/client`) when `GOOGLE_CLIENT_ID` is configured. The resulting Google ID token is verified server-side against Google's `tokeninfo` endpoint (`aud === GOOGLE_CLIENT_ID` and `email_verified === true`), creating or linking the user by `google_sub` / `email`.

---

## 9. Security Mechanisms
- **No Secret Leakage:** `.gitignore` excludes `.env`, `server/.env`, `node_modules/`, `client/dist/`, `server/data/*.db*`, and `server/uploads/user-*`. `GEMINI_API_KEY` and `JWT_SECRET` exist strictly on the server.
- **Upload Hardening:** Multer restricts uploads to `image/jpeg`, `image/png`, and `image/webp`, capped at 5 MB, with randomized safe filenames (`user-<timestamp>-<hex>.ext`).
- **Role & Ownership Enforcement:** Protected endpoints reject unauthenticated requests (`401`) and cross-user tampering (`403`) on report edits, vision re-runs, claim submissions, manual reviews, and handover actions.

---

## 10. Important Files & Folders
```text
lost-found/
├── .env.example                 # Template for PORT, GEMINI_API_KEY, GOOGLE_CLIENT_ID, JWT_SECRET
├── .gitignore                   # Excludes node_modules, .env, SQLite DBs, dist, user uploads
├── render.yaml                  # Single-service deployment blueprint
├── package.json                 # Root dev, build, start, install:all scripts
├── scripts/dev.mjs              # Concurrent dev launcher for server & client
├── docs/ARCHITECTURE.md         # This technical architecture reference
├── server/
│   ├── src/
│   │   ├── env.js               # Root + server .env loader
│   │   ├── index.js             # Express API, Multer uploads, auth & authorization routes
│   │   ├── auth.js              # scrypt hashing, JWT cookies, Google ID token verification
│   │   ├── db.js                # node:sqlite schema, migrations, privacy-safe serializers
│   │   ├── seed.js              # Demo campus items & demo users
│   │   ├── demoAssets.js        # Lightweight curated SVG studio item assets
│   │   ├── utils/validation.js  # Input sanitization & recovery transition state machine
│   │   └── agents/              # visionAgent, matchingAgent, verificationAgent, notificationAgent, recoveryCoordinator, orchestrator
│   └── tests/e2e.test.js        # Automated E2E test suite (node:test)
└── client/
    ├── index.html & vite.config.js
    └── src/
        ├── api/client.js        # Typed fetch wrapper with credentials
        ├── context/AuthContext.jsx
        ├── components/          # Navbar, ProtectedRoute, AgentTimeline, RecoveryStepper, StatusPill
        └── pages/               # Landing, Auth, Profile, Workspace, Report, ReportDetail, Browse, Matches, InvestigationDetail, Verification, Notifications, Recovery
```

---

## 11. Installation, Configuration & Deployment
See [README.md](../README.md) for step-by-step local installation, `.env` configuration, and demo walkthrough instructions.

For single-service cloud deployment (e.g., Render via `render.yaml`):
- **Build Command:** `npm run install:all && npm run build`
- **Start Command:** `npm start`
- **Environment Variables:** Set `NODE_ENV=production`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `JWT_SECRET`, and `DATABASE_PATH=/var/data/findora.db` (pointing to a persistent volume).
